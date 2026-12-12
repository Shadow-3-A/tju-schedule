(() => {
  'use strict';

  const script = document.currentScript;
  const initialScene = script.dataset.scene;
  if (initialScene === 'space' && !document.documentElement.dataset.portal) return;

  const asset = file => new URL(file, script.src).href;
  const profiles = {
    deepseek: { service: 'DeepSeek', portrait: asset('rest.webp'), accent: '#cab5ff',
      tap: '✨', greeting: '悄悄眨眼' },
    kimi: { service: 'Kimi', portrait: asset('kimi.webp'), accent: '#abcaff',
      tap: '🌙', greeting: '轻轻点头' }
  };
  const smile = asset('grin.webp');
  const gentle = asset('gentle.webp');
  const moods = {
    倾听: { id: 'listen', label: '认真听着', deepseek: '✧', kimi: '☾' },
    共情: { id: 'warm', label: '轻声回应', deepseek: '🤍', kimi: '🤍' },
    轻松: { id: 'playful', label: '轻松一下', deepseek: '✨', kimi: '✧' },
    庆祝: { id: 'joy', label: '替你高兴', deepseek: '✨', kimi: '🌟' },
    专注: { id: 'focus', label: '陪你理一理', deepseek: '✦', kimi: '✦' },
    平静: { id: 'calm', label: '慢慢聊', deepseek: '☁', kimi: '☾' }
  };
  const stickerMoods = { 开心: '庆祝', 陪伴: '共情', 加油: '专注' };
  const accents = {
    schedule: '#b9a6ff', sport: '#91edbb', space: '#a9ceff',
    observe: '#9cdfff', catalog: '#a8bdff', universe: '#a4caff'
  };

  const dock = document.createElement('div');
  dock.className = 'hc-dock';
  dock.hidden = initialScene === 'schedule';
  const hint = document.createElement('span');
  hint.className = 'hc-hint';
  hint.setAttribute('aria-hidden', 'true');
  const avatar = document.createElement('button');
  avatar.type = 'button';
  avatar.className = 'hc-launcher';
  avatar.setAttribute('aria-haspopup', 'dialog');
  const wrap = document.createElement('span');
  wrap.className = 'hc-portrait-wrap';
  const portrait = document.createElement('img');
  portrait.alt = '';
  portrait.draggable = false;
  wrap.append(portrait);
  const halo = document.createElement('span');
  halo.className = 'hc-halo';
  halo.setAttribute('aria-hidden', 'true');
  avatar.append(wrap, halo);
  dock.append(hint, avatar);
  const dialog = document.createElement('dialog');
  dialog.className = 'hc-chat';
  dialog.setAttribute('aria-labelledby', 'hc-name');
  dialog.innerHTML = '<section class="hc-chat-panel"><header class="hc-chat-header" tabindex="-1">' +
    '<button type="button" class="hc-face-button"><img class="hc-chat-face" alt="" draggable="false">' +
    '<span class="hc-face-reaction" aria-hidden="true"></span></button><div class="hc-chat-identity">' +
    '<h2 id="hc-name"></h2><p class="hc-mood" role="status"></p><p class="hc-api-label"></p></div>' +
    '<button type="button" class="hc-clear">新对话</button>' +
    '<button type="button" class="hc-undo-clear" hidden>取消</button>' +
    '<button type="button" class="hc-close" aria-label="关闭对话">×</button></header>' +
    '<div class="hc-log" role="log" aria-label="对话消息" aria-live="polite"></div>' +
    '<div class="hc-setup" hidden><p>在设置中保存当前助手的 API 密钥后即可对话。</p>' +
    '<button type="button" class="hc-configure">配置 API</button></div>' +
    '<div class="hc-chat-status" role="status"></div>' +
    '<div class="hc-chat-tools">' +
    '<button type="button" data-hc-context="schedule">加入今日课表</button>' +
    '<button type="button" data-hc-context="sport">加入训练摘要</button></div>' +
    '<div class="hc-emojis" aria-label="表情列表" hidden></div>' +
    '<form class="hc-composer"><button type="button" class="hc-emoji" aria-label="选择表情" aria-expanded="false">☺</button>' +
    '<textarea rows="1" maxlength="4000" enterkeyhint="send" aria-label="输入消息" placeholder="写一条消息…"></textarea>' +
    '<button type="submit" class="hc-send">发送</button><button type="button" class="hc-stop" hidden>停止</button></form>' +
    '<p class="hc-privacy">对话按助手保存在本机。发送时会携带近期对话和角色设定。</p></section>';
  document.body.append(dock, dialog);

  const get = selector => dialog.querySelector(selector);
  const log = get('.hc-log');
  const input = get('textarea');
  const status = get('.hc-chat-status');
  const setup = get('.hc-setup');
  const send = get('.hc-send');
  const stop = get('.hc-stop');
  const contextButtons = [...dialog.querySelectorAll('[data-hc-context]')];
  const emojiPicker = get('.hc-emojis');
  const emojiButton = get('.hc-emoji');
  const face = get('.hc-face-button');
  const faceImage = get('.hc-chat-face');
  const reaction = get('.hc-face-reaction');
  const moodLabel = get('.hc-mood');
  const clear = get('.hc-clear');
  const threads = new Map();
  let role = { provider: 'deepseek', portrait: 'deepseek', name: '小琪', model: '', configured: false };
  let settingsRead = false;
  let pending = null;
  let clearing = null;
  let confirmClear = false;
  let reactionTimer;
  let contextRequest = '';
  let sequence = 0;
  let scene = initialScene || 'schedule';
  let pointer = null;
  let moved = false;
  let x = 0;
  let y = 0;
  let ignoreClickUntil = 0;
  let openUntil = 0;
  let settleTimer;
  let smileTimer;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function bridge() { return window.harmoNative || window.tjuDashboard || window.harmoPortal; }

  function place(nextX, nextY) {
    if (dock.hidden) return;
    const width = document.documentElement.clientWidth || innerWidth;
    const height = document.documentElement.clientHeight || innerHeight;
    x = Math.max(8, Math.min(nextX ?? (moved ? x : width - 82), width - dock.offsetWidth - 8));
    y = Math.max(8, Math.min(nextY ?? (moved ? y : height - (scene === 'universe' ? 190 : 154)), height - dock.offsetHeight - 14));
    dock.style.setProperty('--hc-x', x + 'px');
    dock.style.setProperty('--hc-y', y + 'px');
  }

  function syncPortrait() {
    const image = profiles[role.portrait].portrait;
    const accent = role.portrait === 'kimi' ? '#bfd3ff' : accents[scene];
    if (!pointer?.dragging) portrait.src = image;
    dialog.style.setProperty('--hc-accent', profiles[role.provider].accent);
    dialog.dataset.provider = role.provider;
    dock.style.setProperty('--hc-accent', accent);
    const label = '打开 ' + role.name + ' 的 API 对话';
    avatar.setAttribute('aria-label', label);
    hint.textContent = label;
  }

  function openChat() {
    if (dock.hidden || dialog.open || performance.now() < openUntil) return;
    openUntil = performance.now() + 500;
    dock.hidden = true;
    dialog.showModal();
    updateChat();
    get('.hc-chat-header').focus({ preventScroll: true });
  }

  avatar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointer) return;
    event.preventDefault();
    event.stopPropagation();
    pointer = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, lastX: event.clientX, dragging: false };
    avatar.setPointerCapture(event.pointerId);
    dock.classList.remove('hc-intro', 'is-settling');
  });

  avatar.addEventListener('pointermove', event => {
    if (!pointer || event.pointerId !== pointer.id) return;
    event.preventDefault();
    event.stopPropagation();
    const dx = event.clientX - pointer.startX;
    const dy = event.clientY - pointer.startY;
    if (!pointer.dragging && Math.hypot(dx, dy) < 7) return;
    pointer.dragging = true;
    moved = true;
    dock.classList.add('is-dragging');
    if (role.portrait === 'deepseek') portrait.src = smile;
    dock.style.setProperty('--hc-lean', Math.max(-15, Math.min(15, (event.clientX - pointer.lastX) * 1.55)) + 'deg');
    pointer.lastX = event.clientX;
    place(pointer.x + dx, pointer.y + dy);
  });

  function finishPointer(event, cancelled) {
    if (!pointer || event.pointerId !== pointer.id) return;
    event.stopPropagation();
    const { id, dragging } = pointer;
    pointer = null;
    if (avatar.hasPointerCapture(id)) avatar.releasePointerCapture(id);
    ignoreClickUntil = performance.now() + 440;
    dock.classList.remove('is-dragging');
    if (dragging) {
      dock.classList.add('is-settling');
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        dock.classList.remove('is-settling');
        syncPortrait();
      }, 420);
    } else if (!cancelled) {
      openChat();
    }
  }

  avatar.addEventListener('pointerup', event => finishPointer(event, false));
  avatar.addEventListener('pointercancel', event => finishPointer(event, true));
  avatar.addEventListener('lostpointercapture', event => finishPointer(event, true));
  avatar.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (performance.now() >= ignoreClickUntil) openChat();
  });
  window.addEventListener('resize', () => place());
  window.addEventListener('focus', () => place());
  setInterval(() => {
    if (role.portrait !== 'deepseek' || reducedMotion.matches || document.hidden || pointer || dock.hidden) return;
    portrait.src = smile;
    clearTimeout(smileTimer);
    smileTimer = setTimeout(syncPortrait, 135);
  }, 5100);

  let suppressed = initialScene === 'schedule';

  function thread(provider = role.provider) {
    if (!threads.has(provider)) threads.set(provider, { messages: [], draft: '', revision: -1 });
    return threads.get(provider);
  }

  function restore(provider, history) {
    const current = thread(provider);
    if (!history || !Number.isSafeInteger(history.revision) || history.revision <= current.revision ||
      !Array.isArray(history.messages) || history.messages.length > 40 || history.messages.length % 2 ||
      history.messages.some((turn, index) => turn?.role !== (index % 2 ? 'assistant' : 'user') ||
        typeof turn.content !== 'string' || !turn.content.trim())) return false;
    current.revision = history.revision;
    current.messages = history.messages;
    return true;
  }

  function parseReply(raw) {
    const tone = /^\s*\[语气[:：](倾听|共情|轻松|庆祝|专注|平静)\]\s*/.exec(raw);
    const text = tone ? raw.slice(tone[0].length) : raw;
    const sticker = /\s*\[贴纸[:：](开心|陪伴|加油)\]\s*$/.exec(text);
    return { text: (sticker ? text.slice(0, sticker.index) : text).trim(), sticker: sticker?.[1],
      mood: moods[tone?.[1] || stickerMoods[sticker?.[1]] || '平静'] };
  }

  function updateMood() {
    const last = thread().messages.at(-1);
    const mood = last ? parseReply(last.content).mood : moods.平静;
    dialog.dataset.mood = pending ? 'listen' : mood.id;
    const text = pending ? '正在组织回复' : dialog.classList.contains('is-reacting') ? profiles[role.provider].greeting :
      last ? mood.label : '在这里';
    if (moodLabel.textContent !== text) moodLabel.textContent = text;
    const file = role.portrait === 'deepseek' && (dialog.classList.contains('is-reacting') || (!pending &&
      ['joy', 'playful'].includes(mood.id))) ? smile : role.portrait === 'deepseek' &&
      (pending || mood.id === 'warm' || mood.id === 'listen') ? gentle : profiles[role.portrait].portrait;
    if (faceImage.src !== file) faceImage.src = file;
    face.setAttribute('aria-label', '轻触' + role.name + '的头像');
  }

  function react(symbol, tapped = false) {
    if (!dialog.open) return;
    clearTimeout(reactionTimer);
    dialog.classList.remove('has-reaction', 'is-reacting');
    // Restart the short animation even when the user taps twice in succession.
    void face.offsetWidth;
    reaction.textContent = symbol;
    dialog.classList.add('has-reaction');
    dialog.classList.toggle('is-reacting', tapped);
    updateMood();
    reactionTimer = setTimeout(() => {
      dialog.classList.remove('has-reaction', 'is-reacting');
      updateMood();
    }, 1000);
  }

  function setupText() {
    if (!bridge()?.chat) return '请在 HarmoTJU 应用中配置官方 API。';
    return settingsRead ? '在设置中保存当前助手的 API 密钥后即可对话。' : '正在读取助手设置…';
  }

  function paintMessage(turn) {
    const row = document.createElement('div');
    row.className = 'hc-bubble-row hc-' + turn.role;
    const bubble = document.createElement('p');
    const { text, sticker } = turn.role === 'assistant' ? parseReply(turn.content) : { text: turn.content };
    bubble.className = 'hc-bubble';
    bubble.textContent = text;
    if (bubble.textContent) row.append(bubble);
    if (sticker) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'hc-sticker';
      card.setAttribute('aria-label', role.name + '的' + sticker + '贴纸，轻触互动');
      const picture = document.createElement('img');
      picture.alt = '';
      picture.src = role.portrait === 'kimi' ? profiles.kimi.portrait : sticker === '陪伴' ? gentle : smile;
      const emoji = document.createElement('span');
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = { 开心: '✨', 陪伴: '🤍', 加油: '💪' }[sticker];
      card.append(picture, emoji);
      card.addEventListener('click', () => {
        if (!reducedMotion.matches && card.animate) {
          card.getAnimations().forEach(animation => animation.cancel());
          card.animate([{ transform: 'scale(1)' }, { transform: 'translateY(-4px) scale(1.08)' }, { transform: 'scale(1)' }],
            { duration: 450, easing: 'ease-out' });
        }
        react(emoji.textContent);
      });
      row.append(card);
    }
    return row;
  }

  function updateChat() {
    get('#hc-name').textContent = role.name;
    get('.hc-api-label').textContent = profiles[role.provider].service + ' 官方 API' + (role.model ? ' · ' + role.model : '');
    setup.hidden = role.configured && Boolean(bridge()?.chat);
    setup.querySelector('p').textContent = setupText();
    get('.hc-configure').hidden = !settingsRead || !bridge()?.openAssistantSettings;
    send.disabled = !setup.hidden || Boolean(pending || clearing || confirmClear);
    stop.hidden = !pending;
    clear.disabled = Boolean(pending || clearing) || !thread().messages.length;
    clear.textContent = clearing ? '清空中' : confirmClear ? '确认清空' : '新对话';
    get('.hc-undo-clear').hidden = !confirmClear || Boolean(clearing);
    for (const button of contextButtons) button.hidden = !bridge()?.localContext;
    dialog.classList.toggle('is-waiting', Boolean(pending));
    updateMood();
    const available = thread().messages;
    log.replaceChildren(...available.map(paintMessage));
    if (pending) {
      log.append(paintMessage({ role: 'user', content: pending.text }));
    } else if (!available.length && setup.hidden) {
      const empty = document.createElement('p');
      empty.className = 'hc-chat-empty';
      empty.textContent = '发一条消息，开始对话。';
      log.append(empty);
    }
    log.scrollTop = log.scrollHeight;
  }

  function finishRequest(id, answer, failure, history, notice) {
    if (id !== pending?.id) return;
    const { text, timer } = pending;
    clearTimeout(timer);
    pending = null;
    const reply = parseReply(answer);
    if (!failure && (reply.text || reply.sticker)) {
      if (!restore(role.provider, history)) {
        const messages = thread().messages;
        messages.push({ role: 'user', content: text }, { role: 'assistant', content: answer.trim() });
        if (messages.length > 40) messages.splice(0, messages.length - 40);
      }
      status.textContent = notice || '';
      react(reply.mood[role.provider]);
    } else {
      if (!input.value) input.value = text;
      status.textContent = failure || '模型没有返回正文，可以重试。';
    }
    updateChat();
  }

  function cancel(message) {
    if (!pending) return;
    const id = pending.id;
    bridge()?.cancelChat?.(id);
    finishRequest(id, '', message);
  }

  function submit() {
    const text = input.value.trim();
    if (!text || pending || clearing || confirmClear || !role.configured || !bridge()?.chat) return;
    const id = 'c' + Date.now() + '_' + (++sequence);
    const messages = [{ role: 'user', content: text }];
    let budget = text.length;
    const previous = thread().messages;
    for (let i = previous.length - 2; i >= 0 && messages.length < 15; i -= 2) {
      const user = previous[i];
      const assistant = previous[i + 1].content.slice(0, 4000);
      if (budget + user.content.length + assistant.length > 18500) break;
      messages.unshift({ role: 'user', content: user.content.slice(0, 4000) },
        { role: 'assistant', content: assistant });
      budget += user.content.length + assistant.length;
    }
    const section = scene === 'sport' ? 'sport' : scene === 'schedule' ? 'schedule' : 'space';
    let payload = JSON.stringify({ scene: section, provider: role.provider, messages });
    while (payload.length > 34000 && messages.length > 1) {
      messages.splice(0, 2);
      payload = JSON.stringify({ scene: section, provider: role.provider, messages });
    }
    pending = { id, text, timer: setTimeout(() => cancel('连接超时，可以重试这条消息。'), 80000) };
    input.value = '';
    showEmojis(false);
    status.textContent = role.name + ' 正在回复…';
    updateChat();
    try { bridge().chat(id, payload); }
    catch (_) { finishRequest(id, '', '暂时无法调用官方 API，可以重试。'); }
  }

  function showEmojis(show) {
    emojiPicker.hidden = !show;
    emojiButton.setAttribute('aria-expanded', String(show));
  }

  const emojis = [
    ['🙂', '微笑'], ['😄', '开心'], ['🥹', '感动'], ['🥺', '委屈'], ['😮‍💨', '松口气'], ['😔', '低落'],
    ['😵‍💫', '晕头转向'], ['🫂', '拥抱'], ['✨', '闪光'], ['🌙', '月亮'], ['🤍', '爱心'], ['💪', '加油']
  ];
  for (const [symbol, name] of emojis) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.setAttribute('aria-label', name);
    button.addEventListener('click', () => {
      if (input.value.length - input.selectionEnd + input.selectionStart + symbol.length <= input.maxLength) {
        input.setRangeText(symbol, input.selectionStart, input.selectionEnd, 'end');
      }
      showEmojis(false);
      input.focus();
    });
    emojiPicker.append(button);
  }
  emojiButton.addEventListener('click', () => showEmojis(emojiPicker.hidden));
  get('.hc-configure').addEventListener('click', () => bridge()?.openAssistantSettings?.());
  face.addEventListener('click', () => react(profiles[role.provider].tap, true));
  clear.addEventListener('click', () => {
    if (!confirmClear) {
      confirmClear = true;
      status.textContent = '清空' + role.name + '在本机的对话记录？';
      updateChat();
      return;
    }
    if (bridge()?.clearHistory) {
      const id = 'c' + Date.now() + '_' + (++sequence);
      const provider = role.provider;
      clearing = { id, timer: setTimeout(() => window.harmoCompanion.historyCleared(id, provider, null, '暂时无法清空，请重试。'), 5000) };
      updateChat();
      try { bridge().clearHistory(id, provider); }
      catch (_) { window.harmoCompanion.historyCleared(id, provider, null, '暂时无法清空，请重试。'); }
    } else {
      status.textContent = '请在 HarmoTJU 应用中清空对话。';
    }
  });
  get('.hc-undo-clear').addEventListener('click', () => {
    confirmClear = false;
    status.textContent = '';
    updateChat();
  });
  for (const button of contextButtons) button.addEventListener('click', () => {
    contextRequest = 'c' + Date.now() + '_' + (++sequence);
    bridge()?.localContext?.(contextRequest, button.dataset.hcContext);
  });
  get('form').addEventListener('submit', event => { event.preventDefault(); submit(); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submit();
    }
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  stop.addEventListener('click', () => cancel('已停止等待，可以重新发送。'));
  get('.hc-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!clearing && confirmClear) status.textContent = '';
    confirmClear = false;
    clearTimeout(reactionTimer);
    dialog.classList.remove('has-reaction', 'is-reacting');
    showEmojis(false);
    dock.hidden = suppressed;
    place();
  });

  window.harmoCompanion = {
    setProfile(next) {
      if (!next || (next.provider !== 'deepseek' && next.provider !== 'kimi')) return;
      if (next.provider !== role.provider) {
        cancel('已切换助手。');
        clearTimeout(reactionTimer);
        dialog.classList.remove('has-reaction', 'is-reacting');
        confirmClear = false;
        contextRequest = '';
        thread().draft = input.value;
        role = next;
        input.value = thread().draft;
        status.textContent = '';
      } else role = next;
      if (!pending) restore(role.provider, next.history);
      settingsRead = true;
      syncPortrait();
      updateChat();
    },
    closeIfOpen() {
      if (!dialog.open) return false;
      dialog.close();
      return true;
    },
    receive(id, answer, error, history, notice) {
      finishRequest(id, typeof answer === 'string' ? answer : '', error, history, notice);
    },
    historyCleared(id, provider, history, error) {
      if (clearing?.id !== id) return;
      clearTimeout(clearing.timer);
      clearing = null;
      confirmClear = false;
      if (history && !error) {
        thread(provider).revision = -1;
        restore(provider, history);
      }
      if (provider === role.provider) {
        status.textContent = error || '可以开始新对话了。';
      }
      updateChat();
    },
    receiveContext(id, text) {
      if (id !== contextRequest) return;
      contextRequest = '';
      const next = [input.value.trim(), text].filter(Boolean).join('\n\n');
      if (next.length > input.maxLength) { status.textContent = '草稿空间不足，先删减内容。'; return; }
      input.value = next;
      status.textContent = '已加入草稿。发送前可以检查或修改。';
    },
    setScene(name) {
      if (!Object.hasOwn(accents, name)) return;
      scene = name;
      syncPortrait();
      place();
    },
    setSuppressed(hidden) {
      const wasHidden = dock.hidden;
      suppressed = Boolean(hidden);
      if (suppressed && dialog.open) dialog.close();
      dock.hidden = suppressed || dialog.open;
      place();
      if (wasHidden && !dock.hidden) dock.classList.add('hc-intro');
    }
  };

  syncPortrait();
  updateMood();
  place();
  if (!dock.hidden) dock.classList.add('hc-intro');
})();
