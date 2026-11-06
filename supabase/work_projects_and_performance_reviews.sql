-- ONE SPACE Work Space project delivery and performance review module.
alter table public.workspace_projects
  add column if not exists due_at timestamptz,
  add column if not exists department text;

create table if not exists public.workspace_performance_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  employee_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  review_period text not null default 'Monthly',
  rating integer not null check (rating between 1 and 5),
  strengths text not null default '',
  improvement_areas text not null default '',
  next_goals text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists workspace_performance_reviews_employee_idx
  on public.workspace_performance_reviews(workspace_id, employee_id, created_at desc);
alter table public.workspace_performance_reviews enable row level security;

create policy workspace_performance_reviews_read_scoped
on public.workspace_performance_reviews for select to authenticated
using (
  employee_id = (select auth.uid())
  or private.is_workspace_ceo(workspace_id)
  or private.manages_workspace_user(workspace_id, employee_id)
);

create policy workspace_performance_reviews_insert_scoped
on public.workspace_performance_reviews for insert to authenticated
with check (
  reviewer_id = (select auth.uid())
  and (private.is_workspace_ceo(workspace_id) or private.manages_workspace_user(workspace_id, employee_id))
);

create policy workspace_performance_reviews_update_reviewer
on public.workspace_performance_reviews for update to authenticated
using (reviewer_id = (select auth.uid()) and (private.is_workspace_ceo(workspace_id) or private.manages_workspace_user(workspace_id, employee_id)))
with check (reviewer_id = (select auth.uid()) and (private.is_workspace_ceo(workspace_id) or private.manages_workspace_user(workspace_id, employee_id)));

create policy workspace_performance_reviews_delete_reviewer
on public.workspace_performance_reviews for delete to authenticated
using (reviewer_id = (select auth.uid()) and (private.is_workspace_ceo(workspace_id) or private.manages_workspace_user(workspace_id, employee_id)));

grant select, insert, update, delete on public.workspace_performance_reviews to authenticated;
grant select, insert, update on public.workspace_projects to authenticated;
