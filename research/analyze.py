import json,sys,collections
for tag in sys.argv[1:]:
    try: R=json.load(open(f'res_{tag}.json'))
    except Exception as e: print(tag,'missing');continue
    n=len(R);W=collections.Counter(r['winner'] for r in R);why=collections.Counter(r['why'] for r in R)
    print(f'== {tag}: {n}局  先手{W[0]} 後手{W[1]} 分{W[-1]}  終わり方{dict(why)}  平均手数{sum(r["plies"] for r in R)/n:.0f}')
    print('  初手',collections.Counter(r['m1'] for r in R).most_common(3))
    def rate(key):
        dec=[r for r in R if r[key] is not None and r['winner']!=-1]
        if not dec: return 'n/a'
        if key=='firstMajorLoss': good=sum(r[key]!=r['winner'] for r in dec)
        else: good=sum(r[key]==r['winner'] for r in dec)
        return f'{good}/{len(dec)}'
    print('  先に中央へ入った側の勝ち',rate('firstCenter'),' 先に龍を作った側の勝ち',rate('firstDragon'),' 先に飛角を失った側の負け',rate('firstMajorLoss'))
    dec=[r for r in R if r['winner']!=-1]
    cw=sum(1 for r in dec if r['centerPlies'][r['winner']]>r['centerPlies'][1-r['winner']]);ct=sum(1 for r in dec if r['centerPlies'][0]!=r['centerPlies'][1])
    print(f'  中央に長く居座った側の勝ち {cw}/{ct}')
    kw=sum(1 for r in dec if r['kingInner'][1-r['winner']]>r['kingInner'][r['winner']]);kt=sum(1 for r in dec if r['kingInner'][0]!=r['kingInner'][1])
    print(f'  王が内側(環1-2・中央)に長くいた側の負け {kw}/{kt}')
    k30=[r for r in dec if r['k30'] and r['k30'][0]!=r['k30'][1]]
    print(f'  30手時点で駒を多く取っていた側の勝ち {sum(1 for r in k30 if (r["k30"][0]>r["k30"][1])==(r["winner"]==0))}/{len(k30)}')
