/* Conceptual illustration. The filaments and points are generated geometry,
   independent of the numerical case and its verification results. */
(() => {
  'use strict';

  // Track only the five major chapters, even when the current bookmark
  // is a case or planetary system nested inside one of them.
  const nav = [...document.querySelectorAll('.pfea-index a')];
  const sections = nav.map(link => document.getElementById(link.hash.slice(1)));
  const header = document.querySelector('.site-header');
  let active = -1, queued = false;
  function updateIndex() {
    queued = false;
    const line = header.getBoundingClientRect().bottom + 52;
    const next = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
      ? sections.length - 1
      : Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= line));
    if (next === active) return;
    nav[active]?.removeAttribute('aria-current');
    nav[next].setAttribute('aria-current', 'location');
    active = next;
  }
  function queueIndex() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(updateIndex);
  }
  addEventListener('scroll', queueIndex, {passive:true});
  addEventListener('resize', queueIndex);
  addEventListener('pageshow', queueIndex);
  updateIndex();

  const canvas = document.querySelector('.pfea-field canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const W = 1300, H = 940;
  const scale = Math.min(1.65, Math.max(1, canvas.parentElement.clientWidth * 1.2 * window.devicePixelRatio / W));
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = ctx.lineJoin = 'round';

  const {sin, cos, exp, PI} = Math;
  let seed = 28415;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const scatter = () => random() + random() + random() - 1.5;
  const blue = ['#063181', '#067af7', '#38c6ff', '#a5f3ff', '#f3ffff'];
  const fire = ['#881b21', '#ff5225', '#ff9e4a', '#ffdd99', '#fff8e6'];
  const trace = (points, color, width, opacity) => {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = opacity;
    ctx.stroke();
  };
  const dot = (x, y, radius, color, opacity) => {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.fillRect(x - radius / 2, y - radius / 2, radius, radius);
  };
  function haze(x, y, width, height, color, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, height);
    ctx.globalAlpha = opacity;
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function flare(x, y, palette, s) {
    haze(x, y, 48*s, 43*s, palette[1], .32);
    haze(x, y, 14*s, 14*s, palette[2], .72);
    haze(x, y, 62*s, 1.7*s, palette[3], .56);
    haze(x, y, 5*s, 5*s, palette[4], 1);
  }
  function gradient(x, y, u, v, colors) {
    const g = ctx.createLinearGradient(x, y, u, v);
    colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  }
  const plane = (y, u, v) => [650 + 251*u - 188*v, y + 74*u + 97*v];
  const corners = y => [[-1,1],[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => plane(y,u,v));

  // Construction lines for the two sides of the same control volume.
  function grid() {
    ctx.globalCompositeOperation = 'lighter';
    haze(640, 610, 620, 352, blue[1], .18);
    haze(740, 242, 475, 264, fire[1], .12);
    for (let i = 0; i < 2000; i++) {
      const x = random()*W, y = random()*H;
      dot(x, y, 2.1*random() + .3, (y < 385 ? fire : blue)[3], random()**3*.84);
    }
    for (const y of [196, 716]) {
      for (let i = -10; i <= 10; i++) {
        trace([plane(y,i/8,-1.5),plane(y,i/8,1.5)], blue[3], .82, .1);
        trace([plane(y,-1.5,i/8),plane(y,1.5,i/8)], blue[3], .82, .1);
      }
      ctx.setLineDash([3, 7]);
      trace(corners(y), blue[3], 1.3, .51);
      ctx.setLineDash([]);
      for (const [x, v] of corners(y).slice(0,4)) {
        trace([[x-8,v],[x+8,v]], blue[4], 1.2, .75);
        trace([[x,v-8],[x,v+8]], blue[4], 1.2, .75);
        trace([[x+22,v+3],[x+22,v-10]], blue[3], 1.1, .27);
      }
    }
    for (const [x,y] of corners(196).slice(0,4)) {
      ctx.setLineDash([4,8]);
      trace([[x,y-80],[x,y+585]], blue[3], 1, .46);
      ctx.setLineDash([]);
      for (let i=0; i<65; i++) {
        trace([[x,y+8*i],[x + (i%5 ? 5 : 11),y+8*i]], blue[3], 1, .36);
      }
    }
  }

  // A family of exterior streamlines frames the exploded view.
  function sweep(upper) {
    const palette = upper ? fire : blue;
    const path = (t, h, phase) => {
      const x = 710 + (upper ? 1 : -1) * t * 754;
      const a = sin(4*t + phase) * 102 + sin(11*t + phase*.6) * 26;
      const y = (upper ? 337 : 510) + (upper ? -1 : 1) * (t*258 + a + h * (94 + 64*sin(t*8)));
      return [x, y];
    };
    for (let i=0; i<260; i++) {
      const h = scatter()*.66, phase = h*1.2 + scatter()*.18 + (upper ? -.4 : -1.4);
      const points = [];
      for (let j=0; j<=100; j++) points.push(path(j/100, h, phase));
      trace(points, palette[i%4], .5 + random(), i%13 === 0 ? .35 : .014 + random()*.06);
      for (let j=0; j<20; j++) {
        const [x, y] = path(random(), h, phase);
        dot(x, y + 18*scatter(), .8+random()*1.75, palette[j%4], random()*.84);
      }
    }
  }

  // Two skewed surfaces. Twist the parameter grid around several local
  // centres, then displace it vertically before projecting onto the page.
  function surface(upper) {
    const palette = upper ? fire : blue;
    const y = upper ? 258 : 560, depth = upper ? 74 : 96;
    const turn = upper ? 1 : -1;
    const vortices = [
      [-.14*turn,.03,.39,6.6*turn], [.45*turn,-.36,.22,-4.2*turn],
      [.45*turn,.45,.23,-5.5*turn], [-.67*turn,-.38,.17,-3.5*turn],
      [-.54*turn,.55,.22,-4.7*turn], [.72*turn,-.03,.15,3.3*turn]
    ];
    function warp(u, v) {
      const edge = (1-u*u)*(1-v*v);
      for (const [a,b,r,w] of vortices) {
        const f = u-a, g = v-b;
        const angle = w*exp(-(f*f+g*g)/(r*r))*Math.min(1, edge*3);
        u = a + f*cos(angle) - g*sin(angle);
        v = b + f*sin(angle) + g*cos(angle);
      }
      const h = edge*(22*sin(7*u+5*v+sin(10*v)) + 8*sin(14*v-4*u) + 4*sin(19*u+11*v));
      return plane(y+h,u,v);
    }
    const cornersTop = corners(y), cornersBase = corners(y+depth);
    ctx.globalCompositeOperation = 'source-over';
    for (const i of [2,3]) {
      const a = cornersTop[i], b = cornersTop[i+1];
      const outline = [a,b,cornersBase[i+1],cornersBase[i],a];
      trace(outline, palette[2], 1.4, .85);
      ctx.fillStyle = gradient(...a,...b,[palette[0],'#05152e',palette[0]]);
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 145; k++) {
        const h = random()*depth;
        const wave = [];
        const phase = random()*.85;
        for (let j=0; j<=72; j++) {
          const t = j/72;
          const offset = sin(PI*t)*sin(h/depth*PI)*(11*sin(9*t+h*.065+phase) + 4*sin(19*t-h*.12));
          const px = a[0] + (b[0]-a[0])*t;
          const py = a[1] + (b[1]-a[1])*t + h + offset;
          wave.push([px,py]);
          if (random()<.17) dot(px,py,random()*2.3,palette[k%4],random()*.85);
        }
        trace(wave,palette[k%3],.65,random()**2*.34);
      }
      for (let k = 0; k <= 50; k++) {
        const px = a[0] + (b[0]-a[0])*k/50;
        const py = a[1] + (b[1]-a[1])*k/50;
        trace([[px,py],[px,py+depth]],palette[3],1,k%5 ? .09 : .26);
      }
      trace(outline,palette[3],1.2,.89);
      ctx.globalCompositeOperation = 'source-over';
    }
    trace(cornersTop,palette[3],1.6,.95);
    ctx.fillStyle = gradient(...cornersTop[0],...cornersTop[2],
      ['#09203a',palette[0],'#071633',palette[0],'#07213f']);
    ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    for (let i=0; i<420; i++) {
      const v = random()*2-1;
      const points = [];
      for (let j=0; j<=150; j++) {
        const u = (j/75)-1;
        const point = warp(u,v);
        points.push(point);
        if (random()<.22) dot(point[0], point[1]+scatter()*12, .6+random()**3*2.2, palette[i%5], random()*.78);
      }
      const intensity = .2 + .8*Math.abs(sin(13*v+sin(14*v)))**4;
      trace(points,palette[1],3.7,.046*intensity);
      trace(points,palette[i%4],.45+random()*.85,intensity*(.15 + random()*.65));
    }
    for (let i=-8; i<=8; i++) {
      trace([plane(y,i/8,-1),plane(y,i/8,1)],palette[4],.92,.12);
      trace([plane(y,-1,i/8),plane(y,1,i/8)],palette[4],.92,.12);
    }
    trace(cornersTop,palette[2],7,.18);
    trace(cornersTop,palette[4],1.55,.92);
    for (const [x, v] of cornersTop.slice(0,4)) flare(x,v,palette,.94);
    for (const [a,b,r] of vortices) {
      const [x,v] = plane(y,a,b);
      haze(x,v,r*540,r*238,palette[1],.22);
    }
  }

  // Suspended particles mark the space between the two fluid layers.
  function exchange() {
    for (let i=0; i<260; i++) {
      const [x,y] = plane(560,scatter()*.57,scatter()*.57);
      trace([[x,y-225],[x,y]],gradient(x,y-225,x,y,
        ['#ff752a','#ffac46','#fffbc6','#64e4ff']),.65+random()*.7,.012+random()*.14);
      for (let k=0; k<12; k++) {
        const t = random();
        dot(x+2*scatter(),y-225*t, .65+random()**3*3.3,(t>.45?fire:blue)[2+k%3], random()*.96);
      }
    }
    haze(665,472,277,188,fire[1],.14);
  }

  grid();
  sweep(false);
  sweep(true);
  surface(false);
  exchange();
  surface(true);
  canvas.parentElement.classList.add('has-field');
})();
