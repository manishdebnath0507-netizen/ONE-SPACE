alter table public.personal_notification_settings add column if not exists timezone text not null default 'Asia/Kolkata';
create table if not exists public.personal_push_deliveries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 entry_id uuid not null references public.personal_entries(id) on delete cascade,
 due_at timestamptz not null,
 alert_type text not null check(alert_type in ('upcoming','overdue')),
 sent_at timestamptz not null default now(),
 unique(user_id,entry_id,due_at,alert_type)
);
alter table public.personal_push_deliveries enable row level security;
grant select on public.personal_push_deliveries to authenticated;
drop policy if exists push_deliveries_owner_select on public.personal_push_deliveries;
create policy push_deliveries_owner_select on public.personal_push_deliveries for select to authenticated using(user_id=(select auth.uid()));
