"use strict";
/* ================= SPRINKLERS & PETS ================= */

/* ---- Sprinkler meshes (blocky, built from primitives) ---- */
const sprinklerMeshes = new Array(MAX_PLOTS).fill(null);

function buildSprinklerMesh(kind){
  const g = new THREE.Group();
  const gold = kind === "golden";
  const bodyCol = gold ? 0xd9a520 : 0x7a8ba3;
  const headCol = gold ? 0xffd94d : 0x9fd8ff;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.35, 8), M(0x5a6b80));
  base.position.y = 0.18; base.castShadow = true; g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.5, 8), M(bodyCol, { metalness:0.35, roughness:0.5 }));
  pole.position.y = 1.0; pole.castShadow = true; g.add(pole);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), M(headCol, { metalness:0.4, roughness:0.35, emissive:gold?0x664d00:0x0a2a44, emissiveIntensity:0.5 }));
  head.position.y = 1.85; head.castShadow = true; g.add(head);

  // 3 spray arms
  for(let i=0;i<3;i++){
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 6), M(headCol, { metalness:0.4, roughness:0.4 }));
    const a = i * Math.PI*2/3;
    arm.position.set(Math.cos(a)*0.42, 1.85, Math.sin(a)*0.42);
    arm.rotation.z = Math.PI/2.4; arm.rotation.y = -a;
    arm.castShadow = true; g.add(arm);
  }
  g.userData.head = head;
  return g;
}

function spawnSprinklerMesh(i){
  clearSprinklerMesh(i);
  const kind = state.sprinklers[i];
  if(!kind) return;
  const mesh = buildSprinklerMesh(kind);
  // corner of the plot bed
  mesh.position.set(3.6, 0.7, -3.6);
  plotGroups[i].group.add(mesh);
  sprinklerMeshes[i] = mesh;
}
function clearSprinklerMesh(i){
  const mesh = sprinklerMeshes[i];
  if(mesh){ plotGroups[i].group.remove(mesh); sprinklerMeshes[i] = null; }
}

function buySprinkler(key){
  const def = SPRINKLERS[key];
  if(!def) return;
  if(state.level < def.lvl){ banner("🔒 Reach level "+def.lvl+" to buy the "+def.name); sfx.locked(); return; }
  if(state.coins < def.cost){ banner("Not enough coins — "+def.name+" costs 🪙 "+fmt(def.cost)); sfx.locked(); return; }
  const slot = state.sprinklers.findIndex((v,i) => !v && i < state.plots.length);
  if(slot < 0){ banner("Every plot already has a sprinkler!"); sfx.locked(); return; }
  state.coins -= def.cost;
  state.sprinklers[slot] = key;
  spawnSprinklerMesh(slot);
  banner(def.emoji+" "+def.name+" installed on plot "+(slot+1)+"!");
  addLog("Installed "+def.emoji+" "+def.name+" on plot "+(slot+1));
  renderHUD(); renderPanel(); saveGame();
  sfx.harvest();
}

let sprinklerTimer = 0;
function sprinklerTick(){
  let wateredAny = false;
  for(let i=0;i<state.plots.length;i++){
    const kind = state.sprinklers[i];
    if(!kind) continue;
    const def = SPRINKLERS[kind];
    const p = state.plots[i];
    if(!p.unlocked || !p.seed) continue;
    if(plotProgress(p) >= 1) continue;
    // auto-water: cut grow time, mark visually watered
    p.watered = true;
    p.growMs = Math.max(3000, p.growMs - WATER_BONUS_MS * def.speedMult);
    wateredAny = true;
    refreshPlotVisual(i);
  }
  // sprinkler auto-watering deliberately does NOT complete water quests
  if(wateredAny && (panelTab==="shop"||panelTab==="deals")) renderPanel();
}
setInterval(()=>{ if(gameStarted) sprinklerTick(); }, 2000);

function updateSprinklers(dt, t){
  for(let i=0;i<state.plots.length;i++){
    const mesh = sprinklerMeshes[i];
    if(!mesh) continue;
    const kind = state.sprinklers[i];
    const def = SPRINKLERS[kind];
    const spinning = def && state.plots[i].seed && plotProgress(state.plots[i]) < 1;
    if(spinning) mesh.rotation.y += dt * 2.2 * def.speedMult;
    const head = mesh.userData.head;
    if(head) head.position.y = 1.85 + Math.sin(t*3 + i)*0.03;
  }
}

/* ---- Pets ---- */
const petEntities = [];   // { key, group, kind-specific refs, wander state }

function buildPetMesh(key){
  const g = new THREE.Group();
  const box = (w,h,d,col)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), M(col)); m.castShadow=true; return m; };

  if(key==="chick"){
    const body = box(0.7,0.6,0.8,0xfff3c4); body.position.y=0.55; g.add(body);
    const head = box(0.45,0.45,0.45,0xfff9dd); head.position.set(0,1.05,0.28); g.add(head);
    const beak = box(0.16,0.14,0.22,0xff9d2e); beak.position.set(0,1.02,0.58); g.add(beak);
    const comb = box(0.14,0.18,0.3,0xe83b3b); comb.position.set(0,1.35,0.24); g.add(comb);
    const tail = box(0.2,0.3,0.2,0xf5e6b0); tail.position.set(0,0.75,-0.45); g.add(tail);
    g.userData.legL = box(0.1,0.28,0.1,0xff9d2e); g.userData.legL.position.set(-0.16,0.14,0.05);
    g.userData.legR = g.userData.legL.clone(); g.userData.legR.position.x = 0.16;
    g.add(g.userData.legL, g.userData.legR);
  }
  else if(key==="doggo"){
    const body = box(1.1,0.65,0.7,0xa5713a); body.position.y=0.7; g.add(body);
    const head = box(0.6,0.55,0.55,0xb58048); head.position.set(0.72,1.05,0); g.add(head);
    const snout = box(0.3,0.26,0.3,0x8a5a2b); snout.position.set(1.05,0.95,0); g.add(snout);
    const earL = box(0.16,0.34,0.12,0x6e4520); earL.position.set(0.6,1.42,0.2); g.add(earL);
    const earR = earL.clone(); earR.position.z = -0.2; g.add(earR);
    const tail = box(0.14,0.5,0.14,0x8a5a2b); tail.position.set(-0.6,1.0,0); tail.rotation.z=0.7; g.add(tail);
    g.userData.tail = tail;
    [[-0.35,0.2],[0.35,0.2],[-0.35,-0.2],[0.35,-0.2]].forEach(([ox,oz])=>{
      const leg = box(0.16,0.42,0.16,0x8a5a2b); leg.position.set(ox,0.21,oz); g.add(leg);
    });
  }
  else if(key==="fox"){
    const body = box(1.0,0.6,0.6,0xe8722a); body.position.y=0.65; g.add(body);
    const head = box(0.5,0.5,0.5,0xf08035); head.position.set(0.66,1.0,0); g.add(head);
    const snout = box(0.26,0.2,0.26,0xfff3e0); snout.position.set(0.96,0.9,0); g.add(snout);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.14,0.34,4), M(0xc85a1a)); earL.position.set(0.55,1.36,0.16); earL.castShadow=true; g.add(earL);
    const earR = earL.clone(); earR.position.z = -0.16; g.add(earR);
    const tail = box(0.22,0.7,0.22,0xe8722a); tail.position.set(-0.62,0.8,0); tail.rotation.z=0.9; g.add(tail);
    const tip = box(0.24,0.24,0.24,0xfff3e0); tip.position.set(-0.92,1.02,0); g.add(tip);
    g.userData.tail = tail;
    [[-0.3,0.18],[0.3,0.18],[-0.3,-0.18],[0.3,-0.18]].forEach(([ox,oz])=>{
      const leg = box(0.14,0.4,0.14,0x8a4513); leg.position.set(ox,0.2,oz); g.add(leg);
    });
  }
  else if(key==="bee"){
    const body = box(0.55,0.5,0.7,0xffd94d); body.position.y=0.7; g.add(body);
    const stripe = box(0.58,0.18,0.72,0x2a2a2a); stripe.position.y=0.7; g.add(stripe);
    const head = box(0.4,0.4,0.4,0x3a3a3a); head.position.set(0,1.05,0.25); g.add(head);
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.3), new THREE.MeshBasicMaterial({color:0xd8f0ff, side:THREE.DoubleSide, transparent:true, opacity:0.7}));
    wingL.position.set(-0.35,1.0,0); wingL.rotation.y=Math.PI/2; g.add(wingL);
    const wingR = wingL.clone(); wingR.position.x=0.35; g.add(wingR);
    g.userData.wingL=wingL; g.userData.wingR=wingR;
    g.userData.fly = true;
  }
  else if(key==="owl"){
    const body = box(0.7,0.85,0.6,0x8a7a5a); body.position.y=0.75; g.add(body);
    const head = box(0.6,0.5,0.55,0x9a8a6a); head.position.y=1.4; g.add(head);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.09,8,6), M(0xffd94d,{emissive:0x886600,emissiveIntensity:0.6}));
    eyeL.position.set(-0.15,1.45,0.28); g.add(eyeL);
    const eyeR = eyeL.clone(); eyeR.position.x=0.15; g.add(eyeR);
    const beak = box(0.12,0.16,0.14,0xff9d2e); beak.position.set(0,1.32,0.3); g.add(beak);
    const wingL2 = box(0.15,0.6,0.5,0x7a6a4a); wingL2.position.set(-0.42,0.8,0); g.add(wingL2);
    const wingR2 = wingL2.clone(); wingR2.position.x=0.42; g.add(wingR2);
    g.userData.wingL=wingL2; g.userData.wingR=wingR2;
    g.userData.fly = true;
  }
  else if(key==="dragon"){
    const body = box(1.2,0.7,0.8,0x3aaf5a); body.position.y=0.85; g.add(body);
    const neck = box(0.4,0.5,0.4,0x4abf6a); neck.position.set(0.7,1.25,0); g.add(neck);
    const head = box(0.55,0.5,0.6,0x4abf6a); head.position.set(0.95,1.55,0); g.add(head);
    const snout = box(0.3,0.22,0.35,0x5acf7a); snout.position.set(1.3,1.45,0); g.add(snout);
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08,0.3,4), M(0xffd94d)); hornL.position.set(0.85,1.9,0.15); g.add(hornL);
    const hornR = hornL.clone(); hornR.position.z=-0.15; g.add(hornR);
    const wingL3 = box(0.12,0.8,0.9,0x2a8f4a); wingL3.position.set(-0.1,1.35,0.5); wingL3.rotation.x=0.3; g.add(wingL3);
    const wingR3 = wingL3.clone(); wingR3.position.z=-0.5; wingR3.rotation.x=-0.3; g.add(wingR3);
    g.userData.wingL=wingL3; g.userData.wingR=wingR3;
    const tail = box(0.25,0.25,0.9,0x3aaf5a); tail.position.set(-0.85,0.7,0); g.add(tail);
    g.userData.tail = tail;
    [[-0.35,0.25],[0.35,0.25],[-0.35,-0.25],[0.35,-0.25]].forEach(([ox,oz])=>{
      const leg = box(0.18,0.5,0.18,0x2a8f4a); leg.position.set(ox,0.25,oz); g.add(leg);
    });
  }
  else if(key==="bunny"){
    const body = box(0.7,0.6,0.9,0xf5f0ff); body.position.y=0.55; g.add(body);
    const head = box(0.45,0.45,0.45,0xffffff); head.position.set(0,1.02,0.35); g.add(head);
    const earL = box(0.14,0.6,0.16,0xffffff); earL.position.set(-0.14,1.5,0.3); g.add(earL);
    const earR = earL.clone(); earR.position.x = 0.14; g.add(earR);
    const inner = box(0.08,0.44,0.1,0xffb3c8); inner.position.set(-0.14,1.5,0.36); g.add(inner);
    const inner2 = inner.clone(); inner2.position.x = 0.14; g.add(inner2);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6), M(0xffffff)); tail.position.set(0,0.6,-0.5); g.add(tail);
    g.userData.earL = earL; g.userData.earR = earR;
    g.userData.legL = box(0.12,0.3,0.12,0xe8e0f5); g.userData.legL.position.set(-0.2,0.15,0.2);
    g.userData.legR = g.userData.legL.clone(); g.userData.legR.position.x = 0.2;
    g.add(g.userData.legL, g.userData.legR);
  }
  g.userData.isPet = true;
  return g;
}

function spawnPetEntity(key){
  const g = buildPetMesh(key);
  const e = {
    key, group:g,
    x: -18 + Math.random()*36,
    z: 12 + Math.random()*8,          // along the front path
    tx: 0, tz: 0,                     // wander target
    wait: Math.random()*2,
    hop: Math.random()*Math.PI*2,
    speed: key==="bunny" ? 3.2 : (key==="chick" ? 1.6 : 2.2),
  };
  newPetTarget(e);
  g.position.set(e.x, 0, e.z);
  scene.add(g);
  petEntities.push(e);
}
function newPetTarget(e){
  e.tx = -30 + Math.random()*60;
  e.tz = -8 + Math.random()*34;
}

function buyPet(key){
  const def = PETS[key];
  if(!def) return;
  if(state.level < def.lvl){ banner("🔒 Reach level "+def.lvl+" to adopt the "+def.name); sfx.locked(); return; }
  if(state.coins < def.cost){ banner("Not enough coins — "+def.name+" costs 🪙 "+fmt(def.cost)); sfx.locked(); return; }
  if(state.pets.length >= PET_MAX){ banner("🐾 Your pets are full (max "+PET_MAX+")!"); sfx.locked(); return; }
  state.coins -= def.cost;
  state.pets.push(key);
  spawnPetEntity(key);
  questEvent("pet", 1);
  banner(def.emoji+" "+def.name+" adopted! "+def.desc);
  addLog("Adopted "+def.emoji+" "+def.name);
  renderHUD(); renderPanel(); saveGame();
  sfx.level();
}

function updatePets(dt, t){
  for(const e of petEntities){
    const g = e.group;
    if(e.wait > 0){
      e.wait -= dt;
      if(g.userData.fly){
        g.position.y = 1.6 + Math.sin(t*3 + e.hop)*0.3;
        if(g.userData.wingL){ const f=Math.sin(t*14+e.hop)*0.5; g.userData.wingL.rotation.z=f; g.userData.wingR.rotation.z=-f; }
      } else if(e.key==="bunny" || e.key==="chick"){
        g.position.y = Math.abs(Math.sin(t*6 + e.hop)) * 0.18;
      }
      continue;
    }
    const dx = e.tx - e.x, dz = e.tz - e.z;
    const dist = Math.hypot(dx, dz);
    if(dist < 0.6){
      e.wait = 1.5 + Math.random()*3.5;
      newPetTarget(e);
      continue;
    }
    const step = e.speed * dt;
    e.x += dx/dist * step;
    e.z += dz/dist * step;
    // clamp to farm area
    e.x = Math.max(-30, Math.min(30, e.x));
    e.z = Math.max(-8, Math.min(26, e.z));
    g.position.x = e.x; g.position.z = e.z;
    g.rotation.y = Math.atan2(dx, dz) + Math.PI/2;
    // gait
    if(g.userData.fly){
      g.position.y = 1.6 + Math.sin(t*4 + e.hop)*0.5;
      if(g.userData.wingL){ const f=Math.sin(t*22+e.hop)*0.8; g.userData.wingL.rotation.z=f; g.userData.wingR.rotation.z=-f; }
    } else if(e.key==="bunny" || e.key==="chick"){
      g.position.y = Math.abs(Math.sin(t*9 + e.hop)) * 0.3;
    } else {
      g.position.y = Math.abs(Math.sin(t*7 + e.hop)) * 0.06;
      if(g.userData.tail) g.userData.tail.rotation.y = Math.sin(t*8)*0.5;
    }
  }
}

/* Rebuild meshes from loaded save (called at game start) */
function restoreSprinklersAndPets(){
  for(let i=0;i<state.plots.length;i++) spawnSprinklerMesh(i);
  // remove existing pet entities (new game) then spawn from state
  petEntities.splice(0).forEach(e=>scene.remove(e.group));
  state.pets.forEach(key=>spawnPetEntity(key));
}
