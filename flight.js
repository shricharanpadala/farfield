import * as T from './assets/three.module.min.js';
import {software} from './assets/software.js';

// NASA / Michael D. Carbajal, Voyager Probe (B). Local transforms are baked
// into the original geometry. Model +Y follows Earth. The root helper cube
// is omitted. No extrapolation of real spacecraft roll telemetry is implied.
const by=id=>document.getElementById(id), V=(...a)=>new T.Vector3(...a);
const box=by('viewer'),map=by('trailmap'),sky=by('skydome'),label=by('flight-label');
let canvas=by('ship'),draw,lowPower=false;
const scene=new T.Scene(),ship=new T.Group(),cam=new T.PerspectiveCamera(28,1,.05,200);
const sun=V(),key=new T.DirectionalLight(0xfff1d9,3.0);
const start=Date.now(),day=86400000;
const reference=V(...Orbit.earth(start)).sub(V(...Orbit.probe(start))).normalize();
const horizon=new T.Quaternion().setFromUnitVectors(reference,V(0,1,0));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let mode='follow',play=!reduce.matches,phase=0,age=0,lastFrame=0,dirty=true,focus=false;
let turn=0,tilt=0,zoom=1,drag=null,elapsed=0,initialAz=-2.12;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function readMesh(data){
  let pos=0;
  function take(type,n){const a=new type(data,pos,n);pos+=a.byteLength;return a}
  const out=[[15344,52806],[1553,6960],[433,1368]].map(([n,m])=>({
    positions:take(Float32Array,n*3),normals:take(Float32Array,n*3),uv:take(Float32Array,n*2),indices:take(Uint16Array,m)
  }));
  if(pos!==data.byteLength)throw Error('Incomplete geometry');
  return out;
}
function texture(name){
  const img=new Image();img.src='assets/'+name+'.webp';
  return img.decode().then(()=>img);
}
function gpu(parts,images){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})||canvas.getContext('webgl',{alpha:true,antialias:true});
  if(!gl)throw Error('Software display requested');
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const textures=images.map(image=>{
    const tex=new T.Texture(image);
    tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
    return tex;
  });
  parts.forEach((part,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(part.positions,3));
    g.setAttribute('normal',new T.BufferAttribute(part.normals,3));
    g.setAttribute('uv',new T.BufferAttribute(part.uv,2));
    g.setIndex(new T.BufferAttribute(part.indices,1));
    const m=new T.MeshStandardMaterial({map:textures[i?1:0],side:T.DoubleSide,roughness:i ? .68 : .4,metalness:i ? .04 : .16,color:i===2?0x5c5751:0xffffff});
    m.shadowSide=T.DoubleSide;
    const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;ship.add(mesh);
  });
  scene.add(ship,key,new T.HemisphereLight(0xd3e3ff,0x8394b5,.85));
  const fill=new T.DirectionalLight(0xffe4be,.7);fill.position.set(-6,1,-6);scene.add(fill);
  key.castShadow=true;key.shadow.mapSize.set(1536,1536);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:45});
  key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.007;key.shadow.bias=-.00012;
  let oldWidth=0,oldHeight=0;
  const oldSun=V();
  return function(camera,object,light,w,h){
    if(w!==oldWidth||h!==oldHeight){
      renderer.setPixelRatio(Math.min(2,devicePixelRatio,1900/Math.max(w,h)));renderer.setSize(w,h,false);oldWidth=w;oldHeight=h;
    }
    if(oldSun.distanceTo(light)>.00005){key.position.copy(light).multiplyScalar(22);renderer.shadowMap.needsUpdate=true;oldSun.copy(light)}
    renderer.render(scene,camera);
  }
}
function setRun(yes){
  if(yes&&!play)lastFrame=0;
  play=yes;
  const b=by('run'),action=(yes?'Pause ':'Resume ')+(mode==='path'?'projection':'camera');
  b.innerHTML=icon(yes?'Pause':'Play');b.title=action;b.setAttribute('aria-label',action);dirty=true;
}
function setTime(t){
  window.projectionTime=t;
  const tag=document.querySelector('.measurement-label');
  tag.firstChild.textContent=t?'Projected distance from Earth ':'Distance from Earth ';
  const stamp=t||Date.now();renderMission(stamp,Orbit.track(stamp));
}
function change(next){
  lastFrame=0;originTime=Date.now();mode=next;phase=0;turn=0;tilt=0;zoom=1;age=0;
  box.dataset.mode=mode;
  document.querySelectorAll('[data-mode]').forEach(b=>{if(b.tagName==='BUTTON')b.setAttribute('aria-pressed',String(b.dataset.mode===mode))});
  map.hidden=mode!=='path';canvas.hidden=!map.hidden;by('path-controls').hidden=map.hidden;
  by('seek').value='0';setTime(mode==='path'?Date.now():null);setRun(!reduce.matches);dirty=true;
}
function expand(value){
  focus=value;document.body.classList.toggle('expanded',focus);
  const b=by('full');b.innerHTML=icon(focus?'Minimize':'Maximize');
  b.title=focus?'Exit expanded view':'Expand flight view';b.setAttribute('aria-label',b.title);
  for(const el of document.querySelectorAll('.intro,.metrics,.timeline')){
    el.inert=focus;
    if(focus)el.setAttribute('aria-hidden','true');else el.removeAttribute('aria-hidden');
  }
  if(focus)b.focus({preventScroll:true});dirty=true;
}
function attach(){
  by('run').onclick=()=>{if(mode==='path'&&age>=365)age=0;if(mode==='flyby'&&phase>=26)phase=0;setRun(!play)};
  by('camera').onclick=e=>{const button=e.target.closest('button[data-mode]');if(button)change(button.dataset.mode)};
  by('reset-camera').onclick=()=>change(mode);
  by('full').onclick=()=>expand(!focus);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&focus&&!by('modal').open)expand(false)});
  window.addEventListener('hashchange',()=>{if(focus)expand(false);if(by('mission').hidden&&mode==='path')change('follow');dirty=true});
  window.addEventListener('resize',()=>{dirty=true});
  document.addEventListener('visibilitychange',()=>{lastFrame=0;dirty=true});
  reduce.addEventListener?.('change',()=>setRun(!reduce.matches));
  by('seek').oninput=e=>{age=+e.target.value;setRun(false)};
  by('rate').onchange=()=>{if(age>=365)age=0;setRun(true)};
}
function interactions(surface){
  surface.onpointerdown=e=>{
    if(!e.isPrimary)return;
    surface.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];setRun(false);
  };
  surface.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    turn-=(e.clientX-drag[0])*.009;tilt=clamp(tilt+(e.clientY-drag[1])*.007,-1.95,.86);
    drag=[e.clientX,e.clientY];dirty=true;
  };
  surface.onlostpointercapture=surface.onpointercancel=()=>{drag=null};
  surface.ondblclick=()=>{zoom=zoom===1?.43:1;dirty=true};
  surface.onwheel=e=>{if(!focus&&!e.shiftKey)return;e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.3,2.6);dirty=true};
  surface.onkeydown=e=>{
    const step=.12;
    switch(e.key){
      case 'ArrowRight':turn+=step;break;
      case 'ArrowLeft':turn-=step;break;
      case 'ArrowUp':tilt=Math.min(.86,tilt+step);break;
      case 'ArrowDown':tilt=Math.max(-1.95,tilt-step);break;
      case '+':case '=':zoom=Math.min(2.6,zoom*1.15);break;
      case '-':zoom=Math.max(.3,zoom/1.15);break;
      case ' ':e.preventDefault();by('run').click();return;
      default:return;
    }
    e.preventDefault();setRun(false);dirty=true;
  };
}
function chase(t,w,h){
  // Translate both craft and observing camera by the ephemeris vector.
  // Subtracting that origin before projection retains sub-metre precision.
  const p=V(...Orbit.probe(t)),earth=V(...Orbit.earth(t)).sub(p).normalize().applyQuaternion(horizon);
  sun.copy(p).negate().normalize().applyQuaternion(horizon);
  ship.quaternion.setFromUnitVectors(V(0,1,0),earth);
  const time=phase,fly=mode==='flyby';
  const pass=16.25-time*1.25;
  const az=initialAz+turn+(fly?.23*Math.sin(time*.12):.42*Math.sin(time*.118));
  const elevation=clamp((fly?Math.atan2(pass,8.4):.56+.14*Math.sin(time*.145+.3))+tilt,-1.48,1.48);
  const dist=fly?Math.hypot(8.4,pass):13.5+1.25*Math.sin(time*.1+.45);
  const target=V(.05,.48,.22);
  cam.position.set(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),Math.cos(az)*Math.cos(elevation)).multiplyScalar(dist).add(target);
  cam.aspect=w/h;
  // Zoom is optical. The true long magnetometer boom extends well beyond
  // the body, so double-clicking switches to a wide view for the whole rig.
  cam.fov=29;cam.zoom=zoom*Math.min(1,cam.aspect/1.48);cam.lookAt(target);
  cam.rotateZ(-.24+(fly?.08*Math.sin(time*.14):.055*Math.cos(time*.16)));
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[9]-=focus?.015:.025;
  cam.updateMatrixWorld();ship.updateMatrixWorld();
  sky.style.transform='translate('+(-5*Math.sin(az-initialAz))+'%, '+((elevation-.56)*-4)+'%)';
  draw(cam,ship,sun,w,h);
  const km=p.distanceTo(V(...Orbit.probe(start)));
  const content=fly?(phase>=26?'Pass complete':'Flyby · 1.25 m/s relative'):'<span>'+format(km)+' km</span> since opening';
  if(content!==label.innerHTML)label.innerHTML=content;
}
// A local plot perpendicular to the line of sight shows the travelled
// distance at a useful scale. The Sun is the origin of the reference frame.
let originTime=Date.now(),lastStat=0;
function project(w,h){
  const dpr=Math.min(devicePixelRatio,2);
  if(map.width!==Math.round(w*dpr)||map.height!==Math.round(h*dpr)){map.width=Math.round(w*dpr);map.height=Math.round(h*dpr)}
  const ctx=map.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  const t=originTime+day*age,a=V(...Orbit.probe(originTime)),km=V(...Orbit.probe(t)).distanceTo(a);
  const span=V(...Orbit.probe(originTime+365*day)).distanceTo(a);
  const y0=h-(focus?168:140), y1=focus?Math.min(210,h*.41):Math.min(95,h*.28),x0=w*.12,x1=w*.88;
  const pos=f=>[x0+(x1-x0)*f,y0+(y1-y0)*f];
  const line=(x,y,x2,y2,color,width=1)=>{ctx.lineWidth=width;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()};
  const point=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
  const compact=w<540;
  ctx.font=(compact?12:14)+'px Mono, monospace';ctx.textAlign='center';
  ctx.setLineDash([3,6]);line(x0,y0,x1,y1,'#c6c6caad',1.4);ctx.setLineDash([]);
  const [x,y]=pos(km/span);line(x0,y0,x,y,'#ffba6b',1.7);
  for(const tick of compact?[0,182,365]:[0,90,180,270,365]){
    const [u,v]=pos(V(...Orbit.probe(originTime+tick*day)).distanceTo(a)/span);
    point(u,v,3.3,tick<=age?'#ffb567':'#c4c9cf');ctx.fillStyle='#d9dbe2';
    ctx.fillText(tick?'+'+tick+' d':'Today',u,v+24);
  }
  ctx.shadowBlur=18;ctx.shadowColor='#ffbd68';point(x,y,6,'white');ctx.shadowBlur=0;
  ctx.beginPath();ctx.arc(x,y,12,0,Math.PI*2);ctx.lineWidth=1;ctx.strokeStyle='#ffbd68';ctx.stroke();
  ctx.fillStyle='#ffd294';ctx.fillText('VGR 1',x,y-23);
  label.innerHTML='<span>'+showDay(t)+'</span> · '+(km/1e6).toFixed(2)+' million km travelled';
  by('seek').value=String(age);
  if(performance.now()-lastStat>80||!play){setTime(t);lastStat=performance.now()}
}
function frame(now){
  requestAnimationFrame(frame);
  const dt=lastFrame?Math.max(0,(now-lastFrame)/1000):0;
  if(!dirty&&dt<(lowPower&&mode!=='path' ? .066 : .03))return;
  if(by('mission').hidden||document.hidden||by('modal').open){lastFrame=now;return}
  if(!dirty&&!play&&now-elapsed<1000){lastFrame=now;return}
  const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;
  if(play){
    if(mode==='path'){age=Math.min(365,age+dt*Number(by('rate').value));if(age>=365)setRun(false)}
    else{phase+=dt;if(mode==='flyby'&&phase>=26){phase=26;setRun(false)}}
  }
  elapsed=lastFrame=now;dirty=false;
  if(mode==='path')project(w,h);else chase(Date.now(),w,h);
}
async function init(){
  const [data,...images]=await Promise.all([fetch('assets/probe.bin').then(r=>{if(!r.ok)throw Error('Geometry unavailable');return r.arrayBuffer()}),texture('body'),texture('dish')]);
  const parts=readMesh(data);
  function fallback(){
    const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
    draw=software(canvas,parts,images,T);lowPower=true;interactions(canvas);dirty=true;
  }
  try{draw=gpu(parts,images);interactions(canvas);canvas.addEventListener('webglcontextlost',fallback,{once:true})}catch{fallback()}
  attach();change('follow');box.hidden=false;
  try{chase(start,box.clientWidth||740,box.clientHeight||475)}catch{fallback();chase(start,box.clientWidth||740,box.clientHeight||475)}
  by('artwork').hidden=true;frame(performance.now());
}
init().catch(()=>{box.hidden=true;by('artwork').hidden=false});

