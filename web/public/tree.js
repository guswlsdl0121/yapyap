'use strict';

function treeGifts(place) {
  const gifts = catalog.tree(place).filter(available);
  const remote = activeSpot?.index===place && activeSpot.gifts ? infoGifts() : [];
  return remote.concat(gifts.filter(g=>g.peer===null).concat(rankedPeers(gifts.filter(g=>g.peer!==null))));
}
const currentCard = id => treeGifts(currentTree()).find(g=>g.id===id);
const cardOwner = g => g.person || (g.peer === null ? publicSelf() : neighbors[g.peer]);
const colorKey = g => 'band-'+priceBands.indexOf(g.band);
const bandLabel = g => `<span class="price-label ${colorKey(g)}">${g.band}</span>`;
const sealedBox = g => `<span class="sealed-box ${colorKey(g)}" aria-hidden="true">${wrappedArt(g)}</span>`;
const treeVisit = (g, full=false) => `<span class="tree-visit">${icon('clock')}
  <span>${full?'방문 예정 ':''}<span class="visit-slot">${escapeText(g.slot || visitLabel(g))}</span></span></span>`;
function treeInterest(person) {
  return `<span class="tree-interest${interestClose(person)?' shared':''}">${interestLabel(person)}</span>`;
}

function treePresent(g) {
  const person = cardOwner(g);
  const label = `${g.peer===null?'내 선물':person.name+'님의 비밀 선물'} · ${g.band} · 방문 시간 ${escapeText(g.slot || visitLabel(g))}`;
  return btn('giftCard',`<span class="box"></span>${avatar(person.avatar)}${g.peer===null?'<small>내 선물</small>':''}`,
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
    const {spots} = await response.json();
    if (route !== location.hash) return;
    const spot = spots.find(s => s.name === name);
    if (!spot) return status('이 트리를 찾지 못했어요. 지도에서 다시 선택해 주세요.');
    if (index===null) {
      index = places.push(mapVenue(spot))-1;
      demo.mapVenues.push(places[index]);
      save();
    }
    spot.index = index;
    activeSpot = spot;
    document.title = 'SantaCross · '+spot.name;

    await reloadSpot(spot);
  } catch {
    if (route === location.hash) status('트리를 열 수 없어요. 지도에서 다시 시도해 주세요.');
  }
}

function renderTree(place, view='tree') {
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
      <p>${escapeText(info.address || '트리 명소')} <span>·</span> 선물 <b>${gifts.length}개</b>${list && myTags.length ? ' <span>·</span> 관심사 비슷한 순' : ''}</p>
    </div>
    ${list?`<div class="tree-list rows">${gifts.map(giftListRow).join('')}</div>`:
      `<div class="tree-scene">
        <div class="fir" role="img" aria-label="눈 쌓인 크리스마스트리">${sparkles()}</div>
        <div class="presents" aria-label="트리 아래 선물">
          ${gifts.map(treePresent).join('')}
        </div>
      </div>`}
    ${!gifts.length ? '<div class="tree-legend"><p class="tree-help">아직 선물이 없어요. 첫 선물을 놓아 보세요.</p></div>' :
      !list ? `<div class="tree-legend">
        <p class="tree-help">선물을 눌러 산타의 방문 시간과 관심사를 보세요</p>
        <div>${priceBands.map(band=>bandLabel({band})).join('')}</div>
      </div>`:''}
    ${live && info.failed ? btn('retrySpot','선물 다시 불러오기','','tree-place') : btn('chooseTreeGift',icon('gift')+'트리에 선물 놓기','','tree-place')}`;
  if (!list) mountTree(gifts);
}

action.treeView = view => {
  renderTree(currentTree(),view);
  $('.tree-bar [aria-pressed=true]').focus({preventScroll:true});
};

action.chooseTreeGift = () => {
  const place = currentTree();
  if (activeSpot?.index===place) return registerSpotGift();
  const choices = mineList('real').filter(g=>SantaDomain.canPlaceGift(g,place));
  const placed = treeGifts(place).filter(g=>g.peer===null);
  if (!choices.length && !placed.length) return action.registerAtTree();
  sheet('트리에 선물 놓기',`
    ${placed.length ? `<h3>내 선물 위치 바꾸기</h3>
      <div class="rows">${placed.map(g=>row(privateItem(g),'moveTreeGift',treeVisit(g))).join('')}</div>` : ''}
    ${choices.length ? `<p class="sub"><b>${escapeText(places[place].name)}</b>에 놓을 선물을 고른 뒤 방문 시간을 정해 주세요.</p>
      <div class="rows">${choices.map(g=>row(privateItem(g),'putGift',g.band)).join('')}</div>
      <p class="hint">${icon('lock')}가격대, 공개 프로필과 방문 시간이 보여요.</p>` :
      '<p class="sub">새 선물을 등록하고 트리 아래에 놓을 자리를 골라 보세요.</p>'}
    ${btn('registerAtTree',icon('plus')+'새 선물 등록해서 놓기','',choices.length?'secondary':'primary')}`);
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
        ${own ? thumbnail(own,true) : sealedBox(g)}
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
    ${own ? btn('moveTreeGift','내 선물 위치 바꾸기',id)+btn('close','다른 선물 보기','','secondary') :
      pendingOffer ? btn('offer',icon('clock')+'보낸 신청 보기',pendingOffer.id) :
      btn('applyGift',icon('swap')+'선물 교환 신청',id)}`, 'gift-card');
};

action.applyGift = id => {
  const card = currentCard(id);
  if (!card || card.peer === null) return staleSelection();
  const choices = mineList('real').filter(m=>SantaDomain.canApplyAtTree(m,card));
  const active = selected().mine;
  choices.sort((a,b)=>Number(b.id===active)-Number(a.id===active));
  sheet('교환할 내 선물',`
    <p class="sub">${cardOwner(card).name}님과 교환할 <b>${card.band}</b> 선물을 선택해 주세요.</p>
    ${treeVisit(card)}
    ${choices.length?`<div class="rows">${choices.map(m=>
      row(privateItem(m),'pairGift',m.band+' · '+escapeText(places[m.place].name),m.id,icon('right'),`data-card="${id}"`)).join('')}</div>`:'<p class="hint">트리에 놓은 같은 가격대의 내 선물이 없어요. 선물을 등록해 주세요.</p>'}
    ${btn('registerAtTree',icon('plus')+'선물 등록하기','','secondary')}`);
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
  return [...gifts].sort((a,b)=>Number(b.mine)-Number(a.mine) ||
    matchWith(b.person).score-matchWith(a.person).score);
}

function setSpotGifts(spot, rows) {
  spot.gifts = rows.map(g=>({
    ...g, place:spot.index, mode:'real', peer:g.mine ? null : g.id, band:priceBands[g.band],
    slot:g.day+' '+g.start+' ~ '+g.end,
    person:{name:escapeText(g.name),avatar:g.mine?0:1,tags:g.tags.map(escapeText)}
  }));
  if (activeSpot===spot && currentTree()===spot.index) renderTree(spot.index,screenRoot.classList.contains('list-view')?'list':'tree');
}

async function reloadSpot(spot) {
  try {
    const res = await fetch('/api/tree-gifts?spot='+encodeURIComponent(spot.name));
    if (!res.ok) throw new Error();
    setSpotGifts(spot,(await res.json()).gifts);
  } catch {
    spot.failed = true;
    if (activeSpot===spot && currentTree()===spot.index) renderTree(spot.index);
  }
}
action.retrySpot = () => reloadSpot(activeSpot);

function showSpotGift(id) {
  const g = activeSpot.gifts.find(item=>item.id===id);
  if (!g) return staleSelection();
  sheet('선물 카드',`<div class="tree-ticket">
    <div class="ticket-header"><span>${avatar(g.person.avatar)}${g.person.name}</span>${bandLabel(g)}</div>
    <div class="gift-hero ${colorKey(g)}">${sealedBox(g)}
      <h3>${g.mine ? escapeText(g.title)+' · '+won(g.amount) : g.person.name+'님의 비밀 선물'}</h3>
    </div>
    <div class="ticket-interests">${treeInterest(g.person)}${postcardTopics(g.person.tags,interests(g.person))}</div>
    <div class="tree-meeting"><p class="hint">${icon('pin')}${escapeText(activeSpot.name)}</p>${treeVisit(g,true)}</div>
  </div>${g.mine ? btn('moveTreeGift','내 선물 위치 바꾸기',id) : btn('close','닫기')}`, 'gift-card');
}

function registerSpotGift() {
  const spot = activeSpot;
  const requestId = crypto.randomUUID();
  const korea = Date.now()+9*3600000;
  const date = offset=>new Date(korea+offset*86400000).toISOString().slice(0,10);
  sheet('트리에 선물 놓기',`
    <form id="spot-gift" class="form">
      <strong>${escapeText(spot.name)}</strong>
      <label>상품명<input name="title" required maxlength="20"></label>
      <label>가격 (원)<input name="amount" required type="number" min="1" max="9999999" inputmode="numeric"></label>
      <label>방문 날짜 (한국 시간)<input type="date" name="day" required min="${date(0)}" max="${date(30)}" value="${date(0)}"></label>
      <div class="schedule-range">
        <label>시작<input type="time" name="start" required></label>
        <label>종료<input type="time" name="end" required></label>
      </div>
      <p class="hint">닉네임, 관심사, 가격대와 방문 시간이 공개돼요. 내 선물은 이 브라우저의 쿠키로 확인할 수 있어요.</p>
      <button class="primary" type="submit">선물 등록하기</button>
    </form>`);
  const form = $('#spot-gift');
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    const gift = Object.fromEntries(new FormData(form));
    if (!gift.title.trim()) return notice('상품명을 적어 주세요.');
    if (gift.start>=gift.end || Date.parse(gift.day+'T'+gift.start+':00+09:00')<=Date.now())
      return notice('현재 이후의 방문 시작과 종료 시간을 선택해 주세요.');
    Object.assign(gift,{requestId,amount:Number(gift.amount),name:demo.profile.name,tags:myTags});
    button.disabled = true;
    try {
      const res = await fetch('/api/tree-gifts',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({spot:spot.name,gift})});
      if (res.status===401) return notice('쿠키를 허용하고 새로고침해 주세요.');
      if (!res.ok) throw new Error();
      const rows = (await res.json()).gifts;
      if (activeSpot===spot && currentTree()===spot.index) {
        pendingTreeGift = rows.find(g=>g.mine && !spot.gifts.some(old=>old.id===g.id))?.id;
        screenRoot.classList.remove('list-view');
      }
      setSpotGifts(spot,rows);
      if (form.isConnected) panel.close();
      notice('트리에 선물을 놓았어요.');
    } catch {
      notice('등록을 확인하지 못했어요. 다시 시도해 주세요.');
    } finally { button.disabled = false; }
  };
}
