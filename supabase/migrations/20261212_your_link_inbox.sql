-- "Your link" backend. Applied to Supabase project reality-check (auhmomlvfkylfjopzyrf).
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Accounts: no password; each device holds a random secret (only its hash is stored).
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  name text not null check (char_length(name) between 2 and 20),
  age int not null check (age between 18 and 99),
  secret_hash text not null,
  created_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  to_id uuid not null references public.accounts(id) on delete cascade,
  from_id uuid not null references public.accounts(id) on delete cascade,
  prompt_id text not null default 'ama' check (char_length(prompt_id) <= 20),
  prompt_text text check (char_length(prompt_text) <= 120),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  anon boolean not null default true,
  created_at timestamptz not null default now()
);
create index messages_to_idx on public.messages (to_id, created_at desc);
create index messages_from_idx on public.messages (from_id, created_at desc);

create table public.blocks (
  owner_id uuid not null references public.accounts(id) on delete cascade,
  blocked_id uuid not null references public.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- Locked down: no direct table access at all; only the functions below.
alter table public.accounts enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
revoke all on public.accounts, public.messages, public.blocks from anon, authenticated;

create function private.check_secret(p_id uuid, p_secret text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_id is null or p_secret is null or not exists (
    select 1 from public.accounts
    where id = p_id and secret_hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')
  ) then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
end $$;
revoke all on function private.check_secret(uuid, text) from public, anon, authenticated;

create function public.create_account(p_name text, p_username text, p_age int) returns json
language plpgsql security definer set search_path = '' as $$
declare v_secret text := encode(extensions.gen_random_bytes(32), 'hex'); v_id uuid;
begin
  insert into public.accounts (name, username, age, secret_hash)
  values (btrim(p_name), lower(btrim(p_username)), p_age, encode(extensions.digest(v_secret, 'sha256'), 'hex'))
  returning id into v_id;
  return json_build_object('id', v_id, 'secret', v_secret, 'username', lower(btrim(p_username)));
exception when unique_violation then
  raise exception 'username_taken' using errcode = '23505';
end $$;

create function public.set_username(p_id uuid, p_secret text, p_username text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  update public.accounts set username = lower(btrim(p_username)) where id = p_id;
  return json_build_object('username', lower(btrim(p_username)));
exception when unique_violation then
  raise exception 'username_taken' using errcode = '23505';
end $$;

create function public.get_profile(p_username text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('username', username, 'name', name)
  from public.accounts where username = lower(btrim(p_username));
$$;

create function public.send_message(p_from uuid, p_secret text, p_to_username text, p_body text,
  p_anon boolean, p_prompt_id text, p_prompt_text text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_to uuid;
begin
  perform private.check_secret(p_from, p_secret);
  select id into v_to from public.accounts where username = lower(btrim(p_to_username));
  if v_to is null then raise exception 'no_such_user' using errcode = 'P0002'; end if;
  if (select count(*) from public.messages where from_id = p_from and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  -- Blocked senders get the same answer but nothing is delivered.
  if not exists (select 1 from public.blocks where owner_id = v_to and blocked_id = p_from) then
    insert into public.messages (to_id, from_id, prompt_id, prompt_text, body, anon)
    values (v_to, p_from, coalesce(p_prompt_id, 'ama'), p_prompt_text, btrim(p_body), coalesce(p_anon, true));
  end if;
  return json_build_object('ok', true);
end $$;

-- Inbox never returns the sender's id; for anonymous messages it returns no name either.
create function public.get_inbox(p_id uuid, p_secret text)
returns table (id uuid, body text, prompt_id text, prompt_text text, anon boolean, test boolean,
  from_name text, from_username text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  return query
    select m.id, m.body, m.prompt_id, m.prompt_text, m.anon, m.from_id = m.to_id,
      case when m.anon then null else a.name end,
      case when m.anon then null else a.username end,
      m.created_at
    from public.messages m join public.accounts a on a.id = m.from_id
    where m.to_id = p_id
    order by m.created_at desc
    limit 200;
end $$;

create function public.delete_message(p_id uuid, p_secret text, p_message uuid) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  delete from public.messages where id = p_message and to_id = p_id;
  return json_build_object('ok', true);
end $$;

create function public.block_sender(p_id uuid, p_secret text, p_message uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare v_from uuid;
begin
  perform private.check_secret(p_id, p_secret);
  select from_id into v_from from public.messages where id = p_message and to_id = p_id;
  if v_from is not null and v_from <> p_id then
    insert into public.blocks (owner_id, blocked_id) values (p_id, v_from) on conflict do nothing;
    delete from public.messages where to_id = p_id and from_id = v_from;
  end if;
  return json_build_object('ok', true);
end $$;

revoke all on function public.create_account(text, text, int), public.set_username(uuid, text, text),
  public.get_profile(text), public.send_message(uuid, text, text, text, boolean, text, text),
  public.get_inbox(uuid, text), public.delete_message(uuid, text, uuid), public.block_sender(uuid, text, uuid)
  from public;
grant execute on function public.create_account(text, text, int), public.set_username(uuid, text, text),
  public.get_profile(text), public.send_message(uuid, text, text, text, boolean, text, text),
  public.get_inbox(uuid, text), public.delete_message(uuid, text, uuid), public.block_sender(uuid, text, uuid)
  to anon, authenticated;
