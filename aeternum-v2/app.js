'use strict';
const embedded=window!==window.top,query=new URLSearchParams(location.search);
let lang=query.get('lang')==='en'?'en':'zh',goal='forward',tab='ledger',p={...Lab.defaults},pin=null,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene=twinScene($('scene')),ns='aeternum-v2.0',tabs=['ledger','climate','storage','compare','basis'];
const text={
 subtitle:['地月能量循环系统','Earth–Moon Energy Circulation'],labTitle:['实验控制','Experiment'],pathLabel:['能量路径','Energy route'],
 forward:['取出 1 ZJ','Extract 1 ZJ'],moonGoal:['百年可用 1 ZJ','1 ZJ in 100 yr'],earthGoal:['50 年消差','50-year target'],
 ledger:['能量账','Ledger'],climate:['气候响应','Climate'],storage:['储能','Storage'],compare:['路径对比','Compare'],basis:['依据','Evidence'],
 save:['保存','Save'],restore:['读取','Restore'],loadLabel:['导入 JSON','Open JSON'],reset:['重置','Reset'],hold:['月面静置时长','Lunar holding time'],terra:['地球  ·  EARTH','EARTH'],luna:['月球  ·  MOON','MOON'],
 disclaimer:['理想化研究实验。地月全链路尚无工程估计。月面长期储存、散热与回送均未证实。','Research scenario. No full-chain engineering estimate. Long-term storage, heat rejection and return remain unverified.']};
const fields={
 q:['取热请求','Intake request',0,20,.01,'ZJ'],years:['采集时长','Collection',1,100,1,'yr'],hot:['暖水温度','Warm water',275,325,.5,'K'],cold:['深水温度','Deep water',270,315,.5,'K'],
 head:['双支路净扬程','Net pump head',0,100,.1,'m'],factor:['热机相对效率','Carnot fraction',0,1,.01,'%'],delta:['两端换热温差','Exchanger drop',1,8,.25,'K'],pumpEff:['泵效率','Pump efficiency',0,1,.01,'%'],mix:['取排水交换比例','Remix fraction',0,.1,.001,'%'],
 flowCap:['单路流量上限','Per-stream cap',0,2e10,5e7,'10⁹ kg/s'],ext:['辅助外供上限','External cap',0,5,.01,'TW'],grid:['输电效率','Wiring',0,1,.01,'%'],tx:['电 → 发射','Launch conversion',0,1,.01,'%'],trans:['大气透过率','Atmospheric passage',0,1,.01,'%'],uptime:['可用率','Availability',0,1,.01,'%'],catch:['接收几何截获率','Geometric capture',0,1,.01,'%'],receive:['接收转电效率','Receiver conversion',0,1,.01,'%'],
 relayCatch:['中继截获','Relay capture',0,1,.01,'%'],relayCost:['中继耗用','Relay load',0,1,.01,'%'],relayTx:['中继再发射','Retransmission',0,1,.01,'%'],
 emitter:['发射上限','Emission cap',0,3000,1,'TW'],receiver:['月面热端','Receiver temperature',251,300,.5,'K'],aperture:['月盘覆盖率','Lunar disc coverage',0,1,.01,'%'],
 shade:['截获份额','Solar fraction',0,.01,.00001,'%'],solarEff:['太阳能转功','Solar efficiency',0,1,.01,'%'],
 chargeEff:['入库效率','Charge efficiency',0,1,.01,'%'],chargeMax:['接收功率上限','Charge input cap',0,500,.1,'TW'],capacity:['库存上限','Storage cap',0,20,.01,'ZJ'],
 loss:['年损耗系数','Decay per year',0,.1,.0001,'%'],sink:['冷源温度','Sink',180,320,1,'K'],eff:['放电相对效率','Exergy recovery',0,1,.01,'%'],returnEff:['回地吸收比例','Return absorption',0,1,.01,'%'],discharge:['放热功率上限','Thermal discharge',0,500,.1,'TW'],release:['放电窗口','Release window',.1,10,.1,'yr'],delay:['单程交付延迟','One-way delay',0,2,.001,'yr'],
 from:['参考期开始','First year',1971,2025,1,''],to:['参考期结束','Last year',1971,2025,1,''],bg:['背景失衡','Background',-2,3,.01,'W/m²'],lambda:['恢复反馈 λ','Restoring λ',.4,2.5,.01,'W/m²/K'],gamma:['深海交换 γ','Deep coupling γ',.1,2,.01,'W/m²/K'],age:['静置','Hold',0,200,.25,'yr']};
function valid(raw){
 const obj={...Lab.defaults};
 for(const k in obj){
  const x=raw?.[k];if(typeof x!==typeof obj[k])throw Error(k);
  if(typeof x==='number'){
   const def=fields[k];if(!def||!Number.isFinite(x)||x<def[2]||x>def[3])throw Error(k);
   const position=(x-def[2])/def[4];if(Math.abs(position-Math.round(position))>1e-7)throw Error(k);
  }
  obj[k]=x;
 }
 if(!Object.hasOwn(routes,obj.route)||!['chem','rock'].includes(obj.kind)||obj.from>obj.to)throw Error('route');
 return obj;
}
function resume(state){
 const next=valid(state.parameters),baseline=state.pin==null?null:valid(state.pin);
 p=next;pin=baseline;goal=['moon','earth'].includes(state.goal)?state.goal:'forward';
 tab=tabs.includes(state.tab)?state.tab:'ledger';
}
try{const s=JSON.parse(sessionStorage.getItem(ns));if(s)resume(s)}catch{}
const state=()=>({version:'2.0.0',parameters:p,pin,goal,tab});
function remember(){try{sessionStorage.setItem(ns,JSON.stringify(state()))}catch{}}
function fill(el){el.style.setProperty('--percent',100*(el.value-el.min)/(el.max-el.min)+'%')}
function val(k){const unit=fields[k][5];return num(p[k]*(unit==='%'?100:k==='flowCap'?1e-9:1),4)+' '+unit}
const inputs=keys=>keys.split(' ').filter(Boolean).map(k=>{
 const [z,e,lo,hi,step]=fields[k];
 let name=L(z,e);
 if(k==='q'&&p.route==='redirect')name=L('改道原红外','Rerouted IR');
 if(k==='shade'&&p.route==='local')name=L('等效本地受光份额','Equivalent local sun');
 return '<label class="control"><span class="flex"><span>'+name+'</span><output id="v_'+k+'">'+val(k)+'</output></span><input id="p_'+k+'" type="range" data-param="'+k+'" min="'+lo+'" max="'+hi+'" step="'+step+'" value="'+p[k]+'"></label>';
}).join('');
function controls(){
 const expanded=[...$('controls').querySelectorAll('details[open]')].map(x=>x.id);
 const block=(id,z,e,html)=>'<details id="'+id+'" '+(expanded.includes(id)?'open':'')+'><summary>'+L(z,e)+'</summary>'+html+'</details>';
 const chk=(k,z,e)=>'<label class="control"><span class="flex">'+L(z,e)+'<input id="p_'+k+'" data-param="'+k+'" type="checkbox" '+(p[k]?'checked':'')+'></span></label>';
 const th=['B1','dump','hybrid'].includes(p.route),solar=['A','local','hybrid'].includes(p.route),ir=['B2','redirect'].includes(p.route);
 $('route').innerHTML=Object.keys(routes).map(k=>'<option value="'+k+'">'+L(...routes[k])+'</option>').join('');$('route').value=p.route;
 $('controls').innerHTML=inputs((th||ir?'q ':'')+'years')+
 '<label class="control">'+L('月面介质','Storage medium')+'<select id="kind"><option value="chem">'+L('可逆热化学','Reversible reaction')+'</option><option value="rock">'+L('月壤显热','Regolith heat')+'</option></select></label>'+
 (th?inputs('head')+(p.route!=='dump'?chk('relay','启用轨道中继','Use orbital relay'):''):'')+
 (ir?inputs('emitter receiver aperture')+note(L('新开辐射通道尚未验证。原有出射改道的新增冷却为零。','New emission modes unverified. Redirecting existing IR adds no cooling.')):'')+
 (solar?inputs('shade solarEff'):'')+
 (th?block('water','海洋与热机','Ocean & engine',inputs('hot cold factor delta pumpEff mix flowCap ext')):'')+
 (th?block('link','传输链路','Transmission',inputs('grid tx trans uptime'+(p.route==='dump'?'':' catch receive'))+(p.relay&&p.route!=='dump'?inputs('relayCatch relayCost relayTx'):'')+note(L('每段可降到零。尚无全链路工程估计。','Each stage can be shut off. No full-chain estimate.'))):ir?block('link','热源与大气','Source & atmosphere',inputs('hot'+(p.route==='B2'?' trans':''))):'')+
 block('store','月面储能与寿命','Storage & lifetime',chk('refuse','月球拒收','Refuse receipt')+inputs('chargeEff chargeMax capacity loss sink'))+
 block('release','放电与回送','Release & return',inputs('eff discharge release returnEff delay')+note(L('延迟含排队与周转，为独立时间参数。','Delay includes handling and scheduling, independent of step size.')))+
 block('climateControls','气候与参考期','Climate & baseline',inputs('from to bg lambda gamma')+'<p id="ref"></p>')+
 (!solar?block('solar','太阳对照参数','Solar comparator',inputs('shade solarEff')+note(L('仅对路径对比表中的采光情景生效。','Affects only solar routes in the comparison.'))):'');
 $('kind').value=p.kind;$('kind').onchange=()=>{p.kind=$('kind').value;refresh()};
 for(const el of $('controls').querySelectorAll('[data-param]')){
  if(el.type==='range')fill(el);
  el.oninput=()=>{
   const k=el.dataset.param;
   p[k]=el.type==='range'?Number(el.value):el.checked;
   if(k==='relay'){controls();refresh();return}
   if(p.from>p.to){const other=k==='from'?'to':'from';p[other]=p[k];$('p_'+other).value=p[k];fill($('p_'+other));$('v_'+other).textContent=val(other)}
   if(el.type==='range'){fill(el);$('v_'+k).textContent=val(k)}
   refresh();
  }
 }
}
function translate(){
 document.documentElement.lang=L('zh-CN','en');document.title='AETERNUM · '+L(...text.subtitle);
 for(const id in text)$(id).textContent=L(...text[id]);
 $('lang').textContent=L('EN','中');$('legacy').href='legacy/index.html?lang='+lang;
 $('full').title=L('全屏 / 退出','Toggle fullscreen');$('full').setAttribute('aria-label',$('full').title);
 $('scene').setAttribute('aria-label',L('地月能量流。拖动地球旋转，滚轮缩放，双击复位。','Earth–Moon paths. Drag Earth, scroll to zoom, double click to reset.'));
 $('return').hidden=!embedded;$('return').textContent=L('← 返回行星探测','← Back to Exploration');
 $('return').href='../'+(lang==='zh'?'zh/':'')+'exploration.html';$('return').target='_top';
 controls();refresh();
}
let ans=null;
function refresh(){
 remember();
 const b=Lab.batch(p),f=b.device,solar=p.route==='A'||p.route==='local',u=Lab.U*p.years;
 const update=(id,x)=>$(id).textContent=x;
 $('timeline').value=p.age;fill($('timeline'));
 update('age',num(p.age,2)+L(' 年',' yr'));update('pause',paused?L('动态','Motion'):L('静止','Still'));
 update('freeze',pin?L('清除对照','Unpin'):L('固定对照','Pin run'));
 $('freeze').setAttribute('aria-pressed',!!pin);
 update('kicker',L('永恒计划  /  恒温批次实验','AETERNUM  /  Fixed-temperature cohort'));
 update('question',goal==='moon'?L('百年后，月球能交付 1 ZJ 的功吗？','Can the Moon supply 1 ZJ of work after a century?'):goal==='earth'?L('50 年内能否消除地球储热差？','Can Earth close its heat gap in 50 years?'):solar?L('来自阳光的能量，能留下多少？','How much solar energy can be kept?'):p.route==='redirect'?L('改道已有红外，地球会多散热吗？','Does redirecting outgoing radiation cool Earth?'):L('从海洋取出 '+num(p.q)+' ZJ，百年后还剩多少可用功？','How much work survives '+num(p.age)+' years after extracting '+num(p.q)+' ZJ?').replace('百年后',p.age===100?'百年后':num(p.age)+' 年后'));
 for(const [i,t] of [L('海洋取热','Ocean intake'),L('地球主动净外输','Net Earth export'),L('月球存下','Stored on Moon'),L('静置后可取功','Recoverable work')].entries())update('l'+i,t);
 for(const k of ['taken','earth','stored','work']){$(k).innerHTML=energy(b[k]).replace(' ',' <small>')+'</small>';$(k).title=num(b[k],11)+' ZJ'}
 update('transitTitle',L('月面收到','Lunar bus'));update('arrived',energy(b.received));
 $('key').innerHTML=[[L('海热','Ocean'),'#6fceff'],[L('阳光','Sun'),'#ffd498'],[L('损失','Loss'),'#a2b1c4'],[L('回用','Return'),'#c1fbfe']].map(([k,c])=>'<span><i style="--c:'+c+'"></i>'+k+'</span>').join('');
 if(p.route==='redirect')$('key').innerHTML='<span><i style="--c:#f4ae91"></i>'+L('原有红外','Existing IR')+'</span>'+$('key').innerHTML.split('</span>').slice(2).join('</span>');
 if(b.external)$('key').innerHTML+='<span><i style="--c:#c7afff"></i>'+L('外供','Auxiliary')+'</span>';
 scene.update({ocean:f.ocean*u,ambient:f.ambient*u,sun:f.sun*u,loss:b.lost,back:b.absorbed,stored:b.annual.remaining,external:b.external,t:p.age});
 scene.pause(paused);
 const own=Lab.climate(p,48,1,true).at(-1);
 const income=solar?L('地球少吸收短波 ','Avoided sunlight ')+energy(b.shortwave):p.route==='redirect'?L('原有出射改道，无新增冷却','Existing emission redirected. No additional cooling.'):L('仍留在地球 ','Retained on Earth ')+energy(b.left);
 $('line').innerHTML='<b>'+income+'</b>　·　'+L('耦合首年较无设备组','First year vs control ')+(Math.abs(own.avoided)<1e-13?L('无变化','unchanged'):L(own.avoided<0?'多存 ':'少存 ',own.avoided<0?'higher by ':'lower by ')+energy(Math.abs(own.avoided)))+(b.problem?'　<span class="warn">'+L(...(reason[b.problem]||reason.route))+'</span>':'');
 $('readout').innerHTML=[[L('剩余储能','Remaining'),b.annual.remaining],[L('月面用功','Local work'),b.annual.delivered],[L('或回地吸收','Or absorbed on Earth'),b.absorbed]].map(([s,v])=>'<span>'+s+' <b>'+energy(v)+'</b></span>').join('');
 const summary=Lab.inv.summary(p.from,p.to);
 update('ref',L('2025 相对参考期 ','2025 vs reference ')+energy(summary.gap)+L('，50 年净外流 ','. Net out over 50 yr ')+num(summary.gap/50/Lab.U)+' TW');
 $('frozen').innerHTML='';
 if(pin){
  const r=Lab.batch(pin);$('frozen').innerHTML=L('固定对照 · ','Pinned · ')+L(...routes[pin.route])+' / '+pin.age+' yr'+pair(L('净外输 / 月球入库 / 可取功','Export / stored / work'),[r.earth,r.stored,r.work].map(energy).join(' · '));
 }
 for(const id of ['forward','moonGoal','earthGoal'])$(id).setAttribute('aria-pressed',id===(goal==='forward'?goal:goal+'Goal'));
 $('inverse').hidden=goal==='forward';ans=goal==='forward'?null:Inverse.solve(Lab,p,goal);
 $('inverse').innerHTML=ans?inversePanel(ans):'';
 for(const k of tabs)$(k).setAttribute('aria-pressed',k===tab);
 if(tab==='climate')climatePanel();
 else $('report').innerHTML=({ledger,storage:storagePanel,compare:comparePanel,basis})[tab](b);
}
let timer;
function toast(x){$('toast').textContent=x;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2200)}
$('timeline').oninput=()=>{p.age=+$('timeline').value;refresh()};
$('route').onchange=()=>{p.route=$('route').value;controls();refresh()};
$('reset').onclick=()=>{goal='forward';tab='ledger';pin=null;p={...Lab.defaults};scene.reset();translate()};
$('lang').onclick=()=>{lang=L('en','zh');translate()};
$('pause').onclick=()=>{paused=!paused;refresh()};
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast(L('浏览器不支持全屏','Fullscreen unavailable'))}};
$('freeze').onclick=()=>{pin=pin?null:{...p};refresh()};
for(const id of tabs)$(id).onclick=()=>{tab=id;refresh()};
$('forward').onclick=()=>{goal='forward';p.q=1;controls();refresh()};
$('moonGoal').onclick=()=>{goal='moon';p.age=100;refresh();$('inverse').scrollIntoView({block:'nearest'})};
$('earthGoal').onclick=()=>{goal='earth';refresh();$('inverse').scrollIntoView({block:'nearest'})};
$('save').onclick=()=>{try{localStorage.setItem(ns,JSON.stringify(state()));toast(L('已保存到当前浏览器','Saved locally'))}catch{toast(L('请改用 JSON','Use JSON instead'))}};
$('restore').onclick=()=>{try{resume(JSON.parse(localStorage.getItem(ns)));translate();toast(L('已读取','Restored'))}catch{toast(L('没有已保存的实验','No saved run'))}};
$('file').onchange=async()=>{
 try{const file=$('file').files[0];if(!file||file.size>85000000)throw Error();const data=JSON.parse(await file.text());if(data.version!=='2.0.0')throw Error();resume(data);translate();toast(L('已重新计算','Recomputed'))}catch{toast(L('无效的 V2 文件','Invalid V2 file'))}
 $('file').value='';
};
function download(ext){
 const batch=Lab.batch(p),yr=Lab.climate(p,48,120,true),series=Lab.chain(p),frozen=pin?Lab.batch(pin):null,cycle=Lab.loop(p);
 let data;
 if(ext==='json')data=JSON.stringify({...state(),units:{energy:'ZJ',device:'TW',temperature:'K',time:'year',area:'m2',mass:'kg'},batch,frozen,inverse:ans,annualClimate:yr,transfer:series,cycle});
 else{
   const titles=['section','variable','time_yr','value','unit'],lines=[titles.join(',')];
   const row=(s,k,t,v,u)=>lines.push([s,k,t,v,u].join(','));
   for(const [id,obj] of [['active',batch],['pinned',frozen]])if(obj)for(const k of ['requested','taken','earth','left','stored','received','work','absorbed','external','lost'])row(id,k,id==='active'?p.age:pin.age,obj[k],'ZJ');
   for(const [k,v] of Object.entries(p))row('parameters',k,'',v,'model');
   if(cycle)for(const k of ['afterCharge','afterHold','extractable','localWork','absorbed','addedRadiation','extra','localGap','returnGap','closure'])row('B1cycle',k,k==='afterCharge'?cycle.filled:['afterHold','extractable'].includes(k)?cycle.open:cycle.horizon,cycle[k],'ZJ');
   for(const r of yr)for(const k of ['a','s','d','h','control','avoided','delta','exported','radiation','grossQ','net'])row('climate',k,r.t,r[k],k==='net'?'W/m2':k.length===1&&k!=='h'?'K':'ZJ');
   for(const r of series)for(const k of ['sent','flight','arrived','stored','leak','rejected','drawn','returnFlight','absorbed','waste'])row('events',k,r.t,r[k],'ZJ');
   if(ans)for(const [k,v] of Object.entries(ans))if(typeof v==='number')row(goal,k,ans.years,v,'model');
   data='\uFEFF'+lines.join('\r\n');
 }
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));a.download='AETERNUM_V2_'+p.route+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
for(const id of ['csv','json'])$(id).onclick=()=>download(id);
window.addEventListener('resize',()=>{if(tab==='climate')climatePanel()});
translate();
