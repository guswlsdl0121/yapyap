const findPending = (mine,theirs) => demo.offers.find(o => o.status === 'pending' && o.mine === mine.id && o.theirs === theirs.id);
const offerById = id => demo.offers.find(o => o.id === id);
const peerOf = o => neighbors[itemById(o.theirs).peer];
const realDeal = o => itemById(o.mine).mode === 'real';
const pending = o => o.status === 'pending';

// A fixed evening clock keeps the demo reproducible. HH:mm values sort chronologically.
const meetingDays = { today:'오늘', tomorrow:'내일' };
const demoClock = '17:50';
const dailyTimes = Array.from({length:14*6}, (_,i)=>`${10 + Math.floor(i/6)}:${i%6}0`);
const dayTimes = day => day==='tomorrow' ? dailyTimes : day==='today' ? dailyTimes.filter(t=>t>demoClock) : [];
function localTime(time) {
  const [hour,minutes] = time.split(':');
  return `${hour<12?'오전':'오후'} ${hour%12||12}:${minutes}`;
}
function meetingSlots({day,start,end,place}) {
  const times = dayTimes(day);
  const tree = places[place];
  if (!tree || !times.includes(start) || !times.includes(end) || start>=end) return [];
  // Both endpoints are selectable, except when the tree is already closed.
  return times.filter(t=>t>=start && t<=end && t<`${tree.closing}:00`);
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
  function setTimes(field, times, selected) {
    field.innerHTML=times.map(t=>`<option${t===selected?' selected':''}>${t}</option>`).join('');
  }
  function directions() {
    const schedule = readSchedule();
    const slots = meetingSlots(schedule);
    const tree = places[schedule.place];
    submit.disabled = !slots.length;
    if (!slots.length) {
      $('#directions').innerHTML = `<p class="sub">선택한 트리는 이 시간에 문을 닫아요. 시간이나 트리를 바꿔 주세요.</p>${!counter?btn('alternate','디지털 선물로 다시 고르기',theirs.id,'secondary'):''}`;
      return;
    }
    const last = slots.at(-1);
    $('#directions').innerHTML = `<p class="place-note">${icon('pin')}<span><b>${tree.address}</b> · 예시 장소<br>${tree.spot}</span></p>
      ${last<schedule.end?`<p class="hint">${tree.closing}시에 문을 닫아 ${localTime(last)}까지만 만날 수 있어요.</p>`:''}`;
    if (counter && Object.keys(schedule).every(key=>counter[key]===schedule[key])) {
      submit.disabled = true;
      $('#directions').insertAdjacentHTML('beforeend','<p class="hint">이전 제안에서 시간대나 트리를 바꿔 주세요.</p>');
    }
  }
  place.innerHTML = places.map((tree,i)=>`<option value="${i}">${tree.name}</option>`).join('');
  place.value = String(counter?.place ?? theirs.place ?? 0);
  function updateEnd() {
    const choices = dayTimes(day.value).filter(t=>t>start.value);
    const preferred = end.value || counter?.end || (near?'18:40':'20:00');
    setTimes(end, choices, choices.includes(preferred) ? preferred : choices[Math.min(2,choices.length-1)]);
    directions();
  }
  function updateStart() {
    const choices = dayTimes(day.value).slice(0,-1);
    const preferred = start.value || counter?.start;
    setTimes(start, choices, choices.includes(preferred) ? preferred : near?'18:10':'18:00');
    updateEnd();
  }
  day.value = counter?.day==='tomorrow' ? 'tomorrow' : 'today';
  day.onchange=updateStart;
  start.onchange=updateEnd;
  end.onchange=directions;
  place.onchange=directions;
  updateStart();
}

function compare(mine,theirs) {
  const person = neighbors[theirs.peer];
  const cell = (g,name) => {
    const product = catalog.physical(g);
    return `<div>${product?thumbnail(product):wrappedIcon(g.peer!==null)}<small>${name}</small>
      <strong>${product?escapeText(product.title):g.band+' 비밀 선물'}</strong>
      ${product?bandLabel(g):''}</div>`;
  };
  return `<div class="comparison">${cell(mine,myName())}${icon('swap')}${cell(theirs,person.name)}</div>`;
}
function meetingSummary(o) {
  const place = places[o.place];
  if (!place) return '<p class="hint">트리 명소를 다시 선택해 주세요.</p>';
  const slots = pending(o) ? meetingSlots(o) : [];
  const when = slots.length ? meetingDays[o.day]+' '+localTime(slots[0])+(slots.length>1?' ~ '+localTime(slots.at(-1)):'') : escapeText(o.time||'시간대 재선택 필요');
  return `<div class="appointment">
    <strong>${icon('tree')}${place.name}<small>예시</small></strong>
    <span>${icon('clock')}${when}</span>
    <span>${icon('pin')}${place.address} · ${place.spot}</span>
  </div>`;
}
function proposalForm(mine, theirs, near=false, counter=null, switched=false) {
  if (mine.band !== theirs.band) return notice('같은 가격대의 선물끼리만 교환할 수 있어요.');
  const prev = findPending(mine,theirs);
  if (prev && !counter) return action.offer(prev.id);
  const real = mine.mode === 'real';
  const title = counter?'다른 약속 제안하기':real?'트리 앞에서 만날까요?':'디지털 선물 교환';
  sheet(title,`
    ${switched?'<p class="sub">둘 중 한 명이 실물을 가져오지 않아 디지털 선물로 바꿨어요. 원래 실물은 선물함에 남아요.</p>':''}
    ${compare(mine,theirs)}
    <form class="form" id="proposal">
      ${real ? scheduleFields() :
      `<p class="hint">${icon('lock')}수락 후에도 비밀이에요. 각자 선물함에서 포장을 열어 보세요.</p>`}
      <button class="primary" type="submit">${icon('swap')}${counter?'새 약속 제안 보내기':'교환 제안 보내기'}</button>
    </form>`, 'proposal');
  if (real) setupSchedule(near,counter,theirs);
  $('#proposal').onsubmit = e => {
    e.preventDefault();
    if (!available(mine) || !available(theirs) || mine.mode!==theirs.mode || mine.band!==theirs.band || (near && !search)) {
      panel.close(); render(); return notice('지금은 교환할 수 없는 선물이에요.');
    }
    const proposal = {
      id:counter?.id || String(Date.now()), status:'pending', mine:mine.id, theirs:theirs.id,
      near, reply:counter ? !counter.reply : false,
      ...(real?readSchedule():{})
    };
    if (real && !meetingSlots(proposal).length) return notice('다른 시간대나 트리를 골라 주세요.');
    if (counter) {
      delete counter.time;
      Object.assign(counter,proposal);
    } else demo.offers.unshift(proposal);
    save();
    render();
    action.offer(proposal.id);
  };
}
action.propose = () => proposalForm(myItem(),otherItem());
action.alternate = id => {
  const theirGift = itemById(id);
  const alt = peerList('digital').find(g=>g.peer === theirGift.peer);
  const mine = mineList('digital').find(g=>g.band === alt?.band);
  if (!alt || !mine) return notice('지금은 교환 가능한 디지털 선물이 없어요.');
  proposalForm(mine,alt);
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
    ${real?meetingSummary(o)+pickTime:'<p class="hint">'+icon('lock')+'수락하면 각자의 선물함에 포장된 선물이 도착해요.</p>'}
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
  if (!available(mine) || !available(theirs) || mine.mode !== theirs.mode || mine.band !== theirs.band || (o.near && !search)) {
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
  o.opened = [false,false];
  o.number = 27;
  while (demo.offers.some(other=>other !== o && other.number===o.number)) o.number++;
  demo.offers = demo.offers.filter(other=>!pending(other) || (other.mine !== o.mine && other.theirs !== o.theirs));
  if (search && (o.near || itemById(search.mine).mode !== mine.mode || !available(itemById(search.mine)))) endSearch();
  save();
  panel.close();
  mode = mine.mode;
  mapView?.destroy();
  mapView = null;
  screenRoot.className = 'exchange';
  renderExchange(mine,theirs);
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
const stateText = o => ({pending:o.reply?'받은 제안':'보낸 제안',agreed:o.received?.some(Boolean)?'상대 확인 대기':realDeal(o)?'약속 확정':o.opened?.[0]?'개봉 완료':'미개봉',
  done:'교환 완료',issue:'문제 확인 중',cancel:'취소 동의 대기'})[o.status];
function receipt(o,side=0,success=false) {
  const id=o.id;
  const name=peerOf(o).name;
  const product=catalog.opened(o,side);
  const received=itemById(side?o.mine:o.theirs);
  const physical = catalog.physical(received);
  const other=side?myName():name;
  const personalKey=id+'-'+side;
  const real=realDeal(o);
  const delivered=o.delivery[side];
  const heading=success?'선물 교환이 확정됐어요!':o.status==='done'?'교환을 완료했어요':real?'트리 약속 카드':'디지털 교환함';
  let controls='';
  if (o.status==='agreed') {
    if (!real) {
      if (!product) controls += btn('unwrap',icon('gift')+'포장 열기',personalKey);
      else if (!delivered) controls += btn('delivery','배송지 입력하기',personalKey);
      else controls += '<p class="hint">'+icon('check')+'배송지 입력 완료 · 선물이 도착하면 수령을 확인해 주세요.</p>';
    }
    if (o.received[side]) {
      controls += '<p class="hint">'+icon('clock')+'상대 확인 대기 · 두 사람 모두 받아야 완료돼요.</p>';
    } else if (real || delivered) {
      controls += btn('confirm',icon('check')+(real?'선물 받았어요':'수령 완료'),personalKey);
    }
    controls += `<div class="text-links">${real && !o.received.some(Boolean)?btn('cancelAsk','약속 취소 요청',personalKey,'text-action'):''}
      ${btn('problem','수령 문제 신고',id,'text-action')}</div>`;
  } else if (o.status==='cancel') {
    controls += `<p class="hint">두 사람이 동의하면 선물을 다시 교환할 수 있어요.</p>
      ${o.requester===side?btn('keep','취소 요청 철회',id,'secondary'):btn('cancelYes','취소에 동의하기',id)+btn('keep','기존 약속 유지',id,'secondary')}`;
  } else if(o.status==='issue') {
    controls = '<p class="hint">문제 확인 중 · '+escapeText(o.reason)+'</p>';
  } else controls='<p class="hint">'+icon('check')+'두 분 모두 선물을 받았어요. 메리 크리스마스!</p>';
  sheet(heading,`
    <div class="roles" role="group" aria-label="시연 계정">${[myName()+' (나)',name+' (상대)'].map((label,i)=>
      btn('role',avatar(i?peerOf(o).avatar:0)+label,id+'-'+i,'',`aria-pressed="${side===i}"`)).join('')}</div>
    ${real?`<div class="summary-row">${thumbnail(physical)}
       <div class="row-txt"><strong>${escapeText(physical.title)}</strong>
       <small>${other}님의 선물 · ${received.band}</small></div></div>`:
       `<div class="product unwrap-card ${product?'opened':''}">
        ${product?thumbnail(product,true):wrappedIcon(!side)}
        <strong>${product?escapeText(product.title):received.band+' 비밀 선물'}</strong>
        <small>${other}님이 보낸 선물</small></div>`}
    ${real ? meetingSummary(o)+`<div class="ornament">${glove}<div><b>빨간 장갑 ${o.number}</b><small>만나면 서로 같은 표시인지 확인해 주세요.</small></div></div>`:''}
    ${controls}`);
}
function forSide(key,fn) {
  const [id,side] = key.split('-');
  const o = offerById(id);
  if (o) fn(o, Number(side));
}
action.role = key => forSide(key,receipt);
action.unwrap = key => forSide(key,async (o,side) => {
  const wrapper=$('.unwrap-card .wrapped-icon');
  if(!wrapper || o.status!=='agreed' || realDeal(o) || o.opened[side]) return;
  $('#panel [data-do="unwrap"]').disabled=true;
  await window.SantaFX.unwrap(wrapper,demo.sound);
  if (!panel.open || !wrapper.isConnected) return;
  o.opened[side]=true;
  save();
  receipt(o,side);
});
action.delivery = key => forSide(key,(o,side) => {
  const product=catalog.opened(o,side);
  if (!product || o.status!=='agreed') return;
  sheet('디지털 선물 수령',`
    <p class="sub">시연용 수령 페이지예요. 실제 주소는 입력하지 않아요.</p>
    <div class="summary-row">${thumbnail(product)}<strong>${escapeText(product.title)}</strong></div>
    <label class="field">예시 배송지<select id="address"><option>서울 마포구 눈꽃로 12, 101호</option><option>서울 마포구 산타로 24, 202호</option></select></label>
    ${o.delivery[side]?'<p class="hint">이미 배송지 입력을 마쳤어요.</p>':btn('delivered','배송지 입력 완료',key)}
    ${btn('role','교환함으로 돌아가기',key,'secondary')}`);
  if (o.delivery[side]) $('#address').disabled = true;
});
action.delivered = key => forSide(key,(o,side) => { if(catalog.opened(o,side) && o.status==="agreed"){ o.delivery[side]=true; save(); receipt(o,side); } });
action.confirm = key => forSide(key,(o,side) => {
  if (o.status!=='agreed' || (!realDeal(o) && !o.delivery[side])) return;
  o.received[side]=true;
  if(o.received.every(Boolean)) { o.status='done'; window.SantaFX.chime(demo.sound); }
  save(); updateTools(); receipt(o,side);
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
action.inbox = () => go('inbox');
function offerRow(o) {
  const g = itemById(o.theirs);
  const gift = catalog.physical(g);
  const info = modes[g.mode]+' · '+stateText(o);
  return gift ? row(gift,'offer',peerOf(o).name+' · '+info,o.id)
    : secretRow(g,'offer',g.band+' · '+info,o.id);
}
function renderInbox() {
  screenRoot.className = 'locker';
  screenRoot.innerHTML = `<div class="sheet">
    <h1>내 선물함</h1>
    ${btn('profile',avatar(0)+'<span class="row-txt"><strong>'+myName()+ageTag(publicSelf())+'</strong><small>'+(myTags.join(' · ')||'공개 관심사 없음')+'</small></span>프로필 수정'+icon('right'),'','row profile-link')}
    <h3>교환 내역</h3>
    ${demo.offers.length?`<div class="rows">${demo.offers.map(offerRow).join('')}</div>`:
    '<p class="sub">아직 교환한 선물이 없어요. 제안과 약속을 여기서 확인할 수 있어요.</p>'}
    <div class="locker-top"><h3>준비한 선물</h3>${btn('register',icon('plus')+'선물 등록','','text-action')}</div>
    ${modeSwitch()}
    <div class="rows">${mineList().map(g=>ownRow(g,g.id===selected().mine)).join('') || '<p class="sub">준비한 선물이 없어요.</p>'}</div>
    ${demo.drafts.some(d=>d.mode===mode)?'<h3>임시 저장</h3><div class="rows">'+demo.drafts.filter(d=>d.mode===mode).map(d=>row(d,'register','준비 중 · 이어서 등록하기')).join('')+'</div>':''}
    ${btn('reset','시연 기록 초기화','','text-action')}</div>`;
}
action.reset = () => sheet('처음부터 다시 해볼까요?',`
  <p class="sub">이 브라우저의 프로필, 교환 내역, 직접 담은 선물과 차단 목록이 지워져요.</p>
  ${btn('resetYes','초기화하기')}${btn('close','취소','','secondary')}`);
action.resetYes = () => {
  demo.offers=[]; demo.custom=[]; demo.blocked=[]; demo.drafts=[]; delete demo.profile;
  myTags.length = 0;
  selection.real={}; selection.digital={};
  search=null;
  mode='real';
  save(); go('map');
};
