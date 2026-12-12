const HOLD_MS = 145;
const TAP_MS = 190;
const DOUBLE_MS = 330;
const DEAD_ZONE = .15;

export function stickVector(x, y, radius) {
  const length = Math.hypot(x, y);
  if (length <= radius * DEAD_ZONE) return { x: 0, y: 0 };
  const strength = Math.min(1, (length / radius - DEAD_ZONE) / (1 - DEAD_ZONE));
  return { x: x / length * strength, y: y / length * strength };
}

export function bindFlightPad(root, signal, dash) {
  const stick = root.querySelector('[data-flight-stick]');
  const thumb = stick.querySelector('span');
  const boost = root.querySelector('[data-flight-boost]');
  let stickPointer = null;
  let boostPointer = null;
  let heldSince = 0;
  let previousTap = -Infinity;
  let vector = { x: 0, y: 0 };

  function listen(target, name, handle) {
    target.addEventListener(name, handle, { signal });
  }

  function drawStick(event) {
    const rect = stick.getBoundingClientRect();
    const radius = Math.max(1, rect.width * .30);
    vector = stickVector(event.clientX - rect.left - rect.width / 2,
      event.clientY - rect.top - rect.height / 2, radius);
    thumb.style.translate = vector.x * radius + 'px ' + vector.y * radius + 'px';
  }

  function resetStick() {
    stickPointer = null;
    vector = { x: 0, y: 0 };
    thumb.style.translate = '';
    stick.classList.remove('held');
  }

  function resetBoost() {
    boostPointer = null;
    boost.classList.remove('held');
  }

  listen(stick, 'pointerdown', event => {
    if (event.button !== 0 || stickPointer !== null) return;
    event.preventDefault();
    stickPointer = event.pointerId;
    stick.setPointerCapture(event.pointerId);
    stick.classList.add('held');
    drawStick(event);
  });
  listen(stick, 'pointermove', event => {
    if (event.pointerId === stickPointer) drawStick(event);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(stick, type, event => {
      if (event.pointerId === stickPointer) resetStick();
    });
  }

  listen(boost, 'pointerdown', event => {
    if (event.button !== 0 || boostPointer !== null) return;
    event.preventDefault();
    boostPointer = event.pointerId;
    heldSince = performance.now();
    boost.setPointerCapture(event.pointerId);
    boost.classList.add('held');
  });
  listen(boost, 'pointerup', event => {
    if (event.pointerId !== boostPointer) return;
    const now = performance.now();
    const rect = boost.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right
      && event.clientY >= rect.top && event.clientY <= rect.bottom;
    resetBoost();
    if (!inside || now - heldSince > TAP_MS) {
      previousTap = -Infinity;
      return;
    }
    if (now - previousTap <= DOUBLE_MS) {
      previousTap = -Infinity;
      dash();
    } else {
      previousTap = now;
    }
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    listen(boost, type, event => {
      if (event.pointerId === boostPointer) {
        resetBoost();
        previousTap = -Infinity;
      }
    });
  }
  listen(boost, 'click', event => {
    if (event.detail === 0) dash();
  });

  const vertical = new Map();
  for (const button of root.querySelectorAll('[data-fly]')) {
    listen(button, 'pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      vertical.set(event.pointerId, button.dataset.fly === 'up' ? 1 : -1);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      listen(button, type, event => { vertical.delete(event.pointerId); });
    }
  }

  return {
    get vector() { return vector; },
    get rise() { return Math.sign([...vertical.values()].reduce((sum, value) => sum + value, 0)); },
    boosting(now) { return boostPointer !== null && now - heldSince >= HOLD_MS; },
    reset() {
      resetStick();
      resetBoost();
      previousTap = -Infinity;
      vertical.clear();
    }
  };
}
