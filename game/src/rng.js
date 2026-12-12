// Seeded RNG (mulberry32). State lives in a plain object so a whole run
// can be serialised, replayed in tests, and shared by seed.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  // Scramble small seeds so seed 1 and seed 2 diverge immediately.
  s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
  return { s: s >>> 0 };
}
export function next(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function int(rng, lo, hi) { // inclusive
  return lo + Math.floor(next(rng) * (hi - lo + 1));
}
export function pick(rng, arr) {
  return arr[Math.floor(next(rng) * arr.length)];
}
export function chance(rng, p) { return next(rng) < p; }
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(next(rng) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function weighted(rng, pairs) { // [[value, weight], ...]
  let total = 0;
  for (const [, w] of pairs) total += w;
  let roll = next(rng) * total;
  for (const [v, w] of pairs) { roll -= w; if (roll <= 0) return v; }
  return pairs[pairs.length - 1][0];
}
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
