'use strict';
const $=id=>document.getElementById(id);
let lang=new URLSearchParams(location.search).get('lang')==='en'?'en':'zh';
const L=(zh,en)=>lang==='zh'?zh:en;
const labels={
 title:['行星能量调节模拟器','Planetary Energy Regulation Simulator'],save:['保存实验','Save run'],export:['导出','Export'],help:['操作与模型','Guide & model'],
 drag:['拖动旋转 · 滚轮缩放','Drag to rotate · Scroll to zoom'],heat:['相对目标的储热差','Heat gap to target'],net:['地球净通量','Net flux'],s:['混合层温差','Mixed layer ΔT'],shadeNow:['实际遮光率','Realized shade'],
 zoomIn:['放大','Zoom in'],zoomOut:['缩小','Zoom out'],home:['视角复位','Recenter'],spin:['地球自转','Earth rotation'],flows:['能量流线','Energy paths'],
 orbit:['轨道','Orbit'],ocean:['赤道海洋','Equator'],polar:['极地','Polar'],inside:['分层剖面','Layers'],
 metric:['变量','Variable'],pin:['固定对照','Pin run'],compare:['对照情景','Compare'],seek:['选择模拟时刻','Seek time'],rewind:['回到起点','Rewind'],speed:['模拟年 / 秒','Model years / second'],
 experiment:['实验情景','Scenario'],reset:['重置','Reset'],reg:['调节','Control'],flow:['收支','Fluxes'],hist:['储库','History'],bank:['地外','Bank'],
 ideal:['理想化实验 · 非气候预测','Idealized experiment · Not a forecast'],close:['关闭','Close'],
 manual:['手动调节','Manual'],free:['无主动调节','No intervention'],hold:['停止积热','Stop heat gain'],track:['按期消除储热差','Track deadline'],feedback:['动态反馈','Feedback'],stop:['过调与突然终止','Abrupt stop'],winter:['未来寒冬与回用','Winter return'],
 duration:['调节期限','Duration'],solar:['太阳常数','Solar irradiance'],albedo:['行星反照率','Planetary albedo'],shade:['手动遮光率','Manual shade'],cap:['自动遮光上限','Auto shade limit'],olr:['额外向外长波','Extra outgoing LW'],
 exportTW:['地球主动外输','Active export'],returnTW:['申请提款功率','Withdrawal request'],store:['入库分配比例','Storage fraction'],eff:['转换效率','Conversion efficiency'],delivery:['回送吸收效率','Return efficiency'],loss:['年损耗系数','Decay rate per year'],
 lambda:['恢复反馈 λ','Restoring λ'],gamma:['深海交换 γ','Ocean coupling γ'],offset:['上层初态偏移','Initial upper shift'],bg:['背景净输入','Background input'],
 h:['储热差','Heat gap'],d:['深海温差','Deep ΔT'],q:['海气净交换','Surface flux'],j:['深海输运','Deep flux'],stock:['地外库存','Space bank'],years:['年','yr']
};
const tr=id=>L(...labels[id]);
const icons={
 save:'M5 3h12l4 4v14H3V3h2m2 0v7h10V3M7 21v-7h10v7',
 export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8.8 9a3.2 3.2 0 1 1 5.6 2c-1.5 1.2-2.4 1.4-2.4 3M12 17v.4',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',home:'M12 1v5M12 18v5M1 12h5M18 12h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 11.8v.4',
 spin:'M6 8C-3 11 1 16 12 16s15-5 6-8M8 12l4 4-4 3M5 10a7 7 0 0 1 14 0M6 17a7 7 0 0 0 12 0',
 flow:'M2 7h17m-4-4 4 4-4 4M22 17H5m4-4-4 4 4 4',
 orbit:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M4 12C-10 29 31 4 21 5l-4 1',
 ocean:'M2 7q3-3 7 0t7 0 6 0M2 12q3-3 7 0t7 0 6 0M2 17q3-3 7 0t7 0 6 0',
 polar:'m2 19 7-14 5 9 3-5 5 10ZM6 11l3 2 3-2',
 inside:'m2 8 10-5 10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5',
 pin:'m15 3 6 6-3 1-4 4v4l-8-8h4l4-4ZM10 14l-7 7',
 rewind:'M5 5v14M19 5 8 12l11 7Z',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',close:'M5 5l14 14M19 5 5 19',play:'M5 3 21 12 5 21Z',pause:'M5 4h4v16H5ZM15 4h4v16h-4Z'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(x,n=2,sign=false)=>Math.abs(x)<.5*Math.pow(10,-n)?(0).toFixed(n):(x<0?'−':sign?'+':'')+Math.abs(x).toFixed(n);
const opt=(v,s)=>'<option value="'+esc(v)+'">'+esc(s)+'</option>';
const group=content=>'<div class="group">'+content+'</div>';
const section=(name,body,open=false)=>'<details '+(open?'open':'')+'><summary>'+name+'</summary>'+body+'</details>';
const h3=s=>'<h3>'+s+'</h3>',hint=(s,cls='')=>'<p class="'+cls+'">'+s+'</p>';
const pair=(s,v,c='')=>'<div class="pair"><span>'+s+'</span><b class="'+c+'">'+v+'</b></div>';
const dyn=(s,id,c='')=>pair(s,'<span id="v_'+id+'"></span>',c);
const fill=el=>el.style.setProperty('--v',100*(+el.value-el.min)/(el.max-el.min)+'%');
function localize(){
  document.documentElement.lang=L('zh-CN','en');document.title='AETERNUM · '+tr('title');
  document.querySelectorAll('[data-i],[data-l]').forEach(el=>{
    const {i,l}=el.dataset;
    el.innerHTML=(i?icon(i):'')+(l?'<span>'+tr(l)+'</span>':'');
    if(l)el.setAttribute('aria-label',tr(l));
  });
  document.querySelectorAll('[data-tip]').forEach(el=>{
    el.title=tr(el.dataset.tip);el.setAttribute('aria-label',el.title)
  });
  $('lang').textContent=L('EN','中');
  $('backV2').textContent=L('← 返回 V2','← Return to V2');
  $('backV2').href='../index.html?lang='+lang;
  for(const o of $('speed').options)o.textContent=o.value+L(' 年/s',' yr/s');
}
function names(){
 return L(['无主动调节','停止继续积热','20 年消除储热差','50 年消除储热差','100 年消除储热差','动态反馈与长期调节','过度调节与突然终止','未来寒冬与地外回用'],
 ['No intervention','Halt heat gain','20-year drawdown','50-year drawdown','100-year drawdown','Long-term feedback','Overshoot & shutdown','Winter & energy return']);
}
const specs={duration:[1,0,1],solar:[1,0,1,'W/m²'],albedo:[100,2,.01,'%'],shade:[100,3,.001,'%'],cap:[100,3,.001,'%'],olr:[1,2,.01,'W/m²'],exportTW:[1,0,1,'TW'],returnTW:[1,0,1,'TW'],store:[100,0,1,'%'],eff:[100,0,1,'%'],delivery:[100,0,1,'%'],loss:[100,2,.01,'%'],lambda:[1,2,.01,'W/m²/K'],gamma:[1,2,.01,'W/m²/K'],offset:[1,2,.01,'K'],bg:[1,2,.01,'W/m²']};
function display(k){
 const [f,n,step,u]=specs[k];return fmt(p[k]*f,n)+' '+(u||tr('years'));
}
function slider(k){
 const [f,n,step]=specs[k],[lo,hi]=Energy.limits[k];
 const auto=['track','feedback','hold'].includes(p.mode);
 const id=k==='shade'?'inputShade':k;const label=k==='shade'&&auto?L('最低遮光率','Shade floor'):tr(k);
 return '<label class="range" for="'+id+'"><span class="row"><span>'+label+'</span><output id="o_'+k+'">'+display(k)+'</output></span><input type="range" id="'+id+'" data-k="'+k+'" min="'+lo*f+'" max="'+hi*f+'" step="'+step+'" value="'+p[k]*f+'"></label>';
}
function controlPanel(){
 const options=Inventory.years.map(y=>opt(y.year,y.year)).join('');
 const base=group(h3(L('目标气候参照期','Target reference period'))+'<div class="row baseline"><select id="from" aria-label="'+L('起始年','From')+'">'+options+'</select>–<select id="to" aria-label="'+L('终止年','To')+'">'+options+'</select></div>'+slider('duration')+
 '<div class="idealBox">'+dyn(L('所需平均净通量','Required mean net'),'req','cyan')+dyn(L('等效净外流功率','Mean net outward'),'power')+'</div><p id="proxy"></p>');
 const auto=['track','feedback','hold'].includes(p.mode);
 const control=group('<div class="row"><label for="mode">'+L('调节策略','Strategy')+'</label><select id="mode">'+Energy.modes.map(x=>opt(x,tr(x))).join('')+'</select></div>'+
 '<p id="strategy"></p>'+ (auto?slider('cap'):'')+slider('shade')+slider('olr')+slider('exportTW')+'<p class="notice" id="warn" hidden></p>');
 const perf=section(L('到达、过冲与维持','Arrival & maintenance'),'<div id="performance"></div>',true);
 return base+control+perf+section(L('太阳与行星反照率','Sun & reflectance'),slider('solar')+slider('albedo'))+
 section(L('气候响应与不确定性','Response & sensitivity'),slider('bg')+slider('lambda')+slider('gamma')+slider('offset')+hint(L('改变上层初温，深海同步补偿，总储热保持不变。','Offset changes the vertical profile at fixed stock.'))+
 '<button class="action" id="stress">'+L('查看敏感性范围','Test sensitivity')+'</button>')+
 section(L('不同期限的净需求','Compare deadlines'),'<div id="terms"></div>')+
 hint(L('储热相同仍可能有不同温度、降水、环流与海冰。','Equal heat does not determine temperatures, rain, circulation or sea ice.'));
}
function fluxPanel(){
 return group(h3(L('太空 ↔ 地球边界','Space ↔ Earth')+' <small>W/m²</small>')+
 dyn(L('太阳 → 阵列前','Sun → array'),'solar','gold')+dyn(L('阵列截获 → 地外','Intercepted → space'),'intercept','gold')+
 dyn(L('短波 → 大气顶','Incoming SW → TOA'),'incoming')+dyn(L('反射 → 太空','Reflected → space'),'reflected')+
 dyn(L('短波 → 净吸收','Absorbed SW'),'asr')+dyn(L('长波 → 太空','Outgoing LW'),'olr')+dyn(L('大气顶净辐射','Net TOA radiation'),'toa','cyan')+
 dyn(L('主动外输 → 地外','Export → space'),'x')+dyn(L('地外回用 → 地球','Returned → Earth'),'back')+
 '<div class="idealBox">'+dyn(L('净入地球','Net into Earth'),'net','cyan')+'</div>'+
 hint(L('入射减反射、长波和主动外输，再加回送。截获已在大气顶入射前扣除。','Net = incoming − reflected − outgoing LW − export + return. Interception precedes the TOA.')))+
 group(h3(L('地球内部转移','Internal transfers')+' <small>W/m²</small>')+dyn(L('大气与透射短波 → 海洋','Air + sunlight → ocean'),'q')+dyn(L('混合层 → 深海','Mixed → deep'),'j')+hint(L('正为箭头方向，负为反向。内部交换在总收支中相消。','Positive follows arrows. Negative reverses them. Internal transfers cancel.')))+
 group(h3(L('温度扰动 · 相对工作点','Perturbations from reference')+' <small>K</small>')+dyn(L('大气快层','Fast layer'),'a')+dyn(L('混合层','Mixed layer'),'s')+dyn(L('深海','Deep ocean'),'d')+hint(L('全球平均模型，陆地与冰冻圈保留历史清单，未独立预报。','Global means. Land and ice are historical only.')));
}
function bankPanel(){
 return group(h3(L('地外能源储备','Space Energy Bank')+' <small>ZJ</small>')+dyn(L('可用功库存','Work inventory'),'bank','gold')+
 dyn(L('截获太阳能份额','Solar origin'),'bankSun')+dyn(L('地球外输份额','Earth origin'),'bankHeat')+
 dyn(L('累计漏损','Storage loss to date'),'cumLeak')+dyn(L('已送达 · 太阳 / 地球','Delivered · Sun / Earth'),'sources')+
 hint(L('将一个时代的温暖，留给另一个时代的寒冬。','Storing the warmth of one era for the winter of another.')))+
 group(h3(L('瞬时功率','Power')+' <small>TW</small>')+dyn(L('转换后入库','Charge'),'chargeTW')+dyn(L('实际提取','Withdrawal'),'withdrawTW')+dyn(L('地球实际吸收','Absorbed on Earth'),'backTW')+dyn(L('未入库与损失 → 太空','Rejected + losses → space'),'wasteTW'))+
 group(h3(L('未来技术假设','Speculative technology'))+['store','eff','loss','returnTW','delivery'].map(slider).join('')+
 hint(L('地球外输热按 300 → 250 K 的理想热机封顶，最多 16.67% 可转功。其余排往地外冷源。未扣运输、制冷与维护外功。','Exported heat uses a 300 → 250 K work ceiling of 16.67%. Waste escapes offworld. Transport, cooling and upkeep are excluded.'))+
 hint(L('寒冬模式只在期限后提款。库存不足时限量，提取后再入库。','Winter mode withdraws only after the switch. Delivery is stock-limited. Deposits follow withdrawal.'))+
 '<button class="action" id="empty">'+L('叠加同步零收集对照','Match with zero collection')+'</button>');
}
function historyPanel(){
 const b=run.summary,c=b.counts;
 const source=L('清单 '+c.inventory+' 年 · 代理 '+c.proxy+' 年 · 反推 '+c.reconstructed+' 年',c.inventory+' inventory · '+c.proxy+' proxy · '+c.reconstructed+' inferred');
 const fields=[['ocean','全深海洋','Ocean'],['upper','　0–700 m','　0–700 m'],['mid','　700–2000 m','　700–2000 m'],['deep','　2000–6000 m','　2000–6000 m'],['air','大气','Air'],['land','陆地','Land'],['ice','冰冻圈','Cryosphere']];
 const parts=b.parts?fields.map(([k,z,e])=>pair(L(z,e),fmt(b.parts[k],2,true),k==='ocean'?'cyan':'')).join('')+pair(L('2020 → 2025 未分项','2020 → 2025 unsplit'),fmt(b.unallocated,2,true),'gold'):
 hint(L('参考期超出四库覆盖，无法可靠分摊。可在上图逐年查看已有数据。','Reference extends beyond the joint inventory. Select a year above to inspect available values.'));
 return group(h3(L('历史储热 · 以 1971 为零点','Heat relative to 1971')+' <small>ZJ</small>')+
 '<canvas id="histPlot"></canvas><input id="histYear" aria-label="'+L('历史年份','History year')+'" type="range" min="1971" max="2025" value="2020"><div id="histValues"></div>'+
 hint(L('青色为四库清单，金色为 2021–24 海洋增量代理和 2025 区间反推。不可据此计算拼接处的逐年加速度。','Cyan inventory. Gold 2021–24 ocean proxy and 2025 interval estimate. Avoid interpreting splice acceleration.')))+
 group(h3(p.from+'–'+p.to+' · '+L('目标时期','Target'))+hint(source)+pair(L('参考期均值','Target mean'),fmt(b.target)+' ZJ')+pair(L('2025 估算','2025 estimate'),fmt(b.start)+' ZJ')+pair(L('初始差额','Starting gap'),fmt(run.gap)+' ZJ','cyan')+
 hint(L('2025 从 1978 年按 +0.72 W/m² 累积 47 年反推。2013–2025 评估均值 +1.12 W/m² 用于默认背景假设。','2025 inferred from 1978 with +0.72 W/m² over 47 years. The 2013–25 mean of +1.12 W/m² seeds the background assumption.')))+
 group(h3(L('2020 相对目标的分项','2020 vs target')+' <small>ZJ</small>')+parts+hint(L('海洋分层已包含在全深海洋中。','Ocean layers are included in the full depth total.'))+hint('<a href="data/provenance.html" target="_blank" rel="noopener">Earth Heat Budget v0.1 · IGCC</a>'));
}
