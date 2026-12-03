import { describe, expect, it } from "vitest";
import { buildRectangleFootprint, retile, tileWall } from "@building-integrity/geometry";
import {
  FLOOR_ROOF_PANEL_WIDTH_IN,
  cornerPanelWidthIn,
  planFloorRoofPanelWidthsIn,
  windowHeaderDefaultWidthIn,
  windowHeaderWidthInRange,
} from "@building-integrity/panel-catalog";
import { jointsFromWidths, reportWallStacking } from "./panelStacking";
import { computeDeckPanelTakeoff } from "./deckPanelTakeoff";

/**
 * ⚠ **B15 BASELINE — how badly the floor and the wall disagree today.**
 *
 * > *"I want the floors, walls, and roof intersections of panels to be
 * > stacked and supported."* — Tommy, 2026-11-01
 *
 * Measured from the REAL tiler and the REAL deck planner, not from a fixture,
 * so these numbers move the moment either one does. That is the point: this
 * is the baseline any fix gets measured against, the same shape as the
 * no-overlapping-members audit.
 */

const DECK_EDGE_IN = 15.5; // the wall's own thickness, his rule
const STANDARD_IN = 48;
/** What it was until 2026-11-01: "24in core + two 3/4in plywood side faces". */
const FORMER_CORNER_IN = 25.5;

function wallJoints(wallLengthIn: number, cornerWidthIn: number): number[] {
  return jointsFromWidths(tileWall(wallLengthIn, STANDARD_IN, cornerWidthIn, "end").slots.map((s) => s.widthIn));
}

function deckJoints(runLengthIn: number): number[] {
  return jointsFromWidths(planFloorRoofPanelWidthsIn(runLengthIn, DECK_EDGE_IN)!);
}

function report(wallLengthIn: number, cornerWidthIn: number) {
  return reportWallStacking({
    wallId: "AB",
    wallJointsIn: wallJoints(wallLengthIn, cornerWidthIn),
    deckJointsIn: deckJoints(wallLengthIn),
  });
}

describe("⚠ B15: do the wall's joints land on the deck's?", () => {
  it("⚠ AT THE OLD 25.5in CORNER: not one of them stacked", () => {
    /* His building, before the change. Nothing stacked, on either wall. */
    for (const wallFt of [25.25, 22.75]) {
      const r = report(wallFt * 12, FORMER_CORNER_IN);
      expect({ wallFt, stacked: r.stackedCount, of: r.jointCount }).toEqual({
        wallFt,
        stacked: 0,
        of: r.jointCount,
      });
      expect(r.jointCount).toBeGreaterThan(0);
    }
  });

  it("⚠ AT TODAY'S CATALOG WIDTH: the full-width run stacks exactly", () => {
    /* ⚠ Reads the catalog rather than a literal, so this tracks the real
       default and fails the day it moves. Tommy, 2026-11-01: *"Let's change
       the default to 15.5\" so everything lands."* */
    expect(cornerPanelWidthIn.value).toBeCloseTo(DECK_EDGE_IN, 6);
    for (const wallFt of [25.25, 22.75]) {
      const r = report(wallFt * 12, cornerPanelWidthIn.value);
      expect({ wallFt, stackedAtLeast: r.stackedCount > 0 }).toEqual({ wallFt, stackedAtLeast: true });
      /* The whole full-width stretch, joint for joint. */
      expect(r.joints.slice(0, 4).every((j) => j.stacked)).toBe(true);
    }
  });

  it("⚠ the miss is 10in, and 10in is exactly the two runs' different first panel", () => {
    /* ⚠ Not bad luck — arithmetic. The wall opens with a 25.5in corner and
       the deck with a 15.5in edge, so the grids start 10in apart. Their PITCH
       already agrees: 48 is exactly two 24s. They would interleave perfectly
       if they began together. */
    expect(FORMER_CORNER_IN - DECK_EDGE_IN).toBeCloseTo(10, 9);

    const r = report(25.25 * 12, FORMER_CORNER_IN);
    /* Every joint on the full-width stretch misses by exactly that. */
    const fullWidthMisses = r.joints.slice(0, 4).map((j) => +j.offsetIn.toFixed(4));
    expect(fullWidthMisses).toEqual([10, 10, 10, 10]);
  });

  it("⚠ the grids lock at a 15.5in corner — which is the module working", () => {
    /* `panel_module_2ft_4ft`: floors and roofs on 24in, walls on 48in, "so
       load bears straight down". It already does, as soon as the two runs
       start together, and since 2026-11-01 they do. */
    const r = report(25.25 * 12, DECK_EDGE_IN);
    expect(r.stackedCount).toBeGreaterThan(0);
    expect(r.joints.slice(0, 4).map((j) => j.stacked)).toEqual([true, true, true, true]);
    expect(r.joints.slice(0, 4).map((j) => j.atIn)).toEqual([15.5, 63.5, 111.5, 159.5]);
  });

  it("⚠⚠ the TAIL no longer breaks it — the only miss left is the gap's own edge", () => {
    /* ⚠ **THIS ROW WAS THE DEFECT AND IS NOW THE FIX, 2026-12-03.** It read
       *"...but the TAIL still breaks it, even in phase"* and asserted
       `worstOffsetIn > 1`: the borrowed pair plus the 3/4in safety gap used
       to push the last stretch off the module by 3.88in, 7.75in and 7.00in
       on this 30ft wall.

       > *"I want the center line between joists/seam of panels of the floor
       > to be vertically lined up with the studs/seam of wall panels."*
       > — Tommy, 2026-12-02

       Two changes carry it. The leftover stands as ONE closer at the far end
       of the grid instead of being merged into a module and split in half in
       the middle of the run; and the gap is paid for by the panel beside it,
       so the two together measure a whole module.

       **What is left is 3/4in, once, and it is the safety gap's own far
       edge** — a joint the deck below has no reason to have, because the gap
       is a spacer rather than a panel. Asserted as EXACTLY the gap's width
       rather than "small", so a real regression cannot hide behind a
       tolerance. */
    const r = report(30 * 12, DECK_EDGE_IN);
    expect(r.unstackedAtIn).toHaveLength(1);
    expect(r.worstOffsetIn).toBeCloseTo(0.75, 9);
    expect(r.stackedCount).toBe(r.jointCount - 1);
  });

  it("reports an exact stack as stacked, and says which joints are not", () => {
    const r = reportWallStacking({
      wallId: "AB",
      wallJointsIn: [24, 48, 70],
      deckJointsIn: [24, 48, 72],
    });
    expect(r.stackedCount).toBe(2);
    expect(r.unstackedAtIn).toEqual([70]);
    expect(r.worstOffsetIn).toBeCloseTo(2, 9);
    expect(r.joints[2]!.nearestDeckJointIn).toBe(72);
  });

  it("a deck with no joints at all leaves every wall joint unsupported", () => {
    const r = reportWallStacking({ wallId: "AB", wallJointsIn: [24], deckJointsIn: [] });
    expect(r.stackedCount).toBe(0);
    expect(r.joints[0]!.nearestDeckJointIn).toBeNull();
    expect(r.joints[0]!.offsetIn).toBe(Number.POSITIVE_INFINITY);
    /* Infinity must not poison the worst-offset readout. */
    expect(r.worstOffsetIn).toBe(0);
  });

  it("⚠ a fresh window header is exactly two deck panels wide", () => {
    /* > *"Default window header can be right on 4-ft. That would make
       > headers and cells line up on floor studs and with roof studs
       > easier."* — Tommy, 2026-11-02

       Asserted as a RELATIONSHIP, not as the number 48: if the deck
       panel width ever moves, this says so instead of quietly agreeing
       with a stale constant. Same reason the corner baseline above reads
       `cornerPanelWidthIn` rather than writing 15.5. */
    expect(windowHeaderDefaultWidthIn.value).toBe(FLOOR_ROOF_PANEL_WIDTH_IN * 2);
    /* And it can never be the value the width clamp has to correct. */
    expect(windowHeaderDefaultWidthIn.value).toBeGreaterThanOrEqual(windowHeaderWidthInRange.minIn);
    expect(windowHeaderDefaultWidthIn.value).toBeLessThanOrEqual(windowHeaderWidthInRange.maxIn);
  });

  it("⚠ a wall of corner + 4ft headers and panels lands on every deck joint", () => {
    /* His *"majority of a building having 15.5 in wide, 2 ft, and 4 ft
       wide panels. Everything should pretty much land on each other with
       those"* — stated as a measurement rather than taken on faith. A run
       built only from those three widths stacks on a 24in deck joint for
       joint, which is what makes the 4ft header default worth having. */
    const widthsIn = [cornerPanelWidthIn.value, 48, 48, windowHeaderDefaultWidthIn.value, 24, 48, cornerPanelWidthIn.value];
    const wallLengthIn = widthsIn.reduce((a, b) => a + b, 0);
    /* The REAL deck planner, not a hand-written list of 24s — a fixture
       here would only prove the fixture. */
    const r = reportWallStacking({ wallId: "AB", wallJointsIn: jointsFromWidths(widthsIn), deckJointsIn: deckJoints(wallLengthIn) });
    expect(FLOOR_ROOF_PANEL_WIDTH_IN).toBe(24);
    expect(r.unstackedAtIn).toEqual([]);
    expect(r.stackedCount).toBe(r.jointCount);
  });
});

/**
 * ⚠⚠ **ONE GRID, END TO END — the real tiler and the real deck planner,
 * on the building he reported it on.**
 *
 * > *"East and West sides of the tiny house are looking great as far as studs
 * > being vertically aligned, but they are not lined up on the North or South
 * > sides."* — Tommy, 2026-12-02
 *
 * The rows above measure one wall against one deck run from hand-built
 * inputs. This one draws the Tiny House, tiles it with `retile` and plans its
 * decks with `computeDeckPanelTakeoff`, then compares them **in building
 * coordinates** — because that is where the bug lived and where no
 * wall-local measurement could see it.
 *
 * ⚠ **MEASURING IN WALL-LOCAL INCHES HIDES THIS ENTIRELY, and it fooled me
 * for a run.** Two opposite walls are tiled from their own start corners,
 * which are opposite ends of the same building axis. Read wall-locally they
 * look identical and both look wrong; read in building X one of them was
 * fine and the other was a mirror of it. Convert first.
 */
describe("⚠⚠ one grid: the Tiny House's long walls against its own floor", () => {
  const WIDTH_FT = 24;
  const DEPTH_FT = 16;
  const THICKNESS_IN = 15.5;

  /** Every joint on the walls that run along X, in building X. */
  const longWallJointsInBuildingX = () => {
    const fp = buildRectangleFootprint(WIDTH_FT, DEPTH_FT);
    const primary = new Set(fp.corners.map((c) => c.id));
    const slots = retile(fp, fp.corners[0]!.id, primary, STANDARD_IN, DECK_EDGE_IN, THICKNESS_IN);
    const pointOf = (id: string) => fp.corners.find((c) => c.id === id)!.point;
    const out: { wallId: string; jointsIn: number[] }[] = [];
    for (const wall of fp.walls) {
      const start = pointOf(wall.startCorner);
      const end = pointOf(wall.endCorner);
      /* Only the walls parallel to the deck run can have deck seams along
         them at all; the other pair is crossed by the panels, not jointed. */
      if (Math.abs(end.y - start.y) > Math.abs(end.x - start.x)) continue;
      const local = jointsFromWidths((slots[wall.id] ?? []).map((s) => s.widthIn));
      const startXIn = Math.min(start.x, end.x) * 12;
      const runsForward = end.x >= start.x;
      out.push({
        wallId: wall.id,
        jointsIn: local
          .map((j) => +(runsForward ? startXIn + j : WIDTH_FT * 12 - j).toFixed(4))
          .sort((a, b) => a - b),
      });
    }
    return out;
  };

  const floorSeamsInBuildingX = () => {
    const takeoff = computeDeckPanelTakeoff({
      footprint: buildRectangleFootprint(WIDTH_FT, DEPTH_FT),
      depthIn: THICKNESS_IN,
      fieldPanelWidthIn: FLOOR_ROOF_PANEL_WIDTH_IN,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: THICKNESS_IN,
    });
    const run = takeoff.runs.find((r) => r.kind === "floor")!;
    let atIn = 0;
    const seams = takeoff.instances.filter((i) => i.runIndex === run.index).map((i) => +(atIn += i.widthIn).toFixed(4));
    seams.pop(); // the far end is the building, not a seam
    return seams;
  };

  it("⚠⚠ BOTH long walls read the SAME joints in building X", () => {
    /* They did before this change too, and that is worth pinning: the two
       walls were already one grid with each other — what neither shared
       with the floor was the joint measured from the FAR corner. If a future
       change makes the pair disagree, the building stops looking deliberate
       long before anybody checks a deck seam. */
    const walls = longWallJointsInBuildingX();
    expect(walls).toHaveLength(2);
    expect(walls[0]!.jointsIn).toEqual(walls[1]!.jointsIn);
  });

  it("⚠⚠ every wall joint is a FLOOR seam, except the safety gap's own edge", () => {
    const floorSeams = floorSeamsInBuildingX();
    /* Non-vacuity: a floor that planned no seams would pass anything. */
    expect(floorSeams.length).toBeGreaterThan(8);

    for (const { wallId, jointsIn } of longWallJointsInBuildingX()) {
      const r = reportWallStacking({ wallId, wallJointsIn: jointsIn, deckJointsIn: floorSeams });
      /* ⚠ **Exactly one miss, and it is 3/4in — the gap's far edge.** A
         safety gap is a spacer, not a panel, so the deck below has no reason
         to have a seam there. Asserted as the gap's own width rather than as
         "small", so a real regression cannot hide behind a tolerance.
         Measured before his change: 4 of 8 stacked, worst miss 8.5in. */
      expect(r.unstackedAtIn, wallId).toHaveLength(1);
      expect(r.worstOffsetIn, wallId).toBeCloseTo(0.75, 9);
      expect(r.stackedCount, wallId).toBe(r.jointCount - 1);
    }
  });
});
