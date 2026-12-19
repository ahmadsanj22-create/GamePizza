/* ============================================================
   PIZZA MASTER — v2
   Baru: animasi tangan, pelanggan datang/pergi, bentuk & ukuran,
   pizza gosong, suara (WebAudio, tanpa file), simpan progres.
   ============================================================ */
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- 1. PENYIMPANAN PROGRES ---------- */
const SAVE_KEY = 'pizzaMaster.save.v1';
const state = { coins: 0, stars: 0, served: 0, perfect: 0, orderIndex: 0, muted: false };
const levelFor = s => Math.min(10, 1 + Math.floor(s / 10));
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (d && typeof d === 'object') for (const k in state) if (typeof d[k] === typeof state[k]) state[k] = d[k];
  } catch (e) { /* storage tidak tersedia: game tetap jalan tanpa simpan */ }
}
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }
function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  Object.assign(state, { coins: 0, stars: 0, served: 0, perfect: 0, orderIndex: 0 });
}

/* ---------- 2. SUARA (disintesis, tanpa file audio) ---------- */
const audio = (() => {
  let ctx, master, noiseBuf, sizz = null;
  function init() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = state.muted ? 0 : 0.8;
      master.connect(ctx.destination);
      const len = ctx.sampleRate * 1.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function setMuted(m) {
    state.muted = m;
    if (master) master.gain.value = m ? 0 : 0.8;
    if (m) sizzle(false);
  }
  function tone(f, dur, o = {}) {
    if (!ctx) return;
    const { type = 'sine', vol = 0.18, delay = 0, to = null } = o;
    const t = ctx.currentTime + delay, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + dur + 0.03);
  }
  function noise(dur, o = {}) {
    if (!ctx) return;
    const { vol = 0.2, delay = 0, type = 'lowpass', freq = 1000, to = null } = o;
    const t = ctx.currentTime + delay, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.03);
  }
  function sizzle(on) {
    if (!ctx) return;
    if (on && !sizz) {
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = noiseBuf; src.loop = true; hp.type = 'highpass'; hp.frequency.value = 2600;
      g.gain.value = 0.04;
      src.connect(hp).connect(g).connect(master); src.start();
      const iv = setInterval(() => g.gain.setValueAtTime(0.015 + Math.random() * 0.07, ctx.currentTime), 85);
      sizz = { src, g, iv };
    } else if (!on && sizz) {
      clearInterval(sizz.iv);
      try { sizz.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); sizz.src.stop(ctx.currentTime + 0.3); } catch (e) {}
      sizz = null;
    }
  }
  return {
    init, setMuted, sizzle,
    click: () => tone(520, 0.07, { type: 'triangle', vol: 0.12 }),
    pick: () => { tone(660, 0.08, { type: 'triangle', vol: 0.14 }); tone(880, 0.09, { type: 'triangle', vol: 0.1, delay: 0.05 }); },
    splat: () => { noise(0.4, { vol: 0.22, freq: 900, to: 200 }); tone(200, 0.25, { type: 'sine', to: 90, vol: 0.2 }); },
    tick: () => noise(0.05, { vol: 0.12, type: 'highpass', freq: 4000 }),
    plop: () => tone(340, 0.11, { type: 'triangle', to: 140, vol: 0.2 }),
    pop: () => tone(500, 0.08, { type: 'square', to: 250, vol: 0.06 }),
    bell: () => { tone(1318, 0.7, { vol: 0.12 }); tone(1760, 0.9, { vol: 0.09, delay: 0.12 }); },
    steps: n => { for (let i = 0; i < n; i++) tone(120, 0.05, { type: 'triangle', vol: 0.12, delay: 0.1 + i * 0.2 }); },
    ding: () => { tone(1046, 0.7, { vol: 0.16 }); tone(1568, 0.9, { vol: 0.1, delay: 0.1 }); },
    alarm: () => { tone(880, 0.12, { type: 'square', vol: 0.07 }); tone(880, 0.12, { type: 'square', vol: 0.07, delay: 0.17 }); },
    coin: () => { tone(988, 0.1, { type: 'square', vol: 0.08 }); tone(1319, 0.45, { type: 'square', vol: 0.08, delay: 0.09 }); },
    level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { vol: 0.14, delay: i * 0.11 })),
    happy: () => [659, 784, 988].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.09 })),
    sad: () => { tone(330, 0.5, { type: 'sawtooth', to: 160, vol: 0.09 }); tone(262, 0.6, { type: 'sawtooth', to: 120, vol: 0.08, delay: 0.25 }); }
  };
})();

/* ---------- 3. DATA GAME ---------- */
const SIZE_SCALE = { Small: 0.78, Medium: 1, Large: 1.14 };
const SIZE_BASE = { Small: 24, Medium: 30, Large: 40 };       // koin dasar per ukuran
const SIZE_PIECES = { Small: 4, Medium: 6, Large: 9 };        // jumlah potongan per topping
const BAKE_T = { Small: 3.2, Medium: 4.2, Large: 5.2 };       // detik sampai matang
const PERFECT_WINDOW = 2.4, BURN_SPAN = 3.6;                  // detik "sempurna" lalu detik menuju gosong total

const ORDERS = [
  { name: 'Pepperoni Party', customer: 'Mia', avatar: '👧🏻', line: 'Aku mau pizza pepperoni yang yummy!', shape: 'Round', size: 'Medium', sauce: 'Tomato', cheese: 'Mozzarella', toppings: ['Pepperoni'] },
  { name: 'Garden Rainbow', customer: 'Leo', avatar: '👦🏻', line: 'Banyak sayur ya, biar sehat!', shape: 'Square', size: 'Large', sauce: 'Tomato', cheese: 'Mozzarella', toppings: ['Mushroom', 'Bell pepper', 'Olive'] },
  { name: 'Cheesy Dream', customer: 'Luna', avatar: '👩🏽', line: 'Keju, keju, dan lebih banyak keju!', shape: 'Heart', size: 'Small', sauce: 'Cream', cheese: 'Cheddar', toppings: ['Onion', 'Basil'] },
  { name: 'Tropical Treat', customer: 'Noah', avatar: '🧒🏽', line: 'Aku suka rasa nanas!', shape: 'Round', size: 'Large', sauce: 'Tomato', cheese: 'Mozzarella', toppings: ['Pineapple', 'Bell pepper'] },
  { name: 'Spicy Fiesta', customer: 'Sari', avatar: '👩🏻', line: 'Pedas dong, yang panas!', shape: 'Square', size: 'Medium', sauce: 'Spicy', cheese: 'Cheddar', toppings: ['Bacon', 'Onion'] },
  { name: 'Love Pizza', customer: 'Rafi', avatar: '👦🏽', line: 'Buat ibuku, bentuk hati ya!', shape: 'Heart', size: 'Medium', sauce: 'Cream', cheese: 'Ricotta', toppings: ['Mushroom', 'Basil'] }
];

const STEPS = [
  { title: 'Shape your dough', hint: 'Pick a shape and a size', groups: [
    { key: 'shape', label: 'SHAPE', items: [['⚪', 'Round'], ['🟨', 'Square'], ['💖', 'Heart']] },
    { key: 'size', label: 'SIZE', items: [['🤏', 'Small'], ['👌', 'Medium'], ['🙌', 'Large']] }] },
  { title: 'Choose your sauce', hint: 'Pick one yummy sauce', groups: [{ key: 'sauce', items: [['🍅', 'Tomato'], ['🥛', 'Cream'], ['🌶️', 'Spicy']] }] },
  { title: 'Add your cheese', hint: 'Choose one cheese', groups: [{ key: 'cheese', items: [['🧀', 'Mozzarella'], ['🥛', 'Ricotta'], ['🧀', 'Cheddar']] }] },
  { title: 'Add tasty toppings', hint: 'Pick one or more', groups: [{ key: 'toppings', multi: true, items: [['🔴', 'Pepperoni'], ['🍄', 'Mushroom'], ['🫑', 'Bell pepper'], ['🫒', 'Olive'], ['🥓', 'Bacon'], ['🍍', 'Pineapple'], ['🧅', 'Onion'], ['🌿', 'Basil']] }] },
  { title: 'Ready to bake!', hint: 'Take it out in the green zone', groups: [{ key: 'finish', info: true, items: [['🔥', 'Press BAKE'], ['⏱️', 'Watch the bar'], ['🧤', 'Take out in green']] }] }
];
const TOPPING_EMOJI = { Pepperoni: '🔴', Mushroom: '🍄', 'Bell pepper': '🫑', Olive: '🫒', Bacon: '🥓', Pineapple: '🍍', Onion: '🧅', Basil: '🌿' };

const GRADES = {
  raw:     { pts: 0, text: 'Still raw inside 😬', caption: 'Oops… it is still raw!' },
  under:   { pts: 1, text: 'A bit pale, but okay.', caption: 'A little pale, but edible.' },
  perfect: { pts: 2, text: 'Perfectly golden! ✨', caption: 'Hot, golden and perfect!' },
  over:    { pts: 1, text: 'A little too crispy.', caption: 'Slightly overcooked…' },
  burnt:   { pts: 0, text: 'Burnt to a crisp! 🔥', caption: 'Oh no! Burnt to a crisp! 🔥' }
};

/* ---------- 4. STATE SESI ---------- */
let sel, step = 0, free = false, busy = false, cur = 'home';
let order = ORDERS[0];
let placed = {};      // label topping -> [{x,y,el}]
let handJob = 0;
const B = { state: 'idle', t0: 0, t: 0, T: 4, total: 10, iv: null, grade: null, flags: {} };
const newSel = () => ({ shape: null, size: null, sauce: null, cheese: null, toppings: [] });

/* ---------- 5. UI UMUM ---------- */
function screen(id) { cur = id; ['home', 'game', 'result'].forEach(x => $(x).classList.toggle('hidden', x !== id)); }
let toastTimer;
function say(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1900); }
function stats() {
  $('coins').textContent = state.coins; $('stars').textContent = state.stars; $('level').textContent = levelFor(state.stars);
  $('sound').textContent = state.muted ? '🔇' : '🔊';
}
function homeInfo() {
  const el = $('saveInfo');
  if (state.served > 0) {
    el.innerHTML = `💾 Progres tersimpan: <b>${state.served}</b> pizza disajikan · <b>${state.perfect}</b> sempurna <button class="link" id="wipe">hapus progres</button>`;
    $('wipe').onclick = () => {
      if (confirm('Hapus semua progres (koin, bintang, level)?')) { wipeSave(); stats(); homeInfo(); say('Progres dihapus. Mulai dari awal!'); }
    };
  } else el.textContent = '💾 Progres akan tersimpan otomatis di perangkat ini.';
}

/* ---------- 6. BENTUK HATI ---------- */
const HEART = (() => {
  const p = [];
  for (let i = 0; i < 72; i++) {
    const t = i / 72 * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    p.push([(x + 16) / 32, (12 - y) / 29]);
  }
  return p;
})();
$('heartPath').setAttribute('d', 'M' + HEART.map(p => p[0].toFixed(4) + ',' + p[1].toFixed(4)).join(' L') + ' Z');
function pip(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i], [d, e] = poly[j];
    if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c;
  }
  return c;
}
function inside(shape, x, y) {
  if (shape === 'Square') return x > 0.17 && x < 0.83 && y > 0.17 && y < 0.83;
  if (shape === 'Heart') { const k = 0.74; return pip((x - .5) / k + .5, (y - .5) / k + .5, HEART); }
  return Math.hypot(x - .5, y - .5) < 0.34;
}
function spots(n, shape, taken) {
  const out = []; let guard = 0;
  while (out.length < n && guard++ < 500) {
    const x = .12 + Math.random() * .76, y = .12 + Math.random() * .76;
    if (!inside(shape, x, y)) continue;
    const minD = guard < 250 ? .17 : .1;
    if ([...taken, ...out].some(p => Math.hypot(p[0] - x, p[1] - y) < minD)) continue;
    out.push([x, y]);
  }
  return out;
}

/* ---------- 7. ANIMASI TANGAN ---------- */
function placeHand(px, py, instant) {
  const h = $('hand'), a = $('pizzaArea').getBoundingClientRect(), r = $('toppings').getBoundingClientRect();
  if (instant) h.style.transition = 'none';
  h.style.left = (r.left - a.left + px * r.width) + 'px';
  h.style.top = (r.top - a.top + py * r.height) + 'px';
  if (instant) { void h.offsetWidth; h.style.transition = ''; }
}
async function handRun(emoji, pts, onPoint, gap = 190) {
  const job = ++handJob, h = $('hand');
  const flush = i => { for (let j = i; j < pts.length; j++) onPoint(pts[j], j, true); };
  h.textContent = emoji;
  if (!h.classList.contains('show')) { placeHand(1.35, -0.35, true); h.classList.add('show'); }
  for (let i = 0; i < pts.length; i++) {
    if (job !== handJob) return flush(i);
    placeHand(pts[i][0], pts[i][1]);
    await sleep(gap);
    if (job !== handJob) return flush(i);
    h.classList.add('tilt'); setTimeout(() => h.classList.remove('tilt'), 110);
    onPoint(pts[i], i, false);
  }
  if (job === handJob) {
    placeHand(1.35, -0.35);
    await sleep(300);
    if (job === handJob) h.classList.remove('show');
  }
}
function cancelHand() { handJob++; $('hand').classList.remove('show'); }

/* ---------- 8. PIZZA: BENTUK, UKURAN, SAUS, KEJU, TOPPING ---------- */
function applyDough() {
  const shape = sel.shape || 'Round', size = sel.size || 'Medium';
  $('pizza').dataset.shape = shape.toLowerCase();
  $('pizza').style.setProperty('--scale', SIZE_SCALE[size]);
  updateReward();
}
function updateReward() {
  const size = free ? (sel.size || 'Medium') : order.size;
  $('reward').textContent = '🪙 ' + SIZE_BASE[size];
}
function addSauce(label) {
  const layer = $('sauceLayer'); layer.dataset.type = label.toLowerCase();
  const c = [.5, .5], pts = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pts.push([c[0] + .26 * Math.cos(a), c[1] + .26 * Math.sin(a)]); }
  pts.push([.5, .5]);
  audio.splat();
  handRun('🥄', pts, (p, i) => { if (i === 0) layer.classList.add('show'); }, 150);
  layer.classList.add('show');
}
function addCheese(label) {
  const layer = $('cheeseLayer'); layer.dataset.type = label.toLowerCase();
  const pts = spots(7, sel.shape || 'Round', []);
  handRun('🤌', pts, (p, i, instant) => {
    audio.tick();
    if (!instant) crumb(p);
    if (i === 0) layer.classList.add('show');
  }, 130);
  layer.classList.add('show');
}
function crumb(p) {
  const d = document.createElement('div'); d.className = 'crumb';
  d.style.left = p[0] * 100 + '%'; d.style.top = p[1] * 100 + '%';
  $('toppings').appendChild(d); setTimeout(() => d.remove(), 600);
}
function mkPiece(emoji, x, y, still) {
  const d = document.createElement('div'); d.className = 'piece' + (still ? ' still' : '');
  d.style.left = x * 100 + '%'; d.style.top = y * 100 + '%';
  d.style.setProperty('--rot', (Math.random() * 70 - 35) + 'deg');
  const s = document.createElement('span'); s.textContent = emoji; d.appendChild(s);
  return d;
}
function toggleTopping(label, btn) {
  const i = sel.toppings.indexOf(label);
  if (i >= 0) {
    sel.toppings.splice(i, 1); btn.classList.remove('selected');
    (placed[label] || []).forEach(p => { p.el.classList.add('out'); setTimeout(() => p.el.remove(), 260); });
    delete placed[label]; audio.pop();
  } else {
    sel.toppings.push(label); btn.classList.add('selected');
    const taken = Object.values(placed).flat().map(p => [p.x, p.y]);
    const pts = spots(SIZE_PIECES[sel.size || 'Medium'], sel.shape || 'Round', taken);
    const list = pts.map(([x, y]) => ({ x, y, el: mkPiece(TOPPING_EMOJI[label], x, y) }));
    placed[label] = list;
    handRun('🤌', pts, (p, i, instant) => {
      const it = list[i];
      if (!placed[label] || !placed[label].includes(it)) return;   // topping sudah dilepas
      if (instant) it.el.classList.add('still'); else audio.plop();
      $('toppings').appendChild(it.el);
    }, 150);
  }
  $('next').disabled = !stepComplete();
}

/* ---------- 9. LANGKAH & PILIHAN ---------- */
function stepComplete() {
  switch (step) {
    case 0: return !!(sel.shape && sel.size);
    case 1: return !!sel.sauce;
    case 2: return !!sel.cheese;
    case 3: return sel.toppings.length > 0;
    default: return !!B.grade;
  }
}
function render() {
  const s = STEPS[step];
  $('step').textContent = `STEP ${step + 1} / ${STEPS.length}`;
  $('chooseTitle').textContent = s.title; $('chooseHint').textContent = s.hint;
  $('next').textContent = step === STEPS.length - 1 ? 'Serve pizza! ✨' : 'Next step ➜';
  const box = $('choices'); box.innerHTML = '';
  s.groups.forEach(g => {
    const wrap = document.createElement('div'); wrap.className = 'choice-group';
    if (g.label) { const l = document.createElement('div'); l.className = 'group-label'; l.textContent = g.label; wrap.appendChild(l); }
    const row = document.createElement('div'); row.className = 'choice-row';
    g.items.forEach(([emoji, label]) => {
      const b = document.createElement(g.info ? 'div' : 'button');
      b.className = 'choice' + (g.info ? ' info' : '');
      b.innerHTML = `<span>${emoji}</span>${label}`;
      const chosen = g.multi ? sel.toppings.includes(label) : sel[g.key] === label;
      if (chosen) b.classList.add('selected');
      if (!g.info) b.onclick = () => pick(g, label, b);
      row.appendChild(b);
    });
    wrap.appendChild(row); box.appendChild(wrap);
  });
  $('next').disabled = !stepComplete();
  syncBakeBtn();
}
function pick(g, label, btn) {
  if (busy) return;
  audio.init();
  if (g.multi) return toggleTopping(label, btn);
  sel[g.key] = label;
  btn.parentElement.querySelectorAll('.choice').forEach(x => x.classList.remove('selected'));
  btn.classList.add('selected');
  if (g.key === 'shape' || g.key === 'size') { audio.pick(); applyDough(); }
  else if (g.key === 'sauce') addSauce(label);
  else if (g.key === 'cheese') addCheese(label);
  $('next').disabled = !stepComplete();
}

/* ---------- 10. OVEN & PIZZA GOSONG ---------- */
function syncBakeBtn() {
  const b = $('bake');
  if (step !== STEPS.length - 1) { b.disabled = true; b.textContent = '🔥 BAKE PIZZA'; }
  else if (B.state === 'idle') { b.disabled = false; b.textContent = '🔥 BAKE PIZZA'; }
  else if (B.state === 'baking') { b.disabled = false; b.textContent = '🧤 TAKE OUT!'; }
  else { b.disabled = true; b.textContent = '✓ TAKEN OUT'; }
}
function paintBake() {
  const cook = clamp(B.t / B.T, 0, 1), burn = clamp((B.t - B.T - PERFECT_WINDOW) / BURN_SPAN, 0, 1);
  $('dough').style.filter = `saturate(${(.65 + .35 * cook).toFixed(2)}) brightness(${(1.12 - .12 * cook - .55 * burn).toFixed(2)})`;
  $('burnLayer').style.opacity = (burn * .85).toFixed(2);
  $('progress').style.left = `calc(${clamp(B.t / B.total, 0, 1) * 100}% - 2px)`;
  $('ovenPizza').style.filter = `brightness(${(1.1 - .7 * burn).toFixed(2)}) drop-shadow(0 0 9px #ffb044)`;
  $('smoke').classList.toggle('on', burn > .08);
  $('ovenMouth').classList.toggle('burning', burn > 0);
  $('pizzaArea').classList.toggle('hot', B.state === 'baking');
}
function bakeStart() {
  const size = sel.size || 'Medium';
  B.T = BAKE_T[size]; B.total = B.T + PERFECT_WINDOW + BURN_SPAN;
  B.state = 'baking'; B.grade = null; B.flags = {}; B.t = 0; B.t0 = performance.now();
  const a = ((B.T - 0.4) / B.total * 100).toFixed(1), b = ((B.T + PERFECT_WINDOW) / B.total * 100).toFixed(1);
  $('progressBar').style.background = `linear-gradient(to right,#f6d38a 0 ${a}%,#8bd7b2 ${a}% ${b}%,#ff7890 ${b}% 100%)`;
  $('ovenStatus').textContent = 'Baking... yummy!';
  $('tip').textContent = 'Take the pizza out while the marker is in the GREEN zone. Too early is raw, too late is burnt!';
  $('caption').textContent = 'Sizzling in the oven…';
  audio.pick(); audio.sizzle(true);
  syncBakeBtn();
  B.iv = setInterval(bakeTick, 100);
}
function bakeTick() {
  B.t = (performance.now() - B.t0) / 1000;
  const T = B.T, okEnd = T + PERFECT_WINDOW;
  if (!B.flags.ready && B.t >= T - 0.4) { B.flags.ready = true; audio.ding(); }
  if (B.t < T * .7) $('ovenStatus').textContent = 'Baking... yummy!';
  else if (B.t < T - .4) $('ovenStatus').textContent = 'Almost ready…';
  else if (B.t <= okEnd) $('ovenStatus').textContent = '✨ Perfect! Take it out now!';
  else $('ovenStatus').textContent = '🔥 It is burning! Take it out!';
  if (B.t > okEnd) {
    const n = Math.floor(B.t * 2);
    if (n !== B.flags.beep) { B.flags.beep = n; audio.alarm(); }
    if (!B.flags.warn) { B.flags.warn = true; $('caption').textContent = 'Smoke! Quick, take it out!'; }
  }
  paintBake();
  if (B.t >= B.total) takeOut(true);
}
function gradeFor(t) {
  const T = B.T;
  if (t < T * .7) return 'raw';
  if (t < T - .4) return 'under';
  if (t <= T + PERFECT_WINDOW) return 'perfect';
  return (t - T - PERFECT_WINDOW) / BURN_SPAN < .5 ? 'over' : 'burnt';
}
function takeOut(auto) {
  if (B.state !== 'baking') return;
  clearInterval(B.iv); B.iv = null;
  B.t = Math.min(B.t, B.total);
  B.grade = gradeFor(B.t); B.state = 'done';
  audio.sizzle(false);
  const g = GRADES[B.grade];
  $('ovenStatus').textContent = g.text; $('caption').textContent = g.caption;
  $('pizzaArea').classList.remove('hot');
  if (B.grade === 'perfect') { audio.happy(); say('Ding! Perfect pizza! 🍕'); }
  else if (B.grade === 'raw' || B.grade === 'burnt') { audio.sad(); say(auto ? 'The oven turned it to charcoal! 😱' : g.text); }
  else { audio.click(); say(g.text); }
  paintBake();
  syncBakeBtn();
  $('next').disabled = false;
}
function stopBake() {
  if (B.iv) clearInterval(B.iv);
  B.iv = null; B.state = 'idle'; B.grade = null; B.flags = {}; B.t = 0;
  audio.sizzle(false);
  $('progress').style.left = '0';
  $('progressBar').style.background = '';
  $('ovenPizza').style.filter = ''; $('dough').style.filter = ''; $('burnLayer').style.opacity = 0;
  $('smoke').classList.remove('on'); $('ovenMouth').classList.remove('burning'); $('pizzaArea').classList.remove('hot');
}

/* ---------- 11. PELANGGAN DATANG & PERGI ---------- */
function setAvatarAnim(cls) {
  const a = $('avatar');
  a.classList.remove('walk-in', 'walk-out', 'jump', 'shake');
  void a.offsetWidth;
  if (cls) a.classList.add(cls);
}
function arrive() {
  setAvatarAnim('walk-in');
  const sp = $('speech'); sp.classList.remove('pop'); void sp.offsetWidth; sp.classList.add('pop');
  audio.bell(); audio.steps(6);
}
async function leave(mood) {
  setAvatarAnim(mood === 'sad' ? 'shake' : 'jump');
  await sleep(mood === 'sad' ? 650 : 600);
  setAvatarAnim('walk-out'); audio.steps(5);
  await sleep(1100);
}
function showOrder() {
  order = ORDERS[state.orderIndex % ORDERS.length];
  $('customer').textContent = order.customer; $('avatar').textContent = order.avatar;
  $('speech').textContent = `“${order.line}”`;
  $('orderName').textContent = order.name;
  $('orderDesc').textContent = [order.shape, order.size, order.sauce, order.cheese, ...order.toppings].join(' · ');
  updateReward();
}
function showFree() {
  $('customer').textContent = 'Chef You'; $('avatar').textContent = '🧑🏻‍🍳'; setAvatarAnim(null);
  $('speech').textContent = '“Bebas bikin pizza apa saja!”';
  $('orderName').textContent = 'Your own creation';
  $('orderDesc').textContent = 'Choose any shape, size, sauce, cheese and toppings';
  updateReward();
}

/* ---------- 12. ALUR GAME ---------- */
function resetPizza() {
  cancelHand(); stopBake();
  sel = newSel(); step = 0; placed = {};
  $('toppings').textContent = '';
  ['sauceLayer', 'cheeseLayer'].forEach(id => { $(id).classList.remove('show'); delete $(id).dataset.type; });
  $('pizza').dataset.shape = 'round'; $('pizza').style.setProperty('--scale', 1);
  $('ovenStatus').textContent = 'Waiting for your pizza...';
  $('caption').textContent = 'Your dough is ready!';
  $('tip').textContent = free ? 'There are no rules here. Make your dream pizza!' : "Follow the customer's order to earn more stars!";
}
function mismatches() {
  const m = [];
  if (sel.shape !== order.shape) m.push(`shape (wanted ${order.shape})`);
  if (sel.size !== order.size) m.push(`size (wanted ${order.size})`);
  if (sel.sauce !== order.sauce) m.push(`sauce (wanted ${order.sauce})`);
  if (sel.cheese !== order.cheese) m.push(`cheese (wanted ${order.cheese})`);
  const sameTop = sel.toppings.length === order.toppings.length && order.toppings.every(x => sel.toppings.includes(x));
  if (!sameTop) m.push(`toppings (wanted ${order.toppings.join(', ')})`);
  return m;
}
async function finish() {
  if (busy || !B.grade) return;
  busy = true;
  const wrong = free ? [] : mismatches(), match = wrong.length === 0;
  const stars = (match ? 3 : 1) + GRADES[B.grade].pts;           // maksimum 5
  const earned = Math.round(SIZE_BASE[sel.size || 'Medium'] * stars / 5);
  const lvBefore = levelFor(state.stars);
  state.coins += earned; state.stars += stars; state.served++;
  if (stars === 5) state.perfect++;
  if (!free) state.orderIndex++;
  save(); stats();
  const lvUp = levelFor(state.stars) > lvBefore;

  // reaksi pelanggan lalu pergi
  const mood = stars >= 4 ? 'happy' : stars >= 3 ? 'ok' : 'sad';
  const lines = {
    happy: ['Enak banget! Terima kasih! 😍', 'Wow, sempurna! Aku suka!'],
    ok: ['Lumayan enak, makasih ya!', 'Hmm, boleh juga!'],
    sad: [!match ? 'Kok beda dari pesananku? 😕' : B.grade === 'burnt' ? 'Uhuk… gosong! 😵' : 'Hmm, kurang pas… 😕']
  }[mood];
  if (!free) { $('speech').textContent = '“' + lines[Math.floor(Math.random() * lines.length)] + '”'; $('speech').classList.remove('pop'); void $('speech').offsetWidth; $('speech').classList.add('pop'); }
  mood === 'sad' ? audio.sad() : audio.happy();
  if (!free) await leave(mood); else await sleep(400);

  if (cur !== 'game') { busy = false; return; }
  const g = GRADES[B.grade];
  $('earned').textContent = earned; $('rating').textContent = stars;
  $('resultPizza').textContent = B.grade === 'burnt' ? '🔥' : '🍕';
  $('resultTitle').textContent = stars === 5 ? 'Amazing job, Chef!' : stars >= 3 ? 'Nice work, Chef!' : 'Nice try, Chef!';
  $('resultText').textContent = match
    ? (free ? 'Your own creation is served. Yum!' : 'Your pizza matched the order perfectly!')
    : 'Not quite the order: ' + wrong.join('; ') + '.';
  $('bakeResult').textContent = '🔥 Baking: ' + g.text;
  screen('result');
  setTimeout(() => { audio.coin(); if (lvUp) setTimeout(() => { audio.level(); say('🏆 Level up! Kamu sekarang Level ' + levelFor(state.stars)); }, 500); }, 150);
  busy = false;
}
function enterCustomerMode(animate) {
  free = false;
  $('customerMode').classList.add('active'); $('freeMode').classList.remove('active');
  showOrder();
  if (animate) arrive();
}
function start() {
  audio.init(); audio.click();
  resetPizza(); render();
  screen('game'); enterCustomerMode(true);
}
function goHome() { cancelHand(); stopBake(); busy = false; homeInfo(); screen('home'); }

/* ---------- 13. TOMBOL ---------- */
$('play').onclick = start;
$('menu').onclick = () => { audio.click(); goHome(); };
$('back').onclick = () => { audio.click(); goHome(); };
$('accept').onclick = () => { audio.init(); audio.pick(); say('Order accepted! Let’s make it!'); };
$('reset').onclick = () => { if (busy) return; audio.init(); audio.click(); resetPizza(); render(); say('Fresh dough, fresh start!'); };
$('customerMode').onclick = () => { if (busy || !free) return; audio.init(); audio.click(); resetPizza(); render(); enterCustomerMode(true); say('Customer mode selected!'); };
$('freeMode').onclick = () => {
  if (busy || free) return; audio.init(); audio.click();
  free = true; resetPizza(); render();
  $('customerMode').classList.remove('active'); $('freeMode').classList.add('active');
  showFree(); say('Free cooking mode! Have fun!');
};
$('next').onclick = () => {
  if (busy) return; audio.init();
  if (step < STEPS.length - 1) { audio.click(); step++; render(); }
  else finish();
};
$('bake').onclick = () => {
  audio.init();
  if (step !== STEPS.length - 1) { say('Finish choosing your ingredients first!'); return; }
  if (B.state === 'idle') bakeStart();
  else if (B.state === 'baking') takeOut(false);
};
$('again').onclick = () => { audio.init(); audio.click(); resetPizza(); render(); screen('game'); enterCustomerMode(true); };
$('sound').onclick = () => { audio.init(); audio.setMuted(!state.muted); save(); stats(); if (!state.muted) audio.pick(); };
window.addEventListener('pagehide', save);

/* ---------- 14. MULAI ---------- */
load();
sel = newSel();
stats(); homeInfo();
