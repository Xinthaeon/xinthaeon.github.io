// Climate States • optical background for the moving camera.
// Synthetic terrain and enlarged future hardware. Only the presence, direction and
// brightness of a path respond to power. Geometry, colours and transit times are illustrative.
(() => {
  'use strict';
  const {max,min,PI,hypot,floor,sqrt,exp,sin,cos} = Math;
  const turn = 2*PI;
  const clamp = t => min(1,max(0,t));
  const smooth = t => (t=clamp(t), t*t*(3-2*t));
  const prng = seed => () => (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const paper = (w,h=w) => {
    const c = document.createElement('canvas');
    c.width=w; c.height=h;
    return c.getContext('2d');
  };
  function ramp(g,stops) {
    for (let i=0;i<stops.length;i++) {
      const s=stops[i];
      if (typeof s==='string') g.addColorStop(i/(stops.length-1), s);
      else g.addColorStop(...s);
    }
    return g;
  }
  function oval(c,x,y,w,h,fill,stroke,size=1) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,turn);
    if (fill) {c.fillStyle=fill; c.fill();}
    if (stroke) {c.lineWidth=size; c.strokeStyle=stroke; c.stroke();}
  }
  function line(c,x,y,X,Y,ink,width) {
    c.strokeStyle=ink; c.lineWidth=width;
    c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
  }
  function bloom(c,x,y,r,rgb,amount,sy=1) {
    c.save(); c.translate(x,y); c.scale(1,sy);
    const at=t => 'rgba('+rgb+','+(amount*t)+')';
    c.fillStyle = ramp(c.createRadialGradient(0,0,0,0,0,r),
      [at(1),[.08,at(.8)],[.32,at(.35)],[.68,at(.07)],at(0)]);
    c.fillRect(-r,-r,2*r,2*r);
    c.restore();
  }

  function night(w,h,dpr) {
    const c=paper(Math.round(w*dpr),Math.round(h*dpr)), rng=prng(91272);
    c.scale(dpr,dpr);
    c.fillStyle=ramp(c.createLinearGradient(0,0,w*.28,h),['#010409','#041020','#01060e']);
    c.fillRect(0,0,w,h);
    // Very faint inclined veil. The light is broken up by darker dust lanes.
    const W=min(320,Math.ceil(w/h*320)), H=max(1,Math.round(W*h/w));
    const haze=paper(W,H), image=haze.createImageData(W,H);
    const grain=Float32Array.from({length:65536},rng);
    function fog(x,y) {
      const i=floor(x),j=floor(y),a=smooth(x-i),b=smooth(y-j);
      const k=i+256*j;
      return (1-b)*((1-a)*grain[k]+a*grain[k+1])+b*((1-a)*grain[k+256]+a*grain[k+257]);
    }
    for (let y=0;y<H;y++) for (let x=0;x<W;x++) {
      const k=4*(y*W+x), u=x/W, v=y/H;
      const n=.51*fog(10*u,7*v)+.32*fog(25*u,15*v)+.17*fog(78*u,46*v);
      const d=(u-.54)*.63+(v-.48)+.065*sin(u*12)+.11*(n-.5);
      const density=exp(-19*d*d)*(1-.8*exp(-290*d*d));
      image.data[k]=67;image.data[k+1]=97;image.data[k+2]=137;
      image.data[k+3]=density*(5+66*n*n);
    }
    haze.putImageData(image,0,0);
    c.drawImage(haze.canvas,0,0,w,h);
    const inks=['#e3eeff','#adc9ee','#aabde0','#c9d5e6','#ffe5c9'];
    for (let i=0;i<w*h/495;i++) {
      const x=w*rng(),y=h*rng(),a=rng()**8;
      c.globalAlpha=.18+.67*a;
      const r=.27+.68*a;
      oval(c,x,y,r,r,inks[floor(rng()*inks.length)]);
      if (a>.8) bloom(c,x,y,4.9,'169,202,250',.31);
    }
    return c.canvas;
  }

  function corona() {
    const c=paper(768), rng=prng(172);
    c.translate(384,384);
    c.globalCompositeOperation='lighter';
    // Filaments down to fine rays at the bright limb.
    for (let i=0;i<1050;i++) {
      const a=rng()*turn,x=cos(a),y=sin(a),j=(rng()-.5)*17;
      const r=85+(60+160*rng()**3)*(.72+.24*cos(7*a)+.15*cos(13*a));
      c.strokeStyle=ramp(c.createLinearGradient(x*80,y*80,x*r,y*r),
        ['#ffcf6b28','#ffab470a','#ffa75200']);
      c.lineWidth=.45+3*rng();
      c.beginPath(); c.moveTo(x*79,y*79);
      c.quadraticCurveTo(95*x-j*y,95*y+j*x,r*x,r*y); c.stroke();
    }
    c.fillStyle=ramp(c.createRadialGradient(0,0,0,0,0,384),[
      '#fffffa',[.15,'#fffbe4'],[.20,'#ffe9ab'],[.209,'#ffc878'],[.211,'#ffbd595b'],
      [.25,'#ff913a36'],[.34,'#ff9d4d1c'],[.64,'#fc7e4507'],'#ff883e00']);
    c.fillRect(-384,-384,768,768);
    return c.canvas;
  }

  function sunrise(c,s,e,texture) {
    const {x,y,r}=s;
    const edge=hypot(x-e.x,y-e.y)-e.r, visible=smooth((edge/r+1.8)/3);
    c.save(); c.globalCompositeOperation='lighter';
    c.globalAlpha=.15+.85*visible;
    bloom(c,x,y,12*r,'255,113,43',.35);
    bloom(c,x,y,4.8*r,'255,154,63',.45);
    bloom(c,x,y,10*r,'255,191,102',.18,.07);
    c.globalAlpha=1;
    c.drawImage(texture,x-r*4.8,y-r*4.8,9.6*r,9.6*r);
    if (edge<r*2) {
      // A single glint tangent to the Earth's silhouette during emergence.
      c.translate(x,y); c.rotate(Math.atan2(y-e.y,x-e.x)+PI/2);
      bloom(c,0,0,r*6.3,'255,238,186',visible*(1-smooth(edge/(r*2))),.18);
    }
    c.restore();
  }

  // Synthesize a height field once, then relight an orthographic sphere. Build
  // the near view in slices so a camera move doesn't block on lunar detail.
  function* moonSurface(n) {
    const c=paper(n), rng=prng(184);
    const relief=new Float32Array(n*n), dust=new Float32Array(n*n);
    for (let cells=4;cells<=n;cells*=2) {
      const row=cells+1, g=Float32Array.from({length:row*row},()=>rng()-.5);
      for (let y=0;y<n;y++) {
        const Y=y*cells/n, j=floor(Y), t=smooth(Y-j);
        for (let x=0;x<n;x++) {
          const X=x*cells/n,i=floor(X), u=smooth(X-i), k=j*row+i, o=y*n+x;
          const v=(1-t)*((1-u)*g[k]+u*g[k+1])+t*((1-u)*g[k+row]+u*g[k+row+1]);
          dust[o]+=v*(cells<20?.69:.20);
          relief[o]+=v*n*.14/cells;
        }
        if (y%128===127) yield;
      }
    }
    // Overlapping impact basins, raised lips, sunken floors and ejecta.
    const impact=prng(5011);
    for (let i=0;i<1950;i++) {
      const a=n*impact(),b=n*impact(),r=n*(.001+.036*impact()**28);
      const crust=.38+.62*impact();
      // Preserve an open, dark mare under the receiving array.
      const flat=smooth(hypot((a/n-.38)*2.8,(b/n-.31)*5)-.28);
      if (r<.66 || flat<=0) continue;
      for (let y=max(0,floor(b-1.6*r));y<min(n,b+1.6*r);y++) {
        for (let x=max(0,floor(a-1.6*r));x<min(n,a+1.6*r);x++) {
          const u=(x-a)/r,v=(y-b)/r,k=x+n*y;
          const d=sqrt(u*u+v*v)+dust[k]*.034;
          const rim=exp(-38*(d-1)**2),floorMask=smooth((1-d)*2.5);
          relief[k]+=flat*crust*r*(.068*rim-.144*floorMask+.042*exp(-38*d*d));
          dust[k]+=flat*(.17*rim-.11*floorMask+.10*exp(-7*(d-1.18)**2));
        }
      }
      if (i%128===127) yield;
    }
    const pixels=c.createImageData(n,n), p=pixels.data;
    for (let y=0;y<n;y++) {
      for (let x=0;x<n;x++) {
        const u=(2*x+1)/n-1,v=(2*y+1)/n-1,rr=u*u+v*v;
        if (rr>=1) continue;
        const k=x+n*y,z=sqrt(1-rr);
        const dx=(relief[k+1]||0)-(relief[k-1]||0),dy=(relief[k+n]||0)-(relief[k-n]||0);
        const slope=(.72*dx+.30*dy)*z;
        const sun=-.87*u-.37*v+.32*z;
        const s=clamp(sun+slope*smooth(2.1*sun+.38));
        const edge=dust[k]*.24;
        const mare=smooth((.67-hypot((u+.24)*.91,(v+.37)*1.7)+edge)*5);
        const basalt=smooth((.25+dust[k]*.34-hypot(u+.51,v-.09))*8);
        const rock=(156+78*dust[k]+(rng()-.5)*46)*(1-.49*mare-.32*basalt);
        const light=rock*sqrt(s)*(.74+.26*z)+5*(1-z);
        p[4*k]=8+light*1.04-mare*4;
        p[4*k+1]=12+light*1.01;
        p[4*k+2]=19+light*.97;
        p[4*k+3]=255*clamp((1-rr)*n*.29);
      }
      if (y%64===63) yield;
    }
    c.putImageData(pixels,0,0);
    return c.canvas;
  }

  // A low-profile array anchored to an oblique tangent plane. The visible
  // scales deliberately exaggerate structures that would be subpixel in orbit.
  const dishes=[[-291,-7,.45],[-183,23,.67],[0,60,1],[146,4,.75],[269,-27,.56],[363,-51,.42]];
  const tanks=Array.from({length:6},(_,i)=>[33+75*i,172-i*19,1.24-i*.065]);
  function receiverArray() {
    const c=paper(1120,600);
    c.translate(433,257);
    const alloy=(x,y,X,Y) => ramp(c.createLinearGradient(x,y,X,Y),
      ['#4c535a','#dbd6cd','#787d7e','#3b3f45','#181e23','#282d34']);
    // Long shadows, service corridors and conduits.
    for (const [x,y,s] of [...dishes,...tanks]) {
      c.save(); c.translate(x,y); c.scale(s,s); c.rotate(.265);
      oval(c,80,0,121,23,'#040811a8');
      oval(c,9,0,53,19,'#02040cbf'); c.restore();
    }
    for (const [x,y,X,Y] of [[-330,-12,0,53],[0,53,404,-56],[-10,59,7,172],[7,172,453,60]]) {
      for (const [off,color,width] of [[4,'#101620aa',14],[1,'#0e1118',9],[-3,'#c4b9a7',1.8],[1,'#5f6873',2]]) {
        line(c,x,y+off,X,Y+off,color,width);
      }
    }
    for (const [x,y,s] of dishes) {
      c.save(); c.translate(x,y); c.scale(s,s);
      oval(c,0,0,39,12,'#212229','#aaa399',1);
      oval(c,0,-4,38,12,alloy(-24,-8,20,3));
      for (const i of [-1,1]) {
        line(c,i*23,-6,1,-64,'#232831',7);
        line(c,i*23-2,-6,-1,-64,'#c1c3c2',2);
      }
      line(c,0,-8,0,-68,alloy(-10,0,10,0),23);
      // Parabolic shells and feed booms.
      c.translate(-10,-67); c.rotate(-.59);
      c.beginPath(); c.moveTo(-101,0);
      c.bezierCurveTo(-99,71,91,74,101,0); c.closePath();
      c.fillStyle=alloy(-101,-2,91,22); c.fill();
      for (let i=-3;i<=3;i++) line(c,32*i,8,5*i,49,'#141a22',2);
      const inner=ramp(c.createLinearGradient(-100,-20,100,20),
        ['#18222e','#4f606f','#bbc3c4','#f6efe3','#878f96','#2d3946','#141e2d']);
      oval(c,0,0,101,29,inner,'#d9d7d2',2.4);
      for (let i=1;i<=3;i++) oval(c,0,0,23*i,6.8*i,null,'#1419226b',1);
      for (let i=0;i<16;i++)
        line(c,0,0,98*cos(i*turn/16),28*sin(i*turn/16),'#10131985',1);
      for (const i of [-1,0,1]) {
        line(c,i*71,i?13:26,0,-55,'#18212d',3.6);
        line(c,i*71-1,i?13:26,-1,-55,'#fff3d8',1.2);
      }
      c.fillStyle=alloy(-8,-50,8,-50); c.fillRect(-8,-58,16,8);
      c.restore();
    }
    for (const [x,y,s] of tanks.slice().reverse()) {
      c.save(); c.translate(x,y); c.scale(s,s);
      const casing=alloy(-34,0,32,0);
      oval(c,0,0,32,12,casing);
      c.fillStyle=casing; c.fillRect(-32,-32,64,32);
      for (let i=-3;i<=3;i++) line(c,10*i,-30,10*i,4,'#121b2890',1);
      oval(c,0,-32,32,12,alloy(-24,-45,12,-20),'#a99f8e',1.4);
      oval(c,0,-33,12,4,'#5d656a','#27303a',1.8);
      c.fillStyle='#18202a'; c.fillRect(-8,-16,16,24);
      line(c,-9,-16,8,-16,'#968e7b',2);
      c.restore();
    }
    return c.canvas;
  }

  // Logarithmic intensity keeps a weak positive flow visible and extinguishes
  // it completely when the experiment no longer reports that direction.
  const flux = tw => tw>0 ? .26+.74*clamp(Math.log1p(tw)/7) : 0;
  function beam(c,from,to,rgb,intensity,time) {
    const dx=to.x-from.x,dy=to.y-from.y,d=hypot(dx,dy);
    if (!intensity || d<2) return;
    c.save(); c.translate(from.x,from.y); c.rotate(Math.atan2(dy,dx));
    c.globalCompositeOperation='lighter'; c.globalAlpha=intensity;
    const colour = alpha => 'rgba('+rgb+','+alpha+')';
    for (const [size,power] of [[11,.04],[4,.12],[1.15,.88]]) {
      line(c,0,0,d,0,colour(power),size);
    }
    const count=max(1,Math.round(d/185));
    for (let i=0;i<count;i++) {
      const at=((time*.53+i)/count)%1;
      c.globalAlpha=intensity*smooth(at*14)*smooth((1-at)*14);
      bloom(c,d*at,0,24,rgb,.92,.24);
      bloom(c,d*at,0,5,'251,252,255',.94,.6);
    }
    c.restore();
  }

  function orbit(c,e,m,s,tex,array,flow) {
    const {time,lunarTW=0,diversion,release,storage}=flow;
    // Net terrestrial export is not the flux delivered to the Moon. For
    // route B2 use only work actually available at the receiver. Route A's
    // conversion efficiency comes from the same lab defaults as the run.
    const solarBus=diversion*window.Lab.defaults.solarEff;
    const {x,y,r}=m;
    const scale=r/1000, dx=x-.3*r, dy=y-.44*r;
    const port={x:dx-.04*r,y:dy-.052*r};
    const show=smooth((r-31)/68);
    c.save();
    c.drawImage(tex,x-r,y-r,2*r,2*r);
    if (show>0) {
      c.globalAlpha=show;
      c.drawImage(array,dx-433*scale,dy-257*scale,1120*scale,600*scale);
    }
    c.restore();

    if (s.r>0 && diversion>0 && e.r>0) {
      // Schematic Sun-side pickoff and a relay above the limb.
      const relay={x:e.x-.36*e.r,y:e.y-1.27*e.r};
      const power=flux(diversion)*smooth(r/24);
      beam(c,s,relay,'255,187,95',power,time);
      beam(c,relay,port,'255,197,111',flux(solarBus)*smooth(r/24),time);
      bloom(c,relay.x,relay.y,17,'255,221,151',power);
    }
    if (e.r>0 && (lunarTW>0 || release>0)) {
      const angle=Math.atan2(port.y-e.y,port.x-e.x);
      const limb=a=>({x:e.x+.998*e.r*cos(a),y:e.y+.998*e.r*sin(a)});
      const pulse=smooth(r/24)*smooth((hypot(e.x-port.x,e.y-port.y)-e.r)/40);
      beam(c,limb(angle),port,'126,207,255',pulse*flux(lunarTW),time);
      beam(c,port,limb(angle+.31),'163,255,231',pulse*flux(release),time);
    }
    c.save(); c.globalCompositeOperation='lighter';
    const receive=flux(lunarTW+solarBus);
    if (receive>0) {
      bloom(c,port.x,port.y,min(35,max(8,r*.16)),'255,189,86',receive*smooth(r/25));
      if (show>0) for (const [xx,yy,a] of dishes) {
        const px=dx+scale*(xx-40*a),py=dy+scale*(yy-112*a);
        bloom(c,px,py,scale*45*a,'255,170,67',receive*show);
        bloom(c,px,py,scale*12*a,'255,255,235',receive*show);
      }
    }
    if (show>0 && storage>0) {
      const light=show*flux(storage*1000);
      for (const [xx,yy,a] of tanks) {
        const px=dx+scale*xx,py=dy+scale*(yy-12*a);
        bloom(c,px,py,scale*22*a,'255,168,59',light);
        bloom(c,px,py,scale*8*a,'255,238,164',light,.43);
      }
    }
    c.restore();
  }

  window.ClimateOrbit=canvas=>{
    const c=canvas.getContext('2d',{alpha:false});
    if (!c) return {draw(){},destroy(){}};
    let stars,sunlight,lo,hi,hardware,job,timer,previous='',lastFrame;
    function finishMoon() {
      const start=performance.now();
      do {
        const part=job.next();
        if (part.done) {
          hi=part.value; job=null;
          if (lastFrame?.moon?.r>0) { previous=''; draw(lastFrame); }
          return;
        }
      } while(performance.now()-start<3);
      timer=setTimeout(finishMoon,12);
    }
    function draw(state) {
      const {w,h,dpr,time,earth:e,moon:m,sun:s,lunarTW,diversion,release,storage,compare}=state;
      if (!(w>0 && h>0 && dpr>0)) return;
      lastFrame=state;
      const W=Math.round(w*dpr),H=Math.round(h*dpr);
      const starsOnly=compare || (m.r<=.05 && s.r<=.05);
      const key=starsOnly ? [W,H,dpr,'sky'].join(',') :
        [W,H,dpr,e.x,e.y,e.r,m.x,m.y,m.r,s.x,s.y,s.r,lunarTW,diversion,release,storage,
          m.r>0&&(lunarTW>0||diversion>0||release>0)?time:0].join(',');
      if (previous===key) return;
      previous=key;
      if (!stars || W!==canvas.width || H!==canvas.height) {
        canvas.width=W; canvas.height=H;
        stars=night(w,h,dpr);
      }
      c.resetTransform(); c.drawImage(stars,0,0);
      if (starsOnly) return;
      c.scale(dpr,dpr);
      if (s.r>.05) sunrise(c,s,e,sunlight??=corona());
      if (m.r>.05) {
        if (!lo) {
          const first=moonSurface(192);
          let layer; do {layer=first.next();} while (!layer.done);
          lo=layer.value;
        }
        if (!hi && !job && m.r*dpr>55) {
          job=moonSurface(min(1152,max(640,Math.round(H*1.15))));
          timer=setTimeout(finishMoon,0);
        }
        if (m.r>31 && !hardware) hardware=receiverArray();
        orbit(c,e,m,s,hi||lo,hardware,state);
      }
    }
    function destroy() {
      clearTimeout(timer);
      job=stars=sunlight=hi=lo=hardware=lastFrame=null;
      previous='';
    }
    return {draw,destroy};
  };
})();
