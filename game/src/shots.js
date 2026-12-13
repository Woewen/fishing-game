// Dawn Catch — screenshot staging. With ?shot=<name> the game boots
// straight into a real mid-morning state (same simulation, same
// renderer) so the four entry screenshots are honest renders of play:
// the tension fight with a bass leaping on the line, the bobber down
// among the reeds, a golden koi catch card, and the catch log filling
// up. Nothing here draws anything; it only sets the world up and lets
// the normal frame loop paint it.

import { WATER_Y, speciesById } from './config.js';

// A morning already well under way: fish in the creel, coins earned,
// quests part-done, most of the log discovered.
function busyMorning(world) {
  world.screen = 'playing';
  world.coins = 486;
  world.daySeconds = 52; // about 07:15, still golden
  world.combo = 3;
  world.bestCombo = 4;
  const st = world.dayStats;
  st.caught = 7;
  st.totalKg = 9.4;
  st.earned = 412;
  st.perfects = 2;
  st.bestKg = 3.1;
  st.spotsCaught = new Set(['reeds', 'logs']);
  st.speciesCaught = { bass: 2, trout: 1, perch: 2, bluegill: 1, crappie: 1 };
  world.rarityCount = 1;
  world.log = {
    bluegill: { count: 6, bestKg: 0.41 },
    sunfish: { count: 3, bestKg: 0.38 },
    perch: { count: 8, bestKg: 0.82 },
    crappie: { count: 4, bestKg: 1.05 },
    trout: { count: 3, bestKg: 1.9 },
    bass: { count: 5, bestKg: 3.1 },
    walleye: { count: 1, bestKg: 2.4 },
    pike: { count: 2, bestKg: 4.6 },
    carp: { count: 1, bestKg: 5.8 },
  };
  world.quests = [
    { id: 'q-bass3', text: 'Land 3 Largemouth Bass', kind: 'species', species: 'bass', goal: 3, bonus: 150, progress: 2, done: false },
    { id: 'q-count8', text: 'Catch 8 fish today', kind: 'count', goal: 8, bonus: 120, progress: 7, done: false },
    { id: 'q-rare2', text: 'Land 2 Rare-or-better fish', kind: 'rarity', rarity: 2, goal: 2, bonus: 220, progress: 1, done: false },
  ];
  world.owned = new Set(['rod-bamboo', 'rod-carbon', 'line-twine', 'line-braid', 'lure-worm', 'lure-spinner']);
  world.equipped = { rod: 'rod-carbon', line: 'line-braid', lure: 'lure-spinner' };
}

export function stageShot(world, name) {
  busyMorning(world);
  if (name === 'reel') {
    // The fight: a bass leaping clear, line bar-taut, tension needle
    // riding the top of the green while it surges.
    world.spotIndex = 1; // Sunken Logs
    world.phase = 'reeling';
    world.reeling = true;
    world.castPower = 0.62;
    world.hooked = {
      species: speciesById('bass'), kg: 2.8, lengthCm: 52,
      distance: 0.46, tension: 0.64, surge: 0.55, surgeTimer: 1.4,
      leap: 0.8, leapTimer: 2, leapAngle: -0.1, slackTime: 0,
      perfect: true, x: 872, y: WATER_Y - 74, fightPhase: 1.2,
    };
    world.bobber = null;
    world.say('PERFECT HOOK!', 'Hold to reel — keep the tension in the green', 30);
    world.addSplash(872, WATER_Y, 24);
    world.addRipple(872, WATER_Y + 6, 1.8);
    world.addRipple(820, WATER_Y + 6, 1.1);
  } else if (name === 'cast') {
    // The wait: bobber down in the reed shallows, a nibble ring
    // spreading, fish shadows closing in under the surface.
    world.spotIndex = 0; // Reed Shallows
    world.phase = 'waiting';
    world.castPower = 0.58;
    world.bobber = { x: 928, y: WATER_Y + 3, vx: 0, vy: 0, state: 'floating', dip: 0.4 };
    world.waitTimer = 3;
    world.say('Bobber down in open water', 'Watch it… strike the instant it plunges', 30);
    world.addRipple(928, WATER_Y + 6, 1.5);
    world.addRipple(928, WATER_Y + 6, 0.8);
    world.shadows[0].x = 858; world.shadows[0].y = WATER_Y + 52; world.shadows[0].dir = 1;
    world.shadows[1].x = 1010; world.shadows[1].y = WATER_Y + 84; world.shadows[1].dir = -1;
    world.shadows[2].x = 760; world.shadows[2].y = WATER_Y + 120; world.shadows[2].dir = 1;
  } else if (name === 'catch') {
    // The reveal: a golden koi, new to the log, combo running.
    world.spotIndex = 0;
    world.phase = 'caught';
    world.catchTimer = 0.6;
    world.dayStats.caught = 8;
    world.dayStats.totalKg = 11.2;
    world.combo = 4;
    world.lastCatch = {
      species: speciesById('koi'), kg: 1.84, lengthCm: 47,
      value: 574, isNew: true, isBest: true, combo: 4, perfect: true,
    };
    world.bobber = null;
    world.hooked = null;
  } else if (name === 'log') {
    // The log: nine of fourteen species found, the rest still ???.
    world.spotIndex = 2; // Deep Channel behind the panel
    world.phase = 'waiting';
    world.castPower = 0.8;
    world.bobber = { x: 1064, y: WATER_Y + 3, vx: 0, vy: 0, state: 'floating', dip: 0 };
    world.waitTimer = 4;
    world.panel = 'log';
  }
  world.events.length = 0;
}
