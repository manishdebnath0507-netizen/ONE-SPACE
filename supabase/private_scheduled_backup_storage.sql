insert into storage.buckets(id,name,public,file_size_limit)
values('personal-backups','personal-backups',false,262144000)
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit;
drop policy if exists personal_backups_owner_read on storage.objects;
create policy personal_backups_owner_read on storage.objects for select to authenticated
using(bucket_id='personal-backups' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists personal_backups_owner_delete on storage.objects;
create policy personal_backups_owner_delete on storage.objects for delete to authenticated
using(bucket_id='personal-backups' and (storage.foldername(name))[1]=(select auth.uid())::text);