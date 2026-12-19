'use strict';

let giftTab = 'prepared';
action.inbox = () => {
  giftTab = 'prepared';
  go('inbox');
};
action.giftTab = tab => {
  giftTab = tab;
  renderInbox();
};

function preparedRow(g) {
  const own = privateItem(g);
  const location = places[g.place]?.name;
  const status = location || (g.mode==='real' ? '대면 교환 · 배치 전' : '비대면 교환');
  return row(own,'prepared',escapeText(status)+' · '+won(own.amount));
}

function giftHistoryRow(o,product) {
  const g = itemById(o.theirs);
  const person = peerOf(o);
  if (!product) return btn('offer',sealedBox(g)+`<span class="row-txt">
    <strong>${person.name}님의 비밀 선물</strong><small>${g.band} · ${stateText(o)}</small></span>${icon('right')}`,o.id,'row');
  return btn('offer',thumbnail(product)+`<span class="row-txt">
    <strong>${escapeText(product.title)}</strong>
    <small>${person.name}님 · ${modes[g.mode]}</small>
    <small>${historyTime(o,0)}</small>
    <small>${historyPlace(o,0)}</small>
  </span>${icon('right')}`,o.id,'row received-row');
}

function renderInbox() {
  if (window.SantaLive) return SantaLive.inbox();
  const mine = [...mineList('real'),...mineList('digital')];
  const ready = mine.filter(g=>g.id.startsWith('gift-'));
  const samples = mine.filter(g=>!g.id.startsWith('gift-'));
  const received = [], ongoing = [];
  for (const offer of demo.offers) {
    const product = catalog.received(offer,0);
    if (product) received.push(giftHistoryRow(offer,product));
    else ongoing.push(giftHistoryRow(offer,null));
  }
  const tab = (key,label,n) => btn('giftTab',`${label} <span>${n}</span>`,key,'',`aria-pressed="${giftTab===key}"`);
  screenRoot.className = 'locker';
  screenRoot.innerHTML = `<div class="sheet">
    <div class="locker-top"><h1>내 선물</h1>${btn('register',icon('plus')+'선물 등록','','primary')}</div>
    ${btn('profile',`
      <span class="pass-info">
        <span class="pass-label">산타 프로필</span>
        <strong>${myName()}${ageTag(publicSelf())}</strong>
        <small>${myTags.map(t=>'<span>#'+t+'</span>').join(' ')||'공개 관심사 없음'}</small>
      </span>
      <span class="pass-edit">프로필 수정${icon('right')}</span>
      <span class="wreath" aria-hidden="true"></span>`,'','santa-pass')}
    <div class="gift-tabs" role="group" aria-label="내 선물 분류">
      ${tab('prepared','내가 준비한 선물',mine.length)}${tab('received','받은 선물',received.length)}
    </div>
    <div id="spot-locker"></div>
    ${ongoing.length?`<section><h3>진행 중인 교환</h3><div class="rows">${ongoing.join('')}</div></section>`:''}
    ${giftTab==='received' ? `<div class="rows">${received.join('')||`<div class="empty-state">${wrappedIcon(true)}
      <h3>아직 받은 선물이 없어요</h3><p class="sub">수령을 확인하면 선물과 교환 기록이 여기에 남아요.</p></div>`}</div>` :
      `${demo.drafts.length?`<section><h3>임시 저장</h3><div class="rows">${demo.drafts.map(d=>row(d,'register',modes[d.mode]+' · 이어서 등록하기')).join('')}</div></section>`:''}
      <p class="hint">${icon('lock')}상대가 받을 때까지 선물은 비밀이에요.</p>
      ${ready.length?`<div class="rows">${ready.map(preparedRow).join('')}</div>`:''}
      ${samples.length?`<section><h3>시연용으로 준비된 선물</h3><div class="rows">${samples.map(preparedRow).join('')}</div></section>`:''}
      ${!mine.length?'<p class="sub">선물을 등록한 뒤 교환을 시작해 보세요.</p>':''}`}
    ${btn('reset','시연 기록 초기화','','text-action')}</div>`;
  screenRoot.scrollTop = 0;
  if (location.protocol !== 'file:') loadSpotLocker($('#spot-locker'),mine.length);
}

async function loadSpotLocker(root, count) {
  try {
    const res = await fetch('/api/tree-gifts');
    if (!res.ok) throw new Error();
    const linked = linkedSpotIds();
    const gifts = (await res.json()).gifts.filter(g=>!linked.has(g.id));
    if (!root.isConnected || !gifts.length) return;
    $('.gift-tabs button span').textContent = count+gifts.length;
    if (giftTab !== 'prepared') return;
    root.innerHTML = `<section><h3>트리에 놓은 선물</h3><div class="rows">${gifts.map(g=>
      `<a class="row" href="#spot/${encodeURIComponent(g.spot)}"><span class="row-txt">
        <strong>${escapeText(g.title)} · ${won(g.amount)}</strong>
        <small>${escapeText(g.spot)} · ${escapeText(g.day)} ${escapeText(g.start)} ~ ${escapeText(g.end)}</small>
      </span>${icon('right')}</a>`).join('')}</div></section>`;
  } catch {
    root.textContent = '트리에 놓은 선물을 불러오지 못했어요.';
  }
}

action.prepared = id => {
  const g = itemById(id);
  const product = catalog.mine(g);
  if (!product || !available(g)) return staleSelection();
  const placed = places[g.place];
  sheet('내가 준비한 선물',`
    <div class="product">${thumbnail(product,true)}<strong>${escapeText(product.title)}</strong>
      <small>${giftKinds[product.image]} · ${won(product.amount)} · ${modes[g.mode]}</small>
    </div>
    ${placed?`<p class="hint">${icon('pin')}${escapeText(placed.name)} · ${visitLabel(g)}</p>`:
      g.mode==='real'?`<p class="hint">${icon('tree')}대면 교환에서 트리를 고르고 ‘트리에 선물 놓기’를 눌러 주세요.</p>`:''}
    <p class="hint">${icon('lock')}${g.mode==='real'&&!placed?'트리에 놓기 전까지 나만 볼 수 있어요.':`다른 산타에게는 가격대와 공개 프로필${placed?', 방문 시간과 포장':''}만 보여요.`}</p>
    ${btn('exploreGift',g.mode==='digital'?'비대면 교환 둘러보기':placed?'놓아둔 트리 보기':'대면 교환 지도 보기',id)}`);
};
action.exploreGift = id => {
  const g = itemById(id);
  selection[g.mode].mine = g.id;
  go(g.mode==='digital'?'exchange':places[g.place]?'tree-'+g.place:'map');
};

action.register = draftId => {
  if (window.SantaLive) return SantaLive.register(draftId);
  if (location.hash !== '#inbox') return action.inbox();
  const draft = demo.drafts.find(d=>d.id===draftId);
  const method = draft?.mode || mode;
  sheet('선물 등록',`
    <form id="new-gift" class="form">
      <fieldset class="gift-method"><legend>교환 방식</legend>
        ${Object.entries(modes).map(([key,label])=>`<label><input class="sr" type="radio" name="method" value="${key}" ${key===method?'checked':''}><span>${icon(key==='real'?'tree':'phone')}${label}</span></label>`).join('')}
      </fieldset>
      <fieldset class="art-select"><legend>선물 종류</legend>
        ${giftKinds.map((kind,i)=>`<label><input class="sr" name="image" type="radio" value="${i}" ${i===(draft?.image??0)?'checked':''} aria-label="${kind}">${thumbnail({image:i})}<span>${kind}</span></label>`).join('')}
      </fieldset>
      <label>상품명<input name="title" maxlength="20" required placeholder="선물 이름을 적어 주세요"></label>
      <label>가격 (원)<input name="amount" type="number" inputmode="numeric" min="1" max="9999999" required placeholder="예) 12000"></label>
      <div class="preview"><small id="preview-label"></small>
        <div class="postcard sender-note">${senderLine(publicSelf())}
        <b id="preview-price"></b>${postcardTopics(myTags,[])}</div></div>
      <label class="checkbox"><input name="ready" type="checkbox" required><span id="proof"></span></label>
      <button type="submit" class="primary">선물 등록하기</button>
      <button type="submit" value="draft" class="text-action" formnovalidate>임시 저장</button>
    </form>`);
  const form = $('#new-gift');
  const fields = form.elements;
  fields.title.value = draft?.title || '';
  fields.amount.value = draft?.amount || '';
  function preview(e) {
    if (e?.target.name==='method') fields.ready.checked=false;
    $('#preview-label').textContent = fields.method.value==='real'?'트리에 놓으면 보이는 내 엽서':'상대에게 보이는 내 엽서';
    const amount = Number(fields.amount.value);
    $('#preview-price').textContent = (amount>0 && priceBand(amount) || '가격대')+' 비밀 선물';
    $('#proof').textContent = fields.method.value==='real'?'예시 영수증으로 구매 인증하기':'시연용 수령 링크 발급하기';
  }
  form.oninput = preview;
  preview();
  form.onsubmit = e => {
    e.preventDefault();
    const id = draft?.id || 'gift-'+Date.now();
    const data = {mode:fields.method.value,image:Number(fields.image.value),title:fields.title.value.trim(),amount:Number(fields.amount.value)};
    if (!data.title) return notice('상품명을 적어 주세요.');
    const temp = e.submitter?.value === 'draft';
    const gift = temp ? null : SantaDomain.santaGift(data);
    if (!temp && !gift) return notice('선물 종류와 가격을 다시 확인해 주세요.');
    demo.drafts = demo.drafts.filter(d=>d.id!==id);
    if (temp) demo.drafts.unshift({id,peer:null,...data});
    else {
      demo.custom.push({id,peer:null,...gift});
      selection[gift.mode].mine = id;
    }
    save();
    action.inbox();
    notice(temp?'임시 저장했어요.':'내 선물에 등록했어요.');
  };
};
