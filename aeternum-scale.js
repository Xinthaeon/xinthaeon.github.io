// Four conceptual illustrations. The optical question is separate from B1.
// Geometry, waveforms, lighting and transitions are artistic, not model outputs.
(() => {
  'use strict';
  const canvas = document.getElementById('ae-scale');
  const range = document.getElementById('ae-zoom');
  const view = canvas?.getContext('2d', { alpha: false });
  if (!view || !range) return;

  const stops = [0, 45, 75, 100];
  const buttons = [...document.querySelectorAll('button[data-ae-zoom]')];
  const descriptions = [...document.querySelectorAll('[data-ae-scene]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { min, max, abs, sin, cos, PI, floor, exp, sqrt } = Math;
  const tau = 2 * PI;
  const clamp = n => min(1, max(0, n));
  const ease = t => (t = clamp(t), t*t*(3-2*t));
  let seed = 2303;
  const rand = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const grain = Float32Array.from({length: 65536}, rand);
  function noise(x, y) {
    const a = floor(x), b = floor(y), u = ease(x-a), v = ease(y-b);
    const i = a&255, j = (a+1)&255, k = (b&255)<<8, l = ((b+1)&255)<<8;
    return (1-v)*((1-u)*grain[k+i]+u*grain[k+j]) + v*((1-u)*grain[l+i]+u*grain[l+j]);
  }

  // Draw in CSS pixels. Only the two pictures participating in a dissolve
  // need backing stores. The range itself is the only timeline.
  let c, w, h, unit;
  function colors(gradient, stops) {
    for (const [t, color] of stops) gradient.addColorStop(t, color);
    return gradient;
  }
  function linear(x, y, X, Y, ...stops) {
    return colors(c.createLinearGradient(x,y,X,Y), stops);
  }
  function fill(color) {
    c.fillStyle = color;
    c.fillRect(0,0,w,h);
  }
  function oval(x,y,rx,ry,color,stroke,width=1) {
    c.beginPath(); c.ellipse(x,y,rx,ry,0,0,tau);
    if (color) { c.fillStyle = color; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function path(points,color,width=0) {
    c.beginPath(); c.moveTo(...points[0]);
    for (let i=1; i<points.length; i++) c.lineTo(...points[i]);
    if (width) { c.lineWidth = width; c.strokeStyle = color; c.stroke(); }
    else { c.fillStyle = color; c.fill(); }
  }
  function glow(x,y,r,color,power,stretch=1) {
    c.save(); c.translate(x,y); c.scale(1,stretch);
    c.fillStyle = colors(c.createRadialGradient(0,0,0,0,0,r),
      [[0,'rgba('+color+','+power+')'], [.28,'rgba('+color+','+power*.34+')'], [1,'rgba('+color+',0)']]);
    c.fillRect(-r,-r,2*r,2*r);
    c.restore();
  }
  function light(x,y,r) {
    glow(x,y,12*r,'255,169,72',.58);
    glow(x,y,23*r,'255,194,97',.7,.043);
    oval(x,y,r,r,'#fffae0');
  }
  function stars() {
    fill(linear(0,0,0,h,[0,'#02050c'],[1,'#102033']));
    for (let i=0; i<w*h/670; i++) {
      const x = rand()*w, y = rand()*h, m = rand()**5;
      c.globalAlpha = .21+.75*m;
      oval(x,y,.35+m*.7,.35+m*.7,'#e3f0ff');
      if (m>.86) glow(x,y,6,'161,210,255',.36);
    }
    c.globalAlpha = 1;
  }

  function optical() {
    fill(linear(0,h,w,0,[0,'#040913'],[.48,'#09213b'],[1,'#144866']));
    glow(.65*w,.06*h,.7*w,'10,147,229',.26);
    for (let i=0; i<35; i++) {
      const x = w*rand()*1.45;
      path([[x,0],[x+w*rand()*.07,0],[x-.52*w,h],[x-.67*w,h]],'#a5f5ff04');
    }
    for (let i=0; i<w*h/360; i++) {
      const x = w*rand(), y = h*rand(), r = .25+rand()**6*2;
      oval(x,y,r,r,'#b8ebff44');
    }
    function molecule(x,y,r,angle,alpha) {
      c.save(); c.translate(x,y); c.rotate(angle); c.globalAlpha=alpha;
      function atom(x,y,q,blue) {
        const sheen = colors(c.createRadialGradient(x-q*.46,y-q*.57,0,x,y,q),
          [[0,'#ebffff'],[.15,blue?'#69d4fa':'#ddecf7'],[.46,blue?'#207cbe':'#749abd'],
            [.8,blue?'#062245':'#253041'],[.95,'#18405a'],[1,'#bdefff']]);
        oval(x,y,q,q,sheen,'#d5faff77',.6);
        glow(x-q*.48,y-q*.54,q*.2,'255,255,255',.9);
      }
      for (const k of [-1,1]) {
        path([[0,0],[k*r*1.14,r*.88]],'#a4c6d8',r*.23);
        atom(k*r*1.14,r*.88,r*.55,false);
      }
      atom(0,0,r,true);
      c.restore();
    }
    for (let i=0; i<25; i++) molecule(w*rand(),h*rand(),(.018+rand()*.052)*unit,rand()*tau,.09+rand()*.21);
    molecule(.9*w,.79*h,.171*unit,1.2,.39);
    molecule(.14*w,.21*h,.106*unit,-.76,.58);
    molecule(.73*w,.38*h,.135*unit,3.65,1);
    molecule(.38*w,.89*h,.088*unit,2.3,.7);
    c.save(); c.translate(.65*w,.46*h); c.rotate(-Math.atan2(.48*h,.85*w));
    const span = .73*w;
    glow(-span*.34,0,span*.57,'239,161,71',.32,.29);
    glow(-span*.28,0,span*.67,'255,212,118',.54,.047);
    const beam = linear(-span,0,0,0,[0,'#fdc06b00'],[.55,'#ffcb79'],[1,'#fffade']);
    path([[-span,0],[0,0]],beam,.9);
    for (let j=0; j<15; j++) {
      const curve = [];
      for (let i=0; i<=380; i++) {
        const t=i/380, y=sin(t*tau*10+j*.087)*exp(-26*(t-.66)**2)*.115*unit;
        curve.push([(t-1)*span,y]);
      }
      c.globalAlpha=j===7?1:.16;
      path(curve,beam,j===7?1.7:.78);
    }
    c.restore();
    light(.65*w,.46*h,.009*unit);
  }

  // A grazing sun, a narrow band of atmospheric haze and foreshortened ripples.
  function ocean() {
    const sky = h*.165, sun = .295*w;
    fill(linear(0,0,0,sky,[0,'#06132a'],[.65,'#225588'],[.96,'#84bdce'],[1,'#d5e8e9']));
    glow(sun,sky,unit*.73,'255,155,72',.87,.41);
    glow(sun,sky,unit*.27,'255,198,109',1,.46);
    oval(sun,sky,unit*.03,unit*.031,'#fffbea');
    const W = min(1440,canvas.width), H = Math.round((h-sky)*W/w);
    const sheet = document.createElement('canvas');
    sheet.width=W; sheet.height=H;
    const context=sheet.getContext('2d'), image=context.createImageData(W,H), pixels=image.data;
    for (let j=0; j<H; j++) {
      const v=j/H, haze=exp(-13*v), z=.07+v, depth=20/z;
      for (let i=0, k=4*j*W; i<W; i++, k+=4) {
        const u=i/W, x=u*18/z, col=u-.295;
        const a=noise(x,depth), b=noise(x*4,depth*5), fine=rand()-.5;
        const d=.46*a+.36*b+.18*fine;
        const glint=exp(-col*col/(.002+.04*v*v+.07*haze))*
          (haze*.82+.17+(d>.46?1.9*(d-.46)*3:0));
        const blue=(.5+.79*d)*(1-v*.59)+.35*haze;
        pixels[k]   = 3+blue*8+haze*51+glint*251;
        pixels[k+1] = 9+blue*59+haze*69+glint*155;
        pixels[k+2] = 19+blue*94+haze*58+glint*77;
        pixels[k+3] = 255;
      }
    }
    context.putImageData(image,0,0);
    c.drawImage(sheet,0,sky,w,h-sky);
    glow(sun,sky,unit*.33,'255,245,210',.91,.045);
    for (let i=0; i<180; i++) {
      const y=rand(), x=(rand()+rand()-1)*(.035+.14*y);
      oval(sun+x*w,sky+y*(h-sky),rand()*unit*.023,.23+rand()*.7,'#fff7d699');
    }
  }

  // Project a segmented annular platform, including the inner wall on its
  // far side, shaded water beneath, paired radial bridges, and transmitter.
  function array() {
    ocean();
    const r=min(.397*w,.925*h), slope=min(.55,.295*h/r), cx=.5*w, cy=.522*h;
    const point=(a,d,z=0) => {
      const depth=sin(a)*d, perspective=1/(1-.195*depth);
      return [cx+r*cos(a)*d*perspective, cy+r*(slope*depth-z)*perspective];
    };
    function arc(d,z,a=0,b=tau,n=128) {
      return Array.from({length:n+1},(_,i)=>point(a+(b-a)*i/n,d,z));
    }
    function band(inner,outer,z,color) {
      c.fillStyle=color;
      c.beginPath();
      for (const d of [inner,outer]) {
        c.moveTo(...point(0,d,z));
        for (let i=1; i<=192; i++) c.lineTo(...point(i*tau/192,d,z));
        c.closePath();
      }
      c.fill('evenodd');
    }
    for (let i=0; i<6; i++) band(.68-i*.012,1+i*.015,-i*.018,'#00091436');
    const steel=linear(cx-r,cy,cx+r,cy,[0,'#7194ae'],[.23,'#fff1ca'],[.4,'#718a96'],[.7,'#335578'],[1,'#9bc0d6']);
    for (const a of [0,PI]) {
      const d=a===0?1:.69;
      path([...arc(d,-.027,a,a+PI),...arc(d,.014,a+PI,a)],'#0d1b26');
      path(arc(d,-.027,a,a+PI),'#90ddff99',.87);
      for (let i=0; i<100; i++) {
        const t=a+i*PI/100;
        path([point(t,d,-.025),point(t,d,.015)],steel,i%4?.55:1.6);
      }
    }
    band(.69,1,.014,steel);
    band(.727,.967,.015,'#0a1c30');
    for (let i=0; i<168; i++) {
      const a=tau*i/168, b=a+tau/168*.89;
      const shade=rand();
      for (const d of [.735,.812,.889]) {
        const x=d+.069;
        path([point(a,d,.016),point(a,x,.016),point(b,x,.016),point(b,d,.016)],
          shade<.13?'#8fabbd':shade<.47?'#26405a':'#426180');
      }
      if (i%7===0) path([point(a,.69,.018),point(a,1,.018)],steel,max(1,r*.012));
    }
    for (const d of [.69,.717,.799,.88,.974,1]) {
      path(arc(d,.019), d===.717||d===.974?'#ffe1ab':'#c6e8ffbb', d===.974?1.48:.78);
    }
    for (let i=0; i<6; i++) {
      const a=(i+.57)*tau/6;
      path([point(a,.06),point(a,.7)],'#061723',.035*r);
      path([point(a,.06,.012),point(a,.7,.012)],steel,.022*r);
      path([point(a,.068,.02),point(a,.7,.02)],'#ffeac2',.79);
    }
    for (let i=0; i<24; i++) {
      const a=i*tau/24, height=i%3===0?.092:.035, d=.97;
      const p=point(a,d,height);
      path([point(a-.018,d,.019),p,point(a+.018,d,.019)],'#283848');
      path([point(a-.018,d,.019),p],'#e7f0f4',.96);
      light(...p,max(.58,r*.003));
    }
    for (const [d,z,color] of [[.16,0,'#07152a'],[.16,.027,steel],[.122,.03,'#16344c'],[.094,.054,steel]]) {
      path(arc(d,z),color);
    }
    const tip=point(0,0,.195);
    for (let i=0; i<8; i++) path([point(i*tau/8,.09,.055),tip],'#dce8ea',.92);
    path([[cx,cy],tip],steel,r*.019);
    for (let i=0; i<6; i++) {
      const a=(i+.57)*tau/6;
      path([point(a,.48,.02),[cx,tip[1]+.02*r]],'#e8f8ff80',.65);
      path([point(a,.58,.02),[cx,tip[1]+.03*r]],'#c0d7e965',.55);
    }
    path(arc(.114,.031),'#ffeac2',1);
    path(arc(.16,.013,0,PI),'#c9dfe999',.9);
    oval(tip[0],tip[1],.021*r,.008*r,'#736348','#ffeed5',1.22);
    const ray=linear(cx,tip[1],cx+.135*h,0,[0,'#fff1bc'],[1,'#ffd89600']);
    path([tip,[cx+.135*h,0]],ray,1.5);
    light(...tip,max(1.6,.006*r));
    glow(.295*w,.27*h,.28*h,'255,186,97',.25,.4);
  }

  // Cropped limbs. A fixed seed keeps the cloud bands and maria still on resize.
  function globe(cx,cy,r,earth) {
    const x0=max(0,cx-r), y0=max(0,cy-r);
    const W=min(w,cx+r)-x0, H=min(h,cy+r)-y0;
    const s=min(2,canvas.width/w);
    const sheet=document.createElement('canvas');
    sheet.width=Math.ceil(W*s); sheet.height=Math.ceil(H*s);
    const ctx=sheet.getContext('2d'), image=ctx.createImageData(sheet.width,sheet.height), p=image.data;
    for (let j=0; j<sheet.height; j++) {
      const v=(y0+(j+.5)/s-cy)/r;
      for (let i=0,k=4*j*sheet.width; i<sheet.width; i++,k+=4) {
        const u=(x0+(i+.5)/s-cx)/r, rr=u*u+v*v;
        if (rr>=1) continue;
        const z=sqrt(1-rr), edge=(1-z)**4;
        const x=12+u*5+z, y=10+v*5;
        if (earth) {
          const f=noise(x*2,y*3), g=noise(x*5,y*8), detail=noise(x*28,y*22);
          const cloud=ease((noise(x+f*.4,y*1.8+f*.6)+g*.42+detail*.34- .8)*2);
          const day=ease(.63*u-.83*v+.16*z);
          const white=cloud*(.23+.77*detail)*day*215;
          p[k]   = 4+day*10+white+edge*152;
          p[k+1] = 15+day*62+white+edge*196;
          p[k+2] = 28+day*115+white+edge*241;
        } else {
          const day=max(0,-.85*u-.36*v+.31*z);
          const albedo=106+64*noise(x*.6,y*.74)+43*noise(x*2,y*2)+
            45*noise(x*7,y*7)+39*noise(x*18,y*18)+41*(rand()-.5);
          const light=albedo*day**.54+edge*21;
          p[k]=10+light; p[k+1]=15+light; p[k+2]=24+light*.96;
        }
        p[k+3]=255*clamp((1-rr)*r*s*.5);
      }
    }
    ctx.putImageData(image,0,0);
    const rim=colors(c.createRadialGradient(cx,cy,r,cx,cy,r*1.22),
      [[0,earth?'#8edfffdd':'#a9cbff38'],[.13,earth?'#328dff65':'#a9cbff19'],[1,'#3968ff00']]);
    oval(cx,cy,r*1.22,r*1.22,rim);
    c.drawImage(sheet,x0,y0,W,H);
    if (!earth) {
      for (let i=0; i<320; i++) {
        const u=rand()*2-1,v=rand()*2-1,d=u*u+v*v,q=r*(.006+.055*rand()**4);
        if (d>.83 || u+.42*v>.2) continue;
        c.save(); c.translate(cx+r*u,cy+r*v); c.rotate(Math.atan2(v,u)); c.scale(sqrt(1-d),1);
        oval(0,0,q,q,'#17233337','#fcf7ed4f',.6);
        c.restore();
      }
    }
  }
  function link() {
    stars();
    const ex=.045*w, ey=1.34*h, r=max(.897*unit,.66*h);
    const mx=.776*w, my=.308*h, mr=.159*unit;
    const a=-1.24, start=[ex+r*cos(a),ey+r*sin(a)];
    const relay=[.453*w,.19*h];
    const angle=Math.atan2(relay[1]-my,relay[0]-mx);
    const end=[mx+mr*cos(angle),my+mr*sin(angle)];
    const orbit=Math.hypot(relay[0]-ex,relay[1]-ey);
    for (const m of [1.12*r,orbit,orbit*1.26]) oval(ex,ey,m,m,null,'#b6def451',.69);
    globe(ex,ey,r,true);
    globe(mx,my,mr,false);
    for (const [p,q] of [[start,relay],[relay,end]]) {
      c.save(); c.translate(...p); c.rotate(Math.atan2(q[1]-p[1],q[0]-p[0]));
      const length=Math.hypot(q[0]-p[0],q[1]-p[1]);
      glow(length/2,0,length*.65,'255,177,87',.31,.053);
      path([[0,0],[length,0]],'#f7d39a',1.32);
      const x=length*.5;
      path([[x-5,-3],[x,0],[x-5,3]],'#fff6d8',1.22);
      c.restore();
    }
    c.save(); c.translate(...relay); c.rotate(.93);
    const s=unit*.0023;
    c.scale(s,s);
    c.fillStyle='#b2bccc'; c.fillRect(-46,-1,92,2);
    for (const side of [-1,1]) {
      c.save(); c.scale(side,1);
      c.fillStyle='#193c6c'; c.fillRect(12,-8,34,16);
      c.strokeStyle='#a4c9e8'; c.lineWidth=.83; c.strokeRect(12,-8,34,16);
      for (let x=16;x<46;x+=5) path([[x,-8],[x,8]],'#89afcf',.62);
      path([[12,0],[46,0]],'#adc5db',.67);
      c.restore();
    }
    c.fillStyle=linear(-8,0,8,0,[0,'#ffefc0'],[.62,'#94703c'],[1,'#575343']);
    c.fillRect(-8,-12,16,24);
    oval(0,-12,8,3,'#ccd9e7');
    light(0,0,1.8);
    c.restore();
    light(...start,.008*unit);
    light(...end,.005*unit);
  }
  // Broken slopes and raking light behind the store. Rasterize the rough
  // terrain once rather than re-drawing thousands of strokes while zooming.
  function terrain() {
    const sheet=document.createElement('canvas');
    const W=sheet.width=min(1300,canvas.width), H=sheet.height=Math.ceil(.8*h*W/w);
    const ctx=sheet.getContext('2d'), image=ctx.createImageData(W,H), p=image.data;
    for (let i=0; i<W; i++) {
      const x=9*i/W, u=(x-4.5)/4.5;
      for (let row=0; row<4; row++) {
        const a=x+row*11, b=row*6;
        const top=.24+.044*row-(.197-.043*row)*(.54*noise(a,b)+.32*noise(a*3,b)+
          .13*noise(a*11,b)+.05*rand()+u*u*.4);
        for (let j=max(0,floor(top*H)); j<(row===3?H:.418*H); j++) {
          const y=j/H, k=4*(j*W+i), v=y-top;
          let value=0;
          if (row===3) {
            value=(1-y)*(129+31*noise(x*1.5,y*49)+28*noise(x*5,y*176))+(rand()-.5)*53;
          } else {
            const s=a-4*v+.086*noise(a*4,y*37), t=y*6;
            const blot=noise(s*3,t)+.7*noise(s*8,t*3)+.24*noise(a*29,t*9);
            value=23+26*(2-row)+114*clamp(blot-.76)+57*(rand()-.5)-158*v;
            if (v*H<1.4) value+=56;
          }
          p[k]=9+value; p[k+1]=15+value; p[k+2]=24+value*.99; p[k+3]=255;
        }
      }
    }
    ctx.putImageData(image,0,0);
    c.drawImage(sheet,0,.2*h,w,h*.8);
  }
  function moonbase() {
    stars();
    const ex=.174*w, ey=.171*h, er=.095*unit;
    globe(ex,ey,er,true);
    terrain();
    for (let i=0; i<65; i++) {
      const y=rand(), x=rand()*w, r=rand()**3*unit*(.025+.058*y);
      oval(x,(.47+.58*y)*h,r,r*(.08+y*.13),'#15192759','#dce3ea50',.68);
    }
    const radius=min(.089*h,.075*w), base=[.258*w,.67*h], mast=[base[0],base[1]-.205*h];
    const angle=Math.atan2(mast[0]-ex,mast[1]-ey);
    const start=[ex+er*sin(angle),ey+er*cos(angle)];
    const feed=[mast[0]-.55*radius*sin(angle),mast[1]-.55*radius*cos(angle)];
    path([start,feed],'#ffe1a3',1.17);
    light(...start,.0035*unit);
    const tanks=[];
    for (let i=0; i<3; i++) for (let j=0; j<2; j++) {
      tanks.push([.61*w+(i-1)*2.24*radius+(j-.5)*.63*radius,(.62+j*.16)*h]);
    }
    for (const [x,y] of [base,...tanks]) {
      const r=radius;
      path([[x-.91*r,y],[x+1.45*r,y+.91*r],[x+3.3*r,y+.9*r],[x+.96*r,y]],'#030a14a1');
      path([base,[x,y]],'#142339',4);
      path([base,[x,y]],'#f5c386',1.55);
    }
    for (const [x,y] of tanks) {
      const r=radius, cap=y-.87*r;
      const metal=linear(x-r,y,x+r,y,[0,'#6a7278'],[.17,'#fffff1'],[.34,'#acb9c3'],
        [.52,'#637388'],[.77,'#1c2a3b'],[1,'#070e1a']);
      oval(x,y,r,.32*r,metal);
      c.fillStyle=metal; c.fillRect(x-r,cap,r*2,y-cap);
      for (let i=0; i<4; i++) {
        c.beginPath(); c.ellipse(x,cap+i*r*.235,r,r*.32,0,0,PI);
        c.strokeStyle=i===1?'#ffda9b':'#15213b92'; c.lineWidth=i===1?1.72:.82; c.stroke();
      }
      oval(x,cap,r,.35*r,'#b0b8ba','#fff5df',1);
      oval(x,cap,r*.854,.28*r,'#3e5269','#314056',.74);
      oval(x,cap,r*.683,.22*r,metal);
      oval(x,cap,r*.253,.091*r,'#243040','#d8a961',1);
    }
    const [x,y]=base;
    oval(x,y,radius*.83,radius*.24,'#0c1625','#d2d7da',1.2);
    for (let i=-1; i<=1; i++) path([[x+radius*.53*i,y],mast],i===-1?'#fbf9eb':'#263344',radius*.103);
    c.save(); c.translate(...mast); c.rotate(-angle);
    c.beginPath(); c.arc(0,-radius*.59,radius*1.21,.18*PI,.82*PI);
    c.fillStyle='#5c6a7c'; c.fill();
    oval(0,.06*radius,1.03*radius,.34*radius,'#999fa5','#fffbde',1.26);
    for (const t of [-1,1]) path([[t*.83*radius,0],[0,-.55*radius]],'#ebf3fb',.86);
    c.restore();
    light(...feed,unit*.0056);
  }

  const paintings=[optical,array,link,moonbase];
  const cache=new Map();
  function paint(index,zoom,opacity=1) {
    if (!cache.has(index)) {
      if (cache.size===2) cache.delete(cache.keys().next().value);
      const sheet=document.createElement('canvas');
      sheet.width=canvas.width; sheet.height=canvas.height;
      c=sheet.getContext('2d',{alpha:false});
      c.scale(sheet.width/w,sheet.height/h);
      seed=1709+index;
      paintings[index]();
      cache.set(index,sheet);
    }
    const frame=cache.get(index);
    cache.delete(index);
    cache.set(index,frame);
    const X=frame.width*(zoom-1)*.5, Y=frame.height*(zoom-1)*.5;
    view.globalAlpha=opacity;
    view.drawImage(frame,-X,-Y,frame.width+2*X,frame.height+2*Y);
    view.globalAlpha=1;
  }

  let visible=false, frame=0, target=Number(range.value), position=target;
  let from=target, started=0;
  function update(now) {
    frame=0;
    if (!visible || document.hidden || !w || !h) return;
    const t=started && !reduced.matches ? ease((now-started)/280) : 1;
    position=t===1 ? target : from+(target-from)*t;
    const i=position<45?0:position<75?1:2;
    const f=clamp((position-stops[i])/(stops[i+1]-stops[i]));
    const mix=ease((f-.33)/.34);
    if (mix<1) paint(i,(i===0?1.14:1.055)-.075*f);
    if (mix>0) paint(i+1,i===2?1+.078*f:1.055+.075*(1-f),mix);
    canvas.dataset.ready='true';
    canvas.dataset.zoom=String(position);
    if (t<1) request();
    else started=0;
  }
  function request() {
    if (!frame && visible && !document.hidden) frame=requestAnimationFrame(update);
  }
  function resize() {
    const W=canvas.clientWidth, H=canvas.clientHeight;
    if (!W || !H) return;
    const dpr=min(2,window.devicePixelRatio,1800/W);
    if (W===w && H===h && canvas.width===Math.round(W*dpr)) return;
    w=W; h=H; unit=min(w,h);
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
    cache.clear();
    request();
  }
  function select(animate=false) {
    target=Number(range.value);
    from=position;
    started=animate && !reduced.matches ? performance.now() : 0;
    const key=stops.reduce((a,b)=>abs(b-target)<abs(a-target)?b:a);
    for (const button of buttons) {
      const active=Number(button.dataset.aeZoom)===key;
      button.setAttribute('aria-pressed',String(active));
      if (active) range.setAttribute('aria-valuetext',button.dataset.label || button.textContent.trim());
    }
    for (const el of descriptions) el.hidden=Number(el.dataset.aeScene)!==key;
    range.style.setProperty('--elapsed',target+'%');
    request();
  }
  for (const button of buttons) button.addEventListener('click',()=>{
    range.value=button.dataset.aeZoom;
    select(true);
  });
  range.addEventListener('input',()=>select());
  window.addEventListener('pageshow',()=>select());
  document.addEventListener('visibilitychange',request);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if (visible) { resize(); request(); }
    },{rootMargin:'80px 0px'}).observe(canvas);
  } else visible=true;
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
  resize();
  select();
})();
