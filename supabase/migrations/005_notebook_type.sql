-- Allow notebook items (emails were already allowed).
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
  check (type in ('photo','video','text','email','notebook'));
