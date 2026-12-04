-- Social: gekoppelde Facebook-pagina's en Instagram-accounts, en binnengekomen DM's en reacties.
create table if not exists social_accounts (
  brand text primary key check (brand in ('flipnsleep','bugaway')),
  page_id text not null, page_name text,
  page_token text not null,             -- versleuteld (AES-GCM)
  ig_id text, ig_username text,
  connected_at timestamptz not null default now()
);
create table if not exists social_items (
  id bigint generated always as identity primary key,
  brand text not null check (brand in ('flipnsleep','bugaway')),
  channel text not null check (channel in ('fb_dm','fb_comment','ig_dm','ig_comment')),
  external_id text not null unique,     -- message id of comment id
  thread_id text not null,              -- afzender (DM) of post/media (reactie)
  author_id text, author_name text,
  text text, post_id text,
  received_at timestamptz not null default now(),
  category text, sentiment text,
  status text not null default 'new' check (status in ('new','replied','draft','handoff','ignored')),
  reply text, reason text,
  replied_at timestamptz, handled_by text,
  tg_message_id bigint
);
create index if not exists social_brand_status on social_items (brand, status, received_at desc);
create index if not exists social_thread on social_items (brand, thread_id, received_at);
alter table social_accounts enable row level security;
alter table social_items enable row level security;
