import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { createEarthGlobe } from './earth_globe.js?v=20261206-2';

const PLANETS = [
  { id: 'mercury', name: '水星', texture: 'mercury', radius: 14, size: .72, speed: .12, angle: .5, tilt: .03 },
  { id: 'venus', name: '金星', texture: 'venus_surface', radius: 20, size: 1.25, speed: .085, angle: 2.5, tilt: .05 },
  { id: 'earth', name: '地球', texture: 'earth_daymap', radius: 27, size: 1.35, speed: .065, angle: 4.1, tilt: .41 },
  { id: 'mars', name: '火星', texture: 'mars', radius: 35, size: 1, speed: .052, angle: 1.8, tilt: .44 },
  { id: 'jupiter', name: '木星', texture: 'jupiter', radius: 48, size: 4.1, speed: .028, angle: 5.1, tilt: .05 },
  { id: 'ringplanet', name: '土星', texture: 'saturn', radius: 64, size: 3.55, speed: .021, angle: 2.9, tilt: .47, rings: true },
  { id: 'uranus', name: '天王星', texture: 'uranus', radius: 80, size: 2.05, speed: .015, angle: .2, tilt: 1.71, rings: true },
  { id: 'neptune', name: '海王星', texture: 'neptune', radius: 95, size: 1.95, speed: .012, angle: 3.7, tilt: .49 },
  { id: 'pluto', name: '冥王星', radius: 111, size: .62, speed: .009, angle: 5.7, tilt: .9 }
];

const SATELLITES = [
  { id: 'moon', name: '月球', parent: 'earth', texture: 'moon', distance: 2.65, size: .36, speed: .28 },
  { id: 'europa', name: '木卫二', parent: 'jupiter', distance: 6.25, size: .32, speed: .22, color: '#cbb89b' },
  { id: 'enceladus', name: '土卫二', parent: 'ringplanet', distance: 6.8, size: .2, speed: .3, color: '#dce8ed' }
];

const EXTRAS = {
  sun: {
    id: 'sun', name: '太阳', en: 'THE SUN', cat: '太阳系', type: 'G 型主序星',
    meta: '直径约 139 万公里 · 表面约 5500°C', dist: '距地球约 1.496 亿公里',
    desc: '太阳集中了太阳系约 99.86% 的质量。核心的氢不断聚变为氦，释放的能量经过漫长旅程抵达表面，再用约 8 分 20 秒抵达地球。',
    quote: '我们见到的每一束日光，都是一颗恒星刚刚寄出的信。'
  },
  earth: {
    id: 'earth', name: '地球', en: 'EARTH · OUR PALE BLUE DOT', cat: '行星世界', type: '类地行星',
    meta: '直径 12,742 公里 · 目前已知唯一存在生命的世界', dist: '距太阳约 1.496 亿公里',
    desc: '液态水覆盖约 71% 的表面，大气与磁场共同守护着这颗蓝色行星。从这里出发，人类已经能把目光送到可观测宇宙的边缘。',
    quote: '所有你认识的人，都曾生活在这粒悬浮于阳光中的微尘上。'
  }
};

const REGIONS = [
  { title: '恒星摇篮', center: [-1, 1, -1], color: '#75cfff' },
  { title: '星云余烬', center: [1, 1, -1], color: '#e7a3ff' },
  { title: '星系之舞', center: [-1, -1, -1], color: '#98b7ff' },
  { title: '引力深渊', center: [1, -1, -1], color: '#ffb477' },
  { title: '静默旅人', center: [-1, 1, 1], color: '#b8d8e8' },
  { title: '深空之境', center: [1, 1, 1], color: '#a9a3ff' },
  { title: '星团集萃', center: [0, -1, 1], color: '#ffe4ae' }
];

const TOUR = ['ringplanet', 'orion', 'andromeda', 'blackhole', 'pillar', 'hudf', 'earth'];
const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function seeded(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surfaceTexture(colors, seed = 9) {
  const random = seeded(seed);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 512);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 3800; i++) {
    const x = random() * 1024;
    const y = random() * 512;
    const r = 1 + random() * 24;
    ctx.globalAlpha = .025 + random() * .1;
    ctx.fillStyle = random() > .5 ? '#fff4dc' : '#382b2a';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 2.4, r, random(), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function glowTexture(color = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, color);
  gradient.addColorStop(.12, color);
  gradient.addColorStop(.35, `${color}66`);
  gradient.addColorStop(1, `${color}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function ringTexture(inner, outer, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const random = seeded(27);
  for (let r = inner; r < outer; r += .6) {
    const gap = (r > 345 && r < 369) || (r > 416 && r < 424);
    ctx.globalAlpha = gap ? .035 : .18 + random() * .52;
    ctx.strokeStyle = color;
    ctx.lineWidth = .8 + random() * 1.8;
    ctx.beginPath();
    ctx.arc(512, 512, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

function celestialKind(body) {
  const text = `${body.id} ${body.cat || ''} ${body.type || ''} ${body.art || ''}`;
  if (/quasar|类星体|3c273/.test(text)) return 'quasar';
  if (/blackhole|黑洞|phoenixa|sgra|ngc1277/.test(text)) return 'blackhole';
  if (/deepfield|hudf|深空之境/.test(text)) return 'deepfield';
  if (/星团|cluster|pleiades|omegacen/.test(text)) return 'cluster';
  if (/星系|galaxy|milkyway|lmc|smc/.test(text)) return 'galaxy';
  return 'nebula';
}

function particleField(count, size, opacity, sample, palette, map) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const point = sample(i, count);
    positions.set(point.slice(0, 3), i * 3);
    const color = palette[point[3] ?? i % palette.length];
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size, map, vertexColors: true, transparent: true, opacity, toneMapped: false,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  }));
}

function createDeepModel(body, baseColor, particleMap) {
  const seed = [...body.id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const random = seeded(seed * 97);
  const kind = celestialKind(body);
  const base = new THREE.Color(baseColor);
  const palette = [base, new THREE.Color('#ef70b5'), new THREE.Color('#65baff'), new THREE.Color('#ffda91'), new THREE.Color('#9d83ff')];
  const detail = innerWidth < 700 ? .42 : .8;
  const group = new THREE.Group();
  let size = 10;
  const gaussian = () => random() + random() + random() - 1.5;
  const glow = (color, scale, opacity = .4) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: particleMap, color, transparent: true, opacity, toneMapped: false,
      depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sprite.scale.set(scale, scale, 1);
    group.add(sprite);
    return sprite;
  };

  if (kind === 'galaxy') {
    const arms = 3 + Math.floor(random() * 3);
    const spiralSample = (i) => {
      const radius = Math.pow(random(), .62) * 10;
      const angle = (i % arms) / arms * Math.PI * 2 + radius * .56 + gaussian() * .2;
      return [Math.cos(angle) * radius, gaussian() * (1.2 - radius * .075), Math.sin(angle) * radius, radius < 2 ? 3 : i % 3];
    };
    group.add(particleField(Math.floor(2700 * detail), .2, .78, spiralSample, palette, particleMap));
    group.add(particleField(Math.floor(1250 * detail), 1.4, .16, (i) => {
      const point = spiralSample(i);
      point[1] *= .5;
      return point;
    }, palette, particleMap));
    const core = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffe3ad', toneMapped: false }));
    group.add(core);
    glow('#ffd08b', 5.5, .48);
    group.rotation.set(.35 + random() * .9, random() * 3, random() * .35);
    size = 11.5;
  } else if (kind === 'cluster') {
    group.add(particleField(Math.floor(1150 * detail), .28, .9, () => {
      const radius = Math.pow(random(), 2.1) * 8.5;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      return [radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta), random() > .7 ? 3 : 2];
    }, palette, particleMap));
    glow('#d7e7ff', 9, .17);
    size = 9.5;
  } else if (kind === 'blackhole') {
    const horizon = new THREE.Mesh(new THREE.SphereGeometry(2.35, 36, 24), new THREE.MeshBasicMaterial({ color: '#000000' }));
    group.add(horizon);
    const disk = new THREE.Group();
    disk.rotation.x = 1.12;
    disk.add(particleField(Math.floor(1500 * detail), .26, .82, () => {
      const radius = 2.8 + Math.pow(random(), .7) * 4.8;
      const angle = random() * Math.PI * 2;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius, gaussian() * .15, radius < 4 ? 3 : 1];
    }, [new THREE.Color('#fff0c2'), new THREE.Color('#ffad54'), new THREE.Color('#ff6178'), new THREE.Color('#b9a2ff')], particleMap));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, .16, 12, 96), new THREE.MeshBasicMaterial({ color: '#fff0c2', transparent: true, opacity: .85 }));
    disk.add(ring);
    group.add(disk);
    glow('#ff9b55', 15, .24);
    size = 8.5;
  } else if (kind === 'quasar') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), new THREE.MeshBasicMaterial({ color: '#f4ecff' }));
    group.add(core);
    const disk = new THREE.Mesh(new THREE.TorusGeometry(3.1, .52, 18, 100), new THREE.MeshBasicMaterial({ color: '#b5a0ff', transparent: true, opacity: .75 }));
    disk.rotation.x = 1.28;
    group.add(disk);
    const jetMaterial = new THREE.MeshBasicMaterial({ color: '#75cfff', transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false });
    const upperJet = new THREE.Mesh(new THREE.ConeGeometry(.7, 12, 20, 1, true), jetMaterial);
    upperJet.position.y = 6.5;
    const lowerJet = upperJet.clone();
    lowerJet.position.y = -6.5;
    lowerJet.rotation.z = Math.PI;
    group.add(upperJet, lowerJet);
    glow('#b4a4ff', 13, .5);
    size = 13;
  } else if (kind === 'deepfield') {
    for (let g = 0; g < 11; g++) {
      const galaxy = particleField(120, .26, .88, (i) => {
        const radius = Math.pow(random(), .7) * 1.6;
        const angle = (i % 3) * Math.PI * 2 / 3 + radius * 1.8;
        return [Math.cos(angle) * radius, gaussian() * .12, Math.sin(angle) * radius, g % palette.length];
      }, palette, particleMap);
      galaxy.position.set(gaussian() * 5.5, gaussian() * 4.5, gaussian() * 4);
      galaxy.rotation.set(random() * 2, random() * 2, random() * 2);
      group.add(galaxy);
    }
    size = 10;
  } else {
    const cloudSampler = (spread = 1) => {
      const lobe = Math.floor(random() * 4);
      const angle = lobe / 4 * Math.PI * 2 + .4;
      const distance = 2.2 + random() * 3.8;
      return [
        (Math.cos(angle) * distance + gaussian() * 3.1) * spread,
        (gaussian() * 4.1 + Math.sin(angle * 2) * 1.5) * spread,
        (Math.sin(angle) * distance + gaussian() * 3.2) * spread,
        lobe % palette.length
      ];
    };
    group.add(particleField(Math.floor(2300 * detail), .43, .48, () => cloudSampler(), palette, particleMap));
    group.add(particleField(Math.floor(1050 * detail), 1.4, .075, () => cloudSampler(1.25), palette, particleMap));
    group.add(particleField(70, .62, .95, () => [gaussian() * 4, gaussian() * 4, gaussian() * 4, 3], palette, particleMap));
    glow(baseColor, 17, .1);
    group.rotation.set(random() * .7, random() * 3, random() * .5);
    size = 11;
  }

  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(size, 16, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  group.add(hit);
  return { group, hit, size, kind, spin: .006 + random() * .012 };
}

function makeStars(count, minRadius, maxRadius, size, seed) {
  const random = seeded(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [new THREE.Color('#c5dcff'), new THREE.Color('#ffffff'), new THREE.Color('#ffe2bc'), new THREE.Color('#9abfff')];
  for (let i = 0; i < count; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(2 * random() - 1);
    const radius = minRadius + random() * (maxRadius - minRadius);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    const color = palette[Math.floor(random() * palette.length)];
    colors.set([color.r, color.g, color.b], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size, vertexColors: true, transparent: true, opacity: .88,
    sizeAttenuation: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
}

function orbitLine(radius, opacity = .16) {
  const points = [];
  for (let i = 0; i < 160; i++) {
    const a = i / 160 * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color: '#6090a8', transparent: true, opacity, depthWrite: false })
  );
}

export function mountUniverse(root, bodies, categories) {
  const stage = root.querySelector('#universe-stage');
  const labelsLayer = root.querySelector('#universe-labels');
  const info = root.querySelector('#universe-info');
  const tooltip = root.querySelector('#universe-tooltip');
  const loading = root.querySelector('#universe-loading');
  const progress = root.querySelector('#universe-progress');
  const photo = root.querySelector('#universe-photo');
  const photoImage = root.querySelector('#universe-photo-image');
  const photoBackdrop = root.querySelector('#universe-photo-backdrop');
  let photoMotion = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = innerWidth < 700 || matchMedia('(pointer: coarse)').matches;
  const abort = new AbortController();
  const { signal } = abort;
  const byId = new Map(bodies.map(body => [body.id, body]));
  const indexedBodies = [EXTRAS.earth, EXTRAS.sun, ...bodies];
  const targets = new Map();
  const pickables = [];
  const spinners = [];
  const orbiters = [];
  const movingLabels = [];
  const pressed = new Set();
  const mobileMoves = new Set();
  const onActivate = (button, callback) => {
    let lastActivation = -Infinity;
    const activate = event => {
      const now = performance.now();
      if (now - lastActivation < 500) return;
      lastActivation = now;
      callback(event);
    };
    button.addEventListener('pointerup', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      activate(event);
    }, { signal });
    button.addEventListener('touchend', event => {
      event.preventDefault();
      activate(event);
    }, { signal });
    button.addEventListener('click', activate, { signal });
  };
  const clock = new THREE.Clock();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const worldPosition = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const cameraDirection = new THREE.Vector3();
  const toObject = new THREE.Vector3();
  let renderer;

  try {
    renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
  } catch (error) {
    loading.innerHTML = '<div class="universe-load-mark"></div><p>当前设备无法启动三维星域</p><span>请开启浏览器硬件加速，或返回天体库欣赏影像。</span><a class="btn" href="#/catalog">返回天体库</a>';
    loading.classList.add('failed');
    return () => abort.abort();
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.domElement.setAttribute('aria-label', '可拖动、缩放和点击的三维宇宙');
  renderer.domElement.setAttribute('role', 'img');
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010207');
  const camera = new THREE.PerspectiveCamera(52, 1, .08, 3500);
  const homePosition = new THREE.Vector3(0, 78, 151);
  const homeTarget = new THREE.Vector3(0, 0, -5);
  camera.position.copy(homePosition);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(homeTarget);
  controls.enableDamping = true;
  controls.dampingFactor = .055;
  controls.rotateSpeed = .55;
  controls.zoomSpeed = .75;
  controls.minDistance = 2.3;
  controls.maxDistance = 690;
  controls.enablePan = true;
  controls.panSpeed = .65;
  controls.update();

  scene.add(makeStars(mobile ? 4500 : 7500, 500, 1650, 1.25, 17));
  scene.add(makeStars(mobile ? 700 : 1300, 400, 1300, 2.15, 51));
  scene.add(new THREE.AmbientLight('#a1b7d1', .82));
  const sunlight = new THREE.PointLight('#fff0d2', 3.1, 0, 0);
  scene.add(sunlight);
  const rimLight = new THREE.DirectionalLight('#9ab8e5', .72);
  rimLight.position.set(30, 80, 130);
  scene.add(rimLight);

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    progress.style.width = `${Math.max(8, loaded / total * 100)}%`;
  };
  manager.onLoad = () => {
    progress.style.width = '100%';
    loading.classList.add('loaded');
    root.classList.add('is-ready');
  };
  const textureLoader = new THREE.TextureLoader(manager);
  const loadTexture = (path, loader = textureLoader) => {
    const source = mobile
      ? path.replace('assets/textures/2k_', 'assets/textures/mobile/1k_').replace(/\.jpg$/, '.webp')
      : path;
    const texture = loader.load(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  };
  const solarGlow = glowTexture('#ffd19a');
  const blueGlow = glowTexture('#7bdcff');
  const particleDot = glowTexture('#ffffff');
  loading.querySelector('span').textContent = '正在点亮恒星与星系';

  function addTarget(id, object, data, size, kind) {
    object.userData.targetId = id;
    targets.set(id, { id, object, data, size, kind });
    pickables.push(object);
    const label = document.createElement('span');
    label.className = `universe-object-label ${kind}`;
    label.textContent = data.name;
    label.dataset.target = id;
    labelsLayer.appendChild(label);
    movingLabels.push({ id, object, label, kind });
    return object;
  }

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, mobile ? 40 : 56, mobile ? 28 : 40),
    new THREE.MeshBasicMaterial({ map: loadTexture('assets/textures/2k_sun.jpg'), color: '#ffd4a0' })
  );
  sun.rotation.z = .12;
  scene.add(sun);
  addTarget('sun', sun, EXTRAS.sun, 5.2, 'planet');
  spinners.push({ object: sun, speed: .018 });
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: solarGlow, color: '#ffc06a', transparent: true, opacity: .65,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sunHalo.scale.set(28, 28, 1);
  scene.add(sunHalo);
  const sunCorona = sunHalo.clone();
  sunCorona.material = sunHalo.material.clone();
  sunCorona.material.opacity = .16;
  sunCorona.scale.set(46, 46, 1);
  scene.add(sunCorona);

  const anchors = new Map();
  const orbitalPaths = new THREE.Group();
  scene.add(orbitalPaths);
  for (const config of PLANETS) {
    orbitalPaths.add(orbitLine(config.radius));
    const pivot = new THREE.Group();
    pivot.rotation.y = config.angle;
    scene.add(pivot);
    const anchor = new THREE.Group();
    anchor.position.x = config.radius;
    pivot.add(anchor);
    anchors.set(config.id, anchor);
    orbiters.push({ object: pivot, speed: config.speed, angle: config.angle });

    const data = byId.get(config.id) || EXTRAS[config.id];
    const map = config.texture
      ? loadTexture(`assets/textures/2k_${config.texture}.jpg`)
      : surfaceTexture(['#7b6b62', '#c1ac92', '#a79789', '#6d6464'], 41);
    const material = new THREE.MeshStandardMaterial({ map, roughness: .94, metalness: 0 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(config.size, mobile ? 36 : 48, mobile ? 24 : 32), material);
    mesh.rotation.z = config.tilt;
    mesh.rotation.y = config.angle;
    anchor.add(mesh);
    addTarget(config.id, mesh, { ...data, name: config.name }, config.size * (config.rings ? 2.35 : 1), 'planet');
    spinners.push({ object: mesh, speed: config.id === 'jupiter' ? .065 : .035 });

    if (config.rings) {
      const isSaturn = config.id === 'ringplanet';
      const inner = config.size * (isSaturn ? 1.25 : 1.55);
      const outer = config.size * (isSaturn ? 2.25 : 1.95);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 160),
        new THREE.MeshBasicMaterial({
          map: ringTexture(isSaturn ? 295 : 370, 505, isSaturn ? '#d6c19c' : '#b8d8da'),
          transparent: true, opacity: isSaturn ? .92 : .42, side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.rotation.z = config.tilt;
      anchor.add(ring);
    }
  }

  for (const config of SATELLITES) {
    const data = byId.get(config.id);
    if (!data) continue;
    const map = config.texture
      ? loadTexture(`assets/textures/2k_${config.texture}.jpg`)
      : surfaceTexture([config.color, '#ddd8c8', config.color], config.id.length * 7);
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(config.size, 28, 20),
      new THREE.MeshStandardMaterial({ map, roughness: 1 })
    );
    anchors.get(config.parent).add(moon);
    addTarget(config.id, moon, { ...data, name: config.name }, config.size, 'planet');
    orbiters.push({ object: moon, speed: config.speed, satellite: true, distance: config.distance, phase: config.id.length });
  }

  const random = seeded(105);
  const asteroidGeometry = new THREE.DodecahedronGeometry(1, 0);
  const asteroidMaterial = new THREE.MeshStandardMaterial({ color: '#6f7278', roughness: 1 });
  const asteroidCount = mobile ? 650 : 1100;
  const asteroids = new THREE.InstancedMesh(asteroidGeometry, asteroidMaterial, asteroidCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < asteroidCount; i++) {
    const angle = random() * Math.PI * 2;
    const radius = 39 + random() * 4.5;
    dummy.position.set(Math.cos(angle) * radius, (random() - .5) * 1.8, Math.sin(angle) * radius);
    dummy.rotation.set(random() * 3, random() * 3, random() * 3);
    dummy.scale.setScalar(.035 + random() * .105);
    dummy.updateMatrix();
    asteroids.setMatrixAt(i, dummy.matrix);
  }
  scene.add(asteroids);

  const represented = new Set([...PLANETS.map(p => p.id), ...SATELLITES.map(s => s.id)]);
  const regionViews = new Map();
  for (const region of REGIONS) {
    const items = bodies.filter(body => body.cat === region.title && !represented.has(body.id));
    if (!items.length) continue;
    const center = new THREE.Vector3(...region.center).normalize().multiplyScalar(275);
    regionViews.set(region.title, { center, radius: 65 });
    const regionLabel = document.createElement('button');
    regionLabel.type = 'button';
    regionLabel.className = 'universe-region-label';
    regionLabel.setAttribute('aria-label', `前往${region.title}专题星域`);
    regionLabel.innerHTML = `<span>${esc(categories.find(c => c.title === region.title)?.en || 'DEEP SPACE')}</span><b>${esc(region.title)}</b><small>点击进入专题</small>`;
    labelsLayer.appendChild(regionLabel);
    onActivate(regionLabel, () => focusRegion(region.title));
    movingLabels.push({ id: region.title, object: null, fixed: center.clone().add(new THREE.Vector3(0, 52 + Math.sqrt(items.length) * 9, 0)), label: regionLabel, kind: 'region' });

    items.forEach((body, index) => {
      const angle = index * 2.399963;
      const radius = 25 + Math.sqrt(index) * 16;
      const position = center.clone().add(new THREE.Vector3(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius * .75,
        Math.sin(index * 1.73) * 35
      ));
      const model = createDeepModel(body, region.color, particleDot);
      model.group.position.copy(position);
      scene.add(model.group);
      addTarget(body.id, model.hit, body, model.size, 'deep');
      spinners.push({ object: model.group, speed: model.spin });
      const view = regionViews.get(region.title);
      view.radius = Math.max(view.radius, position.distanceTo(center) + model.size);
    });
  }

  let mode = 'orbit';
  loading.querySelector('span').textContent = '正在连接星际航线';
  let selectedId = null;
  let hoveredId = null;
  let labelsVisible = true;
  let paused = reducedMotion;
  let touring = false;
  let tourTimer = 0;
  let tourIndex = 0;
  let tween = null;
  let yaw = 0;
  let pitch = 0;
  let lookDragging = false;
  let pointerStart = null;
  let lastPointer = null;
  let lastFrame = 0;
  let frameId = 0;
  let disposed = false;
  let filterCategory = 'all';
  let immersive = false;

  const selectionRing = new THREE.Sprite(new THREE.SpriteMaterial({
    map: blueGlow, color: '#73eaff', transparent: true, opacity: .28,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  selectionRing.visible = false;
  scene.add(selectionRing);

  const globe = createEarthGlobe({ renderer, camera, controls, root, onActivate, signal, reducedMotion });

  function hideRealPhoto() {
    root.classList.remove('show-real-photo');
    photo.classList.remove('open', 'image-ready');
    photoMotion?.cancel();
    photoMotion = null;
  }

  function showRealPhoto() {
    const body = targets.get(selectedId)?.data;
    if (!body?.img || globe.active) return;
    const source = `assets/img/${body.img}.webp`;
    photo.classList.remove('image-ready');
    photoImage.src = source;
    photoImage.alt = `${body.name}的真实天文观测影像`;
    photoBackdrop.style.backgroundImage = `url("${source}")`;
    root.querySelector('#universe-photo-scope').textContent = body.scope || body.meta || '';
    photo.classList.add('open');
    root.classList.add('show-real-photo');
    photoImage.onload = () => photo.classList.add('image-ready');
    if (photoImage.complete && photoImage.naturalWidth) photo.classList.add('image-ready');
    photoMotion?.cancel();
    if (!reducedMotion) {
      photoMotion = photoImage.animate([
        { transform: 'scale(1.005) translate3d(-.25%, .15%, 0)', filter: 'saturate(1.1) contrast(1.035) brightness(.97)' },
        { transform: 'scale(1.065) translate3d(.45%, -.35%, 0)', filter: 'saturate(1.2) contrast(1.065) brightness(1.055)' }
      ], { duration: 36000, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
  }

  function setImmersionInfo(open) {
    root.classList.toggle('show-immersion-info', open);
    root.querySelector('[data-action="immersion-info"]').setAttribute('aria-expanded', String(open));
    if (open) showRealPhoto();
    else if (!root.classList.contains('photo-immersing')) hideRealPhoto();
  }

  function enterPhotoImmersion() {
    const target = targets.get(selectedId);
    if (!target?.data.img || globe.active) return;
    stopTour();
    immersive = true;
    root.classList.add('is-immersing', 'photo-immersing');
    root.querySelector('#universe-browser').classList.remove('open');
    root.querySelector('#universe-help').classList.remove('open');
    root.querySelector('.universe-immersion-caption > span').textContent = 'REAL OBSERVATION · 真实观测影像';
    root.querySelector('.universe-immersion > p').textContent = '缓慢推进 · 光影流动 · Esc 返回星域';
    setImmersionInfo(false);
    showRealPhoto();
  }

  function objectPosition(target, out = new THREE.Vector3()) {
    return target.object.getWorldPosition(out);
  }

  function select(id, showInfo = true) {
    const target = targets.get(id);
    if (!target) return;
    selectedId = id;
    root.querySelectorAll('.universe-result').forEach(button => button.classList.toggle('selected', button.dataset.id === id));
    movingLabels.forEach(item => item.label.classList.toggle('selected', item.id === id));
    selectionRing.visible = !immersive;
    selectionRing.scale.setScalar(target.size * (target.kind === 'deep' ? 2.6 : 3.2));
    root.querySelector('#universe-immersion-title').textContent = target.data.name;
    if (!showInfo) return;
    const body = target.data;
    info.classList.toggle('has-photo', Boolean(body.img));
    info.innerHTML = `
      <button class="universe-icon-button universe-info-close" aria-label="关闭天体详情">×</button>
      ${body.img ? `<div class="universe-info-image-wrap"><img class="universe-info-image" src="assets/img/${esc(body.img)}.webp" alt="${esc(body.name)}真实观测影像"><span>REAL OBSERVATION · 真实观测影像</span></div>` : ''}
      <div class="universe-info-content">
        <p class="universe-eyebrow">${esc(body.cat || body.type || '天体')} · ${target.kind === 'deep' ? '三维构象 / 真实影像' : '太阳系'}</p>
        <h2>${esc(body.name)}</h2>
        <p class="universe-info-en">${esc(body.en || '')}</p>
        <p class="universe-info-meta">${esc(body.dist || body.meta || '')}</p>
        ${id === 'earth' ? '<p class="universe-earth-info-tip">地球仪中的国家、城市、道路与地名会随放大逐级变详细。点击“定位我的位置”并授权后，镜头会飞向你的所在地。</p>' : ''}
        ${body.quote ? `<blockquote>${esc(body.quote)}</blockquote>` : ''}
        <p class="universe-info-desc">${esc(body.desc || '')}</p>
        <div class="universe-info-actions">
          <button class="btn primary small" data-approach="${esc(id)}">${id === 'earth' ? '探索地球仪' : '沉浸观赏'}</button>
          ${id === 'earth' ? '<button class="btn small" data-earth-info-locate>定位我的位置</button>' : ''}
          ${byId.has(id) ? `<a class="btn small" href="#/object/${encodeURIComponent(id)}">完整档案</a>` : ''}
        </div>
        ${body.credit ? `<p class="universe-credit">星域三维形体仅用于选星导航 · 原始影像：${esc(body.credit.artist)} · ${esc(body.credit.license)}</p>` : ''}
      </div>`;
    info.classList.add('open');
    onActivate(info.querySelector('.universe-info-close'), closeInfo);
    onActivate(info.querySelector('[data-approach]'), () => {
      if (id === 'earth') flyTo(id, true);
      else if (body.img) enterPhotoImmersion();
      else flyTo(id, true);
    });
    if (id === 'earth') onActivate(info.querySelector('[data-earth-info-locate]'), () => {
      setImmersionInfo(false);
      globe.locate();
    });
  }

  function closeInfo() {
    info.classList.remove('open');
    if (root.classList.contains('photo-immersing')) {
      setImmersionInfo(false);
      return;
    }
    setImmersionInfo(false);
    if (immersive) return;
    selectedId = null;
    selectionRing.visible = false;
    movingLabels.forEach(item => item.label.classList.remove('selected'));
    root.querySelectorAll('.universe-result').forEach(button => button.classList.remove('selected'));
  }

  function stopTour() {
    touring = false;
    clearTimeout(tourTimer);
    root.querySelector('[data-action="tour"]').classList.remove('active');
    root.querySelector('[data-action="tour"]').setAttribute('aria-pressed', 'false');
  }

  function setMode(nextMode) {
    if (globe.active) return;
    mode = nextMode;
    stopTour();
    root.dataset.mode = mode;
    controls.enabled = mode === 'orbit';
    root.querySelectorAll('[data-mode]').forEach(button => {
      const active = button.dataset.mode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (mode === 'fly') {
      tween = null;
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      pitch = euler.x;
      yaw = euler.y;
      root.querySelector('#universe-flight-pad').classList.add('visible');
      root.querySelector('#universe-context-hint').textContent = '拖动转向 · 滚轮推进 · WASD 移动 · QE 升降';
    } else {
      pressed.clear();
      mobileMoves.clear();
      controls.target.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(25));
      controls.update();
      root.querySelector('#universe-flight-pad').classList.remove('visible');
      root.querySelector('#universe-context-hint').textContent = '拖动环绕 · 滚轮缩放 · 点击天体 · 沉浸观赏';
    }
  }

  function openTarget(id) {
    const target = targets.get(id);
    if (!target) return;
    flyTo(id, id === 'earth' || !target.data.img);
  }

  function flyTo(id, immersiveView = false) {
    const target = targets.get(id);
    if (!target) return;
    const useGlobe = id === 'earth' && immersiveView;
    if (globe.active && !useGlobe) globe.exit();
    immersive = immersiveView;
    root.classList.remove('photo-immersing');
    root.classList.toggle('is-earth', useGlobe);
    root.querySelector('[data-action="immersion-info"]').textContent = useGlobe ? '地球简介' : '天体资料';
    root.querySelector('.universe-immersion-caption > span').textContent = useGlobe ? 'INTERACTIVE EARTH' : 'NOW EXPLORING';
    root.querySelector('.universe-immersion > p').textContent = useGlobe ? '拖动旋转 · 双指 / 滚轮缩放 · Esc 返回' : '拖动环绕 · 双指 / 滚轮缩放 · Esc 返回';
    hideRealPhoto();
    orbitalPaths.visible = !immersive;
    for (const target of targets.values()) {
      if (target.kind === 'deep') target.object.parent.visible = !immersive || target.id === id;
    }
    root.classList.toggle('is-immersing', immersive);
    root.classList.remove('show-immersion-info');
    root.querySelector('[data-action="immersion-info"]').setAttribute('aria-expanded', 'false');
    if (immersive) {
      root.querySelector('#universe-browser').classList.remove('open');
      root.querySelector('#universe-help').classList.remove('open');
    }
    stopTour();
    if (mode !== 'orbit') setMode('orbit');
    select(id);
    selectionRing.visible = !immersive;
    if (useGlobe) {
      tween = null;
      globe.enter();
      return;
    }
    if (target.data.img && !immersiveView) showRealPhoto();
    const destinationTarget = objectPosition(target);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5));
    const fitted = Math.max(target.size / tan, target.size / (tan * camera.aspect)) * 1.25;
    const distance = immersiveView
      ? Math.max(fitted, 3.2)
      : Math.max(fitted * .78, target.kind === 'deep' ? 24 : 3.2);
    const offset = new THREE.Vector3(distance * .18, distance * .2, distance);
    const destination = destinationTarget.clone().add(offset);
    tween = {
      start: performance.now(), duration: reducedMotion ? 1 : 1900,
      fromPosition: camera.position.clone(), toPosition: destination,
      fromTarget: controls.target.clone(), toTarget: destinationTarget.clone()
    };
  }

  function exitImmersion() {
    globe.exit();
    immersive = false;
    orbitalPaths.visible = true;
    for (const target of targets.values()) {
      if (target.kind === 'deep') target.object.parent.visible = true;
    }
    root.classList.remove('is-immersing', 'is-earth', 'photo-immersing', 'show-immersion-info');
    hideRealPhoto();
    resetView();
  }

  function resetView() {
    globe.exit();
    root.classList.remove('is-earth');
    stopTour();
    if (mode !== 'orbit') setMode('orbit');
    closeInfo();
    tween = {
      start: performance.now(), duration: reducedMotion ? 1 : 1700,
      fromPosition: camera.position.clone(), toPosition: homePosition.clone(),
      fromTarget: controls.target.clone(), toTarget: homeTarget.clone()
    };
  }

  function focusRegion(title) {
    const view = regionViews.get(title);
    if (!view) return;
    if (globe.active) globe.exit();
    immersive = false;
    root.classList.remove('is-immersing', 'is-earth', 'photo-immersing', 'show-immersion-info', 'show-real-photo');
    orbitalPaths.visible = true;
    for (const target of targets.values()) {
      if (target.kind === 'deep') target.object.parent.visible = true;
    }
    if (mode !== 'orbit') setMode('orbit');
    stopTour();
    closeInfo();
    root.querySelector('#universe-browser').classList.remove('open');
    movingLabels.forEach(item => item.label.classList.toggle('selected', item.id === title));
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5));
    const distance = Math.max(view.radius / tan, view.radius / (tan * camera.aspect)) * 1.16;
    tween = {
      start: performance.now(), duration: reducedMotion ? 1 : 1900,
      fromPosition: camera.position.clone(),
      toPosition: view.center.clone().add(new THREE.Vector3(distance * .18, distance * .3, distance)),
      fromTarget: controls.target.clone(), toTarget: view.center.clone()
    };
    root.querySelector('#universe-context-hint').textContent = `${title} · 点击天体沉浸观赏，或选择其他专题`;
  }

  function toggleTour() {
    if (touring) {
      stopTour();
      return;
    }
    if (mode !== 'orbit') setMode('orbit');
    touring = true;
    root.querySelector('[data-action="tour"]').classList.add('active');
    root.querySelector('[data-action="tour"]').setAttribute('aria-pressed', 'true');
    const visit = () => {
      if (!touring || disposed) return;
      const id = TOUR[tourIndex++ % TOUR.length];
      flyTo(id);
      touring = true;
      root.querySelector('[data-action="tour"]').classList.add('active');
      root.querySelector('[data-action="tour"]').setAttribute('aria-pressed', 'true');
      tourTimer = setTimeout(visit, 7800);
    };
    visit();
  }

  function updateResults() {
    const query = root.querySelector('#universe-search').value.trim().toLowerCase();
    const list = indexedBodies.filter(body => {
      const categoryMatches = filterCategory === 'all' || body.cat === filterCategory;
      const haystack = `${body.name} ${body.en} ${body.type} ${body.con} ${body.meta} ${body.scope}`.toLowerCase();
      return categoryMatches && (!query || haystack.includes(query));
    });
    const results = root.querySelector('#universe-results');
    results.innerHTML = list.length ? list.map(body => `
      <button class="universe-result ${selectedId === body.id ? 'selected' : ''}" data-id="${esc(body.id)}">
        <span class="universe-result-orb ${celestialKind(body)}" aria-hidden="true"></span>
        <span><b>${esc(body.name)}</b><small>${esc(body.cat)} · ${esc(body.type || body.scope)}</small></span>
        <i>前往</i>
      </button>`).join('') : '<p class="universe-empty">这片星域没有找到匹配的天体。</p>';
    results.querySelectorAll('[data-id]').forEach(button => {
      onActivate(button, () => {
        openTarget(button.dataset.id);
        root.querySelector('#universe-browser').classList.remove('open');
      });
    });
    root.querySelector('#universe-result-count').textContent = `${list.length} 个目标`;
  }

  root.querySelector('#universe-category').innerHTML = ['all', ...categories.map(c => c.title)].map(title =>
    `<button class="${title === filterCategory ? 'active' : ''}" data-category="${esc(title)}">${title === 'all' ? '全部' : esc(title)}</button>`
  ).join('');
  root.querySelectorAll('[data-category]').forEach(button => onActivate(button, () => {
    filterCategory = button.dataset.category;
    root.querySelectorAll('[data-category]').forEach(item => item.classList.toggle('active', item === button));
    updateResults();
  }));
  root.querySelector('#universe-search').addEventListener('input', updateResults, { signal });
  updateResults();

  root.querySelectorAll('[data-action]').forEach(button => onActivate(button, () => {
    const action = button.dataset.action;
    if (action === 'browser') root.querySelector('#universe-browser').classList.toggle('open');
    if (action === 'close-browser') root.querySelector('#universe-browser').classList.remove('open');
    if (action === 'reset') resetView();
    if (action === 'exit-immersion') exitImmersion();
    if (action === 'immersion-info') {
      setImmersionInfo(!root.classList.contains('show-immersion-info'));
    }
    if (action === 'tour') toggleTour();
    if (action === 'labels') {
      labelsVisible = !labelsVisible;
      button.classList.toggle('active', labelsVisible);
      button.setAttribute('aria-pressed', String(labelsVisible));
      labelsLayer.classList.toggle('hidden', !labelsVisible);
    }
    if (action === 'pause') {
      paused = !paused;
      button.classList.toggle('active', paused);
      button.setAttribute('aria-pressed', String(paused));
      button.textContent = paused ? '继续运动' : '暂停运动';
    }
    if (action === 'help') root.querySelector('#universe-help').classList.toggle('open');
    if (action === 'close-help') root.querySelector('#universe-help').classList.remove('open');
    if (action === 'fullscreen') {
      if (document.fullscreenElement) document.exitFullscreen?.();
      else root.requestFullscreen?.().catch(() => {});
    }
  }));
  root.querySelectorAll('[data-mode]').forEach(button => onActivate(button, () => setMode(button.dataset.mode)));
  root.querySelector('[data-action="labels"]').classList.add('active');
  root.querySelector('[data-action="labels"]').setAttribute('aria-pressed', 'true');
  root.querySelector('[data-action="pause"]').textContent = paused ? '继续运动' : '暂停运动';
  root.querySelector('[data-action="pause"]').classList.toggle('active', paused);
  root.querySelector('[data-action="pause"]').setAttribute('aria-pressed', String(paused));

  function setRayFromEvent(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }

  function hitTest(event) {
    if (globe.active) return null;
    setRayFromEvent(event);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? targets.get(hit.object.userData.targetId) : null;
  }

  renderer.domElement.addEventListener('pointerdown', event => {
    pointerStart = { x: event.clientX, y: event.clientY };
    lastPointer = { x: event.clientX, y: event.clientY };
    if (mode === 'fly') {
      lookDragging = true;
      renderer.domElement.setPointerCapture?.(event.pointerId);
    } else {
      tween = null;
    }
  }, { signal });
  renderer.domElement.addEventListener('pointermove', event => {
    if (mode === 'fly' && lookDragging && lastPointer) {
      yaw -= (event.clientX - lastPointer.x) * .0031;
      pitch -= (event.clientY - lastPointer.y) * .0031;
      pitch = THREE.MathUtils.clamp(pitch, -Math.PI * .49, Math.PI * .49);
      camera.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
      lastPointer = { x: event.clientX, y: event.clientY };
      tooltip.classList.remove('visible');
      return;
    }
    const target = hitTest(event);
    hoveredId = target?.id || null;
    renderer.domElement.style.cursor = target ? 'pointer' : mode === 'fly' ? 'crosshair' : 'grab';
    if (target) {
      const rect = root.getBoundingClientRect();
      tooltip.textContent = `${target.data.name} · 点击查看`;
      tooltip.style.left = `${event.clientX - rect.left + 15}px`;
      tooltip.style.top = `${event.clientY - rect.top + 15}px`;
      tooltip.classList.add('visible');
    } else {
      tooltip.classList.remove('visible');
    }
  }, { signal });
  renderer.domElement.addEventListener('pointerup', event => {
    lookDragging = false;
    if (pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 6) {
      const target = hitTest(event);
      if (target) openTarget(target.id);
    }
    pointerStart = null;
    lastPointer = null;
  }, { signal });
  renderer.domElement.addEventListener('pointercancel', () => {
    lookDragging = false;
    pointerStart = null;
    lastPointer = null;
  }, { signal });
  renderer.domElement.addEventListener('pointerleave', () => tooltip.classList.remove('visible'), { signal });
  renderer.domElement.addEventListener('dblclick', event => {
    const target = hitTest(event);
    if (target) flyTo(target.id);
  }, { signal });
  renderer.domElement.addEventListener('wheel', event => {
    if (mode !== 'fly') return;
    event.preventDefault();
    camera.translateZ(event.deltaY * .035);
  }, { passive: false, signal });

  addEventListener('keydown', event => {
    if (/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
    if (event.code === 'Escape') {
      if (immersive) exitImmersion();
      else closeInfo();
      root.querySelector('#universe-browser').classList.remove('open');
      root.querySelector('#universe-help').classList.remove('open');
    }
    if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey) setMode(mode === 'orbit' ? 'fly' : 'orbit');
    if (mode === 'fly' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
      event.preventDefault();
      pressed.add(event.code);
      tween = null;
    }
  }, { signal });
  addEventListener('keyup', event => pressed.delete(event.code), { signal });
  addEventListener('blur', () => { pressed.clear(); mobileMoves.clear(); lookDragging = false; }, { signal });

  root.querySelectorAll('[data-fly]').forEach(button => {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      mobileMoves.add(button.dataset.fly);
    }, { signal });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => button.addEventListener(type, () => mobileMoves.delete(button.dataset.fly), { signal }));
  });

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);
  resize();

  const readyFallback = setTimeout(() => {
    loading.classList.add('loaded');
    root.classList.add('is-ready');
  }, 6500);

  function updateLabels() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    camera.getWorldDirection(cameraDirection);
    for (const item of movingLabels) {
      const position = item.fixed || item.object.getWorldPosition(worldPosition);
      projected.copy(position).project(camera);
      toObject.copy(position).sub(camera.position);
      const distance = toObject.length();
      const inFront = toObject.dot(cameraDirection) > 0;
      const maxDistance = item.kind === 'planet' ? 310 : item.kind === 'region' ? 690 : 155;
      const important = item.id === selectedId || item.id === hoveredId;
      const visible = inFront && projected.z > -1 && projected.z < 1 && (distance < maxDistance || important)
        && Math.abs(projected.x) < 1.08 && Math.abs(projected.y) < 1.08;
      item.label.style.display = visible ? '' : 'none';
      if (!visible) continue;
      item.label.style.transform = `translate(-50%, -50%) translate(${(projected.x * .5 + .5) * width}px, ${(-projected.y * .5 + .5) * height}px)`;
      if (item.kind === 'deep') item.label.style.marginTop = `${Math.max(9, 620 / distance)}px`;
    }
  }

  function updateFlight(delta) {
    const forward = Number(pressed.has('KeyW') || mobileMoves.has('forward')) - Number(pressed.has('KeyS') || mobileMoves.has('backward'));
    const right = Number(pressed.has('KeyD')) - Number(pressed.has('KeyA'));
    const up = Number(pressed.has('KeyE') || mobileMoves.has('up')) - Number(pressed.has('KeyQ') || mobileMoves.has('down'));
    if (!forward && !right && !up) return;
    const fast = pressed.has('ShiftLeft') || pressed.has('ShiftRight');
    const speed = delta * (fast ? 75 : 24);
    camera.translateZ(-forward * speed);
    camera.translateX(right * speed);
    camera.translateY(up * speed);
  }

  function animate(now) {
    if (disposed) return;
    frameId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), .05);
    if (document.hidden) return;
    const elapsed = now * .001;
    if (!paused) {
      for (const spinner of spinners) spinner.object.rotation.y += spinner.speed * delta;
      for (const orbit of orbiters) {
        if (orbit.satellite) {
          const angle = elapsed * orbit.speed + orbit.phase;
          orbit.object.position.set(Math.cos(angle) * orbit.distance, Math.sin(angle * .7) * .22, Math.sin(angle) * orbit.distance);
        } else {
          orbit.object.rotation.y += orbit.speed * delta * .12;
        }
      }
      asteroids.rotation.y += delta * .002;
    }
    if (mode === 'fly') updateFlight(delta);
    if (tween) {
      const t = Math.min(1, (now - tween.start) / tween.duration);
      const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      camera.position.lerpVectors(tween.fromPosition, tween.toPosition, eased);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, eased);
      if (t === 1) tween = null;
    }
    globe.update(now);
    controls.update();
    if (selectedId) {
      const target = targets.get(selectedId);
      if (target) selectionRing.position.copy(objectPosition(target));
      selectionRing.material.opacity = .19 + Math.sin(elapsed * 2.4) * .06;
      selectionRing.visible = !immersive;
    }
    if (now - lastFrame > 28) {
      updateLabels();
      lastFrame = now;
    }
    renderer.render(globe.active ? globe.scene : scene, camera);
  }
  frameId = requestAnimationFrame(animate);
  if (root.dataset.initial && targets.has(root.dataset.initial)) openTarget(root.dataset.initial);
  loading.querySelector('span').textContent = '星域已就绪';
  loading.classList.add('loaded');
  root.classList.add('is-ready');
  loading.remove();

  return () => {
    disposed = true;
    abort.abort();
    clearTimeout(tourTimer);
    clearTimeout(readyFallback);
    cancelAnimationFrame(frameId);
    photoMotion?.cancel();
    resizeObserver.disconnect();
    controls.dispose();
    globe.dispose();
    const textures = new Set();
    const materials = new Set();
    const geometries = new Set();
    scene.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) {
        const list = Array.isArray(object.material) ? object.material : [object.material];
        list.forEach(material => {
          materials.add(material);
          Object.values(material).forEach(value => { if (value?.isTexture) textures.add(value); });
        });
      }
    });
    textures.forEach(texture => texture.dispose());
    materials.forEach(material => material.dispose());
    geometries.forEach(geometry => geometry.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
