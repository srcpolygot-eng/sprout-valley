"use strict";
/* ================= ORIENTATION / START MENU / PWA ================= */
function checkOrientation(){
  const portrait = innerHeight > innerWidth;
  const gate = $("rotateGate");
  if(isCoarse && portrait && innerWidth < 900){
    gate.classList.add("show");
  } else {
    gate.classList.remove("show");
    try{ if(screen.orientation && screen.orientation.lock) screen.orientation.lock("landscape").catch(()=>{}); }catch(e){}
  }
}
$("btnLandscape").addEventListener("click", async ()=>{
  const el = document.documentElement;
  try{
    if(el.requestFullscreen) await el.requestFullscreen();
    else if(el.webkitRequestFullscreen) el.webkitRequestFullscreen();
  }catch(e){}
  try{ if(screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape"); }catch(e){}
  checkOrientation();
});

function showMenu(){
  $("startMenu").classList.remove("hidden");
  $("startMenu").style.display="flex";
  $("btnNew").style.display = hasSave() ? "block" : "none";
  if(isCoarse) $("installHint").style.display="block";
}
function startGame(fresh){
  if(fresh){ state = defaultState(); updateMarket(); }
  gameStarted = true;
  $("startMenu").classList.add("hidden");
  setTimeout(()=>{ $("startMenu").style.display="none"; }, 550);
  $("topbar").classList.add("on");
  $("tabs").classList.add("on");
  $("bottombar").classList.add("on");
  if(AC && AC.state==="suspended") AC.resume();
  sfx.click();
  state.plots.forEach((p,i)=>{
    showPlotMesh(i);
    refreshPlotVisual(i);
    if(p.seed && p.unlocked){
      if(!p.growMs) p.growMs = CROPS[p.seed].growMs;
      spawnCropMesh(i);
    }
  });
  if(!player.group) buildPlayer();
  restoreSprinklersAndPets();
  renderHUD(); updateQuestBadge(); renderPanel();
  banner("🌱 Welcome to Sprout Valley! Pick a seed and start farming!", 3500);
  saveGame();
}
$("btnPlay").addEventListener("click", ()=>startGame(false));
$("btnNew").addEventListener("click", ()=>{
  if(hasSave() && !confirm("Start a NEW GAME? Your current save will be erased.")) return;
  try{ localStorage.removeItem(SAVE_KEY); }catch(e){}
  startGame(true);
});
$("btnHelp").addEventListener("click", ()=>{
  const h=$("howto");
  h.style.display = h.style.display==="block" ? "none" : "block";
  sfx.click();
});

/* PWA: service worker + install prompt */
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  addEventListener("load", ()=>{ navigator.serviceWorker.register("sw.js").catch(()=>{}); });
}
let deferredPrompt = null;
addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); deferredPrompt = e; });

/* ================= ANIMATION LOOP ================= */
const clock = new THREE.Clock();
let signTimer = 0;
function animate(){
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;

  updatePlayer(dt, t);
  updateDayNight();
  updateCamera();
  updatePets(dt, t);
  updateSprinklers(dt, t);

  clouds.forEach(c=>{
    c.position.x += c.userData.speed;
    if(c.position.x>WORLD_SIZE) c.position.x=-WORLD_SIZE;
  });

  for(let i=0;i<state.plots.length;i++){
    const mesh = plotGroups[i].mesh;
    if(!mesh) continue;
    const p = state.plots[i];
    if(!p.seed) continue;
    const targetScale = 0.25 + plotProgress(p)*0.95;
    if(mesh.scale.x < targetScale) mesh.scale.setScalar(Math.min(targetScale, mesh.scale.x + dt*0.8));
    mesh.rotation.y = Math.sin(t*1.2 + i)*0.04;
  }

  for(let i=popAnims.length-1;i>=0;i--){
    const a=popAnims[i]; a.t+=dt;
    a.mesh.scale.setScalar(Math.max(0.01, 1.3 - a.t*1.3));
    a.mesh.rotation.y += dt*10;
    a.mesh.position.y = a.t*4;
    if(a.t>0.32){
      // the mesh was detached from its plot slot at harvest time; remove it
      // from whatever parent still holds it so it doesn't linger as an orphan.
      if(a.mesh.parent) a.mesh.parent.remove(a.mesh);
      popAnims.splice(i,1);
    }
  }

  for(let i=sparkles.length-1;i>=0;i--){
    const s=sparkles[i]; s.t+=dt;
    const pos=s.pts.geometry.attributes.position;
    for(let j=0;j<s.vel.length;j++){
      s.vel[j].y -= dt*9;
      pos.setXYZ(j, pos.getX(j)+s.vel[j].x*dt, pos.getY(j)+s.vel[j].y*dt, pos.getZ(j)+s.vel[j].z*dt);
    }
    pos.needsUpdate=true;
    s.pts.material.opacity = Math.max(0, 1-s.t*1.6);
    if(s.t>0.7){ scene.remove(s.pts); s.pts.geometry.dispose(); sparkles.splice(i,1); }
  }

  if(rain){
    const pos = rain.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      let y = pos.getY(i) - dt*28;
      if(y<0) y=40;
      pos.setY(i,y);
    }
    pos.needsUpdate = true;
  }

  if(fireflies.material.opacity>0.02){
    const pos = fireflies.geometry.attributes.position;
    fireflyBase.forEach((f,i)=>{
      pos.setXYZ(i, f.x+Math.sin(t*0.7+f.p)*1.5, f.y+Math.sin(t*1.3+f.p*2)*0.6, f.z+Math.cos(t*0.5+f.p)*1.5);
    });
    pos.needsUpdate = true;
  }

  butterflies.forEach(b=>{
    if(!b.visible) return;
    const u=b.userData;
    u.p += dt*0.35;
    b.position.set(u.cx+Math.cos(u.p)*u.r, u.h+Math.sin(u.p*2.3)*0.7, u.cz+Math.sin(u.p*0.8)*u.r);
    b.rotation.y = -u.p - Math.PI/2;
    const flap = Math.sin(t*18+u.p)*0.9;
    u.wingL.rotation.y = flap; u.wingR.rotation.y = -flap;
  });

  signTimer += dt;
  if(signTimer>0.25){
    signTimer=0;
    if(gameStarted){
      for(let i=0;i<state.plots.length;i++) refreshPlotVisual(i);
      renderWeather();
      if(panelTab==="sell") renderPanel();
    }
  }

  renderer.render(scene, camera);
}

/* ================= BOOT ================= */
const hadSave = loadGame();
if(!state.market || !state.market.mult || !Object.keys(state.market.mult).length) updateMarket();
state.plots.forEach((p,i)=>{ showPlotMesh(i); refreshPlotVisual(i); });
renderHUD();
updateQuestBadge();
checkOrientation();
if(hadSave) showMenu();
else startGame(false);   // first time: skip menu, straight into the game with welcome banner
animate();
setInterval(saveGame, 10000);
addEventListener("beforeunload", saveGame);

window.SV = { state, clickPlot, sellAll, sellItem, scene, startGame, showMenu, get weather(){return weather;}, get panelTab(){return panelTab;} };
