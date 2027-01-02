"use strict";
/* ================= GAME LOGIC ================= */
function plotProgress(p){
  if(!p.seed) return 0;
  if(Date.now() >= p.plantedAt + p.growMs) return 1;
  return (Date.now()-p.plantedAt)/p.growMs;
}
function refreshPlotVisual(i){
  const p = state.plots[i], sign = plotGroups[i].sign;
  if(!p.unlocked){
    drawSign(sign, [{t:"🔒", f:"bold 44px sans-serif"},{t:"🪙 "+fmt(plotUnlockCost(i)), c:"#ffd94d", f:"bold 30px sans-serif"}]);
    return;
  }
  if(!p.seed){
    drawSign(sign, [{t:"Empty", c:"#e8f5d8", f:"bold 36px sans-serif"},{t:"tap to plant", c:"#bfe3b0", f:"26px sans-serif"}]);
    return;
  }
  const c = CROPS[p.seed], prog = plotProgress(p);
  if(prog >= 1){
    const mutTag = (p.muts&&p.muts.length) ? " "+(p.muts.map(k=>MUTATIONS[k]?MUTATIONS[k].emoji:"").join("")) : "";
    drawSign(sign, [{t:c.emoji+mutTag+" READY! x"+mutMult(p), c:"#8be948", f:"bold 34px sans-serif"},{t:"tap to harvest", c:"#e8f5d8", f:"26px sans-serif"}]);
  } else {
    const left = Math.ceil((p.plantedAt+p.growMs-Date.now())/1000);
    const mutTag = (p.muts&&p.muts.length) ? " "+(p.muts.map(k=>MUTATIONS[k]?MUTATIONS[k].emoji:"").join(""))+" x"+mutMult(p) : "";
    drawSign(sign, [{t:c.emoji+" "+Math.floor(prog*100)+"%", c:"#fff", f:"bold 34px sans-serif"},{t:left+"s left"+(p.watered?" 💧":"")+mutTag, c:"#9fd8ff", f:"26px sans-serif"}]);
  }
}
function spawnCropMesh(i){
  clearCropMesh(i);
  const p = state.plots[i];
  if(!p.seed || !p.unlocked) return;
  const tm = topMut(p);
  const mesh = buildCropMesh(p.seed, p.mutated, tm ? MUTATIONS[tm].color : undefined);
  cropSlots[i].add(mesh);
  plotGroups[i].mesh = mesh;
  // If a harvest pop animation is still running for this plot, drop it — the
  // new crop replaces it, so we must not let the pop try to remove this mesh.
  if(typeof popAnims !== "undefined"){
    for(let k=popAnims.length-1;k>=0;k--){
      if(popAnims[k].plotIdx === i) popAnims.splice(k,1);
    }
  }
}
function clearCropMesh(i){
  const mesh = plotGroups[i].mesh;
  if(mesh){ cropSlots[i].remove(mesh); plotGroups[i].mesh = null; }
}

const popAnims = [];
/* ================= MUTATION SYSTEM ================= */
function mutMult(p){
  let m = 1;
  (p.muts||[]).forEach(k=>{ if(MUTATIONS[k]) m *= MUTATIONS[k].mult; });
  return m;
}
function topMut(p){
  let best = null, bm = 0;
  (p.muts||[]).forEach(k=>{ if(MUTATIONS[k] && MUTATIONS[k].mult > bm){ bm = MUTATIONS[k].mult; best = k; } });
  return best;
}
function rollMutKey(){
  const keys = Object.keys(MUTATIONS).filter(k=>MUTATIONS[k].weight>0);
  let total = 0; keys.forEach(k=>total += MUTATIONS[k].weight);
  let r = Math.random()*total;
  for(const k of keys){ r -= MUTATIONS[k].weight; if(r<=0) return k; }
  return keys[0];
}
function dexCount(k){ return (state.dex && state.dex.muts && state.dex.muts[k]) || 0; }
function addMut(p, key, silent){
  if(!key || !MUTATIONS[key]) return null;
  if(!Array.isArray(p.muts)) p.muts = [];
  if(p.muts.includes(key) || p.muts.length >= MUT_MAX) return null;
  p.muts.push(key);
  p.mutated = true;
  state.dex.muts[key] = (state.dex.muts[key]||0)+1;
  if(!silent){
    const def = MUTATIONS[key];
    banner(def.emoji+" "+def.name.toUpperCase()+"! This crop is now worth x"+mutMult(p));
    addLog("Mutation: "+def.emoji+" "+def.name);
  }
  return key;
}
function refreshPlotVisualMuts(i){ refreshPlotVisual(i); }

function clickPlot(i){
  if(!gameStarted) return;
  const p = state.plots[i];
  if(!p.unlocked){
    buyNextPlot();
  } else if(!p.seed){
    const key = state.selectedSeed;
    if(!key){ banner("Pick a seed in the SEEDS shop first!"); return; }
    const c = CROPS[key];
    if(state.level < c.lvl){ banner("🔒 Reach level "+c.lvl+" to plant "+c.name); sfx.locked(); return; }
    if(state.coins < c.cost){ banner("Not enough coins for "+c.name+" (🪙 "+c.cost+")"); sfx.locked(); return; }
    state.coins -= c.cost;
    p.seed = key;
    p.plantedAt = Date.now();
    p.muts = [];
    p.mutated = false;
    p.watered = false;
    let growMs = c.growMs;
    if(weather && Date.now()<weather.until && WEATHER_EVENTS[weather.type]) growMs *= WEATHER_EVENTS[weather.type].growMult;
    growMs /= petBoost("growBonus");
    p.growMs = growMs;
    if(Math.random() < mutationChance()) addMut(p, rollMutKey());
    if(p.mutated){
      const pos = new THREE.Vector3(); plotGroups[i].group.getWorldPosition(pos);
      burstSparkles(pos.x, 2.5, pos.z, 0xffd94d);
    }
    state.counters.planted = (state.counters.planted||0)+1;
    questEvent("plant", 1);
    spawnCropMesh(i);
    addLog("Planted "+c.emoji+" "+c.name);
    sfx.plant();
  } else {
    const prog = plotProgress(p);
    if(prog >= 1){
      const c = CROPS[p.seed];
      const mm = mutMult(p);
      if(p.mutated){
        const mk = topMut(p) || "prime";
        state.invM[p.seed] = state.invM[p.seed] || {};
        state.invM[p.seed][mk] = (state.invM[p.seed][mk]||0) + 1;
      } else {
        state.inv[p.seed] = (state.inv[p.seed]||0) + 1;
      }
      state.harvested += 1;
      gainXP(c.xp);
      questEvent("harvest", 1, p.seed);
      questEvent("harvest", 1);          // "any kind" quests
      addLog("Harvested "+c.emoji+" "+c.name+(p.mutated ? " "+(p.muts||[]).map(k=>MUTATIONS[k]?MUTATIONS[k].emoji:"").join("")+" x"+mm : ""));
      const mesh = plotGroups[i].mesh;
      if(mesh){
        // detach immediately so a fast replant can't have its new mesh cleared
        // by the delayed cleanup below; the pop animation owns it from here.
        plotGroups[i].mesh = null;
        cropSlots[i].remove(mesh);
        popAnims.push({ mesh, t:0, plotIdx:i });
        const pos = new THREE.Vector3(); plotGroups[i].group.getWorldPosition(pos);
        burstSparkles(pos.x, 2, pos.z, p.mutated ? ((MUTATIONS[topMut(p)]||{}).color||0xffd94d) : 0x8be948);
      }
      p.seed=null; p.mutated=false; p.muts=[]; p.watered=false;
      sfx.harvest();
    } else if(!p.watered){
      p.watered = true;
      p.growMs = Math.max(3000, p.growMs - WATER_BONUS_MS);
      banner("💧 Watered! Growth sped up by 20s");
      state.counters.watered = (state.counters.watered||0)+1;
      questEvent("water", 1);
      addLog("Watered a "+CROPS[p.seed].emoji+" "+CROPS[p.seed].name);
      sfx.water();
    }
  }
  refreshPlotVisual(i);
  renderHUD();
  if(panelTab==="shop"||panelTab==="sell"||panelTab==="deals") renderPanel();
}

function sellItem(key){
  const have = state.inv[key]||0;
  const muts = state.invM[key]||{};
  const mutTotal = Object.values(muts).reduce((a,b)=>a+b,0);
  if(have<=0 && mutTotal<=0) return;
  const c = CROPS[key];
  const unit = Math.floor(c.sell * marketMult(key) * petBoost("sellBonus"));
  let earned = have * unit;
  for(const mk in muts){
    const mdef = MUTATIONS[mk]; if(!mdef) continue;
    earned += muts[mk] * Math.floor(unit * mdef.mult);
  }
  state.inv[key] = 0; state.invM[key] = {};
  gainCoins(earned);
  addLog("Sold "+(have+mutTotal)+"x "+c.emoji+" "+c.name+" for 🪙 "+fmt(earned));
  renderHUD(); renderPanel(); saveGame();
  sfx.sell();
}
function sellAll(){
  let total=0, items=0;
  const keys = new Set([...Object.keys(state.inv), ...Object.keys(state.invM||{})]);
  for(const k of keys){
    const qty = state.inv[k]||0;
    const unit = Math.floor(CROPS[k].sell*marketMult(k)*petBoost("sellBonus"));
    const muts = (state.invM&&state.invM[k])||{};
    let sub = qty*unit;
    for(const mk in muts){ const mdef = MUTATIONS[mk]; if(mdef) sub += muts[mk]*Math.floor(unit*mdef.mult); }
    const mutTotal = Object.values(muts).reduce((a,b)=>a+b,0);
    if(qty>0 || mutTotal>0){ total += sub; items += qty + mutTotal; state.inv[k]=0; state.invM[k]={}; }
  }
  if(items===0){ banner("Your barn is empty — harvest some crops first!"); return; }
  gainCoins(total);
  banner("💰 Sold "+items+" items for 🪙 "+fmt(total)+"!");
  addLog("Sold everything: +🪙 "+fmt(total));
  renderHUD(); renderPanel(); saveGame();
  sfx.sell();
}

/* ================= WEATHER ================= */
function maybeWeather(){
  if(weather || !gameStarted) return;
  if(Math.random()<0.4){
    const keys = Object.keys(WEATHER_EVENTS);
    const type = keys[Math.floor(Math.random()*keys.length)];
    const ev = WEATHER_EVENTS[type];
    weather = { type, until: Date.now()+ev.dur };
    if(type==="rain" || type==="storm"){
      makeRain();
      banner(ev.emoji+" "+ev.name+"! "+ev.desc);
      addLog(ev.name+" started "+ev.emoji);
    } else {
      banner(ev.emoji+" "+ev.name+"! "+ev.desc);
      addLog(ev.name+" "+ev.emoji);
    }
    state.plots.forEach((p,i)=>{
      if(!p.seed || plotProgress(p)>=1) return;
      if(ev.growMult !== 1){ p.growMs = Math.max(3000, p.growMs * ev.growMult); }
      if(ev.mut && Math.random() < 0.5){
        if(addMut(p, ev.mut)){ spawnCropMesh(i); const wp=plotGroups[i].worldPos; burstSparkles(wp.x, 2.5, wp.z, MUTATIONS[ev.mut].color); }
      }
      refreshPlotVisual(i);
    });
    renderWeather();
    setTimeout(()=>{
      weather=null;
      if(type==="rain" || type==="storm") removeRain();
      renderWeather();
    }, ev.dur);
  }
}
setInterval(maybeWeather, 18000);

/* lightning mutation during storms */
setInterval(()=>{
  if(!weather || weather.type!=="storm" || !gameStarted) return;
  if(Math.random()<0.3){
    // find a growing crop and mutate it
    const growing = state.plots.map((p,i)=>({p,i})).filter(x=>x.p.seed && plotProgress(x.p)<1 && x.p.muts && x.p.muts.length<MUT_MAX);
    if(growing.length){
      const pick = growing[Math.floor(Math.random()*growing.length)];
      const got = addMut(pick.p, "shocktouched");
      if(got){
        banner("⚡ LIGHTNING! A "+CROPS[pick.p.seed].emoji+" got SHOCKED — x"+mutMult(pick.p)+"!");
        addLog("⚡ Lightning shocked a "+CROPS[pick.p.seed].emoji);
        sfx.level();
        refreshPlotVisual(pick.i);
        spawnCropMesh(pick.i);
        const wp=plotGroups[pick.i].worldPos; burstSparkles(wp.x, 3, wp.z, 0xfff06e);
      }
    }
  }
}, 4000);
function renderWeather(){
  const wc=$("weatherChip");
  if(weather && Date.now()<weather.until){
    wc.style.display="flex";
    $("weatherTxt").textContent = weather.type==="rain" ? "🌧️ Rain" : "☀️ Sun Boost";
  } else wc.style.display="none";
}

/* ================= DAY / NIGHT ================= */
const cNight = new THREE.Color(0x0d1b3d), cDusk = new THREE.Color(0xffb27a), cDay = new THREE.Color(0x8ed4f5);
const tmpC = new THREE.Color();
function dayPhase(){ return (Date.now() % DAY_LENGTH_MS) / DAY_LENGTH_MS; }
function updateDayNight(){
  const ph = dayPhase();
  const ang = ph * Math.PI*2 - Math.PI/2;      // -π/2 at "sunrise-ish"
  const sunH = Math.sin(ang);                   // >0 day, <0 night
  const R = 130;
  sunBall.position.set(Math.cos(ang)*R*0.4, sunH*R*0.75+8, -60);
  moonBall.position.set(-Math.cos(ang)*R*0.4, -sunH*R*0.75+8, 60);

  const dayness = THREE.MathUtils.smoothstep(sunH, -0.12, 0.25);   // 0 night → 1 day
  const duskness = Math.max(0, 1 - Math.abs(sunH)*4);              // near horizon

  tmpC.copy(cNight).lerp(cDay, dayness).lerp(cDusk, duskness*0.65);
  scene.background.copy(tmpC);
  scene.fog.color.copy(tmpC);

  sunLight.intensity = 0.25 + dayness*1.5;
  sunLight.position.copy(sunBall.position);
  moonLight.intensity = (1-dayness)*0.35;
  hemi.intensity = 0.35 + dayness*0.6;
  stars.material.opacity = (1-dayness)*0.9;
  sunBall.visible = sunH > -0.25;
  moonBall.visible = sunH < 0.25;

  // fireflies & butterflies
  fireflies.material.opacity = (1-dayness)*0.95;
  butterflies.forEach(b=>{ b.userData.mat.opacity = dayness*0.95; b.visible = dayness>0.05; });

  const night = dayness < 0.3;
  $("clockTxt").textContent = night ? "🌙" : (duskness>0.5 ? "🌇" : "☀️");
}

