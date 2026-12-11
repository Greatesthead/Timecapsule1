-- Run in the Supabase SQL editor AFTER deploying the function.
-- Replace the 3 placeholders.
create extension if not exists pg_net;

select cron.schedule(
  'send-unlock-emails',
  '* * * * *',
  $$ select net.http_post(
       url     := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-unlock-emails',
       headers := jsonb_build_object(
                    'Content-Type', 'application/json',
                    'x-cron-secret', 'YOUR_CRON_SECRET'),
       body    := '{}'::jsonb
     ) $$
);
