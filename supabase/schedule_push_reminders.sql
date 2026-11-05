create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net;

-- Run after adding the Vault secret one_space_service_role_key.
-- one_space_project_url is already stored in Supabase Vault.
-- This checks reminders every 5 minutes and sends only to registered devices.
select cron.schedule(
 'one-space-push-reminders',
 '*/5 * * * *',
 $$
 select net.http_post(
   url := (select decrypted_secret from vault.decrypted_secrets where name='one_space_project_url') || '/functions/v1/send-reminders',
   headers := jsonb_build_object(
     'Content-Type','application/json',
     'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='one_space_service_role_key'),
     'apikey',(select decrypted_secret from vault.decrypted_secrets where name='one_space_service_role_key')
   ),
   body := '{}'::jsonb
 ) as request_id;
 $$
);

-- To remove the job later:
-- select cron.unschedule('one-space-push-reminders');
