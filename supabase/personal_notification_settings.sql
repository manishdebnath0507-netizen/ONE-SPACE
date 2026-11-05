create table if not exists public.personal_notification_settings (
 user_id uuid primary key references auth.users(id) on delete cascade,
 browser_alerts_enabled boolean not null default false,
 overdue_alerts_enabled boolean not null default true,
 upcoming_alerts_enabled boolean not null default true,
 quiet_hours_enabled boolean not null default false,
 quiet_start time not null default '22:00',
 quiet_end time not null default '07:00',
 updated_at timestamptz not null default now()
);
alter table public.personal_notification_settings enable row level security;
drop policy if exists "Users can read own notification settings" on public.personal_notification_settings;
create policy "Users can read own notification settings" on public.personal_notification_settings for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own notification settings" on public.personal_notification_settings;
create policy "Users can insert own notification settings" on public.personal_notification_settings for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own notification settings" on public.personal_notification_settings;
create policy "Users can update own notification settings" on public.personal_notification_settings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
