-- Allow voice-note items and audio files.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.items'::regclass and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%photo%'
  loop
    execute format('alter table public.items drop constraint %I', c);
  end loop;
end $$;

alter table public.items
  add constraint items_type_check
  check (type in ('photo','video','text','email','notebook','voice'));

update storage.buckets
   set allowed_mime_types = array['image/jpeg','video/mp4','video/quicktime','audio/mp4','audio/x-m4a','audio/mpeg']
 where id = 'capsule-files';
