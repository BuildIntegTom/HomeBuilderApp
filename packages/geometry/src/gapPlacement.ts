import type { Corner, CornerId, Wall, WallEnd } from "./types";

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Tommy's rule as pure geometry: **the gap goes at whichever end is FARTHER
 * from the least-accessible point.** Ties go to `end`, which is what `>=`
 * says and is the behaviour every rectangle has shipped with.
 *
 * ⚠ **Extracted from `computeGapEnd` on 2026-11-17 so an INTERIOR wall can
 * obey the same rule.** `computeGapEnd` reaches its two points through corner
 * ids, and an interior wall has no corner ids at all — it carries its own two
 * points, for the reason `InteriorWall` gives. The rule itself never needed
 * the ids; it needed three points. See `tileInteriorWalls`.
 */
export function gapEndFarthestFrom(
  startPoint: { x: number; y: number },
  endPoint: { x: number; y: number },
  leastAccessiblePoint: { x: number; y: number },
): WallEnd {
  return distance(endPoint, leastAccessiblePoint) >= distance(startPoint, leastAccessiblePoint) ? "end" : "start";
}

/**
 * Tommy's rule: the safety/gap panel goes on the far side of each wall —
 * furthest from the least-accessible corner. Compares straight-line
 * distance from each of the wall's two endpoints to that corner and
 * returns whichever end is farther.
 */
export function computeGapEnd(
  wall: Wall,
  leastAccessibleCornerId: CornerId,
  corners: Corner[],
): WallEnd {
  const leastAccessible = corners.find((c) => c.id === leastAccessibleCornerId)!;
  const start = corners.find((c) => c.id === wall.startCorner)!;
  const end = corners.find((c) => c.id === wall.endCorner)!;

  return gapEndFarthestFrom(start.point, end.point, leastAccessible.point);
}

/**
 * ⚠⚠ **WHICH END OF A WALL THE BUILDING'S GRID STARTS FROM — his one-grid
 * rule, 2026-12-02.**
 *
 * > *"I want the center line between joists/seam of panels of the floor to
 * > be vertically lined up with the studs/seam of wall panels ... And for
 * > those to be lined up with the [seam] between two joists/ roof panels."*
 *
 * A wall panel is exactly two deck panels, so `origin + 2f·k` IS
 * `origin + f·(2k)` and every wall joint is a deck seam — **provided both
 * runs start from the same point and put their leftover at the same end.**
 * There is no arithmetic condition beyond that; it holds on any building
 * length.
 *
 * ⚠ **The thing that broke it is that a wall is tiled from its OWN start
 * corner, and two opposite walls run in opposite directions.** On a
 * rectangle the north and south walls both lie along x but their start
 * corners are at opposite ends of it, so "the leftover goes at the end of
 * the run" put it at opposite ends of the BUILDING and only one of the pair
 * could agree with the deck below. Measured on the Tiny House: both long
 * walls carried a joint at 224.5in, which is `272.5 − 48k` from the far
 * corner and is not `15.5 + 24m` from the near one.
 *
 * **The grid's origin is the LOWER coordinate along the wall's own axis**,
 * which is where `deckPanelPlacements` starts a deck run from. A wall that
 * runs the other way is tiled from its `end` corner instead, and
 * `buildPlainMiddle` reverses the slot list on the way out so every consumer
 * still reads slots start-to-end exactly as before.
 *
 * ⚠ A wall PERPENDICULAR to the deck run has no deck seams along it at all,
 * so its answer does not matter for stacking — but it is given the same rule
 * rather than an exception, because the gable row above a wall takes that
 * wall's own widths and two walls answering differently for no reason is how
 * a building stops looking deliberate.
 *
 * ⚠ **The near-diagonal case is decided by the DOMINANT axis** (an octagon's
 * 45° facets, where |dx| and |dy| are equal): ties go to x, then to `start`.
 * Arbitrary but fixed — an octagon's facets have no shared axis to align to
 * and its decks are planned by `planDeckRunWidths` off the corners anyway.
 */
export function gridOriginEndFor(
  startPoint: { x: number; y: number },
  endPoint: { x: number; y: number },
): WallEnd {
  const dx = endPoint.x - startPoint.x;
  const dy = endPoint.y - startPoint.y;
  const along = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
  return along >= 0 ? "start" : "end";
}

/**
 * For shapes where every wall owns its own corner panels (octagon, etc. —
 * see `computeGapEnd` for the rectangle's alternative "least-accessible
 * corner" rule), there's no site-wide marker to place the safety/gap panel
 * against. Instead Tommy's rule is per-wall and purely geometric: the
 * "left" corner — as seen by someone standing outside the shell, facing
 * the wall — is always the safety end. For a wall's unit direction `dir`
 * (start->end) and its inward perpendicular, standing outside and facing
 * inward, "left" works out to be the `end` corner exactly when the inward
 * perpendicular is `rotate(dir, +90deg)` (i.e. `pointsInward` below) —
 * otherwise it's the `start` corner.
 */
export function computeSafetyEnd(wall: Wall, corners: Corner[]): WallEnd {
  const start = corners.find((c) => c.id === wall.startCorner)!.point;
  const end = corners.find((c) => c.id === wall.endCorner)!.point;
  const lengthPx = distance(start, end) || 1;
  const dir = { x: (end.x - start.x) / lengthPx, y: (end.y - start.y) / lengthPx };
  const perp = { x: -dir.y, y: dir.x };

  const centerX = corners.reduce((sum, c) => sum + c.point.x, 0) / corners.length;
  const centerY = corners.reduce((sum, c) => sum + c.point.y, 0) / corners.length;
  const pointsInward = perp.x * (centerX - start.x) + perp.y * (centerY - start.y) >= 0;

  return pointsInward ? "end" : "start";
}
