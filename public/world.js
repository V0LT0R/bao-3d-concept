import * as T from '/vendor/three.module.js'
import {sensor,globe,network,architecture,random} from './models.js'

const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const lerp=T.MathUtils.lerp
const focus=[[.87,.555],[.756,.576],[.676,.516],[.606,.434],[.724,.467],[.747,.638],[.78,.47]]
const approach=[[.69,.5],[.50,.78],[.676,.52],[.604,.44],[.58,.33],[.747,.638],[.73,.61]]
// Screen-space constraints on a single 3D spline. Point 8 is the travelling light.
// The camera and the spline are both functions of scroll, including on the return trip.
const rails=[
 [[-.1,1.1],[.13,.95],[.28,.95],[.4,.922],[.47,.916],[.54,.875],[.62,.821],[.718,.785],[.777,.758],[.85,.68],[.92,.548],[1.1,.476]],
 [[-.1,.99],[.18,.91],[.34,.851],[.43,.79],[.53,.738],[.62,.727],[.69,.697],[.71,.63],[.753,.58],[.751,.57],[.754,.565],[.76,.56]],
 [[-.1,.94],[.18,.92],[.3,.89],[.44,.8],[.592,.74],[.672,.681],[.674,.582],[.69,.523],[.697,.457],[.693,.33],[.884,.26],[1.04,.15]],
 [[-.1,1.08],[.17,.83],[.335,.776],[.44,.68],[.462,.54],[.54,.464],[.7,.414],[.774,.374],[.759,.281],[.81,.169],[.9,.1],[1.1,-.05]],
 [[-.1,1.06],[.11,.89],[.3,.84],[.411,.755],[.462,.6],[.515,.392],[.566,.314],[.644,.379],[.724,.467],[.79,.484],[.914,.245],[1.1,.37]],
 [[-.1,1.07],[.13,.923],[.28,.885],[.44,.853],[.59,.841],[.644,.83],[.653,.829],[.656,.822],[.676,.813],[.762,.845],[.89,.804],[1.12,.715]],
 [[-.1,1],[.15,.825],[.33,.799],[.44,.763],[.497,.645],[.559,.372],[.653,.242],[.731,.281],[.78,.47],[.79,.49],[.79,.5],[.79,.51]]
]
function filament(canvas){
 const ctx=canvas.getContext('2d')
 const path=new T.CatmullRomCurve3(rails[0].map(()=>new T.Vector3()),false,'centripetal')
 const pos=new T.Vector3()
 const camera=new T.PerspectiveCamera(46,1,.1,60)
 camera.position.z=10
 camera.updateMatrixWorld()
 let W,H,dpi
 function resize(w,h,d){
  W=w;H=h;dpi=d
  canvas.width=w*d;canvas.height=h*d
  ctx.setTransform(d,0,0,d,0,0)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
 }
 function draw(progress,time,astana){
  const i=Math.min(5,Math.floor(progress)),t=progress-i
  const mix=smooth(0,1,t)
  const mid=Math.sin(Math.PI*t)**2
  const w=Math.max(W,H*16/9),h=w*9/16
  const end=lerp([11,8,11,10,11,11][i],[8,11,10,11,11,8][i],mix)
  const at=(j,k,n)=>{
   if(k===8&&j===6&&astana)return (n?1-astana.y:1+astana.x)*.5
   const v=rails[j][k][n]
   return n?(v*h-(h-H)*.5)/H:(v*w-(w-W)*.69)/W
  }
  path.points.forEach((p,k)=>{
   const x=lerp(at(i,k,0),at(i+1,k,0),mix)
   const y=lerp(at(i,k,1),at(i+1,k,1),mix)
   const z=.38*Math.sin(k*.8+progress)
   const view=2*(10-z)*Math.tan(23*Math.PI/180)
   const weight=Math.min(1,k/7)
   const sx=lerp(x,.58+(k-8)*.08,mid*weight)
   const sy=lerp(y,.5-.15*Math.sin((k-8)*.67+t*3.14),mid*weight)
   p.set((sx-.5)*view*W/H,(.5-sy)*view,z)
  })
  ctx.clearRect(0,0,W,H)
  const trace=new Path2D()
  let x,y
  for(let k=0;k<=172;k++){
   path.getPoint(end/11*k/172,pos).project(camera)
   x=W*(1+pos.x)/2;y=H*(1-pos.y)/2
   if(k===0)trace.moveTo(x,y)
   else trace.lineTo(x,y)
  }
  const gradient=ctx.createLinearGradient(0,0,W,0)
  gradient.addColorStop(0,'#ff5a1a16');gradient.addColorStop(.38,'#ff6223a1')
  gradient.addColorStop(.7,'#ffa15c');gradient.addColorStop(1,'#ff6a2b')
  ctx.lineCap='round'
  for(const [a,width] of [[.055,11],[.16,4],[1,1.3]]){
   ctx.strokeStyle=gradient;ctx.globalAlpha=a;ctx.lineWidth=width;ctx.stroke(trace)
  }
  ctx.globalAlpha=1
  path.getPoint(8/11,pos).project(camera)
  x=W*(1+pos.x)/2;y=H*(1-pos.y)/2
  const radius=26+Math.sin(time*2.6)*3+mid*48
  const glow=ctx.createRadialGradient(x,y,0,x,y,radius)
  for(const [stop,color] of [[0,'#fff'],[.075,'#fff4cf'],[.145,'#ff8b31'],[.36,'#ff4d0f99'],[1,'#fe330000']])glow.addColorStop(stop,color)
  ctx.fillStyle=glow
  ctx.fillRect(x-radius,y-radius,2*radius,2*radius)
 }
 return {resize,draw}
}

// Before compositing, reject baked orange highlights in the path's colour range.
// The portrait and warm windows are protected by scene-specific masks.
function backdrop(scene,img,i){
 const tex=new T.Texture(img)
 tex.needsUpdate=true
 tex.generateMipmaps=false
 tex.minFilter=T.LinearFilter
 const material=new T.ShaderMaterial({
  uniforms:{plate:{value:tex},index:{value:i},fade:{value:1}},
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D plate;uniform int index;uniform float fade;varying vec2 v;
  float hot(vec3 c){return smoothstep(.036,.16,c.r-c.b)*smoothstep(.03,.18,c.r-c.g);}
  void main(){
   vec3 c=texture2D(plate,v).rgb;
   float y=1.-v.y;
   if(index==2){
    float m=smoothstep(.44,.515,v.x)*(1.-smoothstep(.88,.965,v.x));
    vec3 room=vec3(.013,.052,.079)+vec3(.015,.036,.058)*(1.+cos(7.*v.y));
    room+=vec3(.04,.078,.101)*pow(max(0.,1.-abs(v.x-.66)*4.),2.);
    room*=.78+.22*sin(6.28*v.y);
    c=mix(c,room,max(m,hot(c)));
   }else if(index==6){
    c=vec3(.008,.055,.095);
   }else{
    float enabled=1.;
    if(index==0)enabled=smoothstep(.45,.54,y)*(1.-smoothstep(.49,.576,v.x)*smoothstep(.24,.31,v.y)*(1.-smoothstep(.78,.88,v.x)));
    if(index==1)enabled=smoothstep(.55,.61,y);
    if(index==5)enabled=smoothstep(.67,.73,y);
    float mask=hot(c);
    if(index==3||index==5){
     float warmth=smoothstep(.0,.18,c.r-c.b);
     c=mix(c,vec3(c.b*.77,c.b*.93,c.g),warmth*enabled);
     mask=0.;
    }
    if(enabled>.0&&mask>.0){
     vec3 base=mix(texture2D(plate,v+vec2(-.008,.019)).rgb,texture2D(plate,v+vec2(.008,-.019)).rgb,.5);
     base=mix(base,base.bgr*.54,hot(base));
     c=mix(c,base,enabled*mask);
    }
    if(index==4){
     float d=length((v-vec2(.724,.533))*vec2(1.778,1.));
     c=mix(vec3(.04,.15,.22),c,smoothstep(.045,.134,d));
     c*=.68;
    }
   }
   gl_FragColor=vec4(c,fade);
  }`})
 const plane=new T.Mesh(new T.PlaneGeometry(16,9),material)
 plane.renderOrder=-99
 scene.add(plane)
}
function stars(scene,lite){
 const rand=random(9678),arr=[]
 for(let j=0;j<(lite?360:1350);j++)arr.push((rand()-.5)*23,(rand()-.5)*14,rand()*8-4)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(arr,3))
 const p=new T.Points(geo,new T.PointsMaterial({size:.011,color:0x98c8eb,transparent:true,opacity:.63,depthWrite:false}))
 scene.add(p)
 return p
}
async function loadImage(src){
 const image=new Image()
 image.src=src
 await image.decode()
 return image
}
export async function createJourney(canvas,overlay,sections,lost){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
 if(!gl)return null
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
 renderer.autoClear=false
 renderer.setClearColor(0x020e19)
 const camera=new T.PerspectiveCamera(44,1,.03,90)
 const thread=filament(overlay),cache=new Map(),pending=new Map()
 const lite=(navigator.hardwareConcurrency||6)<=4||matchMedia('(pointer:coarse)').matches
 let W,H,position=0,dirty=true,alive=true,last=0
 const astana=new T.Vector3()
 const resize=()=>{
  W=innerWidth;H=innerHeight
  const dpi=Math.min(devicePixelRatio,lite?1:1.5)
  renderer.setPixelRatio(dpi)
  renderer.setSize(W,H,false)
  thread.resize(W,H,dpi)
  camera.aspect=W/H
  camera.fov=2*Math.atan(Math.min(9,16*H/W)/22)*180/Math.PI
  camera.updateProjectionMatrix()
  dirty=true
 }
 function dispose(scene){
  scene.traverse(o=>{
   o.geometry?.dispose()
   o.material?.uniforms?.plate?.value.dispose()
   o.material?.dispose()
   if(o.isInstancedMesh)o.dispose()
  })
 }
 async function build(i){
  const img=await loadImage(i===6?'/static/art/land.png':sections[i].querySelector('img').src)
  const scene=new T.Scene()
  const sky=new T.HemisphereLight(0xc2e6ff,0x223850,1.19)
  const key=new T.DirectionalLight(0xf1faff,2.25)
  const fill=new T.DirectionalLight(0x65baff,2.5)
  key.position.set(-3,5,3)
  fill.position.set(4,2,-4)
  scene.add(sky,key,fill)
  backdrop(scene,img,i)
  let animate,marker,starfield
  if(i===0||i===4)animate=network(scene,i,lite,[...sections[i].querySelectorAll('.pin.node')])
  else if(i===2)animate=sensor(scene)
  else if(i===6){
   const earth=globe(scene,img,lite)
   animate=earth.animate;marker=earth.astana
   starfield=stars(scene,lite)
  }else animate=architecture(scene,i)
  const materials=new Map()
  scene.traverse(o=>{
   if(o.material)materials.set(o.material,[o.material.opacity,o.material.transparent])
  })
  cache.set(i,{scene,marker,animate,materials})
  dirty=true
 }
 function load(i){
  if(i<0||i>6||cache.has(i))return
  if(!pending.has(i))pending.set(i,build(i).finally(()=>pending.delete(i)))
  return pending.get(i)
 }
 function seek(v){
  position=v;dirty=true
  const n=Math.round(v)
  for(const [i,entry] of cache)if(Math.abs(i-v)>1.65){
   dispose(entry.scene);cache.delete(i)
  }
  for(const i of [n,n+1,n-1])load(i)?.catch(()=>{})
 }
 function renderScene(i,enter,exit,alpha,time){
  const world=cache.get(i)
  if(!world||alpha<=0)return
  const {animate,scene,marker,materials}=world
  const a=enter?approach[i]:focus[i],t=enter||exit
  const zoom=t*(enter?.59:i===0?.48:i===4?.75:.68)
  const offset=(16-Math.min(16,9*W/H))*.19
  camera.position.set(lerp(offset,(a[0]-.5)*16-.68,t),(.5-a[1])*9*t,11*(1-zoom))
  camera.rotation.z=(enter?-1:1)*Math.sin(t*2.3)*.049
  camera.updateMatrixWorld()
  animate(enter,exit,time)
  if(marker){
   marker.getWorldPosition(astana).project(camera)
   const pin=sections[6].querySelector('.city')
   pin.style.left=Math.min(W-133,W*(1+astana.x)/2)+'px'
   pin.style.top=H*(1-astana.y)/2+'px'
  }
  for(const [m,[opacity,transparent]] of materials){
   if(m.uniforms?.fade)m.uniforms.fade.value=alpha
   else{
    m.transparent=transparent||alpha<1
    m.opacity=opacity*alpha
   }
  }
  renderer.clearDepth()
  renderer.render(scene,camera)
 }
 function draw(now){
  if(!alive)return
  requestAnimationFrame(draw)
  if(document.hidden||(!dirty&&now-last<(lite?84:40)))return
  const i=Math.min(5,Math.floor(position)),t=position-i
  if(!cache.has(i)&&!cache.has(i+1))return
  dirty=false;last=now
  const blend=cache.has(i+1)?cache.has(i)?smooth(.32,.63,t):1:0
  renderer.clear()
  if(blend<1)renderScene(i,0,smooth(0,.64,t),1,now/1000)
  if(blend>0)renderScene(i+1,1-smooth(.32,1,t),0,blend,now/1000)
  thread.draw(position,now/1000,cache.has(6)&&t>.32?astana:null)
 }
 canvas.addEventListener('webglcontextlost',()=>{
  alive=false
  for(const entry of cache.values())dispose(entry.scene)
  lost()
 },{once:true})
 resize()
 const initial=sections.findIndex(s=>s.classList.contains('active'))
 await load(Math.max(0,initial))
 seek(Math.max(0,initial))
 draw(performance.now())
 return {seek,resize}
}
