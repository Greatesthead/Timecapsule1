-- Run in the Supabase SQL editor (after the original schema).

-- 1. Bucket limits: 250 MB per file, only these types.
update storage.buckets
   set file_size_limit = 262144000,
       allowed_mime_types = array['image/jpeg','video/mp4','video/quicktime']
 where id = 'capsule-files';

-- 2. Server-side storage quota per user (1 GB free tier; change as you like).
--    Measured from real stored file sizes, so the client can't lie about it.
create or replace function public.items_check_quota() returns trigger
language plpgsql security definer set search_path = public, storage as $$
declare
  owner_uid uuid;
  used bigint;
begin
  if new.storage_path is null then return new; end if;
  select owner_id into owner_uid from public.capsules where id = new.capsule_id;
  select coalesce(sum((metadata->>'size')::bigint), 0) into used
    from storage.objects
   where bucket_id = 'capsule-files' and name like owner_uid::text || '/%';
  if used > 1073741824 then
    raise exception 'Storage quota exceeded (1 GB)';
  end if;
  return new;
end $$;

create trigger trg_items_quota before insert on public.items
  for each row execute function public.items_check_quota();
