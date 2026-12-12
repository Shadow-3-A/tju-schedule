export const REGIONS = [
  { title: '恒星摇篮', center: [-1, 1, -1], color: '#75cfff' },
  { title: '星云余烬', center: [1, 1, -1], color: '#e7a3ff' },
  { title: '星系之舞', center: [-1, -1, -1], color: '#98b7ff' },
  { title: '引力深渊', center: [1, -1, -1], color: '#ffb477' },
  { title: '静默旅人', center: [-1, 1, 1], color: '#b8d8e8' },
  { title: '深空之境', center: [1, 1, 1], color: '#a9a3ff' },
  { title: '星团集萃', center: [0, -1, 1], color: '#ffe4ae' }
];

export function layoutRegion(region, bodies) {
  const distance = 275 / Math.hypot(...region.center);
  const center = region.center.map(value => value * distance);
  const objects = bodies.filter(body => body.cat === region.title).map((body, index) => {
    const angle = index * 2.399963;
    const spread = 22 + Math.sqrt(index) * 14;
    const size = 6.2 + (index * 17 % 11) * .32;
    return {
      body, size,
      position: [
        center[0] + Math.cos(angle) * spread,
        center[1] + Math.sin(angle) * spread * .74,
        center[2] + Math.sin(index * 1.73) * 32
      ]
    };
  });
  const radius = Math.max(44, ...objects.map(({ position, size }) =>
    Math.hypot(...position.map((value, axis) => value - center[axis])) + size));
  return { center, radius, objects };
}

export function buildRegionMenu(root, regionNames, onSelect, signal) {
  const menu = root.querySelector('#universe-regions');
  const controls = new Map();
  menu.replaceChildren(...['太阳系', ...regionNames].map(title => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = title;
    button.setAttribute('aria-label', '以' + title + '为中心');
    button.dataset.region = title;
    button.addEventListener('click', () => onSelect(title), { signal });
    controls.set(title, button);
    return button;
  }));
  return current => {
    for (const [title, button] of controls) button.setAttribute('aria-pressed', String(title === current));
  };
}

export function createBodySelection(root, onDetails, signal) {
  const panel = root.querySelector('#universe-selection');
  const name = panel.querySelector('strong');
  let current = null;

  function clear() {
    current = null;
    panel.hidden = true;
  }

  function revealDetails() {
    if (current === null) return;
    const id = current;
    clear();
    onDetails(id);
  }

  panel.addEventListener('click', revealDetails, { signal });
  return {
    clear,
    choose(id, title, onFirstTap) {
      if (current === id) {
        revealDetails();
        return;
      }
      onFirstTap();
      current = id;
      name.textContent = title;
      panel.hidden = false;
    }
  };
}
