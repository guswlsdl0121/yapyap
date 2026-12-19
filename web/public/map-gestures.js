'use strict';

window.createMapGestures = function createMapGestures(viewport, world) {
  const controller = new AbortController();
  const { signal } = controller;
  const pointers = new Map();
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
  const maxZoom = 3;
  const home = { x: 710 / 1440, y: 443 / 900 };
  const previous = {
    cursor: viewport.style.cursor,
    userSelect: viewport.style.userSelect,
    touchAction: viewport.style.touchAction
  };
  Object.assign(viewport.style, { cursor: 'grab', userSelect: 'none', touchAction: 'none' });
  let width, height, baseW, baseH, view, target, animation;
  let dragged = false;

  // Only the world dimensions change. Marker positions are percentages, and
  // their hit areas stay the same size even at maximum zoom.
  function draw(next) {
    if (!view || view.zoom !== next.zoom) {
      world.style.width = baseW * next.zoom + 'px';
      world.style.height = baseH * next.zoom + 'px';
    }
    world.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
    view = next;
  }

  function move(x, y, zoom, smooth = false) {
    cancelAnimationFrame(animation);
    const changed = target?.zoom !== zoom || !view;
    target = {
      zoom,
      x: clamp(x, width - baseW * zoom, 0),
      y: clamp(y, height - baseH * zoom, 0)
    };
    if (smooth && view && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = view;
      const then = performance.now();
      function step(now) {
        const t = clamp((now - then) / 180, 0, 1);
        const mix = key => start[key] + (target[key] - start[key]) * (1 - (1 - t) ** 3);
        draw(t === 1 ? target : { x: mix('x'), y: mix('y'), zoom: mix('zoom') });
        if (t < 1) animation = requestAnimationFrame(step);
      }
      animation = requestAnimationFrame(step);
    } else draw(target);
    if (changed) {
      viewport.dispatchEvent(new CustomEvent('mapzoom', {
        detail: { min: zoom === 1, max: zoom === maxZoom, zoom,
          width: baseW * zoom, height: baseH * zoom, viewportWidth: width }
      }));
    }
  }

  function center(point, zoom, smooth = false) {
    if (!width) return;
    move(width / 2 - baseW * zoom * point.x, height / 2 - baseH * zoom * point.y, zoom, smooth);
  }

  function resize() {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    const zoom = target?.zoom ?? 1;
    const focus = target && zoom > 1 ? {
      x: (width / 2 - target.x) / (baseW * zoom),
      y: (height / 2 - target.y) / (baseH * zoom)
    } : home;
    width = w;
    height = h;
    // Keep the 8:5 illustration close to its original aspect while fitting the
    // cluster of nearby gifts into a narrow phone or short landscape window.
    baseW = Math.max(w, Math.min(h * 1.6, w * 2.17));
    baseH = Math.max(h, Math.min(w / 1.6, h * 1.02));
    // Center the tree map on the demo user. Nearby search has wider pin spacing.
    home.x = (world.querySelector('.pin') && baseW > w * 1.95 ? (485 + 1010) / 2 : 710) / 1440;
    view = null;
    center(focus, zoom);
  }

  // A zoom keeps the map point under the pointer (or pinch midpoint) fixed.
  function zoomAt(from, factor, x, y, dx = 0, dy = 0, smooth = false) {
    if (!from || !(factor > 0)) return;
    const zoom = clamp(from.zoom * factor, 1, maxZoom);
    const ratio = zoom / from.zoom;
    move(x + dx + (from.x - x) * ratio, y + dy + (from.y - y) * ratio, zoom, smooth);
  }

  function point(event) {
    const bounds = viewport.getBoundingClientRect();
    return { x: (event.clientX - bounds.left)*width/bounds.width, y: (event.clientY - bounds.top)*height/bounds.height };
  }

  viewport.addEventListener('wheel', event => {
    event.preventDefault();
    const { x, y } = point(event);
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1;
    const delta = clamp(event.deltaY * unit, -140, 140);
    zoomAt(target, Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.002)), x, y);
  }, { passive: false, signal });

  viewport.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointers.size >= 2 || !view) return;
    move(view.x, view.y, view.zoom);
    dragged = pointers.size > 0;
    pointers.set(event.pointerId, point(event));
    // Capture on the pin itself so an ordinary tap still activates its button.
    const owner = event.target.closest('button') || viewport;
    owner.setPointerCapture(event.pointerId);
    viewport.style.cursor = 'grabbing';
  }, { signal });

  viewport.addEventListener('pointermove', event => {
    const prev = pointers.get(event.pointerId);
    if (!prev) return;
    const next = point(event);
    const dx = next.x - prev.x, dy = next.y - prev.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true;
    pointers.set(event.pointerId, next);
    if (pointers.size === 1) {
      move(view.x + dx, view.y + dy, view.zoom);
    } else {
      const other = [...pointers.values()].find(p => p !== next);
      const distance = p => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      zoomAt(view, distance(next) / distance(prev), (prev.x + other.x) / 2,
        (prev.y + other.y) / 2, dx / 2, dy / 2);
    }
  }, { signal });

  function release(event) {
    pointers.delete(event.pointerId);
    if (!pointers.size) viewport.style.cursor = 'grab';
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, release, { signal });
  }
  viewport.addEventListener('dragstart', event => event.preventDefault(), { signal });
  viewport.addEventListener('click', event => {
    if (!dragged || event.detail === 0) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { capture: true, signal });

  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();
  return {
    zoomBy: factor => zoomAt(target, factor, width / 2, height / 2, 0, 0, true),
    recenter: () => center(home, 1, true),
    focus: point => center(point, Math.min(maxZoom, target.zoom * 1.55), true),
    destroy() {
      cancelAnimationFrame(animation);
      observer.disconnect();
      controller.abort();
      Object.assign(viewport.style, previous);
    }
  };
};
