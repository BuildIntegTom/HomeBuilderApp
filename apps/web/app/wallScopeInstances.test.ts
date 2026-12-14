import { buildRectangleFootprint, type Footprint, type PanelSlot } from "@building-integrity/geometry";
import { describe, expect, it } from "vitest";
import { allPanelInstances } from "./panelInstances";

/**
 * ⚠ The per-wall scope switch, measured where it has to be true: the panel
 * instances. See `ProjectScope.excludedWallIds` — an excluded wall is drawn
 * but not supplied, so it must produce NOTHING to fabricate, count, weigh,
 * price, sheet, draw or export. Every one of those readers is downstream of
 * this list, which is why this is the test that matters.
 */

/* A(0,0) B(30,0) C(30,20) D(0,20) -> AB=N, BC=E, CD=S, DA=W. */
const fp = buildRectangleFootprint(30, 20);
const row = (): PanelSlot[] => [
  { type: "corner", widthIn: 15.5 },
  { type: "standard", widthIn: 48 },
  { type: "standard", widthIn: 48 },
  { type: "corner", widthIn: 15.5 },
];
const wallSlots: Record<string, PanelSlot[]> = { AB: row(), BC: row(), CD: row(), DA: row() };

/* ⚠ The 13th positional argument. Written through one helper so a miscount
   cannot silently land `excludedWallIds` in `seamStudXsByWallId`'s slot —
   tsc would catch that, but only because the types differ, which is luck
   rather than design. */
const build = (excluded?: ReadonlySet<string>) =>
  allPanelInstances(
    fp,
    wallSlots,
    48,
    "plywood",
    undefined, // gableTilesByWallId
    undefined, // boxBeamCoverageByWallId
    undefined, // storyHeightIn
    undefined, // midWallBeamsByWallId
    undefined, // maxPanelHeightIn
    undefined, // gableEaveHeightIn
    undefined, // interiorBearingWallsByWallId
    undefined, // seamStudXsByWallId
    excluded,
  );

describe("an excluded wall produces no panel instances", () => {
  it("absent means every wall is built — every existing caller is unaffected", () => {
    const all = build();
    expect(new Set(all.map((i) => i.wallId))).toEqual(new Set(["AB", "BC", "CD", "DA"]));
    expect(all.length).toBeGreaterThan(0);
  });

  it("⚠ an empty set is not an exclusion", () => {
    expect(build(new Set()).length).toBe(build().length);
  });

  it("excluding one wall removes exactly that wall's panels and nothing else", () => {
    const all = build();
    const without = build(new Set(["AB"]));
    expect(without.some((i) => i.wallId === "AB")).toBe(false);
    for (const kept of ["BC", "CD", "DA"]) {
      expect(without.filter((i) => i.wallId === kept).map((i) => i.name)).toEqual(
        all.filter((i) => i.wallId === kept).map((i) => i.name),
      );
    }
  });

  it("⚠ COVENTRY'S CASE: both long faces out, and the panels that remain are untouched", () => {
    const all = build();
    const without = build(new Set(["AB", "CD"]));
    expect(without.some((i) => i.wallId === "AB" || i.wallId === "CD")).toBe(false);
    /* The short ends keep their own corner panels. Their return legs now meet
       somebody else's 2x6 framing, which is exactly what his 2026-12-09 answer
       describes — not a hole in the building. */
    const ends = without.filter((i) => i.wallId === "BC" || i.wallId === "DA");
    expect(ends.filter((i) => i.panelType === "corner").length).toBe(4);
    expect(ends.map((i) => i.name)).toEqual(
      all.filter((i) => i.wallId === "BC" || i.wallId === "DA").map((i) => i.name),
    );
  });

  it("excluding every wall yields an empty building rather than throwing", () => {
    expect(build(new Set(["AB", "BC", "CD", "DA"]))).toEqual([]);
  });

  it("⚠ an unknown id excludes nothing — a stale id cannot delete a wall by accident", () => {
    expect(build(new Set(["NOPE"])).length).toBe(build().length);
  });
});

describe("interior walls", () => {
  /* ⚠ The REAL `InteriorWall` shape — `start`/`end`/`lengthFt`, not
     `a`/`b`. The first version of this test used a made-up shape, vitest ran
     it green, and `tsc` caught it. Both gates earn their keep. */
  const fpWithInterior: Footprint = {
    ...fp,
    interiorWalls: [
      { id: "I1", start: { x: 10, y: 0 }, end: { x: 10, y: 20 }, lengthFt: 20 },
      { id: "I2", start: { x: 20, y: 0 }, end: { x: 20, y: 20 }, lengthFt: 20 },
    ],
  };
  const slots: Record<string, PanelSlot[]> = { ...wallSlots, I1: row(), I2: row() };
  const buildI = (excluded?: ReadonlySet<string>) =>
    allPanelInstances(fpWithInterior, slots, 48, "plywood", undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, excluded);

  it("⚠ excluding one interior wall does NOT renumber the others — the series comes from the wall's position, not from how many are in scope", () => {
    const all = buildI();
    const i2Before = all.filter((i) => i.wallId === "I2").map((i) => i.name);
    expect(i2Before.length).toBeGreaterThan(0);
    const without = buildI(new Set(["I1"]));
    expect(without.some((i) => i.wallId === "I1")).toBe(false);
    expect(without.filter((i) => i.wallId === "I2").map((i) => i.name)).toEqual(i2Before);
  });
});
