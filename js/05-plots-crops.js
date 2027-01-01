"use strict";
/* ================= PLOTS ================= */
const plotGroups = [];
const clickables = [];
const cropSlots = [];

function makeFence(w){
  const g = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.35, 1.6, 0.35);
  const railGeo = new THREE.BoxGeometry(w, 0.22, 0.18);
  const posts = Math.max(2, Math.round(w/2.6));
  for(let i=0;i<=posts;i++){
    const p = new THREE.Mesh(postGeo, matWoodD);
    p.position.set(-w/2 + (w/posts)*i, 0.8, 0);
    p.castShadow = true; g.add(p);
  }
  [1.15, 0.6].forEach(y=>{
    const r = new THREE.Mesh(railGeo, matWood); r.position.y = y; r.castShadow=true; g.add(r);
  });
  return g;
}

function makeSign(){
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.25), matWoodD);
  post.position.y = 0.8; post.castShadow = true; g.add(post);
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.18), matWood);
  board.position.y = 1.7; board.castShadow = true; g.add(board);
  const canvas = document.createElement("canvas");
  canvas.width = 256; canvas.height = 108;
  const tex = new THREE.CanvasTexture(canvas);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.92), new THREE.MeshBasicMaterial({ map:tex, transparent:true }));
  face.position.set(0, 1.7, 0.1);
  g.add(face);
  g.userData.face = face; g.userData.tex = tex; g.userData.canvas = canvas;
  return g;
}
function drawSign(sign, lines){
  const c = sign.userData.canvas, ctx = c.getContext("2d");
  ctx.clearRect(0,0,c.width,c.height);
  ctx.fillStyle = "#7a4f24"; ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle = "#8f5f2e"; ctx.fillRect(6,6,c.width-12,c.height-12);
  ctx.textAlign="center"; ctx.textBaseline="middle";
  lines.forEach((ln,i)=>{
    ctx.fillStyle = ln.c || "#fff";
    ctx.font = ln.f || "bold 34px sans-serif";
    ctx.fillText(ln.t, c.width/2, c.height/2 + (i-(lines.length-1)/2)*40);
  });
  sign.userData.tex.needsUpdate = true;
}

const PLOT_W = 9, PLOT_D = 9, GAP = 3.4;
function worldPlotPos(i){
  // 5 plots per row, spread across the world near the player spawn
  const col = i%5, row = Math.floor(i/5);
  return { x:(col-2)*(PLOT_W+GAP), z:(row-2)*(PLOT_D+GAP) + 18 };
}
for(let i=0;i<MAX_PLOTS;i++){
  const {x,z} = worldPlotPos(i);
  const g = new THREE.Group();
  g.position.set(x,0,z);
  g.visible = i < state.plots.length;   // hidden until purchased

  const bed = new THREE.Mesh(new THREE.BoxGeometry(PLOT_W-1.2, 0.7, PLOT_D-1.2), matDirt);
  bed.position.y = 0.35; bed.receiveShadow = true; bed.castShadow = true;
  g.add(bed);

  const fw = 0.5;
  const fx = (PLOT_W-1.2)/2 + fw/2, fz = (PLOT_D-1.2)/2 + fw/2;
  [[0, fz, PLOT_W-1.2+fw*2, fw],[0,-fz, PLOT_W-1.2+fw*2, fw],[fx,0,fw,PLOT_D-1.2],[-fx,0,fw,PLOT_D-1.2]].forEach(([ox,oz,w,d])=>{
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, d), matWood);
    b.position.set(ox, 0.5, oz); b.castShadow = true; b.receiveShadow = true;
    g.add(b);
  });

  for(let r=0;r<3;r++){
    const strip = new THREE.Mesh(new THREE.BoxGeometry(PLOT_W-2.2, 0.12, 1.1), M(0x6e4520));
    strip.position.set(0, 0.72, (r-1)*2.2);
    g.add(strip);
  }

  const sign = makeSign();
  sign.position.set(0, 0, PLOT_D/2 + 1.1);
  g.add(sign);

  const slot = new THREE.Group();
  slot.position.y = 0.7;
  g.add(slot);
  cropSlots.push(slot);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(PLOT_W, 3, PLOT_D), new THREE.MeshBasicMaterial({ visible:false }));
  hit.position.y = 1.5;
  hit.userData.plotIdx = i;
  g.add(hit);
  clickables.push(hit);

  scene.add(g);
  plotGroups.push({ group:g, sign, worldPos:{x,z} });
}
function showPlotMesh(i){
  if(plotGroups[i]) plotGroups[i].group.visible = true;
}

/* world boundary posts */
{
  const B = WORLD_SIZE - 6;
  const postM = M(0x8a6a3a);
  for(let i=-B;i<=B;i+=12){
    [[i,-B],[i,B],[-B,i],[B,i]].forEach(([x,z])=>{
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.8,3,0.8), postM);
      post.position.set(x,1.5,z); post.castShadow=true; scene.add(post);
    });
  }
}

/* rain */
let rain = null;
function makeRain(){
  const geo = new THREE.BufferGeometry();
  const N = 800, pos = new Float32Array(N*3);
  for(let i=0;i<N;i++){ pos[i*3]=Math.random()*100-50; pos[i*3+1]=Math.random()*40; pos[i*3+2]=Math.random()*100-50; }
  geo.setAttribute("position", new THREE.BufferAttribute(pos,3));
  rain = new THREE.Points(geo, new THREE.PointsMaterial({ color:0x9fd8ff, size:0.35, transparent:true, opacity:0.85 }));
  scene.add(rain);
}
function removeRain(){ if(rain){ scene.remove(rain); rain.geometry.dispose(); rain=null; } }

/* sparkles (harvest / mutation bursts) */
const sparkles = [];
function burstSparkles(x,y,z,color){
  const N=16, geo=new THREE.BufferGeometry(), pos=new Float32Array(N*3), vel=[];
  for(let i=0;i<N;i++){
    pos[i*3]=x; pos[i*3+1]=y; pos[i*3+2]=z;
    vel.push({ x:(Math.random()-0.5)*4, y:2+Math.random()*4, z:(Math.random()-0.5)*4 });
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos,3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size:0.3, transparent:true, opacity:1, blending:THREE.AdditiveBlending, depthWrite:false }));
  scene.add(pts);
  sparkles.push({ pts, vel, t:0 });
}

/* ================= CROP MESHES ================= */
function buildCropMesh(key, mutated, mutColor){
  const g = new THREE.Group();
  const glow = mutated ? new THREE.MeshStandardMaterial({ color:mutColor||0xffd94d, emissive:mutColor||0xaa8800, emissiveIntensity:0.55, roughness:0.4 }) : null;
  const mat = c => glow || M(c);
  const stem = (h)=>{ const s=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.12,h,6), M(0x3f8f3f)); s.position.y=h/2; s.castShadow=true; return s; };
  const spot = (i)=>{ let px=((i%3)-1)*2.2, pz=(Math.floor(i/3)-0.5)*3.4+((i%2)?1:-1)*0.8; return [px,pz]; };

  if(key==="carrot" || key==="goldenrose" || key==="sunflower"){
    for(let i=0;i<3;i++){
      const c = new THREE.Group();
      c.add(stem(1.4));
      for(let j=0;j<3;j++){
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.22,0.8,5), M(0x4fae4f));
        leaf.position.set(Math.cos(j*2.1)*0.25, 1.5, Math.sin(j*2.1)*0.25);
        leaf.rotation.z = Math.cos(j*2.1)*0.5; leaf.rotation.x = Math.sin(j*2.1)*0.5;
        c.add(leaf);
      }
      if(key==="goldenrose"){
        const rose = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42,0), mat(0xffd94d));
        rose.position.y=1.95; rose.castShadow=true; c.add(rose);
      } else if(key==="sunflower"){
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.16,10), M(0xffd94d));
        head.rotation.x = Math.PI/2.4; head.position.y=1.85; head.castShadow=true; c.add(head);
        const center = new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.24,0.22,10), M(0x6e4520));
        center.rotation.x = Math.PI/2.4; center.position.set(0,1.88,0.07); c.add(center);
      } else {
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.3,0.5,6), mat(0xff8c42));
        top.position.y=1.35; c.add(top);
      }
      const [px,pz]=spot(i); c.position.set(px,0,pz);
      g.add(c);
    }
  }
  else if(key==="strawberry" || key==="tomato"){
    const col = key==="strawberry" ? 0xe83b3b : 0xd93a2f;
    for(let i=0;i<3;i++){
      const c = new THREE.Group();
      c.add(stem(1.1));
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55,0), M(0x4fae4f));
      bush.position.y=1.2; bush.castShadow=true; c.add(bush);
      for(let j=0;j<3;j++){
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.22,8,8), mat(col));
        fr.position.set(Math.cos(j*2.1)*0.42, 1.05+(j%2)*0.3, Math.sin(j*2.1)*0.42);
        fr.castShadow=true; c.add(fr);
      }
      const [px,pz]=spot(i); c.position.set(px,0,pz);
      g.add(c);
    }
  }
  else if(key==="corn" || key==="pineapple"){
    const col = key==="corn" ? 0xf2c53d : 0xe8b83a;
    for(let i=0;i<3;i++){
      const c = new THREE.Group();
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.18,2.4,6), M(0x4f9e3f));
      stalk.position.y=1.2; stalk.castShadow=true; c.add(stalk);
      for(let j=0;j<3;j++){
        const tier = new THREE.Mesh(new THREE.CylinderGeometry(0.42-j*0.09, 0.5-j*0.09, 0.5, 8), mat(col));
        tier.position.y = 0.9+j*0.55; tier.castShadow=true; c.add(tier);
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2,0.5,6), M(0x4f9e3f));
      tip.position.y=2.65; c.add(tip);
      const [px,pz]=spot(i); c.position.set(px,0,pz);
      g.add(c);
    }
  }
  else if(key==="watermelon"){
    for(let i=0;i<3;i++){
      const c = new THREE.Group();
      const vine = new THREE.Mesh(new THREE.BoxGeometry(1.6,0.15,1.6), M(0x4f9e3f));
      vine.position.y=0.2; c.add(vine);
      const mel = new THREE.Mesh(new THREE.BoxGeometry(1.0,0.9,1.0), mat(0x2f8f3f));
      mel.position.y=0.75; mel.castShadow=true; c.add(mel);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.04,0.25,1.04), M(0x1f6f2f));
      stripe.position.y=0.75; c.add(stripe);
      const [px,pz]=spot(i); c.position.set(px,0,pz);
      g.add(c);
    }
  }
  else if(key==="dragonfruit"){
    for(let i=0;i<3;i++){
      const c = new THREE.Group();
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.35,2.2,7), M(0x4faf6f));
      pillar.position.y=1.1; pillar.castShadow=true; c.add(pillar);
      for(let j=0;j<2;j++){
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.2,0.9,6), M(0x4faf6f));
        arm.position.set(j?0.45:-0.45, 1.5+j*0.2, 0); arm.rotation.z = j?-0.7:0.7;
        c.add(arm);
      }
      const fr = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4,0), mat(0xff4f8b));
      fr.position.y=2.45; fr.castShadow=true; c.add(fr);
      const [px,pz]=spot(i); c.position.set(px,0,pz);
      g.add(c);
    }
  }
  g.userData.isCrop = true;
  g.scale.setScalar(0.01);
  return g;
}

