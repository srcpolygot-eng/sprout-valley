"use strict";
/* ================= SOUND (procedural WebAudio) ================= */
let AC = null;
function beep(freq, dur=0.1, type="sine", vol=0.16, when=0){
  try{
    if(!AC) AC = new (window.AudioContext||window.webkitAudioContext)();
    const t = AC.currentTime + when;
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t+dur);
    o.connect(g); g.connect(AC.destination);
    o.start(t); o.stop(t+dur+0.02);
  }catch(e){}
}
const sfx = {
  plant:  ()=>beep(420,0.12,"triangle"),
  water:  ()=>{ beep(300,0.1,"sine"); beep(380,0.1,"sine",0.12,0.09); },
  harvest:()=>{ beep(520,0.09,"triangle"); beep(660,0.12,"triangle",0.16,0.08); },
  sell:   ()=>{ beep(700,0.08,"square",0.08); beep(880,0.1,"square",0.08,0.07); beep(1050,0.14,"square",0.08,0.14); },
  level:  ()=>{ [523,659,784,1046].forEach((f,i)=>beep(f,0.14,"triangle",0.14,i*0.11)); },
  quest:  ()=>{ beep(600,0.1,"sine",0.14); beep(900,0.16,"sine",0.14,0.09); },
  click:  ()=>beep(500,0.05,"sine",0.08),
  locked: ()=>beep(160,0.18,"sawtooth",0.1),
};

/* ================= XP / QUESTS / MARKET ================= */
function gainXP(n){
  state.xp += n;
  while(state.xp >= xpForLevel(state.level)){
    state.xp -= xpForLevel(state.level);
    state.level++;
    banner("⬆️ Level "+state.level+"! New seeds may be unlocked!");
    addLog("Reached level "+state.level);
    sfx.level();
  }
  renderHUD();
}
function gainCoins(n){
  state.coins += n;
  state.earnedTotal += n;
  questEvent("earn", n);
  renderHUD();
}
function questEvent(type, amount, cropKey){
  let changed=false, completed=false;
  state.quests.forEach(q=>{
    if(q.done) return;
    const def = questDef(q.pid);
    if(!def || def.type!==type) return;
    if(type==="harvest" && def.crop && def.crop!==cropKey && def.n!==8) {} // "any" quests have no crop field
    if(type==="harvest" && def.crop && def.crop!==cropKey) return;
    q.progress = Math.min(def.n, q.progress + (type==="earn" ? amount : 1));
    changed = true;
    if(q.progress >= def.n){
      q.done = true; completed = true;
      state.coins += def.reward; state.earnedTotal += def.reward;
      banner("📜 Quest complete! +🪙 "+def.reward);
      addLog("Quest done: "+def.desc(CROPS[def.crop]?CROPS[def.crop].emoji:"")+" (+"+def.reward+")");
      sfx.quest();
      setTimeout(()=>{ // replace completed quest
        const fresh = pickQuest( state.quests.map(x=>x.pid) );
        const idx = state.quests.findIndex(x=>x.pid===q.pid);
        if(idx>=0) state.quests[idx] = fresh;
        if(panelTab==="quest") renderPanel();
        updateQuestBadge();
      }, 2200);
    }
  });
  if(changed && panelTab==="quest") renderPanel();
  updateQuestBadge();
  return completed;
}
function pickQuest(exclude){
  const pool = QUEST_POOL.filter(q=>!exclude.includes(q.pid));
  const q = pool[Math.floor(Math.random()*pool.length)] || QUEST_POOL[0];
  return { pid:q.pid, progress:0, done:false };
}
function updateQuestBadge(){
  const ready = state.quests.filter(q=>q.done).length;
  const b = $("qBadge");
  b.style.display = ready ? "inline-block" : "none";
  b.textContent = ready;
}
function updateMarket(){
  for(const k in CROPS) state.market.mult[k] = 0.7 + Math.random()*0.9;
  state.market.nextUpdate = Date.now() + MARKET_EVERY_MS;
}
function marketMult(k){ return (state.market.mult && state.market.mult[k]) || 1; }
setInterval(()=>{ if(gameStarted){ updateMarket(); addLog("📈 Market prices refreshed!"); if(panelTab==="sell"||panelTab==="shop"||panelTab==="deals") renderPanel(); } }, MARKET_EVERY_MS);

function saveGame(){ try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }catch(e){} }
function loadGame(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(raw){
      const s = JSON.parse(raw);
      if(s && s.plots && s.plots.length>=START_PLOTS && s.plots.length<=MAX_PLOTS){
        state = Object.assign(defaultState(), s);
        if(!state.market || !state.market.mult) updateMarket();
        if(!state.quests || !state.quests.length) state.quests = pickQuests(3);
        // migration: keep the contiguous run of plots you actually own (drops locked extras),
        // validate sprinklers + pets, add mutant inventory
        {
          let keep = 0;
          while(keep < state.plots.length && state.plots[keep].unlocked && keep < MAX_PLOTS) keep++;
          state.plots = state.plots.slice(0, Math.max(START_PLOTS, keep));
          state.plots.forEach(p=>{ if(!Array.isArray(p.muts)) p.muts = p.mutated ? ["prime"] : []; });
          const oldInvM = (state.invM && typeof state.invM === "object") ? state.invM : {};
          state.invM = {};
          for(const k in oldInvM){
            if(typeof oldInvM[k] === "number"){ if(oldInvM[k] > 0) state.invM[k] = { prime: oldInvM[k] }; }
            else if(oldInvM[k] && typeof oldInvM[k] === "object") state.invM[k] = Object.assign({}, oldInvM[k]);
          }
          if(!state.gear || typeof state.gear !== "object") state.gear = { fert:0, spray:0, charm:0 };
          if(typeof state.charmUntil !== "number") state.charmUntil = 0;
          if(!state.dex || !state.dex.muts) state.dex = { muts:{} };
          const spr = Array.isArray(state.sprinklers) ? state.sprinklers : [];
          state.sprinklers = Array.from({length:MAX_PLOTS}, (_,i)=> (spr[i] && SPRINKLERS[spr[i]]) ? spr[i] : null);
          state.pets = (Array.isArray(state.pets) ? state.pets : []).filter(k => PETS[k]).slice(0, PET_MAX);
        }
        return true;
      }
    }
  }catch(e){}
  return false;
}
const hasSave = () => { try{ return !!localStorage.getItem(SAVE_KEY); }catch(e){ return false; } };

