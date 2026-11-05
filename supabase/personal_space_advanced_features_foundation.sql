-- ONE SPACE Personal Space advanced feature foundation.
-- All exposed public tables use RLS and owner/member-specific policies.

create table if not exists public.emergency_access_contacts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 contact_user_id uuid references auth.users(id) on delete set null,
 contact_email text not null,
 invite_token_hash text,
 invite_expires_at timestamptz,
 status text not null default 'invited' check(status in ('invited','accepted','revoked')),
 delay_hours integer not null default 72 check(delay_hours between 24 and 720),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists public.emergency_access_requests (
 id uuid primary key default gen_random_uuid(),
 contact_id uuid not null references public.emergency_access_contacts(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 requested_by uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','cancelled','released','denied')),
 requested_at timestamptz not null default now(),
 available_at timestamptz not null,
 cancelled_at timestamptz,
 released_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.family_spaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null default 'My Family',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.family_members (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.family_spaces(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 member_user_id uuid references auth.users(id) on delete set null,
 member_email text not null,
 invite_token_hash text,
 invite_expires_at timestamptz,
 role text not null default 'member' check(role in ('member','child','caregiver')),
 status text not null default 'invited' check(status in ('invited','active','revoked')),
 created_at timestamptz not null default now(),
 accepted_at timestamptz
);
create table if not exists public.family_share_permissions (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references public.family_spaces(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 member_id uuid not null references public.family_members(id) on delete cascade,
 resource_scope text not null check(resource_scope in ('calendar','contacts','tasks','files','memories','emergency_info')),
 can_view boolean not null default false,
 can_edit boolean not null default false,
 created_at timestamptz not null default now(),
 unique(member_id,resource_scope)
);
create table if not exists public.personal_offline_snapshots (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 device_label text not null default 'This device',
 encrypted_payload text not null,
 encryption_salt text not null,
 encryption_iv text not null,
 schema_version integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.personal_push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 endpoint text not null unique,
 p256dh text not null,
 auth_key text not null,
 expiration_time timestamptz,
 created_at timestamptz not null default now(),
 last_used_at timestamptz
);
create table if not exists public.personal_scheduled_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false,
 frequency text not null default 'weekly' check(frequency in ('daily','weekly','monthly')),
 destination text not null default 'private_storage' check(destination='private_storage'),
 include_files boolean not null default true,
 last_run_at timestamptz,
 next_run_at timestamptz,
 updated_at timestamptz not null default now()
);
create table if not exists public.personal_backup_runs (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 status text not null check(status in ('started','completed','failed')),
 storage_path text,
 record_count integer not null default 0,
 file_count integer not null default 0,
 error_message text,
 started_at timestamptz not null default now(),
 completed_at timestamptz
);
create table if not exists public.personal_memory_summaries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 period_start date not null,
 period_end date not null,
 summary text not null,
 source_count integer not null default 0,
 model_label text not null default 'user-generated',
 created_at timestamptz not null default now(),
 check(period_end>=period_start)
);

create index if not exists emergency_access_contacts_owner_idx on public.emergency_access_contacts(owner_id,created_at desc);
create index if not exists emergency_access_requests_owner_idx on public.emergency_access_requests(owner_id,created_at desc);
create unique index if not exists emergency_access_one_pending_request_per_contact on public.emergency_access_requests(contact_id) where status='pending';
create index if not exists family_members_family_idx on public.family_members(family_id,status);
create unique index if not exists family_share_permissions_member_scope_key on public.family_share_permissions(member_id,resource_scope);
create unique index if not exists personal_push_subscriptions_endpoint_key on public.personal_push_subscriptions(endpoint);
create index if not exists personal_backup_runs_owner_idx on public.personal_backup_runs(user_id,started_at desc);
create index if not exists personal_memory_summaries_owner_idx on public.personal_memory_summaries(user_id,created_at desc);

alter table public.emergency_access_contacts enable row level security;
alter table public.emergency_access_requests enable row level security;
alter table public.family_spaces enable row level security;
alter table public.family_members enable row level security;
alter table public.family_share_permissions enable row level security;
alter table public.personal_offline_snapshots enable row level security;
alter table public.personal_push_subscriptions enable row level security;
alter table public.personal_scheduled_backups enable row level security;
alter table public.personal_backup_runs enable row level security;
alter table public.personal_memory_summaries enable row level security;

grant select,insert,update,delete on public.emergency_access_contacts,public.emergency_access_requests,
 public.family_spaces,public.family_members,public.family_share_permissions,
 public.personal_offline_snapshots,public.personal_push_subscriptions,
 public.personal_scheduled_backups,public.personal_memory_summaries to authenticated;
grant select on public.personal_backup_runs to authenticated;

drop policy if exists emergency_contacts_owner_select on public.emergency_access_contacts;
create policy emergency_contacts_owner_select on public.emergency_access_contacts for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists emergency_contacts_owner_insert on public.emergency_access_contacts;
create policy emergency_contacts_owner_insert on public.emergency_access_contacts for insert to authenticated with check(owner_id=(select auth.uid()));
drop policy if exists emergency_contacts_owner_update on public.emergency_access_contacts;
create policy emergency_contacts_owner_update on public.emergency_access_contacts for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists emergency_contacts_owner_delete on public.emergency_access_contacts;
create policy emergency_contacts_owner_delete on public.emergency_access_contacts for delete to authenticated using(owner_id=(select auth.uid()));
drop policy if exists emergency_contacts_contact_select on public.emergency_access_contacts;
create policy emergency_contacts_contact_select on public.emergency_access_contacts for select to authenticated using(contact_user_id=(select auth.uid()) and status='accepted');

drop policy if exists emergency_requests_owner_select on public.emergency_access_requests;
create policy emergency_requests_owner_select on public.emergency_access_requests for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists emergency_requests_owner_update on public.emergency_access_requests;
create policy emergency_requests_owner_update on public.emergency_access_requests for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists emergency_requests_contact_select on public.emergency_access_requests;
create policy emergency_requests_contact_select on public.emergency_access_requests for select to authenticated using(exists(select 1 from public.emergency_access_contacts c where c.id=emergency_access_requests.contact_id and c.contact_user_id=(select auth.uid()) and c.status='accepted'));
drop policy if exists emergency_requests_contact_insert on public.emergency_access_requests;
create policy emergency_requests_contact_insert on public.emergency_access_requests for insert to authenticated with check(
 requested_by=(select auth.uid()) and status='pending' and exists(select 1 from public.emergency_access_contacts c
 where c.id=emergency_access_requests.contact_id and c.owner_id=emergency_access_requests.owner_id
 and c.contact_user_id=(select auth.uid()) and c.status='accepted'
 and emergency_access_requests.available_at>=now()+make_interval(hours=>c.delay_hours))
);

drop policy if exists family_spaces_owner_all on public.family_spaces;
create policy family_spaces_owner_all on public.family_spaces for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists family_members_owner_all on public.family_members;
create policy family_members_owner_all on public.family_members for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists family_members_self_select on public.family_members;
create policy family_members_self_select on public.family_members for select to authenticated using(member_user_id=(select auth.uid()) and status='active');
drop policy if exists family_permissions_owner_all on public.family_share_permissions;
create policy family_permissions_owner_all on public.family_share_permissions for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists family_permissions_member_select on public.family_share_permissions;
create policy family_permissions_member_select on public.family_share_permissions for select to authenticated using(exists(select 1 from public.family_members m where m.id=family_share_permissions.member_id and m.member_user_id=(select auth.uid()) and m.status='active'));

drop policy if exists offline_snapshots_owner_all on public.personal_offline_snapshots;
create policy offline_snapshots_owner_all on public.personal_offline_snapshots for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists push_subscriptions_owner_all on public.personal_push_subscriptions;
create policy push_subscriptions_owner_all on public.personal_push_subscriptions for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists scheduled_backups_owner_all on public.personal_scheduled_backups;
create policy scheduled_backups_owner_all on public.personal_scheduled_backups for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
drop policy if exists backup_runs_owner_select on public.personal_backup_runs;
create policy backup_runs_owner_select on public.personal_backup_runs for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists memory_summaries_owner_all on public.personal_memory_summaries;
create policy memory_summaries_owner_all on public.personal_memory_summaries for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
