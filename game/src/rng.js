// rng.js — deterministic seeded randomness for Bloom & Bramble.
// One tiny generator drives every shuffle and AI tie-break, so a duel is
// fully reproducible from its ?seed= value (screenshot presets rely on it).

/**
 * Create a mulberry32 pseudo-random generator from an integer seed.
 * Returns a function producing floats in [0, 1).
 */
export function createRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, bound) drawn from the generator. */
export function randomInt(rng, bound) {
  return Math.floor(rng() * bound);
}

/** Fisher–Yates shuffle in place, driven by the seeded generator. */
export function shuffleInPlace(rng, items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(rng, i + 1);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/** Pick one element of a non-empty list using the seeded generator. */
export function pickRandom(rng, items) {
  return items[randomInt(rng, items.length)];
}
