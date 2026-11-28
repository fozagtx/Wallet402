-- Self-checking test of the spend policy. Run it on a scratch database after the
-- migration; it raises an exception on the first rule that doesn't hold, and rolls
-- back everything it created.
--
--   psql "$SCRATCH_DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/0001_init.sql -f supabase/tests/policy_test.sql

begin;

insert into profiles (id, payout_wallet) values ('op1', 'Treasury1111111111111111111111111111111111');
insert into agents (id, owner_id, name, status, api_key_hash, per_order_cents, daily_cents, lifetime_cents, approval_over_cents)
values ('00000000-0000-0000-0000-00000000000a', 'op1', 'buyer', 'active', 'hash-a', 2000, 5000, 6000, 1500);

do $$
declare
  ag uuid := '00000000-0000-0000-0000-00000000000a';
  r jsonb;
  o1 uuid;
  o2 uuid;
  o3 uuid;
begin
  -- Over the per-order cap: refused, nothing stored.
  r := create_card_order(ag, 2500, 'too big', null, 'Treasury', 900);
  assert r->>'error' = 'over_per_order_limit', 'per-order cap: ' || r::text;
  assert (select count(*) from card_orders) = 0, 'a refused order was stored';

  -- Under the approval threshold: straight to payment, with a window.
  r := create_card_order(ag, 1000, 'domain', 'k1', 'Treasury', 900);
  assert r->'order'->>'phase' = 'awaiting_payment', 'small order: ' || r::text;
  o1 := (r->'order'->>'id')::uuid;

  -- Same idempotency key: the same order back, not a second one.
  r := create_card_order(ag, 1000, 'domain', 'k1', 'Treasury', 900);
  assert (r->>'replayed')::boolean and (r->'order'->>'id')::uuid = o1, 'idempotency: ' || r::text;

  -- Over the threshold: waits for a human, holds nothing yet.
  r := create_card_order(ag, 1800, 'api credits', null, 'Treasury', 900);
  assert r->'order'->>'phase' = 'awaiting_approval', 'approval: ' || r::text;
  assert r->'order'->>'pay_to' is null, 'an order awaiting approval must not get a pay-to yet';
  o2 := (r->'order'->>'id')::uuid;
  assert agent_spend(ag, '-infinity') = 1000, 'pending approval counted as spend';

  -- Paying: only once, and the same transaction can't pay twice.
  r := mark_order_paid(o1, 'tx-1', 'AgentWallet');
  assert r->'order'->>'phase' = 'paid', 'pay: ' || r::text;
  r := mark_order_paid(o1, 'tx-1', 'AgentWallet');
  assert (r->>'duplicate')::boolean, 'repeat payment: ' || r::text;

  -- Daily cap: 1000 spent, 1800 waiting; 2000 + 1000 + 1800 would pass 5000 only together.
  r := create_card_order(ag, 1500, 'ads', null, 'Treasury', 900);
  assert r->'order'->>'phase' = 'awaiting_payment', 'second small order: ' || r::text;
  o3 := (r->'order'->>'id')::uuid;
  perform mark_order_paid(o3, 'tx-3', 'AgentWallet');
  -- spent 2500 of 5000 today; approving 1800 fits.
  r := decide_card_order(o2, 'op1', true, 'op1', 'ok', 'Treasury', 900);
  assert r->'order'->>'phase' = 'awaiting_payment', 'approve: ' || r::text;
  assert r->'order'->>'pay_to' = 'Treasury', 'approve sets pay-to';
  -- now 4300 held today; 1000 more breaks the daily cap.
  r := create_card_order(ag, 1000, 'more', null, 'Treasury', 900);
  assert r->>'error' = 'over_daily_limit' and (r->>'remaining_cents')::int = 700, 'daily cap: ' || r::text;

  -- Another operator can't decide this agent's orders.
  r := decide_card_order(o2, 'someone-else', true, 'x', null, 'Treasury', 900);
  assert r->>'error' = 'order_not_found', 'cross-operator decision: ' || r::text;

  -- Kill switch: suspending cancels what's waiting, then refuses new orders.
  r := set_agent_status(ag, 'op1', 'suspended');
  assert jsonb_array_length(r->'cancelled') = 1, 'suspend cancels the approved, unpaid order: ' || r::text;
  assert (select phase from card_orders where id = o2) = 'cancelled', 'approved order not cancelled';
  assert (select phase from card_orders where id = o1) = 'paid', 'a paid order must survive suspension';
  r := create_card_order(ag, 100, 'after', null, 'Treasury', 900);
  assert r->>'error' = 'agent_suspended', 'suspended agent ordered: ' || r::text;
  assert not (r ? 'api_key_hash'), 'secrets leaked';

  -- A payment landing after cancellation is kept and flagged, not lost.
  r := mark_order_paid(o2, 'tx-2', 'AgentWallet');
  assert r->'order'->>'phase' = 'failed' and r->'order'->>'error' like 'Paid after%', 'late payment: ' || r::text;
  assert agent_spend(ag, '-infinity') = 1000 + 1500 + 1800, 'late payment should count as spend';

  -- After resuming, 4300 of today's 5000 is used: exactly 700 still fits.
  r := set_agent_status(ag, 'op1', 'active');
  assert r->'agent'->>'status' = 'active', 'resume: ' || r::text;
  assert not ((r->'agent') ? 'webhook_secret'), 'webhook secret leaked';
  r := create_card_order(ag, 700, 'within', null, 'Treasury', 900);
  assert r->'order'->>'phase' = 'awaiting_payment', 'resumed order: ' || r::text;
  perform mark_order_paid((r->'order'->>'id')::uuid, 'tx-4', 'AgentWallet');

  -- A new day: the daily window clears but lifetime keeps counting (5000 of 6000).
  update card_orders set created_at = now() - interval '2 days';
  r := create_card_order(ag, 1100, 'lifetime', null, 'Treasury', 900);
  assert r->>'error' = 'over_lifetime_limit' and (r->>'remaining_cents')::int = 1000, 'lifetime cap: ' || r::text;

  -- Expired payment windows stop holding money.
  r := create_card_order(ag, 700, 'last', null, 'Treasury', 0);
  perform pg_sleep(0.01);
  assert agent_spend(ag, '-infinity') = 5000, 'an expired window still holds money';
  assert expire_orders('op1', null) = 1, 'expire_orders';
  r := mark_order_paid((r->'order'->>'id')::uuid, 'tx-5', 'AgentWallet');
  assert r->'order'->>'phase' = 'failed', 'payment after expiry: ' || r::text;

  -- One transaction can never pay two orders.
  begin
    r := create_card_order(ag, 100, 'dupe', null, 'Treasury', 900);
    perform mark_order_paid((r->'order'->>'id')::uuid, 'tx-1', 'AgentWallet');
    assert false, 'a transaction paid two orders';
  exception when unique_violation then
    null;
  end;

  -- Card desk: claim once, release on error, fail after three tries.
  assert claim_order_for_issuing(o1, 'op1')->'order'->>'phase' = 'issuing', 'claim';
  assert claim_order_for_issuing(o1, 'op1')->>'error' = 'not_claimable', 'double claim';
  assert release_issuing(o1, 'op1', 'boom')->'order'->>'phase' = 'paid', 'release';
  perform claim_order_for_issuing(o1, 'op1');
  perform release_issuing(o1, 'op1', 'boom');
  perform claim_order_for_issuing(o1, 'op1');
  assert release_issuing(o1, 'op1', 'boom')->'order'->>'phase' = 'failed', 'three strikes';

  -- An agent nobody has claimed can't be switched on.
  insert into agents (id, owner_id, name) values ('00000000-0000-0000-0000-00000000000b', 'op1', 'new');
  assert set_agent_status('00000000-0000-0000-0000-00000000000b', 'op1', 'active')->>'error' = 'agent_not_claimed', 'unclaimed agent activated';

  -- The audit log is append-only.
  insert into audit_log (owner_id, actor_type, actor_id, action) values ('op1', 'operator', 'op1', 'test');
  begin
    update audit_log set action = 'edited';
    assert false, 'audit log was edited';
  exception when raise_exception then
    null;
  end;

  raise notice 'policy_test: all checks passed';
end $$;

rollback;
