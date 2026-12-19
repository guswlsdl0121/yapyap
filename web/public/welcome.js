'use strict';

function profileForm(editing) {
  const profile = demo.profile;
  const {ageBands, genders, suggestedTopics} = SantaDomain;
  const chips = [...new Set([...suggestedTopics,...(profile?.tags||[])])];
  const select = (key, values) => `<select name="${key}"><option value="">선택 안 함</option>
    ${values.map(value=>`<option ${profile?.[key]===value?'selected':''}>${value}</option>`).join('')}</select>`;
  return `<form class="form" id="profile-form">
    ${editing?'':`<button type="button" class="profile-back" aria-label="시작 화면으로 돌아가기">${icon('left')}</button>
    <div class="profile-intro">
      <h1>산타 프로필 만들기</h1>
      <p>이번 크리스마스엔 솔로끼리 선물을 주고받아요.</p>
    </div>`}
    <label>닉네임 <small>필수 · 최대 8자</small>
      <input name="nickname" autocomplete="nickname" required maxlength="8" placeholder="예) 눈꽃산타" value="${editing?myName():''}">
    </label>
    <div class="filters">
      <label>연령대${select('age',ageBands)}</label>
      <label>성별${select('gender',genders)}</label>
    </div>
    <fieldset class="categories" id="topic-chips">
      <legend>공개 관심사 <small id="topic-count">여러 개 선택 가능</small><small class="topic-hint">공통 관심사가 많은 산타부터 보여 드려요.</small></legend>
      ${chips.map(tag=>topicChip(tag,profile?.tags.includes(tag))).join('')}
      <button type="button" class="topic-trigger" id="topic-trigger" aria-expanded="false" aria-controls="topic-entry">${icon('plus')} 직접 입력</button>
    </fieldset>
    <label id="topic-entry" hidden>관심사 직접 입력 <small>한글·영문·숫자 최대 8자</small>
      <span class="topic-add"><input id="topic-input" maxlength="8" placeholder="예) 러닝" enterkeyhint="done">
      <button type="button" id="topic-add" class="secondary">추가</button></span>
    </label>
    <button class="primary" type="submit">${editing?'프로필 저장하기':'사용자 생성하기'}</button>
  </form>`;
}

const topicChip = (tag, checked) =>
  `<label><input class="sr" name="topics" type="checkbox" value="${tag}" ${checked?'checked':''}><span>${tag}</span></label>`;

function bindTopics(form) {
  const max = SantaDomain.maxInterests;
  const box = $('#topic-chips'), input = $('#topic-input');
  const trigger = $('#topic-trigger'), entry = $('#topic-entry');
  function showEntry(open) {
    entry.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) input.focus();
  }
  trigger.onclick = () => showEntry(entry.hidden);
  const picked = () => [...form.querySelectorAll('[name=topics]:checked')];
  const count = () => {
    const total = picked().length;
    $('#topic-count').textContent = total ? total+' / '+max : '여러 개 선택 가능';
  };
  box.onchange = event => {
    if (picked().length > max) {
      event.target.checked = false;
      notice('관심사는 최대 '+max+'개까지 고를 수 있어요.');
    }
    count();
  };
  function add() {
    const [tag] = SantaDomain.santaInterests([input.value]);
    if (!tag) return notice('한글·영문·숫자로 8자까지 적어 주세요.');
    const existing = [...form.querySelectorAll('[name=topics]')].find(field=>field.value===tag);
    if (!existing?.checked && picked().length >= max) return notice('관심사는 최대 '+max+'개까지 고를 수 있어요.');
    if (existing) existing.checked = true;
    else trigger.insertAdjacentHTML('beforebegin',topicChip(tag,true));
    input.value = '';
    count();
    showEntry(false);
    trigger.focus();
  }
  $('#topic-add').onclick = add;
  input.onkeydown = event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    add();
  };
  count();
}

function bindProfileForm() {
  const form = $('#profile-form');
  bindTopics(form);
  form.onsubmit = event => {
    event.preventDefault();
    submitProfile(form);
  };
}

action.profile = () => {
  sheet('내 프로필',profileForm(true));
  bindProfileForm();
};

function renderWelcome() {
  screenRoot.className = 'welcome';
  const scene = `<span class="brand">Santa<span>Cross</span></span>
    <span class="santa-greeting">우리, 서로의 산타가 될까요?</span>
    <span class="santa-scene" aria-hidden="true"></span>`;
  screenRoot.innerHTML = profileForm(false);
  bindProfileForm();
  function showSplash(replay = false) {
    if ($('.santa-splash')) return;
    screenRoot.insertAdjacentHTML('afterbegin',`<button type="button" class="santa-splash${replay?' replay':''}" aria-label="산타크로스 시작 화면 건너뛰기">
      ${scene}
      ${replay?'<span class="splash-cta">시작하기</span>':''}
    </button>`);
    const splash = $('.santa-splash');
    const dismiss = () => splash.remove();
    splash.onclick = dismiss;
    $('#profile-form').addEventListener('focusin',dismiss,{once:true});
    if (!replay) setTimeout(dismiss,1300);
  }
  $('.profile-back').onclick = () => showSplash(true);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) showSplash();
}
