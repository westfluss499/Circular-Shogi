// node duel.js games shogunColor tb limit tag
const E=require('./engine.js');const [games,sc,tb,limit]=process.argv.slice(2,6).map(Number);const tag=process.argv[6];
E.setTB(tb);E.setKW(limit?0.8:0);const out=[];
for(let g=0;g<games;g++){let x=E.initial(),k=0,w=null,why='limit',ts=0,n=0;
  for(;k<limit;k++){const ms=E.legal(x);if(!ms.length){w=1-x.turn;why='mate';break}
    const lv=x.turn===sc?4:3;const t=Date.now();const m=E.think(x,lv);if(lv===4){ts+=Date.now()-t;n++}x=E.apply(x,m)}
  if(w==null)w=x.k[0]>x.k[1]?0:x.k[1]>x.k[0]?1:-1;
  const r=w===sc?'将軍':w===-1?'分':'強い';out.push(r);
  process.stderr.write(`${tag} g${g} ${r} ${why} ${k}手 caps=${x.k} 将軍${(ts/n)|0}ms/手\n`)}
console.log(tag,JSON.stringify(out));
