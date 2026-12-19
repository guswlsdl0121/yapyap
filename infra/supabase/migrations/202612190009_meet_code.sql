begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- One live code per face-to-face deal. Issuing again replaces it and clears the failures.
create table public.meet_codes (
  exchange_id uuid primary key references public.exchanges on delete cascade,
  issuer uuid not null references public.tree_guests,
  code text not null check (code ~ '^[0-9]{4}$'),
  expires_at timestamptz not null,
  failures int not null default 0 check (failures between 0 and 5)
);
alter table public.meet_codes enable row level security;
revoke all on public.meet_codes from public,anon,authenticated;
grant select,insert,update,delete on public.meet_codes to service_role;

create function santa_private.meet(me uuid,op text,target uuid,b jsonb) returns jsonb
language plpgsql set search_path=pg_catalog,public,santa_private as $$
declare
  e exchanges; m meet_codes;
begin
  select * into e from exchanges where id=target and me in (proposer,recipient) for update;
  if not found then perform reject('missing'); end if;
  if e.mode<>'real' or e.status<>'agreed' then perform reject('conflict'); end if;
  if op='meet.code' then
    insert into meet_codes(exchange_id,issuer,code,expires_at)
      values(e.id,me,lpad(floor(random()*10000)::int::text,4,'0'),now()+interval '5 minutes')
      on conflict(exchange_id) do update set issuer=excluded.issuer,code=excluded.code,
        expires_at=excluded.expires_at,failures=0
      returning * into m;
    return jsonb_build_object('code',m.code,'expiresAt',m.expires_at);
  end if;
  select * into m from meet_codes where exchange_id=e.id for update;
  if not found or m.issuer=me or m.expires_at<=now() or m.failures>=5 then perform reject('conflict'); end if;
  if b->>'code' is distinct from m.code then
    -- A wrong code returns normally so the failure count survives the transaction.
    update meet_codes set failures=failures+1 where exchange_id=e.id;
    return jsonb_build_object('ok',false,'left',4-m.failures);
  end if;
  delete from meet_codes where exchange_id=e.id;
  update exchange_receipts set received_at=now() where exchange_id=e.id and received_at is null;
  update exchanges set status='done',updated_at=now() where id=e.id returning * into e;
  perform record_event(e,me,'confirm');
  return jsonb_build_object('ok',true,'exchange',detail(e,me));
end $$;

create or replace function public.santa_api(p_token text,p_op text,p_target uuid,p_data jsonb)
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
  elsif p_op in ('meet.code','meet.verify') then
    return meet(me,p_op,p_target,p_data);
  elsif p_op in ('propose','exchange','exchanges','accept','counter','reject','withdraw',
      'cancel','delivery','confirm','reveal') then
    -- Face-to-face receipts are confirmed only by the meeting code.
    if p_op='confirm' and exists(select from exchanges where id=p_target and mode='real')
      then perform reject('conflict'); end if;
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
notify pgrst, 'reload schema';
commit;
