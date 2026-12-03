-- Tickets en orderverificatie (dec 2026). Uitvoeren in Supabase > SQL Editor.
alter table conversations add column if not exists ticket_no bigint generated always as identity (start with 1001);
alter table conversations add column if not exists previous_ticket uuid references conversations(id) on delete set null;
alter table conversations add column if not exists last_team_at timestamptz;
alter table conversations add column if not exists verified_order text;
alter table conversations add column if not exists verified_until timestamptz;
create index if not exists conversations_email on conversations (brand, email, created_at desc);

create table if not exists verification_codes (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  order_name text not null,
  code_hash text not null,
  attempts int not null default 0,
  used boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists verification_codes_conv on verification_codes (conversation_id, created_at desc);
alter table verification_codes enable row level security;
