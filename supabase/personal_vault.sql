-- Personal Vault: private per-user storage with two separate vault categories.
-- Run this migration in Supabase Dashboard > SQL Editor.

create table if not exists public.vault_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vault_type text not null check (vault_type in ('important','private')),
  name text not null,
  storage_path text not null unique,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists vault_files_user_type_created_idx
  on public.vault_files(user_id, vault_type, created_at desc);

alter table public.vault_files enable row level security;
revoke all on table public.vault_files from anon, authenticated;
grant select, insert, delete on table public.vault_files to authenticated;

drop policy if exists vault_files_select_own on public.vault_files;
create policy vault_files_select_own on public.vault_files
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists vault_files_insert_own on public.vault_files;
create policy vault_files_insert_own on public.vault_files
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists vault_files_delete_own on public.vault_files;
create policy vault_files_delete_own on public.vault_files
  for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit)
values ('personal-vault', 'personal-vault', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists vault_upload_own_folder on storage.objects;
create policy vault_upload_own_folder on storage.objects
  for insert to authenticated with check (
    bucket_id = 'personal-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists vault_read_own_folder on storage.objects;
create policy vault_read_own_folder on storage.objects
  for select to authenticated using (
    bucket_id = 'personal-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists vault_delete_own_folder on storage.objects;
create policy vault_delete_own_folder on storage.objects
  for delete to authenticated using (
    bucket_id = 'personal-vault'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );


-- Expanded Personal Vault metadata and organisation.
alter table public.vault_files
  add column if not exists original_mime_type text,
  add column if not exists is_encrypted boolean not null default false,
  add column if not exists encryption_salt text,
  add column if not exists encryption_iv text,
  add column if not exists folder_name text not null default 'My files',
  add column if not exists category text not null default 'Other',
  add column if not exists is_favorite boolean not null default false,
  add column if not exists updated_at timestamptz not null default now();

grant update on table public.vault_files to authenticated;
drop policy if exists vault_files_update_own on public.vault_files;
create policy vault_files_update_own on public.vault_files for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.vault_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verification_salt text not null,
  verification_iv text not null,
  verification_ciphertext text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.vault_settings enable row level security;
revoke all on table public.vault_settings from anon, authenticated;
grant select, insert, update on table public.vault_settings to authenticated;
drop policy if exists vault_settings_select_own on public.vault_settings;
create policy vault_settings_select_own on public.vault_settings for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists vault_settings_insert_own on public.vault_settings;
create policy vault_settings_insert_own on public.vault_settings for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists vault_settings_update_own on public.vault_settings;
create policy vault_settings_update_own on public.vault_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.vault_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vault_type text not null check (vault_type in ('important','private')),
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique(user_id, vault_type, name)
);
alter table public.vault_folders enable row level security;
revoke all on table public.vault_folders from anon, authenticated;
grant select, insert, update, delete on table public.vault_folders to authenticated;
drop policy if exists vault_folders_select_own on public.vault_folders;
create policy vault_folders_select_own on public.vault_folders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists vault_folders_insert_own on public.vault_folders;
create policy vault_folders_insert_own on public.vault_folders for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists vault_folders_update_own on public.vault_folders;
create policy vault_folders_update_own on public.vault_folders for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists vault_folders_delete_own on public.vault_folders;
create policy vault_folders_delete_own on public.vault_folders for delete to authenticated using ((select auth.uid()) = user_id);
