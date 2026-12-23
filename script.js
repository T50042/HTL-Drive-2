const $=id=>document.getElementById(id),wr=a=>Math.atan2(Math.sin(a),Math.cos(a)),cl=(v,a,b)=>Math.max(a,Math.min(b,v));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const PROGRESS_KEY='htlDriveProgress';
const newProgress=()=>({version:1,theoryPassed:Array(6).fill(false),bestTheoryScores:Array(6).fill(0),practicalPassed:Array(6).fill(false),bestPracticalScores:Array(6).fill(0),mistakes:Array.from({length:6},()=>[])});
function getProgress(){try{const saved=JSON.parse(localStorage.getItem(PROGRESS_KEY)||'null'),fresh=newProgress();if(!saved||saved.version!==1)return fresh;for(const key of['theoryPassed','practicalPassed'])if(Array.isArray(saved[key])&&saved[key].length===6)fresh[key]=saved[key].map(value=>typeof value==='boolean'?value:false);for(const key of['bestTheoryScores','bestPracticalScores'])if(Array.isArray(saved[key])&&saved[key].length===6)fresh[key]=saved[key].map(value=>Number.isFinite(value)?cl(value,0,100):0);if(Array.isArray(saved.mistakes)&&saved.mistakes.length===6)fresh.mistakes=saved.mistakes.map(value=>Array.isArray(value)?value.filter(item=>typeof item==='string'):[]);return fresh}catch(error){const status=$('main-status');if(status)status.textContent='Gespeicherter Fortschritt ist beschädigt. Ein neuer Lernstand wurde gestartet.';return newProgress()}}
function persistProgress(progress){try{localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress));return true}catch(error){const status=$('main-status');if(status)status.textContent='Fortschritt konnte nicht gespeichert werden. Bitte prüfe die Browser-Speichereinstellungen.';return false}}
function levelUnlocked(index,progress=getProgress()){return index===0||progress.practicalPassed[index-1]===true}
function freeDriveUnlocked(progress=getProgress()){return progress.practicalPassed.length===6&&progress.practicalPassed.every(Boolean)}
function getDisplayMode(){try{const mode=localStorage.getItem('htlDriveDisplayMode');return['windowed','borderless','fullscreen'].includes(mode)?mode:'windowed'}catch(error){return'windowed'}}
const CFG=Object.assign({trans:'auto',q:'high',voice:false,shadow:true,vol:.5,night:false,urban:50,res:30,padIdx:0,
 map:{steer:'a0',thr:'b7',brk:'b6',clu:'',inv:{}},cal:{},bind:{gu:'5',gd:'4',il:'',ir:'',ign:'',hand:'',lt:'',haz:''}},LS.get('fs_cfg',{}));
const save=()=>LS.set('fs_cfg',CFG);
// ---------- 3D world ----------
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:(devicePixelRatio||1)<1.5,powerPreference:'high-performance'}),S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1,.1,600);
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;R.outputEncoding=THREE.sRGBEncoding;let PR=Math.min(devicePixelRatio||1,1.25);function fit(){R.setPixelRatio(PR);R.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
R.shadowMap.type=THREE.PCFSoftShadowMap;
addEventListener('resize',fit);fit();
const hemi=new THREE.HemisphereLight(0xffffff,0x556b45,.8),sun=new THREE.DirectionalLight(0xffffff,.9);
sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,far:200});sun.shadow.camera.updateProjectionMatrix();
S.add(hemi,sun,sun.target);
const PALM=new THREE.Group(),BX=[],brown=new THREE.MeshLambertMaterial({color:0x6b4a2f}),green=new THREE.MeshLambertMaterial({color:0x2f7d32});
const SKY=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new THREE.Color()},b:{value:new THREE.Color()}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 p;uniform vec3 a,b;void main(){float h=clamp(normalize(p).y*1.6,0.,1.);gl_FragColor=vec4(mix(a,b,pow(h,.6)),1.);}'}),skyM=new THREE.Mesh(new THREE.SphereGeometry(450,16,12),SKY);S.add(skyM);S.add(PALM);
let s7=7;const rnd=()=>(s7=(s7*16807)%2147483647)/2147483647;
const MODEL_LOADER=new THREE.GLTFLoader();
const BUILDING_FILES=['quaternius_cc0-big-building-745.glb','quaternius_cc0-building-747.glb','quaternius_cc0-large-building-743.glb','quaternius_cc0-small-building-742.glb','quaternius_cc0-small-building-744.glb','quaternius_cc0-small-building-746.glb'];
const BUILDING_CACHE=new Map(),PARKED_CAR_SPOTS=[];
function placeBuilding(file,x,z,w,d,rotation=0){
 if(!BUILDING_CACHE.has(file))BUILDING_CACHE.set(file,new Promise((resolve,reject)=>MODEL_LOADER.load(`models/buildings/${encodeURIComponent(file)}`,gltf=>resolve(gltf.scene),undefined,reject)));
 BUILDING_CACHE.get(file).then(source=>{const model=source.clone(true);model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());const scale=Math.min(w*.88/size.x,d*.88/size.z),offset=new THREE.Vector3(center.x*scale,0,center.z*scale).applyAxisAngle(new THREE.Vector3(0,1,0),rotation);model.scale.setScalar(scale);model.rotation.y=rotation;model.position.set(x-offset.x,-box.min.y*scale,z-offset.z);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});S.add(model)}).catch(error=>console.error(`Gebäude ${file} konnte nicht geladen werden:`,error));
}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1200,1200,1,1),new THREE.MeshStandardMaterial({color:0x729064,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);
(function(){const c=document.createElement('canvas');c.width=128;c.height=64;const g=c.getContext('2d');g.fillStyle='#3a3e44';g.fillRect(0,0,128,64);g.fillStyle='#e8e8e0';g.fillRect(0,30,64,4);g.fillRect(0,2,128,2);g.fillRect(0,60,128,2);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(30,1);t.anisotropy=4;t.encoding=THREE.sRGBEncoding;const m=new THREE.MeshLambertMaterial({map:t}),pg=new THREE.PlaneGeometry(300,9),jm=new THREE.MeshLambertMaterial({color:0x3a3e44});
 for(const r of [-100,0,100]){const a=new THREE.Mesh(pg,m);a.rotation.x=-Math.PI/2;a.position.set(0,.02,r);a.receiveShadow=true;S.add(a);
  const gp=new THREE.Group();gp.rotation.y=Math.PI/2;gp.position.x=r;const b=new THREE.Mesh(pg,m);b.rotation.x=-Math.PI/2;b.position.y=.02;b.receiveShadow=true;gp.add(b);S.add(gp);
  for(const q of [-100,0,100]){const j=new THREE.Mesh(new THREE.PlaneGeometry(9,9),jm);j.rotation.x=-Math.PI/2;j.position.set(r,.03,q);S.add(j)}}
 const zebraMat=new THREE.MeshBasicMaterial({color:0xf1f0e9});
 for(const ix of[-100,0,100])for(const iz of[-100,0,100])for(const side of[-1,1])for(let stripe=-2;stripe<=2;stripe++){
  const acrossZ=new THREE.Mesh(new THREE.PlaneGeometry(4.6,.48),zebraMat);acrossZ.rotation.x=-Math.PI/2;acrossZ.position.set(ix,.055,iz+side*7+stripe*.72);S.add(acrossZ);
  const acrossX=new THREE.Mesh(new THREE.PlaneGeometry(.48,4.6),zebraMat);acrossX.rotation.x=-Math.PI/2;acrossX.position.set(ix+side*7+stripe*.72,.055,iz);S.add(acrossX)
 }
 [[-50,-50],[50,-50],[-50,50],[50,50]].forEach(([bx,bz])=>{
  const rows=[{x:0,z:-33,rotation:Math.PI},{x:0,z:33,rotation:0},{x:-33,z:0,rotation:-Math.PI/2},{x:33,z:0,rotation:Math.PI/2}];
  for(const row of rows)for(const offset of[-25,0,25]){
   const frontage=16+rnd()*5,depth=13+rnd()*4,file=BUILDING_FILES[Math.floor(rnd()*BUILDING_FILES.length)];
   const x=bx+row.x+(row.x===0?offset:0),z=bz+row.z+(row.z===0?offset:0),turning=row.x===0;
   placeBuilding(file,x,z,frontage,depth,row.rotation);
   BX.push({x,z,w:(turning?frontage:depth)/2+1,d:(turning?depth:frontage)/2+1})
  }
 const sl=new THREE.Mesh(new THREE.BoxGeometry(91,.2,91),new THREE.MeshLambertMaterial({color:0x8d8f93}));sl.position.set(bx,.1,bz);sl.receiveShadow=true;S.add(sl);
 for(let k=0;k<6;k++){const px=bx+(k%2?-1:1)*(41+rnd()*3),pz=bz+(rnd()-.5)*80,tr=new THREE.Mesh(new THREE.CylinderGeometry(.15,.25,6,8),brown);tr.position.set(px,3,pz);tr.castShadow=true;PALM.add(tr);const crown=new THREE.Mesh(new THREE.SphereGeometry(2.1,10,8),new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.27+rnd()*.06,.42,.3+rnd()*.12),roughness:1}));crown.position.set(px,6.5,pz);crown.scale.set(1,1.15,1);crown.castShadow=true;PALM.add(crown)}});
 // Gehsteige mit Bordsteinkanten rahmen die Häuserblocks ein.
 const walkMat=new THREE.MeshStandardMaterial({color:0xb6b2a7,roughness:1}),curbMat=new THREE.MeshStandardMaterial({color:0xd3cfc4,roughness:1});
 for(const [bx,bz] of [[-50,-50],[50,-50],[-50,50],[50,50]]){
  const slab=new THREE.Mesh(new THREE.BoxGeometry(86,.22,86),walkMat);slab.position.set(bx,.13,bz);slab.receiveShadow=true;S.add(slab);
  for(const [x,z,w,d] of [[bx-43,bz,1,86],[bx+43,bz,1,86],[bx,bz-43,86,1],[bx,bz+43,86,1]]){const curb=new THREE.Mesh(new THREE.BoxGeometry(w,.28,d),curbMat);curb.position.set(x,.28,z);curb.receiveShadow=true;S.add(curb)}
 }
 // Neighborhood park with paths, benches, trees and a small fountain.
 const parkGrass=new THREE.MeshStandardMaterial({color:0x52824a,roughness:1}),pathMat=new THREE.MeshStandardMaterial({color:0xd3cdbf,roughness:1}),woodMat=new THREE.MeshStandardMaterial({color:0x795b43,roughness:.85}),waterMat=new THREE.MeshStandardMaterial({color:0x58a9bd,metalness:.18,roughness:.24});
 const park=new THREE.Mesh(new THREE.BoxGeometry(36,.18,36),parkGrass);park.position.set(-50,.34,-50);park.receiveShadow=true;S.add(park);
 for(const [x,z,w,d] of [[-50,-50,3,36],[-50,-50,36,3]]){const path=new THREE.Mesh(new THREE.BoxGeometry(w,.08,d),pathMat);path.position.set(x,.47,z);path.receiveShadow=true;S.add(path)}
 const fountainBase=new THREE.Mesh(new THREE.CylinderGeometry(3,3.2,.38,16),pathMat);fountainBase.position.set(-50,.56,-50);fountainBase.castShadow=true;S.add(fountainBase);BX.push({x:-50,z:-50,w:3.2,d:3.2});
 const water=new THREE.Mesh(new THREE.CylinderGeometry(2.45,2.45,.12,20),waterMat);water.position.set(-50,.8,-50);S.add(water);const jet=new THREE.Mesh(new THREE.CylinderGeometry(.13,.2,1.3,8),waterMat);jet.position.set(-50,1.5,-50);S.add(jet);
 function addTree(x,z,scale=1){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.2*scale,.3*scale,3.2*scale,8),brown);trunk.position.set(x,1.9*scale,z);trunk.castShadow=true;S.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(1.75*scale,10,8),new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(.27+rnd()*.05,.48,.28+rnd()*.1),roughness:1}));crown.position.set(x,4*scale,z);crown.scale.set(1,1.2,1);crown.castShadow=true;S.add(crown);BX.push({x,z,w:.55*scale,d:.55*scale})}
 for(const [x,z] of [[-64,-64],[-36,-64],[-64,-36],[-36,-36]])addTree(x,z,.85);
 const benchMetal=new THREE.MeshStandardMaterial({color:0x34414a,metalness:.55,roughness:.48});
 function addBench(x,z,rotation=0){const bench=new THREE.Group(),seat=new THREE.Mesh(new THREE.BoxGeometry(2.2,.16,.55),woodMat),back=new THREE.Mesh(new THREE.BoxGeometry(2.2,.72,.13),woodMat);seat.position.y=.62;back.position.set(0,1,.25);bench.add(seat,back);for(const legX of[-.82,.82]){const leg=new THREE.Mesh(new THREE.BoxGeometry(.12,.62,.42),benchMetal);leg.position.set(legX,.32,0);bench.add(leg)}bench.position.set(x,.45,z);bench.rotation.y=rotation;bench.traverse(o=>{if(o.isMesh)o.castShadow=true});S.add(bench)}
 addBench(-57,-50,Math.PI/2);addBench(-43,-50,-Math.PI/2);addBench(-50,-57,0);
 // Public parking lot with marked bays and a central driving aisle.
 const lotSurface=new THREE.Mesh(new THREE.BoxGeometry(36,.2,36),new THREE.MeshStandardMaterial({color:0x555b60,roughness:.95}));lotSurface.position.set(50,.34,-50);lotSurface.receiveShadow=true;S.add(lotSurface);
 const stallMat=new THREE.MeshBasicMaterial({color:0xe9e9df});
 for(const zc of[-59,-41]){for(const x of[35.5,39.5,43.5,47.5,52.5,56.5,60.5,64.5]){const line=new THREE.Mesh(new THREE.BoxGeometry(.1,.025,7),stallMat);line.position.set(x,.46,zc);S.add(line)}for(const z of[zc-3.5,zc+3.5]){const edge=new THREE.Mesh(new THREE.BoxGeometry(29,.025,.1),stallMat);edge.position.set(50,.46,z);S.add(edge)}}
 function parkedCar(x,z){PARKED_CAR_SPOTS.push([x,z]);BX.push({x,z,w:1.15,d:2.35})}
 parkedCar(38,-59);parkedCar(58.5,-41);parkedCar(62.5,-59);
 // Moderne Straßenleuchten stehen außerhalb der Fahrbahn an Kreuzungen.
 const lampMat=new THREE.MeshStandardMaterial({color:0x34414a,metalness:.65,roughness:.36}),bulbMat=new THREE.MeshBasicMaterial({color:0xffe6b3});
 for(const x of [-100,0,100])for(const z of [-100,0,100])for(const side of [-1,1]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.12,5.4,8),lampMat);pole.position.set(x+side*7,2.7,z+side*6);pole.castShadow=true;S.add(pole);const arm=new THREE.Mesh(new THREE.BoxGeometry(.9,.08,.08),lampMat);arm.position.set(x+side*7-side*.4,5.32,z+side*6);S.add(arm);const bulb=new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),bulbMat);bulb.position.set(x+side*7-side*.8,5.25,z+side*6);S.add(bulb)}
 // stop signs + lines on the side streets that meet the main road (z = 0)
 const sc=document.createElement('canvas');sc.width=sc.height=128;const x=sc.getContext('2d');x.fillStyle='#c8102e';x.strokeStyle='#fff';x.lineWidth=7;x.beginPath();for(let i=0;i<8;i++){const a=Math.PI/8+i*Math.PI/4;x.lineTo(64+58*Math.cos(a),64+58*Math.sin(a))}x.closePath();x.fill();x.stroke();x.fillStyle='#fff';x.font='bold 31px Arial';x.textAlign='center';x.fillText('HALT',64,76);
 const sm=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sc),side:THREE.DoubleSide}),pole=new THREE.MeshLambertMaterial({color:0x888888}),ln=new THREE.MeshBasicMaterial({color:0xf0f0f0});
 for(const jx of [-100,0,100])for(const dir of [-1,1]){const g=new THREE.Group();g.position.set(jx+dir*5.5,0,dir*8);const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,2.4),pole);p.position.y=1.2;const f=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),sm);f.position.y=2.5;g.add(p,f);S.add(g);
  const l=new THREE.Mesh(new THREE.PlaneGeometry(4.5,.4),ln);l.rotation.x=-Math.PI/2;l.position.set(jx+dir*2.25,.05,dir*6);S.add(l)}})();
// Expand the road network beyond the original city center.
(function(){
  const roadTexture=document.createElement('canvas');roadTexture.width=128;roadTexture.height=64;
  const ctx=roadTexture.getContext('2d');ctx.fillStyle='#34383d';ctx.fillRect(0,0,128,64);ctx.fillStyle='#e8e8e0';
  ctx.fillRect(0,30,128,4);ctx.fillRect(0,2,128,2);ctx.fillRect(0,60,128,2);
  const texture=new THREE.CanvasTexture(roadTexture);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(60,1);texture.anisotropy=4;texture.encoding=THREE.sRGBEncoding;
  const roadMaterial=new THREE.MeshLambertMaterial({map:texture});
  for(const z of[-200,200]){const road=new THREE.Mesh(new THREE.PlaneGeometry(1200,9),roadMaterial);road.rotation.x=-Math.PI/2;road.position.set(0,.025,z);road.receiveShadow=true;S.add(road)}
  for(const x of[-200,200]){const road=new THREE.Mesh(new THREE.PlaneGeometry(9,1200),roadMaterial);road.rotation.x=-Math.PI/2;road.position.set(x,.025,0);road.receiveShadow=true;S.add(road)}
  const curbMaterial=new THREE.MeshStandardMaterial({color:0xd0ccc1,roughness:1});
  for(const bx of[-200,200])for(const bz of[-200,200]){
   const district=new THREE.Mesh(new THREE.BoxGeometry(86,.18,86),new THREE.MeshStandardMaterial({color:0x777d7c,roughness:.95}));
   district.position.set(bx,.12,bz);district.receiveShadow=true;S.add(district);
  }
})();

// Place every downloadable GLB asset in a scene role that fits the city.
const ASSET_LAYOUT={
  buildings:[
   ['quaternius_cc0-big-building-745.glb',-224,-224,18,0],
   ['quaternius_cc0-building-747 (1).glb',-176,-224,16,.9],
   ['quaternius_cc0-building-747.glb',-224,-176,16,1.8],
   ['quaternius_cc0-large-building-743.glb',176,-224,24,.2],
   ['quaternius_cc0-small-building-742.glb',224,-176,13,1.5],
   ['quaternius_cc0-small-building-744.glb',176,224,13,.5],
   ['quaternius_cc0-small-building-746.glb',224,176,13,2.4]
  ],
  characters:[
   ['dezyne_3d-happy-man-308.glb',-42,-126,1.8,.1],
   ['promptplay-male-1717.glb',42,-126,1.8,-.2],
   ['quaternius_cc0-female-character-1348.glb',-102,-8,1.8,.8],
   ['quaternius_cc0-female-character-1349.glb',-98,8,1.8,-.8],
   ['quaternius_cc0-female-character-1350.glb',102,-8,1.8,2.1],
   ['quaternius_cc0-female-character-1351.glb',98,8,1.8,-2.1],
   ['quaternius_cc0-male-character-1352.glb',-126,-94,1.8,1.2],
   ['quaternius_cc0-male-character-1353.glb',126,94,1.8,-1.2],
   ['quaternius_cc0-male-character-1354.glb',-92,126,1.8,.4],
   ['quaternius_cc0-male-character-1355.glb',92,-126,1.8,2.8]
  ],
  nature:[
   ['araxhs-low-poly-6022.glb',-190,-190,5,.3],
   ['blendertimer-pine-tree-6099.glb',190,-190,5,1.1],
   ['quaternius_cc0-bush-755.glb',-70,-64,2,.2],
   ['quaternius_cc0-bush-756.glb',70,64,2,.8],
   ['quaternius_cc0-common-tree-835.glb',-190,190,5,1.7],
   ['quaternius_cc0-common-tree-836.glb',190,190,5,-.7],
   ['quaternius_cc0-common-tree-838.glb',0,-190,5,2.2]
  ],
  props:[
   ['32809140-playground-2280.glb',-50,-50,8,0],
   ['febrianes86-soccer-5250.glb',50,50,3,.2],
   ['febrianes86-world-5195.glb',-190,0,2,.5],
   ['jerryblessed-bank-5025.glb',190,0,5,Math.PI],
   ['manseok_kim-chair-2119.glb',-57,-50,1.5,.8],
   ['plaggy_cc0-bicycle-stand-477.glb',38,-50,2,Math.PI/2],
   ['poc4d-rubbish-bin-3409.glb',-43,-52,1.2,.3]
  ],
  street:[
   ['quaternius_cc0-no-parking-sign-1338.glb',-8,-92,2.8,.3],
   ['quaternius_cc0-stop-sign-1339.glb',8,-92,2.8,Math.PI],
   ['quaternius_cc0-streetlight-1393.glb',-194,-194,5,.2],
   ['quaternius_cc0-streetlight-1395.glb',194,194,5,Math.PI],
   ['quaternius_cc0-traffic-light-1428.glb',-108,-108,4,.5],
   ['quaternius_cc0-traffic-light-1429.glb',108,108,4,2.5],
   ['quaternius_cc0-traffic-sign-1431.glb',190,-208,3,Math.PI/2],
   ['ribhavagrawal-bus-stop-6566.glb',-190,-208,4,0]
  ],
  vehicles:[
   ['arunangshubanerjee-police-car-2064.glb',-12,-100,4.1,.2],
   ['ergoninane-fast-71.glb',38,-100,4.1,Math.PI],
   ['ergoninane-fast-72.glb',58,-100,4.1,.4],
   ['ergoninane-fast-74.glb',78,-100,4.1,-.4],
   ['gustavorezende-bicycle-3984.glb',-12,-40,1.8,.9],
   ['quaternius_cc0-bicycle-697.glb',12,-40,1.8,-.9],
   ['quaternius_cc0-bus-754.glb',-194,-204,8,Math.PI/2],
   ['quaternius_cc0-normal-car-1190.glb',194,-204,4.1,-Math.PI/2],
   ['quaternius_cc0-school-bus-1323.glb',194,204,8,0],
   ['quaternius_cc0-sports-car-1370.glb',-194,204,4.1,Math.PI],
   ['quaternius_cc0-taxi-1413.glb',204,-194,4.1,Math.PI/2],
   ['sputnikjfkennedy-car-4473.glb',-204,194,4.1,-Math.PI/2],
   ['waqas-hader-110-ambulance-5477.glb',204,194,4.8,Math.PI],
   ['wings_of_freedom-car-2721.glb',-204,-194,4.1,0]
  ]
};
function placeGLB(directory,file,x,z,targetSize,rotation=0){
  MODEL_LOADER.load(`models/${directory}/${encodeURIComponent(file)}`,gltf=>{
   const model=gltf.scene;model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
   if(!size.x||!size.y||!size.z)return;
   const scale=directory==='characters'?targetSize/Math.max(size.y,.001):targetSize/Math.max(size.x,size.z,.001);
   model.position.set(-center.x,-bounds.min.y,-center.z);
   const wrapper=new THREE.Group();wrapper.add(model);wrapper.scale.setScalar(scale);wrapper.rotation.y=rotation;wrapper.position.set(x,.02,z);
   model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;if(object.material)object.material.needsUpdate=true}});
   S.add(wrapper);
   if(directory==='vehicles'||directory==='buildings')BX.push({x,z,w:directory==='vehicles'?1.8:targetSize*.45,d:directory==='vehicles'?2.2:targetSize*.45});
  },undefined,error=>console.error(`Modell ${directory}/${file} konnte nicht geladen werden:`,error));
}
for(const directory of Object.keys(ASSET_LAYOUT)){
  for(const [file,x,z,targetSize,rotation] of ASSET_LAYOUT[directory])placeGLB(directory,file,x,z,targetSize,rotation);
}
const parkSurface=new THREE.Mesh(new THREE.PlaneGeometry(4.4,8),new THREE.MeshLambertMaterial({color:0x555b60}));
parkSurface.rotation.x=-Math.PI/2;parkSurface.position.set(8,.035,-130);S.add(parkSurface);
const parkLineMaterial=new THREE.MeshBasicMaterial({color:0xf0f0e8});
for(const [x,z,w,d] of [[6,-130,.12,7],[10,-130,.12,7],[8,-133.5,4,.12],[8,-126.5,4,.12]]){
 const line=new THREE.Mesh(new THREE.PlaneGeometry(w,d),parkLineMaterial);line.rotation.x=-Math.PI/2;line.position.set(x,.055,z);S.add(line)
}
// ---------- car ----------
const carG=new THREE.Group(),fallbackCar=new THREE.Group(),carModel=new THREE.Group();carG.add(fallbackCar,carModel);
const bm=(w,h,d,c,x,y,z,e,parent=carG)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c,emissive:e||0,metalness:.28,roughness:.36}));m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m};
bm(1.8,.5,4.1,0xdfe3e8,0,.55,0,0,fallbackCar);bm(1.7,.1,1.3,0xdfe3e8,0,.85,1.2,0,fallbackCar);bm(1.8,.12,.3,0x222222,0,.38,2.1,0,fallbackCar);bm(1.8,.12,.3,0x222222,0,.38,-2.1,0,fallbackCar);bm(.12,.1,.25,0x222222,1.0,1.0,.75,0,fallbackCar);bm(.12,.1,.25,0x222222,-1.0,1.0,.75,0,fallbackCar);
const cg=new THREE.CylinderGeometry(.62,.85,.5,4);cg.rotateY(Math.PI/4);const cabin=new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:0x1b2733,roughness:.15,metalness:.7}));cabin.scale.set(1.35,1,1.7);cabin.position.set(0,1.1,-.25);cabin.castShadow=true;fallbackCar.add(cabin);
const inter=new THREE.Group();[[0,.95,.95,1.7,.3,.6],[0,1.5,.6,1.7,.06,.6]].forEach(a=>{const m=new THREE.Mesh(new THREE.BoxGeometry(a[3],a[4],a[5]),new THREE.MeshLambertMaterial({color:0x15181c}));m.position.set(a[0],a[1],a[2]);inter.add(m)});carG.add(inter);
for(const[x,z]of[[-.9,1.3],[.9,1.3],[-.9,-1.3],[.9,-1.3]]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.22,14),new THREE.MeshLambertMaterial({color:0x111111}));w.rotation.z=Math.PI/2;w.position.set(x,.32,z);fallbackCar.add(w)}
let carModelLoaded=false,parkedCarAsset=null;
function addParkedCarModel(x,z){if(!parkedCarAsset)return;const group=new THREE.Group(),model=parkedCarAsset.clone(true);group.add(model);group.position.set(x,0,z);group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});S.add(group)}
MODEL_LOADER.load('models/vehicles/ergoninane-fast-71.glb',gltf=>{
 const model=gltf.scene;model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
 model.position.set(-center.x,-bounds.min.y,-center.z);model.scale.setScalar(3.8/size.z);
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material)o.material.needsUpdate=true}});
 carModel.add(model);parkedCarAsset=model;carModelLoaded=true;fallbackCar.visible=false;PARKED_CAR_SPOTS.forEach(([x,z])=>addParkedCarModel(x,z));
},undefined,error=>{console.error('Fahrzeugmodell konnte nicht geladen werden:',error)});
const hl=[bm(.4,.15,.05,0xffffff,.6,.7,2.02),bm(.4,.15,.05,0xffffff,-.6,.7,2.02)],tl=[bm(.4,.12,.05,0x660000,.6,.7,-2.02),bm(.4,.12,.05,0x660000,-.6,.7,-2.02)];
const indM={l:[bm(.15,.12,.06,0x553300,.88,.7,2.02),bm(.15,.12,.06,0x553300,.88,.7,-2.02)],r:[bm(.15,.12,.06,0x553300,-.88,.7,2.02),bm(.15,.12,.06,0x553300,-.88,.7,-2.02)]};
const swg=new THREE.Group();swg.position.set(.4,.95,.75);const swp=new THREE.Group();swp.rotation.x=-.5;swp.add(swg);swg.add(new THREE.Mesh(new THREE.TorusGeometry(.18,.025,8,20),new THREE.MeshLambertMaterial({color:0x111111})));
const bar=new THREE.Mesh(new THREE.BoxGeometry(.34,.03,.03),new THREE.MeshLambertMaterial({color:0x111111}));swg.add(bar);carG.add(swp);
const spot=new THREE.SpotLight(0xfff2cc,0,60,.5,.4);spot.position.set(0,.8,2);spot.target.position.set(0,0,20);carG.add(spot,spot.target);S.add(carG);
// ---------- state ----------
const RULES=()=>({urban:CFG.urban,res:CFG.res});
const car={x:-2.25,z:-130,h:0,v:0,steer:0,rpm:0,gear:0,on:false,hand:1,ind:0,haz:0,lights:0,thr:0,brk:0,clu:0};
let G=null,AC,osc,gn,CAL=null,LEARN=null;const PB={},PL={},K={};
const kmh=()=>Math.abs(car.v)*3.6,d=k=>G[k]-G.m[k],parkedInBay=()=>Math.abs(car.x-8)<1.1&&Math.abs(car.z+130)<1.1&&kmh()<.5&&Math.abs(wr(car.h))<.25&&!!car.hand;
const LESSONS=[
 {n:'Fahrzeug kennenlernen',summary:'Cockpit, Kupplung, Schalten, Anfahren und Anhalten.',icon:'⚙',topic:'Mach dich mit deinem Fahrzeug vertraut',description:'Stelle Sitz und Spiegel vor der Fahrt ein. Lerne Lenkrad, Gas, Bremse, Kupplung, Gangwahl und Handbremse kennen. Starte erst, wenn du sicher sitzt und deine Umgebung kontrolliert hast.',example:'Du sitzt am Fahrersitz und möchtest am Straßenrand losfahren. Prüfe zuerst Sitz, Spiegel und den Bereich rund um das Auto. Bei einem Schaltwagen trittst du zum Starten die Kupplung und wählst zum Anfahren den passenden Gang.',rules:'Vor dem Losfahren: Fahrzeug sichern, Sitz und Spiegel einstellen, anschnallen und Umgebung beobachten. Anfahren nur, wenn niemand gefährdet oder behindert wird. Die Handbremse erst lösen, wenn du losfahren kannst.',s:[
  [()=>CFG.trans=='auto'?'Starte den Motor mit Enter.':'Tritt die Kupplung (Shift) und starte den Motor mit Enter.',()=>car.on],
  [()=>CFG.trans=='auto'?'Wähle mit E die Fahrstufe D.':'Tritt die Kupplung (Shift) und lege mit E den ersten Gang ein.',()=>car.gear>=1],
  [()=>'Löse die Handbremse mit der Leertaste.',()=>!car.hand],
  [()=>CFG.trans=='auto'?'Fahre vorsichtig an und erreiche 20 km/h.':'Lass die Kupplung langsam kommen, gib vorsichtig Gas und erreiche 20 km/h.',()=>kmh()>=20],
  [()=>'Bremse mit S bis zum Stillstand.',()=>kmh()<.4],
  [()=>'Lenke kontrolliert nach links und rechts.',()=>d('yaw')>1.2],
  [()=>'Halte an und sichere das Fahrzeug mit der Handbremse.',()=>kmh()<.4&&car.hand]]},
 {n:'Verkehrszeichen & Regeln',summary:'Tempolimits, Rechtsfahrgebot und Vorrang verstehen.',icon:'⛔',topic:'Zeichen erkennen und richtig handeln',description:'Verkehrszeichen und Bodenmarkierungen geben verbindliche Anweisungen. Passe deine Geschwindigkeit an Beschränkungen, Sicht und Straßenverhältnisse an. In Österreich gilt grundsätzlich Rechtsverkehr; auf Straßen ohne abweichende Regelung ist rechts zu fahren.',example:'Du fährst im Ortsgebiet und siehst eine Geschwindigkeitsbeschränkung. Ab dem Zeichen gilt der angegebene Höchstwert, bis eine Aufhebung oder eine andere Regelung folgt. Ohne Vorrangzeichen gilt an ungeregelten Kreuzungen grundsätzlich „rechts vor links“.',rules:'Im Ortsgebiet gilt grundsätzlich 50 km/h, sofern nichts anderes kundgemacht ist. Verkehrszeichen gehen allgemeinen Regeln vor. Rechtsfahrgebot beachten und an ungeregelten Kreuzungen den Vorrang von rechts berücksichtigen.',s:[
  [()=>'Fahre aufmerksam auf der rechten Fahrbahnseite und beachte die erlaubte Geschwindigkeit.',()=>d('dist')>100],
  [()=>'Halte bei der Stopptafel vollständig an der Haltelinie an.',()=>d('stops')>=1],
  [()=>'Setze die Fahrt vorsichtig fort und bleibe auf der Fahrbahn.',()=>d('dist')>145]]},
 {n:'Kreuzungen & Abbiegen',summary:'Blinken, Vorrang, Rechts-vor-links und Stopptafel.',icon:'↱',topic:'Kreuzungen vorausschauend befahren',description:'Reduziere rechtzeitig die Geschwindigkeit, beobachte den Querverkehr und ordne dich passend ein. Kündige Richtungsänderungen rechtzeitig mit dem Blinker an. Ein Blinksignal gibt dir keinen Vorrang.',example:'An einer ungeregelten Kreuzung kommt von rechts ein Fahrzeug. Du lässt es zuerst fahren. Bei einer Stopptafel hältst du vollständig an der Haltelinie und fährst erst weiter, wenn die Kreuzung frei ist.',rules:'Rechts vor links gilt, wenn Verkehrszeichen oder eine andere Vorrangregel nichts anderes festlegen. Bei „Halt“ ist vollständig anzuhalten. Vor jedem Abbiegen rechtzeitig blinken und auf Fußgänger sowie Radfahrende achten.',s:[
  [()=>'Fahre zur Stopptafel und halte vollständig an der Haltelinie.',()=>d('stops')>=1],
  [()=>'Biege an einer Kreuzung rechts ab. Blinke vorher mit X.',()=>d('tr')>=1],
  [()=>'Biege an einer Kreuzung links ab. Blinke vorher mit Z.',()=>d('tl')>=1]]},
 {n:'Stadtverkehr',summary:'Schutzwege, Ampeln, Kreisverkehr und enge Straßen.',icon:'🚦',topic:'Ruhig und aufmerksam durch die Stadt',description:'Im Ortsgebiet teilen sich viele Verkehrsteilnehmende den begrenzten Raum. Fahre vorausschauend, halte Schutzwege frei und rechne mit plötzlich auftauchenden Personen. Im Kreisverkehr beachtest du die Beschilderung und blinkst beim Ausfahren.',example:'Vor einem Schutzweg nähert sich eine Person, die erkennbar queren möchte. Reduziere die Geschwindigkeit und halte nötigenfalls an, damit sie sicher queren kann. Bei stockendem Verkehr fährst du nicht auf den Schutzweg oder in eine Kreuzung.',rules:'An geregelten Kreuzungen sind Ampeln und Zeichen zu beachten. Bei Grün darfst du nur einfahren, wenn du die Kreuzung auch wieder verlassen kannst. Im Kreisverkehr haben Fahrzeuge im Kreis Vorrang, wenn dies durch die Vorrangzeichen geregelt ist; beim Ausfahren blinken.',s:[
  [()=>'Fahre im Ortsgebiet ruhig und achte auf den jeweils geltenden Tempowert.',()=>d('dist')>100],
  [()=>'Fahre an einer Kreuzung nach rechts und kündige den Richtungswechsel rechtzeitig an.',()=>d('tr')>=1],
  [()=>'Fahre weiter und biege an einer Kreuzung nach links ab – mit Blinker.',()=>d('tl')>=1],
  [()=>'Halte an der nächsten Stopptafel vollständig an und fahre erst weiter, wenn es sicher ist.',()=>d('stops')>=1]]},
 {n:'Überland & Autobahn',summary:'Sicherheitsabstand, Überholen und höhere Tempolimits.',icon:'↗',topic:'Außerhalb des Ortsgebiets sicher fahren',description:'Auf Freilandstraßen und Autobahnen sind höhere Geschwindigkeiten und größere Sicherheitsabstände wichtig. Überhole nur, wenn die Strecke ausreichend übersichtlich und frei ist. Beim Auffahren auf die Autobahn passt du deine Geschwindigkeit am Beschleunigungsstreifen an und ordnest dich ohne Gefährdung ein.',example:'Auf einer Freilandstraße folgt ein unübersichtlicher Kurvenbereich. Auch wenn du langsamere Fahrzeuge vor dir hast, überholst du dort nicht. Auf Autobahnen gilt grundsätzlich höchstens 130 km/h, sofern keine niedrigere Beschränkung oder andere Regelung angezeigt ist.',rules:'Auf Freilandstraßen gilt grundsätzlich 100 km/h, auf Autobahnen grundsätzlich 130 km/h; Verkehrszeichen, Fahrzeugart, Fahrbedingungen und Sonderregelungen können niedrigere Werte vorgeben. Ausreichenden Abstand halten. Rechts überholen ist grundsätzlich verboten; Ausnahmen sind eng geregelt.',s:[
  [()=>'Fahre eine längere Strecke kontrolliert und halte die Geschwindigkeit dem Tempolimit angepasst.',()=>d('dist')>220],
  [()=>'Nähere dich einer Kreuzung mit reduzierter Geschwindigkeit und halte an der Stopptafel.',()=>d('stops')>=1],
  [()=>'Setze die Fahrt vorausschauend fort und kündige eine Richtungsänderung mit dem Blinker an.',()=>d('tr')>=1]]},
 {n:'Praktische Fahrprüfung',summary:'Selbstständig fahren, sicher entscheiden und sauber einparken.',icon:'✓',topic:'Fahre selbstständig und mit Überblick',description:'Bei einer praktischen Prüfung sollst du das Fahrzeug sicher bedienen und Verkehrssituationen selbstständig beurteilen. Beobachte regelmäßig, halte die Verkehrsregeln ein und führe Fahrmanöver ruhig aus. Die Fahrlehrerin oder der Fahrlehrer hilft nicht Schritt für Schritt.',example:'Du erhältst den Auftrag, an der nächsten geeigneten Stelle links abzubiegen. Du suchst selbstständig eine sichere Möglichkeit, prüfst Spiegel und Gegenverkehr, blinkst rechtzeitig und biegst erst ab, wenn niemand gefährdet wird.',rules:'Sicherheitsbeobachtung, Vorrang, Geschwindigkeit und Fahrzeugbedienung zählen während der gesamten Fahrt. Bei einem Fehler ruhig bleiben, die Situation absichern und korrekt weiterfahren. Einparken nur an einer erlaubten und geeigneten Stelle.',s:[
  [()=>'Fahre die Prüfungsroute selbstständig: Beachte Tempolimits und Vorrang, biege mit Blinker einmal rechts und links ab, halte an einer Stopptafel an und parke nach mindestens 180 m in der markierten Parklücke.',()=>G.dist>180&&G.stops>=1&&G.tr>=1&&G.tl>=1&&parkedInBay()]]}
];
const QUESTIONS=[
 [
  {q:'Was stellst du vor dem Losfahren zuerst passend ein?',a:['Sitz und Spiegel','Nur das Radio','Die Scheibenwischer immer auf schnell','Den Motor auf Höchstdrehzahl'],c:0,e:'Sitz und Spiegel müssen vor dem Losfahren so eingestellt sein, dass du sicher bedienen und beobachten kannst.'},
  {q:'Welche Pedale verwendest du bei einem Schaltwagen zum Anfahren?',a:['Bremse und Kupplung','Nur die Kupplung','Gas und Kupplung, mit kontrolliertem Lösen','Nur das Gas'],c:2,e:'Beim Anfahren werden Gas und Kupplung koordiniert; die Kupplung wird kontrolliert gelöst.'},
  {q:'Wann löst du die Handbremse?',a:['Bevor du den Motor startest','Wenn du sicher losfahren kannst','Während du das Fahrzeug verlässt','Nur während der Fahrt'],c:1,e:'Die Feststellbremse bleibt angezogen, bis das Fahrzeug zum Anfahren bereit ist.'},
  {q:'Was ist vor dem Starten eines Schaltwagens eine sichere Vorbereitung?',a:['Gang eingelegt lassen und Kupplung loslassen','Kupplung treten und kontrollieren, dass das Fahrzeug gesichert ist','Gas voll durchtreten','Handbremse lösen'],c:1,e:'Mit getretener Kupplung und gesichertem Fahrzeug lässt sich ein unbeabsichtigtes Anrollen vermeiden.'},
  {q:'Was machst du beim Anhalten?',a:['Vorausschauend bremsen und das Fahrzeug kontrolliert zum Stillstand bringen','Den Motor sofort ausschalten','In jeder Situation abrupt bremsen','Während des Bremsens aussteigen'],c:0,e:'Vorausschauendes, kontrolliertes Bremsen hilft, sicher und ohne unnötige Gefährdung anzuhalten.'}
 ],
 [
  {q:'Was bedeutet die Stopptafel „Halt“?',a:['Nur abbremsen, wenn Querverkehr kommt','Vollständig anhalten und Vorrang beachten','Vorrang vor allen anderen','Nur nachts anhalten'],c:1,e:'Bei „Halt“ ist an der Haltelinie oder – falls diese fehlt – an der maßgeblichen Stelle vollständig anzuhalten.'},
  {q:'Welche allgemeine Höchstgeschwindigkeit gilt grundsätzlich im Ortsgebiet, wenn nichts anderes kundgemacht ist?',a:['30 km/h','50 km/h','80 km/h','100 km/h'],c:1,e:'Im Ortsgebiet gilt grundsätzlich 50 km/h, sofern keine andere Beschränkung gilt.'},
  {q:'Was gilt an einer ungeregelten Kreuzung grundsätzlich?',a:['Links vor rechts','Das größere Fahrzeug fährt zuerst','Rechts vor links','Wer schneller fährt, hat Vorrang'],c:2,e:'An ungeregelten Kreuzungen gilt grundsätzlich der Vorrang von rechts, sofern keine Ausnahme greift.'},
  {q:'Was gilt, wenn ein Verkehrszeichen eine niedrigere Geschwindigkeit als die allgemeine Regel zeigt?',a:['Das Verkehrszeichen ist zu beachten','Es gilt immer die allgemeine Höchstgeschwindigkeit','Das Zeichen gilt nur für Lkw','Das Zeichen gilt nur bei Regen'],c:0,e:'Eine kundgemachte Geschwindigkeitsbeschränkung ist zu beachten.'},
  {q:'Auf welcher Seite fährst du in Österreich grundsätzlich?',a:['Auf der linken Seite','Auf der rechten Seite','Auf der Seite mit weniger Verkehr','Immer in der Mitte'],c:1,e:'In Österreich gilt Rechtsverkehr; grundsätzlich ist möglichst weit rechts zu fahren.'}
 ],
 [
  {q:'Wer hat an einer ungeregelten Kreuzung grundsätzlich Vorrang?',a:['Das von rechts kommende Fahrzeug','Das von links kommende Fahrzeug','Das schnellere Fahrzeug','Das größere Fahrzeug'],c:0,e:'Ohne abweichende Regelung gilt grundsätzlich „rechts vor links“.'},
  {q:'Was bedeutet das Verkehrszeichen „Halt“?',a:['Langsam weiterfahren','Vollständig anhalten und Vorrang beachten','Nur hupen','Nur anhalten, wenn ein Fahrzeug sichtbar ist'],c:1,e:'Die Stopptafel verlangt einen vollständigen Halt, auch wenn gerade kein Querverkehr zu sehen ist.'},
  {q:'Wann sollst du vor dem Abbiegen blinken?',a:['Erst während des Abbiegens','Rechtzeitig vor der Richtungsänderung','Nur wenn andere hupen','Nach dem Abbiegen'],c:1,e:'Das Blinkzeichen muss rechtzeitig gesetzt werden, damit andere die Absicht erkennen.'},
  {q:'Was bedeutet ein gesetzter Blinker?',a:['Du hast automatisch Vorrang','Du darfst sofort abbiegen','Du kündigst die Absicht an und musst weiterhin Vorrang beachten','Andere müssen immer anhalten'],c:2,e:'Blinken kündigt eine Richtungsänderung an, begründet aber keinen Vorrang.'},
  {q:'Worauf achtest du beim Abbiegen besonders?',a:['Nur auf den Gegenverkehr','Auf querende Fußgänger und Radfahrende sowie den übrigen Verkehr','Nur auf die Ampel hinter dir','Nur auf das eigene Tempo'],c:1,e:'Beim Abbiegen muss der Verkehr in der neuen Fahrtrichtung, insbesondere querende Personen, beachtet werden.'}
 ],
 [
  {q:'Was tust du, wenn eine Person erkennbar einen Schutzweg queren möchte?',a:['Beschleunigen, um zuerst durchzufahren','Geschwindigkeit reduzieren und nötigenfalls anhalten','Hupen und weiterfahren','Auf dem Schutzweg anhalten'],c:1,e:'Nähere dich so, dass die Person den Schutzweg sicher benützen kann; halte nötigenfalls an.'},
  {q:'Wann darfst du bei Grün in eine Kreuzung einfahren?',a:['Immer, auch wenn du darin stecken bleibst','Nur, wenn du die Kreuzung voraussichtlich wieder verlassen kannst','Nur wenn du links abbiegst','Nie bei starkem Verkehr'],c:1,e:'Bei stockendem Verkehr darfst du eine Kreuzung nicht blockieren.'},
  {q:'Was ist beim Ausfahren aus einem Kreisverkehr zu tun?',a:['Rechtzeitig blinken','Warnblinker einschalten','Nie blinken','Nur hupen'],c:0,e:'Das Verlassen des Kreisverkehrs wird durch rechtzeitiges Blinken angezeigt.'},
  {q:'Wer hat im Kreisverkehr Vorrang?',a:['Immer die einfahrenden Fahrzeuge','Die Fahrzeuge im Kreis, wenn dies durch Vorrangzeichen geregelt ist','Immer das Fahrzeug von links, unabhängig von Zeichen','Das größte Fahrzeug'],c:1,e:'Die Vorrangregelung wird durch die Verkehrszeichen festgelegt; üblicherweise ist die Einfahrt durch „Vorrang geben“ geregelt.'},
  {q:'Was machst du bei stockendem Verkehr vor einem Schutzweg?',a:['Auf dem Schutzweg warten','Den Schutzweg frei halten','Quer auf dem Gehsteig fahren','Warnblinker einschalten und weiterrollen'],c:1,e:'Schutzwege müssen frei bleiben, damit Fußgängerinnen und Fußgänger sie sicher benützen können.'}
 ],
 [
  {q:'Welche Höchstgeschwindigkeit gilt grundsätzlich auf einer Freilandstraße für Pkw, sofern nichts anderes geregelt ist?',a:['50 km/h','80 km/h','100 km/h','130 km/h'],c:2,e:'Außerhalb des Ortsgebiets gilt auf Freilandstraßen grundsätzlich 100 km/h; Beschränkungen und Bedingungen können abweichen.'},
  {q:'Welche Höchstgeschwindigkeit gilt grundsätzlich auf einer österreichischen Autobahn für Pkw, sofern nichts anderes geregelt ist?',a:['100 km/h','110 km/h','120 km/h','130 km/h'],c:3,e:'Auf Autobahnen gilt grundsätzlich 130 km/h, sofern keine niedrigere Beschränkung oder Sonderregelung gilt.'},
  {q:'Wie wählst du den Sicherheitsabstand?',a:['So knapp wie möglich','So, dass du auch bei plötzlichem Bremsen sicher anhalten kannst','Immer exakt zwei Meter','Nur abhängig von der Fahrzeuglänge'],c:1,e:'Der Abstand muss an Geschwindigkeit, Sicht, Fahrbahn und Verkehr angepasst sein und rechtzeitiges Anhalten ermöglichen.'},
  {q:'Wann darfst du überholen?',a:['Wenn die Strecke übersichtlich und ausreichend frei ist und niemand gefährdet wird','Vor jeder unübersichtlichen Kurve','Immer rechts','Wenn das vorausfahrende Fahrzeug langsam ist, egal ob Gegenverkehr kommt'],c:0,e:'Überholen ist nur zulässig, wenn es gefahrlos und regelkonform möglich ist.'},
  {q:'Wie fädelst du dich auf einer Autobahn ein?',a:['Am Ende des Beschleunigungsstreifens abrupt stehen bleiben','Geschwindigkeit anpassen, Verkehr beobachten und ohne Gefährdung einordnen','Auf den Pannenstreifen ausweichen','Vorrang erzwingen'],c:1,e:'Am Beschleunigungsstreifen wird die Geschwindigkeit angepasst; beim Einordnen darf niemand gefährdet werden.'}
 ],
 [
  {q:'Was wird bei einer praktischen Fahrprüfung besonders erwartet?',a:['Nur eine möglichst hohe Geschwindigkeit','Sicheres, regelkonformes und selbstständiges Fahren','Dass die Prüferin oder der Prüfer jeden Schritt ansagt','Dass du nie anhältst'],c:1,e:'Die Prüfung beurteilt sicheres, selbstständiges Verhalten und die richtige Anwendung der Verkehrsregeln.'},
  {q:'Du hast beim Abbiegen einen Fehler bemerkt. Was ist die beste Reaktion?',a:['Hektisch gegenlenken','Situation sichern, ruhig bleiben und korrekt weiterfahren','Beschleunigen und den Fehler ignorieren','Andere Verkehrsteilnehmende beschuldigen'],c:1,e:'Ruhig bleiben, die Situation absichern und das Fahrzeug kontrolliert weiterführen.'},
  {q:'Was ist vor dem Einparken wichtig?',a:['Nur auf die Parklücke schauen','Verkehr beobachten, Spiegel kontrollieren und nur an erlaubter Stelle parken','Sofort rückwärtsfahren','Den Blinker weglassen'],c:1,e:'Umfeld und Verkehr müssen beobachtet werden; außerdem gelten Park- und Halteverbote.'},
  {q:'Was tust du, bevor du die Fahrspur wechselst?',a:['Blinken und sofort ausscheren','Spiegel und toten Winkel kontrollieren, rechtzeitig blinken und nur sicher wechseln','Nur hupen','Dich auf den Vorrang verlassen'],c:1,e:'Vor einem Spurwechsel sind Beobachtung und rechtzeitige Anzeige erforderlich; der Wechsel darf niemanden gefährden.'},
  {q:'Worauf achtest du während der gesamten Prüfungsfahrt?',a:['Nur auf die Anweisungen der Prüferin oder des Prüfers','Auf Verkehr, Verkehrszeichen, Geschwindigkeit und sichere Fahrzeugbedienung','Nur auf die nächste Kreuzung','Nur auf die Geschwindigkeit'],c:1,e:'Beobachte durchgehend die Verkehrssituation und halte die Regeln sowie eine sichere Fahrzeugbedienung ein.'}
 ]
];
function say(t,k){if(!G)return;$('msg').textContent=t;$('msg').className=k||'';try{if(CFG.voice&&window.speechSynthesis){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='de-AT';u.volume=CFG.vol;speechSynthesis.speak(u)}}catch(e){}}
function mistake(key,text,pts){if(!G||(key in G.cd&&G.cd[key]>G.t-6))return;G.cd[key]=G.t;G.miss.push({key,text,pts});G.score=Math.max(0,G.score-pts);say(`${text} −${pts} Punkte.`, 'bad');tick(true)}
function setStep(){const s=G.L.s[G.step];$('obj').textContent=s?`${G.step+1}/${G.L.s.length} · ${s[0]()}`:'';G.m={dist:G.dist,yaw:G.yaw,stops:G.stops,tl:G.tl,tr:G.tr}}
function start(i){
 const progress=getProgress();
 if(i===-1&&!freeDriveUnlocked(progress)){showMainMenu('Free Drive wird erst nach allen sechs bestandenen Levels freigeschaltet.');return}
 if(i< -1||i>=LESSONS.length||i>=0&&(!levelUnlocked(i,progress)||!progress.theoryPassed[i])){showMainMenu('Schließe zuerst die Theorie und das vorherige Level ab.');return}
 audio();Object.assign(car,{x:-2.25,z:-130,h:0,v:0,steer:0,rpm:0,gear:0,on:false,hand:1,ind:0,haz:0,lights:CFG.night?1:0});
 G={i,L:i>=0?LESSONS[i]:null,step:0,score:100,miss:[],dist:0,yaw:0,tl:0,tr:0,stops:0,t:0,st:{},jn:null,cd:{},sp:0,wl:0,off:0,cam:0,lookYaw:0,lookPitch:0,paused:false,limit:CFG.res,lastBl:0,lastInd:{l:0,r:0},m:null,blink:0};
 ['menu','theory-page','set','end','pz'].forEach(x=>$(x).classList.remove('on'));$('hud').style.display='block';
 G.m={dist:0,yaw:0,stops:0,tl:0,tr:0};if(G.L){setStep();say('Guten Tag. Ich bin heute deine Fahrlehrerin. Folge den Anweisungen und achte auf die Verkehrsregeln.')}else{$('obj').textContent='Freies Fahren · Esc öffnet die Pause.';say('Fahre vorausschauend und halte dich rechts.')}
 applyEnv();cam.position.set(car.x,3,car.z-8)}
function finish(){
 const result=G,ok=result.score>=70;
 stopEngineAudio();
 if(result.i>=0){const progress=getProgress(),i=result.i;progress.bestPracticalScores[i]=Math.max(progress.bestPracticalScores[i],result.score);progress.mistakes[i]=result.miss.map(m=>m.text);if(ok)progress.practicalPassed[i]=true;persistProgress(progress)}
 result.paused=true;
 $('end').classList.add('on');
 const feedback=result.miss.length?`<h3>Fehler &amp; Abzüge</h3><ul class="mistake-list">${result.miss.map(m=>`<li>${m.text} <strong>−${m.pts} Punkte</strong></li>`).join('')}</ul>`:'<p>Keine Fehler. Sehr gut gefahren!</p>';
 const advice={stop:'Halte an jeder Stopptafel vollständig an, prüfe den Querverkehr und beachte den Vorrang.',spd:'Passe dein Tempo frühzeitig an Beschränkung, Sicht und Fahrbahn an.',ind:'Kontrolliere vor dem Abbiegen die Umgebung und blinke rechtzeitig.',lane:'Fahre in Österreich rechts und beachte die Fahrbahnbegrenzungen.',off:'Bleib auf der Fahrbahn und reduziere bei Unsicherheit die Geschwindigkeit.',hit:'Schau voraus, halte Abstand zu Hindernissen und bremse rechtzeitig.',clu:'Tritt beim Schalten die Kupplung vollständig durch und lass sie kontrolliert kommen.',stall:'Lass die Kupplung langsamer kommen und unterstütze das Anfahren mit vorsichtigem Gas.'};
 const suggestions=[...new Set(result.miss.map(m=>advice[m.key]).filter(Boolean))];
 const recommendation=suggestions.length?`<p class="end-advice"><strong>Verbesserungsvorschlag:</strong> ${suggestions.join(' ')}</p>`:'<p class="end-advice">Tipp: Behalte deine vorausschauende Fahrweise auch bei schwierigeren Situationen bei.</p>';
 $('endb').innerHTML=`<p class="eyebrow">${result.L.n.toUpperCase()} · FAHRSTUNDEN-ERGEBNIS</p><h2>${ok?'Fahrstunde bestanden':'Noch nicht bestanden'}</h2><p class="end-score">${result.score}<span> / 100 Punkte</span></p><p>${ok?'Du hast mindestens 70 Punkte erreicht.':'Zum Bestehen sind mindestens 70 Punkte erforderlich.'}</p>${feedback}${recommendation}<div class="button-row">${ok&&result.i<5?'<button class="button button-primary" id="next-level" type="button">Nächstes Level →</button>':''}<button class="button button-quiet" id="retry-drive" type="button">Noch einmal fahren</button><button class="button button-quiet" id="tomenu" type="button">Zur Übersicht</button></div>`;
 $('tomenu').onclick=toMenu;$('retry-drive').onclick=()=>start(result.i);
 if($('next-level'))$('next-level').onclick=()=>{toMenu();openTheory(result.i+1)};
}
function stopEngineAudio(){
 if(car){car.on=false;car.rpm=0;car.thr=0}
 if(AC&&gn){gn.gain.cancelScheduledValues(AC.currentTime);gn.gain.setTargetAtTime(0,AC.currentTime,.03)}
}
function toMenu(){stopEngineAudio();G=null;$('hud').style.display='none';['end','pz','set','theory-page'].forEach(x=>$(x).classList.remove('on'));$('menu').classList.add('on');renderMenu()}
function renderMenu(){
 const progress=getProgress(),completed=progress.practicalPassed.filter(Boolean).length;
 const theoryCompleted=progress.theoryPassed.filter(Boolean).length;
 const percent=Math.round(((theoryCompleted+completed)/12)*100);
 $('progress-percent').textContent=`${percent} %`;$('progress-fill').style.width=`${percent}%`;$('progress-bar').setAttribute('aria-valuenow',percent);
 $('completed-levels').textContent=`${completed} / 6`;
 const nextTheory=LESSONS.findIndex((_,index)=>levelUnlocked(index,progress)&&!progress.theoryPassed[index]);
 const nextPractice=LESSONS.findIndex((_,index)=>levelUnlocked(index,progress)&&progress.theoryPassed[index]&&!progress.practicalPassed[index]);
 $('next-action').textContent=completed===6?'Abgeschlossen':nextTheory>=0?`Level ${nextTheory+1} · Theorie`:nextPractice>=0?`Level ${nextPractice+1} · Praxis`:'Lernpfad';
 $('ll').replaceChildren();
 LESSONS.forEach((lesson,index)=>{
  const unlocked=levelUnlocked(index,progress),theoryDone=progress.theoryPassed[index],practiceDone=progress.practicalPassed[index];
  const card=document.createElement('article');card.className=`lesson-card${unlocked?' is-unlocked':''}`;
  const top=document.createElement('div');top.className='lesson-card-top';
  const number=document.createElement('span');number.className='level-number';number.textContent=`LEVEL ${String(index+1).padStart(2,'0')}`;
  const state=document.createElement('span');state.className=`level-status${practiceDone?' passed':''}`;state.textContent=practiceDone?'Bestanden':unlocked?'Freigeschaltet':'Gesperrt';top.append(number,state);
  const title=document.createElement('h3');title.textContent=lesson.n;
  const desc=document.createElement('p');desc.textContent=lesson.summary;
  const actions=document.createElement('div');actions.className='lesson-actions';
  const theory=document.createElement('button');theory.type='button';theory.className=`button ${theoryDone?'button-quiet':'button-primary'}`;theory.textContent=theoryDone?`Theorie · ${progress.bestTheoryScores[index]} %`:'Theorie starten';theory.disabled=!unlocked;theory.addEventListener('click',()=>openTheory(index));
  const practice=document.createElement('button');practice.type='button';practice.className='button button-quiet';practice.textContent=practiceDone?`Praxis · ${progress.bestPracticalScores[index]} Pkt.`:'Praxis';practice.disabled=!unlocked||!theoryDone;practice.addEventListener('click',()=>start(index));
  actions.append(theory,practice);card.append(top,title,desc,actions);
  if(practiceDone){const score=document.createElement('p');score.className='lesson-score';score.textContent=`Bestes Praxisergebnis: ${progress.bestPracticalScores[index]} / 100 Punkte`;card.append(score)}
  $('ll').append(card)
 });
 const free=freeDriveUnlocked(progress);$('free-drive-button').disabled=!free;$('free-drive-state').textContent=free?'Jetzt frei fahren':'Gesperrt · alle 6 Levels bestehen';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)start(+b.dataset.go)});
let theoryLevel=0,theoryIndex=0,theoryScore=0,theoryAnswered=false,theoryFinished=false,theoryPassedAttempt=false;
function showMainMenu(message=''){G=null;$('hud').style.display='none';['theory-page','set','end','pz'].forEach(id=>$(id).classList.remove('on'));$('menu').classList.add('on');$('main-status').textContent=message;renderMenu()}
function openTheory(index){
 const progress=getProgress();if(!Number.isInteger(index)||index<0||index>=LESSONS.length||!levelUnlocked(index,progress)){showMainMenu('Dieses Level wird nach dem vorherigen bestandenen Praxisteil freigeschaltet.');return}
 theoryLevel=index;const lesson=LESSONS[index];$('menu').classList.remove('on');$('theory-page').classList.add('on');
 $('theory-kicker').textContent=`LEVEL ${index+1} · THEORIE`;$('theory-title').textContent=lesson.n;$('theory-topic').textContent=lesson.topic;$('theory-description').textContent=lesson.description;$('theory-example').textContent=lesson.example;$('theory-rules').textContent=lesson.rules;
 $('theory-visual').innerHTML=index===1||index===2?'<span class="theory-sign">HALT</span>':`<span class="theory-icon">${lesson.icon}</span>`;
 $('theory-learning').hidden=false;$('theory-quiz').hidden=true
}
function startTheoryQuiz(){theoryIndex=0;theoryScore=0;theoryAnswered=false;theoryFinished=false;$('theory-learning').hidden=true;$('theory-quiz').hidden=false;renderTheoryQuestion()}
function renderTheoryQuestion(){
 const question=QUESTIONS[theoryLevel][theoryIndex];theoryAnswered=false;
 $('quiz-progress').textContent=`Frage ${theoryIndex+1} / ${QUESTIONS[theoryLevel].length}`;$('quiz-score').textContent=`${theoryScore} richtig`;$('quiz-fill').style.width=`${theoryIndex/QUESTIONS[theoryLevel].length*100}%`;$('quiz-question').textContent=question.q;$('quiz-feedback').textContent='';$('quiz-feedback').className='status';$('quiz-next').hidden=true;
 const answers=$('quiz-answers');answers.replaceChildren();
 question.a.forEach((answer,index)=>{const button=document.createElement('button');button.type='button';button.className='answer-button';button.textContent=answer;button.addEventListener('click',()=>answerTheory(index));answers.append(button)})
}
function answerTheory(index){
 if(theoryAnswered)return;theoryAnswered=true;const question=QUESTIONS[theoryLevel][theoryIndex],buttons=[...$('quiz-answers').children];buttons.forEach(button=>button.disabled=true);
 const correct=index===question.c;if(correct){theoryScore++;buttons[index].classList.add('correct')}else{buttons[index].classList.add('wrong');buttons[question.c].classList.add('correct')}
 $('quiz-score').textContent=`${theoryScore} richtig`;$('quiz-feedback').textContent=`${correct?'Richtig.':'Leider nicht richtig.'} ${question.e}`;$('quiz-feedback').className=`status ${correct?'ok':'bad'}`;$('quiz-fill').style.width=`${(theoryIndex+1)/QUESTIONS[theoryLevel].length*100}%`;
 $('quiz-next').textContent=theoryIndex===QUESTIONS[theoryLevel].length-1?'Ergebnis anzeigen':'Nächste Frage';$('quiz-next').hidden=false
}
function finishTheory(){
 const progress=getProgress(),passed=theoryScore/QUESTIONS[theoryLevel].length>=.8;
 theoryFinished=true;theoryPassedAttempt=passed;
 progress.bestTheoryScores[theoryLevel]=Math.max(progress.bestTheoryScores[theoryLevel],Math.round(theoryScore/QUESTIONS[theoryLevel].length*100));if(passed)progress.theoryPassed[theoryLevel]=true;persistProgress(progress);
 $('quiz-progress').textContent='Prüfung abgeschlossen';$('quiz-fill').style.width='100%';$('quiz-question').textContent=passed?'Theorie bestanden!':'Noch nicht bestanden';$('quiz-answers').replaceChildren();$('quiz-feedback').textContent=passed?`${theoryScore} von 5 richtig. Die Praxis ist jetzt freigeschaltet.`:`${theoryScore} von 5 richtig. Du brauchst mindestens 4 richtige Antworten (80 %). Lies die Erklärung noch einmal und versuche es erneut.`;$('quiz-feedback').className=`status ${passed?'ok':'bad'}`;
 $('quiz-next').textContent=passed?'Praxis starten':'Prüfung wiederholen';$('quiz-next').hidden=false;
 renderMenu()
}
$('start-quiz').addEventListener('click',startTheoryQuiz);
function handleQuizNext(){
 if(theoryFinished){
  if(theoryPassedAttempt){
   const level=theoryLevel;
   const progress=getProgress();
   if(!progress.theoryPassed[level]){
    $('quiz-feedback').textContent='Der Praxisfreischaltstand konnte nicht gespeichert werden. Bitte Prüfung erneut absolvieren.';
    return;
   }
   $('theory-page').classList.remove('on');
   $('menu').classList.remove('on');
   start(level);
  }else{
   startTheoryQuiz();
  }
  return;
 }
 if(!theoryAnswered)return;
 if(theoryIndex===QUESTIONS[theoryLevel].length-1){finishTheory();return}
 theoryIndex++;
 renderTheoryQuestion();
}
$('quiz-next').onclick=handleQuizNext;
document.querySelectorAll('[data-menu]').forEach(button=>button.addEventListener('click',()=>showMainMenu()));
$('free-drive-button').addEventListener('click',()=>start(-1));
// ---------- environment ----------
function applyEnv(){const n=CFG.night;SKY.uniforms.a.value.set(n?0x10142a:0xffd6a0);SKY.uniforms.b.value.set(n?0x03040a:0x427fc1);S.background=new THREE.Color(n?0x080d18:0x8db7d0);S.fog=new THREE.Fog(n?0x10142a:0xd9c5a5,65,330);hemi.intensity=n?.42:.72;sun.intensity=n?.16:1.05;sun.color.set(n?0x9aabff:0xffe0b4);
 R.shadowMap.enabled=CFG.shadow;sun.castShadow=CFG.shadow;ground.material.needsUpdate=true;if(n&&G&&!car.lights)car.lights=1}
// ---------- audio ----------
function audio(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();osc=AC.createOscillator();osc.type='sawtooth';const f=AC.createBiquadFilter();f.frequency.value=500;gn=AC.createGain();gn.gain.value=0;osc.connect(f);f.connect(gn);gn.connect(AC.destination);osc.start()}catch(e){AC=null}}
function tick(low){if(!AC||!CFG.vol)return;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=low?300:1800;g.gain.value=.07*CFG.vol;o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+(low?.25:.02))}
// ---------- input ----------
function pad(){const a=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean);return a[CFG.padIdx]||a[0]||null}
function readPad(){const p=pad();if(!p)return null;const o={pressed:[]};
 for(const ch of['steer','thr','brk','clu']){const s=CFG.map[ch];if(!s)continue;const i=+s.slice(1);let r=s[0]=='a'?p.axes[i]:(p.buttons[i]?p.buttons[i].value:undefined);if(r==null)continue;
  if(CAL){const q=CAL.r[ch]||(CAL.r[ch]={min:r,max:r});q.min=Math.min(q.min,r);q.max=Math.max(q.max,r)}
  const c=CFG.cal[ch]||(s[0]=='a'?{min:-1,max:1}:{min:0,max:1});let n=(r-c.min)/((c.max-c.min)||1);
  if(ch=='steer'){n=cl(n*2-1,-1,1);if(CFG.map.inv[ch])n=-n;if(Math.abs(n)<.03)n=0;n=-n}else{if(CFG.map.inv[ch])n=1-n;n=cl(n,0,1);if(n<.03)n=0}o[ch]=n}
 for(const k of['gu','gd','il','ir','ign','hand','lt','haz']){const i=CFG.bind[k];if(i!==''&&p.buttons[+i]){const dn=p.buttons[+i].pressed;if(dn&&!PB[k])o.pressed.push(k);PB[k]=dn}}
 p.buttons.forEach((b,i)=>{if(LEARN&&b.pressed&&!PL[i]){CFG.bind[LEARN]=''+i;LEARN=null;save();renderSet()}PL[i]=b.pressed});
 if(CAL&&performance.now()-CAL.t>6000){for(const ch in CAL.r)if(CAL.r[ch].max-CAL.r[ch].min>.2)CFG.cal[ch]=CAL.r[ch];CAL=null;save();renderSet()}
 return o}
function act(a){if(!G||G.paused)return;
 if(a=='ign'){if(!car.on){if(CFG.trans!='auto'&&car.gear!=0&&car.clu<.6){say('Tritt die Kupplung oder lege den Leerlauf ein, bevor du den Motor startest.','bad');return}car.on=true;car.rpm=900;say('Motor gestartet.','ok')}else car.on=false}
 if(a=='gu'||a=='gd')shift(a=='gu'?1:-1);
 if(a=='il')car.ind=car.ind=='l'?0:'l';if(a=='ir')car.ind=car.ind=='r'?0:'r';
 if(a=='haz')car.haz^=1;if(a=='lt')car.lights^=1;if(a=='cam'){G.cam=(G.cam+1)%3;G.lookYaw=0;G.lookPitch=0}if(a=='keys')$('keys').hidden=!$('keys').hidden;if(a=='night'){CFG.night=!CFG.night;save();applyEnv()};if(a=='hand')car.hand^=1}
function shift(dl){const aut=CFG.trans=='auto',ng=car.gear+dl;if(ng<(-1)||ng>(aut?1:5))return;
 if(!aut&&car.clu<.6){mistake('clu','Du hast ohne Kupplung geschaltet. Tritt die Kupplung (Shift) beim Schalten ganz durch.',3);return}
 if(ng<0&&car.v>1||(car.gear<0&&ng>=0&&car.v<-1)){say('Der Rückwärtsgang darf nur bei stehendem Fahrzeug eingelegt werden.','bad');return}
 car.gear=ng}
addEventListener('keydown',e=>{if(e.code=='Escape'&&G){if($('end').classList.contains('on'))return;G.paused=!G.paused;$('pz').classList.toggle('on',G.paused);return}
 if(!G||G.paused)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
 if(!K[e.code]){K[e.code]=1;const m={Enter:'ign',KeyE:'gu',KeyQ:'gd',KeyZ:'il',KeyX:'ir',KeyH:'haz',KeyL:'lt',KeyC:'cam',KeyN:'night',KeyK:'keys',Space:'hand'}[e.code];if(m)act(m)}});
addEventListener('keyup',e=>{K[e.code]=0});
let mouseLookDragging=false;
$('c').addEventListener('click',()=>{if(G&&!G.paused&&document.pointerLockElement!==$('c')){try{const request=$('c').requestPointerLock?.();if(request&&typeof request.catch==='function')request.catch(()=>{})}catch(error){}}});
$('c').addEventListener('pointerdown',e=>{if(G&&!G.paused&&e.button===0)mouseLookDragging=true});
window.addEventListener('pointerup',()=>{mouseLookDragging=false});
document.addEventListener('mousemove',e=>{
 if(!G||G.paused||(!mouseLookDragging&&document.pointerLockElement!==$('c')))return;
 G.lookYaw-=e.movementX*.0022;
 G.lookPitch=cl(G.lookPitch-e.movementY*.0018,-.55,.55);
});
document.addEventListener('pointerlockchange',()=>{if(G&&document.pointerLockElement===$('c'))say('Mausblick aktiviert. Esc beendet die Maussteuerung.','ok')});
$('res').onclick=()=>{G.paused=false;$('pz').classList.remove('on')};$('quit').onclick=toMenu;
function inputs(dt,pd){const k=c=>K[c]?1:0,c=car;
 c.kt=c.kt||0;c.kb=c.kb||0;c.kc=c.kc||0;{const t=(k('ShiftLeft')||k('ShiftRight'))?1:0;c.kc+=(t-c.kc)*Math.min(1,dt*(t?12:1.4))}c.kt+=((k('KeyW')||k('ArrowUp'))-c.kt)*Math.min(1,dt*4);c.kb+=((k('KeyS')||k('ArrowDown'))-c.kb)*Math.min(1,dt*6);
 let thr=c.kt,brk=c.kb,clu=c.kc,st=(k('KeyA')||k('ArrowLeft'))-(k('KeyD')||k('ArrowRight')),fast=false;
 if(pd){if(pd.thr!=null)thr=Math.max(thr,pd.thr);if(pd.brk!=null)brk=Math.max(brk,pd.brk);if(pd.clu!=null)clu=Math.max(clu,pd.clu);if(pd.steer!=null&&(Math.abs(pd.steer)>.01||!st)){st=pd.steer;fast=true}}
 c.thr=thr;c.brk=brk;c.clu=clu;return{st,fast}}
// ---------- physics ----------
const RAT=[0,3.6,2.2,1.5,1.1,.9],autoR=v=>v<6?3.6:v<11?2.2:v<17?1.5:v<24?1.1:.9,tq=r=>cl(1-Math.pow((r-3500)/4500,2),.3,1);
function phys(dt,I){const c=car,aut=CFG.trans=='auto',g=c.gear,dir=g<0?-1:1,vw=Math.abs(c.v);
 let ratio=g==0?0:(aut?(g<0?3.6:autoR(vw)):RAT[Math.abs(g)]),e=aut?1:1-c.clu,tr=aut?1:cl((e-.2)/.6,0,1),rw=vw*ratio*120,a=0;
 if(c.on){const free=900+c.thr*5500;
  if(g==0)c.rpm+=(free-c.rpm)*Math.min(1,dt*6);else c.rpm+=((free*(1-tr)+Math.max(900,rw)*tr)-c.rpm)*Math.min(1,dt*8);
  if(!aut&&g!=0&&e>.85&&rw<600&&c.thr<.55){c.on=false;c.rpm=0;mistake('stall','Der Motor ist abgestorben. Lass die Kupplung langsamer kommen und gib etwas Gas.',2)}
  else if(g!=0&&c.rpm<6400){a=dir*c.thr*tq(c.rpm)*ratio*1.1*tr;if(c.thr<.05&&vw<(aut?1.6:1.2))a+=dir*tr*(aut?.9:.6);if(c.thr<.05&&vw>1.5)a-=Math.sign(c.v)*.3*ratio*tr}}
 else c.rpm*=Math.max(0,1-dt*4);
 c.v+=a*dt;
 const ret=(c.brk*8.5+(c.hand?4:0)+.0008*c.v*c.v+.12)*dt;if(Math.abs(c.v)<=ret)c.v=0;else c.v-=Math.sign(c.v)*ret;
 c.steer+=(I.st-c.steer)*Math.min(1,dt*(I.fast?30:5));
 const del=c.steer*.5/(1+vw/10);c.h+=c.v*Math.tan(del)/2.6*dt;G.yaw+=Math.abs(c.v*Math.tan(del)/2.6*dt);
 c.x+=Math.sin(c.h)*c.v*dt;c.z+=Math.cos(c.h)*c.v*dt;G.dist+=vw*dt;for(const b of BX){const ox=b.w-Math.abs(c.x-b.x),oz=b.d-Math.abs(c.z-b.z);if(ox>0&&oz>0){if(ox<oz)c.x+=Math.sign(c.x-b.x)*ox;else c.z+=Math.sign(c.z-b.z)*oz;if(vw>2)mistake('hit','Du bist gegen ein Gebäude gefahren. Schau voraus, bremse rechtzeitig und lenke um Hindernisse herum.',20);c.v*=.3}}}
// ---------- instructor / rules ----------
const nr=v=>Math.round(v/100)*100;
function rules(dt){const c=car,fx=Math.sin(c.h),fz=Math.cos(c.h),v=Math.abs(c.v),k=v*3.6,rx=nr(c.x),rz=nr(c.z);
 const onX=Math.abs(c.z-rz)<4.5&&Math.abs(c.x)<150,onZ=Math.abs(c.x-rx)<4.5&&Math.abs(c.z)<150,inJ=onX&&onZ;
 G.limit=onX&&rz==0?CFG.urban:CFG.res;$('lim').textContent=G.limit;
 if(!onX&&!onZ&&v>1.5){G.off+=dt;if(G.off>1.2)mistake('off','Du hast die Fahrbahn verlassen. Bleib auf der Straße.',10)}else G.off=0;
 if(k>G.limit+2){G.sp+=dt;if(G.sp>2.5){mistake('spd',`Du bist ${Math.round(k)} km/h in einer ${G.limit}-km/h-Zone gefahren. Beachte das Tempolimit.`,5);G.sp=0}}else G.sp=Math.max(0,G.sp-dt);
 if(!inJ&&v>2&&((onX&&Math.abs(fx)>.9)||(onZ&&Math.abs(fz)>.9))){const off=onX?(c.z-rz)*fx:(c.x-rx)*(-fz);if(off<-.4){G.wl+=dt;if(G.wl>2.5){mistake('lane','Du fährst auf der linken Straßenseite. In Österreich gilt Rechtsverkehr.',5);G.wl=0}}else G.wl=0}
 if(inJ&&!G.jn)G.jn={h:c.h,l:G.lastInd.l>G.t-1.5||c.ind=='l',r:G.lastInd.r>G.t-1.5||c.ind=='r'};
 if(!inJ&&G.jn){const dh=wr(c.h-G.jn.h);if(Math.abs(dh)>.9){const s=dh>0?'l':'r';if(G.jn[s]){G['t'+s]++;say(`Gut geblinkt vor dem Abbiegen nach ${s=='l'?'links':'rechts'}.`,'ok')}else mistake('ind',`Du hast vor dem Abbiegen nach ${s=='l'?'links':'rechts'} nicht geblinkt.`,10);if(c.ind==s)c.ind=0}G.jn=null}
 for(const jx of[-100,0,100]){const dz=c.z,dx=c.x-jx,dr=dz<0?-1:1,key=jx+'_'+dr,s=G.st[key]||(G.st[key]={}),ap=Math.abs(dx)<4&&Math.abs(dz)>4.2&&Math.abs(dz)<30&&fz*dr<-.5;
  if(ap){if(Math.abs(dz)<30&&!s.w){s.w=1;say('Stopptafel voraus. Reduziere die Geschwindigkeit und halte an der Haltelinie.')}if(v<.6&&Math.abs(dz)<12)s.s=1;if(Math.abs(dz)<7&&!s.s&&!s.b){s.b=1;mistake('stop','Du hast an der Stopptafel nicht angehalten und den dort vorgeschriebenen Vorrang missachtet.',15)}}
  if(Math.abs(dz)<4.2&&Math.abs(dx)<6&&s.s&&!s.b&&!s.ok){s.ok=1;G.stops++;say('Gut angehalten. Prüfe den Querverkehr und fahre erst weiter, wenn es sicher ist.','ok')}
  if(Math.abs(dz)>35||Math.abs(dx)>9)G.st[key]={}}}
// ---------- loop ----------
let fa=.016,fc=0,fn=0;let last=performance.now();
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;const pd=readPad();if(pd)pd.pressed.forEach(act);if(!G)return;if(!G.paused){fa+=(dt-fa)*.05;if(++fc>120&&fa>.028){fc=0;if(PR>.8){PR=Math.max(.75,PR-.25);fit()}else if(CFG.shadow){CFG.shadow=false;applyEnv()}}}
 if(!G.paused){G.t+=dt;const I=inputs(dt,pd);phys(dt,I);if(car.ind=='l')G.lastInd.l=G.t;if(car.ind=='r')G.lastInd.r=G.t;rules(dt);
  if(G.L&&G.L.s[G.step]&&G.L.s[G.step][1]()){G.step++;if(G.step>=G.L.s.length)finish();else{setStep();say('Gut gemacht. Weiter zum nächsten Schritt.','ok')}}
  const bl=Math.floor(G.t*1.5)%2==0;if(bl!=G.blink){G.blink=bl;if(car.ind||car.haz)tick()}}
 draw(dt)}
function draw(dt){const c=car,sh=Math.sin(c.h),ch=Math.cos(c.h),bl=G.blink;
 carG.position.set(c.x,0,c.z);carG.rotation.y=c.h;swg.rotation.z=-c.steer*2.5;
 const L=!!(c.haz||c.ind=='l')&&bl,Rr=!!(c.haz||c.ind=='r')&&bl;indM.l.forEach(m=>m.material.emissive.setHex(L?0xff9900:0));indM.r.forEach(m=>m.material.emissive.setHex(Rr?0xff9900:0));
 hl.forEach(m=>m.material.emissive.setHex(c.lights?0xffffcc:0));tl.forEach(m=>m.material.emissive.setHex(c.brk>.05?0xff2020:0));spot.visible=!!c.lights;spot.intensity=1.6;
 carModel.visible=carModelLoaded&&G.cam!=1;fallbackCar.visible=!carModelLoaded&&G.cam!=1;cabin.visible=!carModelLoaded&&G.cam!=1;swp.visible=G.cam==1;inter.visible=G.cam==1;
 const w=(lx,ly,lz)=>new THREE.Vector3(c.x+ch*lx+sh*lz,ly,c.z-sh*lx+ch*lz);
 let target;
 if(G.cam==0){cam.position.lerp(w(0,3.2,-8),Math.min(1,dt*5));target=w(0,1,4)}
 else if(G.cam==1){cam.position.copy(w(.4,1.3,.1));target=w(.4,1.2,12)}
 else{cam.position.copy(w(0,1.1,1.5));target=w(0,1,12)}
 const lookOffset=target.clone().sub(cam.position);
 lookOffset.applyEuler(new THREE.Euler(G.lookPitch,G.lookYaw,0,'YXZ'));
 cam.lookAt(cam.position.clone().add(lookOffset));
 sun.position.set(c.x+60,28,c.z+30);sun.target.position.set(c.x,0,c.z);
 skyM.position.copy(cam.position);R.render(S,cam);
 if(++fn%3==0){const mm=$('mm').getContext('2d'),P=(x,z)=>[128+(x-c.x)*.62,128+(z-c.z)*.62];mm.fillStyle='#2b3a2b';mm.fillRect(0,0,256,256);mm.fillStyle='#747a78';for(const [x,z] of[[-50,-50],[50,-50],[-50,50],[50,50]]){const p=P(x,z);mm.fillRect(p[0]-27,p[1]-27,54,54)}let pp=P(-50,-50);mm.fillStyle='#477b52';mm.fillRect(pp[0]-11,pp[1]-11,22,22);pp=P(50,-50);mm.fillStyle='#555b60';mm.fillRect(pp[0]-11,pp[1]-11,22,22);mm.strokeStyle='#8a8f96';mm.lineWidth=4;mm.beginPath();for(const r of[-100,0,100]){let a=P(r,-150),b=P(r,150);mm.moveTo(a[0],a[1]);mm.lineTo(b[0],b[1]);a=P(-150,r);b=P(150,r);mm.moveTo(a[0],a[1]);mm.lineTo(b[0],b[1])}mm.stroke();mm.fillStyle='#c8102e';for(const jx of[-100,0,100]){const p=P(jx,0);mm.fillRect(p[0]-3,p[1]-3,6,6)}
 if(G.i==2&&G.step==0){const p=P(0,0);mm.strokeStyle='#f2c200';mm.lineWidth=3;mm.beginPath();mm.arc(p[0],p[1],9,0,7);mm.stroke()}
 if(G.i==5){const p=P(8,-130);mm.strokeStyle='#61c7b4';mm.lineWidth=2;mm.strokeRect(p[0]-4,p[1]-3,8,6)}
 mm.save();mm.translate(128,128);mm.rotate(Math.PI-c.h);mm.fillStyle='#fff';mm.beginPath();mm.moveTo(0,-9);mm.lineTo(6,7);mm.lineTo(-6,7);mm.fill();mm.restore()}
 $('spd').textContent=Math.round(kmh());const aut=CFG.trans=='auto';$('gr').textContent=c.gear<0?'R':c.gear==0?'N':aut?'D':c.gear;
 $('rpm').firstChild.style.width=cl(c.rpm/70,0,100)+'%';$('il').className=(c.haz||c.ind=='l')&&bl?'on':'';$('ir').className=(c.haz||c.ind=='r')&&bl?'on':'';$('ih').className=c.haz?'on':'';$('ihl').className=c.lights?'on':'';$('ihb').className=c.hand?'on':'';
 $('score').textContent=G.score;$('ml').textContent=G.miss.length?`${G.miss.length} ${G.miss.length===1?'Fehler':'Fehler'}`:'Keine Fehler';
 if(AC&&gn){osc.frequency.value=cl(c.rpm/60*2,20,200);gn.gain.value=c.on?CFG.vol*(.05+.07*c.thr):0}}
// ---------- settings ----------
let setOpen=false;
function renderSet(){const p=pad(),n=p?p.axes.length:0,m=p?p.buttons.length:0,
 opt=cur=>'<option value="">keine</option>'+[...Array(n)].map((_,i)=>`<option value="a${i}"${cur=='a'+i?' selected':''}>Achse ${i}</option>`).join('')+[...Array(m)].map((_,i)=>`<option value="b${i}"${cur=='b'+i?' selected':''}>Taste ${i}</option>`).join(''),
 row=(ch,l)=>`<div class="rw"><label>${l}</label><select data-ch="${ch}">${opt(CFG.map[ch])}</select><label><input type="checkbox" data-inv="${ch}"${CFG.map.inv[ch]?' checked':''}> umkehren</label><meter id="m_${ch}" min="0" max="1" value="0"></meter></div>`,
 lb=(k,l)=>`<button class="button button-quiet" data-learn="${k}">${l}: ${CFG.bind[k]===''?'nicht belegt':'Taste '+CFG.bind[k]}</button>`;
 $('setb').innerHTML=`<div class="rw2"><label>Getriebe</label><select data-k="trans"><option value="auto"${CFG.trans=='auto'?' selected':''}>Automatik</option><option value="man"${CFG.trans=='man'?' selected':''}>Schaltung mit Kupplung</option></select></div>
 <div class="rw2"><label>Grafikqualität</label><select data-k="q"><option value="low"${CFG.q=='low'?' selected':''}>Niedrig (schnell)</option><option value="med"${CFG.q=='med'?' selected':''}>Mittel</option><option value="high"${CFG.q=='high'?' selected':''}>Hoch (Schatten)</option></select></div>
 <div class="rw2"><label>Sprachfeedback der Fahrlehrerin</label><input type="checkbox" data-k="voice"${CFG.voice?' checked':''}></div>
 <div class="rw2"><label>Nachtmodus</label><input type="checkbox" data-k="night"${CFG.night?' checked':''}></div>
 <div class="rw2"><label>Lautstärke</label><input type="range" min="0" max="1" step=".05" value="${CFG.vol}" data-k="vol"></div>
 <div class="rw2"><label>Tempolimit Hauptstraße (km/h)</label><input type="number" min="20" max="130" step="10" value="${CFG.urban}" data-k="urban"></div>
 <div class="rw2"><label>Tempolimit Nebenstraße (km/h)</label><input type="number" min="20" max="130" step="10" value="${CFG.res}" data-k="res"></div>
 <p>Richtwerte: im Ortsgebiet grundsätzlich 50 km/h, auf Freilandstraßen grundsätzlich 100 km/h und auf Autobahnen grundsätzlich 130 km/h. Beschilderung und Sonderregelungen beachten.</p>
 <div class="rw2"><label for="display-mode">Anzeigemodus</label><select id="display-mode"><option value="windowed"${getDisplayMode()=='windowed'?' selected':''}>Fenster</option><option value="borderless"${getDisplayMode()=='borderless'?' selected':''}>Randlos</option><option value="fullscreen"${getDisplayMode()=='fullscreen'?' selected':''}>Vollbild</option></select></div>
 <button class="button button-quiet" id="apply-display-mode" type="button">Anzeigemodus anwenden</button>
 <h2 style="margin-top:20px">Lenkrad, Pedale und Gamepad</h2>`+(p?`<p>Erkannt: ${p.id}</p>`+row('steer','Lenkung')+row('thr','Gas')+row('brk','Bremse')+row('clu','Kupplung')+`<div class="button-row">${lb('gu','Gang höher')}${lb('gd','Gang niedriger')}${lb('il','Linksblinker')}${lb('ir','Rechtsblinker')}${lb('ign','Motor starten')}${lb('hand','Handbremse')}${lb('lt','Licht')}${lb('haz','Warnblinker')}</div><button class="button button-primary" id="cal" type="button">Kalibrieren</button> <span id="calst">Kalibrierung dauert 6 Sekunden. Bewege Lenkrad und Pedale über den ganzen Bereich.</span>`:'<p>Kein Lenkrad oder Gamepad erkannt. Verbinde ein Gerät; die Tastatursteuerung funktioniert immer.</p>')}
$('bset').onclick=()=>{setOpen=true;$('menu').classList.remove('on');$('set').classList.add('on');renderSet()};
$('sback').onclick=()=>{setOpen=false;$('set').classList.remove('on');$('menu').classList.add('on');renderMenu()};
$('setb').addEventListener('change',e=>{const t=e.target;if(t.dataset.ch){CFG.map[t.dataset.ch]=t.value;delete CFG.cal[t.dataset.ch]}else if(t.dataset.inv)CFG.map.inv[t.dataset.inv]=t.checked;else if(t.dataset.k){const k=t.dataset.k;CFG[k]=t.type=='checkbox'?t.checked:t.type=='range'||t.type=='number'?+t.value:t.value;if(k=='night'||k=='shadow')applyEnv();if(k=='q')applyQ()}save()});
$('setb').addEventListener('input',e=>{if(e.target.dataset.k=='vol'){CFG.vol=+e.target.value;save()}});
$('setb').addEventListener('click',async e=>{const t=e.target;if(t.id=='apply-display-mode'){const mode=$('display-mode').value;try{if(mode=='fullscreen'&&!document.fullscreenElement)await document.documentElement.requestFullscreen();else if(mode!='fullscreen'&&document.fullscreenElement)await document.exitFullscreen();localStorage.setItem('htlDriveDisplayMode',mode);$('settings-status').textContent='Anzeigeeinstellung übernommen.'}catch(error){$('settings-status').textContent='Der gewählte Anzeigemodus oder das Speichern wurde vom Browser nicht erlaubt.'}}if(t.dataset.learn){LEARN=t.dataset.learn;t.textContent='Taste am Gerät drücken …'}if(t.id=='cal'){CAL={t:performance.now(),r:{}};$('calst').textContent='Kalibrierung für 6 Sekunden. Lenkrad und Pedale vollständig bewegen.'}});
addEventListener('gamepadconnected',()=>{if(setOpen)renderSet()});
setInterval(()=>{if(!setOpen)return;const p=readPad();if(!p)return;for(const ch of['steer','thr','brk','clu']){const m=$('m_'+ch);if(m&&p[ch]!=null)m.value=ch=='steer'?(Math.abs(p[ch])):p[ch]}},100);
function applyQ(){PR=({low:.75,med:1,high:Math.min(devicePixelRatio||1,1.5)})[CFG.q]||.75;CFG.shadow=CFG.q=='high';PALM.visible=CFG.q!='low';fit();applyEnv()}
applyQ();renderMenu();requestAnimationFrame(frame);
