-- A claimed, unverified email is not proof of identity. Require a separately shared secret.
begin;
create schema if not exists lifelock_private;
revoke all on schema lifelock_private from public, anon;
grant usage on schema lifelock_private to authenticated;
create or replace function lifelock_private.accept_partner_invite(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); matched uuid;
begin
  if uid is null or p_code is null or p_code !~ '^[A-F0-9]{12,32}$' then return false; end if;
  update public.lifelock_partner_links
  set partner_user_id=uid, status='accepted', accepted_at=now()
  where invite_code=p_code and partner_user_id is null and status='pending'
    and owner_user_id<>uid and lower(partner_email)=lower(coalesce(auth.jwt()->>'email',''))
    and created_at > now()-interval '7 days'
  returning id into matched;
  return matched is not null;
end; $$;
revoke all on function lifelock_private.accept_partner_invite(text) from public, anon;
grant execute on function lifelock_private.accept_partner_invite(text) to authenticated;
create or replace function public.lifelock_accept_partner_invite(p_code text)
returns boolean language sql security invoker set search_path='' as $$
  select lifelock_private.accept_partner_invite(p_code);
$$;
revoke all on function public.lifelock_accept_partner_invite(text) from public, anon;
grant execute on function public.lifelock_accept_partner_invite(text) to authenticated;
-- Remove existing email-based read and accept privileges.
do $$ declare p record; begin
 for p in select policyname from pg_policies where schemaname='public' and tablename='lifelock_partner_links' and cmd in ('SELECT','UPDATE') loop
   execute format('drop policy %I on public.lifelock_partner_links',p.policyname);
 end loop;
end $$;
create policy lifelock_links_by_account on public.lifelock_partner_links for select to authenticated
using ((select auth.uid())=owner_user_id or ((select auth.uid())=partner_user_id and status='accepted'));
revoke update on public.lifelock_partner_links from authenticated;
revoke update on public.lifelock_unlock_requests from authenticated;
grant update(status,resolved_at) on public.lifelock_unlock_requests to authenticated;
commit;