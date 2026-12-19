-- Run only inside the rollback fixture, as the role used by PostgREST.
set local role anon;
do $api$
declare
  a text:=repeat('1',64); b text:=repeat('2',64); c text:=repeat('3',64);
  pa jsonb; pb jsonb; x uuid; y uuid; z uuid; tx uuid; gx uuid; gy uuid;
  p jsonb:='{"spot":"강릉 월화거리","lat":37.754,"lng":128.899,"accuracy":10,"consent":true}';
  visit jsonb:=jsonb_build_object('spot','강릉 월화거리','day',(now() at time zone 'Asia/Seoul')::date+1,
    'start','12:00','end','14:00','mode','real','title','secret','amount',12000);
  digital jsonb:='{"mode":"digital","title":"secret","amount":12000,"kind":1}';
  offer jsonb; answer jsonb; wrong text;
begin
  pa:=public.santa_api(a,'register',null,'{"name":"A","gender":"여성","tags":["커피"]}')->'user';
  pb:=public.santa_api(b,'register',null,'{"name":"B","age":"20대","shareAge":true}')->'user';
  perform public.santa_api(c,'register',null,'{"name":"C"}');
  assert not (public.santa_api(b,'public',(pa->>'id')::uuid,'{}')->'user' ? 'gender');
  assert public.santa_api(a,'public',(pb->>'id')::uuid,'{}')->'user'->>'age'='20대';
  perform public.santa_api(a,'profile',null,'{"name":"Test"}');
  answer:=public.santa_api(a,'draft.save',null,'{"mode":"real","title":"test"}');
  assert jsonb_array_length(public.santa_api(a,'drafts',null,'{}')->'drafts')=1;
  perform public.santa_api(a,'draft.delete',(answer->'draft'->>'id')::uuid,'{}');
  z:=(public.santa_api(c,'gift.create',null,'{"mode":"real","kind":9,"title":"test","amount":12000}'::jsonb
    ||jsonb_build_object('requestId',gen_random_uuid()))->'gift'->>'id')::uuid;
  assert public.santa_api(c,'mine',null,'{}')->'gifts' @> '[{"unplaced":true,"available":false}]';
  assert not (public.tree_open_gifts(a) @> jsonb_build_array(jsonb_build_object('id',z)));
  perform public.santa_api(c,'visit',z,visit||'{"placement":{"x":1,"z":0,"model":"07"}}');
  assert public.tree_open_gifts(a) @> jsonb_build_array(jsonb_build_object('id',z,'model','07'));
  perform public.santa_api(c,'placement.delete',z,'{}');
  assert not (public.tree_exchange(a,p->>'spot') @> jsonb_build_array(jsonb_build_object('id',z)));
  assert not (public.tree_open_gifts(a) @> jsonb_build_array(jsonb_build_object('id',z)));
  perform public.santa_api(c,'gift.delete',z,'{}');
  x:=(public.santa_api(a,'gift.create',null,visit||jsonb_build_object('requestId',gen_random_uuid()))->'gift'->>'id')::uuid;
  y:=(public.santa_api(b,'gift.create',null,visit||jsonb_build_object('requestId',gen_random_uuid()))->'gift'->>'id')::uuid;
  perform public.santa_api(a,'gift.edit',x,'{"amount":12100}');
  perform public.santa_api(a,'placement',x,'{"x":1,"z":0,"model":"01"}');
  assert public.santa_api(b,'tree',null,p)->'gifts' @> '[{"placement":{"model":"01"}}]';
  perform public.santa_api(a,'placement.delete',x,'{}');
  assert public.santa_api(a,'counts',null,'{}')->'counts'->>'강릉 월화거리'='1';
  perform public.santa_api(a,'visit',x,visit);
  begin
    perform public.santa_api(b,'gift.delete',x,'{}');
    raise exception 'other owner';
  exception when sqlstate 'PT404' then null; end;
  offer:=jsonb_build_object('mine',x,'theirs',y,'requestId',gen_random_uuid());
  begin
    perform public.santa_api(a,'propose',null,offer||p);
    raise exception 'missing consent';
  exception when sqlstate 'PT403' then null; end;
  assert public.santa_api(a,'nearby',null,p)->'selected'->>'eligible'='true';
  assert (public.santa_api(a,'nearby',null,'{"lat":0,"lng":0,"accuracy":10}')->>'radius')::int>8000;
  perform public.santa_api(a,'arrive',null,p);
  begin
    perform public.santa_api(a,'propose',null,offer||p||'{"lat":37.7}');
    raise exception 'too far';
  exception when sqlstate 'PT403' then null; end;
  tx:=(public.santa_api(a,'propose',null,offer||p)->'exchange'->>'id')::uuid;
  begin
    perform public.santa_api(a,'accept',tx,'{}');
    raise exception 'accepted self';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.santa_api(c,'exchange',tx,'{}');
    raise exception 'unrelated viewer';
  exception when sqlstate 'PT404' then null; end;
  begin
    perform public.santa_api(a,'leave',null,'{}');
    raise exception 'left pending';
  exception when sqlstate 'PT409' then null; end;
  answer:=public.santa_api(b,'exchange',tx,'{}')->'exchange';
  perform public.santa_api(b,'counter',tx,jsonb_build_object('start',answer->'start','end',answer->'end'));
  perform public.santa_api(a,'accept',tx,jsonb_build_object('meetingAt',answer->'start'));
  begin
    perform public.santa_api(a,'confirm',tx,'{}');
    raise exception 'confirmed without meeting';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.santa_api(b,'meet.verify',tx,'{"code":"0000"}');
    raise exception 'verified before a code';
  exception when sqlstate 'PT409' then null; end;
  begin
    answer:=public.santa_api(a,'meet.code',tx,'{}');
    assert answer->>'code' ~ '^[0-9]{4}$';
    assert (answer->>'expiresAt')::timestamptz between now()+interval '4 minutes' and now()+interval '5 minutes';
    begin
      perform public.santa_api(a,'meet.verify',tx,jsonb_build_object('code',answer->>'code'));
      raise exception 'verified own code';
    exception when sqlstate 'PT409' then null; end;
    begin
      perform public.santa_api(c,'meet.verify',tx,jsonb_build_object('code',answer->>'code'));
      raise exception 'unrelated verifier';
    exception when sqlstate 'PT404' then null; end;
    assert public.santa_api(b,'meet.verify',tx,jsonb_build_object('code',answer->>'code'))->'exchange'->>'status'='done';
    assert public.santa_api(a,'reveal',tx,'{}')->'gift'->>'title'='secret';
    assert public.santa_api(b,'reveal',tx,'{}')->'gift'->>'title'='secret';
    assert public.santa_api(a,'notifications',null,'{}')->'notifications' @> '[{"kind":"confirm"}]';
    raise exception using errcode='P0999';
  exception when sqlstate 'P0999' then null; end;
  answer:=public.santa_api(a,'meet.code',tx,'{}');
  wrong:=lpad(((answer->>'code')::int+1)%10000||'',4,'0');
  for i in reverse 4..0 loop
    assert public.santa_api(b,'meet.verify',tx,jsonb_build_object('code',wrong))=jsonb_build_object('ok',false,'left',i);
  end loop;
  begin
    perform public.santa_api(b,'meet.verify',tx,jsonb_build_object('code',answer->>'code'));
    raise exception 'sixth attempt';
  exception when sqlstate 'PT409' then null; end;
  answer:=public.santa_api(a,'meet.code',tx,'{}');
  assert public.santa_api(b,'meet.verify',tx,jsonb_build_object('code','abcd'))->>'left'='4';
  perform public.santa_api(a,'cancel',tx,'{}');
  perform public.santa_api(b,'cancel',tx,'{"decision":"approve"}');
  perform public.santa_api(a,'depart',null,'{}');
  perform public.santa_api(a,'gift.delete',x,'{}');
  gx:=(public.santa_api(a,'gift.create',null,digital||jsonb_build_object('requestId',gen_random_uuid()))->'gift'->>'id')::uuid;
  gy:=(public.santa_api(b,'gift.create',null,digital||jsonb_build_object('requestId',gen_random_uuid()))->'gift'->>'id')::uuid;
  assert not (public.santa_api(b,'digital',null,'{}')->'gifts'->0 ? 'title');
  offer:=jsonb_build_object('mine',gx,'theirs',gy);
  tx:=(public.santa_api(a,'propose',null,offer||jsonb_build_object('requestId',gen_random_uuid()))->'exchange'->>'id')::uuid;
  perform public.santa_api(a,'withdraw',tx,'{}');
  tx:=(public.santa_api(a,'propose',null,offer||jsonb_build_object('requestId',gen_random_uuid()))->'exchange'->>'id')::uuid;
  perform public.santa_api(b,'reject',tx,'{}');
  tx:=(public.santa_api(a,'propose',null,offer||jsonb_build_object('requestId',gen_random_uuid()))->'exchange'->>'id')::uuid;
  perform public.santa_api(b,'accept',tx,'{}');
  begin
    perform public.santa_api(a,'confirm',tx,'{}');
    raise exception 'missing example delivery';
  exception when sqlstate 'PT409' then null; end;
  perform public.santa_api(a,'delivery',tx,'{"address":1}');
  perform public.santa_api(a,'confirm',tx,'{}');
  assert public.santa_api(a,'reveal',tx,'{}')->'gift'->>'title'='secret';
  begin
    perform public.santa_api(b,'reveal',tx,'{}');
    raise exception 'opened early';
  exception when sqlstate 'PT409' then null; end;
  perform public.santa_api(b,'delivery',tx,'{"address":0}');
  assert public.santa_api(b,'confirm',tx,'{}')->'exchange'->>'status'='done';
  z:=(public.santa_api(a,'notifications',null,'{}')->'notifications'->0->>'id')::uuid;
  perform public.santa_api(a,'read',z,'{}');
  perform public.santa_api(b,'report',null,jsonb_build_object('userId',pa->>'id','reason','test'));
  perform public.santa_api(b,'block',(pa->>'id')::uuid,'{}');
  perform public.santa_api(b,'unblock',(pa->>'id')::uuid,'{}');
  perform public.santa_api(a,'leave',null,'{}');
  assert public.santa_api(b,'received',null,'{}')->'gifts'->0->'owner'->>'name'='탈퇴한 산타';
end $api$;
reset role;
