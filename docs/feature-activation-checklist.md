# ONE SPACE feature activation checklist

The application code and database foundations are in place. These final provider settings are required before the background services can run.

## A. Automatic cloud backup

1. Open Supabase Dashboard → Project Settings → API Keys → Legacy API keys.
2. Copy the `service_role` key. Do not paste it into chat or GitHub.
3. Open Vercel → ONE SPACE → Settings → Environment Variables.
4. Add `SUPABASE_SERVICE_ROLE_KEY` as a sensitive variable for Production. You may use `SUPABASE_SECRET_KEY` instead if your project only uses the newer secret key format.
5. Redeploy the production project.

The Vercel daily cron and private backup bucket are already configured. The `CRON_SECRET` is already stored as a sensitive Vercel environment variable. The first backup will run after you enable a schedule in Personal Space → Backup.

## B. Background push notifications

1. Open ONE SPACE → Notifications → Set up VAPID keys.
2. Generate one key pair. Copy the private JWK JSON.
3. In Supabase → Edge Functions → Secrets, add:
   - `VAPID_KEYS_JSON`: the private JWK JSON.
   - `VAPID_SUBJECT`: `https://one-space-one-space4.vercel.app`.
4. Add the public key in Vercel as `NEXT_PUBLIC_VAPID_PUBLIC_KEY` for Production, Preview and Development, then redeploy.
5. In Supabase → Vault, add a secret named `one_space_service_role_key` containing the same `service_role` key from section A.
6. Run `supabase/schedule_push_reminders.sql` in the Supabase SQL Editor. It schedules the sender every five minutes.
7. Open Notifications, grant browser permission and enable background push on your device.

The project URL is already stored in Vault as `one_space_project_url`. Do not expose the private VAPID JSON or service-role key in the browser or GitHub.

## C. AI memory summaries

1. Create an API key from your AI provider account.
2. In Vercel → ONE SPACE → Settings → Environment Variables, add `OPENAI_API_KEY` as a sensitive Production variable.
3. Optionally add `OPENAI_MODEL` with `gpt-4.1-mini`.
4. Redeploy. Then open Personal Space → Memory → AI Memory Summaries.

Only the selected saved memories, tasks, notes and reminders are sent when you explicitly press Generate. Passwords, vault files, contacts and finance records are excluded.

## D. First test

- Emergency Access: invite a second account, accept the invitation, request access, and confirm that the emergency information remains hidden until the delay expires.
- Family Sharing: invite a second account, accept the invitation, enable one category, and confirm the member sees only that category.
- Offline Access: prepare an encrypted copy while online, disconnect, open the Offline Access page and unlock it with the passphrase.
- Notifications: subscribe a device, schedule a reminder within the next hour and test after the push secrets and five-minute cron are active.
- Backup: enable a daily backup, then check the backup history after the daily run.
- AI: generate a summary for a date range that contains saved memories or entries.

Do not treat a feature as production-ready until it passes these tests on a second account/device.
