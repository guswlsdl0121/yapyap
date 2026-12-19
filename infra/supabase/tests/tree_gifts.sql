-- Run on a disposable local database after the migration, never against shared data.
begin;
set local role anon;
do $$
declare
  token_a text := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  token_b text := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  place text := '강릉 월화거리';
  gift jsonb := jsonb_build_object('requestId',gen_random_uuid(),'name','산타','title','비밀',
    'amount',10000,'tags',array['커피'],'day',(now() at time zone 'Asia/Seoul')::date+1,
    'start','12:00','end','13:00');
  rows_out jsonb;
begin
  assert not has_table_privilege('anon','public.tree_guests','select');
  assert not has_table_privilege('anon','public.tree_gifts','select');
  perform public.tree_exchange(token_a,place,gift);
  perform public.tree_exchange(token_a,place,gift);
  rows_out := public.tree_exchange(token_a,null);
  assert jsonb_array_length(rows_out)=1;
  assert rows_out->0->>'title'='비밀' and rows_out->0->>'amount'='10000';
  assert rows_out->0->>'requestId'=gift->>'requestId';
  assert public.tree_exchange(token_b,null)='[]'::jsonb;
  rows_out := public.tree_exchange(token_b,place);
  assert rows_out->0->>'band'='1' and rows_out->0->>'mine'='false';
  assert not (rows_out->0 ?| array['title','amount','credential','guest','requestId','model']);
  -- An owner can add a wrapping to an older gift.
  perform public.tree_exchange(token_a,place,jsonb_build_object(
    'id',rows_out->0->>'id','placement','{"x":0,"z":1,"model":"07","order":1}'::jsonb));
  assert public.tree_exchange(token_b,place)->0->>'model'='07';
  begin
    perform public.tree_exchange(token_b,place,gift || '{"end":"12:00"}');
    raise exception 'accepted empty time range';
  exception when check_violation then null;
  end;
  begin
    perform public.tree_exchange(token_b,place,gift || '{"amount":0}');
    raise exception 'accepted zero price';
  exception when check_violation then null;
  end;
  assert public.tree_exchange(token_b,null)='[]'::jsonb;
end $$;

do $$
declare
  owner_token text := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  peer_token text := encode(sha256(convert_to(gen_random_uuid()::text,'UTF8')),'hex');
  place text := '제주 탐라광장';
  other_place text := '서귀포 1호광장';
  first_box jsonb := '{"model":"09","x":0.54,"z":0,"order":0}';
  next_box jsonb := '{"model":"10","x":0,"z":-1.68,"order":2}';
  gift jsonb := jsonb_build_object('requestId',gen_random_uuid(),'name','산타','title','비밀',
    'amount',11000,'tags',array['커피'],'day',(now() at time zone 'Asia/Seoul')::date+1,
    'start','12:00','end','13:00','placement',first_box);
  owner_row jsonb;
  peer_row jsonb;
  move jsonb;
  bad_box jsonb;
begin
  assert not has_table_privilege('anon','public.gift_placements','select,insert,update,delete');
  -- Rejected placements must not leave an unwrapped gift behind.
  foreach bad_box in array array['{"model":"05"}'::jsonb,'{"x":0}','{"order":-1}'] loop
    begin
      perform public.tree_exchange(owner_token,place,gift || jsonb_build_object('placement',first_box || bad_box));
      raise exception 'invalid placement accepted';
    exception when check_violation then null; end;
  end loop;
  assert public.tree_exchange(owner_token,null)='[]'::jsonb;

  owner_row := public.tree_exchange(owner_token,place,gift)->0;
  assert owner_row @> first_box and owner_row->>'requestId'=gift->>'requestId';
  perform public.tree_exchange(peer_token,other_place,gift || jsonb_build_object('requestId',gen_random_uuid()));
  peer_row := public.tree_exchange(peer_token,place)->0;
  assert peer_row @> first_box and peer_row->>'id'=owner_row->>'id' and peer_row->>'mine'='false';
  assert not (peer_row ?| array['title','amount','requestId','credential','guest']);

  move := jsonb_build_object('id',owner_row->>'id','placement',next_box);
  begin
    perform public.tree_exchange(peer_token,place,move);
    raise exception 'another owner changed gift';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.tree_exchange(owner_token,other_place,move);
    raise exception 'changed gift across spots';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.tree_exchange(owner_token,place,move || '{"title":"교체"}');
    raise exception 'changed gift details during move';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.tree_exchange(owner_token,place,move || '{"placement":{"x":1,"z":0,"order":0,"model":10}}');
    raise exception 'non-string model accepted';
  exception when invalid_parameter_value then null; end;
  assert public.tree_exchange(peer_token,place)->0 @> first_box;

  assert public.tree_exchange(owner_token,place,move)->0 @> next_box;
  perform public.tree_exchange(owner_token,place,gift);
  assert jsonb_array_length(public.tree_exchange(owner_token,null))=1;
  peer_row := public.tree_exchange(peer_token,place)->0;
  assert peer_row @> next_box and peer_row->>'id'=owner_row->>'id';
  select value into peer_row from jsonb_array_elements(public.tree_open_gifts(peer_token))
    where value->>'id'=owner_row->>'id';
  assert peer_row->>'model'='10';
  assert not (peer_row ?| array['title','amount','requestId','credential','guest','x','z','order']);
end $$;
rollback;
