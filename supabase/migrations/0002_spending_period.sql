-- Spending limits over any number of days ("$20 every 5 days"), not just 24 hours.
-- daily_cents is now "the most this agent can spend in its period"; limit_days is the period.
-- Safe to run more than once.

alter table agents add column if not exists limit_days int not null default 1
  check (limit_days between 1 and 365);

create or replace function limit_breach(a agents, p_amount bigint)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  period_spent bigint := agent_spend(a.id, now() - make_interval(days => a.limit_days));
  life_spent bigint := agent_spend(a.id, '-infinity');
begin
  if p_amount > a.per_order_cents then
    return jsonb_build_object('error', 'over_per_order_limit', 'limit_cents', a.per_order_cents, 'remaining_cents', a.per_order_cents);
  end if;
  if period_spent + p_amount > a.daily_cents then
    return jsonb_build_object('error', 'over_daily_limit', 'limit_cents', a.daily_cents, 'remaining_cents', greatest(a.daily_cents - period_spent, 0), 'period_days', a.limit_days);
  end if;
  if life_spent + p_amount > a.lifetime_cents then
    return jsonb_build_object('error', 'over_lifetime_limit', 'limit_cents', a.lifetime_cents, 'remaining_cents', greatest(a.lifetime_cents - life_spent, 0));
  end if;
  return null;
end $$;

-- day_cents now means "spent in the agent's current period".
create or replace function fleet_spend(p_owner text)
returns table (agent_id uuid, day_cents bigint, lifetime_cents bigint, pending_approvals int)
language sql
stable
security definer
set search_path = public
as $$
  select a.id,
    agent_spend(a.id, now() - make_interval(days => a.limit_days)),
    agent_spend(a.id, '-infinity'),
    (select count(*)::int from card_orders o where o.agent_id = a.id and o.phase = 'awaiting_approval')
  from agents a
  where a.owner_id = p_owner;
$$;

revoke all on function limit_breach(agents, bigint) from public, anon, authenticated;
grant execute on function limit_breach(agents, bigint) to service_role;
revoke all on function fleet_spend(text) from public, anon, authenticated;
grant execute on function fleet_spend(text) to service_role;
