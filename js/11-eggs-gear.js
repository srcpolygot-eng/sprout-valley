"use strict";
/* ================= EGGS & GEAR ================= */

function rollEggPet(eggKey){
  const eg = EGGS[eggKey];
  if(!eg) return null;
  const keys = Object.keys(eg.weights);
  let total = 0; keys.forEach(k=>total += eg.weights[k]);
  let r = Math.random()*total;
  for(const k of keys){ r -= eg.weights[k]; if(r<=0) return k; }
  return keys[keys.length-1];
}

function buyEgg(key){
  const eg = EGGS[key];
  if(!eg) return;
  if(state.level < eg.lvl){ banner("🔒 Reach level "+eg.lvl+" to buy the "+eg.name); sfx.locked(); return; }
  if(state.coins < eg.cost){ banner("Not enough coins — "+eg.name+" costs 🪙 "+fmt(eg.cost)); sfx.locked(); return; }
  if(state.pets.length >= PET_MAX){ banner("🐾 Your pets are full (max "+PET_MAX+")! Sell or make room first."); sfx.locked(); return; }
  state.coins -= eg.cost;
  const petKey = rollEggPet(key);
  const def = PETS[petKey];
  state.pets.push(petKey);
  spawnPetEntity(petKey);
  questEvent("pet", 1);
  banner(eg.emoji+" "+eg.name+" hatched a "+def.emoji+" "+def.name+"!");
  addLog("Hatched "+def.emoji+" "+def.name+" from a "+eg.name);
  renderHUD(); renderPanel(); saveGame();
  sfx.level();
}

function buyGear(key){
  const gr = GEAR[key];
  if(!gr) return;
  if(state.level < gr.lvl){ banner("🔒 Reach level "+gr.lvl+" to buy the "+gr.name); sfx.locked(); return; }
  if(state.coins < gr.cost){ banner("Not enough coins — "+gr.name+" costs 🪙 "+fmt(gr.cost)); sfx.locked(); return; }
  state.coins -= gr.cost;
  state.gear[key] = (state.gear[key]||0)+1;
  banner(gr.emoji+" Bought "+gr.name+"!");
  addLog("Bought "+gr.emoji+" "+gr.name);
  renderHUD(); renderPanel(); saveGame();
  sfx.click();
}

function useGear(key){
  const gr = GEAR[key];
  if(!gr || (state.gear[key]||0) <= 0){ banner("No "+(gr?gr.name:"item")+" left — buy one in DEALS!"); sfx.locked(); return; }

  if(key==="fert"){
    let hit = 0;
    state.plots.forEach((p,i)=>{
      if(p.seed && plotProgress(p) < 1){
        p.growMs = Math.max(3000, p.growMs - 30000);
        hit++;
        refreshPlotVisual(i);
      }
    });
    if(!hit){ banner("🧪 Nothing is growing right now — the tonic fizzes uselessly!"); return; }
    banner("🧪 Growth Tonic! "+hit+" crop"+(hit>1?"s":"")+" lost 30s of grow time!");
    addLog("Used Growth Tonic on "+hit+" crops");
  }
  else if(key==="spray"){
    // nearest growing crop to the player
    let best = -1, bestD = Infinity;
    const px = player.group ? player.group.position.x : 0;
    const pz = player.group ? player.group.position.z : 0;
    state.plots.forEach((p,i)=>{
      if(!p.seed || plotProgress(p) >= 1) return;
      if(!p.muts || p.muts.length >= MUT_MAX) return;
      const wp = plotGroups[i].worldPos;
      const d = Math.hypot(wp.x-px, wp.z-pz);
      if(d < bestD){ bestD = d; best = i; }
    });
    if(best < 0){ banner("🧴 No growing crop nearby to spray!"); return; }
    const k = rollMutKey();
    const got = addMut(state.plots[best], k);
    if(got){
      spawnCropMesh(best);
      const wp = plotGroups[best].worldPos;
      burstSparkles(wp.x, 2.5, wp.z, MUTATIONS[k].color);
      banner("🧴 Sprayed! "+MUTATIONS[k].emoji+" "+MUTATIONS[k].name+" applied (x"+mutMult(state.plots[best])+")");
      addLog("Mutation Spray: "+MUTATIONS[k].name);
    } else {
      banner("🧴 That crop is already fully mutated!");
    }
  }
  else if(key==="charm"){
    state.charmUntil = Date.now() + 60000;
    banner("🍀 Lucky Charm! Mutation chance x2 for 60 seconds!");
    addLog("Lucky Charm activated");
  }

  state.gear[key]--;
  renderHUD(); renderPanel(); saveGame();
  sfx.harvest();
}

/* charm expiry banner */
setInterval(()=>{
  if(gameStarted && state.charmUntil && Date.now() >= state.charmUntil && !state._charmNoted){
    state._charmNoted = true;
    banner("🍀 Lucky Charm faded.");
    setTimeout(()=>{ state._charmNoted = false; }, 5000);
  }
}, 2000);
