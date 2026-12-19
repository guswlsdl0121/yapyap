'use strict';

// Christmas notes from the sample Santas. They never describe the parcel.
const digitalNotes = [
  '좋은 책처럼 다음 장이 기다려지는 하루가 되길 바라요.',
  '쿠키가 구워지길 기다릴 때처럼 오늘은 조금 설레네요!',
  '모닥불 옆에 앉은 것처럼 마음까지 따뜻한 밤 보내세요.',
  '첫눈이 소복이 쌓이듯 기쁜 일이 하루하루 쌓이길 바라요.',
  '여행길에 만난 작은 카페처럼 오래 기억될 하루가 되길.',
  '사진첩에 길이 남을 즐거운 일이 하나 더 생기면 좋겠어요.',
];

function digitalInterests(person) {
  const common = interests(person);
  return `<span class="digital-interests">
    <b class="${interestClose(person)?'shared':''}">${interestLabel(person)}</b>
    ${postcardTopics(person.tags,common)}
  </span>`;
}

const digitalCandidates = () => window.SantaLive ? SantaLive.digitalGifts : peerList('digital');

function renderDigital() {
  const list = digitalCandidates();
  const at = Math.max(0,list.findIndex(g=>g.id===selection.digital.theirs));
  const gift = list[at];
  selection.digital.theirs = gift?.id;
  screenRoot.innerHTML = '<div class="sky" aria-hidden="true"></div>';
  if (!gift) {
    screenRoot.insertAdjacentHTML('beforeend',`<div class="empty-state digital-empty">${avatar(0)}
      <h2>지금은 교환할 선물이 없어요</h2>${btn('inbox','내 선물 보기')}</div>`);
    return;
  }
  const person = cardOwner(gift);
  const arrow = (direction, label, disabled) => btn('digitalMove',icon(direction<0?'left':'right'),
    direction,'round',`aria-label="${label}" ${disabled?'disabled':''}`);
  screenRoot.insertAdjacentHTML('beforeend',`
    <section class="digital-browser" aria-label="비대면 교환">
      <div class="digital-top">
        <h1>비대면 교환 <small>${at+1} / ${list.length}</small></h1>
        ${btn('digitalList',icon('list')+'목록 보기','','digital-list-btn')}
      </div>
      <article class="digital-swipe digital-postcard postcard" aria-labelledby="digital-name">
        <div class="digital-labels">
          <span>비밀 선물</span>${bandLabel(gift)}
        </div>
        <div class="digital-stage">
          ${arrow(-1,'이전 산타',at===0)}
          <div class="digital-present" role="img" aria-label="포장된 비밀 선물">
            ${sparkles()}${wrappedArt(gift)}
          </div>
          ${arrow(1,'다음 산타',at===list.length-1)}
        </div>
        <h2 class="digital-person" id="digital-name">
          ${avatar(person.avatar)}${person.name}님${ageTag(person)}
        </h2>
        ${digitalInterests(person)}
        <div class="digital-message">
          <strong>Merry Christmas</strong>
          <p>${digitalNotes[gift.peer] || '따뜻한 크리스마스 보내세요!'}</p>
        </div>
        <span class="digital-signature" aria-hidden="true">Santa<span>Cross</span></span>
      </article>
      <p class="digital-hint">${icon('lock')}선물은 받은 뒤에 열어 볼 수 있어요.</p>
      ${btn(window.SantaLive?'liveApply':'digitalApply',icon('swap')+'교환 신청',gift.id,'exchange-btn')}
    </section>`);
  const swipe = $('.digital-swipe');
  let start;
  swipe.onpointerdown = e => {
    if (!e.isPrimary || e.button!==0 || e.target.closest('button')) return;
    start = e;
    swipe.setPointerCapture(e.pointerId);
  };
  swipe.onpointerup = e => {
    if (e.pointerId!==start?.pointerId) return;
    const dx = e.clientX - start.clientX;
    if (Math.abs(dx)>35 && Math.abs(dx)>Math.abs(e.clientY-start.clientY)) action.digitalMove(dx<0?1:-1);
    start = null;
  };
  swipe.onpointercancel = () => { start = null; };
}

action.digitalSelect = id => {
  selection.digital.theirs = id;
  panel.close();
  renderDigital();
  const person = $('.digital-person');
  $('#status').textContent = person
    ? `${$('.digital-top h1').textContent} · ${person.textContent.trim()} · ${$('.digital-labels .price-label').textContent}`
    : '교환할 선물이 없어요.';
};
action.digitalMove = direction => {
  const list = digitalCandidates();
  const index = list.findIndex(g=>g.id===selection.digital.theirs);
  const next = list[index+Number(direction)];
  if (!next) return;
  const focused = document.activeElement.matches('[data-do="digitalMove"]');
  action.digitalSelect(next.id);
  if (focused) {
    const button = $(`[data-do="digitalMove"][data-value="${direction}"]:enabled`) || $('[data-do="digitalMove"]:enabled');
    button?.focus({preventScroll:true});
  }
};
action.digitalList = () => {
  sheet('비대면 교환 목록',`
    <p class="sub">${myTags.length ? '관심사가 비슷한 산타부터 보여 드려요.' : '프로필에 관심사를 추가하면 취향이 비슷한 산타부터 보여요.'}</p>
    <div class="rows digital-list">${digitalCandidates().map(g=>{
    const person = cardOwner(g);
    const active = g.id===selection.digital.theirs;
    return btn('digitalSelect',avatar(person.avatar)+`<span class="row-txt">
      <strong>${person.name} · ${g.band}</strong>${digitalInterests(person)}</span>`+
      icon(active?'check':'right'),g.id,'row',`aria-pressed="${active}"`);
  }).join('')}</div>`);
};
