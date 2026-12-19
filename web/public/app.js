'use strict';

const $ = selector => document.querySelector(selector);
const screenRoot = $('#screen');
const panel = $('#panel');
const glass = $('.glass');
function sizeDevice() {
  const frame = matchMedia('(min-width: 541px)').matches;
  const ratio = frame ? Math.min((innerHeight-32)/906, (innerWidth-40)/434, 1.25) : 1;
  document.documentElement.style.setProperty('--fit', ratio);
}
sizeDevice();
window.addEventListener('resize',sizeDevice);
const storageKey = 'santa-swap-secret-demo-v2';
function readDemo() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}
const demo = { offers:[], custom:[], drafts:[], sound:true, blocked:[], ...readDemo() };
const newUserId = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
const myName = () => escapeText(demo.profile?.name || '');
function publicSelf() {
  return {...SantaDomain.santaPublicProfile(demo.profile), avatar:0, name:myName()};
}
const ageTag = person => person?.ageBand ? `<span class="age-band">${person.ageBand}</span>` : '';
const save = () => {
  try { localStorage.setItem(storageKey, JSON.stringify(demo)); }
  catch { /* Safari private windows may only retain the current page session. */ }
};
if (demo.profile) {
  // Keep people who created a profile before IDs existed signed in on this browser.
  const previous = demo.profile.id;
  demo.profile = SantaDomain.santaProfile(demo.profile, typeof previous === 'string' && previous.trim() ? previous : newUserId());
  if (demo.profile) {
    myTags.push(...demo.profile.tags);
    if (previous !== demo.profile.id) save();
  }
}
let mode = 'real';
let flying = false;
let mapView;
let search;
let noticeTimer;
const selection = { real:{}, digital:{} };
const currentTree = () => {
  const id = /^#tree-(\d+)$/.exec(location.hash)?.[1];
  return places[id] ? Number(id) : null;
};
const onMap = () => !['#exchange','#inbox'].includes(location.hash) && currentTree() === null;
const action = {};
const allItems = () => catalog.list();
const itemById = id => allItems().find(item => item.id === id);
const available = item => !demo.blocked.includes(item.peer) &&
  !demo.offers.some(o => o.status !== 'pending' && (o.mine === item.id || o.theirs === item.id));
const mineList = (method=mode) => allItems().filter(item => item.mode === method && item.peer === null && available(item));
const peerList = (method=mode) => allItems().filter(item => item.mode === method && item.peer !== null && available(item))
  .sort((a,b)=>interests(neighbors[b.peer]).length-interests(neighbors[a.peer]).length);
const selected = () => selection[mode];
const myItem = () => mineList().find(g => g.id === selected().mine) || mineList()[0];
const matchingPeers = (mine=myItem()) => mine ? peerList(mine.mode).filter(g=>g.band===mine.band) : [];
const otherItem = () => {
  const list = matchingPeers();
  return list.find(g=>g.id===selected().theirs) || list[0];
};
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const thumbnail = (item, large=false) => `<span aria-hidden="true" class="thumbnail tone${item.image} ${large?'large':''}"><i style="background-position:${item.image%3*50}% ${Math.floor(item.image/3)*50}%"></i></span>`;
const avatar = n => `<i aria-hidden="true" class="avatar" style="background-position:${n%3*50}% ${Math.floor(n/3)*100}%"></i>`;
const btn = (event, label, value='', cls='primary', extra='') =>
  `<button type="button" class="${cls}" data-do="${event}" data-value="${value}" ${extra}>${label}</button>`;
const roundBtn = (event, name, label, val='', cls='') => btn(event, icon(name), val, 'round '+cls, `aria-label="${label}" title="${label}"`);
const sparkles = () => `<span class="sparkles" aria-hidden="true">${icon('spark').repeat(5)}</span>`;
const row = (g, event, sub, value=g.id, end=icon('right'), extra='') => btn(event,
  `${thumbnail(g)}<span class="row-txt"><strong>${escapeText(g.title)}</strong><small>${sub}</small></span>${end}`, value, 'row', extra);
const wrappedIcon = (other=false) => `<span class="wrapped-icon" aria-hidden="true"><span class="box ${other?'green':'red'}"></span></span>`;
const secretRow = (g,event,subtitle,value=g.id,end=icon('right')) => btn(event,
  `${wrappedIcon(g.peer!==null)}<span class="row-txt"><strong>${g.peer===null?'내':neighbors[g.peer].name+'님의'} 비밀 선물${ageTag(neighbors[g.peer])}</strong><small>${subtitle}</small></span>${end}`,value,'row');
function ownRow(g,active=false) {
  const own = privateItem(g);
  const label = places[own.place]?.name || modes[g.mode];
  return row(own,'pick',label+' · '+won(own.amount),g.id,active?icon('check'):icon('right'));
}
function notice(message) {
  clearTimeout(noticeTimer);
  const host = panel.open ? panel : glass;
  host.append($('#notice'));
  $('#notice').textContent = message;
  $('#notice').classList.add('show');
  noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 2600);
}
function sheet(title, body, extraClass='') {
  $('#notice').classList.remove('show');
  if (panel.querySelector('#notice')) glass.append($('#notice'));
  panel.className = extraClass;
  panel.innerHTML = `<div class="sheet">
    <div class="sheet-title"><h2 id="panel-title">${title}</h2>${roundBtn('close','close','닫기')}</div>
    ${body}</div>`;
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
  panel.querySelector('.sheet-title button').focus({preventScroll:true});
}
action.close = () => panel.close();
panel.addEventListener('close',()=>{
  if (panel.querySelector('#notice')) glass.append($('#notice'));
  if (!panel.open) panel.replaceChildren();
});
panel.addEventListener('click', e => { if (e.target === panel) panel.close(); });
function updateTools() {
  const sound = $('#sound');
  sound.innerHTML = icon(demo.sound?'sound':'mute');
  sound.title = demo.sound ? '소리 끄기' : '소리 켜기';
  sound.setAttribute('aria-label',sound.title);
  $('.inbox i').hidden = !demo.offers.some(o => o.status !== 'done');
}
action.sound = () => {
  demo.sound = !demo.sound;
  updateTools();
  save();
  window.SantaFX?.chime(demo.sound);
};
function modeSwitch() {
  return `<div class="mode-switch" role="group" aria-label="교환 방식">
    ${Object.entries(modes).map(([id,title]) => btn('mode',icon(id==='real'?'gift':'phone')+title,id,'',`aria-pressed="${id===mode}"`)).join('')}
  </div>`;
}
action.mode = newMode => {
  if(mode === newMode) return;
  if(search) endSearch();
  mode = newMode;
  render();
};
function go(where) {
  panel.close();
  if (location.hash === '#'+where) render();
  else location.hash = where;
}
function render() {
  if (flying) return;
  if (search && (!onMap() || search.mine !== myItem()?.id)) endSearch();
  mapView?.destroy();
  mapView = null;
  $('#app').classList.toggle('onboarding', !demo.profile);
  if (!demo.profile) {
    document.title = 'SantaSwap · 산타 프로필 만들기';
    return renderWelcome();
  }
  updateTools();
  const tree = currentTree();
  const where = location.hash === '#inbox' ? 'inbox' : location.hash === '#exchange' ? 'exchange' : 'map';
  if (where !== 'inbox') mode = where === 'exchange' ? 'digital' : 'real';
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === '#'+where) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  const title = tree !== null ? places[tree].name : where === 'inbox' ? '내 선물함' : modes[mode];
  document.title = 'SantaSwap · '+title;
  screenRoot.className = where;
  if (where === 'inbox') renderInbox();
  else if (tree !== null) renderTree(tree);
  else if (onMap()) renderMap();
  else renderExchange(myItem(),otherItem());
}
// Stamps identify a sender. No item data is used to select the artwork.
function seal(n) {
  return `<span class="seal seal-${n}" aria-hidden="true"><span class="seal-face">${avatar(n)}<span>CHRISTMAS</span></span></span>`;
}
function senderLine(person) {
  return `<span class="from"><em>From</em> <b>${person.name}</b>${ageTag(person)}</span>${seal(person.avatar)}`;
}
function postcardTopics(topics, common, max=topics.length) {
  const sorted = topics.filter(t=>common.includes(t)).concat(topics.filter(t=>!common.includes(t)));
  return `<span class="subjects">${sorted.slice(0,max).map(t=>`<span class="${common.includes(t)?'match':''}">#${t}</span>`).join('') || '관심사 미설정'}</span>`;
}
function postcardSnippet(person, common, band, own=false) {
  return `<span class="postcard small-card">
    ${senderLine(person)}
    <strong class="secret">${band} 비밀 선물</strong>
    ${postcardTopics(person.tags,common,3)}
    <span class="post-link">${own?icon('refresh')+'선물 변경':'엽서 읽기'+icon('right')}</span>
  </span>`;
}
function giftColumn(g, mine, partner) {
  const person = mine ? publicSelf() : partner;
  const label = mine ? '내 선물' : `${person.name}님의 선물`;
  const event = mine ? 'choose' : 'details';
  const direction = mine ? 'left' : 'right';
  const contents = postcardSnippet(person,interests(partner),g.band,mine);
  return `<section class="column ${direction}" aria-label="${label}">
    <div class="owner">${label}</div>
    <div class="platform">
      ${sparkles()}
      <div class="flight"><button type="button" data-do="${event}" data-value="${g.id}" aria-label="${mine?'내 선물 고르기':person.name+'님의 엽서 읽기'}" class="parcel">
        <span class="box ${mine?'red':'green'}"></span></button><span class="flight-badge" aria-hidden="true">${avatar(person.avatar)}</span></div>
    </div>
    ${btn(event,contents,g.id,'gift-info')}
  </section>`;
}
function renderExchange(mine, theirs) {
  const sky = `<div class="sky" aria-hidden="true"><div class="snowfall">${Array.from({length:42},(_,i)=>
    `<i style="left:${i*47%101}%;width:${i%5+2}px;animation-duration:${12+i%9}s;animation-delay:-${(i*3.27)%20}s"></i>`).join('')}</div></div>`;
  screenRoot.innerHTML = sky+`<div class="arena"><h1 class="sr">선물 교환</h1></div>`;
  const arena = $('.arena');
  if (!mine || !theirs) {
    arena.insertAdjacentHTML('beforeend', `<div class="empty-state">${avatar(0)}
    <h2>${!mine?'준비한 선물을 모두 교환했어요':mine.band+' 산타가 아직 없어요'}</h2>
    ${!mine?btn('register',icon('plus')+'내 선물 담기'):btn('choose','다른 가격대의 선물 고르기')}
    ${btn('inbox','내 선물함 보기','','text-action')}</div>`);
    return;
  }
  const pending = findPending(mine, theirs);
  const list = matchingPeers(mine);
  const at = list.findIndex(g=>g.id===theirs.id);
  const partner = neighbors[theirs.peer];
  const count = interests(partner).length;
  arena.insertAdjacentHTML('beforeend', `
    <div class="stage">
      ${giftColumn(mine,true,partner)}
      <svg class="routes" viewBox="0 0 160 120" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
          <path d="M15 43Q76 -5 143 41M145 77Q84 125 17 79" stroke-width="5" stroke-dasharray="8 12"/>
          <path d="M140 19L147 43L122 46M20 101L13 77L38 74" stroke-width="6"/>
        </g>
      </svg>
      ${giftColumn(theirs,false,partner)}
    </div>
    ${btn(pending?'offer':'propose',icon(pending?'clock':'check')+(pending?'보낸 제안 보기':'교환하기'),pending?.id||'','exchange-btn')}
    <div class="stepper" aria-label="교환할 산타 고르기">
      ${btn('browse',icon('left'),'-1','round','aria-label="이전 산타" '+(at<=0?'disabled':''))}
      ${btn('browseAll',`${count?icon('spark')+'공통 관심사 '+count+'개':'새로운 관심사'} <span>${at+1} / ${list.length}</span>`,'','matches','aria-label="산타 둘러보기"')}
      ${btn('browse',icon('right'),'1','round','aria-label="다음 산타" '+(at===list.length-1?'disabled':''))}
    </div>`);
  const parcel = $('.right .parcel');
  let start;
  parcel.addEventListener('touchstart', e => { start = e.touches[0].clientX; }, {passive:true});
  parcel.addEventListener('touchend', e => {
    const diff = start - e.changedTouches[0].clientX;
    if (!flying && Math.abs(diff) > 35) {
      if (e.cancelable) e.preventDefault();
      action.browse(diff > 0 ? 1 : -1);
    }
  });
}
action.browse = dir => {
  const list = matchingPeers();
  const next = list[list.findIndex(g=>g.id===otherItem()?.id)+Number(dir)];
  if(!next) return;
  selected().theirs = next.id;
  const focus = document.activeElement.closest('[data-do="browse"]');
  renderExchange(myItem(),next);
  const col = $('.column.right');
  if (!col) return;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    col.querySelector('.flight').animate([
      {opacity:.1,transform:`translateX(${dir*55}px) scale(.84) rotate(${dir*12}deg)`},
      {opacity:1,transform:'translateX(0) scale(1) rotate(0)'}
    ],{duration:400,easing:'cubic-bezier(.18,.9,.24,1.26)'});
  }
  if(focus) $(`${focus.closest('.stepper')?'.stepper':'.platform'} [data-value="${dir}"]`)?.focus({preventScroll:true});
  $('#status').textContent = neighbors[next.peer].name+'님의 '+next.band+' 비밀 선물';
};
action.choose = () => {
  const current = myItem();
  sheet('내 선물 고르기',`<p class="sub">${mode==='real'?'트리 앞에서 직접 건넬':'수령 링크로 보낼'} 선물을 선택해 주세요.</p>
    <div class="rows">${mineList().map(g=>ownRow(g,g.id===current?.id)).join('')}</div>
    ${btn('register',icon('plus')+'새 선물 담기','','secondary')}`);
};
action.pick = id => {
  if(search) endSearch();
  const g = itemById(id);
  mode = g.mode;
  selected().mine = id;
  delete selected().theirs;
  const place = privateItem(g).place;
  go(g.mode === 'digital' ? 'exchange' : places[place] ? 'tree-'+place : 'map');
};
action.register = draftId => {
  const draft = demo.drafts.find(d=>d.id===draftId);
  const physical = mode === 'real';
  const place = draft?.place ?? currentTree();
  sheet(physical ? '대면 선물 등록' : '비대면 선물 등록',`
    <form id="new-gift" class="form">
      ${physical ? `<label>선물 교환 장소<select name="place" required>
        <option value="">트리를 선택해 주세요</option>
        ${places.map((tree,i)=>`<option value="${i}" ${place===i?'selected':''}>${tree.name}</option>`).join('')}
      </select></label>` : ''}
      <fieldset class="art-select"><legend>선물 종류</legend>
        ${giftKinds.map((kind,i)=>`<label><input class="sr" name="image" type="radio" value="${i}" ${i===(draft?.image??0)?'checked':''} aria-label="${kind}">${thumbnail({image:i})}<span>${kind}</span></label>`).join('')}
      </fieldset>
      <label>상품명<input name="title" maxlength="20" required placeholder="선물 이름을 적어 주세요"></label>
      <label>가격 (원)<input name="amount" type="number" inputmode="numeric" min="1" max="9999999" required placeholder="예) 12000"></label>
      <div class="preview"><small>${physical?'트리에 표시할 선물':'상대에게 보이는 내 엽서'}</small>
        <div id="card-preview" class="postcard sender-note">${senderLine(publicSelf())}
        <b id="preview-name"></b>
        <b id="preview-price"></b>
        ${postcardTopics(myTags,[])}</div></div>
      <p class="hint">${icon('lock')}${physical?'상품명과 종류는 공개하고, 금액은 가격대만 표시해요.':'수락한 뒤 포장을 열면 상품명이 보여요.'}</p>
      <label class="checkbox"><input name="ready" type="checkbox" required>${physical?'예시 영수증으로 구매 인증하기':'시연용 수령 링크 발급하기'}</label>
      <button type="submit" class="primary">선물 등록하기</button>
      <button type="submit" value="draft" class="text-action" formnovalidate>임시 저장</button>
    </form>`);
  const form = $('#new-gift');
  const fields = form.elements;
  fields.title.value = draft?.title || '';
  fields.amount.value = draft?.amount || '';
  function preview() {
    const amount = Number(fields.amount.value);
    const band = amount > 0 && priceBand(amount) || '가격대';
    $('#preview-name').textContent = physical ? fields.title.value.trim() || '선물 이름' : '';
    $('#preview-price').textContent = physical ? giftKinds[fields.image.value]+' · '+band : band+' 비밀 선물';
  }
  form.oninput = preview;
  preview();
  form.onsubmit = e => {
    e.preventDefault();
    const f = new FormData(form);
    const id = draft?.id || 'gift-'+Date.now();
    const data = {mode,image:Number(f.get('image')),title:f.get('title').trim(),amount:Number(f.get('amount')),
      ...(f.get('place') ? {place:Number(f.get('place'))} : {})};
    if (!data.title) return notice('상품명을 적어 주세요.');
    const temp = e.submitter?.value === 'draft';
    const gift = SantaDomain.santaGift(data);
    if (!temp && !gift) return notice('선물 종류와 가격, 장소를 다시 확인해 주세요.');
    demo.drafts = demo.drafts.filter(d=>d.id!==id);
    if (temp) {
      demo.drafts.push({id,peer:null,...data});
      save();
      action.inbox();
      return;
    }
    demo.custom.push({id,peer:null,...gift});
    save();
    action.pick(id);
    notice(physical ? '트리에 내 선물을 등록했어요.' : '선물을 등록했어요.');
  };
};
function submitProfile(form) {
  const f = new FormData(form);
  const creating = !demo.profile;
  const profile = SantaDomain.santaProfile({
    name:f.get('nickname'), age:f.get('age'), shareAge:f.has('shareAge'),
    gender:f.get('gender'), tags:f.getAll('topics')
  }, demo.profile?.id || newUserId());
  if (!profile) return notice('닉네임을 1~8자로 입력해 주세요.');
  demo.profile = profile;
  myTags.splice(0,myTags.length,...profile.tags);
  for (const choice of Object.values(selection)) delete choice.theirs;
  save();
  panel.close();
  if (creating) history.replaceState(null,'','#map');
  render();
  if (!creating) notice('프로필을 저장했어요.');
}
action.details = id => detailSheet(itemById(id),false);
function detailSheet(g, nearby) {
  const person = neighbors[g.peer];
  const common = interests(person);
  const objectEnding=(person.tags.at(-1).at(-1).charCodeAt(0)-44032)%28 ? '을' : '를';
  const topicText = person.tags.map(t=>common.includes(t)?`<b>${t}</b>`:t).join(', ');
  sheet(person.name+'님의 크리스마스 엽서', `
    <article class="postcard letter">
      <div class="salutation" aria-hidden="true">Merry Christmas</div>${seal(person.avatar)}
      <div class="letter-lines">
        <p class="to"><em>To.</em> ${myName()} 님</p>
        <p>저는 ${topicText}${objectEnding} 좋아해요.</p>
        <p>${common.length>1?'우리, 취향이 꽤 비슷하네요!':common.length?'우리, 통하는 게 하나 있네요!':'서로 다른 취향을 나눠 볼까요?'}</p>
        <p>설레는 크리스마스 보내세요!</p>
        <p class="signature"><em>From.</em> ${person.name}${ageTag(person)}</p>
      </div>
    </article>
    <div class="postcard-footer">${icon('lock')}${g.band} 비밀 선물 <span>·</span> ${modes[g.mode]}</div>
    ${btn(nearby?'nearOffer':'propose',icon('swap')+'교환 제안하기',g.id)}
    <div class="text-links">${btn(nearby?'pass':'browseAll',nearby?'지나가기':'산타 둘러보기',g.id,'text-action')}
    ${nearby?btn('block','차단하기',g.id,'text-action'):''}</div>`,'mail');
}
action.browseAll = () => {
  const list=matchingPeers();
  const commonCount=list.filter(g=>interests(neighbors[g.peer]).length).length;
  const remaining=!commonCount || list.findIndex(g=>g.id===otherItem()?.id)>=commonCount;
  const choices=remaining?list.slice(commonCount):list.slice(0,commonCount);
  sheet('산타 둘러보기',`<p class="sub">${myItem().band} · ${remaining?'새로운 관심사의 산타':'공통 관심사가 많은 순서예요.'}</p>
    <div class="rows" id="results">${choices.map(g=>{
      const p=neighbors[g.peer];
      return btn('selectPeer',seal(p.avatar)+`<span class="row-txt"><strong>${p.name}${ageTag(p)} · ${g.band}</strong>
        <small>${interests(p).length?'공통 관심사 · '+interests(p).join(' · '):p.tags.join(' · ')}</small></span>`+icon('right'),g.id,'row');
    }).join('')}</div>
    ${commonCount && commonCount<list.length?btn('nextGroup',remaining?'공통 관심사로 돌아가기':'다른 관심사의 산타 보기',list[remaining?0:commonCount].id,'secondary'):''}`);
};
action.nextGroup = id => { selected().theirs=id;render();action.browseAll(); };
action.selectPeer = id => { selected().theirs=id; render(); action.details(id); };
document.addEventListener('click', e => {
  const trigger = e.target.closest('[data-do]');
  if (!trigger || flying) return;
  action[trigger.dataset.do](trigger.dataset.value,trigger);
});
document.addEventListener('keydown', e => {
  if(!flying && !panel.open && !onMap() && !e.altKey && !e.metaKey && !e.ctrlKey && $('.stage')) {
    if(e.key==='ArrowLeft') action.browse(-1);
    if(e.key==='ArrowRight') action.browse(1);
  }
});
window.addEventListener('hashchange', () => {
  if (flying) return;
  panel.close();
  render();
});
window.addEventListener('DOMContentLoaded', render);
