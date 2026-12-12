const STORAGE_KEY = 'tju.peak.community.v1';

const KINDS = {
  run: { name: '跑步', en: 'RUN', glyph: '跑', color: '#63f5d2' },
  bike: { name: '骑行', en: 'RIDE', glyph: '骑', color: '#75c7ff' },
  walk: { name: '步行', en: 'WALK', glyph: '走', color: '#ffc875' },
  swim: { name: '游泳', en: 'SWIM', glyph: '泳', color: '#bca8ff' }
};

const MODE_DETAILS = {
  run: { type: '户外 GPS', stats: '距离、配速、步频', note: '每 1 km 记一个分段。' },
  bike: { type: '户外 GPS', stats: '实时速度、均速、爬升', note: '保存最高速度及每 5 km 分段。' },
  walk: { type: '户外 GPS 与计步', stats: '步数、距离、步频', note: '计步传感器可用时显示步数。' },
  swim: { type: '泳池计趟', stats: '趟数、距离、百米配速', note: '选 25 或 50 米池，游完一趟点一次。' }
};

const ATHLETES = [
  { id: 'a1', name: '夜航的鲸', kind: 'run', week: 68.4, total: 486.2, streak: 21 },
  { id: 'a2', name: '破风者', kind: 'bike', week: 61.2, total: 712.8, streak: 16 },
  { id: 'a3', name: '青年湖守夜人', kind: 'run', week: 55.8, total: 392.5, streak: 30 },
  { id: 'a4', name: '三公里战士', kind: 'run', week: 49.3, total: 286.4, streak: 12 },
  { id: 'a5', name: '卫津路飞人', kind: 'run', week: 44.7, total: 517.3, streak: 18 },
  { id: 'a6', name: '北纬39°', kind: 'walk', week: 41, total: 238.6, streak: 26 },
  { id: 'a7', name: '配速强迫症', kind: 'run', week: 38.6, total: 334.1, streak: 9 },
  { id: 'a8', name: '骑行不回头', kind: 'bike', week: 35.2, total: 428.9, streak: 14 },
  { id: 'a9', name: '单车环湖', kind: 'bike', week: 32.9, total: 276.3, streak: 8 },
  { id: 'a10', name: '体测速通', kind: 'run', week: 30.4, total: 188.5, streak: 11 },
  { id: 'a11', name: '追风少年', kind: 'walk', week: 28.8, total: 196.7, streak: 7 },
  { id: 'a12', name: '游泳馆常客', kind: 'swim', week: 8.6, total: 46.8, streak: 19 },
  { id: 'a13', name: '晨跑打卡机', kind: 'run', week: 24.5, total: 226.2, streak: 24 },
  { id: 'a14', name: '风里雨里', kind: 'swim', week: 6.4, total: 38.2, streak: 6 }
];

const CHALLENGES = [
  { id: 'week15', name: '一周十五公里', desc: '用七次出发，或一次长跑，让本周里程抵达 15 km。', kind: 'all', target: 15, unit: 'km', label: '本周里程' },
  { id: 'run5', name: '五公里俱乐部', desc: '完成一次 5 km 跑步，不设配速门槛，只庆祝坚持。', kind: 'run', target: 5, unit: 'km', label: '累计有效跑步' },
  { id: 'bike20', name: '破风二十公里', desc: '约上社区骑友，用 20 km 换一场开阔的风。', kind: 'bike', target: 20, unit: 'km', label: '累计有效骑行' }
];

const esc = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const number = (value, max = 100000) => Math.max(0, Math.min(max, Number(value) || 0));
const formatNumber = value => Number(value.toFixed(value >= 100 ? 0 : 1)).toLocaleString('zh-CN');
const startOfWeek = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return date.getTime();
};

function seedPosts() {
  const now = Date.now();
  return [
    { id: 's1', userId: 'a2', kind: 'bike', distance: 23.4, duration: 66, text: '环湖两圈，风有点大，但节奏很稳。今晚有人一起吗？', at: now - 12 * 60000, likes: 38, comments: [{ name: '单车环湖', text: '明晚七点可以，老地方见。', at: now - 8 * 60000 }] },
    { id: 's2', userId: 'a4', kind: 'run', distance: 5, duration: 29, text: '今天配速 5′48″，比上周快了 12 秒。微小的进步也值得记录。', at: now - 47 * 60000, likes: 26, comments: [] },
    { id: 's3', userId: 'a3', kind: 'run', distance: 6.8, duration: 38, text: '晚上十点的青年湖，只有脚步和路灯。慢一点，也能到很远。', at: now - 2 * 3600000, likes: 64, comments: [{ name: '夜航的鲸', text: '这句话收藏了，明天夜跑见。', at: now - 90 * 60000 }] },
    { id: 's4', userId: 'a12', kind: 'swim', distance: .8, duration: 25, text: '泳道十六个来回。最后五十米很累，但没有停下。', at: now - 5 * 3600000, likes: 19, comments: [] },
    { id: 's5', userId: 'a6', kind: 'walk', distance: 4.2, duration: 52, text: '饭后沿着卫津路慢慢走，今天的晚霞是额外奖励。', at: now - 8 * 3600000, likes: 31, comments: [] }
  ];
}

function defaultState() {
  return {
    profile: { name: '天大运动者', goal: 20 },
    activities: [],
    posts: [],
    likes: {},
    comments: {},
    follows: [],
    joined: []
  };
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return defaultState();
    const base = defaultState();
    return {
      ...base,
      ...saved,
      profile: { ...base.profile, ...(saved.profile || {}) },
      activities: Array.isArray(saved.activities) ? saved.activities : [],
      posts: Array.isArray(saved.posts) ? saved.posts : [],
      follows: Array.isArray(saved.follows) ? saved.follows : [],
      joined: Array.isArray(saved.joined) ? saved.joined : [],
      likes: saved.likes && typeof saved.likes === 'object' ? saved.likes : {},
      comments: saved.comments && typeof saved.comments === 'object' ? saved.comments : {}
    };
  } catch (_) {
    return defaultState();
  }
}

function relativeTime(timestamp) {
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} 小时前`;
  return `${Math.floor(minutes / 1440)} 天前`;
}

function activityDate(timestamp) {
  return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(timestamp));
}

export function mountPeak(root, section = 'train', initialMode = '') {
  const nativeTraining = window.harmoPortal || window.tjuPeak;
  const pages = { train: '训练', community: '动态', ranking: '排行', challenges: '挑战' };
  if (section !== 'modes' && !Object.prototype.hasOwnProperty.call(pages, section)) section = 'train';
  let state = loadState();
  let scope = 'week';
  let kind = 'all';
  let feed = 'latest';
  let showAll = false;
  let commentsOpen = new Set();
  let toast = '';
  let toastTimer = 0;
  const samples = seedPosts();

  const save = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      notify('浏览器存储空间不足，本次内容可能无法在刷新后保留');
    }
  };

  function notify(message) {
    toast = message;
    clearTimeout(toastTimer);
    render();
    toastTimer = setTimeout(() => {
      toast = '';
      const element = root.querySelector('.peak-toast');
      if (element) element.remove();
    }, 4200);
  }

  const myActivities = (activityKind = kind, from = 0) => state.activities.filter(activity =>
    activity.valid !== false && (activityKind === 'all' || activity.kind === activityKind) && activity.at >= from);
  const distanceOf = activities => activities.reduce((sum, activity) => sum + number(activity.distance), 0);
  const weekDistance = (activityKind = 'all') => distanceOf(myActivities(activityKind, startOfWeek()));
  const totalDistance = (activityKind = 'all') => distanceOf(myActivities(activityKind));
  const allPosts = () => [...state.posts, ...samples].sort((a, b) => b.at - a.at);

  function streakDays() {
    const days = new Set(state.activities.filter(item => item.valid !== false).map(item => {
      const date = new Date(item.at);
      return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    }));
    if (!days.size) return 0;
    const cursor = new Date();
    cursor.setHours(0, 0, 0, 0);
    const key = () => `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (!days.has(key())) cursor.setDate(cursor.getDate() - 1);
    let count = 0;
    while (days.has(key())) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }

  function peakScore() {
    return Math.round(totalDistance() * 12 + state.activities.length * 8 + streakDays() * 30);
  }

  function level() {
    const score = peakScore();
    if (score >= 1500) return '巅峰';
    if (score >= 600) return '破风';
    if (score >= 200) return '进阶';
    return '起步';
  }

  function leaders() {
    const source = ATHLETES.filter(athlete => kind === 'all' || athlete.kind === kind).map(athlete => ({
      ...athlete,
      distance: scope === 'week' ? athlete.week : athlete.total,
      me: false
    }));
    source.push({
      id: 'me', name: state.profile.name || '我', kind: kind === 'all' ? 'run' : kind,
      distance: scope === 'week' ? weekDistance(kind) : totalDistance(kind), streak: streakDays(), me: true
    });
    return source.sort((a, b) => b.distance - a.distance).map((athlete, index) => ({ ...athlete, rank: index + 1 }));
  }

  function avatar(name, mine = false) {
    return `<span class="peak-avatar${mine ? ' me' : ''}" aria-hidden="true">${esc(name.trim().slice(0, 1) || '我')}</span>`;
  }

  function postCard(post) {
    const athlete = ATHLETES.find(item => item.id === post.userId);
    const mine = post.userId === 'me';
    const name = mine ? state.profile.name : athlete?.name || '社区成员';
    const sport = KINDS[post.kind] || KINDS.run;
    const liked = !!state.likes[post.id];
    const comments = [...(post.comments || []), ...(state.comments[post.id] || [])];
    const following = state.follows.includes(post.userId);
    return `<article class="peak-post" data-post="${esc(post.id)}">
      <header class="peak-post-head">
        ${avatar(name, mine)}
        <div class="peak-post-author"><b>${esc(name)}${mine ? '<span>我</span>' : ''}</b><small>${relativeTime(post.at)} · ${sport.name}</small></div>
        ${!mine ? `<button class="peak-follow${following ? ' following' : ''}" data-action="follow" data-id="${post.userId}" aria-pressed="${following}">${following ? '已关注' : '+ 关注'}</button>` : `<button class="peak-icon-button" data-action="delete" data-id="${post.id}" aria-label="删除这条动态">×</button>`}
      </header>
      <p class="peak-post-text">${esc(post.text)}</p>
      ${post.distance > 0 ? `<div class="peak-activity" style="--sport:${sport.color}">
        <span class="peak-activity-kind">${sport.glyph}</span>
        <div><b>${formatNumber(number(post.distance))}<small> km</small></b><span>${sport.en} · 运动距离</span></div>
        <div><b>${Math.round(number(post.duration, 100000))}<small> min</small></b><span>运动时长</span></div>
        <span class="peak-activity-date">${activityDate(post.at)}</span>
      </div>` : ''}
      <footer class="peak-post-actions">
        <button class="${liked ? 'liked' : ''}" data-action="like" data-id="${post.id}" aria-pressed="${liked}"><span aria-hidden="true">♥</span> ${number(post.likes) + (liked ? 1 : 0)}</button>
        <button data-action="comments" data-id="${post.id}" aria-expanded="${commentsOpen.has(post.id)}">评论 ${comments.length}</button>
        <button data-action="share" data-id="${post.id}">分享</button>
      </footer>
      ${commentsOpen.has(post.id) ? `<section class="peak-comments">
        ${comments.map(comment => `<p><b>${esc(comment.name)}</b><span>${esc(comment.text)}</span><small>${relativeTime(comment.at)}</small></p>`).join('') || '<p class="peak-comment-empty">还没有评论，来说句鼓励吧。</p>'}
        <form data-form="comment" data-id="${post.id}"><input name="comment" maxlength="160" required placeholder="友善交流，互相加油…" aria-label="评论内容"><button type="submit">发送</button></form>
      </section>` : ''}
    </article>`;
  }

  function leaderboard() {
    const ranking = leaders();
    const me = ranking.find(item => item.me);
    const visible = showAll ? ranking : ranking.filter(item => item.rank <= 7 || item.me);
    const podium = ranking.slice(0, 3);
    return `<aside class="peak-ranking" id="peak-ranking">
      <div class="peak-section-heading"><div><span>PEAK RANKING</span><h2>巅峰榜</h2></div><b>${scope === 'week' ? '本周' : '累计'}</b></div>
      <div class="peak-segmented">
        <button class="${scope === 'week' ? 'active' : ''}" data-action="scope" data-value="week">本周</button>
        <button class="${scope === 'all' ? 'active' : ''}" data-action="scope" data-value="all">累计</button>
      </div>
      <div class="peak-kind-filter">
        <button class="${kind === 'all' ? 'active' : ''}" data-action="kind" data-value="all">全部</button>
        ${Object.entries(KINDS).map(([id, sport]) => `<button class="${kind === id ? 'active' : ''}" data-action="kind" data-value="${id}">${sport.name}</button>`).join('')}
      </div>
      <div class="peak-podium">${podium.map((athlete, index) => `<div class="peak-podium-item place-${index + 1}">
        ${avatar(athlete.name, athlete.me)}<b>${esc(athlete.name)}</b><span>${formatNumber(athlete.distance)} km</span><i>${athlete.rank}</i>
      </div>`).join('')}</div>
      <div class="peak-leader-list">${visible.map(athlete => `<div class="peak-leader${athlete.me ? ' me' : ''}">
        <span class="peak-rank">${athlete.rank}</span>${avatar(athlete.name, athlete.me)}
        <div><b>${esc(athlete.name)}${athlete.me ? ' · 我' : ''}</b><small>${KINDS[athlete.kind]?.name || '运动'} · 连续 ${athlete.streak} 天</small></div>
        <strong>${formatNumber(athlete.distance)}<small> km</small></strong>
      </div>`).join('')}</div>
      ${ranking.length > 7 ? `<button class="peak-show-all" data-action="show-all">${showAll ? '收起榜单' : '查看完整榜单'}</button>` : ''}
      <p class="peak-my-rank">我的当前位置 <b>第 ${me.rank} 名</b><span>再出发一次，就可能向前一步。</span></p>
    </aside>`;
  }

  function challenges() {
    return `<section class="peak-challenges" id="peak-challenges">
      <div class="peak-section-heading"><div><span>MOVE TOGETHER</span><h2>一起完成，比独自坚持更远</h2></div></div>
      <div class="peak-challenge-grid">${CHALLENGES.map(challenge => {
        const joined = state.joined.includes(challenge.id);
        const progress = challenge.kind === 'all' ? weekDistance() : totalDistance(challenge.kind);
        const percent = Math.min(100, progress / challenge.target * 100);
        return `<article class="peak-challenge${joined ? ' joined' : ''}">
          <span class="peak-challenge-tag">${challenge.kind === 'all' ? '本周挑战' : KINDS[challenge.kind].name + '挑战'}</span>
          <h3>${challenge.name}</h3><p>${challenge.desc}</p>
          <div class="peak-challenge-progress"><span><i style="width:${percent}%"></i></span><b>${formatNumber(progress)} / ${challenge.target} ${challenge.unit}</b></div>
          <button data-action="join" data-id="${challenge.id}">${joined ? '已加入 · 继续加油' : '加入挑战'}</button>
        </article>`;
      }).join('')}</div>
    </section>`;
  }

  function render() {
    const score = peakScore();
    const weekly = weekDistance();
    const goal = number(state.profile.goal, 500) || 20;
    const goalPercent = Math.min(100, weekly / goal * 100);
    const filteredPosts = allPosts().filter(post => feed === 'mine' ? post.userId === 'me' : feed === 'following' ? state.follows.includes(post.userId) || post.userId === 'me' : true);
    const navigation = `<nav class="peak-local-nav" aria-label="天之峰栏目">
      ${Object.entries(pages).map(([page, label]) => `<a href="#/peak${page === 'train' ? '' : '/' + page}"${(page === section || page === 'train' && section === 'modes') ? ' aria-current="page"' : ''}>${label}</a>`).join('')}
    </nav>`;
    const training = `
      <section class="peak-opening" aria-labelledby="peak-title">
        <div class="peak-hero">
          <div class="peak-hero-copy">
            <p class="peak-kicker">HarmoTJU 运动社区</p>
            <h1 id="peak-title">天之<em>峰</em></h1>
            <p class="peak-tagline">总要去看看，自己的巅峰在哪里。</p>
            <div class="peak-hero-actions">
              <button class="peak-primary" data-action="choose-mode">开始训练 <span aria-hidden="true">↗</span></button>
              <button class="peak-secondary" data-action="record">补记运动</button>
            </div>
          </div>
          <div class="peak-hero-visual" aria-hidden="true">
            <svg viewBox="0 0 640 330" preserveAspectRatio="xMidYMid slice" fill="none"><path d="M-60 299 83 192l78 39 123-127 57 48L434 36l75 102 45-30 146 148"/><path d="m-60 324 143-97 78 42 123-127 57 52L434 63l75 105 45-32 146 131"/><path d="m-60 350 143-94 78 38 123-122 57 47L434 86l75 109 45-32 146 133"/><path d="m-60 383 143-97 78 38 123-126 57 50L434 118l75 110 45-40 146 134"/><path class="peak-route" d="M94 288c44-38 68-49 108-29 78 38 82-102 150-89 46 9 51-63 82-134"/><circle cx="434" cy="36" r="6"/></svg>
          </div>
        </div>
        <div class="peak-mode-grid" aria-label="选择运动模式">
          ${Object.entries(KINDS).map(([mode, sport]) => `<button type="button" data-action="mode" data-value="${mode}"><span class="mode-mark ${mode}" aria-hidden="true"></span><strong>${sport.name}</strong></button>`).join('')}
        </div>
        <section class="peak-stats" aria-label="我的运动进度">
          <div class="peak-goal"><span>本周里程</span><b>${formatNumber(weekly)}<small> / ${formatNumber(goal)} km</small></b>
            <div role="progressbar" aria-label="本周目标" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(goalPercent)}"><i style="width:${goalPercent}%"></i></div>
          </div>
          <div><span>连续打卡</span><b>${streakDays()}<small> 天</small></b></div>
          <div><span>巅峰值</span><b>${score}</b><p>${level()}</p></div>
        </section>
      </section>
    `;

    const modes = `
      <section class="peak-modes" aria-labelledby="modes-title">
        <header class="peak-modes-heading">
          <div><h1 id="modes-title">选择训练模式</h1><p>选择运动类型，查看对应的实时数据。</p></div>
          ${typeof nativeTraining?.start === 'function' ? '<button type="button" data-action="native-track">本机记录</button>' : ''}
        </header>
        <div class="peak-mode-cards">
        ${Object.entries(KINDS).map(([id, sport]) => {
          const details = MODE_DETAILS[id];
          return `<button type="button" class="peak-mode-card ${id}" data-action="mode" data-value="${id}">
            <div class="mode-card-header"><span>${details.type}</span><i aria-hidden="true">↗</i></div>
            <strong>${sport.name}</strong><span class="mode-card-data">${details.stats}</span>
            <small>${details.note}</small>
          </button>`;
        }).join('')}
        </div>
      </section>`;
    const community = `
      <div class="peak-layout">
        <section class="peak-community" id="peak-community">
          <div class="peak-section-heading"><h2>社区动态</h2><b>${filteredPosts.length} 条动态</b></div>
          <form class="peak-composer" data-form="post">
            <div class="peak-composer-top">${avatar(state.profile.name, true)}<textarea name="text" required maxlength="500" placeholder="今天跑过哪条路，骑到了哪里？" aria-label="动态内容"></textarea></div>
            <div class="peak-composer-fields">
              <label>运动<select name="kind">${Object.entries(KINDS).map(([id, sport]) => `<option value="${id}">${sport.name}</option>`).join('')}</select></label>
              <label>距离（km）<input name="distance" type="number" min="0" max="1000" step="0.1" value="0" inputmode="decimal"></label>
              <label>用时（分）<input name="duration" type="number" min="0" max="100000" step="1" value="0" inputmode="numeric"></label>
              <button type="submit">发布动态</button>
            </div>
            <p>填写距离后，本条记录将计入本机运动统计。</p>
          </form>
          <div class="peak-feed-tabs"><button class="${feed === 'latest' ? 'active' : ''}" data-action="feed" data-value="latest">最新动态</button><button class="${feed === 'following' ? 'active' : ''}" data-action="feed" data-value="following">我的关注</button><button class="${feed === 'mine' ? 'active' : ''}" data-action="feed" data-value="mine">我的发布</button></div>
          <div class="peak-feed">${filteredPosts.map(postCard).join('') || '<div class="peak-empty"><b>这里还很安静</b><p>发布第一条动态，或去关注一位同路的人。</p></div>'}</div>
        </section>
        <div class="peak-sidebar">
          <form class="peak-profile" data-form="profile"><span>我的社区名片</span><label>昵称<input name="nickname" maxlength="16" value="${esc(state.profile.name)}" required></label><label>每周目标 km<input name="goal" type="number" min="1" max="500" step="1" value="${goal}" required></label><button type="submit">保存名片</button></form>
        </div>
      </div>
    `;
    const rankingPage = `<div class="peak-single">${leaderboard()}</div>`;
    const challengesPage = `<div class="peak-single">${challenges()}</div>`;
    const content = section === 'community' ? community : section === 'ranking' ? rankingPage
      : section === 'challenges' ? challengesPage : section === 'modes' ? modes : training;
    root.innerHTML = `${navigation}${content}
      <footer class="peak-footer"><a href="#/">天之外首页 ↗</a><p>发布和互动保存在本机，社区成员与排行含演示数据。</p></footer>
      ${toast ? `<div class="peak-toast" role="status">${esc(toast)}</div>` : ''}
    `;
  }

  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === 'record') {
      location.hash = '#/peak/community';
    } else if (action === 'choose-mode') {
      location.hash = '#/peak/modes';
    } else if (action === 'mode') {
      const mode = button.dataset.value;
      if (!Object.prototype.hasOwnProperty.call(KINDS, mode)) return;
      if (typeof nativeTraining?.start === 'function') {
        nativeTraining.start(mode);
      } else {
        location.hash = '#/peak/community/' + mode;
      }
    } else if (action === 'native-track') {
      if (typeof nativeTraining?.start === 'function') {
        try {
          notify('正在打开本机记录…');
          nativeTraining.start('home');
        } catch {
          notify('暂时无法打开打卡，可先补记运动。');
        }
      } else {
        location.hash = '#/peak/community';
      }
    } else if (action === 'scope') {
      scope = button.dataset.value;
      showAll = false;
      render();
    } else if (action === 'kind') {
      kind = button.dataset.value;
      showAll = false;
      render();
    } else if (action === 'feed') {
      feed = button.dataset.value;
      render();
    } else if (action === 'show-all') {
      showAll = !showAll;
      render();
    } else if (action === 'like') {
      state.likes[id] = !state.likes[id];
      save();
      render();
    } else if (action === 'comments') {
      if (commentsOpen.has(id)) commentsOpen.delete(id); else commentsOpen.add(id);
      render();
      root.querySelector(`[data-post="${CSS.escape(id)}"] input`)?.focus();
    } else if (action === 'follow') {
      state.follows = state.follows.includes(id) ? state.follows.filter(item => item !== id) : [...state.follows, id];
      save();
      render();
    } else if (action === 'join') {
      if (!state.joined.includes(id)) state.joined.push(id);
      save();
      notify('挑战已加入，下一次运动会自动累计进度');
    } else if (action === 'delete') {
      const post = state.posts.find(item => item.id === id);
      if (!post || !window.confirm('删除这条动态及对应运动记录？')) return;
      state.posts = state.posts.filter(item => item.id !== id);
      state.activities = state.activities.filter(item => item.postId !== id);
      delete state.comments[id];
      delete state.likes[id];
      save();
      notify('动态已删除');
    } else if (action === 'share') {
      const post = allPosts().find(item => item.id === id);
      const athlete = ATHLETES.find(item => item.id === post?.userId);
      const text = `天之峰 · ${post?.userId === 'me' ? state.profile.name : athlete?.name || '社区成员'}：${post?.text || ''}`;
      try {
        if (navigator.share) await navigator.share({ title: '天之峰运动社区', text, url: `${location.href.split('#')[0]}#/peak` });
        else {
          await navigator.clipboard.writeText(`${text}\n${location.href.split('#')[0]}#/peak`);
          notify('动态内容和链接已复制，可以发给朋友');
        }
      } catch (error) {
        if (error?.name !== 'AbortError') notify('暂时无法分享，请复制浏览器地址');
      }
    }
  });

  root.addEventListener('submit', event => {
    const form = event.target;
    event.preventDefault();
    const data = new FormData(form);
    if (form.dataset.form === 'post') {
      const text = String(data.get('text') || '').trim();
      if (!text) return;
      const at = Date.now();
      const id = `me-${at}-${Math.random().toString(36).slice(2, 7)}`;
      const post = {
        id, userId: 'me', kind: String(data.get('kind')), distance: number(data.get('distance'), 1000),
        duration: number(data.get('duration')), text, at, likes: 0, comments: []
      };
      state.posts.unshift(post);
      if (post.distance > 0 && post.duration > 0) state.activities.unshift({ postId: id, kind: post.kind, distance: post.distance, duration: post.duration, at, valid: true });
      state.posts = state.posts.slice(0, 200);
      state.activities = state.activities.slice(0, 300);
      save();
      feed = 'latest';
      notify(post.distance > 0 && post.duration > 0 ? '发布成功，运动里程和排名已更新' : '动态已发布到本机社区');
    } else if (form.dataset.form === 'comment') {
      const text = String(data.get('comment') || '').trim();
      if (!text) return;
      const postId = form.dataset.id;
      if (!state.comments[postId]) state.comments[postId] = [];
      state.comments[postId].push({ name: state.profile.name || '我', text, at: Date.now() });
      save();
      render();
      root.querySelector(`[data-post="${CSS.escape(postId)}"] input`)?.focus();
    } else if (form.dataset.form === 'profile') {
      const name = String(data.get('nickname') || '').trim();
      if (!name) return;
      state.profile.name = name;
      state.profile.goal = number(data.get('goal'), 500) || 20;
      save();
      notify('社区名片已保存');
    }
  });

  const onStorage = event => {
    if (event.key !== STORAGE_KEY) return;
    state = loadState();
    render();
  };
  window.addEventListener('storage', onStorage);
  render();
  if (section === 'community' && Object.prototype.hasOwnProperty.call(KINDS, initialMode)) {
    root.querySelector('[name="kind"]').value = initialMode;
  }
  return () => {
    clearTimeout(toastTimer);
    window.removeEventListener('storage', onStorage);
  };
}
