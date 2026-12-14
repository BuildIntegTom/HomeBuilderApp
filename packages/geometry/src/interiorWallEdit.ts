import { clipSegmentToPolygon, type ClippedSpan } from "./clipSegmentToPolygon";
import { quantizeFootprint } from "./eighths";
import { footprintBoundingBox, isOffsetRefusal, offsetFootprintInward } from "./offsetFootprint";
import type { Footprint, InteriorWall, Point } from "./types";

/**
 * ⚠ **PLACING AN INTERIOR WALL BY HAND — 2026-12-09, for Coventry.**
 *
 * > *"Is it possible to draw this straw panel request in the app? There are a
 * > bunch of parrelel walls."* — Tommy, 2026-12-09
 *
 * `Footprint.interiorWalls` has existed since B34 and everything downstream
 * already works for one: it is tiled, priced, numbered after the outline,
 * given its own shop sheets, drawn in 2D and 3D, and carried through every
 * export. **The only thing that could ever MAKE one was
 * `buildMultiplexFootprint`.** This module is the general maker, so a
 * building can have as many parallel cross-walls as it has room for.
 *
 * ## ⚠ A wall is CLIPPED to the building, never assumed to cross it
 *
 * The obvious implementation — run from one outside face to the opposite one
 * — is right for the Multiplex's 36x36 square and wrong for anything with a
 * notch in it. Coventry's main bar is an L, and a cross-wall placed over the
 * leg has to stop at the leg's own edge. `clipSegmentToPolygon` answers that
 * exactly, and it answers it for the hard case too: a line crossing a U
 * comes back as **two** spans, which is two walls, because that is what a
 * builder would build.
 *
 * ## ⚠ It clips to the INSIDE faces, which is his *"butts, square"*
 *
 * `buildMultiplexFootprint` starts its centre wall one wall thickness in from
 * each exterior wall, so the exterior walls *"take no new cut and do not
 * re-tile"* — his own answer, and the whole value of it. The general form of
 * *"one thickness in"* on a shape that is not a rectangle is the footprint
 * offset inward by one thickness, so that is the polygon the segment is
 * clipped against rather than the outline itself.
 */

/** Which way the wall runs. `"x"` is a wall running along the X axis (its two
 *  ends differ in x, its y is constant); `"y"` is the other. Deliberately NOT
 *  named for the compass: `WallSeriesLabel`'s own note is that an interior
 *  wall has no outside to face, and nothing here should start calling one
 *  "the north wall". */
export type InteriorWallAxis = "x" | "y";

export interface InteriorWallSpanRequest {
  axis: InteriorWallAxis;
  /** The constant coordinate, in feet, in footprint space: the wall's `y`
   *  when `axis` is `"x"`, its `x` when `axis` is `"y"`. */
  atFt: number;
  /** Optional clamp along the run, in feet, in footprint space. Absent means
   *  the full span the building gives. Coventry needs these: several of its
   *  cross-walls stop partway rather than crossing. */
  fromFt?: number;
  toFt?: number;
}

export type InteriorWallPlanRefusal =
  | { reason: "no-inside"; message: string }
  | { reason: "misses-building"; message: string }
  | { reason: "too-short"; message: string; longestIn: number };

export interface InteriorWallPlan {
  spans: ClippedSpan[];
}

export function isInteriorWallPlanRefusal(x: InteriorWallPlan | InteriorWallPlanRefusal): x is InteriorWallPlanRefusal {
  return "reason" in x;
}

const spanLengthFt = (span: ClippedSpan): number => Math.hypot(span.end.x - span.start.x, span.end.y - span.start.y);

/**
 * Where an interior wall would actually be built, given where it was asked
 * for. Zero, one or several spans — see the module note.
 *
 * `minLengthIn` is the shortest wall worth building: a wall has to hold at
 * least one panel, and the narrowest panel the shop makes is the wall's own
 * depth ([[panel-minimum-is-panel-depth]]). It is a PARAMETER rather than an
 * import because `packages/geometry` does not depend on
 * `packages/panel-catalog` — the same split `BracePattern` is declared under.
 */
export function planInteriorWallSpans(
  footprint: Footprint,
  thicknessIn: number,
  request: InteriorWallSpanRequest,
  minLengthIn: number,
): InteriorWallPlan | InteriorWallPlanRefusal {
  const inside = offsetFootprintInward(footprint, thicknessIn / 12);
  if (isOffsetRefusal(inside)) {
    return {
      reason: "no-inside",
      message: "This building has no inside left once the wall thickness is taken off every side, so there is nowhere for an interior wall to butt.",
    };
  }
  const polygon: Point[] = inside.corners.map((c) => c.point);
  const box = footprintBoundingBox(inside);
  /* A segment long enough to cross the inside polygon whichever way it runs,
     then clipped. Padding it past the box is deliberate: a line that starts
     exactly ON the boundary is a degeneracy `clipSegmentToPolygon` handles,
     but one that starts outside it is the case with no special reasoning at
     all. */
  const padFt = 1;
  const start: Point =
    request.axis === "x" ? { x: box.minX - padFt, y: request.atFt } : { x: request.atFt, y: box.minY - padFt };
  const end: Point =
    request.axis === "x" ? { x: box.maxX + padFt, y: request.atFt } : { x: request.atFt, y: box.maxY + padFt };

  const along = (p: Point): number => (request.axis === "x" ? p.x : p.y);
  const withAlong = (p: Point, v: number): Point => (request.axis === "x" ? { x: v, y: p.y } : { x: p.x, y: v });

  const clamped: ClippedSpan[] = [];
  for (const span of clipSegmentToPolygon(start, end, polygon)) {
    let lo = Math.min(along(span.start), along(span.end));
    let hi = Math.max(along(span.start), along(span.end));
    if (request.fromFt !== undefined) lo = Math.max(lo, request.fromFt);
    if (request.toFt !== undefined) hi = Math.min(hi, request.toFt);
    if (hi <= lo) continue;
    clamped.push({ start: withAlong(span.start, lo), end: withAlong(span.start, hi) });
  }

  if (clamped.length === 0) {
    return {
      reason: "misses-building",
      message: "No part of that line is inside the building, so there is nothing to build there.",
    };
  }
  const kept = clamped.filter((s) => spanLengthFt(s) * 12 >= minLengthIn);
  if (kept.length === 0) {
    const longestIn = Math.max(...clamped.map((s) => spanLengthFt(s) * 12));
    return {
      reason: "too-short",
      message: `The longest piece that line gives is ${longestIn.toFixed(1)}in, and the narrowest panel the shop builds is ${minLengthIn.toFixed(1)}in wide.`,
      longestIn,
    };
  }
  return { spans: kept };
}

/** ⚠ Distinct from the outline's `AB`/`BC`/… AND from the Multiplex's own
 *  `CTR`/`BRG-W`/`BRG-E`, so a hand-placed wall can never collide with one
 *  the template made. */
export const HAND_PLACED_INTERIOR_WALL_PREFIX = "IW";

/**
 * The next free `IW…` id. Walks every id the footprint already carries, the
 * OUTLINE's included: an interior wall's id keys its panels, its elevation
 * tab, its run stops and its beams in maps that are not split by which list
 * the wall came from, so a collision with `AB` would be two walls sharing a
 * row of panels.
 */
export function nextHandPlacedInteriorWallId(footprint: Footprint): string {
  const taken = new Set<string>([
    ...footprint.walls.map((w) => w.id),
    ...(footprint.interiorWalls ?? []).map((w) => w.id),
  ]);
  for (let n = 1; ; n += 1) {
    const id = `${HAND_PLACED_INTERIOR_WALL_PREFIX}${n}`;
    if (!taken.has(id)) return id;
  }
}

/**
 * The footprint with these spans added as interior walls.
 *
 * ⚠ **Quantized on the way out**, like every other footprint edit. A wall
 * whose length is not a whole eighth cannot be tiled to sum exactly to
 * itself, which is the one thing that may never ship
 * ([[dimensional-tightness-principle]]).
 */
export function addInteriorWalls(footprint: Footprint, spans: ClippedSpan[]): Footprint {
  const added: InteriorWall[] = [];
  for (const span of spans) {
    /* ⚠ The ids ALREADY ADDED in this call are in scope, or two spans of one
       clipped line would both come back `IW1`. */
    const id = nextHandPlacedInteriorWallId({
      ...footprint,
      interiorWalls: [...(footprint.interiorWalls ?? []), ...added],
    });
    added.push({
      id,
      start: span.start,
      end: span.end,
      lengthFt: Math.hypot(span.end.x - span.start.x, span.end.y - span.start.y),
    });
  }
  return quantizeFootprint({
    ...footprint,
    interiorWalls: [...(footprint.interiorWalls ?? []), ...added],
  });
}

/** The footprint without that interior wall. An id the building does not have
 *  is not an error: removing a wall twice means the same thing as removing it
 *  once. ⚠ The caller still has to drop the wall's own panels, run stops and
 *  beams — this returns the SHAPE, and nothing else knows what it keyed. */
export function removeInteriorWall(footprint: Footprint, id: string): Footprint {
  const remaining = (footprint.interiorWalls ?? []).filter((w) => w.id !== id);
  if (remaining.length === (footprint.interiorWalls ?? []).length) return footprint;
  return { ...footprint, interiorWalls: remaining };
}
