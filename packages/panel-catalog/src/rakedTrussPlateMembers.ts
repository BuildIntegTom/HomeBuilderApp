import type { PanelMember } from "./componentSchema";
import {
  PLATE_2X4_THICKNESS_IN,
  PLATE_2X4_WIDTH_IN,
  SKIN_PLY_SPEC,
  SKIN_THICKNESS_IN,
} from "./panelMemberHelpers";
import {
  buildSlopedTopBoard,
  slopedPlaneDipRad,
  verticalForPerpendicularIn,
} from "./slopedTopBoard";
import {
  computeTimberHpVolume,
  type TimberHpVolumeResult,
} from "./trussPlateMembers";

/**
 * ⚠⚠ **THE RAKED TRUSS PLATE — the roof-bearing spine over a gable row.**
 *
 * > *"Maybe we do have to [have a] truss plate because we do need a spine
 * > holding all of the panels together and to line them up. What if the
 * > materials for the truss plate which is basically a 2x4 above the outer
 * > wythe and a 2x4 above the interior wythe both laying flat with a 3/4-in
 * > piece of plywood on top. No beveling or ripping the 2x4s or plywood, they
 * > just simply are slanted lined up flush where they meet the panel and then
 * > run wild wherever they go. At the top of the 3/4 in member of the truss
 * > plate may lie the roof panels. Honestly, I think this might be the way to
 * > go rather than the previous paragraph because that truss plate I think is
 * > really handy structurally."* — Tommy, 2026-12-07
 *
 * > *"it sits on top of the dual bevel. The gable panels are just as they are
 * > in the screenshot I just sent you and then the truss plate goes right on
 * > that and then the roof is on top of that."* — Tommy, 2026-12-07
 *
 * It is `trussPlateMembers`' assembly — **the same three boards and the same
 * 2 1/4in** — laid on the roof plane instead of level on the wall. The level
 * one carries the roof at the EAVE; this one carries it up the RAKE, and the
 * two are the same ring.
 *
 * ⚠ **"No beveling or ripping" is about the FACES, and this honours it.** Both
 * faces of every board are parallel to the plane it lies on, so nothing is
 * ripped along its length and nothing is bevelled across its width — the
 * board is simply tilted. That is exactly what `buildSlopedTopBoard` builds,
 * and it is why the gable's own top plate (which IS ripped, to finish flush
 * with a skin) and this plate are different parts despite sharing a builder.
 *
 * ⚠ **"Run wild wherever they go" makes this a per-FACET part, not a
 * per-panel one.** `lengthIn` is the wall's own run, like the level plate's,
 * because the plate's job in his sentence is to hold the panels together and
 * line them up — a spine cut to each panel would be neither. Its ends are
 * drawn plumb; what happens where two facets meet is the corner's business
 * and is not decided here.
 */

/**
 * ⚠ **THE NUMBER HIS "2 1/4in" IS QUOTED IN, and it is PERPENDICULAR to the
 * slope — his own point, 2026-12-07:**
 *
 * > *"Especially on tilted panel tops that in a 2 and 1/4 in is not
 * > necessarily plumb with the Earth height, but rather perpendicular off of
 * > the slant of the panel, correct?"*
 *
 * Correct, and this app has got the perpendicular/vertical conversion wrong
 * three separate times — see `roofTopAboveRooflineIn` and `slopedTopBoard`.
 * The assembly is 2 1/4in through its own thickness; what it costs in HEIGHT
 * is `2.25 / cos(dip)`, which is `rakedTrussPlatePlumbHeightIn`.
 */
export const RAKED_TRUSS_PLATE_PERPENDICULAR_HEIGHT_IN =
  PLATE_2X4_THICKNESS_IN + SKIN_THICKNESS_IN;

/**
 * How much PLUMB height the plate costs on a plane of this dip — 2.372in at
 * 4:12, 3.182in at 12:12, against 2.250in flat.
 *
 * ⚠ Takes the plane's TRUE dip, not the rake: on a bevelled facet the plate
 * lies on a doubly-tilted plane and the rake alone understates it. Use
 * `slopedPlaneDipRad(rakeSlope, crossSlope)` to get it, which is what
 * `buildRakedTrussPlateMembers` does.
 */
export function rakedTrussPlatePlumbHeightIn(planeDipRad: number): number {
  return verticalForPerpendicularIn(
    RAKED_TRUSS_PLATE_PERPENDICULAR_HEIGHT_IN,
    planeDipRad,
  );
}

/** The same figure from a pitch, for callers that have one rather than a dip.
 *  Equals `2.25 * hypot(12, pitch) / 12`. */
export function rakedTrussPlatePlumbHeightForPitchIn(pitchIn12: number): number {
  return (RAKED_TRUSS_PLATE_PERPENDICULAR_HEIGHT_IN * Math.hypot(12, pitchIn12)) / 12;
}

/**
 * The rake length of a facet's plate — what a shop cuts, and what the
 * insulation cavity is measured along. `hypot(run, rise)` over the length,
 * taken at the EXTERIOR depth face where the boards' lengths are quoted.
 */
export function rakedTrussPlateRakeLengthIn(
  lengthIn: number,
  leftTopIn: number,
  rightTopIn: number,
): number {
  return Math.hypot(lengthIn, rightTopIn - leftTopIn);
}

/**
 * The Timber HP cavity the raked plate leaves, along its RAKE rather than its
 * plan length — delegated to the level plate's own function so the two
 * cannot disagree about the cavity width.
 */
export function rakedTrussPlateTimberHpVolume(
  o: RakedTrussPlateOptions,
): TimberHpVolumeResult {
  return computeTimberHpVolume(
    rakedTrussPlateRakeLengthIn(o.lengthIn, o.leftTopIn, o.rightTopIn),
    o.depthIn,
  );
}

export interface RakedTrussPlateOptions {
  /** Along the wall — the facet's own run, not a panel's width. */
  lengthIn: number;
  /** Through the wall. */
  depthIn: number;
  /**
   * The plate's TOP face at the EXTERIOR depth face (`y = 0`), at `x = 0` and
   * at `x = lengthIn`, measured in the same frame the gable row's tiles are.
   *
   * ⚠ **This face IS the roof's underside** — what the roof panels land on.
   * Quoting the top rather than the bottom is deliberate: the roof's position
   * is the fixed thing (the eave and the pitch set it) and the gable row below
   * is what yields, which is his *"I don't really care if the roof gets taller
   * or the gable panels get shorter"* resolved the structurally honest way.
   */
  leftTopIn: number;
  rightTopIn: number;
  /**
   * The fall through the depth, in INCHES over the full `depthIn` — the same
   * units and the same sign `buildGablePanelMembers` takes its cross rise in.
   * 0 on a box's gable walls and on the two octagon facets that run straight
   * down the roof's fall.
   *
   * ⚠ A RISE, not a slope. The two took different units for an hour once and
   * the test still passed; see `gableTopDivesIntoBottom`'s own warning.
   */
  crossRiseIn: number;
}

/**
 * The plate's three boards, top down.
 *
 * ⚠ **The Timber HP cavity is NOT a member here, and that is the level
 * plate's own convention rather than an omission.** `trussPlateMembers` emits
 * three boards and reports its insulation as a VOLUME
 * (`computeTimberHpVolume`), because the fill is not a cut part. The raked
 * plate leaves the identical 8 1/2in cavity between the identical two 2x4s —
 * ask `rakedTrussPlateTimberHpVolume`, which measures it along the RAKE
 * length rather than the plan length, since that is how much cavity there
 * actually is.
 */
export function buildRakedTrussPlateMembers(
  o: RakedTrussPlateOptions,
): PanelMember[] {
  const { lengthIn, depthIn, leftTopIn, rightTopIn, crossRiseIn } = o;
  const rakeSlope = lengthIn > 0 ? (rightTopIn - leftTopIn) / lengthIn : 0;
  const crossSlope = depthIn > 0 ? crossRiseIn / depthIn : 0;
  const planeDipRad = slopedPlaneDipRad(rakeSlope, crossSlope);
  const ripAngleDeg = (Math.atan2(rightTopIn - leftTopIn, lengthIn) * 180) / Math.PI;
  const ctx = { planeDipRad, ripAngleDeg, crossSlope };

  /** The plate's own top surface, at a length x and a depth y. Same shape as
   *  `buildGablePanelMembers`' `topAtIn`, read off the SAME plane. */
  const topAtIn = (xIn: number, yIn: number) =>
    leftTopIn + ((rightTopIn - leftTopIn) * xIn) / lengthIn + crossSlope * yIn;

  const skinVerticalIn = verticalForPerpendicularIn(SKIN_THICKNESS_IN, planeDipRad);
  /** Under the plywood cap: where both 2x4s' top faces lie. */
  const underSkinAtIn = (xIn: number, yIn: number) => topAtIn(xIn, yIn) - skinVerticalIn;

  const crossBevelDeg = (Math.atan(Math.abs(crossSlope)) * 180) / Math.PI;
  const bevelNote =
    crossSlope === 0
      ? ""
      : ` It lies on a doubly-tilted plane (raked ${Math.abs(ripAngleDeg).toFixed(2)}deg along the wall, ` +
        `tilted ${crossBevelDeg.toFixed(2)}deg across the ${depthIn}in depth, the ` +
        `${crossSlope > 0 ? "interior" : "exterior"} face high) — but it is NOT ripped or bevelled: ` +
        `both of its faces are parallel to that plane, so the board is simply laid tilted.`;
  const runWildNote =
    " Ends are drawn plumb; the board runs wild to the facet's end and is cut in place.";

  return [
    buildSlopedTopBoard(ctx, {
      memberId: "raked_truss_plate_skin",
      material: "plywood",
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      perpendicularThicknessIn: SKIN_THICKNESS_IN,
      crossWidthIn: depthIn,
      fromXIn: 0,
      toXIn: lengthIn,
      topAtIn,
      centerDepthIn: depthIn / 2,
      role: "skin",
      notes:
        "Plywood cap — THE ROOF PANELS LAND ON THIS FACE. Full wall depth, unripped." +
        bevelNote +
        runWildNote,
    }),
    buildSlopedTopBoard(ctx, {
      memberId: "raked_truss_plate_2x4_exterior",
      material: "dimensional_lumber",
      plySpec: null,
      nominalSize: "2x4",
      perpendicularThicknessIn: PLATE_2X4_THICKNESS_IN,
      crossWidthIn: PLATE_2X4_WIDTH_IN,
      fromXIn: 0,
      toXIn: lengthIn,
      topAtIn: underSkinAtIn,
      centerDepthIn: PLATE_2X4_WIDTH_IN / 2,
      role: "plate",
      notes:
        "Exterior-wythe edge, laid flat, under the plywood cap." + bevelNote + runWildNote,
    }),
    buildSlopedTopBoard(ctx, {
      memberId: "raked_truss_plate_2x4_interior",
      material: "dimensional_lumber",
      plySpec: null,
      nominalSize: "2x4",
      perpendicularThicknessIn: PLATE_2X4_THICKNESS_IN,
      crossWidthIn: PLATE_2X4_WIDTH_IN,
      fromXIn: 0,
      toXIn: lengthIn,
      topAtIn: underSkinAtIn,
      centerDepthIn: depthIn - PLATE_2X4_WIDTH_IN / 2,
      role: "plate",
      notes:
        "Interior-wythe edge, laid flat, under the plywood cap." + bevelNote + runWildNote,
    }),
  ];
}
