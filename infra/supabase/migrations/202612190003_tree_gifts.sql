begin;
create table public.tree_guests (
  id uuid primary key default gen_random_uuid(),
  credential bytea unique not null,
  nickname text not null check (length(trim(nickname)) between 1 and 8),
  tags text[] not null check (cardinality(tags) <= 3)
);
create table public.tree_gifts (
  id uuid primary key default gen_random_uuid(),
  guest uuid not null references public.tree_guests(id) on delete cascade,
  request_id uuid not null,
  spot text not null,
  title text not null check (length(title) between 1 and 20),
  amount integer not null check (amount between 1 and 9999999),
  visit_day date not null,
  starts time not null,
  ends time not null check (ends > starts),
  created_at timestamptz not null default now(),
  unique (guest, request_id)
);
create index tree_gifts_spot_day on public.tree_gifts(spot,visit_day);
alter table public.tree_guests enable row level security;
alter table public.tree_gifts enable row level security;
revoke all on public.tree_guests, public.tree_gifts from public, anon, authenticated;

-- Only this projection is callable. A null spot selects the caller's own locker.
create function public.tree_exchange(p_token text, p_spot text, p_gift jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  digest bytea;
  owner_id uuid;
  local_now timestamp := now() at time zone 'Asia/Seoul';
  tags_in text[];
  day_in date;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid session';
  end if;
  digest := sha256(convert_to(p_token,'UTF8'));
  if p_gift is not null then
    if p_spot is null or not (
      exists(select from public.tree_spots where name=p_spot and lat is not null and lng is not null)
      or p_spot in ('수원 KT위즈파크 앞','강릉 월화거리','부산 광복로 시티스폿','제주 탐라광장','서귀포 1호광장')
    ) then raise exception 'invalid spot'; end if;
    day_in := (p_gift->>'day')::date;
    if day_in not between local_now::date and local_now::date+30
       or day_in + (p_gift->>'start')::time <= local_now then
      raise exception 'invalid visit';
    end if;
    tags_in := array(select jsonb_array_elements_text(p_gift->'tags'));
    if exists(select from unnest(tags_in) t where t is null or t !~ '^[가-힣A-Za-z0-9 ]{1,8}$') then
      raise exception 'invalid tags';
    end if;
    insert into public.tree_guests(credential,nickname,tags)
      values(digest,trim(p_gift->>'name'),tags_in)
      on conflict(credential) do update set nickname=excluded.nickname,tags=excluded.tags
      returning id into owner_id;
    insert into public.tree_gifts(guest,request_id,spot,title,amount,visit_day,starts,ends)
      values(owner_id,(p_gift->>'requestId')::uuid,p_spot,trim(p_gift->>'title'),
        (p_gift->>'amount')::integer,day_in,(p_gift->>'start')::time,(p_gift->>'end')::time)
      on conflict(guest,request_id) do nothing;
  else
    select id into owner_id from public.tree_guests where credential=digest;
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',g.id,'spot',g.spot,'name',u.nickname,'tags',u.tags,
    'day',g.visit_day,'start',to_char(g.starts,'HH24:MI'),'end',to_char(g.ends,'HH24:MI'),
    'band',least(3,g.amount/10000),'mine',g.guest is not distinct from owner_id
  ) || case when g.guest=owner_id then jsonb_build_object('title',g.title,'amount',g.amount)
            else '{}'::jsonb end order by g.created_at desc),'[]'::jsonb)
  from public.tree_gifts g join public.tree_guests u on u.id=g.guest
  where (p_spot is null and g.guest=owner_id)
     or (g.spot=p_spot and g.visit_day + g.ends > local_now));
end $$;
revoke all on function public.tree_exchange(text,text,jsonb) from public;
grant execute on function public.tree_exchange(text,text,jsonb) to anon, authenticated;
commit;
