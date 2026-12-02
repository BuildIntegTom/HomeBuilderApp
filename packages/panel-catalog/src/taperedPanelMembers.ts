import type { PanelMember, PanelSpacePoint2D, SectionSpacePoint2D } from "./componentSchema";
import { LUMBER_SPECIES_GRADE, PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN, SKIN_PLY_SPEC, SKIN_THICKNESS_IN } from "./panelMemberHelpers";
import {
  ANTI_TWIST_SPACING_IN,
  ANTI_TWIST_WEB_PLY_SPEC,
  ANTI_TWIST_WEB_THICKNESS_IN,
  JOIST_2X6_THICKNESS_IN,
  JOIST_2X6_WIDTH_IN,
  buildRoofPanelCapMembers,
  eaveCut,
  plumbEndCut,
  type EaveCut,
  type FloorRoofPanelOptions,
  type PlumbEndCut,
} from "./floorRoofPanelMembers";
import { ROOF_BRACE_END_CLEARANCE_IN, buildRoofBraceMembers } from "./roofBraceMembers";
import { planRoofZigzag } from "./roofZigzagBracing";

/**
 * A floor/roof panel whose two ends are different widths — the panel a ring
 * roof is tiled with.
 *
 * `divideRingFacet` already decides how many of these a facet needs and how
 * wide each end is; this builds one. Scheme B, chosen 2026-10-23: *"Identical
 * tapered panels sounds awesome."*
 *
 * ⚠ **Its two side joists are not parallel.** That is the whole difference
 * from the rectangular panel, and it follows from the facet: a ring's outer
 * edge is longer than its inner one, so a panel spanning between them has to
 * splay. The joists are still straight boards — they just do not run square
 * to the ends.
 *
 * ⚠⚠ **ITS SPAN RUNS THE OTHER WAY FROM THE RECTANGULAR PANEL'S, and every
 * end cut here is the mirror of one over there.** This panel's `z = 0` is its
 * INNER edge, which on a ring shed is the TALL end, and `z = lengthIn` is the
 * OUTER edge, which is the EAVE. `floorRoofPanelMembers` is the reverse: its
 * eave is `z = 0` and its tall end `z = lengthIn`.
 *
 * So rather than re-deriving the trigonometry — and getting a sign backwards
 * in a way that still looks plausible, which is the trap that file's own
 * comments keep warning about — this one calls `plumbEndCut` and `eaveCut`
 * and maps every answer through **`z -> lengthIn - z`**. That one substitution
 * is the whole mirror, and it is asserted in `taperedPanelMembers.test.ts`
 * against the rectangular panel's own section.
 */

export interface TaperedPanelOptions {
  kind: "floor" | "roof";
  /** Width at the panel's start (the inner ring on a courtyard roof). */
  innerWidthIn: number;
  /** Width at the far end, which on a ring roof is the longer one. */
  outerWidthIn: number;
  depthIn: number;
  /** How far the panel reaches, inner wall to outer wall. */
  lengthIn: number;
  /**
   * ⚠⚠ **WHERE THE OUTER END SITS ACROSS THE PANEL, relative to its own
   * inner end's left corner.** This is what lets a panel be the real
   * quadrilateral its place on the facet asks for rather than a symmetric
   * trapezoid.
   *
   * Omitted, the panel is ISOSCELES: the outer end overhangs equally at both
   * sides, `-(outerWidthIn - innerWidthIn) / 2`. That is the shape only the
   * panels at a facet's CENTRE really have.
   *
   * ⚠ **Leaving it out is what put a ring roof's panels in the wrong
   * place.** Every panel was built isosceles and anchored at its own inner
   * offset, so on a 480in facet divided ten ways the panels overlapped each
   * other by 28 3/4in apiece and the drawn roof spanned **220.8in of 480in**
   * — the ring's four corners open to the sky while the paperwork, which
   * sums trapezoid areas and never asks where they sit, read exactly right.
   * Measured in the browser 2026-11-29.
   */
  outerOffsetIn?: number;
  /**
   * ⚠ **The roof's pitch, which PLUMB-CUTS BOTH ENDS.**
   *
   * > *"The tall end of a roof panel should be plumb cut with a vertical
   * > structural top plate, and the bottom of it should meet flush with the
   * > entire wall depth and the rest should go plumb cut vertically."* —
   * > Tommy, 2026-10-29, of the deck roof panel. A ring roof panel is the
   * > same panel on a tapered plan, so it gets the same two cuts.
   *
   * Omitted (or 0), both ends are square lids and the panel is exactly what
   * it was before 2026-12-01 — which is what a FLOOR wants, and what every
   * existing test of this builder pins.
   */
  pitchIn12?: number;
  /**
   * ⚠ **How much LEVEL BEARING THE EAVE needs — the outer wall's depth.**
   *
   * The outer wall's top is a level truss plate and the panel's underside
   * runs at the pitch, so the two cannot meet across 15 1/2in without
   * something giving. At the eave material comes OUT: the bird's mouth, cut
   * so the underside lies on the plate for the wall's whole depth. See
   * `eaveCut`, whose geometry this reuses outright.
   *
   * ⚠⚠ **IT IS THE EAVE'S ALONE HERE, where on a deck panel the same field
   * also builds a WEDGE under the tall end — and that difference is the one
   * real decision in this module.** A deck roof's tall end is a ridge beam or
   * a gable peak, whose bearing is LEVEL, so a triangular boot is needed to
   * meet it. A ring roof's tall end is the courtyard wall, and that wall
   * carries the cross-tilted row whose *"inclined top plate sloped to receive
   * the roof panels"* (Tommy) IS the roof plane — `crossTiltRowHeightsIn`
   * falls its top through `depth x pitch/12` across the wall for exactly this
   * reason. Bearing is already flush across the full wall depth, so a wedge
   * there would stand the panel OFF its own bearing by the wedge's own rise.
   * The tall end gets the plumb cut and nothing else.
   */
  bearingSeatDepthIn?: number;
  /**
   * ⚠ **A ROOF PANEL IS BRACED UNLESS THIS SAYS OTHERWISE** — default on,
   * because a roof panel that quietly came out without its diaphragm figure
   * is exactly the kind of omission this app keeps finding after the fact.
   *
   * Bracing needs a pitch (there is no braced region without the end cuts
   * that define it) and a `kind` of `"roof"`; a floor ring panel is not
   * braced in its own plane and never was.
   */
  braced?: boolean;
}

/**
 * What the zigzag did in this panel, for the sheet and the Review Log.
 *
 * ⚠ **`refusal` is a REPORT, not a throw.** A panel whose joists lean too
 * hard, or whose band is too short, comes back with its other members and
 * this field filled in — the house pattern for a part that is wanted and
 * cannot be built.
 */
export interface TaperedPanelBracing {
  /** How many diagonals the panel carries. 0 with a refusal. */
  pieceCount: number;
  bayCount: number;
  /** Per bay, because a tapered panel's bays are not alike. */
  traversesPerBay: number[];
  anglesDeg: number[];
  /** How far the WORST bay falls outside his 30-45deg band, in degrees. */
  bandMissDeg: number;
  /** The shortest and longest traverse in the panel — one number on a
   *  rectangular panel, two on a raked one. */
  minTraverseLengthIn: number;
  maxTraverseLengthIn: number;
  /** How far the worst board reaches past the braced region, into an end
   *  lid. A measurement, under his standing overlap rule. */
  lidBiteIn: number;
  /** ⚠ The shallowest and STEEPEST end cut on any of these boards, off
   *  square. A rectangular panel's brace is cut at its own 30-45deg angle off
   *  the eave; a raked one's runs nearly along the joist it bears on, so the
   *  cut is far steeper and the waste at each end far longer. */
  minEndBevelDeg: number;
  maxEndBevelDeg: number;
  refusal: string | null;
}

export interface TaperedPanelResult {
  members: PanelMember[];
  /**
   * How far each side leans off square, in degrees — **two numbers, because
   * a panel off the centre of a facet leans the SAME WAY at both sides.**
   * Positive leans toward the panel's end (its right), negative toward its
   * start. An isosceles panel reads `-r` and `+r`; a hip panel on a square
   * ring's facet reads about -43° and -37°.
   */
  startRakeDeg: number;
  endRakeDeg: number;
  /** The real cut length of each side joist, longer than the panel because
   *  it leans — and the two differ whenever the panel is not isosceles.
   *
   *  ⚠ This is the panel's own raked SIDE EDGE, not the board inside it. A
   *  joist stops short of both end plates, and once the ends are plumb cut it
   *  stops short of them by its own depth's worth of bevel as well — see
   *  `startJoistCutLengthIn`. */
  startJoistLengthIn: number;
  endJoistLengthIn: number;
  /**
   * ⚠ **What the SHOP cuts a side joist to: its LONG POINT**, once the lids
   * and both plumb cuts are taken off. Equal to `startJoistLengthIn` less two
   * lid thicknesses on an uncut panel; shorter, and different at the two
   * sides, on a plumb-cut one.
   */
  startJoistCutLengthIn: number;
  endJoistCutLengthIn: number;
  /**
   * ⚠ **The one thing a plan-RAKED board cannot carry in this member model,
   * stated so its absence is not read as a claim.**
   *
   * The eave's bird's mouth is a FIVE-cornered cut on the chord nearest the
   * underside: level along the seat for the wall's depth, then turning up the
   * fascia plate's inner face for the last inch and a bit. A raked board is
   * described by `trapezoidCornersIn` + `trapezoidFarCornersIn` — one quad per
   * depth face, four corners each, because that quad type is the diagonal
   * brace's and is a 4-tuple everywhere in this package — so the fifth corner
   * has nowhere to go. The cut is taken as the single plane through the true
   * boundary at each of the chord's two depth faces, which is SAFE (it never
   * passes the fascia plate and never dips below the seat) and costs that one
   * chord its full-face bearing on the seat.
   *
   * Null when nothing is approximated: no pitch, no seat, or a panel whose
   * chords do not straddle the seat's own kink.
   */
  eaveBirdsMouthApproximation: {
    /** The chord this falls on, as a member id suffix. */
    chord: "top";
    /** How far the cut plane stands inboard of the true seat, at its worst. */
    worstGapIn: number;
    /** The depth at which that worst gap falls. */
    atDepthIn: number;
  } | null;
  /** Null on a panel that was never asked to be braced — a floor, or a roof
   *  with no pitch. Non-null, with its own `refusal`, on one that was. */
  bracing: TaperedPanelBracing | null;
  refusal: string | null;
}

const EMPTY_RESULT = {
  members: [] as PanelMember[],
  startRakeDeg: 0,
  endRakeDeg: 0,
  startJoistLengthIn: 0,
  endJoistLengthIn: 0,
  startJoistCutLengthIn: 0,
  endJoistCutLengthIn: 0,
  eaveBirdsMouthApproximation: null,
  bracing: null,
};

const LID_THICKNESS_IN = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;

/** The synthetic rectangular panel whose END CUTS this panel borrows. Its
 *  width is never read by `plumbEndCut` or `eaveCut` — only the depth, the
 *  span, the pitch and the seat are — but it is given the mean of the two end
 *  widths rather than a zero so that nothing downstream can be misled by it. */
function cutOptionsFor(o: TaperedPanelOptions, seatIn: number | undefined): FloorRoofPanelOptions {
  return {
    kind: o.kind,
    widthIn: (o.innerWidthIn + o.outerWidthIn) / 2,
    depthIn: o.depthIn,
    lengthIn: o.lengthIn,
    structuralGirtEnds: [],
    ...(o.pitchIn12 !== undefined ? { pitchIn12: o.pitchIn12 } : {}),
    ...(seatIn !== undefined ? { bearingSeatDepthIn: seatIn } : {}),
  };
}

export function buildTaperedPanelMembers(options: TaperedPanelOptions): TaperedPanelResult {
  const { innerWidthIn, outerWidthIn, depthIn, lengthIn } = options;

  if (!(innerWidthIn > 0) || !(outerWidthIn > 0)) {
    return { ...EMPTY_RESULT, refusal: "A tapered panel needs a width at both ends." };
  }
  if (!(lengthIn > 0) || !(depthIn > 0)) {
    return { ...EMPTY_RESULT, refusal: "A tapered panel needs a span and a depth." };
  }
  if (Math.min(innerWidthIn, outerWidthIn) < 2 * JOIST_2X6_THICKNESS_IN) {
    return {
      ...EMPTY_RESULT,
      refusal:
        `The narrow end measures ${Math.min(innerWidthIn, outerWidthIn)}in, which cannot hold the two joists ` +
        `that are ${2 * JOIST_2X6_THICKNESS_IN}in on their own.`,
    };
  }

  /* ⚠ **THE PANEL IS A QUADRILATERAL, NOT NECESSARILY A SYMMETRIC ONE.**
     Its inner end spans local x 0..innerWidthIn and its outer end spans
     `outerOffsetIn` .. `outerOffsetIn + outerWidthIn`, so each side edge
     leans by its own amount and they can lean the SAME way. */
  const outerOffsetIn = options.outerOffsetIn ?? -(outerWidthIn - innerWidthIn) / 2;
  const startSpreadIn = outerOffsetIn;
  const endSpreadIn = outerOffsetIn + outerWidthIn - innerWidthIn;
  const startRakeRad = Math.atan2(startSpreadIn, lengthIn);
  const endRakeRad = Math.atan2(endSpreadIn, lengthIn);
  const startRakeDeg = (startRakeRad * 180) / Math.PI;
  const endRakeDeg = (endRakeRad * 180) / Math.PI;
  const startJoistLengthIn = Math.hypot(lengthIn, startSpreadIn);
  const endJoistLengthIn = Math.hypot(lengthIn, endSpreadIn);
  /** Where each side edge stands at a fraction `t` down the panel. */
  const leftAt = (t: number) => startSpreadIn * t;
  const rightAt = (t: number) => innerWidthIn + endSpreadIn * t;
  /** The same two edges read from a span position rather than a fraction —
   *  which is what every end cut works in. */
  const leftAtZ = (zIn: number) => leftAt(zIn / lengthIn);
  const rightAtZ = (zIn: number) => rightAt(zIn / lengthIn);

  /* ⚠⚠ **THE MIRROR.** Every number `plumbEndCut` and `eaveCut` return is a
     span position in the RECTANGULAR panel's frame, where the eave is z = 0
     and the tall end z = lengthIn. This panel is the other way round. */
  const flipZ = (zIn: number) => lengthIn - zIn;
  /* ⚠ Mirroring a section REVERSES its perimeter winding, so the points are
     reversed as well as flipped. `memberFaceIndices` builds its side quads
     and its end caps off that order; leaving it reversed turns every face of
     every plumb-cut member inside out, which draws as a hole rather than as
     an error. */
  const flipSection = (pts: readonly SectionSpacePoint2D[]): SectionSpacePoint2D[] =>
    pts.map((p) => ({ yIn: p.yIn, zIn: flipZ(p.zIn) })).reverse();

  /* ⚠ The TALL end takes NO seat — see `bearingSeatDepthIn`. The cross-tilted
     row it lands on is already cut to the roof plane. */
  const plumb: PlumbEndCut | null = options.pitchIn12 === undefined ? null : plumbEndCut(cutOptionsFor(options, undefined), "end");
  const eave: EaveCut | null =
    options.pitchIn12 === undefined || options.bearingSeatDepthIn === undefined
      ? null
      : eaveCut(cutOptionsFor(options, options.bearingSeatDepthIn));

  /** The tall end's plumb plane, in THIS panel's frame, at a depth and a
   *  perpendicular set-back. */
  const tallAtIn = (yIn: number, perpendicularIn: number) =>
    plumb === null ? perpendicularIn : flipZ(plumb.setBackAtYIn(yIn, perpendicularIn));
  /** The eave's limit for a member running at a depth, in this panel's frame.
   *  `belowSeat` picks the bird's mouth over the plain fascia. */
  const eaveAtIn = (yIn: number, belowSeat: boolean, perpendicularIn: number) => {
    if (eave === null) return flipZ(perpendicularIn);
    const fasciaIn = eave.fasciaAtYIn(yIn) + perpendicularIn / eave.cos;
    return flipZ(belowSeat ? Math.max(eave.seatAtYIn(yIn), fasciaIn) : fasciaIn);
  };

  const clearStartIn = plumb === null ? SKIN_THICKNESS_IN : tallAtIn(depthIn, LID_THICKNESS_IN);
  const clearEndIn =
    eave === null
      ? flipZ(SKIN_THICKNESS_IN)
      : Math.min(eaveAtIn(0, false, LID_THICKNESS_IN), eaveAtIn(depthIn, true, LID_THICKNESS_IN));
  if (!(clearEndIn - clearStartIn > 2 * JOIST_2X6_WIDTH_IN)) {
    return {
      ...EMPTY_RESULT,
      refusal:
        `A ${lengthIn.toFixed(1)}in panel ${depthIn}in deep has only ` +
        `${Math.max(0, clearEndIn - clearStartIn).toFixed(1)}in left between its two end cuts, which is not enough ` +
        `panel to frame. The plumb cut at the tall end and the bird's mouth at the eave each eat the panel's own ` +
        `depth times the pitch.`,
    };
  }

  const members: PanelMember[] = [];
  let worstBirdsMouthGapIn = 0;
  let worstBirdsMouthAtYIn = 0;

  /* ⚠ The joists follow the raked EDGES. With no pitch each is recorded by
     its centre with a tilt, the same convention a diagonal brace uses — a
     joist laid out square would stick out of one end and fall short at the
     other. With a pitch each becomes an OBLIQUE TRAPEZOID PRISM instead: the
     rake is a cut in the X-Z plane and the plumb ends vary with DEPTH, so the
     two depth faces carry the same raked quad slid along Z by the bevel. That
     pair of fields is the only mechanism here that composes a plan shape with
     an end cut — see `MemberPosition`. */
  const joistCutLengthIn: Record<"start" | "end", number> = { start: 0, end: 0 };
  for (const [side, sign] of [
    ["left", -1],
    ["right", 1],
  ] as ["left" | "right", number][]) {
    const rakeHereRad = sign < 0 ? startRakeRad : endRakeRad;
    const rakeHereDeg = sign < 0 ? startRakeDeg : endRakeDeg;
    const joistHereIn = sign < 0 ? startJoistLengthIn : endJoistLengthIn;
    /* ⚠ A board 1 1/2in thick measured PERPENDICULAR to its own axis occupies
       `1.5 / cos(rake)` across the panel at a constant span position — 2.05in
       at 43°. Reading the raw thickness here would file the joist down to
       1.1in of real board while the cut list went on calling it a 2x6. */
    const bandIn = JOIST_2X6_THICKNESS_IN / Math.cos(rakeHereRad);
    for (const [face, yIn] of [
      ["bottom", 0],
      ["top", depthIn - JOIST_2X6_WIDTH_IN],
    ] as ["bottom" | "top", number][]) {
      if (plumb === null) {
        const innerXIn = sign < 0 ? JOIST_2X6_THICKNESS_IN / 2 : innerWidthIn - JOIST_2X6_THICKNESS_IN / 2;
        const outerXIn =
          sign < 0
            ? outerOffsetIn + JOIST_2X6_THICKNESS_IN / 2
            : outerOffsetIn + outerWidthIn - JOIST_2X6_THICKNESS_IN / 2;
        joistCutLengthIn[sign < 0 ? "start" : "end"] = joistHereIn;
        members.push({
          memberId: `tapered_joist_${side}_${face}`,
          material: "dimensional_lumber",
          speciesGrade: LUMBER_SPECIES_GRADE,
          plySpec: null,
          nominalSize: "2x6",
          actualDimsIn: { thicknessIn: JOIST_2X6_THICKNESS_IN, widthIn: JOIST_2X6_WIDTH_IN, lengthIn: joistHereIn },
          orientation: "vertical",
          position: {
            xIn: (innerXIn + outerXIn) / 2,
            yIn,
            zIn: lengthIn / 2,
            rotationDeg: 0,
            tiltDeg: rakeHereDeg,
          },
          role: "stud",
          qty: 1,
          notes:
            face === "bottom"
              ? `raked ${rakeHereDeg.toFixed(2)}deg off square — this side alone; the other leans ` +
                `${(sign < 0 ? endRakeDeg : startRakeDeg).toFixed(2)}deg, and the panel goes from ` +
                `${innerWidthIn}in to ${outerWidthIn}in`
              : undefined,
        });
        continue;
      }

      const nearYIn = yIn;
      const farYIn = yIn + JOIST_2X6_WIDTH_IN;
      /* ⚠ **WHICH PLANE A CHORD MEETS AT THE EAVE IS DECIDED BY ITS OWN
         DEPTH**, taken at its midpoint so a chord is never cut on two planes
         at once. The chord nearest the panel's underside is below the seat and
         takes the bird's mouth; the one at the top face runs out to the
         fascia. Same rule, same midpoint test, as the rectangular panel. */
      const belowSeat = eave !== null && (nearYIn + farYIn) / 2 >= eave.seatYIn;
      if (belowSeat && eave !== null) {
        /* ⚠ The fifth corner has nowhere to go — see
           `eaveBirdsMouthApproximation`. Measure what the single plane costs
           rather than leaving it to be discovered. */
        const zNear = eaveAtIn(nearYIn, true, LID_THICKNESS_IN);
        const zFar = eaveAtIn(farYIn, true, LID_THICKNESS_IN);
        const steps = 16;
        for (let k = 0; k <= steps; k++) {
          const y = nearYIn + ((farYIn - nearYIn) * k) / steps;
          const planeIn = zNear + ((zFar - zNear) * k) / steps;
          const trueIn = eaveAtIn(y, true, LID_THICKNESS_IN);
          const gapIn = trueIn - planeIn;
          if (gapIn > worstBirdsMouthGapIn) {
            worstBirdsMouthGapIn = gapIn;
            worstBirdsMouthAtYIn = y;
          }
        }
      }
      const ends = ([nearYIn, farYIn] as const).map((y) => ({
        tallIn: tallAtIn(y, LID_THICKNESS_IN),
        eaveIn: eaveAtIn(y, belowSeat, LID_THICKNESS_IN),
      }));
      const quadAt = (end: { tallIn: number; eaveIn: number }): PanelSpacePoint2D[] => {
        const edgeTall = sign < 0 ? leftAtZ(end.tallIn) : rightAtZ(end.tallIn) - bandIn;
        const edgeEave = sign < 0 ? leftAtZ(end.eaveIn) : rightAtZ(end.eaveIn) - bandIn;
        return [
          { xIn: edgeTall, zIn: end.tallIn },
          { xIn: edgeTall + bandIn, zIn: end.tallIn },
          { xIn: edgeEave + bandIn, zIn: end.eaveIn },
          { xIn: edgeEave, zIn: end.eaveIn },
        ];
      };
      const near = quadAt(ends[0]!);
      const far = quadAt(ends[1]!);
      /* The piece AS CUT: its LONG point, measured along the board's own
         raked axis rather than along the panel's span. */
      const longPointIn = Math.max(
        ...ends.map((e) => (e.eaveIn - e.tallIn) / Math.cos(rakeHereRad)),
      );
      const shortPointIn = Math.min(
        ...ends.map((e) => (e.eaveIn - e.tallIn) / Math.cos(rakeHereRad)),
      );
      joistCutLengthIn[sign < 0 ? "start" : "end"] = longPointIn;
      members.push({
        memberId: `tapered_joist_${side}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x6",
        actualDimsIn: { thicknessIn: JOIST_2X6_THICKNESS_IN, widthIn: JOIST_2X6_WIDTH_IN, lengthIn: longPointIn },
        orientation: "vertical",
        position: {
          xIn: Math.min(...near.map((c) => c.xIn), ...far.map((c) => c.xIn)),
          /* ⚠ **`yIn` IS THE CENTRE for a trapezoid, not the min corner** —
             `memberPrism` reads `yIn ± trapezoidDepthIn / 2`. Every box in
             this file anchors on its min corner instead, and keeping that
             here would push the joist half its own 5 1/2in out of the panel. */
          yIn: nearYIn + JOIST_2X6_WIDTH_IN / 2,
          zIn: Math.min(...near.map((c) => c.zIn), ...far.map((c) => c.zIn)),
          rotationDeg: 0,
          trapezoidDepthIn: JOIST_2X6_WIDTH_IN,
          trapezoidCornersIn: [near[0]!, near[1]!, near[2]!, near[3]!],
          trapezoidFarCornersIn: [far[0]!, far[1]!, far[2]!, far[3]!],
        },
        role: "stud",
        qty: 1,
        notes:
          `${side} joist, ${face} member of the pair — raked ${rakeHereDeg.toFixed(2)}deg off square in PLAN and ` +
          `cut ${plumb.tiltDeg.toFixed(2)}deg off square at BOTH ENDS so each stands plumb. At the eave this one ` +
          `${belowSeat ? "is cut back along the SEAT so it bears on the truss plate" : "runs out to the fascia at the wall's outside face"}. ` +
          `Long point ${longPointIn.toFixed(3)}in, short point ${shortPointIn.toFixed(3)}in`,
      });
    }
  }

  /* ⚠ BOTH LIDS ARE STRUCTURAL, same as the rectangular panel's: a skin
     faced with 2x4s laid edge to edge across the whole lid, the last ripped
     to fit. His spec, and it was missing here — a tapered panel came out
     with 7 members where the rectangular one has 23, which is why a ring
     roof looked thin next to everything else.

     ⚠ **PLYWOOD OUTERMOST at both ends** — his rule of 2026-11-05 — which is
     why each layer is placed from the end it faces rather than both from one
     datum. */
  for (const atEnd of ["inner", "outer"] as const) {
    const isInner = atEnd === "inner";
    const widthAtEndIn = isInner ? innerWidthIn : outerWidthIn;
    const leftXIn = isInner ? 0 : outerOffsetIn;

    /** This layer's section, or null when the end is a plain square lid. */
    const slabFor = (perpendicularStartIn: number, perpendicularEndIn: number): SectionSpacePoint2D[] | null => {
      if (isInner) {
        if (plumb === null) return null;
        /* ⚠ Down to the panel's own underside and no further: with no seat
           under the tall end there is no wedge for this plate to wrap. Each
           of the slab's two plumb edges meets that underside at its own
           depth, which is what makes the four corners a parallelogram rather
           than a rectangle. */
        return flipSection([
          { yIn: 0, zIn: plumb.setBackAtYIn(0, perpendicularEndIn) },
          { yIn: 0, zIn: plumb.setBackAtYIn(0, perpendicularStartIn) },
          { yIn: depthIn, zIn: plumb.setBackAtYIn(depthIn, perpendicularStartIn) },
          { yIn: depthIn, zIn: plumb.setBackAtYIn(depthIn, perpendicularEndIn) },
        ]);
      }
      if (eave === null) return null;
      /* ⚠ The fascia stops at the SEAT, not at the panel's underside.
         Running it the full depth would put it below the wall's top plate —
         the panel's own section does not reach that far out, which is the
         whole point of the seat. */
      const outerBottomYIn = eave.seatBottomYIn(perpendicularStartIn);
      const innerBottomYIn = eave.seatBottomYIn(perpendicularEndIn);
      return flipSection([
        { yIn: 0, zIn: eave.fasciaAtYIn(0) + perpendicularEndIn / eave.cos },
        { yIn: 0, zIn: eave.fasciaAtYIn(0) + perpendicularStartIn / eave.cos },
        { yIn: outerBottomYIn, zIn: eave.fasciaAtYIn(outerBottomYIn) + perpendicularStartIn / eave.cos },
        { yIn: innerBottomYIn, zIn: eave.fasciaAtYIn(innerBottomYIn) + perpendicularEndIn / eave.cos },
      ]);
    };
    /** How tall this layer's plumb edge is cut — the panel's depth over the
     *  cosine of the pitch at the tall end, and the depth less the seat's own
     *  bite at the eave. */
    const edgeHeightIn = (perpendicularIn: number) =>
      isInner
        ? (plumb === null ? depthIn : plumb.plumbEdgeHeightIn(perpendicularIn))
        : (eave === null ? depthIn : eave.seatBottomYIn(perpendicularIn) / eave.cos);

    const skinSlab = slabFor(0, SKIN_THICKNESS_IN);
    const squareSkinZIn = isInner ? 0 : lengthIn - SKIN_THICKNESS_IN;
    members.push({
      memberId: `tapered_lid_${atEnd}_skin`,
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: edgeHeightIn(0), lengthIn: widthAtEndIn },
      orientation: "flat",
      position: {
        xIn: leftXIn,
        yIn: 0,
        zIn: skinSlab === null ? squareSkinZIn : Math.min(...skinSlab.map((c) => c.zIn)),
        rotationDeg: 0,
        ...(skinSlab === null ? {} : { sectionCornersIn: skinSlab }),
      },
      role: "skin",
      qty: 1,
      notes:
        skinSlab === null
          ? `${atEnd} lid — ${widthAtEndIn}in wide, which is NOT the other end's width`
          : `${isInner ? "tall-end" : "eave"} skin, standing PLUMB — cut ${edgeHeightIn(0).toFixed(3)}in, not the ` +
            `panel's ${depthIn}in depth, and ${widthAtEndIn}in wide, which is NOT the other end's width`,
    });

    /* The lid's own 2x4 faces, each running through the DEPTH and stacked
       across this end's width, the last ripped. */
    const faceSlab = slabFor(SKIN_THICKNESS_IN, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN);
    const squareFaceZIn = isInner ? SKIN_THICKNESS_IN : lengthIn - SKIN_THICKNESS_IN - PLATE_2X4_THICKNESS_IN;
    const fullCount = Math.floor(widthAtEndIn / PLATE_2X4_WIDTH_IN);
    const rippedIn = widthAtEndIn - fullCount * PLATE_2X4_WIDTH_IN;
    const faceWidths = [
      ...Array.from({ length: fullCount }, () => PLATE_2X4_WIDTH_IN),
      ...(rippedIn > 1e-9 ? [rippedIn] : []),
    ];
    let faceXIn = leftXIn;
    for (const [faceIndex, faceWidthIn] of faceWidths.entries()) {
      members.push({
        memberId: `tapered_lid_${atEnd}_face_${faceIndex}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: {
          thicknessIn: PLATE_2X4_THICKNESS_IN,
          widthIn: faceWidthIn,
          /* ⚠ Its own edge, not the skin's. A 2x4 face sits 3/4in further
             in, and a plumb end cut means every plane further in is a
             different height. */
          lengthIn: faceSlab === null ? depthIn : edgeHeightIn(SKIN_THICKNESS_IN),
        },
        orientation: "horizontal",
        position: {
          xIn: faceXIn,
          yIn: 0,
          zIn: faceSlab === null ? squareFaceZIn : Math.min(...faceSlab.map((c) => c.zIn)),
          rotationDeg: 180,
          ...(faceSlab === null ? {} : { sectionCornersIn: faceSlab }),
        },
        role: "stud",
        qty: 1,
        notes:
          faceWidthIn < PLATE_2X4_WIDTH_IN - 1e-9
            ? `ripped to ${faceWidthIn.toFixed(3)}in wide — the last one on the ${atEnd} lid`
            : faceSlab === null
              ? undefined
              : `stands plumb against the ${isInner ? "tall end" : "eave"}`,
      });
      faceXIn += faceWidthIn;
    }
  }

  /* ⚠⚠ **THE DIAPHRAGM FIGURE, AND IT IS PLANNED BEFORE THE GIRTS BECAUSE
     IT DECIDES WHERE THEY GO.** A ring roof panel carried no bracing at all
     until 2026-12-01 while every deck roof plane got the zigzag — reported
     in the Review Log rather than hidden, and this is the stride that closes
     it.

     ⚠ **The two joists RAKE, so the figure had to learn a rake.** The deck
     roof's own path refuses a mitred run outright (`ROOF_BRACE_MITRE_REFUSAL`)
     because it lays ONE figure on a run's full rectangle and a pulled-back
     panel would get boards hanging past the building. Nothing here is pulled
     back from anything: a ring panel's two joists ARE its shape, so once
     `planRoofZigzag` knows their slopes every board lands on a joist by
     construction. That is why a courtyard roof can be braced and an octagon
     DECK roof still cannot.

     ⚠ Girts go on the figure's bay boundaries, never on a stride, because a
     girt off a bay boundary is a girt a diagonal runs into — the same rule
     `planRoofRunBracing` hands the rectangular panel through
     `girtStationsIn`. */
  const leftBandIn = JOIST_2X6_THICKNESS_IN / Math.cos(startRakeRad);
  const rightBandIn = JOIST_2X6_THICKNESS_IN / Math.cos(endRakeRad);
  const wantsBracing = options.kind === "roof" && plumb !== null && options.braced !== false;
  const braceRegionFromIn = clearStartIn + ROOF_BRACE_END_CLEARANCE_IN;
  const braceRegionToIn = clearEndIn - ROOF_BRACE_END_CLEARANCE_IN;
  const braceClearXFromIn = leftAtZ(braceRegionFromIn) + leftBandIn;
  const braceClearXToIn = rightAtZ(braceRegionFromIn) - rightBandIn;
  const braceFromSlope = startSpreadIn / lengthIn;
  const braceToSlope = endSpreadIn / lengthIn;

  const zigzag = !wantsBracing
    ? null
    : planRoofZigzag({
        clearXFromIn: braceClearXFromIn,
        clearXToIn: braceClearXToIn,
        clearXFromSlopePerIn: braceFromSlope,
        clearXToSlopePerIn: braceToSlope,
        regionFromIn: braceRegionFromIn,
        regionToIn: braceRegionToIn,
        /* ⚠ Every panel starts its chain at the same joist, as the deck
           roof's do: a zigzag already contains both directions inside one
           panel, so mirroring a neighbour would buy nothing but a second
           part number. */
        startAtFarJoist: false,
      });

  let bracing: TaperedPanelBracing | null = null;
  if (zigzag !== null && zigzag.refusal === null) {
    const bracePlan = buildRoofBraceMembers(zigzag.pieces, {
      panelDepthIn: depthIn,
      panelSpanIn: lengthIn,
      regionFromIn: braceRegionFromIn,
      regionToIn: braceRegionToIn,
      clearXFromIn: braceClearXFromIn,
      clearXToIn: braceClearXToIn,
      clearXFromSlopePerIn: braceFromSlope,
      clearXToSlopePerIn: braceToSlope,
    });
    for (const member of bracePlan.members) {
      members.push({ ...member, memberId: `tapered_${member.memberId.replace(/-/g, "_")}` });
    }
    bracing = {
      pieceCount: zigzag.pieces.length,
      bayCount: zigzag.bayCount,
      traversesPerBay: zigzag.bays.map((b) => b.traverses),
      anglesDeg: zigzag.bays.map((b) => b.angleDeg),
      bandMissDeg: zigzag.bandMissDeg,
      minTraverseLengthIn: zigzag.minTraverseLengthIn,
      maxTraverseLengthIn: zigzag.maxTraverseLengthIn,
      lidBiteIn: bracePlan.lidBiteIn,
      minEndBevelDeg: bracePlan.minEndBevelDeg,
      maxEndBevelDeg: bracePlan.maxEndBevelDeg,
      refusal: null,
    };
  } else if (zigzag !== null) {
    bracing = {
      pieceCount: 0,
      bayCount: 0,
      traversesPerBay: [],
      anglesDeg: [],
      bandMissDeg: 0,
      minTraverseLengthIn: 0,
      maxTraverseLengthIn: 0,
      lidBiteIn: 0,
      minEndBevelDeg: 0,
      maxEndBevelDeg: 0,
      refusal: zigzag.refusal,
    };
  }

  /* ⚠ Anti-twist girts are cut to the width AT THEIR OWN STATION, which
     changes down the panel. One cut length for all of them would be right in
     at most one place.

     ⚠ **The band they stride inside is the one the END CUTS leave**, not the
     panel's full span. A plumb cut at the tall end reaches `depth x pitch/12`
     into the panel past its own corner — 5 1/6in on a 15 1/2in panel at 4:12
     — and the eave's bird's mouth reaches further still. Striding from the
     old square-lid datum would push the first girt into the tall-end plate.

     ⚠ **THE STRIDE IS THE FALLBACK, NOT THE RULE, on a braced panel.** When
     the figure is laid, its bay boundaries ARE the stations; the stride only
     runs on a floor panel, an unpitched one, or one whose figure was
     refused. */
  const girtStations =
    zigzag !== null && zigzag.refusal === null
      ? zigzag.girtStationsIn
      : (() => {
          const stride: number[] = [];
          for (let zIn = clearStartIn + ANTI_TWIST_SPACING_IN; zIn < clearEndIn; zIn += ANTI_TWIST_SPACING_IN) {
            if (zIn + ANTI_TWIST_WEB_THICKNESS_IN + PLATE_2X4_THICKNESS_IN > clearEndIn) break;
            stride.push(zIn);
          }
          return stride;
        })();

  let index = 0;
  for (const zIn of girtStations) {
    /* ⚠⚠ **THE CLEAR WIDTH IS TAKEN AT THE GIRT'S NARROWEST STATION, NOT
       AT ITS NEAR FACE, and the joist band is 1.5in MEASURED PERPENDICULAR.**
       Both were wrong here, and together they put every girt inside both
       joists: measured 2026-12-01 on a ring panel with a 5.4deg rake, 8
       overlapping member pairs, and 12 at a hip. A girt is 2 1/8in thick
       through the web and its ties, and over 2 1/8in of span a 5.4deg side
       edge moves 0.20in — so a girt cut to the width at its near face runs
       into the joist at its far one. A board 1.5in thick measured
       perpendicular to a raked axis occupies 1.5/cos across the panel, which
       is what the joists really hold. */
    const girtEndZIn = zIn + ANTI_TWIST_WEB_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
    const girtXIn = Math.max(leftAtZ(zIn), leftAtZ(girtEndZIn)) + leftBandIn;
    const clearIn = Math.min(rightAtZ(zIn), rightAtZ(girtEndZIn)) - rightBandIn - girtXIn;
    if (clearIn <= 0) continue;
    members.push({
      memberId: `tapered_anti_twist_${index}_web`,
      material: "osb",
      speciesGrade: null,
      plySpec: ANTI_TWIST_WEB_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: ANTI_TWIST_WEB_THICKNESS_IN, widthIn: depthIn, lengthIn: clearIn },
      orientation: "flat",
      position: { xIn: girtXIn, yIn: 0, zIn, rotationDeg: 0 },
      role: "girt_web",
      qty: 1,
      notes: index === 0 ? "cut to the panel's width at THIS station — every one differs" : undefined,
    });
    /* Its two 2x4 ties, horizontal, one tying the top chords and one the
       bottom — the same part the rectangular panel's girts carry, and
       likewise cut to the clear width at this station. */
    for (const [face, yIn] of [
      ["bottom", 0],
      ["top", depthIn - PLATE_2X4_WIDTH_IN],
    ] as [string, number][]) {
      members.push({
        memberId: `tapered_anti_twist_${index}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: clearIn },
        orientation: "flat",
        position: { xIn: girtXIn, yIn, zIn: zIn + ANTI_TWIST_WEB_THICKNESS_IN, rotationDeg: 0 },
        role: "blocking",
        qty: 1,
        notes: index === 0 && face === "bottom" ? `ties the ${face} chords laterally` : undefined,
      });
    }
    index++;
  }

  return {
    members,
    startRakeDeg,
    endRakeDeg,
    startJoistLengthIn,
    endJoistLengthIn,
    startJoistCutLengthIn: joistCutLengthIn.start,
    endJoistCutLengthIn: joistCutLengthIn.end,
    eaveBirdsMouthApproximation:
      worstBirdsMouthGapIn > 1e-6
        ? { chord: "top", worstGapIn: worstBirdsMouthGapIn, atDepthIn: worstBirdsMouthAtYIn }
        : null,
    bracing,
    refusal: null,
  };
}

/**
 * ⚠ **THE EAVE CAP for a tapered panel — the L that fills the void the
 * bird's mouth leaves**, and the third of the three parts a deck roof panel
 * has carried since 2026-10-29.
 *
 * > *"the L plate sits flat on the top plate and wraps up plum and has
 * > structural small vertical 2x4s"* — Tommy, 2026-10-22
 *
 * It is `buildRoofPanelCapMembers`' own part, built against the panel's OUTER
 * width and then **mirrored and slid**: mirrored because that builder puts the
 * eave at `z = 0` and this panel's eave is at `z = lengthIn`, and slid by
 * `outerOffsetIn` because this panel's outer end does not start at `x = 0`.
 *
 * ⚠ **Kept out of `members` deliberately.** The cap is a SECOND fabricated
 * part that lands under the panel, exactly as it is for a deck panel, so a
 * consumer has reason to tell the two apart — and `TaperedPanelOptions` stays
 * a true description of what `buildTaperedPanelMembers` returns.
 *
 * ⚠ Its plan is a RECTANGLE across the outer width, where the panel's own
 * sides rake. Over the cap's `seat x pitch/12` of span that is a small
 * overhang at a hip panel's wide corner; it is the same approximation the end
 * lids have always carried and it is reported with them.
 */
export function buildTaperedPanelCapMembers(options: TaperedPanelOptions): PanelMember[] {
  const { outerWidthIn, depthIn, lengthIn, pitchIn12, bearingSeatDepthIn } = options;
  if (options.kind !== "roof" || pitchIn12 === undefined || bearingSeatDepthIn === undefined) return [];
  if (!(outerWidthIn > 0) || !(depthIn > 0) || !(lengthIn > 0)) return [];
  const outerOffsetIn = options.outerOffsetIn ?? -(outerWidthIn - options.innerWidthIn) / 2;
  const capOptions: FloorRoofPanelOptions = {
    kind: "roof",
    widthIn: outerWidthIn,
    depthIn,
    lengthIn,
    structuralGirtEnds: [],
    pitchIn12,
    bearingSeatDepthIn,
  };
  return buildRoofPanelCapMembers(capOptions, "eave", pitchIn12).map((member) => {
    const section = member.position.sectionCornersIn;
    const flipped = section?.map((p) => ({ yIn: p.yIn, zIn: lengthIn - p.zIn })).reverse();
    return {
      ...member,
      memberId: member.memberId.replace("cap-eave", "tapered_cap_eave"),
      position: {
        ...member.position,
        xIn: member.position.xIn + outerOffsetIn,
        zIn: flipped ? Math.min(...flipped.map((c) => c.zIn)) : lengthIn - member.position.zIn,
        ...(flipped ? { sectionCornersIn: flipped } : {}),
      },
    };
  });
}

/** Re-exported so a caller sizing a tapered panel has the plate constants to
 * hand without reaching into the helpers module. */
export { PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN };
