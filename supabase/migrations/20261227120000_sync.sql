-- Daily totals, synced from people's computers by `npx tokai-cli login`.
--
-- A computer has its own key, which only it knows: the database keeps a hash.
-- With that key it can add its own totals and read them back, nothing else.
-- People reach their computers and days through their login, and only their own.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.computers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Scrambled hardware ID, so connecting the same computer again reuses its row.
  machine text not null check (machine ~ '^[0-9a-f]{64}$'),
  name text not null check (char_length(name) between 1 and 64 and name !~ '[[:cntrl:]]'),
  -- Whether folder names may be stored.
  folders boolean not null default true,
  -- SHA-256 of the computer's key. Null once it has disconnected.
  key_hash bytea unique,
  created_at timestamptz not null default now(),
  synced_at timestamptz,
  unique (user_id, machine)
);

create table public.days (
  computer_id uuid not null references public.computers (id) on delete cascade,
  tool text not null check (tool in ('claude-code', 'codex', 'gemini-cli', 'cursor', 'copilot')),
  d date not null,
  -- A DayV2 from src/lib/payload.ts, checked by private.valid_day.
  data jsonb not null,
  primary key (computer_id, tool, d)
);

alter table public.computers enable row level security;
alter table public.days enable row level security;
revoke all on public.computers, public.days from public, anon, authenticated;

grant select (id, user_id, name, folders, created_at, synced_at), delete
  on public.computers to authenticated;
grant select on public.days to authenticated;

create policy "People see their own computers" on public.computers
  for select to authenticated using (user_id = (select auth.uid()));
create policy "People remove their own computers" on public.computers
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "People see their own days" on public.days
  for select to authenticated using (
    computer_id in (select id from public.computers where user_id = (select auth.uid()))
  );

-- Checks ---------------------------------------------------------------------
-- The site checks days too, but anyone can call this database directly.

create function private.is_count(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v) = 'number'
    then v::numeric between 0 and 1e13 and v::numeric = trunc(v::numeric)
    else false end;
$$;

-- A short name on one line. Slashes, quotes and brackets are out, so paths and
-- code don't fit.
create function private.is_label(v text) returns boolean
language sql immutable set search_path = '' as $$
  select char_length(v) between 1 and 64 and v !~ '[[:cntrl:]/\\<>{}"''`;=]';
$$;

create function private.valid_day(x jsonb) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  k text;
  v jsonb;
  usage_keys constant text[] := array['n', 'in', 'out', 'cw5', 'cw1', 'cr'];
begin
  if x is null or jsonb_typeof(x) <> 'object' or octet_length(x::text) > 32768 then
    return false;
  end if;
  if x - array['d', 'prompts', 'sessions', 'in', 'out', 'cw', 'cr', 'models', 'projects', 'h', 'partial']
    <> '{}'::jsonb then
    return false;
  end if;
  if jsonb_typeof(x -> 'd') is distinct from 'string' or x ->> 'd' !~ '^\d{4}-\d{2}-\d{2}$'
    or (x ->> 'd')::date not between date '2020-01-01' and current_date + 2 then
    return false;
  end if;
  foreach k in array array['prompts', 'sessions', 'in', 'out', 'cw', 'cr'] loop
    if private.is_count(x -> k) is not true then return false; end if;
  end loop;
  if x ? 'partial' and jsonb_typeof(x -> 'partial') <> 'boolean' then return false; end if;

  if jsonb_typeof(x -> 'h') is distinct from 'array' or jsonb_array_length(x -> 'h') <> 24 then
    return false;
  end if;
  for v in select * from jsonb_array_elements(x -> 'h') loop
    if private.is_count(v) is not true then return false; end if;
  end loop;

  if jsonb_typeof(x -> 'projects') is distinct from 'object' then return false; end if;
  for k, v in select * from jsonb_each(x -> 'projects') loop
    if not private.is_label(k) or private.is_count(v) is not true then return false; end if;
  end loop;

  if jsonb_typeof(x -> 'models') is distinct from 'object' then return false; end if;
  for k, v in select * from jsonb_each(x -> 'models') loop
    if not private.is_label(k) or jsonb_typeof(v) <> 'object' or not v ?& usage_keys
      or v - usage_keys <> '{}'::jsonb then
      return false;
    end if;
    if exists (select 1 from jsonb_each(v) as u where private.is_count(u.value) is not true) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

-- For people, with their login -----------------------------------------------

-- Connects a computer, or reconnects one. Its earlier days stay.
create function public.link_computer(key_hash text, machine text, name text, folders boolean)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  computer uuid;
begin
  if me is null then
    raise exception 'Not logged in' using errcode = '42501';
  end if;
  if link_computer.key_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Not a key' using errcode = '22023';
  end if;
  if (select count(*) from public.computers c
      where c.user_id = me and c.machine <> link_computer.machine) >= 20 then
    raise exception 'Too many computers' using errcode = '54000';
  end if;
  insert into public.computers as c (user_id, machine, name, folders, key_hash)
  values (me, link_computer.machine, btrim(link_computer.name), link_computer.folders,
    decode(link_computer.key_hash, 'hex'))
  on conflict on constraint computers_user_id_machine_key do update
    set name = excluded.name, folders = excluded.folders, key_hash = excluded.key_hash
  returning c.id into computer;
  if not link_computer.folders then
    update public.days set data = jsonb_set(data, '{projects}', '{}')
    where computer_id = computer and data -> 'projects' <> '{}'::jsonb;
  end if;
  return computer;
end;
$$;

-- Turning folder names off also deletes the ones already stored.
create function public.set_folders(computer uuid, keep boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.computers set folders = keep
  where id = computer and user_id = (select auth.uid());
  if found and not keep then
    update public.days set data = jsonb_set(data, '{projects}', '{}')
    where computer_id = computer and data -> 'projects' <> '{}'::jsonb;
  end if;
end;
$$;

-- Everything at once, so a long history isn't cut off at the API's row limit.
-- Runs as the person asking, so the policies above decide what they get.
create function public.my_stats() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'computers', (
      select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'folders', folders,
        'since', created_at, 'synced', synced_at) order by created_at), '[]')
      from public.computers
    ),
    'days', (
      select coalesce(jsonb_agg(jsonb_build_object('tool', tool, 'day', data)
        order by d, tool, computer_id), '[]')
      from public.days
    )
  );
$$;

-- For computers, with their key ----------------------------------------------

create function private.computer_with(key text) returns public.computers
language sql stable set search_path = '' as $$
  select * from public.computers where key_hash = sha256(convert_to(key, 'UTF8'));
$$;

-- Null when the key doesn't belong to a connected computer.
create function public.computer_check(key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', c.name, 'folders', c.folders)
  from private.computer_with(key) as c where c.id is not null;
$$;

-- What this computer has stored, to get its history back after a reinstall.
create function public.computer_days(key text, tool text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.data order by x.d), '[]') from public.days x
  where x.computer_id = (private.computer_with(computer_days.key)).id
    and x.tool = computer_days.tool;
$$;

-- Stores days, replacing the ones this computer sent before. Never adds up.
create function public.computer_sync(key text, tool text, days jsonb) returns jsonb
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
  update public.computers set synced_at = now() where id = c.id;
  return jsonb_build_object('name', c.name, 'folders', c.folders);
end;
$$;

-- Disconnects. The days stay in the account until they're removed there.
create function public.computer_unlink(key text) returns void
language sql security definer set search_path = '' as $$
  update public.computers set key_hash = null
  where id = (private.computer_with(computer_unlink.key)).id;
$$;

-- Who can call what ------------------------------------------------------------

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.link_computer(text, text, text, boolean), public.set_folders(uuid, boolean),
  public.my_stats(), public.computer_check(text), public.computer_days(text, text),
  public.computer_sync(text, text, jsonb), public.computer_unlink(text)
  from public, anon, authenticated;
grant execute on function
  public.link_computer(text, text, text, boolean), public.set_folders(uuid, boolean),
  public.my_stats()
  to authenticated;
grant execute on function
  public.computer_check(text), public.computer_days(text, text),
  public.computer_sync(text, text, jsonb), public.computer_unlink(text)
  to anon;
