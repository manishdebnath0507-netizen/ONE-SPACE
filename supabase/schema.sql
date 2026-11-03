-- ONE SPACE beta: private per-user file storage.
-- Run this entire script in Supabase Dashboard > SQL Editor.

create table if not exists public.user_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);

alter table public.user_files enable row level security;

drop policy if exists "Users can view their own file records" on public.user_files;
create policy "Users can view their own file records"
on public.user_files for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can add their own file records" on public.user_files;
create policy "Users can add their own file records"
on public.user_files for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own file records" on public.user_files;
create policy "Users can delete their own file records"
on public.user_files for delete to authenticated
using (auth.uid() = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('personal-files', 'personal-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "Users can upload to their own folder" on storage.objects;
create policy "Users can upload to their own folder"
on storage.objects for insert to authenticated
with check (bucket_id = 'personal-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can read their own files" on storage.objects;
create policy "Users can read their own files"
on storage.objects for select to authenticated
using (bucket_id = 'personal-files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own files" on storage.objects;
create policy "Users can delete their own files"
on storage.objects for delete to authenticated
using (bucket_id = 'personal-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- Personal Space productivity entries: notes, tasks and reminders.
create table if not exists public.personal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('note','task','reminder')),
  title text not null,
  body text not null default '',
  due_at timestamptz,
  completed boolean not null default false,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.personal_entries enable row level security;
create index if not exists personal_entries_user_kind_created_idx
  on public.personal_entries (user_id, kind, created_at desc);
create index if not exists user_files_user_created_idx
  on public.user_files (user_id, created_at desc);
drop policy if exists "Users can view their own personal entries" on public.personal_entries;
create policy "Users can view their own personal entries"
  on public.personal_entries for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users can create their own personal entries" on public.personal_entries;
create policy "Users can create their own personal entries"
  on public.personal_entries for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can update their own personal entries" on public.personal_entries;
create policy "Users can update their own personal entries"
  on public.personal_entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop policy if exists "Users can delete their own personal entries" on public.personal_entries;
create policy "Users can delete their own personal entries"
  on public.personal_entries for delete to authenticated
  using ((select auth.uid()) = user_id);
