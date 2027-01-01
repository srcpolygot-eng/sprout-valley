"use strict";
/* ================= DATA ================= */
const CROPS = {
  carrot:     { name:"Carrot",       emoji:"🥕", cost:10,    sell:20,     growMs:15000,  xp:5,   lvl:1  },
  strawberry: { name:"Strawberry",   emoji:"🍓", cost:25,    sell:50,     growMs:25000,  xp:8,   lvl:2  },
  tomato:     { name:"Tomato",       emoji:"🍅", cost:60,    sell:120,    growMs:40000,  xp:12,  lvl:3  },
  corn:       { name:"Corn",         emoji:"🌽", cost:120,   sell:240,    growMs:60000,  xp:18,  lvl:5  },
  watermelon: { name:"Watermelon",   emoji:"🍉", cost:250,   sell:500,    growMs:90000,  xp:26,  lvl:7  },
  pineapple:  { name:"Pineapple",    emoji:"🍍", cost:500,   sell:1000,   growMs:120000, xp:36,  lvl:9  },
  sunflower:  { name:"Sunflower",    emoji:"🌻", cost:900,   sell:1800,   growMs:160000, xp:48,  lvl:11 },
  dragonfruit:{ name:"Dragon Fruit", emoji:"🐉", cost:2000,  sell:4000,   growMs:220000, xp:65,  lvl:13 },
  goldenrose: { name:"Golden Rose",  emoji:"🌹", cost:5000,  sell:20000,  growMs:300000, xp:100, lvl:15 },
};
const MUTATION_CHANCE = 0.08;
const MUT_MULT = 3;            // mutant crops sell for 3x
const START_PLOTS = 4;         // your garden starts here
const MAX_PLOTS = 20;          // the whole valley is yours eventually
const WATER_BONUS_MS = 20000;
const WORLD_SIZE = 160;        // half-width of the explorable world
const PLOT_SPACING = 14;       // distance between plots in the field
const PLAYER_SPEED = 8;        // units per second
const isCoarse = (typeof matchMedia !== "undefined" && matchMedia("(pointer:coarse)").matches) || (typeof window !== "undefined" && "ontouchstart" in window);
const DAY_LENGTH_MS = 150000;           // full day/night cycle: 2.5 min
const MARKET_EVERY_MS = 60000;
/* ================= WEATHER EVENTS ================= */
const WEATHER_EVENTS = {
  rain:     { name:"Rain",         emoji:"🌧️", dur:18000, mutMult:1,   growMult:0.5, mut:"wet",         desc:"Crops grow 50% faster & turn WET" },
  sun:      { name:"Sunshine",     emoji:"☀️", dur:18000, mutMult:2,   growMult:1,   mut:null,          desc:"Mutation chance doubled" },
  storm:    { name:"Thunderstorm", emoji:"⛈️", dur:22000, mutMult:1.5, growMult:0.7, mut:"shocktouched", desc:"Lightning SHOCKS crops (4x)!" },
  rainbow:  { name:"Rainbow",      emoji:"🌈", dur:15000, mutMult:3,   growMult:1,   mut:null,          desc:"Triple mutation chance!" },
  frost:    { name:"Frost",        emoji:"❄️", dur:18000, mutMult:1.5, growMult:0.8, mut:"chilled",     desc:"Crops turn CHILLED (2x)" },
  gale:     { name:"Gale",         emoji:"🌪️", dur:16000, mutMult:1.5, growMult:1.2, mut:"windstruck",  desc:"Wind turns crops WINDSTRUCK (2x)" },
  beeswarm: { name:"Bee Swarm",    emoji:"🐝", dur:16000, mutMult:2,   growMult:1,   mut:"pollinated",  desc:"Bees POLLINATE crops (3x)" },
  sandstorm:{ name:"Sandstorm",    emoji:"🏜️", dur:16000, mutMult:1.5, growMult:0.9, mut:"sandy",       desc:"Sand turns crops SANDY (3x)" },
  bloodmoon:{ name:"Blood Moon",   emoji:"🌙", dur:20000, mutMult:2.5, growMult:1,   mut:"moonlit",     desc:"Night magic: MOONLIT crops (2x)" },
};

/* ================= CROP MUTATIONS (stack, multiply sell value) ================= */
const MUTATIONS = {
  wet:         { name:"Wet",         emoji:"💧", mult:2,  color:0x4fa9e0, weight:30 },
  chilled:     { name:"Chilled",     emoji:"❄️", mult:2,  color:0x9fd8ff, weight:22 },
  moonlit:     { name:"Moonlit",     emoji:"🌙", mult:2,  color:0x8f7aff, weight:20 },
  windstruck:  { name:"Windstruck",  emoji:"🌪️", mult:2,  color:0xcfe8ff, weight:20 },
  pollinated:  { name:"Pollinated",  emoji:"🐝", mult:3,  color:0xffd94d, weight:14 },
  sandy:       { name:"Sandy",       emoji:"🏜️", mult:3,  color:0xd8b878, weight:12 },
  shocktouched:{ name:"Shocked",     emoji:"⚡", mult:4,  color:0xfff06e, weight:8  },
  sparkling:   { name:"Sparkling",   emoji:"✨", mult:5,  color:0xe8e8ff, weight:5  },
  gilded:      { name:"Gilded",      emoji:"🏆", mult:20, color:0xffc93e, weight:1.5 },
  prismatic:   { name:"Prismatic",   emoji:"🌈", mult:50, color:0xff8fd0, weight:0.3 },
  prime:       { name:"Prime",       emoji:"✨", mult:3,  color:0xffd94d, weight:0 },
};
const MUT_MAX = 3;

/* ================= PET EGGS (hatch random pets) ================= */
const EGGS = {
  garden: { name:"Garden Egg", emoji:"🥚", cost:600,  lvl:3,
            weights:{ chick:34, doggo:26, bunny:14, fox:8, bee:18 } },
  rare:   { name:"Rare Egg",   emoji:"🪺", cost:2400, lvl:6,
            weights:{ chick:14, doggo:22, bunny:18, fox:18, bee:16, owl:12 } },
  mythic: { name:"Mythic Egg", emoji:"🌟", cost:9000, lvl:12,
            weights:{ chick:10, doggo:10, fox:16, bunny:12, bee:14, owl:22, dragon:16 } },
};

/* ================= GEAR (consumables) ================= */
const GEAR = {
  fert:  { name:"Growth Tonic",   emoji:"🧪", cost:250, lvl:3, desc:"Instantly shaves 30s off every growing crop." },
  spray: { name:"Mutation Spray", emoji:"🧴", cost:400, lvl:5, desc:"Sprays your nearest growing crop with a random mutation." },
  charm: { name:"Lucky Charm",    emoji:"🍀", cost:900, lvl:7, desc:"Doubles mutation chance for 60 seconds." },
};

/* ================= SPRINKLERS & PETS ================= */
const SPRINKLERS = {
  basic:  { name:"Basic Sprinkler",  emoji:"💦", cost:300,  lvl:4, range:1, speedMult:1.0, wetMs:8000,
            desc:"Auto-waters its own plot every few seconds." },
  golden: { name:"Golden Sprinkler", emoji:"✨", cost:1500, lvl:8, range:1, speedMult:2.2, wetMs:12000,
            desc:"Super-charged watering — 2.2x faster growth cuts." },
};
const PETS = {
  chick: { name:"Garden Chick",  emoji:"🐔", cost:250,  lvl:2, mut:0.06, sellBonus:0, growBonus:0,
           desc:"+6% mutation chance." },
  doggo: { name:"Farm Doggo",    emoji:"🐕", cost:800,  lvl:4, mut:0, sellBonus:0.10, growBonus:0,
           desc:"+10% coins from selling." },
  fox:   { name:"Lucky Fox",     emoji:"🦊", cost:1500, lvl:7, mut:0.05, sellBonus:0.10, growBonus:0,
           desc:"+5% mutation & +10% sell price." },
  bunny: { name:"Swift Bunny",   emoji:"🐇", cost:2500, lvl:9, mut:0, sellBonus:0, growBonus:0.15,
           desc:"Crops grow 15% faster." },
  bee:    { name:"Pollinator Bee", emoji:"🐝", cost:0, lvl:0, mut:0.08, sellBonus:0, growBonus:0, eggOnly:true,
            desc:"+8% mutation chance (egg only)." },
  owl:    { name:"Moon Owl",       emoji:"🦉", cost:0, lvl:0, mut:0.05, sellBonus:0, growBonus:0.10, eggOnly:true,
            desc:"+5% mutation & +10% growth (egg only)." },
  dragon: { name:"Valley Dragon",  emoji:"🐲", cost:0, lvl:0, mut:0.10, sellBonus:0.15, growBonus:0.10, eggOnly:true,
            desc:"+10% mutation, +15% sell & +10% growth (egg only)." },
};
const PET_MAX = 5;

const SAVE_KEY = "sprout-valley-3d-save-v2";

/* ================= QUESTS ================= */
const QUEST_POOL = [
  { pid:"harv_carrot",  desc:e=>"Harvest 5 "+e,        type:"harvest", crop:"carrot",     n:5,   reward:80 },
  { pid:"harv_straw",   desc:e=>"Harvest 4 "+e,        type:"harvest", crop:"strawberry", n:4,   reward:150 },
  { pid:"harv_tom",     desc:e=>"Harvest 4 "+e,        type:"harvest", crop:"tomato",     n:4,   reward:300 },
  { pid:"harv_corn",    desc:e=>"Harvest 3 "+e,        type:"harvest", crop:"corn",       n:3,   reward:500 },
  { pid:"plant_any",    desc:()=>"Plant 6 crops",      type:"plant",   n:6,   reward:60 },
  { pid:"plant_any2",   desc:()=>"Plant 10 crops",     type:"plant",   n:10,  reward:120 },
  { pid:"water_any",    desc:()=>"Water 3 crops",      type:"water",   n:3,   reward:70 },
  { pid:"earn_coins",   desc:()=>"Earn 300 coins",     type:"earn",    n:300, reward:100 },
  { pid:"earn_coins2",  desc:()=>"Earn 1000 coins",    type:"earn",    n:1000,reward:300 },
  { pid:"harv_any",     desc:()=>"Harvest 8 crops of any kind", type:"harvest", n:8, reward:140 },
  { pid:"pet_any",    desc:()=>"Adopt a pet from the PETS shop", type:"pet", n:1, reward:120 },
];

