import { describe, expect, it } from "vitest";
import { buildRectangleFootprint } from "./footprint";
import {
  addInteriorWalls,
  isInteriorWallPlanRefusal,
  nextHandPlacedInteriorWallId,
  planInteriorWallSpans,
  removeInteriorWall,
  type InteriorWallPlan,
} from "./interiorWallEdit";
import { buildMultiplexFootprint } from "./multiplex";
import type { Footprint } from "./types";

const THICKNESS_IN = 15.5;
const THICKNESS_FT = THICKNESS_IN / 12;
/** The narrowest panel the shop builds is the wall's own depth. */
const MIN_LENGTH_IN = THICKNESS_IN;

const planOrThrow = (fp: Footprint, req: Parameters<typeof planInteriorWallSpans>[2]): InteriorWallPlan => {
  const plan = planInteriorWallSpans(fp, THICKNESS_IN, req, MIN_LENGTH_IN);
  if (isInteriorWallPlanRefusal(plan)) throw new Error(`refused: ${plan.message}`);
  return plan;
};

describe("planInteriorWallSpans", () => {
  it("spans the building between the INSIDE faces, which is his butts-square", () => {
    const fp = buildRectangleFootprint(40, 24);
    const { spans } = planOrThrow(fp, { axis: "y", atFt: 20 });
    expect(spans).toHaveLength(1);
    const span = spans[0]!;
    expect(span.start.x).toBeCloseTo(20, 9);
    expect(span.end.x).toBeCloseTo(20, 9);
    /* One wall thickness in from each of the two walls it butts, exactly as
       `buildMultiplexFootprint` starts its centre wall. */
    expect(Math.min(span.start.y, span.end.y)).toBeCloseTo(THICKNESS_FT, 9);
    expect(Math.max(span.start.y, span.end.y)).toBeCloseTo(24 - THICKNESS_FT, 9);
  });

  it("agrees with the Multiplex's own centre wall, to the bit", () => {
    /* The template placed its centre wall by hand before this module
       existed. Two derivations of "where does a dividing wall go" is how a
       hand-placed wall and a templated one come to be different walls. */
    const mp = buildMultiplexFootprint({ widthFt: 36, depthFt: 36, wallThicknessIn: THICKNESS_IN });
    const centre = mp.interiorWalls!.find((w) => w.id === "CTR")!;
    const plain = buildRectangleFootprint(36, 36);
    const { spans } = planOrThrow(plain, { axis: "y", atFt: 18 });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.start.x).toBeCloseTo(centre.start.x, 9);
    expect(Math.min(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(Math.min(centre.start.y, centre.end.y), 9);
    expect(Math.max(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(Math.max(centre.start.y, centre.end.y), 9);
  });

  it("clamps the run when a wall is asked to stop partway — Coventry's own case", () => {
    const fp = buildRectangleFootprint(40, 24);
    const { spans } = planOrThrow(fp, { axis: "y", atFt: 12, fromFt: 4, toFt: 14 });
    expect(spans).toHaveLength(1);
    expect(Math.min(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(4, 9);
    expect(Math.max(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(14, 9);
  });

  it("a clamp WIDER than the building still stops at the inside face", () => {
    const fp = buildRectangleFootprint(40, 24);
    const { spans } = planOrThrow(fp, { axis: "y", atFt: 12, fromFt: -100, toFt: 100 });
    expect(Math.min(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(THICKNESS_FT, 9);
    expect(Math.max(spans[0]!.start.y, spans[0]!.end.y)).toBeCloseTo(24 - THICKNESS_FT, 9);
  });

  it("refuses a line that misses the building", () => {
    const fp = buildRectangleFootprint(40, 24);
    const plan = planInteriorWallSpans(fp, THICKNESS_IN, { axis: "y", atFt: 60 }, MIN_LENGTH_IN);
    expect(isInteriorWallPlanRefusal(plan) && plan.reason).toBe("misses-building");
  });

  it("refuses a span too short to hold one panel, and says how short", () => {
    const fp = buildRectangleFootprint(40, 24);
    const plan = planInteriorWallSpans(fp, THICKNESS_IN, { axis: "y", atFt: 12, fromFt: 4, toFt: 4.5 }, MIN_LENGTH_IN);
    expect(isInteriorWallPlanRefusal(plan) && plan.reason).toBe("too-short");
    if (isInteriorWallPlanRefusal(plan) && plan.reason === "too-short") {
      expect(plan.longestIn).toBeCloseTo(6, 9);
    }
  });

  it("⚠ a line across a NOTCH comes back as two walls, because that is what gets built", () => {
    /* A plain rectangle cannot show this; the L is the shape Coventry's main
       bar actually is. Corners wound the same way `buildRectangleFootprint`
       winds its own. */
    const L: Footprint = {
      corners: [
        { id: "A", point: { x: 0, y: 0 } },
        { id: "B", point: { x: 40, y: 0 } },
        { id: "C", point: { x: 40, y: 10 } },
        { id: "D", point: { x: 16, y: 10 } },
        { id: "E", point: { x: 16, y: 30 } },
        { id: "F", point: { x: 40, y: 30 } },
        { id: "G", point: { x: 40, y: 40 } },
        { id: "H", point: { x: 0, y: 40 } },
      ],
      walls: [],
    };
    L.walls = L.corners.map((c, i) => {
      const n = L.corners[(i + 1) % L.corners.length]!;
      return {
        id: `${c.id}${n.id}`,
        startCorner: c.id,
        endCorner: n.id,
        lengthFt: Math.hypot(n.point.x - c.point.x, n.point.y - c.point.y),
      };
    });
    const { spans } = planOrThrow(L, { axis: "y", atFt: 30 });
    expect(spans).toHaveLength(2);
    const runs = spans
      .map((s) => [Math.min(s.start.y, s.end.y), Math.max(s.start.y, s.end.y)] as const)
      .sort((a, b) => a[0] - b[0]);
    expect(runs[0]![0]).toBeCloseTo(THICKNESS_FT, 9);
    expect(runs[0]![1]).toBeCloseTo(10 - THICKNESS_FT, 9);
    expect(runs[1]![0]).toBeCloseTo(30 + THICKNESS_FT, 9);
    expect(runs[1]![1]).toBeCloseTo(40 - THICKNESS_FT, 9);
  });

  it("runs along X as readily as along Y — a building of parallel walls can be turned", () => {
    const fp = buildRectangleFootprint(40, 24);
    const { spans } = planOrThrow(fp, { axis: "x", atFt: 12 });
    expect(spans).toHaveLength(1);
    expect(spans[0]!.start.y).toBeCloseTo(12, 9);
    expect(Math.min(spans[0]!.start.x, spans[0]!.end.x)).toBeCloseTo(THICKNESS_FT, 9);
    expect(Math.max(spans[0]!.start.x, spans[0]!.end.x)).toBeCloseTo(40 - THICKNESS_FT, 9);
  });
});

describe("addInteriorWalls / removeInteriorWall", () => {
  it("adds walls with ids that collide with nothing, outline included", () => {
    const fp = buildRectangleFootprint(40, 24);
    const { spans } = planOrThrow(fp, { axis: "y", atFt: 10 });
    const once = addInteriorWalls(fp, spans);
    const twice = addInteriorWalls(once, planOrThrow(once, { axis: "y", atFt: 20 }).spans);
    expect(twice.interiorWalls!.map((w) => w.id)).toEqual(["IW1", "IW2"]);
    const ids = new Set([...twice.walls.map((w) => w.id), ...twice.interiorWalls!.map((w) => w.id)]);
    expect(ids.size).toBe(twice.walls.length + twice.interiorWalls!.length);
  });

  it("⚠ two spans of ONE clipped line do not both come back IW1", () => {
    const fp: Footprint = {
      ...buildRectangleFootprint(40, 40),
    };
    /* Hand-built U so one request yields two spans. */
    fp.corners = [
      { id: "A", point: { x: 0, y: 0 } },
      { id: "B", point: { x: 40, y: 0 } },
      { id: "C", point: { x: 40, y: 40 } },
      { id: "D", point: { x: 26, y: 40 } },
      { id: "E", point: { x: 26, y: 12 } },
      { id: "F", point: { x: 14, y: 12 } },
      { id: "G", point: { x: 14, y: 40 } },
      { id: "H", point: { x: 0, y: 40 } },
    ];
    fp.walls = fp.corners.map((c, i) => {
      const n = fp.corners[(i + 1) % fp.corners.length]!;
      return {
        id: `${c.id}${n.id}`,
        startCorner: c.id,
        endCorner: n.id,
        lengthFt: Math.hypot(n.point.x - c.point.x, n.point.y - c.point.y),
      };
    });
    const { spans } = planOrThrow(fp, { axis: "x", atFt: 30 });
    expect(spans).toHaveLength(2);
    const added = addInteriorWalls(fp, spans);
    expect(added.interiorWalls!.map((w) => w.id)).toEqual(["IW1", "IW2"]);
  });

  it("never takes an id the Multiplex template already used", () => {
    const mp = buildMultiplexFootprint({ widthFt: 36, depthFt: 36, wallThicknessIn: THICKNESS_IN, roofBearingWalls: true });
    expect(mp.interiorWalls!.map((w) => w.id)).toContain("CTR");
    expect(nextHandPlacedInteriorWallId(mp)).toBe("IW1");
  });

  it("stores a length that matches the two points it stored", () => {
    const fp = buildRectangleFootprint(40, 24);
    const added = addInteriorWalls(fp, planOrThrow(fp, { axis: "y", atFt: 10 }).spans);
    const w = added.interiorWalls![0]!;
    expect(w.lengthFt).toBeCloseTo(Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y), 6);
  });

  it("removes by id, and removing one that is not there changes nothing", () => {
    const fp = buildRectangleFootprint(40, 24);
    const added = addInteriorWalls(fp, planOrThrow(fp, { axis: "y", atFt: 10 }).spans);
    expect(removeInteriorWall(added, "IW1").interiorWalls).toEqual([]);
    expect(removeInteriorWall(added, "nope")).toBe(added);
  });
});
