// © 2026 jeslxdev. Todos os direitos reservados. Consulte LICENSE.
import * as T from './three.js';
import packed from './legionData.js';

// Geometry from the Blender workshop. Inflate once, then share each variant.
const raw = new Map(), assets = new Map();
await Promise.all(Object.entries(packed).map(async ([name, data]) => {
  const stream = new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))])
    .stream().pipeThrough(new DecompressionStream("deflate"));
  raw.set(name,new Uint8Array(await new Response(stream).arrayBuffer()));
}));
const enamel = new T.MeshPhongMaterial({vertexColors:true,shininess:24,specular:0x424257});
const factions = [0x2157be,0xc32335,0x6536c6];
function model(name, variant=0) {
  const key = name+":"+variant;
  if (assets.has(key)) return assets.get(key);
  const bytes = raw.get(name);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const vertices = view.getUint16(0, true), triangles = view.getUint16(2, true);
  let cursor = 5;
  const palette = Array.from({length:bytes[4]}, () => {
    const code = (bytes[cursor++]<<16)|(bytes[cursor++]<<8)|bytes[cursor++];
    const metal = name==="elmo" && variant;
    if (code===0x2157be) return new T.Color(factions[variant]);
    if (code===0xa9bad1 && metal) return new T.Color(0x493c58);
    if (code===0x509eff && metal) return new T.Color(0xff5326);
    if (code===0x57ebf8) return new T.Color([0x58edff,0xff651b,0xae61ff][variant]).multiplyScalar(1.72);
    return new T.Color(code);
  });
  const base = cursor;
  cursor += vertices*6;
  if (cursor + triangles*7 !== bytes.length) throw new Error("Malha inválida: " + name);
  const pos = new Float32Array(triangles*9), rgb = new Float32Array(pos.length);
  const uv = new Float32Array(triangles*6);
  for (let face=0; face<triangles; face++, cursor+=7) {
    const color = palette[bytes[cursor+6]];
    for (let corner=0; corner<3; corner++) {
      const index = view.getUint16(cursor+corner*2,true);
      if (index >= vertices) throw new Error("Índice inválido: " + name);
      const k = face*3+corner;
      for (let axis=0; axis<3; axis++)
        pos[k*3+axis] = view.getInt16(base+6*index+axis*2,true)*.001;
      color.toArray(rgb,k*3);
      uv[2*k] = pos[k*3]*.52 + pos[k*3+2]*.39;
      uv[2*k+1] = pos[k*3+1]*.72 + pos[k*3+2]*.19;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  geo.setAttribute("color",new T.BufferAttribute(rgb,3));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));
  geo.computeVertexNormals();
  assets.set(key,geo);
  return geo;
}


function sculpt(parent,name,variant=0,x=0,y=0,z=0) {
  return part(parent,model(name,variant),enamel,x,y,z,1,1,1);
}
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const render=new T.WebGLRenderer({canvas:$('view'),antialias:true});
const scene=new T.Scene(), camera=new T.PerspectiveCamera(52,1,.1,130);
scene.background=new T.Color(0xffebbf);scene.fog=new T.Fog(0xffe3be,25,74);
scene.add(new T.HemisphereLight(0xfffaff,0x889ad1,1.52));
const sun=new T.DirectionalLight(0xfff2dd,2.25);sun.position.set(-8,13,-5);scene.add(sun);
render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
Object.assign(sun.shadow.camera,{left:-13,right:13,bottom:-17,top:17,near:.1,far:60});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.024;sun.shadow.bias=-.00015;
sun.target.position.set(0,0,-6);scene.add(sun.target);
const rim=new T.DirectionalLight(0x9ccfff,1.05);rim.position.set(4,4,6);scene.add(rim);
const ctx=$('fx').getContext('2d');
let W,H;
function resize(){
 W=innerWidth;H=innerHeight;const ratio=Math.min(2.5,Math.max(1.25,devicePixelRatio),Math.sqrt(5200000/(W*H)));
 render.setPixelRatio(ratio);render.setSize(W,H,false);$('fx').width=W*ratio;$('fx').height=H*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 camera.aspect=W/H;camera.fov=52;camera.updateProjectionMatrix();
 const scale=Math.max(1,.82/camera.aspect);
 camera.position.set(0,10*scale,9*scale);camera.rotation.x=-.66;camera.updateMatrixWorld();
}
resize();onresize=resize;
const mats=new Map(),cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,24,16),round=new T.CylinderGeometry(.5,.5,1,24);

function texture(size,draw){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
 draw(canvas.getContext('2d'),size);
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,render.capabilities.getMaxAnisotropy());return map;
}
let seed=945;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const stone=texture(1024,(c,n)=>{
 c.fillStyle='#323342';c.fillRect(0,0,n,n);
 for(let j=0;j<4;j++)for(let i=-1;i<2;i++){
 const x=i*512+j%2*256,y=j*256,k=164+rand()*45;
 c.fillStyle='rgb('+k+','+(k+2)+','+(k+8)+')';
 c.beginPath();c.roundRect(x+3,y+3,506,250,10);c.fill();
 c.save();c.clip();
 const shade=c.createLinearGradient(x,y,x,y+256);
 ['#ffffff99','#ffffff00','#13142800','#13142849'].forEach((v,l)=>shade.addColorStop([0,.08,.89,1][l],v));
 c.fillStyle=shade;c.fillRect(x,y,512,256);
 c.strokeStyle='#ffffff55';c.lineWidth=6;c.stroke();
 for(let a=0;a<1100;a++){
 c.fillStyle=rand()<.5?'#ffffff13':'#15203a15';
 c.fillRect(x+rand()*512,y+rand()*256,rand()*7,rand()*4);
 }
 c.beginPath();let u=x+rand()*512;c.moveTo(u,y);
 for(let a=0;a<8;a++)c.lineTo(u+=rand()*42-21,y+a*10);
 c.strokeStyle='#242a4244';c.lineWidth=2;c.stroke();c.restore();
 }
});
const masonry=stone.clone();masonry.repeat.set(4,2);
for(const color of [0x767e95,0x81889e,0x798399,0x8790a5,0x293451,0x49577a,0x647697]){
 const map=color===0x293451?masonry:stone;
 mats.set(color,new T.MeshPhongMaterial({color:new T.Color(color).multiplyScalar(1.38),map,bumpMap:map,bumpScale:.016,shininess:6,specular:0x161820}));
}
for(const color of [0xe6ad52,0x92a9d1,0x423856,0xe8fdff]){
 mats.set(color,new T.MeshPhongMaterial({color,specular:0xfff3cd,shininess:20}));
}
function material(color){if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color,flatShading:true}));return mats.get(color)}
function part(p,geo,c,x,y,z,a,b,d){
 const m=new T.Mesh(geo,typeof c==='number'?material(c):c);m.scale.set(a,b,d);m.castShadow=m.receiveShadow=!m.material.transparent;m.position.set(x,y,z);p.add(m);return m;
}
const box=(p,...args)=>part(p,cube,...args),orb=(p,...args)=>part(p,ball,...args);
function group(p,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
const shade=new T.MeshBasicMaterial({color:0x20263f,opacity:.28,transparent:true,depthWrite:false});
const disc=new T.CircleGeometry(.5,16);
function shadow(p,x,z,a,d){part(p,disc,shade,x,.025,z,a,d,1).rotation.x=-Math.PI/2}
const aqua=new T.MeshBasicMaterial({color:0x22bdd1});
box(scene,aqua,0,-3.3,-25,200,1,170);
const flames=[];const sea=group(scene),road=group(scene);

const gold=0xe6ad52, slate=0x293451,spire=new T.ConeGeometry(.5,1,8),gem=new T.OctahedronGeometry(.5);

const tide={value:0};
aqua.onBeforeCompile=shader=>{
 shader.uniforms.tide=tide;
 shader.vertexShader='varying vec3 seaPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n seaPos=(modelMatrix*vec4(position,1.)).xyz;');
 shader.fragmentShader='varying vec3 seaPos;uniform float tide;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
 vec2 p=seaPos.xz*vec2(1.4,4.);
 float t=tide;
 float wave=sin(p.y+t+2.*sin(.7*p.x+t))+sin(p.x*.64+p.y*1.43-t)+sin(2.1*p.y+sin(p.x*2.-t));
 float glint=smoothstep(1.95,2.99,wave);
 diffuseColor.rgb*=.68+.11*wave+.2*sin(p.x*.21+p.y*.12);
 diffuseColor.rgb+=vec3(.25,.65,.74)*glint*glint;
 diffuseColor.rgb*=.45+.55*smoothstep(4.8,7.,abs(seaPos.x));
 `);
};

const crag=new T.DodecahedronGeometry(.5,0),rock=0x5d6474,rockDark=0x3d4352;
const foam=new T.MeshBasicMaterial({color:0xe9fbff,transparent:true,opacity:.42,depthWrite:false});

const keeps=[], beacons=[];
const pennant = new T.PlaneGeometry(1.81,.81,10,3).translate(.905,0,0);
const waving = pennant.attributes.position;
for(let i=0;i<waving.count;i++){
  const edge=waving.getX(i)/1.81;
  waving.setY(i,waving.getY(i)*(1-.87*edge*edge));
}
const silk=factions.map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}));
for(let i=0;i<16;i++){
 const side=i%2?1:-1, home=13-i*5.1;
 const tower=group(sea,side*(9.25+(i%3)*2.75),-2.97,home);
 const house=sculpt(tower,"forte");
 const wheel=sculpt(tower,"velas",0,0,3.26,1.91);
 const dial=sculpt(tower,"astrolabio",2,0,3.26,1.94);
 const vane=group(tower,0,8.05,0);
 box(vane,gold,0,.71,0,.064,1.53,.064);
 const flag=part(vane,pennant,silk[0],0,1.1,0,1,1,1);
 flag.castShadow=false;
 keeps.push({tower,house,wheel,dial,flag,i,home});
 part(tower,crag,rock,0,.18,0,5.81,1.36,5.94).rotation.y=i;
 part(tower,crag,rockDark,1.47,.17,-.78,2.81,1.24,2.43).rotation.y=i*2;
 part(tower,disc,foam,0,.22,0,7.4,7.4,1).rotation.x=-Math.PI/2;
}
function realm(index){
 for(const {house,wheel,dial,flag,tower,i,home} of keeps){
   tower.position.z=home;
   const size=.79+(i%4)*.066;
   tower.scale.setScalar(size);
   house.geometry=model("forte",index);
   wheel.geometry=model("velas",index);
   wheel.visible=index===0 || (index===1 && i%3===1);
   dial.visible=index===2 || (index===1 && i%3!==1);
   dial.geometry=model("astrolabio",index);
   flag.material=silk[index];
 }
 for(const mesh of beacons)mesh.geometry=model("sentinela",index);

}
function wind(t){
 for(let i=0;i<waving.count;i++){
   const u=waving.getX(i);
   waving.setZ(i,.18*u*Math.sin(4.1*u-t*5)+.046*u*Math.cos(7*u-t*8));
 }
 waving.needsUpdate=true;
 for(const {wheel,dial,i,tower} of keeps){
   tower.visible=tower.position.z<7 && tower.position.z>-52;
   wheel.rotation.z=t*(.54+i%4*.19)+i;
   dial.rotation.set(.3*Math.sin(t+i),.51*Math.cos(1.6*t+i),t*1.25+i);
 }
}
// Rochedos soltos no mar, com espuma.
for(let i=0;i<14;i++){
 const side=i%2?1:-1,r=group(sea,side*(7.4+rand()*12),-3,14-i*5.9);
 part(r,crag,rock,0,.1,0,.8+rand()*1.6,.5+rand()*.9,.8+rand()*1.3).rotation.y=rand()*6;
 if(rand()<.6)part(r,crag,rockDark,.5,0,.3,.5+rand(),.4+rand()*.5,.6+rand()).rotation.y=rand()*6;
 part(r,disc,foam,0,.22,0,2.6+rand()*1.4,2+rand(),1).rotation.x=-Math.PI/2;
}
box(scene,slate,0,-.57,-29,10,1,94);
const wake=group(scene);
for(let j=-6;j<=24;j++){
 const z=-j*3;
 // Pilares da ponte a cada 12 m, alinhados com as torres de tocha, com quebra-mar dos dois lados.
 if(j%4===0){
 box(road,0x647697,0,-1.95,z,10.6,2.4,1.5);
 box(road,0x49577a,0,-1.1,z,10.7,.18,1.7);
 for(const side of [-1,1]){
 box(road,0x647697,side*5.9,-1.95,z,1.5,2.4,1.5).rotation.y=.785;
 box(road,0xaeb3c0,side*5.9,-.72,z,1.6,.16,1.6).rotation.y=.785;
 }
 part(wake,disc,foam,0,-2.77,z,13.4,2.6,1).rotation.x=-Math.PI/2;
 }
 // Arco entre pilares: cornija sob o tabuleiro, visível dos lados.
 for(const side of [-1,1])box(road,0x647697,side*5.06,-.98,z,.14,.2,3);
 for(let k=0;k<5;k++){
 box(road,[0x767e95,0x81889e,0x798399,0x8790a5][(j*3+k*7+40)%4],(k-2)*1.84,-.06,z,1.82,.12,2.98);
 }
 for(const side of [-1,1]){
 box(road,slate,side*4.39,.008,z,.41,.012,3);
 for(const off of [-1,1])box(road,gold,side*4.39,.02,z+off*.76,.19,.028,.19).rotation.y=.785;
 box(road,gold,side*4.15,.01,z,.055,.018,3);
 box(road,slate,side*4.85,.14,z,.56,.8,3);
 box(road,0xaeb3c0,side*4.85,.58,z,.62,.14,3);
 box(road,0x49577a,side*4.85,.9,z,.62,.63,1);
 if(j%4===0){
 const fire=group(scene,side*5,2.82,z);
 const guard=sculpt(fire,"sentinela",0,0,-2.82,0);
 beacons.push(guard);
 const flame=group(fire);fire.userData.flame=flame;fire.userData.z=z;flames.push(fire);
 for(let q=0;q<5;q++)part(flame,gem,new T.MeshBasicMaterial({color:q===0?0xfff6a1:0xff8b18}),Math.sin(q*1.57)*.16,.25,Math.cos(q*1.57)*.14,.34,q===0?1.1:.72,.34).rotation.z=.23*Math.cos(q);

 }
 }
}
// Render repeated bridge parts together.
const batches=new Map();
for(const obj of [...road.children]){
 if(!batches.has(obj.material))batches.set(obj.material,[]);
 batches.get(obj.material).push(obj);
}
for(const [mat,parts] of batches){
 const mesh=new T.InstancedMesh(cube,mat,parts.length);
 parts.forEach((obj,i)=>{obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);road.remove(obj)});
 mesh.castShadow=mesh.receiveShadow=true;road.add(mesh);
}
batches.clear();
const blue=0x1268ff,red=0xe72b48,ink=0x152447;

const gearNames=['Espada','Machado','Cajado'],tones=[0x70efff,0xff8434,0xc082ff];
let gear=0;
function relic(parent,id){
 const g=group(parent);g.name='relic';
 if(id!==0){sculpt(g,id===1?"machado":"cajado",id);return g}
 box(g,0x452940,0,0,0,.09,.55,.09);
 part(g,gem,gold,0,-.28,0,.17,.2,.17);
 box(g,gold,0,.19,0,.41,.09,.13);
 part(g,gem,0xe8fdff,0,.59,0,.22,1,.115);
 box(g,tones[id],0,.51,.06,.042,.56,.04);
 return g;
}
function equip(a){
 a.blade?.removeFromParent();
 a.blade=relic(a.right,gear);a.blade.position.set(.052,-.216,-.292);
 a.blade.scale.setScalar(.88);a.blade.rotation.set(-.42,0,-.28);
}

const cloth=new T.PlaneGeometry(.61,.74,24,10);
const coords=cloth.attributes.position;
for(let i=0;i<coords.count;i++){
 const x=coords.getX(i),y=coords.getY(i),v=.37-y;
 coords.setXYZ(i,x*(.83+.36*v),y+v*Math.abs(x)*.35,.04+(.018+.042*v)*Math.cos(x*36)+v*v*.1);
}
cloth.computeVertexNormals();
function mantle(base){
 const map=texture(512,(c,n)=>{
 c.fillStyle='#'+base.toString(16);c.fillRect(0,0,n,n);
 c.fillStyle='#ffdc77';c.fillRect(14,0,9,n);c.fillRect(489,0,9,n);
 c.fillRect(0,467,n,14);c.fillRect(0,449,n,4);
 c.translate(256,230);
 for(const d of [-1,1]){
 c.save();c.scale(d,1);
 for(let i=0;i<3;i++){
 c.beginPath();c.moveTo(10,-25+i*42);c.lineTo(178-i*25,-110+i*57);c.lineTo(137-i*25,-39+i*56);c.lineTo(10,9+i*42);c.fill();
 }
 c.restore();
 }
 c.beginPath();c.moveTo(0,-154);c.lineTo(42,-60);c.lineTo(0,164);c.lineTo(-42,-60);c.fill();
 });
 return new T.MeshPhongMaterial({map,side:T.DoubleSide,shininess:9});
}
const cloaks=[mantle(0x1037c4),mantle(0xb11131)];
function unit(enemy,boss=false){
 const root=new T.Group(),b=group(root),c=enemy?0xc42a36:0x114aea,steel=enemy?0x423856:0x92a9d1;
 shadow(root,.05,.09,1,.77);
 part(b,round,steel,0,.64,0,.59,.59,.45);
 box(b,ink,0,.45,0,.57,.12,.44);
 box(b,gold,0,.47,-.24,.19,.13,.05);
 const cape=group(b,0,.88,.22);cape.name="cape";cape.rotation.x=-.37;
 part(cape,cloth,cloaks[+enemy],0,-.34,0,1,1,1);
 const head=group(b,0,1.04,0);head.name="head";
 sculpt(head,"elmo",+enemy,0,-1.04);
 if(boss)sculpt(head,"coroa",1,0,-1.04);
 for(const d of [-1,1]){
  const arm=group(b,d*.339,.856,0);arm.name=d<0?"left":"right";
  orb(arm,gold,0,0,0,.39,.31,.5);
  orb(arm,c,0,.052,0,.37,.28,.48);
  box(arm,steel,d*.044,-.186,-.13,.21,.25,.35);
  orb(arm,ink,d*.052,-.226,-.29,.23,.23,.23);
  if(boss)for(const sign of [-1,1])part(arm,spire,gold,d*.083,.203,.12*sign,.104,.375,.101).rotation.z=-d*.46;
  const hip=group(b,d*.16,.438,0);hip.name="hip";
  box(hip,ink,0,-.109,0,.214,.224,.23);
  const knee=group(hip,0,-.207,0);knee.name="knee";
  box(knee,steel,0,-.094,0,.227,.193,.242);
  box(knee,ink,0,-.171,-.039,.248,.122,.349);
 }
 if(enemy){
   const weapon=relic(b.getObjectByName("right"),boss?1:0);
   weapon.position.set(.054,-.217,-.306);weapon.rotation.x=-.4;
   root.rotation.y=Math.PI;
 }
 return root;
}
const prototypes=[unit(false),unit(true),unit(true,true)];
function actor(kind,x,z){
 const root=prototypes[kind].clone();scene.add(root);root.position.set(x,0,z);
 const body=root.children[0], get=n=>body.getObjectByName(n);
 const hips=body.children.filter(m=>m.name==="hip");
 return {root,body,hips,knees:hips.map(h=>h.getObjectByName("knee")),cape:get("cape"),
  head:get("head"),left:get("left"),right:get("right"),phase:Math.random()*6,kind,swing:0,hit:0};
}
function walk(a,t){
 const running=state==="run", phase=(a.boss?7:13)*t+a.phase;
 const k=running?Math.sin(phase):0, pulse=Math.sin(t*3+a.phase);
 const attack=Math.sin(Math.PI*clamp(a.swing/.2,0,1));
 const lean=a.kind?0:clamp((goal-x)*.096,-.22,.22);
 a.body.position.y=running?.058*k*k:.012*(1+pulse);
 a.body.rotation.set((running?-.092:0)+a.hit*.23,.102*k-.22*attack,-lean);
 a.head.rotation.set(.025*pulse-a.hit*.25,-.081*k,lean*.44);
 a.cape.rotation.set((running?-.79:-.41)+.125*Math.sin(phase*.88),.14*k,lean);
 a.left.rotation.x=-.64*k;
 a.right.rotation.x=.48*k-attack*.54+(a.boss?.25*Math.sin(t*4):0);
 for(let i=0;i<2;i++){
  const stride=i?-k:k, recovery=running?Math.max(0,Math.cos(phase)*(i?1:-1)):0;
  a.hips[i].rotation.x=.71*stride+.24*recovery;
  a.knees[i].rotation.x=-.91*recovery-.11*Math.abs(stride);
 }
}
const stages=['COSTA AZUL','CANAL RUBRO','ÚLTIMA PONTE'];
let save={coins:0,scores:[],best:0,level:0,stage:0};
try{Object.assign(save,JSON.parse(localStorage.getItem('rush-v1')))}catch{}
function store(){try{localStorage.setItem('rush-v1',JSON.stringify(save))}catch{}}
let stage=save.stage,state='ready',distance,x,goal,rate,cooldown,won,kills,clock=0,notice=0,life,earned;
let allies=[],foes=[],gates=[],shots=[],debris=[];
const keys=new Set();let drag=null,audio,muted=false;
let noiseBuffer;
function beep(freq,dur=.1,volume=.04,end=freq){
 if(!audio||muted)return;
 const t=audio.currentTime, win=end>freq;
 if(!noiseBuffer){
  noiseBuffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
  const data=noiseBuffer.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1;
 }
 const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
 noise.buffer=noiseBuffer;filter.type="bandpass";filter.frequency.setValueAtTime(win?920:1550,t);
 filter.frequency.exponentialRampToValueAtTime(win?2400:170,t+dur);
 gain.gain.setValueAtTime(volume*(win?.5:2),t);
 gain.gain.exponentialRampToValueAtTime(.0001,t+dur*1.6);
 noise.connect(filter).connect(gain).connect(audio.destination);noise.start(t);noise.stop(t+dur*1.6);
 for(const harmonic of (win?[1,1.5,2.006]:[1,1.42])){
  const osc=audio.createOscillator(),env=audio.createGain(),stop=t+dur*(win?1.65:1.24);
  osc.frequency.setValueAtTime((win?freq:freq*.47)*harmonic,t);
  if(!win)osc.frequency.exponentialRampToValueAtTime(end*.52*harmonic,stop);
  env.gain.setValueAtTime(.0001,t);env.gain.linearRampToValueAtTime(volume/harmonic,t+.009);
  env.gain.exponentialRampToValueAtTime(.0001,stop);
  osc.connect(env).connect(audio.destination);osc.start(t);osc.stop(stop);
 }
}
function message(s){$('toast').textContent=s;notice=.85}
function team(n){
 n=clamp(n,0,42);
 while(allies.length>n)scene.remove(allies.pop().root);
 while(allies.length<n){const a=actor(0,x,0);equip(a);allies.push(a)};
}
function wave(z,n,boss=false){
 for(let i=0;i<n;i++){
 const px=boss?0:((i%Math.min(n,7))-(Math.min(n,7)-1)/2)*1.13;
 const a=actor(boss?2:1,px,-z-Math.floor(i/7)*1.18);
 a.hp=a.max=boss?655+stage*60:1+Math.floor(z/90)+Math.min(stage,z<30?1:2);a.boss=boss;a.start=px;
 if(boss)a.root.scale.setScalar(3.3);
 foes.push(a);
 }
}
const panels=[0x048fa5,0xff3959,0x9b47ff].map(color=>new T.MeshBasicMaterial({color,transparent:true,opacity:.61,depthWrite:false}));
function gate(d,left,right){
 for(const side of [-1,1]){
 const value=side<0?left:right, kind=value[0]==='−'?1:value[0]==='⚡'?2:0;
 const root=group(scene,side*2.2,0,-d);
 box(root,panels[kind],0,1.37,0,4.19,2.7,.07);
 for(const s of [-1,1]){box(root,gold,s*2.08,1.4,0,.105,2.83,.16);box(root,ink,s*2.08,.18,0,.24,.36,.35)}
 box(root,gold,0,2.75,0,4.25,.12,.18);
 gates.push({root,d,value,side});
 }
}

function forge(d,reverse){
 for(const side of [-1,1]){
 const id=(side<0)!==reverse?1:2,root=group(scene,side*2.2,0,-d);
 const base=sculpt(root,"altar",id);
 const icon=relic(root,id);icon.scale.setScalar(1.55);
 gates.push({root,d,side,id,icon,base,value:gearNames[id]});
 }
}
function reset(){
 for(const a of [...allies,...foes,...gates,...shots,...debris])scene.remove(a.root);
 allies=[];foes=[];shots=[];gates=[];debris=[];
 road.position.z=wake.position.z=distance=x=goal=cooldown=kills=earned=0;rate=1;life=3;notice=0;$('toast').textContent='';
 scene.fog.color.setHex([0xffe3be,0xffa988,0xb3a5ea][stage]);
scene.background.copy(scene.fog.color);
sun.color.setHex([0xfff2dd,0xffcca0,0xbacaff][stage]);
aqua.color.setHex([0x148aa6,0x127b99,0x455590][stage]);
realm(stage);impacts.length=0;
 gear=0;team(3+save.level);
 forge(6.5,false);forge(52,true);forge(115,false);gate(11,'+5','×2');wave(19,7);gate(34,'−3','+8');wave(44,12);
 gate(61,'×2','⚡ +1');wave(74,18);gate(92,'+10','⚡ +1');wave(104,21);
 gate(126,'+12','×2');wave(138,22);wave(165,1,true);
 $('stage').textContent=(stage+1)+' / 3  •  '+stages[stage];$('progress').style.width='0%';
}
function menu(){
 $('panel').hidden=state==='run';$('pause').hidden=state!=='run'&&state!=='pause';
 $('bank').textContent=save.coins;$('pause').textContent=state==='pause'?'▶':'Ⅱ';
 if(state==='run')return;
 $('title').innerHTML=state==='pause'?'PAUSA':state==='end'?(won?'PONTE <em>LIVRE!</em>':'FIM DE <em>JOGO</em>'):'RUSH <em>LEGION</em>';
 $('caption').textContent=state==='end'?kills+' derrotados  •  +'+earned+' ◆  •  Top 3 local  '+save.scores.join(' / '):save.best?'Recorde de abates  '+save.best:'';
 $('play').textContent=state==='pause'?'CONTINUAR ▶':state==='end'?(won?(stage===2?'JOGAR DE NOVO':'PRÓXIMA FASE ▶'):'TENTAR DE NOVO'):'JOGAR ▶';
 $('upgrade').hidden=state==='pause'||save.level>=5||save.coins<cost();
 $('upgrade').textContent='+1 aliado inicial   •   '+cost()+' ◆';
}
function cost(){return 35+save.level*30}
function start(){
 if(!muted&&window.AudioContext){audio??=new AudioContext();audio.resume()}
 if(state==='end'||state==='ready'){stage=save.stage;reset()}
 state='run';menu();beep(350,.18,.06,760);
}
function pause(){if(state==='run'){state='pause';menu()}else if(state==='pause')start()}
function finish(win){
 document.getElementById("toast").textContent="";won=win;state='end';save.coins+=earned;save.best=Math.max(save.best,kills);
 save.scores=[...save.scores,kills*(10+stage*2)+(win?allies.length*5:0)].sort((a,b)=>b-a).slice(0,3);save.stage=win?(stage+1)%3:stage;store();menu();beep(win?430:230,.65,.12,win?1100:50);
}
$('play').onclick=start;$('pause').onclick=pause;
$('upgrade').onclick=()=>{if(save.coins>=cost()&&save.level<5){save.coins-=cost();save.level++;store();if(state==='ready')reset();menu()}};
$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'×':'♫';if(!muted&&window.AudioContext){audio??=new AudioContext();audio.resume();beep(440)}};

function formation(dt=0){
 const cols=Math.min(8,Math.ceil(Math.sqrt(allies.length*2)));
 allies.forEach((a,i)=>{
 const row=Math.floor(i/cols),n=Math.min(cols,allies.length-row*cols),edge=4-(n-1)*.38;
 a.root.position.set(x*edge/4+(i%cols-(n-1)/2)*.76,0,row*.73);
 walk(a,clock);
 a.swing=Math.max(0,(a.swing||0)-dt);
 a.blade.rotation.x=-.42-1.1*Math.sin(a.swing*15.7);
 });
}
function fall(a){
 foes.splice(foes.indexOf(a),1);a.age=0;a.spin=Math.random()*6-3;debris.push(a);
}
function update(dt){
 clock+=dt;
 if((notice-=dt)<=0)$('toast').textContent='';
 goal=clamp(goal+dt*9*(axis+Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))),-4,4);
 x+=clamp(goal-x,-dt*12,dt*12);
 const dz=Math.min(157-distance,dt*(5.2+stage*.45));distance+=dz;
 road.position.z=wake.position.z=distance%12;for(const item of sea.children){item.position.z+=dz;if(item.position.z>18)item.position.z-=82}
 $('progress').style.width=distance/157*100+'%';
 for(const g of gates){
 g.root.position.z=distance-g.d;
 if(g.d>distance)continue;
 scene.remove(g.root);
 if(g.side!==(x<=0?-1:1))continue;
 burst(g.root.position,g.id===1?"#ffad42":g.id===2?"#df91ff":g.value.startsWith('−')?"#ff4260":"#66fff2",2.45,true);
 if(g.id){
 gear=g.id;allies.forEach(equip);beep(550,.32,.08,1220);
 message(gear===1?'MACHADO • DANO +100%':'CAJADO • VELOCIDADE +50%');continue;
 }
 const v=g.value;
 if(v.startsWith('⚡'))rate++;
 else team(v[0]==='×'?allies.length*Number(v.slice(1)):allies.length+Number(v.replace('−','-')));
 beep(480,.17,.065,990);message(v.startsWith('⚡')?'TIRO RÁPIDO ×'+rate:v+'  •  '+allies.length+' ALIADOS');
 }
 gates=gates.filter(g=>g.d>distance);
 for(const a of [...foes]){
 const p=a.root.position;p.z+=dz;
 if(p.z< -13)continue;
 a.hit=Math.max(0,a.hit-7*dt);
 if(a.boss&&!a.arrived)a.arrived=clock;
 if(a.boss&&!a.landed&&clock-a.arrived>=.5){a.landed=true;burst(p,"#ff7223",4,true)}
 if(a.boss)a.root.position.y=Math.max(0,3.2-13*(clock-a.arrived)**2);
 if(p.z>-2.7)a.swing=.1+.097*Math.cos(clock*10);
 walk(a,clock);
 if(a.boss&&distance<157)continue;
 p.z+=dt*(a.boss?1.45:1.1+stage*.45);
 p.x+=clamp((a.boss?x*.6:x)-p.x,-dt*1.6,dt*1.6);
 if(p.z>-.45){
 if(a.boss)return finish(false);
 if(Math.abs(p.x-x)<Math.min(3.2,.65+Math.sqrt(allies.length)*.42)){
 burst(p,'#ff4669',1.38,true);team(allies.length-2-stage);beep(145,.14,.08,60);
 }
 fall(a);
 }
 }
 if(!allies.length)return finish(false);
 formation(dt);
 if((cooldown-=dt)<=0){
 const targets=foes.filter(a=>a.root.position.z>=-12).sort((a,b)=>b.root.position.z-a.root.position.z);
 const power=(gear===1?2:1)*(1+Math.floor(allies.length/14));
 for(const ally of allies.slice(0,10)){
 const a=targets.find(t=>t.hp>(t.pending||0));
 if(!a)break;
 const p=ally.root.position;
 ally.swing=.2;
 const root=part(scene,gem,tones[gear],p.x+.4,1,p.z-.61,.26,.26,.82);
 a.pending=(a.pending||0)+power;shots.push({root,a,power,style:gear});
 }
 if(targets.length){cooldown=.46*(gear===1?1.32:gear===2?2/3:1)/rate;beep(275,.06,.023,105)}
 }
 shots=shots.filter(({root,a,power,style})=>{
 const v=a.root.position.clone();v.y+=a.boss?2:.73;
 root.lookAt(v);v.sub(root.position);
 if(a.age===undefined&&v.length()>dt*32){root.position.addScaledVector(v.normalize(),dt*32);return true}
 scene.remove(root);
 if(a.age===undefined){
   a.hit=1;
   burst(root.position,["#69eaff","#ffbf52","#df92ff"][style],a.boss?1.44:.79);
   if(a.boss&&a.hp<=power)burst(a.root.position,"#ffdc68",5.1,true);
 }
 if(a.age===undefined&&(a.hp-=power)<=0){fall(a);kills++;earned+=a.boss?30:1;$('bank').textContent=save.coins+earned}
 a.pending-=power;return false;
 });
 debris=debris.filter(a=>{
 a.age+=dt;a.root.position.y=6*a.age-10*a.age*a.age;a.root.position.z-=dt*3;
 a.root.rotation.x+=dt*5;a.root.rotation.z+=dt*a.spin;
 if(a.age<.75)return true;
 scene.remove(a.root);if(a.boss)finish(true);return false;
 });
}
function screen(x,y,z){
 const v=new T.Vector3(x,y,z).project(camera);return [(1+v.x)*W/2,(1-v.y)*H/2];
}
function label(s,x,y,size,color='white'){
 ctx.font='900 '+size+'px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
 ctx.lineWidth=size*.16;ctx.strokeStyle='#102443';ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);
}

// Share draw calls across all visible knights, including moving limbs.
const crowds=new Map();
function syncCrowds(){
 for(const mesh of crowds.values())mesh.count=0;
 for(const a of [...allies,...foes,...debris]){
 if(!a.root.visible)continue;
 a.root.updateMatrixWorld(true);
 a.root.traverse(obj=>{
 if(!obj.isMesh)return;
 obj.layers.set(1);
 const key=obj.geometry.id+':'+obj.material.id;
 let pool=crowds.get(key);
 if(!pool){
 pool=new T.InstancedMesh(obj.geometry,obj.material,512);
 pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
 pool.castShadow=pool.receiveShadow=!obj.material.transparent;pool.frustumCulled=false;pool.count=0;scene.add(pool);crowds.set(key,pool);
 }
 pool.setMatrixAt(pool.count++,obj.matrixWorld);
 });
 }
 for(const mesh of crowds.values()){
 mesh.visible=mesh.count>0;
 if(mesh.visible){
 mesh.instanceMatrix.clearUpdateRanges();
 mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
 mesh.instanceMatrix.needsUpdate=true;
 }
 }
}
function halo(u,v,r,rgb){
 const grad=ctx.createRadialGradient(u,v,0,u,v,r);
 grad.addColorStop(0,'rgba('+rgb+',.64)');grad.addColorStop(1,'rgba('+rgb+',0)');
 ctx.fillStyle=grad;ctx.fillRect(u-r,v-r,r*2,r*2);
}
// World-space impacts projected into the existing effects canvas.
const impacts=[], reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function burst(p,color,size=1,ground=false){
 if(impacts.length>=36)impacts.shift();
 impacts.push({x:p.x,y:ground?.12:p.y,z:p.z,born:clock,duration:ground?.58:.32,color,size,ground});
}
function effects(){
 ctx.save();
 ctx.globalCompositeOperation="lighter";
 ctx.lineCap="round";
 for(let j=impacts.length-1;j>=0;j--){
  const e=impacts[j],life=(clock-e.born)/e.duration;
  if(life>=1){impacts.splice(j,1);continue}
  const [u,v]=screen(e.x,e.y,e.z);
  const radius=Math.abs(screen(e.x+e.size,e.y,e.z)[0]-u);
  const reach=radius*(.13+Math.sqrt(life)*(reduced?.46:1.05));
  ctx.strokeStyle=e.color;ctx.globalAlpha=(1-life)**1.5;
  ctx.lineWidth=Math.max(1.3,radius*.066*(1-life));
  ctx.beginPath();ctx.ellipse(u,v,reach,reach*(e.ground?.59:1),0,0,Math.PI*2);ctx.stroke();
  if(reduced)continue;
  ctx.lineWidth=Math.max(.95,radius*.035);
  ctx.beginPath();
  for(let i=0;i<(e.ground?20:8);i++){
   const ang=2.4*i+e.born;
   const dx=Math.cos(ang)*reach,dy=Math.sin(ang)*reach*(e.ground?.56:1)-radius*life*(1-life)*1.95;
   ctx.moveTo(u+dx*.76,v+dy*.76);ctx.lineTo(u+dx,v+dy);
  }
  ctx.stroke();
 }
 for(const {root,style} of shots){
  const p=root.position, back=root.localToWorld(new T.Vector3(0,0,-1.95));
  const [u,v]=screen(p.x,p.y,p.z), [a,b]=screen(back.x,back.y,back.z);
  const gradient=ctx.createLinearGradient(a,b,u,v);
  gradient.addColorStop(0,"transparent");gradient.addColorStop(1,["#62eeff","#ff9039","#c075ff"][style]);
  ctx.globalAlpha=.79;ctx.strokeStyle=gradient;ctx.lineWidth=Math.max(2,H*.006);
  ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(u,v);ctx.stroke();
 }
 if(!reduced){
  ctx.fillStyle=["#fff7cb","#ff943d","#b1dbff"][stage];
  for(let i=0;i<48;i++){
    const y=(i*.618+clock*(stage===1?-.18:.083)+12)%1;
    const u=(.5+.5*Math.sin(i*18.134+clock*.22))*W;
    ctx.globalAlpha=.4+.24*Math.sin(clock*3+i);
    ctx.fillRect(u,((y+1)%1)*H,1.6,stage===1?4:2);
  }
 }
 ctx.restore();
}
function draw(){
 // Open the framing just before the Titan arrives. Leave the full squad visible.
 const reveal=T.MathUtils.smoothstep(distance,143,155);
 const fov=52+reveal*16;
 if(camera.fov!==fov||camera.rotation.x!==-.66+reveal*.096){
   camera.fov=fov;camera.rotation.x=-.66+reveal*.096;
   camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 ctx.clearRect(0,0,W,H);
 for(const a of [...foes,...gates])a.root.visible=a.root.position.z>-33;
 for(const g of gates)if(g.icon){
 g.base.rotation.y=clock*(g.side*.65);
 g.icon.position.y=1.15+.12*Math.sin(clock*4);
 g.icon.rotation.set(.05,.6*Math.sin(clock*2),-.43);
 }
 for(const f of flames){
 f.position.z=f.userData.z+road.position.z;f.visible=f.position.z>-32&&f.position.z<9;
 f.userData.flame.scale.y=1+.15*Math.sin(clock*11+f.position.x+f.userData.z);
 f.userData.flame.rotation.y=clock;
 }
 wind(clock);tide.value=clock;foam.opacity=.36+.08*Math.sin(clock*2.3);syncCrowds();
 render.render(scene,camera);
 effects();
 ctx.globalCompositeOperation='lighter';
 for(let i=-3;i<=0;i++){
 for(const side of [-5,5]){
 const [u,v]=screen(side,3,road.position.z+i*12);
 halo(u,v,Math.abs(u-W/2)*.19,'255,119,27');
 }
 }
 for(const g of gates)if(g.id&&g.root.visible){
 const [u,v]=screen(g.root.position.x,1.6,g.root.position.z);
 halo(u,v,Math.abs(u-W/2)*.56,g.id===1?'244,98,12':'137,55,255');
 }
 for(const shot of shots){
 const p=shot.root.position;
 halo(...screen(p.x,p.y,p.z),13,shot.style===1?'255,128,44':'155,98,255');
 }
 ctx.globalCompositeOperation='source-over';
 for(const g of gates){
 const p=g.root.position;if(!g.root.visible)continue;
 if(g.id){
 const [u,v]=screen(p.x,.05,p.z+.98);
 label(g.value.toUpperCase(),u,v,Math.max(11,Math.abs(u-W/2)*.19),g.id===1?'#ffcb74':'#edd4ff');continue;
 }
 const [u,v]=screen(p.x,1.5,p.z);
 label(g.value,u,v,Math.abs(u-W/2)*.55);
 }
 const boss=foes.find(a=>a.boss);
 if(boss&&boss.root.position.z>-15){
   const [u,v]=screen(boss.root.position.x,6.65,boss.root.position.z);
   label("TITÃ  "+Math.ceil(boss.hp/boss.max*100)+"%",u,Math.max(H<=570?69:95,v),19,"#ffce40");
 }
 if(allies.length){
   const [u,v]=screen(x,2.43,0);
   const nearGate=gates.some(g=>g.d-distance<3.6);
   label(allies.length,u,nearGate?v+Math.min(124,H*.195):v,25,'#82f6ff');
 }
}
onkeydown=e=>{
 keys.add(e.code);if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyP')pause();
 if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(state!=='run')start()}
};
onkeyup=e=>keys.delete(e.code);
onblur=()=>{keys.clear();drag=null;if(state==='run')pause()};
const canvas=$('fx');
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,goal}};
canvas.onpointermove=e=>{if(drag)goal=drag.goal+(e.clientX-drag.x)*12/Math.min(W,H)};
canvas.onlostpointercapture=()=>drag=null;
let idleDraw=0;let axis=0,held=false,last=performance.now();
function frame(now){
 const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
 const pressed=i=>pad?.buttons[i]?.pressed;
 axis=pressed(14)?-1:pressed(15)?1:Math.abs(pad?.axes[0])>.17?pad.axes[0]:0;
 if(!held){
 if(pressed(9))pause();
 else if(pressed(0)&&state!=='run')start();
 else if(pressed(2)&&!$('upgrade').hidden&&state!=='run')$('upgrade').click();
 }
 held=pressed(9)||pressed(0)||pressed(2);
 if(state==='run')update(clamp((now-last)/1000,0,.06));
 else if(state==='ready'){clock+=clamp((now-last)/1000,0,.06);formation()}
 last=now;if(state==="run"||now-idleDraw>65){draw();idleDraw=now}requestAnimationFrame(frame);
}
reset();menu();requestAnimationFrame(frame);




