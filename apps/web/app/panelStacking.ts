/**
 * ⚠ **IS A WALL JOINT HELD UP BY ANYTHING? — B15's first sentence, made
 * measurable.**
 *
 * > *"I want the floors, walls, and roof intersections of panels to be
 * > stacked and supported."* — Tommy, 2026-11-01
 *
 * A wall panel's two edges carry its share of everything above it. If the
 * deck below has a panel joint — and therefore a pair of structural girts —
 * directly under that edge, the load goes straight down into the deck's
 * framing. If the edge lands mid-panel instead, it bears on a deck panel's
 * skin and whatever girt happens to be nearby.
 *
 * ⚠ **Measured before anything was changed, on his 25ft 3in x 22ft 9in
 * building: ZERO of 13 deck joints land on a wall joint**, and every wall
 * joint sits up to 10.00in from the nearest one. That is not bad luck, it is
 * arithmetic:
 *
 * | run | first panel | then |
 * | --- | --- | --- |
 * | wall | corner, **25.5in** | 48in standards |
 * | deck | edge, **15.5in** (the wall's own thickness) | 24in field panels |
 *
 * 48 is exactly two 24s, so the two grids have the same PITCH and would
 * interleave perfectly — but they start 10in apart and therefore never meet.
 * Drop the corner to 15.5in and they lock immediately (verified: wall joints
 * at 15.5, 63.5, 111.5, 159.5 all land dead on deck joints), which is
 * `panel_module_2ft_4ft` working as intended. The corner is a **confirmed**
 * catalog value at 25.5in, though — "24in core + two 3/4in plywood side
 * faces" — so the offset is not a bug to delete.
 *
 * ⚠ **And even in phase, the TAIL used to break it.** On a 30ft wall with a
 * 15.5in corner the first five joints were exact and then the borrowed pair
 * plus the 3/4in safety gap pushed the rest out by 3.88in, 7.75in and 7.00in
 * before the far corner landed back on the grid. Whatever reconciled the two
 * runs had to survive the remainder, not just the full-width panels.
 *
 * ## ✅ HE DECIDED, 2026-12-02, and the tail is fixed
 *
 * This module used to end *"it makes no decision about which run gives way,
 * because that is a building decision and it is Tommy's."* He made it:
 *
 * - **The safety gap is paid for by the panel beside it**, so the two
 *   together measure one whole module instead of the gap adding 3/4in to the
 *   run — *"I love the number one recommended option here."*
 * - **The leftover stands as one closer at the end of the building AXIS**,
 *   where it used to be merged into a module and split in half in the middle
 *   of the run — *"Move it to the end of the axis."*
 * - **A roof run tiles on the building's grid** rather than laying its own
 *   edge panel inside the gable inset.
 *
 * ⚠ **The general statement is better than the arithmetic, and it is what
 * the fix rests on:** a wall panel is exactly two deck panels, so
 * `origin + 2f·k` IS `origin + f·(2k)`. **If both runs start at the same
 * point and put their leftover at the same end, every wall joint is a deck
 * seam on any building length** — no condition to check. See
 * `gridOriginEndFor`, which answers "the same point" per wall, and which
 * exists because two opposite walls are tiled from their own start corners
 * and those are opposite ends of one building axis.
 *
 * ⚠ **What is left is 3/4in, once per wall: the safety gap's own far edge.**
 * A gap is a spacer rather than a panel, so the deck below has no reason to
 * have a seam there. `panelStacking.test.ts` asserts exactly that figure
 * rather than a tolerance.
 *
 * This module still only MEASURES.
 */

/** Cumulative joint positions from a run of panel widths, far end excluded. */
export function jointsFromWidths(widthsIn: readonly number[]): number[] {
  const out: number[] = [];
  let atIn = 0;
  for (const widthIn of widthsIn) {
    atIn += widthIn;
    out.push(Number(atIn.toFixed(4)));
  }
  out.pop(); // the run's far end is the building, not a joint
  return out;
}

export interface StackedJoint {
  /** Along the wall, from its own start corner. */
  atIn: number;
  /** The closest joint in the deck below, or null when the deck has none. */
  nearestDeckJointIn: number | null;
  /** How far the deck joint misses by. Infinity when there is no deck joint. */
  offsetIn: number;
  /** Within tolerance, so the load goes straight down. */
  stacked: boolean;
}

export interface WallStackingReport {
  wallId: string;
  joints: StackedJoint[];
  /** How many of this wall's joints land on a deck joint. */
  stackedCount: number;
  /** Of this wall's joints. `stackedCount === jointCount` is the goal. */
  jointCount: number;
  /** The worst miss on this wall, in inches. 0 when every joint stacks. */
  worstOffsetIn: number;
  /** The unsupported joints, for a notice or a Review Log line. */
  unstackedAtIn: number[];
}

/**
 * ⚠ **Exact, not nearly.** Both runs are built on the same 1/8in grid and
 * [[dimensional_tightness]] is a standing rule, so the default tolerance is
 * floating-point slack and nothing more. A caller that wants to ask a looser
 * question has to say so in the call, where it can be read.
 */
export const STACKING_TOLERANCE_IN = 1e-6;

export function reportWallStacking(input: {
  wallId: string;
  wallJointsIn: readonly number[];
  deckJointsIn: readonly number[];
  toleranceIn?: number;
}): WallStackingReport {
  const toleranceIn = input.toleranceIn ?? STACKING_TOLERANCE_IN;
  const joints: StackedJoint[] = input.wallJointsIn.map((atIn) => {
    let nearestDeckJointIn: number | null = null;
    let offsetIn = Number.POSITIVE_INFINITY;
    for (const deckIn of input.deckJointsIn) {
      const deltaIn = Math.abs(deckIn - atIn);
      if (deltaIn < offsetIn) {
        offsetIn = deltaIn;
        nearestDeckJointIn = deckIn;
      }
    }
    return { atIn, nearestDeckJointIn, offsetIn, stacked: offsetIn <= toleranceIn };
  });

  const stacked = joints.filter((j) => j.stacked);
  return {
    wallId: input.wallId,
    joints,
    stackedCount: stacked.length,
    jointCount: joints.length,
    worstOffsetIn: joints.reduce((worst, j) => (Number.isFinite(j.offsetIn) ? Math.max(worst, j.offsetIn) : worst), 0),
    unstackedAtIn: joints.filter((j) => !j.stacked).map((j) => j.atIn),
  };
}

/* ────────────────────────────────────────────────────────────────────────
   ⚠⚠ **WHERE A WALL PUTS ITS LOAD DOWN, AND WHETHER THE DECK IS
   READY FOR IT — his 2026-12-03 ask.**

   > *"we should be having rough openings be landing properly. i think an
   > actual trick part here is while it is easy enough to make window ROs fit
   > the parameters of the panel stacking, kind of difficult with a 40 inch
   > door header... either absorbiton needs to happen or simply make sure
   > theres a structural girt in the floor panel there or something."*

   **A rough opening is the one place a wall stops being a wall.** Along a
   plain run the load comes down everywhere at once; at an opening it is
   gathered by the header and dumped onto two jack stud packs. Those two
   lines are the only concentrated bearing an ordinary wall has.

   ⚠ **And his fallback is a rule he has already given, for a different
   part.** 2026-10-23, on a column landing on a floor box: *"that floor box
   also needs a couple extra structural pieces such as more structural girts,
   one under each side of the panel resting above it."* A header's jack studs
   are the same question with a different thing on top, and
   `columnBearingGirtPositionsIn` already answers it — so this reuses that
   helper rather than inventing a second rule about the same geometry.
   ──────────────────────────────────────────────────────────────────────── */

/** Which way a wall runs across the plan. */
export type PlanAxis = "x" | "y";

/**
 * One wall's concentrated bearing, in BUILDING inches along its own axis.
 *
 * ⚠ **Building coordinates, not wall-local ones**, for the reason
 * `AGENTS.md` now records: two opposite walls are tiled from their own start
 * corners, which are opposite ends of one axis, so wall-local stations make a
 * matched pair look like a mismatched one. Convert once, here.
 */
export interface WallBearingPoints {
  wallId: string;
  /** The axis this wall runs along. */
  axis: PlanAxis;
  /** Its position on the OTHER axis — the wall's centre line, which is what
   *  picks the deck panel underneath it. */
  acrossIn: number;
  /** Every panel joint on the wall, building inches along `axis`. */
  jointsIn: number[];
  /** The two jack-stud lines of each opening, building inches along `axis`. */
  openingBearingIn: number[];
}

/**
 * The deck panel seams a wall can land on, and the ones it cannot.
 *
 * ⚠ **A deck run has seams along ONE axis only.** The panels are laid side
 * by side across the run and each spans the other way, so a wall parallel to
 * the RUN crosses every seam and a wall parallel to the SPAN crosses none at
 * all. That is not a gap in the deck: a wall parallel to the span sits along
 * one panel's length, carried by that panel's own two joists for its whole
 * length. **It is why an opening on such a wall is the case that needs a
 * girt** — there is no seam anywhere near it to land on, by construction.
 */
export interface DeckBearingReport {
  /** Walls that cross the deck's seams — the ones `reportWallStacking`
   *  measures. */
  runParallelWallIds: string[];
  /** Walls that lie ALONG a panel, where no seam exists to land on. */
  spanParallelWallIds: string[];
  /** Per wall, the girt stations the deck below it needs, in building inches
   *  along the SPAN axis. Only span-parallel walls appear. */
  girtStationsByWallId: Record<string, number[]>;
  /** The deck panel each of those walls sits on, by its centre line across
   *  the run. */
  acrossInByWallId: Record<string, number>;
}

/** Window, door and big header — the slot types that carry a HEADER and
 *  therefore put their load onto two jack stud packs.
 *
 * ⚠ Deliberately NOT `isReservationType`, which also covers `column` and
 * `open`. A column is itself a bearing part and the deck already answers for
 * it (`columnBearingGirtPositionsIn`); an `open` slot is a framed void with
 * no header above it and nothing to gather, so its edges are ordinary panel
 * joints. */
const HEADER_SLOT_TYPES = new Set(["window", "door", "big-header"]);

/**
 * One wall's joints and its openings' jack-stud lines, in BUILDING inches.
 *
 * `runStartOffsetIn` is `wallGeometryFor`'s own — taken rather than
 * re-derived, because a reflex corner makes a wall LONGER than its own
 * `lengthFt` and the run starts before its corner. See `wallGeometryFor`.
 */
export function wallBearingPointsFor(input: {
  wallId: string;
  /** The wall's two outline corners, in INCHES. */
  startPointIn: { x: number; y: number };
  endPointIn: { x: number; y: number };
  /** The plan's own centre, in inches — which side the wall's material is
   *  on. Used only to move `acrossIn` off the outline onto the wall's centre
   *  line, which is what picks the deck panel underneath. */
  planCentreIn: { x: number; y: number };
  thicknessIn: number;
  runStartOffsetIn: number;
  slots: readonly { type: string; widthIn: number }[];
}): WallBearingPoints {
  const dx = input.endPointIn.x - input.startPointIn.x;
  const dy = input.endPointIn.y - input.startPointIn.y;
  const axis: PlanAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
  const along = axis === "x" ? dx : dy;
  const dir = along >= 0 ? 1 : -1;
  const startAlongIn = axis === "x" ? input.startPointIn.x : input.startPointIn.y;
  const at = (localIn: number) => Number((startAlongIn + dir * localIn).toFixed(4));

  /* The wall's centre line: half its thickness in from the outline, toward
     the plan's middle. On an interior wall the outline IS the centre, and
     then both halves of this are 0 because the wall has no outside. */
  const acrossOutlineIn = axis === "x" ? input.startPointIn.y : input.startPointIn.x;
  const towardCentreIn = (axis === "x" ? input.planCentreIn.y : input.planCentreIn.x) - acrossOutlineIn;
  const inwardSign = Math.abs(towardCentreIn) < 1e-9 ? 0 : towardCentreIn > 0 ? 1 : -1;
  const acrossIn = Number((acrossOutlineIn + (inwardSign * input.thicknessIn) / 2).toFixed(4));

  const jointsIn: number[] = [];
  const openingBearingIn: number[] = [];
  let cursorIn = input.runStartOffsetIn;
  for (const slot of input.slots) {
    const endIn = cursorIn + slot.widthIn;
    if (HEADER_SLOT_TYPES.has(slot.type)) {
      /* ⚠ **BOTH EDGES, which is his column rule applied to a header.**
         2026-10-23, of a column landing on a floor box: *"more structural
         girts, one under each side of the panel resting above it."* A
         header's two jack stud packs are the two sides. */
      openingBearingIn.push(at(cursorIn), at(endIn));
    }
    jointsIn.push(at(endIn));
    cursorIn = endIn;
  }
  jointsIn.pop(); // the run's far end is the building, not a joint

  return {
    wallId: input.wallId,
    axis,
    acrossIn,
    jointsIn: jointsIn.slice().sort((a, b) => a - b),
    openingBearingIn: openingBearingIn.slice().sort((a, b) => a - b),
  };
}

/* ────────────────────────────────────────────────────────────────────────
   ⚠⚠ **ABSORPTION BY PANEL SURGERY — which deck seams fall INSIDE each
   wall panel. His 2026-12-03 second ask.**

   > *"Is there a way to make absorption happen to get everything back on
   > track to the pattern, while placing vertical studs or cripples or
   > something like that? Connect the seam? ... it's so clever how you can
   > just embed pieces of wood into panels via panel surgery to do a lot of
   > work structurally."*

   ⚠ **This is the other half of `reportWallStacking`, and it answers the
   question that one gives up on.** That function measures whether a wall
   JOINT lands on a deck seam. When it does not — a 40in door header is the
   case he named — the seam is still there and still carries a joist; it just
   falls somewhere inside a panel. This says exactly where, in that panel's
   own x, so `planSeamStuds` can put a stud at it.

   ⚠ **His rule is "studs/seam", not "seam".** *"the center line between
   joists/seam of panels of the floor to be vertically lined up with the
   studs/seam of wall panels"* — a stud satisfies it as well as a joint
   does, and `MAX_STUD_SPACING_IN`'s own doc comment in panel-catalog has
   said the same thing since the module was set: *"a stud under every one of
   those seams is what makes the load path run straight down."*
   ──────────────────────────────────────────────────────────────────────── */

/**
 * Per slot, the deck seams that fall inside it, in that slot's own x from
 * its start edge.
 *
 * Returns one array per slot, in the slots' own order, so a caller can index
 * it by `slotIndexInWall` without carrying a second map.
 *
 * ⚠ **A wall only crosses the seams on its OWN axis.** A seam in
 * `seamStationsIn.x` is a plane perpendicular to x; a wall running along x
 * crosses every one of them and a wall running along y crosses none. That is
 * the same fact `DeckBearingReport` records — a deck has seams along one
 * axis — read from the wall's side instead of the deck's.
 *
 * ⚠ **`runStartOffsetIn` is `wallGeometryFor`'s own**, taken rather than
 * derived: a reflex corner makes a wall LONGER than its `lengthFt` and its
 * run starts before its own corner.
 */
export function seamStudXsForWallSlots(input: {
  startPointIn: { x: number; y: number };
  endPointIn: { x: number; y: number };
  runStartOffsetIn: number;
  slots: readonly { widthIn: number }[];
  seamStationsIn: { x: readonly number[]; y: readonly number[] };
}): number[][] {
  const dx = input.endPointIn.x - input.startPointIn.x;
  const dy = input.endPointIn.y - input.startPointIn.y;
  const axis: PlanAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
  const along = axis === "x" ? dx : dy;
  const dir = along >= 0 ? 1 : -1;
  const startAlongIn = axis === "x" ? input.startPointIn.x : input.startPointIn.y;
  /**
   * ⚠⚠ **A DIAGONAL WALL'S ALONG-WALL INCH IS NOT ITS BUILDING INCH** —
   * measured on the octagon 2026-12-04, and the first version of this
   * function had it wrong.
   *
   * A deck seam is a line of constant x (or constant y). A wall running at
   * 45deg crosses that line at a real point, so there IS a true along-wall
   * position for the seam — but it is the axis delta divided by the
   * direction cosine, not the axis delta itself. On the octagon's four
   * chamfer walls (`trueLen` 79.5in across a 56.25in axis span) that factor
   * is 1.414, and eighteen seam studs were being placed at ~71% of their
   * correct distance from the panel's start edge. On a 48in panel that is a
   * stud up to 14in away from the seam it exists to sit on — worse than no
   * stud, because the shop sheet states it confidently.
   *
   * ⚠ It is exactly 1 on every axis-aligned wall, so no rectangle,
   * multiplex or courtyard building moves by this. That is precisely why
   * the rectangle tests could not see it, and why the octagon is now in
   * `seamStudWiring.test.ts`.
   */
  const alongPerAxisIn = Math.abs(along) > 0 ? Math.hypot(dx, dy) / Math.abs(along) : 1;
  /* Building inches back to this wall's own run coordinate. */
  const localOf = (buildingIn: number) => dir * (buildingIn - startAlongIn) * alongPerAxisIn;
  const stations = (axis === "x" ? input.seamStationsIn.x : input.seamStationsIn.y).map(localOf);

  const out: number[][] = [];
  let cursorIn = input.runStartOffsetIn;
  for (const slot of input.slots) {
    const endIn = cursorIn + slot.widthIn;
    const from = cursorIn;
    out.push(
      stations
        .filter((localIn) => localIn > from + STACKING_TOLERANCE_IN && localIn < endIn - STACKING_TOLERANCE_IN)
        .map((localIn) => Number((localIn - from).toFixed(4)))
        .sort((a, b) => a - b),
    );
    cursorIn = endIn;
  }
  return out;
}
