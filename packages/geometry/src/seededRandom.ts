/**
 * **A `randomFn` that can be drawn twice and give the same answer.**
 *
 * This package already takes randomness as a parameter rather than reaching
 * for `Math.random` itself — `seedDefaultOpenings` in `retile.ts` and
 * `computeGableTiledRow` both accept `randomFn: () => number = Math.random`,
 * *"injectable for deterministic tests."* This is the other caller of that
 * seam: a place that wants real randomness but has to be able to produce it
 * again.
 *
 * ⚠ **Why that is not a contradiction with keeping the app random.** Tommy's
 * 2026-11-26 decision stands: a pre-design seeds its openings randomly on
 * purpose, and nothing here makes the app deterministic between user actions.
 * What this fixes is a narrower fault — a React state updater must be pure,
 * because React may run it more than once for one user action, and an updater
 * that calls `Math.random` lands the auto-seeded window in a different bay
 * each time it is replayed. Drawing ONE seed outside the updater and building
 * a fresh generator from it inside means the action rolls the dice once and
 * every replay of that action agrees. The roll is still a roll.
 *
 * `mulberry32` — a 32-bit generator chosen because it is the whole algorithm
 * in four lines, needs no state beyond one integer, and passes the only test
 * that matters here: same seed, same sequence; different seeds, different
 * sequences. It is NOT cryptographic and must never be used where that
 * matters.
 */
export function seededRandomFn(seed: number): () => number {
  /* Any finite seed is accepted, including the `Math.random()` fraction a
     caller will usually hand over, so no call site has to know to scale it. */
  let state = (Math.trunc(seed * 0x100000000) | 0) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}
