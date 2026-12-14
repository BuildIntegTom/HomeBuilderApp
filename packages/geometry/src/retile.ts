import { computeGapEnd, computeSafetyEnd, gapEndFarthestFrom, gridOriginEndFor } from "./gapPlacement";
import { cornerTurnAngleRad, footprintIsAllRightAngles, isConvexCorner, isRightAngleCorner } from "./cornerAngle";
import { reconcileBracedPlacement } from "./bracedPlacement";
import {
  getOpeningAnchors,
  markSafetyCorner,
  retileWithOpenings,
  safetyGapWidthForRunIn,
  tileWall,
  type OpeningAnchor,
} from "./tiling";
import { wallCompassDirection } from "./wallCompassDirection";
import { toEighths, wallFabricationLengthIn } from "./eighths";
import { applyWallRunStop, hasWallRunStop } from "./wallRunStop";
import {
  EMPTY_RUN_STOP_OPENING_MEMORY,
  mergeRunStopOpenings,
  partitionOpeningsByRunLength,
  partitionOpeningsByRunStop,
  type RunStopOpeningMemory,
} from "./runStopOpenings";
import type { BracePattern, CornerId, Footprint, PanelSlot, Wall, WallEnd, WallRunStop } from "./types";

/* ⚠ **`BracedSeed` was deleted on 2026-11-02 (B17).** It bundled the three
   project-wide inputs the two automatic bracing rules needed — seismic
   spacing, default pattern, default mirror — and threaded them through
   `retile`, `retilePreservingOpenings` and
   `retilePreservingOpeningsWithRunStopMemory` into `reconcileBracedPlacement`.
   Both rules are retired (Tommy: *"we're replacing it with something better"*),
   so there is nothing left to seed; see the record at the top of
   `bracedPlacement.ts`. A wall's EXISTING braced decisions are still carried
   across a retile, which never needed these. */

/** A fresh wall's own soft-default door/window suggestion (Tommy: "one
 * window on every row of slots... one door on the first level of the
 * east, south, and west faces", plus the 2026-11-03 window sizes below) —
 * bundled, purely to seed brand-new wall
 * positions; an existing wall's own
 * openings are never touched, same "already decided" precedent
 * `reconcileBracedPlacement` follows at the per-panel level. `randomFn`
 * defaults to `Math.random` — injectable for deterministic tests.
 * Omitted entirely (undefined) = today's exact behavior, no default
 * openings at all. */
export interface OpeningSeed {
  randomFn?: () => number;
  /**
   * How wide a seeded window is, by exposure.
   *
   * > *"Let's auto spawn windows to either be a 4' window on the south side
   * > and 2' windows one per wall on the other walls."* — Tommy, 2026-11-03
   *
   * ⚠ **Required, and deliberately not defaulted here.** These are building
   * figures and they live in `@building-integrity/panel-catalog`
   * (`seedWindowWidthsIn`); a fallback literal in geometry would be a second,
   * silently different answer to the same question. Asked what counts as the
   * south side, Tommy chose walls facing **dead S only** — on a rectangle
   * exactly one wall, and an octagon's SE/SW walls take `elsewhereIn`.
   *
   * These are SLOT widths, i.e. the header's own width. The clear rough
   * opening comes out narrower by a jack stud at each side — see
   * `computeRoughOpeningWidthIn`.
   */
  windowWidthsIn: { southIn: number; elsewhereIn: number };
  /**
   * ⚠⚠ **IS THIS PROJECT SELLING OPENINGS AT ALL? — his 2026-12-10 scope
   * switch, and the reason it has to be HERE rather than only on the slots.**
   *
   * > *"We are not selling any window or door packages, just walls and beam
   * > boxes for this project."* — Tommy
   *
   * Suppressing the openings a building already has is not enough on its own:
   * this seeder puts a fresh window and door on **every newly tiled wall**, so
   * a resize, a redraw, a wall split or a template load would hand the project
   * back the glazing it had just been told it is not selling. False and no
   * anchor is seeded — the wall is tiled as solid panels from the start.
   *
   * ⚠ It is a separate question from the slots' own suppression because they
   * act at different moments: this one stops openings being CREATED, and
   * `suppressOpeningsInSlots` parks the ones already there. A project needs
   * both, and either alone looks like it works.
   *
   * Omitted, true — every existing caller seeds exactly as it did.
   */
  seedOpenings?: boolean;
}

/**
 * A fresh wall's own default door/window pick (Tommy's own confirmed
 * scope): every wall gets 1 default window — **4ft on a dead-south wall, 2ft
 * on every other** (2026-11-03, see `OpeningSeed.windowWidthsIn`) — and a wall
 * facing exactly East, South, or West (via `wallCompassDirection`) also gets 1
 * default door, at the panel's own width as before.
 * Only ever called on a wall with no prior slots (see `retile`/
 * `tileOneWallPreservingOpenings`'s own `oldSlots === undefined` branch) —
 * `plainSlots` is `tileWall`'s own freshly-tiled output, so every
 * non-corner/gap slot is still plain "standard" here; bracing itself
 * hasn't been decided yet (that's `reconcileBracedPlacement`'s job,
 * called afterward), so it simply routes around whatever this reserves.
 *
 * Candidate positions exclude the first/last standard-family ordinal, and
 * **that exclusion outlived its own reason.** Tommy's confirmed answer was
 * that a default opening may only take a periodic MID-RUN brace's spot, never
 * a corner one — which was a statement about the two braces rule 1 of
 * `applyBracedPlacement` put at the ends of every wall. Both of that
 * function's rules were retired on 2026-11-02 (B17) and there is no corner
 * brace left to protect.
 *
 * ⚠ The exclusion is KEPT, and not because of inertia: his answer was about
 * where an app-chosen opening is allowed to appear on a wall he has not
 * touched yet, and the corner-touching panel is still the one position whose
 * width the tiler guarantees (`buildPlainMiddle` keeps the borrowed panel away
 * from it for the same reason). Re-deciding it is a change to the OPENING
 * default, which is his to make, not a side effect of retiring a brace rule.
 * A wall with fewer than 3 standard slots has no eligible non-corner candidate
 * at all — no default opening is seeded for it.
 */
function seedDefaultOpenings(
  plainSlots: PanelSlot[],
  wall: Wall,
  fp: Footprint,
  randomFn: () => number,
  windowWidthsIn: { southIn: number; elsewhereIn: number },
): OpeningAnchor[] {
  const standardSlotIndices: number[] = [];
  plainSlots.forEach((slot, slotIndex) => {
    if (slot.type === "standard") standardSlotIndices.push(slotIndex);
  });
  const candidateOrdinals: number[] = [];
  for (let ordinal = 1; ordinal < standardSlotIndices.length - 1; ordinal++) candidateOrdinals.push(ordinal);

  const anchors: OpeningAnchor[] = [];
  /* `widthIn` undefined = take the panel's own width, which is what a door
     does: its widths come from a door schedule, not from this module, and the
     panel the tiler already sized is the best stand-in for one. */
  const take = (type: "door" | "window", widthIn?: number) => {
    if (candidateOrdinals.length === 0) return;
    const pickAt = Math.floor(randomFn() * candidateOrdinals.length);
    const ordinal = candidateOrdinals.splice(pickAt, 1)[0]!;
    anchors.push({
      beforeStandardCount: ordinal,
      type,
      widthIn: widthIn ?? plainSlots[standardSlotIndices[ordinal]!]!.widthIn,
    });
  };

  const facing = wallCompassDirection(wall, fp);
  /* ⚠ Doors are untouched by the 2026-11-03 window change, and that was his
     call when asked: he specified windows, so only windows changed. */
  if (facing === "E" || facing === "S" || facing === "W") take("door");
  /* ⚠ **A 4ft window faces south, a 2ft window faces everywhere else** —
     Tommy, 2026-11-03. "South" is a wall facing dead S and nothing else: on a
     rectangle that is exactly one wall, and an octagon's SE and SW walls take
     the 2ft like the rest. See `OpeningSeed.windowWidthsIn`. */
  take("window", facing === "S" ? windowWidthsIn.southIn : windowWidthsIn.elsewhereIn);
  return anchors;
}

export interface CornerEndOwnership {
  hasCorner: boolean;
  /** Subtracted from tiling length — thicknessIn for a normal (convex)
   * butt-joint loser, 0 for a winner or a reflex-corner loser (see below).
   * Explicit rather than derived from `hasCorner` because a reflex loser
   * needs no inset at all, unlike a convex loser. */
  insetAmount: number;
  /** Added to tiling length — thicknessIn at a reflex corner this end
   * wins, so its corner panel reaches flush with the other wall's interior
   * face. Always 0 otherwise. */
  extraLengthIn: number;
}

export interface CornerOwnership {
  start: CornerEndOwnership;
  end: CornerEndOwnership;
}

/**
 * Rectangles (and bump-outs built on one) use Tommy's site-wide
 * "least-accessible corner" marker to orient each wall's gap panel.
 * Mitered shapes (octagon) have no such marker — instead each wall
 * independently marks its own "left, standing outside" corner as the
 * safety end (see `computeSafetyEnd`), and that same corner panel becomes
 * a distinct safety-oct-corner slot (see `markSafetyCorner`).
 */
export function isMiteredShape(fp: Footprint): boolean {
  return !footprintIsAllRightAngles(fp);
}

export function gapEndFor(fp: Footprint, wall: Wall, leastAccessible: CornerId): WallEnd {
  return isMiteredShape(fp) ? computeSafetyEnd(wall, fp.corners) : computeGapEnd(wall, leastAccessible, fp.corners);
}

/**
 * ⚠⚠ **Which end of an OUTLINE wall the building's grid starts from —
 * his one-grid rule, 2026-12-02.** See `gridOriginEndFor`, which holds the
 * reasoning; this only resolves the wall's two corner ids to points.
 *
 * ⚠ **One helper, called from every slot-building loop**, for the same
 * reason `gapEndFor` is: `retile` and
 * `retilePreservingOpeningsWithRunStopMemory` each walk the outline
 * separately, and two copies of this would be two chances for one building
 * to panelize differently depending on which path rebuilt it.
 */
export function gridOriginEndForWall(fp: Footprint, wall: Wall): WallEnd {
  const start = fp.corners.find((c) => c.id === wall.startCorner)?.point;
  const end = fp.corners.find((c) => c.id === wall.endCorner)?.point;
  /* A wall naming a corner this footprint does not have is not something any
     caller should produce; fall back to the pre-2026-12-03 answer rather
     than throwing on a drawing. */
  return start && end ? gridOriginEndFor(start, end) : "start";
}

/**
 * At a plain CONVEX 90deg corner, the locally LONGER of the two walls
 * meeting there RUNS THROUGH and owns the corner panel — the shorter one
 * butts flush against it (inset by one wall thickness), with no corner slot
 * of its own there. That is the conventional framing through-wall/butt-wall
 * convention: the through wall is the long, continuous one.
 *
 * ⚠ **This is the INVERSE of the rule that shipped until 2026-10-01, and the
 * comment that stood here claimed that same convention for the inverse.** The
 * old rule gave the corner to the SHORTER wall, so on Tommy's 241 x 155in
 * rectangle the two 12'11" walls ran vertex-to-vertex while both 20'1" walls
 * were inset 15.5in at each end — the long walls' panels stopped short of
 * where the short walls' ended, which is what he reported: *"the short sides
 * seem to protrude a little past where it should."* The arithmetic was never
 * wrong (every run summed exactly; the 62in of perimeter difference is
 * precisely 4 x 15.5in, one wall thickness per corner) — it was the wrong
 * wall.
 *
 * **Tommy's decision, 2026-09-30/10-01: the longer wall runs through and owns
 * BOTH its corner panels; the shorter wall butts into it and is inset at that
 * end.** He also cleared the consequence for existing work:
 * *"Totally fine changing any current drawings/projects."*
 *
 * ### The tie, and why it is encoded as a strict `>`
 *
 * Equal-length walls at a corner are the COMMON case here, not an edge one —
 * a square has four of them. **A tie goes to the SUCCESSOR wall**
 * (`nextWall`, the next wall round the ring), which is exactly what `a > b`
 * says and is the whole reason the comparison is strict rather than `>=`. Do
 * not "simplify" the strictness away: it carries the tiebreak.
 *
 * Why the successor: on a shape whose walls are all equal it PINWHEELS —
 * every wall owns its start corner and butts at its end, so all four runs
 * come out the same length and every wall is the same part. An id- or
 * index-based tiebreak instead hands one wall both of its corners and leaves
 * another with none (the old `wall.id < nextWall.id` rule did exactly that on
 * a square: AB owned two, DA owned none). The successor rule is a function of
 * the ring's own succession, so it depends on no object iteration order, no
 * id spelling and no array index — `walls.find(w => w.startCorner ===
 * wall.endCorner)` is the only ordering it uses, the same succession every
 * other ring walker in this package uses.
 *
 * ### The comparison is on the EIGHTH GRID, exactly, with no tolerance
 *
 * `wallFabricationLengthIn` in whole eighths — the same integer the tiler
 * sizes each run from — not `lengthFt` as a float. Two reasons, and the
 * second is the one that matters:
 *
 *   - **Right-angle corners are the only place this is asked**, and on a
 *     rectilinear shape `quantizeFootprint` makes every wall length an exact
 *     eighth. So the comparison is an integer identity rather than a float
 *     hope: two walls are either the same number of eighths long or they are
 *     not.
 *   - **The one shape whose sides are NOT bit-identically equal never reaches
 *     this rule at all.** Snapping an octagon's clip corners moves them by up
 *     to 1/16in, so its eight nominally-equal sides can differ by an eighth
 *     (see `buildOctagonFootprint`) — which, under a strict comparison, would
 *     flip ownership on a rounding difference. It cannot happen: every
 *     octagon corner is MITERED, `isRightAngleCorner` is false there, and the
 *     loop below `continue`s before any length is compared. A tolerance would
 *     only paper over a case that does not exist, while silently ignoring a
 *     deliberately hand-set 1/8in difference between two real walls.
 *     Exactness is both the stricter and the more honest choice.
 *
 * At a REFLEX (inside) 90deg corner — only possible once a bump-out
 * exists — a plain "who wins, flat inset" rule doesn't work: the
 * owning wall's interior face doesn't cross the other wall's line within
 * that wall's own segment at all. Tommy's fix: the *original* (pre-
 * existing) wall always wins there, and its effective tiling length gets
 * one wall-thickness added so its corner panel reaches flush with the new
 * wall's interior face. The losing (new) wall must NOT also inset by a
 * wall-thickness the way a convex loser would — that was verified by
 * direct pixel measurement to leave a wall-thickness-sized gap where
 * neither panel renders anything, since the extension only fills the
 * winner's own thickness band, not the strip on the loser's side of the
 * vertex. Instead the loser just reaches its own natural endpoint
 * un-inset; combined with the winner's extension, the two panels then
 * meet exactly at the vertex with no gap. "Original" is derived from
 * `primaryCornerIds` (a wall counts as original if at least one of its two
 * endpoints is a primary corner) — and falls back to locally-SHORTER-wins if
 * neither wall has a primary endpoint (e.g. a reflex corner between two
 * different bump-outs, a rare compound case).
 *
 * ⚠ **The reflex fallback was deliberately NOT flipped with the convex rule
 * on 2026-10-01, and it is deliberately NOT compared on the eighth grid
 * either.** Two reasons, both structural rather than stylistic. (1) Tommy's
 * decision is about the through-wall/butt-wall convention at a convex corner;
 * a reflex winner EXTENDS instead of insetting, so "the longer wall runs
 * through" is not a statement about it, and he has not been asked. (2) The
 * reflex rule exists in THREE places that must stay bit-identical, because a
 * disagreement puts a 3D wall box or a foundation ring segment a wall
 * thickness away from the panel run it is supposed to carry:
 * `wallBoxes3D`'s and `computeInsetPerimeterRing`'s copies derive their own
 * reflex extension from exactly this expression, `lengthFt` compare and all.
 * Changing the fallback means changing all three in lockstep, which is a
 * separate decision. **Recorded in the spec's top-level `## Open Items` under
 * the title "Should the REFLEX corner fallback flip to longer-wins too?"** —
 * search that sentence, and note the recommendation there is NOT to flip.
 *
 * ⚠ **A FOURTH place now depends on this staying unflipped**, created by this
 * same pass: `apps/web/app/squareBaleCornerRefusal.test.ts`'s notch fixture
 * reaches its two measured runs by having the notch's inner face win BOTH of
 * its reflex corners, which is a statement about shorter-wins-then-id. Flipping
 * the fallback re-aims that fixture; it does not just need the three copies
 * changed in lockstep.
 *
 * At a MITERED (non-90deg) corner — an octagon — both walls always own
 * their own corner panel there instead (symmetric), regardless of length, and
 * ownership never asks about length at all. **The flip of 2026-10-01 changes
 * nothing whatsoever about a mitered shape**: the `isRightAngleCorner` gate
 * below returns first, every octagon wall keeps both of its corner panels,
 * `computeSafetyEnd`'s "left corner seen from outside" gap rule and
 * `markSafetyCorner`'s `safety-oct-corner` slot are reached exactly as
 * before, and an octagon's eight runs are the lengths they always were.
 */
export function cornerOwnership(
  fp: Footprint,
  primary: Set<string>,
  thicknessIn: number,
): Record<string, CornerOwnership> {
  const ownership: Record<string, CornerOwnership> = {};
  for (const wall of fp.walls) {
    ownership[wall.id] = {
      start: { hasCorner: true, insetAmount: 0, extraLengthIn: 0 },
      end: { hasCorner: true, insetAmount: 0, extraLengthIn: 0 },
    };
  }

  for (const wall of fp.walls) {
    const nextWall = fp.walls.find((w) => w.startCorner === wall.endCorner);
    if (!nextWall) continue;
    const angle = cornerTurnAngleRad(wall, nextWall, fp.corners);
    if (!isRightAngleCorner(angle)) continue; // mitered — both keep owning (default above)

    /** The reflex-corner fallback ONLY — shorter-wins, tied on wall id. Kept
     * byte-for-byte identical to `wallBoxes3D`'s and
     * `computeInsetPerimeterRing`'s own copies (see the doc comment above for
     * why those three must agree), which is also why it still compares
     * `lengthFt` rather than whole eighths. The CONVEX rule below does not use
     * it. */
    const reflexFallbackWins = () =>
      wall.lengthFt !== nextWall.lengthFt ? wall.lengthFt < nextWall.lengthFt : wall.id < nextWall.id;

    if (isConvexCorner(wall, nextWall, fp.corners)) {
      // THE LONGER WALL RUNS THROUGH. `>` is strict on purpose: a tie goes to
      // the successor (`nextWall`), which pinwheels an equal-sided shape — see
      // the doc comment above. Whole eighths of the same fabrication length
      // the tiler will size the run from, never `lengthFt` floats.
      const wallWins = toEighths(wallFabricationLengthIn(wall)) > toEighths(wallFabricationLengthIn(nextWall));
      ownership[wall.id]!.end = { hasCorner: wallWins, insetAmount: wallWins ? 0 : thicknessIn, extraLengthIn: 0 };
      ownership[nextWall.id]!.start = {
        hasCorner: !wallWins,
        insetAmount: !wallWins ? 0 : thicknessIn,
        extraLengthIn: 0,
      };
    } else {
      const wallIsOriginal = primary.has(wall.startCorner) || primary.has(wall.endCorner);
      const nextIsOriginal = primary.has(nextWall.startCorner) || primary.has(nextWall.endCorner);
      const wallWins = wallIsOriginal !== nextIsOriginal ? wallIsOriginal : reflexFallbackWins();
      // Reflex: the loser gets insetAmount 0 (not thicknessIn) — see the
      // comment above for why a flat inset leaves a gap here.
      ownership[wall.id]!.end = { hasCorner: wallWins, insetAmount: 0, extraLengthIn: wallWins ? thicknessIn : 0 };
      ownership[nextWall.id]!.start = {
        hasCorner: !wallWins,
        insetAmount: 0,
        extraLengthIn: !wallWins ? thicknessIn : 0,
      };
    }
  }
  return ownership;
}

/**
 * Corner ownership, adjusted for Stage 3 run stops.
 *
 * **The orphan corner — Tommy's decision, 2026-09-25: the corner simply does
 * not exist.** When a wall stops at a corner it OWNS, its corner panel is not
 * built. The neighbour that BUTTS against that corner was still being inset
 * by a wall thickness to make room for it — butting into air, leaving a
 * thickness-wide empty notch with nothing marking it, and still drawing an
 * "adjacent wall" filler sliver for a corner panel that no longer exists.
 * That is the same phantom Stage 3 removed on the stopped wall itself,
 * surviving on the other side of the corner.
 *
 * So: **neither wall builds a corner there, and the butting neighbour runs
 * out to its own true end** instead of insetting into nothing. Chosen over
 * transferring ownership to the neighbour.
 *
 * ### Why this is safe to do in ONE pass
 *
 * This is the first thing in Stage 3 where a stop on one wall changes
 * another wall's tiling, so the determinism argument matters:
 *
 * - **Only a CONVEX corner's loser carries an inset at all.** A reflex
 *   loser's `insetAmount` is already 0 by construction (see
 *   `cornerOwnership`), so reflex corners are untouched here — asserted in
 *   the tests rather than assumed.
 * - **The adjustment only ever makes a wall LONGER.** It can therefore never
 *   turn a wall that was buildable into a fully-stopped one, so no wall's
 *   own "is my corner built" answer can change as a result of another wall's
 *   adjustment. One pass reaches a fixed point; there is no iteration and no
 *   order dependence.
 * - **"Is this wall's corner built at this end" is read off BASE ownership
 *   and this wall's own stop only** — never off an already-adjusted value —
 *   which is what keeps the above true.
 * - **The merged-corner case cannot collide with this.** `resolveCorners`
 *   merges only when a wall owns corners at BOTH ends, and a stop at either
 *   end removes that end's corner, so a stopped wall never merges.
 *
 * An absent or all-zero stop map returns `cornerOwnership`'s own result
 * unchanged, which is every project saved before Stage 3.
 */
export function cornerOwnershipWithRunStops(
  fp: Footprint,
  primary: Set<string>,
  thicknessIn: number,
  runStopsByWallId?: Record<string, WallRunStop>,
): Record<string, CornerOwnership> {
  const base = cornerOwnership(fp, primary, thicknessIn);
  if (!runStopsByWallId || Object.keys(runStopsByWallId).length === 0) return base;

  /** Is the corner this wall owns at `end` actually BUILT? Read off base
   * ownership plus this wall's own stop — deliberately not off anything this
   * function has already adjusted. */
  const cornerIsBuilt = (wall: Wall, end: WallEnd): boolean => {
    const own = base[wall.id]!;
    if (!own[end].hasCorner) return false;
    const stop = runStopsByWallId[wall.id];
    if (!hasWallRunStop(stop)) return true;
    const baseLengthIn =
      wallFabricationLengthIn(wall) - own.start.insetAmount - own.end.insetAmount + own.start.extraLengthIn + own.end.extraLengthIn;
    const run = applyWallRunStop(
      { lengthIn: baseLengthIn, hasCornerStart: own.start.hasCorner, hasCornerEnd: own.end.hasCorner },
      stop,
    );
    return end === "start" ? run.hasCornerStart : run.hasCornerEnd;
  };

  const adjusted: Record<string, CornerOwnership> = {};
  for (const [id, own] of Object.entries(base)) {
    adjusted[id] = { start: { ...own.start }, end: { ...own.end } };
  }

  for (const wall of fp.walls) {
    const nextWall = fp.walls.find((w) => w.startCorner === wall.endCorner);
    if (!nextWall) continue;
    // `wall` owns this shared corner and is not building it -> `nextWall`
    // stops insetting into the space that corner panel would have filled.
    if (base[wall.id]!.end.hasCorner && !cornerIsBuilt(wall, "end")) {
      adjusted[nextWall.id]!.start.insetAmount = 0;
    }
    // ...and the mirror image, when the NEXT wall is the owner.
    if (base[nextWall.id]!.start.hasCorner && !cornerIsBuilt(nextWall, "start")) {
      adjusted[wall.id]!.end.insetAmount = 0;
    }
  }
  return adjusted;
}

/**
 * The ONE place a wall's tiling length and per-end corner flags are derived
 * from its corner ownership plus its Stage 3 run stop (if any) — shared by
 * `retile`, `retilePreservingOpenings`, `wallGeometryFor` and
 * `panelSlotBoxes3D` so those four can never disagree about how long a
 * wall's run is or where it starts. `panelSlotBoxes3D` learned that lesson
 * the expensive way once already (see its own doc comment on the
 * "long wall's panels are spaced out" bug), and a run stop is exactly the
 * kind of adjustment that would reproduce it: its defensive rescale would
 * silently STRETCH every panel on a stopped wall to fill the gap.
 *
 * `runStop` undefined (every project ever saved) returns today's numbers
 * unchanged.
 */
export function wallRunFor(wall: Wall, ownership: CornerOwnership, runStop?: WallRunStop) {
  const { start, end } = ownership;
  const lengthIn =
    wallFabricationLengthIn(wall) - start.insetAmount - end.insetAmount + start.extraLengthIn + end.extraLengthIn;
  return applyWallRunStop({ lengthIn, hasCornerStart: start.hasCorner, hasCornerEnd: end.hasCorner }, runStop);
}


/**
 * ⚠ **TILING THE WALLS THAT ARE NOT ON THE OUTLINE — B34 stride 2,
 * 2026-11-17.**
 *
 * > *"A straw wall running down the center ... all the loads of everything
 * > transfer down the center row of diving wall panels."* — Tommy, 2026-11-16
 *
 * An interior wall is a real wall: it tiles on the same module, out of the
 * same panels, and everything downstream counts, weighs, prices, draws and
 * exports it like any other. What is different is only what it meets at each
 * end.
 *
 * ⚠ **NO CORNER PANELS AT EITHER END — his call, and it is the reason the rest
 * of the building is untouched.** Asked how the two ends meet the walls they
 * run into, he chose *butts, square* over corner panels and over a safety gap
 * at each end. Corner panels would have keyed into the north and south walls
 * and **re-tiled every panel in both of them**; a safety gap would have put a
 * framed void exactly where the ridge load lands. So both ends are passed as
 * cornerless and the run is the clear span between the two inside faces,
 * which `buildMultiplexFootprint` has already measured.
 *
 * ⚠ **It gets NO auto-spawned openings.** The seeder puts a 4ft window on the
 * dead-south wall and 2ft ones elsewhere — a rule about daylight and a
 * building's outside. A wall between two apartments is not an outside wall,
 * and a window spawned into one would be a window between two people's
 * living rooms. Openings on an interior wall are something a person asks for.
 *
 * ⚠ **IT GETS SAFETY GAPS, under the same rule and the same threshold as every
 * other wall — his answer, 2026-11-17:**
 *
 * > *"Center wall should get a safety gap, not necessarily both ends but a
 * > similar amount to the threshold we have for all other walls."*
 *
 * Which is what `tileWall` already does for it, measured rather than assumed:
 * one gap one panel in from the far end, another at the nearest joint to 24ft
 * from that (`applySafetyGapSpacing`), and every one of them exactly the width
 * `safetyGapWidthForRunIn` gives the run — ½in at or under 144in, ¾in over. So
 * **no gap at both ends**, and nothing here forces a count: the count is the
 * run's own, the same way an outline wall's is. Swept and pinned in
 * `multiplex.test.ts`.
 *
 * ⚠ **The earlier note that a cornerless run gets TWO gaps where the same run
 * with corners gets ONE was wrong**, and the correction is worth keeping
 * because it is what made this look like an open building question. At 401in —
 * his 36ft centre wall — both get two. The two runs do diverge, but only in
 * two narrow measured bands (48–55in and 385–400in), and for a reason that is
 * the gap rule working as written rather than a cornerless defect: a further
 * gap lands on **a joint the run already has**, and taking 15½in of corner out
 * of each end moves every joint. See the sweep.
 *
 * ⚠ **WHICH end the first gap goes to is his site-wide rule too**, not a
 * constant. It is the end FARTHER from the least-accessible corner
 * (`gapEndFarthestFrom`) — you work toward the corner you cannot reach and
 * take up the error at the end you can. This read `"end"` unconditionally
 * until 2026-11-17, which happened to be the right answer on his 36×36 and
 * would have stopped being one the moment he moved the marker to the far side
 * of the building.
 *
 * The least-accessible rule is used here even on a MITERED shape, where the
 * outline walls use `computeSafetyEnd` instead. That is deliberate:
 * `computeSafetyEnd` means "the left corner seen by someone standing outside
 * the shell", and an interior wall has no outside to stand on.
 *
 * ⚠ **One helper, called from both slot-building loops.** `retile` and
 * `retilePreservingOpeningsWithRunStopMemory` each walk the outline
 * separately; two copies of this would be two chances for a Multiplex to
 * panelize differently depending on which path rebuilt it.
 */
export function tileInteriorWalls(
  fp: Footprint,
  standardWidthIn: number,
  leastAccessible: CornerId,
): Record<string, PanelSlot[]> {
  const out: Record<string, PanelSlot[]> = {};
  const mitered = isMiteredShape(fp);
  /* Absent only if the marker names a corner this footprint does not have,
     which no caller should produce — the gap then falls back to `end`, the
     constant this used to be, rather than throwing on a drawing. */
  const leastAccessiblePoint = fp.corners.find((c) => c.id === leastAccessible)?.point;
  for (const wall of fp.interiorWalls ?? []) {
    out[wall.id] = tileWall(
      wallFabricationLengthIn(wall),
      standardWidthIn,
      /* Unused with both ends cornerless, and passed as the standard width
         rather than 0 so a future end-with-a-corner cannot silently produce a
         zero-width corner slot. */
      standardWidthIn,
      leastAccessiblePoint ? gapEndFarthestFrom(wall.start, wall.end, leastAccessiblePoint) : "end",
      false,
      false,
      !mitered,
      true,
      /* ⚠ An interior wall carries its own two points rather than corner
         ids — the same reason `gapEndFarthestFrom` is the one called here. */
      gridOriginEndFor(wall.start, wall.end),
    ).slots;
  }
  return out;
}

/** Re-tiles every wall of a footprint from scratch — discards any existing
 * openings, since re-deriving corner ownership can change every wall's
 * available length. Used after any structural change (draw, bump-out,
 * wall-length edit, least-accessible-corner change). Braced-panel choices
 * are discarded right along with openings here (no prior wall to preserve
 * from — every standard slot gets freshly seeded via `bracedSeed`), same
 * as this function has always fully rebuilt everything else. */
export function retile(
  fp: Footprint,
  leastAccessible: CornerId,
  primary: Set<string>,
  standardWidthIn: number,
  cornerPanelWidthIn: number,
  thicknessIn: number,
  openingSeed?: OpeningSeed,
  runStopsByWallId?: Record<string, WallRunStop>,
  /** False when this panelization's corner panel cannot be fabricated off its
   * nominal width (Square Bale's 39in whole-bale corner) — see
   * `resolveCorners`' own doc comment in tiling.ts. */
  cornerMayWiden = true,
): Record<string, PanelSlot[]> {
  /* ⚠ The walls that are not on the outline, tiled by the one helper both
     of these builders share — see `tileInteriorWalls`. */
  const next: Record<string, PanelSlot[]> = tileInteriorWalls(fp, standardWidthIn, leastAccessible);
  const ownership = cornerOwnershipWithRunStops(fp, primary, thicknessIn, runStopsByWallId);
  const mitered = isMiteredShape(fp);
  const randomFn = openingSeed?.randomFn ?? Math.random;
  for (const wall of fp.walls) {
    const gapEnd = gapEndFor(fp, wall, leastAccessible);
    const gridOriginEnd = gridOriginEndForWall(fp, wall);
    const run = wallRunFor(wall, ownership[wall.id]!, runStopsByWallId?.[wall.id]);
    const { lengthIn, hasCornerStart, hasCornerEnd } = run;
    const start = { hasCorner: hasCornerStart };
    const end = { hasCorner: hasCornerEnd };
    // Octagon (and other mitered shapes) never borrow-and-split a standard
    // panel for the gap — Tommy: no standard-safety panels for octagons.
    const plainSlots = tileWall(
      lengthIn,
      standardWidthIn,
      cornerPanelWidthIn,
      gapEnd,
      start.hasCorner,
      end.hasCorner,
      !mitered,
      cornerMayWiden,
      gridOriginEnd,
    ).slots;
    const seedAnchors =
      openingSeed && openingSeed.seedOpenings !== false
        ? seedDefaultOpenings(plainSlots, wall, fp, randomFn, openingSeed.windowWidthsIn)
        : [];
    const slots =
      seedAnchors.length > 0
        ? retileWithOpenings(
            lengthIn,
            standardWidthIn,
            cornerPanelWidthIn,
            gapEnd,
            start.hasCorner,
            end.hasCorner,
            seedAnchors,
            !mitered,
            cornerMayWiden,
            gridOriginEnd,
          ).slots
        : plainSlots;
    /* ⚠ THE 24FT GAP RULE, applied before the bracing is seeded so the
       braces see the joints the wall actually ends up with — Tommy,
       2026-10-18: "There should be a 3/4-in safety cap approximately every
       24 ft... plus or minus 4 ft whatever is closer." The tiler still
       places the FIRST gap from `gapEnd`; this adds the rest at joints the
       run already has, and conserves the run's total width. */
    const seeded = reconcileBracedPlacement(undefined, slots);
    next[wall.id] = mitered ? markSafetyCorner(seeded, gapEnd) : seeded;
  }
  return next;
}

/** Re-tiles one wall, reusing `oldSlots`' existing openings via the same
 * anchor mechanism `handleSetWindowWidth`/`handleToggleOpening` already
 * use for a single-wall re-tile — falls back to a plain (opening-free)
 * tile when no old slots are supplied (a brand-new wall, or one whose old
 * openings don't carry forward — see `retilePreservingOpenings`). */
function tileOneWallPreservingOpenings(
  oldSlots: PanelSlot[] | undefined,
  wallLengthIn: number,
  standardWidthIn: number,
  cornerPanelWidthIn: number,
  gapEnd: WallEnd,
  hasCornerStart: boolean,
  hasCornerEnd: boolean,
  allowBorrow: boolean,
  wall: Wall,
  fp: Footprint,
  openingSeed?: OpeningSeed,
  cornerMayWiden = true,
  /** Present only for a wall carrying a run stop — see `WallRunStopContext`
   * and `runStopOpenings.ts`. Absent (every unstopped wall, and every project
   * saved before Stage 3) means the old openings are reused exactly as they
   * always were, byte-identical. */
  runStop?: WallRunStopContext,
): { slots: PanelSlot[]; memory: RunStopOpeningMemory } {
  /* ⚠ His one grid — see `gridOriginEndForWall`. Asked once here so the
     plain tile, the opening re-tile and the run-stop basis all answer the
     same way; two of them disagreeing is how an opening at a boundary once
     flipped in or out by 3/4in. */
  const gridOriginEnd = gridOriginEndForWall(fp, wall);
  if (!oldSlots) {
    const plainSlots = tileWall(
      wallLengthIn,
      standardWidthIn,
      cornerPanelWidthIn,
      gapEnd,
      hasCornerStart,
      hasCornerEnd,
      allowBorrow,
      cornerMayWiden,
      gridOriginEnd,
    ).slots;
    const seedAnchors = openingSeed
      ? (openingSeed.seedOpenings === false
          ? []
          : seedDefaultOpenings(plainSlots, wall, fp, openingSeed.randomFn ?? Math.random, openingSeed.windowWidthsIn))
      : [];
    // Seeded against the plain tiling of the run that is actually BUILT
    // (`wallLengthIn` already has the stop taken out of it), so a freshly
    // seeded opening is inside the built span by construction and there is
    // nothing to withhold. A wall with no old counterpart also has no memory
    // to restore — the same rule that makes it lose its openings.
    if (seedAnchors.length === 0) return { slots: plainSlots, memory: EMPTY_RUN_STOP_OPENING_MEMORY };
    return {
      slots: retileWithOpenings(
        wallLengthIn,
        standardWidthIn,
        cornerPanelWidthIn,
        gapEnd,
        hasCornerStart,
        hasCornerEnd,
        seedAnchors,
        allowBorrow,
        cornerMayWiden,
        gridOriginEnd,
      ).slots,
      memory: EMPTY_RUN_STOP_OPENING_MEMORY,
    };
  }
  // Everything this wall is MEANT to have: what it currently builds, plus
  // anything an earlier stop withheld. Reducing or clearing the stop is what
  // lets the withheld ones back in, and they come back by their own original
  // anchors — see `mergeRunStopOpenings`.
  const intended = mergeRunStopOpenings(getOpeningAnchors(oldSlots), runStop?.remembered);
  const byStop = runStop
    ? partitionOpeningsByRunStop({
        basisLengthIn: runStop.basisLengthIn,
        basisHasCornerStart: runStop.basisHasCornerStart,
        basisHasCornerEnd: runStop.basisHasCornerEnd,
        builtLengthIn: wallLengthIn,
        builtHasCornerStart: hasCornerStart,
        builtHasCornerEnd: hasCornerEnd,
        startStopIn: runStop.startStopIn,
        endStopIn: runStop.endStopIn,
        standardWidthIn,
        cornerWidthIn: cornerPanelWidthIn,
        gapEnd,
        allowBorrow,
        cornerMayWiden,
        gridOriginEnd,
        openings: intended,
      })
    : { kept: intended, memory: EMPTY_RUN_STOP_OPENING_MEMORY };
  /* ⚠ **A RESIZE IS NOT A STOP, and until 2026-12-04 only the stop was
     checked.** `partitionOpeningsByRunStop` returns its input untouched on
     every wall with no stop on it — which is every wall of every project,
     under every drag, every typed wall length, every bump-out and every width
     dial. A wall shrunk below its own openings then went straight into the
     tiler's clamp and came back as its windows and nothing else: 464 run
     lengths measured, 123in of slots on a 65in wall. See
     `partitionOpeningsByRunLength`, which this defers to, and the sweep in
     this file's own tests.

     Only when the stop withheld NOTHING. A stop that did withhold has already
     re-tiled the built run and checked its openings survived, so asking a
     second question here would be asking it of a list that has already been
     answered for — and the one-for-one `preStop`/`unbuilt` invariant on the
     memory means two partitions cannot simply be concatenated. */
  const { kept, memory } =
    byStop.memory.unbuilt.length === 0
      ? partitionOpeningsByRunLength({
          lengthIn: wallLengthIn,
          hasCornerStart,
          hasCornerEnd,
          standardWidthIn,
          cornerWidthIn: cornerPanelWidthIn,
          gapEnd,
          allowBorrow,
          cornerMayWiden,
          gridOriginEnd,
          openings: byStop.kept,
        })
      : byStop;
  return {
    slots: retileWithOpenings(
      wallLengthIn,
      standardWidthIn,
      cornerPanelWidthIn,
      gapEnd,
      hasCornerStart,
      hasCornerEnd,
      kept,
      allowBorrow,
      cornerMayWiden,
      gridOriginEnd,
    ).slots,
    memory,
  };
}

/** Same as `retile`, but preserves each wall's existing window/door/column
 * openings wherever the caller can identify a corresponding old wall for
 * it (Tommy: "make a surefire way that... panelization rules... dont
 * produce panels that adhere to the primary floor layout" — bump-out/
 * drag-wall/wall-length-edit no longer wipe every OTHER wall's openings
 * just because one wall changed elsewhere). `oldSlotsByNewWallId` is keyed
 * by the NEW footprint's wall ids — the caller resolves the old-to-new
 * correlation, since it differs by operation: an id-stable operation
 * (dragWall, editWallLength) can pass its old `baseWallSlots` straight
 * through unmodified, since ids never change; `insertBumpOut` (which
 * renumbers every id) needs an exact-point-pair lookup first — see
 * `handleAddBumpOut` in page.tsx. A missing entry (undefined) means "no
 * old counterpart" — that wall gets plain-tiled with no openings, same as
 * `retile`. */
/**
 * Strips every `lockedWidthIn` pin from a wall's slots — REPANELIZE's own
 * opt-out from the pin `reconcileBracedPlacement` otherwise re-forces onto
 * every other re-tile (see `PanelSlot.lockedWidthIn`'s own doc comment,
 * "survives an unrelated retile elsewhere on the wall").
 *
 * **Why this exists, and why it is the caller's job, not this file's:**
 * Repanelize's own confirmation copy already promises *"Hand-set panel
 * widths... will be replaced"* (`repanelizeWallConfirmation`/
 * `repanelizeConfirmation` in page.tsx) — but until this function existed,
 * `handleRepanelizeRequest` handed `oldSlotsByNewWallId` straight to
 * `retilePreservingOpenings` untouched, and `reconcileBracedPlacement`'s own
 * final step (`planLockedWidthReforce`) dutifully re-forced every hand-set
 * width right back, because from where it sits a lock is just a lock —
 * it cannot tell Repanelize's call apart from an ordinary edit elsewhere on
 * the wall that happens to retile this one too. So the confirmation's own
 * promise was false on any wall carrying a locked width, silently: the
 * dialog said widths would be replaced and then nothing was.
 *
 * The caller strips locks BEFORE the old slots ever reach the tiler —
 * **every other field survives untouched** (braced pattern/mirror, zones,
 * `anchorOffsetIn`, run-stop memory): only the pin itself, and the one thing
 * it protects (`widthIn`, which the tiler recomputes from scratch for every
 * unlocked slot anyway), are affected. A plain `.map` over the caller's own
 * record of `PanelSlot[]`, not a geometry-package concept — see
 * `handleRepanelizeRequest` in page.tsx for the one call site.
 *
 * ⚠ **It became a plain pass-through on 2026-11-02, and the reason is
 * worth keeping.** Stripping only the lock was NOT a no-op before then: a
 * locked standard slot was excluded from the corner-brace combine's
 * swallow/settle candidates, so un-locking it could let a safety-gap panel
 * combine with a panel that previously couldn't be touched — discovered
 * empirically rather than derived. The combine is deleted (see
 * `applyBracedPlacement`), so the interaction is gone with it and the only
 * thing this function can now change is a width the tiler recomputes anyway.
 */
export function discardLockedWidths(slots: PanelSlot[]): PanelSlot[] {
  return slots.map((s) => {
    if (s.lockedWidthIn === undefined) return s;
    const { lockedWidthIn: _discarded, ...rest } = s;
    return rest;
  });
}

export function retilePreservingOpenings(
  fp: Footprint,
  leastAccessible: CornerId,
  primary: Set<string>,
  standardWidthIn: number,
  cornerPanelWidthIn: number,
  thicknessIn: number,
  oldSlotsByNewWallId: Record<string, PanelSlot[] | undefined>,
  openingSeed?: OpeningSeed,
  runStopsByWallId?: Record<string, WallRunStop>,
  /** See `retile`'s own parameter of the same name. */
  cornerMayWiden = true,
): Record<string, PanelSlot[]> {
  return retilePreservingOpeningsWithRunStopMemory(
    fp,
    leastAccessible,
    primary,
    standardWidthIn,
    cornerPanelWidthIn,
    thicknessIn,
    oldSlotsByNewWallId,
    openingSeed,
    runStopsByWallId,
    cornerMayWiden,
  ).slotsByWallId;
}

/** What a stopped wall hands `partitionOpeningsByRunStop` — the basis run the
 * stop is measured in, the stop itself, and whatever a previous stop already
 * withheld on this wall. */
interface WallRunStopContext {
  basisLengthIn: number;
  basisHasCornerStart: boolean;
  basisHasCornerEnd: boolean;
  startStopIn: number;
  endStopIn: number;
  remembered: RunStopOpeningMemory | undefined;
}

export interface RetileWithRunStopMemoryResult {
  slotsByWallId: Record<string, PanelSlot[]>;
  /** Per wall, the openings an unbuilt span swallowed — **not built and not
   * deleted** — together with the pre-stop order restore needs to put them
   * back beside the survivors (see `RunStopOpeningMemory`). A wall with
   * nothing withheld has no entry at all, so an unstopped project's map is
   * `{}`, exactly as it was before this existed.
   *
   * ⚠ **A caller that writes `slotsByWallId` back must write this back too.**
   * They are two halves of one answer: the slots say what is built, this says
   * what was set aside so it can come back. Keeping the first and dropping
   * the second is exactly the window-data loss Tommy's "drop them, and
   * remember" decision rules out.
   *
   * ⚠ **A wall id that is no longer in `fp.walls` must not be carried
   * forward.** A stale entry would attach to a NEW wall that later reuses the
   * id and resurrect a window on an unrelated wall — see the prune in
   * `projectStateNow` in page.tsx. This function only ever emits ids it was
   * given walls for; the hazard is on the caller's side of the state. */
  unbuiltOpeningsByWallId: Record<string, RunStopOpeningMemory>;
}

/**
 * `retilePreservingOpenings` plus Stage 3's run-stop opening memory (Tommy,
 * 2026-09-29: **"Drop them, and remember"**).
 *
 * An opening that falls inside a wall's unbuilt span is not built — it leaves
 * the slot list, and with it the cut list, the fabrication groups and the
 * shop drawings, because an unbuilt section of wall has no window in it. It
 * is returned in `unbuiltOpeningsByWallId` instead, and handing that same
 * record back in on a later re-tile is what restores it exactly — width,
 * height, sill height, zones, braced style, every field its `OpeningAnchor`
 * carries — the moment the stop no longer covers it.
 *
 * See `runStopOpenings.ts` for how "inside the unbuilt span" is derived (the
 * anchors are ordinals, not distances), for the measurement behind Tommy's
 * 174in, for why the surviving openings are never re-anchored for the BUILT
 * run, and for the pre-stop order the memory has to carry so that restoring
 * cannot put two openings back in each other's places.
 *
 * An unstopped wall takes no new code path at all: `partitionOpeningsByRunStop`
 * returns its input array before it tiles anything.
 *
 * ### The one place this feature DOES lose window data, stated rather than left
 * silent
 *
 * A wall with **no old counterpart** — `oldSlotsByNewWallId[wall.id]` absent —
 * is plain-tiled with no openings at all, and the caller's id remap (see
 * `handleAddBumpOut` and the collapse branch of the wall drag in page.tsx)
 * drops that wall's run-stop memory along with its openings. So a bump-out or
 * a corner collapse that destroys a wall's run destroys anything a stop on it
 * had set aside, permanently. That is a genuine deletion inside a feature
 * whose promise is "never deleted", and it is deliberate: the wall's old run
 * no longer exists as a run, so there is no basis to measure a remembered
 * opening's position against and no honest place to put it back. It matches
 * how the same operations already treat the wall's BUILT openings, which they
 * also drop. **If this is ever revisited, the fix is on the caller's side —
 * a real old-to-new wall correlation — not here.**
 */
export function retilePreservingOpeningsWithRunStopMemory(
  fp: Footprint,
  leastAccessible: CornerId,
  primary: Set<string>,
  standardWidthIn: number,
  cornerPanelWidthIn: number,
  thicknessIn: number,
  oldSlotsByNewWallId: Record<string, PanelSlot[] | undefined>,
  openingSeed?: OpeningSeed,
  runStopsByWallId?: Record<string, WallRunStop>,
  /** See `retile`'s own parameter of the same name. */
  cornerMayWiden = true,
  /** What an earlier stop on each wall withheld. Omitted (every caller that
   * predates this, and every unstopped project) means nothing to restore. */
  unbuiltOpeningsByWallId?: Record<string, RunStopOpeningMemory>,
): RetileWithRunStopMemoryResult {
  /* ⚠ Same helper as `retile`'s — see its note on why this is not two
     copies. */
  const next: Record<string, PanelSlot[]> = tileInteriorWalls(fp, standardWidthIn, leastAccessible);
  const unbuiltOut: Record<string, RunStopOpeningMemory> = {};
  const ownership = cornerOwnershipWithRunStops(fp, primary, thicknessIn, runStopsByWallId);
  const mitered = isMiteredShape(fp);
  for (const wall of fp.walls) {
    const gapEnd = gapEndFor(fp, wall, leastAccessible);
    const runStop = runStopsByWallId?.[wall.id];
    const run = wallRunFor(wall, ownership[wall.id]!, runStop);
    const { lengthIn, hasCornerStart, hasCornerEnd } = run;
    const start = { hasCorner: hasCornerStart };
    const end = { hasCorner: hasCornerEnd };
    const oldSlots = oldSlotsByNewWallId[wall.id];
    // The BASIS run — this wall with its own stop removed but every other
    // wall's still applied, which is the coordinate a stop is measured in
    // (`wallRunStopBasisIn` in page.tsx takes exactly the same view). Built
    // from the SAME orphan-adjusted ownership as `run`, so the two cannot
    // disagree about where this wall's line begins.
    const basis = wallRunFor(wall, ownership[wall.id]!, undefined);
    const hasStop = hasWallRunStop(runStop) || (unbuiltOpeningsByWallId?.[wall.id]?.unbuilt.length ?? 0) > 0;
    const { slots, memory } = tileOneWallPreservingOpenings(
      oldSlots,
      lengthIn,
      standardWidthIn,
      cornerPanelWidthIn,
      gapEnd,
      start.hasCorner,
      end.hasCorner,
      !mitered,
      wall,
      fp,
      openingSeed,
      cornerMayWiden,
      hasStop
        ? {
            basisLengthIn: basis.lengthIn,
            basisHasCornerStart: basis.hasCornerStart,
            basisHasCornerEnd: basis.hasCornerEnd,
            startStopIn: run.startStopIn,
            endStopIn: run.endStopIn,
            remembered: unbuiltOpeningsByWallId?.[wall.id],
          }
        : undefined,
    );
    if (memory.unbuilt.length > 0) unbuiltOut[wall.id] = memory;
    // Carries this wall's own prior per-panel decisions (type, style, mirror,
    // zones, locked width) by position — see `reconcileBracedPlacement`'s own
    // doc comment. `oldSlots` undefined (no old counterpart for this wall id)
    // means there is nothing to carry, and since B17 that no longer means a
    // fresh seismic seed either: the wall comes back as the tiler built it.
    /* ⚠ Same 24ft gap rule as `retile`'s own loop, and applied in the same
       place for the same reason — the bracing must see the final joints.
       `run.lengthIn` is the BUILT run (a stop already taken out of it),
       which is the length the gap width rule is stated against. */
    const reconciled = reconcileBracedPlacement(oldSlots, slots);
    next[wall.id] = mitered ? markSafetyCorner(reconciled, gapEnd) : reconciled;
  }
  return { slotsByWallId: next, unbuiltOpeningsByWallId: unbuiltOut };
}

export interface WallGeometry {
  /** Does this wall BUILD a corner panel at this end — corner ownership AND
   * no run stop there. This is what the tiler wants. */
  hasCornerStart: boolean;
  hasCornerEnd: boolean;
  /** Does this wall OWN the corner at this end, ignoring any run stop.
   * Distinct from `hasCorner*` and the distinction matters on screen: a
   * stop does not change the NEIGHBOUR, so where the neighbour owns the
   * corner its panel is still physically there and the elevation still
   * draws the "adjacent wall" filler sliver for it — with the unbuilt span
   * drawn between that sliver and this wall's own run. */
  ownsCornerStart: boolean;
  ownsCornerEnd: boolean;
  /** How far this wall's run is inset at each end because the NEIGHBOUR's
   * corner panel occupies it — already adjusted for the orphan-corner rule,
   * so it is 0 when that neighbour is not building the corner after all.
   * `> 0` is the right test for "draw the adjacent-wall filler sliver". */
  startInsetIn: number;
  endInsetIn: number;
  /** Where this wall's panel run begins, in inches from the wall's own TRUE
   * start corner: the butt-joint inset (or a negative reflex extension)
   * plus any start stop. Every renderer that places this wall's content —
   * the printable plan, the live canvas, the panel snap lines, the gable
   * column alignment — measures from here. */
  runStartOffsetIn: number;
  /** The mirror of `runStartOffsetIn`, measured in from the wall's TRUE end
   * corner. `wallFabricationLengthIn(wall) - runEndOffsetIn` is where the
   * run finishes. */
  runEndOffsetIn: number;
  gapEnd: WallEnd;
  /** The length actually tiled — already reduced by any run stop. */
  lengthIn: number;
  allowBorrow: boolean;
  /**
   * What this wall would tile at with **no stop anywhere in the building** —
   * corner ownership only, before the orphan-corner rule is applied.
   *
   * **⚠ The sum invariant is NOT stated against this.** It used to say
   * `Σ slot widths + startStopIn + endStopIn === unstoppedLengthIn`, and
   * that is measurably false on any wall whose neighbour is stopped at their
   * shared corner: the orphan rule lets that wall grow by a wall thickness,
   * so the left side exceeds this by exactly that much (344.5 vs 329 on a
   * 30x20 rectangle). Following the old sentence literally is what made the
   * first refusal reject every legitimate stop that reached a corner — the
   * browser harness had to catch it.
   *
   * **The invariant that IS true, and the one to write tests against:**
   *
   *   `Σ slot widths === wallGeometryFor(wall, currentStops).lengthIn`
   *
   * i.e. against this wall's CURRENT tiling length under the CURRENT stop
   * map. That holds unconditionally, orphan adjustment included.
   *
   * This field survives for the narrower job it is still right for: as the
   * basis a stop on THIS wall is measured and clamped against, and as the
   * "what would it have been" figure a Review Log entry quotes. See
   * `wallRunStopBasisIn` in page.tsx, which is careful to take this with
   * other walls' stops applied and only this wall's own removed.
   */
  unstoppedLengthIn: number;
  /** Inches deliberately not built at each end — 0/0 for a normal wall. */
  startStopIn: number;
  endStopIn: number;
  /** The stored stops asked for more than the wall has and were reduced to
   * fit. Surfaced in the Review Log rather than corrected silently. */
  stopClamped: boolean;
  /** Nothing at all is built on this wall. */
  fullyStopped: boolean;
  /**
   * ⚠⚠ **Which of this wall's two ends the BUILDING's grid starts from
   * — his one-grid rule, 2026-12-02.** See `gridOriginEndFor`.
   *
   * It rides here, beside `gapEnd`, deliberately: `wallGeometryFor` is the
   * one place the app asks "everything needed to re-tile this wall", and
   * every handler that re-tiles one wall reads it. A seventh call site that
   * worked this out for itself is how two paths come to tile the same wall
   * differently — which this file's own `gapEndFor` note already records
   * once.
   */
  gridOriginEnd: WallEnd;
}

/** Everything needed to re-tile one specific wall (as opposed to `retile`,
 * which rebuilds every wall) — shared by the opening-toggle/window-resize
 * handlers, which only need to redo the one wall a user interacted with.
 *
 * **Takes the WHOLE stop map, not just this wall's own record**, and that is
 * load-bearing rather than convenient: since the orphan-corner rule, a stop
 * on the NEIGHBOUR changes this wall's inset (see
 * `cornerOwnershipWithRunStops`). Omitted — the default, and every
 * pre-Stage-3 project — it changes nothing at all. See `wallRunStop.ts` for
 * what a stop is measured from. */
export function wallGeometryFor(
  footprint: Footprint,
  wallId: string,
  primaryCornerIds: Set<string>,
  leastAccessibleCorner: CornerId,
  thicknessIn: number,
  runStopsByWallId?: Record<string, WallRunStop>,
): WallGeometry | null {
  const wall = footprint.walls.find((w) => w.id === wallId);
  if (!wall) return null;
  const runStop = runStopsByWallId?.[wallId];
  const ownership = cornerOwnershipWithRunStops(footprint, primaryCornerIds, thicknessIn, runStopsByWallId)[wall.id]!;
  // The UNSTOPPED baseline has to come off unadjusted ownership, or a
  // neighbour's stop would silently move this wall's "what it would have
  // been" figure — which is the number the sum invariant is stated against.
  const baseOwnership = cornerOwnership(footprint, primaryCornerIds, thicknessIn)[wall.id]!;
  const gapEnd = gapEndFor(footprint, wall, leastAccessibleCorner);
  const gridOriginEnd = gridOriginEndForWall(footprint, wall);
  // `wallFabricationLengthIn`, not `lengthFt * 12`: the tiled length has to
  // be a whole number of eighths or the panels can never sum to it. Both
  // adjustments are wall thicknesses (14 / 15.5 / 15.75in), all themselves
  // whole eighths, so the result stays on the grid. A run stop is on the
  // grid too, so the shortened run still is.
  const unstopped = wallRunFor(wall, baseOwnership, undefined);
  const run = wallRunFor(wall, ownership, runStop);
  const allowBorrow = !isMiteredShape(footprint);
  return {
    hasCornerStart: run.hasCornerStart,
    hasCornerEnd: run.hasCornerEnd,
    ownsCornerStart: ownership.start.hasCorner,
    ownsCornerEnd: ownership.end.hasCorner,
    // The ADJUSTED insets. `> 0` is exactly "the neighbour's corner panel
    // really is sitting in this end of my line", which is the only thing
    // that should make the elevation draw an adjacent-wall filler sliver.
    startInsetIn: ownership.start.insetAmount,
    endInsetIn: ownership.end.insetAmount,
    runStartOffsetIn:
      (ownership.start.extraLengthIn > 0 ? -ownership.start.extraLengthIn : ownership.start.insetAmount) +
      run.startStopIn,
    runEndOffsetIn:
      (ownership.end.extraLengthIn > 0 ? -ownership.end.extraLengthIn : ownership.end.insetAmount) + run.endStopIn,
    gapEnd,
    gridOriginEnd,
    lengthIn: run.lengthIn,
    allowBorrow,
    unstoppedLengthIn: unstopped.lengthIn,
    startStopIn: run.startStopIn,
    endStopIn: run.endStopIn,
    stopClamped: run.clamped,
    fullyStopped: run.fullyStopped,
  };
}
