"use strict";
/* ================= THREE.JS SCENE ================= */
const scene = new THREE.Scene();
const skyDay = new THREE.Color(0x8ed4f5), skyDusk = new THREE.Color(0xffb27a), skyNight = new THREE.Color(0x0d1b3d);
scene.background = skyDay.clone();
scene.fog = new THREE.Fog(0x8ed4f5, 90, 240);

const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$("app").appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(58, innerWidth/innerHeight, 0.1, 600);
const orbit = { theta: Math.PI*0.25, phi: Math.PI*0.30, dist: 34, target:new THREE.Vector3(0,0,0) };
const orbitSmooth = { theta: orbit.theta, phi: orbit.phi, dist: orbit.dist };
function updateCamera(instant){
  const k = instant===true ? 1 : 0.12;
  orbitSmooth.theta += (orbit.theta-orbitSmooth.theta)*k;
  orbitSmooth.phi   += (orbit.phi-orbitSmooth.phi)*k;
  orbitSmooth.dist  += (orbit.dist-orbitSmooth.dist)*k;
  const t=orbitSmooth, sp = Math.sin(t.phi), cp = Math.cos(t.phi);
  camera.position.set(
    orbit.target.x + t.dist*sp*Math.sin(t.theta),
    orbit.target.y + t.dist*cp,
    orbit.target.z + t.dist*sp*Math.cos(t.theta)
  );
  camera.lookAt(orbit.target);
}
updateCamera(true);

/* lights */
const hemi = new THREE.HemisphereLight(0xcfeaff, 0x6aa84f, 0.9);
scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff2d0, 1.7);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048,2048);
sunLight.shadow.camera.left=-55; sunLight.shadow.camera.right=55;
sunLight.shadow.camera.top=55; sunLight.shadow.camera.bottom=-55;
sunLight.shadow.camera.far=220;
scene.add(sunLight);
const moonLight = new THREE.DirectionalLight(0x8fb4ff, 0.0);
moonLight.position.set(-40, 50, -30);
scene.add(moonLight);

/* materials */
const M = (color, opts={}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness:0.85, metalness:0 }, opts));
const matGrass  = M(0x54bd3e);
const matDirt   = M(0x8a5a2b);
const matWood   = M(0x9c6b35);
const matWoodD  = M(0x7a4f24);
const matWhite  = M(0xffffff, { roughness:1 });

/* ---- studded baseplate ---- */
const PLATE = WORLD_SIZE * 2 + 20;
const ground = new THREE.Mesh(new THREE.BoxGeometry(PLATE, 2, PLATE), matGrass);
ground.position.y = -1;
ground.receiveShadow = true;
scene.add(ground);
{
  const studGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.26, 10);
  const step = 6;
  const half=(PLATE-step)/2;
  const n = Math.floor((PLATE-2)/step)+1;
  const studs = new THREE.InstancedMesh(studGeo, matGrass, n*n);
  const m = new THREE.Matrix4(); let i=0;
  for(let x=-half;x<=half;x+=step) for(let z=-half;z<=half;z+=step){
    m.setPosition(x, 0.13, z);
    studs.setMatrixAt(i++, m);
  }
  studs.receiveShadow = true;
  scene.add(studs);
}

/* ---- path (tan stones across the farm) ---- */
{
  const pathMat = M(0xd8b878);
  for(let i=0;i<46;i++){
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.9+Math.random()*0.3, 1.0+Math.random()*0.3, 0.18, 7), pathMat);
    s.position.set(-50+i*2.3, 0.12, 6+Math.sin(i*0.8)*3);
    s.receiveShadow = true;
    scene.add(s);
  }
}

/* ---- pond ---- */
const pond = new THREE.Group();
{
  const water = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.8, 0.3, 20), M(0x3fa9e0, { roughness:0.15, metalness:0.1, transparent:true, opacity:0.9 }));
  water.position.y = 0.18;
  pond.add(water);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(5.7, 0.45, 8, 20), M(0xb0a08a));
  rim.rotation.x = Math.PI/2; rim.position.y = 0.25;
  rim.receiveShadow = true;
  pond.add(rim);
  const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 8), M(0x3f9e3f));
  lily.position.set(1.5, 0.36, -1);
  pond.add(lily);
  const lilyFlower = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25,0), M(0xff8fb3));
  lilyFlower.position.set(1.5, 0.5, -1);
  pond.add(lilyFlower);
  pond.position.set(-24, 0, 20);
  scene.add(pond);
}

/* ---- clouds ---- */
const clouds = [];
for(let i=0;i<8;i++){
  const g = new THREE.Group();
  const n = 3+Math.floor(Math.random()*4);
  const cm = M(0xffffff, { roughness:1, transparent:true, opacity:0.95 });
  for(let j=0;j<n;j++){
    const s = 2.2+Math.random()*2.8;
    const b = new THREE.Mesh(new THREE.BoxGeometry(s*1.9, s*0.95, s), cm);
    b.position.set(j*2.5-n*1.15+Math.random(), Math.random()*0.9, Math.random()*1.8-0.9);
    g.add(b);
  }
  g.position.set(Math.random()*WORLD_SIZE*2-WORLD_SIZE, 28+Math.random()*10, Math.random()*WORLD_SIZE*2-WORLD_SIZE);
  g.userData.speed = 0.012+Math.random()*0.02;
  clouds.push(g); scene.add(g);
}

/* ---- sun & moon billboards ---- */
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(4.5,16,16), new THREE.MeshBasicMaterial({ color:0xffe066 }));
scene.add(sunBall);
const moonBall = new THREE.Mesh(new THREE.SphereGeometry(3,16,16), new THREE.MeshBasicMaterial({ color:0xe8ecff }));
scene.add(moonBall);

/* ---- stars ---- */
let stars;
{
  const N=400, pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){
    const a=Math.random()*Math.PI*2, r=140+Math.random()*60, h=40+Math.random()*120;
    pos[i*3]=Math.cos(a)*r; pos[i*3+1]=h; pos[i*3+2]=Math.sin(a)*r;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos,3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ color:0xffffff, size:0.9, transparent:true, opacity:0 }));
  scene.add(stars);
}

/* ---- fireflies (night) ---- */
let fireflies, fireflyBase=[];
{
  const N=26, pos=new Float32Array(N*3);
  for(let i=0;i<N;i++){
    const x=Math.random()*56-28, y=1+Math.random()*3.5, z=Math.random()*44-22;
    pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
    fireflyBase.push({x,y,z,p:Math.random()*Math.PI*2});
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos,3));
  fireflies = new THREE.Points(g, new THREE.PointsMaterial({ color:0xd8ff7a, size:0.5, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }));
  scene.add(fireflies);
}

/* ---- flowers & grass tufts scattered ---- */
{
  const flowerColors=[0xff6b9d, 0xffd94d, 0xff8c42, 0xc77dff, 0xff5252];
  const stemG = new THREE.CylinderGeometry(0.05,0.06,0.55,5);
  const headG = new THREE.IcosahedronGeometry(0.22,0);
  const stemM = M(0x3f8f3f);
  for(let i=0;i<46;i++){
    let x,z;
    do{ x=Math.random()*WORLD_SIZE*1.8-WORLD_SIZE*0.9; z=Math.random()*WORLD_SIZE*1.8-WORLD_SIZE*0.9; }
    while(Math.abs(x)<42 && Math.abs(z)<48);            // keep off the farm fields
    if(Math.hypot(x+24, z-20)<7.5) continue;            // keep out of pond
    const stem=new THREE.Mesh(stemG, stemM); stem.position.set(x,0.4,z);
    const head=new THREE.Mesh(headG, M(flowerColors[i%flowerColors.length]));
    head.position.set(x,0.75,z); head.castShadow=true;
    scene.add(stem, head);
  }
  const tuftG = new THREE.ConeGeometry(0.16,0.6,4);
  const tuftM = M(0x46a832);
  const tufts = new THREE.InstancedMesh(tuftG, tuftM, 320);
  const m = new THREE.Matrix4();
  for(let i=0;i<320;i++){
    let x,z;
    do{ x=Math.random()*WORLD_SIZE*1.8-WORLD_SIZE*0.9; z=Math.random()*WORLD_SIZE*1.8-WORLD_SIZE*0.9; }
    while(Math.abs(x)<42 && Math.abs(z)<48);
    m.setPosition(x,0.3,z);
    tufts.setMatrixAt(i,m);
  }
  scene.add(tufts);
}

/* ---- butterflies (day) ---- */
const butterflies = [];
{
  const wingG = new THREE.PlaneGeometry(0.45,0.3);
  const cols = [0xffa63e, 0x7ecbff, 0xff8fd0, 0xfff06e];
  for(let i=0;i<4;i++){
    const g = new THREE.Group();
    const wm = new THREE.MeshBasicMaterial({ color:cols[i], side:THREE.DoubleSide, transparent:true, opacity:0 });
    const w1 = new THREE.Mesh(wingG, wm); w1.position.x=0.22;
    const w2 = new THREE.Mesh(wingG, wm); w2.position.x=-0.22;
    g.add(w1,w2);
    g.userData = { wingL:w1, wingR:w2, mat:wm, p:Math.random()*Math.PI*2, r:8+Math.random()*8, cx:Math.random()*20-10, cz:Math.random()*20-10, h:2.5+Math.random()*2 };
    butterflies.push(g); scene.add(g);
  }
}

/* ---- decorative trees ---- */
function makeTree(x,z){
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.75,3.6,7), matWoodD);
  trunk.position.y=1.8; trunk.castShadow=true; g.add(trunk);
  const leafM = M(0x3f9e3f);
  [[0,4.6,0,2.8],[1.2,3.7,0.5,1.9],[-1.1,3.8,-0.4,1.8],[0.2,5.9,0.1,1.6]].forEach(([ox,y,oz,s])=>{
    const b = new THREE.Mesh(new THREE.BoxGeometry(s,s,s), leafM);
    b.position.set(ox,y,oz); b.castShadow=true; g.add(b);
  });
  g.position.set(x,0,z);
  scene.add(g);
}
for(let i=0;i<16;i++){
  const a = i/16*Math.PI*2, r = 58+Math.random()*38;
  makeTree(Math.cos(a)*r, Math.sin(a)*r);
}

