-- Obtained chat: gesprekken, berichten en goedgekeurde kennis.
-- Uitvoeren in Supabase > SQL Editor. Alleen de backend (service role) leest en schrijft;
-- RLS staat aan zonder policies, dus de publieke anon-sleutel kan niets.

create extension if not exists pgcrypto;

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  token text not null,                         -- geheim dat alleen de browser van de klant kent
  brand text not null check (brand in ('flipnsleep','bugaway')),
  name text not null,
  email text not null,
  status text not null default 'open' check (status in ('open','handoff','resolved')),
  mode text not null default 'agent' check (mode in ('agent','human')),
  handled_by text,                              -- Telegram-naam van wie overnam of afhandelde
  resolved_by text,
  topic_id bigint,                              -- Telegram forum-onderwerp
  page_url text,
  purchased boolean not null default false,
  order_name text,
  order_total text,
  message_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_brand_email on conversations (brand, lower(email));
create index if not exists conversations_topic on conversations (brand, topic_id);

create table if not exists messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('customer','agent','human','system')),
  author text,                                  -- bij role=human: Tom of Yannick
  content text not null default '',
  cards jsonb,                                  -- productkaarten die de agent toonde
  created_at timestamptz not null default now()
);
create index if not exists messages_conv on messages (conversation_id, id);

-- Kennis die de agent leert: eerst voorstel, pas na goedkeuring in Telegram actief.
create table if not exists knowledge (
  id bigint generated always as identity primary key,
  brand text not null,
  question text not null,
  answer text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  source_conversation uuid references conversations(id) on delete set null,
  decided_by text,
  created_at timestamptz not null default now()
);
create index if not exists knowledge_brand_status on knowledge (brand, status);

alter table conversations enable row level security;
alter table messages enable row level security;
alter table knowledge enable row level security;
