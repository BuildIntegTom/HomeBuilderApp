import { formatLengthIn } from "@building-integrity/calc-engine";
import {
  type PanelMember,
  type PanelPlanMitre,
  type PlanMitreRefusal,
  type RakedTrussPlateOptions,
  buildRakedTrussPlateMembers,
  mitrePanelMembersInPlan,
  panelPlanMitreForSpan,
  rakedTrussPlatePlumbHeightIn,
  slopedPlaneDipRad,
} from "@building-integrity/panel-catalog";

/**
 * ⚠⚠ **A FACET'S ROOFLINE IS NOT ALWAYS ONE STRAIGHT LINE, so the raked
 * truss plate is not always one board run.**
 *
 * The plate lies on the roof's underside along a gable facet — his
 * *"run wild wherever they go"* — and `buildRakedTrussPlateMembers` lays ONE
 * plane per call, from a left top to a right top. That is right for a facet
 * the roof falls straight across, and wrong for a facet the RIDGE crosses:
 * measured 2026-12-07 on the peaked 16ft Octagon, facets `23` and `67` have
 * both corners at **18.75in** above the eave and their ridge at **32.00in**
 * over the middle. A single run between the corners would be dead level and
 * would dive **13.25in** below the roof it is supposed to carry.
 *
 * So the roofline is walked as a POLYLINE and a run is emitted per straight
 * stretch of it.
 *
 * ⚠ **The dip is the ROOF'S, so one number covers the whole building.** Each
 * half of a ridge-crossing facet measured exactly **4.00/12** with no cross
 * rise, and every chamfer facet measured rake 0.2357 plus a 3.653in cross
 * rise over the 15.5in depth — which recombine, through
 * `slopedPlaneDipRad`, to that same 4:12. The plate therefore costs
 * **2.3717in of plumb height on every facet and every half** of both
 * octagons, which is exactly what `gableRowTopOffsetIn` drops the row by.
 * The junction is flush by construction rather than by two pieces of
 * trigonometry agreeing, which is this repo's own rule for it.
 */
export interface RakedTrussPlateRun {
  /** Along the wall, in the gable row's own frame — `x = 0` is the wall's
   *  START corner, the same origin `computeGableTiledRow` tiles from. */
  fromXIn: number;
  toXIn: number;
  /** The roof's UNDERSIDE above the eave at each end, at the exterior depth
   *  face. This is the plate's TOP, which is what the roof panels land on. */
  leftTopIn: number;
  rightTopIn: number;
  /** The facet's second bevel, forwarded unchanged — see
   *  `gableCrossRiseInByWallId`. Zero on a facet that runs straight down the
   *  roof's fall, and zero on a ridge-crossing one, where the roofline turns
   *  in PLAN rather than across the depth. */
  crossRiseIn: number;
  /**
   * ⚠⚠ **THIS RUN'S SHARE OF ITS FACET'S PLAN MITRE — and without it two
   * octagon facets' plates occupy the same wood.**
   *
   * Measured 2026-12-07 on the peaked 16ft Octagon: consecutive wall axes
   * meet at a shared corner point (gap 0.000in) and every wall's run spans
   * its full axis length, so a plate that reaches its own facet's end
   * reaches the point its neighbour's plate also reaches. `panelPlanMitre`'s
   * own doc comment already measured what that costs on the row below —
   * the two runs **share t² × tan(22.5°) = 99.51 in² of plan area at every
   * one of the eight corners** — and the plate is the same shape one board
   * higher.
   *
   * ⚠ **Every member the plate emits takes the cut, which makes this the
   * cleanest case the mitre pass has.** `roleTakesTheCut` passes `skin` and
   * `plate`, and `buildRakedTrussPlateMembers` emits exactly one skin and
   * two plates — no end posts, so nothing has to slide and nothing can be
   * refused for want of room. That is the family the `plate` branch was
   * explicitly kept for when a gable panel's own plates turned out not to
   * reach their ends.
   *
   * ⚠ **It is the SAME wall mitre the gable tile below it reads, through the
   * same `panelPlanMitreForSpan`.** Deriving it twice is what would let the
   * plate and the row disagree about one corner.
   */
  planMitre: PanelPlanMitre;
}

export interface GableFacetRoofline {
  /** The wall's own run, which is the row's tiling length. */
  lengthIn: number;
  startAboveEaveIn: number;
  endAboveEaveIn: number;
  /** Where the ridge crosses this facet, from its start corner — see
   *  `WallRoofTop.ridgeCrossing`. Null on a shed and on any facet the ridge
   *  does not reach. */
  ridge: { atIn: number; aboveEaveIn: number } | null;
  crossRiseIn: number;
  /** Through the wall — the plate's own depth.
   *
   *  ⚠ Needed because the plate's PLUMB thickness depends on the true dip of
   *  the plane it lies on, and the cross slope that dip is built from is
   *  `crossRiseIn / depthIn`. Without it the trim below would understate the
   *  thickness on every bevelled facet, which is the whole family the defect
   *  was measured on. */
  depthIn: number;
  /** The WALL's plan mitre, from `wallPlanMitreForPanelsIn` — all zeros on
   *  every right-angled building. Each run takes only its own share of it;
   *  see `RakedTrussPlateRun.planMitre`. */
  planMitre: PanelPlanMitre;
}

/** Below this a run is a sliver nobody can cut, and emitting it would put two
 *  plate ends inside each other at the ridge. The ridge of every shape this
 *  app can draw lands near the middle of its facet, so this is a guard. */
export const MIN_RAKED_TRUSS_PLATE_RUN_IN = 1;

/**
 * One run per straight stretch of a facet's roofline, start to end.
 *
 * ⚠ **It reads the ROOFLINE, not the gable tiles.** A tile's stored edge
 * heights are the roof's underside everywhere EXCEPT on a column tile, whose
 * top is deliberately flat and dropped below the roofline by
 * `COLUMN_TOP_DROP_IN` with the ridge carried separately in `apexHeightIn`.
 * Walking the tiles would therefore lay the plate on the column's dropped
 * top on exactly the facets that need splitting — the ridge-crossing ones,
 * which are where a column tile is.
 *
 * ⚠⚠ **AND A RUN STOPS WHERE THE ROW IT BEARS ON STOPS — his 2026-12-07
 * call, and the station is derived rather than picked.**
 *
 * > *"Plate stops where the row stops or whatever sounds better. I think I
 * > meant something else by the run Wild."* — Tommy, 2026-12-07
 *
 * Stride 5 measured what the other reading cost. A facet whose roofline runs
 * out to nothing at the eave has the roof's underside AT the top of the wall
 * there, and the plate is 2 1/4in thick perpendicular to that plane — so its
 * own underside stood **2.372in below the gable row's base over the first
 * 10.06in** of two facets of the live 16ft Octagon, in the same wood as the
 * wall's top plate and the LEVEL truss plate that already carries the roof
 * at the eave. *"Run wild"* read as notching the wall's top for it; he has
 * withdrawn that reading, so the plate yields instead.
 *
 * ⚠ **"Where the row stops" and "where the plate's underside reaches the
 * base" are the SAME station, which is why nothing is invented here.** In
 * `under-truss-plate` mode the row's top IS this plate's underside:
 * `gableRowTopOffsetIn` drops every tile by the same plumb height the trim
 * below subtracts. So the row's height reaches zero exactly where the
 * plate's lowest corner reaches the eave. Trimming to one is trimming to the
 * other, and no caller gets to choose which it meant.
 *
 * ⚠ **It is the LOW DEPTH FACE that sets the station, not the exterior
 * one.** `crossRiseIn` is signed and `yIn` is measured FROM the exterior
 * face on every panel in this app, so a negative cross rise puts the
 * INTERIOR 2x4 lowest. Reading the exterior face alone would leave half the
 * bevelled facets' inner board below the base with the check still passing —
 * the same sign trap `roof_brace_exterior_face` cost a stride.
 *
 * ⚠ **No fixed point, and that is worth saying out loud** after this repo
 * shipped an unconverged one in a header brace: a trim moves where the run
 * STARTS and never the plane it lies on, so the plumb height is computed
 * once per stretch and the answer is exact.
 *
 * ⚠ **It fires on right-angled buildings too, by design.** A box's peaked
 * gable wall has BOTH corners at the eave, so both of its stretches are
 * trimmed — this is not an octagon special case, it is every facet with a
 * corner at the eave on every shape. What carries the roof over that first
 * stretch is the level truss plate at the eave, which was always there.
 */
export function planRakedTrussPlateRuns(facet: GableFacetRoofline): RakedTrussPlateRun[] {
  const { lengthIn, startAboveEaveIn, endAboveEaveIn, ridge, crossRiseIn, depthIn, planMitre } = facet;
  if (!(lengthIn > 0)) return [];
  const stations: { atIn: number; aboveEaveIn: number }[] = [{ atIn: 0, aboveEaveIn: startAboveEaveIn }];
  if (ridge !== null && ridge.atIn > 0 && ridge.atIn < lengthIn) {
    stations.push({ atIn: ridge.atIn, aboveEaveIn: ridge.aboveEaveIn });
  }
  stations.push({ atIn: lengthIn, aboveEaveIn: endAboveEaveIn });
  const crossSlope = depthIn > 0 ? crossRiseIn / depthIn : 0;
  const runs: RakedTrussPlateRun[] = [];
  for (let i = 0; i + 1 < stations.length; i += 1) {
    const a = stations[i]!;
    const b = stations[i + 1]!;
    const spanIn = b.atIn - a.atIn;
    if (spanIn < MIN_RAKED_TRUSS_PLATE_RUN_IN) continue;
    const rakeSlope = (b.aboveEaveIn - a.aboveEaveIn) / spanIn;
    const topAtIn = (xIn: number) => a.aboveEaveIn + rakeSlope * (xIn - a.atIn);
    /* How far above the eave this plate's TOP face has to stand for its
       lowest corner to clear the row's base: its own plumb thickness on its
       own plane, less the drop to whichever depth face is the lower one. */
    const clearTopIn =
      rakedTrussPlatePlumbHeightIn(slopedPlaneDipRad(rakeSlope, crossSlope)) - Math.min(0, crossRiseIn);
    let fromXIn = a.atIn;
    let toXIn = b.atIn;
    if (topAtIn(fromXIn) < clearTopIn || topAtIn(toXIn) < clearTopIn) {
      /* A DEAD LEVEL stretch short of it is short of it everywhere, so there
         is no station to trim to and no plate on this stretch at all. The
         ridge-crossing facets are the level ones, and their level stretch is
         the HIGH one, so this is a guard rather than a case. */
      if (rakeSlope === 0) continue;
      const atClearIn = a.atIn + (clearTopIn - a.aboveEaveIn) / rakeSlope;
      if (rakeSlope > 0) fromXIn = Math.max(fromXIn, atClearIn);
      else toXIn = Math.min(toXIn, atClearIn);
    }
    /* Shorter than a board anybody can cut — which, after a trim, is a facet
       whose whole roofline is inside the plate's own thickness. */
    if (toXIn - fromXIn < MIN_RAKED_TRUSS_PLATE_RUN_IN) continue;
    runs.push({
      fromXIn,
      toXIn,
      /* ⚠ The station's OWN height when an end was not trimmed, not the line
         evaluated at it. They agree to within floating point, and reading the
         station keeps every untrimmed run — which is most of them, and every
         run on a right-angled building's shed — bit-for-bit what it was. */
      leftTopIn: fromXIn === a.atIn ? a.aboveEaveIn : topAtIn(fromXIn),
      rightTopIn: toXIn === b.atIn ? b.aboveEaveIn : topAtIn(toXIn),
      crossRiseIn,
      /* ⚠ A trimmed end takes NO mitre, and that falls out rather than being
         arranged: `panelPlanMitreForSpan` gives a span the wall's mitre only
         at an end it actually reaches. A plate that stops 10in short of the
         corner cannot share wood with its neighbour there, and its
         neighbour, whose roofline runs out at the same shared corner point,
         is trimmed back from it too. */
      planMitre: panelPlanMitreForSpan(planMitre, fromXIn, toXIn, lengthIn),
    });
  }
  return runs;
}

/** A run turned into the builder's own options. Separate so a caller that
 *  only wants the geometry (the overlap audit, a takeoff) does not have to
 *  know the builder's argument names. */
export function rakedTrussPlateOptionsFor(run: RakedTrussPlateRun, depthIn: number): RakedTrussPlateOptions {
  return {
    lengthIn: run.toXIn - run.fromXIn,
    depthIn,
    leftTopIn: run.leftTopIn,
    rightTopIn: run.rightTopIn,
    crossRiseIn: run.crossRiseIn,
  };
}

/**
 * ⚠ **A RUN'S FINISHED MEMBERS — build, then cut to the mitre, in one
 * place.** Every consumer goes through here (the 3D views today, the takeoff
 * and the fabrication sheet next) so none of them can draw, price or cut a
 * plate that still overlaps its neighbour at a corner. A caller that built
 * the members itself and forgot the second half is the failure this function
 * exists to make impossible.
 *
 * Refusals are returned rather than thrown. They are empty on every shape
 * this app can draw — all three members take the cut — and a caller that
 * ignores them would be hiding wood in two places, which is why they are in
 * the signature at all.
 */
export function rakedTrussPlateMembersFor(
  run: RakedTrussPlateRun,
  depthIn: number,
): { members: PanelMember[]; refusals: PlanMitreRefusal[] } {
  const options = rakedTrussPlateOptionsFor(run, depthIn);
  const whole = buildRakedTrussPlateMembers(options);
  return mitrePanelMembersInPlan(whole, options.lengthIn, depthIn, run.planMitre);
}

/**
 * ⚠⚠ **A RAKED PLATE'S INSTANCE NAME MUST NOT BE ITS LEVEL SIBLING'S — and
 * for three walls of the live 16ft Octagon it WAS, so two different boards
 * wore one panel number.**
 *
 * `panelKey` is `family|leaf` and nothing else: the index it takes is only a
 * fallback for an UNNAMED instance. The raked plate exports under
 * `panelType: "Roof bearing"` on purpose — it IS the roof bearing on a mitred
 * wall — and `roofBearingFabricationGroups` names its own instances
 * `Wall 34 (SE)`. So a wall carrying both a level plate at the eave and a
 * raked plate under the roof produced the SAME key twice.
 *
 * Measured 2026-12-07 on the peaked 16ft Octagon, read off the rendered shop
 * packet rather than argued: walls `34`, `56` and `70` carry both, and
 * `0082`, `0084` and `0086` were each stamped on two parts. `panelKey`'s own
 * doc comment names the consequence — *"a crew would be paid once for two
 * panels"* — and `panelNumberKeys`' claim that *"the key count is the panel
 * count by construction"* was false by three.
 *
 * ⚠ **It lives here, not at the call site, so the two namings cannot drift
 * apart again.** A test pins that what this returns can never equal the level
 * plate's form for the same wall.
 */
export function rakedTrussPlateInstanceName(
  wallId: string,
  direction: string,
  runIndex: number,
  runCount: number,
): string {
  const where = `Wall ${wallId} (${direction})`;
  const run = runCount > 1 ? ` run ${runIndex + 1} of ${runCount}` : "";
  /* The marker goes before the run so the leaf reads as a part and then a
     position, and so that it is present on EVERY raked name — a marker only
     the split facets carried would still collide on the single-run ones,
     which is the case that was actually wrong. */
  return `${where} raked${run}`;
}

/**
 * ⚠⚠ **WHAT A RAKED PLATE'S SHEET CALLS ITSELF — and six sheets of the live
 * 16ft Octagon were all called `Raked Truss Plate 79.5in`.**
 *
 * `panelSheetIdentity`'s own doc comment states the invariant this broke:
 * a sheet's name reads *"exactly the fields `groupKeyFor` already splits
 * sheets on, so two sheets can never share a name."* This part's group key
 * splits on seven numbers and its name read ONE of them, rounded — which is
 * the same defect B25 was written to fix, where a Super Carrot and a Little
 * Carrot both read `Standard Panel 48in`.
 *
 * ⚠ **The run length ALONE cannot separate them, and that is measured rather
 * than assumed.** On the 16ft Octagon's shed roof the six roofed facets are
 * two runs of 79.50in and four of 79.55in — both print `79½"` — and the four
 * differ only in the SIGN of the rake and of the cross tilt. So the name
 * carries both signs, as words:
 *
 * | facet | run | rise | cross | reads |
 * |---|---|---|---|---|
 * | 12 | 79.55 | −18.75 | −3.653 | falls, tilts exterior |
 * | 34 | 79.55 | −18.75 | +3.653 | falls, tilts interior |
 * | 56 | 79.55 | +18.75 | +3.653 | rises, tilts interior |
 * | 70 | 79.55 | +18.75 | −3.653 | rises, tilts exterior |
 * | 23 | 79.50 | −26.50 | 0 | falls, no tilt |
 * | 67 | 79.50 | +26.50 | 0 | rises, no tilt |
 *
 * All six distinct, and the peaked form's four shapes are distinct too —
 * pinned by a test over every octagon width and both roof forms, so a shape
 * this name cannot separate fails the gate instead of shipping.
 *
 * ⚠ **The sign words are read off the builder, not invented.**
 * `buildRakedTrussPlateMembers` computes its top as
 * `left + rake·x + crossSlope·y`, and `yIn` is measured FROM the exterior
 * face on every panel in this app (this repo spent a stride on a roof brace
 * nailed to the wrong face for exactly that reason). So a POSITIVE cross rise
 * means the plate's top climbs toward the INTERIOR.
 */
export function rakedTrussPlateShapeName(
  shape: { lengthIn: number; riseIn: number; crossRiseIn: number },
  unitSystem: "imperial" | "metric",
): string {
  const len = formatLengthIn(shape.lengthIn, unitSystem);
  /* The rake, as the plate is drawn: x = 0 is the wall's START corner, which
     is the same origin the gable row below it tiles from. */
  const rake =
    shape.riseIn === 0
      ? "level"
      : `${shape.riseIn > 0 ? "rises" : "falls"} ${formatLengthIn(Math.abs(shape.riseIn), unitSystem)}`;
  const tilt =
    shape.crossRiseIn === 0
      ? ""
      : `, tilts ${formatLengthIn(Math.abs(shape.crossRiseIn), unitSystem)} ${shape.crossRiseIn > 0 ? "interior" : "exterior"}`;
  return `Raked Truss Plate ${len} run, ${rake}${tilt}`;
}
