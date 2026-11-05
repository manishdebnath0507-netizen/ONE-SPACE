-- Share only the Personal Library bucket; never grant family access to Personal Vault.
drop policy if exists family_shared_user_files_select on public.user_files;
create policy family_shared_user_files_select on public.user_files for select to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=user_files.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_view)
);
drop policy if exists family_shared_user_files_insert on public.user_files;
create policy family_shared_user_files_insert on public.user_files for insert to authenticated with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=user_files.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);
drop policy if exists family_shared_user_files_update on public.user_files;
create policy family_shared_user_files_update on public.user_files for update to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=user_files.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
) with check(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=user_files.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);
drop policy if exists family_shared_user_files_delete on public.user_files;
create policy family_shared_user_files_delete on public.user_files for delete to authenticated using(
 exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=user_files.user_id and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);

drop policy if exists family_members_read_personal_files on storage.objects;
create policy family_members_read_personal_files on storage.objects for select to authenticated using(
 bucket_id='personal-files' and exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=(storage.foldername(name))[1]::uuid and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_view)
);
drop policy if exists family_members_upload_personal_files on storage.objects;
create policy family_members_upload_personal_files on storage.objects for insert to authenticated with check(
 bucket_id='personal-files' and exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=(storage.foldername(name))[1]::uuid and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);
drop policy if exists family_members_update_personal_files on storage.objects;
create policy family_members_update_personal_files on storage.objects for update to authenticated using(
 bucket_id='personal-files' and exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=(storage.foldername(name))[1]::uuid and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
) with check(
 bucket_id='personal-files' and exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=(storage.foldername(name))[1]::uuid and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);
drop policy if exists family_members_delete_personal_files on storage.objects;
create policy family_members_delete_personal_files on storage.objects for delete to authenticated using(
 bucket_id='personal-files' and exists(select 1 from public.family_members m join public.family_share_permissions p on p.member_id=m.id
 where m.owner_id=(storage.foldername(name))[1]::uuid and m.member_user_id=(select auth.uid()) and m.status='active' and p.resource_scope='files' and p.can_edit)
);
