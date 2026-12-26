/* Inverse experiments. Requests and stocks in ZJ, power TW, mass kg, area m².
   See science/INVERSE.md for the distinction between a cap and a sampled maximum. */
(function(root){
'use strict';
const U=.0315576;
const thermal=r=>r==='B1'||r==='hybrid'||r==='dump';
const beam=r=>r==='B2'||r==='redirect';
const ratio=(x,y)=> y>0 && Number.isFinite(x/y) ? x/y : null;
function ceiling(p){
  // Even as temperatures evolve, larger requests cannot change the device.
  const tw=thermal(p.route)?p.flowCap*4000*p.delta/1e12:beam(p.route)?p.emitter:0;
  const cap=tw*p.years*U;
  if(!Number.isFinite(cap)||cap<0||!(p.years>0))throw RangeError('Invalid duration or supply cap');
  return cap;
}
function sourceLimit(p,f,lunar){
  if(p.route==='A'||p.route==='local')return 'solar';
  if(lunar&&p.route==='dump')return 'route';
  if(!lunar&&p.route==='redirect')return 'route';
  if(f.problem==='temperature')return 'temperature';
  if(f.problem==='efficiency')return 'efficiency';
  if(beam(p.route)){
    if(lunar&&!p.aperture)return 'aperture';
    if(!p.trans&&p.route==='B2')return 'link';
    if(lunar&&f.beam>0&&!(f.ocean+f.ambient>0))return 'temperature';
    return 'emitter';
  }
  if(f.problem==='pump'||f.gross>0&&f.pump>=f.gross)return 'pump';
  if(f.q>0&&(!f.exit||lunar&&!f.ocean))return 'link';
  return 'flow';
}
function moon(Lab,p){
  p.age=100;
  const capQ=ceiling(p), u=p.years*U;
  let samples=0;
  const run=q=>{samples++;return Lab.batch({...p,q});};
  const zero=run(0), top=run(capQ), f=top.device;
  const maximum=top.work, possible=maximum>=1;
  const quality=Lab.assess({...p,energy:1}).work;
  const needStored=ratio(1,quality);
  const needBus=needStored===null?null:ratio(needStored,p.chargeEff);
  const slope=ratio(top.received-zero.received,top.taken);
  // Relax capacity and inlet/flow ceilings only. Keep losses, temperatures
  // and the non-ocean baseline fixed. Redirect never gets credited with Q.
  const unconstrainedQ=needBus===null||p.refuse?null:needBus<=zero.received?0:
    ratio(needBus-zero.received,slope);
  const targetStock=needStored===null?null:Lab.assess({...p,energy:needStored});
  const scale=unconstrainedQ===null?null:unconstrainedQ===0?0:ratio(unconstrainedQ,top.taken);
  let limit=sourceLimit(p,f,true);
  if(p.refuse)limit='refuse';
  else if(!quality||!p.chargeEff)limit='storage';
  else if(top.received*p.chargeEff>=p.capacity && p.capacity<=p.chargeMax*u*p.chargeEff)limit='capacity';
  else if(top.received>=p.chargeMax*u)limit='charge';
  // The static bus is affine up to the supply cap. Storage only clips it.
  // Only this frozen-cohort objective admits a global threshold bisection.
  let requestQ=capQ, b=top;
  if(possible){
    if(zero.work>=1){requestQ=0;b=zero;}
    else{
      let lo=0;
      for(let i=0;i<56;i++){
        const mid=(lo+requestQ)/2, trial=run(mid);
        if(trial.work>=1){requestQ=mid;b=trial;}else lo=mid;
      }
    }
  }
  const details={target:1,age:100,capQ,requestQ,actualQ:b.taken,bound:true,samples,
    unconstrainedQ,needStored,needChargeTW:needBus===null?null:needBus/u,
    needMass:targetStock?.mass??null,needDischargeArea:targetStock?.radiator??null,
    unconstrainedTW:unconstrainedQ===null?null:unconstrainedQ/u,
    unconstrainedFlow:scale===null?null:scale*top.flow,
    unconstrainedRadiator:scale===null?null:scale*f.radiator,
    neededBusFraction:needBus===null?null:ratio(Math.max(0,needBus-zero.received),top.taken),
    solarOrAmbientBaseline:zero.work,stored:b.stored,origin:b.origin,external:b.external,
    sourceArea:b.device.sourceArea,radiator:b.device.radiator,dischargeArea:b.annual.radiator,
    delivered:b.annual.delivered,absorbed:b.absorbed};
  return {possible,maximum,requiredQ:possible?b.taken:null,avgTW:b.avgTW,peakTW:b.peakTW,
    flow:b.flow,mass:b.mass,area:b.area,limit:possible?'none':limit,
    status:possible?'met':'bounded',achieved:b.work,years:p.years,neededGain:ratio(1,maximum),details};
}

function search(cap,run,constant){
  const cache=new Map();
  function sample(q){
    if(!cache.has(q))cache.set(q,run(q));
    return cache.get(q);
  }
  const grid=constant?[sample(0),sample(cap)]:Array.from({length:17},(_,i)=>sample(cap*i/16));
  const order=()=>Array.from(cache.values()).sort((a,b)=>a.q-b.q);
  // Refine detected interior maxima before deciding that no point passed.
  // A narrow unsampled island can still be missed.
  for(let i=1;i<grid.length-1;i++){
    let l=grid[i-1], m=grid[i], r=grid[i+1];
    if(m.y<=l.y||m.y<r.y)continue;
    for(let j=0;j<4;j++){
      const a=sample((l.q+m.q)/2), b=sample((m.q+r.q)/2);
      if(a.y>m.y&&a.y>=b.y){r=m;m=a;}
      else if(b.y>m.y){l=m;m=b;}
      else{l=a;r=b;}
    }
  }
  const rows=order(), first=rows.findIndex(r=>r.h<=0);
  let hit=first<0?null:rows[first];
  if(first>0){
    let lo=rows[first-1];
    // Local bracket only. A secant estimate is checked by the forward model.
    for(let i=0;i<28&&-hit.h>1e-9;i++){
      const span=hit.q-lo.q;
      const t=lo.h/(lo.h-hit.h);
      const x=i%4===3?.5:Math.min(1-1e-12,Math.max(1e-12,t+1e-13));
      const q=lo.q+span*x;
      if(q===lo.q||q===hit.q)break;
      const check=sample(q);
      if(check.h<=0)hit=check;else lo=check;
    }
  }
  const best=order().reduce((a,b)=>b.y>a.y?b:a);
  return {hit,best,zero:grid[0],atCap:grid[grid.length-1],samples:cache.size};
}
function earth(Lab,p){
  p.years=50;
  const capQ=ceiling(p);
  const bound=!capQ||p.route==='redirect';
  const {hit,best,zero,atCap,samples}=search(capQ,q=>{
    const rows=Lab.climate({...p,q},48,50,true), end=rows[rows.length-1];
    if(!Number.isFinite(end.h))throw RangeError('Nonfinite climate response');
    return {q,y:rows[0].h-end.h,h:end.h,end};
  },bound);
  const selected=hit||best, possible=!!hit, requestQ=selected.q;
  const config={...p,q:requestQ}, rows=Lab.climate(config,48,50);
  const end=rows[rows.length-1], gap=rows[0].h;
  let firstHit=gap<=0?0:null, stored=0, radiator=0, sourceArea=0;
  // Same completed-cohort convention for the storage equipment estimate.
  // Apply inlet power to each midpoint increment before summing.
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1], b=rows[i], dt=b.t-a.t;
    if(firstHit===null&&b.h<=0)firstHit=a.t+dt*a.h/(a.h-b.h);
    const bus=b.ocean-a.ocean+b.sun-a.sun+(b.ambient||0)-(a.ambient||0);
    if(!p.refuse)stored=Math.min(p.capacity,stored+p.chargeEff*Math.min(bus,p.chargeMax*U*dt));
    if(beam(p.route)&&requestQ>0){
      for(const s of [a.s,a.s+a.ds*dt/2]){
        const f=Lab.device(config,0,s);
        radiator=Math.max(radiator,f.radiator);
        sourceArea=Math.max(sourceArea,f.sourceArea);
      }
    }
  }
  const unit=Lab.assess({...p,energy:stored});
  const f=Lab.device({...p,q:capQ});
  let limit=sourceLimit(p,f,false);
  if(!possible&&capQ>0&&best.q<capQ&&['flow','emitter'].includes(limit))limit='feedback';
  // Initial conversion extrapolation with the zero-request trajectory fixed.
  // This scale cannot certify the coupled problem.
  const efficiency=ratio(f.earth,f.q);
  const unconstrainedQ=zero.h<=0?0:ratio(zero.h,efficiency);
  const details={target:gap,gap,firstHit,capQ,requestQ,actualQ:end.grossQ,
    bound,samples,bestRequestQ:best.q,unconstrainedQ,netRequiredTW:gap/(50*U),
    atCap:{reduction:atCap.y,remainingGap:atCap.h,avoided:atCap.end.avoided,
      exported:atCap.end.exported,radiation:atCap.end.radiation,actualQ:atCap.end.grossQ,
      peakTW:atCap.end.peakTW,flow:atCap.end.peakFlow},
    remainingGap:end.h,control:end.control,avoided:end.avoided,exported:end.exported,
    radiation:end.radiation,external:end.external,stored,sourceArea,radiator,dischargeArea:unit.radiator};
  return {possible,maximum:best.y,requiredQ:possible?end.grossQ:null,avgTW:end.grossQ/(50*U),
    peakTW:end.peakTW,flow:end.peakFlow,mass:unit.mass,area:radiator+unit.radiator,
    limit:possible?'none':limit,status:possible?'met':bound?'bounded':'sampled',
    achieved:gap-end.h,years:50,neededGain:ratio(gap,best.y),details};
}
function solve(Lab,input,goal){
  const p={...Lab.defaults,...input};
  if(goal==='moon')return moon(Lab,p);
  if(goal==='earth')return earth(Lab,p);
  throw RangeError('Unknown inverse goal');
}
root.Inverse=Object.freeze({solve});
if(typeof module!=='undefined'&&module.exports)module.exports=root.Inverse;
})(globalThis);
