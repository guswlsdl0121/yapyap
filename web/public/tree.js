'use strict';

const linkedSpotIds = () => new Set(Object.values(demo.placements).map(p=>p.remoteId).filter(Boolean));
function treeGifts(place) {
  const live = activeSpot?.index===place && activeSpot.gifts;
  if (window.SantaLive && activeSpot?.index===place) {
    return infoGifts().map(g=>({...g,...g.placement,remoteId:g.id,order:g.placement?.order ?? 0,
      model:treeWrapModel(g.placement?.model,g.id)}));
  }
  const shared = new Map((live || []).map(g=>[g.id,g]));
  const gifts = catalog.tree(place).filter(g=>{
    if (!available(g)) return false;
    const remoteId = demo.placements[g.id]?.remoteId;
    return !live || !remoteId || shared.get(remoteId)?.mine;
  });
  const remote = live ? infoGifts() : [];
  const cards = [...remote,...gifts.filter(g=>g.peer===null),...rankedPeers(gifts.filter(g=>g.peer!==null))];
  return cards.map(g=>{
    // A linked local product and its public card have different IDs but one placement.
    const local = demo.placements[g.id];
    const remoteId = g.person ? g.id : local?.remoteId;
    const row = shared.get(remoteId);
    const placement = row || local?.spot;
    // Before shared wrapping, the original choice existed only on the owner's device.
    // Keep that choice for the editor, but show everyone the same public box.
    const previousWrap = row?.mine && !row.model ? local?.spot : undefined;
    return {...g,remoteId,previousWrap,model:treeWrapModel(placement?.model,remoteId || g.id),
      x:placement?.x,z:placement?.z,order:placement?.order ?? 0};
  });
}
const currentCard = id => treeGifts(currentTree()).find(g=>g.id===id);
const cardOwner = g => g.person || (g.peer === null ? publicSelf() : neighbors[g.peer]);
const colorKey = g => 'band-'+priceBands.indexOf(g.band);
const bandLabel = g => `<span class="price-label ${colorKey(g)}">${g.band}</span>`;
function treeWrapArt(model) {
  const index = treeWraps.findIndex(([code])=>code===model);
  if (index<0) return '';
  return `<span class="tree-wrap" data-wrap="${model}" aria-hidden="true" style="background-position:${100*index/(treeWraps.length-1)}% center"></span>`;
}
const sealedBox = g => `<span class="sealed-box ${colorKey(g)}" aria-hidden="true">${treeWrapArt(g.model) || wrappedArt(g)}</span>`;
const treeVisit = (g, full=false) => `<span class="tree-visit">${icon('clock')}
  <span>${full?'방문 예정 ':''}<span class="visit-slot">${escapeText(g.slot || visitLabel(g))}</span></span></span>`;
function treeInterest(person) {
  return `<span class="tree-interest${interestClose(person)?' shared':''}">${interestLabel(person)}</span>`;
}

function treePresent(g) {
  const person = cardOwner(g);
  const label = `${g.peer===null?'내 선물':person.name+'님의 비밀 선물'} · ${g.band} · 방문 시간 ${escapeText(g.slot || visitLabel(g))}`;
  return btn('giftCard',`${treeWrapArt(g.model)}${avatar(person.avatar)}${g.peer===null?'<small>내 선물</small>':''}`,
    g.id,'tree-present '+colorKey(g),`aria-label="${label}" title="${label}"`);
}

function giftListRow(g) {
  const owner = cardOwner(g);
  const own = g.peer === null ? (g.person ? g : privateItem(g)) : null;
  const common = own ? [] : interests(owner);
  return btn('giftCard',`${sealedBox(g)}
    <span class="row-txt">
      <span class="tree-line"><strong>${own ? '내 선물' : owner.name+'님의 비밀 선물'}</strong>${bandLabel(g)}</span>
      <span class="tree-line">${treeVisit(g)}${own ? '' : treeInterest(owner)}</span>
      ${own ? `<small>${escapeText(own.title)}</small>` : postcardTopics(owner.tags,common)}
    </span>${icon('right')}`,g.id,'row');
}

let activeSpot;
async function renderSpot(index) {
  activeSpot = null;
  const route = location.hash;
  const status = message => {
    screenRoot.className = 'tree-page';
    screenRoot.innerHTML = `<div class="tree-bar"><a class="round" href="#map" aria-label="선물 지도로 돌아가기">${icon('left')}</a></div>
      <div class="tree-heading"><p role="status">${message}</p></div>`;
  };
  status('트리 정보를 불러오고 있어요.');
  try {
    const name = places[index]?.name ?? decodeURIComponent(route.slice(6));
    const response = await fetch('/api/live-map');
    if (!response.ok) throw new Error();
    const {spots,live,config} = await response.json();
    if (route !== location.hash) return;
    const spot = spots.find(s => s.name === name);
    if (!spot) return status('이 트리를 찾지 못했어요. 지도에서 다시 선택해 주세요.');
    if (index===null) {
      index = places.push(mapVenue(spot))-1;
      demo.mapVenues.push(places[index]);
      save();
    }
    spot.index = index;
    spot.localDemo = !live && !config && ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    activeSpot = spot;
    document.title = 'SantaCross · '+spot.name;
    if (window.SantaLive) SantaLive.watchTree(spot);

    await reloadSpot(spot);
  } catch {
    if (route === location.hash) status('트리를 열 수 없어요. 지도에서 다시 시도해 주세요.');
  }
}

function renderTree(place, view='tree', edit) {
  disposeTree();
  const gifts = treeGifts(place);
  const live = activeSpot?.index===place;
  const info = live ? activeSpot : places[place];
  const list = view === 'list';
  screenRoot.className = 'tree-page'+(list?' list-view':'');
  screenRoot.innerHTML = `
    <div class="sky" aria-hidden="true"></div>
    <div class="tree-bar">
      <a class="round" href="#map" aria-label="선물 지도로 돌아가기">${icon('left')}</a>
      <div class="mode-switch" role="group" aria-label="선물 보기 방식">
        ${btn('treeView',icon('tree')+'트리 보기','tree','',`aria-pressed="${!list}"`)}
        ${btn('treeView',icon('list')+'목록 보기','list','',`aria-pressed="${list}"`)}
      </div>
      ${live ? `<a class="round" href="${escapeText(info.source)}" target="_blank" rel="noopener noreferrer" aria-label="명소 출처 보기">${icon('pin')}</a>` : roundBtn('placeList','pin','다른 트리 보기')}
    </div>
    <div class="tree-heading">
      <h1 class="${info.name.length>18?'long-name':''}">${escapeText(info.name)}</h1>
      <p class="tree-address">${escapeText(info.address || '트리 명소')}</p>
      <p>선물 <b>${gifts.length}개</b>${list && myTags.length ? ' <span>·</span> 관심사 비슷한 순' : ''}</p>
    </div>
    ${list?`<div class="tree-list rows">${gifts.map(giftListRow).join('')}</div>`:
      `<div class="tree-scene">
        <div class="fir" role="img" aria-label="눈 쌓인 크리스마스트리">${sparkles()}</div>
        <div class="presents" aria-label="트리 아래 선물">
          ${gifts.map(treePresent).join('')}
        </div>
      </div>`}
    ${!gifts.length && !edit ? '<div class="tree-legend"><p class="tree-help">아직 선물이 없어요. 첫 선물을 놓아 보세요.</p></div>' :
      !list ? `<div class="tree-legend">
        <p class="tree-help">선물을 눌러 산타의 방문 시간과 관심사를 보세요</p>
        <div>${priceBands.map(band=>bandLabel({band})).join('')}</div>
      </div>`:''}
    ${live && info.failed ? btn('retrySpot','선물 다시 불러오기','','tree-place') : btn('chooseTreeGift',icon('gift')+'트리에 선물 놓기','','tree-place')}`;
  if (!list) mountTree(gifts,edit);
}

action.treeView = view => {
  renderTree(currentTree(),view);
  $('.tree-bar [aria-pressed=true]').focus({preventScroll:true});
};

const preparedForTree = place => mineList('real').filter(g=>SantaDomain.canPlaceGift(g,place));

action.chooseTreeGift = () => {
  const place = currentTree();
  if (window.SantaLive && activeSpot?.index===place) return SantaLive.chooseGift(activeSpot);
  const choices = preparedForTree(place);
  const placed = treeGifts(place).filter(g=>g.peer===null);
  sheet('내가 준비한 선물',`
    ${choices.length ? `<p class="sub"><b>${escapeText(places[place].name)}</b>에 놓을 대면 선물을 골라 주세요.</p>
      <div class="rows">${choices.map(g=>row(privateItem(g),'putGift',bandLabel(g))).join('')}</div>
      <p class="hint">${icon('lock')}포장은 모두에게 보여요. 상품명과 정확한 금액은 비공개예요.</p>` :
      `<p class="sub">지금 놓을 수 있는 선물이 없어요. ‘내 선물’에서 대면 교환용 선물을 먼저 등록해 주세요.</p>
      ${btn('inbox',icon('gift')+'내 선물로 이동')}`}
    ${placed.length ? `<h3>이 트리에 놓은 선물 옮기기</h3>
      <div class="rows">${placed.map(g=>btn('moveTreeGift',sealedBox(g)+
        '<span class="row-txt"><strong>'+escapeText(g.person ? g.title : privateItem(g).title)+'</strong>'+
        treeVisit(g)+'</span>'+icon('right'),g.id,'row')).join('')}</div>` : ''}`);
};
action.putGift = id => chooseVisit(id,currentTree());

action.giftCard = id => {
  if (activeSpot?.index===currentTree() && activeSpot.gifts?.some(g=>g.id===id)) return showSpotGift(id);
  const g = currentCard(id);
  if (!g) return staleSelection();
  const person = cardOwner(g);
  const own = g.peer === null ? privateItem(g) : null;
  const common = own ? [] : interests(person);
  const pendingOffer = demo.offers.find(o=>pending(o) && o.theirs===id);
  sheet('선물 카드',`
    <div class="tree-ticket">
      <div class="ticket-header">
        <span>${avatar(person.avatar)}<span class="ticket-name"><b>${person.name}</b>${ageTag(person)}</span></span>
        ${bandLabel(g)}
      </div>
      <div class="gift-hero ${colorKey(g)}">
        ${sealedBox(g)}
        <h3>${own ? escapeText(own.title) : person.name+'님의 비밀 선물'}</h3>
        ${own ? '<p>'+giftKinds[own.image]+'</p>' : ''}
      </div>
      <div class="ticket-interests">
        ${own ? '' : myTags.length ? treeInterest(person) : btn('profile','관심사 추가하기'+icon('right'),'','tree-interest')}
        ${postcardTopics(person.tags,common)}
      </div>
      <div class="tree-meeting">
        <p class="hint">${icon('pin')}${escapeText(places[g.place].name)}</p>
        ${treeVisit(g,true)}
      </div>
    </div>
    ${g.previousWrap ? '<p class="hint">이전에 고른 포장은 이 기기에만 있어요. 다시 놓으면 다른 산타에게도 보여요.</p>' : ''}
    ${own ? btn('moveTreeGift',g.previousWrap ? '이전 포장으로 다시 놓기' : '포장과 위치 바꾸기',id)+btn('close','다른 선물 보기','','secondary') :
      pendingOffer ? btn('offer',icon('clock')+'보낸 신청 보기',pendingOffer.id) :
      btn('applyGift',icon('swap')+'선물 교환 신청',id)}`, 'gift-card');
};

action.applyGift = id => {
  const card = currentCard(id);
  if (!card || card.peer === null) return staleSelection();
  const choices = mineList('real').filter(m=>SantaDomain.canApplyAtTree(m,card));
  const ready = preparedForTree(card.place).some(g=>g.band===card.band);
  const active = selected().mine;
  choices.sort((a,b)=>Number(b.id===active)-Number(a.id===active));
  sheet('교환할 내 선물',`
    <p class="sub">${cardOwner(card).name}님과 교환할 <b>${card.band}</b> 선물을 ${choices.length?'선택해 주세요.':'먼저 트리에 놓아 주세요.'}</p>
    ${treeVisit(card)}
    ${choices.length?`<div class="rows">${choices.map(m=>
      row(privateItem(m),'pairGift',m.band+' · '+escapeText(places[m.place].name),m.id,icon('right'),`data-card="${id}"`)).join('')}</div>`:
      ready ? `<p class="hint">내 선물에 같은 가격대의 대면 선물이 있어요.</p>
        ${btn('chooseTreeGift',icon('gift')+'트리에 선물 놓기')}` :
      `<p class="hint">‘내 선물’에서 같은 가격대의 대면 선물을 등록할 수 있어요.</p>
        ${btn('inbox','내 선물로 이동')}`}`);
};

action.pairGift = (id,button) => {
  const card = currentCard(button.dataset.card);
  const mine = mineList('real').find(g=>g.id===id);
  if (!SantaDomain.canApplyAtTree(mine,card)) return staleSelection();
  selection.real = {mine:id,theirs:card.id};
  proposalForm(mine,card);
};

function infoGifts() {
  const gifts = activeSpot.gifts || [];
  const linked = linkedSpotIds();
  return gifts.filter(g=>window.SantaLive || !g.mine || !linked.has(g.id)).sort((a,b)=>Number(b.mine)-Number(a.mine) ||
    matchWith(b.person).score-matchWith(a.person).score);
}

function setSpotGifts(spot, rows) {
  spot.failed = false;
  spot.gifts = rows.map(g=>({
    ...g, place:spot.index, mode:'real', peer:g.mine ? null : g.id, band:priceBands[g.band],
    slot:g.day+' '+g.start+' ~ '+g.end,
    person:{name:escapeText(g.name),avatar:g.mine?0:1,tags:g.tags.map(escapeText),ageBand:escapeText(g.owner?.age || '')}
  }));
}

async function reloadSpot(spot) {
  try {
    if (window.SantaLive) {
      const {gifts} = await SantaLive.api('trees/'+encodeURIComponent(spot.name));
      setSpotGifts(spot,gifts);
    } else {
      const res = await fetch('/api/tree-gifts?spot='+encodeURIComponent(spot.name));
      if (res.status===503 && spot.localDemo && activeSpot===spot && currentTree()===spot.index) {
        activeSpot = null;
        return renderTree(spot.index);
      }
      if (!res.ok) throw new Error();
      setSpotGifts(spot,(await res.json()).gifts);
    }
  } catch {
    spot.failed = true;
  }
  if (activeSpot===spot && currentTree()===spot.index) renderTree(spot.index);
}
action.retrySpot = () => reloadSpot(activeSpot);

function showSpotGift(id) {
  const g = currentCard(id);
  if (!g) return staleSelection();
  sheet('선물 카드',`<div class="tree-ticket">
    <div class="ticket-header"><span>${avatar(g.person.avatar)}${g.person.name}</span>${bandLabel(g)}</div>
    <div class="gift-hero ${colorKey(g)}">${sealedBox(g)}
      <h3>${g.mine ? escapeText(g.title)+' · '+won(g.amount) : g.person.name+'님의 비밀 선물'}</h3>
    </div>
    <div class="ticket-interests">${treeInterest(g.person)}${postcardTopics(g.person.tags,interests(g.person))}</div>
    <div class="tree-meeting"><p class="hint">${icon('pin')}${escapeText(activeSpot.name)}</p>${treeVisit(g,true)}</div>
  </div>${g.mine ? btn('moveTreeGift','포장과 위치 바꾸기',id) :
    window.SantaLive ? SantaLive.applyControls(g) : btn('close','닫기')}`, 'gift-card');
  if (!g.mine && window.SantaLive) SantaLive.refreshGate();
}

async function writeSpotGift(spot,method,data) {
  const response = await fetch('/api/tree-gifts',{
    method, headers:{'Content-Type':'application/json'},
    body:JSON.stringify({spot:spot.name,...data})
  });
  if (response.status===401) throw new Error('쿠키를 허용하고 새로고침해 주세요.');
  if (response.status===400) throw new Error(method==='PATCH' ? '트리를 새로고침하고 다시 놓아 주세요.' : '방문 날짜와 시간을 다시 골라 주세요.');
  if (!response.ok) throw new Error();
  return (await response.json()).gifts;
}

async function updateSpotPlacement(spot,id,placement) {
  const gifts = await writeSpotGift(spot,'PATCH',{id,placement});
  if (!gifts.some(g=>g.mine && g.id===id && g.model===placement.model)) throw new Error();
  setSpotGifts(spot,gifts);
}

async function publishSpotGift(spot,id,slot,placement) {
  const product = demo.custom.find(g=>g.id===id);
  if (!product) throw new Error('내 선물에서 준비한 선물을 다시 선택해 주세요.');
  // The server deduplicates submissions by guest and request ID, including a retry after a lost response.
  if (!product.requestId) {
    product.requestId = crypto.randomUUID();
    save();
  }
  const gift = {
    requestId:product.requestId, title:product.title, amount:product.amount,
    day:slot.date, start:slot.start, end:slot.end, name:demo.profile.name, tags:myTags, placement
  };
  const gifts = await writeSpotGift(spot,'POST',{gift});
  const mine = gifts.filter(g=>g.mine && g.spot===spot.name);
  let saved = mine.find(g=>g.requestId===gift.requestId);
  // Before migration 007 the RPC omits requestId. Only link a unique, new owner row.
  if (!saved) {
    const known = linkedSpotIds();
    for (const row of spot.gifts || []) known.add(row.id);
    const candidates = mine.filter(g=>!g.requestId && !known.has(g.id) &&
      g.title===gift.title && g.amount===gift.amount && g.day===gift.day &&
      g.start===gift.start && g.end===gift.end);
    if (candidates.length===1) saved = candidates[0];
  }
  if (!saved?.id) throw new Error();
  setSpotGifts(spot,gifts);
  return saved;
}
