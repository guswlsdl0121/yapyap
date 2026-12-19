'use strict';

// The standalone file keeps its offline demo. The web app uses the guest cookie.
if (location.protocol !== 'file:') window.SantaLive = (() => {
  const esc=escapeText;
  const pathFor=name=>'spot/'+encodeURIComponent(name);
  const messages={400:'입력값과 방문 시간을 확인해 주세요.',401:'사용자 정보를 다시 확인해 주세요.',
    403:'트리 100m 안에서 도착을 다시 확인해 주세요.',404:'대상을 찾지 못했어요.',
    409:'이미 처리됐거나 진행 중인 교환이 있어요.'};
  let auth, profileKey, events, revision, generation=0, refreshLater=false;
  let gifts=[],drafts=[],deals=[],received=[],alerts=[],digitalGifts=[],greeted=false;
  const seenAlerts=new Set();
  const koreanDate = value=>new Date(value).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  const localInput = value=>new Date(+new Date(value)+32400000).toISOString().slice(0,16);
  const stamp = value=>value+':00+09:00';
  const today = ()=>localInput(Date.now()).slice(0,10);
  const clock = minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  // An empty required time blocks submit silently on iOS. Start with the next 10-minute slot after 15 minutes.
  function defaultVisit() {
    const [date,time]=localInput(Date.now()+15*60000).split('T');
    const [h,m]=time.split(':').map(Number);
    const start=Math.ceil((h*60+m)/10)*10;
    if (date!==today() || start>22*60+50) return {day:localInput(Date.now()+86400000).slice(0,10),start:'10:00',end:'11:00'};
    return {day:date,start:clock(start),end:clock(Math.min(start+60,23*60+59))};
  }
  const label = {pending:'제안 대기',agreed:'교환 확정',cancel:'취소 동의 대기',issue:'문제 확인 중',
    done:'교환 완료',cancelled:'취소됨',expired:'종료',withdrawn:'철회됨',rejected:'거절됨'};
  async function request(path,method='GET',body) {
    const init={method,cache:'no-store',signal:AbortSignal.timeout(12000)};
    if (method!=='GET') {
      init.headers={'Content-Type':'application/json'};
      init.body=JSON.stringify(body||{});
    }
    const res=await fetch('/api/'+path,init);
    if (!res.ok) throw Object.assign(new Error(messages[res.status]||'연결을 확인하고 다시 시도해 주세요.'),{status:res.status});
    return res.json();
  }
  function sync(profile=demo.profile) {
    if (!profile) return Promise.resolve();
    const {name,tags,age,gender,shareAge}=profile;
    const data={name,tags,age,gender,shareAge};
    const key=JSON.stringify(data);
    if (auth && profileKey===key) return auth;
    profileKey=key;
    // Upgrade a pre-existing /api/tree-gifts cookie before the first API request.
    const pending=auth ? auth.then(()=>request('users/me','PATCH',data)) :
      request('tree-gifts').then(()=>request('users','POST',data));
    auth=pending;
    pending.catch(error=>{ if (auth===pending) auth=null; notice(error.message); });
    return pending;
  }
  // GET cache keyed by path. Per-user lists stay fresh (0ms) and only share an in-flight request.
  const staleTimes={'trees/counts':30000,'gifts/digital':10000};
  const queries=new Map();
  let queryEpoch=0;
  function cachedGet(key) {
    const hit=queries.get(key);
    if (hit?.pending) return hit.pending;
    if (hit && Date.now()-hit.at<(staleTimes[key]||0)) return Promise.resolve(hit.data);
    const epoch=queryEpoch;
    const pending=request(key).then(data=>{
      if (epoch===queryEpoch) queries.set(key,{at:Date.now(),data});
      return data;
    },error=>{ if (queries.get(key)?.pending===pending) queries.delete(key); throw error; });
    queries.set(key,{pending});
    return pending;
  }
  // Any write may change any list, so a write drops every cached answer.
  function invalidateQueries() { queryEpoch++; queries.clear(); }
  async function api(path,method,body) {
    await sync();
    if (!method || method==='GET') return cachedGet(path);
    try { return await request(path,method,body); }
    finally { invalidateQueries(); }
  }
  function formSubmit(id,handler) {
    const form=$(id);
    form.onsubmit=async e=>{
      e.preventDefault();
      const button=e.submitter;
      if (form.dataset.busy) return;
      form.dataset.busy='yes';
      if(button) button.disabled=true;
      try { await handler(Object.fromEntries(new FormData(form)),button?.value); }
      catch(error){ notice(error.message); }
      finally { delete form.dataset.busy; if(button) button.disabled=false; }
    };
  }
  function rowButton(event,id,title,sub) {
    return btn(event,'<span class="row-txt"><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></span>'+icon('right'),id,'row');
  }
  function section(title,rows) {
    return rows.length?'<section><h3>'+title+'</h3><div class="rows">'+rows.join('')+'</div></section>':'';
  }
  function showFailure(error) {
    screenRoot.innerHTML='<div class="empty-state"><p>'+esc(error.message)+'</p>'+btn('retryLive','다시 시도')+'</div>';
  }
  action.retryLive=()=>render();
  function listen(spot) {
    events?.close();
    if (!window.EventSource || document.hidden) return;
    revision=null;
    const channel=events=new EventSource('/api/events'+(spot?'?spot='+encodeURIComponent(spot.name):''));
    channel.onmessage=async e=>{
      if (events!==channel) return;
      const initial=!revision;
      revision=e.lastEventId;
      try {
        const {notifications}=await api('notifications');
        if (events!==channel) return;
        const fresh=notifications.filter(n=>!n.readAt && !seenAlerts.has(n.id));
        const first=!seenAlerts.size && !greeted;
        notifications.forEach(n=>seenAlerts.add(n.id));
        alerts=notifications;
        $('.inbox i').hidden=!alerts.some(n=>!n.readAt);
        const shown=$('#meet-code')?.dataset.id;
        if (shown && fresh.some(n=>n.exchangeId===shown && n.kind==='confirm')) {
          await action.liveDeal(shown);
          return notice('만남을 확인했어요. 선물을 열어 보세요.');
        }
        if (fresh.length && (!initial || first)) notice(fresh.length>1?'새 교환 소식 '+fresh.length+'개 · 내 선물에서 확인해 주세요.':
          (eventLabels[fresh[0].kind]||'교환 소식')+' 알림이 왔어요 · 내 선물에서 확인해 주세요.');
        greeted=true;
        if (initial) return;
        if (panel.open || screenRoot.classList.contains('placing')) { refreshLater=true; return; }
        refreshContent(spot);
      } catch { /* The next event or a fresh page load retries. */ }
    };
  }
  function refreshContent(spot) {
    if (spot && currentTree()===spot.index) reloadSpot(spot);
    else if (location.hash==='#inbox') inbox();
    else if (location.hash==='#exchange') digital();
  }
  panel.addEventListener('close',()=>{
    if (!panel.open && refreshLater) {
      refreshLater=false;
      if (location.hash!=='#inbox' && !screenRoot.classList.contains('placing')) refreshContent(activeSpot);
    }
  });
  function route() {
    generation++;
    const page=generation;
    refreshLater=false;
    events?.close();
    stopWatch();
    if (!demo.profile) return;
    sync().then(()=>{
      if (page!==generation) return;
      if (!onSpot() && currentTree()===null) listen(null);
      if (onMap()) startWatch(null);
    }).catch(()=>{});
  }
  function watchTree(spot) {
    if (document.hidden) return;
    listen(spot);
    startWatch(spot.name);
  }
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) { stopWatch(); events?.close(); }
    else if (demo.profile) {
      const spot=activeSpot?.index===currentTree()?activeSpot:null;
      if (spot) watchTree(spot);
      else { listen(null); if (onMap()) startWatch(null); }
      if (!panel.open && !screenRoot.classList.contains('placing')) refreshContent(spot);
    }
  });

  // Only the nearest venue or the currently selected tree can prompt. Never persist GPS.
  let watcher, monitor, pendingFix, query=0, searchResult, decision, candidate, activeName, lastCheck=0, lastFix;
  let locationMessage='현재 위치를 확인하고 있어요.';
  const dismissed=new Set();
  function stopWatch() {
    if (watcher!=null) navigator.geolocation?.clearWatch(watcher);
    watcher=null; query++; clearInterval(monitor); clearTimeout(pendingFix);
    candidate=null; searchResult=null; lastCheck=0; lastFix=null;
  }
  function positionData(pos) {
    return {lat:pos.coords.latitude,lng:pos.coords.longitude,accuracy:pos.coords.accuracy};
  }
  function locateNow() {
    if (lastFix && Date.now()-lastFix.timestamp<5000) return Promise.resolve(positionData(lastFix));
    return new Promise((resolve,reject)=>{
      if (!navigator.geolocation) return reject(new Error('이 기기에서 위치를 확인할 수 없어요.'));
      navigator.geolocation.getCurrentPosition(p=>resolve(positionData(p)),
        ()=>reject(new Error('위치 권한을 허용하고 다시 시도해 주세요.')),
        {enableHighAccuracy:true,maximumAge:5000,timeout:10000});
    });
  }
  function canApply(name) {
    return candidate?.spot===name && decision?.spot===name && Date.parse(decision.expiresAt)>Date.now()
      && Date.now()-lastCheck<45000;
  }
  function refreshGate() {
    const gate=$('#apply-gate');
    if (!gate) return;
    const allowed=canApply(activeSpot.name);
    gate.querySelector('.primary').disabled=!allowed;
    gate.querySelector('.hint').textContent=allowed?'트리 도착 확인 완료 · 교환을 신청할 수 있어요.':locationMessage;
    gate.querySelector('.text-action').hidden=allowed;
  }
  function applyControls(g) {
    return '<div id="apply-gate" class="live-stack"><p class="hint" role="status"></p>'+
      btn('liveApply',icon('swap')+'선물 교환 신청',g.id,'primary','disabled')+
      btn('checkTree','위치 다시 확인 · 도착 동의',g.id,'text-action')+'</div>'+
      btn('peerActions','프로필 보기 · 신고 및 차단',g.owner.id,'text-action');
  }
  function revoke(message) {
    if (decision) api('nearby/leave','POST').catch(()=>{});
    decision=null; candidate=null; locationMessage=message;
    if ($('#arrival-prompt')) panel.close();
    refreshGate();
  }
  function promptArrival(name,backId='') {
    if (candidate?.spot!==name) return;
    dismissed.add(name);
    sheet('트리 도착 안내','<div class="arrival" id="arrival-prompt">'+icon('tree')+
      '<h3>'+esc(name)+' 근처에 오셨습니다.</h3><p>선물 교환을 진행하시겠어요?</p></div>'+
      '<p class="sub">이 트리에서만 신청할 수 있어요. 100m 밖으로 이동하거나 10분이 지나면 다시 확인해요.</p>'+
      btn('approveArrival','진행할게요')+btn('skipArrival','구경만 할게요','','secondary'),'arrival-panel');
    action.skipArrival=()=>backId?showSpotGift(backId):panel.close();
    action.approveArrival=async()=>{
      const point=await locateNow();
      if (candidate?.spot!==name || !$('#arrival-prompt')) return;
      const permit=await api('nearby/arrive','POST',{...point,spot:name,consent:true});
      if (!$('#arrival-prompt') || candidate?.spot!==name) return;
      decision=permit;
      lastCheck=Date.now();
      if (backId) return showSpotGift(backId);
      if (onMap()) go(pathFor(name));
      else { panel.close(); notice('도착을 확인했어요. 선물을 골라 주세요.'); }
    };
  }
  async function checkPoint(point,manual=false) {
    const requestId=++query;
    const result=await api('nearby/trees','POST',{...point,spot:activeName||undefined});
    if (query!==requestId) return;
    lastCheck=Date.now();
    searchResult=result;
    const nearest=activeName?result.selected:result.trees[0];
    if (!nearest) return revoke('위치를 확인할 수 없는 트리예요.');
    const dock=$('.google-view .location-dock p');
    if (dock) dock.textContent=nearest.spot+' · '+nearest.meters.toLocaleString()+'m';
    if (!nearest.eligible) {
      dismissed.delete(nearest.spot);
      revoke(point.accuracy>100?'GPS 오차가 커요. 위치를 다시 확인해 주세요.':
        '현재 '+nearest.meters.toLocaleString()+'m · 트리 100m 안에서 신청할 수 있어요.');
      return;
    }
    if (decision && decision.spot!==nearest.spot) revoke('선택한 트리에 도착했는지 확인해 주세요.');
    candidate=nearest;
    locationMessage='트리 근처에 있어요. 도착에 동의하면 신청할 수 있어요.';
    refreshGate();
    const card=$('#apply-gate [data-do=liveApply]');
    if (!manual && (!panel.open || card) && !dismissed.has(nearest.spot) && !canApply(nearest.spot)
        && !screenRoot.classList.contains('placing')) promptArrival(nearest.spot,card?.dataset.value);
  }
  function startWatch(name) {
    stopWatch(); activeName=name;
    locationMessage='현재 위치를 확인하고 있어요.';
    if (!navigator.geolocation) return revoke('위치 기능을 사용할 수 없어요.');
    const page=generation;
    const failed=()=>{
      if(page!==generation || document.hidden) return;
      query++; revoke('위치 권한을 허용한 뒤 다시 확인해 주세요.');
    };
    let last=0;
    watcher=navigator.geolocation.watchPosition(pos=>{
      if(page!==generation || document.hidden) return;
      lastFix=pos;
      clearTimeout(pendingFix);
      pendingFix=setTimeout(()=>{
        last=Date.now();
        checkPoint(positionData(pos)).catch(failed);
      },Math.max(0,1000-(Date.now()-last)));
    },failed,{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
    monitor=setInterval(()=>{
      if (Date.now()-lastCheck>=45000 && candidate) revoke('위치를 다시 확인해 주세요.');
      if (lastCheck && Date.now()-lastCheck>=25000) locateNow().then(p=>checkPoint(p)).catch(failed);
      refreshGate();
    },5000);
  }
  action.checkTree=async id=>{
    await checkPoint(await locateNow(),true);
    if (candidate && candidate.spot===activeSpot?.name) promptArrival(candidate.spot,id);
    else notice(locationMessage);
  };
  action.findTrees=async()=>{
    await checkPoint(await locateNow(),true);
    const data=searchResult;
    if (!data) return;
    sheet('가까운 트리','<p class="sub">가까운 순 · '+data.radius.toLocaleString()+'m 안의 트리예요. 100m 안에서 교환을 신청할 수 있어요.</p>'+
      '<div class="rows">'+data.trees.map((t,i)=>rowButton('nearTree',i,t.spot,t.meters.toLocaleString()+'m'+(t.eligible?' · 도착 가능':''))).join('')+'</div>');
    action.nearTree=i=>{dismissed.delete(data.trees[i].spot); go(pathFor(data.trees[i].spot));};
  };

  let venues;
  async function getVenues() {
    if (!venues) venues=(await request('live-map')).spots;
    return venues;
  }
  async function locations() {
    const [list,{counts}]=await Promise.all([getVenues(),api('trees/counts')]);
    sheet('교환 장소 고르기','<input type="search" id="tree-search" placeholder="명소 이름 또는 주소" aria-label="트리 명소 검색"><div class="rows location-list"></div>'+btn('moreLive','장소 더 보기','','secondary','id="more-trees"'));
    const input=$('#tree-search');
    let n=20;
    function show() {
      const term=input.value.replace(/\s/g,'').toLowerCase();
      const filtered=list.map((p,i)=>({...p,i})).filter(p=>(p.name+(p.address||'')).replace(/\s/g,'').toLowerCase().includes(term));
      $('.location-list').innerHTML=filtered.slice(0,n).map(p=>rowButton('venue',p.i,p.name,(p.address||'트리 명소')+' · 선물 '+(counts[p.name]||0)+'개')).join('')||'일치하는 명소가 없어요.';
      $('#more-trees').hidden=n>=filtered.length;
    }
    action.venue=i=>go(pathFor(list[i].name));
    action.moreLive=()=>{ n+=20; show(); };
    input.oninput=()=>{n=20;show();};
    show();
  }
  async function chooseGift(tree) {
    const {gifts:mine}=await api('gifts/me');
    if (tree!==activeSpot || currentTree()!==tree.index) return;
    const choices=mine.filter(g=>g.mode==='real' && g.unplaced);
    sheet('내가 준비한 선물',choices.length ?
      '<p class="sub">'+esc(tree.name)+'에 놓을 선물을 고르세요.</p><div class="rows">'+
      choices.map(g=>rowButton('placePrepared',g.id,g.title,priceBands[g.band])).join('')+'</div>' :
      '<p class="sub">아직 배치하지 않은 대면 선물이 없어요.</p>'+btn('inbox','내 선물로 이동'));
    action.placePrepared=id=>register(null,tree.name,choices.find(g=>g.id===id),true);
  }
  async function register(draftId,atSpot,edit,visitOnly=false) {
    const draft=drafts.find(d=>d.id===draftId);
    const src=edit||draft||{};
    const method=atSpot?'real':src.mode||mode;
    const list=atSpot?[{name:atSpot}]:visitOnly?await getVenues():[];
    const selectedSpot=atSpot||src.spot;
    const start=src.start||src.starts?.slice(0,5), end=src.end||src.ends?.slice(0,5);
    const fallback=start&&end?{}:defaultVisit();
    const day=src.day||src.visit_day||fallback.day||today();
    const req=crypto.randomUUID();
    const title=edit?(atSpot?'방문 시간 선택':visitOnly?'방문 시간과 트리 변경':'선물 수정'):'선물 등록';
    sheet(title,`<form id="live-gift" class="form">
      <fieldset class="gift-method" ${atSpot||edit?'hidden':''}><legend>교환 방식</legend>
        ${Object.entries(modes).map(([key,label])=>`<label><input class="sr" type="radio" name="method" value="${key}" ${method===key?'checked':''}><span>${label}</span></label>`).join('')}
      </fieldset>
      <fieldset class="art-select" ${visitOnly?'hidden':''}><legend>선물 종류</legend>
        ${giftKinds.map((k,i)=>`<label><input class="sr" name="kind" type="radio" value="${i}" ${i===(src.kind??0)?'checked':''} aria-label="${k}">${thumbnail({image:i})}<span>${k}</span></label>`).join('')}
      </fieldset>
      <label ${visitOnly?'hidden':''}>상품명<input name="title" value="${esc(src.title||'')}" maxlength="20" required></label>
      <label ${visitOnly?'hidden':''}>가격 (원)<input name="amount" type="number" inputmode="numeric" min="1" max="9999999" value="${src.amount||''}" required></label>
      <fieldset id="live-visit" class="live-stack">
        <label>놓을 트리<select name="spot" required ${atSpot?'disabled':''}><option value="">트리를 골라 주세요</option>
          ${list.map(v=>`<option ${v.name===selectedSpot?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
        <label>방문 날짜 (한국 시간)<input type="date" name="day" min="${today()}" max="${localInput(Date.now()+30*86400000).slice(0,10)}" value="${day}" required></label>
        <div class="live-times"><label>시작<input name="start" type="time" value="${start||fallback.start}" required></label>
        <label>종료<input name="end" type="time" value="${end||fallback.end}" required></label></div>
      </fieldset>
      <p class="hint">상대에게는 공개 프로필과 가격대, 대면 방문 일정만 보여요. 상품명과 정확한 가격은 비공개예요.</p>
      <button class="primary" type="submit">${atSpot?'포장과 위치 고르기':edit?'저장하기':'선물 등록하기'}</button>
      ${!edit?'<button class="text-action" value="draft" formnovalidate>임시 저장</button>':''}
    </form>`);
    $('#live-visit').hidden=$('#live-visit').disabled=!visitOnly;
    formSubmit('#live-gift',async(data,submit)=>{
      const product={kind:Number(data.kind),title:data.title.trim()||undefined,amount:Number(data.amount)||undefined};
      const visit=visitOnly?{spot:atSpot||data.spot||undefined,day:data.day,start:data.start||undefined,end:data.end||undefined}:{};
      if (submit==='draft') {
        await api('gifts/drafts','POST',{...product,...visit,id:draft?.id,mode:data.method});
        action.inbox(); notice('임시 저장했어요.'); return;
      }
      if (visit.start && (visit.start>=visit.end || Date.parse(stamp(visit.day+'T'+visit.start))<=Date.now()))
        return notice('현재 이후의 시작 시간과 더 늦은 종료 시간을 선택해 주세요.');
      if (atSpot) {
        if (activeSpot?.name!==atSpot || currentTree()!==activeSpot.index) return staleSelection();
        panel.close();
        renderTree(activeSpot.index,'tree',{gift:{...edit,peer:null,band:priceBands[edit.band]},visit});
        return;
      }
      const result=edit?await api('gifts/'+edit.id+(visitOnly?'/visit':''),'PATCH',visitOnly?visit:product):
        await api('gifts','POST',{...product,...visit,mode:data.method,requestId:req,draftId:draft?.id});
      if (visitOnly) go(pathFor(result.gift.spot));
      else action.inbox();
      notice('선물을 저장했어요.');
    });
  }
  async function digital() {
    const page=generation;
    try {
      const data=await api('gifts/digital');
      if (generation!==page) return;
      digitalGifts=data.gifts.map(g=>({...g,peer:g.id,band:priceBands[g.band],
        person:{name:esc(g.name),avatar:1,tags:g.tags.map(esc),ageBand:esc(g.owner.age||'')}}))
        .sort((a,b)=>matchWith(b.person).score-matchWith(a.person).score);
      renderDigital();
    } catch(error) { if(page===generation) showFailure(error); }
  }
  function otherGift(e) { return e.offered.mine?e.requested:e.offered; }
  const state=e=>e.myTurn?'받은 제안':e.status==='pending'?'보낸 제안':label[e.status];
  let inboxVersion=0;
  async function inbox() {
    const version=++inboxVersion;
    screenRoot.className='locker';
    try {
      const [own,unfinished,history,offers,notifications]=await Promise.all(
        ['gifts/me','gifts/drafts','gifts/received','exchanges','notifications'].map(path=>api(path)));
      if (location.hash!=='#inbox'||version!==inboxVersion) return;
      gifts=own.gifts; drafts=unfinished.drafts; received=history.gifts; deals=offers.exchanges; alerts=notifications.notifications;
      const unread=alerts.filter(n=>!n.readAt).length;
      $('.inbox i').hidden=!unread;
      const tab=(key,title,n)=>btn('giftTab',title+' <span>'+n+'</span>',key,'','aria-pressed="'+(giftTab===key)+'"');
      const active=deals.filter(e=>['pending','agreed','cancel','issue'].includes(e.status));
      screenRoot.innerHTML=`<div class="sheet">
        <div class="locker-top"><h1>내 선물</h1>${btn('register',icon('plus')+'선물 등록')}</div>
        ${btn('profile','<span class="pass-info"><span class="pass-label">산타 프로필</span><strong>'+myName()+ageTag(publicSelf())+'</strong><small>'+(myTags.map(tag=>'<span>#'+esc(tag)+'</span>').join(' ')||'공개 관심사 없음')+'</small></span><span class="pass-edit">프로필 수정'+icon('right')+'</span><span class="wreath" aria-hidden="true"></span>','','santa-pass')}
        <div class="live-tools">${btn('liveAlerts','알림 '+unread+'개','','secondary')}${btn('allDeals','교환 기록','','secondary')}</div>
        ${section('진행 중인 교환',active.map(e=>rowButton('liveDeal',e.id,state(e)+' · '+otherGift(e).name+'님',e.spot||'비대면 교환')))}
        <div class="gift-tabs">${tab('prepared','준비한 선물',gifts.length)}${tab('received','받은 선물',received.length)}</div>
        ${giftTab==='received'?section('받은 선물',received.map(g=>rowButton('liveDeal',g.exchangeId,g.title,g.owner.name+' · '+koreanDate(g.receivedAt))))||'<p class="hint">아직 받은 선물이 없어요.</p>':
        section('임시 저장',drafts.map(g=>rowButton('draftActions',g.id,g.title||'작성 중',modes[g.mode])))+
        (section('내 선물 목록',gifts.map(g=>rowButton('manageGift',g.id,g.title+' · '+won(g.amount),
          g.unplaced?'배치 전':(g.spot||'비대면')+(g.available?'':' · 교환 불가'))))||'<p class="hint">선물을 등록해 교환을 시작해 보세요.</p>')}
        ${btn('leaveAccount','게스트 계정 탈퇴','','text-action')}</div>`;
    } catch(error) { if (location.hash==='#inbox' && version===inboxVersion) showFailure(error); }
  }
  action.manageGift=id=>{
    const g=gifts.find(x=>x.id===id);
    sheet('내 선물','<h3>'+esc(g.title)+' · '+won(g.amount)+'</h3>'+
      (g.mode==='real'?g.unplaced?'<p class="sub">배치 전</p>'+btn('pickLiveTree','지도에서 트리 고르기'):'<p class="sub">'+esc(g.spot)+' · '+g.day+' '+g.start+'~'+g.end+'</p>'+
        btn('viewLiveTree','트리 보기',id)+btn('recallGift','트리에서 회수',id,'secondary')+
        btn('editVisit','방문 일정 변경',id,'secondary'):btn('browseDigital','비대면 교환 보기'))+
      btn('editLiveGift','선물 수정',id,'secondary')+btn('removeGift','선물 삭제',id,'text-action'));
  };
  action.pickLiveTree=()=>go('map');
  action.viewLiveTree=id=>go(pathFor(gifts.find(g=>g.id===id).spot));
  action.browseDigital=()=>go('exchange');
  action.editLiveGift=id=>register(null,null,gifts.find(g=>g.id===id));
  action.editVisit=id=>register(null,null,gifts.find(g=>g.id===id),true);
  action.draftActions=id=>sheet('임시 저장한 선물',btn('register','이어서 작성',id)+btn('removeDraft','삭제',id,'text-action'));
  function askDelete(path,title,description) {
    sheet(title,'<p class="sub">'+description+'</p>'+btn('doDelete','확인')+btn('close','취소','','secondary'));
    action.doDelete=async()=>{
      await api(path,'DELETE');
      if(path==='users/me') {
        stopWatch(); events?.close();
        localStorage.removeItem(storageKey);
        history.replaceState(null,'','/');
        location.reload();
        return;
      }
      panel.close(); notice('처리했어요.');
    };
  }
  action.removeGift=id=>askDelete('gifts/'+id,'선물 삭제','진행 중인 교환이 있으면 삭제할 수 없어요. 완료된 거래 기록은 보존돼요.');
  action.removeDraft=id=>askDelete('gifts/drafts/'+id,'임시 저장 삭제','삭제하면 복구할 수 없어요.');
  action.recallGift=id=>askDelete('gifts/'+id+'/placement','트리에서 회수','선물은 내 선물 목록에 남아요.');
  action.leaveAccount=()=>askDelete('users/me','계정 탈퇴','진행 중인 거래가 있으면 탈퇴할 수 없어요. 프로필을 삭제하고 완료된 거래는 익명으로 보존해요.');

  const dealFor=id=>'exchanges/'+id;
  function timeFields(start,end) {
    return `<label>시작 (한국 시간)<input name="start" type="datetime-local" required value="${start}"></label>
      <label>종료<input name="end" type="datetime-local" required value="${end}"></label>`;
  }
  action.liveApply=async id=>{
    const digital=location.hash==='#exchange';
    const g=(digital?digitalGifts:activeSpot.gifts).find(g=>g.id===id);
    if (!g) return notice('선물을 다시 선택해 주세요.');
    if (!digital && !canApply(g.spot)) return notice('트리 도착을 다시 확인해 주세요.');
    const {gifts:mine}=await api('gifts/me');
    const choices=mine.filter(m=>m.available && m.mode===g.mode && priceBands[m.band]===g.band);
    if (!choices.length) {
      const ready=!digital && mine.some(m=>m.unplaced && priceBands[m.band]===g.band);
      sheet('교환할 내 선물','<p class="sub">'+g.band+'의 '+modes[g.mode]+' 선물이 필요해요.</p>'+
        (ready?btn('chooseTreeGift','트리에 선물 놓기'):btn('inbox','내 선물로 이동')));
      return;
    }
    const req=crypto.randomUUID();
    sheet('선물 교환 신청',`<form class="form" id="live-offer">
      <p class="sub">${g.person.name}님 · ${g.band}</p>
      <label>교환할 내 선물<select name="mine">${choices.map(m=>`<option value="${m.id}">${esc(m.title)}</option>`).join('')}</select></label>
      ${digital?'<p class="hint">수락 후 예시 배송지를 선택해 주세요.</p>':'<strong>'+esc(g.spot)+'</strong>'+timeFields(g.day+'T'+g.start,g.day+'T'+g.end)}
      <button class="primary">교환 제안 보내기</button></form>`);
    formSubmit('#live-offer',async data=>{
      const body={mine:data.mine,theirs:id,requestId:req};
      if (!digital) {
        if (!canApply(g.spot)) throw new Error('위치 확인 후 다시 신청해 주세요.');
        Object.assign(body,await locateNow(),{spot:g.spot,start:stamp(data.start),end:stamp(data.end)});
      }
      try {
        const result=await api('exchanges','POST',body);
        await action.liveDeal(result.exchange.id);
      } catch(error) {
        if(error.status===403) { revoke('도착을 다시 확인해 주세요.'); showSpotGift(id); }
        throw error;
      }
    });
  };
  async function mutateDeal(id,op,data) {
    await api(dealFor(id)+'/'+op,'POST',data);
    await action.liveDeal(id);
  }
  action.liveDeal=async id=>{
    const {exchange:e}=await api(dealFor(id));
    const other=otherGift(e), real=e.mode==='real';
    const product=e.receivedAt?(await api(dealFor(id)+'/reveal')).gift:null;
    const summary=`<div class="live-summary">
      <span>${esc(other.name)}님 · ${priceBands[other.band]}</span>
      <strong>${product?esc(product.title):'비밀 선물'}</strong>
      ${real?'<p>'+esc(e.spot)+'</p><p>'+ (e.meetingAt?koreanDate(e.meetingAt)+' · 약속 번호 '+e.number:koreanDate(e.start)+' ~ '+koreanDate(e.end))+'</p>':
        '<p>비대면 교환'+(e.deliveryRef!==null?' · '+esc(addresses[Number(e.deliveryRef)]||'예시 배송지'):'')+'</p>'}
      ${product?'<p>수령 확인 · '+koreanDate(product.receivedAt)+'</p>':''}</div>`;
    let controls='';
    if(e.status==='pending') {
      if(!e.myTurn) controls=btn('withdrawLive','신청 철회',id,'secondary');
      else {
        if(real) controls+=`<label class="field">만날 시간 (한국 시간)<input type="datetime-local" id="meet-at"
          min="${localInput(e.start)}" max="${localInput(e.end)}" value="${localInput(e.start)}" required></label>`;
        controls+=btn('acceptLive','교환 수락',id)+(real?btn('counterLive','다른 시간·장소 제안',id,'secondary'):'')+
          btn('rejectLive','거절',id,'text-action');
      }
    } else if(e.status==='agreed') {
      if (!product) controls+=real?'<p class="hint">만나서 한 사람이 코드를 보여 주고 상대가 입력하면 두 사람 모두 수령이 확인돼요.</p>'+
          btn('meetCode','만남 코드 보여 주기',id)+btn('meetEnter','상대 코드 입력하기',id,'secondary'):
        e.deliveryRef===null?btn('deliveryLive','예시 배송지 선택',id):btn('confirmLive','수령 확인하고 열기',id);
      else controls+='<p class="hint">상대방의 수령을 기다리고 있어요.</p>';
      if (!product && !e.otherReceived) controls+=btn('cancelLive','약속 취소 요청',id,'secondary');
    } else if(e.status==='cancel') {
      controls=e.cancelRequestedByMe?btn('withdrawCancel','취소 요청 철회',id):
        btn('approveCancel','취소에 동의하기',id)+btn('declineCancel','기존 약속 유지',id,'secondary');
    }
    sheet(state(e),summary+controls+btn('reportDeal','교환 문제 신고',id,'text-action')+
      btn('peerActions','상대 프로필 · 차단',other.owner.id,'text-action'));
  };
  action.acceptLive=id=>mutateDeal(id,'accept',$('#meet-at')?{meetingAt:stamp($('#meet-at').value)}:{});
  action.rejectLive=id=>mutateDeal(id,'reject');
  action.withdrawLive=id=>mutateDeal(id,'withdraw');
  action.confirmLive=id=>mutateDeal(id,'confirm');
  action.meetCode=async id=>{
    const {code,expiresAt}=await api(dealFor(id)+'/code','POST');
    sheet('만남 코드','<div class="meet-code" id="meet-code" data-id="'+id+'">'+esc(code)+'</div>'+
      '<p class="sub">상대가 이 코드를 입력하면 교환이 완료돼요. '+koreanDate(expiresAt)+'까지 5분 동안 쓸 수 있어요.</p>'+
      btn('meetCode','새 코드 만들기',id,'secondary')+btn('liveDeal','돌아가기',id,'text-action'));
  };
  action.meetEnter=id=>{
    sheet('상대 코드 입력',`<form class="form" id="meet-form">
      <label>상대 화면의 4자리 코드<input name="code" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required></label>
      <button class="primary">만남 확인하기</button></form>`+btn('liveDeal','돌아가기',id,'text-action'));
    formSubmit('#meet-form',async data=>{
      let result;
      try { result=await api(dealFor(id)+'/meet','POST',{code:data.code}); }
      catch(error) {
        if (error.status===409) throw new Error('코드가 만료됐거나 시도 횟수를 넘었어요. 상대에게 새 코드를 요청해 주세요.');
        throw error;
      }
      if (!result.ok) return notice('코드가 달라요. 남은 시도 '+result.left+'번');
      await action.liveDeal(id);
      notice('만남을 확인했어요. 선물을 열어 보세요.');
    });
  };
  action.cancelLive=id=>mutateDeal(id,'cancel',{decision:'request'});
  action.withdrawCancel=id=>mutateDeal(id,'cancel',{decision:'withdraw'});
  action.approveCancel=id=>mutateDeal(id,'cancel',{decision:'approve'});
  action.declineCancel=id=>mutateDeal(id,'cancel',{decision:'decline'});
  action.counterLive=async id=>{
    const [{exchange:e},list]=await Promise.all([api(dealFor(id)),getVenues()]);
    sheet('다른 약속 제안',`<form class="form" id="live-counter">
      <label>약속 장소<select name="spot">${list.map(v=>`<option ${v.name===e.spot?'selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
      ${timeFields(localInput(e.start),localInput(e.end))}
      <button class="primary">새 약속 제안 보내기</button></form>`);
    formSubmit('#live-counter',data=>mutateDeal(id,'counter',{spot:data.spot,start:stamp(data.start),end:stamp(data.end)}));
  };
  action.deliveryLive=id=>{
    sheet('예시 배송지 선택','<p class="sub">실제 주소는 수집하지 않아요.</p>'+
      addresses.map((a,i)=>btn('chooseDelivery',a,i,'secondary')).join(''));
    action.chooseDelivery=i=>mutateDeal(id,'delivery',{address:Number(i)});
  };
  action.allDeals=()=>sheet('교환 기록',section('전체 교환',deals.map(e=>rowButton('liveDeal',e.id,
    state(e)+' · '+otherGift(e).name,koreanDate(e.updatedAt))))||'<p>교환 기록이 없어요.</p>');
  const eventLabels={propose:'새 교환 신청',counter:'새 약속 제안',accept:'교환 확정',reject:'신청 거절',withdraw:'신청 철회',
    delivery:'배송지 선택',cancel:'취소 상태 변경',confirm:'수령 확인',issue:'문제 확인 중',expired:'교환 종료'};
  action.liveAlerts=()=>sheet('알림',section('교환 소식',alerts.map(n=>rowButton('readAlert',n.id,
    (n.readAt?'':'● ')+(eventLabels[n.kind]||'교환 소식'),koreanDate(n.createdAt))))||'<p>알림이 없어요.</p>');
  action.readAlert=async id=>{
    const n=alerts.find(x=>x.id===id);
    await api('notifications/'+id,'PATCH');
    if (n.exchangeId) await action.liveDeal(n.exchangeId); else panel.close();
  };
  function report(target) {
    sheet('문제 신고','<form class="form" id="live-report"><label>신고 사유<input name="reason" maxlength="500" required placeholder="개인정보는 입력하지 마세요"></label><button class="primary">신고 접수</button></form>');
    formSubmit('#live-report',async data=>{await api('reports','POST',{...target,reason:data.reason});panel.close();notice('신고를 접수했어요.');});
  }
  action.reportDeal=id=>report({exchangeId:id});
  action.reportPeer=id=>report({userId:id});
  action.peerActions=async id=>{
    const {user}=await api('users/'+id);
    sheet('공개 프로필','<h3>'+esc(user.name)+' '+esc(user.age||'')+'</h3>'+
      postcardTopics(user.tags.map(esc),interests(user))+btn('reportPeer','사용자 신고',id,'secondary')+
      btn('blockPeer','이 사용자를 차단',id,'text-action'));
  };
  action.blockPeer=id=>{
    sheet('사용자 차단','<p>서로의 선물이 보이지 않고 대기 중인 제안은 종료돼요.</p>'+btn('blockConfirm','차단하기',id));
  };
  action.blockConfirm=async id=>{await api('users/'+id+'/block','POST');panel.close();render();notice('사용자를 차단했어요.');};
  return {api,route,sync,watchTree,applyControls,refreshGate,locations,inbox,register,chooseGift,digital,
    get digitalGifts(){return digitalGifts;}};
})();
