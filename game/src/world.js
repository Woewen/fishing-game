// Dawn Catch — the whole game state and its rules: casting with a power
// meter, waiting fish that nibble then bite, the timed hook-set, the
// tension fight on the reel, the catch card, the species log, the gear
// shop, the quest board, weather, the day clock and the end-of-day
// grade. Rendering and input live elsewhere; this file only advances
// the simulation and records events for sound and particles.

import { SPECIES, SPOTS, GEAR, QUEST_POOL, WEATHER, DAY, WATER_Y, speciesById } from './config.js';
import { clamp, lerp, range, pickWeighted, shuffled } from './random.js';

// Where the angler stands and where the rod tip rests. The renderer
// bends the rod from here; the line always starts at the tip.
export const ANGLER = { x: 238, dockY: WATER_Y - 34, handX: 282, handY: WATER_Y - 118 };
export const ROD_TIP_IDLE = { x: 452, y: WATER_Y - 218 };

// Cast distance: power 0..1 maps the bobber across the lake.
const CAST_MIN_X = 560;
const CAST_MAX_X = 1195;

const SAVE_KEY = 'dawn-catch-save-v1';

export class DawnCatchWorld {
  constructor(rng) {
    this.rng = rng;
    this.events = [];
    this.time = 0;
    this.screen = 'title'; // title | playing | summary
    this.paused = false;
    this.panel = 'none'; // none | log | shop | help
    this.shopKind = 'rod';
    this.loadSave();
    this.newDay();
    this.phase = 'idle';
  }

  // ---- persistence -----------------------------------------------------
  loadSave() {
    this.coins = 60;
    this.owned = new Set(['rod-bamboo', 'line-twine', 'lure-worm']);
    this.equipped = { rod: 'rod-bamboo', line: 'line-twine', lure: 'lure-worm' };
    this.log = {}; // speciesId -> { count, bestKg }
    this.records = { bestDayCoins: 0, biggestKg: 0, biggestName: '', daysFished: 0 };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const save = JSON.parse(raw);
      if (typeof save.coins === 'number') this.coins = save.coins;
      if (Array.isArray(save.owned)) this.owned = new Set(save.owned);
      if (save.equipped) this.equipped = { ...this.equipped, ...save.equipped };
      if (save.log) this.log = save.log;
      if (save.records) this.records = { ...this.records, ...save.records };
    } catch {
      // A corrupt save never blocks a morning's fishing.
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        coins: this.coins,
        owned: [...this.owned],
        equipped: this.equipped,
        log: this.log,
        records: this.records,
      }));
    } catch {
      // Storage may be unavailable (private mode); the day still plays.
    }
  }

  gear(kind) {
    return GEAR[kind].find((g) => g.id === this.equipped[kind]) || GEAR[kind][0];
  }

  // ---- a new day ---------------------------------------------------------
  newDay() {
    this.daySeconds = 0;
    this.spotIndex = 0;
    this.weather = WEATHER[3]; // golden hour at first light
    this.weatherTimer = range(this.rng, 45, 75);
    this.quests = shuffled(this.rng, QUEST_POOL).slice(0, 3)
      .map((q) => ({ ...q, progress: 0, done: false }));
    this.dayStats = {
      caught: 0, totalKg: 0, earned: 0, perfects: 0, snapped: 0,
      escaped: 0, missed: 0, bestKg: 0, spotsCaught: new Set(),
      speciesCaught: {},
    };
    this.combo = 0;
    this.bestCombo = 0;
    this.phase = 'idle';
    this.power = 0;
    this.powerDir = 1;
    this.aim = 0.55; // where the angler means to put the bobber, 0..1
    this.bobber = null; // { x, y, vx, vy, state }
    this.hooked = null; // the fish on the line during the fight
    this.lastCatch = null;
    this.message = null; // { text, sub, until }
    this.ripples = [];
    this.splashes = [];
    this.floaters = [];
    this.shadows = [];
    for (let i = 0; i < 9; i++) this.shadows.push(this.makeShadow(true));
    this.dayOver = false;
    this.grade = null;
  }

  get spot() {
    return SPOTS[this.spotIndex];
  }

  get hour() {
    return DAY.startHour + (DAY.endHour - DAY.startHour) * clamp(this.daySeconds / DAY.seconds, 0, 1);
  }

  get clockText() {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  get dayPart() {
    const h = this.hour;
    if (h < 8) return 'dawn';
    if (h > 17) return 'dusk';
    return 'day';
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  say(text, sub = '', seconds = 2.2) {
    this.message = { text, sub, until: this.time + seconds };
  }

  // ---- ambient fish shadows under the surface ---------------------------
  makeShadow(anywhere = false) {
    const fromLeft = this.rng() < 0.5;
    return {
      x: anywhere ? range(this.rng, 420, 1240) : (fromLeft ? 400 : 1280),
      y: WATER_Y + range(this.rng, 26, 210),
      dir: fromLeft ? 1 : -1,
      speed: range(this.rng, 14, 42),
      size: range(this.rng, 0.5, 1.5),
      wobble: range(this.rng, 0, Math.PI * 2),
      species: SPECIES[Math.floor(this.rng() * SPECIES.length)],
    };
  }

  updateShadows(dt) {
    for (const s of this.shadows) {
      s.wobble += dt * 2.2;
      // A waiting bobber draws the curious ones in.
      if (this.phase === 'waiting' && this.bobber && this.rng() < dt * 0.25) {
        s.dir = this.bobber.x > s.x ? 1 : -1;
      }
      s.x += s.dir * s.speed * dt;
      s.y += Math.sin(s.wobble) * 6 * dt;
      s.y = clamp(s.y, WATER_Y + 18, WATER_Y + 250);
      if (s.x < 380 || s.x > 1300) Object.assign(s, this.makeShadow());
    }
  }

  // ---- player actions -----------------------------------------------------
  startDay() {
    this.newDay();
    this.screen = 'playing';
    this.say('First light on the lake', 'Hold SPACE to charge your cast — release to throw', 3.4);
    this.emit('ui');
  }

  switchSpot(dir) {
    if (this.phase !== 'idle' || this.panel !== 'none') return;
    this.spotIndex = (this.spotIndex + dir + SPOTS.length) % SPOTS.length;
    this.say(this.spot.name, this.spot.hint, 2.4);
    this.emit('ui');
  }

  // The one big button: SPACE, mouse hold, or a tap. What it does
  // depends on the phase — charge, hook, reel.
  pressDown() {
    if (this.screen !== 'playing' || this.paused || this.panel !== 'none') return;
    if (this.phase === 'idle') {
      this.phase = 'charging';
      this.power = 0;
      this.powerDir = 1;
    } else if (this.phase === 'bite') {
      this.hookFish();
    } else if (this.phase === 'reeling') {
      this.reeling = true;
    } else if (this.phase === 'caught') {
      this.dismissCatch();
    }
  }

  pressUp() {
    if (this.phase === 'charging' && this.screen === 'playing' && !this.paused) {
      this.cast();
    }
    this.reeling = false;
  }

  // A short tap while waiting reels the empty bobber back in.
  tapRetrieve() {
    if (this.phase === 'waiting') {
      this.phase = 'idle';
      this.bobber = null;
      this.say('Reeled in', 'Cast again when you are ready', 1.4);
      this.emit('plip');
    }
  }

  cast() {
    const power = clamp(this.power, 0.06, 1);
    const targetX = lerp(CAST_MIN_X, CAST_MAX_X, power);
    this.castPower = power;
    this.bobber = {
      x: ROD_TIP_IDLE.x, y: ROD_TIP_IDLE.y,
      vx: (targetX - ROD_TIP_IDLE.x) / 0.72,
      vy: -300 - power * 110,
      state: 'flying', dip: 0,
    };
    this.phase = 'casting';
    this.castTimer = 0;
    this.emit('cast');
  }

  landBobber() {
    this.bobber.state = 'floating';
    this.bobber.y = WATER_Y + 4;
    this.phase = 'waiting';
    this.waitTimer = this.rollWaitTime();
    this.nibblesLeft = Math.floor(range(this.rng, 0, 3));
    this.addRipple(this.bobber.x, WATER_Y + 6, 1);
    this.addSplash(this.bobber.x, WATER_Y, 10);
    this.emit('splash');
    const depthWord = this.castPower < 0.35 ? 'the shallows'
      : this.castPower < 0.7 ? 'open water' : 'the deep water';
    this.say(`Bobber down in ${depthWord}`, 'Watch it… strike the instant it plunges', 2.0);
  }

  rollWaitTime() {
    const biteRate = this.weather.bite * this.gear('lure').bite;
    return range(this.rng, 2.2, 6.5) / biteRate;
  }

  // Which species takes the bait: spot, cast depth, hour, weather and
  // lure luck all bend the weights.
  rollSpecies() {
    const luck = this.gear('lure').luck + this.weather.luck;
    const rarityBase = [100, 46, 18, 5.5, 1.4];
    const pool = SPECIES.filter((s) => s.spots.includes(this.spot.id));
    return pickWeighted(this.rng, pool, (s) => {
      let w = rarityBase[s.rarity] * Math.pow(1.9, luck * s.rarity * 0.55);
      const depthGap = Math.abs(s.depth - this.castPower);
      w *= Math.max(0.06, 1.15 - depthGap * 1.7);
      if (s.hours === this.dayPart) w *= 2.1;
      else if (s.hours !== 'any') w *= 0.45;
      return w;
    });
  }

  beginBite() {
    this.phase = 'bite';
    this.biteTimer = 0;
    this.biteWindow = 0.9;
    this.pendingSpecies = this.rollSpecies();
    this.addRipple(this.bobber.x, WATER_Y + 6, 1.6);
    this.addSplash(this.bobber.x, WATER_Y, 14);
    this.emit('bite');
  }

  hookFish() {
    const species = this.pendingSpecies || this.rollSpecies();
    const perfect = this.biteTimer <= 0.34;
    const kgRoll = Math.pow(this.rng(), 1.6); // most fish run small
    const kg = lerp(species.kg[0], species.kg[1], kgRoll);
    this.hooked = {
      species, kg,
      lengthCm: Math.round(14 + Math.cbrt(kg) * 26 + this.rng() * 4),
      distance: clamp(this.castPower, 0.25, 1),
      tension: 0.42,
      surge: 0, surgeTimer: range(this.rng, 0.7, 1.6),
      leap: 0, leapTimer: range(this.rng, 1.2, 3),
      slackTime: 0, perfect,
      x: this.bobber.x, y: WATER_Y + 26,
      fightPhase: range(this.rng, 0, Math.PI * 2),
    };
    this.phase = 'reeling';
    this.reeling = false;
    this.comboAtHook = this.combo;
    if (perfect) {
      this.dayStats.perfects++;
      this.say('PERFECT HOOK!', 'The fish is stunned — reel while it lasts', 1.6);
      this.hooked.surgeTimer += 1.1;
    } else {
      this.say('Hooked!', 'Hold to reel — keep the tension in the green', 1.6);
    }
    this.addSplash(this.bobber.x, WATER_Y, 22);
    this.emit('hook', { perfect });
  }

  missBite() {
    this.dayStats.missed++;
    this.combo = 0;
    this.phase = 'waiting';
    this.waitTimer = this.rollWaitTime() * 0.8;
    this.nibblesLeft = Math.floor(range(this.rng, 0, 2));
    this.say('It stole the bait…', 'Stay ready — another will come', 1.8);
    this.emit('escape');
  }

  landFish() {
    const fish = this.hooked;
    const comboBonus = 1 + this.combo * 0.06;
    const value = Math.max(2, Math.round(fish.kg * fish.species.coins * comboBonus));
    const entry = this.log[fish.species.id] || { count: 0, bestKg: 0 };
    const isNew = entry.count === 0;
    const isBest = fish.kg > entry.bestKg;
    entry.count++;
    entry.bestKg = Math.max(entry.bestKg, fish.kg);
    this.log[fish.species.id] = entry;

    this.coins += value;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const st = this.dayStats;
    st.caught++;
    st.totalKg += fish.kg;
    st.earned += value;
    st.bestKg = Math.max(st.bestKg, fish.kg);
    st.spotsCaught.add(this.spot.id);
    st.speciesCaught[fish.species.id] = (st.speciesCaught[fish.species.id] || 0) + 1;

    this.lastCatch = { ...fish, value, isNew, isBest, combo: this.combo };
    this.hooked = null;
    this.bobber = null;
    this.phase = 'caught';
    this.catchTimer = 0;
    this.addSplash(ANGLER.x + 130, WATER_Y, 26);
    this.addFloater(ANGLER.x + 150, WATER_Y - 120, `+${value} coins`, '#ffc94d');
    this.emit('catch', { rarity: fish.species.rarity });
    this.emit('coins');
    this.checkQuests(fish, value);
    this.save();
  }

  dismissCatch() {
    if (this.phase !== 'caught') return;
    this.phase = 'idle';
    this.lastCatch = null;
    if (this.dayOver) this.finishDay();
  }

  snapLine() {
    this.dayStats.snapped++;
    this.combo = 0;
    this.say('SNAP! The line broke', 'Ease off when the meter runs red', 2.2);
    this.addSplash(this.hooked.x, WATER_Y, 18);
    this.hooked = null;
    this.bobber = null;
    this.phase = 'idle';
    this.emit('snap');
    if (this.dayOver) this.finishDay();
  }

  fishEscapes(reason) {
    this.dayStats.escaped++;
    this.combo = 0;
    this.say(reason, 'It shakes the hook and is gone', 2.0);
    this.addSplash(this.hooked.x, WATER_Y, 20);
    this.hooked = null;
    this.bobber = null;
    this.phase = 'idle';
    this.emit('escape');
    if (this.dayOver) this.finishDay();
  }

  // ---- quests --------------------------------------------------------------
  questProgress(q) {
    const st = this.dayStats;
    switch (q.kind) {
      case 'species': return st.speciesCaught[q.species] || 0;
      case 'count': return st.caught;
      case 'weight': return Math.floor(st.totalKg * 10) / 10;
      case 'coins': return st.earned;
      case 'perfect': return st.perfects;
      case 'spots': return st.spotsCaught.size;
      case 'bigfish': return Math.floor(st.bestKg * 10) / 10;
      case 'rarity': return this.rarityCount || 0;
      default: return 0;
    }
  }

  checkQuests(fish) {
    if (fish.species.rarity >= 2) this.rarityCount = (this.rarityCount || 0) + 1;
    for (const q of this.quests) {
      q.progress = this.questProgress(q);
      if (!q.done && q.progress >= q.goal) {
        q.done = true;
        this.coins += q.bonus;
        this.say('Quest complete!', `${q.text}  ·  +${q.bonus} coins`, 2.6);
        this.emit('quest');
        this.emit('coins');
      }
    }
  }

  // ---- shop ------------------------------------------------------------------
  buyOrEquip(kind, item) {
    if (this.owned.has(item.id)) {
      this.equipped[kind] = item.id;
      this.say(`${item.name} equipped`, item.blurb, 1.6);
      this.emit('ui');
    } else if (this.coins >= item.price) {
      this.coins -= item.price;
      this.owned.add(item.id);
      this.equipped[kind] = item.id;
      this.say(`${item.name} bought & equipped`, item.blurb, 1.8);
      this.emit('coins');
    } else {
      this.say('Not enough coins', `You need ${item.price - this.coins} more`, 1.6);
      this.emit('denied');
      return;
    }
    this.save();
  }

  // ---- particles ---------------------------------------------------------------
  addRipple(x, y, strength = 1) {
    this.ripples.push({ x, y, r: 6, strength, age: 0 });
  }

  addSplash(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.splashes.push({
        x: x + range(this.rng, -8, 8), y,
        vx: range(this.rng, -70, 70), vy: range(this.rng, -190, -60),
        age: 0, life: range(this.rng, 0.35, 0.7),
      });
    }
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, age: 0 });
  }

  updateParticles(dt) {
    for (const r of this.ripples) { r.age += dt; r.r += dt * 46 * r.strength; }
    this.ripples = this.ripples.filter((r) => r.age < 1.6);
    for (const p of this.splashes) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 620 * dt;
    }
    this.splashes = this.splashes.filter((p) => p.age < p.life);
    for (const f of this.floaters) { f.age += dt; f.y -= dt * 34; }
    this.floaters = this.floaters.filter((f) => f.age < 1.8);
  }

  // ---- the day ends --------------------------------------------------------------
  finishDay() {
    if (this.screen === 'summary') return;
    const st = this.dayStats;
    const questsDone = this.quests.filter((q) => q.done).length;
    const score = st.earned + questsDone * 120 + st.caught * 25;
    this.grade = score >= 1600 ? 'S' : score >= 1100 ? 'A' : score >= 700 ? 'B'
      : score >= 380 ? 'C' : 'D';
    this.records.daysFished++;
    this.records.bestDayCoins = Math.max(this.records.bestDayCoins, st.earned);
    if (st.bestKg > this.records.biggestKg) {
      this.records.biggestKg = st.bestKg;
    }
    this.screen = 'summary';
    this.panel = 'none';
    this.save();
    this.emit('quest');
  }

  // ---- main update ------------------------------------------------------------------
  update(dt) {
    this.time += dt;
    this.updateParticles(dt);
    this.updateShadows(dt);
    if (this.screen !== 'playing' || this.paused) return;

    // The clock runs while you fish; panels slow it to a drift.
    this.daySeconds += dt * (this.panel === 'none' ? 1 : 0.25);
    if (this.daySeconds >= DAY.seconds && !this.dayOver) {
      this.dayOver = true;
      if (this.phase === 'idle' || this.phase === 'charging') this.finishDay();
      else this.say('Last light…', 'Land this one and the day is done', 2.4);
    }

    // Weather turns over now and then; dawn and dusk favour gold.
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = range(this.rng, 40, 75);
      const golden = this.dayPart !== 'day' && this.rng() < 0.45;
      this.weather = golden ? WEATHER[3]
        : WEATHER[Math.floor(this.rng() * WEATHER.length)];
      this.say(this.weather.name, '', 1.6);
    }

    switch (this.phase) {
      case 'charging': {
        this.power += this.powerDir * dt * 0.85;
        if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
        if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
        break;
      }
      case 'casting': {
        const b = this.bobber;
        this.castTimer += dt;
        b.vy += 980 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y >= WATER_Y + 4 && b.vy > 0) this.landBobber();
        break;
      }
      case 'waiting': {
        this.waitTimer -= dt;
        const b = this.bobber;
        b.dip = Math.max(0, b.dip - dt * 3);
        // Nibbles telegraph the bite: little dips and rings first.
        if (this.nibblesLeft > 0 && this.waitTimer < 1.6 && this.rng() < dt * 1.6) {
          this.nibblesLeft--;
          b.dip = 0.55;
          this.addRipple(b.x, WATER_Y + 6, 0.7);
          this.emit('plip');
        }
        if (this.waitTimer <= 0) this.beginBite();
        break;
      }
      case 'bite': {
        this.biteTimer += dt;
        this.bobber.dip = 1;
        if (this.biteTimer > this.biteWindow) this.missBite();
        break;
      }
      case 'reeling': {
        this.updateFight(dt);
        break;
      }
      case 'caught': {
        this.catchTimer += dt;
        break;
      }
      default:
        break;
    }
  }

  updateFight(dt) {
    const fish = this.hooked;
    const rod = this.gear('rod');
    const line = this.gear('line');
    fish.fightPhase += dt * (2 + fish.species.fight * 2);

    // Surges: the fish lunges away in bursts you must read, not mash.
    fish.surgeTimer -= dt;
    if (fish.surgeTimer <= 0) {
      fish.surge = fish.surge > 0 ? 0 : range(this.rng, 0.5, 1) * fish.species.fight;
      fish.surgeTimer = fish.surge > 0
        ? range(this.rng, 0.5, 1.1)
        : range(this.rng, 0.9, 2.0) / (0.6 + fish.species.fight * 0.5);
      if (fish.surge > 0.55) this.addSplash(fish.x, WATER_Y, 12);
    }

    const snapLimit = line.strength;
    if (this.reeling) {
      fish.tension += dt * (0.3 + fish.species.fight * 0.26 + fish.surge * 0.5);
      const inGreen = fish.tension > 0.3 && fish.tension < 0.3 + rod.zone + 0.25;
      fish.distance -= dt * 0.16 * rod.reel * (inGreen ? 1.2 : 0.75)
        / (0.55 + fish.species.fight * 0.55);
      this.reelClickTimer = (this.reelClickTimer || 0) - dt;
      if (this.reelClickTimer <= 0) {
        this.reelClickTimer = 0.09;
        this.emit('reel');
      }
    } else {
      fish.tension -= dt * 0.55;
      fish.distance += dt * (0.012 + fish.surge * 0.075) * fish.species.fight;
    }
    fish.tension = clamp(fish.tension, 0, snapLimit + 0.2);
    fish.distance = clamp(fish.distance, 0, 1.12);

    // Slack line while it lunges and the hook can shake free.
    if (fish.tension < 0.07 && fish.surge > 0.4) {
      fish.slackTime += dt;
      if (fish.slackTime > 1.15) return this.fishEscapes('Too much slack!');
    } else {
      fish.slackTime = Math.max(0, fish.slackTime - dt * 2);
    }

    if (fish.tension >= snapLimit) return this.snapLine();
    if (fish.distance >= 1.1) return this.fishEscapes('It ran for the deep water!');
    if (fish.distance <= 0.02) return this.landFish();

    // Position: dragged toward the dock, thrashing at the surface,
    // leaping clear now and then with the line still tight to its jaw.
    fish.x = lerp(ANGLER.x + 128, CAST_MAX_X, fish.distance);
    fish.leapTimer -= dt;
    if (fish.leapTimer <= 0 && fish.leap <= 0) {
      fish.leap = 0.85;
      fish.leapTimer = range(this.rng, 1.6, 3.6);
      this.addSplash(fish.x, WATER_Y, 16);
      this.emit('splash');
    }
    if (fish.leap > 0) {
      fish.leap -= dt;
      const t = 1 - Math.max(0, fish.leap) / 0.85;
      fish.y = WATER_Y - Math.sin(t * Math.PI) * 92;
      fish.leapAngle = lerp(-0.7, 0.75, t);
    } else {
      fish.y = WATER_Y + 16 + Math.sin(fish.fightPhase * 2.4) * 9;
      fish.leapAngle = Math.sin(fish.fightPhase * 2.4) * 0.24;
    }
    if (this.rng() < dt * 7) this.addRipple(fish.x, WATER_Y + 6, 0.8);
    if (fish.tension > snapLimit * 0.78 && this.rng() < dt * 3) {
      this.emit('creak', { tension: fish.tension / snapLimit });
    }
  }

  // Rod tip for the renderer: bends toward the fish as tension climbs.
  rodTip() {
    let bend = 0;
    if (this.phase === 'charging') bend = -this.power * 0.5;
    if (this.phase === 'casting') bend = 0.55;
    if (this.phase === 'reeling' && this.hooked) {
      bend = 0.25 + (this.hooked.tension / this.gear('line').strength) * 0.85;
    }
    if (this.phase === 'bite') bend = 0.4;
    return {
      x: ROD_TIP_IDLE.x + bend * 46,
      y: ROD_TIP_IDLE.y + bend * 66,
      bend,
    };
  }

  // Where the line ends right now (bobber or fish jaw), or null.
  lineEnd() {
    if (this.phase === 'reeling' && this.hooked) {
      return { x: this.hooked.x - 34, y: this.hooked.y - 4 };
    }
    if (this.bobber && ['casting', 'waiting', 'bite'].includes(this.phase)) {
      return { x: this.bobber.x, y: this.bobber.y };
    }
    return null;
  }
}
