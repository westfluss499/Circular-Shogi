// 版ごとの設定（ルールの違いと、画面だけが使う情報）。
// engine.js の createEngine(V) に渡す。区画は 0 始まり、環は内側が 0 始まり。
(function (g) {

// 中心 c から前後 h 区画までの区画番号（ループ）
const sectors = (c, h, S) => { const a = []; for (let d = -h; d <= h; d++) a.push(((c + d) % S + S) % S); return a };

// ひし形版（メイン）。区画 24、王は区画1（0）と区画13（12）、成りは相手の王から ±3 区画。
const hishigata = {
  id: 'hishigata',
  name: 'ひし形',
  R: 7, S: 24,
  // put(環, 区画, 先後(+1/-1), 駒種, 向き)。後手は環を内外反転し、区画を +12 に置く
  setup(put) {
    const R = 7;
    const LAYOUT = [[1, -1, 1], [1, 1, 1], [2, -2, 1], [2, -1, 2], [2, 0, 7], [2, 1, 3], [2, 2, 1], [3, -3, 1], [3, -2, 4], [3, -1, 5], [3, 0, 8], [3, 1, 5], [3, 2, 4], [3, 3, 1], [4, -2, 1], [4, -1, 3], [4, 0, 6], [4, 1, 2], [4, 2, 1], [5, -1, 1], [5, 1, 1]];
    for (const [r, d, t] of LAYOUT) {
      const f = d < 0 ? -1 : 1;
      put(r, d, 1, t, f);
      put(R - 1 - r, 12 - d, -1, t, -f);
    }
  },
  zone: [sectors(12, 3, 24), sectors(0, 3, 24)],   // [先手が成れる区画（後手の王の周り）, 後手が成れる区画]
  dropSymFacing: 'fixed',   // 対称駒を打つ向きは常に +1
  shogun: true,             // CPU「将軍」を使える
  // 将軍の定跡。先手は飛3-1→中央。後手は中央の飛か環2-区画13の龍に対して、飛を環5→環7へ逃がす
  book(st, ms, E) {
    const atStart = (c) => {
      const ini = E.initial().b, sg = c === 0 ? 1 : -1;
      for (let i = 0; i < E.NB; i++) if ((ini[i] * sg > 0 || st.b[i] * sg > 0) && ini[i] !== st.b[i]) return false;
      return true;
    };
    const pick = (f, t, p) => ms.find(m => m.f === f && m.to === t && !!m.p === p);
    if (st.turn === 0 && atStart(0) && atStart(1)) return pick(E.ix(2, 0), E.C, false);
    if (st.turn === 1 && atStart(1) && !atStart(0)) {
      const rk = E.enc(1, 7, 1), dg = E.enc(1, 14, 1);
      if (st.b[E.C] === rk || st.b[E.ix(1, 12)] === dg) return pick(E.ix(4, 12), E.ix(6, 12), false);
    }
    return null;
  },
  // 将軍の囲い（研究「将軍どうし210局」）。王を初期位置から外側へ1つ上げる「一段上がり」。
  // [環, 区画]（0 始まり）。先手は 王4-1→5-24、後手は 王4-13→5-13。
  king: [[3, 0], [3, 12]],
  castle: [[4, 23], [4, 12]],
  // 囲いへの手順の候補（読みで大きく損をしないときだけ指す）。
  // 先手は 桂5-24→6-22 で場所を空けてから王を上げる（12手以内に指した局の先手勝率 54% / 指さないと 12%）。
  // 後手は定跡の 飛5-13→7-13 で空いた 5-13 へ王を上げる（指した局の先手勝率 38% / 指さないと 65%）。
  plan(st, ms, E) {
    const c = st.turn, sg = c === 0 ? 1 : -1, b = st.b;
    const [kr, ks] = this.king[c], [cr, cs] = this.castle[c];
    const home = E.ix(kr, ks), cas = E.ix(cr, cs);
    if (!(b[home] * sg > 0 && E.typ(b[home]) === 8)) return [];   // 王が初期位置を離れたら囲いの手順は終わり
    const find = (f, t) => ms.filter(m => m.f === f && m.to === t && !m.p);
    if (!b[cas]) return find(home, cas);           // 囲いのマスが空いていれば王を上げる
    if (c === 0 && b[cas] === E.enc(1, 3, -1)) return find(cas, E.ix(5, 21));  // 先手：桂5-24→6-22
    return [];
  },
  view: {
    title: '円形将棋',
    subtitle: 'ひし形の陣で前後両方に構える、一周つながった将棋',
    angOffset: 0,               // 盤の描く角度のずれ（区画単位）
    ringLabelSectors: [6, 18],  // 環番号を描く区画（0 始まり）
    symDraw: 'center',          // 対称駒は盤の中心を向けて描く
  },
};

// 背中合わせ版。区画 18、両軍が背中合わせ。成りは先手が区画15〜17、後手が区画1〜3。
const senaka = {
  id: 'senaka',
  name: '背中合わせ',
  R: 7, S: 18,
  setup(put) {
    const R = 7;
    const BACK = [2, 4, 5, 8, 5, 4, 2], MID = [3, 6, 0, 0, 0, 7, 3];
    for (let r = 0; r < R; r++) {
      put(r, 0, 1, BACK[r], 1); put(r, 16, -1, BACK[r], -1);
      if (MID[r]) { put(r, 1, 1, MID[r], 1); put(r, 15, -1, MID[r], -1) }
      put(r, 2, 1, 1, 1); put(r, 14, -1, 1, -1);
    }
  },
  zone: [[14, 15, 16], [0, 1, 2]],
  dropSymFacing: 'own',     // 対称駒も自軍の向きで打つ
  shogun: false,            // 将軍なし
  book: null,
  view: {
    title: '円形将棋 背中合わせ',
    subtitle: '背中合わせで布陣し、盤を回り込んで正面からぶつかる将棋',
    angOffset: -17,
    ringLabelSectors: [4, 12],
    symDraw: 'own',           // 対称駒も自軍の向きに揃えて描く
  },
};

const variants = { hishigata, senaka };
if (typeof module !== 'undefined' && module.exports) module.exports = variants;
else g.EnkeiVariants = variants;
})(typeof window !== 'undefined' ? window : globalThis);
