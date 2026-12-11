-- Run in the Supabase SQL editor. Adds the columns encrypted capsules need.

alter table public.capsules
  add column if not exists encrypted   boolean not null default false,
  add column if not exists tlock_round bigint;

alter table public.items
  add column if not exists tlock_key text;   -- the tlock-locked AES key (armored text)

-- Encrypted photos are opaque binary blobs.
update storage.buckets
   set allowed_mime_types = array['image/jpeg','video/mp4','video/quicktime','application/octet-stream']
 where id = 'capsule-files';

-- Replace the update trigger: encrypted capsules have a FINAL unlock date,
-- because their keys are locked to one specific drand round.
create or replace function public.capsule_before_update() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then
    if old.unlock_at <= now() then
      raise exception 'capsule already unlocked';
    end if;
    if new.unlock_at < old.unlock_at then
      raise exception 'unlock_at cannot be moved earlier';
    end if;
    if old.encrypted and new.unlock_at <> old.unlock_at then
      raise exception 'unlock_at is final for encrypted capsules';
    end if;
    new.status := old.status;
    new.item_count := old.item_count;
    new.owner_id := old.owner_id;
    new.encrypted := old.encrypted;
    new.tlock_round := old.tlock_round;
  end if;
  return new;
end $$;
