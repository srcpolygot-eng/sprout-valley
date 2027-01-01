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
  rain:     { name:"Rain",       emoji:"🌧️", dur:18000, mutMult:1,   growMult:0.5, desc:"Growing crops are 50% faster" },
  sun:      { name:"Sunshine",   emoji:"☀️", dur:18000, mutMult:2,   growMult:1,   desc:"Mutation chance doubled" },
  storm:    { name:"Thunderstorm", emoji:"⛈️", dur:22000, mutMult:1.5, growMult:0.7, desc:"Lightning may mutate crops!" },
  rainbow:  { name:"Rainbow",    emoji:"🌈", dur:15000, mutMult:3,   growMult:1,   desc:"Triple mutation chance!" },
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
};
const PET_MAX = 3;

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

