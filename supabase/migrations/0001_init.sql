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

create table clients (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  legal_name text,
  email text,
  address text,
  domain text,
  presence_flag text not null default 'unknown' check (presence_flag in ('found', 'missing', 'unknown')),
  source_url text,
  created_at timestamptz not null default now()
);
create index on clients (owner_id);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  client_id uuid references clients(id) on delete set null,
  number text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'paid', 'cancelled')),
  currency text not null default 'USD' check (currency = 'USD'),
  total_cents bigint not null default 0 check (total_cents >= 0),
  spoken_total_cents bigint,                 -- what the freelancer said
  source_total_cents bigint,                 -- what the scope/rate page says
  total_choice text check (total_choice in ('spoken', 'source')),
  due_date date,
  voice_transcript text,
  client_hint text,                          -- the client name as spoken
  work_title text,
  work_url text,
  work_date text,
  work_description text,
  provenance jsonb not null default '{}',    -- field -> { source_url, origin: extracted|spoken|edited }
  pay_token text unique,                     -- long, unguessable; set when sent
  payment_link text,
  tx_ref text,
  sent_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, number)
);
create index on invoices (owner_id, status);

create table line_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references invoices(id) on delete cascade,
  position int not null default 0,
  description text not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_rate_cents bigint not null check (unit_rate_cents >= 0),
  amount_cents bigint generated always as (round(quantity * unit_rate_cents)::bigint) stored,
  source_url text
);
create index on line_items (invoice_id);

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
  invoice_id uuid references invoices(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  job_type text not null check (job_type in ('client_intake', 'scope_rate', 'proof', 'client_check', 'past_work')),
  source_url text,                           -- null when the text was pasted
  raw_text text,
  structured_json jsonb,
  state text not null check (state in ('done', 'empty', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index on extractions (invoice_id);
create index on extractions (product_id);

create table product_sources (
  product_id uuid not null references products(id) on delete cascade,
  extraction_id uuid not null references extractions(id) on delete cascade,
  source_url text not null,
  primary key (product_id, extraction_id)
);

-- Edits never delete the source: the old value and its source stay here.
create table field_edits (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references profiles(id) on delete cascade,
  invoice_id uuid not null references invoices(id) on delete cascade,
  field text not null,
  old_value text,
  new_value text,
  source_url text,
  created_at timestamptz not null default now()
);

-- One row per on-chain payment. provider_ref (the tx signature) is unique across
-- invoices and products, so one transfer can never pay twice.
create table payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references invoices(id) on delete cascade,
  product_id uuid references products(id) on delete cascade,
  provider text not null check (provider in ('pollar', 'x402')),
  provider_ref text not null unique,
  amount_base bigint not null,               -- USDC base units received
  payer text,
  state text not null check (state in ('confirmed', 'mismatch')),
  receipt text unique,                       -- product buyers re-open their purchase with this
  confirmed_at timestamptz not null default now(),
  check ((invoice_id is null) <> (product_id is null))
);
create index on payments (invoice_id);
create index on payments (product_id);

alter table profiles enable row level security;
alter table clients enable row level security;
alter table invoices enable row level security;
alter table line_items enable row level security;
alter table products enable row level security;
alter table extractions enable row level security;
alter table product_sources enable row level security;
alter table field_edits enable row level security;
alter table payments enable row level security;

-- The public payment page: only what a payer needs, looked up by the pay token.
create or replace function public_invoice(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'number', i.number,
    'status', i.status,
    'currency', i.currency,
    'total_cents', i.total_cents,
    'due_date', i.due_date,
    'work_title', i.work_title,
    'work_url', i.work_url,
    'client_name', c.legal_name,
    'freelancer', p.display_name,
    'payout_wallet', p.payout_wallet,
    'paid_at', i.paid_at,
    'tx_ref', i.tx_ref,
    'line_items', coalesce((
      select jsonb_agg(jsonb_build_object('description', l.description, 'quantity', l.quantity,
        'unit_rate_cents', l.unit_rate_cents, 'amount_cents', l.amount_cents) order by l.position)
      from line_items l where l.invoice_id = i.id), '[]'::jsonb)
  )
  from invoices i
  join profiles p on p.id = i.owner_id
  left join clients c on c.id = i.client_id
  where i.pay_token = p_token and i.status in ('sent', 'paid');
$$;
revoke all on function public_invoice(text) from public, anon, authenticated;
grant execute on function public_invoice(text) to service_role;

-- Paid is set here and nowhere else: only from sent, only when the amount matches.
-- A second confirmation finds no 'sent' row and changes nothing.
create or replace function mark_invoice_paid(p_invoice uuid, p_ref text, p_amount bigint)
returns boolean
language sql
security definer
set search_path = public
as $$
  with u as (
    update invoices set status = 'paid', paid_at = now(), tx_ref = p_ref
    where id = p_invoice and status = 'sent' and total_cents * 10000 = p_amount
    returning 1
  )
  select exists (select 1 from u);
$$;
revoke all on function mark_invoice_paid(uuid, text, bigint) from public, anon, authenticated;
grant execute on function mark_invoice_paid(uuid, text, bigint) to service_role;

-- Concurrent Firecrawl jobs each add their own provenance keys without overwriting.
create or replace function merge_provenance(p_invoice uuid, p_owner text, p_patch jsonb)
returns void
language sql
security definer
set search_path = public
as $$
  update invoices set provenance = provenance || p_patch where id = p_invoice and owner_id = p_owner;
$$;
revoke all on function merge_provenance(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function merge_provenance(uuid, text, jsonb) to service_role;
