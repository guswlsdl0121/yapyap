-- 아직 원격 DB에 적용하지 않았다. 적용은 DB 담당자 승인 뒤에 한다 (AGENTS.md §4).
-- 202612190004_exchange_schema 다음에 적용한다. 선물 종류에 9번 "기타"를 더한다(POLICY T-01, web/src/config/santa.ts의 giftKinds).
-- 지금 /api/tree-gifts와 tree_exchange는 kind를 저장하지 않으므로 적용 전에도 등록이 막히지 않는다.
begin;
alter table public.tree_gifts drop constraint if exists tree_gifts_kind_check;
alter table public.tree_gifts add constraint tree_gifts_kind_check check (kind between 0 and 9);
alter table public.gift_drafts drop constraint if exists gift_drafts_kind_check;
alter table public.gift_drafts add constraint gift_drafts_kind_check check (kind between 0 and 9);
commit;
