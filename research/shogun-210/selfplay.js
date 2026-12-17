// 将軍どうしの自己対局。1局ごとに JSON を1行ずつ追記する（途中で止まっても結果が残る）。
// node selfplay.js 局数 持ち時間ms 手数制限(0=詰みのみ) 出力.jsonl [開始番号]
const E = require('./engine.js');
const fs = require('fs');
const [games, tb, limit] = process.argv.slice(2, 5).map(Number);
const out = process.argv[5], start = +(process.argv[6] || 0);
E.setTB(tb); E.setKW(limit ? 0.8 : 0);

const MAJOR = new Set([6, 7, 13, 14]);
const name = (x, m) => {
  const t = m.f < 0 ? m.d : E.typ(x.b[m.f]);
  return E.NM[t] + (m.f < 0 ? '打' : E.sq(m.f)) + '>' + E.sq(m.to) + (m.p ? '+' : '') + (m.f < 0 && m.fc ? (m.fc > 0 ? '↻' : '↺') : '');
};

for (let g = start; g < start + games; g++) {
  let x = E.initial(), k = 0, winner = null, why = 'limit';
  const moves = [], caps = [], depth = [], ms_ = [];
  const F = { centerPlies: [0, 0], ring7Major: [0, 0], kingMoves: [0, 0], drops: [0, 0], promos: [0, 0], checks: [0, 0], majorLost: [0, 0], firstMajorLoss: null, firstCapture: null, kingInner: [0, 0] };
  const maxP = limit || 300;
  for (; k < maxP; k++) {
    const legal = E.legal(x);
    if (!legal.length) {
      winner = 1 - x.turn; why = 'mate';
      const kk = E.kingOf(x.b, x.turn), ch = [];
      for (let i = 0; i < E.NB; i++) if (x.b[i] && (x.b[i] > 0 ? 0 : 1) !== x.turn) E.targets(x.b, i, j => { if (j === kk) ch.push(E.NM[E.typ(x.b[i])] + '@' + E.sq(i)) });
      F.mate = { king: E.sq(kk), checkers: ch, kingMoved: F.kingMoves[x.turn] };
      break;
    }
    const c = x.turn, t0 = Date.now();
    const m = E.think(x, 4);
    ms_.push(Date.now() - t0); depth.push(E.depth());
    const mt = m.f < 0 ? m.d : E.typ(x.b[m.f]);
    moves.push(name(x, m));
    if (x.b[m.to]) {
      const ct = E.typ(x.b[m.to]);
      caps.push([k, c, ct]);
      if (F.firstCapture == null) F.firstCapture = c;
      if (MAJOR.has(ct)) { F.majorLost[1 - c]++; if (F.firstMajorLoss == null) F.firstMajorLoss = 1 - c }
    }
    if (m.f < 0) F.drops[c]++;
    if (m.p) F.promos[c]++;
    if (mt === 8) F.kingMoves[c]++;
    x = E.apply(x, m);
    if (E.inCheck(x, x.turn)) F.checks[c]++;
    if (x.b[E.C]) F.centerPlies[x.b[E.C] > 0 ? 0 : 1]++;
    for (let i = 0; i < E.N; i++) { const v = x.b[i]; if (v && E.ri(i) === E.R - 1 && (E.typ(v) === 7 || E.typ(v) === 14)) F.ring7Major[v > 0 ? 0 : 1]++ }
    for (const cc of [0, 1]) { const kk = E.kingOf(x.b, cc); if (kk === E.C || E.ri(kk) <= 1) F.kingInner[cc]++ }
  }
  if (winner == null) {
    if (limit) winner = x.k[0] > x.k[1] ? 0 : x.k[1] > x.k[0] ? 1 : -1;
    else { winner = -1; why = 'maxply' }
  }
  const row = { g, tb, limit, winner, why, plies: k, k: x.k, moves, caps, depthMean: depth.reduce((a, b) => a + b, 0) / Math.max(1, depth.length), depthHist: depth.reduce((h, d) => (h[d] = (h[d] || 0) + 1, h), {}), msMean: ms_.reduce((a, b) => a + b, 0) / Math.max(1, ms_.length), ...F };
  fs.appendFileSync(out, JSON.stringify(row) + '\n');
  process.stderr.write(`g${g} w=${winner} ${why} ${k}手 caps=${x.k} depth≈${row.depthMean.toFixed(2)}\n`);
}
