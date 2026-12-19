begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
create schema santa_private;
revoke all on schema santa_private from public,anon,authenticated;
alter default privileges in schema santa_private revoke execute on functions from public;
alter table public.tree_guests
  add column public_id uuid not null default gen_random_uuid() unique,
  add column deleted_at timestamptz;
alter table public.tree_gifts add column unplaced boolean not null default false, add column removed_at timestamptz;
alter table public.exchanges add column request_id uuid;
create unique index exchange_dedup on public.exchanges(proposer,request_id);
create index active_tree_gifts on public.tree_gifts(spot,visit_day,ends) where removed_at is null;

create sequence santa_private.placement_order;
do $$ begin
  perform setval('santa_private.placement_order',coalesce(max(sort_order),0)+1,false) from public.gift_placements;
end $$;
create sequence santa_private.meeting_numbers;

create function santa_private.reject(code text) returns void language plpgsql as $$
begin
  raise exception using errcode=case code when 'distance' then 'PT403' when 'missing' then 'PT404' when 'session' then 'PT401'
    when 'conflict' then 'PT409' else 'PT400' end, message=code;
end $$;

create function santa_private.profile(u public.tree_guests, self boolean default false)
returns jsonb language sql stable as $$
  select jsonb_build_object('id',u.public_id,'name',u.nickname,'tags',u.tags,
    'age',case when self or u.share_age then u.age_band end)
    || case when self then jsonb_build_object('gender',u.gender,'shareAge',u.share_age) else '{}' end
$$;

create function santa_private.blocked(a uuid,b uuid) returns boolean language sql stable as $$
  select exists(select from public.user_blocks where (blocker=a and blocked=b) or (blocker=b and blocked=a))
$$;

create function santa_private.available(g public.tree_gifts) returns boolean language sql stable as $$
  select not g.unplaced and g.removed_at is null and (g.mode='digital' or g.visit_day+g.ends>now() at time zone 'Asia/Seoul')
    and not exists(select from public.exchange_receipts where gift=g.id and released_at is null)
$$;

create function santa_private.card(g public.tree_gifts, viewer uuid)
returns jsonb language sql stable as $$
  select jsonb_build_object('id',g.id,'mode',g.mode,'spot',g.spot,'day',g.visit_day,
    'start',to_char(g.starts,'HH24:MI'),'end',to_char(g.ends,'HH24:MI'),'band',g.price_band,
    'mine',g.guest is not distinct from viewer,'name',u.nickname,'tags',u.tags,
    'owner',santa_private.profile(u),'unplaced',g.unplaced,'placement',case when p.gift is not null then
      jsonb_build_object('x',p.x,'z',p.z,'model',p.model,'order',p.sort_order) end)
    || case when viewer=g.guest then jsonb_build_object('title',g.title,'amount',g.amount,
      'kind',g.kind,'available',santa_private.available(g)) else '{}' end
  from public.tree_guests u left join public.gift_placements p on p.gift=g.id where u.id=g.guest
$$;

create function santa_private.valid_spot(s text) returns boolean language sql stable as $$
  select coalesce(s in ('수원 KT위즈파크 앞','강릉 월화거리','부산 광복로 시티스폿','제주 탐라광장','서귀포 1호광장') or
    exists(select from public.tree_spots where name=s and lat is not null and lng is not null),false)
$$;

create function santa_private.lock_gifts(a uuid,b uuid default null) returns void language plpgsql as $$
begin
  perform 1 from public.tree_gifts where id in (a,b) order by id for update;
end $$;

create function santa_private.received(me uuid, tx uuid default null) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'exchangeId',e.id,'mode',g.mode,
    'title',g.title,'kind',g.kind,'image',g.image_ref,'receivedAt',r.received_at,
    'owner',santa_private.profile(u),'spot',e.meeting_spot,'meetingAt',e.meeting_at,
    'deliveryRef',d.delivery_ref) order by r.received_at desc),'[]')
  from public.exchange_receipts r join public.tree_gifts g on g.id=r.gift
  join public.tree_guests u on u.id=g.guest join public.exchanges e on e.id=r.exchange_id
  left join public.digital_deliveries d on d.exchange_id=e.id and d.receiver=r.receiver
  where r.receiver=me and r.received_at is not null and (tx is null or e.id=tx)
$$;

-- No coordinates from a guest are persisted or put in an event.
create table santa_private.arrivals (
  guest uuid primary key references public.tree_guests on delete cascade,
  spot text not null, expires_at timestamptz not null
);
alter table santa_private.arrivals enable row level security;
create index arrivals_expire on santa_private.arrivals(expires_at);
create view santa_private.venues as
  select name,lat,lng from public.tree_spots where lat is not null and lng is not null
  union all
  select * from (values
    ('수원 KT위즈파크 앞',37.298,127.009),('강릉 월화거리',37.754,128.899),
    ('부산 광복로 시티스폿',35.099,129.031),('제주 탐라광장',33.514,126.527),
    ('서귀포 1호광장',33.253,126.561)
  ) extra(name,lat,lng) where not exists(select from public.tree_spots t
    where t.name=extra.name and t.lat is not null and t.lng is not null);

create function santa_private.distance_m(p jsonb,lat float8,lng float8)
returns float8 language sql immutable as $$
  select case when (p->>'lat')::float8 between -90 and 90 and (p->>'lng')::float8 between -180 and 180
    then 12742000*asin(sqrt(least(1,
      sin(radians((p->>'lat')::float8-lat)/2)^2+
      cos(radians(lat))*cos(radians((p->>'lat')::float8))*sin(radians((p->>'lng')::float8-lng)/2)^2))) end
$$;
create function santa_private.at_tree(p jsonb,s text)
returns boolean language sql stable as $$
  select coalesce((p->>'accuracy')::float8 between 0 and 100 and
    exists(select from santa_private.venues v where v.name=s and santa_private.distance_m(p,v.lat,v.lng)<=100),false)
$$;
create function santa_private.proximity(me uuid,op text,b jsonb) returns jsonb
language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare data jsonb; v text:=b->>'spot'; expiry timestamptz;
begin
  if op='depart' then
    delete from arrivals where guest=me;
    return '{"ok":true}';
  elsif op='arrive' then
    if b->>'consent' is distinct from 'true' or not at_tree(b,v) then perform reject('distance'); end if;
    delete from arrivals where expires_at<=now();
    expiry:=now()+interval '10 minutes';
    insert into arrivals(guest,spot,expires_at) values(me,v,expiry)
      on conflict(guest) do update set spot=v,expires_at=expiry;
    return jsonb_build_object('spot',v,'expiresAt',expiry);
  end if;
  if distance_m(b,0,0) is null then perform reject('invalid'); end if;
  with distances as materialized (
    select name, distance_m(b,lat,lng) d from venues
  ), radius as (
    select case when min(d)<=300 then 300 when min(d)<=1200 then 1200
      when min(d)<=3000 then 3000 when min(d)<=8000 then 8000 else ceil(min(d)) end r from distances
  )
  select jsonb_build_object('radius',radius.r,'arrivalRadius',100,
    'trees',(select coalesce(jsonb_agg(jsonb_build_object('spot',name,'meters',round(d),
      'eligible',at_tree(b,name)) order by d,name),'[]') from
      (select * from distances where d<=radius.r order by d,name limit 30) results),
    'selected', (select jsonb_build_object('spot',name,'meters',round(d),'eligible',at_tree(b,v))
      from distances where name=v)) into data from radius;
  return data;
end $$;

-- Registered presents may remain in the locker until the first confirmed drop.
alter table public.tree_gifts drop constraint gift_visit_by_mode,
  add constraint gift_visit_by_mode check (
    (mode='real' and num_nonnulls(spot,visit_day,starts,ends)=4 and length(trim(spot))>0)
    or ((mode='digital' or (mode='real' and unplaced)) and num_nonnulls(spot,visit_day,starts,ends)=0));

create or replace function santa_private.gifts(me uuid, op text, target uuid, b jsonb) returns jsonb
language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare
  g tree_gifts; draft gift_drafts; data jsonb; v text; day_in date; start_in time; end_in time;
  local_now timestamp := now() at time zone 'Asia/Seoul';
begin
  if op='drafts' then
    select coalesce(jsonb_agg(to_jsonb(d)-'guest' order by d.updated_at desc),'[]') into data
      from gift_drafts d where guest=me;
    return jsonb_build_object('drafts',data);
  elsif op='draft.save' then
    insert into gift_drafts(id,guest,mode,title,amount,kind,spot,visit_day,starts,ends)
      values(coalesce((b->>'id')::uuid,gen_random_uuid()),me,b->>'mode',b->>'title',
      (b->>'amount')::int,(b->>'kind')::smallint,b->>'spot',(b->>'day')::date,
      (b->>'start')::time,(b->>'end')::time)
    on conflict(id) do update set mode=excluded.mode,title=excluded.title,amount=excluded.amount,
      kind=excluded.kind,spot=excluded.spot,visit_day=excluded.visit_day,starts=excluded.starts,
      ends=excluded.ends,updated_at=now() where gift_drafts.guest=me returning * into draft;
    if not found then perform reject('missing'); end if;
    return jsonb_build_object('draft',to_jsonb(draft)-'guest');
  elsif op='draft.delete' then
    delete from gift_drafts where id=target and guest=me;
    if not found then perform reject('missing'); end if;
    return '{"ok":true}';
  elsif op='received' then
    return jsonb_build_object('gifts',received(me));
  elsif op='counts' then
    select coalesce(jsonb_object_agg(s,n),'{}') into data from
      (select spot s,count(*) n from tree_gifts t where mode='real' and available(t)
       and not blocked(me,t.guest) group by spot) x;
    return jsonb_build_object('counts',data);
  elsif op in ('mine','digital','tree','locker') then
    v:=b->>'spot';
    if op='tree' and not valid_spot(v) then perform reject('missing'); end if;
    select coalesce(jsonb_agg(card(t,me) order by t.created_at desc),'[]') into data
      from tree_gifts t where t.removed_at is null and
      case when op in ('mine','locker') then t.guest=me and (op='mine' or t.mode='real')
           else available(t) and not blocked(me,t.guest) and
           case when op='tree' then t.spot=v else t.mode='digital' and t.guest<>me end end;
    return jsonb_build_object('gifts',data) || case when op='tree' then jsonb_build_object('tree',
      coalesce((select jsonb_build_object('name',name,'address',address,'lat',lat,'lng',lng,'source',source)
        from tree_spots where name=v),jsonb_build_object('name',v))) else '{}' end;
  end if;

  if op<>'gift.create' then
    select * into g from tree_gifts where id=target and guest=me and removed_at is null for update;
    if not found then perform reject('missing'); end if;
    if exists(select from exchange_receipts r join exchanges e on e.id=r.exchange_id
           where r.gift=target and r.released_at is null and (op<>'gift.delete' or e.status<>'done'))
       or (op<>'placement' and exists(select from exchanges where status='pending'
            and target in (offered_gift,requested_gift))) then perform reject('conflict'); end if;
    if op='gift.delete' then
      update tree_gifts set removed_at=now() where id=target;
      delete from nearby_sessions where gift=target;
      delete from gift_placements where gift=target;
      return '{"ok":true}';
    elsif op='placement' then
      if g.mode<>'real' or not available(g) then perform reject('invalid'); end if;
      insert into gift_placements(gift,x,z,model,sort_order)
        values(target,(b->>'x')::float8,(b->>'z')::float8,b->>'model',nextval('santa_private.placement_order'))
        on conflict(gift) do update set x=excluded.x,z=excluded.z,model=excluded.model,
          sort_order=excluded.sort_order,updated_at=now();
    elsif op='placement.delete' then
      if g.mode<>'real' then perform reject('invalid'); end if;
      delete from gift_placements where gift=target;
      delete from nearby_sessions where gift=target;
      update tree_gifts set unplaced=true where id=target returning * into g;
    elsif op='gift.edit' then
      delete from nearby_sessions where gift=target;
      update tree_gifts set title=coalesce(trim(b->>'title'),title),amount=coalesce((b->>'amount')::int,amount),
        kind=coalesce((b->>'kind')::smallint,kind) where id=target returning * into g;
    elsif op<>'visit' then perform reject('invalid'); end if;
  end if;
  if op in ('visit','gift.create') then
    if op='visit' and g.mode<>'real' then perform reject('invalid'); end if;
    if op='gift.create' and (b->>'requestId' is null or b->>'mode' not in ('digital','real')) then
      perform reject('invalid');
    end if;
    if op='visit' or (b->>'mode'='real' and b ?| array['spot','day','start','end']) then
      v:=coalesce(b->>'spot',g.spot);
      day_in:=(b->>'day')::date; start_in:=(b->>'start')::time; end_in:=(b->>'end')::time;
      if num_nonnulls(day_in,start_in,end_in)<>3 or not valid_spot(v) or day_in not between local_now::date and local_now::date+30
        or day_in+start_in<=local_now or end_in>time '23:59' or extract(second from start_in)<>0
        or extract(second from end_in)<>0 then perform reject('invalid'); end if;
    end if;
    if op='visit' then
      if v<>g.spot then delete from gift_placements where gift=target; end if;
      update tree_gifts set spot=v,visit_day=day_in,starts=start_in,ends=end_in,unplaced=false
        where id=target returning * into g;
      if b ? 'placement' then
        return santa_private.gifts(me,'placement',target,b->'placement');
      end if;
    else
      insert into tree_gifts(guest,request_id,mode,title,amount,kind,spot,visit_day,starts,ends,unplaced)
        values(me,(b->>'requestId')::uuid,b->>'mode',trim(b->>'title'),(b->>'amount')::int,
          (b->>'kind')::smallint,v,day_in,start_in,end_in,b->>'mode'='real' and v is null)
        on conflict(guest,request_id) do nothing returning * into g;
      if not found then
        select * into g from tree_gifts where guest=me and request_id=(b->>'requestId')::uuid;
        if g.removed_at is not null then perform reject('conflict'); end if;
      end if;
      delete from gift_drafts where guest=me and id=(b->>'draftId')::uuid;
    end if;
  end if;
  return jsonb_build_object('gift',card(g,me));
end $$;

create function santa_private.detail(e public.exchanges,me uuid) returns jsonb
language sql stable set search_path=pg_catalog,public,santa_private as $$
  select jsonb_build_object('id',e.id,'status',e.status,'mode',e.mode,'nearby',e.nearby,
    'sent',e.proposer=me,'myTurn',e.status='pending' and e.last_proposed_by<>me,
    'cancelRequestedByMe',coalesce(e.cancel_requested_by=me,false),
    'offered',card(a,me),'requested',card(b,me),'spot',e.meeting_spot,
    'start',e.window_start,'end',e.window_end,'meetingAt',e.meeting_at,
    'number',e.meeting_number,'ornament',e.ornament,'updatedAt',e.updated_at,
    'createdAt',e.created_at,'receivedAt',r.received_at,'deliveryRef',d.delivery_ref,
    'otherReceived',exists(select from exchange_receipts where exchange_id=e.id and receiver<>me and received_at is not null))
    from tree_gifts a join tree_gifts b on b.id=e.requested_gift
    left join exchange_receipts r on r.exchange_id=e.id and r.receiver=me
    left join digital_deliveries d on d.exchange_id=e.id and d.receiver=me
    where a.id=e.offered_gift and me in (e.proposer,e.recipient)
$$;

create function santa_private.record_event(e public.exchanges,actor_id uuid,action text) returns void
language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare event_uuid uuid;
begin
  insert into exchange_events(exchange_id,actor,event_type,details)
    values(e.id,actor_id,action,jsonb_build_object('status',e.status,'spot',e.meeting_spot,
      'start',e.window_start,'end',e.window_end,'meetingAt',e.meeting_at)) returning id into event_uuid;
  insert into notifications(guest,event_id,kind)
    select u,event_uuid,action from unnest(array[e.proposer,e.recipient]) u
      where u is distinct from actor_id;
end $$;

create function santa_private.deal(me uuid,op text,target uuid,b jsonb) returns jsonb
language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare
  e exchanges; expired exchanges; a tree_gifts; other tree_gifts; data jsonb;
  first_id uuid; second_id uuid; peer uuid; action text:=op;
begin
  if op='exchanges' then
    select coalesce(jsonb_agg(detail(x,me) order by x.updated_at desc),'[]') into data
      from exchanges x where me in (x.proposer,x.recipient);
    return jsonb_build_object('exchanges',data);
  elsif op='propose' then
    first_id:=(b->>'mine')::uuid; second_id:=(b->>'theirs')::uuid;
    perform lock_gifts(first_id,second_id);
    select * into e from exchanges where proposer=me and request_id=(b->>'requestId')::uuid;
    if found then return jsonb_build_object('exchange',detail(e,me)); end if;
    select * into a from tree_gifts where id=first_id and guest=me;
    select * into other from tree_gifts where id=second_id and guest<>me;
    if a.id is null or other.id is null or blocked(me,other.guest) then perform reject('missing'); end if;
    if not available(a) or not available(other) or a.mode<>other.mode or a.price_band<>other.price_band
      then perform reject('conflict'); end if;
    e.proposer:=me; e.recipient:=other.guest; e.mode:=a.mode;
    e.nearby:=a.mode='real';
    if e.nearby and (not at_tree(b,other.spot) or not exists(
      select from arrivals where guest=me and spot=other.spot and expires_at>now()))
      then perform reject('distance'); end if;
    if e.nearby and b?'spot' and b->>'spot'<>other.spot then perform reject('invalid'); end if;
    if b->>'requestId' is null then perform reject('invalid'); end if;
  else
    select * into e from exchanges where id=target and me in (proposer,recipient);
    if not found then perform reject('missing'); end if;
    if op='exchange' then
      select coalesce(jsonb_agg(jsonb_build_object('type',event_type,'at',created_at,
        'byMe',actor=me,'details',details) order by created_at),'[]') into data
        from exchange_events where exchange_id=e.id;
      return jsonb_build_object('exchange',detail(e,me),'events',data);
    elsif op='reveal' then
      data:=received(me,e.id)->0;
      if data is null then perform reject('conflict'); end if;
      return jsonb_build_object('gift',data);
    end if;
    perform lock_gifts(e.offered_gift,e.requested_gift);
    select * into e from exchanges where id=target for update;
    peer:=case when e.proposer=me then e.recipient else e.proposer end;
    if op in ('accept','reject','withdraw','counter') then
      if e.status<>'pending' or (e.last_proposed_by=me)<>(op='withdraw') then perform reject('conflict'); end if;
      if op in ('accept','counter') and (blocked(me,peer) or
        (select count(*) from tree_gifts t where t.id in (e.offered_gift,e.requested_gift) and available(t))<>2
        )
        then perform reject('conflict'); end if;
    end if;
  end if;
  if op in ('counter','propose') then
    if e.mode='real' then
      e.meeting_spot:=coalesce(b->>'spot',e.meeting_spot,other.spot);
      e.window_start:=coalesce((b->>'start')::timestamptz,(other.visit_day+other.starts) at time zone 'Asia/Seoul');
      e.window_end:=coalesce((b->>'end')::timestamptz,(other.visit_day+other.ends) at time zone 'Asia/Seoul');
      if not valid_spot(e.meeting_spot) or e.window_start is null or e.window_end is null or
        e.window_end<=e.window_start or e.window_end<=now() or not isfinite(e.window_end)
        or not isfinite(e.window_start) or e.window_end>now()+interval '31 days' then perform reject('invalid'); end if;
    elsif op='counter' then perform reject('invalid'); end if;
    if op='propose' then
      insert into exchanges(proposer,recipient,last_proposed_by,offered_gift,requested_gift,
        mode,price_band,nearby,meeting_spot,window_start,window_end,request_id)
        values(me,e.recipient,me,first_id,second_id,a.mode,a.price_band,e.nearby,e.meeting_spot,
          e.window_start,e.window_end,(b->>'requestId')::uuid) returning * into e;
    else
      e.last_proposed_by:=me;
    end if;
  elsif op='accept' then
    if e.mode='real' then
      e.meeting_at:=(b->>'meetingAt')::timestamptz;
      if e.meeting_at is null or e.meeting_at<=now() or e.meeting_at not between e.window_start and e.window_end
        then perform reject('invalid'); end if;
      e.meeting_number:=nextval('santa_private.meeting_numbers');
      e.ornament:=(1+(e.meeting_number-1)%8)::text;
    end if;
    e.status:='agreed';
    for expired in update exchanges set status='expired',updated_at=now()
      where id<>e.id and status='pending' and (offered_gift in (e.offered_gift,e.requested_gift)
        or requested_gift in (e.offered_gift,e.requested_gift)) returning *
    loop perform record_event(expired,null,'expired'); end loop;
    delete from nearby_sessions where gift in (e.offered_gift,e.requested_gift);
  elsif op='reject' then e.status:='rejected';
  elsif op='withdraw' then e.status:='withdrawn';
  elsif op='cancel' then
    if exists(select from exchange_receipts where exchange_id=e.id and received_at is not null)
      then perform reject('conflict'); end if;
    if e.status='agreed' and coalesce(b->>'decision','request')='request' then
      e.status:='cancel'; e.cancel_requested_by:=me;
    elsif e.status='cancel' and e.cancel_requested_by=me and b->>'decision'='withdraw' then
      e.status:='agreed'; e.cancel_requested_by:=null;
    elsif e.status='cancel' and e.cancel_requested_by<>me and b->>'decision' in ('approve','decline') then
      e.status:=case when b->>'decision'='approve' then 'cancelled' else 'agreed' end;
      e.cancel_requested_by:=null;
    else perform reject('conflict'); end if;
  elsif op='delivery' then
    if e.mode<>'digital' or e.status<>'agreed' then perform reject('conflict'); end if;
    if (b->>'address') is null or b->>'address' not in ('0','1') then perform reject('invalid'); end if;
    insert into digital_deliveries(exchange_id,receiver,delivery_ref) values(e.id,me,b->>'address');
  elsif op='confirm' then
    if e.status<>'agreed' or (e.mode='digital' and not exists(select from digital_deliveries
        where exchange_id=e.id and receiver=me)) then perform reject('conflict'); end if;
    update exchange_receipts set received_at=now() where exchange_id=e.id and receiver=me and received_at is null;
    if not found then perform reject('conflict'); end if;
    if not exists(select from exchange_receipts where exchange_id=e.id and received_at is null)
      then e.status:='done'; end if;
  else perform reject('invalid'); end if;
  if op<>'propose' then
    update exchanges set status=e.status,last_proposed_by=e.last_proposed_by,
      cancel_requested_by=e.cancel_requested_by,meeting_spot=e.meeting_spot,window_start=e.window_start,
      window_end=e.window_end,meeting_at=e.meeting_at,meeting_number=e.meeting_number,
      ornament=e.ornament,updated_at=now() where id=e.id returning * into e;
  end if;
  perform record_event(e,me,action);
  return jsonb_build_object('exchange',detail(e,me)) ||
    case when op='confirm' then jsonb_build_object('gift',received(me,e.id)->0) else '{}' end;
end $$;

create function santa_private.users_api(me uuid,op text,target uuid,b jsonb,digest_in bytea)
returns jsonb language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare
  u tree_guests; other_id uuid; e exchanges; data jsonb; tag_list text[];
begin
  if op in ('register','profile') then
    if b ? 'tags' then
      tag_list:=array(select jsonb_array_elements_text(b->'tags'));
      if exists(select from unnest(tag_list) t where t is null or length(t)>8
         or t !~ '^[가-힣A-Za-z0-9]+( [가-힣A-Za-z0-9]+)*$') then perform reject('invalid'); end if;
    end if;
    if me is null and op='register' then
      insert into tree_guests(credential,nickname,tags,gender,age_band,share_age)
      values(digest_in,trim(b->>'name'),coalesce(tag_list,'{}'),nullif(b->>'gender',''),
        nullif(b->>'age',''),coalesce((b->>'shareAge')::boolean,false)) returning * into u;
    else
      update tree_guests set nickname=coalesce(trim(b->>'name'),nickname),tags=coalesce(tag_list,tags),
        gender=case when b?'gender' then nullif(b->>'gender','') else gender end,
        age_band=case when b?'age' then nullif(b->>'age','') else age_band end,
        share_age=case when b->>'age'='' then false else coalesce((b->>'shareAge')::boolean,share_age) end
        where id=me returning * into u;
    end if;
    return jsonb_build_object('user',profile(u,true));
  elsif op in ('me','public') then
    select * into u from tree_guests where deleted_at is null and
      case when op='me' then id=me else public_id=target and not blocked(me,id) end;
    if not found then perform reject('missing'); end if;
    return jsonb_build_object('user',profile(u,op='me'));
  elsif op='leave' then
    perform 1 from tree_gifts where guest=me order by id for update;
    if exists(select from exchanges where me in (proposer,recipient) and
       status in ('pending','agreed','cancel','issue')) then perform reject('conflict'); end if;
    delete from interest_links where guest=me;
    delete from interest_matches where me in (viewer,candidate);
    delete from ai_verdicts where guest=me;
    delete from arrivals where guest=me;
    delete from nearby_sessions where guest=me;
    delete from gift_drafts where guest=me;
    delete from notifications where guest=me;
    delete from user_blocks where me in (blocker,blocked);
    delete from gift_placements where gift in (select id from tree_gifts where guest=me);
    delete from tree_gifts t where guest=me and not exists
      (select from exchanges where t.id in (offered_gift,requested_gift));
    update tree_gifts set removed_at=now() where guest=me;
    update tree_guests set nickname='탈퇴한 산타',tags='{}',age_band=null,share_age=false,
      gender=null,public_id=gen_random_uuid(),credential=sha256(convert_to(gen_random_uuid()::text,'UTF8')),
      deleted_at=now() where id=me;
    return '{"ok":true}';
  elsif op in ('block','unblock') then
    select id into other_id from tree_guests where public_id=target and id<>me and deleted_at is null;
    if not found then perform reject('missing'); end if;
    if op='block' then
      insert into user_blocks(blocker,blocked) values(me,other_id) on conflict do nothing;
      for e in update exchanges set status='expired',updated_at=now() where status='pending'
        and me in (proposer,recipient) and other_id in (proposer,recipient) returning *
      loop perform record_event(e,null,'expired'); end loop;
    else delete from user_blocks where blocker=me and blocked=other_id; end if;
    return '{"ok":true}';
  elsif op='notifications' then
    select coalesce(jsonb_agg(jsonb_build_object('id',n.id,'kind',n.kind,'exchangeId',x.exchange_id,
      'createdAt',n.created_at,'readAt',n.read_at) order by n.created_at desc),'[]') into data
      from notifications n left join exchange_events x on x.id=n.event_id where n.guest=me;
    return jsonb_build_object('notifications',data);
  elsif op='read' then
    update notifications set read_at=coalesce(read_at,now()) where id=target and guest=me;
    if not found then perform reject('missing'); end if;
    return '{"ok":true}';
  elsif op='report' then
    if b?'exchangeId' then
      select * into e from exchanges where id=(b->>'exchangeId')::uuid and me in (proposer,recipient) for update;
      if not found then perform reject('missing'); end if;
      other_id:=case when me=e.proposer then e.recipient else e.proposer end;
      if e.status in ('agreed','cancel') then
        update exchanges set status='issue',updated_at=now() where id=e.id returning * into e;
        perform record_event(e,me,'issue');
      end if;
    else
      select id into other_id from tree_guests where public_id=(b->>'userId')::uuid and id<>me and deleted_at is null;
    end if;
    if other_id is null then perform reject('missing'); end if;
    insert into reports(reporter,reported,exchange_id,reason)
      values(me,other_id,e.id,trim(b->>'reason'));
    return '{"ok":true}';
  end if;
  perform reject('invalid');
end $$;

create function public.santa_api(p_token text,p_op text,p_target uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,santa_private as $$
declare
  me uuid; digest_in bytea; result jsonb; revision text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then perform reject('session'); end if;
  if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>16384
    then perform reject('invalid'); end if;
  digest_in:=sha256(convert_to(p_token,'UTF8'));
  select id into me from tree_guests where credential=digest_in and deleted_at is null;
  if me is null and p_op not in ('register','tree.save','locker','counts','tree','nearby','changes')
    then perform reject('session'); end if;
  if p_op in ('register','profile','me','public','leave','block','unblock','notifications','read','report') then
    return users_api(me,p_op,p_target,p_data,digest_in);
  elsif p_op in ('nearby','arrive','depart') then
    return proximity(me,p_op,p_data);
  elsif p_op='tree.save' then
    perform users_api(me,'register',null,p_data,digest_in);
    select id into me from tree_guests where credential=digest_in;
    result:=gifts(me,'gift.create',null,p_data||'{"mode":"real"}'::jsonb);
    return gifts(me,'tree',null,p_data)||result;
  elsif p_op in ('mine','digital','counts','tree','locker','received','drafts','draft.save','draft.delete',
      'gift.create','gift.edit','gift.delete','visit','placement','placement.delete') then
    return gifts(me,p_op,p_target,p_data);
  elsif p_op in ('propose','exchange','exchanges','accept','counter','reject','withdraw',
      'cancel','delivery','confirm','reveal') then
    return deal(me,p_op,p_target,p_data);
  elsif p_op='changes' then
    select md5(concat_ws('|',(select max(updated_at) from exchanges where me in (proposer,recipient)),
      (select max(created_at) from notifications where guest=me),
      (select max(read_at) from notifications where guest=me),
      case when p_data->>'spot' is not null then gifts(me,'tree',null,p_data)::text end))
      into revision;
    return jsonb_build_object('revision',revision);
  end if;
  perform reject('invalid');
end $$;
revoke all on all functions in schema santa_private from public,anon,authenticated;
revoke all on function public.santa_api(text,text,uuid,jsonb) from public;
grant execute on function public.santa_api(text,text,uuid,jsonb) to anon,authenticated;

-- Match visibility in the legacy placement and recommendation APIs.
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
        and g.spot=p_spot and santa_private.available(g)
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
  where g.mode='real' and g.removed_at is null and not g.unplaced
    and ((p_spot is null and g.guest=owner_id)
      or (g.spot=p_spot and santa_private.available(g) and not santa_private.blocked(owner_id,g.guest))));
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
    where g.mode='real' and santa_private.available(g) and not santa_private.blocked(owner_id,g.guest)
    order by g.created_at desc
    limit size
  ) o left join public.gift_placements p on p.gift=o.id);
end $$;
revoke all on function public.tree_open_gifts(text,integer) from public;
grant execute on function public.tree_open_gifts(text,integer) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
