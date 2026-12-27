"use strict";
/* ================= STATE ================= */
const defaultState = () => ({
  coins:50, xp:0, level:1, harvested:0, earnedTotal:0,
  selectedSeed:"carrot",
  plots:Array.from({length:PLOT_COUNT},(_,i)=>({ unlocked:i<PLOT_UNLOCK_START, seed:null, plantedAt:0, mutated:false, watered:false, growMs:0 })),
  inv:{},
  quests:pickQuests(3),
  market:{ mult:{}, nextUpdate:Date.now()+MARKET_EVERY_MS },
  counters:{ planted:0, watered:0 },
  sprinklers:Array(PLOT_COUNT).fill(null),
  pets:[],
  seenMenu:false,
});
function pickQuests(n){
  const pool = QUEST_POOL.slice();
  const out = [];
  while(out.length<n && pool.length){
    const q = pool.splice(Math.floor(Math.random()*pool.length),1)[0];
    out.push({ pid:q.pid, progress:0, done:false });
  }
  return out;
}
const questDef = pid => QUEST_POOL.find(q=>q.pid===pid);

let state = defaultState();
let weather = null;
let logs = [];
let gameStarted = false;

/* ================= HELPERS ================= */
const $ = id => document.getElementById(id);
const fmt = n => n>=1e6 ? (n/1e6).toFixed(1)+"M" : n>=10000 ? (n/1000).toFixed(1)+"k" : String(Math.floor(n));
const xpForLevel = lvl => Math.floor(50*Math.pow(lvl,1.6));
const plotUnlockCost = idx => Math.floor(100*Math.pow(2.2, idx-PLOT_UNLOCK_START));
const mutationChance = () => MUTATION_CHANCE * ((weather && weather.type==="sun" && Date.now()<weather.until) ? 2 : 1) * petBoost("mut");
/* petBoost(kind): kind = "mut" | "sellBonus" | "growBonus" — multiplier from adopted pets */
function petBoost(kind){
  let v = 1;
  state.pets.forEach(key=>{
    const def = PETS[key];
    if(!def) return;
    if(kind==="mut") v += def.mut;
    if(kind==="sellBonus") v += def.sellBonus;
    if(kind==="growBonus") v += def.growBonus;
  });
  return v;
}
const addLog = msg => { logs.unshift(msg); logs = logs.slice(0,6); if(panelTab==="log") renderPanel(); };
function banner(msg, ms=2600){ const b=$("banner"); b.textContent=msg; b.classList.add("show"); clearTimeout(banner._t); banner._t=setTimeout(()=>b.classList.remove("show"),ms); }

