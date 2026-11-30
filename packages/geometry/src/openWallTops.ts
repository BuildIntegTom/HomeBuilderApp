import { wallRoofTopsFor, type SimpleRoofResult } from "./simpleRoofPlanes";
import type { Footprint } from "./types";

/* ──────────────────────────────────────────────────────────────────────────
   A WALL WITH ROOF ABOVE IT AND NOTHING IN BETWEEN

   A roof plane is laid on the footprint's BOUNDING BOX, so a wall that is not
   on that box has the roof passing over its top plate. The app already knows
   this and already closes it — but only on a MITERED shape, where
   `applyRoofDefaultsForFootprint` gives every wall with roof above it its own
   gable row, which is Tommy's *"some very unique gable panels"* of
   2026-11-15.

   ⚠ **Nothing does it for a shape of right angles.** There, only the two
   walls at the ends of the ridge get a row — so a bump in or a bump out, the
   only right-angled shape that is not its own bounding box, leaves its
   jogged wall stopping at eave height with the roof going by overhead.
   Measured 2026-11-29 on a Tiny House with one 8'-7" bump-out 5'-7 5/8"
   deep: **1ft 10 1/2in of air** over two stretches of the north wall.

   ⚠ **THIS MODULE MEASURES AND DOES NOT DECIDE.** What belongs over a jog —
   a raised wall top, a return gable, a valley, or a different roof over the
   bump altogether — is a building decision with a water path attached, and
   it is Tommy's. The app draws the bounding-box roof either way; this is
   what lets it say so.
   ────────────────────────────────────────────────────────────────────────── */

export interface OpenWallTop {
  wallId: string;
  /** How far the roof stands above this wall's top plate at its highest
   *  point, in inches. */
  aboveEaveIn: number;
  /** How long that wall is, so a report can say how much of the building. */
  lengthFt: number;
}

/**
 * Every wall the roof passes over without anything built to meet it.
 *
 * `closedWallIds` is what the caller has already dealt with — the gable-end
 * walls and a shed's cross-tilted tall wall. A wall in that set is left out
 * however tall the roof above it stands, because something IS built there.
 *
 * ⚠ **`minIn` is a real threshold, not a float guard.** A roof an inch above
 * a wall is a tolerance; a roof a foot above it is a hole. The caller passes
 * the same minimum the gable row itself uses, so the two cannot disagree
 * about what counts as worth building.
 *
 * Sorted tallest first, so a report can lead with the worst.
 */
export function wallTopsOpenToRoof(
  footprint: Footprint,
  roof: SimpleRoofResult,
  eaveHeightFt: number,
  closedWallIds: ReadonlySet<string>,
  minIn: number,
): OpenWallTop[] {
  if (roof.refusal !== null || roof.planes.length === 0) return [];
  const lengthById = new Map(footprint.walls.map((w) => [w.id, w.lengthFt]));
  return wallRoofTopsFor(footprint, roof, eaveHeightFt)
    .filter((top) => !closedWallIds.has(top.wallId) && top.tallerAboveEaveIn > minIn)
    .map((top) => ({
      wallId: top.wallId,
      aboveEaveIn: top.tallerAboveEaveIn,
      lengthFt: lengthById.get(top.wallId) ?? 0,
    }))
    .sort((a, b) => b.aboveEaveIn - a.aboveEaveIn);
}
