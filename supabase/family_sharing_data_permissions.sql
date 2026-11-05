-- Family member read/write access is controlled by per-resource permissions.
drop policy if exists family_spaces_member_select on public.family_spaces;
create policy family_spaces_member_select on public.family_spaces for select to authenticated using(
 exists(select 1 from public.family_members m where m.family_id=family_spaces.id and m.member_user_id=(select auth.uid()) and m.status='active')
);
drop policy if exists family_shared_entries_select on public.personal_entries;
create policy family_shared_entries_select on public.personal_entries for select to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_entries.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.can_view
 and ((p.resource_scope='tasks' and personal_entries.kind='task') or (p.resource_scope='calendar' and personal_entries.due_at is not null)))
);
drop policy if exists family_shared_entries_insert on public.personal_entries;
create policy family_shared_entries_insert on public.personal_entries for insert to authenticated with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_entries.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.can_edit
 and ((p.resource_scope='tasks' and personal_entries.kind='task') or (p.resource_scope='calendar' and personal_entries.due_at is not null)))
);
drop policy if exists family_shared_entries_update on public.personal_entries;
create policy family_shared_entries_update on public.personal_entries for update to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_entries.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.can_edit
 and ((p.resource_scope='tasks' and personal_entries.kind='task') or (p.resource_scope='calendar' and personal_entries.due_at is not null)))
) with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_entries.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.can_edit
 and ((p.resource_scope='tasks' and personal_entries.kind='task') or (p.resource_scope='calendar' and personal_entries.due_at is not null)))
);
drop policy if exists family_shared_entries_delete on public.personal_entries;
create policy family_shared_entries_delete on public.personal_entries for delete to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_entries.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.can_edit
 and ((p.resource_scope='tasks' and personal_entries.kind='task') or (p.resource_scope='calendar' and personal_entries.due_at is not null)))
);
drop policy if exists family_shared_contacts_select on public.personal_contacts;
create policy family_shared_contacts_select on public.personal_contacts for select to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_contacts.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='contacts' and p.can_view)
);
drop policy if exists family_shared_contacts_insert on public.personal_contacts;
create policy family_shared_contacts_insert on public.personal_contacts for insert to authenticated with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_contacts.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='contacts' and p.can_edit)
);
drop policy if exists family_shared_contacts_update on public.personal_contacts;
create policy family_shared_contacts_update on public.personal_contacts for update to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_contacts.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='contacts' and p.can_edit)
) with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_contacts.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='contacts' and p.can_edit)
);
drop policy if exists family_shared_contacts_delete on public.personal_contacts;
create policy family_shared_contacts_delete on public.personal_contacts for delete to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_contacts.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='contacts' and p.can_edit)
);
drop policy if exists family_shared_memories_select on public.personal_memories;
create policy family_shared_memories_select on public.personal_memories for select to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_memories.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='memories' and p.can_view)
);
drop policy if exists family_shared_memories_insert on public.personal_memories;
create policy family_shared_memories_insert on public.personal_memories for insert to authenticated with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_memories.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='memories' and p.can_edit)
);
drop policy if exists family_shared_memories_update on public.personal_memories;
create policy family_shared_memories_update on public.personal_memories for update to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_memories.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='memories' and p.can_edit)
) with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_memories.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='memories' and p.can_edit)
);
drop policy if exists family_shared_memories_delete on public.personal_memories;
create policy family_shared_memories_delete on public.personal_memories for delete to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=personal_memories.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='memories' and p.can_edit)
);
drop policy if exists family_shared_emergency_info_select on public.emergency_access_records;
create policy family_shared_emergency_info_select on public.emergency_access_records for select to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=emergency_access_records.owner_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='emergency_info' and p.can_view)
);
drop policy if exists family_shared_emergency_info_insert on public.emergency_access_records;
create policy family_shared_emergency_info_insert on public.emergency_access_records for insert to authenticated with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=emergency_access_records.owner_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='emergency_info' and p.can_edit)
);
drop policy if exists family_shared_emergency_info_update on public.emergency_access_records;
create policy family_shared_emergency_info_update on public.emergency_access_records for update to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=emergency_access_records.owner_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='emergency_info' and p.can_edit)
) with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=emergency_access_records.owner_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='emergency_info' and p.can_edit)
);
drop policy if exists family_shared_emergency_info_delete on public.emergency_access_records;
create policy family_shared_emergency_info_delete on public.emergency_access_records for delete to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=emergency_access_records.owner_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='emergency_info' and p.can_edit)
);
