// 新しい将軍（js/engine.js）と旧将軍（research/engine_old.js＝コミット ae8c2bb）の対局。ひし形版。
// node vs_old.js 局数 持ち時間ms 手数制限 出力.jsonl [開始番号]
// 局番号が偶数なら新が先手、奇数なら新が後手。
const path = require('path'), fs = require('fs');
const variants = require(path.join(__dirname, '..', 'js', 'variants.js'));
const NEW = require(path.join(__dirname, '..', 'js', 'engine.js')).createEngine(variants.hishigata);
const OLD = require(path.join(__dirname, 'engine_old.js')).createEngine(variants.hishigata);
const [games, tb, limit] = process.argv.slice(2, 5).map(Number);
const out = process.argv[5], start = +(process.argv[6] || 0);
for (const E of [NEW, OLD]) { E.setTB(tb); E.setKW(limit ? 0.8 : 0) }

for (let g = start; g < start + games; g++) {
  const newSide = g % 2;          // 0: 新が先手 / 1: 新が後手
  let x = NEW.initial(), k = 0, winner = null, why = 'limit';
  const moves = [];
  for (; k < (limit || 300); k++) {
    if (!NEW.legal(x).length) { winner = 1 - x.turn; why = 'mate'; break }
    const E = x.turn === (newSide === 0 ? 0 : 1) ? NEW : OLD;
    const m = E.think(x, 4);
    moves.push((m.f < 0 ? NEW.NM[m.d] + '打' : NEW.NM[NEW.typ(x.b[m.f])] + NEW.sq(m.f)) + '>' + NEW.sq(m.to) + (m.p ? '+' : ''));
    x = NEW.apply(x, m);
  }
  if (winner == null) winner = limit ? (x.k[0] > x.k[1] ? 0 : x.k[1] > x.k[0] ? 1 : -1) : -1;
  const res = winner === -1 ? 'draw' : (winner === (newSide === 0 ? 0 : 1) ? 'new' : 'old');
  fs.appendFileSync(out, JSON.stringify({ g, newSide, winner, why, plies: k, k: x.k, res, moves }) + '\n');
  process.stderr.write(`g${g} 新が${newSide ? '後手' : '先手'} → ${res} (${why} ${k}手 caps=${x.k})\n`);
}
