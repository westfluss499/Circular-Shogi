const E=require('./engine.js');
const desc=(st,m)=>{const t=m.f<0?m.d:E.typ(st.b[m.f]);return `${E.NM[t]}${m.f<0?'打':E.sq(m.f)}→${E.sq(m.to)}${st.b[m.to]?'x'+E.NM[E.typ(st.b[m.to])]:''}${m.p?'成':''}${m.f<0?(m.fc>0?'↻':'↺'):''}`};
function scan(st,depth,label){
  const ms=E.legal(st);const out=[];
  for(const m of ms){E.resetNodes();E.setLimit(3e6);const v=-E.nega(E.apply(st,m),depth-1,-1e6,1e6,1);out.push([v,desc(st,m),E.nodes()])}
  out.sort((a,b)=>b[0]-a[0]);console.log(`== ${label} (depth ${depth}, ${ms.length} moves)`);
  for(const [v,d,n] of out.slice(0,10))console.log(v.toFixed(2).padStart(8),d,n);console.log('  worst:',out.slice(-3).map(x=>x[0].toFixed(1)+' '+x[1]).join(' | '));
  return out;
}
const D=+process.argv[2]||4;
let st=E.initial();
scan(st,D,'先手の初手');
const ms=E.legal(st);
const rook=ms.find(m=>E.sq(m.f)==='3-1'&&E.sq(m.to)==='2-13'&&m.p);
const take=ms.find(m=>E.sq(m.to)==='3-13'&&m.p);
scan(E.apply(st,rook),D,'1.飛→2-13成 への後手の応手');
scan(E.apply(st,take),D,'1.飛x角成 への後手の応手');
