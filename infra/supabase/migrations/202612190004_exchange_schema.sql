begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Existing guest tokens and tree_exchange RPC stay valid.
alter table public.tree_guests
  add column age_band text check (age_band in ('10대','20대','30대','40대','50대','60대','70대','80대','90대 이상')),
  add column share_age boolean not null default false,
  add column gender text check (gender in ('여성','남성','기타')),
  add column created_at timestamptz not null default now(),
  add constraint share_known_age check (not share_age or age_band is not null);

-- Cache by guest and original tag. Stale tags can be ignored on profile edits.
create table public.interest_links (
  guest uuid not null references public.tree_guests on delete cascade,
  tag text not null check (length(trim(tag)) between 1 and 8),
  related varchar(8)[] not null check (cardinality(related) between 1 and 5
    and array_ndims(related)=1 and array_position(related,null) is null and not tag=any(related)),
  model text not null,
  generated_at timestamptz not null default now(),
  primary key (guest,tag)
);

-- /api/generate is independent from recommendations. Keep only normalized output.
create table public.ai_verdicts (
  id uuid primary key default gen_random_uuid(),
  guest uuid references public.tree_guests on delete cascade,
  source text not null check (source in ('ai','fallback')),
  model text not null,
  score smallint not null check (score between 0 and 100),
  grade text generated always as (case when score>=80 then 'gold'
    when score>=50 then 'silver' else 'coal' end) stored,
  headline text not null, reasons text[] not null check (cardinality(reasons)=3),
  santa_comment text not null,
  created_at timestamptz not null default now()
);
create index verdicts_by_guest on public.ai_verdicts(guest,created_at desc);

-- Direction matters: only the viewer's AI links contribute to interestMatch.
-- Use a new version for each algorithm/IDF snapshot.
create table public.interest_matches (
  viewer uuid not null references public.tree_guests on delete cascade,
  candidate uuid not null references public.tree_guests on delete cascade,
  version text not null check (length(trim(version))>0),
  score numeric not null check (score between 0 and 1),
  shared varchar(8)[] not null default '{}' check (cardinality(shared)<=3),
  similar_tags varchar(8)[] not null default '{}' check (cardinality(similar_tags)<=3),
  calculated_at timestamptz not null default now(),
  primary key (viewer,candidate,version),
  check (viewer<>candidate)
);
create index ranked_candidates on public.interest_matches(viewer,version,score desc);
create index matches_by_candidate on public.interest_matches(candidate);
create index guests_by_interest on public.tree_guests using gin(tags);
create function public.invalidate_interest_matches() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_table_name='tree_guests' then
    delete from public.interest_matches where viewer=new.id or candidate=new.id;
    delete from public.interest_links where guest=new.id and not tag=any(new.tags);
  else
    if tg_op<>'INSERT' then delete from public.interest_matches where viewer=old.guest; end if;
    if tg_op<>'DELETE' then delete from public.interest_matches where viewer=new.guest; end if;
  end if;
  return null;
end $$;
revoke all on function public.invalidate_interest_matches() from public,anon,authenticated;
create trigger tags_changed after update of tags on public.tree_guests
  for each row when (old.tags is distinct from new.tags) execute function public.invalidate_interest_matches();
create trigger links_changed after insert or update or delete on public.interest_links
  for each row execute function public.invalidate_interest_matches();

alter table public.tree_gifts
  add column mode text not null default 'real' check (mode in ('real','digital')),
  add column kind smallint check (kind between 0 and 8),
  add column image_ref text,
  add column price_band integer generated always as (least(3,amount/10000)) stored,
  alter column spot drop not null,
  alter column visit_day drop not null,
  alter column starts drop not null,
  alter column ends drop not null,
  add constraint gift_visit_by_mode check (
    (mode='real' and num_nonnulls(spot,visit_day,starts,ends)=4 and length(trim(spot))>0)
    or (mode='digital' and num_nonnulls(spot,visit_day,starts,ends)=0)),
  add unique (id,guest,mode,price_band),
  add unique (id,mode);
create index gifts_browse on public.tree_gifts(mode,price_band,created_at desc);
create index gifts_by_owner on public.tree_gifts(guest,created_at desc);

create table public.gift_drafts (
  id uuid primary key default gen_random_uuid(),
  guest uuid not null references public.tree_guests on delete cascade,
  mode text not null check (mode in ('real','digital')),
  title varchar(20), amount integer check (amount between 1 and 9999999),
  kind smallint check (kind between 0 and 8), image_ref text,
  spot text, visit_day date, starts time, ends time,
  updated_at timestamptz not null default now()
);
create index drafts_by_owner on public.gift_drafts(guest,updated_at desc);

-- y is computed from the stack in drop.ts.
create table public.gift_placements (
  gift uuid primary key,
  mode text not null default 'real' check (mode='real'),
  foreign key (gift,mode) references public.tree_gifts(id,mode) on delete cascade,
  x double precision not null, z double precision not null,
  model text not null check (model in ('01','02','03','04','07','08','09','10')),
  sort_order bigint not null check (sort_order>=0),
  updated_at timestamptz not null default now(),
  check (x*x+z*z between 0.29159999 and 2.82240001)
);

create table public.exchanges (
  id uuid primary key default gen_random_uuid(),
  proposer uuid not null, recipient uuid not null,
  offered_gift uuid not null, requested_gift uuid not null,
  mode text not null check (mode in ('real','digital')),
  price_band integer not null check (price_band between 0 and 3),
  foreign key (offered_gift,proposer,mode,price_band)
    references public.tree_gifts(id,guest,mode,price_band),
  foreign key (requested_gift,recipient,mode,price_band)
    references public.tree_gifts(id,guest,mode,price_band),
  check (proposer<>recipient and offered_gift<>requested_gift),
  status text not null default 'pending' check (status in
    ('pending','agreed','cancel','issue','done','cancelled','rejected','withdrawn','expired')),
  nearby boolean not null default false,
  last_proposed_by uuid not null check (last_proposed_by in (proposer,recipient)),
  cancel_requested_by uuid check (cancel_requested_by in (proposer,recipient)),
  check (status<>'cancel' or cancel_requested_by is not null),
  meeting_spot text, window_start timestamptz, window_end timestamptz, meeting_at timestamptz,
  ornament text, meeting_number integer check (meeting_number>0),
  check ((mode='digital' and num_nonnulls(meeting_spot,window_start,window_end,meeting_at)=0)
    or (mode='real' and num_nonnulls(meeting_spot,window_start,window_end)=3
        and length(trim(meeting_spot))>0 and window_start<window_end
        and (meeting_at is null or meeting_at between window_start and window_end)
        and (status not in ('agreed','cancel','done') or meeting_at is not null))),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id,mode)
);
create index exchanges_by_proposer on public.exchanges(proposer,status,updated_at desc);
create index exchanges_by_recipient on public.exchanges(recipient,status,updated_at desc);
create index exchanges_offered on public.exchanges(offered_gift);
create index exchanges_requested on public.exchanges(requested_gift);
create unique index one_pending_pair on public.exchanges
  (least(offered_gift,requested_gift),greatest(offered_gift,requested_gift)) where status='pending';

-- One row per receiving party. A single unique index covers both sides of every deal.
create table public.exchange_receipts (
  exchange_id uuid not null references public.exchanges on delete cascade,
  receiver uuid not null references public.tree_guests,
  gift uuid not null references public.tree_gifts,
  received_at timestamptz,
  released_at timestamptz,
  primary key(exchange_id,receiver),
  unique(exchange_id,gift),
  check (received_at is null or released_at is null)
);
create unique index one_deal_per_gift on public.exchange_receipts(gift) where released_at is null;
create index receipts_by_receiver on public.exchange_receipts(receiver,received_at desc);

create function public.sync_exchange_receipts() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' and (new.proposer,new.recipient,new.offered_gift,new.requested_gift)
     is distinct from (old.proposer,old.recipient,old.offered_gift,old.requested_gift) then
    raise exception 'exchange gifts and participants are immutable';
  end if;
  if new.status in ('agreed','cancel','issue','done') then
    insert into public.exchange_receipts(exchange_id,receiver,gift) values
      (new.id,new.proposer,new.requested_gift),(new.id,new.recipient,new.offered_gift)
      on conflict(exchange_id,receiver) do update set released_at=null;
    if new.status='done' and (select count(*) from public.exchange_receipts
      where exchange_id=new.id and received_at is not null)<>2 then
      raise exception 'both confirmations required' using errcode='23514';
    end if;
  else
    update public.exchange_receipts set released_at=now()
      where exchange_id=new.id and released_at is null;
  end if;
  return new;
end $$;
revoke all on function public.sync_exchange_receipts() from public,anon,authenticated;
create trigger exchange_receipts_sync after insert or update on public.exchanges
  for each row execute function public.sync_exchange_receipts();

create table public.exchange_events (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges on delete cascade,
  actor uuid references public.tree_guests,
  event_type text not null check (length(trim(event_type)) between 1 and 48),
  details jsonb not null default '{}' check (jsonb_typeof(details)='object'),
  created_at timestamptz not null default now()
);
create index exchange_timeline on public.exchange_events(exchange_id,created_at);

-- Only opaque references to private delivery data belong here.
create table public.digital_deliveries (
  exchange_id uuid not null,
  mode text not null default 'digital' check (mode='digital'),
  receiver uuid not null,
  foreign key (exchange_id,mode) references public.exchanges(id,mode) on delete cascade,
  foreign key (exchange_id,receiver) references public.exchange_receipts(exchange_id,receiver) on delete cascade,
  delivery_ref text not null check (length(trim(delivery_ref))>0),
  submitted_at timestamptz not null default now(),
  delivered_at timestamptz,
  primary key(exchange_id,receiver)
);

-- Supabase Presence carries approximate positions, never persist a GPS trail.
create table public.nearby_sessions (
  guest uuid primary key references public.tree_guests on delete cascade,
  presence_id uuid not null unique default gen_random_uuid(),
  gift uuid not null,
  mode text not null check (mode in ('real','digital')),
  price_band integer not null,
  foreign key (gift,guest,mode,price_band)
    references public.tree_gifts(id,guest,mode,price_band) on delete cascade,
  carrying boolean not null default false,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at>started_at),
  stopped_at timestamptz
);
create index nearby_active on public.nearby_sessions(mode,price_band,expires_at) where stopped_at is null;

create table public.user_blocks (
  blocker uuid not null references public.tree_guests on delete cascade,
  blocked uuid not null references public.tree_guests on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker,blocked), check (blocker<>blocked)
);
create index blocked_users on public.user_blocks(blocked,blocker);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references public.tree_guests,
  reported uuid not null references public.tree_guests,
  exchange_id uuid references public.exchanges,
  reason text not null check (length(trim(reason)) between 1 and 500),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (reporter<>reported)
);
create index reports_queue on public.reports(status,created_at);
create index reports_by_exchange on public.reports(exchange_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  guest uuid not null references public.tree_guests on delete cascade,
  event_id uuid references public.exchange_events on delete cascade,
  kind text not null check (length(trim(kind)) between 1 and 48),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique(guest,event_id)
);
create index notification_inbox on public.notifications(guest,created_at desc);
create index unread_notifications on public.notifications(guest) where read_at is null;

-- The current guest cookie is not an auth.uid(). Keep direct client access closed.
do $permissions$
declare t text;
begin
  foreach t in array array['interest_links','ai_verdicts','interest_matches','gift_drafts','gift_placements','exchanges',
    'exchange_receipts','exchange_events','digital_deliveries','nearby_sessions',
    'user_blocks','reports','notifications'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to service_role',t);
  end loop;
end $permissions$;
notify pgrst, 'reload schema';
commit;
