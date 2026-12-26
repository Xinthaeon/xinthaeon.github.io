/* Earth–Moon experiment • 2.0.0. SI powers in TW, integral in ZJ, time in yr.
   All defaults are conditional examples. CJS and browser execute this same file. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const inv=node?require('./legacy/data/inventory.js'):root.Inventory;
const radiant=node?require('./radiant.js'):root.Radiant;
const storage=node?require('./storage.js'):root.StorageLab;
const transit=node?require('./events.js'):root.Transit;
const U=.0315576,W=inv.W,K=inv.K;
const defaults=Object.freeze({route:'B1',q:1,years:1,hot:300,cold:280,delta:3,factor:.45,head:3,pumpEff:.75,mix:.01,grid:.92,tx:.5,trans:.8,uptime:.5,catch:.25,relay:false,relayCatch:.65,relayCost:.1,relayTx:.6,receive:.5,ext:0,flowCap:5e9,shade:.001,solarEff:.25,kind:'chem',chargeEff:.8,chargeMax:10,capacity:2,loss:.002,sink:250,eff:.5,returnEff:.24,discharge:10,release:1,delay:.02,age:100,refuse:false,receiver:275,aperture:1,emitter:100,from:1991,to:2020,bg:1.12,lambda:1.2,gamma:.7});
function fixture({q=1,hot=300,cold=280,gross=.05,aux=.01,stored=.03}={}){
 if(!(cold>0&&hot>0&&gross>=aux&&aux>=0&&q>=0&&gross<=q*Math.max(0,1-cold/hot)+1e-14&&stored>=0&&stored<=gross-aux+1e-14))throw RangeError('Heat, work or storage outside bounds');
 return {deep:q-gross,earth:gross-aux,stored,space:gross-aux-stored};
}
const zero={q:0,gross:0,pump:0,deep:0,mix:0,external:0,earth:0,air:0,upper:0,lower:0,intercept:0,sun:0,ocean:0,ambient:0,space:0,diverted:0,flowHot:0,flowCold:0,eta:0,headLimit:0,beam:0,back:0,radiator:0,sourceArea:0,entropy:0,captured:0,geo:0,ideal:0,exit:0,wire:0,launched:0,atmosphere:0,relayHeat:0,problem:''};
function device(p,a=0,s=0,d=0){
 const f={...zero},H=p.hot+s,C=p.cold+d,desired=p.q/(p.years*U);
 if(p.route==='B2'||p.route==='redirect'){
  const redirect=p.route==='redirect',r=radiant.step({q:Math.min(desired,p.emitter),hot:H,receiver:p.receiver,sink:p.sink,aperture:p.aperture,aux:p.ext,redirect,trans:p.trans});
  return Object.assign(f,{beam:r.q,q:redirect?0:r.q,earth:r.earth,exit:r.earth,upper:redirect?0:-r.q,air:redirect?0:r.q-r.earth,ambient:redirect?r.work:0,ocean:redirect?0:r.work,space:r.space,diverted:r.diverted,back:r.back,radiator:r.area,sourceArea:r.sourceArea,entropy:r.entropy,captured:r.captured,geo:r.geo,ideal:r.ideal,problem:!r.valid?'temperature':!r.work?'link':desired>p.emitter?'emitter':''});
 }
 if(['hybrid','A','local'].includes(p.route)){
  const solar=1361/4*W*p.shade;
  f.sun=solar*p.solarEff;
  if(p.route==='local')f.diverted=solar;else f.intercept=solar;
  f.space=solar-f.sun;
 }
 if(['A','local'].includes(p.route))return f;
 const span=H-C-2*p.delta;
 if(span<=0||H<=p.delta||p.delta<=0||!p.factor||!p.pumpEff){f.problem=!p.pumpEff?'pump':!p.factor?'efficiency':'temperature';return f}
 const eta=p.factor*span/(H-p.delta);
 const m=1e12/(4000*p.delta),b=(2-eta)*9.81*p.head/(p.pumpEff*4000*p.delta);
 const flowLimit=p.flowCap/m,powerLimit=b>eta?p.ext/(b-eta):Infinity;
 const q=Math.min(desired,flowLimit,powerLimit);
 const gross=q*eta,pump=q*b,external=Math.max(0,pump-gross),net=Math.max(0,gross-pump);
 const wire=net*p.grid,launched=wire*p.tx*p.uptime,exit=launched*p.trans;
 const relayHeat=p.relay&&p.route!=='dump'?exit*p.relayCatch*p.relayCost:0;
 const ocean=p.route==='dump'?0:exit*p.catch*p.receive*(p.relay?p.relayCatch*(1-p.relayCost)*p.relayTx:1);
 const flowHot=q*m,flowCold=flowHot*(1-eta);
 const mix=p.mix*flowCold*4000*span/1e12;
 const problem=desired>powerLimit&&powerLimit<=flowLimit?'pump':desired>flowLimit?'flow':desired&&b>=eta?'pump':desired&&(!exit||(!ocean&&p.route!=='dump'))?'link':'';
 return Object.assign(f,{q,gross,pump,deep:q-gross,mix,external,earth:exit-external,
  upper:-q-mix+pump/(2-eta),lower:q-gross+mix+pump*(1-eta)/(2-eta),air:net-exit,exit,wire,launched,atmosphere:launched-exit,relayHeat,
  ocean,space:f.space+exit-ocean,flowHot,flowCold,eta,headLimit:eta*4000*p.delta*p.pumpEff/((2-eta)*9.81),
  entropy:1e12*((q-gross)/C-q/H),problem});
}
function batch(input){
 const p={...defaults,...input},f=device(p),u=U*p.years,taken=f.q*u,earth=f.earth*u;
 const bus=f.ocean+f.sun+f.ambient,received=bus*u;
 const stored=p.refuse?0:Math.min(p.capacity,p.chargeEff*Math.min(bus,p.chargeMax)*u);
 const at=age=>storage.assess({...p,energy:stored,age});
 const annual=at(p.age);
 const part=v=>bus?stored*v/bus:0;
 return {device:f,requested:p.q,taken,earth,left:taken-earth,received,stored,work:annual.work,absorbed:annual.absorbed,days:annual.days,
 mass:annual.mass,area:annual.radiator+f.radiator,avgTW:f.q,peakTW:f.q,flow:f.flowHot+f.flowCold,annual,
 origin:{ocean:part(f.ocean),sun:part(f.sun),ambient:part(f.ambient)},periods:[14.765/365.25,1,10,100].map(at),
 lost:f.space*u+received-stored,external:f.external*u,shortwave:.7*f.intercept*u,
 problem:p.refuse?'refuse':f.problem||(!stored&&received?'storage':stored+1e-14<received*p.chargeEff?'capacity':'')};
}
// Paired climate. Sample time never controls integration or alters a stored run.
function climate(input,n=48,horizon=120,slim=false){
 const p={...defaults,...input},gap=inv.summary(p.from,p.to).gap,dt=1/n,rows=[];
 if(!Number.isInteger(n)||n<12||!Number.isInteger(p.years)||p.years<1||horizon*n>500000)throw RangeError('Annual resolution or duration');
 let a=0,s=0,d=0,A=0,S=0,D=0,exported=0,radiation=0,grossQ=0,ocean=0,sun=0,ambient=0,peakTW=0,peakFlow=0,external=0,space=0,diverted=0,intercept=0;
 function rate(a,s,d,f){
  const sw=.7*f.intercept/W;
  const net=p.bg-p.lambda*a-sw,airSea=.85+4*(a-s)-.7*sw,deep=.55+p.gamma*(s-d);
  return {a:(net-airSea+f.air/W)*2,s:(airSea-deep+f.upper/W)/8,d:(deep+f.lower/W)/100,net,airSea,deep};
 }
 for(let i=0;i<=horizon*n;i++){
  const t=i/n,active=t<p.years,f=active?device(p,a,s,d):zero;
  const v=rate(a,s,d,f),c=rate(A,S,D,zero);
  if(!slim||i%n===0){
   const delta=K*(.5*a+8*s+100*d),control=gap+K*(.5*A+8*S+100*D);
   rows.push({t,a,s,d,h:gap+delta,control,delta,avoided:control-(gap+delta),exported,radiation,grossQ,ocean,sun,ambient,peakTW,peakFlow,
    external,space,diverted,intercept,net:v.net-f.earth/W,toa:v.net,q:v.airSea,j:v.deep,da:v.a,ds:v.s,dd:v.d,active:f.earth});
  }
  if(i===horizon*n)break;
  const ah=a+v.a*dt/2,sh=s+v.s*dt/2,dh=d+v.d*dt/2;
  const g=active?device(p,ah,sh,dh):zero;
  const b=rate(ah,sh,dh,g),r=rate(A+c.a*dt/2,S+c.s*dt/2,D+c.d*dt/2,zero);
  a+=dt*b.a;s+=dt*b.s;d+=dt*b.d;A+=dt*r.a;S+=dt*r.s;D+=dt*r.d;
  exported+=g.earth*dt*U;radiation+=(b.net-r.net)*dt*K;
  grossQ+=g.q*dt*U;ocean+=g.ocean*dt*U;sun+=g.sun*dt*U;ambient+=g.ambient*dt*U;
  peakTW=Math.max(peakTW,f.q,g.q);peakFlow=Math.max(peakFlow,f.flowHot+f.flowCold,g.flowHot+g.flowCold);
  external+=g.external*dt*U;space+=g.space*dt*U;diverted+=g.diverted*dt*U;intercept+=g.intercept*dt*U;
 }
 return rows;
}
// Constant-power transfer experiment. Sources have dedicated proportional quotas.
// Drawn energy is heat; only its recoverable work can be sent back.
function chain(input,n=48){
 const p={...defaults,...input},b=batch(p),f=b.device,bus=f.ocean+f.sun+f.ambient;
 const drawStart=p.years+p.delay+p.age, drawEnd=drawStart+p.release,end=drawEnd+p.delay;
 const times=Array.from({length:Math.floor(n*end)+1},(_,i)=>i/n);
 for(const t of [p.delay,p.years,p.years+p.delay,drawStart,drawEnd,end])if(!times.includes(t))times.push(t);
 times.sort((a,b)=>a-b);
 const quality=storage.assess({...p,energy:1,age:p.age}),eta=quality.remaining?quality.work/quality.remaining:0;
 const rows=times.map(t=>({t}));
 for(const key of ['ocean','sun','ambient']){
  const rate=f[key]*U,frac=bus?f[key]/bus:0;
  const trace=transit.trace({feeds:rate?[{start:0,end:p.years,rate}]:[],delay:p.delay,returnDelay:p.delay,capacity:p.capacity*frac,
   chargeMax:p.chargeMax*U*frac,chargeEff:p.chargeEff,loss:p.loss,drawStart,drawEnd,drawMax:p.discharge*U*frac,
   returnEff:eta*p.returnEff,refuse:p.refuse},times);
  for(let i=0;i<rows.length;i++){
   rows[i][key]=trace[i];
   for(const k of ['sent','flight','arrived','stored','leak','rejected','drawn','returnFlight','absorbed','waste','charged'])
    rows[i][k]=(rows[i][k]||0)+trace[i][k];
  }
 }
 return rows;
}
// A separate paired experiment. B1 always finishes collecting before return.
// Linear superposition applies to the three boxes only after the collector stops.
function loop(input,n=48){
 const p={...defaults,...input};
 if(p.route!=='B1')return null;
 const filled=p.years+p.delay,open=filled+p.age,close=open+p.release,arrival=open+p.delay;
 const horizon=Math.max(120,Math.ceil(close+p.delay));
 const track=climate(p,n,horizon),feeds=[];
 for(let i=1;i<=p.years*n;i++){
  const a=track[i-1],b=track[i];
  feeds.push({start:a.t,end:b.t,rate:(b.ocean-a.ocean)/(b.t-a.t)});
 }
 const cfg={feeds,delay:p.delay,returnDelay:p.delay,capacity:p.capacity,chargeMax:p.chargeMax*U,
  chargeEff:p.chargeEff,loss:p.loss,drawStart:open,drawEnd:close,drawMax:p.discharge*U,refuse:p.refuse};
 const [ready,held]=transit.trace(cfg,[filled,open]);
 // For rock assume thermal equilibration of equal initial modules at opening.
 const age=p.loss&&held.stored?Math.max(0,Math.log(held.charged/held.stored)/p.loss):p.age;
 const quality=storage.assess({...p,energy:1,age}),eta=quality.remaining?quality.work/quality.remaining:0;
 const [end]=transit.trace({...cfg,returnEff:eta*p.returnEff},[horizon]);
 const duration=cfg.drawMax?Math.min(p.release,end.drawn/cfg.drawMax):0;
 let a=0,s=0,d=0,rad=0;
 function run(dt,heat){
  if(!(dt>0))return;
  const count=Math.max(heat? n:1,Math.ceil(dt*n)),step=dt/count,influx=heat/(dt*K);
  function rate(x,y,z){
   const q=4*(x-y),j=p.gamma*(y-z);
   return [(influx-p.lambda*x-q)*2,(q-j)/8,j/100];
  }
  for(let i=0;i<count;i++){
   const v=rate(a,s,d),mid=a+step*.5*v[0],m=rate(mid,s+step*.5*v[1],d+step*.5*v[2]);
   a+=step*m[0];s+=step*m[1];d+=step*m[2];rad-=step*K*p.lambda*mid;
  }
 }
 run(duration,end.absorbed);run(horizon-arrival-duration,0);
 const extra=K*(.5*a+8*s+100*d),last=track.at(-1);
 return {horizon,filled,open,arrival,duration,afterCharge:ready.stored,afterHold:held.stored,
   extractable:held.stored*eta,localWork:end.drawn*eta,absorbed:end.absorbed,addedRadiation:rad,
   extra,localGap:last.h,returnGap:last.h+extra,closure:extra-rad-end.absorbed,ledger:end};
}
const api=Object.freeze({defaults,fixture,device,climate,batch,chain,loop,assess:storage.assess,inv,U,W,K});
root.Lab=api;if(node)module.exports=api;
})(globalThis);
