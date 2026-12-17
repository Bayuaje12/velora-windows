const island = document.getElementById('island');
const titleEl = document.getElementById('title');
const artistEl = document.getElementById('artist');
const coverEl = document.getElementById('cover');
const wave = document.getElementById('wave');
const fill = document.getElementById('fill');
const curEl = document.getElementById('cur');
const durEl = document.getElementById('dur');
const iconPlay = document.getElementById('iconPlay');
const iconPlay2 = document.getElementById('iconPlay2');

let expanded = false;
let hoverTimer = null;

function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function setExpanded(v) {
  expanded = v;
  island.classList.toggle('expanded', v);
  window.velora.resizeIsland({ expanded: v });
}

island.addEventListener('mouseenter', () => {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => setExpanded(true), 180);
});
island.addEventListener('mouseleave', () => {
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => setExpanded(false), 220);
});

function setPlayIcon(playing) {
  const html = playing
    ? '<path d="M7 5h3v14H7zm7 0h3v14h-3z"/>'
    : '<path d="M8 5v14l11-7z"/>';
  iconPlay.innerHTML = html;
  iconPlay2.innerHTML = html;
  wave.classList.toggle('playing', playing);
}

window.velora.onPlayerState((s) => {
  titleEl.textContent = s.title || 'VELORA';
  artistEl.textContent = s.artist || 'Siap memutar musik';
  if (s.cover) {
    coverEl.innerHTML = `<img src="${s.cover}" alt="">`;
  } else {
    coverEl.innerHTML = '<span>V</span>';
  }
  setPlayIcon(!!s.playing);
  const dur = s.duration || 0;
  const cur = s.currentTime || 0;
  fill.style.width = dur > 0 ? Math.min(100, (cur / dur) * 100) + '%' : '0%';
  curEl.textContent = fmtTime(cur);
  durEl.textContent = fmtTime(dur);
});

document.getElementById('btnToggle').addEventListener('click', (e) => { e.stopPropagation(); window.velora.sendIslandCommand('toggle'); });
document.getElementById('btnMainToggle').addEventListener('click', (e) => { e.stopPropagation(); window.velora.sendIslandCommand('toggle'); });
document.getElementById('btnPrev').addEventListener('click', (e) => { e.stopPropagation(); window.velora.sendIslandCommand('prev'); });
document.getElementById('btnNext').addEventListener('click', (e) => { e.stopPropagation(); window.velora.sendIslandCommand('next'); });
document.getElementById('btnOpen').addEventListener('click', (e) => { e.stopPropagation(); window.velora.sendIslandCommand('showMain'); });
