-- Public RPC wrappers are callable only by authenticated users; the underlying
-- SECURITY DEFINER functions remain in the non-exposed private schema.
create or replace function public.accept_emergency_access_invite(p_token text)
returns jsonb language sql security invoker set search_path=pg_catalog,public,private
as $$ select private.accept_emergency_access_invite(p_token); $$;
create or replace function public.accept_family_invite(p_token text)
returns jsonb language sql security invoker set search_path=pg_catalog,public,private
as $$ select private.accept_family_invite(p_token); $$;
revoke all on function public.accept_emergency_access_invite(text) from public,anon;
revoke all on function public.accept_family_invite(text) from public,anon;
grant execute on function public.accept_emergency_access_invite(text) to authenticated;
grant execute on function public.accept_family_invite(text) to authenticated;