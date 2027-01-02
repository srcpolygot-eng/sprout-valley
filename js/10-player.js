"use strict";
/* ================= PLAYER AVATAR ================= */
const player = { group:null, legL:null, legR:null, armL:null, armR:null, walkT:0, moving:false };

function buildPlayer(){
  const g = new THREE.Group();
  const box = (w,h,d,col)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), M(col)); m.castShadow=true; return m; };

  const torso = box(0.9,1.0,0.5,0x2f7de0); torso.position.y=1.5; g.add(torso);
  const head  = box(0.7,0.7,0.7,0xffcf9e); head.position.y=2.35; g.add(head);
  const hair  = box(0.74,0.25,0.74,0x5a3a1a); hair.position.y=2.72; g.add(hair);
  // eyes
  const eyeG = new THREE.BoxGeometry(0.1,0.12,0.05);
  const eyeM = M(0x222222);
  const e1 = new THREE.Mesh(eyeG,eyeM); e1.position.set(-0.16,2.4,0.36); g.add(e1);
  const e2 = new THREE.Mesh(eyeG,eyeM); e2.position.set(0.16,2.4,0.36); g.add(e2);

  player.legL = box(0.32,0.95,0.32,0x3a5a8a); player.legL.position.set(-0.24,0.5,0); g.add(player.legL);
  player.legR = box(0.32,0.95,0.32,0x3a5a8a); player.legR.position.set(0.24,0.5,0); g.add(player.legR);
  player.armL = box(0.26,0.9,0.26,0x2f7de0); player.armL.position.set(-0.62,1.55,0); g.add(player.armL);
  player.armR = box(0.26,0.9,0.26,0x2f7de0); player.armR.position.set(0.62,1.55,0); g.add(player.armR);

  g.position.set(state.playerX||0, 0, state.playerZ||0);
  scene.add(g);
  player.group = g;
}

/* keyboard */
const keysDown = new Set();
addEventListener("keydown", e=>{
  const k = e.key.toLowerCase();
  if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(k)){ keysDown.add(k); e.preventDefault(); }
});
addEventListener("keyup", e=>{ keysDown.delete(e.key.toLowerCase()); });
addEventListener("blur", ()=>keysDown.clear());

/* virtual joystick (touch) */
const joy = { active:false, id:null, ox:0, oy:0, dx:0, dy:0 };
const JOY_R = 52;
function initJoystick(){
  const base = document.createElement("div");
  base.id = "joyBase";
  const knob = document.createElement("div");
  knob.id = "joyKnob";
  base.appendChild(knob);
  document.body.appendChild(base);

  base.addEventListener("pointerdown", e=>{
    e.preventDefault(); e.stopPropagation();
    joy.active = true; joy.id = e.pointerId;
    joy.ox = e.clientX; joy.oy = e.clientY; joy.dx = 0; joy.dy = 0;
    base.style.left = (e.clientX-JOY_R)+"px";
    base.style.top  = (e.clientY-JOY_R)+"px";
    base.classList.add("on");
    knob.style.transform = "translate(0px,0px)";
  });
  addEventListener("pointermove", e=>{
    if(!joy.active || e.pointerId!==joy.id) return;
    let dx = e.clientX-joy.ox, dy = e.clientY-joy.oy;
    const d = Math.hypot(dx,dy);
    if(d>JOY_R){ dx = dx/d*JOY_R; dy = dy/d*JOY_R; }
    joy.dx = dx/JOY_R; joy.dy = dy/JOY_R;
    knob.style.transform = "translate("+dx+"px,"+dy+"px)";
  });
  const end = e=>{
    if(!joy.active || e.pointerId!==joy.id) return;
    joy.active=false; joy.dx=0; joy.dy=0;
    base.classList.remove("on");
  };
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
}
if(isCoarse) initJoystick();

/* expansion: buy the next plot of land */
function buyNextPlot(){
  if(state.plots.length >= MAX_PLOTS){ banner("🌍 The whole valley is yours already!"); return; }
  const cost = nextPlotCost();
  if(state.coins < cost){ banner("Need 🪙 "+fmt(cost)+" to claim more land"); sfx.locked(); return; }
  state.coins -= cost;
  const idx = state.plots.length;
  state.plots.push({ unlocked:true, seed:null, plantedAt:0, mutated:false, muts:[], watered:false, growMs:0 });
  state.sprinklers[idx] = null;
  showPlotMesh(idx);
  refreshPlotVisual(idx);
  renderHUD(); renderPanel(); saveGame();
  const wp = worldPlotPos(idx);
  burstSparkles(wp.x, 3, wp.z, 0x8be948);
  banner("🎉 Claimed plot "+(idx+1)+"! Your farm grows!");
  addLog("Claimed new land for 🪙 "+fmt(cost));
  sfx.harvest();
}

function updatePlayer(dt, t){
  if(!player.group || !gameStarted) return;
  let mx=0, mz=0;
  if(keysDown.has("w")||keysDown.has("arrowup")) mz-=1;
  if(keysDown.has("s")||keysDown.has("arrowdown")) mz+=1;
  if(keysDown.has("a")||keysDown.has("arrowleft")) mx-=1;
  if(keysDown.has("d")||keysDown.has("arrowright")) mx+=1;
  if(joy.active){ mx += joy.dx; mz += joy.dy; }
  const mag = Math.hypot(mx,mz);
  player.moving = mag > 0.1;

  if(player.moving){
    const nx = mx/mag, nz = mz/mag;
    const g = player.group;
    g.position.x += nx * PLAYER_SPEED * dt;
    g.position.z += nz * PLAYER_SPEED * dt;
    // keep inside the world
    const B = WORLD_SIZE - 4;
    g.position.x = Math.max(-B, Math.min(B, g.position.x));
    g.position.z = Math.max(-B, Math.min(B, g.position.z));
    // face movement direction
    const targetRot = Math.atan2(nx, nz);
    let dr = targetRot - g.rotation.y;
    while(dr >  Math.PI) dr -= Math.PI*2;
    while(dr < -Math.PI) dr += Math.PI*2;
    g.rotation.y += dr * Math.min(1, dt*12);
    // walk cycle
    player.walkT += dt*10;
    const sw = Math.sin(player.walkT)*0.6;
    player.legL.rotation.x =  sw; player.legR.rotation.x = -sw;
    player.armL.rotation.x = -sw*0.8; player.armR.rotation.x = sw*0.8;
  } else {
    // relax limbs
    [player.legL,player.legR,player.armL,player.armR].forEach(l=>{ l.rotation.x *= 0.85; });
  }
  state.playerX = player.group.position.x;
  state.playerZ = player.group.position.z;

  // camera follows the player
  orbit.target.x += (player.group.position.x - orbit.target.x)*0.08;
  orbit.target.z += (player.group.position.z - orbit.target.z)*0.08;
}
