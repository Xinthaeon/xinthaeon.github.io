/* Local WebGL 2 observatory. Distances, sail dimensions, ocean depths and
   arrow brightness are illustrative. Only the supplied row drives the model.
   Earth Day Map + Earth Clouds, Solar System Scope, CC BY 4.0
   https://www.solarsystemscope.com/textures/ • resized and relit here. */
(function () {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, rad = PI / 180, D = 5, focal = Math.sqrt(D * D - 1);
  const { sin, cos, sqrt, min, max, abs, hypot } = Math;
  const clamp = (x, lo, hi) => min(hi, max(lo, x));
  const cameras = {
    orbit:  [132, 13, .76],
    ocean:  [173,  4, 1.22],
    polar:  [ 32, 86, .76],
    inside: [135, 13, .85]
  };

  // The same pinhole camera projects meshes and analytic sphere intersections.
  // A unit sphere has an apparent radius of one unit in image coordinates.
  const worldVertex = `#version 300 es
  precision highp float;
  out vec2 uv;
  uniform vec2 scale;
  void main(){
    uv=vec2((gl_VertexID & 1)*2-1, (gl_VertexID>>1)*2-1)*1.40;
    gl_Position=vec4(uv*scale,0.,1.);
  }`;
  const worldFragment = `#version 300 es
  precision highp float;
  in vec2 uv;
  out vec4 frag;
  uniform sampler2D earth, clouds;
  uniform vec4 camera; // longitude, cos(latitude), sin(latitude), animation clock
  uniform vec4 levels; // s,d,q,j
  uniform vec4 control; // texture readiness, cutaway, flow visibility, pixel radius
  const float D=5., F=4.898979486, PI=3.141592654;
  const vec3 eye=vec3(0.,0.,D);
  const vec3 sun=vec3(-.77503,.45502,.43802);
  float sat(float x){return clamp(x,0.,1.);}
  float hash(vec2 p){
    vec3 r=fract(vec3(p.xyx)*vec3(.1073,.1031,.0973));
    r+=dot(r,r.yzx+19.19);
    return fract((r.x+r.y)*r.z);
  }
  vec2 sphereUV(vec3 p){
    vec3 a=vec3(p.x,camera.y*p.y+camera.z*p.z,camera.y*p.z-camera.z*p.y);
    return vec2(.5+(atan(a.x,a.z)+camera.x)/(2.*PI),.5-asin(clamp(a.y,-1.,1.))/PI);
  }
  // Screen-space antialiasing is evaluated before nonuniform conditional paths.
  // Periodic derivatives remove the otherwise blurred longitude seam.
  vec2 periodic(vec2 du){return vec2(du.x-floor(.5+du.x),du.y);}
  vec3 layerColor(float temp,vec3 base){
    float amount=1.-exp(-abs(temp)*1.7);
    vec3 hue=temp<0.?vec3(.09,.49,1.):vec3(1.,.42,.13);
    return mix(base,hue,amount*.88);
  }
  vec3 section(vec3 p,vec3 axis,float floorR){
    // Radial distance maps two effective boxes into a magnified ocean cap.
    vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
    vec3 up=cross(side,axis);
    vec2 q=vec2(dot(p,side),dot(p,up))/sqrt(1.-floorR*floorR);
    float r=length(q), depth=1.-r;
    float theta=atan(q.y,q.x);
    vec3 a=layerColor(levels.x,vec3(.032,.56,.71));
    vec3 b=layerColor(levels.y,vec3(.028,.18,.37));
    float aa=clamp(2.2/control.w,.002,.026);
    float boundary=smoothstep(.22-aa,.22+aa,depth);
    vec3 col=mix(a,b,boundary)*(.42+.50*r+.15*q.y);
    col*=.86+.12*sin(r*29.)+.02*cos(104.*r+sin(7.*theta+camera.w*.21));
    col+=vec3(.29,.77,.98)*(.52*exp(-abs(depth-.22)*135.)+.69*exp(-depth*95.));
    col+=vec3(.039,.12,.15)*pow(.5+.5*cos(85.*r),13.);
    // Signed q at the surface and j across the interface. Reversals change
    // direction immediately. At zero flux the corresponding arrows vanish.
    if(control.z>.5 && r>.39){
      float outer=step(.74,r);
      float v=mix(levels.w,levels.z,outer);
      float local=mix((.78-r)/.39,(1.-r)/.22,outer);
      float phase=fract(camera.w*(.3+.18*min(abs(v),2.)));
      float t=(v<0.?1.-local:local);
      float edge=abs(fract(theta*1.90985932+.5)-.5)*r;
      float taper=smoothstep(.01,.14,t)*(1.-smoothstep(.84,.99,t));
      float tip=abs(t-.68+edge*1.6);
      float shape=max((1.-smoothstep(.012,.029,edge))*step(t,.68),
                      (1.-smoothstep(.034,.101,tip))*(1.-smoothstep(.08,.12,edge)));
      float pulse=.50+.50*exp(-36.*(t-phase)*(t-phase));
      col+=vec3(.72,1.,1.)*taper*shape*pulse*sat(abs(v)*4.);
    }
    return col;
  }
  void main(){
    float r2=dot(uv,uv), r=sqrt(r2);
    if(r>1.39)discard;
    vec3 ray=normalize(vec3(uv,-F));
    float center=-D*ray.z, disc=1.-(D*D*r2)/(F*F+r2);
    vec3 p=eye+ray*(center-sqrt(max(0.,disc)));
    vec3 n=normalize(p);
    float mu=dot(n,sun), f=1.-sat(dot(n,-ray));
    float lit=smoothstep(-.14,.16,mu);
    float edge=1./control.w;
    vec2 coord=sphereUV(n), dx=periodic(dFdx(coord)), dy=periodic(dFdy(coord));
    float k=.045+smoothstep(-.20,.55,mu);
    float d=max(r-1.,0.);
    float glow=(.84*exp(-169.*d)+.195*exp(-36.*d)+.049*exp(-10.*d))*k;
    vec3 atm=mix(vec3(.040,.25,.65),vec3(.27,.68,1.),smoothstep(-.2,.8,mu));
    vec4 halo=vec4(atm,1.)*glow;
    if(r>=1.+edge){
      frag=halo;
      gl_FragDepth=1.;
      return;
    }
    vec3 col=vec3(.018,.13,.29);
    vec3 axis=normalize(vec3(.76,-.14,.64));
    float plane=.60;
    if(control.y>.5 && dot(n,axis)>plane){
      p=eye+ray*((plane-dot(eye,axis))/dot(ray,axis));
      // At grazing incidence the plane can lie beyond the far hemisphere.
      // Outside the truncated sphere the star field remains visible.
      if(dot(p,p)>1.)discard;
      col=section(p,axis,plane);
    }else{
      vec3 tex=textureGrad(earth,coord,dx,dy).rgb;
      float water=smoothstep(.06,.24,tex.b-tex.r);
      // Ocean relief and a broad sun-glitter lobe are dimmed by cloud shadow.
      vec3 sea=vec3(.008,.072,.169)+tex*vec3(.50,.70,.88);
      vec3 land=tex*vec3(1.03,1.11,1.03);
      vec3 ground=mix(land,sea,water);
      float diff=pow(max(0.,mu),.54);
      float spec=max(dot(n,normalize(sun-ray)),0.);
      float flash=(.33*pow(spec,35.)+.72*pow(spec,240.))*water;
      ground*=vec3(.058,.090,.16)+diff*vec3(1.12,1.095,1.09);
      ground+=vec3(1.,.91,.71)*flash;
      // Clouds at a distinct ray depth have parallax and directional shadows.
      vec3 pn=normalize(eye+ray*(center-sqrt(max(0.,disc+.012))));
      vec2 wind=vec2(.00018*camera.w,0.);
      float cloud=textureGrad(clouds,sphereUV(pn)+wind,dx,dy).r;
      float shade=textureGrad(clouds,sphereUV(normalize(n+sun*.008))+wind,dx,dy).r;
      float cover=pow(smoothstep(.012,.985,cloud),.72);
      ground*=1.-.68*shade;
      vec3 cloudRGB=mix(vec3(.32,.47,.61),vec3(1.,.997,.972),sat(.52+cloud-.66*shade));
      col=mix(ground,cloudRGB*(.087+1.04*diff),cover);
      col*=mix(vec3(.3,.52,.78),vec3(1.),lit);
      // Sparse stylised night lights. They do not encode observations.
      if(mu<.1 && water<.5){
        vec2 grid=vec2(fract(coord.x),coord.y)*vec2(2304.,1152.);
        float town=hash(floor(grid));
        float density=smoothstep(.32,.92,hash(floor(grid/18.)));
        float landbelt=smoothstep(.16,.32,coord.y)*(1.-smoothstep(.59,.73,coord.y));
        col+=vec3(.88,.48,.16)*pow(town,16.)*density*landbelt*(1.-lit)*(1.-cover)*.63;
      }
      col+=vec3(.076,.22,.42)*pow(f,1.65)*(.085+lit);
      col+=vec3(.26,.63,1.)*pow(f,5.7)*(.08+.84*lit);
      col+=vec3(.78,.31,.068)*exp(-abs(mu)*13.)*pow(f,2.9);
      if(control.x<.5)col=vec3(.024,.154,.32)*(.2+diff)+atm*f*f*k;
    }
    frag=mix(vec4(col,1.),halo,smoothstep(1.-edge,1.+edge,r));
    gl_FragDepth=.5-.125*p.z;
  }`;

  const craftVertex = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 point;
  layout(location=1) in vec4 tint;
  layout(location=2) in float across;
  out vec4 rgba;
  out float fade;
  uniform vec2 scale;
  void main(){
    gl_Position=vec4(point.xy*scale,-.25*point.z,1.);
    rgba=tint;
    fade=across;
  }`;
  const craftFragment = `#version 300 es
  precision highp float;
  in vec4 rgba;
  in float fade;
  out vec4 frag;
  void main(){frag=vec4(rgba.rgb,rgba.a*(1.-smoothstep(.08,1.,abs(fade))));}`;

  // Construct the orbit meshes in camera coordinates. Strokes are triangle
  // strips with screen-space normals, so subpixel hardware line limits do not
  // change the apparent width. All points retain z for planetary occlusion.
  const gold=[1,.807,.495], ivory=[1,.953,.795], blue=[.29,.82,1], mint=[.38,1,.77];
  const add=(p,v,k=1)=>[p[0]+k*v[0],p[1]+k*v[1],p[2]+k*v[2]];
  const project=p=>[p[0]*focal/(D-p[2]),p[1]*focal/(D-p[2]),p[2]];
  const polar=(r,a,z=0)=>[r*cos(a),r*sin(a),z];
  function tracks(){
    const data=new Float32Array(65536*8);
    let index=0, pixel=1/300;
    function vertex(p,c,a,w=0){
      data[index++]=p[0]; data[index++]=p[1]; data[index++]=p[2];
      data[index++]=c[0]; data[index++]=c[1]; data[index++]=c[2];
      data[index++]=a; data[index++]=w;
    }
    function line(a,b,c,width,alpha,end=alpha){
      const x=b[0]-a[0], y=b[1]-a[1], k=width/(hypot(x,y)||1);
      const dx=-y*k, dy=x*k;
      const A=[a[0]+dx,a[1]+dy,a[2]], B=[a[0]-dx,a[1]-dy,a[2]];
      const C=[b[0]+dx,b[1]+dy,b[2]], E=[b[0]-dx,b[1]-dy,b[2]];
      vertex(A,c,alpha,1);vertex(B,c,alpha,-1);vertex(C,c,end,1);
      vertex(C,c,end,1);vertex(B,c,alpha,-1);vertex(E,c,end,-1);
    }
    function glint(p,c,r,a){
      const side=add(p,[r,0,0],-1), top=add(p,[0,r,0],-1);
      line(side,p,c,r,0,a);line(p,add(p,[r,0,0]),c,r,a,0);
      line(top,p,c,.21*r,0,a*.52);line(p,add(p,[0,r,0]),c,.21*r,a*.52,0);
    }
    function circle(fn,c,width,alpha,n=144){
      let p=fn(0);
      for(let i=1;i<=n;i++){
        const q=fn(i*TAU/n);
        line(p,q,c,width,alpha);
        p=q;
      }
    }
    // Each leaf is a shallow folded quadrilateral whose tilt controls its
    // presented area. Facets and a hinge catch separate glints.
    function orbit(radius,bank,inclination,t,shade,primary){
      const u=polar(1,bank), v=polar(cos(inclination),bank-PI/2,sin(inclination));
      const at=a=>add(add([0,0,0],u,radius*cos(a)),v,radius*sin(a));
      const rail=a=>project(at(a));
      circle(rail,gold,max(.0021,pixel*1.04),primary?.50:.33);
      if(!primary)return;
      const open=sqrt(clamp(shade/.016,0,1));
      if(open<.001)return;
      const sweep=.047*t, count=116;
      for(let i=0;i<count;i++){
        if(i%15>11)continue;
        const a=(i+.3)*TAU/count+sweep, p=at(a), center=project(p);
        const tangent=add(add([0,0,0],v,cos(a)),u,-sin(a));
        const tilt=.7+.19*sin(4.*a+.7*t)+.4*(1.-open);
        const span=add([0,0,0],tangent,.015+.009*open);
        const sailAxis=add(add([0,0,0],u,-sin(bank)*cos(tilt)),v,-cos(bank)*cos(tilt));
        const height=add(sailAxis,[sin(bank)*sin(inclination),-cos(bank)*sin(inclination),-cos(inclination)],sin(tilt));
        const mast=add([0,0,0],height,.028+.043*open);
        const corner=(x,y)=>project(add(add(p,span,x),mast,y));
        const A=corner(-.71,1), B=corner(.9,1), C=corner(.71,-1), E=corner(-.9,-1);
        const sparkle=pow16(max(0,cos(5*a-.54*t)));
        const f=.44+.29*cos(3*a)+.17*sin(6*a+t*.42)+.6*sparkle;
        const shadeSide=[.46+.47*f,.26+.43*f,.09+.21*f];
        const dark=[.24,.145,.061];
        vertex(A,ivory,.99);vertex(B,gold,.99);vertex(center,shadeSide,.99);
        vertex(B,gold,.97);vertex(C,shadeSide,.99);vertex(center,dark,.99);
        vertex(C,shadeSide,.99);vertex(E,gold,.99);vertex(center,ivory,.99);
        vertex(A,ivory,.99);vertex(E,dark,.99);vertex(center,shadeSide,.99);
        line(A,B,ivory,max(pixel*.64,.0016),.91);
        line(E,C,gold,max(pixel*.61,.0013),.44);
        if(sparkle>.47)glint(B,gold,.032+.033*sparkle,.56*sparkle);
      }
    }
    function collector(shade,t){
      // A sun-facing fan sits at the junction of the shortwave and bank paths.
      const a=2.61, axis=polar(1,a), side=polar(1,a-PI/2);
      const open=sqrt(min(1,shade/.016));
      const at=(u,v,z)=>project(add(add([0,0,.46+z],axis,1.132-.34*u*u+v),side,u));
      const leaf=(u,v)=>at(u,v*open,.36*v);
      let last=at(-.365,0,0);
      for(let i=-6;i<=6;i++){
        const u=i*.054, mid=at(u,0,0);
        const q=at(u+.027,0,0);
        line(last,q,gold,max(pixel,.0017),.67);last=q;
        const a=leaf(u-.018,.057),b=leaf(u+.024,.048);
        const c=leaf(u+.018,-.057),d=leaf(u-.024,-.048);
        const flash=pow16(.5+.5*cos(1.2*t-.87*i));
        const amber=[.7+.3*flash,.41+.48*flash,.11+.41*flash];
        vertex(a,ivory,.98);vertex(b,gold,.98);vertex(mid,amber,.98);
        vertex(b,gold,.98);vertex(c,amber,.98);vertex(mid,ivory,.98);
        vertex(c,amber,.98);vertex(d,ivory,.98);vertex(mid,gold,.98);
        vertex(d,amber,.98);vertex(a,ivory,.98);vertex(mid,amber,.98);
        line(a,b,ivory,max(.0015,pixel*.79),.83);
        if(flash>.20)glint(a,gold,.055,.76*flash);
      }
    }
    function pow16(x){ x*=x; x*=x; x*=x; return x*x; }
    function flow(fn,c,alpha,t,n=26){
      let p=fn(0);
      const thick=max(.005,pixel*1.23), frac=t-Math.floor(t);
      for(let i=1;i<=n;i++){
        const v=i/n, q=fn(v), pulse=max(0,1-abs(frac-v)*5.7);
        const s=alpha*min(1,5*v,6*(1-v))*(.46+.54*pulse);
        line(p,q,c,thick,s);
        line(p,q,c,thick*3.4,.18*s);
        p=q;
      }
      const u=.13+.74*frac, marker=fn(u), before=fn(u-.05);
      const dx=marker[0]-before[0], dy=marker[1]-before[1];
      const l=max(.028,5*pixel)/(hypot(dx,dy)||1);
      const a=alpha*(.4+.6*sin(PI*frac));
      for(const side of [-.5,.5]){
        line(add(marker,[-dx-side*dy,-dy+side*dx,0],l),marker,c,.8*thick,a);
      }
      glint(marker,c,thick*3.3,.58*a);
    }
    function craft(row,t,show,view,R){
      index=0; pixel=1/R;
      if(view==='ocean'||view==='inside')return data.subarray(0,0);
      const shade=max(0,row.shade||0);
      orbit(1.18,.335,.83,t,shade,true);
      orbit(1.225,.335,.823,t,shade,false);
      orbit(1.245,-.41,-.74,t,shade,false);
      if(shade>0)collector(shade,t);
      if(show){
        const sunA=2.61, axis=polar(1,sunA), side=polar(1,sunA-PI/2);
        const sw=min(1,max(0,row.incoming??340)/340);
        const lw=min(1,max(0,row.olr??238)/250);
        for(let i=-2;i<=2;i++){
          const shift=.136*i;
          const inbound=u=>add(add([0,0,.19],axis,1.98-u*.994),side,shift);
          if(sw>0)flow(inbound,gold,.78*sqrt(sw),.53*t+.29*i,18);
        }
        // Direct reflection and additional interception have separate paths.
        if(row.reflected>0){
          flow(u=>[-.855-.81*u,.518+.17*u,.27],gold,.56*min(1,sqrt(row.reflected/102)),.48*t+.4);
        }
        if(shade>0){
          flow(u=>[-1.045-.42*u,.654+.81*u,.32],ivory,.74*min(1,sqrt(shade/.008)),.50*t+.15);
        }
        if(lw>0){
          for(let i=0;i<7;i++){
            const a=.45-i*.382;
            flow(u=>polar(.991+(.53+.15*sin(8*a))*u,a,.20),blue,.64*sqrt(lw),.37*t+i*.32,14);
          }
        }
      }
      const stock=max(0,row.bank||0), charge=max(0,row.charge||0), back=max(0,row.back||0);
      if(stock+charge+back>1e-9){
        const node=[1.012,.863,.56], r=.046+.029*min(1,sqrt(stock/220));
        glint(node,gold,r*2.3,.34);
        circle(a=>add(node,polar(r,a)),ivory,max(.004,pixel),.94,42);
        circle(a=>add(node,[1.52*r*cos(a),.32*r*cos(a)+.38*r*sin(a),.04*sin(a)]),gold,max(.0034,pixel),.87,50);
        glint(node,ivory,.013+r*.35,stock>0?1:.34);
        const sunlight=row.sunCharge??charge;
        if(show && sunlight>0){
          // The incoming branch begins above the globe in the array.
          const deposit=u=>[-1.05+2.062*u,.627+.236*u+1.94*u*(1-u),.62];
          flow(deposit,gold,.48+.38*min(1,sqrt(sunlight)),t*.29,64);
        }
        if(show && row.heatCharge>0){
          flow(u=>[.534+.478*u,.845+.018*u+.115*sin(u*PI),.59],mint,.72,t*.52);
        }
        if(show && back>0){
          const deliver=u=>[1.012-.192*u+.08*sin(u*PI),.863-.345*u,.59];
          flow(deliver,mint,.55+.45*min(1,sqrt(back)),t*.64,18);
        }
      }
      return data.subarray(0,index);
    }
    return craft;
  }

  function program(gl,v,f,names) {
    const handle=gl.createProgram();
    for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,code);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(handle,s);
      gl.deleteShader(s);
    }
    gl.linkProgram(handle);
    if(!gl.getProgramParameter(handle,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(handle));
    const p={handle};
    for(const n of names.split(' '))p[n]=gl.getUniformLocation(handle,n);
    return p;
  }
  window.createGlobe=function createGlobe(canvas){
    if(!window.earthTextures?.daymap||!window.earthTextures.clouds)throw new Error('Missing local Earth textures');
    const g=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,depth:true,
      antialias:false,stencil:false,preserveDrawingBuffer:false});
    if(!g)throw new Error('WebGL 2 unavailable');
    const craft=tracks(), pointers=new Map();
    const state=canvas.dataset;
    let world,mesh,buffer,vao,ready=false,loadID=0;
    let view='orbit', zoom=1, yaw=0,pitch=0, time=0, row={}, spin=true,flows=true;
    let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dirty=true,last=0,request=0,lost=false,visible=true, radius=1;
    const ext=g.getExtension('WEBGL_debug_renderer_info');
    const software=ext&&/SwiftShader|llvmpipe|Software|Microsoft Basic/i.test(g.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    const maxPixels=software?480000:2450000;
    const interval=software?1000/20:1000/48;
    function schedule(){
      if(!request&&!lost&&visible&&!document.hidden)request=requestAnimationFrame(frame);
    }
    function invalidate(){
      dirty=true;
      schedule();
    }
    function sync(){
      Object.assign(state,{renderer:'webgl2',ready,view,zoom:zoom.toFixed(3),spin,paused,flows});
      invalidate();
    }
    function frame(now){
      request=0;
      if(lost||!visible||document.hidden)return;
      if(!dirty&&now-last<interval-1){schedule();return;}
      const dt=last?min(.08,(now-last)*.001):0;
      if(!paused&&ready){
        time+=dt;
        if(spin&&!pointers.size)yaw+=dt*.017;
      }
      dirty=false;last=now;
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=min(window.devicePixelRatio||1,2,sqrt(maxPixels/(w*h)));
      const W=Math.round(w*ratio),H=Math.round(h*ratio);
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
      const R=.5*min(W,H)*cameras[view][2]*zoom;
      radius=R/ratio;
      const sx=2*R/W,sy=2*R/H;
      g.viewport(0,0,W,H);
      g.disable(g.BLEND);
      g.depthMask(true);
      g.enable(g.DEPTH_TEST);
      g.depthFunc(g.LEQUAL);
      g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
      g.bindVertexArray(null);
      g.useProgram(world.handle);
      g.uniform2f(world.scale,sx,sy);
      g.uniform4f(world.camera,yaw,cos(pitch),sin(pitch),time);
      g.uniform4f(world.levels,row.s||0,row.d||0,row.q||0,row.j||0);
      g.uniform4f(world.control,+ready,+(view==='inside'),+flows,R);
      g.drawArrays(g.TRIANGLE_STRIP,0,4);
      const points=craft(row,time,flows,view,R);
      if(points.length){
        g.enable(g.BLEND);
        g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA);
        g.depthMask(false);
        g.bindVertexArray(vao);
        g.useProgram(mesh.handle);
        g.uniform2f(mesh.scale,sx,sy);
        g.bindBuffer(g.ARRAY_BUFFER,buffer);
        g.bufferData(g.ARRAY_BUFFER,points,g.STREAM_DRAW);
        g.drawArrays(g.TRIANGLES,0,points.length/8);
      }
      if(ready&&!paused)schedule();
    }
    function initialize(){
      const epoch=++loadID;
      ready=false;
      world=program(g,worldVertex,worldFragment,'scale camera levels control earth clouds');
      mesh=program(g,craftVertex,craftFragment,'scale');
      vao=g.createVertexArray();
      g.bindVertexArray(vao);
      buffer=g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER,buffer);
      for(const [attr,count,offset] of [[0,3,0],[1,4,12],[2,1,28]]){
        g.enableVertexAttribArray(attr);
        g.vertexAttribPointer(attr,count,g.FLOAT,false,32,offset);
      }
      g.bindVertexArray(null);
      g.useProgram(world.handle);
      g.uniform1i(world.earth,0);
      g.uniform1i(world.clouds,1);
      const ids=[g.createTexture(),g.createTexture()];
      const limit=g.getParameter(g.MAX_TEXTURE_SIZE);
      ids.forEach((texture,i)=>{
        g.activeTexture(g.TEXTURE0+i);
        g.bindTexture(g.TEXTURE_2D,texture);
        g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
        g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
      });
      // Sequential decoding limits peak memory. Only local JPEG data URLs are used.
      (async()=>{
        for(let i=0;i<2;i++){
          const img=new Image();
          img.src=window.earthTextures[i?'clouds':'daymap'];
          await img.decode();
          if(lost||epoch!==loadID)return;
          const dst=document.createElement('canvas');
          dst.width=min(limit,i||software?2048:4096,img.naturalWidth);
          dst.height=dst.width/2;
          const ctx=dst.getContext('2d',{alpha:false});
          ctx.imageSmoothingQuality='high';
          ctx.drawImage(img,0,0,dst.width,dst.height);
          g.activeTexture(g.TEXTURE0+i);
          g.bindTexture(g.TEXTURE_2D,ids[i]);
          g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,dst);
          g.generateMipmap(g.TEXTURE_2D);
          dst.width=dst.height=1;
          img.removeAttribute('src');
        }
        ready=true;
        sync();
      })().catch(error=>{
        if(epoch===loadID&&!lost){state.error='textures';console.error(error);}
      });
      sync();
    }
    function home(){
      zoom=1;
      yaw=cameras[view][0]*rad;
      pitch=cameras[view][1]*rad;
      sync();
    }
    function magnify(factor){
      if(Number.isFinite(factor)&&factor>0)zoom=clamp(zoom*factor,.65,2.6);
      sync();
    }
    function turn(dx,dy){
      yaw-=dx;
      pitch=clamp(pitch+dy,-.499*PI,.499*PI);
      invalidate();
    }
    canvas.style.touchAction='none';
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,[e.clientX,e.clientY]);
    });
    canvas.addEventListener('pointermove',e=>{
      const prev=pointers.get(e.pointerId);
      if(!prev)return;
      const current=[e.clientX,e.clientY];
      pointers.set(e.pointerId,current);
      if(pointers.size===1)turn((current[0]-prev[0])/radius,(current[1]-prev[1])/radius);
      else if(pointers.size===2){
        const other=[...pointers.values()].find(p=>p!==current);
        const distance=p=>max(2,hypot(other[0]-p[0],other[1]-p[1]));
        magnify(distance(current)/distance(prev));
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
    }
    canvas.addEventListener('wheel',e=>{
      e.preventDefault();
      magnify(Math.exp(clamp(-e.deltaY*(e.deltaMode===0?.0013:.035),-.35,.35)));
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      const move={ArrowLeft:[-.09,0],ArrowRight:[.09,0],ArrowUp:[0,-.09],ArrowDown:[0,.09]}[e.key];
      if(move){turn(...move);e.preventDefault();}
    });
    canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();lost=true;ready=false;state.ready='false';
    });
    canvas.addEventListener('webglcontextrestored',()=>{lost=false;initialize();});
    document.addEventListener('visibilitychange',()=>{last=0;invalidate();});
    new ResizeObserver(invalidate).observe(canvas);
    if(window.IntersectionObserver){
      new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;last=0;invalidate();}).observe(canvas);
    }
    home();
    initialize();
    return {
      view(name){if(Object.hasOwn(cameras,name)){view=name;home();}},
      update(next){row=next||{};state.time=String(row.t??0);invalidate();},
      pause(value){paused=!!value;last=0;sync();},
      spin(value){spin=!!value;sync();},
      zoom:magnify,home,
      flows(value){flows=!!value;sync();}
    };
  };
})();
