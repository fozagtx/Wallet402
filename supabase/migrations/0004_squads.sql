-- On-chain spending limits with Squads v4 (Solana). Safe to run more than once.
-- profiles: the operator's Squads wallet (multisig) and its vault, where the agents' money sits.
-- agents: the agent's on-chain spending limit (a Squads SpendingLimit account) and what it allows.
alter table profiles add column if not exists squads_multisig text;
alter table profiles add column if not exists squads_vault text;
alter table agents add column if not exists squads_limit text;
alter table agents add column if not exists squads_limit_cents bigint check (squads_limit_cents > 0);
alter table agents add column if not exists squads_period text check (squads_period in ('day', 'week', 'month'));
