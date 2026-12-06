import * as THREE from 'three';
import { WORLD_COUNTRIES, WORLD_LANDMARKS } from './earth_places.js';

const RADIUS = 1.35;
const MAX_LATITUDE = 85.05112878;
const TILE_HOSTS = ['webrd01', 'webrd02', 'webrd03', 'webrd04'];
const tileUrl = (zoom, x, y) => `https://${TILE_HOSTS[(x + y) % TILE_HOSTS.length]}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x=${x}&y=${y}&z=${zoom}`;

function toMapCoordinates(longitude, latitude) {
  if (longitude < 72.004 || longitude > 137.8347 || latitude < .8293 || latitude > 55.8271) {
    return { longitude, latitude };
  }
  const transformLatitude = (x, y) => {
    let result = -100 + 2 * x + 3 * y + .2 * y * y + .1 * x * y + .2 * Math.sqrt(Math.abs(x));
    result += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    result += (20 * Math.sin(y * Math.PI) + 40 * Math.sin(y / 3 * Math.PI)) * 2 / 3;
    result += (160 * Math.sin(y / 12 * Math.PI) + 320 * Math.sin(y * Math.PI / 30)) * 2 / 3;
    return result;
  };
  const transformLongitude = (x, y) => {
    let result = 300 + x + 2 * y + .1 * x * x + .1 * x * y + .1 * Math.sqrt(Math.abs(x));
    result += (20 * Math.sin(6 * x * Math.PI) + 20 * Math.sin(2 * x * Math.PI)) * 2 / 3;
    result += (20 * Math.sin(x * Math.PI) + 40 * Math.sin(x / 3 * Math.PI)) * 2 / 3;
    result += (150 * Math.sin(x / 12 * Math.PI) + 300 * Math.sin(x / 30 * Math.PI)) * 2 / 3;
    return result;
  };
  const lat = latitude * Math.PI / 180;
  const magic = 1 - .006693421622965943 * Math.sin(lat) ** 2;
  const offsetLatitude = transformLatitude(longitude - 105, latitude - 35) * 180 / (6378245 * (1 - .006693421622965943) / (magic * Math.sqrt(magic)) * Math.PI);
  const offsetLongitude = transformLongitude(longitude - 105, latitude - 35) * 180 / (6378245 / Math.sqrt(magic) * Math.cos(lat) * Math.PI);
  return { longitude: longitude + offsetLongitude, latitude: latitude + offsetLatitude };
}

function pointOnGlobe(longitude, latitude, radius = RADIUS) {
  const lon = THREE.MathUtils.degToRad(longitude);
  const lat = THREE.MathUtils.degToRad(latitude);
  const cosLat = Math.cos(lat);
  return new THREE.Vector3(
    radius * cosLat * Math.cos(lon),
    radius * Math.sin(lat),
    -radius * cosLat * Math.sin(lon)
  );
}

function tileGeometry(x, y, zoom) {
  const count = 2 ** zoom;
  const west = x / count * 360 - 180;
  const east = (x + 1) / count * 360 - 180;
  const north = Math.PI * (1 - 2 * y / count);
  const south = Math.PI * (1 - 2 * (y + 1) / count);
  const columns = zoom < 6 ? 18 : zoom < 10 ? 12 : 8;
  const rows = columns;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let row = 0; row <= rows; row++) {
    const mercator = north + (south - north) * row / rows;
    const latitude = THREE.MathUtils.radToDeg(Math.atan(Math.sinh(mercator)));
    for (let column = 0; column <= columns; column++) {
      const longitude = west + (east - west) * column / columns;
      const point = pointOnGlobe(longitude, latitude);
      positions.push(point.x, point.y, point.z);
      uvs.push(column / columns, 1 - row / rows);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createEarthGlobe({ renderer, camera, controls, root, onActivate, signal, reducedMotion }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#01040a');
  const level = root.querySelector('#universe-earth-level');
  const status = root.querySelector('#universe-earth-status');
  const locateButton = root.querySelector('[data-earth="locate"]');
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const mobile = innerWidth < 700 || matchMedia('(pointer: coarse)').matches;
  const texturePath = name => mobile ? `assets/textures/mobile/1k_${name}.webp` : `assets/textures/2k_${name}.jpg`;
  const anisotropy = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const baseTexture = loader.load(texturePath('earth_daymap'));
  const nightTexture = loader.load(texturePath('earth_nightmap'));
  const cloudTexture = loader.load(texturePath('earth_clouds'));
  for (const texture of [baseTexture, nightTexture, cloudTexture]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
  }
  const sunDirection = new THREE.Vector3(4, 2, 5).normalize();
  const globeMaterial = new THREE.MeshStandardMaterial({
    map: baseTexture, roughness: .78, metalness: .02, depthWrite: true,
    emissive: '#ffd6a0', emissiveMap: nightTexture, emissiveIntensity: 1.65
  });
  globeMaterial.onBeforeCompile = shader => {
    shader.uniforms.earthSunDirection = { value: sunDirection };
    shader.fragmentShader = `uniform vec3 earthSunDirection;\n${shader.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
       float earthNight = 1.0 - smoothstep(-0.18, 0.22, dot(normalize(vNormal), normalize((viewMatrix * vec4(earthSunDirection, 0.0)).xyz)));
       totalEmissiveRadiance *= earthNight;`
    );
  };

  const globe = new THREE.Mesh(new THREE.SphereGeometry(RADIUS * .998, mobile ? 80 : 128, mobile ? 56 : 80), globeMaterial);
  scene.add(globe);
  scene.add(new THREE.AmbientLight('#b9d9ff', .72));
  const sunlight = new THREE.DirectionalLight('#fff3dc', 1.95);
  sunlight.position.copy(sunDirection);
  scene.add(sunlight);
  const tileRoot = new THREE.Group();
  scene.add(tileRoot);
  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.007, mobile ? 80 : 128, mobile ? 56 : 80),
    new THREE.MeshBasicMaterial({
      map: cloudTexture, color: '#dceeff', transparent: true, opacity: .2,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    })
  );
  clouds.renderOrder = 1;
  scene.add(clouds);

  const starPositions = new Float32Array(1500 * 3);
  let starSeed = 92821;
  const starRandom = () => {
    starSeed = (starSeed * 1664525 + 1013904223) >>> 0;
    return starSeed / 4294967296;
  };
  for (let i = 0; i < starPositions.length; i += 3) {
    const longitude = starRandom() * Math.PI * 2;
    const latitude = Math.acos(2 * starRandom() - 1);
    const distance = 28 + starRandom() * 48;
    starPositions[i] = distance * Math.sin(latitude) * Math.cos(longitude);
    starPositions[i + 1] = distance * Math.cos(latitude);
    starPositions[i + 2] = distance * Math.sin(latitude) * Math.sin(longitude);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#bad8f5', size: .035, transparent: true, opacity: .65, depthWrite: false }));
  scene.add(stars);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.055, 80, 56),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { sunDirection: { value: sunDirection } },
      vertexShader: 'varying vec3 vNormal; varying vec3 vPosition; void main(){ vNormal = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vPosition = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 sunDirection; varying vec3 vNormal; varying vec3 vPosition; void main(){ float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(-vPosition))), 2.8); float day = smoothstep(-0.35, 0.45, dot(normalize(vNormal), normalize((viewMatrix * vec4(sunDirection, 0.0)).xyz))); gl_FragColor = vec4(0.12, 0.48, 1.0, rim * (0.26 + day * 0.42)); }'
    })
  );
  scene.add(atmosphere);
  const atmosphereInner = new THREE.Mesh(
    new THREE.SphereGeometry(RADIUS * 1.004, 80, 56),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.FrontSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { sunDirection: { value: sunDirection } },
      vertexShader: 'varying vec3 vNormal; varying vec3 vPosition; void main(){ vNormal = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); vPosition = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 sunDirection; varying vec3 vNormal; varying vec3 vPosition; void main(){ float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(-vPosition))), 3.2); float day = smoothstep(-0.25, 0.4, dot(normalize(vNormal), normalize((viewMatrix * vec4(sunDirection, 0.0)).xyz))); gl_FragColor = vec4(0.16, 0.58, 1.0, rim * (0.1 + day * 0.22)); }'
    })
  );
  scene.add(atmosphereInner);

  const marker = new THREE.Group();
  const markerDot = new THREE.Mesh(new THREE.SphereGeometry(.018, 18, 12), new THREE.MeshBasicMaterial({ color: '#b9fbff', depthTest: true, depthWrite: false }));
  const markerRing = new THREE.Mesh(new THREE.RingGeometry(.026, .034, 48), new THREE.MeshBasicMaterial({ color: '#43ddff', side: THREE.DoubleSide, transparent: true, opacity: .9, depthTest: true, depthWrite: false }));
  marker.add(markerDot, markerRing);
  marker.visible = false;
  marker.renderOrder = 5;
  scene.add(marker);

  const atlasLayer = document.createElement('div');
  atlasLayer.className = 'earth-atlas-labels';
  atlasLayer.setAttribute('aria-label', '全球中文国家、城市和地理名称');
  root.appendChild(atlasLayer);
  const atlasLabels = [...WORLD_LANDMARKS, ...WORLD_COUNTRIES].map(place => {
    const element = document.createElement('span');
    element.className = `earth-atlas-label ${place.kind}`;
    element.dataset.priority = String(place.priority);
    element.textContent = place.name;
    atlasLayer.appendChild(element);
    const coordinates = toMapCoordinates(place.longitude, place.latitude);
    return { ...place, element, normal: pointOnGlobe(coordinates.longitude, coordinates.latitude, 1).normalize() };
  }).sort((a, b) => a.priority - b.priority);
  const projectedPlace = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();

  let active = false;
  let disposed = false;
  let currentLayer = null;
  let currentSignature = '';
  let retiringLayer = null;
  let pendingLayer = null;
  let pendingSignature = '';
  let flight = null;
  let lastTileUpdate = 0;
  let lastWheelTime = 0;
  let dragging = false;
  let located = false;

  const altitudeForZoom = zoom => RADIUS * 2.2 / (2 ** zoom * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)));
  const cameraZoom = () => THREE.MathUtils.clamp(Math.log2(RADIUS * 2.2 / (Math.max(RADIUS * .000001, camera.position.length() - RADIUS) * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)))), 0, 16);

  function disposeLayer(layer) {
    if (!layer) return;
    layer.group.removeFromParent();
    layer.group.traverse(object => {
      object.geometry?.dispose();
      if (object.material) {
        object.material.map?.dispose();
        object.material.dispose();
      }
    });
  }

  function visibleTiles(zoom) {
    const count = 2 ** zoom;
    if (zoom <= 2) {
      const tiles = [];
      for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) tiles.push({ x, y });
      return tiles;
    }
    camera.updateMatrixWorld();
    const tiles = new Map();
    const ray = new THREE.Vector3();
    const intersection = new THREE.Vector3();
    const origin = camera.position;
    const sphereOffset = origin.lengthSq() - RADIUS * RADIUS;
    const addTile = (x, y) => {
      if (y < 0 || y >= count) return;
      const wrappedX = (x + count) % count;
      tiles.set(`${wrappedX}/${y}`, { x: wrappedX, y });
    };
    const samples = 12;
    for (let row = 0; row <= samples; row++) {
      for (let column = 0; column <= samples; column++) {
        ray.set(column / samples * 2 - 1, 1 - row / samples * 2, .5).unproject(camera).sub(origin).normalize();
        const projection = origin.dot(ray);
        const discriminant = projection * projection - sphereOffset;
        if (discriminant < 0) continue;
        const distance = -projection - Math.sqrt(discriminant);
        if (distance < 0) continue;
        intersection.copy(origin).addScaledVector(ray, distance).normalize();
        const latitude = Math.asin(intersection.y);
        if (Math.abs(latitude) > THREE.MathUtils.degToRad(MAX_LATITUDE)) continue;
        const longitude = Math.atan2(-intersection.z, intersection.x);
        const x = Math.floor((longitude + Math.PI) / (Math.PI * 2) * count);
        const y = Math.floor((1 - Math.log(Math.tan(latitude) + 1 / Math.cos(latitude)) / Math.PI) / 2 * count);
        const margin = zoom >= 8 ? 2 : 1;
        for (let offsetY = -margin; offsetY <= margin; offsetY++) {
          for (let offsetX = -margin; offsetX <= margin; offsetX++) addTile(x + offsetX, y + offsetY);
        }
      }
    }
    return [...tiles.values()];
  }

  function updateLevel(zoom) {
    const labels = zoom <= 1 ? '全球视野 · 大洲与国家'
      : zoom <= 4 ? '区域视野 · 国家与主要城市'
        : zoom <= 7 ? '国家视野 · 城市与地理名称'
          : zoom <= 10 ? '城市视野 · 城区与道路'
            : zoom <= 13 ? '城区视野 · 街道与地标'
              : '近地视野 · 街道与详细地点';
    level.textContent = labels;
  }

  function updateTiles(force = false) {
    if (!active || disposed) return;
    const cameraLevel = cameraZoom();
    const detailLevel = Math.round(cameraLevel);
    updateLevel(cameraLevel);
    if (detailLevel < 2) {
      if (pendingLayer) disposeLayer(pendingLayer);
      pendingLayer = null;
      pendingSignature = '';
      currentSignature = '';
      if (currentLayer) currentLayer.group.visible = false;
      if (retiringLayer) retiringLayer.group.visible = false;
      globe.visible = true;
      if (!located) status.textContent = '真实地球影像 · 拖动旋转，放大后渐入中文详细地图';
      return;
    }
    if (force && pendingLayer) {
      disposeLayer(pendingLayer);
      pendingLayer = null;
      pendingSignature = '';
    }
    if (dragging && pendingLayer) return;
    const zoom = Math.min(18, detailLevel + (innerWidth < 700 ? 3 : 2));
    const tiles = visibleTiles(zoom);
    const signature = `${zoom}:${tiles.map(tile => `${tile.x}/${tile.y}`).sort().join(',')}`;
    if (!force && (signature === currentSignature || signature === pendingSignature)) return;

    const group = new THREE.Group();
    if (pendingLayer) disposeLayer(pendingLayer);
    group.visible = false;
    tileRoot.add(group);
    const layer = { group, loaded: 0, errors: 0, total: tiles.length };
    pendingLayer = layer;
    pendingSignature = signature;
    globe.visible = true;

    for (const tile of tiles) {
      const material = new THREE.MeshBasicMaterial({
        color: '#eef4f6', transparent: true, opacity: 0,
        depthTest: true, depthWrite: false, toneMapped: false
      });
      const mesh = new THREE.Mesh(tileGeometry(tile.x, tile.y, zoom), material);
      mesh.renderOrder = 2;
      mesh.visible = false;
      group.add(mesh);
      loader.load(tileUrl(zoom, tile.x, tile.y), texture => {
        if (disposed || pendingLayer !== layer) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        material.map = texture;
        material.needsUpdate = true;
        mesh.visible = true;
        layer.loaded++;
        finishLayer(layer, signature);
      }, undefined, () => {
        if (disposed || pendingLayer !== layer) return;
        layer.loaded++;
        layer.errors++;
        finishLayer(layer, signature);
      });
    }
  }

  function finishLayer(layer, signature) {
    if (layer.loaded !== layer.total || pendingLayer !== layer || flight || performance.now() - lastWheelTime < 240) return;
    disposeLayer(retiringLayer);
    retiringLayer = currentLayer;
    currentLayer = layer;
    currentSignature = signature;
    currentLayer.fadeStart = dragging || reducedMotion ? 0 : performance.now();
    currentLayer.group.visible = true;
    if (dragging) {
      setLayerOpacity(currentLayer, 1);
      disposeLayer(retiringLayer);
      retiringLayer = null;
    }
    globe.visible = true;
    pendingLayer = null;
    pendingSignature = '';
    if (!located) status.textContent = layer.errors ? '部分地图未能加载，请联网后移动或缩放重试' : '中文详细地图已加载 · 继续放大查看城市、道路与地点';
  }

  function setLayerOpacity(layer, opacity) {
    if (!layer) return;
    const transparent = opacity < .999;
    layer.group.traverse(object => {
      if (!object.material) return;
      object.material.opacity = opacity;
      object.material.transparent = transparent;
      object.material.depthWrite = !transparent;
    });
  }

  function updateAtlasLabels() {
    const zoom = cameraZoom();
    const width = root.clientWidth;
    const height = root.clientHeight;
    viewDirection.copy(camera.position).normalize();
    const longitude = THREE.MathUtils.radToDeg(Math.atan2(-viewDirection.z, viewDirection.x));
    const latitude = THREE.MathUtils.radToDeg(Math.asin(viewDirection.y));
    const detailedChina = zoom >= 2.6 && longitude >= 73 && longitude <= 135 && latitude >= 17 && latitude <= 54;
    const bottomGuard = innerWidth < 700 ? 188 : 88;
    const occupied = [];
    for (const place of atlasLabels) {
      const continent = /亚洲|欧洲|非洲|北美洲|南美洲|大洋洲|南极洲/.test(place.name);
      const ocean = /洋/.test(place.name);
      const allowed = !detailedChina && !continent && (place.kind === 'country'
        ? zoom < 1.5 && place.priority <= 1
        : ocean ? zoom <= 1.8 : zoom >= 2.1 && zoom <= 6);
      const facing = place.normal.dot(viewDirection);
      projectedPlace.copy(place.normal).multiplyScalar(RADIUS * 1.012).project(camera);
      const x = (projectedPlace.x * .5 + .5) * width;
      const y = (-projectedPlace.y * .5 + .5) * height;
      const halfWidth = place.name.length * (place.kind === 'country' ? 5.5 : 6) + 5;
      const rect = { left: x - halfWidth, right: x + halfWidth, top: y - 9, bottom: y + 9 };
      const overlaps = occupied.some(other => rect.left < other.right && rect.right > other.left && rect.top < other.bottom && rect.bottom > other.top);
      const visible = allowed && facing > .38 && projectedPlace.z < 1
        && rect.left > 8 && rect.right < width - 8 && rect.top > 70 && rect.bottom < height - bottomGuard && !overlaps;
      place.element.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) continue;
      place.element.style.opacity = Math.min(1, (facing - .3) * 2.4).toFixed(2);
      place.element.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
      occupied.push(rect);
    }
  }

  function homeDistance() {
    const zoom = innerWidth < 700 ? 0 : 1;
    const horizontalFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)) * camera.aspect));
    const fittingFov = Math.min(camera.fov, horizontalFov);
    return Math.max(RADIUS + altitudeForZoom(zoom), RADIUS / Math.sin(THREE.MathUtils.degToRad(fittingFov * .43)));
  }

  function flyCamera(direction, zoom, toDistance = RADIUS + altitudeForZoom(zoom), duration = 1400) {
    const fromDirection = camera.position.clone().normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(fromDirection, direction.clone().normalize());
    flight = {
      start: performance.now(),
      duration: reducedMotion ? 1 : duration,
      fromDirection,
      rotation,
      fromDistance: camera.position.length(),
      toDistance,
      targetZoom: zoom
    };
  }

  function zoomBy(amount) {
    if (!active) return;
    const currentZoom = flight ? flight.targetZoom : Math.round(cameraZoom());
    flyCamera(camera.position.clone().normalize(), THREE.MathUtils.clamp(currentZoom + amount, 0, 16));
  }

  function resetHome() {
    if (!active) return;
    located = false;
    marker.visible = false;
    locateButton.textContent = '定位我的位置';
    const coordinates = toMapCoordinates(108, 24);
    flyCamera(pointOnGlobe(coordinates.longitude, coordinates.latitude).normalize(), innerWidth < 700 ? 0 : 1, homeDistance());
    status.textContent = '正在返回全球视野';
  }

  function locate() {
    if (!active) return;
    if (!navigator.geolocation) {
      status.textContent = '当前浏览器不支持定位，请手动旋转和缩放地球';
      return;
    }
    locateButton.disabled = true;
    locateButton.textContent = '正在定位…';
    status.textContent = '正在请求位置授权，仅用于本次地球仪定位';
    navigator.geolocation.getCurrentPosition(position => {
      if (disposed) return;
      locateButton.disabled = false;
      locateButton.textContent = '重新定位';
      const { latitude, longitude, accuracy } = position.coords;
      const mapCoordinates = toMapCoordinates(longitude, latitude);
      const normal = pointOnGlobe(mapCoordinates.longitude, mapCoordinates.latitude).normalize();
      marker.position.copy(normal).multiplyScalar(RADIUS * 1.004);
      marker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      marker.visible = true;
      located = true;
      status.textContent = `已定位 · ${latitude.toFixed(4)}°, ${longitude.toFixed(4)}° · 精度约 ${Math.round(accuracy)} 米`;
      flyCamera(normal, 10);
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&zoom=10&accept-language=zh-CN`, { signal })
        .then(response => response.ok ? response.json() : Promise.reject(new Error('reverse geocoding unavailable')))
        .then(place => {
          if (!disposed && place.display_name) status.textContent = `我的位置 · ${place.display_name}`;
        })
        .catch(() => {});
    }, error => {
      if (disposed) return;
      locateButton.disabled = false;
      locateButton.textContent = '定位我的位置';
      status.textContent = error.code === 1 ? '未获得位置授权，你仍可手动探索地球' : '暂时无法获取位置，请检查定位服务后重试';
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }

  onActivate(root.querySelector('[data-earth="zoom-in"]'), () => zoomBy(1));
  onActivate(root.querySelector('[data-earth="zoom-out"]'), () => zoomBy(-1));
  onActivate(root.querySelector('[data-earth="home"]'), resetHome);
  onActivate(locateButton, locate);
  renderer.domElement.addEventListener('pointerdown', event => {
    if (!active || event.button !== 0) return;
    flight = null;
    dragging = true;
    if (currentLayer?.fadeStart) {
      currentLayer.fadeStart = 0;
      disposeLayer(retiringLayer);
      retiringLayer = null;
    }
  }, { signal });
  const endDrag = () => {
    if (!active || !dragging) return;
    dragging = false;
  };
  renderer.domElement.addEventListener('pointerup', endDrag, { signal });
  renderer.domElement.addEventListener('pointercancel', endDrag, { signal });
  renderer.domElement.addEventListener('lostpointercapture', endDrag, { signal });
  renderer.domElement.addEventListener('wheel', event => {
    if (!active) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const delta = THREE.MathUtils.clamp(event.deltaY * unit, -480, 480);
    const currentZoom = flight ? flight.targetZoom : cameraZoom();
    const zoom = THREE.MathUtils.clamp(currentZoom - delta / 600, 0, 16);
    lastWheelTime = performance.now();
    flyCamera(camera.position.clone().normalize(), zoom, RADIUS + altitudeForZoom(zoom), 280);
  }, { passive: false, capture: true, signal });

  return {
    scene,
    get active() { return active; },
    enter() {
      active = true;
      located = false;
      marker.visible = false;
      flight = null;
      dragging = false;
      controls.target.set(0, 0, 0);
      controls.enablePan = false;
      controls.enableDamping = false;
      controls.minDistance = RADIUS + altitudeForZoom(16);
      controls.maxDistance = RADIUS * 8;
      controls.zoomSpeed = .8;
      camera.near = .00001;
      camera.far = 200;
      camera.fov = innerWidth < 700 ? 52 : 60;
      const initialCoordinates = toMapCoordinates(108, 24);
      camera.position.copy(pointOnGlobe(initialCoordinates.longitude, initialCoordinates.latitude).normalize().multiplyScalar(homeDistance()));
      camera.updateProjectionMatrix();
      controls.update();
      status.textContent = '正在呈现真实地球与中文地名';
      globe.visible = true;
      locateButton.textContent = '定位我的位置';
      updateTiles(true);
    },
    exit() {
      active = false;
      flight = null;
      dragging = false;
      controls.enablePan = true;
      controls.enableDamping = true;
      controls.minDistance = 2.3;
      controls.maxDistance = 690;
      controls.zoomSpeed = .75;
      controls.rotateSpeed = 1;
      camera.near = .08;
      camera.far = 3500;
      camera.fov = 52;
      camera.updateProjectionMatrix();
    },
    update(now) {
      if (!active || disposed) return;
      if (flight) {
        const t = Math.min(1, (now - flight.start) / flight.duration);
        const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const rotation = new THREE.Quaternion().slerp(flight.rotation, eased);
        const direction = flight.fromDirection.clone().applyQuaternion(rotation);
        camera.position.copy(direction.multiplyScalar(THREE.MathUtils.lerp(flight.fromDistance, flight.toDistance, eased)));
        if (t === 1) flight = null;
      }
      const distance = camera.position.length();
      const altitude = Math.max(RADIUS * .000001, distance - RADIUS);
      const zoom = cameraZoom();
      const halfFovTangent = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5));
      const surfaceSpeed = altitude * halfFovTangent / (Math.PI * RADIUS);
      controls.rotateSpeed = THREE.MathUtils.lerp(1, Math.max(.000001, surfaceSpeed), THREE.MathUtils.smoothstep(zoom, 1, 2));
      stars.visible = zoom < 1.8;
      camera.near = Math.max(.00002, altitude * .5);
      camera.far = stars.visible ? 100 : distance + RADIUS * 1.2;
      camera.updateProjectionMatrix();
      const mapOpacity = THREE.MathUtils.smoothstep(zoom, 1.5, 2.1);
      const fade = currentLayer?.fadeStart ? THREE.MathUtils.clamp((now - currentLayer.fadeStart) / 260, 0, 1) : 1;
      setLayerOpacity(retiringLayer, mapOpacity);
      setLayerOpacity(currentLayer, mapOpacity * fade);
      if (currentLayer?.fadeStart && fade === 1) {
        currentLayer.fadeStart = 0;
        disposeLayer(retiringLayer);
        retiringLayer = null;
      }
      const cloudOpacity = .2 * (1 - THREE.MathUtils.smoothstep(zoom, 1, 1.8));
      clouds.material.opacity = cloudOpacity;
      clouds.visible = cloudOpacity > .001;
      globeMaterial.emissiveIntensity = 1.65 * (1 - mapOpacity * .85);
      if (!reducedMotion && clouds.visible) clouds.rotation.y = now * .000004;
      if (marker.visible) {
        marker.scale.setScalar(THREE.MathUtils.clamp(altitude * 1.4, .00001, 1));
        markerRing.rotation.z = now * .00035;
      }
      if (now - lastTileUpdate > 120) {
        const canUpdateTiles = !flight && now - lastWheelTime >= 240;
        if (canUpdateTiles && pendingLayer && pendingLayer.loaded === pendingLayer.total) finishLayer(pendingLayer, pendingSignature);
        if (canUpdateTiles) updateTiles();
        updateAtlasLabels();
        lastTileUpdate = now;
      }
    },
    locate,
    dispose() {
      disposed = true;
      atlasLayer.remove();
      disposeLayer(currentLayer);
      disposeLayer(retiringLayer);
      disposeLayer(pendingLayer);
      scene.traverse(object => {
        object.geometry?.dispose();
        if (object.material) {
          object.material.map?.dispose();
          object.material.dispose();
        }
      });
    }
  };
}
