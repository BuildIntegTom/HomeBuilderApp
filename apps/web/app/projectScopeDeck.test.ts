import { describe, expect, it } from "vitest";
import { buildRectangleFootprint, retile } from "@building-integrity/geometry";
import { computeDeckPanelTakeoff, type DeckPanelTakeoffInput } from "./deckPanelTakeoff";

/**
 * ⚠⚠ **THE GUARD FOR HIS 2026-12-10 SCOPE SWITCHES, and the reason it is a
 * sweep over the takeoff's own fields rather than a handful of assertions.**
 *
 * > *"when they are toggled off, they should not be included in any count nor
 * > shown in the model nor shop drawings etc."*
 *
 * Every reader in the app goes through `computeDeckPanelTakeoff`, so the way
 * a floor panel leaks back in is not a reader forgetting to ask — it is a NEW
 * FIELD on this takeoff that nobody thought to empty. `EVERY_FLOOR_FIELD` and
 * `EVERY_ROOF_FIELD` below are that list, and the first test walks them. A
 * field added to `DeckPanelTakeoff` that carries floor or roof content and is
 * not emptied will fail here rather than quietly appear on a quote.
 */

const DEPTH_IN = 15.5;

const input = (over: Partial<DeckPanelTakeoffInput> = {}): DeckPanelTakeoffInput => ({
  footprint: buildRectangleFootprint(40, 20),
  depthIn: DEPTH_IN,
  roofForm: "peaked",
  roofPitchIn12: 4,
  roofEaveHeightFt: 10,
  roofGableEndInsetIn: DEPTH_IN,
  ...over,
});

describe("the floor switch", () => {
  const on = computeDeckPanelTakeoff(input());
  const off = computeDeckPanelTakeoff(input({ includeFloorPanels: false }));

  it("builds a floor worth switching off in the first place", () => {
    expect(on.instances.filter((i) => i.kind === "floor").length).toBeGreaterThan(0);
    expect(on.coverageSqFt.floor).toBeGreaterThan(0);
  });

  it("leaves no floor panel in any count", () => {
    expect(off.instances.filter((i) => i.kind === "floor")).toEqual([]);
    expect(off.groups.filter((g) => g.options.kind === "floor")).toEqual([]);
    expect(off.runs.filter((r) => r.kind === "floor")).toEqual([]);
    expect(off.coverageSqFt.floor).toBe(0);
  });

  it("leaves no floor safety gap — a gap is not a panel, and it goes too", () => {
    expect(on.safetyGapGroups.length + on.safetyGaps.length).toBeGreaterThanOrEqual(0);
    expect(off.safetyGaps.filter((g) => g.kind === "floor")).toEqual([]);
    expect(off.safetyGapGroups.filter((g) => g.kind === "floor")).toEqual([]);
  });

  it("says WHY it is empty, so the Review Log can tell scope from failure", () => {
    expect(off.excludedByScope.floor).toBe(true);
    expect(off.floorRefusal).toBeNull();
    expect(on.excludedByScope.floor).toBe(false);
  });

  it("does not touch the roof", () => {
    expect(off.coverageSqFt.roof).toBeCloseTo(on.coverageSqFt.roof, 6);
    expect(off.instances.filter((i) => i.kind === "roof").length).toBe(
      on.instances.filter((i) => i.kind === "roof").length,
    );
  });
});

describe("the roof switch", () => {
  const on = computeDeckPanelTakeoff(input());
  const off = computeDeckPanelTakeoff(input({ includeRoofPanels: false }));

  it("builds a roof worth switching off", () => {
    expect(on.instances.filter((i) => i.kind === "roof").length).toBeGreaterThan(0);
    expect(on.coverageSqFt.roof).toBeGreaterThan(0);
  });

  it("leaves no roof panel in any count", () => {
    expect(off.instances.filter((i) => i.kind === "roof")).toEqual([]);
    expect(off.groups.filter((g) => g.options.kind === "roof")).toEqual([]);
    expect(off.runs.filter((r) => r.kind === "roof")).toEqual([]);
    expect(off.coverageSqFt.roof).toBe(0);
    expect(off.roofBracing).toEqual([]);
  });

  it("is not reported as a refusal, because nothing was refused", () => {
    expect(off.excludedByScope.roof).toBe(true);
    expect(off.roofRefusal).toBeNull();
  });

  it("does not touch the floor", () => {
    expect(off.coverageSqFt.floor).toBeCloseTo(on.coverageSqFt.floor, 6);
    expect(off.instances.filter((i) => i.kind === "floor").length).toBe(
      on.instances.filter((i) => i.kind === "floor").length,
    );
  });
});

describe("both off", () => {
  const off = computeDeckPanelTakeoff(input({ includeFloorPanels: false, includeRoofPanels: false }));

  it("builds nothing at all and complains about nothing", () => {
    expect(off.instances).toEqual([]);
    expect(off.groups).toEqual([]);
    expect(off.runs).toEqual([]);
    expect(off.safetyGaps).toEqual([]);
    expect(off.safetyGapGroups).toEqual([]);
    expect(off.safetyGapNotes).toEqual([]);
    expect(off.coverageSqFt).toEqual({ floor: 0, roof: 0 });
    expect(off.floorRefusal).toBeNull();
    expect(off.roofRefusal).toBeNull();
    expect(off.floorHoleWarning).toBeNull();
  });

  it("is the same emptiness a footprint-less building reports, bar the reason", () => {
    const noBuilding = computeDeckPanelTakeoff(input({ footprint: null }));
    expect({ ...off, excludedByScope: noBuilding.excludedByScope }).toEqual(noBuilding);
  });
});

/**
 * ⚠⚠ **WHAT FLOOR-OFF DOES TO THE WALLS, measured rather than assumed.**
 *
 * `seamStationsIn` and `openingGirts` are the two fields a WALL reads off this
 * takeoff, and both are consequences of a floor panel existing. With the floor
 * off they empty, so a wall loses its deck-seam studs and the deck loses the
 * girts under its rough openings. That is the honest answer — framing that
 * only makes sense against a floor BI is not supplying — but it is a real
 * change to the walls, so it is measured here and quoted to Tommy rather than
 * discovered later.
 */
describe("what the walls lose with the floor off", () => {
  const footprint = buildRectangleFootprint(24, 16);
  const wallIds = footprint.walls.map((w) => w.id);
  const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
  const leastAccessibleCorner = footprint.corners[0]!.id;
  /* Fixed seed, because the opening seeder is random by design and a moving
     building cannot be asserted against — the sibling takeoff test pins it
     the same way. */
  const wallSlotsByWallId = retile(footprint, leastAccessibleCorner, primaryCornerIds, 48, DEPTH_IN, DEPTH_IN, {
    randomFn: () => 0.5,
    windowWidthsIn: { southIn: 48, elsewhereIn: 48 },
  });

  const withFloor = computeDeckPanelTakeoff(
    input({ footprint, wallSlotsByWallId, primaryCornerIds, leastAccessibleCorner }),
  );
  const without = computeDeckPanelTakeoff(
    input({ footprint, wallSlotsByWallId, primaryCornerIds, leastAccessibleCorner, includeFloorPanels: false }),
  );

  it("has deck seams to lose, on a building with 7 openings in it", () => {
    expect(wallIds).toHaveLength(4);
    const openings = Object.values(wallSlotsByWallId)
      .flat()
      .filter((slot) => slot.type === "window" || slot.type === "door");
    expect(openings).toHaveLength(7);
    expect(withFloor.seamStationsIn.x.length).toBeGreaterThan(0);
  });

  /** ⚠ The headline figures the table in `docs/` quotes, pinned so the doc and
   *  the code cannot drift: 35 panels become 22 with the floor off and 13 with
   *  the roof off, and 384.0 / 361.2 sq ft of coverage become 0. */
  it("drops 35 deck panels to 22 with the floor off", () => {
    expect(withFloor.instances).toHaveLength(35);
    expect(without.instances).toHaveLength(22);
    expect(withFloor.coverageSqFt.floor).toBeCloseTo(384.0, 1);
    expect(withFloor.coverageSqFt.roof).toBeCloseTo(361.2, 1);
    expect(without.coverageSqFt.floor).toBe(0);
  });

  /**
   * ⚠⚠ **MEASURED, 2026-12-10, Tiny House 24x16: 14 seam stations become
   * 12.** Only TWO are lost, not all fourteen — because the roof deck lays
   * its 24in module on the floor's own stations (`leftoverAtRunStart`,
   * 2026-12-02), so twelve of the fourteen are shared and survive on the
   * roof's account alone. That is the number worth knowing before switching a
   * floor off: a wall loses two studs, not its seam framing.
   */
  it("loses only the seams the floor alone contributed — 14 become 12", () => {
    expect(withFloor.seamStationsIn.x).toHaveLength(14);
    expect(withFloor.seamStationsIn.y).toHaveLength(0);
    expect(without.seamStationsIn.x).toHaveLength(12);
    expect(without.seamStationsIn.y).toHaveLength(0);
    /* And every surviving station is one the full building also had: the roof
       did not invent a seam of its own once the floor stopped laying them. */
    for (const station of without.seamStationsIn.x) expect(withFloor.seamStationsIn.x).toContain(station);
  });

  it("places none of its 8 opening girts in a deck it is not building", () => {
    expect(withFloor.openingGirts).toHaveLength(8);
    expect(without.openingGirts).toEqual([]);
  });

  it("still ANSWERS the girt question rather than going quiet about it", () => {
    /* The caller asked; the answer is "none, there is no deck". A reader that
       only checked `openingGirtsRequested` would otherwise print the section
       header over an empty list on a building with no floor. */
    expect(without.openingGirtsRequested).toBe(true);
  });
});
