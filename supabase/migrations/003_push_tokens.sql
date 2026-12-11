-- Run in the Supabase SQL editor.
create table public.push_tokens (
  token       text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  updated_at  timestamptz not null default now()
);
create index on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
-- Users never touch this table directly; they go through the function below.
-- (Handles a phone being passed between accounts: the token moves to the new user.)

create or replace function public.register_push_token(t text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.push_tokens (token, user_id) values (t, auth.uid())
  on conflict (token) do update set user_id = auth.uid(), updated_at = now();
end $$;
