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
        <a class="btn primary" href="#/universe">进入三维宇宙</a>
        <a class="btn" href="#/catalog">浏览天体库</a>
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

function viewPeak() {
  return `<section class="peak" id="peak" aria-label="天之峰运动社区">
    <div class="peak-loading"><p>天之峰 · PEAK</p><span>正在连接运动社区…</span></div>
  </section>`;
}

function viewUniverse(initialId = '') {
  return `
  <section class="universe" id="universe" data-initial="${esc(initialId)}" aria-label="三维宇宙开放世界">
    <div class="universe-stage" id="universe-stage"></div>
    <div class="universe-vignette"></div>
    <div class="universe-labels" id="universe-labels"></div>

    <header class="universe-header">
      <div class="universe-brand">
        <a class="universe-back" href="#/" aria-label="返回天之外首页" title="返回首页">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
        </a>
        <div class="universe-wordmark"><b>天之外</b><small>INTERSTELLAR ATLAS</small></div>
      </div>
      <div class="universe-header-actions">
        <span class="universe-live">LIVE UNIVERSE</span>
        <button class="universe-header-button" data-action="help">操作指南</button>
        <button class="universe-header-button" data-action="fullscreen">全屏</button>
      </div>
    </header>

    <div class="universe-welcome" aria-hidden="true">
      <p>BEYOND THE BLUE</p>
      <h1>星际，触手可及</h1>
      <span>选择一个世界，让好奇带你抵达</span>
    </div>

    <aside class="universe-browser" id="universe-browser" aria-label="天体索引">
      <div class="universe-panel-head">
        <div><h2>星域索引</h2><span id="universe-result-count"></span></div>
        <button class="universe-icon-button" data-action="close-browser" aria-label="关闭天体索引">×</button>
      </div>
      <div class="universe-search-wrap"><input class="universe-search" id="universe-search" type="search" placeholder="搜索行星、星云、星系…" autocomplete="off"></div>
      <div class="universe-category" id="universe-category"></div>
      <div class="universe-results" id="universe-results"></div>
      <div class="universe-browser-foot">选择目标后，将自动穿越星域并靠近</div>
    </aside>

    <article class="universe-info" id="universe-info" aria-live="polite"></article>
    <section class="universe-photo" id="universe-photo" aria-label="真实天体影像">
      <div class="universe-photo-backdrop" id="universe-photo-backdrop"></div>
      <div class="universe-photo-stage">
        <span class="universe-photo-kicker">REAL OBSERVATION · 真实观测影像</span>
        <img id="universe-photo-image" alt="">
        <span class="universe-photo-shine" aria-hidden="true"></span>
      </div>
      <p id="universe-photo-scope"></p>
    </section>
    <div class="universe-immersion">
      <button class="universe-immersion-back" data-action="exit-immersion" aria-label="返回星域全景">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>
        返回星域
      </button>
      <div class="universe-immersion-caption">
        <span>NOW EXPLORING</span>
        <b id="universe-immersion-title"></b>
        <button data-action="immersion-info" aria-controls="universe-info" aria-expanded="false">天体资料</button>
      </div>
      <p>拖动环绕 · 双指 / 滚轮缩放 · Esc 返回</p>
    </div>
    <section class="universe-earth-controls" id="universe-earth-controls" aria-label="三维地球仪控制">
      <div class="universe-earth-readout">
        <span>INTERACTIVE EARTH · 三维地球仪</span>
        <b id="universe-earth-level">全球视野 · 大洲与国家</b>
        <small id="universe-earth-status">拖动旋转，放大后查看更多地名</small>
      </div>
      <div class="universe-earth-actions">
        <button data-earth="zoom-out" aria-label="缩小地球">−</button>
        <button data-earth="zoom-in" aria-label="放大地球">＋</button>
        <button data-earth="home" aria-label="重置为全球视角" title="重置为全球视角">全球</button>
        <button data-earth="locate">定位我的位置</button>
      </div>
      <p>中文地图与地名 © <a href="https://lbs.amap.com/" target="_blank" rel="noopener">高德地图</a> · 全球中文地名 · 详细地图需联网</p>
    </section>
    <div class="universe-tooltip" id="universe-tooltip"></div>

    <div class="universe-flight-pad" id="universe-flight-pad" aria-label="飞行方向控制">
      <button data-fly="forward">前进</button><button data-fly="backward">后退</button>
      <button data-fly="up">上升</button><button data-fly="down">下降</button>
    </div>

    <p class="universe-context-hint" id="universe-context-hint">拖动环绕 · 滚轮缩放 · 点击天体 · 沉浸观赏</p>
    <nav class="universe-toolbar" aria-label="宇宙探索工具">
      <div class="universe-mode-switch">
        <button class="active" data-mode="orbit" aria-pressed="true">环绕观察</button>
        <button data-mode="fly" aria-pressed="false">自由飞行</button>
      </div>
      <button data-action="browser">天体索引</button>
      <button data-action="tour" aria-pressed="false">自动巡航</button>
      <button data-action="reset">返回全景</button>
      <span class="universe-toolbar-divider"></span>
      <button data-action="labels">天体标签</button>
      <button data-action="pause">暂停运动</button>
    </nav>
    <div class="universe-scale"><b>ARTISTIC STAR ATLAS</b>尺寸、距离与轨道为艺术化呈现</div>

    <section class="universe-help" id="universe-help" aria-label="操作指南">
      <button class="universe-icon-button" data-action="close-help" aria-label="关闭操作指南">×</button>
      <h2>你的宇宙漫游指南</h2>
      <p>不必遵循路线，星光会带你找到方向。</p>
      <div class="universe-help-grid">
        <div><b>环绕观察</b><span>拖动旋转视角，滚轮或双指缩放，右键拖动平移。</span></div>
        <div><b>自由飞行</b><span>拖动转向，WASD 移动，QE 升降，Shift 加速，滚轮推进。</span></div>
        <div><b>认识天体</b><span>单击或搜索天体，镜头靠近的同时显示旁边的高清真实影像；再点“沉浸观赏”全屏欣赏动态照片。点击专题名称可前往整片星域。</span></div>
        <div><b>三维地球仪</b><span>点击地球后拖动旋转、滚轮或双指缩放，地名会随视野逐级细化；授权后可定位自己的位置。</span></div>
        <div><b>触屏操作</b><span>单指拖动、双指缩放；飞行模式可用右侧方向按钮。</span></div>
        <div><b>快捷键</b><span>F 切换飞行模式，Esc 返回星域或关闭面板。</span></div>
        <div><b>自动巡航</b><span>沿着精选路线探访行星、星云、星系与黑洞。</span></div>
      </div>
      <p class="universe-help-note">这是用于欣赏与科普的艺术化星图，尺寸、距离、位置和运动速度不按真实比例，不能用于天文定位。深空天体使用程序化三维模型进行选星导航，点击与沉浸观赏均展示本地原始观测影像；行星表面纹理来自 <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>（CC BY 4.0）。地球仪使用高德中文地图与本地中文地理标签：全球展示国家、地区和主要地理名称，中国境内可逐级查看城市、道路和地点；详细地图与定位需要联网，定位仅在你的授权后进行。</p>
    </section>

    <div class="universe-loading" id="universe-loading">
      <div class="universe-load-mark"></div>
      <p>正在展开星域</p><span>让每一束远光，抵达你的眼前</span>
      <div class="universe-load-track"><i id="universe-progress"></i></div>
    </div>
  </section>`;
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
        <a class="btn small ghost" href="#/universe/${encodeURIComponent(b.id)}">在宇宙中探索</a>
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

async function getApod() {
  const cacheKey = 'otw.apod';
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(cacheKey) || 'null'); } catch {}
  let data = cached && Date.now() - cached.t < 6 * 3600e3 ? cached.v : null;
  if (!data) {
    const response = await fetch('https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY', { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('apod http ' + response.status);
    data = await response.json();
    if (!data || typeof data.title !== 'string' || typeof data.explanation !== 'string') throw new Error('apod content unavailable');
    try { localStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), v: data })); } catch {}
  }
  return data;
}

function apodSourceUrl(data) {
  return /^\d{4}-\d{2}-\d{2}$/.test(data.date || '')
    ? `https://apod.nasa.gov/apod/ap${data.date.slice(2).replaceAll('-', '')}.html`
    : 'https://apod.nasa.gov/apod/astropix.html';
}

async function viewArticles() {
  let daily;
  try {
    const data = await getApod();
    const source = apodSourceUrl(data);
    const image = data.media_type === 'image' && data.url;
    daily = `<article class="daily-article${image ? '' : ' no-media'}">
      ${image ? `<a class="daily-article-media" href="${source}" target="_blank" rel="noopener noreferrer"><img src="${esc(data.url)}" alt="${esc(data.title)}"></a>` : ''}
      <div class="daily-article-content">
        <p class="kicker">DAILY SCIENCE · NASA APOD</p>
        <h3>${esc(data.title)}</h3>
        <p class="daily-article-date">${esc(data.date || '')} · NASA 每日权威科普</p>
        <p class="daily-article-text">${esc(data.explanation).replace(/\n+/g, '<br>')}</p>
        <div class="daily-article-actions">
          <a class="btn primary small" href="${source}" target="_blank" rel="noopener noreferrer">阅读 NASA 完整原文 ↗</a>
          <a class="link" href="#/apod">欣赏今日天文图</a>
        </div>
        <p class="daily-article-note">每日自动更新 · 保留 NASA 英文原文与完整说明${data.copyright ? ` · 影像版权：${esc(data.copyright)}` : ''}</p>
      </div>
    </article>`;
  } catch {
    const a = DATA.articles[new Date().getDate() % DATA.articles.length];
    daily = `<article class="daily-article no-media">
      <div class="daily-article-content">
        <p class="kicker">每日精选 · 离线阅读</p>
        <h3>${esc(a.title)}</h3>
        <p class="daily-article-date">NASA 每日内容暂时无法连接，今天为你推荐本站中文科普。</p>
        <p class="daily-article-text">${esc(a.subtitle || '')}</p>
        <div class="daily-article-actions">
          <a class="btn primary small" href="#/article/${a.id}">阅读今日中文精选 →</a>
          <a class="link" href="https://apod.nasa.gov/apod/astropix.html" target="_blank" rel="noopener noreferrer">访问 NASA APOD ↗</a>
        </div>
      </div>
    </article>`;
  }
  return `
  <section class="section first">
    <div class="section-head"><h2>科普文章</h2><p>每天一篇权威精选，也保留值得细读的中文长文</p></div>
    ${daily}
    <div class="section-head sub"><h2>经典科普专栏</h2><p>${DATA.articles.length} 篇中文长文 · 写给想认真看星星的人</p></div>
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
    const data = await getApod();
    const source = apodSourceUrl(data);
    return `<section class="section first">
      <div class="section-head"><h2>今日天文图</h2><p>${esc(data.date || '')} · 来源 NASA APOD</p></div>
      <div class="apod">
        ${data.media_type === 'image'
          ? `<img src="${esc(data.url)}" alt="${esc(data.title || '')}">`
          : `<p class="dim">今日为视频内容：<a class="link" href="${esc(data.url)}" target="_blank" rel="noopener">${esc(data.url)}</a></p>`}
        <div class="apod-body">
          <h3>${esc(data.title || '')}</h3>
          <p class="para">${esc(data.explanation || '').slice(0, 1200)}</p>
          <p><a class="link" href="${source}" target="_blank" rel="noopener noreferrer">阅读 NASA 当日完整原文 ↗</a></p>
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
  'peak': viewPeak,
  'universe': viewUniverse,
  'catalog': viewCatalog,
  'tonight': viewTonight,
  'events': viewEvents,
  'guide': viewGuide,
  'gallery': viewGallery,
  'articles': viewArticles,
  'glossary': viewGlossary,
  'apod': viewApod
};

let disposeUniverse = null;
let disposePeak = null;
let renderVersion = 0;

async function render() {
  const version = ++renderVersion;
  disposeUniverse?.();
  disposeUniverse = null;
  disposePeak?.();
  disposePeak = null;
  document.body.classList.remove('universe-open');
  document.body.classList.toggle('peak-open', location.hash.replace(/^#\/?/, '').split('/')[0] === 'peak');
  const hash = location.hash.replace(/^#\/?/, '');
  const [head, param] = hash.split('/');
  let html;

  if (head === 'object') html = viewObject(param);
  else if (head === 'article') html = viewArticle(param);
  else if (routes[head]) html = await routes[head](param);
  else html = view404();

  if (version !== renderVersion) return;
  app.innerHTML = html;
  window.scrollTo(0, 0);
  bindView(head, param);
  bindStage();
  if (head === 'universe') mountUniverseView(version);
  if (head === 'peak') mountPeakView(version);
  $('.brand-cn').textContent = head === 'peak' ? '天之峰' : '天之外';
  $('.brand-en').textContent = head === 'peak' ? 'PEAK' : 'OUTER SPACE';
  document.title = head === 'peak' ? '天之峰 · 运动社区' : '天之外 · OUTER SPACE';
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === head));
}

async function mountUniverseView(version) {
  document.body.classList.add('universe-open');
  try {
    const { mountUniverse } = await import('./universe.js?v=20261206-2');
    if (version !== renderVersion) return;
    const root = document.getElementById('universe');
    disposeUniverse = mountUniverse(root, BODIES, CATS);
  } catch (error) {
    console.error('三维星域启动失败：', error);
    if (version !== renderVersion) return;
    const loading = document.getElementById('universe-loading');
    if (loading) {
      loading.classList.add('failed');
      loading.innerHTML = '<p>三维星域暂时未能启动</p><span>请使用支持 WebGL 的现代浏览器并开启硬件加速。</span><a class="btn" href="#/catalog">返回天体库</a>';
    }
  }
}

async function mountPeakView(version) {
  try {
    const { mountPeak } = await import('./peak.js?v=20261206-2');
    if (version !== renderVersion) return;
    const root = document.getElementById('peak');
    disposePeak = mountPeak(root);
  } catch (error) {
    console.error('天之峰运动社区启动失败：', error);
    if (version !== renderVersion) return;
    const root = document.getElementById('peak');
    if (root) root.innerHTML = '<div class="peak-loading"><p>暂时未能进入天之峰</p><span>请刷新页面重试。</span><a class="btn" href="#/">返回天之外</a></div>';
  }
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
