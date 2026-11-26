-- TalkTuapay schema. Sign-in is Pollar, so owner_id holds the Pollar userId (text).
-- Every table has RLS on and no policies: anon and authenticated roles see nothing.
-- The Next.js server reads and writes with the service role, scoping every query
-- to the verified Pollar user (src/lib/db/server.ts).

create extension if not exists pgcrypto;

create table profiles (
  id text primary key,                       -- Pollar userId
  display_name text not null default '',
  payout_wallet text,                        -- Solana address that receives USDC
  realtime_key uuid not null default gen_random_uuid(), -- private broadcast channel
  created_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  slug text not null unique,
  title text not null default '',
  format text not null default 'guide' check (format in ('guide', 'checklist', 'template', 'prompt-pack')),
  skill text,
  audience text,
  summary text,
  price_cents bigint not null default 0 check (price_cents >= 0),
  status text not null default 'draft' check (status in ('draft', 'listed', 'unlisted')),
  sections jsonb not null default '[]',      -- [{ heading, body_md, sources: [url] }]
  warnings jsonb not null default '[]',
  brief_transcript text,
  listed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on products (owner_id);
create index on products (status) where status = 'listed';

create table extractions (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  job_type text not null check (job_type = 'past_work'),
  source_url text,                           -- null when the text was pasted
  raw_text text,
  structured_json jsonb,
  state text not null check (state in ('done', 'empty', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index on extractions (product_id);

create table product_sources (
  product_id uuid not null references products(id) on delete cascade,
  extraction_id uuid not null references extractions(id) on delete cascade,
  source_url text not null,
  primary key (product_id, extraction_id)
);

-- One row per on-chain purchase. provider_ref (the tx signature) is unique,
-- so one transfer can never pay twice.
create table payments (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  provider text not null check (provider in ('pollar', 'x402')),
  provider_ref text not null unique,
  amount_base bigint not null,               -- USDC base units received
  payer text,
  state text not null check (state in ('confirmed', 'mismatch')),
  receipt text unique,                       -- product buyers re-open their purchase with this
  confirmed_at timestamptz not null default now()
);
create index on payments (product_id);

alter table profiles enable row level security;
alter table products enable row level security;
alter table extractions enable row level security;
alter table product_sources enable row level security;
alter table payments enable row level security;
