create extension if not exists pgcrypto;

create table public.access_keys (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique,
  key_last4 text not null,
  prefix text not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  bound_device_id text,
  device_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.portal_sessions (
  id uuid primary key default gen_random_uuid(),
  key_id uuid not null references public.access_keys(id) on delete cascade,
  token_hash text not null unique,
  subscription_hash text not null unique,
  device_id text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index portal_sessions_key_id_idx on public.portal_sessions(key_id);
create index portal_sessions_expiry_idx on public.portal_sessions(expires_at);

create table public.config_files (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (length(display_name) between 1 and 80),
  storage_path text not null unique,
  category text not null default 'UTILITIES'
    check (category in ('VISUAL', 'CONTROLS', 'UTILITIES', 'APPEARANCE')),
  server_region text not null default 'all'
    check (server_region in ('all', 'india', 'frankfurt', 'singapore')),
  uploaded boolean not null default false,
  published boolean not null default false,
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.key_file_assignments (
  key_id uuid not null references public.access_keys(id) on delete cascade,
  file_id uuid not null references public.config_files(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  primary key (key_id, file_id)
);

create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  key_id uuid references public.access_keys(id) on delete set null,
  event_type text not null check (event_type in ('login', 'config_download', 'subscription_fetch')),
  created_at timestamptz not null default now()
);

create index analytics_events_created_at_idx on public.analytics_events(created_at);
create index analytics_events_type_idx on public.analytics_events(event_type);

create table public.login_rate_limits (
  fingerprint text primary key,
  window_started_at timestamptz not null default now(),
  attempt_count integer not null default 0,
  blocked_until timestamptz
);

alter table public.access_keys enable row level security;
alter table public.portal_sessions enable row level security;
alter table public.config_files enable row level security;
alter table public.key_file_assignments enable row level security;
alter table public.admin_users enable row level security;
alter table public.analytics_events enable row level security;
alter table public.login_rate_limits enable row level security;

create or replace function public.bind_access_key_device(
  p_key_id uuid,
  p_device_id text,
  p_device_label text
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed integer;
begin
  update public.access_keys
     set bound_device_id = p_device_id,
         device_label = left(p_device_label, 160),
         updated_at = now()
   where id = p_key_id
     and status = 'active'
     and expires_at > now()
     and (bound_device_id is null or bound_device_id = p_device_id);
  get diagnostics changed = row_count;
  return changed = 1;
end;
$$;

create or replace function public.consume_login_attempt(p_fingerprint text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_record public.login_rate_limits%rowtype;
begin
  insert into public.login_rate_limits(fingerprint)
  values (p_fingerprint)
  on conflict (fingerprint) do nothing;

  select * into current_record
    from public.login_rate_limits
   where fingerprint = p_fingerprint
   for update;

  if current_record.blocked_until is not null and current_record.blocked_until > now() then
    return false;
  end if;

  if current_record.window_started_at <= now() - interval '15 minutes' then
    update public.login_rate_limits
       set window_started_at = now(), attempt_count = 1, blocked_until = null
     where fingerprint = p_fingerprint;
    return true;
  end if;

  update public.login_rate_limits
     set attempt_count = attempt_count + 1,
         blocked_until = case when attempt_count + 1 >= 10
                              then now() + interval '15 minutes'
                              else blocked_until end
   where fingerprint = p_fingerprint
   returning * into current_record;
  return current_record.blocked_until is null or current_record.blocked_until <= now();
end;
$$;

create or replace function public.replace_access_key(
  p_key_id uuid,
  p_key_hash text,
  p_key_last4 text,
  p_prefix text
) returns table(id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_key public.access_keys%rowtype;
  new_id uuid := gen_random_uuid();
begin
  select * into old_key
    from public.access_keys
   where access_keys.id = p_key_id
   for update;
  if not found then
    raise exception 'Key not found';
  end if;

  update public.access_keys
     set status = 'revoked', updated_at = now()
   where access_keys.id = p_key_id;
  delete from public.portal_sessions where key_id = p_key_id;

  insert into public.access_keys(id, key_hash, key_last4, prefix, expires_at)
  values (new_id, p_key_hash, p_key_last4, p_prefix, old_key.expires_at);

  insert into public.key_file_assignments(key_id, file_id)
  select new_id, file_id
    from public.key_file_assignments
   where key_id = p_key_id;

  return query select new_id, old_key.expires_at;
end;
$$;

create or replace function public.set_file_key_assignments(
  p_file_id uuid,
  p_key_ids uuid[]
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.key_file_assignments where file_id = p_file_id;
  insert into public.key_file_assignments(file_id, key_id)
  select p_file_id, selected.key_id
    from unnest(coalesce(p_key_ids, '{}'::uuid[])) as selected(key_id)
  on conflict do nothing;
end;
$$;

revoke all on function public.bind_access_key_device(uuid, text, text) from public, anon, authenticated;
revoke all on function public.consume_login_attempt(text) from public, anon, authenticated;
revoke all on function public.replace_access_key(uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.set_file_key_assignments(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.bind_access_key_device(uuid, text, text) to service_role;
grant execute on function public.consume_login_attempt(text) to service_role;
grant execute on function public.replace_access_key(uuid, text, text, text) to service_role;
grant execute on function public.set_file_key_assignments(uuid, uuid[]) to service_role;

insert into storage.buckets (id, name, public, file_size_limit)
values ('private-configs', 'private-configs', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

-- Intentionally no client policies: only the Edge Functions' service role can
-- access keys, sessions, analytics, assignments, and private configuration files.
