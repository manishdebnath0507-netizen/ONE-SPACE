-- ONE SPACE Work Space: role-specific portals and team scoping.
-- This SQL is also applied to the connected Supabase project.

alter table public.workspace_members
  add column if not exists manager_id uuid references auth.users(id) on delete set null,
  add column if not exists department text,
  add column if not exists job_title text,
  add column if not exists display_name text;

create index if not exists workspace_members_workspace_manager_idx
  on public.workspace_members(workspace_id, manager_id);
create index if not exists workspace_members_workspace_role_idx
  on public.workspace_members(workspace_id, role);

create or replace function private.is_workspace_ceo(target_workspace uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog
as $function$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = target_workspace
      and m.user_id = (select auth.uid())
      and m.role in ('owner','admin')
  ) or exists (
    select 1 from public.workspaces w
    where w.id = target_workspace and w.owner_id = (select auth.uid())
  );
$function$;

create or replace function private.manages_workspace_user(target_workspace uuid, target_user uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog
as $function$
  select target_user is not null and exists (
    select 1
    from public.workspace_members manager
    join public.workspace_members employee
      on employee.workspace_id = manager.workspace_id
    where manager.workspace_id = target_workspace
      and manager.user_id = (select auth.uid())
      and manager.role = 'manager'
      and employee.user_id = target_user
      and employee.role = 'member'
      and employee.manager_id = manager.user_id
  );
$function$;

create or replace function private.can_view_workspace_task(target_workspace uuid, target_assignee uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog
as $function$
  select private.is_workspace_ceo(target_workspace)
    or target_assignee = (select auth.uid())
    or private.manages_workspace_user(target_workspace, target_assignee);
$function$;

create or replace function private.can_view_workspace_leave(target_workspace uuid, target_user uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog
as $function$
  select private.is_workspace_ceo(target_workspace)
    or target_user = (select auth.uid())
    or private.manages_workspace_user(target_workspace, target_user);
$function$;

grant execute on function private.is_workspace_ceo(uuid) to authenticated;
grant execute on function private.manages_workspace_user(uuid, uuid) to authenticated;
grant execute on function private.can_view_workspace_task(uuid, uuid) to authenticated;
grant execute on function private.can_view_workspace_leave(uuid, uuid) to authenticated;

drop policy if exists workspace_members_select_member on public.workspace_members;
create policy workspace_members_select_scoped on public.workspace_members
for select to authenticated
using (
  private.is_workspace_ceo(workspace_id)
  or user_id = (select auth.uid())
  or private.manages_workspace_user(workspace_id, user_id)
);

drop policy if exists workspace_tasks_select_member on public.workspace_tasks;
create policy workspace_tasks_select_scoped on public.workspace_tasks
for select to authenticated
using (private.can_view_workspace_task(workspace_id, assigned_to));

drop policy if exists workspace_tasks_insert_manager on public.workspace_tasks;
create policy workspace_tasks_insert_scoped on public.workspace_tasks
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and (
    private.is_workspace_ceo(workspace_id)
    or (
      private.has_workspace_role(workspace_id, array['manager']::text[])
      and (
        assigned_to = (select auth.uid())
        or private.manages_workspace_user(workspace_id, assigned_to)
      )
    )
  )
);

drop policy if exists workspace_tasks_update_assigned_or_manager on public.workspace_tasks;
create policy workspace_tasks_update_scoped on public.workspace_tasks
for update to authenticated
using (
  private.is_workspace_ceo(workspace_id)
  or assigned_to = (select auth.uid())
  or private.manages_workspace_user(workspace_id, assigned_to)
)
with check (
  private.is_workspace_ceo(workspace_id)
  or assigned_to = (select auth.uid())
  or private.manages_workspace_user(workspace_id, assigned_to)
);

drop policy if exists workspace_tasks_delete_manager_only on public.workspace_tasks;
create policy workspace_tasks_delete_scoped on public.workspace_tasks
for delete to authenticated
using (
  private.is_workspace_ceo(workspace_id)
  or private.manages_workspace_user(workspace_id, assigned_to)
);

drop policy if exists workspace_daily_updates_read on public.workspace_daily_updates;
create policy workspace_daily_updates_read_scoped on public.workspace_daily_updates
for select to authenticated
using (
  user_id = (select auth.uid())
  or private.manages_workspace_user(workspace_id, user_id)
  or private.is_workspace_ceo(workspace_id)
);

drop policy if exists workspace_leave_requests_read on public.workspace_leave_requests;
create policy workspace_leave_requests_read_scoped on public.workspace_leave_requests
for select to authenticated
using (private.can_view_workspace_leave(workspace_id, user_id));

drop policy if exists workspace_leave_requests_update_manager on public.workspace_leave_requests;
create policy workspace_leave_requests_update_scoped on public.workspace_leave_requests
for update to authenticated
using (
  private.is_workspace_ceo(workspace_id)
  or private.manages_workspace_user(workspace_id, user_id)
)
with check (
  private.is_workspace_ceo(workspace_id)
  or private.manages_workspace_user(workspace_id, user_id)
);

drop policy if exists workspace_attendance_select_self_or_manager on public.workspace_attendance;
create policy workspace_attendance_select_scoped on public.workspace_attendance
for select to authenticated
using (
  user_id = (select auth.uid())
  or private.manages_workspace_user(workspace_id, user_id)
  or private.is_workspace_ceo(workspace_id)
);
