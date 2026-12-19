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
// Keep existing browser profiles and trade history across the SantaCross rename.
const storageKey = 'santa-swap-secret-demo-v2';
function readDemo() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || {}; }
  catch { return {}; }
}
const demo = { placements:{}, related:{}, offers:[], custom:[], drafts:[], sound:true, blocked:[], ...readDemo() };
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
const onSpot = () => location.hash.startsWith('#spot/');
const currentTree = () => {
  if (onSpot()) {
    try {
      const name = decodeURIComponent(location.hash.slice(6));
      const index = places.findIndex(p=>p.name===name && Number.isFinite(p.lat));
      return index<0 ? null : index;
    } catch { return null; }
  }
  const id = /^#tree-(\d+)$/.exec(location.hash)?.[1];
  return places[id] ? Number(id) : null;
};
const onMap = () => !onSpot() && !['#exchange','#inbox'].includes(location.hash) && currentTree() === null;
const action = {};
const allItems = () => catalog.list();
const itemById = id => allItems().find(item => item.id === id);
const available = item => !demo.blocked.includes(item.peer) &&
  !demo.offers.some(o => o.status !== 'pending' && (o.mine === item.id || o.theirs === item.id));
const mineList = (method=mode) => allItems().filter(item => item.mode === method && item.peer === null && available(item));
const rankedPeers = gifts => SantaDomain.bySharedInterests(gifts,neighbors,myTags,demo.related);
const peerList = (method=mode) => rankedPeers(allItems().filter(item =>
  item.mode === method && item.peer !== null && available(item)));
const selected = () => selection[mode];
const myItem = () => mineList().find(g => g.id === selected().mine) || mineList()[0];
const matchingPeers = (mine=myItem()) => mine ? peerList(mine.mode).filter(g=>g.band===mine.band) : [];
const escapeText = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// goods.webp는 3x3 아홉 칸이다. 칸이 없는 기타(9)는 index.html의 상자 그림을 쓴다.
const thumbnail = (item, large=false) => `<span aria-hidden="true" class="thumbnail tone${item.image} ${large?'large':''}">${item.image < 9
  ? `<i style="background-position:${item.image%3*50}% ${Math.floor(item.image/3)*50}%"></i>`
  : '<svg viewBox="0 0 100 100"><use href="#kind-other"/></svg>'}</span>`;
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
  return row(own,'pick',escapeText(label)+' · '+won(own.amount),g.id,active?icon('check'):icon('right'));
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
  if (!panel.open) {
    panel.replaceChildren();
    if (screenRoot.classList.contains('locker') && location.hash==='#inbox') renderInbox();
  }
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
function go(where) {
  panel.close();
  if (location.hash === '#'+where) render();
  else location.hash = where;
}
function render() {
  if (flying) return;
  if (window.SantaLive) SantaLive.route();
  disposeTree();
  if (search && (!onMap() || search.mine !== myItem()?.id)) endSearch();
  mapView?.destroy();
  mapView = null;
  $('#app').classList.toggle('onboarding', !demo.profile);
  if (!demo.profile) {
    document.title = 'SantaCross · 산타 프로필 만들기';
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
  const title = tree !== null ? places[tree].name : where === 'inbox' ? '내 선물' : modes[mode];
  document.title = 'SantaCross · '+title;
  screenRoot.className = where;
  if (where === 'inbox') renderInbox();
  else if (onSpot() || (location.protocol!=='file:' && Number.isFinite(places[tree]?.lat))) renderSpot(tree);
  else if (tree !== null && window.SantaLive) go('map');
  else if (tree !== null) renderTree(tree);
  else if (onMap()) renderMap();
  else if (window.SantaLive) SantaLive.digital();
  else renderDigital();
}
// Stamps identify a sender. No item data is used to select the artwork.
function seal(n) {
  return `<span class="seal" aria-hidden="true">${avatar(n)}</span>`;
}
function senderLine(person) {
  return `<span class="from"><em>From</em> <b>${person.name}</b>${ageTag(person)}</span>${seal(person.avatar)}`;
}
function postcardTopics(topics, common, max=topics.length) {
  const sorted = topics.filter(t=>common.includes(t)).concat(topics.filter(t=>!common.includes(t)));
  return `<span class="subjects">${sorted.slice(0,max).map(t=>`<span class="${common.includes(t)?'match':''}">#${t}</span>`).join('') || '관심사 미설정'}</span>`;
}
// The artwork uses only the exchange method and public price band.
function wrappedArt(gift, color='') {
  if (gift.mode === 'digital') {
    return `<svg class="digital-parcel ${colorKey(gift)}" aria-hidden="true"><use href="#digital-parcel"/></svg>`;
  }
  return `<span class="box ${color}"></span>`;
}
// Both participants have the same price band.
function renderExchange(theirs) {
  const parcel = (position,color,person) => `<div class="column ${position}">
    <div class="platform"><div class="flight"><div class="parcel">
      ${wrappedArt(theirs,color)}</div>
      <span class="flight-badge">${avatar(person.avatar)}</span>
    </div></div></div>`;
  screenRoot.innerHTML = `<div class="sky"></div><div class="arena">
    <div class="stage">${parcel('left','red',publicSelf())}${parcel('right','green',neighbors[theirs.peer])}</div>
  </div>`;
}

action.choose = () => {
  const current = myItem();
  sheet('내 선물 고르기',`<p class="sub">근처 산타와 교환할 대면 선물을 선택해 주세요.</p>
    <div class="rows">${mineList('real').map(g=>ownRow(g,g.id===current?.id)).join('')}</div>
    ${btn('inbox','내 선물로 이동','','secondary')}`);
};
action.pick = id => {
  if (search) endSearch();
  selection.real.mine = id;
  action.start();
};
// Ask the server which words go with my interests. The API key never reaches this page,
// and when the request fails the rule-based similarity keeps working on its own.
async function linkInterests() {
  const tags = [...myTags];
  if (!tags.length || tags.every(tag=>demo.related?.[tag])) return;
  try {
    const response = await fetch('/api/interests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tags})});
    if (!response.ok) return;
    const {related} = await response.json();
    if (tags.join() !== myTags.join()) return;
    demo.related = SantaDomain.relatedInterests(Object.entries(related||{}).map(([tag,words])=>({tag,related:words})),tags);
    save();
    // The 3D scene uses physical positions. Rebuilding it would cancel an in-progress drop.
    if (panel.open || location.hash.startsWith('#map') || screenRoot.querySelector('.tree-scene')) return;
    // render() would reopen a tree in its default 3D view. Keep the list the visitor is reading.
    if (screenRoot.classList.contains('list-view')) renderTree(currentTree(),'list');
    else render();
  } catch { /* offline single-file demo */ }
}
async function submitProfile(form) {
  const f = new FormData(form);
  const creating = !demo.profile;
  const profile = SantaDomain.santaProfile({
    name:f.get('nickname'), age:f.get('age'), shareAge:false,
    gender:f.get('gender'), tags:f.getAll('topics')
  }, demo.profile?.id || newUserId());
  if (!profile) return notice('닉네임을 1~8자로 입력해 주세요.');
  if (window.SantaLive) {
    if (form.dataset.saving) return;
    form.dataset.saving='true';
    try { await SantaLive.sync(profile); }
    catch { return; }
    finally { delete form.dataset.saving; }
  }
  demo.profile = profile;
  myTags.splice(0,myTags.length,...profile.tags);
  demo.related = Object.fromEntries(Object.entries(demo.related||{}).filter(([tag])=>profile.tags.includes(tag)));
  linkInterests();
  for (const choice of Object.values(selection)) delete choice.theirs;
  save();
  panel.close();
  if (creating && !onSpot() && currentTree()===null) history.replaceState(null,'','#map');
  render();
  if (!creating) notice('프로필을 저장했어요.');
}
function detailSheet(g) {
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
    ${btn('nearOffer',icon('swap')+'교환 제안하기',g.id)}
    <div class="text-links">${btn('pass','지나가기',g.id,'text-action')}
    ${btn('block','차단하기',g.id,'text-action')}</div>`,'mail');
}
document.addEventListener('click', e => {
  const trigger = e.target.closest('[data-do]');
  if (!trigger || flying) return;
  const result=action[trigger.dataset.do](trigger.dataset.value,trigger);
  if (result?.then) {
    trigger.disabled=true;
    result.catch(error=>notice(error.message || '요청을 처리하지 못했어요.')).finally(()=>{
      if (trigger.isConnected) trigger.disabled=false;
    });
  }
});
document.addEventListener('keydown', e => {
  if(!flying && !panel.open && !onMap() && !e.altKey && !e.metaKey && !e.ctrlKey && $('.digital-browser')) {
    if(e.key==='ArrowLeft') action.digitalMove(-1);
    if(e.key==='ArrowRight') action.digitalMove(1);
  }
});
window.addEventListener('hashchange', () => {
  if (flying) return;
  panel.close();
  render();
});
window.addEventListener('DOMContentLoaded', render);
window.addEventListener('DOMContentLoaded', linkInterests);
