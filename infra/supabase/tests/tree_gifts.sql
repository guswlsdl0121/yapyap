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
  assert public.tree_exchange(token_b,null)='[]'::jsonb;
  rows_out := public.tree_exchange(token_b,place);
  assert rows_out->0->>'band'='1' and rows_out->0->>'mine'='false';
  assert not (rows_out->0 ?| array['title','amount','credential','guest']);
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
rollback;
