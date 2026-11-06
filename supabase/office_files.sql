create table if not exists public.office_files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  app_type text not null check (app_type in ('doc','sheet','slides')),
  title text not null check (char_length(title) between 1 and 180),
  content jsonb not null default '{}'::jsonb,
  is_starred boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint office_files_scope_check check (
    (workspace_id is null and owner_id is not null and created_by is null)
    or (workspace_id is not null and owner_id is null and created_by is not null)
  )
);
create index if not exists office_files_owner_updated_idx on public.office_files(owner_id, updated_at desc) where workspace_id is null;
create index if not exists office_files_workspace_updated_idx on public.office_files(workspace_id, updated_at desc) where workspace_id is not null;
alter table public.office_files enable row level security;
drop policy if exists "office files read own or workspace" on public.office_files;
create policy "office files read own or workspace" on public.office_files for select to authenticated using (
 (workspace_id is null and owner_id = (select auth.uid())) or
 (workspace_id is not null and exists (select 1 from public.workspace_members wm where wm.workspace_id=office_files.workspace_id and wm.user_id=(select auth.uid())))
);
drop policy if exists "office files create own or workspace" on public.office_files;
create policy "office files create own or workspace" on public.office_files for insert to authenticated with check (
 (workspace_id is null and owner_id=(select auth.uid()) and created_by is null) or
 (workspace_id is not null and owner_id is null and created_by=(select auth.uid()) and exists (select 1 from public.workspace_members wm where wm.workspace_id=office_files.workspace_id and wm.user_id=(select auth.uid())))
);
drop policy if exists "office files update own or permitted workspace" on public.office_files;
create policy "office files update own or permitted workspace" on public.office_files for update to authenticated
using (
 (workspace_id is null and owner_id=(select auth.uid())) or
 (workspace_id is not null and (created_by=(select auth.uid()) or exists (select 1 from public.workspace_members wm where wm.workspace_id=office_files.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','manager'))))
)
with check (
 (workspace_id is null and owner_id=(select auth.uid()) and created_by is null) or
 (workspace_id is not null and owner_id is null and (created_by=(select auth.uid()) or exists (select 1 from public.workspace_members wm where wm.workspace_id=office_files.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','manager'))))
);
drop policy if exists "office files delete own or permitted workspace" on public.office_files;
create policy "office files delete own or permitted workspace" on public.office_files for delete to authenticated using (
 (workspace_id is null and owner_id=(select auth.uid())) or
 (workspace_id is not null and (created_by=(select auth.uid()) or exists (select 1 from public.workspace_members wm where wm.workspace_id=office_files.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin','manager'))))
);
grant select,insert,update,delete on public.office_files to authenticated;
