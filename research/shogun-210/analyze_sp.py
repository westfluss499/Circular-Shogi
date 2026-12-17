"""将軍どうしの自己対局（selfplay.js の JSONL）を集計する。
python3 analyze_sp.py sp_a.jsonl sp_b.jsonl
"""
import json, sys, collections, math

NM = {1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛', 8: '王', 9: 'と', 10: '杏', 11: '圭', 12: '全', 13: '馬', 14: '龍'}
R = []
for f in sys.argv[1:]:
    for line in open(f, encoding='utf-8'):
        if line.strip(): R.append(json.loads(line))
n = len(R)
side = lambda w: {0: '先手', 1: '後手', -1: '引分'}[w]
W = collections.Counter(r['winner'] for r in R)
print(f'## 全体 {n}局')
print(f'先手 {W[0]} 勝 / 後手 {W[1]} 勝 / 引分 {W[-1]}')
dec = [r for r in R if r['winner'] != -1]
if dec:
    p = W[0] / len(dec); se = math.sqrt(p * (1 - p) / len(dec))
    print(f'決着局の先手勝率 {p:.1%}（95%区間 ±{1.96*se:.1%}）')
why = collections.Counter((r['why'], r['winner']) for r in R)
print('終わり方:', {f'{k[0]}/{side(k[1])}': v for k, v in sorted(why.items())})
mates = [r for r in R if r['why'] == 'mate']
if mates: print(f'詰みの平均手数 {sum(r["plies"] for r in mates)/len(mates):.1f}（最短 {min(r["plies"] for r in mates)}、最長 {max(r["plies"] for r in mates)}）')
lim = [r for r in R if r['why'] == 'limit']
if lim:
    diff = collections.Counter(abs(r['k'][0] - r['k'][1]) for r in lim)
    print('100手終了時の駒取り差:', dict(sorted(diff.items())))
    print('100手終了時の取った駒の平均:', f"先手 {sum(r['k'][0] for r in lim)/len(lim):.2f} / 後手 {sum(r['k'][1] for r in lim)/len(lim):.2f}")
print(f'読みの深さの平均 {sum(r["depthMean"] for r in R)/n:.2f}、1手の平均 {sum(r["msMean"] for r in R)/n:.0f}ms')
dh = collections.Counter()
for r in R:
    for d, c in r['depthHist'].items(): dh[int(d)] += c
tot = sum(dh.values()); print('深さの分布:', {d: f'{c/tot:.0%}' for d, c in sorted(dh.items())})

print('\n## 序盤の多様性')
for L in (4, 6, 10, 16):
    seqs = collections.Counter(tuple(r['moves'][:L]) for r in R)
    print(f'最初の{L}手: {len(seqs)}通り（最多 {seqs.most_common(1)[0][1]}局）')
lines = collections.defaultdict(list)
for r in R: lines[tuple(r['moves'][:6])].append(r['winner'])
print('最初の6手ごとの結果（多い順に上位8）:')
for seq, ws in sorted(lines.items(), key=lambda kv: -len(kv[1]))[:8]:
    c = collections.Counter(ws)
    print(f'  {len(ws):3d}局 先{c[0]} 後{c[1]} 分{c[-1]} : ' + ' '.join(seq))
# 3手目（先手の2手目）・4手目ごとの成績
for ply in (2, 3, 4, 5):
    by = collections.defaultdict(list)
    for r in R:
        if len(r['moves']) > ply: by[r['moves'][ply]].append(r['winner'])
    print(f'{ply+1}手目の手ごとの結果:')
    for mv, ws in sorted(by.items(), key=lambda kv: -len(kv[1]))[:6]:
        c = collections.Counter(ws); d = c[0] + c[1]
        print(f'  {mv:14s} {len(ws):3d}局 先{c[0]} 後{c[1]} 分{c[-1]}' + (f'  先手勝率{c[0]/d:.0%}' if d else ''))

print('\n## 勝ち負けと特徴（決着局で、勝った側と負けた側を比べる）')
def paired(key, label):
    more = less = eq = 0
    for r in dec:
        w, l = r['winner'], 1 - r['winner']
        a, b = r[key][w], r[key][l]
        if a > b: more += 1
        elif a < b: less += 1
        else: eq += 1
    tot = more + less
    print(f'{label}: 勝った側が多い {more} / 少ない {less} / 同じ {eq}' + (f'  → 多い側の勝ち {more/tot:.0%}' if tot else ''))
paired('centerPlies', '中央に駒を置いていた手数')
paired('ring7Major', '環7にいた飛・龍の延べ数')
paired('kingMoves', '王を動かした回数')
paired('kingInner', '王が環1〜2・中央にいた手数')
paired('drops', '駒を打った回数')
paired('promos', '成った回数')
paired('checks', '王手をかけた回数')
paired('majorLost', '飛・角・馬・龍を取られた枚数')
paired('k', '取った駒の数')
def first(key, label, good_if_same=True):
    xs = [r for r in dec if r.get(key) is not None]
    s = sum((r[key] == r['winner']) == good_if_same for r in xs)
    if xs: print(f'{label}: {s}/{len(xs)}（{s/len(xs):.0%}）')
first('firstCapture', '最初に駒を取った側が勝った')
first('firstMajorLoss', '先に大駒を取られた側が負けた', good_if_same=False)
# 途中の駒取りリード
for T in (20, 30, 40, 60):
    ok = tot = 0
    for r in dec:
        a = sum(1 for (k, c, t) in r['caps'] if k < T and c == 0); b = sum(1 for (k, c, t) in r['caps'] if k < T and c == 1)
        if a != b: tot += 1; ok += ((a > b) == (r['winner'] == 0))
    if tot: print(f'{T}手目までの駒取りでリードしていた側の勝ち: {ok}/{tot}（{ok/tot:.0%}）')

print('\n## 取られた駒の種類')
ct = collections.Counter(); first_cap_t = collections.Counter(); first_cap_k = []
for r in R:
    for (k, c, t) in r['caps']: ct[NM[t]] += 1
    if r['caps']: first_cap_t[NM[r['caps'][0][2]]] += 1; first_cap_k.append(r['caps'][0][0])
print('全体:', dict(ct.most_common()))
print('最初に取られた駒:', dict(first_cap_t.most_common()))
if first_cap_k: print(f'最初の駒取りの手数: 平均 {sum(first_cap_k)/len(first_cap_k):.1f}、中央値 {sorted(first_cap_k)[len(first_cap_k)//2]}')
print('駒取りが1回も無かった局:', sum(1 for r in R if not r['caps']))

print('\n## よく指された手（定跡の後、11手目以降は除く）')
for c, lab in ((0, '先手'), (1, '後手')):
    cnt = collections.Counter(m for r in R for i, m in enumerate(r['moves'][:10]) if i % 2 == c)
    print(lab, cnt.most_common(8))
piece = collections.Counter()
for r in R:
    for i, m in enumerate(r['moves']): piece[('先' if i % 2 == 0 else '後') + m[0]] += 1
print('動かした駒（延べ）:', dict(piece.most_common(14)))

print('\n## 詰み')
if mates:
    kpos = collections.Counter(r['mate']['king'] for r in mates); print('詰んだ王の位置:', dict(kpos.most_common(8)))
    print('詰むまでに王を動かした回数:', dict(collections.Counter(r['mate']['kingMoved'] for r in mates).most_common()))
    chk = collections.Counter(c.split('@')[0] for r in mates for c in r['mate']['checkers']); print('王手をかけた駒:', dict(chk.most_common()))
    rel = collections.Counter()
    for r in mates:
        kp = r['mate']['king']
        for c in r['mate']['checkers']:
            pos = c.split('@')[1]
            if kp == '中央' or pos == '中央': rel['中央がらみ'] += 1; continue
            kr, ks = map(int, kp.split('-')); cr, cs = map(int, pos.split('-'))
            if cs == ks: rel['同じ区画の縦筋'] += 1
            elif cr == kr: rel['同じ環をぐるっと'] += 1
            else: rel['すぐ隣・斜め・桂'] += 1
    print('王手の筋:', dict(rel))
    print('最後の6手（詰みの例・最短3局）:')
    for r in sorted(mates, key=lambda r: r['plies'])[:3]:
        print(f"  {r['plies']}手 {side(r['winner'])}勝ち: " + ' '.join(r['moves'][-6:]))
