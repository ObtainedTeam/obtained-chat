-- Mail: gekoppelde Gmail-inboxen en binnengekomen mails met de beslissing van de agent.
create table if not exists mail_accounts (
  brand text primary key check (brand in ('flipnsleep','bugaway')),
  email text not null,
  refresh_token text not null,          -- versleuteld (AES-GCM), nooit leesbaar via de API
  last_check timestamptz,
  style text,                           -- schrijfstijl en voorbeeldantwoorden, geleerd uit verstuurde mails
  connected_at timestamptz not null default now()
);
create table if not exists emails (
  id bigint generated always as identity primary key,
  brand text not null check (brand in ('flipnsleep','bugaway')),
  gmail_id text not null unique,
  thread_id text not null,
  message_id_header text,
  from_email text, from_name text,
  subject text, body text,
  received_at timestamptz,
  verified_sender boolean not null default false,  -- SPF/DKIM klopt, dan mogen ordergegevens in het antwoord
  kind text not null default 'customer' check (kind in ('customer','noise')),
  category text, sentiment text, complexity text,
  status text not null default 'new' check (status in ('new','draft','sent','ignored','handoff','noise')),
  draft text, reason text,
  sent_at timestamptz, handled_by text,
  tg_message_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists emails_brand_status on emails (brand, status, received_at desc);
create index if not exists emails_thread on emails (thread_id);
alter table mail_accounts enable row level security;
alter table emails enable row level security;
