"use strict";
/* ================= HUD ================= */
function renderHUD(){
  $("coinsTxt").textContent = fmt(state.coins);
  $("lvlTxt").textContent = "Lv "+state.level+"  ("+state.xp+"/"+xpForLevel(state.level)+")";
  $("xpFill").style.width = Math.min(100, state.xp/xpForLevel(state.level)*100)+"%";
  $("harvTxt").textContent = state.harvested;
  const sel = state.selectedSeed;
  $("selectedTxt").textContent = sel ? ("Planting: "+CROPS[sel].emoji+" "+CROPS[sel].name+" (🪙 "+CROPS[sel].cost+") — tap a plot!") : "Select a seed in the SEEDS shop 🌱";
}

/* ================= PANELS ================= */
let panelTab = null;
function openPanel(tab){
  panelTab = (panelTab===tab) ? null : tab;
  document.querySelectorAll(".tabbtn").forEach(b=>b.classList.remove("active"));
  if(panelTab){
    $("panel").classList.add("open");
    if(panelTab==="shop") $("tabShop").classList.add("active");
    if(panelTab==="sell") $("tabSell").classList.add("active");
    if(panelTab==="deals") $("tabDeals").classList.add("active");
    if(panelTab==="gear") $("tabGear").classList.add("active");
    if(panelTab==="quest") $("tabQuest").classList.add("active");
    if(panelTab==="log")  $("tabLog").classList.add("active");
    sfx.click();
  } else {
    $("panel").classList.remove("open");
  }
  renderPanel();
}
function renderPanel(){
  const body=$("panelBody");
  if(!panelTab){ body.innerHTML=""; return; }
  if(panelTab==="shop"){
    $("panelTitle").textContent="🌱 Seed Shop";
    let html="";
    if(state.plots.length < MAX_PLOTS){
      const cost = nextPlotCost();
      const locked = state.coins < cost;
      html += `<button class="shopItem landItem ${locked?'locked':''}" id="buyLandBtn">
        <span class="emoji">🏞️</span>
        <span class="info">
          <span class="nm">Claim More Land</span><br>
          <span class="meta">Expand your farm — plot ${state.plots.length+1} of ${MAX_PLOTS}</span>
        </span>
        <span class="price">🪙 ${fmt(cost)}</span>
      </button>`;
    } else {
      html += `<div class="mktNote">🌍 You've claimed every plot in the valley — ${MAX_PLOTS} farms strong!</div>`;
    }
    for(const key in CROPS){
      const c=CROPS[key];
      const locked = state.level < c.lvl;
      const sel = state.selectedSeed===key;
      const m = marketMult(key);
      const mCls = m>=1.15?"mktUp":(m<=0.85?"mktDown":"");
      const mIco = m>=1.15?"📈":(m<=0.85?"📉":"➡️");
      html += `<button class="shopItem ${locked?'locked':''} ${sel?'sel':''}" data-seed="${key}">
        <span class="emoji">${c.emoji}</span>
        <span class="info">
          <span class="nm">${c.name}</span><br>
          <span class="meta">${locked ? "🔒 Level "+c.lvl : "grows "+Math.round(c.growMs/1000)+"s · sells <span class='"+mCls+"'>"+mIco+" 🪙"+fmt(Math.floor(c.sell*m))+"</span>"}</span>
        </span>
        <span class="price">🪙 ${fmt(c.cost)}</span>
      </button>`;
    }
    body.innerHTML = html;
    const land = $("buyLandBtn");
    if(land) land.addEventListener("click", buyNextPlot);
    body.querySelectorAll("[data-seed]").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        const key=btn.dataset.seed;
        if(state.level < CROPS[key].lvl){ banner("🔒 Reach level "+CROPS[key].lvl+" first!"); sfx.locked(); return; }
        state.selectedSeed = key;
        renderPanel(); renderHUD(); saveGame();
        sfx.click();
        banner(CROPS[key].emoji+" "+CROPS[key].name+" selected — tap a plot to plant!");
      });
    });
  }
  else if(panelTab==="sell"){
    $("panelTitle").textContent="🪙 Sell Barn";
    const nextIn = Math.max(0, Math.ceil((state.market.nextUpdate-Date.now())/1000));
    let html = `<div id="marketNote">📈 <b>Live market!</b> Prices shift every minute. Next refresh in ${nextIn}s. Sell when it's 📈 high!</div>`;
    let any=false;
    for(const key in CROPS){
      const qty = state.inv[key]||0;
      const muts = state.invM[key]||{};
      const mutTotal = Object.values(muts).reduce((a,b)=>a+b,0);
      if(qty<=0 && mutTotal<=0) continue;
      any=true;
      const c=CROPS[key];
      const unit = Math.floor(c.sell*marketMult(key)*petBoost("sellBonus"));
      const m = marketMult(key);
      const mIco = m>=1.15?"📈":(m<=0.85?"📉":"➡️");
      let sub=qty*unit;
      let mutTxt="";
      for(const mk in muts){
        const mdef=MUTATIONS[mk]; if(!mdef||!muts[mk]) continue;
        const mu=Math.floor(unit*mdef.mult);
        sub += muts[mk]*mu;
        mutTxt += ` · ${mdef.emoji}x${muts[mk]} @🪙${fmt(mu)}`;
      }
      html += `<div class="sellRow">
        <span class="emoji">${c.emoji}</span>
        <span class="info"><span class="nm">${c.name}</span><br><span class="amt">x${qty}${mutTxt?" + muts":""} · ${mIco} 🪙 ${fmt(unit)} each${mutTxt}</span></span>
        <button class="sellBtn" data-sell="${key}">Sell all (+🪙 ${fmt(sub)})</button>
      </div>`;
    }
    if(!any) html += `<div class="empty">Barn is empty 🌾<br>Harvest crops from your garden and they'll appear here to sell.</div>`;
    else html += `<button id="sellAllBtn">💰 SELL EVERYTHING</button>`;
    body.innerHTML = html;
    body.querySelectorAll(".sellBtn").forEach(btn=>{
      btn.addEventListener("click", ()=>sellItem(btn.dataset.sell));
    });
    const sa=$("sellAllBtn");
    if(sa) sa.addEventListener("click", sellAll);
  }
  else if(panelTab==="deals"){
    $("panelTitle").textContent="🐾 Deals — Sprinklers & Pets";
    let html = `<div class="mktNote">💦 <b>Sprinklers</b> auto-water their plot so crops never wait. 🐾 <b>Pets</b> (max ${PET_MAX}) wander your farm and boost mutations, sell prices & growth!</div>`;
    html += `<div class="dealHead">💦 Sprinklers</div>`;
    for(const key in SPRINKLERS){
      const sp = SPRINKLERS[key];
      const locked = state.level < sp.lvl;
      const owned = state.sprinklers.filter(v=>v===key).length;
      html += `<button class="shopItem ${locked?'locked':''}" data-sprk="${key}">
        <span class="emoji">${sp.emoji}</span>
        <span class="info">
          <span class="nm">${sp.name}</span><br>
          <span class="meta">${locked ? "🔒 Level "+sp.lvl : sp.desc+" · owned: "+owned}</span>
        </span>
        <span class="price">🪙 ${fmt(sp.cost)}</span>
      </button>`;
    }
    html += `<div class="dealHead">🥚 Pet Eggs</div>`;
    for(const key in EGGS){
      const eg = EGGS[key];
      const locked = state.level < eg.lvl;
      const names = Object.keys(eg.weights).map(k=>PETS[k]?PETS[k].emoji:"?").join(" ");
      html += `<button class="shopItem ${locked?'locked':''}" data-egg="${key}">
        <span class="emoji">${eg.emoji}</span>
        <span class="info">
          <span class="nm">${eg.name}</span><br>
          <span class="meta">${locked ? "🔒 Level "+eg.lvl : "Hatch a random pet: "+names}</span>
        </span>
        <span class="price">🪙 ${fmt(eg.cost)}</span>
      </button>`;
    }
    html += `<div class="dealHead">🧪 Gear</div>`;
    for(const key in GEAR){
      const gr = GEAR[key];
      const locked = state.level < gr.lvl;
      const owned = (state.gear&&state.gear[key])||0;
      html += `<button class="shopItem ${locked?'locked':''}" data-gear="${key}">
        <span class="emoji">${gr.emoji}</span>
        <span class="info">
          <span class="nm">${gr.name}</span><br>
          <span class="meta">${locked ? "🔒 Level "+gr.lvl : gr.desc+" · owned: "+owned}</span>
        </span>
        <span class="price">🪙 ${fmt(gr.cost)}</span>
      </button>`;
    }
    html += `<div class="dealHead">🐾 Pets (${state.pets.length}/${PET_MAX})</div>`;
    for(const key in PETS){
      const pt = PETS[key];
      const locked = state.level < pt.lvl;
      const owned = state.pets.filter(k=>k===key).length;
      html += `<button class="shopItem ${locked?'locked':''}" data-pet="${key}">
        <span class="emoji">${pt.emoji}</span>
        <span class="info">
          <span class="nm">${pt.name}</span><br>
          <span class="meta">${locked ? "🔒 Level "+pt.lvl : pt.desc+" · owned: "+owned}</span>
        </span>
        <span class="price">🪙 ${fmt(pt.cost)}</span>
      </button>`;
    }
    body.innerHTML = html;
    body.querySelectorAll("[data-sprk]").forEach(btn=>btn.addEventListener("click", ()=>buySprinkler(btn.dataset.sprk)));
    body.querySelectorAll("[data-pet]").forEach(btn=>btn.addEventListener("click", ()=>buyPet(btn.dataset.pet)));
    body.querySelectorAll("[data-egg]").forEach(btn=>btn.addEventListener("click", ()=>buyEgg(btn.dataset.egg)));
    body.querySelectorAll("[data-gear]").forEach(btn=>btn.addEventListener("click", ()=>buyGear(btn.dataset.gear)));
  }
  else if(panelTab==="quest"){
    $("panelTitle").textContent="📜 Quests";
    let html="";
    state.quests.forEach(q=>{
      const def = questDef(q.pid);
      if(!def) return;
      const e = def.crop ? CROPS[def.crop].emoji : "🌱";
      html += `<div class="questCard ${q.done?'done':''}">
        <div class="qdesc">${e} ${def.desc(e)}</div>
        <div class="qmeta">${q.done ? "✅ Done! Reward paid" : q.progress+" / "+def.n+" · reward 🪙 "+def.reward}</div>
        <div class="qbar"><div class="qfill" style="width:${Math.min(100,q.progress/def.n*100)}%"></div></div>
      </div>`;
    });
    body.innerHTML = html;
  }
  else if(panelTab==="gear"){
    $("panelTitle").textContent="🎒 Gear & Dex";
    let html = `<div class="dealHead">🎒 Your Gear</div>`;
    let anyGear=false;
    for(const key in GEAR){
      const n = (state.gear&&state.gear[key])||0;
      if(n<=0) continue;
      anyGear=true;
      const gr=GEAR[key];
      html += `<div class="sellRow">
        <span class="emoji">${gr.emoji}</span>
        <span class="info"><span class="nm">${gr.name}</span><br><span class="amt">x${n} · ${gr.desc}</span></span>
        <button class="sellBtn" data-use="${key}">Use</button>
      </div>`;
    }
    if(!anyGear) html += `<div class="empty">No gear yet — buy tonics, sprays & charms in the DEALS shop.</div>`;
    if(state.charmUntil > Date.now()){
      const left = Math.ceil((state.charmUntil-Date.now())/1000);
      html += `<div class="mktNote">🍀 Lucky Charm active — mutation chance x2 for ${left}s more!</div>`;
    }
    const dexTotal = Object.keys(MUTATIONS).filter(k=>MUTATIONS[k].weight>0).length;
    html += `<div class="dealHead">✨ Mutation Dex (${Object.keys(state.dex.muts).length}/${dexTotal})</div>`;
    for(const key in MUTATIONS){
      const md = MUTATIONS[key];
      if(md.weight<=0) continue;
      const found = dexCount(key);
      html += `<div class="dexRow ${found?'found':''}">
        <span>${md.emoji} <b>${md.name}</b></span>
        <span class="dexMeta">x${md.mult} value · ${found?("found x"+found):"not yet"}</span>
      </div>`;
    }
    body.innerHTML = html;
    body.querySelectorAll("[data-use]").forEach(btn=>btn.addEventListener("click", ()=>useGear(btn.dataset.use)));
  }
  else {
    $("panelTitle").textContent="📒 Log";
    body.innerHTML = logs.length ? logs.map(l=>`<div class="logLine">${l}</div>`).join("") : `<div class="empty">No activity yet.</div>`;
  }
}
$("tabShop").addEventListener("click", ()=>openPanel("shop"));
$("tabSell").addEventListener("click", ()=>openPanel("sell"));
$("tabDeals").addEventListener("click", ()=>openPanel("deals"));
$("tabGear").addEventListener("click", ()=>openPanel("gear"));
$("tabQuest").addEventListener("click", ()=>openPanel("quest"));
$("tabLog").addEventListener("click", ()=>openPanel("log"));
$("panelClose").addEventListener("click", ()=>openPanel(panelTab));

/* ================= INPUT ================= */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointers = new Map();
let pinchDist = 0;
let downInfo = null;

renderer.domElement.addEventListener("pointerdown", e=>{
  try{ renderer.domElement.setPointerCapture(e.pointerId); }catch(err){}
  pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if(pointers.size===1){
    downInfo = { x:e.clientX, y:e.clientY, t:Date.now(), moved:false };
  } else if(pointers.size===2){
    const [a,b]=[...pointers.values()];
    pinchDist = Math.hypot(a.x-b.x, a.y-b.y);
    downInfo = null;
  }
});
renderer.domElement.addEventListener("pointermove", e=>{
  if(!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
  if(pointers.size===1){
    const dx = e.clientX-prev.x, dy = e.clientY-prev.y;
    if(downInfo && Math.hypot(e.clientX-downInfo.x, e.clientY-downInfo.y) > 8) downInfo.moved=true;
    orbit.theta -= dx*0.005;
    orbit.phi   -= dy*0.005;
  } else if(pointers.size===2){
    const [a,b]=[...pointers.values()];
    const d = Math.hypot(a.x-b.x, a.y-b.y);
    if(pinchDist>0){ orbit.dist *= pinchDist/d; }
    pinchDist = d;
  }
});
function endPointer(e){
  const wasTap = downInfo && !downInfo.moved && (Date.now()-downInfo.t)<500 && pointers.size===1;
  pointers.delete(e.pointerId);
  if(pointers.size<2) pinchDist=0;
  if(wasTap){
    ndc.x = (e.clientX/innerWidth)*2-1;
    ndc.y = -(e.clientY/innerHeight)*2+1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickables);
    if(hits.length) clickPlot(hits[0].object.userData.plotIdx);
  }
  if(pointers.size===0) downInfo=null;
}
renderer.domElement.addEventListener("pointerup", endPointer);
renderer.domElement.addEventListener("pointercancel", endPointer);
renderer.domElement.addEventListener("wheel", e=>{
  e.preventDefault();
  orbit.dist *= (1 + Math.sign(e.deltaY)*0.08);
}, { passive:false });
addEventListener("keydown", e=>{
  const s=0.06;
  if(e.key==="ArrowLeft") orbit.theta+=s;
  if(e.key==="ArrowRight") orbit.theta-=s;
  if(e.key==="ArrowUp") orbit.phi-=s*0.5;
  if(e.key==="ArrowDown") orbit.phi+=s*0.5;
});

addEventListener("resize", ()=>{
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  checkOrientation();
});

