/* Climate States | The clock only selects stored samples. The camera never
   supplies a physical quantity or changes the Earth–Moon energy balance. */
(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  const app = $('climate'), stage = $('stage');
  const zh = document.documentElement.lang.startsWith('zh');
  const L = (en, cn) => zh ? cn : en;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const names = L(['Snowball Earth','Glacial Earth','Reference Earth','Warm Earth','Hothouse Earth','AETERNUM'],
                  ['冰封地球','冰期地球','基准地球','温暖地球','温室地球','永恒时态']);
  const scenes = L(['The planet','The imbalance','The climate','The control','The transfer','The eternity'],
                   ['行星初升','能量失衡','气候变迁','行星调节','地月传输','回望地球']);
  const captions = L(['Drag to rotate · Scroll to zoom','Over the ocean · Heat enters or leaves the two layers',
      'Select an initial climate below','Adjust the energy budget in Controls','Lunar receiver and storage array · Concept',''],
      ['拖动旋转 · 滚轮缩放','掠过海面 · 两层海洋吸收或释放热量','从下方选择初始气候','打开调节面板，改变能量收支','月面接收与储能阵列 · 概念示意','']);
  const statuses = L({manual:'Manual',tracking:'Seeking target',stable:'Last 10 yr in balance',limited:'Control limit reached',unstable:'Diverging from target'},
                     {manual:'手动调节',tracking:'追踪目标',stable:'近 10 年达标',limited:'调节能力受限',unstable:'加速偏离目标'});
  const paths = {
    play:'M6 4 L20 12 L6 20 Z',pause:'M8 5v14 M16 5v14',replay:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
    sliders:'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    split:'M10 4a8.3 8.3 0 0 0 0 16Z M14 4a8.3 8.3 0 0 1 0 16Z',
    expand:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5',minus:'M5 12h14',plus:'M5 12h14 M12 5v14',
    close:'M5 5l14 14M5 19L19 5',film:'M3 5h18v14H3Z M7 5v14M17 5v14M3 10h4m10 0h4M3 14h4m10 0h4',
    reset:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    spin:'M6 16a7 7 0 1 1 12 0M4 11C-6 21 25 21 21 12M14 16l3 3-3 3'
  };
  const icon = k => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
  const btn = (id,k,label,show=false) => `<button type="button" id="${id}" aria-label="${label}" title="${label}">${icon(k)}${show?'<span>'+label+'</span>':''}</button>`;
  const seq = i => String(i+1).padStart(2,'0');
  const fmt = (x,n=2) => x.toFixed(n).replace(/^-0\.00$/, '0.00').replace('-','−');
  const sign = (x,n=2) => (x >= .5 * 10**-n ? '+' : '') + fmt(x,n);
  const yr = L(' yr',' 年');
  const presets = [
    ['co2','CO₂','ppm',180,2000,1],['ch4','CH₄','ppb',350,3500,10],
    ['shade',L('Solar diversion','太阳辐射分流'),'%',0,5,.01],
    ['exportTW',L('Net heat export','地球热量净外输'),'TW',0,2000,1],
    ['albedo',L('Base albedo','基础反照率'),'%',25,40,.1],
    ['capacity',L('Upper heat capacity','上层热容'),'W yr m⁻² K⁻¹',4,24,.5],
    ['exchange',L('Deep exchange','深层热交换'),'W m⁻² K⁻¹',0,2,.01],
    ['charge',L('Lunar input limit','月面接收上限'),'TW',0,10,.1],
    ['lunar',L('Storage capacity','月球储能容量'),'ZJ',0,1000,1],
    ['release',L('Discharge request','请求释放功率'),'TW',0,100,1],
    ['target',L('Target centre','目标中心温度'),'°C',-50,35,.1],
    ['band',L('Tolerance ±','允许偏差 ±'),'°C',.1,5,.1]
  ];
  const fields = presets.map(([key,title,u,min,max,step]) => `<label for="p-${key}">${title}
    <output id="v-${key}" for="p-${key}"></output>
    <input type="range" id="p-${key}" min="${min}" max="${max}" step="${step}" data-unit="${u}"></label>`);
  const metrics = [
    ['temp',L('Global mean temperature','全球平均温度'),'°C'],
    ['eei',L('Earth energy imbalance','地球能量失衡'),'W/m²'],
    ['ohc',L('Ocean heat anomaly · equivalent','海洋热含量距平 · 等效'),'ZJ'],
    ['albedo',L('Planetary albedo','行星反照率'),'%'],['co2',L('Atmospheric CO₂','大气 CO₂'),'ppm'],
    ['exportTW',L('Active net export','主动净外输'),'TW'],['storage',L('Lunar storage','月球储能'),'ZJ'],
    ['sw',L('Absorbed sunlight','吸收短波'),'W/m²'],['olr',L('Outgoing longwave','向外长波'),'W/m²'],
    ['solarTW',L('Solar diversion','太阳分流'),'TW'],['auxTW',L('Auxiliary waste heat','辅助废热'),'TW'],
    ['lunarTW',L('B2 work at Moon','B2 月端可用功率'),'TW'],['chargeTW',L('Lunar charging','月面充能'),'TW'],
    ['returnTW',L('Heat returned to Earth','回传地球热量'),'TW']
  ];
  const options = (xs,selected,display=x=>x) => xs.map((x,i)=>`<option value="${x}" ${x===selected?'selected':''}>${display(x,i)}</option>`).join('');
  const append = (el,html) => el.insertAdjacentHTML('beforeend',html);
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', L('Rotate with arrow keys. Zoom with plus and minus.','方向键旋转，按加号或减号缩放。'));
  append(stage,`
    <div class="cs-tools">
      <label class="cs-select">${icon('film')}<select id="scene" aria-label="${L('Camera','镜头')}">${options([1,2,3,4,5,6],1,(x,i)=>seq(i)+'  '+scenes[i])}</select></label>
      ${btn('tour','play',L('Play six scenes','播放六幕'))}
      ${btn('expand','expand',L('Full screen','全屏'))}
    </div>
    <div class="cs-focus">
      <div class="cs-overline" id="scenario"></div>
      <div class="cs-degree"><span id="temperature"></span><small>°C</small></div>
      <div class="cs-flux"><span id="flux"></span> W/m² <i></i> ${L('Imbalance','能量失衡')}</div>
      <div id="feedback"></div>
    </div>
    <div class="cs-pair" hidden><div>${L('No intervention','无主动调节')}<strong id="left-temp"></strong></div>
      <div><span id="right-title"></span><strong id="right-temp"></strong></div></div>
    <div class="cs-end" hidden><strong>AETERNUM</strong><p lang="en">What if humanity could choose<br>the climate of its home planet?</p><p lang="zh-CN">如果人类能够选择自己家园的气候呢？</p></div>
    <div class="cs-actions">${btn('controls','sliders',L('Controls','行星调节'),true)}${btn('compare','split',L('Compare','双球对照'),true)}</div>
    <div class="cs-lens">${btn('spin','spin',L('Toggle rotation','切换自转'))}${btn('out','minus',L('Zoom out','缩小'))}${btn('reset-view','reset',L('Reset view','复位视角'))}${btn('in','plus',L('Zoom in','放大'))}</div>
    <div id="caption"></div>`);
  append(app,`
    <div class="cs-deck">
      <div class="cs-states">${names.map((name,i)=>`<button type="button" data-state="${i+1}" aria-pressed="false"><small>${seq(i)}</small><span>${name}</span></button>`).join('')}</div>
      <div class="cs-time">
        <div class="cs-player">${btn('play','play',L('Play','播放'))}${btn('replay','replay',L('Replay','回放'))}<strong id="clock"></strong></div>
        <div class="cs-plot"><canvas id="curve" aria-hidden="true"></canvas><i id="cursor"></i>
          <input id="year" type="range" min="0" max="100" value="0" aria-label="${L('Simulation year','模拟年')}"></div>
        <div class="cs-options">
          <select id="horizon" aria-label="${L('Time horizon','时间跨度')}">${options([10,50,100,500,1000,10000],100,v=>v.toLocaleString('en-US')+yr)}</select>
          <select id="speed" aria-label="${L('Playback speed','播放速度')}">${options([.25,.5,1,2,5,10],1,v=>v+'×')}</select>
        </div>
      </div>
      <div class="cs-note"><span id="legend"></span><a href="#method">${L('Teaching model · Illustrative geography','教学算例 · 地貌示意')} ↓</a></div>
    </div>
    <dialog id="panel" aria-labelledby="cs-heading">
      <div class="cs-summary"><div><strong id="cs-heading">${L('Planetary Climate Control','行星气候调节')}</strong>
      <div id="cs-live"></div></div>${btn('close-controls','close',L('Close','关闭'))}</div>
      <div class="cs-parameters">
        <label class="cs-auto"><input type="checkbox" id="auto"> ${L('Automatic feedback','自动反馈控制')}</label>
        <p>${L('Automatic mode treats diversion and export as limits. Every change recomputes both paths from year zero.','自动模式将分流和外输设为上限。修改参数会从第 0 年重算两条轨迹。')}</p>
        ${fields.slice(10).join('')}<hr>${fields.slice(2,4).join('')}<hr>
        ${fields.slice(0,2).join('')}${fields.slice(4,7).join('')}<hr>${fields.slice(7,10).join('')}
        <p>${L('The receiver takes up to 10 TW before losses. About 4.87% of the discharge returns to Earth as heat.','接收上限为 10 TW，另扣损耗。释放能量中约 4.87% 以热量返回地球。')}</p>
        <button id="reset-controls" type="button">${L('Restore scenario defaults','恢复情景默认值')}</button>
      </div>
    </dialog>`);
  $('readouts').innerHTML = `<div class="cs-ledger"><div class="cs-sectiontitle"><h2>${L('Energy balance','能量收支')}</h2>
    <span id="ledger-year"></span><button type="button" id="download">${L('Export both paths','导出双轨数据')} ↓ CSV</button></div>
    <dl>${metrics.map(([k,title])=>`<div><dt>${title}</dt><dd id="r-${k}"></dd></div>`).join('')}</dl></div>`;

  const M = window.ClimateModel;
  const planet = window.ClimatePlanet($('planet'),zh?'../':'./');
  const orbit = window.ClimateOrbit($('orbit'));
  const panel = $('panel');
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  const mix = (a,b,t) => a+(b-a)*t;
  let p=M.preset(), run, initial=3, chosen=3, year=0, horizon=100, elapsed=0;
  let playing=false, compare=false, spin=!motion.matches, tour=false, scene=1;
  let lon=1.30, lat=.38, zoom=1, time=0, sunrise=motion.matches?1:0, since=0;
  let temp, baseTemp, w, h, size=1, dirty=true, visible=true, prevFrame=0, previous, blend=1;
  const write = (id,txt) => { if($(id).textContent!==txt) $(id).textContent=txt; };
  const label = (id,msg) => { $(id).setAttribute('aria-label',msg); $(id).title=msg; };
  const pressed = (id,value) => $(id).setAttribute('aria-pressed',String(value));
  function updateUI(){
    const c=run.control[year], b=run.baseline[year], status=statuses[c.status];
    const range = fmt(p.target-p.band,1)+' – '+fmt(p.target+p.band,1)+' °C';
    const clock='+'+year.toLocaleString('en-US')+yr;
    Object.assign(app.dataset,{year,temp:c.temp,baseline:b.temp,status:c.status,compare,playing,state:chosen,scene});
    $('year').value=year;
    $('year').setAttribute('aria-valuetext',clock+', '+fmt(c.temp)+' °C');
    $('cursor').style.left=100*year/horizon+'%';
    write('clock',clock);
    write('ledger-year',clock+'  /  '+(p.auto?'AETERNUM':names[initial-1]));
    write('scenario',year||p.auto?L('From ','初始 · ')+names[initial-1]:names[initial-1]+(initial===3?'   ·   1991–2020':''));
    write('temperature',fmt(c.temp));
    write('flux',sign(c.eei));
    write('feedback',p.auto?status+'  ·  '+range:(c.exportTW||c.shade?status:L('No active intervention','未主动调节')));
    write('left-temp',fmt(b.temp)+' °C');
    write('right-title',p.auto?'AETERNUM':L('Manual','手动调节'));
    write('right-temp',fmt(c.temp)+' °C');
    write('cs-live',clock+'   '+fmt(c.temp)+' °C   ·   '+status);
    write('legend',compare?L('Temperature difference  ','温差  ')+sign(c.temp-b.temp)+' °C  ·  '+status:
      p.auto?L('Temperature   /   Target band','温度曲线   /   目标区间'):L('Global mean temperature','全球平均温度曲线'));
    for(const [key,,unit] of metrics) {
      let v=c[key], u=unit;
      if(key==='storage'&&v>0&&v<1){ u=v<.001?'PJ':'EJ'; v*=u==='PJ'?1e6:1e3; }
      if(u==='TW'&&v>0&&v<.001){ u='MW'; v*=1e6; }
      $('r-'+key).innerHTML=(v&&Math.abs(v)<.005?v.toExponential(2):fmt(v,key==='co2'?0:2))+' <small>'+u+'</small>';
    }
    if (motion.matches || temp===undefined) { temp=c.temp; baseTemp=b.temp; }
    dirty=true;
  }
  function graph(){
    const cv=$('curve'), r=cv.getBoundingClientRect(), ratio=Math.min(devicePixelRatio,2);
    cv.width=Math.max(1,r.width*ratio); cv.height=Math.max(1,r.height*ratio);
    const g=cv.getContext('2d'), W=cv.width,H=cv.height;
    let lo=Infinity,hi=-Infinity;
    const lines=compare?[run.baseline,run.control]:[run.control];
    for(const line of lines)for(const row of line){lo=Math.min(lo,row.temp);hi=Math.max(hi,row.temp);}
    if(p.auto){lo=Math.min(lo,p.target-p.band);hi=Math.max(hi,p.target+p.band);}
    const margin=Math.max(.08,(hi-lo)*.12);lo-=margin;hi+=margin;
    const y=t=>H*(hi-t)/(hi-lo);
    if(p.auto){
      g.fillStyle='#7fe2e125';g.fillRect(0,y(p.target+p.band),W,Math.max(1,y(p.target-p.band)-y(p.target+p.band)));
    }
    g.fillStyle='#a2c4e14a';
    for(let i=0;i<=40;i++) g.fillRect(i*W/40,H,ratio,-(i%5?2:5)*ratio);
    for(const line of lines){
      const ctrl=line===run.control;
      g.strokeStyle=ctrl?'#8de1fc':'#ffbb8a';g.lineWidth=ratio*1.6;
      g.setLineDash(ctrl?[]:[5*ratio,3*ratio]);g.beginPath();
      for(const row of line) g.lineTo(W*row.t/horizon,y(row.temp));
      g.stroke();
    }
  }
  function compute(){
    run=M.run(p,horizon); graph(); updateUI();
    for(const [k,,u] of presets) {
      $('p-'+k).value=p[k]; $('v-'+k).value=p[k]+' '+u;
      $('p-'+k).setAttribute('aria-valuetext',p[k]+' '+u);
    }
    $('auto').checked=p.auto;
    app.querySelectorAll('[data-state]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.state===chosen)));
  }
  function play(on){
    playing=on;
    if(on&&year===horizon) year=elapsed=0;
    $('play').innerHTML=icon(on?'pause':'play');
    label('play',on?L('Pause','暂停'):L('Play','播放'));
    updateUI();
  }
  function stopTour(){
    tour=false; pressed('tour',false);$('tour').innerHTML=icon('play');
    label('tour',L('Play six scenes','播放六幕'));
  }
  function camera(n){
    scene=n; since=0; blend=motion.matches?1:0;
    stage.querySelector('.cs-lens').hidden=n===2&&$('planet').dataset.renderer==='webgl';
    previous=lastView; zoom=1; $('scene').value=n;
    if(n===1) sunrise=motion.matches?1:0;
    stage.querySelector('.cs-pair').hidden=!compare;
    stage.querySelector('.cs-end').hidden=compare||n!==6;
    write('caption',compare?L('Same start · Shared clock','相同初值 · 同步时间'):captions[n-1]);
    pressed('compare',compare); graph();updateUI();
  }
  function activate(){
    if(!p.auto&&!p.shade&&!p.exportTW) {p.shade=1.5;p.exportTW=200;}
    p.auto=true; chosen=6;
  }
  function choose(i) {
    stopTour();
    if(i===6) {
      activate(); compare=false;
    } else {
      initial=chosen=i; p=M.preset(i);compare=false;
    }
    year=elapsed=0;compute();camera(i===6?4:3);play(i===6&&!motion.matches);
  }
  function resetView(){ lon=1.3;lat=.38;zoom=1;dirty=true; }
  function resize(){
    w=stage.clientWidth; h=stage.clientHeight; dirty=true; previous=null;blend=1;
    graph();
  }
  let lastView=null;

  // Camera positions are in fractions of the stage. Optical and orbital
  // scales are exaggerated so that the receiver remains legible.
  function viewpoint(){
    const narrow=w<=760, R=Math.min(h*.429,w*.279);
    const arc=Math.min(h*.35,w*.37,(h-215)/2);
    const radius=narrow?arc:R, x=w*(narrow?.50:.656), y=narrow?(h-58)/2:h*.49;
    const sun=scene===1?sunrise:1;
    let view={x,y,r:radius,mx:w*1.25,my:h*.39,mr:0,
      sx:x-radius*(.72+.26*sun),sy:y-radius*(.29+.18*sun),sr:radius*.104,
      light:-.85+1.23*sun,offset:0,tilt:0,dive:0};
    if(scene===2&&$('planet').dataset.renderer==='webgl') Object.assign(view,{x:w*.58,y:h*4.06,r:h*3.75,sx:w*.65,sy:h*.21,sr:h*.04,light:.10,offset:-3.95,tilt:-1});
    if(scene===3) Object.assign(view,{sx:-w*.1,sy:-h*.1,sr:0,light:.46});
    if(scene===4||scene===5){
      const m=Math.min(w*.20,h*.28);
      Object.assign(view,{x:w*(narrow?.48:.62),y:h*(narrow?.46:.50),r:m,sx:w*(narrow?.09:.37),sy:h*.34,sr:m*.32,
        mx:w*(narrow?.817:.90),my:h*.43,mr:m*.282,light:.38});
      if(scene===5)Object.assign(view,{x:w*(narrow?.13:.378),y:h*.32,r:m*.43,mx:w*(narrow?.68:.79),my:h*.68,mr:Math.min(.65*h,.50*w),sx:-w*.14,sy:.06*h,sr:0});
    }
    if(scene===6)Object.assign(view,{x:w*(narrow?.5:.69),y:h*(narrow?.37:.49),r:Math.min(w*.215,h*(narrow?.172:.245)),sr:0,sx:0,sy:0,light:.48});
    if(compare)Object.assign(view,{x:w*.75,y:h*(narrow?.44:.465),r:Math.min(w*.182,h*.313),sr:0,mr:0,sx:-w*.3,sy:0,offset:0,tilt:0,light:.40});
    const t=blend*blend*(3-2*blend);
    if(previous && blend<1 && !compare)for(const k in view)view[k]=mix(previous[k],view[k],t);
    if(scene===2&&!compare)view.dive=motion.matches?1:clamp((since-1.35)/2.8,0,1);
    return view;
  }
  function paint(){
    const c=run.control[year], b=run.baseline[year], v=lastView=viewpoint();
    const dpr=Math.min(devicePixelRatio, w<=760?1.6:1.5, Math.sqrt(2800000/(w*h)))*size;
    const r=v.r*zoom, earth={x:v.x,y:v.y,r}, moon={x:v.mx,y:v.my,r:v.mr}, sun={x:v.sx,y:v.sy,r:v.sr};
    const common={w,h,time,dpr};
    orbit.draw({...common,earth,moon,sun,compare,transfer:c.exportTW,diversion:c.solarTW,release:c.returnTW,storage:c.storage,lunarTW:c.lunarTW});
    const angle=compare?-.42:Math.atan2(v.sy-v.y,v.x-v.sx);
    const planar=Math.sqrt(1-v.light*v.light);
    const g={...earth,lon:lon+v.offset,lat:clamp(lat+v.tilt,-1.52,1.52),
      sun:[-Math.cos(angle)*planar,-Math.sin(angle)*planar,v.light],
      temp,co2:p.co2,ir:clamp(c.olr/340,0,1),dive:v.dive};
    const globes=compare?[{...g,x:w*.25,temp:baseTemp,ir:clamp(b.olr/340,0,1)},g]:[g];
    planet.draw({...common,globes,quality:size});
    Object.assign(app.dataset,{lon,zoom}); dirty=false;
  }
  let last=0,slow=0, tourStart, montageIndex=0;
  // In Act III compare distinct year-zero initial conditions. Each cut
  // selects a model run. It is never plotted as a change within one run.
  function montage(index){
    montageIndex=index;
    initial=chosen=index;p=M.preset(index);year=elapsed=0;compute();
    write('caption',L('Five separate starting climates · Year 0','五个独立初始情景 · 第 0 年'));
  }
  function advanceTour(){
    if(scene===6){stopTour();play(false);return;}
    if(scene===2){
      tourStart={p,initial,chosen};play(false);camera(3);montage(1);return;
    }
    if(scene===3){
      ({p,initial,chosen}=tourStart);activate();year=elapsed=0;compute();
    }
    camera(scene+1);
    if(scene===4)play(true);
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||!visible||!w||!h){last=now;return;}
    const span=now-last;
    const software=$('planet').dataset.renderer==='canvas2d';
    if(span<(software?64:(w<=760?30:15))&&!dirty)return;
    const dt=Math.min(.12,span/1000);last=now;
    if(!software&&prevFrame&&now-prevFrame<120&&now-prevFrame>38&&size>.64){
      if(++slow>=14){size*=.82;slow=0;}
    }else slow=Math.max(0,slow-1);
    prevFrame=now;
    if(spin||playing||tour)time+=dt;
    if(spin&&!pointers.size)lon+=dt*.045;
    since+=dt;
    if(tour&&scene===3&&montageIndex<5&&since>montageIndex*1.9)montage(montageIndex+1);
    if(tour && since>(scene===2?6.8:scene===3?9.5:5.4))advanceTour();
    if(playing){
      elapsed=Math.min(horizon,elapsed+dt*Number($('speed').value)*Math.max(1,horizon/28));
      if(Math.floor(elapsed)!==year){year=Math.floor(elapsed);updateUI();}
      if(year>=horizon)play(false);
    }
    const animate=blend<1||sunrise<1||(scene===2&&since<4.5);
    blend=Math.min(1,blend+dt/1.65);sunrise=Math.min(1,sunrise+dt/2.8);
    const c=run.control[year].temp, b=run.baseline[year].temp;
    const moving=Math.abs(c-temp)+Math.abs(b-baseTemp)>.002;
    if(moving){const f=1-Math.exp(-dt*4.5);temp=mix(temp,c,f);baseTemp=mix(baseTemp,b,f);}
    else {temp=c;baseTemp=b;}
    if(dirty||animate||moving||spin||playing||tour)paint();
  }
  function scale(f){zoom=clamp(zoom*f,.56,compare?1.3:2.75);dirty=true;}
  function rotate(dx,dy){
    lon-=dx*3.7/Math.min(w,h);lat=clamp(lat+dy*3.0/Math.min(w,h),-1.52,1.52);dirty=true;
  }
  const pointers=new Map();
  function distance(){ const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y); }
  stage.addEventListener('pointerdown',e=>{
    if(e.target.closest('a,button,select,label')||e.button!==0||stage.querySelector('.cs-lens').hidden)return;
    stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  stage.addEventListener('pointermove',e=>{
    const a=pointers.get(e.pointerId); if(!a)return;
    const d=pointers.size===2&&distance();
    const dx=e.clientX-a.x,dy=e.clientY-a.y;
    a.x=e.clientX;a.y=e.clientY;
    if(d)scale(distance()/d);else rotate(dx,dy);
  });
  for(const event of ['pointercancel','pointerup','lostpointercapture'])stage.addEventListener(event,e=>pointers.delete(e.pointerId));
  stage.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.target.closest('select,button')||Math.abs(e.deltaX)>Math.abs(e.deltaY)||stage.querySelector('.cs-lens').hidden)return;
    if((zoom<=.56&&e.deltaY>0)||(zoom>=(compare?1.3:2.75)&&e.deltaY<0))return;
    const v=lastView;if(!v)return;
    const box=stage.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
    if(Math.abs(y-v.y)>v.r*zoom+36||(!compare&&Math.abs(x-v.x)>v.r*zoom+.19*w))return;
    e.preventDefault();scale(Math.exp(-.0014*e.deltaY));
  },{passive:false});
  stage.addEventListener('keydown',e=>{
    if(e.target!==stage||e.ctrlKey||e.metaKey||e.altKey||stage.querySelector('.cs-lens').hidden)return;
    const actions={ArrowUp:()=>rotate(0,-18),ArrowDown:()=>rotate(0,18),ArrowRight:()=>rotate(18,0),ArrowLeft:()=>rotate(-18,0),
      '+':()=>scale(1.2),'=':()=>scale(1.2),'-':()=>scale(1/1.2),Home:resetView,' ':()=>$('play').click()};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();}
  });
  $('in').onclick=()=>scale(1.21);$('out').onclick=()=>scale(1/1.21);$('reset-view').onclick=resetView;
  $('spin').onclick=()=>{spin=!spin;pressed('spin',spin);};
  $('play').onclick=()=>{stopTour();spin=!playing;pressed('spin',spin);play(!playing);};
  $('replay').onclick=()=>{stopTour();year=elapsed=0;play(true);};
  $('year').oninput=e=>{stopTour();year=elapsed=Number(e.target.value);play(false);};
  $('horizon').onchange=e=>{horizon=Number(e.target.value);$('year').max=horizon;year=elapsed=Math.min(year,horizon);compute();};
  $('scene').onchange=e=>{stopTour();compare=false;camera(Number(e.target.value));};
  $('tour').onclick=()=>{
    if(tour){stopTour();play(false);return;}
    tour=true;compare=false;resetView();pressed('tour',true);$('tour').innerHTML=icon('pause');label('tour',L('Stop tour','结束导览'));
    year=elapsed=0;camera(1);play(true);
  };
  $('compare').onclick=()=>{
    stopTour();compare=!compare;
    if(compare&&!p.auto&&!p.shade&&!p.exportTW){activate();compute();}
    camera(compare?3:4);graph();
  };
  $('expand').onclick=async()=>{
    if(document.fullscreenElement){await document.exitFullscreen();return;}
    if(document.fullscreenEnabled){try{await app.requestFullscreen();return;}catch{/* use in-page mode */}}
    app.classList.toggle('cs-max');resize();
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.open)app.classList.remove('cs-max');});
  app.querySelector('a[href="#method"]').onclick=async e=>{
    if(document.fullscreenElement||app.classList.contains('cs-max')){
      e.preventDefault();app.classList.remove('cs-max');
      if(document.fullscreenElement)await document.exitFullscreen();
      location.hash='method';$('method').scrollIntoView();
    }
  };
  $('controls').onclick=()=>{stopTour();panel.showModal();};
  $('close-controls').onclick=()=>panel.close();
  panel.onclick=e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close();};
  panel.onclose=()=>$('controls').focus({preventScroll:true});
  $('auto').onchange=e=>{
    if(e.target.checked)activate();else {p.auto=false;chosen=initial;}
    compute();
  };
  $('reset-controls').onclick=()=>{p=M.preset(initial);if(chosen===6)activate();compute();};
  for(const [key] of presets)$('p-'+key).oninput=e=>{p[key]=Number(e.target.value);compute();};
  app.querySelectorAll('button[data-state]').forEach(b=>b.onclick=()=>choose(Number(b.dataset.state)));
  $('download').onclick=()=>{
    const keys=Object.keys(run.control[0]), units={t:'yr',temp:'degC',eei:'W_m2',ohc:'ZJ',albedo:'pct',co2:'ppm',ch4:'ppb',shade:'pct',storage:'ZJ',rate:'K_yr',sw:'W_m2',olr:'W_m2',deepFlux:'W_m2',forcing:'W_m2',energy:'ZJ',received:'ZJ',returned:'ZJ',rejected:'ZJ',closure:'ZJ',lunarClosure:'ZJ'};
    const csv=[['track','initial',...Object.keys(p).map(k=>'input_'+k),...keys.map(k=>k+(units[k]?'_'+units[k]:''))].join(',')];
    for(const track of ['baseline','control'])for(const row of run[track])csv.push([track,initial,...Object.values(p),...keys.map(k=>row[k])].join(','));
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv'}));
    a.download='climate-states-'+initial+'-'+horizon+'yr.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  };
  motion.addEventListener('change',()=>{
    spin=!motion.matches; pressed('spin',spin);
    if(!spin){stopTour();play(false);blend=sunrise=1;}
  });
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;dirty=true;}).observe(app);
  new ResizeObserver(resize).observe(stage);
  compute();camera(1);play(false);pressed('spin',spin);resize();
  await planet.ready;
  $('initial').hidden=true;paint();app.dataset.ready='true';requestAnimationFrame(frame);
})().catch(error=>{
  const initial=document.getElementById('initial');
  initial.hidden=false;
  initial.textContent=document.documentElement.lang.startsWith('zh')?'加载未完成，请刷新页面或返回永恒计划。':'Unable to load the experiment. Reload or return to AETERNUM.';
  console.error(error);
});
