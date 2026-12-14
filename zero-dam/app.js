import * as T from './three.js';
const $=id=>document.getElementById(id),V=T.Vector3,pi=Math.PI,clamp=T.MathUtils.clamp;
const paths={
 pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v6M12 7v.5',
 full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',home:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
 plus:'M4 12h16M12 4v16',minus:'M4 12h16',close:'M5 5l14 14M19 5 5 19',
 cube:'m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10',
 plan:'M3 3h18v18H3zM3 10h7v11m0-6h5m6-7h-5v3',
 walk:'M16 4a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM5 13l2-4 5-2 4 5 4 1M12 7l-2 7 5 3 1 5M10 14l-2 5-4 3',
 pano:'M2 5q10 4 20 0v14q-10-4-20 0V5ZM3 16l5-5 4 4 3-3 6 5M17 9h.1',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'
};
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[el.dataset.icon]+'"/></svg>'));
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:false})}
catch(error){
 $('loading').replaceChildren('浏览器未能启动 3D 显示，请启用硬件加速或下载模型。',$('about').querySelector('a').cloneNode(true));
 throw error
}
const canvas=renderer.domElement;$('stage').append(canvas);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.085,1100),ortho=new T.OrthographicCamera(-1,1,1,-1,.1,1100);
let cam=camera,mode='orbit',level=0,labels=true,dirty=true,angle=-.48,pitch=.54,radius=202,focus=new V(-2,6,0),anim=null,lookYaw=0,lookPitch=0,loc=0,room=0;
const eye=new V(),sun=new T.DirectionalLight(0xffe2bb,2.29),sky=new T.HemisphereLight(0xe3efff,0xf4d2b0,1.85);
const clip=[new T.Plane(new V(0,-1,0),100),new T.Plane(new V(0,1,0),100)];
renderer.localClippingEnabled=true;
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.position.set(-58,93,51);sun.castShadow=true;
Object.assign(sun.shadow.camera,{near:.5,far:270,left:-86,right:86,top:82,bottom:-82});
sun.shadow.mapSize.setScalar(innerWidth<700?1536:3072);sun.shadow.normalBias=.048;sun.shadow.bias=-.00018;
scene.add(sun,sky);
const block=new T.Group(),site=new T.Group(),ground=new T.Group();scene.add(block,site,ground);
const noise=new T.DataTexture(new Uint8Array(256*256*4).map(()=>Math.random()*255),256,256);
noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true;
function finish(mat,type){
 mat.clippingPlanes=clip;mat.clipShadows=true;
 mat.onBeforeCompile=s=>{
  s.uniforms.grain={value:noise};s.vertexShader='varying vec3 coord;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoord=(modelMatrix*vec4(position,1.)).xyz;');
  s.fragmentShader='uniform sampler2D grain; varying vec3 coord;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 nrm=abs(normalize(cross(dFdx(coord),dFdy(coord))));
   vec2 uvp=nrm.y>.65?coord.xz:vec2(nrm.x>.65?coord.z:coord.x,coord.y);
   float fine=texture2D(grain,uvp*.093).r-.5;
   float weather=texture2D(grain,uvp*.007).g-.5;
   float wide=texture2D(grain,uvp*.0017).b-.5;
   diffuseColor.rgb*=1.+fine*.18+weather*.11+wide*.115;
   ${type===1?`vec2 f=abs(fract(uvp/vec2(2.,1.5)+.5)-.5);vec2 dx=fwidth(uvp/vec2(2.,1.5));
    diffuseColor.rgb*=.84+.16*smoothstep(.0,1.5,min(f.x/(dx.x+.001),f.y/(dx.y+.001)));`:''}
   ${type===2?`float r=texture2D(grain,uvp*vec2(.018,.001)).x;
    diffuseColor.rgb*=.88+.24*r;diffuseColor.rgb*=1.-.14*smoothstep(.87,1.,fract(coord.y*.189));`:''}
   ${type===3?`diffuseColor.rgb*=vec3(.78,.9,1.)*(.7+.27*sin(uvp.x*.77+uvp.y*.47)+wide*.4);diffuseColor.rgb+=vec3(.04,.07,.09)*nrm.y;`:''}
  `);
 };mat.customProgramCacheKey=()=>String(type);return mat;
}
function slab(x,y,z,w,h,d,col,parent,detail=false){
 const mat=new T.MeshStandardMaterial({color:col,roughness:.95});
 const o=new T.Mesh(new T.BoxGeometry(w,h,d),detail?finish(mat,1):mat);
 o.position.set(x,y,z);o.receiveShadow=true;parent.add(o);return o
}

for(const z of [-43.36,43.36])slab(0,-.82,z,149.1,1.95,.28,0x5e686e,site);
for(const x of [-74.37,74.37])slab(x,-.82,0,.28,1.95,86.82,0x5e686e,site);
const grid=new T.GridHelper(520,104,0x627c89,0x627c89);grid.material.transparent=true;grid.material.opacity=.135;grid.position.y=-2.7;ground.add(grid);
const ring=new T.Mesh(new T.PlaneGeometry(198,134),new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p;void main(){float d=length(max(abs(p-.5)-vec2(.365,.305),vec2(0.)));gl_FragColor=vec4(.006,.012,.022,.65*(1.-smoothstep(0.,.098,d)));}'}));ring.rotation.x=-pi/2;ring.position.y=-2.56;ground.add(ring);
const lobbyLight=new T.PointLight(0xffc37a,36,9,1.7),galleryLight=new T.PointLight(0xffdfaf,11,5,1.65);
lobbyLight.position.set(-27.4,4.65,-6.7);galleryLight.position.set(33.4,8.96,19.4);scene.add(lobbyLight,galleryLight);
const walkMeshes=[];
async function load(){
 const packed=typeof DecompressionStream!=='undefined';
 const rsp=await fetch(packed?'./admin.bin?v=2':'./admin.glb?v=2');
 if(!rsp.ok)throw Error('模型请求失败 '+rsp.status);
 const data=await (packed?new Response(rsp.body.pipeThrough(new DecompressionStream('gzip'))):rsp).arrayBuffer();
 const len=new DataView(data).getUint32(12,true),json=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,len)));
 const attr=i=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView],size=a.type==='VEC3'?3:a.type==='VEC2'?2:4,Type=a.componentType===5126?Float32Array:Uint8Array;return new T.BufferAttribute(new Type(data,len+28+v.byteOffset,a.count*size),size,!!a.normalized)};
 const src=json.bufferViews[json.images[0].bufferView];
 const art=new T.Texture(await createImageBitmap(new Blob([new Uint8Array(data,len+28+src.byteOffset,src.byteLength)],{type:'image/jpeg'})));
 art.colorSpace=T.SRGBColorSpace;art.flipY=false;art.needsUpdate=true;
 const mats=json.materials.map(m=>{
  const p=m.pbrMetallicRoughness,n=m.name;
  return finish(new T.MeshStandardMaterial({name:n,color:new T.Color(...p.baseColorFactor),roughness:p.roughnessFactor,metalness:p.metallicFactor,map:n==='Chariot'?art:null,vertexColors:n!=='Chariot',side:T.DoubleSide,flatShading:true,emissive:new T.Color(...(m.emissiveFactor||[0,0,0]))}),['roof','tile','floor','basalt'].includes(n)?1:['sand','stucco','rust','wood','walnut'].includes(n)?2:n==='glass'?3:0)
 });
 json.meshes.forEach((mesh,k)=>mesh.primitives.forEach(p=>{
  const g=new T.BufferGeometry();g.setAttribute('position',attr(p.attributes.POSITION));if(p.attributes.COLOR_0!=null)g.setAttribute('color',attr(p.attributes.COLOR_0));else g.setAttribute('uv',attr(p.attributes.TEXCOORD_0));g.computeVertexNormals();g.computeBoundingBox();
  const o=new T.Mesh(g,mats[p.material]);o.castShadow=o.receiveShadow=true;(k===2?site:block).add(o);walkMeshes.push(o);
 }));
 function sign(text,x,y,z,w,h){
  const c=document.createElement('canvas');c.width=1024;c.height=128;
  const ctx=c.getContext('2d');ctx.fillStyle='#ebd1a1';ctx.font='600 80px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,66,982);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const plate=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,clippingPlanes:clip}));
  plate.position.set(x,y,z);block.add(plate)
 }
 sign('A   /   ADMINISTRATION',-27.4,5.02,19.28,4.85,.42);
 sign('B   /   EAST WING',39.15,6.97,35.047,7.8,.81);
 sign('ZERO   DAM',-27.4,2.78,-9.26,6.33,1.12);
 renderer.shadowMap.needsUpdate=true;resize();openView();render();$('loading').hidden=true;
 addEventListener('hashchange',openView);
}
const layers=[['全楼',-1.3,32],['屋面',15.56,32],['3F',10.77,14.24],['2F',5.59,8.6],['1F',.22,3.24],['B1',-7.36,-2.58]];
const markers=[
 [['西楼',-36,24,-6],['二层连廊',15,12,2.8],['东楼',43,24,-4]],
 [['中庭天窗',-22,25,-6],['设备平台',46,25,-12]],
 [['西楼上层',-51,11,5],['东楼平台',28,12,-7]],
 [['中庭回廊',-34,6,3],['北连廊',13,6,-14],['南连廊',13,6,1],['经理室复原区',33,6,19]],
 [['西楼大厅',-28,.6,4],['东楼办公室',31,.6,12],['入口前台',39,.6,26]],
 [['西楼地下室',-45,-5.5,-6],['地下通道',-6,-5.5,15],['设备间',25,-5.5,9]]
];
function button(parent,name,fn){
 const b=document.createElement('button');b.textContent=name;b.onclick=fn;$(parent).append(b);return b
}
layers.forEach(([name],i)=>button('floors',name,()=>switchLevel(i)));
function switchLevel(i,move=true){
 level=i;const [name,bottom,top]=layers[i];clip[0].constant=top;clip[1].constant=-bottom;
 sky.intensity=i===5?3.15:mode==='walk'?2.15:1.85;site.visible=i===0||i===4;ground.visible=i===0||i===4;
 Array.from($('floors').children).forEach((b,k)=>b.classList.toggle('on',i===k));
 $('overlay').replaceChildren();
 markers[i].forEach(([name,x,y,z])=>{
  const b=button('overlay','',()=>go(new V(x,y-1,z),Math.max(31,fit()*.35),angle,mode==='plan'?pi/2:.65));
  b.innerHTML='<span>'+name+'</span><b></b>';b.className='tag';b.point=new V(x,y,z);
 });
 $('status').textContent=['建筑全貌','屋面结构','上层平台','二层剖面','首层剖面','地下剖面'][i];
 renderer.shadowMap.needsUpdate=true;
 if(!immersive())saveView();
 if(move)go(new V(-2,i===0?6:i===1?18:bottom+1,0),fit(),mode==='plan'?0:angle,mode==='plan'?pi/2:i>1?1.02:.54);
 dirty=true
}
function fit(){return Math.max(186,321/camera.aspect)*(innerWidth<650?.91:1)}
function go(to,r,a,p,animate=true){
 anim=animate?{time:performance.now(),from:focus.clone(),to,r0:radius,r,a0:angle,a,p0:pitch,p}:null;
 if(!animate){focus.copy(to);radius=r;angle=a;pitch=p}dirty=true
}
function reset(animate=true){
 if(mode==='walk'){spawn(loc);return}if(mode==='pano'){showRoom(room);return}
 const top=mode==='plan';go(new V(-2,level===0?6:level===1?18:layers[level][1]+1,0),fit(),top?0:-.42,top?pi/2:level>1?1.02:.52,animate);
}
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();if(!immersive())reset(false);dirty=true;
}
const immersive=()=>mode==='walk'||mode==='pano';
function render(){
 if(mode==='plan'){
  cam=ortho;const h=radius*.325,w=h*camera.aspect;
  Object.assign(cam,{left:-w,right:w,top:h,bottom:-h});cam.updateProjectionMatrix();
  cam.up.set(0,0,-1);cam.position.copy(focus).y+=260;cam.lookAt(focus);
 }else if(mode==='orbit'){
  cam=camera;cam.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(radius).add(focus);cam.lookAt(focus)
 }else{
  cam=camera;cam.position.copy(eye);cam.rotation.set(lookPitch,lookYaw,0,'YXZ')
 }
 cam.updateMatrixWorld();
 renderer.render(mode==='pano'?panoScene:scene,cam);
 if(!immersive()){
  $('compass').style.transform='rotate('+(-angle-.349)+'rad)';
  $('scale').querySelector('b').style.width=(innerHeight*10/(radius*.65))+'px';
  const hidden=[];for(const b of $('overlay').children){
   const p=b.point.clone().project(cam);const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;
   const half=b.querySelector('span').textContent.length*(innerWidth<=650?6:7)+16;
   b.hidden=p.z>1||x<half||innerWidth-x<half||y<92||y>innerHeight-95||hidden.some(([a,c,w])=>Math.abs(x-a)<half+w&&Math.abs(y-c)<46);
   if(!b.hidden){hidden.push([x,y,half]);b.style.left=x+'px';b.style.top=y+'px'}
  }
 }
 dirty=false
}
let timestamp=0;
function frame(now){
 const dt=Math.min(.065,(now-timestamp)/1000);timestamp=now;
 if(anim){
  const u=clamp((now-anim.time)/540,0,1),f=u*u*(3-2*u);
  focus.lerpVectors(anim.from,anim.to,f);radius=T.MathUtils.lerp(anim.r0,anim.r,f);pitch=T.MathUtils.lerp(anim.p0,anim.p,f);angle=T.MathUtils.lerp(anim.a0,anim.a,f);
  if(u===1)anim=null;dirty=true;
 }
 if(mode==='walk')step(dt);if(dirty)render();requestAnimationFrame(frame)
}
function zoom(s){
 anim=null;if(immersive()){camera.fov=clamp(camera.fov*s,36,mode==='pano'?84:94);camera.updateProjectionMatrix()}
 else radius=clamp(radius*s,5,Math.max(410,fit()*1.6));dirty=true
}
function pan(dx,dy){
 const d=radius*.65/innerHeight;focus.x-=d*(dx*Math.cos(angle)+dy*Math.sin(angle));focus.z+=d*(dx*Math.sin(angle)-dy*Math.cos(angle))
}
const pts=new Map();
canvas.onpointerdown=e=>{anim=null;canvas.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY])};
canvas.onpointermove=e=>{
 let prev=pts.get(e.pointerId);if(!prev)return;
 const dx=e.clientX-prev[0],dy=e.clientY-prev[1];
 if(pts.size===2){
  const other=[...pts.values()].find(q=>q!==prev);
  zoom(Math.hypot(prev[0]-other[0],prev[1]-other[1])/Math.max(1,Math.hypot(e.clientX-other[0],e.clientY-other[1])));
  if(!immersive())pan(dx/2,dy/2);
 }else if(immersive()){lookYaw+=dx*.004;const maxLook=mode==='pano'?Math.max(.05, .94-camera.fov*pi/360):1.53;lookPitch=clamp(lookPitch+dy*.004,-maxLook,maxLook)}
 else if(mode==='plan'||e.buttons===2||e.shiftKey)pan(dx,dy);
 else{angle-=dx*.006;pitch=clamp(pitch+dy*.006,.055,1.56)}
 pts.set(e.pointerId,[e.clientX,e.clientY]);dirty=true
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pts.delete(e.pointerId);
canvas.oncontextmenu=e=>e.preventDefault();canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0014,-.35,.35)))};
$('home').onclick=()=>reset();$('plus').onclick=()=>zoom(.8);$('minus').onclick=()=>zoom(1.25);
$('tags').onclick=()=>{$('overlay').hidden=!(labels=!labels);$('tags').classList.toggle('on',labels)};
$('info').onclick=()=>$('about').showModal();document.querySelector('.close').onclick=()=>$('about').close();
$('full').onclick=async()=>{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()};
if(!document.fullscreenEnabled)$('full').hidden=true;
addEventListener('resize',resize);
const panoScene=new T.Scene(),loader=new T.TextureLoader();
const tips={orbit:'拖动旋转　·　滚轮缩放　·　右键平移',plan:'拖动平移　·　滚轮缩放　·　点选楼层剖视',walk:'WASD 移动　·　拖动环视　·　Shift 加速　·　Esc 退出',pano:'拖动环视　·　滚轮缩放　·　Esc 退出'};
$('hint').textContent=tips.orbit;
load().then(()=>requestAnimationFrame(frame)).catch(e=>{console.error(e);$('loading').textContent='载入失败，点击重试';$('loading').onclick=()=>location.reload()});
const spots=[['西楼入口',-27.7,2.06,24,0],['中庭',-27.8,2.19,1.8,-.23],['二层连廊',10.8,7.64,.1,-pi/2],['东楼前台',39.15,2.19,30.1,0],['经理室',34.13,7.7,16.55,pi-.22],['上层平台',-8,12.76,7,.85],['地下通道',0,-3.88,17,pi/2],['屋面',-41,17.86,13,-.65]];
const rooms=['东区经理室','西楼医务室','西楼监视室','西楼调控房','设备领用室 Ⅰ','设备领用室 Ⅱ'];
const viewIds={
 orbit:['all','roof','3f','2f','1f','b1'],
 walk:['entrance','atrium','bridge','reception','office','platform','tunnel','roof'],
 pano:['office','clinic','monitor','control','equipment-1','equipment-2']
};
viewIds.plan=viewIds.orbit;
function saveView(){
 const id=viewIds[mode][mode==='walk'?loc:mode==='pano'?room:level];
 const fragment=mode==='orbit'&&level===0?'':'#'+mode+'/'+id;
 if(location.hash!==fragment)history.replaceState(null,'',location.pathname+location.search+fragment);
}
function openView(){
 const [m,id]=location.hash.slice(1).split('/');
 const target=Object.hasOwn(viewIds,m)?m:'orbit';
 const i=Math.max(0,viewIds[target].indexOf(id));
 if(target==='walk')loc=i;
 else if(target==='pano')room=i;
 else level=i;
 setMode(target);
}
let sphere=null;
function showRoom(i){
 room=i;eye.set(0,0,0);lookPitch=0;lookYaw=i===0?-pi/2:0;camera.fov=76;camera.updateProjectionMatrix();
 markPick(i);loader.load('./room'+i+'.jpg',map=>{
  if(i!==room){map.dispose();return}map.colorSpace=T.SRGBColorSpace;
  if(!sphere){sphere=new T.Mesh(new T.SphereGeometry(30,80,55).scale(-1,1,1),new T.MeshBasicMaterial({map}));panoScene.add(sphere)}
  else{sphere.material.map.dispose();sphere.material.map=map}
  dirty=true
 })
}
function markPick(i){[...$('pick').children].forEach((b,k)=>b.classList.toggle('on',k===i));$('pick').children[i]?.scrollIntoView({block:'nearest',inline:'nearest'});saveView()}
function spawn(i){
 loc=i;markPick(i);const [,x,y,z,a]=spots[i];eye.set(x,y,z);lookYaw=a;lookPitch=i===4?.2:-.08;
 camera.fov=camera.aspect<.75?87:74;camera.updateProjectionMatrix();dirty=true
}
function setMode(m){
 mode=m;anim=null;
 scene.background=m==='walk'?new T.Color(0xb1c5d0):null;
 ground.visible=m!=='walk'&&(level===0||level===4);
 sky.intensity=m==='walk'?2.15:1.85;
 document.body.classList.toggle('immersive',immersive());
 document.querySelectorAll('#modes button').forEach(b=>b.classList.toggle('on',b.id===m));
 $('hint').textContent=tips[m];$('pick').hidden=!immersive();$('pick').replaceChildren();
 $('stick').hidden=m!=='walk'||!matchMedia('(pointer:coarse)').matches;
 camera.fov=immersive()?74:36;camera.updateProjectionMatrix();
 if(immersive()){
  switchLevel(0,false);ground.visible=false;clip[1].constant=9;(m==='walk'?spots:rooms).forEach((s,i)=>button('pick',m==='walk'?s[0]:s,()=>m==='walk'?spawn(i):showRoom(i)));
  if(m==='walk'){initWalk();spawn(loc)}else showRoom(room);
 }else{switchLevel(level,false);reset(false)}
 dirty=true
}
for(const m of Object.keys(tips))$(m).onclick=()=>setMode(m);
const keys=new Set(),joy=[0,0];
addEventListener('keydown',e=>{if($('about').open)return;if(e.key==='Escape'&&immersive())setMode('orbit');else keys.add(e.code)});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
const stick=$('stick');
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return;
 const rect=stick.getBoundingClientRect(),x=e.clientX-rect.x-52,y=e.clientY-rect.y-52,r=Math.max(32,Math.hypot(x,y));
 joy[0]=x/r;joy[1]=-y/r;stick.firstChild.style.transform='translate('+joy[0]*32+'px,'+(-joy[1]*32)+'px)';
};
stick.onlostpointercapture=()=>{joy.fill(0);stick.firstChild.style.transform='none'};
// A horizontal grid keeps collision queries confined to nearby triangles.
const cells=new Map(),cell=(x,z)=>Math.floor(x/3)*1024+Math.floor(z/3),ray=new T.Ray(),hit=new V(),A=new V(),B=new V(),C=new V();
function initWalk(){
 if(cells.size)return;
 for(const obj of walkMeshes){
  const pos=obj.geometry.attributes.position.array;
  for(let i=0;i<pos.length;i+=9){
   A.fromArray(pos,i);B.fromArray(pos,i+3);C.fromArray(pos,i+6);
   const minX=Math.floor((Math.min(A.x,B.x,C.x)-.45)/3),maxX=Math.floor((Math.max(A.x,B.x,C.x)+.45)/3);
   const minZ=Math.floor((Math.min(A.z,B.z,C.z)-.45)/3),maxZ=Math.floor((Math.max(A.z,B.z,C.z)+.45)/3);
   for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
    const key=x*1024+z;if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(pos,i)
   }
  }
 }
}
function cast(x,y,z,dx,dy,dz,max){
 const list=cells.get(cell(x,z));if(!list)return max;
 ray.origin.set(x,y,z);ray.direction.set(dx,dy,dz);
 for(let k=0;k<list.length;k+=2){
  const v=list[k],i=list[k+1];
  if((v[i+1]<y-max&&v[i+4]<y-max&&v[i+7]<y-max)||(v[i+1]>y+max&&v[i+4]>y+max&&v[i+7]>y+max))continue;
  if(ray.intersectTriangle(A.fromArray(v,i),B.fromArray(v,i+3),C.fromArray(v,i+6),false,hit))max=Math.min(max,hit.distanceTo(ray.origin))
 }
 return max
}
function move(dx,dz){
 const x=eye.x+dx,z=eye.z+dz,h=eye.y-1.66,r=Math.hypot(dx,dz);
 if(r<1e-6||Math.abs(x)>73||Math.abs(z)>42)return;
 for(const height of [.54,1.13,1.65]){
  const limit=.24+r;if(cast(eye.x,h+height,eye.z,dx/r,0,dz/r,limit)<limit)return
 }
 const delta=cast(x,h+.45,z,0,-1,0,1.31);
 if(delta>=1.3)return;
 eye.set(x,h+.45-delta+1.66,z);dirty=true
}
function step(dt){
 if($('about').open)return;
 const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))+joy[1],s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+joy[0];
 if(!f&&!s)return;
 const speed=(keys.has('ShiftLeft')?6.6:3.65)*dt/Math.max(1,Math.hypot(f,s));
 const dx=(s*Math.cos(lookYaw)-f*Math.sin(lookYaw))*speed,dz=(-s*Math.sin(lookYaw)-f*Math.cos(lookYaw))*speed;
 const n=Math.ceil(speed/.16);for(let i=0;i<n;i++){move(dx/n,0);move(0,dz/n)}
}
