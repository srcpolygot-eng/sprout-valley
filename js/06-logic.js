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
    drawSign(sign, [{t:c.emoji+" READY!", c:"#8be948", f:"bold 36px sans-serif"},{t:"tap to harvest", c:"#e8f5d8", f:"26px sans-serif"}]);
  } else {
    const left = Math.ceil((p.plantedAt+p.growMs-Date.now())/1000);
    drawSign(sign, [{t:c.emoji+" "+Math.floor(prog*100)+"%", c:"#fff", f:"bold 34px sans-serif"},{t:left+"s left"+(p.watered?" 💧":""), c:"#9fd8ff", f:"26px sans-serif"}]);
  }
}
function spawnCropMesh(i){
  clearCropMesh(i);
  const p = state.plots[i];
  if(!p.seed || !p.unlocked) return;
  const mesh = buildCropMesh(p.seed, p.mutated);
  cropSlots[i].add(mesh);
  plotGroups[i].mesh = mesh;
}
function clearCropMesh(i){
  const mesh = plotGroups[i].mesh;
  if(mesh){ cropSlots[i].remove(mesh); plotGroups[i].mesh = null; }
}

const popAnims = [];
function clickPlot(i){
  if(!gameStarted) return;
  const p = state.plots[i];
  if(!p.unlocked){
    const cost = plotUnlockCost(i);
    if(state.coins >= cost){
      state.coins -= cost;
      p.unlocked = true;
      banner("🎉 New plot unlocked!");
      addLog("Unlocked plot "+(i+1)+" for "+fmt(cost)+" coins");
      sfx.harvest();
    } else {
      banner("Need 🪙 "+fmt(cost)+" to unlock this plot");
      sfx.locked();
    }
  } else if(!p.seed){
    const key = state.selectedSeed;
    if(!key){ banner("Pick a seed in the SEEDS shop first!"); return; }
    const c = CROPS[key];
    if(state.level < c.lvl){ banner("🔒 Reach level "+c.lvl+" to plant "+c.name); sfx.locked(); return; }
    if(state.coins < c.cost){ banner("Not enough coins for "+c.name+" (🪙 "+c.cost+")"); sfx.locked(); return; }
    state.coins -= c.cost;
    p.seed = key;
    p.plantedAt = Date.now();
    p.mutated = Math.random() < mutationChance();
    p.watered = false;
    let growMs = c.growMs;
    if(weather && weather.type==="rain" && Date.now()<weather.until) growMs *= 0.5;
    growMs /= petBoost("growBonus");
    p.growMs = growMs;
    if(p.mutated){
      banner("✨ MUTATION! This "+c.name+" will be worth 2x!");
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
      const qty = p.mutated ? 2 : 1;
      state.inv[p.seed] = (state.inv[p.seed]||0) + qty;
      state.harvested += qty;
      gainXP(c.xp);
      questEvent("harvest", 1, p.seed);
      questEvent("harvest", 1);          // "any kind" quests
      addLog("Harvested "+c.emoji+" "+c.name+(p.mutated?" ✨x2":""));
      const mesh = plotGroups[i].mesh;
      if(mesh){
        popAnims.push({ mesh, t:0 });
        const pos = new THREE.Vector3(); plotGroups[i].group.getWorldPosition(pos);
        burstSparkles(pos.x, 2, pos.z, p.mutated?0xffd94d:0x8be948);
      }
      p.seed=null; p.mutated=false; p.watered=false;
      setTimeout(()=>{ clearCropMesh(i); }, 350);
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
  if(have<=0) return;
  const c = CROPS[key];
  const unit = Math.floor(c.sell * marketMult(key) * petBoost("sellBonus"));
  const earned = have * unit;
  state.inv[key] = 0;
  gainCoins(earned);
  addLog("Sold "+have+"x "+c.emoji+" "+c.name+" for 🪙 "+fmt(earned));
  renderHUD(); renderPanel(); saveGame();
  sfx.sell();
}
function sellAll(){
  let total=0, items=0;
  for(const k in state.inv){
    const qty = state.inv[k]||0;
    if(qty>0){ total += qty*Math.floor(CROPS[k].sell*marketMult(k)*petBoost("sellBonus")); items += qty; state.inv[k]=0; }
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
  if(Math.random()<0.35){
    const type = Math.random()<0.5 ? "rain" : "sun";
    weather = { type, until: Date.now()+18000 };
    if(type==="rain"){
      makeRain();
      banner("🌧️ Rain! Growing crops are 50% closer to harvest!");
      addLog("Rain started ☔");
      state.plots.forEach((p,i)=>{ if(p.seed && plotProgress(p)<1){ p.growMs *= 0.5; refreshPlotVisual(i); } });
    } else {
      banner("☀️ Sunshine! Mutation chance doubled — plant now!");
      addLog("Sunshine ☀️");
    }
    renderWeather();
    setTimeout(()=>{
      weather=null;
      if(type==="rain") removeRain();
      renderWeather();
    }, 18000);
  }
}
setInterval(maybeWeather, 20000);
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

