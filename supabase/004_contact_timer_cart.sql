-- Naam en e-mail pas bij doorzetten of orderstatus; timer van 15 minuten; winkelwagen van de klant.
alter table conversations alter column name drop not null;
alter table conversations alter column email drop not null;
alter table conversations add column if not exists cart jsonb;
alter table conversations add column if not exists handoff_deadline timestamptz;
alter table conversations add column if not exists handoff_expired boolean not null default false;
alter table conversations add column if not exists handoff_pending jsonb;
