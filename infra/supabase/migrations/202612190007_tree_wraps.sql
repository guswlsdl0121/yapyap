begin;
set local lock_timeout = '5s';

-- Keep the guest session and the original, placement-free registration format.
-- A move identifies an existing gift and may only change its placement.
create or replace function public.tree_exchange(p_token text, p_spot text, p_gift jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  digest bytea;
  owner_id uuid;
  gift_id uuid;
  local_now timestamp := now() at time zone 'Asia/Seoul';
  tags_in text[];
  day_in date;
  placement jsonb := p_gift->'placement';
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
    if p_gift ? 'id' or p_gift ? 'placement' then
      -- gift_placements also enforces the radius, eight model names and nonnegative order.
      if jsonb_typeof(placement->'x') is distinct from 'number'
        or jsonb_typeof(placement->'z') is distinct from 'number'
        or jsonb_typeof(placement->'model') is distinct from 'string'
        or jsonb_typeof(placement->'order') is distinct from 'number'
        or (placement->>'order')::bigint > 9007199254740991 then
        raise exception 'invalid placement' using errcode='22023';
      end if;
    end if;
  end if;

  if p_gift is null or p_gift ? 'id' then
    select id into owner_id from public.tree_guests where credential=digest;
    if p_gift is not null then
      select g.id into gift_id from public.tree_gifts g
      where g.id=(p_gift->>'id')::uuid and g.guest=owner_id and g.mode='real'
        and g.spot=p_spot and g.visit_day + g.ends > local_now
      for update;
      if gift_id is null or p_gift - 'id' - 'placement' <> '{}'::jsonb then
        raise exception 'invalid move' using errcode='22023';
      end if;
    end if;
  else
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
      on conflict(guest,request_id) do nothing returning id into gift_id;
  end if;

  -- A retried registration returns no new ID, so it cannot undo a later move.
  if gift_id is not null and placement is not null then
    insert into public.gift_placements(gift,x,z,model,sort_order)
      values(gift_id,(placement->>'x')::double precision,(placement->>'z')::double precision,
        placement->>'model',(placement->>'order')::bigint)
      on conflict(gift) do update set x=excluded.x,z=excluded.z,
        model=excluded.model,sort_order=excluded.sort_order,updated_at=now();
  end if;

  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',g.id,'spot',g.spot,'name',u.nickname,'tags',u.tags,
    'day',g.visit_day,'start',to_char(g.starts,'HH24:MI'),'end',to_char(g.ends,'HH24:MI'),
    'band',g.price_band,'mine',g.guest is not distinct from owner_id
  ) || case when p.gift is not null then jsonb_build_object(
              'model',p.model,'x',p.x,'z',p.z,'order',p.sort_order)
            else '{}'::jsonb end
    || case when g.guest=owner_id then jsonb_build_object(
              'title',g.title,'amount',g.amount,'requestId',g.request_id)
            else '{}'::jsonb end order by g.created_at desc),'[]'::jsonb)
  from public.tree_gifts g join public.tree_guests u on u.id=g.guest
  left join public.gift_placements p on p.gift=g.id
  where (p_spot is null and g.guest=owner_id)
     or (g.spot=p_spot and g.visit_day + g.ends > local_now));
end $$;
revoke all on function public.tree_exchange(text,text,jsonb) from public;
grant execute on function public.tree_exchange(text,text,jsonb) to anon, authenticated;

-- Include the same wrapping in recommendations without returning placement coordinates.
create or replace function public.tree_open_gifts(p_token text, p_limit integer default 200)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  owner_id uuid;
  local_now timestamp := now() at time zone 'Asia/Seoul';
  size integer := least(200, greatest(1, coalesce(p_limit, 200)));
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid session';
  end if;
  select id into owner_id from public.tree_guests
    where credential=sha256(convert_to(p_token,'UTF8'));
  return (select coalesce(jsonb_agg(jsonb_build_object(
    'id',o.id,'spot',o.spot,'name',o.nickname,'tags',o.tags,
    'day',o.visit_day,'start',to_char(o.starts,'HH24:MI'),'end',to_char(o.ends,'HH24:MI'),
    'band',o.price_band,'mine',o.guest is not distinct from owner_id
  ) || case when p.gift is not null then jsonb_build_object('model',p.model) else '{}'::jsonb end
    || case when o.guest=owner_id then jsonb_build_object('title',o.title,'amount',o.amount)
            else '{}'::jsonb end order by o.created_at desc),'[]'::jsonb)
  from (
    select g.id,g.guest,g.spot,g.title,g.amount,g.price_band,g.visit_day,g.starts,g.ends,g.created_at,u.nickname,u.tags
    from public.tree_gifts g join public.tree_guests u on u.id=g.guest
    where g.mode='real' and g.visit_day + g.ends > local_now
    order by g.created_at desc
    limit size
  ) o left join public.gift_placements p on p.gift=o.id);
end $$;
revoke all on function public.tree_open_gifts(text,integer) from public;
grant execute on function public.tree_open_gifts(text,integer) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
