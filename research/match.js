// node match.js lvS lvG games limit opening tag
const E=require('./engine.js');
const [lvS,lvG,games,limit]=process.argv.slice(2,6).map(Number);const opening=process.argv[6]||'free';const reply=process.argv[8]||'free';const tag=process.argv[7]||'run';
const fs=require('fs');const rows=[];
function pick(x,k){
  if(k===1&&reply!=='free'){const f=E.legal(x).filter(m=>(m.f<0?'':E.sq(m.f))+'>'+E.sq(m.to)+(m.p?'+':'')===reply);if(f.length)return f[0]}
  if(k===0&&opening!=='free'){const ms=E.legal(x);
    const f=ms.filter(m=>{const d=(m.f<0?'':E.sq(m.f))+'>'+E.sq(m.to)+(m.p?'+':'');return d===opening});
    if(f.length)return f[0];
    if(opening==='nocenter'){ // best move whose rook does not go via centre line
      E.setKW(limit?0.8:0);let best=null,bv=-1e9;
      for(const m of ms){if(m.f>=0&&E.typ(x.b[m.f])===7&&(m.to===E.C||E.se(m.to)===12||E.ri(m.to)<2))continue;
        E.resetNodes();E.setLimit(250000);const v=-E.nega(E.apply(x,m),1,-1e6,1e6,1)+Math.random()*0.25;if(v>bv){bv=v;best=m}}
      return best}}
  E.setKW(limit?0.8:0);return E.think(x,x.turn===0?lvS:lvG);
}
for(let g=0;g<games;g++){
  let x=E.initial(),k=0,over=null,why='limit';
  const mv=[];const F={firstCenter:null,firstDragon:null,firstMajorLoss:null,centerPlies:[0,0],kingInner:[0,0],k30:null,m1:null};
  const maxP=limit||300;
  for(;k<maxP;k++){
    const ms=E.legal(x);if(!ms.length){over=1-x.turn;why='mate';
      const kk=E.kingOf(x.b,x.turn),ch=[];for(let i=0;i<E.NB;i++)if(x.b[i]&&(x.b[i]>0?0:1)!==x.turn)E.targets(x.b,i,j=>{if(j===kk)ch.push(E.NM[E.typ(x.b[i])]+'@'+E.sq(i))});
      F.mate={king:E.sq(kk),checkers:ch};break}
    const m=pick(x,k);const c=x.turn;
    if(k===0)F.m1=(m.f<0?'drop':E.sq(m.f))+'>'+E.sq(m.to)+(m.p?'+':'');
    if(k<8)mv.push(E.NM[m.f<0?m.d:E.typ(x.b[m.f])]+(m.f<0?'打':E.sq(m.f))+'>'+E.sq(m.to)+(m.p?'+':''));
    const cap=x.b[m.to]?E.typ(x.b[m.to]):0;
    if(cap&&[6,7,13,14].includes(cap)&&F.firstMajorLoss==null)F.firstMajorLoss=1-c;
    x=E.apply(x,m);
    if(m.to===E.C&&F.firstCenter==null)F.firstCenter=c;
    if(E.typ(x.b[m.to])===14&&F.firstDragon==null)F.firstDragon=c;
    if(x.b[E.C])F.centerPlies[x.b[E.C]>0?0:1]++;
    for(const cc of [0,1]){const kk=E.kingOf(x.b,cc);if(kk===E.C||E.ri(kk)<=1)F.kingInner[cc]++}
    if(k===29)F.k30=x.k.slice();
  }
  if(over==null){if(limit)over=x.k[0]>x.k[1]?0:x.k[1]>x.k[0]?1:-1;else{over=-1;why='maxply'}}
  rows.push({g,winner:over,why,plies:k,caps:x.k,mv,...F});
  process.stderr.write(`${tag} ${g} w=${over} ${why} ${k} caps=${x.k}\n`);
}
fs.writeFileSync(`res_${tag}.json`,JSON.stringify(rows));
