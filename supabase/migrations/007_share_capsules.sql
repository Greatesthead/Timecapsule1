-- Send a capsule to someone else. They claim it with a private code, and it opens for them on the same date.
alter table public.capsules
  add column if not exists is_shared    boolean not null default false,
  add column if not exists share_code   text unique,
  add column if not exists recipient_id uuid references auth.users(id) on delete set null;

create index if not exists capsules_recipient_idx on public.capsules (recipient_id);

-- Creating a capsule: shared ones get a random code; nobody can pick their own recipient.
create or replace function public.capsule_before_insert() returns trigger
language plpgsql as $$
begin
  if new.unlock_at < now() + interval '1 minute' then
    raise exception 'unlock_at must be in the future';
  end if;
  new.status := 'sealed';
  new.item_count := 0;
  new.recipient_id := null;
  if new.is_shared then
    new.share_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  else
    new.share_code := null;
  end if;
  return new;
end $$;

-- Editing a capsule: users still cannot move the date earlier, and cannot touch sharing fields.
create or replace function public.capsule_before_update() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if old.unlock_at <= now() then
      raise exception 'capsule already unlocked';
    end if;
    if new.unlock_at < old.unlock_at then
      raise exception 'unlock_at cannot be moved earlier';
    end if;
    new.status := old.status;
    new.item_count := old.item_count;
    new.owner_id := old.owner_id;
    new.recipient_id := old.recipient_id;
    new.share_code := old.share_code;
    new.is_shared := old.is_shared;
  end if;
  return new;
end $$;

-- The recipient claims a capsule with the code. First person to claim it gets it.
create or replace function public.claim_capsule(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  c text := upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g'));
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;

  update public.capsules
     set recipient_id = auth.uid()
   where share_code = c and recipient_id is null and owner_id <> auth.uid()
  returning id into cid;

  if cid is null then
    select id into cid from public.capsules where share_code = c and recipient_id = auth.uid();
  end if;
  if cid is null then
    raise exception 'Code not found, already used, or it is your own capsule';
  end if;
  return cid;
end $$;
grant execute on function public.claim_capsule(text) to authenticated;

-- Recipients can see the capsule's title, date and item count, and its contents only after it opens.
drop policy if exists capsules_select on public.capsules;
create policy capsules_select on public.capsules for select
  using (owner_id = auth.uid() or recipient_id = auth.uid());

drop policy if exists items_select on public.items;
create policy items_select on public.items for select
  using (exists (
    select 1 from public.capsules c
    where c.id = items.capsule_id
      and (c.owner_id = auth.uid() or c.recipient_id = auth.uid())
      and c.unlock_at <= now()
  ));

drop policy if exists capsule_files_select on storage.objects;
create policy capsule_files_select on storage.objects for select to authenticated
  using (
    bucket_id = 'capsule-files'
    and exists (
      select 1 from public.capsules c
      where c.id = ((storage.foldername(name))[2])::uuid
        and (c.owner_id = auth.uid() or c.recipient_id = auth.uid())
        and c.unlock_at <= now()
    )
  );

-- When a capsule opens, notify the recipient as well as the owner.
create or replace function public.capsule_unlocked_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (capsule_id, user_id) values (new.id, new.owner_id);
  if new.recipient_id is not null then
    insert into public.notifications (capsule_id, user_id) values (new.id, new.recipient_id);
  end if;
  return new;
end $$;
