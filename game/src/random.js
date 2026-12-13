// Dawn Catch — a tiny seeded random source (mulberry32) so screenshot
// staging and playtests can replay the exact same morning, plus the
// small numeric helpers the rest of the game shares.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);

// A value in [lo, hi) from the seeded rng.
export const range = (rng, lo, hi) => lo + rng() * (hi - lo);

// Pick one entry of `list`, optionally weighted by `weightOf(entry)`.
export function pickWeighted(rng, list, weightOf) {
  let total = 0;
  for (const item of list) total += Math.max(0, weightOf(item));
  if (total <= 0) return list[Math.floor(rng() * list.length)];
  let roll = rng() * total;
  for (const item of list) {
    roll -= Math.max(0, weightOf(item));
    if (roll <= 0) return item;
  }
  return list[list.length - 1];
}

// Fisher–Yates shuffle driven by the seeded rng (quest dealing).
export function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
