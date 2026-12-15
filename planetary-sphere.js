(() => {
  const svg = document.getElementById('planetary-sphere');
  if (!svg) return;
  const hero = svg.closest('.planetary-hero');
  if (!hero) return;
  const toggle = hero.querySelector('.planet-toggle');
  const subsystems = hero.querySelector('.planet-subsystems');
  const airSvg = document.getElementById('atmosphere-system');
  const oceanSvg = document.getElementById('ocean-system');
  const exchangeSvg = document.getElementById('energy-exchange');
  if (!toggle || !subsystems || !airSvg || !oceanSvg || !exchangeSvg) return;
  const ns = 'http://www.w3.org/2000/svg';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const radius = 210, cx = 300, cy = 300;
  const rad = Math.PI / 180, tilt = 0.28;
  const paths = [];
  const motion = document.querySelector(".scene-motion");
  const separate = document.querySelector(".scene-layers");
  let paused = false;
  const still = () => paused || reduced.matches;
  // Reuse the head preloads. Start all decoders before constructing the orbits.
  const mapNames = ['surface', 'clouds', 'lights'];
  const scriptURL = document.currentScript.src;
  const mapsReady = Promise.all(mapNames.map(async name => {
    const img = new Image();
    img.fetchPriority = 'high';
    img.src = new URL('earth-' + name + '.webp', scriptURL);
    try { await img.decode(); return img; }
    catch { return null; }
  }));

  function element(name, attrs, parent = svg) {
    const node = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.appendChild(node);
    return node;
  }
  // The latitude ticks intersect the limb of this tilted orthographic view.
  const latitudeScale = element('g', { class: 'planet-latitude-scale' });
  const latitudeMarks = [];
  for (let latitude = -70; latitude <= 70; latitude += 5) {
    const y = -Math.sin(latitude * rad) / Math.cos(tilt);
    const x = Math.sqrt(1 - y * y);
    const major = latitude % 30 === 0;
    const length = major ? 8 : (latitude % 10 === 0 ? 5 : 2.5);
    const tickRadius = radius + 5;
    element('line', { x1: cx + x * tickRadius, y1: cy + y * tickRadius,
      x2: cx + x * (tickRadius + length), y2: cy + y * (tickRadius + length),
      stroke: major ? '#506e86' : '#9ab0c1', 'stroke-width': major ? 1 : 0.8 }, latitudeScale);
    if (latitude === -30 || latitude === 0 || latitude === 30) {
      const node = element('text', { x: cx + x * (tickRadius + length + 4),
        y: cy + y * (tickRadius + length + 4) + 3, class: 'planet-latitude' }, latitudeScale);
      latitudeMarks.push({node, x: Number(node.getAttribute('x'))+14, y:Number(node.getAttribute('y'))});
      node.textContent = Math.abs(latitude) + '°' + (latitude < 0 ? 'S' : latitude > 0 ? 'N' : '');
    }
  }
  const geometryLayer = element('g', { class: 'planet-geometry', fill: 'none' });
  const lifeLayer = element('g', { class: 'planet-life' });
  function samples(fn, count = 100) {
    return Array.from({ length: count + 1 }, (_, i) => fn(i / count));
  }
  function project(lon, lat, rotation) {
    const a = (lon + rotation) * rad, b = lat * rad;
    const x = Math.cos(b) * Math.sin(a), y = Math.sin(b), z = Math.cos(b) * Math.cos(a);
    return [cx + radius * x, cy - radius * (y * Math.cos(tilt) - z * Math.sin(tilt)),
      y * Math.sin(tilt) + z * Math.cos(tilt)];
  }
  function drawSurface(points, rotation) {
    let d = '', previousPoint = null;
    for (const [lon, lat] of points) {
      const point = project(lon, lat, rotation);
      const visible = point[2] > 0, wasVisible = previousPoint && previousPoint[2] > 0;
      if (previousPoint && visible !== Boolean(wasVisible)) {
        const t = previousPoint[2] / (previousPoint[2] - point[2]);
        const x = previousPoint[0] + (point[0] - previousPoint[0]) * t;
        const y = previousPoint[1] + (point[1] - previousPoint[1]) * t;
        d += `${visible ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      if (visible) d += `${previousPoint ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`;
      previousPoint = point;
    }
    return d;
  }
  // The graticule lies on the visible surface; its equator has a distinct weight.
  function gridLine(points, equator = false) {
    const node = element('path', {
      stroke: equator ? '#3d607b' : '#526f88', 'stroke-opacity': equator ? 0.64 : 0.39,
      'stroke-width': equator ? 0.85 : 0.62, 'vector-effect': 'non-scaling-stroke'
    }, geometryLayer);
    paths.push({ node, points });
  }
  for (let lon = 0; lon < 360; lon += 30)
    gridLine(samples(t => [lon, -90 + 180 * t]));
  for (let lat = -60; lat <= 60; lat += 30)
    gridLine(samples(t => [-180 + 360 * t, lat], 180), lat === 0);
  // Tracks and satellites share the same tilted orbital plane and depth.
  const defs = element('defs', {});
  const halo = element('radialGradient', {id:'craft-halo'}, defs);
  element('stop', {offset:0, 'stop-color':'#c7deff','stop-opacity':.51},halo);
  element('stop', {offset:1, 'stop-color':'#bce4ff','stop-opacity':0},halo);
  const orbitMask = element('mask', { id: 'planet-orbit-clearance', maskUnits: 'userSpaceOnUse',
    x: 0, y: 0, width: 600, height: 600 }, defs);
  element('rect', { width: 600, height: 600, fill: '#fff' }, orbitMask);
  element('circle', { cx, cy, r: radius + 0.5, fill: '#000' }, orbitMask);
  const orbitalLayer = element('g', { class: 'planet-orbital-activity' }, lifeLayer);
  const shipLayer = element('g', { class: 'planet-ships' }, lifeLayer);
  function orbitPoint(angle, orbit) {
    const x = orbit.radius * Math.cos(angle);
    const y = orbit.radius * Math.sin(angle) * Math.cos(orbit.inclination);
    return [cx + x * Math.cos(orbit.roll) - y * Math.sin(orbit.roll),
      cy - x * Math.sin(orbit.roll) - y * Math.cos(orbit.roll),
      orbit.radius * Math.sin(angle) * Math.sin(orbit.inclination)];
  }
  const satellites = [
    { radius: 280, inclination: 68 * rad, roll: -21 * rad, period: 70, phase: 3.05 },
    { radius: 263, inclination: 59 * rad, roll: 42 * rad, period: 93, phase: -0.02 }
  ].map((orbit, index) => {
    // Beyond the limb a fine dashed track remains visible; the Earth occults
    // the far portion projected onto its disc.
    for (const back of [true, false]) {
      const points = samples(t => orbitPoint((back ? Math.PI : 0) + t * Math.PI, orbit), 120);
      const d = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
      const attrs = { d, fill: 'none', stroke: back ? '#d9ebff' : '#f0f7ff',
        'stroke-width': back ? .85 : .86, 'stroke-dasharray': back ? '1.6 4.2' : 'none',
        'stroke-opacity': back ? 0.65 : 0.69, 'stroke-linecap': 'round',
        'vector-effect': 'non-scaling-stroke' };
      if (back) attrs.mask = 'url(#planet-orbit-clearance)';
      else element('path', { ...attrs, stroke: '#7ecaff', 'stroke-width': 3, 'stroke-opacity': 0.15 }, orbitalLayer);
      element('path', attrs, orbitalLayer);
    }
    const carrier = element('g', {}, orbitalLayer);
    const node = element('g', { 'data-satellite': index + 1, stroke: '#cbe3fe',
      'stroke-width': 0.55, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, carrier);
    element('path', { d: 'M-2 0H2M0-1.6V-3.4', fill: 'none' }, node);
    element('circle', {cx: 0, cy: 0, r: 6, fill: 'url(#craft-halo)',stroke:'none'}, node);
    const wing = index === 0 ? 8.4 : 6.4;
    for (const side of [-1, 1]) {
      const panel = element('g', { transform: `scale(${side} 1)` }, node);
      element('path', { d: `M2.4 -2.05H${wing}v4.1H2.4Z`, fill: '#1e4a86' }, panel);
      const cell = (wing - 2.4) / 3;
      element('path', { d: `M${2.4 + cell} -1.8v3.6m${cell} -3.6v3.6M2.4 0H${wing}`,
        stroke: '#c5d9e8', 'stroke-width': 0.33 }, panel);
    }
    element('path', { d: index === 0
      ? 'M-1.45-1.8H1.45V1.8H-1.45ZM-1.5-3.6Q0-2.1 1.5-3.6'
      : 'M-1.5-1.3 0-2.1 1.5-1.3 1.5 1.7 0 2.3 -1.5 1.7ZM-1-3.1H1',
    fill: '#ffba7f' }, node);
    element('path', { d: 'M-.8 1.6 .9 1.6 .9 2.65 -.8 2.65Z', fill: '#9d7845', 'stroke-width': .36 }, node);
    return { ...orbit, carrier, node };
  });
  // Short closed routes stay in ocean basins; ship outlines are projected too.
  const shipOutlines = [
    [[6, 0], [3, -2.2], [-5, -2.2], [-6, -1.1], [-6, 1.1], [-5, 2.2], [3, 2.2], [6, 0]],
    [[3, 0], [1.6, -1.2], [-4.5, -1.2], [-4.5, 1.2], [1.6, 1.2], [3, 0]],
    [[-3.8, -1], [-1.5, -1], [-1.5, 1], [-3.8, 1], [-3.8, -1]]
  ];
  const boats = [[-34, 27], [75, -28]].map(([lon, lat], i) => ({ lon, lat,
    period: 96 + i * 16, phase: i * 2,
    wake: element('path', { fill: 'none', stroke: '#d9eaff', 'stroke-width': '0.65' }, shipLayer),
    node: element('path', { fill: 'none', stroke: '#f5f9ff', 'stroke-width': '0.86',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, shipLayer) }));
  function shipPosition(seconds, boat) {
    const angle = seconds * 2 * Math.PI / boat.period + boat.phase;
    return [boat.lon + 4 * Math.cos(angle), boat.lat + 2 * Math.sin(angle)];
  }
  // Original conceptual fluid atlas; these are visual periods, not model data.
  const exchangeInk = { momentum: '#eaf5ff', heat: '#ffad70', moisture: '#62e6ff' };
  function path(d, attrs, parent) {
    return element('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 1,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attrs }, parent);
  }
  const chineseLabels = {
    'Atmosphere': '大气',
    'Ocean': '海洋',
    'Surface': '表层',
    'Thermocline': '温跃层',
    'Deep ocean': '深海',
    'Upper': '高层大气',
    'Middle': '中层大气',
    'Lower': '低层大气',
    'Wind stress': '风应力',
    'Heat': '热量',
    'Moisture': '水分'
  };
  const useChineseLabels = document.documentElement.lang === 'zh-CN';
  airSvg.setAttribute('aria-label', useChineseLabels ? '高层、中层与低层大气的气流' : 'Flows in the upper, middle and lower atmosphere');
  exchangeSvg.setAttribute('aria-label', useChineseLabels ? '海气界面的风应力、热量与水分交换' : 'Wind stress, heat and moisture exchange at the sea surface');
  oceanSvg.setAttribute('aria-label', useChineseLabels ? '海洋表层、温跃层与深海的流动' : 'Ocean flow at the surface, in the thermocline and at depth');
  function label(text, x, y, parent, className = 'fluid-layer-label') {
    const node = element('text', { x, y, class: className }, parent);
    node.textContent = useChineseLabels ? (chineseLabels[text] ?? text) : text;
    return node;
  }
  const exchangeLayer = element('g', { class: 'atlas-exchange' }, exchangeSvg);
  const atlasRoutes = [];
  // World coordinates x, y and z run across, down, and into each control volume.
  // Only the interface is exploded. Water parcels keep a continuous vertical
  // coordinate spanning air, the enlarged gap, and the moving ocean surface.
  const smooth = (lo,hi,x) => phase(x,lo,hi);
  const tau = 2 * Math.PI;
  const { sin, cos, abs } = Math;
  const wrap = x => x - Math.floor(x);
  const projectBox = (x,y,z) => [8 + 156*x + 48*z, 29 + 140*y - 23*z];
  const airHeight = airSvg.viewBox.baseVal.height;
  const gap = exchangeSvg.viewBox.baseVal.height;
  const seaOrigin = airHeight + gap;
  const compact = matchMedia('(max-width: 850px), (pointer: coarse)').matches;
  const cloudMaps = [];
  const outline = new Path2D('M8 29L56 6H212V146L164 169H8Z');
  function field(svg) {
    // An older cached homepage contains SVGs without the positioning wrappers.
    if (svg.parentNode === subsystems) {
      const wrap = document.createElement('div');
      wrap.className = svg.getAttribute('class');
      svg.removeAttribute('class');
      svg.before(wrap);
      wrap.append(svg);
      if (svg===exchangeSvg) svg.style.overflow = 'visible';
    }
    const canvas = document.createElement('canvas');
    canvas.className = 'fluid-field';
    canvas.setAttribute('aria-hidden', 'true');
    const scale = compact ? 1.5 : 2;
    canvas.width = 220*scale;
    canvas.height = svg.viewBox.baseVal.height*scale;
    // Match the SVG viewBox even when a previous stylesheet is still cached.
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:61.11111%;height:100%';
    svg.style.position = 'relative';
    svg.before(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale,scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    return ctx;
  }
  const air = field(airSvg), sea = field(oceanSvg), contact = field(exchangeSvg);

  function volume(parent, ocean, names) {
    const box = element('g', { class: 'fluid-volume' }, parent);
    path(ocean ? 'M8 29V169H164L212 146V6M164 29V169' :
      'M8 29L56 6H212V146L164 169H8ZM8 29H164L212 6M164 29V169',
      { 'stroke-width': .8, opacity: ocean ? .4 : .46 }, box);
    if (!ocean) path('M56 6V146H212M56 146L8 169',
      { opacity: .18, 'stroke-dasharray': '2 3' }, box);
    const key = element('g', { class: 'fluid-key' }, parent);
    label(ocean ? 'Ocean' : 'Atmosphere', 239, 22, key, 'atlas-system-name');
    names.forEach((name, i) => {
      const y = [46, 90, 136][i];
      path('M195 ' + y + 'h35', { opacity: .65, 'stroke-width': .8 }, key);
      element('circle', { cx: 195, cy: y, r: 1.55, fill: 'currentColor' }, key);
      label(name, 239, y + 5, key);
    });
  }
  volume(airSvg, false, ['Upper', 'Middle', 'Lower']);
  volume(oceanSvg, true, ['Surface', 'Thermocline', 'Deep ocean']);

  // Illustrative, reversible wind. Integral gives parcel displacement so a
  // gust alters speed without teleporting the tracers. The surface lags.
  const wind = t => .78*cos(.19*t) + .22*cos(.48*t);
  const drift = t => .78/.19*sin(.19*t) + .22/.48*sin(.48*t);
  const evaporation = t => .18 + .65*abs(wind(t)) + .17*smooth(-1,1,cos(.47*t));
  const ascent = 4.6, maturation = 1.25;
  const condensate = t => evaporation(t-ascent);
  const rainfall = t => .16 + .84*smooth(.28,.87,condensate(t-maturation));
  const cloudX = t => 147 + 2.6*drift(t-1);
  const cloudBase = t => 94 + 3*sin(.45*t);
  const gustLag = .85;
  const heatUp = t => .25 + .39*evaporation(t) + .35*smooth(-1,1,cos(.35*t));
  const heatDown = t => .18 + .72*smooth(-1,1,-cos(.35*t));
  const airBase = projectBox(0,1,.5)[1] - airHeight;
  const seaTop = gap + projectBox(0,0,.5)[1];
  const channels = [];
  function channel(name, title, row, dash) {
    const ink = exchangeInk[name];
    const group = element('g', { class: 'exchange-channel', 'data-channel': name }, exchangeLayer);
    const y = 16 + 25*row;
    path('M216 ' + y + 'h15', { stroke: ink, 'stroke-width': 1.75, 'stroke-dasharray': dash }, group);
    label(title, 239, y + 5, group, 'atlas-exchange-label');
    channels.push({group,row});
    return (id, start, end, up, strength) => {
      const track = element('g', { class: 'atlas-flow', 'data-flow': id, 'data-layer': name }, group);
      const line = path('', { stroke: ink, 'stroke-width': 1.32, 'stroke-dasharray': dash }, track);
      const arrow = path('', { class: 'flow-direction', stroke: ink }, track);
      const marker = element('circle', { r: 1.45, fill: ink }, track);
      const stress = name === 'momentum';
      if (stress) line.setAttribute('vector-effect','non-scaling-stroke');
      const a = up ? seaTop : airBase, b = up ? airBase : seaTop;
      // Only the connecting line crosses the gap. Its arrow is tangential
      // to the sea surface, contracting through zero as the wind reverses.
      line.setAttribute('d', stress ?
        `M${start} ${a} C53 ${a} 53 ${a} 53 12 V76 Q53 ${b} ${end-8} ${b} H${end}` :
        `M${start} ${a} C${start+3} 40 ${end-3} 46 ${end} ${b}`);
      const x = (start+end)/2, sign = up ? -1 : 1;
      arrow.setAttribute('d', stress ? `M${end-6} ${b-3}L${end} ${b}l-6 3` :
        `M${x-3} ${43-sign*6}L${x} 43l3 ${-sign*6}`);
      let points;
      atlasRoutes.push(t => {
        if (!points) {
          const len = line.getTotalLength();
          points = samples(p => line.getPointAtLength(len*p),128);
        }
        const amount = strength(t);
        if (stress) {
          const scale = Math.tanh(6*wind(t));
          track.setAttribute('transform',`translate(53 0) scale(${scale} 1) translate(-53 0)`);
        }
        const f = 128*wrap(t/[3.4,4.3,up ? 3.12 : 1.5][row] + start*.13);
        const i = Math.floor(f);
        for (const axis of ['x','y']) marker.setAttribute('c'+axis,
          points[i][axis]+(points[i+1][axis]-points[i][axis])*(f-i));
        marker.style.opacity = Math.min(1,f/6,(128-f)/6).toFixed(2);
        track.style.opacity = (.55+.45*amount).toFixed(2);
        line.style.opacity = (.65+.26*amount).toFixed(2);
      });
    };
  }
  channel('momentum','Wind stress',0,'none')('wind-stress',32,74,false,t=>abs(wind(t)));
  const heat = channel('heat','Heat',1,'5 4');
  heat('heat-to-ocean',85,87,false,heatDown);
  heat('heat-to-air',106,105,true,heatUp);
  const water = channel('moisture','Moisture',2,'.6 4');
  water('evaporation',125,123,true,evaporation);
  water('precipitation',163,164,false,t=>rainfall(t-.7));

  // Deterministic parcel seeds also yield a complete still composition.
  let seed = 241;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
  const parcels = Array.from({length: 256}, () => ({
    u:random(), v:random(), z:random(), s:random(), a:random()*tau
  }));
  function stroke(ctx, ink, alpha, width) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = ink;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function streak(ctx, ink, alpha, width, point, segments = 8) {
    ctx.beginPath();
    for (let j=0; j<=segments; j++) {
      const [x,y] = point(j/segments);
      if (j) ctx.lineTo(x,y); else ctx.moveTo(x,y);
    }
    stroke(ctx,ink,alpha,width);
  }
  function gradient(ctx, y, bottom, stops) {
    const g = ctx.createLinearGradient(0,y,0,bottom);
    for (const [position,color] of stops) g.addColorStop(position,color);
    return g;
  }
  function wash(ctx, x,y,w,h, color, alpha) {
    ctx.save();
    ctx.translate(x,y); ctx.scale(w,h);
    const light = ctx.createRadialGradient(0,0,0,0,0,1);
    light.addColorStop(0,color); light.addColorStop(1,'transparent');
    ctx.globalAlpha = alpha; ctx.fillStyle = light; ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function makeCloud(index) {
    // Bake a shallow volume once. The inclined light ray and view ray cross
    // different parts of the turbulent density before reaching each voxel.
    const cloud = document.createElement('canvas');
    const w = cloud.width = 200, h = cloud.height = 90;
    const ctx = cloud.getContext('2d',{willReadFrequently:true}), pixels = ctx.createImageData(w,h);
    const thin = index === 2;
    const cells = [
      [[39,64,29,11],[61,55,24,21],[83,64,27,11],[100,44,32,31],[128,51,29,25],[160,62,31,12]],
      [[32,52,27,10],[61,39,22,20],[93,50,32,14],[147,48,23,24],[172,54,18,10]],
      [[56,51,49,16],[103,41,61,20],[156,42,39,14]]
    ][index];
    let seed = [214,239,245][index];
    const field = new Float32Array(4096);
    for (let i = 0; i < field.length; i++) {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
      field[i] = seed / 2147483648 - 1;
    }
    function noise(x,y) {
      const i = x|0, j = y|0, k = (j*71+i) & 4095;
      const a = x-i, b = y-j;
      return (1-b)*((1-a)*field[k]+a*field[(k+1)&4095]) +
        b*((1-a)*field[(k+71)&4095]+a*field[(k+72)&4095]);
    }
    const light = new Float32Array(w*h).fill(1);
    const alpha = new Float32Array(w*h), radiance = new Float32Array(w*h);
    const density = new Float32Array(w*h).fill(-2);
    for (const [cx,cy,rx,ry] of cells) {
      const left = Math.max(0,cx-2*rx), right = Math.min(w,cx+2*rx);
      for (let y = Math.max(0,cy-2*ry); y < Math.min(h,cy+2*ry); y++) {
        const profile = 1-((y-cy)/ry)**2;
        for (let x = left; x < right; x++) {
          const p = y*w+x;
          density[p] = Math.max(density[p],profile-((x-cx)/rx)**2);
        }
      }
    }
    for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p++) {
      const base = density[p];
      if (base < -.95) continue;
      const u = x*(thin ? .017 : .062), v = y*(thin ? .19 : .083)+u*.26;
      density[p] = base*.68 - index*.17 + .43*noise(u,v) + .3*noise(2*u,2*v) +
        .2*noise(4*u,4*v) + .14*noise(8*u,8*v) + .09*noise(16*u,16*v);
    }
    for (let z = 0; z <= 14; z++) {
      for (let y = h-1; y >= 0; y--) for (let x = w-1; x >= 0; x--) {
        const p = y*w+x;
        const sun = x < 3 || y < 4 ? 1 : light[p-4*w-3];
        const d = density[p] - ((z-7)/8)**2;
        if (d < -.55) { light[p] = sun; continue; }
        const u = x*.13+z*.37, v = y*.14+z*.21;
        const a = Math.min(.61, Math.max(0,d+.49*noise(u,v)+.21*noise(3*u,3*v))*(thin ? .19 : .65));
        light[p] = sun*(1-a*.54);
        radiance[p] += a*(sun-radiance[p]);
        alpha[p] += a*(1-alpha[p]);
      }
    }
    for (let p = 0; p < alpha.length; p++) {
      if (!alpha[p]) continue;
      const l = radiance[p]/alpha[p];
      const x = p%w, y = (p/w)|0;
      pixels.data[p*4] = 85+178*l;
      pixels.data[p*4+1] = 121+152*l;
      pixels.data[p*4+2] = 165+119*l;
      pixels.data[p*4+3] = 255*alpha[p]*Math.min(1,x/9,y/8,(w-1-x)/9,(h-1-y)/8);
    }
    ctx.putImageData(pixels,0,0);
    return cloud;
  }

  // The upper jet, return flow, and boundary layer have different shear.
  // A vertical recirculation turns up over the moisture source and subsides
  // downstream. Fade at open boundaries instead of drawing wraparound lines.
  function atmosphere(t) {
    air.save();
    air.clip(outline);
    air.fillStyle = gradient(air,6,169,[[0,'#457abe52'],[.43,'#477ab942'],[1,'#78c1fd55']]);
    air.fill(outline);
    air.fillStyle = '#a3ddff17';
    air.fill(new Path2D('M8 29L56 6H212L164 29Z'));
    air.fillStyle = '#02163722';
    air.fill(new Path2D('M164 29L212 6V146L164 169Z'));
    wash(air,64,64,82,90,'#74b5ff',.23);
    wash(air,150,117,42,65,'#76cfff',.14+.2*rainfall(t));
    const n = compact ? 74 : 106;
    for (let i=0; i<n; i++) {
      const {u,v,z,s,a} = parcels[i], layer = i%3;
      const w = [t*.152, -t*.09, drift(t)*.185][layer];
      const head = wrap(u+w*(.84+.3*s));
      const length = .06+.27*s;
      const alpha = (.18+.48*v)*smooth(0,.15,head)*smooth(0,.15,1-head);
      const offset = layer===2 ? -.04 : .02;
      streak(air,'#def3ff',alpha,.35+.48*s,f=>{
        const x = head+(f-.5)*length;
        const wave = sin(6*x + 2*z - .61*w);
        const y = [.14,.46,.84][layer]+offset + (v-.5)*.106 +
          .046*wave + .012*sin(13*x+a+.38*t) + (layer===1 ? .051*cos(x*8-z+t*.23) : 0);
        return projectBox(x,y,z);
      });
    }
    for (let i=118; i<166; i++) {
      const {u,v,z,s} = parcels[i];
      const angle = tau*u+t*(.54+.18*v);
      streak(air,'#cbeaff',.13+.31*s,.45+.38*s,f=>{
        const theta = angle-1.28*(1-f), r = .69+.31*v;
        return projectBox(.36+.28*r*cos(theta)+.043*sin(t*.76+z*3+theta*2),
          .635-.261*r*sin(theta)+.036*sin(3*theta+z*4+t*.36), z);
      },14);
    }
    function bank(index,x,base,w,h,opacity) {
      air.globalAlpha = opacity;
      air.drawImage(cloudMaps[index],x-w/2,base-h*.8,w,h);
    }
    // Wind shear advects distinct wisps past the main convective column.
    for (let i=0; i<4; i++) {
      const q = wrap(i/4+t/39);
      bank(2,300*q-40,44+8*cos(i*4+t*.29),112,23,.72*(1-cos(tau*q))*.5);
    }
    const mass = condensate(t), x = cloudX(t), base = cloudBase(t);
    bank(1,68+10*cos(.32*t),78+3*sin(.35*t),105,37,.76);
    bank(2,112+6*sin(.4*t),61,142,26,.49);
    bank(0,x-8+5*cos(t*.5),base-4,117,39+24*mass,.61+.32*mass);
    bank(1,x+4*sin(.85*t),base+5,86,28+9*mass,.68);
    // Newly condensed filaments grow into the illuminated upwind edge.
    for (let i=0; i<6; i++) {
      const f = wrap(i/6+t/6.8), v = parcels[i].v;
      bank(i%2,122+f*(x-120)+(v-.5)*33,base+10-f*20,24+f*37,12+22*f,
        sin(Math.PI*f)*(.2+.57*mass));
    }
    bank(1,42+4*drift(t),121+3*cos(.46*t),78,26,.65);
    air.restore();
  }

  // Short waves respond to the wind, swell continues across reversals.
  // Integrate the signed wind rather than multiplying a changing speed by t.
  function surfaceAt(t) {
    const velocity = wind(t-gustLag);
    const chop = .24+.76*abs(velocity), travel = drift(t-gustLag);
    const short = travel*4.6, fine = travel*7.8;
    return (x,z) => {
      const swell = sin(.089*x+4*z-t*1.72 + .53*cos(6*z-.031*x+t*.42));
      const cross = cos(.159*x-7*z-t*2.1+.71*swell);
      const wrinkle = sin(.231*x+11*z-short+.64*cross+.31*cos(.13*x-5*z+t));
      return 1.19*swell + .79*cross + chop*(1.17*wrinkle +
        .38*sin(.43*x-17*z-fine+1.23*swell)+.27*cos(.55*x+27*z-fine*1.16+1.7*cross));
    };
  }
  // Rasterize a height mesh from back to front. Resolve occlusion and shade
  // each patch by its slope, with small capillary glints on the sunlit side.
  const surface = document.createElement('canvas');
  const meshScale = compact ? 1.5 : 2;
  surface.width = meshScale*220; surface.height = meshScale*36;
  const surf = surface.getContext('2d');
  const mesh = surf.createImageData(surface.width,surface.height);
  const ridge = new Int16Array(surface.width);
  function drawWaves(level, t) {
    const bytes = mesh.data, width = mesh.width;
    const rows = compact ? 44 : 64;
    bytes.fill(0);
    ridge.fill(-1);
    for (let j=rows; j>=0; j--) {
      const z = j/rows;
      const left = Math.round((8+48*z)*meshScale), end = left+156*meshScale;
      let previous = level((left-1)/meshScale,z);
      for (let i=left; i<end; i++) {
        const x = i/meshScale, h = level(x,z);
        const y = Math.round((29-23*z+h)*meshScale);
        const slope = (h-previous)*meshScale;
        previous = h;
        const flicker = sin(1.71*x+53*z-t*3.2+h)+cos(1.17*x-85*z+t*3.7-2*h);
        const skylight = smooth(-.53,.43, slope+.09*flicker);
        const glint = smooth(.41,.92,slope+.17*flicker-.046*h);
        const foam = smooth(1.42,3.2,-h+.26*flicker);
        const light = Math.max(glint,.78*foam);
        const r = 5+36*skylight+189*light;
        const g = 67+99*skylight+91*light;
        const b = 130+82*skylight+54*light;
        const top = ridge[i]<0 ? y : Math.min(y,ridge[i]);
        for (let k=top; k<=y; k++) {
          const p = 4*(i+k*width);
          bytes[p] = r; bytes[p+1] = g; bytes[p+2] = b; bytes[p+3] = 250;
        }
        ridge[i] = y;
      }
    }
    surf.putImageData(mesh,0,0);
    sea.globalAlpha = 1;
    sea.drawImage(surface,0,0,220,36);
    streak(sea,'#b2f7ff',.77,.8,f=>{
      const x = 8 + 156*f;
      return [x,29+level(x,0)];
    },96);
  }

  // Depth-dependent stratification, tilted eddies and slow overturning.
  // z also changes along an eddy so the far side recedes behind the core.
  function ocean(t, level) {
    sea.save();
    sea.clip(outline);
    sea.fillStyle = gradient(sea,8,169,[
      [0,'#25b5dae8'],[.21,'#057cbeec'],[.46,'#0b478ad9'],[.71,'#0a336bdc'],[1,'#041836ee']
    ]);
    sea.fill(outline);
    const transmission = gradient(sea,22,125,[[0,'#8cffff75'],[1,'#519aff00']]);
    sea.fillStyle = transmission;
    for (let i=0; i<36; i++) {
      const {u,v,s,a} = parcels[i];
      const x = 8+u*185 + 4*sin(t*1.28+a);
      sea.globalAlpha = .12+.29*v;
      sea.beginPath();
      sea.moveTo(x,17);
      sea.lineTo(x+2+6*s,17);
      sea.lineTo(x+55+22*s,135);
      sea.lineTo(x+41,135);
      sea.fill();
    }
    // Internal waves displace closely spaced density layers together.
    function depth(x,z) {
      return .37+.052*sin(6*x+.7*z-t*.4)+.019*sin(13*x-2*z+t*.58);
    }
    for (let i=0; i<25; i++) {
      const z = parcels[i].z;
      const y = (i/24-.5)*.26;
      const point = x => projectBox(x,depth(x,z)+y,z);
      streak(sea,'#62eaff',.05+.16*(1-abs(y)*6),.48+parcels[i].s,point,40);
    }
    // Wind-driven mixed layer above a return flow and an abyssal cell.
    const shift = drift(t-gustLag);
    for (let i=0; i<(compact ? 135 : 205); i++) {
      const {u,v,z,s,a} = parcels[i];
      const top = i%3===0, deep = i%3===1;
      const head = wrap(u + (top ? .124*shift : deep ? .019*t : -.041*t)*(.75+.45*v));
      const alpha = (.11+.52*s)*smooth(0,.12,head)*smooth(0,.12,1-head);
      streak(sea,deep ? '#90cffe' : '#abfaff',alpha,.38+.59*v,f=>{
        const x = head + (f-.5)*(.045+.21*s);
        const y = top ? .12+.114*(v-.5)+.017*sin(x*19+3*z-t*1.6) :
          deep ? .827+.066*sin(7*x-2*z-t*.26)+.099*(v-.5) :
          depth(x,z)+.046*sin(a+t*.39)+.01*cos(x*20+3*z);
        return projectBox(x,y,z+.031*sin(x*5+a+t*.35));
      });
    }
    for (let i=0; i<63; i++) {
      const {u,z,s,v,a} = parcels[i];
      const angle = tau*u+t*(.16+.09*v);
      streak(sea,'#7be0ff',.14+.39*v,.42+.46*s,f=>{
        const p = angle-1.07*(1-f);
        const x = .5+(.36+.105*s)*cos(p);
        const y = .56+(.24+.087*s)*sin(p)+.022*sin(x*10+t*.31+a);
        return projectBox(x,y,z);
      },14);
    }
    for (let k=0; k<2; k++) {
      const dir = k ? -1 : 1;
      const cx = (k ? .69 : .305) + .036*sin(.31*t+k*2);
      const cy = (k ? .35 : .52) + .043*cos(.35*t+k);
      const size = (k ? .16 : .21)*(1+.12*sin(.54*t+k));
      const [px,py] = projectBox(cx,cy,.52);
      wash(sea,px,py,45,26,'#26dbee',.25);
      wash(sea,px,py,19,11,'#051947',.64);
      for (let i=0; i<(compact ? 52 : 73); i++) {
        const {u,v,s,z} = parcels[79*k+i];
        const angle = tau*u+dir*t*(.53+.41*(1-v));
        const radius = size*(.15+.88*v);
        streak(sea,i%4 ? '#85efff' : '#d1faff',.16+.47*s,.36+.59*s,f=>{
          const q = angle-dir*(1-f)*(.44+1.64*s);
          const r = radius*(1.18-.35*f+.064*sin(3*q+t*.48));
          return projectBox(cx+r*cos(q), cy+.4*r*sin(q)+.09*r*cos(q)+.021*(z-.5),
            .5-1.48*r*sin(q)+.09*(z-.5));
        },13);
      }
    }
    for (const {u,v,z,a} of parcels) {
      sea.globalAlpha = .07+.46*v;
      sea.fillStyle = '#bcefff';
      const [x,y] = projectBox(wrap(u+.022*t*cos(a)),.09+.87*wrap(z+.017*sin(t*.42+a)),v);
      sea.fillRect(x,y,.5+v*.53,.5+v*.53);
    }
    sea.globalAlpha = 1;
    sea.fillStyle = '#0015374d';
    sea.fill(new Path2D('M164 29L212 6V146L164 169Z'));
    sea.restore();
    drawWaves(level,t);
  }

  // The same parcels cross all three canvases. At contact each falling
  // streak becomes a short, expanding capillary ring at its actual landing.
  function waterCycle(t, level) {
    const layers = [[air,0,airHeight],[contact,airHeight,gap],[sea,seaOrigin,36]];
    function segment(x,y,dx,dy,ink,alpha,width) {
      for (const [ctx,offset,h] of layers) {
        if (y+Math.max(0,dy)<offset || y+Math.min(0,dy)>offset+h) continue;
        ctx.beginPath();
        ctx.moveTo(x,y-offset);
        ctx.lineTo(x+dx,y-offset+dy);
        stroke(ctx,ink,alpha,width);
      }
    }
    for (const [ctx,y] of layers) {
      wash(ctx,123,seaOrigin+16-y,24,41,'#8bffff',.35*evaporation(t));
      wash(ctx,105,seaOrigin+19-y,16,21,'#ffae78',.44*heatUp(t));
      wash(ctx,87,seaOrigin+17-y,14,20,'#ffc297',.37*heatDown(t));
      wash(ctx,cloudX(t-.6),164-y,21,80,'#79ccff',.17*rainfall(t-.6));
    }
    for (let i=0; i<(compact ? 74 : 106); i++) {
      const {u,v,z,s,a} = parcels[i];
      const f = wrap(u+t/ascent);
      const release = t-ascent*f;
      const y = seaOrigin + 29 - z*23;
      const x = 123+(v-.5)*16;
      const height = y+level(x,z);
      const rise = q => [
        x+sin(7*q+a+t*.79)*(1+3*q) + (cloudX(t)-x)*q**4,
        height+(cloudBase(t)-height)*q
      ];
      const [px,py] = rise(f), [tx,ty] = rise(f*.976);
      if (i%8===0) {
        for (const [ctx,offset,h] of layers) {
          if (py>offset-15 && py<offset+h+15) {
            wash(ctx,px,py-offset,5+f*6,15,'#79ecff',.14*evaporation(release));
          }
        }
      }
      segment(px,py,tx-px,ty-py,'#a2fdff',(.15+.49*s)*evaporation(release)*smooth(0,.12,1-f),.52+.5*s);
    }
    for (let i=0; i<(compact ? 110 : 166); i++) {
      const {u,v,z,s} = parcels[i];
      const fall = 1.26+.44*s;
      const age = wrap(u+t/(fall+.79))*(fall+.79);
      const release = t-age;
      const strength = rainfall(release);
      const base = cloudBase(release) - v*4;
      const x0 = cloudX(release)+(v+u-1)*34;
      const x1 = x0 + 9*wind(release);
      const d = Math.max(z,.08,(x1-163)/48);
      const f = Math.min(1,age/fall);
      const y = 29-23*d+level(x1,d);
      const alpha = (.18+.5*s)*strength;
      if (f<1) {
        segment(x0+(x1-x0)*f,base+(seaOrigin+y-base)*f,
          (x0-x1)*.031,-Math.min(4+5*s,age*110),'#bfefff',alpha,.42+.34*s);
      } else if (s>.64) {
        const q = (age-fall)/.79;
        sea.beginPath();
        sea.ellipse(x1,y,.55+q*7,.31+q*2.1,0,0,tau);
        stroke(sea,'#e5ffff',Math.min(1,1.6*alpha)*(1-q),.95-.42*q);
      }
    }
  }

  function renderSystems() {
    if (progress.air<=0) return;
    const t = fluidTime;
    while (cloudMaps.length<3) cloudMaps.push(makeCloud(cloudMaps.length));
    for (const ctx of [air,contact,sea]) {
      ctx.globalAlpha = 1;
      ctx.clearRect(0,0,220,airHeight);
    }
    const level = surfaceAt(t);
    atmosphere(t);
    if (progress.ocean>0) ocean(t,level);
    waterCycle(t,level);
    if (progress.exchange>0) {
      for (const {group,row} of channels) {
        group.style.opacity = phase(progress.exchange,.16*row,.68+.16*row).toFixed(3);
      }
      for (const updateRoute of atlasRoutes) updateRoute(t);
    }
  }

  // One reversible playhead controls both directions, without queued stage callbacks.
  const timeline = { earthEnd: 850, airEnd: 1410, oceanEnd: 1630, end: 2320 };
  const layout = hero.closest('main.content') || hero;
  const progress = { earth: 0, air: 0, ocean: 0, exchange: 0 };
  let fluidTime = 3.3;
  let playhead = 0, targetOpen = false, hoverTimer = null;
  let state = 'RESTING', hovering = false, suppressHover = false;
  function phase(time, start, end) {
    const t = Math.max(0, Math.min(1, (time - start) / (end - start)));
    return t * t * (3 - 2 * t);
  }
  function syncProgress() {
    progress.earth = phase(playhead, 0, timeline.earthEnd);
    progress.air = phase(playhead, 510, timeline.airEnd);
    progress.ocean = phase(playhead, 730, timeline.oceanEnd);
    progress.exchange = phase(playhead, timeline.oceanEnd - 80, timeline.end);
    layout.style.setProperty('--earth-progress', progress.earth.toFixed(5));
    for (const name of ['air', 'ocean', 'exchange']) {
      hero.style.setProperty(`--${name}-progress`, progress[name].toFixed(5));
    }
    hero.style.setProperty('--exchange-label-progress', phase(playhead, 1800, timeline.end).toFixed(5));
    const next = !targetOpen ? (playhead === 0 ? 'RESTING' : 'RESTORE')
      : playhead < timeline.earthEnd ? 'APPROACH'
      : playhead < timeline.airEnd ? 'ATMOSPHERE_SEPARATION'
      : playhead < timeline.oceanEnd ? 'OCEAN_SEPARATION'
      : playhead < timeline.end ? 'SYSTEM_CONNECTION' : 'INTERACTION';
    state = next;
    hero.dataset.state = next;
    toggle.setAttribute('aria-expanded', String(targetOpen));
    separate.setAttribute('aria-expanded', String(targetOpen));
    subsystems.setAttribute('aria-hidden', String(progress.air + progress.ocean + progress.exchange === 0));
  }
  function requestDirection(open) {
    targetOpen = open;
    if (still()) playhead = open ? timeline.end : 0;
    syncProgress();
    if (still()) render(elapsed / 1000);
    else update();
  }
  function open() { requestDirection(true); }
  let pinned = false;
  function close() { pinned = false; clearTimeout(hoverTimer); requestDirection(false); }
  hero.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = true;
    clearTimeout(hoverTimer);
    if (!still() && !suppressHover) hoverTimer = setTimeout(open, 140);
  });
  hero.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'mouse') return;
    hovering = false;
    suppressHover = false;
    clearTimeout(hoverTimer);
    if (!pinned) hoverTimer = setTimeout(close, 200);
  });
  function changeView(event) {
    clearTimeout(hoverTimer);
    if (targetOpen && hovering && !pinned && playhead < timeline.earthEnd &&
        event.currentTarget === toggle && event.detail > 0) {
      // A click can land during the initial mouse hover. Pin the opening view.
      pinned = true;
    } else if (targetOpen) { suppressHover = hovering; close(); }
    else { pinned = true; open(); }
  }
  toggle.addEventListener('click', changeView);
  separate.addEventListener('click', changeView);
  motion.addEventListener('click', () => {
    paused = !paused;
    motion.setAttribute('aria-pressed', String(paused));
    hero.classList.toggle('is-paused', paused);
    update();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.defaultPrevented && targetOpen
        && (hovering || pinned || hero.contains(document.activeElement))) {
      event.preventDefault();
      suppressHover = hovering;
      close();
    }
  });
  hero.addEventListener('focusout', event => {
    if (!hero.contains(event.relatedTarget) && !hovering && !pinned) close();
  });
  syncProgress();

  // Orthographic ray/sphere intersection, with the same tilt and meridian as
  // project(). NASA Blue Marble composites are illustrative, never live weather.
  // A smaller CPU projection uses the same maps if WebGL is unavailable.
  // Precompute the view and illumination once. Only longitude changes per frame.
  function softwareEarth(canvas, maps) {
    const size = canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);
    const [surface, clouds, lights] = maps.map(img => {
      const temp = document.createElement('canvas');
      temp.width = 1024; temp.height = 512;
      const sample = temp.getContext('2d');
      if (img) sample.drawImage(img, 0, 0, 1024, 512);
      return sample.getImageData(0, 0, 1024, 512).data;
    });
    const uv = new Int32Array(size * size).fill(-1);
    const daylight = new Float32Array(uv.length), limb = new Float32Array(uv.length);
    const scale = 2.25 / size;
    for (let i = 0; i < uv.length; i++) {
      const x = (i % size + .5) * scale - 1.125;
      const y = 1.125 - (Math.floor(i / size) + .5) * scale;
      const z2 = 1 - x*x - y*y;
      if (z2 < 0) continue;
      const z = Math.sqrt(z2);
      const lat = Math.asin(y*Math.cos(tilt) + z*Math.sin(tilt));
      const lon = Math.atan2(x, z*Math.cos(tilt) - y*Math.sin(tilt));
      uv[i] = (Math.min(511, Math.floor(256-lat*512/Math.PI)) << 10) |
        (Math.floor(512+lon*512/Math.PI) & 1023);
      daylight[i] = smooth(-.21, .64, -.79*x+.62*y+.44*z);
      limb[i] = (1-z)**3;
    }
    let last = -Infinity;
    return (rotation, seconds) => {
      if (seconds - last < .09) return;
      last = seconds;
      const offset = Math.round(rotation * 1024/360), drift = Math.round(seconds*1024/720);
      const pixels = image.data;
      for (let i = 0; i < uv.length; i++) {
        const p = uv[i];
        if (p < 0) continue;
        const k = 4*((p & ~1023) | ((p-offset) & 1023));
        const c = clouds[4*((p & ~1023) | ((p-offset-drift) & 1023))]/255;
        const d = daylight[i], glow = limb[i], day = .085+.96*d;
        const city = Math.max(0,lights[k]-27)*(1-d)*(1-.8*c);
        const land = day*(1-c)*.84, cloud = day*c*240;
        pixels[4*i] = surface[k]*land + cloud + 4 + city*1.5 + glow*92;
        pixels[4*i+1] = surface[k+1]*land + cloud + 10 + 22*d + city*.85 + glow*164;
        pixels[4*i+2] = surface[k+2]*land + cloud + 26 + 52*d + city*.3 + glow*238;
        pixels[4*i+3] = 255;
      }
      ctx.putImageData(image,0,0);
    };
  }

  function createGlobe() {
    const canvas = toggle.querySelector('.earth-disc');
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false,
      depth: false, preserveDrawingBuffer: false, premultipliedAlpha: true });
    let program, orientation, drift, ready = false, longitude = -121, time = 0;
    let fallback, observer;
    function reveal(renderer) {
      if (!reduced.matches) toggle.style.transition = 'opacity .42s ease-out';
      toggle.dataset.renderer = renderer;
      toggle.classList.add('textured');
      toggle.style.removeProperty('opacity');
      // Warm one small volume per idle callback, after the globe's first draw.
      function warm() {
        if (cloudMaps.length===3) return;
        cloudMaps.push(makeCloud(cloudMaps.length));
        if (cloudMaps.length<3) requestIdleCallback(warm);
      }
      if ('requestIdleCallback' in window) requestIdleCallback(warm);
    }
    async function useSoftware() {
      const maps = await mapsReady;
      if (fallback || !maps.some(Boolean)) return;
      observer?.disconnect();
      const next = canvas.cloneNode(false);
      fallback = softwareEarth(next, maps);
      fallback(longitude, time);
      canvas.replaceWith(next);
      reveal('2d');
    }
    const vertex = `
      attribute vec2 point;
      varying vec2 pos;
      void main() { pos=point; gl_Position=vec4(point,0.,1.); }`;
    const fragment = `
      precision highp float;
      varying vec2 pos;
      uniform sampler2D surface, clouds, lights;
      uniform float angle, shift;
      const float pi = 3.14159265;
      const float tilt = ${tilt};
      void main(){
        vec2 p = pos * 1.125;
        float d = length(p);
        // Leave a fully clear annulus before the square viewport ends at 1.125.
        if (d >= 1.116) { gl_FragColor = vec4(0.); return; }
        vec3 n = vec3(p, sqrt(max(0., 1.-d*d)));
        vec3 sun = normalize(vec3(-.79,.62,.44));
        float light = dot(n, sun);
        float arc = clamp(.44+.7*light, .08, 1.);
        vec3 blue = vec3(.16,.52,1.);
        vec3 edge = mix(blue,vec3(.71,.92,1.),arc*arc);
        if (d>1.) {
          float h = (d-1.)*100.;
          float glow = (.72*exp(-h*1.04)+.27*exp(-h*.28)) * (.28+.72*arc);
          glow *= 1. - smoothstep(6.5,11.6,h);
          gl_FragColor = vec4(mix(edge,blue,smoothstep(0.,1.7,h))*glow,glow);
          return;
        }
        float lat = asin(clamp(n.y*cos(tilt) + n.z*sin(tilt), -1., 1.));
        float lon = atan(n.x, n.z*cos(tilt) - n.y*sin(tilt)) - angle;
        vec2 uv = vec2(.5 + lon/(2.*pi),.5-lat/pi);
        vec3 land = texture2D(surface,uv).rgb;
        float water = 1. - smoothstep(.04,.16,land.g*.7+land.r*.3);
        vec3 ground = mix(land*.82+vec3(.018,.061,.106), vec3(.017,.13,.31)+.26*land, water);
        vec2 cp = uv-vec2(shift,0.);
        float c = texture2D(clouds,cp).r;
        float relief = c - texture2D(clouds,cp+vec2(.00065,.0013)).r;
        float shadow = texture2D(clouds,cp-vec2(.0018,.0024)).r;
        float day = smoothstep(-.25,.79,light);
        float sunlit = smoothstep(-.17,.32,light);
        float spec = pow(max(0.,dot(n,normalize(sun+vec3(0.,0.,1.)))),44.);
        ground += vec3(.41,.49,.52)*water*spec;
        ground *= 1.-.48*shadow;
        vec3 weather = vec3(.93,.98,1.)*(.92+.55*relief);
        vec3 color = mix(ground,weather,clamp(c*1.18,0.,.97));
        color *= .065+.44*sunlit+.58*day;
        color += vec3(.006,.035,.094)+vec3(.015,.066,.125)*day;
        float night = max(0.,texture2D(lights,uv).r-.105);
        color += vec3(1.55,.86,.29)*night*(1.-sunlit)*(1.-c*.8);
        float rim = 1.-n.z;
        color += (vec3(.02,.17,.44)+vec3(.08,.25,.4)*arc)*pow(rim,2.);
        color = mix(color,edge,clamp(pow(rim,7.)*(.41+.95*arc),0.,1.));
        gl_FragColor = vec4(color,1.);
      }`;
    function shader(type, code) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    function renderGlobe(rotation, seconds) {
      longitude = rotation; time = seconds;
      if (fallback) return fallback(rotation, seconds);
      if (!ready) return;
      gl.uniform1f(orientation, (rotation % 360) * rad);
      gl.uniform1f(drift, seconds / 720);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    function resize() {
      const size = Math.min(1120, Math.round(canvas.clientWidth * Math.min(2, Math.max(1.35, devicePixelRatio))));
      if (size < 1 || canvas.width === size) return;
      canvas.width = canvas.height = size;
      gl.viewport(0,0,size,size);
      renderGlobe(longitude,time);
    }
    async function setup() {
      if (!gl) return useSoftware();
      program = gl.createProgram();
      gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
      gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
      const point = gl.getAttribLocation(program,'point');
      gl.enableVertexAttribArray(point);
      gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
      const maps = await mapsReady;
      if (fallback || !maps.every(Boolean) || gl.isContextLost()) return useSoftware();
      maps.forEach((map,i) => {
        gl.activeTexture(gl.TEXTURE0+i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,map);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.uniform1i(gl.getUniformLocation(program,mapNames[i]),i);
      });
      orientation = gl.getUniformLocation(program,'angle');
      drift = gl.getUniformLocation(program,'shift');
      resize();
      ready = true;
      renderGlobe(longitude,time);
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) return useSoftware();
      reveal('webgl');
    }
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      ready = false;
      useSoftware();
    });
    if (gl && 'ResizeObserver' in window) {
      observer = new ResizeObserver(resize);
      observer.observe(canvas);
    }
    setup().catch(useSoftware);
    return renderGlobe;
  }
  const projection = createGlobe();

  function render(seconds) {
    const rotation = -121 + seconds * 360 / 134;
    projection(rotation,seconds);
    for (const item of paths) {
      item.node.setAttribute('d', drawSurface(item.points, rotation));
    }
    const positions = [];
    satellites.forEach(satellite => {
      const angle = seconds * 2 * Math.PI / satellite.period + satellite.phase;
      const [x, y, z] = orbitPoint(angle, satellite);
      positions.push([x,y]);
      const [nextX, nextY] = orbitPoint(angle + 0.005, satellite);
      const heading = Math.atan2(nextY - y, nextX - x) / rad;
      // Apply the mask outside the translated glyph, in the SVG's coordinates.
      if (z < 0) satellite.carrier.setAttribute('mask', 'url(#planet-orbit-clearance)');
      else satellite.carrier.removeAttribute('mask');
      satellite.node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${heading.toFixed(2)}) scale(2.1)`);
    });
    for (const mark of latitudeMarks) {
      const dist = Math.min(...positions.map(([x,y]) => Math.hypot(x-mark.x, y-mark.y)));
      mark.node.style.opacity = phase(dist,35,52);
    }
    boats.forEach(boat => {
      const [lon, lat] = shipPosition(seconds, boat);
      const [nextLon, nextLat] = shipPosition(seconds + 0.05, boat);
      const cosLat = Math.cos(lat * rad);
      const heading = Math.atan2(nextLat - lat, (nextLon - lon) * cosLat);
      const localPoint = ([x, y]) => [
        lon + (x * Math.cos(heading) - y * Math.sin(heading)) / (radius * rad * cosLat),
        lat + (x * Math.sin(heading) + y * Math.cos(heading)) / (radius * rad)
      ];
      const depth = project(lon, lat, rotation)[2];
      const fade = Math.max(0, Math.min(1, depth / 0.12));
      // Project hull, deck and cabin separately to retain foreshortening at the limb.
      boat.node.setAttribute('d', shipOutlines.map(outline => drawSurface(outline.map(localPoint), rotation)).join(''));
      boat.node.setAttribute('stroke-opacity', (fade * 0.78).toFixed(2));
      const wake = samples(t => localPoint([-12 + 5.2 * t, 0.2 * Math.sin(t * Math.PI)]), 12);
      boat.wake.setAttribute('d', drawSurface(wake, rotation));
      boat.wake.setAttribute('stroke-opacity', (fade * 0.2).toFixed(2));
    });
    if (state !== 'RESTING') renderSystems();
  }
  let frame = 0, last = 0, elapsed = 0, previous = null, inView = true;
  function tick(now) {
    if (!inView || document.hidden || still()) { frame = 0; previous = null; return; }
    const delta = previous === null ? 0 : Math.min(now - previous, 100);
    elapsed += delta;
    previous = now;
    const next = Math.max(0, Math.min(timeline.end, playhead + (targetOpen ? delta : -delta)));
    if (next !== playhead) {
      playhead = next;
      syncProgress();
    }
    if (progress.air>0) fluidTime += delta/1000;
    if (now - last >= (compact ? 45 : 33)) { render(elapsed / 1000); last = now; }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    if (still() || document.hidden || !inView) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      previous = null;
      if (still()) {
        clearTimeout(hoverTimer);
        playhead = targetOpen ? timeline.end : 0;
        syncProgress();
        render(elapsed / 1000);
      }
    } else if (!frame) {
      previous = null;
      frame = requestAnimationFrame(tick);
    }
  }
  render(0);
  reduced.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }).observe(hero);
  }
  update();
})();
