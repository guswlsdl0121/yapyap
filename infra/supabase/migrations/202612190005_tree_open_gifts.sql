-- 아직 원격 DB에 적용하지 않았다. 적용은 사람 승인 뒤에 한다 (AGENTS.md §4).
-- 적용 전에는 /api/recommendations가 명소별 tree_exchange 조회로 대신한다.
begin;
-- 202612190004_exchange_schema 다음에 적용한다. 모든 명소에서 방문이 끝나지 않은 대면 선물을 최신순으로 최대 200개. 남의 선물에는 title·amount를 넣지 않는다.
create function public.tree_open_gifts(p_token text, p_limit integer default 200)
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
    'band',least(3,o.amount/10000),'mine',o.guest is not distinct from owner_id
  ) || case when o.guest=owner_id then jsonb_build_object('title',o.title,'amount',o.amount)
            else '{}'::jsonb end order by o.created_at desc),'[]'::jsonb)
  from (
    select g.id,g.guest,g.spot,g.title,g.amount,g.visit_day,g.starts,g.ends,g.created_at,u.nickname,u.tags
    from public.tree_gifts g join public.tree_guests u on u.id=g.guest
    where g.mode='real' and g.visit_day + g.ends > local_now
    order by g.created_at desc
    limit size
  ) o);
end $$;
revoke all on function public.tree_open_gifts(text,integer) from public;
grant execute on function public.tree_open_gifts(text,integer) to anon, authenticated;
commit;
