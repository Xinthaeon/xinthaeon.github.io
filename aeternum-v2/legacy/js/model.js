/* AETERNUM V1 · global stock anomalies. All fluxes use Earth's surface area.
   No DOM, animation clock, random inputs or network. Equations in ../../05_Scientific_Validation. */
(function(root) {
'use strict';
const inv = typeof module !== 'undefined' && module.exports ? require('../data/inventory.js') : root.Inventory;
const {K,W}=inv, base=1361/4*.7, carnot=1-250/300;
const defaults={id:4,mode:'track',from:1991,to:2020,duration:50,solar:1361,albedo:.3,shade:0,olr:0,
  exportTW:0,store:.35,eff:.35,loss:.002,returnTW:0,delivery:.8,lambda:1.2,gamma:.7,offset:0,bg:1.12,cap:.04};
const variations=[null,{mode:'free'},{mode:'hold'},{duration:20},{},{duration:100},{mode:'feedback'},
  {mode:'stop',shade:.018,duration:25},{mode:'winter',shade:.006,exportTW:20,duration:40,returnTW:300,store:.8,eff:.55}];
const limits={duration:[1,200],solar:[1300,1420],albedo:[.2,.4],shade:[0,.08],olr:[-8,8],exportTW:[0,3000],
  store:[0,1],eff:[0,1],loss:[0,.1],returnTW:[0,3000],delivery:[0,1],lambda:[.4,2.5],gamma:[.1,2],offset:[-2,2],bg:[-3,4],cap:[0,.08]};
const modes=['manual','free','hold','track','feedback','stop','winter'];
function preset(id=4) {
  if (!Number.isInteger(id)||!variations[id]) throw RangeError('Scenario 1–8');
  return {...defaults,id,...variations[id]};
}
function simulate(params=preset(),n=48) {
  const p={...preset(params.id),...params};
  for (const [key,[lo,hi]] of Object.entries(limits)) {
    if(!Number.isFinite(p[key])||p[key]<lo||p[key]>hi) throw RangeError(key);
  }
  if (!modes.includes(p.mode)||!Number.isInteger(p.duration)||!Number.isInteger(n)||n<12||n>768) throw RangeError('mode, duration or steps/year');
  const summary=inv.summary(p.from,p.to), {target,gap}=summary, {duration,mode}=p;
  const dt=1/n,kdt=K*dt,horizon=Math.max(120,duration+40),required=-gap/(K*duration),S=p.solar/4;
  const auto=['hold','track','feedback'].includes(mode); if(auto&&p.shade>p.cap)throw RangeError('Shade floor exceeds automatic capacity');
  const rows=[], reduction=Math.exp(-p.loss*dt);
  let a=p.offset,s=a,d=-8.5*a/100,bankSun=0,bankHeat=0,cumToa=0,cumX=0,cumBack=0,cumSunBack=0,cumHeatBack=0;
  let cumCharge=0,cumLeak=0,cumWithdraw=0,cumReject=0,cumIntercept=0,saturation=0,hit=null,closest=Infinity,minGap=Infinity;
  const stock=(a,s,d)=>gap+K*(.5*a+8*s+100*d);
  for(let i=0;i<=horizon*n;i++){
    const t=i/n,h=stock(a,s,d),bank=bankSun+bankHeat;
    const winter=mode==='winter'&&t>=duration;
    const active=mode!=='free'&&!(mode==='stop'&&t>=duration)&&!winter;
    const x=active?p.exportTW/W:0;
    const request=(mode==='winter'?winter:active)?p.returnTW/W:0;
    const rem=bank*reduction, leak=(bank-rem)/kdt;
    const withdraw=Math.min(rem/kdt,request),back=withdraw*p.delivery;
    const sunFraction=bank>0?bankSun/bank:0;
    const floor=active?p.shade:0,cap=p.cap;
    const pre=base-p.bg+(active?p.olr:0)+(winter?3:0);
    function rates(a,s,d){
      const olr=pre+p.lambda*a;
      const z=mode==='feedback'?-4*stock(a,s,d)/(K*duration):mode==='track'&&t<duration?required:0;
      const desired=1-(z+olr+x-back)/(S*(1-p.albedo));
      const shade=auto?Math.min(cap,Math.max(floor,desired)):floor;
      const intercept=S*shade,incoming=S*(1-shade),reflected=incoming*p.albedo,asr=incoming*(1-p.albedo);
      const toa=asr-olr,net=toa-x+back;
      const q=.85+4*(a-s)+.7*(asr-base),j=.55+p.gamma*(s-d);
      const sunCharge=p.store*p.eff*intercept,heatCharge=p.store*Math.min(p.eff,carnot)*x;
      return {solar:S,shade,incoming,reflected,asr,olr,toa,net,q,j,x,intercept,charge:sunCharge+heatCharge,
        sunCharge,heatCharge,withdraw,back,leak,da:(toa+back-q)/.5,ds:(q-j-x)/8,dd:j/100,
        saturated:auto&&Math.abs(net-z)>1e-9?1:0,command:auto?z:net};
    }
    const f=rates(a,s,d);
    rows.push({t,h,a,s,d,bank,bankSun,bankHeat,...f,cumToa,cumX,cumBack,cumSunBack,cumHeatBack,
      cumCharge,cumWithdraw,cumLeak,cumReject,cumIntercept,saturation});
    if(hit===null) {
      if(Math.abs(h)<1e-8) hit=t;
      else if(i&&h*rows[i-1].h<0) hit=t-dt*h/(h-rows[i-1].h);
    }
    closest=Math.min(closest,Math.abs(h)); minGap=Math.min(minGap,h);
    if(i===horizon*n)break;
    const m=rates(a+.5*dt*f.da,s+.5*dt*f.ds,d+.5*dt*f.dd);
    a+=dt*m.da; s+=dt*m.ds; d+=dt*m.dd;
    const keep=Math.max(0,rem-kdt*withdraw);
    bankSun=keep*sunFraction+kdt*m.sunCharge;
    bankHeat=keep*(1-sunFraction)+kdt*m.heatCharge;
    cumToa+=kdt*m.toa; cumX+=kdt*x; cumBack+=kdt*back;
    cumSunBack+=kdt*back*sunFraction; cumHeatBack+=kdt*back*(1-sunFraction);
    cumCharge+=kdt*m.charge; cumWithdraw+=kdt*withdraw; cumLeak+=kdt*leak;
    cumReject+=kdt*(m.intercept+x-m.charge+withdraw-back+leak);
    cumIntercept+=kdt*m.intercept; saturation+=m.saturated*dt;
  }
  return {p,n,rows,gap,target,summary,required,horizon,hit,minGap,closest,saturation,deadline:rows[n*duration],end:rows.at(-1)};
}
root.Energy=Object.freeze({preset,simulate,limits,modes,K,W,base,carnot});
if(typeof module!=='undefined'&&module.exports) module.exports=root.Energy;
})(globalThis);
