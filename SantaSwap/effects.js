(() => {
  'use strict';

  // All choreography uses seconds, including the Web Audio score.
  const LIFT = 0.24, LAND = 1.18, END = 2.04;
  const clamp = n => Math.max(0, Math.min(1, n));
  const random = (a, b) => a + Math.random() * (b - a);
  let audio;

  function play(enabled, full) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Audio) return;
    try {
      if (!audio || audio.state === 'closed') audio = new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const start = audio.currentTime + 0.01;
      function ring(pitch, delay, length = 0.42, volume = 0.055) {
        const t = start + delay;
        for (const harmonic of [1, 2.01]) {
          const tone = audio.createOscillator(), gain = audio.createGain();
          tone.frequency.value = pitch * harmonic;
          gain.gain.setValueAtTime(0, t);
          gain.gain.linearRampToValueAtTime(harmonic === 1 ? volume : volume * 0.17, t + 0.009);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
          tone.connect(gain).connect(audio.destination);
          tone.start(t);
          tone.stop(t + length);
        }
      }
      ring(784, 0);
      ring(1046.5, 0.09);
      if (!full) return;

      // A narrow band of wind sweeps up and back down with the parcels.
      const wind = audio.createBufferSource(), filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      wind.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * (LAND - LIFT)), audio.sampleRate);
      const samples = wind.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = random(-1, 1);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, start + LIFT);
      filter.frequency.exponentialRampToValueAtTime(2050, start + 0.7);
      filter.frequency.exponentialRampToValueAtTime(420, start + LAND);
      gain.gain.setValueAtTime(0, start + LIFT);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.64);
      gain.gain.linearRampToValueAtTime(0, start + LAND);
      wind.connect(filter).connect(gain).connect(audio.destination);
      wind.start(start + LIFT);
      [659.3, 784, 1046.5, 1318.5].forEach((hz, i) => ring(hz, 0.37 + i * 0.13, 0.42, 0.029));
      [523.25, 659.3, 784, 1046.5, 1568].forEach((hz, i) => ring(hz, LAND + i * 0.068, 0.7, 0.06 - i * 0.008));
    } catch {
      // Audio may be unavailable in an embedded browser. Always complete the exchange.
    }
  }

  function center(element) {
    const r = element.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width };
  }

  function trajectory(element, a, b, sign) {
    const { size } = a;
    const ratio = size / element.offsetWidth;
    const room = sign > 0 ? a.y : innerHeight - a.y;
    const arc = Math.max(0, Math.min(size * 0.73, room - size * 0.57));
    const margin = Math.min(a.x, innerWidth - a.x) - size / 2;
    const pull = Math.min(0.077 * size, Math.max(0, margin - size * 0.085));

    // The high route recedes, the low one comes forward. Both accelerate at the crossing.
    function point(t) {
      const p = clamp((t - LIFT) / (LAND - LIFT));
      const h = (1 - Math.cos(Math.PI * p)) / 2;
      const air = Math.sin(Math.PI * p);
      const windup = (1 - Math.cos(Math.PI * clamp(t / LIFT))) / 2;
      const landing = clamp((t - LAND) / 0.62);
      const decay = (1 - landing) ** 2;
      const bounce = decay * Math.sin(landing * 3.6 * Math.PI);
      const tension = windup * decay * (1 - air);
      const squash = tension * (1 - h) * 0.074 + sign * bounce * 0.095;
      return {
        x: a.x + (b.x - a.x) * h + sign * pull * (2 * h - 1) * tension,
        y: a.y + (b.y - a.y) * h - sign * arc * air + size * squash * 0.78,
        scale: 1 + (sign > 0 ? -0.24 : 0.055) * air,
        tilt: sign * (tension * (h * 14 - 8) + air * (9 + 8 * Math.sin(2 * Math.PI * p)) - 10 * bounce),
        turn: sign * Math.sin(2 * Math.PI * p) * 18,
        squash
      };
    }

    function move(t) {
      const p = point(t);
      element.style.transform = `translate3d(${(p.x - a.x)/ratio}px,${(p.y - a.y)/ratio}px,0)
        perspective(${size * 4}px) rotateZ(${p.tilt}deg) rotateY(${p.turn}deg)
        scale(${p.scale + p.squash * 0.55},${p.scale - p.squash})`;
      return p;
    }
    return { move, point, size, target: b };
  }

  // Render the bloom once so that even high-DPI displays only composite sprites in flight.
  function sparkle() {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const ctx = sprite.getContext('2d');
    ctx.translate(64, 64);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    light.addColorStop(0, '#fffffc');
    light.addColorStop(0.25, '#ffe993ad');
    light.addColorStop(0.55, '#ffd36a50');
    light.addColorStop(1, '#ffcd5800');
    ctx.fillStyle = light;
    ctx.fillRect(-64, -64, 128, 128);
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.quadraticCurveTo(5, -5, 36, 0);
    ctx.quadraticCurveTo(5, 5, 0, 48);
    ctx.quadraticCurveTo(-5, 5, -36, 0);
    ctx.quadraticCurveTo(-5, -5, 0, -48);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.strokeStyle = '#ffbf32';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    return sprite;
  }

  // Positions are sampled from the flight path, never from the rendered frame rate.
  function particles(route) {
    const { point, size, target } = route;
    const colors = ['#f84957', '#ffc62f', '#27bc9e', '#a582ff', '#ff88ad', '#fff'];
    const stars = Array.from({ length: 80 }, (_, i) => {
      const born = LIFT + (i / 80) * (LAND - LIFT);
      const origin = point(born);
      const scatter = random(-0.14, 0.14) * size;
      const radius = random(0.018, i % 5 ? 0.032 : 0.066) * size;
      return { born, origin, scatter, radius, life: random(0.36, 0.72) };
    });
    const ribbons = Array.from({ length: 38 }, (_, i) => ({
      born: LAND + random(-0.045, 0.055),
      vx: (i % 2 ? 1 : -1) * random(0.15, 1.95),
      vy: random(1.6, 4.1),
      spin: random(-13, 13),
      width: random(0.014, 0.036) * size,
      color: colors[i % colors.length]
    }));

    return function draw(ctx, t, parcel, sprite) {
      for (const { born, origin, scatter, radius, life } of stars) {
        const u = (t - born) / life;
        if (u <= 0 || u >= 1) continue;
        const x = origin.x + scatter * (0.45 + u * 1.6);
        const y = origin.y + scatter * Math.sin(u * 6) + size * u * u * 0.21;
        const distance = Math.hypot(x - parcel.x, y - parcel.y);
        const shine = Math.sin(u * Math.PI) * clamp((distance / size - parcel.scale * 0.35) * 6);
        if (shine <= 0) continue;
        const r = radius * shine * 2;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(u - 0.5);
        ctx.drawImage(sprite, -r, -r, 2 * r, 2 * r);
        ctx.restore();
      }
      for (const { born, vx, vy, spin, width, color } of ribbons) {
        const u = t - born;
        if (u < 0) continue;
        ctx.save();
        ctx.globalAlpha = clamp((END - t) * 4) * clamp(u * 14);
        ctx.translate(target.x + size * vx * (u + 0.13), target.y + size * (4.4 * u * u - vy * u - 0.18));
        ctx.rotate(u * spin);
        ctx.scale(Math.cos(u * spin * 1.7), 1);
        ctx.fillStyle = color;
        ctx.fillRect(-width / 2, -width, width, width * 2);
        ctx.restore();
      }
    };
  }

  function swap(left, right, soundOn) {
    const a = center(left), b = center(right);
    const routes = [trajectory(left, a, b, 1), trajectory(right, b, a, -1)];
    const animate = !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    play(soundOn, animate);
    if (!animate) {
      routes.forEach(route => route.move(END));
      return Promise.resolve();
    }

    const layer = document.createElement('canvas');
    const ratio = Math.min(2, devicePixelRatio || 1);
    layer.width = innerWidth * ratio;
    layer.height = innerHeight * ratio;
    layer.style.cssText = 'position:fixed;inset:0;z-index:9999;pointer-events:none;width:100%;height:100%';
    layer.setAttribute('aria-hidden', 'true');
    const device=document.querySelector('.glass')?.getBoundingClientRect();
    if(device) layer.style.clipPath = `inset(${device.top}px ${innerWidth-device.right}px ${innerHeight-device.bottom}px ${device.left}px round ${device.width*.146}px)`;
    document.body.append(layer);
    const ctx = layer.getContext('2d');
    ctx?.scale(ratio, ratio);
    const sprite = ctx && sparkle();
    const draw = routes.map(particles);
    const start = performance.now();
    return new Promise(resolve => {
      let frame;
      function finish() {
        cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', finish);
        window.removeEventListener('resize', finish);
        layer.remove();
        // Measure again in case the device rotated in mid-flight.
        left.style.transform = right.style.transform = '';
        const from = center(left), to = center(right);
        const fit=from.size/left.offsetWidth;
        left.style.transform = `translate3d(${(to.x - from.x)/fit}px,${(to.y - from.y)/fit}px,0)`;
        right.style.transform = `translate3d(${(from.x - to.x)/fit}px,${(from.y - to.y)/fit}px,0)`;
        resolve();
      }
      function tick(now) {
        const t = (now - start) / 1000;
        if (t >= END || !left.isConnected || !right.isConnected) return finish();
        ctx?.clearRect(0, 0, innerWidth, innerHeight);
        routes.forEach((route, i) => {
          const pos = route.move(t);
          if (ctx) draw[i](ctx, t, pos, sprite);
        });
        frame = requestAnimationFrame(tick);
      }
      document.addEventListener('visibilitychange', finish);
      window.addEventListener('resize', finish);
      frame = requestAnimationFrame(tick);
    });
  }

  async function unwrap(wrapper, soundOn) {
    const dialog = wrapper.closest('dialog');
    if (!dialog || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      play(soundOn, false);
      return;
    }

    // Keep the burst in the dialog's top layer, separate from the shrinking package.
    const layer = document.createElement('canvas');
    const ratio = Math.min(2, devicePixelRatio || 1);
    layer.width = dialog.clientWidth * ratio;
    layer.height = dialog.clientHeight * ratio;
    layer.style.cssText = `position:absolute;left:0;top:${dialog.scrollTop}px;width:100%;height:100%;pointer-events:none;z-index:1`;
    layer.setAttribute('aria-hidden', 'true');
    dialog.append(layer);
    const bounds = layer.getBoundingClientRect(), gift = center(wrapper);
    const ctx = layer.getContext('2d'), sprite = ctx && sparkle();
    ctx?.scale(layer.width / bounds.width, layer.height / bounds.height);
    const stars = Array.from({ length: 22 }, (_, i) => ({
      angle: i * Math.PI / 11 + random(-0.08, 0.08),
      reach: gift.size * random(0.38, 0.91), radius: random(9, 23),
      lag: random(0, 0.22)
    }));
    const motion = wrapper.animate([
      [0, 0, 0, 1], [.1, -3, -8, 1.04], [.2, 0, 11, 1],
      [.3, -2, -7, 1.03], [.39, 0, 8, 1], [.5, 7, 0, .89],
      [.62, -10, 4, 1.16], [.72, -5, 9, 1.25, 0], [1, -5, 9, 1.25, 0]
    ].map(([offset, y, angle, scale, opacity = 1]) => ({
      offset, opacity, easing:'ease-in-out',
      transform: `translateY(${y}px) rotate(${angle}deg) scale(${scale})`
    })), { duration: 1050, fill: 'forwards' });
    const chime = setTimeout(() => play(soundOn, false), 620);
    let frame;
    function burst() {
      if (!wrapper.isConnected) return motion.finish();
      const p = clamp((motion.currentTime - 595) / 455);
      ctx.clearRect(0, 0, bounds.width, bounds.height);
      for (const { angle, reach, radius, lag } of stars) {
        const u = clamp((p - lag) / (1 - lag));
        const distance = reach * (1 - (1 - u) ** 3);
        const r = radius * Math.sin(Math.PI * u);
        const x = gift.x - bounds.left + Math.cos(angle) * distance;
        const y = gift.y - bounds.top - 6 + Math.sin(angle) * distance * .77 + 9 * u * u;
        if (r > 0) ctx.drawImage(sprite, x - r, y - r, 2 * r, 2 * r);
      }
      frame = requestAnimationFrame(burst);
    }
    if (ctx) frame = requestAnimationFrame(burst);
    const stop = () => motion.finish();
    dialog.addEventListener('close', stop);
    document.addEventListener('visibilitychange', stop);
    try {
      await motion.finished;
    } finally {
      clearTimeout(chime);
      cancelAnimationFrame(frame);
      dialog.removeEventListener('close', stop);
      document.removeEventListener('visibilitychange', stop);
      motion.cancel();
      layer.remove();
    }
  }

  window.SantaFX = { swap, unwrap, chime: soundOn => play(soundOn, false) };
})();
