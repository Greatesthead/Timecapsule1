-- Time Capsule Vault: Supabase (Postgres) schema
-- Run in the Supabase SQL editor. Enforcement is in the database, not the app.

create extension if not exists pgcrypto;
create extension if not exists pg_cron;

-- ========== TABLES ==========
create table public.capsules (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users(id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 120),
  unlock_at   timestamptz not null,
  status      text not null default 'sealed' check (status in ('sealed','unlocked')),
  item_count  int  not null default 0,
  created_at  timestamptz not null default now()
);

create table public.items (
  id            uuid primary key default gen_random_uuid(),
  capsule_id    uuid not null references public.capsules(id) on delete cascade,
  type          text not null check (type in ('photo','video','text','email')),
  storage_path  text,          -- for photo/video: {owner_id}/{capsule_id}/{file}
  text_content  text,          -- for text/email
  created_at    timestamptz not null default now(),
  check (storage_path is not null or text_content is not null)
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  capsule_id  uuid not null references public.capsules(id) on delete cascade,
  user_id     uuid not null,
  sent_at     timestamptz,     -- set by the email/push worker
  created_at  timestamptz not null default now()
);

create index on public.capsules (owner_id);
create index on public.capsules (status, unlock_at);
create index on public.items (capsule_id);

-- ========== TRIGGERS ==========
-- Capsule must unlock at least 1 minute in the future.
create or replace function public.capsule_before_insert() returns trigger
language plpgsql as $$
begin
  if new.unlock_at < now() + interval '1 minute' then
    raise exception 'unlock_at must be in the future';
  end if;
  new.status := 'sealed';
  new.item_count := 0;
  return new;
end $$;
create trigger trg_capsule_insert before insert on public.capsules
  for each row execute function public.capsule_before_insert();

-- Once created: unlock date can only be pushed later, never earlier.
-- Owners cannot touch status or item_count.
create or replace function public.capsule_before_update() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then  -- end-user request (cron/service role has no uid)
    if old.unlock_at <= now() then
      raise exception 'capsule already unlocked';
    end if;
    if new.unlock_at < old.unlock_at then
      raise exception 'unlock_at cannot be moved earlier';
    end if;
    new.status := old.status;
    new.item_count := old.item_count;
    new.owner_id := old.owner_id;
  end if;
  return new;
end $$;
create trigger trg_capsule_update before update on public.capsules
  for each row execute function public.capsule_before_update();

-- Keep item_count in sync so sealed capsules can show "12 items inside".
create or replace function public.items_sync_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.capsules
     set item_count = (select count(*) from public.items where capsule_id = coalesce(new.capsule_id, old.capsule_id))
   where id = coalesce(new.capsule_id, old.capsule_id);
  return null;
end $$;
create trigger trg_items_count after insert or delete on public.items
  for each row execute function public.items_sync_count();

-- Queue a notification when a capsule flips to unlocked.
create or replace function public.capsule_unlocked_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (capsule_id, user_id) values (new.id, new.owner_id);
  return new;
end $$;
create trigger trg_capsule_unlocked after update of status on public.capsules
  for each row when (old.status = 'sealed' and new.status = 'unlocked')
  execute function public.capsule_unlocked_notify();

-- ========== ROW LEVEL SECURITY ==========
alter table public.capsules      enable row level security;
alter table public.items         enable row level security;
alter table public.notifications enable row level security;

-- Capsules: owner sees metadata (title, date, count) any time.
create policy capsules_select on public.capsules for select
  using (owner_id = auth.uid());
create policy capsules_insert on public.capsules for insert
  with check (owner_id = auth.uid());
create policy capsules_update on public.capsules for update
  using (owner_id = auth.uid() and unlock_at > now());
-- No delete policy: sealed capsules cannot be destroyed early.

-- Items: rows are INVISIBLE until unlock_at has passed (checked against the DB clock).
create policy items_select on public.items for select
  using (exists (
    select 1 from public.capsules c
    where c.id = items.capsule_id
      and c.owner_id = auth.uid()
      and c.unlock_at <= now()
  ));
-- Items can be added only while the capsule is still sealed.
create policy items_insert on public.items for insert
  with check (exists (
    select 1 from public.capsules c
    where c.id = items.capsule_id
      and c.owner_id = auth.uid()
      and c.unlock_at > now()
  ));
-- No update/delete policy: what you seal stays sealed.

create policy notifications_select on public.notifications for select
  using (user_id = auth.uid());

-- ========== STORAGE (private bucket) ==========
insert into storage.buckets (id, name, public)
values ('capsule-files', 'capsule-files', false)
on conflict (id) do nothing;

-- Path format: {owner_id}/{capsule_id}/{filename}
create policy capsule_files_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'capsule-files'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.capsules c
      where c.id = ((storage.foldername(name))[2])::uuid
        and c.owner_id = auth.uid()
        and c.unlock_at > now()
    )
  );

create policy capsule_files_select on storage.objects for select to authenticated
  using (
    bucket_id = 'capsule-files'
    and exists (
      select 1 from public.capsules c
      where c.id = ((storage.foldername(name))[2])::uuid
        and c.owner_id = auth.uid()
        and c.unlock_at <= now()
    )
  );
-- No update/delete policies on storage either.

-- ========== UNLOCK JOB ==========
-- Access is already blocked by RLS via unlock_at; this job just flips status
-- and queues the notification. Runs every minute.
select cron.schedule(
  'unlock-capsules',
  '* * * * *',
  $$ update public.capsules
        set status = 'unlocked'
      where status = 'sealed' and unlock_at <= now() $$
);
