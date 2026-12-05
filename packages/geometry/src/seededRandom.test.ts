import { describe, expect, it } from "vitest";
import { seededRandomFn } from "./seededRandom";

describe("seededRandomFn", () => {
  it("gives the same sequence twice from one seed — the whole point", () => {
    const a = seededRandomFn(0.42);
    const b = seededRandomFn(0.42);
    const first = Array.from({ length: 20 }, () => a());
    const second = Array.from({ length: 20 }, () => b());
    expect(second).toEqual(first);
  });

  it("gives DIFFERENT sequences from different seeds, so a roll is still a roll", () => {
    /* Non-vacuity for the test above: an implementation that ignored its seed
       would pass that one and fail this one. */
    const a = Array.from({ length: 20 }, seededRandomFn(0.42));
    const b = Array.from({ length: 20 }, seededRandomFn(0.43));
    expect(a).not.toEqual(b);
    const tiny = Array.from({ length: 20 }, seededRandomFn(1e-9));
    expect(tiny).not.toEqual(a);
  });

  it("stays in [0, 1) over a long run, at seeds that stress the integer conversion", () => {
    /* `Math.random`'s own contract, which every call site here already
       assumes — `Math.floor(rand() * n)` must never return n. */
    for (const seed of [0, 1, -1, 0.5, 0.999999999, 123456789, -987654321, 1e-12]) {
      const rand = seededRandomFn(seed);
      for (let i = 0; i < 2000; i++) {
        const v = rand();
        expect(Number.isFinite(v), `seed ${seed}`).toBe(true);
        expect(v, `seed ${seed}`).toBeGreaterThanOrEqual(0);
        expect(v, `seed ${seed}`).toBeLessThan(1);
      }
    }
  });

  it("spreads across the range rather than sticking in one corner", () => {
    /* A generator that always returned 0.5 would satisfy everything above and
       pick the same bay every time. Ten buckets, 10,000 draws — each bucket
       lands within a third of its expected 1,000. */
    const rand = seededRandomFn(0.123);
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 10000; i++) buckets[Math.floor(rand() * 10)]!++;
    for (const [i, count] of buckets.entries()) {
      expect(count, `bucket ${i}`).toBeGreaterThan(666);
      expect(count, `bucket ${i}`).toBeLessThan(1334);
    }
  });

  it("picks every index of a short list, which is how the app uses it", () => {
    /* The app's only use is `list[Math.floor(rand() * list.length)]` over a
       handful of candidate bays. A generator with a short period or a bias
       could never reach some of them. */
    const seen = new Set<number>();
    for (let s = 0; s < 200; s++) seen.add(Math.floor(seededRandomFn(s / 200)() * 7));
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
