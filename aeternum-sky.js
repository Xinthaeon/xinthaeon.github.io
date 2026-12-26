// Project illustration only. Neither geometry nor pulse speed is a simulation output.
// Orthographic projection of the website's three NASA Blue Marble textures.
// The lunar relief is made from layered noise and synthetic impact craters.
(() => {
  'use strict';
  const canvas = document.querySelector('.ae-sky');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const base = document.currentScript.src;
  const button = document.querySelector('.ae-key button');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const {min, max, sqrt, sin, cos, PI, floor, abs, exp} = Math;
  const tau = 2 * PI;
  const clamp = x => max(0, min(1, x));
  const smooth = x => (x = clamp(x), x*x*(3-2*x));
  const random = seed => () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const sheet = (w,h) => Object.assign(document.createElement('canvas'), {width:w, height:h});
  const sky = sheet(1,1);
  const stars = sky.getContext('2d');
  const paths = [];
  let maps, scale, visible = true, paused = still.matches, frame = 0, last = 0, time = 1.6;

  async function texture(name) {
    const img = new Image();
    img.src = new URL('earth-' + name + '.webp', base);
    await img.decode();
    const c = sheet(2048,1024).getContext('2d');
    c.drawImage(img,0,0,2048,1024);
    return c.getImageData(0,0,2048,1024).data;
  }

  function glow(c,x,y,r,color,alpha=1) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, 'rgba(' + color + ',' + alpha + ')');
    g.addColorStop(.23, 'rgba(' + color + ',' + alpha*.45 + ')');
    g.addColorStop(1, 'rgba(' + color + ',0)');
    c.fillStyle = g;
    c.fillRect(x-r,y-r,r*2,r*2);
  }

  // Only rasterize the visible portion of the globe, and only on resize.
  function earth(x,y,r) {
    const [land,clouds,lights] = maps;
    const a = max(0, floor((x-r)*scale)), b = max(0, floor((y-r)*scale));
    const w = sky.width-a, h = sky.height-b;
    const pixels = stars.getImageData(a,b,w,h), p = pixels.data;
    const tilt = -.58, ct = cos(tilt), st = sin(tilt);
    for (let j=0; j<h; ++j) {
      const v = (y-(b+j+.5)/scale)/r;
      for (let i=0,k=4*j*w; i<w; i++,k+=4) {
        const u = ((a+i+.5)/scale-x)/r;
        const rr = u*u + v*v;
        if (rr>=1) continue;
        const z = sqrt(1-rr);
        const lat = Math.asin(v*ct+z*st);
        const lon = Math.atan2(u,z*ct-v*st)+2.27;
        const ix = 4*((min(1023,floor(512-lat*1024/PI)) << 11) | (floor(1024+lon*1024/PI)&2047));
        const light = -.67*u+.63*v-.47*z;
        const day = smooth((light+.16)/.62);
        const cloud = clouds[ix]/255;
        const night = max(0,lights[ix]-20)*(1-day)*(1-cloud*.87);
        const wh = cloud*(.045+.95*day)*243;
        const ocean = (.05+.95*day)*(1-cloud);
        const glow = (1-z)**4;
        const blue = exp(-7*z*z);
        p[k]   = 3 + land[ix]*ocean*.75 + wh*.92 + 1.36*night + 115*glow + blue*13;
        p[k+1] = 10+ land[ix+1]*ocean*.98 + wh + .86*night + 171*glow + blue*63 + day*8;
        p[k+2] = 23+ land[ix+2]*ocean*1.23 + wh + .42*night + 220*glow + blue*109 + day*30;
        p[k+3] = 255;
      }
    }
    stars.putImageData(pixels,a,b);
    // Slender sunlit atmosphere and the flare where the sun grazes the limb.
    const rim = stars.createRadialGradient(x,y,r*.987,x,y,r*1.13);
    for (const [s,color] of [[0,'#418cff00'],[.083,'#c5f5ffcf'],[.099,'#67cfffdb'],
      [.13,'#489dff91'],[.34,'#247eff49'],[1,'#1057eb00']]) rim.addColorStop(s,color);
    stars.fillStyle = rim;
    stars.beginPath(); stars.arc(x,y,1.13*r,0,tau); stars.fill();
    const sx = x-.64*r, sy = y-sqrt(1-.64**2)*r;
    stars.save(); stars.globalCompositeOperation = 'lighter';
    glow(stars,sx,sy,.24*r,'255,122,47',.42);
    glow(stars,sx,sy,.08*r,'255,174,79',.82);
    stars.translate(sx,sy); stars.rotate(-.695); stars.scale(1,.085);
    glow(stars,0,0,.27*r,'255,207,122',.91);
    stars.restore();
  }

  function moon(x,y,r) {
    const rand = random(6231);
    const n = Math.ceil(2*r*scale), disc = sheet(n,n), c = disc.getContext('2d');
    const pixels = c.createImageData(n,n), p = pixels.data;
    const rock = new Float32Array(n*n);
    for (let cells=4; cells<n; cells*=2) {
      const size = cells+1, noise = Float32Array.from({length:size**2},()=>rand()-.5);
      for (let j=0; j<n; ++j) for (let i=0; i<n; ++i) {
        const u = i/n*cells, v = j/n*cells, s = floor(u)+size*floor(v);
        const a = smooth(u%1), b = smooth(v%1);
        rock[i+j*n] += ((1-b)*((1-a)*noise[s]+a*noise[s+1])+
          b*((1-a)*noise[s+size]+a*noise[s+size+1])) * (cells<=8 ? .84 : .29);
      }
    }
    for (let k=0;k<310;k++) {
      const a = rand()*n, b = rand()*n, rad = 1+rand()**5*n*.063;
      for (let j=max(0,floor(b-1.3*rad));j<min(n,b+1.3*rad);j++) {
        for (let i=max(0,floor(a-1.3*rad));i<min(n,a+1.3*rad);i++) {
          const u=(i-a)/rad,v=(j-b)/rad,d=sqrt(u*u+v*v);
          rock[i+j*n] += (.19-.31*u-.12*v)*exp(-65*(d-1)**2)+(u*.26-.13)*smooth((1-d)*5);
        }
      }
    }
    for (let j=0; j<n; j++) for (let i=0; i<n; i++) {
      const a = 2*(i+.5)/n-1, b = 2*(j+.5)/n-1, rr = a*a+b*b;
      if (rr>1) continue;
      const z=sqrt(1-rr), k=i+j*n;
      const s = max(0,-.88*a-.37*b+.29*z+.064*rock[k]);
      const value = (185+rock[k]*108+(rand()-.5)*43) * s**.45 + (1-z)**3*31;
      p[4*k]=12+value*1.03; p[4*k+1]=21+value; p[4*k+2]=35+value*.93;
      p[4*k+3]=255*clamp((1-rr)*n*.26);
    }
    c.putImageData(pixels,0,0);
    glow(stars,x,y,r*2.35,'165,204,255',.15);
    stars.drawImage(disc,x-r,y-r,r*2,r*2);
  }

  function transfer(points,gold) {
    const [a,b,c,d] = points;
    const at = t => {
      const u = 1-t;
      return a.map((a,i) => a*u**3 + 3*b[i]*u*u*t + 3*c[i]*u*t*t + d[i]*t**3);
    };
    stars.beginPath(); stars.moveTo(...a); stars.bezierCurveTo(...b,...c,...d);
    stars.lineWidth = gold ? 1.35 : .95;
    stars.strokeStyle = gold ? '#ffd498dd' : '#a0ddffcc';
    stars.shadowBlur = 8; stars.shadowColor = stars.strokeStyle;
    stars.stroke(); stars.shadowBlur = 0;
    paths.push({at, gold});
  }

  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!maps || !w || !h) return;
    scale = min(2,devicePixelRatio,2400/w);
    sky.width = canvas.width = Math.round(w*scale);
    sky.height = canvas.height = Math.round(h*scale);
    stars.scale(scale,scale);
    const rand = random(2206);
    for (let i=0;i<w*h/810;i++) {
      const x=rand()*w, y=rand()*h, t=rand()**5;
      if ((x<.5*w || y<90) && rand()<.62) continue;
      stars.fillStyle='rgba(211,231,255,'+(.13+t*.72)+')';
      stars.beginPath(); stars.arc(x,y,.32+t*.7,0,tau); stars.fill();
      if (t>.96) glow(stars,x,y,5,'120,178,255',.28);
    }
    const small=w<=800, space=small?min(.75*w,28*parseFloat(getComputedStyle(document.documentElement).fontSize)):h;
    const r = small ? min(.7*w,.94*space) : min(.4*w,.69*h);
    const ex = small ? .81*w : .895*w, ey = h+(small ? .34 : .18)*r;
    const mx = ex-(small ? .84 : .65)*r, my = ey-(small ? 1.145 : 1.19)*r;
    const mr=.145*r;
    glow(stars,ex-.36*r,ey-.72*r,r*.69,'26,105,210',.32);
    // Reference orbits sweep behind Earth. The two lit curves denote outbound and return paths.
    const orbit = stars.createLinearGradient(w*.38,0,w*.61,0);
    orbit.addColorStop(0,'#97c9e600'); orbit.addColorStop(1,'#97c9e634');
    for (const q of [1.06,1.24,1.6]) {
      stars.beginPath(); stars.ellipse(ex,ey,r*q*1.06,r*q,-.62,0,tau);
      stars.strokeStyle = small ? '#97c9e61a' : orbit; stars.lineWidth=.72;
      if (q===1.24) stars.setLineDash([1.5,6]);
      stars.stroke(); stars.setLineDash([]);
    }
    earth(ex,ey,r);
    const port = [ex-.19*r,ey-.75*r];
    paths.length = 0;
    transfer([port,[ex+.39*r,ey-1.21*r],[mx+.54*r,my-.25*r],[mx+.14*r,my-.03*r]],true);
    transfer([[mx-.052*r,my+.132*r],[mx-.19*r,my+.49*r],[ex-.56*r,ey-.54*r],port],false);
    moon(mx,my,mr);
    glow(stars,...port,26,'255,182,88',.87);
    stars.beginPath(); stars.arc(...port,3.8,0,tau); stars.fillStyle='#fff6d8'; stars.fill();
    stars.beginPath(); stars.arc(...port,9,0,tau); stars.strokeStyle='#ffdea8ab'; stars.stroke();
    canvas.dataset.ready = 'true';
    paint();
  }

  function paint() {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(sky,0,0);
    ctx.scale(scale,scale);
    for (const {at,gold} of paths) {
      for (let j=0; j<2; ++j) {
        const t = (time/(gold ? 7.5 : 9.5)+j*.5+(gold ? .1 : 0))%1;
        const [x,y] = at(t);
        ctx.globalAlpha = min(1,t*20,(1-t)*20);
        glow(ctx,x,y,gold?16:12,gold?'255,169,57':'73,191,255',.97);
        ctx.beginPath(); ctx.arc(x,y,gold?2.35:1.9,0,tau);
        ctx.fillStyle=gold?'#fff6cb':'#daffff'; ctx.fill();
        ctx.globalAlpha=1;
      }
    }
  }

  function tick(now) {
    if (now-last>=40) {
      time += min(.1,(now-last)/1000); last=now;
      paint();
    }
    frame=requestAnimationFrame(tick);
  }
  function motion() {
    cancelAnimationFrame(frame);
    button.classList.toggle('paused',paused);
    button.setAttribute('aria-label',paused?button.dataset.play:button.dataset.pause);
    if (!paused && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  Promise.all(['surface','clouds','lights'].map(texture)).then(images=>{
    maps=images;
    new ResizeObserver(draw).observe(canvas);
    new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;motion()}).observe(canvas);
    button.hidden=false;
    button.addEventListener('click',()=>{paused=!paused;motion()});
    still.addEventListener('change',()=>{paused=still.matches;motion()});
    document.addEventListener('visibilitychange',motion);
  });
})();
