alter table public.emergency_access_contacts add column if not exists invite_expires_at timestamptz;
alter table public.family_members add column if not exists invite_expires_at timestamptz;
create or replace function private.accept_emergency_access_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,auth,extensions as $$
declare v_id uuid;
begin
 if auth.uid() is null or length(coalesce(p_token,''))<32 then raise exception 'Invalid invitation.'; end if;
 update public.emergency_access_contacts c set contact_user_id=auth.uid(),status='accepted',accepted_at=now(),updated_at=now(),invite_token_hash=null,invite_expires_at=null
 where c.invite_token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and c.status='invited' and c.contact_user_id is null
 and (c.invite_expires_at is null or c.invite_expires_at>now())
 and lower(c.contact_email)=lower((select u.email from auth.users u where u.id=auth.uid()))
 returning c.id into v_id;
 if v_id is null then raise exception 'Invitation is invalid, expired, already used, or belongs to another email.'; end if;
 return jsonb_build_object('accepted',true,'contact_id',v_id);
end $$;
create or replace function private.accept_family_invite(p_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,auth,extensions as $$
declare v_id uuid;
begin
 if auth.uid() is null or length(coalesce(p_token,''))<32 then raise exception 'Invalid invitation.'; end if;
 update public.family_members m set member_user_id=auth.uid(),status='active',accepted_at=now(),invite_token_hash=null,invite_expires_at=null
 where m.invite_token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and m.status='invited' and m.member_user_id is null
 and (m.invite_expires_at is null or m.invite_expires_at>now())
 and lower(m.member_email)=lower((select u.email from auth.users u where u.id=auth.uid()))
 returning m.id into v_id;
 if v_id is null then raise exception 'Invitation is invalid, expired, already used, or belongs to another email.'; end if;
 return jsonb_build_object('accepted',true,'member_id',v_id);
end $$;