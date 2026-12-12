import { bindFlightPad } from './flight_controls.js?v=20261209-6';
import { REGIONS, layoutRegion, buildRegionMenu, createBodySelection } from './scene_navigation.js?v=20261210-14';
import { createSkyPainter } from './galactic_sky.js?v=20261210-14';

const TAU = Math.PI * 2;
const PLANETS = [
  ['sun', '太阳', 0, 8.7, '#ffbd5f', 'sun'],
  ['mercury', '水星', 16, 1.1, '#bbb3a8', 'mercury'],
  ['venus', '金星', 24, 1.8, '#ffd490', 'venus_surface'],
  ['earth', '地球', 33, 2.4, '#76b9fa', 'earth_daymap'],
  ['mars', '火星', 43, 1.8, '#f78d64', 'mars'],
  ['jupiter', '木星', 59, 5.3, '#edc19f', 'jupiter'],
  ['ringplanet', '土星', 77, 4.3, '#e9c887', 'saturn'],
  ['uranus', '天王星', 94, 3.1, '#7fd7dc', 'uranus'],
  ['neptune', '海王星', 115, 3.1, '#668cff', 'neptune']
];

export function viewAxes(yaw, pitch) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return { ahead: [sin * cp, sp, -cos * cp], right: [cos, 0, sin], up: [-sin * sp, cp, cos * sp] };
}

function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

export function projectPoint(point, eye, axes, lens, width, height) {
  const difference = point.map((value, i) => value - eye[i]);
  const depth = dot(difference, axes.ahead);
  if (depth <= .8) return null;
  const scale = lens / depth;
  return {
    x: width / 2 + dot(difference, axes.right) * scale,
    y: height / 2 - dot(difference, axes.up) * scale,
    scale,
    depth
  };
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function skyPoint(random, distance) {
  const angle = random() * TAU;
  const y = random() * 2 - 1;
  const radius = Math.sqrt(1 - y * y) * distance;
  return [Math.cos(angle) * radius, y * distance, Math.sin(angle) * radius];
}

function photo(object) {
  const image = new Image();
  if (object.texture) image.src = 'assets/textures/mobile/1k_' + object.texture + '.webp';
  else if (object.img) image.src = 'assets/img/' + object.img + '-s.webp';
  return image;
}

export function mountCompatibleUniverse(root, bodies, categories) {
  const abort = new AbortController();
  const { signal } = abort;
  const $ = selector => root.querySelector(selector);
  const stage = $('#universe-stage');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D unavailable');
  canvas.setAttribute('aria-label', '兼容星域，可拖动、缩放与飞行');
  stage.replaceChildren(canvas);
  $('#universe-loading')?.remove();
  root.classList.remove('is-immersing', 'is-earth', 'photo-immersing', 'show-immersion-info');
  root.classList.add('is-ready', 'is-compatible');
  $('.universe-live').textContent = '兼容星域';
  $('.universe-live').setAttribute('title', '使用 CPU 进行三维投影');
  const compatibilityButton = $('[data-action="compat"]');
  if (compatibilityButton) compatibilityButton.hidden = true;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const random = randomSequence(29);
  const stars = Array.from({ length: 1260 }, () => ({
    position: skyPoint(random, 1000), opacity: .32 + random() * .64, radius: random() > .91 ? 1.45 : .66, parallax: .09
  }));
  for (let i = 0; i < 95; i++) stars.push({
    position: skyPoint(random, 150 + random() * 380), opacity: .2 + random() * .36, radius: .9, parallax: 1
  });
  const paintPanorama = createSkyPainter();
  const catalogue = new Map(bodies.map(item => [item.id, item]));
  const planets = PLANETS.map(([id, name, orbit, radius, color, texture], index) => ({
    ...catalogue.get(id), id, name, orbit, radius, color, texture,
    angle: index * 2.17, position: [0, 0, 0], group: '太阳系'
  }));
  const moon = { ...catalogue.get('moon'), id: 'moon', name: '月球', radius: .75,
    color: '#a8a9b0', texture: 'moon', position: [0, 0, 0], group: '太阳系' };
  const earth = planets.find(item => item.id === 'earth');
  const solar = [...planets, moon];
  const labelsLayer = $('#universe-labels');
  labelsLayer.replaceChildren();
  labelsLayer.classList.remove('hidden');
  const views = new Map();
  const deep = [];
  for (const region of REGIONS) {
    const layout = layoutRegion(region, bodies);
    if (!layout.objects.length) continue;
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'universe-region-label';
    label.dataset.compatRegion = region.title;
    const name = document.createElement('b');
    name.textContent = region.title;
    label.append(name);
    labelsLayer.append(label);
    views.set(region.title, { center: layout.center, spread: layout.radius, label });
    for (const { body, size, position } of layout.objects) {
      deep.push({ ...body, group: region.title, radius: size, color: region.color, position });
    }
  }
  const objects = [...solar, ...deep];
  const byId = new Map(objects.map(item => [item.id, item]));

  let width = 1, height = 1, lens = 1, density = 1;
  let eye = [0, 55, 153], pivot = [0, 0, 0], range = 160, yaw = 0, pitch = -.34;
  let mode = 'orbit', filter = 'all', selected = null, labels = false, paused = reduce;
  let region = '太阳系', transition = null;
  let frame = 0, lastFrame = 0, worldTime = 0, boostUntil = -Infinity, dashTravel = 0;
  let dashDirection = [0, 0, -1], speed = 24, tourTimer = 0, tourIndex = 0;
  let hits = [];
  const pressed = new Set();
  const pointers = new Map();
  const photos = new Map();
  const info = $('#universe-info');
  const index = $('#universe-browser');
  const help = $('#universe-help');
  const flightButton = $('[data-action="flight"]');
  const currentRegion = buildRegionMenu(root, [...views.keys()], focusRegion, signal);
  const bodySelection = createBodySelection(root, id => focus(byId.get(id)), signal);
  currentRegion(region);
  const flight = bindFlightPad(root, signal, () => {
    const now = performance.now();
    if (mode !== 'fly' || now - boostUntil < 440) return;
    boostUntil = now;
    dashTravel = 0;
    dashDirection = viewAxes(yaw, pitch).ahead;
    root.classList.add('is-dashing');
  });

  function resetInput() {
    pointers.clear();
    pressed.clear();
    flight.reset();
    boostUntil = -Infinity;
    dashTravel = 0;
    speed = 24;
    root.classList.remove('is-dashing', 'is-boosting');
  }

  function setMode(next) {
    if (next === mode) return;
    resetInput();
    bodySelection.clear();
    transition = null;
    mode = next;
    root.dataset.mode = mode;
    flightButton.textContent = mode === 'fly' ? '退出飞行' : '自由飞行';
    flightButton.setAttribute('aria-pressed', String(mode === 'fly'));
    flightButton.classList.toggle('active', mode === 'fly');
    $('#universe-flight-pad').classList.toggle('visible', mode === 'fly');
    $('#universe-context-hint').textContent = mode === 'fly' ? '摇杆移动 · 拖动星空转向' : '拖动环绕 · 双指缩放 · 点天体聚焦并显示名称';
    if (mode === 'orbit') {
      const forward = viewAxes(yaw, pitch).ahead;
      pivot = eye.map((value, i) => value + forward[i] * range);
    } else {
      stopTour();
      info.classList.remove('open');
    }
  }

  function resize() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    density = Math.min(devicePixelRatio, 1.35, Math.sqrt(1300000 / (width * height)));
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    lens = Math.min(width * 1.2, height * .92);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  resize();

  function addMotion(direction, distance) {
    eye = eye.map((value, i) => value + direction[i] * distance);
  }

  function drive(axes, delta, now) {
    const boosted = flight.boosting(now);
    root.classList.toggle('is-boosting', boosted);
    let forward = Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')) - flight.vector.y;
    const right = Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')) + flight.vector.x;
    const rise = Number(pressed.has('KeyE')) - Number(pressed.has('KeyQ')) + flight.rise;
    if (boosted && !forward && !right && !rise) forward = 1;
    const fast = boosted || pressed.has('ShiftLeft') || pressed.has('ShiftRight');
    speed += ((fast ? 96 : 24) - speed) * (1 - Math.exp(-7 * delta));
    const step = speed * delta / Math.max(1, Math.hypot(forward, right, rise));
    if (forward) addMotion(axes.ahead, forward * step);
    if (right) addMotion(axes.right, right * step);
    if (rise) addMotion(axes.up, rise * step);
    if (dashTravel < 50 && Number.isFinite(boostUntil)) {
      const progress = Math.min(1, (now - boostUntil) / (reduce ? 1 : 285));
      const distance = 50 * (1 - Math.pow(1 - progress, 3));
      addMotion(dashDirection, distance - dashTravel);
      dashTravel = distance;
      if (progress >= 1) root.classList.remove('is-dashing');
    }
  }

  function paintSky(axes, now) {
    if (!paintPanorama(ctx, axes, width, height, lens, yaw, pitch, now)) {
      ctx.fillStyle = '#030712';
      ctx.fillRect(0, 0, width, height);
    }
    const distantEye = eye.map(value => value * .09);
    ctx.fillStyle = '#dbedff';
    for (const star of stars) {
      const point = projectPoint(star.position, star.parallax === 1 ? eye : distantEye, axes, lens, width, height);
      if (!point || point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) continue;
      ctx.globalAlpha = star.opacity;
      ctx.fillRect(point.x, point.y, star.radius, star.radius);
    }
    ctx.globalAlpha = 1;
  }

  function paintOrbits(axes) {
    ctx.strokeStyle = '#a6bfff34';
    ctx.lineWidth = .65;
    for (const planet of planets.slice(1)) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 70; i++) {
        const angle = i * TAU / 70;
        const p = projectPoint([planet.orbit * Math.cos(angle), 0, planet.orbit * Math.sin(angle)], eye, axes, lens, width, height);
        if (!p) { started = false; continue; }
        if (started) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
        started = true;
      }
      ctx.stroke();
    }
  }

  function paintObject({ item, x, y, scale }) {
    const radius = Math.max(item.group === '太阳系' ? 2 : 3, Math.min(item.group === '太阳系' || item === selected ? 160 : 23, item.radius * scale));
    if (x + radius < 0 || x - radius > width || y + radius < 0 || y - radius > height) return;
    if (item.id === 'sun' || selected === item) {
      const isSun = item.id === 'sun';
      const glowRadius = radius * (isSun ? 2.6 : 1.6) + 3;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      glow.addColorStop(0, item.color + (isSun ? 'b8' : '70'));
      glow.addColorStop(1, item.color + '00');
      ctx.fillStyle = glow;
      ctx.fillRect(x - glowRadius, y - glowRadius, glowRadius * 2, glowRadius * 2);
    }
    if (radius >= 5 && !photos.has(item.id)) photos.set(item.id, photo(item));
    const image = photos.get(item.id);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.clip();
    ctx.fillStyle = item.color;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    if (image?.complete && image.naturalWidth) {
      const crop = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image, (image.naturalWidth - crop) / 2, (image.naturalHeight - crop) / 2, crop, crop,
        x - radius, y - radius, radius * 2, radius * 2);
    }
    const shading = ctx.createRadialGradient(x - radius * .4, y - radius * .36, 0, x + radius * .15, y + radius * .16, radius * 1.28);
    shading.addColorStop(0, '#fff8ca4a');
    shading.addColorStop(.45, '#00000000');
    shading.addColorStop(1, item.id === 'sun' ? '#ac3a3b60' : '#030617dc');
    ctx.fillStyle = shading;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
    if (item.id === 'ringplanet') {
      ctx.strokeStyle = '#e7cc9bae';
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 2.05, radius * .62, -.38, 0, TAU);
      ctx.stroke();
    }
    hits.push({ item, x, y, radius: Math.max(15, radius) });
    paintBodyName(item, x, y, radius);
  }

  function paintBodyName(item, x, y, radius) {
    if (!labels && selected !== item) return;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e1efff';
    ctx.fillText(item.name, x + radius + 5, y + 1, 125);
  }

  function paintRegionLabels(axes) {
    for (const [title, view] of views) {
      const [x, y, z] = view.center;
      const point = projectPoint([x, y + view.spread * .75 + 15, z], eye, axes, lens, width, height);
      const top = width <= 700 ? 184 : 128;
      const visible = point && point.x > 45 && point.x < width - 45 && point.y > top && point.y < height - 85;
      view.label.hidden = !visible;
      if (!visible) continue;
      view.label.style.left = point.x + 'px';
      view.label.style.top = point.y + 'px';
      view.label.classList.toggle('selected', title === region);
    }
  }

  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (document.hidden || now - lastFrame < 30) return;
    const delta = Math.min(.07, lastFrame ? (now - lastFrame) / 1000 : 0);
    lastFrame = now;
    if (!paused) worldTime += delta;
    for (const planet of planets) {
      const angle = planet.angle + worldTime * 1.2 / Math.max(12, planet.orbit);
      planet.position = [planet.orbit * Math.cos(angle), 0, planet.orbit * Math.sin(angle)];
    }
    moon.position = [
      earth.position[0] + 6 * Math.cos(worldTime * .18),
      earth.position[1] + Math.sin(worldTime * .18),
      earth.position[2] + 6 * Math.sin(worldTime * .18)
    ];
    if (transition) {
      const progress = Math.min(1, (now - transition.start) / 790);
      const mix = 1 - (1 - progress) ** 3;
      const destination = transition.body?.position || transition.to;
      pivot = transition.from.map((value, i) => value + (destination[i] - value) * mix);
      range = transition.fromRange + (transition.toRange - transition.fromRange) * mix;
      if (progress === 1) transition = null;
    }
    const axes = viewAxes(yaw, pitch);
    if (mode === 'fly') drive(axes, delta, now);
    else eye = pivot.map((value, i) => value - axes.ahead[i] * range);
    paintSky(axes, now);
    paintOrbits(axes);
    hits = [];
    objects.map(item => ({ item, point: projectPoint(item.position, eye, axes, lens, width, height) }))
      .filter(({ point }) => point)
      .sort((a, b) => b.point.depth - a.point.depth)
      .forEach(({ item, point }) => paintObject({ item, ...point }));
    paintRegionLabels(axes);
  }

  function chooseBody(item) {
    if (!item) return;
    bodySelection.choose(item.id, item.name, () => {
      stopTour();
      info.classList.remove('open');
      focus(item, false);
    });
  }

  function focus(item, showInfo = true) {
    if (!item) return;
    setMode('orbit');
    aimAt(item.position, Math.max(15, item.radius * 4.3), item);
    selected = item;
    index.classList.remove('open');
    if (!showInfo) return;
    const content = document.createElement('div');
    content.className = 'universe-info-content';
    const name = document.createElement('h2');
    name.textContent = item.name;
    const description = document.createElement('p');
    description.className = 'universe-info-desc';
    description.textContent = item.desc || item.scope || '拖动环绕天体，或打开索引前往另一个目标。';
    const close = document.createElement('button');
    close.className = 'universe-icon-button';
    close.dataset.action = 'close-compat-info';
    close.setAttribute('aria-label', '收起资料');
    close.textContent = '×';
    content.append(name, description, close);
    if (item.img) {
      const link = document.createElement('a');
      link.className = 'btn';
      link.href = '#/object/' + encodeURIComponent(item.id);
      link.textContent = '查看真实影像与资料';
      content.append(link);
    }
    info.replaceChildren(content);
    info.classList.add('open');
  }

  function aimAt(center, distance, body = null) {
    if (reduce) {
      pivot = [...center];
      range = distance;
      return;
    }
    transition = { start: performance.now(), from: pivot, to: center, fromRange: range, toRange: distance, body };
  }

  function stopTour() {
    clearInterval(tourTimer);
    tourTimer = 0;
    const button = $('[data-action="tour"]');
    button.classList.remove('active');
    button.setAttribute('aria-pressed', 'false');
  }

  function reset() {
    stopTour();
    setMode('orbit');
    bodySelection.clear();
    transition = null;
    region = '太阳系';
    currentRegion(region);
    $('#universe-context-hint').textContent = '点星区或天体切换视角';
    index.classList.remove('open');
    pivot = [0, 0, 0]; yaw = 0; pitch = -.34; range = 160; selected = null;
    info.classList.remove('open');
  }

  function focusRegion(title) {
    if (title === '太阳系') { reset(); return; }
    const view = views.get(title);
    if (!view) return;
    stopTour();
    setMode('orbit');
    bodySelection.clear();
    selected = null;
    region = title;
    currentRegion(region);
    index.classList.remove('open');
    info.classList.remove('open');
    $('#universe-context-hint').textContent = title + ' · 点天体聚焦并显示名称';
    aimAt(view.center, Math.max(115, view.spread * Math.max(2.65, 2.25 * lens / width)));
  }

  function zoom(amount) {
    if (mode === 'orbit') range = Math.max(6, Math.min(650, range * Math.exp(amount)));
    else addMotion(viewAxes(yaw, pitch).ahead, -amount * 70);
  }

  function results() {
    const term = $('#universe-search').value.trim().toLowerCase();
    const matches = objects.filter(item => (filter === 'all' || item.group === filter)
      && (item.name + ' ' + (item.en || '')).toLowerCase().includes(term));
    $('#universe-result-count').textContent = matches.length + ' 个目标';
    $('#universe-results').replaceChildren(...matches.map(item => {
      const button = document.createElement('button');
      button.className = 'universe-result';
      button.dataset.compatTarget = item.id;
      const marker = document.createElement('i');
      marker.className = 'universe-result-orb';
      const label = document.createElement('b');
      label.textContent = item.name;
      button.append(marker, label);
      return button;
    }));
  }

  const filters = ['all', '太阳系', ...categories.map(category => category.title).filter(title => views.has(title))];
  $('#universe-category').replaceChildren(...filters.map(title => {
    const button = document.createElement('button');
    button.dataset.compatCategory = title;
    button.classList.toggle('active', title === filter);
    button.textContent = title === 'all' ? '全部' : title;
    return button;
  }));
  results();
  $('#universe-search').addEventListener('input', results, { signal });

  root.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.compatTarget) chooseBody(byId.get(button.dataset.compatTarget));
    if (button.dataset.compatRegion) focusRegion(button.dataset.compatRegion);
    if (button.dataset.compatCategory) {
      filter = button.dataset.compatCategory;
      root.querySelectorAll('[data-compat-category]').forEach(item => item.classList.toggle('active', item === button));
      results();
    }
    switch (button.dataset.action) {
      case 'flight': setMode(mode === 'fly' ? 'orbit' : 'fly'); break;
      case 'browser': index.classList.toggle('open'); break;
      case 'close-browser': index.classList.remove('open'); break;
      case 'close-compat-info': info.classList.remove('open'); break;
      case 'reset': reset(); break;
      case 'tour':
        if (tourTimer) { stopTour(); break; }
        bodySelection.clear();
        info.classList.remove('open');
        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');
        focus(solar[tourIndex++ % solar.length], false);
        tourTimer = setInterval(() => focus(solar[tourIndex++ % solar.length], false), 4300);
        break;
      case 'help': help.classList.toggle('open'); break;
      case 'close-help': help.classList.remove('open'); break;
      case 'labels':
        labels = !labels; button.setAttribute('aria-pressed', String(labels)); break;
      case 'pause':
        paused = !paused; button.setAttribute('aria-pressed', String(paused));
        button.textContent = paused ? '继续运动' : '暂停运动'; break;
      case 'fullscreen':
        if (document.fullscreenElement) document.exitFullscreen?.();
        else root.requestFullscreen?.().catch(() => {});
        break;
    }
  }, { signal });

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    transition = null;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: 0 });
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
    const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other && mode === 'orbit') {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (before > 4 && after > 4) zoom(Math.log(before / after));
      other.moved += 8;
    } else {
      yaw += (mode === 'fly' ? 1 : -1) * dx * .005;
      pitch = Math.max(-1.42, Math.min(1.42, pitch - dy * .005));
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, moved: previous.moved + Math.hypot(dx, dy) });
  }, { signal });
  canvas.addEventListener('pointerup', event => {
    const previous = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (!previous || previous.moved > 8 || pointers.size) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const target = [...hits].reverse().find(hit => Math.hypot(x - hit.x, y - hit.y) < hit.radius);
    if (target) chooseBody(target.item);
  }, { signal });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => { pointers.delete(event.pointerId); }, { signal });
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    transition = null;
    zoom(event.deltaY * .0015);
  }, { passive: false, signal });
  window.addEventListener('keydown', event => {
    if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.code === 'KeyF' && !event.repeat) setMode(mode === 'fly' ? 'orbit' : 'fly');
    if (event.code === 'Escape') {
      bodySelection.clear();
      info.classList.remove('open');
      index.classList.remove('open');
      help.classList.remove('open');
    }
    if (mode === 'fly' && /^(Key[WASDQE]|ShiftLeft|ShiftRight)$/.test(event.code)) {
      pressed.add(event.code);
      event.preventDefault();
    }
  }, { signal });
  window.addEventListener('keyup', event => pressed.delete(event.code), { signal });
  window.addEventListener('blur', resetInput, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetInput(); }, { signal });
  draw(performance.now());
  if (root.dataset.initial) chooseBody(byId.get(root.dataset.initial));
  return () => {
    abort.abort();
    observer.disconnect();
    stopTour();
    cancelAnimationFrame(frame);
  };
}
