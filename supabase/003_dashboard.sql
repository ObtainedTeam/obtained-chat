-- Dashboard v2 (dec 2026): toewijzen, tags, notities, samenvatting, tevredenheid, instellingen.
alter table conversations add column if not exists assigned_to text;
alter table conversations add column if not exists tags text[] not null default '{}';
alter table conversations add column if not exists sentiment text;
alter table conversations add column if not exists summary text;
alter table conversations add column if not exists handoff_reason text;
alter table conversations add column if not exists handoff_category text;
alter table conversations add column if not exists handoff_at timestamptz;
alter table conversations add column if not exists first_team_at timestamptz;
alter table conversations add column if not exists resolved_at timestamptz;
alter table conversations add column if not exists csat int check (csat between 1 and 5);
alter table conversations add column if not exists csat_comment text;
alter table conversations add column if not exists purchase_amount numeric;
alter table conversations add column if not exists purchase_currency text;
create index if not exists conversations_status on conversations (brand, status, updated_at desc);
create index if not exists conversations_tags on conversations using gin (tags);

create table if not exists notes (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists notes_conv on notes (conversation_id, id);

create table if not exists settings (
  brand text not null,
  key text not null,
  value jsonb not null,
  updated_by text,
  updated_at timestamptz not null default now(),
  primary key (brand, key)
);

alter table knowledge add column if not exists kind text not null default 'faq';

alter table notes enable row level security;
alter table settings enable row level security;
