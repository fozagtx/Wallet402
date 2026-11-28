-- Pennypay: spend management and Visa cards for AI agents, paid in USDC on Solana.
--
-- Sign-in is Pollar, so owner_id holds the Pollar userId (text). Every table has
-- RLS on and no policies: the anon and authenticated roles see nothing. The Next.js
-- server reads and writes with the service role and scopes every query to the
-- verified Pollar user or the agent whose API key it checked (src/lib/db/server.ts).
--
-- Safe to run on the project that held the earlier invoice schema: it drops those
-- tables first and keeps profiles.

drop function if exists public_invoice(text);
drop function if exists mark_invoice_paid(uuid, text, bigint);
drop function if exists merge_provenance(uuid, text, jsonb);
drop table if exists payments, field_edits, product_sources, extractions, products, line_items, invoices, clients cascade;

create extension if not exists pgcrypto;

-- ─── Operators ──────────────────────────────────────────────────────────────

create table if not exists profiles (
  id text primary key,                       -- Pollar userId
  display_name text not null default '',
  payout_wallet text,                        -- Solana address agents pay for their cards
  realtime_key uuid not null default gen_random_uuid(), -- private broadcast channel
  created_at timestamptz not null default now()
);
-- 'pollar' issues real virtual Visa cards through the operator's Pollar card account.
-- 'demo' hands out a labelled test card number, for when Pollar Cards isn't enabled yet.
alter table profiles add column if not exists card_issuer text not null default 'pollar' check (card_issuer in ('pollar', 'demo'));

-- ─── Agents ─────────────────────────────────────────────────────────────────

create table agent_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table agents (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  group_id uuid references agent_groups(id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  -- pending: created, waiting for the agent to claim it. active: may buy cards.
  -- suspended: the kill switch; every purchase is refused at the API.
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  wallet_address text unique,                -- the agent's own OWS Solana wallet
  seal_public_key text,                      -- X25519 (base64): card details are sealed to it
  api_key_hash text unique,                  -- sha256 of the agent's API key; the key is never stored
  api_key_prefix text,
  claim_code_hash text unique,               -- one-time code the agent trades for its API key
  claim_expires_at timestamptz,
  per_order_cents bigint not null default 2500 check (per_order_cents > 0),
  daily_cents bigint not null default 10000 check (daily_cents > 0),
  lifetime_cents bigint not null default 50000 check (lifetime_cents > 0),
  approval_over_cents bigint check (approval_over_cents >= 0), -- null: never ask a human
  webhook_url text,
  webhook_secret text not null default encode(gen_random_bytes(24), 'hex'),
  last_seen_at timestamptz,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);
create index on agents (owner_id, created_at desc);

-- ─── Card orders ────────────────────────────────────────────────────────────
--
--   awaiting_approval ─approve→ awaiting_payment ─x402 paid→ paid ─desk claims→ issuing ─→ ready ─agent acks→ delivered
--          │ reject / suspend        │ timeout / suspend                                  │ issue error (3 tries)
--          ▼                         ▼                                                    ▼
--      rejected / cancelled       expired / cancelled                                   failed
--
create table card_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  agent_id uuid not null references agents(id) on delete cascade,
  amount_cents bigint not null check (amount_cents > 0),
  purpose text not null default '',
  phase text not null check (phase in ('awaiting_approval', 'awaiting_payment', 'paid', 'issuing', 'ready', 'delivered', 'rejected', 'cancelled', 'expired', 'failed')),
  idempotency_key text,
  pay_to text,                               -- set once payment is requested
  memo text not null unique default encode(gen_random_bytes(16), 'hex'),
  expires_at timestamptz,                    -- end of the payment window
  tx_ref text unique,                        -- one Solana transaction pays one order, ever
  payer text,
  paid_at timestamptz,
  decided_by text,
  decided_at timestamptz,
  decision_note text,
  issuer text check (issuer in ('pollar', 'demo')),
  card_ref text,                             -- the Pollar card id
  last4 text,
  exp_month text,
  exp_year text,
  sealed_card jsonb,                         -- number + CVC sealed to the agent's key; wiped on delivery
  claimed_at timestamptz,
  ready_at timestamptz,
  delivered_at timestamptz,
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agent_id, idempotency_key)
);
create index on card_orders (owner_id, created_at desc);
create index on card_orders (agent_id, created_at desc);
create index on card_orders (owner_id, phase);

-- ─── Audit log and webhooks ─────────────────────────────────────────────────

create table audit_log (
  id bigint generated always as identity primary key,
  owner_id text not null references profiles(id),
  actor_type text not null check (actor_type in ('operator', 'agent', 'system')),
  actor_id text not null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}',
  details_text text generated always as (details::text) stored, -- what the dashboard search reads
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index on audit_log (owner_id, created_at desc);

-- Append-only, even for the service role.
create or replace function audit_log_is_append_only() returns trigger language plpgsql as $$
begin
  raise exception 'audit_log is append-only';
end $$;
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function audit_log_is_append_only();

create table webhook_deliveries (
  id bigint generated always as identity primary key,
  owner_id text not null references profiles(id) on delete cascade,
  agent_id uuid references agents(id) on delete cascade,
  order_id uuid references card_orders(id) on delete cascade,
  event text not null,
  url text not null,
  status int,
  ok boolean not null default false,
  error text,
  created_at timestamptz not null default now()
);
create index on webhook_deliveries (agent_id, created_at desc);

alter table profiles enable row level security;
alter table agent_groups enable row level security;
alter table agents enable row level security;
alter table card_orders enable row level security;
alter table audit_log enable row level security;
alter table webhook_deliveries enable row level security;

-- ─── Spend policy ───────────────────────────────────────────────────────────
--
-- What counts against an agent's limits: money that left (or is about to leave)
-- its wallet. An order waiting for a human doesn't count until it's approved;
-- an unpaid order holds its amount only until the payment window closes.

create or replace function agent_spend(p_agent uuid, p_since timestamptz)
returns bigint
language sql
stable
set search_path = public
as $$
  select coalesce(sum(amount_cents), 0)::bigint
  from card_orders
  where agent_id = p_agent
    and created_at >= p_since
    and (
      phase in ('paid', 'issuing', 'ready', 'delivered')
      or (phase = 'awaiting_payment' and expires_at > now())
      or (phase = 'failed' and tx_ref is not null)
    );
$$;

-- Checks one amount against the agent's three limits. Returns null when it fits.
create or replace function limit_breach(a agents, p_amount bigint)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  day_spent bigint := agent_spend(a.id, now() - interval '24 hours');
  life_spent bigint := agent_spend(a.id, '-infinity');
begin
  if p_amount > a.per_order_cents then
    return jsonb_build_object('error', 'over_per_order_limit', 'limit_cents', a.per_order_cents, 'remaining_cents', a.per_order_cents);
  end if;
  if day_spent + p_amount > a.daily_cents then
    return jsonb_build_object('error', 'over_daily_limit', 'limit_cents', a.daily_cents, 'remaining_cents', greatest(a.daily_cents - day_spent, 0));
  end if;
  if life_spent + p_amount > a.lifetime_cents then
    return jsonb_build_object('error', 'over_lifetime_limit', 'limit_cents', a.lifetime_cents, 'remaining_cents', greatest(a.lifetime_cents - life_spent, 0));
  end if;
  return null;
end $$;

-- The order policy engine. The agent row is locked, so two orders placed at the
-- same moment are checked one after the other and can't both slip under a limit.
create or replace function create_card_order(p_agent uuid, p_amount bigint, p_purpose text, p_idem text, p_pay_to text, p_window_s int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a agents;
  o card_orders;
  breach jsonb;
  ask boolean;
begin
  select * into a from agents where id = p_agent for update;
  if not found then
    return jsonb_build_object('error', 'agent_not_found');
  end if;
  if p_idem is not null then
    select * into o from card_orders where agent_id = p_agent and idempotency_key = p_idem;
    if found then
      return jsonb_build_object('order', to_jsonb(o), 'replayed', true);
    end if;
  end if;
  if a.status = 'suspended' then
    return jsonb_build_object('error', 'agent_suspended');
  end if;
  if a.status <> 'active' then
    return jsonb_build_object('error', 'agent_not_active');
  end if;
  breach := limit_breach(a, p_amount);
  if breach is not null then
    return breach;
  end if;
  ask := a.approval_over_cents is not null and p_amount > a.approval_over_cents;
  insert into card_orders (owner_id, agent_id, amount_cents, purpose, phase, idempotency_key, pay_to, expires_at)
  values (
    a.owner_id, a.id, p_amount, coalesce(p_purpose, ''),
    case when ask then 'awaiting_approval' else 'awaiting_payment' end,
    p_idem,
    case when ask then null else p_pay_to end,
    case when ask then null else now() + make_interval(secs => p_window_s) end
  )
  returning * into o;
  update agents set last_seen_at = now() where id = a.id;
  return jsonb_build_object('order', to_jsonb(o), 'replayed', false);
end $$;

-- A human approves or rejects an order from the queue. Approval re-checks the
-- limits, since other orders may have landed while this one waited.
create or replace function decide_card_order(p_order uuid, p_owner text, p_approve boolean, p_by text, p_note text, p_pay_to text, p_window_s int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a agents;
  o card_orders;
  breach jsonb;
begin
  select * into o from card_orders where id = p_order and owner_id = p_owner;
  if not found then
    return jsonb_build_object('error', 'order_not_found');
  end if;
  select * into a from agents where id = o.agent_id for update;
  select * into o from card_orders where id = p_order for update;
  if o.phase <> 'awaiting_approval' then
    return jsonb_build_object('error', 'not_awaiting_approval', 'phase', o.phase);
  end if;
  if not p_approve then
    update card_orders set phase = 'rejected', decided_by = p_by, decided_at = now(), decision_note = p_note, updated_at = now()
    where id = p_order returning * into o;
    return jsonb_build_object('order', to_jsonb(o));
  end if;
  if a.status <> 'active' then
    return jsonb_build_object('error', 'agent_not_active');
  end if;
  breach := limit_breach(a, o.amount_cents);
  if breach is not null then
    return breach;
  end if;
  update card_orders
  set phase = 'awaiting_payment', pay_to = p_pay_to, expires_at = now() + make_interval(secs => p_window_s),
      decided_by = p_by, decided_at = now(), decision_note = p_note, updated_at = now()
  where id = p_order returning * into o;
  return jsonb_build_object('order', to_jsonb(o));
end $$;

-- The kill switch. Suspending cancels every order still waiting for a human or a
-- payment, in the same transaction, and returns them so the agent can be told.
create or replace function set_agent_status(p_agent uuid, p_owner text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  a agents;
  cancelled jsonb;
begin
  select * into a from agents where id = p_agent and owner_id = p_owner for update;
  if not found then
    return jsonb_build_object('error', 'agent_not_found');
  end if;
  if p_status = 'active' and a.api_key_hash is null then
    return jsonb_build_object('error', 'agent_not_claimed');
  end if;
  if p_status not in ('active', 'suspended') then
    return jsonb_build_object('error', 'bad_status');
  end if;
  update agents
  set status = p_status, suspended_at = case when p_status = 'suspended' then now() else null end
  where id = p_agent returning * into a;
  if p_status = 'suspended' then
    with c as (
      update card_orders set phase = 'cancelled', error = 'The agent was suspended.', updated_at = now()
      where agent_id = p_agent and phase in ('awaiting_approval', 'awaiting_payment')
      returning id
    )
    select coalesce(jsonb_agg(id), '[]'::jsonb) into cancelled from c;
  else
    cancelled := '[]'::jsonb;
  end if;
  return jsonb_build_object('agent', to_jsonb(a) - 'api_key_hash' - 'claim_code_hash' - 'webhook_secret', 'cancelled', cancelled);
end $$;

-- Records a settled x402 payment. Only an order awaiting payment becomes paid; a
-- payment that lands after the order closed is kept, and flagged for a refund.
create or replace function mark_order_paid(p_order uuid, p_tx text, p_payer text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o card_orders;
begin
  select * into o from card_orders where id = p_order for update;
  if not found then
    return jsonb_build_object('error', 'order_not_found');
  end if;
  if o.tx_ref = p_tx then
    return jsonb_build_object('order', to_jsonb(o), 'duplicate', true);
  end if;
  if o.phase = 'awaiting_payment' then
    update card_orders set phase = 'paid', tx_ref = p_tx, payer = p_payer, paid_at = now(), updated_at = now()
    where id = p_order returning * into o;
  elsif o.phase in ('cancelled', 'expired') and o.tx_ref is null then
    update card_orders set phase = 'failed', tx_ref = p_tx, payer = p_payer, paid_at = now(), updated_at = now(),
      error = 'Paid after the order was closed. Refund the agent.'
    where id = p_order returning * into o;
  else
    return jsonb_build_object('error', 'not_awaiting_payment', 'phase', o.phase);
  end if;
  return jsonb_build_object('order', to_jsonb(o), 'duplicate', false);
end $$;

-- The operator's card desk takes a paid order to issue. A claim older than three
-- minutes (a closed tab) can be taken again.
create or replace function claim_order_for_issuing(p_order uuid, p_owner text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o card_orders;
  a agents;
begin
  update card_orders
  set phase = 'issuing', claimed_at = now(), attempts = attempts + 1, updated_at = now()
  where id = p_order and owner_id = p_owner
    and (phase = 'paid' or (phase = 'issuing' and claimed_at < now() - interval '3 minutes'))
  returning * into o;
  if not found then
    return jsonb_build_object('error', 'not_claimable');
  end if;
  select * into a from agents where id = o.agent_id;
  return jsonb_build_object('order', to_jsonb(o), 'agent', jsonb_build_object('id', a.id, 'name', a.name, 'seal_public_key', a.seal_public_key));
end $$;

-- An issue attempt failed: back to paid for another try, or failed after three.
create or replace function release_issuing(p_order uuid, p_owner text, p_error text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  o card_orders;
begin
  update card_orders
  set phase = case when attempts >= 3 then 'failed' else 'paid' end, error = p_error, updated_at = now()
  where id = p_order and owner_id = p_owner and phase = 'issuing'
  returning * into o;
  if not found then
    return jsonb_build_object('error', 'not_issuing');
  end if;
  return jsonb_build_object('order', to_jsonb(o));
end $$;

-- Closes payment windows that ran out, for one agent or one operator.
create or replace function expire_orders(p_owner text, p_agent uuid)
returns int
language sql
security definer
set search_path = public
as $$
  with e as (
    update card_orders set phase = 'expired', updated_at = now()
    where phase = 'awaiting_payment' and expires_at <= now()
      and (p_owner is null or owner_id = p_owner)
      and (p_agent is null or agent_id = p_agent)
    returning 1
  )
  select count(*)::int from e;
$$;

-- Spend per agent for the dashboard: last 24 hours and lifetime, in one query.
create or replace function fleet_spend(p_owner text)
returns table (agent_id uuid, day_cents bigint, lifetime_cents bigint, pending_approvals int)
language sql
stable
security definer
set search_path = public
as $$
  select a.id,
    agent_spend(a.id, now() - interval '24 hours'),
    agent_spend(a.id, '-infinity'),
    (select count(*)::int from card_orders o where o.agent_id = a.id and o.phase = 'awaiting_approval')
  from agents a
  where a.owner_id = p_owner;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'agent_spend(uuid, timestamptz)',
    'limit_breach(agents, bigint)',
    'create_card_order(uuid, bigint, text, text, text, int)',
    'decide_card_order(uuid, text, boolean, text, text, text, int)',
    'set_agent_status(uuid, text, text)',
    'mark_order_paid(uuid, text, text)',
    'claim_order_for_issuing(uuid, text)',
    'release_issuing(uuid, text, text)',
    'expire_orders(text, uuid)',
    'fleet_spend(text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
