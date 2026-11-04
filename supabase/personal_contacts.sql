create table if not exists public.personal_contacts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 full_name text not null,
 email text not null default '',
 phone text not null default '',
 company text not null default '',
 notes text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists personal_contacts_user_name_idx on public.personal_contacts(user_id, full_name);
alter table public.personal_contacts enable row level security;
revoke all on table public.personal_contacts from anon, authenticated;
grant select, insert, update, delete on table public.personal_contacts to authenticated;
drop policy if exists personal_contacts_select_own on public.personal_contacts;
create policy personal_contacts_select_own on public.personal_contacts for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists personal_contacts_insert_own on public.personal_contacts;
create policy personal_contacts_insert_own on public.personal_contacts for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists personal_contacts_update_own on public.personal_contacts;
create policy personal_contacts_update_own on public.personal_contacts for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists personal_contacts_delete_own on public.personal_contacts;
create policy personal_contacts_delete_own on public.personal_contacts for delete to authenticated using ((select auth.uid())=user_id);