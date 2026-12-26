-- From the security check before release.

-- Says whose account it is, so the terminal can show it: someone who saw the
-- link could have approved it into their own account. The name comes from
-- GitHub's own record, because people can edit their profile data here.
create or replace function public.computer_check(key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name, 'folders', c.folders, 'account', (
    select i.identity_data ->> 'user_name' from auth.identities i
    where i.user_id = c.user_id and i.provider = 'github' limit 1
  ))
  from private.computer_with(key) as c where c.id is not null;
$$;

-- The same as before, with a limit for the whole account, so nobody can fill
-- the database. Ten years on several computers fit in it easily.
create or replace function public.computer_sync(key text, tool text, days jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.computers := private.computer_with(computer_sync.key);
begin
  if c.id is null then return null; end if;
  if jsonb_typeof(computer_sync.days) is distinct from 'array'
    or jsonb_array_length(computer_sync.days) > 500 then
    raise exception 'Not a list of days' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(computer_sync.days) as x
             where private.valid_day(x) is not true) then
    raise exception 'Only daily totals can be stored' using errcode = '22023';
  end if;
  insert into public.days as old (computer_id, tool, d, data)
  select distinct on (x ->> 'd') c.id, computer_sync.tool, (x ->> 'd')::date,
    case when c.folders then x else jsonb_set(x, '{projects}', '{}') end
  from jsonb_array_elements(computer_sync.days) as x
  on conflict on constraint days_pkey do update set data = excluded.data
    where old.data is distinct from excluded.data;
  -- An error undoes the insert too.
  if (select sum(pg_column_size(x.data)) from public.days x
      join public.computers o on o.id = x.computer_id
      where o.user_id = c.user_id) > 20 * 1024 * 1024 then
    raise exception 'The account is full' using errcode = '54000';
  end if;
  update public.computers set synced_at = now() where id = c.id;
  return jsonb_build_object('name', c.name, 'folders', c.folders);
end;
$$;
