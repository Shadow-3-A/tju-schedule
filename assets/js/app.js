/* 天之外 · 前端应用
 * 单页 + hash 路由，无构建、无依赖，任何静态托管（Gitee Pages）都能直接跑。
 */
import { DATA } from './data.js';
import * as SKY from './sky.js';

const BODIES = DATA.categories.flatMap(c => c.items);
const BY_ID = Object.fromEntries(BODIES.map(b => [b.id, b]));
const CATS = DATA.categories;

const $ = (sel, root = document) => root.querySelector(sel);
const app = $('#view');
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const FAV_KEY = 'otw.favs';
const GEO_KEY = 'otw.geo';
const favs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]'));

function saveFavs() { localStorage.setItem(FAV_KEY, JSON.stringify([...favs])); }

function geo() {
  const saved = JSON.parse(localStorage.getItem(GEO_KEY) || 'null');
  return saved || { lat: 39.1085, lon: 117.1662, name: '天津 · 天大' };
}

/* ---------------- 通用格式化 ---------------- */
const pad = n => String(n).padStart(2, '0');
const hhmm = d => d ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '—';

function compass(az) {
  const dirs = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  return dirs[Math.round(((az % 360) / 45)) % 8];
}

function moonPath(illum, waxing) {
  // 用「外缘半圆 + 内缘椭圆弧」构造月相：
  //   rx = |1-2i| * r 是明暗分界线（terminator）的椭圆半轴；
  //   i < 0.5 时它向内凸（月牙），i > 0.5 时向外鼓（凸月）。
  const r = 34;
  const rx = Math.max(0.001, Math.abs(1 - 2 * illum) * r);
  const lit = waxing ? 1 : 0;              // 外缘走哪半圈：waxing 亮在右
  const back = illum < 0.5 ? 1 - lit : lit;
  return '<svg viewBox="-40 -40 80 80" class="moon" aria-hidden="true">'
    + '<circle r="' + r + '" fill="#0b1620" stroke="#24566b" stroke-width="1"/>'
    + '<path d="M0,-' + r + ' A' + rx + ',' + r + ' 0 0,' + lit + ' 0,' + r
    + ' A' + r + ',' + r + ' 0 0,' + back + ' 0,-' + r + ' Z" fill="#e8f4ff" opacity="0.95"/>'
    + '</svg>';
}

/* ---------------- 星空背景 ---------------- */
function startStarfield() {
  const c = $('#stars');
  if (!c) return;
  const ctx = c.getContext('2d');
  let stars = [];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    c.width = innerWidth * devicePixelRatio;
    c.height = innerHeight * devicePixelRatio;
    c.style.width = innerWidth + 'px';
    c.style.height = innerHeight + 'px';
    const count = Math.round(innerWidth * innerHeight / 9000);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * c.width,
      y: Math.random() * c.height,
      r: Math.random() * 1.5 + 0.3,
      a: Math.random() * 0.7 + 0.2,
      s: Math.random() * 0.02 + 0.004
    }));
  }

  let t = 0;
  function draw() {
    t += 1;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const s of stars) {
      const tw = reduce ? 1 : (0.7 + 0.3 * Math.sin(t * s.s + s.x));
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = '#dff3ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * devicePixelRatio, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(draw);
  }

  resize();
  addEventListener('resize', resize);
  draw();
}

/* ---------------- 观星时间辅助 ---------------- */
function tonightContext() {
  const g = geo();
  const now = new Date();
  const jd = SKY.jdFromDate(now);
  const phase = SKY.moonPhase(jd);
  const moon = SKY.moonPosition(jd, g.lat, g.lon);
  const planets = SKY.planetPositions(jd, g.lat, g.lon);
  return { g, now, jd, phase, moon, planets };
}

/* ---------------- 视图 ---------------- */
function viewHome() {
  const { phase, moon, planets } = tonightContext();
  const visible = planets.filter(p => p.alt > 5).sort((a, b) => b.alt - a.alt);
  const featured = BODIES.slice(0, 3);

  const bg = (BODIES.find(x => x.id === 'os_cosmiccliffs') || BODIES[0]).img;
  return `
  <section class="hero">
    <div class="hero-bg" style="background-image:url('assets/img/${bg}.webp')"></div>
    <div class="hero-inner">
      <p class="kicker">OUTER SPACE · 天之外</p>
      <h1>把整个宇宙<br>装进一屏</h1>
      <p class="lede">${BODIES.length} 个深空天体 · ${CATS.length} 个分类 · 真实望远镜影像<br>
      从哈勃到韦伯，从猎户座大星云到人马座 A*。</p>
      <div class="hero-actions">
        <a class="btn primary" href="#/catalog">进入天体库</a>
        <a class="btn" href="#/tonight">今晚能看什么</a>
      </div>
    </div>
    <div class="hero-strip">
      <div class="strip-item">
        <span class="strip-label">此刻月相</span>
        <div class="strip-moon">${moonPath(phase.illum, phase.phaseAngle < 180)}</div>
        <span class="strip-value">${phase.name} · ${Math.round(phase.illum * 100)}%</span>
      </div>
      <div class="strip-item">
        <span class="strip-label">月亮高度</span>
        <span class="strip-big">${moon.alt > 0 ? Math.round(moon.alt) + '°' : '地平线下'}</span>
        <span class="strip-value">${moon.alt > 0 ? compass(moon.az) + '方' : '适合深空观测'}</span>
      </div>
      <div class="strip-item">
        <span class="strip-label">此刻可见行星</span>
        <span class="strip-big">${visible.length} 颗</span>
        <span class="strip-value">${visible.slice(0, 3).map(p => p.cn).join(' · ') || '暂无'}</span>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>从这里开始</h2>
      <p>三条路径：认识天体、看清今晚、把它们拍下来。</p>
    </div>
    <div class="cards three">
      <a class="card feature" href="#/catalog">
        <h3>天体库</h3>
        <p>${BODIES.length} 个天体，按恒星摇篮、星云余烬、星系之舞、引力深渊等分类。</p>
        <span class="more">浏览 →</span>
      </a>
      <a class="card feature" href="#/tonight">
        <h3>今晚可见</h3>
        <p>实时计算月相、太阳暮光与行星方位，告诉你今晚该看什么。</p>
        <span class="more">查看 →</span>
      </a>
      <a class="card feature" href="#/guide">
        <h3>观测指南</h3>
        <p>光污染、器材、参数、星桥法 —— 从零到能自己找到目标。</p>
        <span class="more">学习 →</span>
      </a>
    </div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>推荐天体</h2>
      <a class="link" href="#/catalog">全部 ${BODIES.length} 个 →</a>
    </div>
    <div class="grid">${featured.map(cardHTML).join('')}</div>
  </section>

  <section class="section">
    <div class="section-head">
      <h2>最新文章</h2>
      <a class="link" href="#/articles">全部 →</a>
    </div>
    <div class="cards three">
      ${DATA.articles.slice(0, 3).map(a => `
        <a class="card" href="#/article/${a.id}">
          <h3>${esc(a.title)}</h3>
          <p>${esc(a.subtitle || '')}</p>
          <span class="more">阅读 ${a.read || 5} 分钟 →</span>
        </a>`).join('')}
    </div>
  </section>`;
}

function cardHTML(b) {
  const fav = favs.has(b.id) ? 'faved' : '';
  const media = b.photo
    ? `<img loading="lazy" src="assets/img/${b.img}-s.webp" alt="${esc(b.name)}">`
    : `<div class="art art-${b.art}" aria-hidden="true"></div>`;
  return `<a class="card body-card" href="#/object/${b.id}">
    <div class="thumb">
      ${media}
      <span class="fav ${fav}" data-fav="${b.id}">★</span>
      <span class="cap"><b>${esc(b.name)}</b><em>${esc(b.type || b.meta)}</em></span>
    </div>
  </a>`;
}

function viewCatalog() {
  const chips = [`<button class="chip active" data-cat="all">全部 ${BODIES.length}</button>`]
    .concat(CATS.map(c => `<button class="chip" data-cat="${esc(c.title)}">${esc(c.title)} ${c.items.length}</button>`))
    .join('');
  return `
  <section class="section first">
    <div class="section-head">
      <h2>天体库</h2>
      <p>${cspan()}</p>
    </div>
    <div class="filters">
      <div class="chips">${chips}</div>
    </div>
    <div class="filters sub">
      <input id="q" class="search" type="search" placeholder="搜索名称 / 英文名 / 编号 / 星座 / 类型…" />
      <button id="lucky" class="btn small">随便看一个</button>
    </div>
    <div class="chips types" id="types">
      <button class="chip tchip active" data-type="all">所有类型</button>
      ${[...new Set(BODIES.map(b => b.type).filter(Boolean))].map(t =>
        `<button class="chip tchip" data-type="${esc(t)}">${esc(t)}</button>`).join('')}
    </div>
    <div id="grid" class="grid">${BODIES.map(cardHTML).join('')}</div>
    <p id="empty" class="empty hidden">没有匹配的天体。</p>
  </section>`;
}

function cspan() { return CATS.map(c => c.title).join(' · '); }

function viewObject(id) {
  const b = BY_ID[id];
  if (!b) return view404();
  const idx = BODIES.findIndex(x => x.id === id);
  const prev = BODIES[(idx - 1 + BODIES.length) % BODIES.length];
  const next = BODIES[(idx + 1) % BODIES.length];
  return `
  <article class="object">
    <div class="stage" id="stage">
      <div class="stage-inner" id="stageInner">
        ${b.photo
          ? `<img class="l-back" src="assets/img/${b.img}.webp" alt="" aria-hidden="true">
             <img class="l-front" src="assets/img/${b.img}.webp" alt="${esc(b.name)}">`
          : `<div class="art art-${b.art}" aria-hidden="true"></div>`}
        <span class="stage-glow"></span>
      </div>
      <span class="stage-hint">拖动旋转 · 双击复位 · 滚轮缩放</span>
    </div>
    ${b.credit ? `<p class="credit">影像：${esc(b.credit.artist)} · ${esc(b.credit.license)}</p>` : ''}
    <div class="object-head">
      <p class="kicker">${esc(b.cat)}</p>
      <h1>${esc(b.name)}</h1>
      <p class="en">${esc(b.en)}</p>
    </div>
    <div class="object-body">
      <dl class="obj-spec">
        ${b.type ? `<div><dt>类型</dt><dd>${esc(b.type)}</dd></div>` : ''}
        ${b.con && b.con !== '—' ? `<div><dt>星座</dt><dd>${esc(b.con)}</dd></div>` : ''}
        <div><dt>距离</dt><dd>${esc(b.dist || b.meta)}</dd></div>
        ${b.mag ? `<div><dt>视星等</dt><dd>${esc(b.mag)}</dd></div>` : ''}
        ${b.size ? `<div><dt>视直径</dt><dd>${esc(b.size)}</dd></div>` : ''}
        <div><dt>分类</dt><dd>${esc(b.cat)}</dd></div>
      </dl>
      ${b.tips ? `<p class="tip-line">🔭 ${esc(b.tips)}</p>` : ''}
      <div class="object-meta">
        <span>${esc(b.meta)}</span>
        <span>${esc(b.scope)}</span>
        <button class="fav-btn ${favs.has(b.id) ? 'on' : ''}" data-fav="${b.id}">${favs.has(b.id) ? '已收藏' : '收藏'}</button>
      </div>
      <blockquote>${esc(b.quote)}</blockquote>
      <p class="para">${esc(b.desc)}</p>
      <p class="para">${esc(b.desc2)}</p>
      <nav class="pager">
        <a href="#/object/${prev.id}">← ${esc(prev.name)}</a>
        <a href="#/object/${next.id}">${esc(next.name)} →</a>
      </nav>
    </div>
  </article>`;
}

function viewTonight() {
  const g = geo();
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const jd = SKY.jdFromDate(now);
  const phase = SKY.moonPhase(jd);
  const moon = SKY.moonPosition(jd, g.lat, g.lon);
  const moonRT = SKY.riseTransitSet(moon.ra, moon.dec, g.lat, g.lon, dayStart);
  const tw = SKY.twilight(now, g.lat, g.lon);
  const planets = SKY.planetPositions(jd, g.lat, g.lon)
    .map(p => ({ ...p, rt: SKY.riseTransitSet(p.ra, p.dec, g.lat, g.lon, dayStart) }));

  const rows = planets.map(p => {
    const r = p.rt;
    const vis = r.neverUp ? '整夜不可见' : r.alwaysUp ? '整夜可见' : `${hhmm(r.rise)} 升 / ${hhmm(r.transit)} 中天 / ${hhmm(r.set)} 落`;
    return `<tr>
      <td class="pn">${p.cn}</td>
      <td>${p.alt > 0 ? Math.round(p.alt) + '°' : '—'}</td>
      <td>${p.alt > 0 ? compass(p.az) : '—'}</td>
      <td>${vis}</td>
      <td>${Math.round(r.maxAlt)}°</td>
    </tr>`;
  }).join('');

  const deepSkyOK = phase.illum < 0.45 || moon.alt < 5;
  const tip = deepSkyOK
    ? '月亮影响较小，适合去看星云与星系。'
    : '月亮偏亮，建议以月球、行星、双星和疏散星团为主。';

  const suggestions = BODIES.slice((now.getDate() * 3) % BODIES.length).concat(BODIES).slice(0, 3);

  return `
  <section class="section first">
    <div class="section-head">
      <h2>今晚可见</h2>
      <p>按 ${esc(g.name)}（${g.lat.toFixed(2)}°, ${g.lon.toFixed(2)}°）计算 · 近似天文算法</p>
    </div>

    <div class="tonight-grid">
      <div class="panel moon-panel">
        ${moonPath(phase.illum, phase.phaseAngle < 180)}
        <h3>${phase.name}</h3>
        <p>照亮 ${Math.round(phase.illum * 100)}% · 月龄 ${phase.age.toFixed(1)} 天</p>
        <p class="dim">${moon.alt > 0 ? `此刻在${compass(moon.az)}方 ${Math.round(moon.alt)}° 高处` : '此刻在地平线下'}</p>
        <p class="dim">${moonRT.neverUp ? '今天不升起' : moonRT.alwaysUp ? '整夜在地平线上' : `${hhmm(moonRT.rise)} 升 · ${hhmm(moonRT.set)} 落`}</p>
      </div>

      <div class="panel">
        <h3>暮光与黑夜</h3>
        <ul class="times">
          <li><span>天文暮光结束（全黑）</span><b>${hhmm(tw.astroDusk)}</b></li>
          <li><span>天文晨光开始</span><b>${hhmm(tw.astroDawn)}</b></li>
          <li><span>民用暮光</span><b>${hhmm(tw.dusk)}</b></li>
        </ul>
        <p class="dim">真正的深空观测窗口：天文暮光结束到天文晨光开始之间。</p>
      </div>

      <div class="panel wide">
        <h3>行星</h3>
        <table class="ptable">
          <thead><tr><th>行星</th><th>高度</th><th>方位</th><th>升 / 中天 / 落</th><th>最大高度</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>

    <div class="panel tip">
      <h3>今晚建议</h3>
      <p>${tip}</p>
      <p class="dim">月亮高度超过 30° 且亮度超过 50% 时，星云、星系基本看不清；行星与月球几乎不受影响。</p>
    </div>

    <div class="section-head sub">
      <h3>今晚可以试试这些天体</h3>
    </div>
    <div class="grid">${suggestions.map(cardHTML).join('')}</div>

    <div class="panel">
      <h3>观测位置</h3>
      <div class="geo-row">
        <input id="lat" type="number" step="0.0001" value="${g.lat}" placeholder="纬度">
        <input id="lon" type="number" step="0.0001" value="${g.lon}" placeholder="经度">
        <input id="gname" type="text" value="${esc(g.name)}" placeholder="地点名称">
        <button id="geosave" class="btn small">保存</button>
        <button id="geolocate" class="btn small ghost">用我的位置</button>
      </div>
    </div>
  </section>`;
}

function viewEvents() {
  const year = new Date().getFullYear();
  const now = new Date();
  const rows = DATA.showers.map(s => {
    const [m, d] = s.peak.split('-').map(Number);
    const peak = new Date(year, m - 1, d);
    const diff = Math.round((peak - now) / 86400000);
    const when = diff > 0 ? `${diff} 天后` : diff === 0 ? '就是今天' : `${-diff} 天前`;
    return `<tr><td class="pn">${esc(s.name)}</td><td>${m} 月 ${d} 日</td><td>${s.zhr}</td><td>${when}</td><td class="dim">${esc(s.note)}</td></tr>`;
  }).join('');

  // 未来 6 个月的月相关键日
  const phases = [];
  for (let i = 0; i < 190; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const p = SKY.moonPhase(SKY.jdFromDate(d));
    if (p.illum > 0.97) phases.push({ d, t: '满月' });
    else if (p.illum < 0.03) phases.push({ d, t: '新月' });
  }
  const uniq = [];
  for (const p of phases) {
    if (!uniq.length || Math.abs(uniq[uniq.length - 1].d - p.d) > 10 * 86400000) uniq.push(p);
  }

  return `
  <section class="section first">
    <div class="section-head">
      <h2>天象日历</h2>
      <p>${year} 年的流星雨与月相关键日 · 日期按当地时区估算</p>
    </div>
    <div class="panel">
      <h3>流星雨</h3>
      <table class="ptable">
        <thead><tr><th>流星雨</th><th>极大</th><th>ZHR</th><th>距离</th><th>说明</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="dim">ZHR 是理想暗空下的理论流量（颗/小时），实际观测通常只有 1/3~1/2。</p>
    </div>
    <div class="panel">
      <h3>最近的新月与满月</h3>
      <ul class="times">
        ${uniq.map(p => `<li><span>${p.t}</span><b>${p.d.getFullYear()}-${pad(p.d.getMonth() + 1)}-${pad(p.d.getDate())}</b></li>`).join('')}
      </ul>
      <p class="dim">新月前后 5 天是看深空的最佳窗口；满月前后适合看月面本身。</p>
    </div>
  </section>`;
}

function viewGuide() {
  return `
  <section class="section first">
    <div class="section-head">
      <h2>观测指南</h2>
      <p>从「今晚能不能看」到「怎么找到它」</p>
    </div>
    <div class="cards two">
      ${DATA.guides.map(g => `
        <div class="card">
          <h3>${esc(g.title)}</h3>
          <ol class="steps">${g.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        </div>`).join('')}
    </div>
    <p class="dim center">更多内容见 <a class="link" href="#/articles">科普文章</a> 与 <a class="link" href="#/glossary">术语词典</a>。</p>
  </section>`;
}

function viewGallery() {
  return `
  <section class="section first">
    <div class="section-head">
      <h2>深空影像墙</h2>
      <p>本站收录的真实望远镜影像 · 点击查看详情</p>
    </div>
    <div class="masonry">
      ${BODIES.map(b => `
        <a class="tile" href="#/object/${b.id}">
          <img loading="lazy" src="assets/img/${b.img}-s.webp" alt="${esc(b.name)}">
          <span class="tile-cap">${esc(b.name)}<em>${esc(b.scope)}</em></span>
        </a>`).join('')}
    </div>
  </section>`;
}

function viewArticles() {
  return `
  <section class="section first">
    <div class="section-head"><h2>科普文章</h2><p>写给想认真看星星的人</p></div>
    <div class="cards two">
      ${DATA.articles.map(a => `
        <a class="card" href="#/article/${a.id}">
          <h3>${esc(a.title)}</h3>
          <p>${esc(a.subtitle || '')}</p>
          <span class="more">${(a.tags || []).join(' · ')} · ${a.read || 5} 分钟 →</span>
        </a>`).join('')}
    </div>
  </section>`;
}

function viewArticle(id) {
  const a = DATA.articles.find(x => x.id === id);
  if (!a) return view404();
  return `
  <article class="section first article">
    <h1>${esc(a.title)}</h1>
    <p class="lede">${esc(a.subtitle || '')}</p>
    <p class="dim">${(a.tags || []).join(' · ')} · 约 ${a.read || 5} 分钟</p>
    ${a.body.map(p => `<p class="para">${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`).join('')}
    <p class="center"><a class="link" href="#/articles">← 返回文章列表</a></p>
  </article>`;
}

function viewGlossary() {
  return `
  <section class="section first">
    <div class="section-head"><h2>术语词典</h2><p>${DATA.glossary.length} 条常见天文术语</p></div>
    <input id="q" class="search full" type="search" placeholder="搜索术语…">
    <dl class="glossary" id="glist">
      ${DATA.glossary.map(g => `<div class="gitem"><dt>${esc(g.term)}</dt><dd>${esc(g.desc)}</dd></div>`).join('')}
    </dl>
  </section>`;
}

async function viewApod() {
  const fallback = () => {
    const b = BODIES[new Date().getDate() % BODIES.length];
    return `<div class="panel">
      <h3>今日推荐（离线）</h3>
      <p>NASA 每日天文图暂时取不到（网络或服务不可达）。先看本站收藏的天体：</p>
      <a class="card body-card inline" href="#/object/${b.id}">
        <div class="thumb"><img src="assets/img/${b.img}-s.webp" alt="${esc(b.name)}"></div>
        <div class="card-body"><h3>${esc(b.name)}</h3><p>${esc(b.meta)}</p></div>
      </a>
    </div>`;
  };

  try {
    const cacheKey = 'otw.apod';
    const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
    let data = cached && Date.now() - cached.t < 6 * 3600e3 ? cached.v : null;
    if (!data) {
      const r = await fetch('https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY');
      if (!r.ok) throw new Error('apod http ' + r.status);
      data = await r.json();
      localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), v: data }));
    }
    return `<section class="section first">
      <div class="section-head"><h2>今日天文图</h2><p>${esc(data.date || '')} · 来源 NASA APOD</p></div>
      <div class="apod">
        ${data.media_type === 'image'
          ? `<img src="${esc(data.url)}" alt="${esc(data.title || '')}">`
          : `<p class="dim">今日为视频内容：<a class="link" href="${esc(data.url)}" target="_blank" rel="noopener">${esc(data.url)}</a></p>`}
        <div class="apod-body">
          <h3>${esc(data.title || '')}</h3>
          <p class="para">${esc(data.explanation || '').slice(0, 1200)}</p>
          <p class="dim">图片版权归 NASA / 原作者所有。</p>
        </div>
      </div>
    </section>`;
  } catch (e) {
    return `<section class="section first"><div class="section-head"><h2>今日天文图</h2></div>${fallback()}</section>`;
  }
}

function view404() {
  return `<section class="section first"><h2>这片星域不存在</h2>
    <p class="dim">返回 <a class="link" href="#/">首页</a> 或 <a class="link" href="#/catalog">天体库</a>。</p></section>`;
}

/* ---------------- 路由 ---------------- */
const routes = {
  '': viewHome,
  'catalog': viewCatalog,
  'tonight': viewTonight,
  'events': viewEvents,
  'guide': viewGuide,
  'gallery': viewGallery,
  'articles': viewArticles,
  'glossary': viewGlossary,
  'apod': viewApod
};

async function render() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [head, param] = hash.split('/');
  let html;

  if (head === 'object') html = viewObject(param);
  else if (head === 'article') html = viewArticle(param);
  else if (routes[head]) html = await routes[head]();
  else html = view404();

  app.innerHTML = html;
  window.scrollTo(0, 0);
  bindView(head, param);
  bindStage();
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === head));
}

/* ---------------- 交互绑定 ---------------- */
function bindView(head, param) {
  // 收藏
  document.querySelectorAll('[data-fav]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.fav;
      if (favs.has(id)) favs.delete(id); else favs.add(id);
      saveFavs();
      if (btn.tagName === 'BUTTON') {
        btn.classList.toggle('on', favs.has(id));
        btn.textContent = favs.has(id) ? '已收藏' : '收藏';
      } else {
        btn.classList.toggle('faved', favs.has(id));
      }
    });
  });

  // 天体库筛选
  if (head === 'catalog') {
    const q = $('#q');
    const grid = $('#grid');
    const empty = $('#empty');
    let cat = 'all';
    let typ = 'all';

    const apply = () => {
      const kw = (q.value || '').trim().toLowerCase();
      const list = BODIES.filter(b => {
        const okCat = cat === 'all' || b.cat === cat;
        const okTyp = typ === 'all' || b.type === typ;
        const hay = (b.name + b.en + b.meta + b.scope + b.cat + b.type + b.con + b.dist + b.desc).toLowerCase();
        return okCat && okTyp && (!kw || hay.includes(kw));
      });
      grid.innerHTML = list.map(cardHTML).join('');
      empty.classList.toggle('hidden', list.length > 0);
      bindFavs();
    };
    document.querySelectorAll('.chip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('.chip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        cat = c.dataset.cat;
        apply();
      });
    });
    q.addEventListener('input', apply);
    document.querySelectorAll('.tchip').forEach(c => {
      c.addEventListener('click', () => {
        document.querySelectorAll('.tchip').forEach(x => x.classList.remove('active'));
        c.classList.add('active');
        typ = c.dataset.type;
        apply();
      });
    });
    document.getElementById('lucky')?.addEventListener('click', () => {
      const pick = BODIES[Math.floor(Math.random() * BODIES.length)];
      location.hash = '#/object/' + pick.id;
    });
  }

  // 术语搜索
  if (head === 'glossary') {
    const q = $('#q');
    q.addEventListener('input', () => {
      const kw = q.value.trim().toLowerCase();
      document.querySelectorAll('.gitem').forEach(it => {
        it.style.display = it.textContent.toLowerCase().includes(kw) ? '' : 'none';
      });
    });
  }

  // 今晚页的坐标
  if (head === 'tonight') {
    $('#geosave')?.addEventListener('click', () => {
      const lat = parseFloat($('#lat').value);
      const lon = parseFloat($('#lon').value);
      const name = $('#gname').value || '自定义位置';
      if (isNaN(lat) || isNaN(lon)) return;
      localStorage.setItem(GEO_KEY, JSON.stringify({ lat, lon, name }));
      render();
    });
    $('#geolocate')?.addEventListener('click', () => {
      if (!navigator.geolocation) return alert('浏览器不支持定位');
      navigator.geolocation.getCurrentPosition(p => {
        localStorage.setItem(GEO_KEY, JSON.stringify({
          lat: p.coords.latitude, lon: p.coords.longitude, name: '当前位置'
        }));
        render();
      }, () => alert('定位失败，请手动输入经纬度'));
    });
  }
}

function bindFavs() {
  document.querySelectorAll('[data-fav]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.fav;
      if (favs.has(id)) favs.delete(id); else favs.add(id);
      saveFavs();
      btn.classList.toggle('faved', favs.has(id));
    });
  });
}

/* 天体 3D 展台：拖动旋转 + 双层视差 + 陀螺仪 + 缩放 */
function bindStage() {
  const stage = document.getElementById('stage');
  const inner = document.getElementById('stageInner');
  if (!stage || !inner) return;

  let rx = 0, ry = 0, sx = 0, sy = 0, dragging = false, scale = 1;
  const apply = () => { inner.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(2)})`; };
  apply();

  stage.addEventListener('pointerdown', e => {
    dragging = true; sx = e.clientX; sy = e.clientY;
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    ry = Math.max(-42, Math.min(42, ry + (e.clientX - sx) * 0.22));
    rx = Math.max(-26, Math.min(26, rx - (e.clientY - sy) * 0.16));
    sx = e.clientX; sy = e.clientY;
    apply();
  });
  const end = () => { dragging = false; };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointerleave', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('dblclick', () => { rx = 0; ry = 0; scale = 1; apply(); });
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    scale = Math.max(1, Math.min(2.6, scale - e.deltaY * 0.0012));
    apply();
  }, { passive: false });

  // 手机：轻微倾斜就产生视差，像真的在看一个立体天体
  window.addEventListener('deviceorientation', e => {
    if (dragging || e.gamma == null || e.beta == null) return;
    ry = Math.max(-16, Math.min(16, e.gamma * 0.45));
    rx = Math.max(-12, Math.min(12, (e.beta - 45) * -0.25));
    apply();
  });
}

/* ---------------- 启动 ---------------- */
startStarfield();
addEventListener('hashchange', render);
render();
