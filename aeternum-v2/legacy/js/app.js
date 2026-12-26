'use strict';
let p=Energy.preset(), run=Energy.simulate(p), compare=null, compareKey='', pinName='', metric='h';
let camera='orbit',tab='reg',t=0,playing=false,chosen='4',dirty=false,spinning=true,paths=true;
const savedKey='aeternum.lab.v1', metricUnits={h:'ZJ',net:'W/m²',s:'K',d:'K',shade:'%',bank:'ZJ'};
let saved=[],globe,noticeTimer;
try{saved=JSON.parse(localStorage.getItem(savedKey)||'[]').filter(x=>x.p&&typeof x.name==='string')}catch{saved=[]}
try{globe=window.createGlobe($('globe'))}catch(e){
  console.warn(e.message);
  $('globe').replaceWith($('globe').cloneNode());
  globe=window.createFallback($('globe'));
}
function stars(){
 const c=$('stars'),w=c.width=c.clientWidth*2,h=c.height=c.clientHeight*2,ctx=c.getContext('2d');
 let seed=42;
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 for(let i=0;i<w*h/3600;i++){
  let x=rnd()*w,y=rnd()*h,r=.45+1.75*rnd()**9;
  ctx.globalAlpha=rnd()*.64+.12;ctx.fillStyle=rnd()<.9?'#c0ddff':'#f3d8b4';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
 }
}
function tip(s){
 $('toast').textContent=s;$('toast').hidden=false;clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>$('toast').hidden=true,3200);
}
function titleFor(id){return String(id).padStart(2,'0')+'  ·  '+names()[id-1]}
function savedRun(id){return saved[Number(id.slice(1))]}
function selectors(){
 const list=names().map((_,i)=>opt(i+1,titleFor(i+1))).join('')+saved.map((x,i)=>opt('u'+i,'◆ '+x.name)).join('');
 $('scenario').innerHTML=list;$('scenario').value=chosen;
 $('compare').innerHTML=opt('',L('添加对照','Compare'))+(compareKey==='pin'?opt('pin','◇ '+(pinName==='zero'?L('零收集','Zero collection'):pinName==='loaded'?L('载入对照','Loaded reference'):L('固定 ','Pinned ')+String(compare.p.id).padStart(2,'0')+' · '+compare.p.duration+L(' 年',' yr'))):'')+list;
 $('compare').value=compareKey;
 $('metric').innerHTML=Object.keys(metricUnits).map(k=>opt(k,tr(k==='bank'?'stock':k==='shade'?'shadeNow':k))).join('');
 $('metric').value=metric;
 document.querySelector('[for=scenario]').textContent=tr('experiment')+(dirty?L(' · 已修改',' · Modified'):'');
}
function updateTarget(){
 if(tab!=='reg')return;
 const r=run,y=tr('years'),u=' W/m²',auto=['hold','track','feedback'].includes(p.mode);
 $('v_req').textContent=fmt(r.required,3,true)+u;$('v_power').textContent=fmt(-r.required*Energy.W,1)+' TW';
 $('proxy').hidden=p.to<=2020;
 $('proxy').textContent=L('含代理或反推年，详见储库。','Includes proxy or inferred years. See History.');
 $('strategy').textContent={
  free:L('设备关闭。调整设备将进入手动模式。','Devices off. Editing a device selects manual mode.'),
  hold:L('将净通量调到零，保留初始储热差。','Target zero net flux, retaining the initial gap.'),
  track:L('按所需净通量调节，到期后转为维持。','Match the required flux, then hold the stock.'),
  feedback:L('调节量随剩余差额递减，持续运行。','Act on the residual gap without a deadline switch.'),
  manual:L('设备持续开启，期限仅用于比较。','Fixed settings. Duration is a comparison point.'),
  stop:L('到期关闭全部设备，观察反弹。','All devices switch off at the deadline.'),
  winter:L('到期撤帆并停止外输，额外长波 +3 W/m²，同时启用地外回送。','At the deadline, stop shading and export, add 3 W/m² outgoing LW and begin return.')
 }[p.mode];
 const warn=$('warn');warn.hidden=!auto||r.saturation<1e-5;
 warn.textContent=L('遮光受限，共 ','Shade saturated for ')+fmt(r.saturation,2)+' '+y+L('。请查看实际轨迹。','. Check actual trajectory.');
 const at=r.deadline;
 const need=at.net+at.shade*at.solar*(1-p.albedo);
 const keep=100*need/(at.solar*(1-p.albedo));
 $('performance').innerHTML=dyn(L('此刻剩余净需求','Remaining mean net'),'remaining')+
 pair(L('首次达标¹','First hit¹'),r.hit===null?L('期内未达','Not reached'):fmt(r.hit,2)+' '+y)+
 pair(L('到期储热差','Gap at deadline'),fmt(at.h,2,true)+' ZJ')+pair(L('最大下冲','Peak undershoot'),fmt(Math.max(0,-r.minGap),2)+' ZJ')+
 pair(L('到期瞬时维持遮光率','Shade to hold at switch'),fmt(keep,3)+' %')+
 hint(L('¹ 首次穿零或差额绝对值低于 10⁻⁸ ZJ，渐近接近也可能达到数值阈值。','¹ First crossing or absolute gap below 10⁻⁸ ZJ. Asymptotic approach can meet this tolerance.'))+hint(L('维持值按到期时其余通量不变反算。负值需增暖，后续仍需跟踪反馈。','Holding shade fixes other fluxes at the switch. Negative requires warming. Feedback continues to evolve.'));
 $('terms').innerHTML='<table><thead><tr><th>'+y+'</th><th>W/m²</th><th>'+L('净向外 TW','Net out TW')+'</th></tr></thead><tbody>'+
 [...new Set([20,50,100,p.duration])].sort((a,b)=>a-b).map(n=>'<tr><td>'+n+'</td><td>'+fmt(-r.gap/Energy.K/n,3)+'</td><td>'+fmt(r.gap/Energy.K/n*Energy.W,2)+'</td></tr>').join('')+'</tbody></table>';
}
function markDirty(){
 dirty=true;document.querySelector('[for=scenario]').textContent=tr('experiment')+L(' · 已修改',' · Modified');
}
function refreshReference(){if(compareKey==='pin'&&pinName==='zero')compare=Energy.simulate({...p,store:0});else if(/^[1-8]$/.test(compareKey)&&(compare.p.from!==p.from||compare.p.to!==p.to))compare=Energy.simulate({...Energy.preset(+compareKey),from:p.from,to:p.to});} function compute(){
 run=Energy.simulate(p);refreshReference();t=Math.min(run.horizon,t);$('time').max=run.horizon;$('endYear').textContent=2025+run.horizon;
 updateTarget();paint();
}
function panel(keep=false){
 const box=$('panel'),old=keep?box.scrollTop:0,open=keep?[...box.querySelectorAll('details')].map(d=>d.open):[];
 box.innerHTML=({reg:controlPanel,flow:fluxPanel,hist:historyPanel,bank:bankPanel})[tab]();
 box.querySelectorAll('details').forEach((e,i)=>{if(i<open.length)e.open=open[i]});
 box.querySelectorAll('[data-k]').forEach(input=>{
   fill(input);input.oninput=()=>{
    const k=input.dataset.k;
    p[k]=+input.value/specs[k][0];$('o_'+k).textContent=display(k);fill(input);markDirty();
    if(p.mode==='free'&&['shade','olr','exportTW','returnTW'].includes(k)){
      p.mode='manual';if($('mode'))$('mode').value='manual';tip(L('已切换至手动调节','Switched to manual control'));
    }
    if($('cap')&&p.shade>p.cap){
     const other=k==='cap'?'shade':'cap',el=$(other==='shade'?'inputShade':other);p[other]=p[k];el.value=p[other]*100;fill(el);$('o_'+other).textContent=display(other);
    }
    compute();
   };
 });
 if(tab==='reg'){
  for(const k of ['from','to','mode']){
   $(k).value=p[k];$(k).onchange=()=>{
    p[k]=k==='mode'?$(k).value:+$(k).value;
    if(p.from>p.to){const other=k==='from'?'to':'from';p[other]=p[k];$(other).value=p[k]}
    if(k==='mode'){p.cap=Math.max(p.shade,p.cap);if(p.mode==='free'){p.shade=0;p.exportTW=0;p.olr=0;p.returnTW=0;}}
    markDirty();if(k==='mode')panel(true);compute();
   }
  }
  $('stress').onclick=sensitivity;updateTarget();
 }
 if(tab==='hist'){$('histYear').oninput=historyPlot;historyPlot()}
 if(tab==='bank')$('empty').onclick=()=>{pin({...p,store:0},'zero');metric='bank';$('metric').value=metric;paint()};
 box.scrollTop=old;paint();
}
function historyPlot(){
 const years=Inventory.years,year=+$('histYear').value,r=years[year-1971];
 fill($('histYear'));
 const c=$('histPlot'),ctx=c.getContext('2d'),w=c.width=2*c.clientWidth,h=c.height=2*c.clientHeight;
 const X=y=>14+(w-28)*(y-1971)/54,Y=v=>h-31-(h-50)*v/610;
 ctx.fillStyle='#112f40';ctx.fillRect(X(p.from)-2,0,X(p.to)-X(p.from)+4,h-30);
 ctx.strokeStyle='#657687';ctx.beginPath();ctx.moveTo(0,Y(run.target));ctx.lineTo(w,Y(run.target));ctx.stroke();
 ctx.lineWidth=3;
 for(let i=1;i<years.length;i++){
   const a=years[i-1],b=years[i];ctx.strokeStyle=b.year<=2020?'#71e6ed':'#eac894';
   ctx.beginPath();ctx.moveTo(X(a.year),Y(a.h));ctx.lineTo(X(b.year),Y(b.h));ctx.stroke();
 }
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(X(year),Y(r.h),6,0,Math.PI*2);ctx.fill();
 ctx.font='21px Segoe UI';ctx.fillStyle='#adc0d0';ctx.fillText('1971',0,h-4);ctx.fillText('2025',w-50,h-4);
 $('histValues').innerHTML=pair(year+' · '+(year<=2020?L('清单','Inventory'):year===2025?L('反推','Inferred'):L('代理','Proxy')),fmt(r.h)+' ZJ','cyan')+
 [['ocean','海洋','Ocean'],['upper','　0–700 m','　0–700 m'],['mid','　700–2000 m','　700–2000 m'],['deep','　2000–6000 m','　2000–6000 m'],['air','大气','Air'],['land','陆地','Land'],['ice','冰冻圈','Cryosphere']].map(([k,z,e])=>pair(L(z,e),r[k]===null?'—':fmt(r[k]))).join('');
}
function paint(){
 const r=run.rows[Math.round(t*run.n)],at=r.t;
 globe.update(r);$('gap').classList.toggle('gold',!!r.saturated);
 $('gap').textContent=fmt(r.h,1,true);$('net').textContent=fmt(r.net,3,true);$('shade').textContent=fmt(r.shade*100,3);$('temp').textContent=fmt(r.s,3,true);
 $('relative').innerHTML=p.from+'–'+p.to+'  ·  '+L('2025 反推起算','2025 inferred start')+(compare&&metric==='h'&&(compare.p.from!==p.from||compare.p.to!==p.to)?'<br><span class="gold">'+L('对照基准 ','Reference ')+compare.p.from+'–'+compare.p.to+'</span>':'');
 $('year').textContent=String(2025+Math.floor(at));$('time').value=at;fill($('time'));
 $('time').setAttribute('aria-valuetext',fmt(2025+at,2));$('year').title=L('经过 ','Elapsed ')+fmt(at,2)+' '+tr('years');
 const value=x=>fmt(x[metric]*(metric==='shade'?100:1),['h','bank'].includes(metric)?1:3);
 const ref=compare?.rows[Math.round(at*run.n)];
 $('cursor').title=compare?L('当前 / 对照 · 参考期 ','Current / reference · periods ')+p.from+'–'+p.to+' / '+compare.p.from+'–'+compare.p.to:'';$('cursor').innerHTML=value(r)+(ref?' <span class="gold">/ '+value(ref)+'</span>':'')+' <small>'+metricUnits[metric]+'</small>';
 $('note').textContent=($('globe').dataset.renderer==='software'?L('软件渲染 · ','Software · '):'')+L('光路与比例示意','Paths not to scale');
 if(camera==='inside')$('layerData').innerHTML=L('深度夸张 · 示意','Exaggerated layers')+'<br>'+tr('s')+' '+fmt(r.s,3,true)+' K<br>'+tr('d')+' '+fmt(r.d,3,true)+' K<br>↓ J '+fmt(r.j,3,true)+' W/m²';
 if(tab==='reg'&&$('v_remaining'))$('v_remaining').textContent=at<p.duration?fmt(-r.h/Energy.K/(p.duration-at),3,true)+' W/m²':'—';
 if(tab==='flow')for(const k of ['solar','intercept','incoming','reflected','asr','olr','toa','x','back','net','q','j','a','s','d'])$('v_'+k).textContent=fmt(r[k],3,['net','toa','q','j','a','s','d'].includes(k));
 if(tab==='bank'){
  for(const k of ['bank','bankSun','bankHeat','cumLeak'])$('v_'+k).textContent=fmt(r[k],3);
  $('v_sources').textContent=fmt(r.cumSunBack)+' / '+fmt(r.cumHeatBack);
  for(const k of ['charge','withdraw','back'])$('v_'+k+'TW').textContent=fmt(r[k]*Energy.W);
  $('v_wasteTW').textContent=fmt((r.intercept+r.x-r.charge+r.withdraw-r.back+r.leak)*Energy.W);
 }
 drawChart($('chart'),run,compare,metric,at,lang);
}
function setPlay(active,freeze=true){
 playing=active;
 if(freeze)globe.pause(!active);
 $('play').innerHTML=icon(active?'pause':'play');
 $('play').title=active?L('暂停','Pause'):L('播放','Play');
 $('play').setAttribute('aria-label',$('play').title);
}
function choose(){
 chosen=$('scenario').value;dirty=false;
 p=chosen.startsWith('u')?{...savedRun(chosen).p}:Energy.preset(+chosen);
 run=Energy.simulate(p);refreshReference();t=0;$('time').max=run.horizon;$('endYear').textContent=2025+run.horizon;
 setPlay(false,false);globe.pause(false);selectors();panel();
}
function pin(params,name){
 compare=Energy.simulate(params);compareKey='pin';pinName=name;selectors();paint();
}
$('pin').onclick=()=>pin(p,'user');
$('compare').onchange=()=>{
 compareKey=$('compare').value;
 compare=compareKey?Energy.simulate(compareKey.startsWith('u')?savedRun(compareKey).p:{...Energy.preset(+compareKey),from:p.from,to:p.to}):null;
 selectors();paint();
};
$('scenario').onchange=choose;
$('metric').onchange=()=>{metric=$('metric').value;paint()};
$('play').onclick=()=>{if(!playing&&t>=run.horizon)t=0;setPlay(!playing)};
$('rewind').onclick=()=>{setPlay(false);t=0;paint()};
$('time').oninput=()=>{setPlay(false);t=+$('time').value;paint()};
function scrub(e){
 setPlay(false);t=chartTime($('chart'),run,e.clientX);paint();
}
$('chart').onpointerdown=e=>{$('chart').setPointerCapture(e.pointerId);scrub(e)};
$('chart').onpointermove=e=>{if($('chart').hasPointerCapture(e.pointerId))scrub(e)};
$('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 tab=b.dataset.tab;for(const el of $('tabs').children)el.setAttribute('aria-pressed',String(el===b));panel();
});
$('camera').querySelectorAll('button').forEach(b=>b.onclick=()=>{
 camera=b.dataset.view;for(const el of $('camera').children)el.setAttribute('aria-pressed',String(el===b));
 globe.view(camera);$('layerData').hidden=camera!=='inside';paint();
});
$('spin').onclick=()=>{spinning=!spinning;globe.spin(spinning);if(spinning)globe.pause(false);$('spin').setAttribute('aria-pressed',String(spinning))};
$('flows').onclick=()=>{paths=!paths;globe.flows(paths);$('flows').setAttribute('aria-pressed',String(paths))};
$('zoomIn').onclick=()=>globe.zoom(1.18);$('zoomOut').onclick=()=>globe.zoom(1/1.18);$('home').onclick=()=>globe.home();
$('reset').onclick=()=>{compare=null;compareKey='';metric='h';$('speed').value=2;choose();document.querySelector('[data-view=orbit]').click();if(!paths)$('flows').click();if(!spinning)$('spin').click()};
$('lang').onclick=()=>{lang=L('en','zh');const oldYear=$('histYear')?.value;localize();selectors();panel(true);setPlay(playing,false);if(oldYear){$('histYear').value=oldYear;historyPlot()}};
let last=0;
function tick(now){
 if(playing&&!document.hidden){
   t=Math.min(run.horizon,t+Math.min(.3,(now-last)/1000)*Number($('speed').value));
   if(t>=run.horizon)setPlay(false);
   paint();
 }
 last=now;requestAnimationFrame(tick);
}
function dialog(title,content){
 setPlay(false);
 $('dialogTitle').textContent=title;$('body').innerHTML=content;$('dialog').showModal();
}
$('close').onclick=()=>$('dialog').close();
$('help').onclick=()=>dialog(tr('help'),
 h3('AETERNUM · V1.0')+hint(L('拖动地球旋转，滚轮或双指缩放。时间轴从反推的 2025 年均状态出发。播放推进模型，拖动曲线定位。镜头昼夜按演示速度运行。','Drag Earth and zoom by wheel or pinch. Start from the inferred 2025 annual state. Play or scrub the plot. Rotation uses a separate visual clock.'))+
 h3(L('如何读图','Reading the experiment'))+hint(L('蓝线为当前实验，金色虚线为对照。预设对照沿用当前参考期，固定对照保留原参数。零收集对照则始终跟随当前设置，仅关闭入库。储热单位 ZJ 为 10²¹ J。净通量正值表示地球吸热。','Cyan shows the active run. Gold dashes show a reference. Presets share your reference period. Pinned runs retain their original settings. Zero collection tracks edits with storage disabled. 1 ZJ = 10²¹ J. Positive flux warms the Earth system.'))+
 hint(L('金色表示短波与薄帆，青色表示长波。图示放大轨道设施，强度和时间不按比例。剖面展示全球平均热储库，未模拟区域天气。','Gold marks sunlight and sails, cyan outgoing radiation. Geometry, intensity and time are schematic. Layers show global reservoirs without regional weather.'))+
 h3(L('模型边界','Model boundary'))+hint(L('地球净输入 = 吸收短波 − 向外长波 − 主动外输 + 实际回送。三箱按每年 48 步积分。海气与深海热流只转移内部能量。','Net input = absorbed SW − outgoing LW − export + received return. The three boxes integrate at 48 steps per year. Air–sea and deep fluxes are internal.'))+
 hint(L('调节器是理想实验。太阳截获、主动外输与地外储能均未验证工程可行性。大幅扰动会超出线性模型适用范围。','The regulator is hypothetical. Interception, export and storage have no engineering validation. Large perturbations exceed linear climate assumptions.'))+
 hint('<a href="equations.html" target="_blank" rel="noopener">'+L('方程与参数','Equations')+'</a>　<a href="sources.html" target="_blank" rel="noopener">'+L('数据与出处','Sources')+'</a>')+
 hint('<a href="credits.html" target="_blank" rel="noopener">Earth Day Map & Clouds · Solar System Scope · CC BY 4.0</a>'));
function sensitivity(){
 const results=[];
 for(const factor of [.75,1,1.25])for(const deep of [.75,1,1.25]){
   const q={...p,lambda:Math.min(2.5,Math.max(.4,p.lambda*factor)),gamma:Math.min(2,Math.max(.1,p.gamma*deep))};
   results.push(Energy.simulate(q).deadline);
 }
 const span=(k,unit)=>{const vals=results.map(r=>r[k]);return fmt(Math.min(...vals),3)+' … '+fmt(Math.max(...vals),3)+' '+unit};
 dialog(L('到期参数敏感性','Sensitivity at deadline'),hint(L('λ 与 γ 分别取设定值的 75%、100%、125%，限于滑杆范围。九次实验的极值不代表概率区间。','λ and γ take 75%, 100%, 125% of their settings within slider bounds. Nine runs give extrema, not probabilities.'))+group(pair(tr('h'),span('h','ZJ'))+pair(tr('s'),span('s','K'))+pair(tr('d'),span('d','K'))+pair(tr('net'),span('net','W/m²'))));
}
$('save').onclick=()=>{
 dialog(tr('save'),hint(L('保存在当前浏览器，换电脑前请导出 JSON。','Saved in this browser. Export JSON for portability.'))+
 '<form id="saveForm"><input id="saveName" required maxlength="52" aria-label="'+tr('save')+'" value="'+esc(names()[p.id-1]+' · '+(saved.length+1))+'"><button id="confirmSave" class="primary">'+tr('save')+'</button></form>');
 $('saveName').select();
 $('saveForm').onsubmit=e=>{
  e.preventDefault();const name=$('saveName').value.trim();if(!name)return;
  const next=[...saved,{name,p:{...p}}];
  try{localStorage.setItem(savedKey,JSON.stringify(next));saved=next;chosen='u'+(saved.length-1);dirty=false;selectors();$('dialog').close();tip(L('实验已保存','Experiment saved'))}
  catch{$('body').append(L('浏览器存储不可用，请导出 JSON。','Storage unavailable. Export JSON.'))}
 };
};
const units={t:'yr',h:'ZJ',a:'K',s:'K',d:'K',shade:'fraction',da:'K_per_yr',ds:'K_per_yr',dd:'K_per_yr',saturated:'flag',saturation:'yr'};
function unit(k){return units[k]||(/^(cum|bank)/.test(k)?'ZJ':'W_m2')}
function download(fmt){
 const keys=Object.keys(run.rows[0]),list=[run,...(compare?[compare]:[])];
 const data=list.map((r,i)=>({role:i?'reference':'active',name:i?$('compare').selectedOptions[0].textContent:$('scenario').selectedOptions[0].textContent,
 parameters:r.p,targetZJ:r.target,initialGapZJ:r.gap,requiredWm2:r.required,firstHitYr:r.hit,hitToleranceZJ:1e-8,rows:r.rows}));
 const csv=fmt==='csv';
 const body=csv?'\uFEFFrole,scenario_id,year,'+keys.map(k=>k+'_'+unit(k)).join(',')+'\r\n'+data.map(x=>x.rows.map(r=>[x.role,x.parameters.id,2025+r.t,...keys.map(k=>r[k])].join(',')).join('\r\n')).join('\r\n'):
 JSON.stringify({version:'1.0',source:'IGCC v2026.06.02 / Earth Heat Budget v0.1',stepsPerYear:run.n,startYear:2025,matchedZeroCollection:compareKey==='pin'&&pinName==='zero',units:Object.fromEntries(keys.map(k=>[k,unit(k)])),experiments:data});
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([body],{type:csv?'text/csv;charset=utf-8':'application/json'}));
 a.download='AETERNUM_S'+p.id+'_'+p.from+'-'+p.to+'_'+p.duration+'yr.'+fmt;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);$('dialog').close();
}
$('export').onclick=()=>{
 dialog(tr('export'),hint(L('导出当前及对照实验的完整时间序列。每年 48 步，JSON 另含全部设置。','Export full trajectories including the comparison at 48 steps/year. JSON includes all settings.'))+
 '<button id="csv" class="action">CSV · '+L('数据表','Table')+'</button><button id="json" class="action">JSON · '+L('完整实验','Full run')+'</button><label class="action" style="display:block;padding:10px">'+L('载入已导出的实验','Load exported run')+'<input id="load" style="display:block;width:100%;margin-top:8px" type="file" accept=".json"></label>');
 for(const k of ['csv','json'])$(k).onclick=()=>download(k);
 $('load').onchange=async()=>{
   try{
    const file=$('load').files[0];if(!file||file.size>64000000)throw Error();
    const doc=JSON.parse(await file.text());if(doc.version!=='1.0')throw Error();
    const validated=doc.experiments.slice(0,2).map(x=>Energy.simulate(Object.fromEntries(Object.keys(Energy.preset()).map(k=>[k,x.parameters[k]]))));
    if(!validated.length)throw Error();
    run=validated[0];p={...run.p};chosen=String(p.id);dirty=true;t=0;
    compare=validated[1]||null;compareKey=compare?'pin':'';pinName=doc.matchedZeroCollection?'zero':'loaded';refreshReference();
    $('time').max=run.horizon;$('endYear').textContent=2025+run.horizon;
    selectors();panel();$('dialog').close();
   }catch{$('body').append(L('无法读取该实验。','Invalid experiment.'))}
 };
};
localize();selectors();setPlay(false,false);panel();$('endYear').textContent=2025+run.horizon;
if(matchMedia('(prefers-reduced-motion: reduce)').matches){$('spin').click();globe.pause(true)}
new ResizeObserver(()=>{stars();paint();if(tab==='hist')historyPlot()}).observe($('space'));
requestAnimationFrame(tick);
