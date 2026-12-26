-- Lets people delete their own account from the site. It takes no arguments, so
-- it can only ever delete the person calling it. Tables that hold their data
-- must reference auth.users with "on delete cascade" to be deleted with it.
--
-- Two of Supabase's own tables don't do that. The login log holds a name and
-- email address, and login attempts can hold a GitHub token, so those rows are
-- deleted here (checked against Supabase Auth v2.200.0).
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not logged in' using errcode = '42501';
  end if;
  delete from auth.audit_log_entries where payload ->> 'actor_id' = me::text;
  delete from auth.flow_state where user_id = me;
  delete from auth.users where id = me;
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
