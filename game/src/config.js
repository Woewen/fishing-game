// Dawn Catch — all of the game's data in one place: the fourteen fish
// species with their rarity, weight, value and fight, the three fishing
// spots, the shop's rods, lines and lures, the day's quests, the weather
// table and the dawn palette. The world and the renderer read these
// tables; nothing here knows about the canvas or the clock.

// Logical stage size. The canvas is scaled to fit the window, and every
// drawing coordinate in the game is in these units.
export const STAGE = { w: 1280, h: 800 };

// The waterline. Sky, mountains and dock live above it, the lake below.
export const WATER_Y = 452;

// Rarity tiers, weakest first. `stars` is what the catch card prints,
// `color` tints the card frame and the log entry.
export const RARITIES = [
  { id: 'common', name: 'Common', stars: 1, color: '#b8c4c9' },
  { id: 'uncommon', name: 'Uncommon', stars: 2, color: '#7fd08a' },
  { id: 'rare', name: 'Rare', stars: 3, color: '#5fb6e8' },
  { id: 'epic', name: 'Epic', stars: 4, color: '#c792ea' },
  { id: 'legendary', name: 'Legendary', stars: 5, color: '#ffc94d' },
];

// Fourteen species. `kg` is the weight range a catch rolls inside,
// `coins` the price per kilogram at the dock, `fight` how hard it pulls
// on the tension meter, `depth` where it likes to feed (0 = right at the
// dock, 1 = the far deep water a full-power cast reaches), `spots` the
// spot ids it lives at, `hours` the part of the day it feeds hardest
// ('dawn' | 'day' | 'dusk' | 'any'), `body`/`fin`/`belly` its colours,
// `pattern` how render.js paints it, `shape` its silhouette proportions.
export const SPECIES = [
  { id: 'bluegill', name: 'Bluegill', rarity: 0, kg: [0.08, 0.45], coins: 26, fight: 0.35, depth: 0.18,
    spots: ['reeds', 'logs'], hours: 'any', body: '#4d7fa8', fin: '#2e4f6e', belly: '#d9c98a', pattern: 'bars', shape: 'round' },
  { id: 'sunfish', name: 'Pumpkinseed', rarity: 0, kg: [0.1, 0.5], coins: 30, fight: 0.38, depth: 0.22,
    spots: ['reeds'], hours: 'day', body: '#d98a3d', fin: '#8a4d1f', belly: '#f2d492', pattern: 'spots', shape: 'round' },
  { id: 'perch', name: 'Yellow Perch', rarity: 0, kg: [0.15, 0.9], coins: 34, fight: 0.45, depth: 0.35,
    spots: ['reeds', 'logs', 'deep'], hours: 'any', body: '#c9a83c', fin: '#c95f2e', belly: '#efe3b0', pattern: 'bars', shape: 'sleek' },
  { id: 'crappie', name: 'Black Crappie', rarity: 1, kg: [0.25, 1.2], coins: 48, fight: 0.5, depth: 0.4,
    spots: ['logs', 'reeds'], hours: 'dusk', body: '#7d8b74', fin: '#43503c', belly: '#d8dcc4', pattern: 'mottle', shape: 'round' },
  { id: 'trout', name: 'Rainbow Trout', rarity: 1, kg: [0.4, 2.4], coins: 62, fight: 0.72, depth: 0.55,
    spots: ['deep', 'logs'], hours: 'dawn', body: '#8fa8a0', fin: '#5c7268', belly: '#f0e6da', pattern: 'rainbow', shape: 'sleek' },
  { id: 'bass', name: 'Largemouth Bass', rarity: 1, kg: [0.5, 3.6], coins: 58, fight: 0.8, depth: 0.45,
    spots: ['logs', 'reeds'], hours: 'dawn', body: '#5d7d43', fin: '#38502a', belly: '#e6e8c8', pattern: 'stripe', shape: 'heavy' },
  { id: 'walleye', name: 'Walleye', rarity: 2, kg: [0.6, 4.2], coins: 84, fight: 0.85, depth: 0.68,
    spots: ['deep'], hours: 'dusk', body: '#8a7a4a', fin: '#5c4f2c', belly: '#e8ddba', pattern: 'mottle', shape: 'sleek' },
  { id: 'pike', name: 'Northern Pike', rarity: 2, kg: [0.8, 6.5], coins: 78, fight: 1.0, depth: 0.6,
    spots: ['logs', 'deep'], hours: 'day', body: '#4f6e4a', fin: '#31482e', belly: '#dfe4c2', pattern: 'spots', shape: 'long' },
  { id: 'catfish', name: 'Channel Catfish', rarity: 2, kg: [1.0, 8.0], coins: 66, fight: 1.05, depth: 0.75,
    spots: ['deep', 'logs'], hours: 'dusk', body: '#5a6a7d', fin: '#39485c', belly: '#cfd6da', pattern: 'plain', shape: 'heavy' },
  { id: 'carp', name: 'Mirror Carp', rarity: 2, kg: [1.2, 9.0], coins: 52, fight: 0.95, depth: 0.5,
    spots: ['reeds', 'deep'], hours: 'day', body: '#a87f45', fin: '#6e5226', belly: '#ecd9a8', pattern: 'scales', shape: 'heavy' },
  { id: 'koi', name: 'Golden Koi', rarity: 3, kg: [0.8, 4.5], coins: 260, fight: 0.9, depth: 0.42,
    spots: ['reeds'], hours: 'dawn', body: '#f0a832', fin: '#d97b1e', belly: '#fff3d0', pattern: 'koi', shape: 'sleek' },
  { id: 'sturgeon', name: 'Lake Sturgeon', rarity: 3, kg: [4.0, 18.0], coins: 120, fight: 1.35, depth: 0.9,
    spots: ['deep'], hours: 'any', body: '#6b6f66', fin: '#45483f', belly: '#d5d8cc', pattern: 'plates', shape: 'long' },
  { id: 'musky', name: 'Muskellunge', rarity: 3, kg: [2.5, 12.0], coins: 150, fight: 1.3, depth: 0.72,
    spots: ['logs', 'deep'], hours: 'day', body: '#7a6a48', fin: '#4f422a', belly: '#e6dcbc', pattern: 'bars', shape: 'long' },
  { id: 'moonfish', name: 'Moonfish', rarity: 4, kg: [1.5, 5.0], coins: 620, fight: 1.15, depth: 0.85,
    spots: ['deep', 'reeds'], hours: 'dawn', body: '#cfd8ec', fin: '#8fa3cc', belly: '#ffffff', pattern: 'glow', shape: 'round' },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// The three spots along the shore. Switching spot changes the backdrop
// dressing, the water tint and which species can bite.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', hint: 'Bluegill, koi, carp',
    water: ['#2e6f7e', '#173f52'], dressing: 'reeds' },
  { id: 'logs', name: 'Sunken Logs', hint: 'Bass and pike in the timber',
    water: ['#2a6577', '#14384a'], dressing: 'logs' },
  { id: 'deep', name: 'Deep Channel', hint: 'Sturgeon and moonfish',
    water: ['#245a78', '#0f2e44'], dressing: 'deep' },
];

// Shop stock. Rods widen the tension green zone and reel faster, lines
// raise the snap limit, lures change bite speed and rarity luck. Every
// category starts with its first item owned and equipped.
export const GEAR = {
  rod: [
    { id: 'rod-bamboo', name: 'Bamboo Rod', price: 0, reel: 1.0, zone: 0.30, blurb: 'Grandad’s old cane pole' },
    { id: 'rod-carbon', name: 'Carbon Rod', price: 180, reel: 1.25, zone: 0.38, blurb: 'Faster reel, wider green zone' },
    { id: 'rod-aurora', name: 'Aurora Rod', price: 520, reel: 1.55, zone: 0.46, blurb: 'Feather-light, forgiving tip' },
  ],
  line: [
    { id: 'line-twine', name: 'Twine Line', price: 0, strength: 1.0, blurb: 'Snaps if you bully it' },
    { id: 'line-braid', name: 'Braided Line', price: 140, strength: 1.35, blurb: 'Holds 35% more tension' },
    { id: 'line-spectra', name: 'Spectra Line', price: 420, strength: 1.75, blurb: 'Nearly unbreakable' },
  ],
  lure: [
    { id: 'lure-worm', name: 'Garden Worm', price: 0, bite: 1.0, luck: 0, blurb: 'Honest bait, honest fish' },
    { id: 'lure-spinner', name: 'Brass Spinner', price: 160, bite: 1.35, luck: 0.6, blurb: 'Quicker bites, better fish' },
    { id: 'lure-glow', name: 'Glow Lure', price: 460, bite: 1.5, luck: 1.4, blurb: 'Rare fish cannot resist it' },
  ],
};

export const GEAR_KINDS = [
  { id: 'rod', name: 'Rods' },
  { id: 'line', name: 'Lines' },
  { id: 'lure', name: 'Lures & Bait' },
];

// The day's quest board. Three are dealt each morning; finishing one
// pays its bonus on the spot and ticks the board.
export const QUEST_POOL = [
  { id: 'q-bass3', text: 'Land 3 Largemouth Bass', kind: 'species', species: 'bass', goal: 3, bonus: 150 },
  { id: 'q-trout2', text: 'Land 2 Rainbow Trout', kind: 'species', species: 'trout', goal: 2, bonus: 140 },
  { id: 'q-rare2', text: 'Land 2 Rare-or-better fish', kind: 'rarity', rarity: 2, goal: 2, bonus: 220 },
  { id: 'q-count8', text: 'Catch 8 fish today', kind: 'count', goal: 8, bonus: 120 },
  { id: 'q-weight12', text: 'Haul 12 kg of fish', kind: 'weight', goal: 12, bonus: 180 },
  { id: 'q-coins600', text: 'Earn 600 coins from fish', kind: 'coins', goal: 600, bonus: 200 },
  { id: 'q-perfect3', text: 'Hook 3 fish PERFECTLY', kind: 'perfect', goal: 3, bonus: 160 },
  { id: 'q-pike1', text: 'Land a Northern Pike', kind: 'species', species: 'pike', goal: 1, bonus: 170 },
  { id: 'q-cat1', text: 'Land a Channel Catfish', kind: 'species', species: 'catfish', goal: 1, bonus: 170 },
  { id: 'q-koi1', text: 'Land a Golden Koi', kind: 'species', species: 'koi', goal: 1, bonus: 400 },
  { id: 'q-big5', text: 'Land a fish over 5 kg', kind: 'bigfish', goal: 5, bonus: 240 },
  { id: 'q-spots3', text: 'Catch a fish at all 3 spots', kind: 'spots', goal: 3, bonus: 150 },
];

// Weather rolls every so often and bends the bite rate. `bite` multiplies
// how fast fish find the bobber, `luck` shifts rarity rolls.
export const WEATHER = [
  { id: 'calm', name: 'Calm dawn', icon: '☀', bite: 1.0, luck: 0 },
  { id: 'breeze', name: 'Light breeze', icon: '≋', bite: 1.15, luck: 0.2 },
  { id: 'rain', name: 'Soft rain', icon: '☂', bite: 1.35, luck: 0.5 },
  { id: 'golden', name: 'Golden hour', icon: '✦', bite: 1.2, luck: 0.9 },
  { id: 'mist', name: 'Lake mist', icon: '☁', bite: 0.85, luck: 0.7 },
];

// One fishing day: first light to last light, in game-clock hours, and
// how many real seconds the whole day lasts.
export const DAY = { startHour: 5.5, endHour: 19.5, seconds: 420 };

// Dawn palette, shared by sky, water and panels.
export const PALETTE = {
  ink: '#14232e',
  paper: '#fff6e3',
  gold: '#ffc94d',
  peach: '#ffb37a',
  rose: '#e87a8a',
  panel: 'rgba(16, 34, 46, 0.88)',
  panelEdge: 'rgba(255, 201, 77, 0.55)',
};
