-- Secure invite acceptance and emergency request lifecycle guards.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter table public.family_members add column if not exists invite_token_hash text;
drop policy if exists emergency_requests_contact_insert on public.emergency_access_requests;
create policy emergency_requests_contact_insert on public.emergency_access_requests
for insert to authenticated with check (
 requested_by=(select auth.uid()) and status='pending'
 and available_at >= now()+interval '24 hours'
 and exists(select 1 from public.emergency_access_contacts c
  where c.id=emergency_access_requests.contact_id
  and c.owner_id=emergency_access_requests.owner_id
  and c.contact_user_id=(select auth.uid()) and c.status='accepted')
);
create or replace function private.accept_emergency_access_invite(p_token text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,auth,extensions as $$
declare v_id uuid;
begin
 if auth.uid() is null or length(coalesce(p_token,''))<32 then raise exception 'Invalid invitation.'; end if;
 update public.emergency_access_contacts c set contact_user_id=auth.uid(),status='accepted',
 accepted_at=now(),updated_at=now(),invite_token_hash=null
 where c.invite_token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
 and c.status='invited' and c.contact_user_id is null
 and lower(c.contact_email)=lower((select u.email from auth.users u where u.id=auth.uid()))
 returning c.id into v_id;
 if v_id is null then raise exception 'Invitation is invalid, already used, or belongs to another email.'; end if;
 return jsonb_build_object('accepted',true,'contact_id',v_id);
end $$;
create or replace function private.accept_family_invite(p_token text)
returns jsonb language plpgsql security definer
set search_path=pg_catalog,public,auth,extensions as $$
declare v_id uuid;
begin
 if auth.uid() is null or length(coalesce(p_token,''))<32 then raise exception 'Invalid invitation.'; end if;
 update public.family_members m set member_user_id=auth.uid(),status='active',
 accepted_at=now(),invite_token_hash=null
 where m.invite_token_hash=encode(extensions.digest(p_token,'sha256'),'hex')
 and m.status='invited' and m.member_user_id is null
 and lower(m.member_email)=lower((select u.email from auth.users u where u.id=auth.uid()))
 returning m.id into v_id;
 if v_id is null then raise exception 'Invitation is invalid, already used, or belongs to another email.'; end if;
 return jsonb_build_object('accepted',true,'member_id',v_id);
end $$;
revoke all on function private.accept_emergency_access_invite(text) from public,anon;
revoke all on function private.accept_family_invite(text) from public,anon;
grant execute on function private.accept_emergency_access_invite(text) to authenticated;
grant execute on function private.accept_family_invite(text) to authenticated;
create or replace function private.guard_emergency_request_updates()
returns trigger language plpgsql security invoker
set search_path=pg_catalog,public,auth as $$
begin
 if current_setting('request.jwt.claim.role',true)='service_role' then
  if new.status='released' and now()<old.available_at then raise exception 'Emergency access delay has not elapsed.'; end if;
  return new;
 end if;
 if auth.uid()=old.owner_id and new.status='cancelled' and old.status='pending'
 and new.id=old.id and new.contact_id=old.contact_id and new.owner_id=old.owner_id
 and new.requested_by=old.requested_by and new.requested_at=old.requested_at
 and new.available_at=old.available_at then return new; end if;
 raise exception 'Emergency access requests can only be cancelled by the account owner.';
end $$;
drop trigger if exists emergency_request_update_guard on public.emergency_access_requests;
create trigger emergency_request_update_guard before update on public.emergency_access_requests
for each row execute function private.guard_emergency_request_updates();
