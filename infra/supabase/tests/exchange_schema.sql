-- Inside the rollback-only local fixture in tree_gifts.mjs.
do $test$
declare
  a uuid; b uuid; c uuid; first_gift uuid; second_gift uuid; other_gift uuid;
  tx uuid; ev uuid; t text;
begin
  foreach t in array array['interest_links','ai_verdicts','interest_matches','gift_drafts',
    'gift_placements','exchanges','exchange_receipts','exchange_events','digital_deliveries',
    'nearby_sessions','user_blocks','reports','notifications'] loop
    assert (select relrowsecurity from pg_class where oid=('public.'||t)::regclass);
    assert not has_table_privilege('anon','public.'||t,'select,insert,update,delete');
    assert not has_table_privilege('authenticated','public.'||t,'select,insert,update,delete');
  end loop;
  insert into public.tree_guests(credential,nickname,tags) values ('a','A','{coffee}') returning id into a;
  insert into public.tree_guests(credential,nickname,tags) values ('b','B','{latte}') returning id into b;
  insert into public.tree_guests(credential,nickname,tags) values ('c','C','{}') returning id into c;
  insert into public.interest_links(guest,tag,related,model) values(a,'coffee','{latte}','test');
  insert into public.interest_matches(viewer,candidate,version,score,similar_tags) values(a,b,'1',0.8,'{latte}');
  update public.tree_guests set tags='{}' where id=a;
  assert not exists(select from public.interest_matches where viewer=a);
  assert not exists(select from public.interest_links where guest=a);
  insert into public.ai_verdicts(guest,source,model,score,headline,reasons,santa_comment)
    values(a,'ai','test',80,'test','{a,b,c}','test');
  assert (select grade='gold' from public.ai_verdicts where guest=a);
  insert into public.gift_drafts(guest,mode) values(a,'real');
  insert into public.tree_gifts(guest,request_id,title,amount,spot,visit_day,starts,ends)
    values(a,gen_random_uuid(),'X',10000,'Test',current_date,'10:00','11:00') returning id into first_gift;
  insert into public.gift_placements(gift,x,z,model,sort_order) values(first_gift,0,1.68,'01',1);
  insert into public.nearby_sessions(guest,gift,mode,price_band,expires_at)
    values(a,first_gift,'real',1,now()+interval '10 minutes');
  begin
    insert into public.tree_gifts(guest,request_id,title,amount) values(a,gen_random_uuid(),'X',9000);
    raise exception 'missing real visit accepted';
  exception when check_violation then null; end;
  insert into public.tree_gifts(guest,request_id,title,amount,mode)
    values(a,gen_random_uuid(),'A',10000,'digital') returning id into first_gift;
  insert into public.tree_gifts(guest,request_id,title,amount,mode)
    values(b,gen_random_uuid(),'B',19999,'digital') returning id into second_gift;
  insert into public.tree_gifts(guest,request_id,title,amount,mode)
    values(c,gen_random_uuid(),'C',10001,'digital') returning id into other_gift;
  begin
    insert into public.exchanges(proposer,recipient,offered_gift,requested_gift,mode,price_band,last_proposed_by)
      values(a,b,first_gift,second_gift,'digital',2,a);
    raise exception 'wrong price band accepted';
  exception when foreign_key_violation then null; end;
  insert into public.exchanges(proposer,recipient,offered_gift,requested_gift,mode,price_band,last_proposed_by)
    values(a,b,first_gift,second_gift,'digital',1,a) returning id into tx;
  update public.exchanges set status='agreed' where id=tx;
  assert (select count(*) from public.exchange_receipts where exchange_id=tx)=2;
  begin
    insert into public.exchanges(proposer,recipient,offered_gift,requested_gift,mode,price_band,last_proposed_by,status)
      values(c,a,other_gift,first_gift,'digital',1,c,'agreed');
    raise exception 'duplicate gift reservation';
  exception when unique_violation then null; end;
  insert into public.digital_deliveries(exchange_id,receiver,delivery_ref) values(tx,a,'test');
  update public.exchange_receipts set received_at=now() where exchange_id=tx and receiver=a;
  begin
    update public.exchanges set status='done' where id=tx;
    raise exception 'completed before both receipts';
  exception when check_violation then null; end;
  update public.exchange_receipts set received_at=now() where exchange_id=tx and receiver=b;
  update public.exchanges set status='done' where id=tx;
  insert into public.exchange_events(exchange_id,actor,event_type) values(tx,b,'done') returning id into ev;
  insert into public.notifications(guest,event_id,kind) values(a,ev,'done');
  insert into public.user_blocks(blocker,blocked) values(a,c);
  insert into public.reports(reporter,reported,reason) values(a,c,'test');
end $test$;
