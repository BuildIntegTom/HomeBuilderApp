import { describe, expect, it } from "vitest";
import { INSTALL_PHASE_ORDER, type InstallPhase } from "./installSequence";
import {
  EMPTY_PANEL_NUMBER_LEDGER,
  PANEL_NUMBER_BLOCKS,
  formatPanelNumber,
  panelBlockNumberByKey,
  panelNumbering,
  stampPanelNumbers,
  type PanelNumberLedger,
} from "./panelNumber";

/**
 * ⚠⚠ **2026-12-13 — ONE BLOCK PER INSTALL PHASE.**
 *
 * > *"one idea is we could assign floor panels range to be 1-199, wall panels
 * > to be 200-499, and roof panels to be 500-999... If I'm in the shop and I
 * > see we have some 152 P, 153 P, 154H, 155S, I can imagine that would make a
 * > nice bundle"* — Tommy, 2026-12-13
 *
 * His sizing was backwards against the measurements — walls are the largest
 * family on every template — so the blocks here are his idea at the measured
 * proportions. See `docs/queue-2026-12-13-panel-numbering-scheme.md`.
 */

/** install order: the order they are listed. */
const order = (keys: readonly string[]): Map<string, number> =>
  new Map(keys.map((k, i) => [k, i + 1] as const));

const phases = (pairs: readonly (readonly [string, InstallPhase])[]): Map<string, InstallPhase> =>
  new Map(pairs.map(([k, p]) => [k, p] as const));

describe("PANEL_NUMBER_BLOCKS", () => {
  it("covers every install phase, with no gap and no overlap, across 1–999", () => {
    let expectedStart = 1;
    for (const phase of INSTALL_PHASE_ORDER) {
      const block = PANEL_NUMBER_BLOCKS[phase];
      expect(block.start, phase).toBe(expectedStart);
      expect(block.end, phase).toBeGreaterThan(block.start);
      expectedStart = block.end + 1;
    }
    expect(expectedStart - 1).toBe(999);
  });

  it("⚠ gives the WALLS the largest block, which is the correction to his draft", () => {
    /* Measured: Tiny House 51 wall / 13 floor / 12 roof; The Tank 68 / 25 / 48.
       Walls are the largest family on every template drawn. His 1-199 / 200-499
       / 500-999 gave the roof the largest block and the walls the smallest. */
    const size = (p: InstallPhase) => PANEL_NUMBER_BLOCKS[p].end - PANEL_NUMBER_BLOCKS[p].start + 1;
    for (const phase of INSTALL_PHASE_ORDER) {
      if (phase === "wall") continue;
      expect(size("wall"), phase).toBeGreaterThanOrEqual(size(phase));
    }
  });

  it("holds the largest project this app has measured, several times over", () => {
    /* The Cindy is 169 panels. Scaled to 500, that is ~250 wall, ~170 roof,
       ~90 floor. Pinned so shrinking a block is a decision, not an accident. */
    const size = (p: InstallPhase) => PANEL_NUMBER_BLOCKS[p].end - PANEL_NUMBER_BLOCKS[p].start + 1;
    expect(size("wall")).toBeGreaterThanOrEqual(250);
    expect(size("roof")).toBeGreaterThanOrEqual(170);
    expect(size("floor")).toBeGreaterThanOrEqual(90);
  });
});

describe("formatPanelNumber", () => {
  it("⚠ pads to THREE, which is exactly the space the blocks need", () => {
    expect([1, 12, 123].map(formatPanelNumber)).toEqual(["001", "012", "123"]);
  });

  it("grows rather than wrapping or truncating past 999", () => {
    expect(formatPanelNumber(1000)).toBe("1000");
  });
});

describe("panelBlockNumberByKey", () => {
  const keys = ["f1", "f2", "w1", "w2", "rb1", "r1"];
  const phaseMap = phases([
    ["f1", "floor"],
    ["f2", "floor"],
    ["w1", "wall"],
    ["w2", "wall"],
    ["rb1", "roof-bearing"],
    ["r1", "roof"],
  ]);

  it("starts each phase at its own block and counts up inside it", () => {
    const n = panelBlockNumberByKey(keys, order(keys), phaseMap);
    expect([...n.values()]).toEqual([1, 2, 200, 201, 600, 700]);
  });

  it("⚠ counts in INSTALL order, not in the caller's order", () => {
    const backwards = new Map([...order(keys)].map(([k, i]) => [k, 100 - i] as const));
    const n = panelBlockNumberByKey(keys, backwards, phaseMap);
    expect(n.get("f2")).toBe(1);
    expect(n.get("f1")).toBe(2);
  });

  it("⚠ puts a key the sequence never placed in the WALL block, rather than nowhere", () => {
    /* `installOrder` already answers this case with `Infinity` — sort it last,
       do not drop it. A number needs a block, not a sort position, and walls
       are both the largest block and the commonest part. */
    const stray = [...keys, "mystery"];
    const n = panelBlockNumberByKey(stray, order(stray), phaseMap);
    expect(n.get("mystery")).toBe(202);
  });
});

describe("⚠ the moment of issue stays invisible", () => {
  it("stamps exactly the numbers the drawing was already showing", () => {
    /* The whole continuity property, now per block: what a person read before
       pressing Issue is what gets frozen. Two code paths, one answer. */
    const keys = ["f1", "w1", "w2", "r1"];
    const phaseMap = phases([
      ["f1", "floor"],
      ["w1", "wall"],
      ["w2", "wall"],
      ["r1", "roof"],
    ]);
    const designing = panelNumbering(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys), phaseMap);
    const issued = stampPanelNumbers(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys), phaseMap);
    for (const key of keys) {
      expect(issued.codesByKey[key], key).toBe(designing.numberByKey.get(key));
    }
    expect(issued.codesByKey).toEqual({ f1: "001", w1: "200", w2: "201", r1: "700" });
  });
});

describe("retirement, inside the block", () => {
  it("⚠ never reissues a deleted panel's number to its replacement", () => {
    const keys = ["w1", "w2", "w3"];
    const phaseMap = phases(keys.map((k) => [k, "wall"] as const));
    const first = stampPanelNumbers(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys), phaseMap);
    expect(first.codesByKey).toEqual({ w1: "200", w2: "201", w3: "202" });
    /* w2 is deleted and a new panel drawn. */
    const live = ["w1", "w3", "w4"];
    const second = stampPanelNumbers(live, first, order(live), phases(live.map((k) => [k, "wall"] as const)));
    expect(second.codesByKey.w4).toBe("203");
    const n = panelNumbering(live, second, order(live), phases(live.map((k) => [k, "wall"] as const)));
    expect(n.retired).toEqual(["201"]);
  });

  it("⚠ each phase retires inside its own counter — a dead floor panel costs the walls nothing", () => {
    const phaseMap = phases([
      ["f1", "floor"],
      ["f2", "floor"],
      ["w1", "wall"],
    ]);
    const first = stampPanelNumbers(["f1", "f2", "w1"], EMPTY_PANEL_NUMBER_LEDGER, order(["f1", "f2", "w1"]), phaseMap);
    const live = ["f1", "w1", "w2"];
    const liveP = phases([
      ["f1", "floor"],
      ["w1", "wall"],
      ["w2", "wall"],
    ]);
    const second = stampPanelNumbers(live, first, order(live), liveP);
    expect(second.codesByKey.w2).toBe("201");
    expect(second.nextSeqByPhase).toEqual({ floor: 3, wall: 202 });
  });
});

describe("⚠ overflow is reported, never absorbed", () => {
  const floorKeys = Array.from({ length: 205 }, (_, i) => `f${i}`);
  const phaseMap = phases(floorKeys.map((k) => [k, "floor"] as const));

  it("keeps numbering past the end of a full block rather than refusing a panel", () => {
    const n = panelBlockNumberByKey(floorKeys, order(floorKeys), phaseMap);
    const all = [...n.values()];
    expect(all[198]).toBe(199);
    expect(all[199]).toBe(200);
    expect(new Set(all).size).toBe(all.length);
  });

  it("names the phase whose block it spilled out of", () => {
    const n = panelNumbering(floorKeys, EMPTY_PANEL_NUMBER_LEDGER, order(floorKeys), phaseMap);
    expect(n.overflowPhases).toEqual(["floor"]);
  });

  it("says nothing when every number is inside its block", () => {
    const keys = ["f1", "w1", "r1"];
    const p = phases([
      ["f1", "floor"],
      ["w1", "wall"],
      ["r1", "roof"],
    ]);
    expect(panelNumbering(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys), p).overflowPhases).toEqual([]);
  });
});

describe("⚠ a project file written before the blocks", () => {
  it("has no per-phase counters and starts each block at its own start", () => {
    /* `nextSeqByPhase` is optional precisely so an older file stays readable.
       The legacy `nextSeq` is NOT reused as a block counter — doing so would
       drop a wall panel into the floor block. */
    const legacy: PanelNumberLedger = { codesByKey: { old: "0007" }, nextSeq: 8 };
    const keys = ["old", "w1"];
    const next = stampPanelNumbers(keys, legacy, order(keys), phases([["w1", "wall"]]));
    expect(next.codesByKey.old).toBe("0007");
    expect(next.codesByKey.w1).toBe("200");
  });

  it("⚠ keeps the width it was written with — this formats, it does not rewrite", () => {
    const legacy: PanelNumberLedger = { codesByKey: { old: "0042" }, nextSeq: 43 };
    const n = panelNumbering(["old"], legacy, order(["old"]), phases([["old", "wall"]]));
    expect(n.numberByKey.get("old")).toBe("0042");
  });
});

describe("⚠⚠ a pre-block ledger that already occupies a block", () => {
  it("never stamps a number a legacy run already owns", () => {
    /* The back door into the one failure this module exists to prevent: a
       250-panel project numbered before the blocks is a single run from 1, so
       it already owns 200-250. Seeding the wall block at its start would have
       put `200` on top of a panel that is already wearing it. */
    const legacyCodes: Record<string, string> = {};
    for (let i = 1; i <= 250; i += 1) legacyCodes[`old${i}`] = formatPanelNumber(i);
    const legacy: PanelNumberLedger = { codesByKey: legacyCodes, nextSeq: 251 };
    const keys = [...Object.keys(legacyCodes), "w-new"];
    const next = stampPanelNumbers(keys, legacy, order(keys), phases([["w-new", "wall"]]));
    expect(next.codesByKey["w-new"]).toBe("251");
    expect(new Set(Object.values(next.codesByKey)).size).toBe(251);
  });

  it("⚠ steps over a straggler, not just past a contiguous run", () => {
    /* A ledger with holes: 200 and 202 are taken, 201 is free. The seed alone
       would answer 203 and waste 201; the seed plus the step answers 201. */
    const legacy: PanelNumberLedger = { codesByKey: { a: "200", b: "202" }, nextSeq: 3 };
    const keys = ["a", "b", "x", "y"];
    const p = phases([
      ["x", "wall"],
      ["y", "wall"],
    ]);
    const next = stampPanelNumbers(keys, legacy, order(keys), p);
    expect(next.codesByKey.x).toBe("203");
    expect(next.codesByKey.y).toBe("204");
  });

  it("⚠ reads a four-digit legacy number as the SAME number as a three-digit one", () => {
    /* `"0200"` and `"200"` are one number. Comparing the strings would have
       missed the collision entirely. */
    const legacy: PanelNumberLedger = { codesByKey: { a: "0200" }, nextSeq: 2 };
    const keys = ["a", "x"];
    const next = stampPanelNumbers(keys, legacy, order(keys), phases([["x", "wall"]]));
    expect(next.codesByKey.x).toBe("201");
  });
});

describe("⚠ no phase map at all is the pre-block behaviour, untouched", () => {
  it("runs one counter from 1 and reports no overflow", () => {
    const keys = ["a", "b", "c"];
    const stamped = stampPanelNumbers(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys));
    expect(stamped.codesByKey).toEqual({ a: "001", b: "002", c: "003" });
    expect(stamped.nextSeqByPhase).toBeUndefined();
    const n = panelNumbering(keys, EMPTY_PANEL_NUMBER_LEDGER, order(keys));
    expect(n.overflowPhases).toEqual([]);
    expect(n.numberByKey.get("a")).toBe("001");
  });
});
