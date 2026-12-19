'use strict';

const { treeWraps, treeWrapModel } = SantaDomain;
let sceneAssets, disposeTree = () => {};

action.moveTreeGift = id => {
  const gift = currentCard(id);
  if (!gift || gift.peer !== null) return staleSelection();
  panel.close();
  renderTree(gift.place,'tree',{gift});
};

// Keep the visit and preview local to this scene until the user confirms a spot.
async function saveTreePlacement({gift,visit},spot) {
  const place = currentTree();
  if (window.SantaLive && activeSpot?.index===place) {
    const tree = activeSpot;
    const {x,z,model} = spot;
    const placement = {x,z,model};
    const {gift:saved} = visit
      ? await SantaLive.api('gifts/'+gift.id+'/visit','PATCH',{...visit,placement})
      : await SantaLive.api('gifts/'+gift.id+'/placement','PATCH',placement);
    if (tree!==activeSpot) return false;
    const {gifts} = await SantaLive.api('trees/'+encodeURIComponent(tree.name));
    setSpotGifts(tree,gifts);
    return gifts.some(row=>row.id===saved.id);
  }
  const current = visit ? mineList('real').find(g=>g.id===gift.id) : currentCard(gift.id);
  if (!current || current.peer!==null) return false;
  const live = activeSpot?.index===place ? activeSpot : null;
  if (visit) {
    const slot = SantaDomain.santaPlacement(current,place,visit,live?Date.now():undefined);
    if (!slot) throw new Error('방문 시간을 다시 골라 주세요.');
    const saved = live ? await publishSpotGift(live,gift.id,slot,spot) : null;
    const placement = {...slot,date:slot.date || dateLabel(slot.day),spot};
    if (saved) {
      // An idempotent retry can return a previous drop. Cache its actual placement.
      const {id,day,start,end,x,z,model,order} = saved;
      Object.assign(placement,{remoteId:id,date:day,start,end});
      if (model) placement.spot = {x,z,model,order};
    }
    demo.placements[gift.id] = placement;
    selection.real.mine = gift.id;
  } else {
    if (current.place!==place || gift.place!==place) return false;
    if (current.remoteId) {
      if (!live) throw new Error('트리를 다시 열어 주세요.');
      await updateSpotPlacement(live,current.remoteId,spot);
      // A server-only gift has no local product or placement to update.
      if (current.person) return true;
    }
    demo.placements[gift.id] = {...visitFor(current),place,spot};
  }
  save();
  return true;
}

function placementError(error) {
  notice(error.message?.endsWith('주세요.') ? error.message : '선물을 놓지 못했어요. 잠시 후 다시 시도해 주세요.');
}

function loadTreeAssets() {
  return sceneAssets ??= Promise.all([
    import('./snow-scene.js'),
    fetch('assets/snow-tree.glb').then(response => {
      if (!response.ok) throw new Error('트리 모델 로딩 실패');
      return response.arrayBuffer();
    })
  ]).catch(error => { sceneAssets = null; throw error; });
}

// Keep physical order independent of interest ranking in the gift list.
// A moved present is settled last, on top of anything already at the target.
function mountTree(gifts,edit) {
  const stage = $('.tree-scene');
  const legend = $('.tree-legend');
  const placeButton = $('.tree-place');
  const buttons = stage.querySelectorAll('.tree-present');
  const toneOf = element => getComputedStyle(element).getPropertyValue('--tone').trim();
  const items = gifts.map((g,index) => ({
    id:g.id, sortId:g.remoteId || g.id, mine:g.peer===null, tone:toneOf(buttons[index]),
    x:g.x, z:g.z, order:g.order, model:g.model
  })).sort((a,b) => a.order-b.order || a.sortId.localeCompare(b.sortId));
  if (edit?.visit) {
    const tone = toneOf(legend.querySelector('.'+colorKey(edit.gift)));
    items.push({id:edit.gift.id, mine:true, tone, order:0, model:treeWrapModel(null,edit.gift.id)});
  }
  const active = items.find(item=>item.mine && item.id===edit?.gift.id);
  const previous = edit?.gift.previousWrap;
  if (active && previous) {
    Object.assign(active,{x:previous.x,z:previous.z,model:treeWrapModel(previous.model,active.sortId)});
  }
  if (active) items.push(...items.splice(items.indexOf(active),1));
  const order = Math.min(Number.MAX_SAFE_INTEGER,Math.max(0,...items.map(item=>item.order))+1);
  let disposed = false, falling = false, editing = !!active, animation, scene;
  let layout, target;
  const hover = 0.84;
  const help = legend.querySelector('.tree-help');
  const originalHelp = help.textContent;

  function settle() {
    layout = SantaDomain.settleGifts(items).map((spot,i)=>({...items[i], ...spot, active:items[i]===active}));
    target = active && layout.at(-1);
    if (target) { target.landingY = target.y; target.y += hover; }
    scene.update(layout);
  }
  function move(x,z) {
    if (disposed || !active || falling) return;
    Object.assign(active,{x,z});
    settle();
  }
  function pick(id) {
    if (!disposed && !editing) action.giftCard(id);
  }
  async function drop() {
    if (disposed || falling) return;
    const {x,z,model,y:from} = target;
    const to = target.landingY;
    falling = true;
    const controls = screenRoot.querySelectorAll('.wrap-options button,.drop-actions button');
    controls.forEach(b=>b.disabled=true);
    help.textContent = '선물을 저장하고 있어요';
    try {
      const saved = await saveTreePlacement(edit,{x,z,model,order});
      if (disposed) return;
      if (!saved) return staleSelection();
    } catch (error) {
      if (disposed) return;
      falling = false;
      controls.forEach(b=>b.disabled=false);
      help.textContent = '포장을 고르고 놓을 자리를 눌러 보세요';
      placementError(error);
      return;
    }
    const savedGifts = treeGifts(currentTree());
    const confirmed = savedGifts.find(g=>g.id===active.id);
    if (confirmed?.previousWrap) {
      renderTree(currentTree());
      notice('선물은 등록됐어요. 선택한 포장은 이 기기에만 저장됐어요.');
      return;
    }
    if (confirmed?.model!==model || Math.hypot(confirmed.x-x,confirmed.z-z)>1e-6 || savedGifts.length!==items.length) {
      renderTree(currentTree());
      notice('트리에 저장된 선물을 다시 불러왔어요.');
      return;
    }
    $('.tree-heading b').textContent = savedGifts.length+'개';
    stage.querySelector('.presents').innerHTML = savedGifts.map(treePresent).join('');
    help.textContent = '선물이 떨어지고 있어요';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    function frame(now) {
      if (disposed) return;
      const seconds = (now-start)/1000;
      target.y = reduced ? to : SantaDomain.fallingHeight(from,to,seconds);
      scene.update(layout);
      if (!reduced && seconds < 0.65) {
        animation = requestAnimationFrame(frame);
        return;
      }
      target.active = false;
      scene.update(layout);
      screenRoot.classList.remove('placing');
      screenRoot.querySelector('.drop-actions').replaceWith(placeButton);
      legend.querySelector('.wrap-options').remove();
      help.textContent = '좌우로 돌려 보고 선물을 눌러 보세요';
      // Leave the camera facing the newly placed gift.
      editing = false;
      notice('선물을 놓았어요. 눌러서 옮길 수 있어요.');
    }
    animation = requestAnimationFrame(frame);
  }

  function ready() {
    if (disposed) return;
    stage.classList.add('ready');
    stage.removeAttribute('aria-busy');
    if (gifts.length) help.textContent = '좌우로 돌려 보고 선물을 눌러 보세요';
    if (!active) return;
    screenRoot.classList.add('placing');
    help.textContent = '포장을 고르고 놓을 자리를 눌러 보세요';
    const wraps = document.createElement('div');
    wraps.className = 'wrap-options';
    wraps.setAttribute('role','group');
    wraps.setAttribute('aria-label','선물 포장');
    wraps.innerHTML = treeWraps.map(([code,name])=>
      `<button type="button" aria-label="${name}" aria-pressed="${code===active.model}" data-model="${code}">
        ${treeWrapArt(code)}</button>`).join('');
    wraps.onclick = e => {
      const choice = e.target.closest('[data-model]');
      if (!choice || falling) return;
      for (const button of wraps.children) button.setAttribute('aria-pressed',String(button===choice));
      active.model = choice.dataset.model;
      settle();
    };
    legend.append(wraps);
    const actions = document.createElement('div');
    actions.className = 'drop-actions';
    actions.innerHTML = btn('treeView','취소','tree','secondary')+
      '<button type="button" id="drop-gift" class="tree-place">'+icon('gift')+'여기에 놓기</button>';
    placeButton.replaceWith(actions);
    $('#drop-gift').onclick = drop;
  }
  function fallback() {
    if (disposed) return;
    disposeTree();
    if (edit?.visit && !falling) {
      renderTree(currentTree(),'list');
      sheet('기본 위치에 놓을까요?',`
        <p class="sub">3D 트리를 불러오지 못했어요. ${escapeText(privateItem(edit.gift).title)} 선물을 트리 아래 빈자리에 놓을 수 있어요.</p>
        <button type="button" class="primary" id="place-default">기본 위치에 놓기</button>
        ${btn('close','취소','','secondary')}`);
      const confirm = $('#place-default');
      confirm.onclick = async () => {
        confirm.disabled = true;
        try {
          const {x,z} = SantaDomain.settleGifts(items).at(-1);
          const saved = await saveTreePlacement(edit,{x,z,model:active.model,order});
          if (!confirm.isConnected) return;
          if (!saved) return staleSelection();
        } catch (error) {
          confirm.disabled = false;
          if (confirm.isConnected) placementError(error);
          return;
        }
        panel.close();
        renderTree(currentTree(),'list');
        notice('트리에 선물을 놓았어요.');
      };
      return;
    }
    stage.classList.remove('ready');
    stage.removeAttribute('aria-busy');
    screenRoot.classList.remove('placing');
    screenRoot.querySelector('.drop-actions')?.replaceWith(placeButton);
    legend.querySelector('.wrap-options')?.remove();
    help.textContent = originalHelp;
    if (editing) notice('3D를 열 수 없어 기존 위치에 선물을 표시했어요.');
  }
  disposeTree = () => {
    disposed = true;
    cancelAnimationFrame(animation);
    stage.removeEventListener('sceneready',ready);
    stage.removeEventListener('sceneerror',fallback);
    scene?.dispose();
    disposeTree = () => {};
  };
  stage.setAttribute('aria-busy','true');
  stage.addEventListener('sceneready',ready,{once:true});
  stage.addEventListener('sceneerror',fallback,{once:true});
  loadTreeAssets().then(([engine,buffer]) => {
    if (disposed) return;
    scene = engine.createScene(stage,buffer,pick,move);
    settle();
  }).catch(fallback);
}
