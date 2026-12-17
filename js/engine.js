// 円形将棋のルールと CPU（バックエンド）。画面は js/ui.js が使う。
// createEngine(V) は版の設定 V（js/variants.js）を受け取り、
// その版専用の関数群を返す。探索の統計（KW・SH・TB など）は版ごとに独立している。
(function (g) {
function createEngine(V) {
const R = 7, S = V.S, N = R * S, C = N, NB = N + 1, FB = 32, H = S / 2;
const NM = { 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛', 8: '王', 9: 'と', 10: '杏', 11: '圭', 12: '全', 13: '馬', 14: '龍' };
const VAL = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10, 8: 0, 9: 6, 10: 6, 11: 6, 12: 6, 13: 11, 14: 13 };
const PRO = { 1: 9, 2: 10, 3: 11, 4: 12, 6: 13, 7: 14 }, UNP = { 9: 1, 10: 2, 11: 3, 12: 4, 13: 6, 14: 7 };
const SYM = new Set([6, 7, 8, 13, 14]);
const GOLD = [[0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1]], SILV = [[0, 1], [-1, 1], [1, 1], [-1, -1], [1, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[0, 1], [0, -1], [1, 0], [-1, 0]], KING = DIAG.concat(ORTH);
const DEF = { 1: { st: [[0, 1]], sl: [] }, 2: { st: [], sl: [[0, 1]] }, 3: { st: [[-1, 2], [1, 2]], sl: [] }, 4: { st: SILV, sl: [] }, 5: { st: GOLD, sl: [] }, 6: { st: [], sl: DIAG }, 7: { st: [], sl: ORTH }, 8: { st: KING, sl: [] }, 9: { st: GOLD, sl: [] }, 10: { st: GOLD, sl: [] }, 11: { st: GOLD, sl: [] }, 12: { st: GOLD, sl: [] }, 13: { st: ORTH, sl: DIAG }, 14: { st: DIAG, sl: ORTH } };
const radial = a => a.some(([dr, ds]) => dr && !ds);
const RST = {}, RSL = {};
for (const t in DEF) { RST[t] = radial(DEF[t].st); RSL[t] = radial(DEF[t].sl) }
const ri = i => Math.floor(i / S), se = i => i % S, ix = (r, s) => r * S + ((s % S) + S) % S;
const typ = v => Math.abs(v) & 31, fac = v => Math.abs(v) & FB ? -1 : 1;
const enc = (sg, t, fc) => sg * (t | (fc < 0 ? FB : 0));
const cyc = (a, b) => { const d = Math.abs(a - b) % S; return Math.min(d, S - d) };
const near = (i, j, d) => { if (i === C || j === C) { const o = i === C ? j : i; return o === C || ri(o) < d } return Math.abs(ri(i) - ri(j)) <= d && cyc(se(i), se(j)) <= d };
const zoneSet = [new Set(V.zone[0]), new Set(V.zone[1])];
const zone = (c, i) => i !== C && zoneSet[c].has(se(i));
const sq = i => i === C ? '中央' : `${ri(i) + 1}-${se(i) + 1}`;
// 打つときの向き候補。対称駒は版の設定に従う（fixed＝常に+1 / own＝自軍の向き）
const dropFc = (t, sg) => SYM.has(t) ? [V.dropSymFacing === 'own' ? sg : 1] : [1, -1];

function initial() {
  const b = new Int8Array(NB);
  V.setup((r, s, sg, t, fc) => { b[ix(r, s)] = enc(sg, t, fc) });
  return { b, h: [new Array(8).fill(0), new Array(8).fill(0)], k: [0, 0], turn: 0 };
}
// every square the piece on i attacks (own pieces excluded)
function targets(b, i, cb) {
  const v = b[i], sg = v > 0 ? 1 : -1, t = typ(v), fc = fac(v), d = DEF[t];
  if (i === C) {
    for (let s = 0; s < S; s++) {
      if (RSL[t]) { for (let r = 0; r < R; r++) { const j = ix(r, s); if (b[j] * sg > 0) break; cb(j); if (b[j]) break } }
      else if (RST[t]) { const j = ix(0, s); if (b[j] * sg <= 0) cb(j) }
    }
    return;
  }
  const r = ri(i), s = se(i);
  for (const [dr, ds] of d.st) {
    const nr = r + dr; let j;
    if (nr < 0) { if (dr === -1 && !ds) j = C; else continue } else if (nr >= R) continue; else j = ix(nr, s + ds * fc);
    if (b[j] * sg > 0) continue; cb(j)
  }
  for (const [dr, ds] of d.sl) {
    let cr = r, cs = s, cdr = dr;
    for (let k = 1; k < S + 2 * R; k++) {
      let j;
      if (cr === -1) { cs += H; cr = 0; cdr = 1; j = ix(cr, cs) }
      else {
        const nr = cr + cdr;
        if (nr < 0) { if (cdr === -1 && !ds) { cr = -1; j = C } else break }
        else if (nr >= R) break;
        else { cr = nr; cs += ds * fc; j = ix(cr, cs) }
      }
      if (j === i || b[j] * sg > 0) break; cb(j); if (b[j]) break
    }
  }
}
function attacked(b, j, byC) {
  const sg = byC === 0 ? 1 : -1; let hit = false;
  for (let i = 0; i < NB && !hit; i++) if (b[i] * sg > 0) targets(b, i, x => { if (x === j) hit = true });
  return hit;
}
const kingOf = (b, c) => { const sg = c === 0 ? 1 : -1; for (let i = 0; i < NB; i++) if (b[i] * sg > 0 && typ(b[i]) === 8) return i; return -1 };
const inCheck = (st, c) => { const k = kingOf(st.b, c); return k >= 0 && attacked(st.b, k, 1 - c) };

function gen(st, ai, capsOnly) {
  const b = st.b, c = st.turn, sg = c === 0 ? 1 : -1, out = [];
  for (let i = 0; i < NB; i++) {
    if (b[i] * sg <= 0) continue; const t = typ(b[i]), seen = new Set();
    targets(b, i, j => {
      if (seen.has(j) || (capsOnly && !b[j])) return; seen.add(j);
      const can = PRO[t] && (zone(c, i) || zone(c, j));
      if (can) { out.push({ f: i, to: j, p: true }); if (!(ai && (t === 1 || t === 6 || t === 7))) out.push({ f: i, to: j, p: false }) }
      else out.push({ f: i, to: j, p: false });
    });
  }
  if (capsOnly) return out;
  const h = st.h[c]; if (!h.some(x => x)) return out;
  const pr = { 1: new Array(R).fill(false), '-1': new Array(R).fill(false) };
  for (let i = 0; i < N; i++) if (b[i] * sg > 0 && typ(b[i]) === 1) pr[fac(b[i])][ri(i)] = true;
  const ke = kingOf(b, 1 - c), ko = kingOf(b, c);
  for (let j = 0; j < NB; j++) {
    if (b[j]) continue;
    if (ai && !(near(j, ke, 2) || near(j, ko, 1))) continue;
    for (let t = 1; t <= 7; t++) {
      if (!h[t]) continue;
      if (j === C && !RST[t] && !RSL[t]) continue; // a piece that could never leave the centre
      for (const fc of dropFc(t, sg)) { if (t === 1 && pr[fc][ri(j)]) continue; out.push({ f: -1, to: j, d: t, fc }) }
    }
  }
  return out;
}
function apply(st, m) {
  const b = st.b.slice(), h = [st.h[0].slice(), st.h[1].slice()], k = st.k.slice(), c = st.turn, sg = c === 0 ? 1 : -1;
  if (m.f < 0) { b[m.to] = enc(sg, m.d, m.fc); h[c][m.d]-- }
  else {
    const v = b[m.f], t = typ(v), cp = b[m.to];
    if (cp) { const ct = typ(cp), bs = UNP[ct] || ct; if (bs !== 8) { h[c][bs]++; k[c]++ } }
    b[m.f] = 0; b[m.to] = enc(sg, m.p ? PRO[t] : t, fac(v));
  }
  return { b, h, k, turn: 1 - c };
}
function legal(st, noUchi) {
  const c = st.turn, res = [];
  for (const m of gen(st, false, false)) {
    const n = apply(st, m); if (inCheck(n, c)) continue;
    if (!noUchi && m.d === 1 && inCheck(n, 1 - c) && legal(n, true).length === 0) continue;
    res.push(m);
  }
  return res;
}

// ---- CPU ----
let nodes = 0, LIMIT = 0, KW = 0, SH = 0, DEPTH = 0, DL = Infinity, TB = 2500, ROOT = 0; const ABORT = {};
// 将軍の評価の重み（研究「将軍どうし210局」と「新将軍どうし210局」で見直した値）
//  CASTLE: 王が囲いのマス（V.castle）にいる。一段上がりの囲いが勝ち負けを分けていた（v1 0.4 → v2 0.6）
//  KAWAY : 王が初期位置でも囲いのマスでもない。囲ったあと王を動かした回数が少ない側ほど勝っていた
//          （先手の王の移動 0〜4回で先手勝率 71%、20回以上で 11%）
//  RING7 : 飛・龍が外周（環7）にいる。外周にいた側の勝率 61% / 64%
//  CENTER: 飛・龍が中央にいる。中央は勝ち負けと関係なかった（49% / 53%）ので軽くした（旧 0.35）
//  DRAW  : 駒取り勝負で取った数が同じ局面を、将軍の側から見て減点する。新将軍どうしは引き分けが 35% あり、
//          その多くが飛の交換だけ（1対1）で囲いにこもった局だった
//  PLAN  : 囲いの手順（V.plan）を、読みの最善からこの点数差までなら優先して指す
//  TRADE : 飛・龍を相手の飛・龍の利きへ動かして交換を持ちかける手は、ほかの手がこの点数差以内なら避ける。
//          14手以内に飛を交換した局の先手勝率 46%、交換しなかった局は 80%（先に飛を打てる相手が環7を取る）
const SW = { CASTLE: 0.6, KAWAY: 0.2, RING7: 0.45, CENTER: 0.1, DRAW: 0.3, PLAN: 0.5, TRADE: 0.6 };
const castleSq = V.castle ? V.castle.map(([r, s]) => ix(r, s)) : null;
const homeSq = V.king ? V.king.map(([r, s]) => ix(r, s)) : null;
// 将軍用: 王の縦筋（同じ区画の放射線）と大駒の通り道を評価する
function lineSafety(b, c) {
  const k = kingOf(b, c); if (k < 0) return 0; const sg = c === 0 ? 1 : -1;
  if (k === C) return -1.2;
  const kr = ri(k), ks = se(k); let p = 0;
  if (kr <= 1) p -= 0.5;
  const look = (cells) => { for (const j of cells) { const v = b[j]; if (!v) continue; if (v * sg < 0 && (typ(v) === 7 || typ(v) === 14)) p -= 1.6; return } };
  const out = [], inn = []; for (let r = kr + 1; r < R; r++) out.push(ix(r, ks));
  for (let r = kr - 1; r >= 0; r--) inn.push(ix(r, ks)); inn.push(C); for (let r = 0; r < R; r++) inn.push(ix(r, ks + H));
  look(out); look(inn);
  for (const r of [kr - 1, kr + 1]) if (r >= 0 && r < R && !b[ix(r, ks)]) p -= 0.25;
  return p;
}
function shogunBonus(b) {
  let sc = 0;
  for (let c = 0; c < 2; c++) {
    const sg = c === 0 ? 1 : -1; sc += sg * lineSafety(b, c);
    if (castleSq) {
      const k = kingOf(b, c);
      if (k === castleSq[c]) sc += sg * SW.CASTLE;
      else if (k >= 0 && homeSq && k !== homeSq[c]) sc -= sg * SW.KAWAY;
    }
  }
  for (let i = 0; i < NB; i++) {
    const v = b[i]; if (!v) continue; const t = typ(v);
    if (t === 7 || t === 14) {
      if (i === C) sc += (v > 0 ? 1 : -1) * SW.CENTER;
      else if (ri(i) === R - 1) sc += (v > 0 ? 1 : -1) * SW.RING7;
    }
  }
  return sc;
}
function evaluate(st) {
  const b = st.b; let sc = 0;
  for (let i = 0; i < NB; i++) { const v = b[i]; if (v) sc += (v > 0 ? 1 : -1) * VAL[typ(v)] }
  for (let t = 1; t <= 7; t++) sc += (st.h[0][t] - st.h[1][t]) * VAL[t] * 1.1;
  sc += (st.k[0] - st.k[1]) * KW;
  if (SH) {
    sc += shogunBonus(b);
    if (KW && st.k[0] === st.k[1]) sc -= (ROOT === 0 ? 1 : -1) * SW.DRAW;
  }
  for (let c = 0; c < 2; c++) {
    const k = kingOf(b, c); if (k < 0) continue; const sg = c === 0 ? 1 : -1;
    for (let i = 0; i < NB; i++) { const v = b[i]; if (!v || i === k || !near(i, k, 2)) continue; sc += (v * sg > 0 ? 0.12 : -0.3) * sg }
    sc -= sg * 0.15 * st.h[1 - c].reduce((a, x) => a + x, 0)
  }
  return st.turn === 0 ? sc : -sc;
}
const cv = (b, m) => (b[m.to] ? VAL[typ(b[m.to])] : 0) + (m.p ? 2 : 0);
const ord = (b, ms) => ms.sort((x, y) => cv(b, y) - cv(b, x));
function qs(st, a, be, qd) {
  if ((++nodes & 1023) === 0 && Date.now() > DL) throw ABORT;
  const sp = evaluate(st); if (sp >= be) return sp; if (sp > a) a = sp; if (!qd) return sp;
  const ms = ord(st.b, gen(st, true, true));
  for (const m of ms) {
    if (typ(st.b[m.to]) === 8) return 9e4;
    const v = -qs(apply(st, m), -be, -a, qd - 1); if (v >= be) return v; if (v > a) a = v
  }
  return a;
}
function nega(st, dp, a, be, ply) {
  if ((++nodes & 1023) === 0 && Date.now() > DL) throw ABORT;
  if (nodes > LIMIT) return evaluate(st);
  const ms = gen(st, true, false);
  for (const m of ms) if (st.b[m.to] && typ(st.b[m.to]) === 8) return 1e5 - ply;
  if (!dp) return qs(st, a, be, 3);
  ord(st.b, ms); let best = -1e6;
  for (const m of ms) { const v = -nega(apply(st, m), dp - 1, -be, -a, ply + 1); if (v > best) best = v; if (v > a) a = v; if (a >= be) break }
  return best;
}
// 飛・龍を、駒を取らずに相手の飛・龍が利いているマスへ動かす手（交換の持ちかけ）
function tradeOffer(st, m) {
  if (m.f < 0 || st.b[m.to]) return false;
  const t = typ(st.b[m.f]); if (t !== 7 && t !== 14) return false;
  const n = apply(st, m), sg = st.turn === 0 ? -1 : 1; let hit = false;
  for (let i = 0; i < NB && !hit; i++) {
    const v = n.b[i]; if (v * sg <= 0) continue; const u = typ(v);
    if (u === 7 || u === 14) targets(n.b, i, j => { if (j === m.to) hit = true });
  }
  return hit;
}
function shogun(st, ms) {
  const bk = V.book ? V.book(st, ms, E) : null; if (bk) return bk;
  ROOT = st.turn;
  const ke = kingOf(st.b, 1 - st.turn), ko = kingOf(st.b, st.turn);
  let rm = ms.filter(m => m.f >= 0 || near(m.to, ke, 2) || near(m.to, ko, 2)); if (!rm.length) rm = ms;
  rm = rm.filter(m => !(m.f >= 0 && !m.p && [1, 6, 7].includes(typ(st.b[m.f])) && rm.some(x => x.f === m.f && x.to === m.to && x.p)));
  for (let i = rm.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [rm[i], rm[j]] = [rm[j], rm[i]] }
  ord(st.b, rm); SH = 1; const t0 = Date.now(); let best = rm[0], bestSc = null, bestV = 0; DEPTH = 0;
  try {
    for (let d = 3; d <= 6; d++) {
      // 3手読みは必ず最後まで読み切る。4手目以降は持ち時間の範囲で深く読む
      if (d === 3) { DL = Infinity; LIMIT = 1500000 } else { DL = t0 + TB; LIMIT = Infinity }
      nodes = 0; let a = -1e6, bd = null; const sc = new Map();
      for (const m of rm) { const v = -nega(apply(st, m), d - 1, -1e6, -a, 1); sc.set(m, v); if (v > a || !bd) { a = v; bd = m } }
      best = bd; bestSc = sc; bestV = a; DEPTH = d; rm.sort((x, y) => (sc.get(y) ?? -1e9) - (sc.get(x) ?? -1e9));
      if (a > 5e4 || Date.now() - t0 > TB * 0.4) break;
    }
  } catch (e) { if (e !== ABORT) throw e }
  // 最善以外の手の点は αβ の窓の端（上限）でしかないので、候補は窓をつけて3手で読み直し、
  // 「最善から margin 点以内」が本当に言えるときだけ採る（⚠ 教訓：境界値をそのまま比べない）
  const ok = (m, margin) => {
    const thr = bestV - margin; DL = Infinity; LIMIT = 1500000; nodes = 0;
    return -nega(apply(st, m), 2, -1e6, -thr, 1) >= thr;
  };
  let pick = best;
  if (bestSc && bestV < 5e4 && bestV > -5e4) {
    let done = false;
    // 囲いの手順：最善から SW.PLAN 点以内なら、そちらを指す（勝ち筋・負け筋が見えているときは読みを優先）
    if (V.plan) for (const p of V.plan(st, ms, E)) { if (p !== best && ok(p, SW.PLAN)) { pick = p; done = true; break } else if (p === best) { done = true; break } }
    // 飛の交換を避ける：最善が交換の持ちかけなら、交換にならない手を上から5つまで試す
    if (!done && tradeOffer(st, best)) {
      for (const m of rm.filter(m => m !== best && !tradeOffer(st, m)).slice(0, 5)) if (ok(m, SW.TRADE)) { pick = m; break }
    }
  }
  SH = 0; DL = Infinity;
  return pick;
}
function think(st, lv) {
  const ms = legal(st); if (!ms.length) return null;
  if (lv >= 4) { if (V.shogun) return shogun(st, ms); lv = 3 }
  const ke = kingOf(st.b, 1 - st.turn), ko = kingOf(st.b, st.turn);
  let rm = ms.filter(m => m.f >= 0 || near(m.to, ke, 2) || near(m.to, ko, 1)); if (!rm.length) rm = ms;
  rm = rm.filter(m => !(m.f >= 0 && !m.p && [1, 6, 7].includes(typ(st.b[m.f])) && rm.some(x => x.f === m.f && x.to === m.to && x.p)));
  ord(st.b, rm); nodes = 0; LIMIT = lv === 3 ? 600000 : 250000;
  const noise = lv === 1 ? 1.6 : 0.25; let best = null, bv = -1e9, a = -1e6;
  for (const m of rm) {
    const v = -nega(apply(st, m), lv - 1, -1e6, -a + noise, 1) + Math.random() * noise;
    if (v > bv) { bv = v; best = m } if (v - noise > a) a = v - noise
  }
  return best;
}

const E = {
  R, S, N, C, NB, NM, VAL, PRO, UNP, SYM, variant: V,
  typ, fac, enc, cyc, near, sq, zone, inZone: zone, ix, ri, se,
  initial, targets, attacked, kingOf, inCheck, gen, apply, legal,
  evaluate, qs, nega, think,
  setKW: v => { KW = v }, setLimit: v => { LIMIT = v }, setTB: v => { TB = v },
  nodes: () => nodes, resetNodes: () => { nodes = 0 }, depth: () => DEPTH,
};
return E;
}

const api = { createEngine };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else g.Enkei = Object.assign(g.Enkei || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
