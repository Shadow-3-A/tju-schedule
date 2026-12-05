/* 天之外 · 天文计算
 * 纯前端、无依赖的近似天文算法（JPL 近似轨道根数 + Meeus 低精度月球模型）。
 * 精度说明：行星位置误差通常 < 1°，月相误差 < 1 天，升落时间误差几分钟。
 * 用来做「今晚看什么」完全够用，但不适合做天文测量。
 */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export function jdFromDate(date) {
  return date.getTime() / 86400000 + 2440587.5;
}

/* ---------- 行星轨道根数（J2000 + 每儒略世纪变化率） ---------- */
const ELEMENTS = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593,
    0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255,
    0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0,
    0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
  Mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891,
    0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909,
    -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448,
    -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503,
    -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574,
    0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]
};

const PLANET_NAMES_CN = {
  Mercury: '水星', Venus: '金星', Mars: '火星',
  Jupiter: '木星', Saturn: '土星', Uranus: '天王星', Neptune: '海王星'
};

function norm360(x) {
  let v = x % 360;
  return v < 0 ? v + 360 : v;
}

/** 由轨道根数求日心黄道坐标（AU） */
function heliocentric(name, T) {
  const e0 = ELEMENTS[name];
  const a = e0[0] + e0[6] * T;
  const e = e0[1] + e0[7] * T;
  const I = e0[2] + e0[8] * T;
  const L = e0[3] + e0[9] * T;
  const wBar = e0[4] + e0[10] * T;
  const node = e0[5] + e0[11] * T;

  const M = norm360(L - wBar);
  const w = wBar - node;

  let E = M * D2R;
  for (let i = 0; i < 8; i++) {
    const dE = (E - e * Math.sin(E) - M * D2R) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < 1e-8) break;
  }

  const xv = a * (Math.cos(E) - e);
  const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const v = Math.atan2(yv, xv);
  const r = Math.sqrt(xv * xv + yv * yv);

  const u = v + w * D2R;
  const nodeR = node * D2R;
  const IR = I * D2R;

  const xh = r * (Math.cos(nodeR) * Math.cos(u) - Math.sin(nodeR) * Math.sin(u) * Math.cos(IR));
  const yh = r * (Math.sin(nodeR) * Math.cos(u) + Math.cos(nodeR) * Math.sin(u) * Math.cos(IR));
  const zh = r * (Math.sin(u) * Math.sin(IR));

  const xg = xh;
  const yg = yh;
  const zg = zh;

  return { x: xg, y: yg, z: zg, r };
}

function obliquity(T) {
  return (23.439291 - 0.0130042 * T) * D2R;
}

/** 黄道坐标 → 赤道坐标 */
function eclToEqu(x, y, z, eps) {
  const xe = x;
  const ye = y * Math.cos(eps) - z * Math.sin(eps);
  const ze = y * Math.sin(eps) + z * Math.cos(eps);
  const ra = Math.atan2(ye, xe);
  const dec = Math.atan2(ze, Math.sqrt(xe * xe + ye * ye));
  return { ra: norm360(ra * R2D), dec: dec * R2D, dist: Math.sqrt(xe * xe + ye * ye + ze * ze) };
}

/** 太阳的地心黄道经度（度） */
function sunLon(T) {
  const M = norm360(357.52911 + 35999.05029 * T);
  const C = (1.914602 - 0.004817 * T) * Math.sin(M * D2R)
    + 0.019993 * Math.sin(2 * M * D2R)
    + 0.000289 * Math.sin(3 * M * D2R);
  return norm360(280.46646 + 36000.76983 * T + C);
}

/** 月亮：Meeus 低精度，误差约 0.3° */
function moonEcliptic(T) {
  const L = norm360(218.316 + 481267.881 * T);
  const M = norm360(134.963 + 477198.867 * T);   // 月亮平近点角
  const Ms = norm360(357.529 + 35999.050 * T);   // 太阳平近点角
  const D = norm360(297.850 + 445267.111 * T);   // 平距角
  const F = norm360(93.272 + 483202.017 * T);    // 升交点角距

  const lon = L
    + 6.289 * Math.sin(M * D2R)
    - 1.274 * Math.sin((2 * D - M) * D2R)
    + 0.658 * Math.sin(2 * D * D2R)
    + 0.214 * Math.sin(2 * M * D2R)
    - 0.186 * Math.sin(Ms * D2R)
    - 0.114 * Math.sin(2 * F * D2R);

  const lat = 5.128 * Math.sin(F * D2R)
    + 0.281 * Math.sin((M + F) * D2R)
    - 0.280 * Math.sin((F - M) * D2R)
    - 0.173 * Math.sin((F - 2 * D) * D2R);

  return { lon: norm360(lon), lat, dist: 384400 / 6378.14 };
}

/** 格林尼治平恒星时（小时） */
export function gmst(jd) {
  const T = (jd - 2451545.0) / 36525;
  let g = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T;
  g = norm360(g);
  return g / 15;
}

/** 赤道坐标 → 地平坐标（alt/az，度） */
export function altAz(raDeg, decDeg, latDeg, lonDeg, jd) {
  const lst = norm360(gmst(jd) * 15 + lonDeg) * D2R;
  const ha = lst - raDeg * D2R;
  const dec = decDeg * D2R;
  const lat = latDeg * D2R;

  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat));
  let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
  if (Math.sin(ha) > 0) az = 2 * Math.PI - az;

  return { alt: alt * R2D, az: az * R2D };
}

/** 太阳 / 月亮 / 行星的地平高度与方位 */
export function sunPosition(jd, lat, lon) {
  const T = (jd - 2451545.0) / 36525;
  const eps = obliquity(T);
  const L = sunLon(T);
  const e = eclToEqu(Math.cos(L * D2R), Math.sin(L * D2R), 0, eps);
  const aa = altAz(e.ra, e.dec, lat, lon, jd);
  return { ra: e.ra, dec: e.dec, alt: aa.alt, az: aa.az, lon: L };
}

export function moonPosition(jd, lat, lon) {
  const T = (jd - 2451545.0) / 36525;
  const eps = obliquity(T);
  const m = moonEcliptic(T);
  const r = m.dist;
  const x = r * Math.cos(m.lat * D2R) * Math.cos(m.lon * D2R);
  const y = r * Math.cos(m.lat * D2R) * Math.sin(m.lon * D2R);
  const z = r * Math.sin(m.lat * D2R);
  const e = eclToEqu(x, y, z, eps);
  const aa = altAz(e.ra, e.dec, lat, lon, jd);
  return { ra: e.ra, dec: e.dec, alt: aa.alt, az: aa.az, lon: m.lon, lat: m.lat };
}

/** 行星地心位置 */
export function planetPositions(jd, lat, lon) {
  const T = (jd - 2451545.0) / 36525;
  const eps = obliquity(T);
  const earth = heliocentric('Earth', T);
  const out = [];
  for (const name of Object.keys(ELEMENTS)) {
    if (name === 'Earth') continue;
    const p = heliocentric(name, T);
    const gx = p.x - earth.x;
    const gy = p.y - earth.y;
    const gz = p.z - earth.z;
    const e = eclToEqu(gx, gy, gz, eps);
    const aa = altAz(e.ra, e.dec, lat, lon, jd);
    out.push({
      name,
      cn: PLANET_NAMES_CN[name],
      ra: e.ra,
      dec: e.dec,
      dist: e.dist,
      alt: aa.alt,
      az: aa.az
    });
  }
  return out;
}

/** 月相：相位角、照亮比例、月龄、名称 */
export function moonPhase(jd) {
  const T = (jd - 2451545.0) / 36525;
  const sun = sunLon(T);
  const moon = moonEcliptic(T).lon;
  const elong = norm360(moon - sun);         // 0=新月 180=满月
  const illum = (1 - Math.cos(elong * D2R)) / 2;
  const synodic = 29.530588853;
  const age = (elong / 360) * synodic;

  let name = '新月';
  if (elong < 22.5 || elong >= 337.5) name = '新月';
  else if (elong < 67.5) name = '娥眉月';
  else if (elong < 112.5) name = '上弦月';
  else if (elong < 157.5) name = '盈凸月';
  else if (elong < 202.5) name = '满月';
  else if (elong < 247.5) name = '亏凸月';
  else if (elong < 292.5) name = '下弦月';
  else name = '残月';

  return { illum, age, name, phaseAngle: elong };
}

/** 在给定的一天内采样，返回某个天体的升/中天/落时刻（本地时间字符串） */
export function riseTransitSet(ra, dec, lat, lon, dayStart) {
  const samples = [];
  const stepMin = 5;
  for (let m = 0; m <= 24 * 60; m += stepMin) {
    const d = new Date(dayStart.getTime() + m * 60000);
    const jd = jdFromDate(d);
    const aa = altAz(ra, dec, lat, lon, jd);
    samples.push({ t: d, alt: aa.alt });
  }

  let rise = null;
  let set = null;
  let transit = null;
  let maxAlt = -90;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (a.alt < 0 && b.alt >= 0 && !rise) rise = b.t;
    if (a.alt >= 0 && b.alt < 0 && !set) set = b.t;
  }
  for (const s of samples) {
    if (s.alt > maxAlt) {
      maxAlt = s.alt;
      transit = s.t;
    }
  }
  return { rise, set, transit, maxAlt, alwaysUp: samples.every(s => s.alt >= 0), neverUp: samples.every(s => s.alt < 0) };
}

/** 晨昏时刻：太阳高度 -6°（民用）、-12°（航海）、-18°（天文） */
export function twilight(jdNoon, lat, lon) {
  const dayStart = new Date(jdNoon.getFullYear(), jdNoon.getMonth(), jdNoon.getDate());
  const marks = { dawn: null, dusk: null, astroDawn: null, astroDusk: null };
  let prevAlt = null;
  for (let m = 0; m <= 24 * 60; m += 5) {
    const d = new Date(dayStart.getTime() + m * 60000);
    const jd = jdFromDate(d);
    const alt = sunPosition(jd, lat, lon).alt;
    if (prevAlt !== null) {
      if (prevAlt < -6 && alt >= -6) marks.dawn = d;
      if (prevAlt >= -6 && alt < -6) marks.dusk = d;
      if (prevAlt < -18 && alt >= -18) marks.astroDawn = d;
      if (prevAlt >= -18 && alt < -18) marks.astroDusk = d;
    }
    prevAlt = alt;
  }
  return marks;
}

export const PLANET_CN = PLANET_NAMES_CN;
