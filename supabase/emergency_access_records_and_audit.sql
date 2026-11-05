create table if not exists public.emergency_access_records (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 category text not null default 'Emergency information',
 title text not null check(char_length(title) between 1 and 140),
 content text not null default '' check(char_length(content)<=20000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.emergency_access_records enable row level security;
grant select,insert,update,delete on public.emergency_access_records to authenticated;
drop policy if exists emergency_records_owner_select on public.emergency_access_records;
create policy emergency_records_owner_select on public.emergency_access_records for select to authenticated using(owner_id=(select auth.uid()));
drop policy if exists emergency_records_delayed_contact_select on public.emergency_access_records;
create policy emergency_records_delayed_contact_select on public.emergency_access_records for select to authenticated using(
 exists(select 1 from public.emergency_access_requests r join public.emergency_access_contacts c on c.id=r.contact_id
 where r.owner_id=emergency_access_records.owner_id and r.status='pending' and r.available_at<=now()
 and c.contact_user_id=(select auth.uid()) and c.status='accepted')
);
drop policy if exists emergency_records_owner_insert on public.emergency_access_records;
create policy emergency_records_owner_insert on public.emergency_access_records for insert to authenticated with check(owner_id=(select auth.uid()));
drop policy if exists emergency_records_owner_update on public.emergency_access_records;
create policy emergency_records_owner_update on public.emergency_access_records for update to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
drop policy if exists emergency_records_owner_delete on public.emergency_access_records;
create policy emergency_records_owner_delete on public.emergency_access_records for delete to authenticated using(owner_id=(select auth.uid()));
create index if not exists emergency_access_records_owner_idx on public.emergency_access_records(owner_id,updated_at desc);

create table if not exists public.emergency_access_audit (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 contact_id uuid references public.emergency_access_contacts(id) on delete set null,
 request_id uuid references public.emergency_access_requests(id) on delete set null,
 actor_id uuid not null references auth.users(id) on delete cascade,
 action text not null,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.emergency_access_audit enable row level security;
grant select,insert on public.emergency_access_audit to authenticated;
drop policy if exists emergency_audit_select on public.emergency_access_audit;
create policy emergency_audit_select on public.emergency_access_audit for select to authenticated using(owner_id=(select auth.uid()) or actor_id=(select auth.uid()));
drop policy if exists emergency_audit_insert on public.emergency_access_audit;
create policy emergency_audit_insert on public.emergency_access_audit for insert to authenticated with check(actor_id=(select auth.uid()) and (owner_id=(select auth.uid()) or exists(select 1 from public.emergency_access_contacts c where c.id=emergency_access_audit.contact_id and c.owner_id=emergency_access_audit.owner_id and c.contact_user_id=(select auth.uid()) and c.status='accepted')));
create index if not exists emergency_access_audit_owner_idx on public.emergency_access_audit(owner_id,created_at desc);

drop policy if exists emergency_requests_contact_insert on public.emergency_access_requests;
create policy emergency_requests_contact_insert on public.emergency_access_requests for insert to authenticated with check(
 requested_by=(select auth.uid()) and status='pending' and exists(select 1 from public.emergency_access_contacts c
 where c.id=emergency_access_requests.contact_id and c.owner_id=emergency_access_requests.owner_id
 and c.contact_user_id=(select auth.uid()) and c.status='accepted'
 and emergency_access_requests.available_at>=now()+make_interval(hours=>c.delay_hours))
);