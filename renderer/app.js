const audio = document.getElementById('audio');
const songListEl = document.getElementById('songList');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const seek = document.getElementById('seek');
const volume = document.getElementById('volume');

const state = {
  songs: [],
  queue: [],
  current: -1, // index in queue
  playing: false,
  shuffle: false,
  filter: '',
  view: 'home',
};

function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function setGreeting() {
  const h = new Date().getHours();
  const g = h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
  document.getElementById('greet').textContent = g;
}

function getActiveList() {
  let list = state.view === 'playlist' ? state.queue : state.songs;
  const q = state.filter.trim().toLowerCase();
  if (!q) return list;
  return list.filter(s =>
    (s.title || '').toLowerCase().includes(q) ||
    (s.artist || '').toLowerCase().includes(q) ||
    (s.album || '').toLowerCase().includes(q)
  );
}

function render() {
  const list = getActiveList();
  const total = state.songs.length;
  document.getElementById('songCount').textContent = total + ' lagu';
  document.getElementById('listTitle').textContent = state.view === 'playlist' ? 'Antrian putar' : 'Lagu kamu';
  document.getElementById('viewTitle').textContent = state.view === 'playlist' ? 'Antrian' : state.view === 'songs' ? 'Semua Lagu' : 'Beranda';

  const rows = [];
  if (list.length === 0) {
    songListEl.innerHTML = '';
    songListEl.appendChild(emptyState);
    emptyState.style.display = 'block';
    return;
  }
  emptyState.style.display = 'none';
  songListEl.innerHTML = list.map((song, i) => {
    const qIndex = state.queue.findIndex(s => s.path === song.path);
    const active = qIndex === state.current && state.current !== -1;
    const cover = song.cover ? `<img src="${song.cover}" alt="">` : `<span>${active && state.playing ? '▮▮' : (i + 1)}</span>`;
    return `
      <div class="song-row ${active ? 'active' : ''}" data-path="${escapeHtml(song.path)}">
        <div class="song-index">${cover}</div>
        <div class="song-main">
          <div class="song-title">${escapeHtml(song.title || 'Tanpa judul')}</div>
          <div class="song-artist">${escapeHtml(song.artist || 'Tidak dikenal')}</div>
        </div>
        <div class="song-album">${escapeHtml(song.album || '')}</div>
        <div class="song-dur">${fmtTime(song.duration || 0)}</div>
      </div>`;
  }).join('');

  songListEl.querySelectorAll('.song-row').forEach(row => {
    row.addEventListener('dblclick', () => playByPath(row.dataset.path));
    row.addEventListener('click', (e) => {
      // single click on active toggles? no, keep simple: select/play on double click
    });
  });
}

function escapeHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function ensureQueue() {
  if (state.queue.length === 0 && state.songs.length > 0) {
    state.queue = [...state.songs];
  }
}

function playByPath(path) {
  ensureQueue();
  let idx = state.queue.findIndex(s => s.path === path);
  if (idx === -1) {
    // add from songs
    const song = state.songs.find(s => s.path === path);
    if (!song) return;
    state.queue.push(song);
    idx = state.queue.length - 1;
  }
  playIndex(idx);
}

function playIndex(idx) {
  if (idx < 0 || idx >= state.queue.length) return;
  state.current = idx;
  const song = state.queue[idx];
  audio.src = toFileUrl(song.path);
  audio.play().catch(() => {});
  state.playing = true;
  updateNowPlaying();
  render();
  pushIslandState();
}

function toFileUrl(p) {
  // Windows-safe file URL
  let normalized = p.replace(/\\/g, '/');
  if (!normalized.startsWith('/')) normalized = '/' + normalized;
  return 'file://' + encodeURI(normalized).replace(/#/g, '%23').replace(/\?/g, '%3F');
}

function updateNowPlaying() {
  const song = state.queue[state.current];
  const title = song ? song.title : 'Belum ada lagu diputar';
  const artist = song ? song.artist : 'VELORA';
  document.getElementById('nowTitle').textContent = title;
  document.getElementById('nowArtist').textContent = artist;
  const coverEl = document.getElementById('nowCover');
  if (song && song.cover) {
    coverEl.innerHTML = `<img src="${song.cover}" alt="">`;
  } else {
    coverEl.innerHTML = '<span>V</span>';
  }
  const disc = document.querySelector('.hero-disc');
  if (state.playing) disc.classList.add('spinning'); else disc.classList.remove('spinning');
  const playIcon = document.getElementById('playIcon');
  if (state.playing) {
    playIcon.innerHTML = '<path d="M7 5h3v14H7zm7 0h3v14h-3z"/>';
    document.getElementById('btnPlay').classList.add('playing');
  } else {
    playIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    document.getElementById('btnPlay').classList.remove('playing');
  }
}

function pushIslandState() {
  const song = state.queue[state.current];
  window.velora.sendPlayerState({
    title: song ? song.title : 'VELORA',
    artist: song ? (song.artist || 'Tidak dikenal') : 'Siap memutar musik',
    cover: song ? song.cover : null,
    playing: state.playing,
    currentTime: audio.currentTime || 0,
    duration: audio.duration || (song ? song.duration : 0) || 0,
    hasSong: !!song,
  });
}

function togglePlay() {
  if (!state.queue.length) {
    ensureQueue();
    if (state.queue.length) { playIndex(0); return; }
    return;
  }
  if (state.current === -1) { playIndex(0); return; }
  if (audio.paused) { audio.play().catch(()=>{}); state.playing = true; }
  else { audio.pause(); state.playing = false; }
  updateNowPlaying(); render(); pushIslandState();
}

function next() {
  if (!state.queue.length) return;
  if (state.shuffle) {
    let n = Math.floor(Math.random() * state.queue.length);
    if (state.queue.length > 1 && n === state.current) n = (n + 1) % state.queue.length;
    playIndex(n);
    return;
  }
  const n = state.current + 1;
  if (n < state.queue.length) playIndex(n);
  else { state.playing = false; audio.pause(); updateNowPlaying(); pushIslandState(); }
}

function prev() {
  if (!state.queue.length) return;
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  const p = state.current - 1;
  if (p >= 0) playIndex(p);
  else { audio.currentTime = 0; }
}

async function addFiles() {
  const files = await window.velora.pickFiles();
  if (!files || !files.length) return;
  mergeSongs(files);
}
async function addFolder() {
  const files = await window.velora.pickFolder();
  if (!files || !files.length) return;
  mergeSongs(files);
}
function mergeSongs(items) {
  const seen = new Set(state.songs.map(s => s.path));
  for (const s of items) {
    if (!seen.has(s.path)) { state.songs.push(s); seen.add(s.path); }
  }
  if (state.queue.length === 0) state.queue = [...state.songs];
  render();
}

// Events
document.getElementById('btnPlay').addEventListener('click', togglePlay);
document.getElementById('btnNext').addEventListener('click', next);
document.getElementById('btnPrev').addEventListener('click', prev);
document.getElementById('btnAddFiles').addEventListener('click', addFiles);
document.getElementById('btnAddFolder').addEventListener('click', addFolder);
document.getElementById('btnPlayAll').addEventListener('click', () => { ensureQueue(); if (state.queue.length) playIndex(0); });
document.getElementById('btnShuffle').addEventListener('click', () => {
  state.shuffle = true; document.getElementById('btnShuffleToggle').classList.add('active');
  ensureQueue(); if (state.queue.length) playIndex(Math.floor(Math.random() * state.queue.length));
});
document.getElementById('btnShuffleToggle').addEventListener('click', () => {
  state.shuffle = !state.shuffle;
  document.getElementById('btnShuffleToggle').classList.toggle('active', state.shuffle);
});
document.getElementById('btnToggleIsland').addEventListener('click', () => window.velora.toggleIsland());

searchInput.addEventListener('input', (e) => { state.filter = e.target.value; render(); });

seek.addEventListener('input', () => {
  if (!audio.duration) return;
  audio.currentTime = (seek.value / 1000) * audio.duration;
});
volume.addEventListener('input', () => { audio.volume = volume.value / 100; });
audio.volume = 0.85;

audio.addEventListener('timeupdate', () => {
  const dur = audio.duration || 0;
  const cur = audio.currentTime || 0;
  document.getElementById('timeCur').textContent = fmtTime(cur);
  document.getElementById('timeDur').textContent = fmtTime(dur);
  if (dur) seek.value = Math.floor((cur / dur) * 1000);
  // push island state occasionally
});
audio.addEventListener('loadedmetadata', () => {
  document.getElementById('timeDur').textContent = fmtTime(audio.duration || 0);
  pushIslandState();
});
audio.addEventListener('ended', next);
audio.addEventListener('play', () => { state.playing = true; updateNowPlaying(); render(); pushIslandState(); });
audio.addEventListener('pause', () => { state.playing = false; updateNowPlaying(); render(); pushIslandState(); });

// island commands
window.velora.onIslandCommand((cmd) => {
  if (cmd === 'toggle') togglePlay();
  else if (cmd === 'next') next();
  else if (cmd === 'prev') prev();
  else if (cmd === 'showMain') window.velora.showMain();
});

// periodic island sync
setInterval(pushIslandState, 1000);

// nav
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.view = btn.dataset.view;
    render();
  });
});

setGreeting();
render();
pushIslandState();
