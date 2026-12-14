import { footprintLoops } from "./footprintLoops";
import type { CornerId, Footprint } from "./types";

/**
 * ⚠ **WHICH RING A WALL IS IN, AND WHERE IT FALLS IN THE WALK — B35,
 * 2026-11-16; ⚠⚠ REVERSED 2026-12-12.**
 *
 * > *"From point of least accessability, clockwise, from out to in."*
 * > — Tommy, 2026-11-16
 *
 * > *"count up clockwise starting at point of least accessability walls,
 * > **interior to exterior**, first story to second story and beyond"*
 * > — Tommy, 2026-12-12, asked which way he meant and answering
 * > *"interior first"*
 *
 * The two outer clauses of his panel-numbering order, as indices. The install
 * sequence sorts on them; this is the only place that works them out.
 *
 * ## ⚠⚠ IN TO OUT, as of 2026-12-12 — and the reversal is HIS, asked directly
 *
 * The order used to be ring-major **outward first**: outer ring, inner ring,
 * dividing walls last, on the reasoning that a dividing wall's run has to wait
 * for the walls it butts into. He was asked which of his two phrasings stood,
 * with that reasoning quoted, and chose **interior first**.
 *
 * ⚠ **And it reads as the same rule as the clause beside it rather than as a
 * second one.** *"From the point of least accessibility"* is about reach: you
 * number first what you can get to last. A dividing wall is the hardest thing
 * on the plan to carry panels to once the outline is standing, and a
 * courtyard's inner ring cannot be reached through the building's own outer
 * wall at all. So:
 *
 * | ringIndex | what |
 * | --- | --- |
 * | `0` | the interior dividing walls |
 * | `1 …` | a courtyard's or concentric building's inner rings |
 * | last | the outer ring — the building's own outline |
 *
 * ⚠ **Nothing else reads this function**, which is why the reversal is
 * contained. The truck's load order is `computePanelLoadOrder`'s own walk and
 * did not move; checked by grep before changing it, because the two were
 * written from the same sentence of his and a reader may reasonably expect
 * them to share code.
 *
 * ## ⚠ "Clockwise" needs nothing done to it
 *
 * The footprint's wall ring is already a consistent perimeter traversal — each
 * wall's `endCorner` is the next wall's `startCorner` — and
 * `wallCompassDirection` treats **screen-up as North**, while a rectangle is
 * built `A(0,0) → B(w,0) → C(w,d) → D(0,d)`. On a y-down plan that is
 * top-left → top-right → bottom-right → bottom-left: **clockwise as drawn**.
 * So the walk direction is his direction already, and nothing here reverses or
 * re-derives it.
 *
 * ## ⚠ "From point of least accessibility" is a ROTATION, not a sort
 *
 * The same rotation `computePanelLoadOrder` already applies for the truck,
 * from his own earlier words: *"the stack order must correlate to the point of
 * least accessability. If the PLA is on the top left (NW) then that panel on
 * the corner is the top of the first stack."* The ring is rotated so the wall
 * that STARTS at that corner is index 0.
 *
 * ⚠ **The rotation is per ring and is unaffected by the reversal.** The outer
 * ring still rotates to the PLA; it simply numbers last now.
 *
 * ## ⚠ The winding is deliberately not read
 *
 * The outer ring is found by `isOuter` (largest area) rather than by its
 * winding, because **an inner ring winds the other way**: that is the trap
 * that made compass directions come out backwards on an inner ring in
 * October, when "outward" was taken as *away from the centroid*.
 *
 * ⚠ **An inner ring is NOT rotated**, because the least-accessible corner is a
 * corner of the building, which an inner ring does not touch. It keeps its own
 * order, which is still one consistent walk — there is no second PLA to
 * rotate it to, and inventing one would be inventing a fact about the site.
 *
 * ## ⚠ An INTERIOR wall is the innermost thing there is — B34, 2026-11-17
 *
 * That half is unchanged; only which end of the walk "innermost" lands on has
 * moved. A dividing wall is inside every ring, so it takes `ringIndex` **0**
 * and its panels number before every outline panel on the building.
 *
 * **Measured before any of this existed**: the Multiplex's `C1`-`C11` came out
 * interleaved with the north wall's — 0022, 0035, 0037, 0040 — because a wall
 * with no ring scored 0 on every positional field and sorted as though it were
 * the first wall of the outer ring. A crew would have been sent back and forth
 * across the building between panels. ⚠ **That failure is why `ringIndex` 0
 * for an interior wall has to be WRITTEN rather than left to the default**:
 * the number is now the same as the fallback, so a wall that falls through
 * would be indistinguishable from one that was placed — and it would land
 * among the dividing walls instead of among the outline's.
 */
export interface RingWallPosition {
  /** ⚠ 0 = the interior dividing walls; the OUTER ring is last. Reversed
   *  2026-12-12 — see this module's own note. */
  ringIndex: number;
  /** Position in that ring after the rotation. 0 = the least-accessible
   *  corner's own wall, for the outer ring. */
  wallIndex: number;
}

export function installRingWallOrder(
  footprint: Footprint,
  leastAccessibleCorner: CornerId,
): Map<string, RingWallPosition> {
  const byWallId = new Map<string, RingWallPosition>();

  /* ⚠ **Interior walls come FIRST and claim ringIndex 0** — his 2026-12-12
     answer. Their order among themselves is the order they are stored in,
     which is the order they were drawn; nothing better exists until a
     building has two. */
  (footprint.interiorWalls ?? []).forEach((wall, wallIndex) =>
    byWallId.set(wall.id, { ringIndex: 0, wallIndex }),
  );

  /* ⚠ Magnitude, via `isOuter`, not the signed area — see the note above.
     ⚠ **`a` before `b` puts the outer ring LAST**, where the old order put it
     first. A stable sort leaves the inner rings in loop order, which is the
     only order they have. */
  const rings = [...footprintLoops(footprint)].sort((a, b) => Number(a.isOuter) - Number(b.isOuter));

  rings.forEach((ring, index) => {
    /* ⚠ Offset past the dividing walls' slot, which exists whether or not the
       building has any — so a Multiplex and a plain box give the outline the
       same ring indices and only the Multiplex has anything ahead of it. */
    const ringIndex = index + 1;
    const startIdx = ring.walls.findIndex((w) => w.startCorner === leastAccessibleCorner);
    /* `<= 0` covers both "already first" and "not in this ring at all", and
       in both cases the ring keeps its own order. */
    const rotated =
      startIdx <= 0 ? ring.walls : [...ring.walls.slice(startIdx), ...ring.walls.slice(0, startIdx)];
    rotated.forEach((wall, wallIndex) => byWallId.set(wall.id, { ringIndex, wallIndex }));
  });

  return byWallId;
}
