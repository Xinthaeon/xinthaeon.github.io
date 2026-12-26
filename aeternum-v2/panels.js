'use strict';
const $=id=>document.getElementById(id),L=(zh,en)=>lang==='zh'?zh:en;
const routes={B1:['B1 · 海洋温差取功','B1 · Ocean heat engine'],B2:['B2 · 新增红外通道','B2 · Additional infrared'],redirect:['B2 · 改道已有红外','B2 · Redirect existing IR'],dump:['B1 · 直接散向深空','B1 · Direct disposal'],A:['A · 轨道遮阳','A · Solar interception'],local:['月面就地采能','Lunar sunlight'],hybrid:['A + B1 · 混合','A + B1 · Combined']};
const reason={temperature:['温差不足','Insufficient temperature lift'],efficiency:['转换效率为零','Zero conversion'],pump:['泵耗抵消毛功','Pump demand'],flow:['海水流量','Seawater flow'],emitter:['辐射源功率','Emitter power'],link:['传输链路','Transfer link'],capacity:['容量或充能功率','Capacity or charge rate'],storage:['储存与转换','Storage or conversion'],charge:['充能功率','Charge power'],refuse:['月面拒收','Receiver closed'],route:['路径不匹配','Route mismatch'],solar:['太阳能捕获','Solar collection'],aperture:['几何截获','Geometric capture'],feedback:['辐射反馈','Radiative response'],none:['未触限','None']};
const num=(x,n=3)=>x==null||!Number.isFinite(x)?'—':Math.abs(x)<1e-13?'0':(Math.abs(x)>=1e5||Math.abs(x)<10**(-n)?x.toExponential(3):String(+x.toFixed(n))).replace('-','−');
const energy=x=>x==null?'—':Math.abs(x)>=.1||Math.abs(x)<1e-14?num(x,5)+' ZJ':Math.abs(x)>=.001?num(x*1000,4)+' EJ':num(x*1e6,4)+' PJ';
const pair=(a,b)=>'<div class="line"><span>'+a+'</span><b>'+b+'</b></div>';
const h=s=>'<h3>'+s+'</h3>',note=(s,c='')=>'<p class="'+c+'">'+s+'</p>';
const cols=(a,b)=>'<div class="cols"><div>'+a+'</div><div>'+b+'</div></div>';
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const link=(href,t)=>'<a target="_blank" rel="noopener" href="'+href+'">'+t+'</a>';
function ledger(b){
 const f=b.device,u=p.years*Lab.U,Z=x=>energy(x*u);
 const b2=['B2','redirect'].includes(p.route);
 const left=b2?
 pair(L('总发射或原有出射','Gross or existing IR'),Z(f.beam))+pair(L('月盘视因数','Disc view factor'),num(f.geo,8))+
 pair(L('回照','Back radiation'),Z(f.back))+pair(L('净截获热','Net captured heat'),Z(f.captured))+pair(L('免费输热毛功上界','Free transport work ceiling'),Z(f.ideal))+
 pair(L('发射面 / 散热面','Emitter / radiator'),num(f.sourceArea/1e6)+' / '+num(f.radiator/1e6)+' km²')+
 pair(L('维护功盈亏阈值','Support break-even'),num((f.ocean+f.ambient)*1e6)+' MW'):
 pair(L('热机毛功','Gross work'),Z(f.gross))+pair(L('冷端 → 深海','Cold rejection → deep'),Z(f.deep))+pair(L('取排水 → 深海','Discharge remix → deep'),Z(f.mix))+
 pair(L('泵耗 → 海洋','Pump heat → ocean'),Z(f.pump))+pair(L('输电、待机与大气损耗','Wiring, idle & sky losses'),Z(f.air))+
 pair(L('两路合计流量','Both water streams'),num(b.flow/1.025e9)+' Sv')+pair(L('盈亏平衡扬程','Break-even head'),num(f.headLimit)+' m');
 const right=pair(L('外部供功 → 地球','External work → Earth'),energy(b.external))+pair(L('实际穿越地球边界','Net outbound before auxiliary debit'),Z(f.exit))+
 pair(L('截获阳光 / 避免吸收','Sun intercept / avoided uptake'),Z(f.intercept)+' / '+energy(b.shortwave))+
 pair(L('月球本地阳光或原红外','Local sun or existing IR'),Z(f.diverted))+
 pair(L('中继耗能','Relay use'),Z(f.relayHeat))+pair(L('到达月面电力端','Lunar bus'),energy(b.received))+
 pair(L('到站未存入 → 太空','Rejected at Moon → space'),energy(b.received-b.stored))+pair(L('全部空间损失含拒收','All space losses incl. refusal'),energy(b.lost));
 const last=Lab.chain(p,24).at(-1);
 return cols(h(L('地球一侧','Earth boundary'))+left+pair(L('熵产生诊断','Entropy diagnostic'),num(f.entropy)+' W/K'),h(L('空间与月球','Space and Moon'))+right)+
 note(b2?L('新增红外假设原来没有的发射通道。把已有红外改道时，地球净少存为零。尚未证明如何打开额外通道或维持冷源。','Additional IR assumes new emitting modes. Rerouting existing emission gives zero additional cooling. Access to new modes and sink upkeep are unresolved.'):L('海水等质量互换只改变分层。泵耗回到两支水流。未发出的功在地球耗散。中继用能已含在空间损失内。','Equal-mass remix changes stratification. Pump heat returns to both streams. Unsent work heats Earth. Relay costs are already in space losses.'))+
 h(L('有限充放与双向在途','Finite charging and two-way transit'))+
 cols(pair(L('完整充能 / 提取','Cumulative charge / draw'),energy(last.charged)+' / '+energy(last.drawn))+pair(L('漏损 / 拒收','Leakage / rejected'),energy(last.leak)+' / '+energy(last.rejected)),
 pair(L('回地吸收 / 尚存','Absorbed / still stored'),energy(last.absorbed)+' / '+energy(last.stored))+pair(L('结束时间','End time'),num(last.t)+' yr'))+
 note(L('上方四项以集齐的同批库存为起点。这里从采集开始计时，持续扣损，按实际延迟传输。月壤取功率按名义开仓时的品位固定。事件序列随 JSON 导出。','The four meters use a completed batch. This event run counts decay from collection, with physical delays both ways. Rock conversion uses nominal opening quality. JSON contains all events.'));
}
function climatePanel(){
 const r=Lab.climate(p,48,120,true),summary=Lab.inv.summary(p.from,p.to);
 const body=h(L('同一背景强迫 · 采集后不回送','Matched forcing · collection only'))+
 note(L('蓝线为设备组相对目标的储热差，灰线为无设备组。少存量 = 无设备组 − 设备组。温度是模型扰动，0 K 不代表恢复了某个历史气候。','Blue shows the active stock gap and gray the control. Avoided heat equals control minus active. Zero temperature perturbation does not establish recovery of a historical climate.'))+
 '<canvas id="plot"></canvas>'+table([L('年','Year'),L('自身变化','Own ΔH'),L('少存量','Avoided'),L('净外输','Export'),L('辐射差','ΔTOA'),L('混合层 / 深海','Upper / deep')],[...new Set([1,p.years,50,100,120])].sort((a,b)=>a-b).map(t=>{const x=r[t];return [t,energy(x.delta),energy(x.avoided),energy(x.exported),energy(x.radiation),num(x.s,4)+' / '+num(x.d,4)+' K']}))+
 note(L('少存量 = 净外输 − 设备组额外吸收的净辐射。正负均允许。按每年 48 步积分，表中为年度采样。','Avoided = active export minus extra net radiative uptake. Either sign is allowed. Annual samples, 48 steps per year.'))+
 h(L('四个不同条件 · 年度采样','Four distinct conditions · annual samples'))+
 cols(pair(L('停止积热 · 净通量 ≤ 0','No accumulation · net ≤ 0'),when(r,x=>x.net<=1e-10))+pair(L('开始净失热 · 通量 < 0','Net loss · flux < 0'),when(r,x=>x.net< -1e-10)),
 pair(L('达到目标库存','Reached target stock'),when(r,x=>x.h<=1e-8))+pair(L('三层变化均 < 0.001 K/年','All three rates < .001 K/yr'),when(r,x=>Math.max(Math.abs(x.da),Math.abs(x.ds),Math.abs(x.dd))<.001)))+
 note(L('年份为首次满足的样本，未要求持续。参考期 ','First matching annual sample only. Reference ')+p.from+'–'+p.to+' · '+energy(summary.gap)+L('。2025 年由 1978 年与区间净通量反推，2021–24 为海洋代理。仅改变 1978–2025 通量到 0.55–0.90 W/m² 时，默认差额为 183.5–448.3 ZJ，并非差额置信区间。',' · 2025 inferred from 1978 and interval flux. 2021–24 use an ocean proxy. Varying only the 1978–2025 flux from 0.55 to 0.90 W/m² gives 183.5–448.3 ZJ for the default gap, a sensitivity range.'));
 const cycle=Lab.loop(p);
 $('report').innerHTML=body+(cycle?
 h(L('B1 回送对照 · 逐步采集后再开仓','B1 return experiment · time-varying collection'))+
 cols(pair(L('充毕库存','Stock at end of charging'),energy(cycle.afterCharge))+
 pair(L('开仓时间 / 库存','Opening year / stock'),num(cycle.open)+' yr / '+energy(cycle.afterHold))+
 pair(L('月面就地用功','Local lunar use'),energy(cycle.localWork)),
 pair(L('改为回地吸收','Alternative Earth absorption'),energy(cycle.absorbed))+
 pair(L('回送引起的净辐射变化','Return-induced net radiation'),energy(cycle.addedRadiation))+
 pair(L('第 '+cycle.horizon+' 年地球多存','Extra stock at year '+cycle.horizon),energy(cycle.extra)))+
 note(L('这里单独比较月面就地使用与回送入大气。按每步海温计算到站功率，充放期持续漏损。月壤假设开仓时均温，放电品位固定。','This pair compares lunar use with return to the atmosphere. Power follows ocean temperature, with continuous leakage. Rock is equilibrated at opening, with fixed discharge quality.')):'');
 const c=$('plot'),ctx=c.getContext('2d'),w=c.width=c.clientWidth*2,ht=c.height=c.clientHeight*2;
 const max=Math.max(1,...r.flatMap(x=>[x.h,x.control])),min=Math.min(0,...r.map(x=>x.h)),y=x=>ht-44-(ht-70)*(x-min)/(max-min);
 ctx.font='22px Segoe UI';ctx.fillStyle='#a3bacb';ctx.strokeStyle='#304459';ctx.lineWidth=2;
 for(let i=0;i<4;i++){let v=min+i*(max-min)/3;ctx.fillText(num(v,0),1,y(v)+6);ctx.beginPath();ctx.moveTo(85,y(v));ctx.lineTo(w,y(v));ctx.stroke()}
 for(const k of ['control','h']){
 ctx.strokeStyle=k==='h'?'#81daff':'#8497a8';ctx.lineWidth=k==='h'?3:5;ctx.beginPath();
 r.forEach((a,i)=>{const x=85+(w-130)*i/120;ctx.lineTo(x,y(a[k]));if(i%20===0)ctx.fillText(i,x-11,ht-8)});ctx.stroke()}
}
function when(rows,fn){const r=rows.find(fn);return r?r.t+' yr':L('未达到','Not reached')}
function storagePanel(b){
 return h(L('按来源分账 · 同一批次','Source attribution · same cohort'))+
 pair(L('海热 / 阳光 / 原有红外','Ocean / solar / existing IR'),[b.origin.ocean,b.origin.sun,b.origin.ambient].map(energy).join(' / '))+
 table([L('静置','Hold'),L('剩余能量','Energy'),L('可取功','Work'),L('月面用功','Local use'),L('回地吸收','Absorbed')],b.periods.map((x,i)=>[[L('月夜','Night'),'1 yr','10 yr','100 yr'][i],energy(x.remaining),energy(x.work),energy(x.delivered),energy(x.absorbed)]))+
 note(L('一个月夜取 14.765 天。月面使用和回地是互斥选项。功率限制只影响放电窗口内能交付的部分。所有寿命均为外推。','One lunar night is 14.765 days. Local use and return are alternatives. Discharge power limits delivery in the release window. All hold times are extrapolated.'))+
 '<div class="cols">'+['rock','chem'].map(kind=>{let a=Lab.assess({...p,kind,energy:b.stored});return '<div>'+h(kind==='rock'?L('月壤显热','Regolith heat'):L('可逆热化学','Thermochemical'))+
 pair(L('最低介质质量','Minimum mass'),num(a.mass)+' kg')+pair(L('开仓温度','Temperature'),num(a.temp)+' K')+
 pair(L('可逆功上界','Exergy ceiling'),energy(a.exergy))+pair(L('可提取功','Recoverable work'),energy(a.work))+pair(L('排热面积','Radiator'),num(a.radiator/1e6)+' km²')+
 (kind==='rock'?pair('UA',num(a.areaUA)+' W/K'):pair(L('反应净热比例','Net heat fraction'),'60%'))+'</div>'}).join('')+'</div>'+
 note(L('月壤取 900 J/kg/K，初温 900 K，按有限体降温积分可逆功。反应床取 773 K、1.35 MJ/kg × 77%，蒸汽代价消耗 40% 反应热。散热器假设背阴、发射率 0.9；不含容器与维护功。','Regolith uses 900 J/kg/K from 900 K with finite-body exergy. Reaction heat at 773 K uses 1.35 MJ/kg × 77% with 40% steam overhead. Shaded radiators assume emissivity 0.9. Containment and upkeep are excluded.'));
}
function comparePanel(){
 const options=['B1','dump','B2','redirect','A','local','hybrid'];
 const ocean=Lab.batch({...p,route:'B1'}),local=Lab.batch({...p,route:'local',shade:ocean.taken/(1361/4*Lab.W*Lab.U*p.years)});
 return h(L('相同外供上限 · 分开计算自然输入','Same auxiliary cap · natural inputs separate'))+
 table([L('路径','Route'),L('外供功','Auxiliary'),L('净外输','Export'),L('新阳光','Sunlight'),L('月库存','Stored'),L('可取功','Work')],options.map(route=>{
 const x=Lab.batch({...p,route}),f=x.device;return [L(...routes[route]),energy(x.external),energy(x.earth),energy((route==='local'?f.diverted:f.intercept)*p.years*Lab.U),energy(x.stored),energy(x.work)]}))+
 note(L('外供功上限为 ','External ceiling ')+num(p.ext)+' TW. '+L('地月链路与同一热机直接散热有相同主动净外输。月球多提供未来可用功，也要负担接收、排热、材料、待机和回传损耗。本地采能使用新阳光，不给地球降温。','At equal Earth-side settings, direct disposal and lunar delivery remove the same power. The Moon adds recoverable work, receivers, radiators, mass, standby and return losses. Lunar sunlight is new energy with no Earth cooling.'))+
 note(L('轨道与本地采能采用同一受光功率，使用太阳能分配滑杆调整。成本和辅助系统未配平，比较仅限所列边界。','Orbital and local solar share the same incident power. Adjust it with the solar control. Costs and facility overheads are not matched.'))+
 h(L('另做等毛输入对照','Separate equal-input comparison'))+
 pair(L('各自输入的海热或阳光','Heat or sunlight per route'),energy(ocean.taken))+
 pair(L('B1 / 就地采光 · 可取功','Work · B1 / lunar solar'),energy(ocean.work)+' / '+energy(local.work))+
 note(L('太阳能按 B1 实际取热量等量给入。这里固定外供上限，未匹配采集面积、能量品质、月夜或建造费用。','Here solar input equals actual B1 intake. The auxiliary cap is fixed. Area, energy quality, lunar night and construction costs are unmatched.'));
}
function basis(){
 return h(L('守恒与假设','Physics and assumptions'))+
 note(L('功率 × 时间 = 能量。1 TW 年 = 0.0315576 ZJ。B1 毛效率 = 相对效率 × [1 − (冷端 + 换热温差)/(热端 − 换热温差)]，最低为零。水泵功率按两路流量、净扬程与泵效率计算。纯 B 没有自动遮阳或太阳入库。','Power × time gives energy. 1 TW year = 0.0315576 ZJ. Gross B1 efficiency is a fraction of the Carnot bound at the exchanger temperatures. Pump power depends on both mass flows, net head and pump efficiency. Pure B has no active shade or solar deposit.'))+
 note(L('蓝线追踪海热路径，金线为阳光，灰线为损失。箭头、地月尺寸和时间为示意。热源位置无法证明所取的是历史增暖。所有传输参数为试算值，地月全链路尚无工程估计。','Blue traces ocean energy, gold sunlight, gray losses. Paths, distances and timing are schematic. An ocean source cannot identify historical warming. Link parameters are hypothetical. No full-chain engineering estimate is available.'))+
 h(L('证据能支持什么','What has been demonstrated'))+
 note(link('https://www.energy.gov/cmei/water/marine-energy-glossary','DOE · OTEC')+L(' 支持利用海水温差发电的原理。',' describes the ocean heat engine principle. ')+link('https://ntrs.nasa.gov/citations/20250009526','NASA · Lunar laser power')+L(' 讨论月面及月轨供电场景，未测量从地球出发的整条链路。',' studies lunar surface and orbital concepts without an Earth-to-Moon demonstration.'))+
 note(link('https://www.esa.int/articles/powering-the-future-with-lunar-soil','ESA · MESG')+L(' 为模拟月壤砖地面试验。',' tested bricks on Earth. ')+link('https://doi.org/10.1016/j.applthermaleng.2013.09.020','Schmidt et al.')+L(' 的约 20 kg 反应床与 10 次循环不能证明百年寿命。',' tested a roughly 20 kg reaction bed over ten cycles. Century survival is unknown.'))+
 note(link('legacy/sources.html',L('历史清单与 V1 参数','Inventory & V1 sources'))+' · '+link('legacy/credits.html','Solar System Scope · CC BY 4.0')+L(' · 月面为程序化地形。',' · Lunar relief is procedural.'))+
 note(L('将一个时代的温暖，留给另一个时代的寒冬。','Storing the warmth of one era for the winter of another.'));
}
function inversePanel(r){
 const m=goal==='moon',d=r.details;
 return h((r.possible?L('在给定假设下可达','Attainable under assumptions'):r.status==='bounded'?L('给定边界内无解','Unreachable within bounds'):L('扫描未找到解','No solution found in scan'))+' · '+L(...(reason[r.limit]||reason.route)))+
 note(m?L('反求集齐后静置 100 年的 1 ZJ 可取功。','Target 1 ZJ of work after holding a completed batch for 100 years.'):L('反求连续调节 50 年后储热差为零。采用三箱耦合，负的最大减量表示仍在积热。','Target zero stock gap after 50 years with feedback. A negative best reduction means continued warming.'))+
 cols(pair(L('目标','Target'),energy(d.target))+pair(m?L('最大可取功','Maximum work'):L('搜索最大减量','Best reduction'),energy(r.maximum))+
 pair(L('所需取热量','Required intake'),r.possible?energy(r.requiredQ):'—')+
 pair(L('忽略约束的线性外推','Linear extrapolation'),energy(d.unconstrainedQ))+
 pair(L('所需性能倍数','Required multiple'),num(r.neededGain)),
 pair(L('平均 / 峰值取热','Mean / peak'),num(r.avgTW)+' / '+num(r.peakTW)+' TW')+
 pair(L('总海水流量','Water flow'),num(r.flow/1.025e9)+' Sv')+
 pair(L('储能介质','Medium'),num(r.mass)+' kg')+pair(L('散热面积','Radiator'),num(r.area/1e6)+' km²')+
 pair(L('取热上限','Intake ceiling'),energy(d.capQ)))+
 (m&&d.needStored!=null?h(L('达到目标的必要条件 · 放宽限额','Necessary conditions with caps relaxed'))+
 cols(pair(L('起始库存 / 质量','Initial stock / mass'),energy(d.needStored)+' / '+num(d.needMass)+' kg')+
 pair(L('月面接收功率','Lunar bus power'),num(d.needChargeTW)+' TW')+
 pair(L('按当前上限所需到站比例','Bus fraction at cap'),d.neededBusFraction==null?'—':num(100*d.neededBusFraction)+'%'),
 pair(L('恒定取热功率','Constant intake'),num(d.unconstrainedTW)+' TW')+
 pair(L('海水流量','Water flow'),d.unconstrainedFlow==null?'—':num(d.unconstrainedFlow/1.025e9)+' Sv')+
 pair(L('放电窗口散热面','Release radiator'),num(d.needDischargeArea/1e6)+' km²')):'')+
 (d.atCap?note(L('满负荷时的到期差额 ','At-cap endpoint gap ')+energy(d.atCap.remainingGap)+' · '+L('净外输 ','active export ')+energy(d.atCap.exported)+' · '+L('辐射差 ','radiative response ')+energy(d.atCap.radiation)):'')+
 note(L('上方四项仍为当前正向实验。无解时列出最佳可达工况；线性外推仅作尺度参照。','Meters retain the forward experiment. Sizing reflects the best tested case when infeasible. Extrapolation is a scale only.'));
}
