'use strict';

// Display slots are independent of the simulated proximity checks. Never plot a person's location.
const slots = [[485,362],[856,325],[510,665],[1010,475],[813,647],[667,215]];
function nearbyGroups() {
  const mine = myItem();
  const common = [], others = [];
  let outside;
  // The map and exchange screen share the same eligible, ordered price band.
  for (const g of mine?.band ? matchingPeers(mine) : []) {
    if (search?.passed.includes(g.peer)) continue;
    if (search && search.meters[g.peer] > 50) {
      outside ??= g;
      continue;
    }
    if (interests(neighbors[g.peer]).length) common.push(g);
    else others.push(g);
  }
  const showingOthers = others.length > 0 && (!common.length || !!search?.showOthers);
  const shown = showingOthers ? others : common;
  return {
    shown, showingOthers, canSwitch: common.length > 0 && others.length > 0,
    // If the last shared-interest match left, allow their return even after
    // the map automatically starts showing the second group.
    candidate: outside || shown[0]
  };
}
// Coordinates in the 1440 × 900 Yeonnam illustration, in the same order as places.
const treePins = [[548,341],[869,266],[608,630]];
const treeMapPins = treePins.map(([x,y], index) => ({ index, x:x/1440, y:y/900 }));
let treeClusters = [];
function updateTreeMarkers({width,height,viewportWidth,zoom}) {
  const radius = zoom >= 3 ? 0 : Math.min(208, viewportWidth * .53);
  const groups = SantaDomain.mapPinGroups(treeMapPins,width,height,radius);
  const layer = $('#tree-markers');
  if (!layer) return;
  const key = groups.map(group=>group.indexes.join(',')).join('|');
  if (layer.dataset.groups===key) return;
  layer.dataset.groups = key;
  treeClusters = groups;
  layer.innerHTML = groups.map((group,index)=>{
    const pos = `style="left:${group.x*100}%;top:${group.y*100}%"`;
    if (group.indexes.length===1) {
      const id = group.indexes[0];
      return btn('openTree','',id,'tree-pin map-tree-marker',
        pos+` aria-label="${escapeText(places[id].name)}"`);
    }
    const count = group.indexes.length;
    return btn('treeCluster',String(count),index,'tree-pin map-tree-marker map-tree-cluster',
      pos+` aria-label="주변 트리 ${count}곳 확대"`);
  }).join('');
}
action.treeCluster = index => {
  const group = treeClusters[Number(index)];
  if (group) mapView.focus(group);
};
function nearbyMarker(gift) {
  const [x,y] = slots[gift.peer];
  return btn('marker','<span class="pin-inner"><span class="box green" aria-hidden="true"></span></span>',
    gift.id, 'pin', `style="left:${x/14.4}%;top:${y/9}%" aria-label="${neighbors[gift.peer].name}님의 선물"`);
}
// Only the currently mounted, same-origin map may open a venue.
// Live results can include newer trees than the bundled catalogue.
let useIllustratedMap = location.protocol === 'file:';
function mapVenue(spot) {
  if (!spot || typeof spot.name !== 'string' || !spot.name.trim() || spot.name.length>80 ||
      !Number.isFinite(spot.lat) || Math.abs(spot.lat)>90 ||
      !Number.isFinite(spot.lng) || Math.abs(spot.lng)>180) return null;
  return {name:spot.name, lat:spot.lat, lng:spot.lng, ...SantaDomain.nationalTree};
}
if (!Array.isArray(demo.mapVenues)) demo.mapVenues = [];
for (const saved of demo.mapVenues) {
  const venue = mapVenue(saved);
  if (venue) places.push(venue);
}
window.addEventListener('message',event=>{
  const frame = $('.google-view iframe');
  if (event.origin!==location.origin || !frame || event.source!==frame.contentWindow) return;
  if (event.data?.type==='santa:map-unavailable') {
    useIllustratedMap = true;
    render();
    return;
  }
  if (event.data?.type!=='santa:open-tree') return;
  const venue = mapVenue(event.data.spot);
  if (!venue) return;
  let index = places.findIndex(p=>p.name===venue.name && p.lat===venue.lat && p.lng===venue.lng);
  if (index<0) {
    index = places.push(venue)-1;
    demo.mapVenues.push(venue);
    save();
  }
  action.openTree(index);
});

function mapToolbar(locationChip, middle = '') {
  return `<div class="map-toolbar">
    ${btn('mapHelp','<span aria-hidden="true">?</span>도움말','','map-help')}
    ${middle}
    ${locationChip}
  </div>`;
}

// Mirrors the browser's location permission. Tapping while off asks for it.
let locationGranted = false;
function showLocationState(granted) {
  locationGranted = granted;
  const dot = $('.location-state');
  if (!dot) return;
  const label = locationStateLabel();
  dot.classList.toggle('on', granted);
  dot.title = label;
  dot.setAttribute('aria-label', label);
}
function locationStateLabel() {
  return locationGranted ? '위치 사용 켜짐' : '위치 사용 꺼짐 · 눌러서 켜기';
}
navigator.permissions?.query({name:'geolocation'}).then(status => {
  showLocationState(status.state === 'granted');
  status.onchange = () => showLocationState(status.state === 'granted');
}).catch(() => {});
action.locationState = () => {
  if (locationGranted) return notice('위치 사용이 켜져 있어요.');
  if (!navigator.geolocation) return notice('이 기기에서 위치를 확인할 수 없어요.');
  navigator.geolocation.getCurrentPosition(() => {
    locationGranted = true;
    render();
    notice('위치 사용을 켰어요.');
  }, error => notice(error.code === 1 ? '브라우저 설정에서 위치 권한을 허용해 주세요.' : '현재 위치를 확인하지 못했어요.'),
  {maximumAge:60000, timeout:10000});
};

function renderMap() {
  if (search) return renderNearbyDemo();
  if (useIllustratedMap && !window.SantaLive) return renderTreeDemo();
  screenRoot.classList.add('locations', 'google-view');
  screenRoot.innerHTML = `
    <h1 class="sr">전국 트리 지도</h1>
    ${mapToolbar(`<a class="location-chip" href="/map" aria-label="위치 공유 · 전체 화면">${icon('pin')}위치 공유</a>${btn('locationState',icon('locate'),'','location-state'+(locationGranted?' on':''),`aria-label="${locationStateLabel()}" title="${locationStateLabel()}"`)}`, window.SantaLive ? btn('findTrees',icon('locate')+'가까운 트리','','near-trees') : '')}
    ${useIllustratedMap ? '<div class="empty-state"><h2>지도를 불러오지 못했어요</h2><p>장소 목록에서 트리를 골라 주세요.</p></div>' :
      '<iframe title="Google 전국 트리 지도" src="/map/embedded" allow="geolocation"></iframe>'}
    <div class="location-dock">
      <div><strong>트리를 눌러 보세요</strong><p>솔로 산타들의 선물이 기다려요</p></div>
      ${btn('placeList','장소 목록')}
    </div>`;
}

function illustratedMap(markers, showLocation = true) {
  return `<div id="viewport"><div id="world">
      <img src="assets/yeonnam-map.svg" alt="연남동 트리 명소 예시 지도" draggable="false">
      <span class="me-dot" role="img" aria-label="내 위치 예시"></span>
      ${markers}
    </div></div>
    ${showLocation?`<div class="map-location">${icon('pin')}연남동 <span>시연 지도</span></div>`:''}
    <div class="zoom">
      <div>${roundBtn('zoom','plus','지도 확대','1.3','zoom-in')}${roundBtn('zoom','minus','지도 축소',String(1/1.3),'zoom-out')}</div>
      ${roundBtn('locate','locate','내 위치 보기')}
    </div>`;
}

function bindIllustratedMap(onZoom) {
  const viewport = $('#viewport');
  viewport.addEventListener('mapzoom', ({detail})=>{
    $('.zoom-in').disabled=detail.max;
    $('.zoom-out').disabled=detail.min;
    onZoom?.(detail);
  });
  mapView=window.createMapGestures(viewport,$('#world'));
}

function renderTreeDemo() {
  screenRoot.classList.add('locations');
  screenRoot.innerHTML = `
    <h1 class="sr">대면 교환 · 선물 지도</h1>
    ${illustratedMap('<div id="tree-markers"></div>',false)}
    ${mapToolbar(`<span class="location-chip" aria-label="연남동 시연 지도">${icon('pin')}연남동</span>`)}
    <div class="location-dock">
      <div><strong>트리를 눌러 보세요</strong><p>솔로 산타들의 선물이 기다려요</p></div>
      ${btn('placeList','장소 목록')}
    </div>`;
  bindIllustratedMap(updateTreeMarkers);
}

function renderNearbyDemo() {
  const {shown:found, showingOthers} = nearbyGroups();
  const band = myItem()?.band || '';
  screenRoot.innerHTML = `
    <h1 class="sr">대면 교환 · 선물 지도</h1>
    <div class="map-top"><div class="map-status"><div class="pulse"></div><div><b>${band} 산타를 찾고 있어요</b>
      <small>${!found.length?'근처 산타':showingOthers?'다른 산타':'관심사가 겹치는 산타'} ${found.length}명 · 시연 반경 50m</small></div></div></div>
    ${illustratedMap(found.map(nearbyMarker).join(''))}
    <div class="map-dock">
      <div class="dock-row">${btn('found',icon('list')+'근처 산타 '+found.length+'명','','dock-select')}
        ${btn('stop','탐색 종료','','secondary')}</div>
      <p>선물 아이콘은 상대의 실제 위치와 관계없이 표시돼요.</p>
    </div>`;
  bindIllustratedMap();
  if (found.length) {
    const next = found.find(g => !search.notified.has(g.peer));
    if (next) {
      // One grouped alert per batch of newly discovered people.
      found.forEach(g=>search.notified.add(g.peer));
      $('.map-top').insertAdjacentHTML('beforeend',btn('marker',avatar(neighbors[next.peer].avatar)+
        '<span>근처에 '+band+' 선물을 준비한 산타가 있어요!</span>'+icon('right'),next.id,'discovery'));
    }
  }
}
action.openTree = index => go('tree-'+index);
action.placeList = () => {
  if (window.SantaLive) return SantaLive.locations();
  sheet('교환 장소 고르기',`
    <input type="search" id="tree-search" aria-label="트리 명소 검색" placeholder="지역이나 명소 이름으로 검색">
    <div class="map-list-actions">
      ${btn('mapHelp','지도 도움말','','text-action')}
      ${location.protocol==='file:'?'':'<a class="text-action" href="/map">위치 공유 · 전체 화면 ↗</a>'}
    </div>
    <div class="rows location-list"></div>
    <button type="button" class="secondary" id="more-trees">장소 더 보기</button>`);
  const input = $('#tree-search');
  const results = $('.location-list');
  const more = $('#more-trees');
  let limit = 20;
  function show() {
    const term = input.value.toLowerCase().replaceAll(/\s/g,'');
    const ids = places.map((_,i)=>i).filter(i=>
      (places[i].name+' '+places[i].address).toLowerCase().replaceAll(/\s/g,'').includes(term));
    results.innerHTML = ids.slice(0,limit).map(index=>{
      const place = places[index];
      return btn('openTree',`
        <span class="row-txt"><strong>${escapeText(place.name)}</strong>
          <small>${place.address} · 선물 ${treeGifts(index).length}개</small>
        </span>${icon('right')}`,index,'row');
    }).join('') || '<p class="sub">일치하는 트리가 없어요.</p>';
    more.hidden = ids.length<=limit;
  }
  input.oninput = () => { limit=20; show(); };
  more.onclick = () => { limit+=20; show(); };
  show();
};
action.mapHelp = () => sheet('트리에서 만나요',`
  <p class="sub">크리스마스를 혼자 보내는 솔로끼리 서로의 산타가 되어 보세요.</p>
  <ol class="location-guide">
    <li>${icon('gift')}<span><b>선물 준비하기</b>‘내 선물’에서 대면 교환용 선물을 등록해요. 선물은 받을 때까지 비밀이에요.</span></li>
    <li>${icon('tree')}<span><b>트리에 선물 놓기</b>트리에서 준비한 선물을 고르고 방문 시간을 정해요. 포장과 자리를 고른 뒤 ‘여기에 놓기’를 눌러 주세요.</span></li>
    <li>${icon('swap')}<span><b>교환 신청하기</b>같은 가격대의 대면 선물이라면 다른 트리에 놓은 선물로도 신청할 수 있어요.</span></li>
  </ol>
  <p class="hint">${icon('locate')}${window.SantaLive ? '선물은 어디서나 볼 수 있어요. 트리 100m 안에서 도착 안내에 동의하면 교환을 신청할 수 있어요. 위치는 거리 확인에만 사용하며 다른 사람과의 위치 공유는 전체 화면에서 따로 선택해요.' : '트리를 누르거나 장소 목록에서 검색해 보세요.'}</p>
  ${btn('close','지도로 돌아가기')}
  ${window.SantaLive ? btn('findTrees','가까운 트리 찾기'+icon('right'),'','text-action') :
    btn('start','근처 산타 찾기 시연'+icon('right'),'','text-action')}`);
action.zoom = factor => mapView.zoomBy(Number(factor));
action.locate = () => {
  mapView.recenter();
  notice('시연용 내 위치로 돌아왔어요.');
};
action.marker = id => {
  const gift = nearbyGroups().shown.find(g=>g.id===id);
  if (!gift) return;
  if (!search) return action.start(id);
  $('.discovery')?.remove();
  detailSheet(gift,true);
};
action.found = () => {
  const {shown, showingOthers, canSwitch, candidate} = nearbyGroups();
  const description = !shown.length ? '근처에 같은 가격대의 산타가 없어요.' :
    showingOthers ? '같은 가격대에서 관심사가 다른 산타를 모았어요.' : '같은 가격대에서 공통 관심사가 많은 순서로 보여드려요.';
  sheet('근처 산타 찾기',`<p class="sub">${description}</p>
    <div class="rows">${shown.map(g=>{
      const common=interests(neighbors[g.peer]);
      return secretRow(g,'marker',g.band+(common.length?' · 공통 관심사 '+common.length+'개':''));
    }).join('')}</div>
    ${canSwitch?btn('nearGroup',showingOthers?'공통 관심사 산타 보기':'다른 산타 보기',showingOthers?'common':'others'):''}
    ${candidate?btn('move',search.meters[candidate.peer]>50?'시연 · 한 명이 반경 안으로 이동':'시연 · 한 명이 반경 밖으로 이동',candidate.id,'secondary'):''}
    ${btn('stop','탐색 종료','','text-action')}`);
};
action.nearGroup = group => {
  if (!search || !nearbyGroups().canSwitch) return;
  search.showOthers = group === 'others';
  render();
  action.found();
};
action.start = id => {
  const mine = myItem();
  if(!mine) return sheet('대면 선물이 필요해요',`
    <p class="sub">‘내 선물’에서 대면 교환용 선물을 준비해 주세요.</p>
    ${btn('inbox','내 선물로 이동')}`);
  sheet('근처 산타 찾기',`
    <p class="sub">반경 50m 안에서 ${mine.band} 선물을 준비한 산타를 찾아요.</p>
    ${secretRow(mine,'choose',modes[mode]+' · '+mine.band,mine.id,icon('refresh'))}
    <form class="form" id="start-search">
      ${mode==='real'?'<label class="checkbox"><input type="checkbox" id="carrying" checked>지금 실물 선물을 가지고 있어요</label><p class="sub">둘 중 한 명이라도 실물이 없으면 같은 가격대의 디지털 선물로 다시 제안할 수 있어요.</p>':''}
      <label class="checkbox"><input type="checkbox" required>탐색 중 예시 위치 사용과 내 카드 공개에 동의해요.</label>
      <p class="hint">${icon('lock')}실제 위치를 수집하거나 외부에 공개하지 않는 시연이에요.</p>
      <button type="submit" class="primary">${icon('locate')}탐색 시작</button>
    </form>`);
  $('#start-search').onsubmit = e => {
    e.preventDefault();
    search={mine:mine.id,carrying:!!$('#carrying')?.checked,passed:[],notified:new Set(),meters:[40,23,16,35,44,29]};
    panel.close();
    window.SantaFX.chime(demo.sound);
    render();
    if(id) action.marker(id);
  };
};
function endSearch() {
  search=null;
  demo.offers=demo.offers.filter(o=>!o.near || !pending(o));
  save();
}
action.stop = () => {
  endSearch(); panel.close(); render(); notice('근처 탐색을 종료했어요.');
};
action.move = id => {
  const {candidate} = nearbyGroups();
  if (!search || !candidate || candidate.id !== id) return;
  const peer = candidate.peer;
  const leaving = search.meters[peer]<=50;
  search.meters[peer] = leaving?60:40;
  if(leaving) {
    demo.offers=demo.offers.filter(o=>!o.near || !pending(o) || itemById(o.theirs).peer!==peer);
    save();
  }
  panel.close(); render();
  notice(leaving?'한 산타가 탐색 범위를 벗어났어요.':'한 산타가 다시 가까워졌어요.');
};
action.pass = id => {
  search.passed.push(itemById(id).peer);
  panel.close(); render();
};
action.block = id => {
  sheet('이 산타를 차단할까요?',`<p class="sub">이 산타가 탐색에서 사라지고, 확정 전인 제안은 종료돼요.</p>
    ${btn('blockYes','차단하기',id)}${btn('marker','돌아가기',id,'secondary')}`);
};
action.blockYes = id => {
  const peer = itemById(id).peer;
  demo.blocked.push(peer);
  demo.offers=demo.offers.filter(o=>!pending(o)||itemById(o.theirs).peer!==peer);
  save(); panel.close(); render(); notice('이 산타를 차단했어요.');
};
function staleSelection() {
  panel.close();
  render();
  notice('선물이 바뀌었어요. 같은 가격대의 산타를 다시 선택해 주세요.');
}
action.nearOffer = id => {
  const mine = myItem();
  const gift = nearbyGroups().shown.find(g=>g.id===id);
  if (!search || !mine || search.mine!==mine.id || !gift) return staleSelection();
  delete search.fallback;
  if(gift.mode==='digital' || (search.carrying && neighbors[gift.peer].carrying))
    return proposalForm(mine,gift,true);
  const inBand = g=>g.band===mine.band;
  const theirs=peerList('digital').find(g=>g.peer===gift.peer && inBand(g));
  const choices=mineList('digital').filter(inBand);
  if (!theirs || !choices.length) {
    return sheet('디지털 선물이 필요해요',`<p class="sub">${!theirs?'상대가 아직 디지털 선물을 준비하지 않았어요.':'같은 가격대의 디지털 선물을 준비한 후 다시 탐색해 주세요.'} 원래 실물은 그대로 남아요.</p>
      ${!choices.length?btn('inbox','내 선물로 이동'):''}${btn('close','지도로 돌아가기','','secondary')}`);
  }
  search.fallback = {original:gift.id, digital:theirs.id};
  sheet('디지털 선물로 바꿀까요?',`
    <p class="sub">${search.carrying?neighbors[gift.peer].name+'님이':'내가'} 지금 실물을 가지고 있지 않아요. 대신 보낼 디지털 선물을 골라 주세요.</p>
    <div class="rows">${choices.map(g=>row(privateItem(g),'switchPair',g.band+' · 디지털 교환',g.id)).join('')}</div>
    ${btn('close','돌아가기','','secondary')}`);
};
action.switchPair = id => {
  const fallback = search?.fallback;
  if (!fallback || myItem()?.id !== search.mine) return staleSelection();
  const original = nearbyGroups().shown.find(g=>g.id===fallback.original);
  if (!original || original.mode!=='real') return staleSelection();
  const mine = mineList('digital').find(g=>g.id===id && g.band===original.band);
  const theirs = peerList('digital').find(g=>g.id===fallback.digital && g.peer===original.peer && g.band===original.band);
  if (!mine || !theirs) return staleSelection();
  delete search.fallback;
  proposalForm(mine,theirs,true,null,true);
};
// A fresh page has no active location session. Only confirmed nearby trades persist.
if (demo.offers.some(o=>o.near && pending(o))) endSearch();
