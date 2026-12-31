import * as T from "three";

export function finish(rgb: number[], gem = 0, print = 0) {
  return new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Vector3(...rgb) },
      gem: { value: gem },
      stamp: { value: print },
    },
    side: T.DoubleSide,
    vertexShader: `
 varying vec3 n,p,l;
 void main(){n=normalMatrix*normal;p=(modelMatrix*vec4(position,1.)).xyz;l=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `
 varying vec3 n,p,l;uniform vec3 tint;uniform float gem,stamp;
 float band(float v,float a,float w,float blur){return 1.-smoothstep(w,w+blur,abs(v-a));}
 void main(){
 vec3 N=normalize(n);if(!gl_FrontFacing) N=-N;
 float ridges=0.;
 if(stamp>0. && l.y>0.){
 vec2 q=l.xz;q.y+=6.*sin(q.x*.073)+14.;q.x+=.16*q.y;float d=length(q*vec2(1.,.797));
 float phase=d*1.37+.6*sin(q.x*.14)+.032*q.y+2.4*smoothstep(8.,48.,q.y)*sin(q.x*.065);
 ridges=smoothstep(.1,.98,sin(phase))*(1.-smoothstep(46.,50.,length(l.xz)));
 N=normalize(N+vec3(.048*ridges,.05*ridges,0.));}
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 float v=dot(R,normalize(vec3(.24,.94,.26)))+.06*sin(R.x*5.+R.y*2.);
 float u=dot(R,normalize(vec3(.94,-.24,.36)));
 float k=.47+.36*smoothstep(-.3,.86,v)+.17*R.z;
 k+=.58*band(v,-.63,.09,.21)+.24*band(v,-.91,.01,.04);
 k-=.23*band(v,-.31,.055,.055)+.3*band(v,.21,.032,.084);
 k+=.38*band(v,.032,.04,.03)+.45*band(v,.46,.025,.06);
 k+=.4*band(u,-.62,.065,.16)-.17*band(u,.73,.045,.042);
 float beam=pow(max(0.,dot(R,normalize(vec3(-.63,.55,.55)))),22.);
 float sky=band(u,.32,.035,.07)*smoothstep(.1,.6,v);
 vec3 c=mix(vec3(.075,.087,.102),tint*max(.05,k),.97);
 c+=vec3(.63,.85,1.)*pow(max(-R.y,0.),5.)*.23;
 c+=vec3(.97,1.,1.)*(.36*pow(max(0.,k-.59),2.)+beam*.98+sky*.42);
 c=mix(c,tint*1.06,.24*pow(1.-abs(N.z),2.));
 float grain=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
 if(tint.b>.95&&gem<.5)c=mix(c,vec3(.86,.85,.84),.20+.11*grain);
 c*=1.-.55*ridges;
 c+=.042*(grain-.5);
 if(gem>0.){
 vec3 F=normalize(cross(dFdx(p),dFdy(p)));
 vec3 r=reflect(vec3(0.,0.,-1.),F);
 float a=sin(14.*r.x+5.*r.z)*cos(9.*r.y-3.*r.x);
 c=tint*(.67+.44*a+.23*sin(20.*r.y+12.*r.x))+vec3(.13,.19,.25)*(.5+.5*r.z);
 vec3 L=normalize(vec3(-.55,.76,.38));
 float cuts=cos(47.*atan(l.z,l.x))*.50+.5;
 c=mix(c,tint*.28+vec3(.062,.105,.145),cuts*.37);
 c+=.22*pow(max(0.,dot(L,r)),4.)+vec3(1.)*smoothstep(.62,.95,a)+vec3(.97,.92,.83)*pow(abs(dot(r,normalize(vec3(.5,-.3,.6)))),14.);
 }
 gl_FragColor=vec4(c,1.);
 }`,
  });
}

const waves = `
uniform vec4 wake[8];uniform vec2 span;
float wave(vec2 p){
 float h=0.;
 // A short, dispersive wave packet leaving each contact point.
 for(int i=0;i<8;i++){
   vec4 w=wake[i];
   if(w.w<=0.) continue;
   vec2 q=(p-w.xy)*vec2(1.,1.27);
   float r=length(q);
   float bend=3.*sin(.024*q.x)*sin(.032*q.y);
   float d=r-w.z+bend;
   float envelope=exp(-d*d/3900.)*smoothstep(15.,80.,r);
   float phase=.112*d+.00023*d*d;
   h+=w.w*envelope*(sin(phase)+.105*sin(2.*phase));
   // Local displacement at contact. Entry makes a low lip, without spray.
   if(w.z<190. && r<154.){
     float rim=r-86.-.32*(w.z-94.)+4.*sin(.09*q.y)+3.*sin(.1*q.x);
     float contact=w.w*(1.-smoothstep(127.,190.,w.z));
     float lobe=.5+.5*sin(.104*q.x+.056*q.y+float(i))*cos(.14*q.y);
     float jet=(.75+1.85*lobe)*smoothstep(.36,.9,abs(q.x)/max(1.,r));
     h+=contact*exp(-rim*rim/95.)*(i<4?.62:1.05+jet);
   }
 }
 return h;
}`;
// Small beads thrown from the upper edge of each emerging ring. They use the
// same world units and clock as the wake, with no work in the resting pose.
function surfaceSpray(
  wake: T.Vector4[],
  span: T.Vector2,
  depth: T.DepthTexture,
  floor:T.Texture,
) {
  const geometry = new T.BufferGeometry();
  const positions: number[] = [];
  // Each column breaks into a larger head and a short trail of satellite drops.
  const seeds=[
    [.2,.036,.33,6.1],[.24,.055,.245,4.2],[.16,.078,.166,3.1],
    [.39,.09,.298,2.4],[.08,.085,.19,2.8],
    [1.23,.083,.279,3.6],[1.31,.116,.16,2.1],
    [2.67,.042,.38,6.8],[2.64,.06,.27,4.5],[2.72,.074,.195,3],
    [2.44,.084,.275,2.9],[2.78,.092,.34,2.2],
    [3.46,.092,.225,4],[3.54,.108,.17,2.5],
  ];
  const params: number[] = [];
  for (let i = 0; i < 4; i++)
    for (const [angle, delay, flight, radius] of seeds) {
      positions.push(0, 0, 0);
      params.push(
        angle + 0.26 * Math.sin(i * 4 + angle),
        delay + 0.012 * i,
        flight,
        radius,
      );
    }
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("seed", new T.Float32BufferAttribute(params, 4));
  const pixelScale = { value: 1 };
  const sprayMat = new T.ShaderMaterial({
    uniforms: {
      wake: { value: wake },
      span: { value: span },
      pixelScale,
      depthMap: { value: depth },floorMap:{value:floor},
    },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      uniform vec4 wake[8];
      uniform vec2 span;
      uniform float pixelScale;
      attribute vec4 seed;
      varying float opacity, altitude;
      varying vec2 uvCenter,dir;
      varying float stretch;
      void main(){
        vec4 source=wake[4+gl_VertexID/${seeds.length}];
        float t=(source.z-94.)/312.-seed.y;
        if(source.w<=0. || t<=0. || t>=seed.z){
          gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
        }
        float part=t/seed.z;
        altitude=2080.*t*(seed.z-t);
        vec2 axis=vec2(cos(seed.x),.79*sin(seed.x));
        vec2 speed=axis*(190.+seed.w*12.);
        vec2 up=vec2(-.11,.78);
        vec2 p=source.xy+axis*88.+speed*t+up*altitude;
        vec2 velocity=speed+up*2080.*(seed.z-2.*t);
        dir=normalize(vec2(velocity.x,-velocity.y));
        stretch=1.+.9*(1.-smoothstep(0.,.38,part))+.36*smoothstep(.68,1.,part);
        uvCenter=.5+p/span;
        gl_Position=vec4(uvCenter*2.-1.,0.,1.);
        gl_PointSize=max(2.,2.3*seed.w*stretch*pixelScale);
        opacity=smoothstep(0.,.13,part)*(1.-smoothstep(.77,1.,part));
      }`,
    fragmentShader: `
      uniform sampler2D depthMap,floorMap;
      uniform vec2 span;
      varying float opacity, altitude;
      varying vec2 uvCenter,dir;
      varying float stretch;
      void main(){
        vec2 v=2.14*(gl_PointCoord-.5);
        vec2 q=v+vec2(dir.y,-dir.x)*dot(vec2(dir.y,-dir.x),v)*(stretch-1.);
        float r=dot(q,q);
        if(r>1. || 1000.-texture2D(depthMap,uvCenter).x*2000.>altitude) discard;
        vec3 n=vec3(q,sqrt(max(0.,1.-r)));
        vec2 coord=uvCenter-q*85./span;
        vec3 caustic=texture2D(floorMap,span.y>span.x?vec2(1.-coord.y,coord.x):coord).rgb;
        float rim=smoothstep(.34,.88,r);
        vec3 water=mix(caustic*vec3(.65,.84,.96),vec3(.07,.27,.4),rim);
        float sun=pow(max(dot(n,normalize(vec3(-.62,-.77,1.))),0.),19.);
        float glint=pow(max(dot(n,normalize(vec3(.32,.75,.6))),0.),9.);
        water+=vec3(.91,.99,1.)*(1.45*sun+.82*glint+.66*smoothstep(.67,1.,r));
        gl_FragColor=vec4(water,opacity*(.82+.15*rim)*(1.-smoothstep(.85,1.,r)));
      }`,
  });
  const beads = new T.Points(geometry, sprayMat);
  beads.frustumCulled = false;
  return {
    beads,
    pixelScale,
    dispose: () => {
      geometry.dispose();
      sprayMat.dispose();
    },
  };
}

export function surface(canvas: HTMLCanvasElement, pool: T.Texture) {
  const W = 1920,
    H = 1016;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false });
  renderer.autoClear = true;
  renderer.setClearColor(0, 0);
  const camera = new T.OrthographicCamera(-960, 960, 508, -508, 1, 2001);
  camera.position.z = 1001;
  const scene = new T.Scene(),
    lake = new T.Scene();
  const modelRT = new T.WebGLRenderTarget(W, H, {
    samples: 2,
    depthTexture: new T.DepthTexture(W, H, T.UnsignedIntType),
  });
  const shadowRT = new T.WebGLRenderTarget(960, 508);
  const shadowMat = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
varying float strength;void main(){strength=smoothstep(-310.,75.,modelMatrix[3].z);vec4 p=modelMatrix*vec4(position,1.);
p.xy+=vec2(.71,-.55)*max(p.z+46.,0.);
gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:
      "varying float strength;void main(){gl_FragColor=vec4(vec3(strength),1.);}",
  });

  const span = new T.Vector2(W, H),
    lens = camera.clone();
  const wake = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0));
  const waterMat = new T.ShaderMaterial({
    uniforms: {
      span: { value: span },
      wake: { value: wake },
      floorMap: { value: pool },
      jewels: { value: modelRT.texture },
      depthMap: { value: modelRT.depthTexture },
      projected: { value: shadowRT.texture },
    },
    vertexShader:
      waves +
      `
 varying vec2 tex;varying float height;
 void main(){tex=uv;height=wave((uv-.5)*span);gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,height,1.);}`,
    fragmentShader:
      waves +
      `
 varying vec2 tex;varying float height;
 uniform sampler2D floorMap,jewels,depthMap,projected;
 #define px (1./span)
 float shadow(vec2 uv){
 float sum=0.;
 for(int i=0;i<16;i++){
 float w=float(i)*2.39996;
 sum+=texture2D(projected,uv+vec2(cos(w),sin(w))*px*sqrt(float(i)) * 2.18).r;}
 return sum*.0625;}
 void main(){
 vec2 p=(tex-.5)/px;
 float h=height;
 vec2 grad=vec2(wave(p+vec2(1.,0.)),wave(p+vec2(0.,1.)))-wave(p);
 vec3 N=normalize(vec3(-grad,1.));
 vec2 surface=tex-grad*px*21.;
 vec3 col=texture2D(floorMap,span.y>span.x?vec2(1.-surface.y,surface.x):surface).rgb;
 col=mix(col,vec3(.35,.55,.66),.098);
 col=mix(col,vec3(dot(col,vec3(.26,.59,.15))),.065);
 // W2: keep caustics at the lit edge and calm the water beneath the rings.
 float beam=smoothstep(.2,1.1,tex.y-.5*tex.x+.39);
 vec3 base=mix(vec3(.21,.52,.65),vec3(.74,.88,.91),beam);
 float light=max(col.g-.64,0.);
 col=mix(col,base,.7)+light*light*beam*.55;
 float shade=0.30*shadow(tex-grad*px*22.);
 col=mix(col,col*vec3(.32,.57,.67)+vec3(.014,.045,.057),shade*.59);
 float slope=dot(N,normalize(vec3(-.58,.815,0.)));
 float crest=pow(smoothstep(.008,.128,abs(slope)),2.);
 float glitter=pow(max(0.,dot(N,normalize(vec3(-.095,.12,1.)))),430.);
 col+=vec3(1.,.99,.92)*(.097*crest+.143*glitter+.15*slope)-.18*max(0.,-slope);
 col+=.014*vec3(1.,1.,.91)*sin(.018*p.x+.04*p.y )*smoothstep(.69,.99,col.g);
 float depth=texture2D(depthMap,tex).x*2000.-1000.+height;
 vec4 obj=texture2D(jewels,tex);
 vec2 refracted=tex-grad*px*38.;
 float deep=texture2D(depthMap,refracted).x*2000.-1000.+h;
 vec4 sub=texture2D(jewels,refracted);
 float visibility=1.-smoothstep(8.,340.,deep);
 vec3 dye=vec3(.14,.47,.61);
 vec3 wet=sub.rgb*vec3(.61,.81,.88)+dye*sub.a*.39;
 col=col*(1.-sub.a*visibility*.83)+wet*visibility*.83;
 float dry=1.-smoothstep(-3.,5.,depth);
 col=col*(1.-dry*obj.a)+obj.rgb*dry;
 col+=vec3(.42,.44,.4)*exp(-abs(depth)*.21)*obj.a;
 vec2 sun=p-vec2(-806.,411.);
 float rays=.5+.5*cos(atan(sun.y,sun.x)*10.+0.);
 col+=vec3(.93,.86,.67)*(.07)*exp(-length(sun)*.006)*(.33+pow(rays,9.));
 // Subtle warm reflection on the brightest metal.
 if(obj.a>0. && dry>.5){
 float highlight=pow(max(0.,min(1.,obj.b)),12.);
 col+=highlight*.05*vec3(1.,.94,.78);}
 gl_FragColor=vec4(col,1.);}`,
  });
  lake.add(new T.Mesh(new T.PlaneGeometry(W, H, 320, 170), waterMat));
  const spray = surfaceSpray(wake, span, modelRT.depthTexture!,pool);
  lake.add(spray.beads);
  function draw() {
    spray.beads.visible = wake.some(
      (s, i) => i >= 4 && s.w > 0 && s.z > 105 && s.z < 240,
    );
    scene.overrideMaterial = shadowMat;
    renderer.setRenderTarget(shadowRT);
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    renderer.setRenderTarget(modelRT);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(lake, lens);
  }

  function resize(width: number, height: number) {
    span.set(width, height);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    const ratio = Math.min(
      2,
      window.devicePixelRatio,
      2048 / canvas.clientWidth,
      1600 / canvas.clientHeight,
    );
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)),
      h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h)
      renderer.setSize(w, h, false);
    spray.pixelScale.value = w / width;
    modelRT.setSize(w, h);
    shadowRT.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  }
  function dispose() {
    modelRT.dispose();
    shadowRT.dispose();
    spray.dispose();
    shadowMat.dispose();
    waterMat.dispose();
    lake.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.geometry.dispose();
    });
    pool.dispose();
    renderer.dispose();
  }
  return { scene, draw, wake, resize, dispose };
}
