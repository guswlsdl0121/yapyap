const findPending = (mine,theirs) => demo.offers.find(o => o.status === 'pending' && o.mine === mine.id && o.theirs === theirs.id);
const offerById = id => demo.offers.find(o => o.id === id);
const peerOf = o => neighbors[itemById(o.theirs).peer];
const realDeal = o => itemById(o.mine).mode === 'real';
const pending = o => o.status === 'pending';

// A fixed evening clock keeps the demo reproducible. HH:mm values sort chronologically.
const meetingDays = { today:'오늘', tomorrow:'내일' };
const demoClock = SantaDomain.demoClock;
const dailyTimes = Array.from({length:14*6}, (_,i)=>`${10 + Math.floor(i/6)}:${i%6}0`);
const dayTimes = day => day==='tomorrow' ? dailyTimes : day==='today' ? dailyTimes.filter(t=>t>demoClock) : [];
const demoVisits = [
  ['today','18:20','19:30'], ['tomorrow','13:00','15:00'], ['today','18:00','19:00'],
  ['today','18:40','19:40'], ['tomorrow','15:10','16:30'], ['tomorrow','17:00','18:30']
];
const addresses = ['서울 마포구 눈꽃로 12, 101호','서울 마포구 산타로 24, 202호'];
const koreanDate = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric'});
const koreanTime = new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'numeric',minute:'2-digit'});
const dateLabel = (day,from=Date.now()) => koreanDate.format(from+(day==='tomorrow'?86400000:0));

const ownVisits = [
  ['today','18:30','20:00'], ['today','18:00','19:30'], ['today','18:10','19:30'],
  ['tomorrow','14:00','16:00'], ['tomorrow','13:00','15:00']
];
function visitFor(g) {
  if (g.peer===null) {
    const sample = /^real-me(\d)$/.exec(g.id);
    if (demo.placements[g.id] || !sample || g.place===undefined) return demo.placements[g.id];
    const [day,start,end] = ownVisits[sample[1]];
    return {day,start,end,place:g.place};
  }
  const [day,start,end] = demoVisits[g.peer];
  return {day,start,end,place:g.place};
}
function visitLabel(g) {
  const visit = visitFor(g);
  if (!visit) return '시간 협의 가능';
  const day = visit.date || meetingDays[visit.day];
  return `${day} ${visit.start} ~ ${visit.end}`;
}
function meetingDate(o) {
  if (o.date) return o.date;
  // Older demo records stored the proposal timestamp as their ID.
  const created = Number(o.id);
  return dateLabel(o.day,Number.isFinite(created) ? created : Date.now());
}
function historyTime(o,side) {
  if (realDeal(o)) {
    const date = meetingDate(o);
    return date+' '+escapeText((o.time||'').replace(/^(오늘|내일) /,''));
  }
  const at = o.receivedAt?.[side];
  return at ? koreanDate.format(at)+' '+koreanTime.format(at) : '수령 시각 기록 없음';
}
function historyPlace(o,side) {
  if (realDeal(o)) return escapeText(places[o.place]?.name || '장소 미정');
  const address = addresses[o.address?.[side]];
  return address ? '예시 배송지 · '+address : '비대면 배송';
}
function timeOptions(field,times,preferred) {
  field.innerHTML = times.map(t=>`<option${t===preferred?' selected':''}>${t}</option>`).join('');
}
function chooseVisit(id,place) {
  const gift = mineList('real').find(g=>g.id===id);
  if (!SantaDomain.canPlaceGift(gift,place)) return staleSelection();
  const live = activeSpot?.index===place;
  const dates = live ? SantaDomain.spotVisitDates(Date.now()) : [];
  sheet('언제 트리에 오시나요?',`
    <div class="summary-row">${thumbnail(privateItem(gift))}<div class="row-txt">
      <strong>${escapeText(privateItem(gift).title)}</strong><small>${escapeText(places[place].name)} · ${gift.band}</small></div></div>
    <form id="visit" class="form">
      <div class="schedule-title"><b>방문 가능한 시간대</b><small>시연 마감 ${places[place].closing}시</small></div>
      <div class="schedule-range">
        <label>날짜<select id="day"><option value="today">오늘</option><option value="tomorrow">내일</option>
          ${dates.slice(2).map(date=>`<option value="${date}">${date.slice(5).replace('-','/')}</option>`).join('')}</select></label>
        <label>시작<select id="start" required></select></label>
        <label>종료<select id="end" required></select></label>
      </div>
      <p class="hint">${icon('clock')}${live?'한국 시간 기준이에요. 트리에 놓으면 닉네임, 관심사, 가격대, 방문 시간과 포장이 공개돼요.':'다른 산타에게 방문 시간대가 보여요. 교환 신청이 오면 다른 시간도 제안할 수 있어요.'}</p>
      <button type="submit" class="primary">포장과 위치 고르기</button>
      ${btn('chooseTreeGift','다른 선물 고르기','','text-action')}
    </form>`,'visit-picker');
  const day = $('#day'), start = $('#start'), end = $('#end');
  function timesForDay() {
    return SantaDomain.visitTimes(day.value==='today'?'today':'tomorrow',place,live?Date.now():undefined);
  }
  function updateEnd() {
    const choices = timesForDay().filter(t=>t>start.value);
    timeOptions(end,choices,choices.includes(end.value)?end.value:choices[Math.min(5,choices.length-1)]);
  }
  function updateStart() {
    const times = timesForDay();
    timeOptions(start,times.slice(0,-1),times[0]);
    updateEnd();
  }
  day.onchange = updateStart;
  start.onchange = updateEnd;
  if (timesForDay().length<2) {
    day.options[0].disabled=true;
    day.value='tomorrow';
  }
  updateStart();
  $('#visit').onsubmit = e => {
    e.preventDefault();
    const visit = {day:day.value,start:start.value,end:end.value,place};
    if (live) visit.date = dates[day.selectedIndex];
    const current = mineList('real').find(g=>g.id===id);
    if (currentTree()!==place || !SantaDomain.canPlaceGift(current,place)) return staleSelection();
    if (!SantaDomain.santaPlacement(current,place,visit,live?Date.now():undefined)) return notice('방문 가능한 시간대를 다시 골라 주세요.');
    panel.close();
    renderTree(place,'tree',{gift:current,visit});
  };
}
function localTime(time) {
  const [hour,minutes] = time.split(':');
  return `${hour<12?'오전':'오후'} ${hour%12||12}:${minutes}`;
}
function meetingSlots(schedule) {
  return SantaDomain.proposalTimes({...schedule,date:meetingDate(schedule)},dateLabel('today'),dateLabel('tomorrow'));
}
function scheduleFields() {
  return `<div class="schedule">
    <div class="schedule-title"><b>가능한 시간대</b><small>오늘 ${localTime(demoClock)} 기준 · 시연</small></div>
    <div class="schedule-range">
      <label>날짜<select id="day"><option value="today">오늘</option><option value="tomorrow">내일</option></select></label>
      <label>시작<select id="start" required></select></label>
      <label>종료<select id="end" required></select></label>
    </div>
    <p class="hint">${icon('clock')}상대가 이 시간대에서 만날 시간을 골라요.</p>
  </div>
  <label>트리 명소<select id="place" required></select></label>
  <div id="directions" aria-live="polite"></div>`;
}
function readSchedule() {
  return {day:$('#day').value, start:$('#start').value, end:$('#end').value, place:Number($('#place').value || -1)};
}
function setupSchedule(near, counter, theirs) {
  const day=$('#day'), start=$('#start'), end=$('#end'), place=$('#place');
  const submit=$('#proposal [type=submit]');
  const initial = counter || visitFor(theirs);
  function directions() {
    const schedule = readSchedule();
    const slots = meetingSlots(schedule);
    const tree = places[schedule.place];
    submit.disabled = !slots.length;
    if (!slots.length) {
      $('#directions').innerHTML = `<p class="sub">이 시간은 시연 가능한 방문 시간대를 벗어나요. 시간이나 트리를 바꿔 주세요.</p>${!counter?btn('alternate','디지털 선물로 다시 고르기',theirs.id,'secondary'):''}`;
      return;
    }
    const last = slots.at(-1);
    $('#directions').innerHTML = `<p class="place-note">${icon('pin')}<span><b>${tree.address}</b> · 예시 장소<br>${tree.spot}</span></p>
      ${last<schedule.end?`<p class="hint">${tree.closing}시에 시연이 마감되어 ${localTime(last)}까지만 만날 수 있어요.</p>`:''}`;
    if (counter && meetingDate(counter)===dateLabel(schedule.day) && ['start','end','place'].every(key=>counter[key]===schedule[key])) {
      submit.disabled = true;
      $('#directions').insertAdjacentHTML('beforeend','<p class="hint">이전 제안에서 시간대나 트리를 바꿔 주세요.</p>');
    }
  }
  place.innerHTML = places.map((tree,i)=>`<option value="${i}">${escapeText(tree.name)}</option>`).join('');
  place.value = String(counter?.place ?? theirs.place ?? 0);
  function updateEnd() {
    const choices = dayTimes(day.value).filter(t=>t>start.value);
    const preferred = end.value || initial?.end || (near?'18:40':'20:00');
    timeOptions(end, choices, choices.includes(preferred) ? preferred : choices[Math.min(2,choices.length-1)]);
    directions();
  }
  function updateStart() {
    const choices = dayTimes(day.value).slice(0,-1);
    const preferred = start.value || initial?.start;
    timeOptions(start, choices, choices.includes(preferred) ? preferred : near?'18:10':'18:00');
    updateEnd();
  }
  day.value = meetingDate(initial)===dateLabel('tomorrow') ? 'tomorrow' : 'today';
  day.onchange=updateStart;
  start.onchange=updateEnd;
  end.onchange=directions;
  place.onchange=directions;
  updateStart();
}

function compare(mine,theirs) {
  const person = neighbors[theirs.peer];
  const cell = (g,name) => `<div>${sealedBox(g)}<small>${name}</small>
    <strong>${g.band} 비밀 선물</strong></div>`;
  return `<div class="comparison">${cell(mine,myName())}${icon('swap')}${cell(theirs,person.name)}</div>`;
}
function meetingSummary(o) {
  const place = places[o.place];
  if (!place) return '<p class="hint">트리 명소를 다시 선택해 주세요.</p>';
  const slots = pending(o) ? meetingSlots(o) : [];
  const when = slots.length ? meetingDate(o)+' '+localTime(slots[0])+(slots.length>1?' ~ '+localTime(slots.at(-1)):'') : historyTime(o,0);
  return `<div class="appointment">
    <strong>${icon('tree')}${escapeText(place.name)}<small>예시</small></strong>
    <span>${icon('clock')}${when}</span>
    <span>${icon('pin')}${place.address} · ${place.spot}</span>
  </div>`;
}
function proposalForm(mine, theirs, near=false, counter=null, switched=false) {
  if (!SantaDomain.canSendGift(mine,theirs)) return notice('같은 가격대의 선물끼리만 교환할 수 있어요.');
  const prev = findPending(mine,theirs);
  if (prev && !counter) return action.offer(prev.id);
  const real = mine.mode === 'real';
  const title = counter?'다른 약속 제안하기':real?'트리 앞에서 만날까요?':'디지털 선물 교환';
  sheet(title,`
    ${switched?'<p class="sub">둘 중 한 명이 실물을 가져오지 않아 디지털 선물로 바꿨어요. 원래 실물은 ‘내 선물’에 남아요.</p>':''}
    ${compare(mine,theirs)}
    ${real ? `<p class="hint">${icon('clock')}${neighbors[theirs.peer].name}님 방문 예정 · ${visitLabel(theirs)}<br>다른 시간도 제안할 수 있어요.</p>` : ''}
    ${real && !counter && places[mine.place] && places[theirs.place] && mine.place!==theirs.place ?
      `<p class="hint">${icon('pin')}내 선물은 ${escapeText(places[mine.place].name)}에 놓여 있어요. 약속은 상대 선물이 있는 ${escapeText(places[theirs.place].name)}에서 해요.</p>` : ''}
    <form class="form" id="proposal">
      ${real ? scheduleFields() :
      `<p class="hint">${icon('lock')}수락한 뒤 예시 배송지를 선택해 주세요. 수령을 확인하면 선물이 공개돼요.</p>`}
      <button class="primary" type="submit">${icon('swap')}${counter?'새 약속 제안 보내기':'교환 제안 보내기'}</button>
    </form>`, 'proposal');
  if (real) setupSchedule(near,counter,theirs);
  $('#proposal').onsubmit = e => {
    e.preventDefault();
    if (!available(mine) || !available(theirs) || !SantaDomain.canSendGift(mine,theirs) || (near && !search)) {
      panel.close(); render(); return notice('지금은 교환할 수 없는 선물이에요.');
    }
    const proposal = {
      id:counter?.id || String(Date.now()), status:'pending', mine:mine.id, theirs:theirs.id,
      near, reply:counter ? !counter.reply : false,
      ...(real?readSchedule():{})
    };
    if (real && !meetingSlots(proposal).length) return notice('다른 시간대나 트리를 골라 주세요.');
    if (real) proposal.date = dateLabel(proposal.day);
    if (counter) {
      delete counter.time;
      Object.assign(counter,proposal);
    } else demo.offers.unshift(proposal);
    save();
    render();
    action.offer(proposal.id);
  };
}
action.digitalApply = id => {
  const gift = peerList('digital').find(g=>g.id===id);
  if (!gift) return staleSelection();
  const prev = demo.offers.find(o=>pending(o) && o.theirs===id);
  if (prev) return action.offer(prev.id);
  const choices = mineList('digital').filter(m=>SantaDomain.canSendGift(m,gift));
  sheet('교환할 내 선물',`
    <p class="sub">${neighbors[gift.peer].name}님과 교환할 <b>${gift.band}</b> 비대면 선물을 골라 주세요.</p>
    ${choices.length ? `<div class="rows">${choices.map(m=>row(privateItem(m),'digitalPair',m.band,m.id,icon('right'),`data-card="${id}"`)).join('')}</div>` :
      '<p class="hint">‘내 선물’에서 같은 가격대의 비대면 선물을 먼저 준비해 주세요.</p>'}
    ${btn('inbox','내 선물로 이동','','secondary')}`);
};
action.digitalPair = (id,button) => {
  const gift = peerList('digital').find(g=>g.id===button.dataset.card);
  const mine = mineList('digital').find(g=>g.id===id);
  if (!SantaDomain.canSendGift(mine,gift)) return staleSelection();
  selection.digital.mine = id;
  proposalForm(mine,gift);
};
action.alternate = id => {
  const theirGift = itemById(id);
  const alt = peerList('digital').find(g=>g.peer === theirGift.peer);
  if (!alt) return notice('지금은 교환 가능한 디지털 선물이 없어요.');
  action.digitalApply(alt.id);
};
action.offer = id => {
  const o = offerById(id);
  if (!o) return;
  if (!pending(o)) return receipt(o);
  const person = peerOf(o);
  const sender = o.reply ? person : publicSelf();
  const recipient = o.reply ? myName() : person.name;
  const real = realDeal(o);
  const slots = real ? meetingSlots(o) : [];
  const pickTime = slots.length ? `<label class="field exact-time">만날 시간
    <select id="time" required>
      <option value="" selected disabled>시간을 선택해 주세요</option>
      ${slots.map(t=>`<option value="${t}">${localTime(t)}</option>`).join('')}
    </select></label>` : '<p class="hint">선택할 수 있는 시간이 없어요. 다른 시간대나 트리를 제안해 주세요.</p>';
  sheet(o.reply?'새로운 약속이 왔어요':'교환 제안이 도착했어요',`
    <div class="role-hint">${avatar(o.reply?0:person.avatar)}${recipient}님의 화면 · 시연</div>
    <div class="postcard sender-note">
      ${senderLine(sender)}
      ${postcardTopics(sender.tags,interests(person))}
    </div>
    ${compare(itemById(o.mine),itemById(o.theirs))}
    ${real?meetingSummary(o)+pickTime:'<p class="hint">'+icon('lock')+'수령을 확인하면 내가 받은 선물만 공개돼요.</p>'}
    ${btn('accept',icon('check')+(real?'여기서 만나요':'교환 수락하기'),id,'primary',real?'disabled':'')}
    <div class="text-links">${real?btn('counter','다른 시간·장소 제안',id,'text-action'):''}
    ${btn('reject','거절',id,'text-action')}${btn('withdraw','제안 철회',id,'text-action')}</div>`);
  if (slots.length) $('#time').onchange = e => {
    $('#panel [data-do=accept]').disabled = !slots.includes(e.target.value);
  };
};
action.counter = id => {
  const o = offerById(id);
  proposalForm(itemById(o.mine),itemById(o.theirs),o.near,o);
};
function discard(id,msg) {
  demo.offers = demo.offers.filter(o=>o.id !== id);
  save();
  panel.close();
  render();
  notice(msg);
}
action.reject = id => discard(id,'제안을 거절했어요. 선물은 그대로 남아 있어요.');
action.withdraw = id => discard(id,'교환 제안을 철회했어요.');
action.accept = async id => {
  const o = offerById(id);
  if (!o || !pending(o) || flying) return;
  const mine = itemById(o.mine), theirs = itemById(o.theirs);
  if (!available(mine) || !available(theirs) || !SantaDomain.canSendGift(mine,theirs) || (o.near && !search)) {
    return discard(id,'이미 종료된 제안이에요.');
  }
  if (realDeal(o)) {
    const choice = $('#time')?.value;
    if (!meetingSlots(o).includes(choice)) return notice('제안받은 시간대에서 만날 시간을 골라 주세요.');
    o.time = meetingDays[o.day]+' '+localTime(choice);
  }
  // Reserve the pair before playing any animation, including for reduced motion.
  o.status = 'agreed';
  o.received = [false,false];
  o.delivery = [false,false];
  o.receivedAt = [null,null];
  o.address = [null,null];
  o.number = 27;
  while (demo.offers.some(other=>other !== o && other.number===o.number)) o.number++;
  demo.offers = demo.offers.filter(other=>!pending(other) || (other.mine !== o.mine && other.theirs !== o.theirs));
  if (search && (o.near || itemById(search.mine).mode !== mine.mode || !available(itemById(search.mine)))) endSearch();
  save();
  panel.close();
  mode = mine.mode;
  disposeTree();
  mapView?.destroy();
  mapView = null;
  screenRoot.className = 'exchange';
  renderExchange(theirs);
  flying = true;
  $('#app').inert = true;
  screenRoot.classList.add('flying');
  window.scrollTo(0,0);
  try {
    await window.SantaFX.swap($('.left .flight'),$('.right .flight'),demo.sound);
  } finally {
    flying = false;
    $('#app').inert = false;
    receipt(o,0,true);
    panel.addEventListener('close',render,{once:true});
  }
};

const glove = `<svg aria-hidden="true" viewBox="0 0 64 64" width="45" height="45">
 <g transform="rotate(-17 32 32)"><path fill="#c1293a" d="M18 49C10 42 3 28 7 24C10 20 14 23 18 28V17C18-2 53-2 53 18V34Q54 47 48 51Z"/>
 <path fill="#f34146" d="M18 45Q11 37 7 26C8 20 13 21 18 28V17C18-2 49 0 49 16V35Q49 44 44 45Z"/>
 <path d="M35 15v20m-9-15 18 10m0-10L26 30" stroke="white" stroke-width="3" stroke-linecap="round"/>
 <rect x="15" y="44" width="37" height="13" fill="#fff" rx="6" stroke="#edccc6" stroke-width="2"/></g></svg>`;
function stateText(o) {
  if (pending(o)) return o.reply ? '받은 제안' : '보낸 제안';
  if (o.status==='issue') return '문제 확인 중';
  if (o.status==='cancel') return '취소 동의 대기';
  if (o.received?.[1]) return '내 수령 확인 필요';
  return realDeal(o) ? '약속 확정' : o.delivery?.[0] ? '수령 대기' : '배송지 선택';
}

function receipt(o,side=0,success=false) {
  const id=o.id;
  const name=peerOf(o).name;
  const product=catalog.received(o,side);
  const received=itemById(side?o.mine:o.theirs);
  const sender=side?publicSelf():peerOf(o);
  const personalKey=id+'-'+side;
  const real=realDeal(o);
  const delivered=o.delivery[side];
  const heading=success?'선물 교환이 확정됐어요!':product?'받은 선물':real?'트리 약속 카드':'비대면 교환';
  let controls='';
  if (o.status==='agreed') {
    if (product) {
      controls += '<p class="hint">'+icon('clock')+'내 수령을 확인했어요. 상대의 확인을 기다리고 있어요.</p>';
    } else if (!real && !delivered) {
      controls += btn('delivery','배송지 입력하기',personalKey);
    } else {
      if (!real) controls += '<p class="hint">'+icon('check')+'예시 배송지를 입력했어요. 선물이 도착하면 수령을 확인해 주세요.</p>';
      controls += btn('confirm',icon('gift')+'수령 확인하고 열기',personalKey);
    }
    controls += `<div class="text-links">${real && !o.received.some(Boolean)?btn('cancelAsk','약속 취소 요청',personalKey,'text-action'):''}
      ${btn('problem','수령 문제 신고',id,'text-action')}</div>`;
  } else if (o.status==='cancel') {
    controls = `<p class="hint">두 사람이 동의하면 선물을 다시 교환할 수 있어요.</p>
      ${o.requester===side?btn('keep','취소 요청 철회',id,'secondary'):btn('cancelYes','취소에 동의하기',id)+btn('keep','기존 약속 유지',id,'secondary')}`;
  } else if(o.status==='issue') {
    controls = '<p class="hint">문제 확인 중 · '+escapeText(o.reason)+'</p>';
  } else controls='<p class="hint">'+icon('check')+'두 분 모두 선물을 받았어요. 메리 크리스마스!</p>';
  sheet(heading,`
    <div class="roles" role="group" aria-label="시연 계정">${[myName()+' (나)',name+' (상대)'].map((label,i)=>
      btn('role',avatar(i?peerOf(o).avatar:0)+label,id+'-'+i,'',`aria-pressed="${side===i}"`)).join('')}</div>
    <div class="product unwrap-card ${product?'opened':''}">
      ${product?thumbnail(product,true):sealedBox(received)}
      <strong>${product?escapeText(product.title):received.band+' 비밀 선물'}</strong>
      <small>${sender.name}님이 보낸 선물${product?' · '+product.kind:''}</small>
    </div>
    ${product ? `<div class="gift-meta">
        <span>${avatar(sender.avatar)} ${sender.name}${ageTag(sender)}</span>
        ${postcardTopics(sender.tags,interests(peerOf(o)))}
        <span>${icon('clock')}${real?'약속':'수령'} · ${historyTime(o,side)}</span>
        <span>${icon('pin')}${historyPlace(o,side)}${real?' · '+places[o.place].address:''}</span>
      </div>` : real ? meetingSummary(o)+`<div class="ornament">${glove}<div><b>빨간 장갑 ${o.number}</b><small>만나면 서로 같은 표시인지 확인해 주세요.</small></div></div>` :
      `<p class="hint">${icon('lock')}배송지를 고르고 선물을 받은 뒤에 열어 볼 수 있어요.</p>`}
    ${controls}
    ${product && side===0 ? btn('receivedTab','받은 선물 보기','','secondary'):''}`);
}
action.receivedTab = () => {giftTab='received'; go('inbox');};
function forSide(key,fn) {
  const [id,side] = key.split('-');
  const o = offerById(id);
  if (o && (side==='0' || side==='1')) return fn(o, Number(side));
}
action.role = key => forSide(key,receipt);
action.delivery = key => forSide(key,(o,side) => {
  if (realDeal(o) || o.status!=='agreed' || o.delivery[side]) return;
  sheet('비대면 선물 수령',`
    <p class="sub">시연용 배송지예요. 실제 주소는 입력하지 않아요.</p>
    <p class="hint">${icon('lock')}수령을 확인할 때까지 선물은 비밀이에요.</p>
    <label class="field">예시 배송지<select id="address">${addresses.map((address,i)=>`<option value="${i}">${address}</option>`).join('')}</select></label>
    ${btn('delivered','배송지 입력 완료',key)}
    ${btn('role','교환으로 돌아가기',key,'secondary')}`);
});
action.delivered = key => forSide(key,(o,side) => {
  const address=Number($('#address')?.value);
  if (realDeal(o) || o.status!=='agreed' || o.delivery[side] || !addresses[address]) return;
  o.delivery[side]=true;
  o.address ??= [null,null];
  o.address[side]=address;
  save();
  receipt(o,side);
});
action.confirm = key => forSide(key,async (o,side) => {
  if (o.status!=='agreed' || o.received[side] || (!realDeal(o) && !o.delivery[side])) return;
  const wrapper=panel.querySelector('.unwrap-card .sealed-box');
  o.received[side]=true;
  o.receivedAt ??= [null,null];
  o.receivedAt[side]=Date.now();
  if (o.received.every(Boolean)) o.status='done';
  save();
  updateTools();
  if (wrapper) {
    panel.querySelector('[data-do=confirm]').disabled=true;
    await window.SantaFX.unwrap(wrapper,demo.sound);
    if (!panel.open || !wrapper.isConnected) return;
  }
  receipt(o,side);
});
action.cancelAsk = key => forSide(key,(o,side) => {
  o.status='cancel'; o.requester=side; save(); receipt(o,1-side);
});
action.cancelYes = id => discard(id,'두 분 모두 동의해 약속을 취소했어요.');
action.keep = id => { const o=offerById(id); o.status='agreed'; save(); receipt(o); };
action.problem = id => {
  sheet('수령 문제 신고',`<p class="sub">신고한 선물은 확인하는 동안 다시 교환할 수 없어요.</p>
    <label class="field">신고 사유<select id="reason">${(realDeal(offerById(id))?['상대가 오지 않았어요','약속한 가격대와 달라요']:['링크가 만료됐어요','이미 사용된 링크예요','약속한 가격대와 달라요']).map(r=>'<option>'+r+'</option>').join('')}</select></label>
    ${btn('report','시연용 신고 접수',id)}${btn('offer','돌아가기',id,'secondary')}`);
};
action.report = id => {
  const o=offerById(id); o.reason=$('#reason').value; o.status='issue'; save(); receipt(o);
};
action.reset = () => sheet('처음부터 다시 해볼까요?',`
  <p class="sub">이 브라우저의 프로필, 교환 내역, 직접 담은 선물과 차단 목록이 지워져요.</p>
  ${btn('resetYes','초기화하기')}${btn('close','취소','','secondary')}`);
action.resetYes = () => {
  giftTab='prepared'; demo.placements={}; demo.related={}; demo.offers=[]; demo.custom=[]; demo.blocked=[]; demo.drafts=[]; delete demo.profile;
  myTags.length = 0;
  selection.real={}; selection.digital={};
  search=null;
  mode='real';
  save(); go('map');
};
