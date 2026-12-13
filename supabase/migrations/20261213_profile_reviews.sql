-- Profile reviews: people submit their dating profile; strangers (give-to-get) and friends
-- (via a link) say whether they'd swipe right, and why not. Same locked-down pattern as the
-- link inbox: no direct table access, every function checks the account's secret.

alter table public.accounts
  add column gender text check (gender in ('w', 'm', 'x')),
  add column show_me text check (show_me in ('w', 'm', 'all')),
  add column review_credits int not null default 3 check (review_credits >= 0),
  add column boost_claimed boolean not null default false;

create table public.review_profiles (
  owner_id uuid primary key references public.accounts(id) on delete cascade,
  version int not null default 1,
  data jsonb not null check (pg_column_size(data) < 2000000),
  want text not null default 'all' check (want in ('w', 'm', 'all')),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.accounts(id) on delete cascade,
  reviewer_id uuid not null references public.accounts(id) on delete cascade,
  version int not null,
  source text not null check (source in ('stranger', 'friend')),
  verdict text not null check (verdict in ('right', 'left')),
  reasons text[] not null default '{}' check (cardinality(reasons) <= 3),
  likes text[] not null default '{}' check (cardinality(likes) <= 3),
  note text check (char_length(note) <= 200),
  tone text check (tone in ('gentle', 'honest', 'brutal')),
  anon boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, reviewer_id, version),
  check (verdict = 'right' or cardinality(reasons) >= 1),
  check (owner_id <> reviewer_id)
);
create index reviews_owner_idx on public.reviews (owner_id, created_at desc);
create index reviews_reviewer_idx on public.reviews (reviewer_id, created_at desc);

alter table public.review_profiles enable row level security;
alter table public.reviews enable row level security;
revoke all on public.review_profiles, public.reviews from anon, authenticated;

create function public.update_me(p_id uuid, p_secret text, p_name text, p_age int, p_gender text, p_show_me text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  update public.accounts set name = btrim(p_name), age = p_age, gender = p_gender, show_me = p_show_me where id = p_id;
  return json_build_object('ok', true);
end $$;

-- Save (or update) the profile people review. Changing it starts a new version.
create function public.save_review_profile(p_id uuid, p_secret text, p_data jsonb, p_want text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_version int;
begin
  perform private.check_secret(p_id, p_secret);
  insert into public.review_profiles (owner_id, data, want) values (p_id, p_data, coalesce(p_want, 'all'))
  on conflict (owner_id) do update set
    version = case when public.review_profiles.data is distinct from excluded.data then public.review_profiles.version + 1 else public.review_profiles.version end,
    data = excluded.data, want = excluded.want, updated_at = now()
  returning version into v_version;
  return json_build_object('version', v_version);
end $$;

create function public.review_status(p_id uuid, p_secret text) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  return (
    select json_build_object(
      'credits', a.review_credits,
      'boost_claimed', a.boost_claimed,
      'version', rp.version,
      'given', (select count(*) from public.reviews r where r.reviewer_id = p_id and r.source = 'stranger'),
      'received', (select count(*) from public.reviews r where r.owner_id = p_id)
    )
    from public.accounts a left join public.review_profiles rp on rp.owner_id = a.id
    where a.id = p_id
  );
end $$;

-- Profiles waiting for a stranger's review: they still have credits, you haven't reviewed
-- this version, they haven't blocked you, and you're in the audience they asked for.
create function public.next_to_review(p_id uuid, p_secret text, p_limit int default 3)
returns table (username text, name text, age int, version int, data jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare me public.accounts;
begin
  perform private.check_secret(p_id, p_secret);
  select * into me from public.accounts where id = p_id;
  return query
    select a.username, a.name, a.age, rp.version, rp.data
    from public.review_profiles rp
    join public.accounts a on a.id = rp.owner_id
    where rp.owner_id <> p_id
      and a.review_credits > 0
      and (rp.want = 'all' or rp.want = me.gender)
      and (coalesce(me.show_me, 'all') = 'all' or a.gender = me.show_me)
      and not exists (select 1 from public.reviews r where r.owner_id = rp.owner_id and r.reviewer_id = p_id and r.version = rp.version)
      and not exists (select 1 from public.blocks b where b.owner_id = rp.owner_id and b.blocked_id = p_id)
    order by (select count(*) from public.reviews r where r.owner_id = rp.owner_id and r.version = rp.version), rp.updated_at
    limit least(greatest(p_limit, 1), 5);
end $$;

-- For a friend's link: anyone with the link can see the profile it points to.
create function public.get_review_profile(p_username text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('username', a.username, 'name', a.name, 'age', a.age, 'version', rp.version, 'data', rp.data)
  from public.accounts a join public.review_profiles rp on rp.owner_id = a.id
  where a.username = lower(btrim(p_username));
$$;

create function public.submit_review(p_id uuid, p_secret text, p_owner_username text, p_version int, p_source text,
  p_verdict text, p_reasons text[], p_likes text[], p_note text, p_tone text, p_anon boolean) returns json
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_version int; v_credits int; v_rows int;
begin
  perform private.check_secret(p_id, p_secret);
  select a.id, rp.version, a.review_credits into v_owner, v_version, v_credits
  from public.accounts a join public.review_profiles rp on rp.owner_id = a.id
  where a.username = lower(btrim(p_owner_username));
  if v_owner is null then raise exception 'no_such_user' using errcode = 'P0002'; end if;
  if v_owner = p_id then raise exception 'own_profile' using errcode = '22023'; end if;
  if v_version <> p_version then raise exception 'profile_updated' using errcode = '40001'; end if;
  if (select count(*) from public.reviews where reviewer_id = p_id and created_at > now() - interval '1 hour') >= 60 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  -- Blocked reviewers get the same answer but nothing is saved.
  if exists (select 1 from public.blocks where owner_id = v_owner and blocked_id = p_id) then
    return json_build_object('ok', true, 'earned', 0);
  end if;
  if p_source = 'stranger' and v_credits <= 0 then raise exception 'no_longer_needed' using errcode = '22023'; end if;

  insert into public.reviews (owner_id, reviewer_id, version, source, verdict, reasons, likes, note, tone, anon)
  values (v_owner, p_id, p_version, p_source, p_verdict, coalesce(p_reasons, '{}'), coalesce(p_likes, '{}'),
    nullif(btrim(coalesce(p_note, '')), ''), p_tone, case when p_source = 'stranger' then true else coalesce(p_anon, true) end)
  on conflict (owner_id, reviewer_id, version) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then raise exception 'already_reviewed' using errcode = '23505'; end if;

  -- Give to get: a stranger review spends one of the owner's credits and earns you one.
  if p_source = 'stranger' then
    update public.accounts set review_credits = review_credits - 1 where id = v_owner;
    update public.accounts set review_credits = review_credits + 1 where id = p_id;
    return json_build_object('ok', true, 'earned', 1);
  end if;
  return json_build_object('ok', true, 'earned', 0);
end $$;

-- Your reviews. Strangers are always anonymous; friends only show a name if they chose to.
create function public.my_reviews(p_id uuid, p_secret text)
returns table (id uuid, version int, source text, verdict text, reasons text[], likes text[], note text, tone text,
  from_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  return query
    select r.id, r.version, r.source, r.verdict, r.reasons, r.likes, r.note, r.tone,
      case when r.source = 'friend' and not r.anon then a.name else null end, r.created_at
    from public.reviews r join public.accounts a on a.id = r.reviewer_id
    where r.owner_id = p_id
    order by r.created_at desc
    limit 500;
end $$;

create function public.block_reviewer(p_id uuid, p_secret text, p_review uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare v_from uuid;
begin
  perform private.check_secret(p_id, p_secret);
  select reviewer_id into v_from from public.reviews where id = p_review and owner_id = p_id;
  if v_from is not null then
    insert into public.blocks (owner_id, blocked_id) values (p_id, v_from) on conflict do nothing;
    delete from public.reviews where owner_id = p_id and reviewer_id = v_from;
  end if;
  return json_build_object('ok', true);
end $$;

-- One free boost per account (stands in for a paid boost until payments exist).
create function public.claim_boost(p_id uuid, p_secret text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  update public.accounts set review_credits = review_credits + 5, boost_claimed = true where id = p_id and not boost_claimed;
  return json_build_object('credits', (select review_credits from public.accounts where id = p_id));
end $$;

-- Delete the account and everything tied to it (profile, photos, reviews, messages, blocks).
create function public.delete_my_account(p_id uuid, p_secret text) returns json
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_secret(p_id, p_secret);
  delete from public.accounts where id = p_id;
  return json_build_object('ok', true);
end $$;

revoke all on function public.update_me(uuid, text, text, int, text, text), public.save_review_profile(uuid, text, jsonb, text),
  public.review_status(uuid, text), public.next_to_review(uuid, text, int), public.get_review_profile(text),
  public.submit_review(uuid, text, text, int, text, text, text[], text[], text, text, boolean), public.my_reviews(uuid, text),
  public.block_reviewer(uuid, text, uuid), public.claim_boost(uuid, text), public.delete_my_account(uuid, text)
  from public;
grant execute on function public.update_me(uuid, text, text, int, text, text), public.save_review_profile(uuid, text, jsonb, text),
  public.review_status(uuid, text), public.next_to_review(uuid, text, int), public.get_review_profile(text),
  public.submit_review(uuid, text, text, int, text, text, text[], text[], text, text, boolean), public.my_reviews(uuid, text),
  public.block_reviewer(uuid, text, uuid), public.claim_boost(uuid, text), public.delete_my_account(uuid, text)
  to anon, authenticated;
