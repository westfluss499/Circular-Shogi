// 円形将棋の画面（フロントエンド）。ルールと CPU は js/engine.js の E だけを使う。
// 版（ひし形・背中合わせ）は js/variants.js の設定から読む。
(function () {
const VARS = window.EnkeiVariants, Enkei = window.Enkei;
const svg = document.getElementById('board'), $ = id => document.getElementById(id);

// 現在の版のエンジンと定数（bind で差し替える）
let V, E, R, S, C, NB, NM, SYM, PRO, ix, ri, se, typ, fac, sq, targets, inCheck, kingOf, legal, apply, think, initial, HA;
let G, rot = 0, sel = null, peek = null, pend = null, busy = false, running = false, mode0 = null;
const R0 = 130, W = 42;
const ang = s => (90 + (s + V.view.angOffset) * 360 / S + rot) * Math.PI / 180;
const pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
function cellPath(r, s) {
  const a1 = ang(s) - HA, a2 = ang(s) + HA, i = R0 + r * W, o = i + W;
  return `M${pt(i, a1)}L${pt(o, a1)}A${o} ${o} 0 0 1 ${pt(o, a2)}L${pt(i, a2)}A${i} ${i} 0 0 0 ${pt(i, a1)}Z`
}

function bind(id) {
  V = VARS[id];
  E = Enkei.createEngine(V);
  ({ R, S, C, NB, NM, SYM, PRO, ix, ri, se, typ, fac, sq, targets, inCheck, kingOf, legal, apply, think, initial } = E);
  HA = Math.PI / S;
}
function applyVariantUI() {
  $('title').textContent = V.view.title;
  $('sub').textContent = V.view.subtitle;
  document.title = V.view.title;
  // 将軍は版によって無いことがあるので、選べないようにする
  const sh = $('lv').querySelector('option[value="4"]');
  sh.hidden = sh.disabled = !V.shogun;
  if (!V.shogun && $('lv').value === '4') $('lv').value = '3';
  for (const sec of document.querySelectorAll('.rules')) sec.hidden = sec.dataset.variant !== V.id;
}
// 対局の作成。on=true で対局開始、false なら盤だけ出して「対局開始」を待つ
function setupGame(on) { G = { st: initial(), hist: [], log: [], last: null, over: null }; running = on; sel = null; peek = null; refresh() }
const newGame = () => setupGame(true);
const waitGame = () => setupGame(false);
const lim = () => +$('lim').value;
function refresh() {
  G.moves = legal(G.st); G.over = null;
  if (!G.moves.length) G.over = { w: 1 - G.st.turn, why: 'mate' };
  else if (lim() && G.log.length >= lim()) { const [a, b] = G.st.k; G.over = { w: a > b ? 0 : b > a ? 1 : -1, why: 'limit' } }
  draw(); maybeCPU()
}
const human = c => { const m = $('mode').value; return m === 'pvp' || (m === 'cpu1' && c === 0) || (m === 'cpu0' && c === 1) };
const pname = (t, c) => t === 8 ? (c === 0 ? '王' : '玉') : NM[t];
const pos = i => { if (i === C) return [0, 0, null]; const a = ang(se(i)), rm = R0 + ri(i) * W + W / 2; return [rm * Math.cos(a), rm * Math.sin(a), a] };
function pieceSvg(v, i) {
  const c = v > 0 ? 0 : 1, t = typ(v), [x, y, a] = pos(i), big = i === C;
  let deg;
  if (big) deg = c === 0 ? 0 : 180;
  else {
    const fd = a * 180 / Math.PI;
    deg = (V.view.symDraw === 'center' && SYM.has(t)) ? fd - 90 : fd + (fac(v) > 0 ? 180 : 0);
  }
  let s = `<g class="pc" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${big ? 1.7 : 1})" filter="url(#sh)" pointer-events="none">
    <path d="M0,-17 L12,-10 L14,16 L-14,16 L-12,-10Z" fill="${c === 0 ? '#fbecc8' : '#f6dcb0'}" stroke="${c === 0 ? '#1f4e9a' : '#b0301f'}" stroke-width="2.2"/>
    <text y="8" text-anchor="middle" font-size="20" fill="${t > 8 ? '#b0301f' : '#1d1915'}">${pname(t, c)}</text></g>`;
  if (big && !SYM.has(t)) s += `<text y="58" text-anchor="middle" font-size="22" font-weight="700" fill="#5b3b17" pointer-events="none">${fac(v) > 0 ? '↻' : '↺'}</text>`;
  return s;
}
function mark(i, occupied, col) {
  const [x, y] = pos(i), big = i === C;
  return occupied ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 34 : 17}" fill="none" stroke="${col}" stroke-width="3" pointer-events="none"/>`
    : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${big ? 10 : 6}" fill="${col}" pointer-events="none"/>`
}
function draw() {
  const st = G.st, b = st.b, ck = inCheck(st, st.turn) ? kingOf(b, st.turn) : -1;
  const tg = new Set(sel ? G.moves.filter(m => sel.f >= 0 ? m.f === sel.f : (m.f < 0 && m.d === sel.d)).map(m => m.to) : []);
  const pk = new Set(); if (peek != null && b[peek]) targets(b, peek, j => pk.add(j));
  const OR = R0 + R * W;
  const fillOf = i => {
    if (i === ck) return 'rgba(200,40,30,.55)'; if (sel && sel.f === i) return 'rgba(246,200,80,.9)'; if (peek === i) return 'rgba(200,80,70,.35)';
    if (G.last && (G.last.f === i || G.last.to === i)) return 'rgba(246,200,80,.55)'; return null
  };
  let h = `<defs><radialGradient id="wd" cx="0" cy="0" r="460" gradientUnits="userSpaceOnUse"><stop offset=".26" stop-color="#c8924a"/><stop offset=".31" stop-color="#e9c07a"/><stop offset=".85" stop-color="#e2b46a"/><stop offset="1" stop-color="#c28b45"/></radialGradient>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.2" flood-opacity=".35"/></filter></defs>
  <circle r="${OR + 8}" fill="#7a4f24"/><circle r="${OR + 4}" fill="url(#wd)"/>
  <circle class="cell" data-i="${C}" r="${R0}" fill="#d6a45c" stroke="#5b3b17" stroke-width="1.6"/>`;
  const cf = fillOf(C); if (cf) h += `<circle r="${R0}" fill="${cf}" pointer-events="none"/>`;
  h += `<circle r="${R0 - 10}" fill="none" stroke="#5b3b17" stroke-opacity=".35" stroke-dasharray="3 6" pointer-events="none"/>`;
  if (!b[C]) h += `<text y="10" text-anchor="middle" font-size="30" fill="#5b3b17" opacity=".45" pointer-events="none" style="font-family:'Shippori Mincho B1';font-weight:800">中央</text>`;
  for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) {
    const i = ix(r, s); let f = fillOf(i);
    if (!f) f = V.zone[0].includes(s) ? 'rgba(176,48,31,.13)' : V.zone[1].includes(s) ? 'rgba(31,78,154,.13)' : 'transparent';
    h += `<path class="cell" data-i="${i}" d="${cellPath(r, s)}" fill="${f}" stroke="#5b3b17" stroke-width="1.1"/>`;
  }
  for (const s of V.view.ringLabelSectors) {
    const a = ang(s);
    for (let r = 0; r < R; r++) {
      const rm = R0 + r * W + W / 2;
      h += `<text x="${(rm * Math.cos(a)).toFixed(1)}" y="${(rm * Math.sin(a) + 5).toFixed(1)}" text-anchor="middle" font-size="14" fill="#5b3b17" opacity=".55" pointer-events="none" style="font-family:'Zen Kaku Gothic New'">${r + 1}</text>`
    }
  }
  for (let i = 0; i < NB; i++) {
    if (b[i]) h += pieceSvg(b[i], i);
    if (tg.has(i)) h += mark(i, !!b[i], 'rgba(40,120,60,.9)');
    else if (pk.has(i)) h += mark(i, !!b[i], 'rgba(190,45,35,.85)');
  }
  for (let s = 0; s < S; s++) {
    const a = ang(s), x = (OR + 22) * Math.cos(a), y = (OR + 22) * Math.sin(a);
    h += `<text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" style="font-family:'Zen Kaku Gothic New'">${s + 1}</text>`
  }
  svg.innerHTML = h;
  for (const c of [0, 1]) {
    const el = $('h' + c); const hs = st.h[c]; let x = '';
    for (const t of [7, 6, 5, 4, 3, 2, 1]) if (hs[t]) x += `<button class="hp${sel && sel.f < 0 && sel.c === c && sel.d === t ? ' sel' : ''}" data-c="${c}" data-t="${t}">${NM[t]}${hs[t] > 1 ? `<small>×${hs[t]}</small>` : ''}</button>`;
    el.innerHTML = x || '<span class="empty">なし</span>'
  }
  const sEl = $('status'); sEl.classList.toggle('mate', G.over != null);
  const who = w => w === 0 ? '☗ 先手' : '☖ 後手', L = lim();
  $('k0').textContent = `取った駒 ${st.k[0]}`; $('k1').textContent = `取った駒 ${st.k[1]}`;
  if (G.over && G.over.why === 'mate') sEl.textContent = `詰み！ ${who(G.over.w)}の勝ち（${G.log.length}手）`;
  else if (G.over) sEl.textContent = `${L}手終了 — 取った駒 ☗${st.k[0]} : ☖${st.k[1]}　${G.over.w < 0 ? '引き分け' : who(G.over.w) + 'の勝ち'}`;
  else if (!running) sEl.textContent = '「対局開始」を押すと始まります';
  else sEl.textContent = `${G.log.length + 1}手目${L ? `（残り${L - G.log.length}手）` : ''}　${who(st.turn)}の番${ck >= 0 ? '　— 王手！' : ''}${busy ? '　CPU考え中…' : ''}`;
  $('newg').textContent = running ? '新しい対局' : '対局開始';
  summary();
  $('log').innerHTML = G.log.map((t, k) => `<span>${k + 1}. ${t}</span>`).join(''); $('log').scrollTop = 1e5;
}
// 操作パネルに、いまの設定を1行で出す（二人対戦では CPU の強さは使わないので選べなくする）
function summary() {
  const txt = id => $(id).selectedOptions[0].textContent, pvp = $('mode').value === 'pvp';
  $('lv').disabled = pvp;
  // 項目の途中で折り返さないよう、1項目ずつ span に入れる
  $('sumtxt').replaceChildren(...[txt('variant'), txt('mode') + (pvp ? '' : `（${txt('lv')}）`), txt('lim')]
    .map(t => Object.assign(document.createElement('span'), { textContent: t })));
}
// 王手・詰みをポップアップで知らせる
const whoName = w => w === 0 ? '☗ 先手' : '☖ 後手';
function notice(q) { $('nq').textContent = q; $('notice').classList.add('on'); $('nok').focus() }
function alertState() {
  if (G.over && G.over.why === 'mate') notice(`詰み！ ${whoName(G.over.w)}の勝ち（${G.log.length}手）`);
  else if (!G.over && inCheck(G.st, G.st.turn)) notice(`王手！ ${whoName(G.st.turn)}の王に王手がかかっています`);
}
function play(m) {
  const st = G.st, c = st.turn, t = m.f < 0 ? m.d : typ(st.b[m.f]);
  const np = m.f >= 0 && !m.p && PRO[t] && G.moves.some(x => x.f === m.f && x.to === m.to && x.p);
  G.log.push(`${c === 0 ? '☗' : '☖'}${sq(m.to)}${pname(t, c)}${m.f < 0 ? '打' + (SYM.has(t) ? '' : (m.fc > 0 ? '↻' : '↺')) : ''}${m.p ? '成' : ''}${np ? '不成' : ''}`);
  G.hist.push(st); G.st = apply(st, m); G.last = m; sel = null; peek = null; refresh(); alertState();
}
function maybeCPU() {
  if (!running || G.over != null || human(G.st.turn) || busy) return;
  busy = true; E.setKW(lim() ? 0.8 : 0); draw();
  setTimeout(() => { const m = think(G.st, +$('lv').value); busy = false; if (m) play(m); else refresh() }, 60);
}
function ask(q, a, b) { pend = [a, b]; $('dq').textContent = q; $('yes').textContent = a[0]; $('no').textContent = b[0]; $('dlg').classList.add('on'); $('yes').focus() }
svg.addEventListener('click', e => {
  const el = e.target.closest('[data-i]'); if (!el) return;
  const i = +el.dataset.i, st = G.st, sg = st.turn === 0 ? 1 : -1;
  const myTurn = running && !busy && G.over == null && human(st.turn);
  if (myTurn && sel) {
    const ms = G.moves.filter(m => m.to === i && (sel.f >= 0 ? m.f === sel.f : (m.f < 0 && m.d === sel.d)));
    if (ms.length === 1) return play(ms[0]);
    if (ms.length > 1) {
      if (sel.f >= 0) ask('成りますか？', ['成る', ms.find(m => m.p)], ['成らない', ms.find(m => !m.p)]);
      else ask('どちら向きに打ちますか？', ['↻ 時計回り', ms.find(m => m.fc > 0)], ['↺ 反時計回り', ms.find(m => m.fc < 0)]);
      return
    }
  }
  if (myTurn && st.b[i] * sg > 0 && (!sel || sel.f !== i)) { sel = { f: i }; peek = null }
  else if (st.b[i] && peek !== i && !(myTurn && st.b[i] * sg > 0)) { peek = i; sel = null }
  else if (st.b[i] && !myTurn && peek !== i) { peek = i }
  else { sel = null; peek = null }
  draw();
});
document.querySelector('.side').addEventListener('click', e => {
  const bt = e.target.closest('.hp'); if (!bt || !running || busy || G.over != null) return;
  const c = +bt.dataset.c, t = +bt.dataset.t; if (c !== G.st.turn || !human(c)) return;
  sel = sel && sel.f < 0 && sel.d === t ? null : { f: -1, d: t, c }; peek = null; draw();
});
const close = () => { $('dlg').classList.remove('on') };
$('yes').onclick = () => { const m = pend && pend[0][1]; pend = null; close(); if (m) play(m) };
$('no').onclick = () => { const m = pend && pend[1][1]; pend = null; close(); if (m) play(m) };
$('nok').onclick = () => { $('notice').classList.remove('on') };
// モーダル（ルールブック・棋譜・設定）：[開くボタン, モーダル, 閉じるボタン]。外側を押しても閉じる
const MODALS = [['rulebtn', 'rulebook', 'rulesclose'], ['kifubtn', 'kifu', 'kifuclose'], ['setbtn', 'settings', 'setclose']];
for (const [ob, id, cb] of MODALS) {
  $(ob).onclick = () => { $(id).classList.add('on'); $(cb).focus() };
  $(cb).onclick = () => { $(id).classList.remove('on'); $(ob).focus() };
  $(id).addEventListener('click', e => { if (e.target === $(id)) $(cb).click() });
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    pend = null; close(); sel = null; peek = null;
    for (const [, id] of MODALS) $(id).classList.remove('on');
    $('notice').classList.remove('on'); draw();
  }
});
$('newg').onclick = () => { if (!busy) newGame() };
$('undo').onclick = () => {
  if (!running || busy || !G.hist.length) return;
  G.st = G.hist.pop(); G.log.pop();
  while (!human(G.st.turn) && G.hist.length) { G.st = G.hist.pop(); G.log.pop() }
  G.last = null; sel = null; peek = null; refresh()
};
$('lim').onchange = () => { if (!busy) refresh(); else summary() };
$('lv').onchange = summary;
$('flip').onclick = () => { rot = rot ? 0 : 180; draw() };
$('mode').onchange = () => {
  // CPU が考えている最中は切り替えない
  if (busy) { $('mode').value = mode0; return }
  mode0 = $('mode').value; rot = $('mode').value === 'cpu0' ? 180 : 0; waitGame()
};
$('variant').onchange = () => {
  // CPU が考えている最中は切り替えない
  if (busy) { $('variant').value = V.id; return }
  switchTo($('variant').value);
};
function switchTo(id) {
  bind(id); applyVariantUI();
  rot = $('mode').value === 'cpu0' ? 180 : 0;
  history.replaceState(null, '', '#' + id);
  waitGame();
}
// URL の #hishigata / #senaka で版を覚える（再読み込みしても同じ版で開く）
const start = (location.hash || '').slice(1);
const first = VARS[start] ? start : 'hishigata';
$('variant').value = first;
bind(first); applyVariantUI();
history.replaceState(null, '', '#' + first);
mode0 = $('mode').value;
waitGame();
})();
