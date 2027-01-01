/* Climate States • orthographic Earth, atmosphere and cloud shell
   NASA Earth Observatory / Blue Marble (2002). Colour, ice, coastline, vegetation,
   flow and weather are illustrations. This renderer never writes model state. */
(() => {
  'use strict';
  const reference=window.ClimateModel?.T0 ?? 14.38;
  const vertex = `
    attribute vec2 point;
    uniform vec4 rect;
    varying vec2 edge;
    void main() {
      edge = point * 1.16;
      gl_Position = vec4(rect.xy + edge * rect.zw, 0., 1.);
    }
  `;
  const fragment = `
  precision highp float;
  varying vec2 edge;
  uniform sampler2D land, clouds, lights, field;
  uniform vec3 light, orientation;
  uniform float clock, anomaly, haze, pixel, infrared, detail;
  uniform vec3 descent;

  // Longitude is unwrapped. Repeat sampling keeps mip gradients continuous
  // as the view rotates across the date line.
  vec2 atlas(vec3 n) {
    vec2 yz = mat2(orientation.y,-orientation.z,orientation.z,orientation.y)*n.yz;
    float lon = atan(n.x, yz.y);
    return vec2(.5+orientation.x+lon*.159154943, .5-asin(clamp(yz.x,-1.,1.))*.318309886);
  }
  vec2 polarMap(vec3 n) {
    float angle=orientation.x*6.2831853;
    float c=cos(angle), s=sin(angle);
    return mat2(c,-s,s,c)*vec2(n.x,orientation.y*n.z-orientation.z*n.y);
  }
  float sea(vec3 c) {
    // Oceans have a strong blue excess in Blue Marble. Protect neutral
    // snow and dark rock in the Greenland / Antarctic ice sheets.
    return smoothstep(.028,.115,c.b-max(c.r,c.g)) *
           (1.-smoothstep(.17,.56,c.r));
  }
  float fractal(vec2 pos) { return texture2D(field,pos).r; }
  vec2 wind(vec2 p) {
    float band = cos(24.*p.y);
    p.x += -.00065*clock + .0055*band*sin(clock*.19);
    p.y += .0024*sin(p.x*37.699+.14*clock);
    // Differential rotation about two vortices in the cloud atlas.
    vec2 delta = vec2(fract(p.x-.431)-.5, (p.y-.289)*.57);
    vec2 atlantic = vec2(fract(p.x+.139)-.5, (p.y-.176)*.69);
    if (dot(atlantic,atlantic)<dot(delta,delta)) delta=atlantic;
    float phase = 1.-smoothstep(.003,.040,length(delta));
    float turn = phase*(.23+.66*sin(clock*.24));
    float s = sin(turn), c = cos(turn);
    vec2 q = mat2(c,s,-s,c)*delta;
    return p+(q-delta)*vec2(1.,1.62);
  }
  float cloud(vec2 p) {
    vec2 noise = texture2D(field,p*vec2(11.,6.)+vec2(.002*clock,0.)).rg-.5;
    return texture2D(clouds,wind(p)+noise*.0034,-.6).r;
  }
  // Local perspective shot. Directional wave slopes and suspended cloud
  // layers are illustrative, with a separate reversible camera altitude.
  vec3 seaFlight(vec2 screen) {
    float amount=descent.z;
    float low=smoothstep(.22,1.,amount);
    vec2 p=screen-.5;
    p.x*=descent.x/descent.y;
    p.y-=mix(.19,.075,low)-p.x*p.x*.045*(1.-low);
    float altitude=.057+1.7*pow(1.-amount,2.4);
    vec3 ray=normalize(vec3(p,.91));
    float sx=min(.27,descent.x/descent.y*.195);
    vec3 sun=normalize(vec3(sx,.082,.91));
    float lightAngle=length(ray-sun);
    vec3 gold=vec3(1.,.662,.36);
    float horizon=exp(-abs(ray.y)*13.);
    vec3 sky=mix(vec3(.028,.139,.34),vec3(.092,.267,.481),low);
    sky=mix(sky,vec3(.94,.717,.518),horizon*.92);
    float inverse=1./max(.0005,abs(ray.y));
    float approach=clock*.002+amount*.37;
    vec2 overhead=ray.xz*inverse*.042*abs(.46-altitude)+vec2(.625,.294+approach*.24);
    float bank=texture2D(clouds,overhead).r;
    float upper=texture2D(clouds,vec2(.27,.64)+p*vec2(.16,-.23)+clock*.0004).r;
    sky=mix(sky,vec3(.71,.789,.89),upper*.53+.25*bank);
    float daylight=smoothstep(.28,.72,amount);
    sky+=gold*(.57*exp(-lightAngle*7.)+.62*exp(-lightAngle*24.))*daylight;
    sky+=vec3(1.,.94,.75)*(1.-smoothstep(.008,.011,lightAngle))*daylight;
    vec2 water=ray.xz*inverse*altitude;
    float farSea=exp(-water.y*.19);
    water.y+=approach;
    float windPhase=fractal(water*vec2(.086,.25)+clock*.007);
    float wave1=sin(dot(water,vec2(8.,42.))+clock*1.61+windPhase*7.);
    float wave2=sin(dot(water,vec2(-30.,66.))+clock*2.05-windPhase*5.);
    vec2 swell=vec2(wave1*.42-.39*wave2,wave1+.81*wave2)*.041*farSea;
    vec2 coarse=texture2D(field,water*vec2(.72,1.64)+vec2(.016,.03)*clock).rg;
    vec2 fine=texture2D(field,water*vec2(4.7,8.2)+vec2(-.019,.067)*clock).rg;
    vec2 slope=swell+(coarse-.5)*.51+(fine-.5)*.24;
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 reflection=reflect(ray,n);
    float fresnel=pow(1.-clamp(dot(-ray,n),0.,1.),4.);
    float spec=clamp(dot(reflection,sun),.0,1.);
    float sparkle=4.*pow(spec,1450.)+.7*pow(spec,156.);
    vec3 seaColor=mix(vec3(.015,.069,.143),vec3(.045,.268,.333),
                      clamp(.29+.82*slope.y+.014*anomaly,0.,1.));
    seaColor+=fresnel*vec3(.31,.397,.49);
    seaColor+=gold*(sparkle+.12*exp(-abs(ray.x-sun.x)*6.)*fresnel)*daylight;
    float frozen=smoothstep(11.,22.,-anomaly);
    seaColor=mix(seaColor,vec3(.676,.80,.91)+.27*(coarse.r-.5),frozen);
    seaColor=mix(vec3(.94,.717,.518)+gold*exp(-lightAngle*8.),seaColor,farSea);
    vec3 rgb=mix(seaColor,sky,smoothstep(-.003,.003,ray.y));
    float above=smoothstep(.33,.66,altitude);
    rgb=mix(rgb,vec3(.785,.882,1.),bank*above*.92);
    // Across a cloud bank, optical depth peaks as the camera crosses it.
    float veil=exp(-pow(abs(amount-.42)*5.8,2.));
    float billow=fractal(p*(1.45-.65*amount)+amount*.39+vec2(0.,clock*.002));
    float fog=clamp(veil*(.62+.68*billow+.38*upper),0.,1.);
    vec3 scene=mix(rgb,vec3(.64,.741,.88)*(.81+.32*billow),fog);
    float vignette=smoothstep(.25,.78,length(screen-.5));
    return scene*(.91-.37*vignette);
  }
  void main(){
    if(descent.z>0.) {
      float alpha=smoothstep(.025,.39,descent.z);
      vec3 scene=seaFlight(gl_FragCoord.xy/descent.xy);
      gl_FragColor=vec4(alpha*clamp(scene,0.,1.),alpha);
      return;
    }
    float rr=dot(edge,edge);
    if(rr>1.3456) discard;
    float distance = sqrt(rr)-1.;
    float coverage = 1.-smoothstep(-pixel,pixel,distance);
    float z = sqrt(max(0.,1.-rr));
    vec3 normal = normalize(vec3(edge,z));
    float mu=dot(normal,light);
    float dusk = smoothstep(-.16,.24,mu);
    float lit = smoothstep(-.03,.12,mu);
    float warm = smoothstep(.1,10.,anomaly);
    float cold = smoothstep(.1,12.,-anomaly);
    float limb = 1.-z;
    float tangent = max(0., distance);
    float sunArc = max(0.,dot(normal.xy,light.xy));
    float scatter = (.13+.87*smoothstep(-.18,.8,mu));
    vec3 air = mix(vec3(.16,.51,1.),vec3(.84,.61,.43),warm*.44+haze*.13);
    vec3 peach = vec3(1.,.57,.26);
    // Thin atmosphere. The column toward space is larger along the limb.
    float optical = (sqrt(.017+z*z)-z)*7.6;
    float peak = exp(-tangent*165.);
    float halo = exp(-tangent*32.)*(1.-smoothstep(.080,.158,tangent));
    float radiance = (.70*peak+.34*halo)*scatter;
    float twilight = exp(-abs(mu)*8.)*(1.-dusk*.55);
    vec3 rim = mix(air,vec3(.8,.96,1.),peak*.68);
    vec3 outLight = radiance*rim + twilight*peach*peak*.21;
    // Subtle false-colour outgoing infrared, opt-in visual intensity.
    float pulse = .75+.25*sin(distance*98.-clock*2.);
    float thermal = infrared*halo*pulse*.33;
    outLight += thermal*vec3(1.,.33,.105);
    float alpha = clamp(radiance+thermal+twilight*peak*.21,0.,1.);
    if(coverage<=0.){
      gl_FragColor = vec4(min(outLight,vec3(alpha)),alpha);
      return;
    }
    vec2 uv = atlas(normal);
    vec3 base = texture2D(land,uv,-.46).rgb;
    float water = sea(base);
    float mainland=smoothstep(.922,.943,uv.y);
    water*=1.-mainland;
    float latitude = abs(uv.y-.5)*2.;
    float polar = smoothstep(.80,.96,latitude);
    vec2 cap = polarMap(normal);
    vec2 terrain = mix(texture2D(field,uv*vec2(8.,4.)).rg,
                       texture2D(field,cap*1.65).rg,polar);
    float ridge = terrain.x-.5;
    float frost = smoothstep(.63,.89,min(base.g,base.b));
    float snowball = smoothstep(9.,30.,-anomaly);
    // Cold worlds gain wide continental ice and a jagged floating margin.
    float boundary = mix(.69,.77,water)-.042*min(12.,max(0.,-anomaly))
                    +.032*max(0.,anomaly)-snowball*.64;
    float local = latitude+.19*ridge+.048*(terrain.y-.5);
    float ice = smoothstep(boundary-.047,boundary+.032,local);
    ice=max(ice,frost*(1.-warm));
    // Shallow shelves are inferred from neighbouring colours, not elevation data.
    if(detail>.52) {
      vec2 stepUV = vec2(.0011,.0023)*(1.+ridge);
      float shelf = .5*(sea(texture2D(land,uv+stepUV).rgb)
                       +sea(texture2D(land,uv-stepUV).rgb));
      float submerged = warm*(1.-water)*shelf*.85;
      float emerged = cold*water*(1.-shelf)*.72;
      water = clamp(water+submerged-emerged,0.,1.)*(1.-mainland);
    }
    vec3 ground=base*vec3(.88,.90,.84)+vec3(.029,.053,.085);
    ground=mix(ground,vec3(.32,.30,.24)+ridge*.18,warm*frost);
    float arid=(1.-smoothstep(.18,.46,abs(latitude-.33)+ridge*.17))*warm;
    ground=mix(ground,vec3(.64,.40,.22)+ridge*.39,arid*.70);
    ground=mix(ground,vec3(.16,.295,.17)+ridge*.28,warm*smoothstep(.54,.85,local)*.63);
    ground*=1.+ridge*.21;
    // Curled bands of current advect under an independent layer of capillary waves.
    vec2 stream = uv*vec2(9.,12.);
    stream.y += 1.1*fractal(stream*.36)+.44*ridge;
    vec2 drift = vec2(.021*clock,.002*clock);
    vec3 ripples = mix(texture2D(field,stream+drift).rgb,
                       texture2D(field,cap*2.3+drift).rgb,polar);
    float sst = clamp(.6-.84*latitude+.32*warm-.29*cold+.39*(ripples.r-.5),0.,1.);
    vec3 ocean = mix(vec3(.015,.077,.18),vec3(.013,.33,.49),sst);
    ocean += base.g*vec3(.0,.69,.58)+vec3(.023,.065,.088)*(ripples.g-.5);
    ocean += warm*vec3(.05,.05,.04);
    vec3 halfVec = normalize(light+vec3(0.,0.,1.0001));
    float gloss=max(0.,dot(normal,halfVec));
    float glint=pow(gloss,118.)*(.27+.67*ripples.g)+.13*pow(gloss,23.);
    ocean+=glint*vec3(.99,.86,.65)*(.65+.60*limb);
    vec3 iceColor = mix(vec3(.78,.859,.91),vec3(.64,.82,.91),water)
                 +.31*ridge+.11*(terrain.y-.5)+.08*snowball;
    vec3 surface = mix(mix(ground,ocean,water),iceColor,ice);
    // Two intersections: camera ray to cloud deck, solar ray for its shadow.
    const float shell = .009;
    vec3 cloudN = normalize(vec3(edge,sqrt(z*z+shell)));
    vec2 cuv = atlas(cloudN);
    float vapour = cloud(cuv);
    // Smooth the longitude singularity with a tangent-plane cloud cap.
    vec2 bank = vec2(.55,.18)+.24*polarMap(cloudN)-vec2(.0007*clock,0.);
    float capCloud = texture2D(clouds,bank).r;
    vapour = mix(vapour,capCloud,polar);
    float shadow = vapour;
    if(detail>.54 && mu>-.08) {
      vec3 ray = normalize(normal+light*(sqrt(mu*mu+shell)-mu));
      shadow=mix(cloud(atlas(ray)),capCloud,polar);
    }
    float cloudA = smoothstep(.028,.95,vapour)*.94+vapour*.17;
    cloudA=clamp(cloudA*(1.-.46*snowball),0.,1.);
    float daylight=sqrt(max(.0,mu))*.80+lit*.23;
    vec3 tint = mix(vec3(1.,.62,.355),vec3(1.,.988,.963),smoothstep(-.02,.30,mu));
    vec3 daylightRGB=daylight*tint+vec3(.057,.095,.16)*dusk;
    vec3 day = surface*(daylightRGB*(1.-shadow*.48)+vec3(.023,.036,.067));
    float night = 1.-smoothstep(-.22,.08,mu);
    float cities = texture2D(lights,uv,-.72).r;
    float bloom = texture2D(lights,uv,2.3).r;
    float glow = (max(0.,cities-.091)*1.70+max(.0,bloom-.104)*.87)*night;
    day += glow*vec3(1.,.68,.32)*(1.-ice);
    vec3 white = vec3(.017,.026,.053)+daylightRGB*(.74+.38*vapour);
    white+=vec3(.46,.18,.062)*twilight*dusk+glow*vec3(.17,.096,.041);
    vec3 surfaceLight = mix(day,white,cloudA);
    float path = optical*(1.+.26*haze);
    float mist = min(.88,(path*.71+path*path*.45)*scatter + .035*dusk);
    vec3 atmosphere = mix(air,vec3(.87,.98,1.),path*.54)+peach*twilight*.45;
    vec3 color = mix(surfaceLight,atmosphere,mist);
    color += vec3(.032,.087,.19)*dusk*(.73+.25*haze);
    color += peach*twilight*(.047+limb*.056);
    color += pow(sunArc,12.)*pow(limb,4.)*vec3(.43,.28,.125);
    gl_FragColor=vec4(mix(min(outLight,vec3(alpha)),clamp(color,0.,1.),coverage),
                      mix(alpha,1.,coverage));
  }
  `;

  // Seamless detail map. Build once, reuse in every frame and both views.
  function grain() {
    const pixels = new Uint8Array(256*256*4);
    const random = new Float32Array(256*256);
    let seed = 42;
    for(let i=0;i<random.length;i++){
      seed = (Math.imul(seed,1664525)+1013904223)>>>0;
      random[i]=seed/4294967296;
    }
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
      const i=256*y+x;
      let sum=0, weight=.42;
      for(let stride=32;stride>=1;stride/=2) {
        const mask=256/stride-1;
        const ix=Math.floor(x/stride), iy=Math.floor(y/stride);
        const nx=(ix+1)&mask, ny=(iy+1)&mask;
        let tx=x/stride-ix, ty=y/stride-iy;
        tx*=tx*(3-2*tx); ty*=ty*(3-2*ty);
        const a=random[256*iy+ix]*(1-tx)+random[256*iy+nx]*tx;
        const b=random[256*ny+ix]*(1-tx)+random[256*ny+nx]*tx;
        sum+=weight*(a*(1-ty)+b*ty);
        weight*=.62;
      }
      pixels[4*i]=Math.min(255,sum*247);
      pixels[4*i+1]=random[i]*255;
      pixels[4*i+2]=random[(i+31)&65535]*255;
      pixels[4*i+3]=255;
    }
    return pixels;
  }

  function program(gl, images) {
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) {
      const reason=gl.getAttachedShaders(p).map(s=>gl.getShaderInfoLog(s)).join(' ');
      gl.deleteProgram(p);
      throw Error('Earth shader unavailable: '+reason);
    }
    gl.useProgram(p);
    const buf=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(p,'point');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const loc=k=>gl.getUniformLocation(p,k);
    const u={};
    for(const name of ['rect','light','orientation','clock','pixel','anomaly','haze','infrared','detail','descent'])
      u[name]=loc(name);
    const textures=['land','clouds','lights','field'].map((name,i)=>{
      const t=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,t);
      if(i===3) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grain());
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,i===3?gl.REPEAT:gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(loc(name),i);
      return t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    return {
      draw({w,h,dpr=1,time,globes,quality=1}) {
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u.clock,time);
        gl.uniform1f(u.detail,quality);
        gl.uniform3f(u.descent,1,1,0);
        for(const g of globes) {
          if(g.r<1) continue;
          gl.uniform4f(u.rect,2*g.x/w-1,1-2*g.y/h,2*g.r/w,2*g.r/h);
          gl.uniform1f(u.pixel,.78/(g.r*dpr));
          gl.uniform3f(u.orientation,(g.lon/(2*Math.PI))%1,Math.cos(g.lat),Math.sin(g.lat));
          const [x,y,z]=g.sun, len=Math.hypot(x,y,z)||1;
          gl.uniform3f(u.light,x/len,y/len,z/len);
          gl.uniform1f(u.anomaly,g.temp-reference);
          gl.uniform1f(u.haze,Math.max(0,Math.min(1,(g.co2-260)/950)));
          gl.uniform1f(u.infrared,g.ir||0);
          const flight=globes.length===1?g.dive||0:0;
          if(flight<.39) gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
          if(flight>.025) {
            gl.uniform4f(u.rect,0,0,1,1);
            gl.uniform3f(u.descent,gl.drawingBufferWidth,gl.drawingBufferHeight,Math.min(1,flight));
            gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
          }
        }
      },
      destroy(){ for(const t of textures) gl.deleteTexture(t); gl.deleteProgram(p); gl.deleteBuffer(buf); }
    };
  }

  // CPU path for browsers without WebGL. Cache the inverse projection and
  // sample a smaller atlas. Rotation, lighting, climate and comparison remain live.
  function software(canvas,images) {
    const ctx=canvas.getContext('2d');
    const small=document.createElement('canvas');
    small.width=1024; small.height=512;
    const pen=small.getContext('2d',{willReadFrequently:true});
    const [earth,sky,lights]=images.map(img=>{
      pen.drawImage(img,0,0,1024,512);
      return pen.getImageData(0,0,1024,512).data;
    });
    const n=320;
    small.width=small.height=n;
    const frame=pen.createImageData(n,n);
    const out=frame.data;
    const axes=new Float32Array(n*n*3);
    const uv=new Int32Array(n*n);
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const i=(y*n+x)*3;
      const a=(x+.5)*2/n-1,b=1-(y+.5)*2/n;
      axes[i]=a; axes[i+1]=b;
      axes[i+2]=Math.sqrt(1-a*a-b*b);
    }
    let latitude;
    const sat=x=>Math.max(0,Math.min(1,x));
    return {
      draw({w,h,dpr=1,time,globes}){
        ctx.setTransform(dpr,0,0,dpr,0,0);
        ctx.clearRect(0,0,w,h);
        for(const g of globes) {
          if(g.r<1) continue;
          if(latitude!==g.lat) {
            latitude=g.lat;
            const c=Math.cos(latitude), s=Math.sin(latitude);
            for(let i=0;i<n*n;i++) {
              const a=axes[3*i], b=axes[3*i+1], z=axes[3*i+2];
              if(!(z>=0)) continue;
              const v=.5-Math.asin(Math.min(1,Math.max(-1,b*c+z*s)))/Math.PI;
              const u=.5+Math.atan2(a,z*c-b*s)/(2*Math.PI);
              uv[i]=Math.min(511,v*512|0)*1024+((u*1024|0)&1023);
            }
          }
          const offset=Math.round(g.lon*512/Math.PI), wind=Math.round(time*.67);
          const [sx,sy,sz]=g.sun, temp=g.temp-reference;
          const heat=sat(temp/9);
          for(let i=0;i<n*n;i++) {
            const z=axes[3*i+2];
            if(!(z>=0)) continue;
            const mu=axes[3*i]*sx+axes[3*i+1]*sy+z*sz;
            const shade=sat((mu+.1)*4);
            const day=.066+.96*Math.sqrt(Math.max(0,mu))+.12*shade;
            const col=(uv[i]+offset)&1023,row=uv[i]&~1023;
            const j=4*(row+col);
            const water=earth[j+2]>earth[j]+12 && earth[j+2]>earth[j+1]+10 && earth[j]<130 && (row>>10)<483;
            const ice=sat((Math.abs((row>>10)-256)/256-(water ? .77 : .69)-.04*temp)*9);
            const cloud=sky[4*(row+((col-wind)&1023))]/255;
            const glow=(1-shade)*Math.max(0,lights[j]-23)*(1-ice);
            const mist=(1-z)**3*(.16+.84*shade);
            const retreat=heat*sat((earth[j+2]-155)/74)*sat((earth[j+1]-155)/74);
            const r=water?8+heat*17:earth[j]*(1+heat*.34-.98*retreat);
            const green=water?53+heat*21:earth[j+1]*(1-.62*retreat);
            const b=water?95+heat*17:earth[j+2]*(1-.72*retreat);
            const amount=(1-cloud)*(1-ice)*day;
            const white=day*(cloud+ice*(1-cloud));
            out[4*i]=r*amount+209*white+1.6*glow+mist*48;
            out[4*i+1]=green*amount+225*white+glow+mist*119;
            out[4*i+2]=b*amount+242*white+.4*glow+mist*201+5;
            out[4*i+3]=255*sat(z*z*n*.27);
          }
          pen.putImageData(frame,0,0);
          const {x,y,r}=g;
          const aura=ctx.createRadialGradient(x,y,r*.99,x,y,r*1.095);
          aura.addColorStop(0,'rgba(94,178,255,.38)');
          aura.addColorStop(.42,'rgba(42,124,255,.09)');
          aura.addColorStop(1,'rgba(32,103,255,0)');
          ctx.fillStyle=aura;
          ctx.fillRect(x-r*1.1,y-r*1.1,r*2.2,r*2.2);
          ctx.drawImage(small,x-r,y-r,r*2,r*2);
        }
      },
      destroy(){}
    };
  }

  window.ClimatePlanet=function(canvas,basePath='./') {
    let last, renderer, images, dead=false;
    let gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:false,
      depth:false,stencil:false,powerPreference:'high-performance'});
    function draw(input) {
      if(dead) return;
      last=input;
      const {w,h,dpr=1}=input;
      if(!renderer||!(w>0 && h>0)) return;
      const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
      if(canvas.width!==width) canvas.width=width;
      if(canvas.height!==height) canvas.height=height;
      renderer.draw(input);
    }
    function setup() {
      if(dead||!images||gl?.isContextLost()) return;
      if(gl) {
        try { renderer=program(gl,images); }
        catch(error) {
          // Some mobile drivers expose WebGL but reject highp fragments.
          // A canvas cannot switch context types after initialization.
          console.warn('Using the CPU Earth renderer',error.message);
          canvas.removeEventListener('webglcontextlost',lost);
          canvas.removeEventListener('webglcontextrestored',setup);
          const replacement=canvas.cloneNode(false);
          canvas.replaceWith(replacement);
          canvas=replacement;
          gl=null;
        }
      }
      if(!gl) renderer=software(canvas,images);
      canvas.dataset.renderer=gl?'webgl':'canvas2d';
      if(last) draw(last);
    }
    const lost=e=>{e.preventDefault(); renderer=null; canvas.dataset.renderer='restoring';};
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('webglcontextrestored',setup);
    const ready=Promise.all(['surface','clouds','lights'].map(name=>new Promise((resolve,reject)=>{
      const map=new Image();
      map.onload=()=>resolve(map);
      map.onerror=()=>reject(new Error('Earth texture unavailable: '+name));
      map.src=basePath+'earth-'+name+'.webp';
    }))).then(maps=>{images=maps; setup();});
    return {draw, ready, destroy(){
      dead=true;
      canvas.removeEventListener('webglcontextlost',lost);
      canvas.removeEventListener('webglcontextrestored',setup);
      renderer?.destroy();
      renderer=images=last=null;
    }};
  };
})();
