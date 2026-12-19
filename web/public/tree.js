'use strict';

const treeGifts = place => catalog.tree(place).filter(available);
const currentCard = id => treeGifts(currentTree()).find(g=>g.id===id);
const cardOwner = g => g.peer === null ? publicSelf() : neighbors[g.peer];
const colorKey = g => 'band-'+priceBands.indexOf(g.band);
const bandLabel = g => `<span class="price-label ${colorKey(g)}">${g.band}</span>`;

function treePresent(g) {
  const person = cardOwner(g);
  const label = `${person.name}님의 ${escapeText(g.title)} · ${g.band}${g.peer===null?' · 내 선물':''}`;
  return btn('giftCard',`<span class="box"></span>${avatar(person.avatar)}${g.peer===null?'<small>내 선물</small>':''}`,
    g.id,'tree-present '+colorKey(g),`aria-label="${label}" title="${label}"`);
}

function giftListRow(g) {
  const owner = cardOwner(g);
  return btn('giftCard',`${thumbnail(g)}
    <span class="row-txt"><strong>${escapeText(g.title)}</strong>
    <small>${owner.name}${g.peer===null?' (나)':''} · ${g.kind}</small></span>
    ${bandLabel(g)}${icon('right')}`,g.id,'row');
}

function renderTree(place, view='tree') {
  const gifts = treeGifts(place);
  const info = places[place];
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
      ${roundBtn('register','plus','이 트리에 선물 등록')}
    </div>
    <div class="tree-heading">
      <h1>${info.name}</h1>
      <p>${info.address} <span>·</span> 선물 <b>${gifts.length}개</b></p>
    </div>
    ${list?`<div class="tree-list rows">${gifts.map(giftListRow).join('')}</div>`:
      `<div class="tree-scene">
        <div class="fir" role="img" aria-label="눈 쌓인 크리스마스트리">${sparkles()}</div>
        <div class="presents" aria-label="트리 아래 선물">
          ${gifts.map(treePresent).join('')}
        </div>
      </div>`}
    ${!gifts.length ? '<p class="tree-help">아직 선물이 없어요. 첫 선물을 놓아 보세요.</p>' :
      !list ? `<div class="tree-legend">
        <p class="tree-help">선물을 눌러 준비한 산타를 만나 보세요</p>
        <div>${priceBands.map(band=>bandLabel({band})).join('')}</div>
      </div>`:''}
    ${btn('register',icon('plus')+'이 트리에 선물 등록','','tree-register')}`;
}

action.treeView = view => {
  renderTree(currentTree(),view);
  $('.tree-bar [aria-pressed=true]').focus({preventScroll:true});
};

action.giftCard = id => {
  const g = currentCard(id);
  if (!g) return staleSelection();
  const person = cardOwner(g);
  const mine = g.peer === null;
  const pendingOffer = demo.offers.find(o=>pending(o) && o.theirs===id);
  sheet('선물 카드',`
    <div class="gift-hero ${colorKey(g)}">
      ${thumbnail(g,true)}
      <h3>${escapeText(g.title)}</h3>
      <p>${g.kind} <span>·</span> ${bandLabel(g)}</p>
    </div>
    <div class="postcard sender-note">
      ${senderLine(person)}
      ${postcardTopics(person.tags,mine?[]:interests(person))}
    </div>
    <p class="hint">${icon('pin')}${places[g.place].name}</p>
    ${mine ? '<p class="hint">내가 등록한 선물이에요. 다른 산타의 선물을 골라 주세요.</p>'+btn('close','다른 선물 보기','','secondary') :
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
    <p class="sub">${cardOwner(card).name}님의 ${escapeText(card.title)}과 교환할 <b>${card.band}</b> 선물을 선택해 주세요.</p>
    ${choices.length?`<div class="rows">${choices.map(m=>
      row(privateItem(m),'pairGift',m.band,m.id,icon('right'),`data-card="${id}"`)).join('')}</div>`:'<p class="hint">같은 가격대의 선물을 먼저 등록해 주세요.</p>'}
    ${btn('register',icon('plus')+'새 선물 등록','','secondary')}`);
};

action.pairGift = (id,button) => {
  const card = currentCard(button.dataset.card);
  const mine = mineList('real').find(g=>g.id===id);
  if (!SantaDomain.canApplyAtTree(mine,card)) return staleSelection();
  selection.real = {mine:id,theirs:card.id};
  proposalForm(mine,card);
};
