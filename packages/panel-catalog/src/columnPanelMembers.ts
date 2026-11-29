import type { PanelComponentSchema, PanelMember, PanelSpacePoint2D } from "./componentSchema";
import {
  NO_PANEL_PLAN_MITRE,
  type PanelPlanMitre,
  gableGirtRowFitsMitredSpan,
  mitredPostsForBand,
  mitrePanelMembersInPlan,
  panelPlanMitreAngleDeg,
  panelPlanMitreClearXRangeIn,
  panelPlanMitreCutsEnd,
  panelPlanMitreXRangeIn,
} from "./panelPlanMitre";
import { ROOF_CATCHER_BEAM_DEPTH_IN } from "./roofCatcherBeamMembers";
import {
  LUMBER_SPECIES_GRADE,
  PLATE_2X4_THICKNESS_IN,
  PLATE_2X4_WIDTH_IN,
  PLATE_END_CLEARANCE_IN,
  SKIN_THICKNESS_IN,
  buildCornerStuds,
  LEGACY_GIRT_STYLE,
  buildGirtRows,
  girtRowCentreZsIn,
  girtRowTopAboveCentreIn,
  type GirtStyle,
  buildNailer,
  nailerSlideClearOfGirtRowIn,
  buildPlates,
  buildSkins,
  shiftTrapezoidCorners,
  cutRingGirtsAroundVerticals,
} from "./panelMemberHelpers";

/**
 * Shared construction behind both the Column Panel and the Corner Panel
 * (Tommy: "corner panels are just like this too actually, so let's copy
 * everything over for them too") — a 24in-wide Standard Panel core with a
 * 3/4in plywood face glued/nailed onto both tall/long (vertical) sides,
 * full height x panel thickness each, making the overall unit 25.5in wide.
 * Tommy: "keeps measurements easy in the shop."
 */
export const COLUMN_CORE_WIDTH_IN = 24;
export const COLUMN_SIDE_PLY_THICKNESS_IN = 0.75;
export const COLUMN_TOTAL_WIDTH_IN = COLUMN_CORE_WIDTH_IN + 2 * COLUMN_SIDE_PLY_THICKNESS_IN; // 25.5
export const COLUMN_SIDE_PLY_SPEC = "3/4in_5ply_CDX";
const COLUMN_GIRT_ROW_COUNT = 2; // same as the Standard Panel core it's built from
const COLUMN_BLOCKING_SPACING_IN = 16; // Tommy: 2x4 blocking every 16in, both sides, in addition to girts

/** Default beam-depth allowance (Tommy) for a Column Panel used as roof-
 * catcher-beam bearing at a Gable End (when the roof is structural panels
 * rather than trusses — see the gable-multistory-roof-strategy memory).
 * ⚠ **READ FROM THE BEAM, not written out again.** It is a real 2x12's
 * actual depth (11.25in, not the 12in nominal) — Tommy: "spawn in 3 2x12
 * dimensional lumber pieces" for the roof-catcher beam itself (see
 * buildRoofCatcherBeamMembers), which bears directly on top of the column,
 * its own top face flush with the gable peak.
 *
 * It was its own literal 11.25 until 2026-11-01. That made FOUR numbers for
 * one joint, and the one the gable row actually used was the nominal 12, so
 * the beam floated 0.75in above the panel carrying it (B9). Deriving it means
 * a change to the beam cannot leave this behind. */
export const DEFAULT_GABLE_COLUMN_HEIGHT_OFFSET_IN = ROOF_CATCHER_BEAM_DEPTH_IN;

/**
 * Column Panel height when bearing a roof-catcher beam between two Gable
 * End Panels (Tommy: "column panel...11.25in down from the peak (so it can
 * catch a beam)" — shorter than the peak by the beam's own depth). Real
 * geometry now — see WallElevationView.tsx, which spawns a Column Panel
 * centered under the peak whenever a wall has "Add Gable End" on and isn't
 * snapped to a shed roof.
 */
export function computeGableColumnHeightIn(
  gablePeakHeightIn: number,
  offsetIn: number = DEFAULT_GABLE_COLUMN_HEIGHT_OFFSET_IN,
): number {
  return gablePeakHeightIn - offsetIn;
}

/** Shifts every member's X position by `deltaXIn` — used to slide the
 * 24in-wide core over so it sits centered between the two side plywood
 * faces, without needing every helper in panelMemberHelpers.ts to accept
 * an X offset of its own. Also shifts `trapezoidCornersIn` (a true beveled
 * brace's actual rendered geometry, stored as absolute panel-space
 * corners — see memberLocalCornersIn) when present — no diagonal-braced
 * member passes through here today (Column Panels have no bracing), but
 * this mirrors the fix applied to openingAssemblyMembers.ts's own
 * shiftAndPrefix, which shipped exactly this same bug for header braces
 * by only shifting position.xIn/zIn and leaving the corners stale. */
function shiftMembersX(members: PanelMember[], deltaXIn: number): PanelMember[] {
  return members.map((m) => ({
    ...m,
    position: {
      ...m.position,
      xIn: m.position.xIn + deltaXIn,
      trapezoidCornersIn: shiftTrapezoidCorners(m.position.trapezoidCornersIn, deltaXIn, 0),
      /* ⚠ An oblique prism's FAR face moves with it. Shifting only the
         near one leaves half the board behind — see
         `trapezoidFarCornersIn`. */
      trapezoidFarCornersIn: shiftTrapezoidCorners(m.position.trapezoidFarCornersIn, deltaXIn, 0),
    },
  }));
}

/**
 * Number of 2x4 blocking rows spaced `COLUMN_BLOCKING_SPACING_IN` apart,
 * starting one spacing up from the bottom of the stud span (matching
 * ordinary "blocking every 16in o.c." framing convention) — an
 * interpretation of Tommy's spec, not independently confirmed against a
 * shop drawing.
 *
 * ⚠ **A ROW IS ONLY COUNTED IF IT FITS UNDER THE TOP PLATE, and until
 * 2026-11-13 that was not checked.** This read `floor(studSpanIn / 16)`,
 * which is wrong twice over:
 *
 *   - `studSpanIn` is the height less the two SKINS only (`heightIn - 1.5`),
 *     so it is 3in longer than the clear space between the two plate 2x4s
 *     that the blocking actually has to live in.
 *   - A row is itself `PLATE_2X4_WIDTH_IN` (3 1/2in) tall, laid on edge, and
 *     the count never allowed for its own width.
 *
 * Together those put the last row through the top plate at some heights and
 * clean at others, which is why the one height `memberOverlap.test.ts`
 * sampled never saw it. Measured on a plain Column Panel: at 50in, row 3 sat
 * at z 48.75-52.25 on a 50in panel — through the top plate 2x4, through the
 * top skin, and 2 1/4in out of the top of the panel. At 84in, row 5 did the
 * same. At 40, 60, 72, 96 and 120in nothing was wrong.
 *
 * A row that does not fit is simply not built, which is what a framer does:
 * the top plate is the backing at the top of the face, so the last short
 * interval needs no blocking of its own. The correction therefore only ever
 * REMOVES a row that could not be built, and it changes the count at exactly
 * those two heights — every other height above is unmoved.
 */
export function computeColumnBlockingRowCount(studSpanIn: number): number {
  /* Row `n`'s far face sits at `SKIN + SPACING*n + WIDTH`, and the top plate
     2x4's near face at `height - SKIN - PLATE`. With `studSpanIn = height -
     2*SKIN`, requiring the former to clear the latter reduces to this. */
  const usableIn = studSpanIn - PLATE_2X4_THICKNESS_IN - PLATE_2X4_WIDTH_IN;
  return Math.max(0, Math.floor(usableIn / COLUMN_BLOCKING_SPACING_IN));
}

/** 2x4 blocking between the vertical corner studs, on both the interior
 * and exterior face, stacked every 16in up the stud span — backing/lateral
 * bracing for the side plywood faces, in addition to (not instead of) the
 * core's own girt rows. Tommy: "blocking...need to be on the interior and
 * exterior face - between the studs going the other way (parallel to the
 * primary perimeter line) and are the same length (but on edge rather than
 * flat) as the 2x4 runners of the top and bottom plates." Runs along X
 * (`orientation: "horizontal"`, `rotationDeg: 0` — per `memberBoxSizeIn`'s
 * own vocabulary, "on edge, spanning X": X=length, Y=thickness, Z=width),
 * matching `buildPlates`' own plate-runner orientation exactly, not the
 * old "on edge, spanning Y" (rotationDeg 90) that ran front-to-back at the
 * panel's 2 X-extremes instead of side-to-side between the studs.
 *
 * Length/position reuse `PLATE_END_CLEARANCE_IN` directly — the exact same
 * constant `buildPlates` uses for its own `plateLengthIn` — so blocking's
 * length is guaranteed to track the plate runners' length ("same length...
 * as the runners") rather than an independently-derived formula that could
 * drift from it. `PLATE_END_CLEARANCE_IN` (1.5) happens to numerically
 * equal `PLATE_2X4_THICKNESS_IN` (1.5) for this core, so this also lands
 * exactly on the studs' own inner faces ("same distance between the studs
 * horizontally") — flagged here so an independent future change to either
 * constant doesn't silently break that framing unnoticed. */

/**
 * ⚠ **Where a blocking row actually goes, once the girts are in the way.**
 *
 * A Column Panel carries TWO independent ladders of cross-members. Girt rows
 * are spread evenly across the stud span (`girtRowCentreZsIn`); blocking rows
 * sit at a fixed 16in pitch off the bottom skin (*"2x4 blocking every 16in,
 * both sides, in addition to girts"*). Nothing coordinated them, so whenever
 * a girt landed within a board's depth of a blocking station the two shared
 * wood. Measured 2026-11-29 over a 24in-144in height sweep at 1/8in steps:
 * **421 of 961 heights — 43.8% — produced at least one overlapping pair**,
 * in six bands. The Tank's `5'4⅜" Gable Peak 25½"` is one of them, which
 * is how it surfaced.
 *
 * ⚠ **THE BLOCKING YIELDS, NEVER THE GIRT**, and that is not arbitrary. A
 * girt row's height is shared with the rest of the building: ring girts run a
 * rail across the whole face, braces take their low point off the girt bar's
 * top (his 2026-10-13 rule), and the gable row is placed against a feature.
 * Move a girt and those all move with it. A blocking row is per-panel
 * restraint on a 16in pitch, and nothing measures off it. Same resolution as
 * the deck girts that move back to clear a brace.
 *
 * The row slides to whichever side of the girt band is nearer its nominal
 * station and still fits between the bottom skin and the top plate. It is
 * **dropped** only when neither side fits, which takes a girt band sitting
 * across the row's whole remaining travel.
 *
 * @param nominalZIn  the row's bottom face at the plain 16in station
 * @param girtBands   each built girt row's full vertical extent, bottom-first
 * @param limits      the clear window this row's bottom face may occupy
 * @returns the row's bottom face, or `null` to drop the row
 */
export function columnBlockingRowZIn(
  nominalZIn: number,
  girtBands: { bottomZIn: number; topZIn: number }[],
  limits: { minZIn: number; maxZIn: number },
): number | null {
  const heightIn = PLATE_2X4_WIDTH_IN; // on edge, so the 3 1/2in face is vertical
  const clashes = (zIn: number) =>
    girtBands.some((b) => zIn < b.topZIn && b.bottomZIn < zIn + heightIn);
  const fits = (zIn: number) =>
    zIn >= limits.minZIn - 1e-9 && zIn <= limits.maxZIn + 1e-9 && !clashes(zIn);
  if (fits(nominalZIn)) return nominalZIn;
  /* Both ways out of every band it touches, nearest first. A row can clash
     with at most one band in practice, but a panel short enough to crowd two
     is not a reason to return a still-overlapping answer. */
  const candidates = girtBands
    .flatMap((b) => [b.topZIn, b.bottomZIn - heightIn])
    .sort((a, b) => Math.abs(a - nominalZIn) - Math.abs(b - nominalZIn));
  for (const zIn of candidates) if (fits(zIn)) return zIn;
  return null;
}

function buildColumnBlocking(
  depthIn: number,
  studSpanIn: number,
  coreWidthIn: number = COLUMN_CORE_WIDTH_IN,
  /**
   * ⚠ **Each FACE's own run, for a mitred panel** — the inner faces of the
   * two end posts at that face's depth.
   *
   * Blocking is *"between the corner studs … matching the plate runners' own
   * length"*, so it answers to the mitre the same way a plate does and for
   * the same reason: it shares the posts' height band, so following the cut
   * out to the mitre face would put it in the post's own wood. The exterior
   * face barely moves (the cut eats 0.62in at 1½in deep) and the interior
   * one moves by nearly the whole pull-back, so the two faces' boards come
   * out different lengths — which is new for this part.
   */
  runByFace?: { exterior: { fromXIn: number; toXIn: number }; interior: { fromXIn: number; toXIn: number } },
  /** ⚠ Every built girt row's full vertical extent, so the blocking can
   *  get out of its way — see `columnBlockingRowZIn`. Omitted means the
   *  panel has no girt row to dodge, NOT that the dodge is optional. */
  girtBands: { bottomZIn: number; topZIn: number }[] = [],
): PanelMember[] {
  const rowCount = computeColumnBlockingRowCount(studSpanIn);
  const members: PanelMember[] = [];
  /* The window a row's own bottom face may sit in: clear of the bottom skin,
     and clear of the top plate's underside. Mirrors
     `computeColumnBlockingRowCount`'s own reasoning about what fits. */
  const limits = {
    minZIn: SKIN_THICKNESS_IN,
    maxZIn: SKIN_THICKNESS_IN + studSpanIn - PLATE_2X4_THICKNESS_IN - PLATE_2X4_WIDTH_IN,
  };
  for (let row = 1; row <= rowCount; row++) {
    const nominalZIn = SKIN_THICKNESS_IN + COLUMN_BLOCKING_SPACING_IN * row;
    const zIn = columnBlockingRowZIn(nominalZIn, girtBands, limits);
    /* Dropped rather than drawn inside a girt — see the helper. */
    if (zIn === null) continue;
    const dodgedIn = zIn - nominalZIn;
    for (const [face, yIn] of [
      ["exterior", 0],
      ["interior", depthIn - PLATE_2X4_THICKNESS_IN],
    ] as const) {
      const run = runByFace?.[face] ?? {
        fromXIn: PLATE_END_CLEARANCE_IN,
        toXIn: coreWidthIn - PLATE_END_CLEARANCE_IN,
      };
      const lengthIn = Math.max(0, run.toXIn - run.fromXIn);
      members.push({
        memberId: `blocking_${row}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
        orientation: "horizontal",
        position: { xIn: run.fromXIn, yIn, zIn, rotationDeg: 0 },
        role: "blocking",
        qty: 1,
        notes:
          `Blocking row ${row} of ${rowCount}, ${face} face — between the corner studs, on edge, matching the ` +
          `plate runners' own length.` +
          (dodgedIn === 0
            ? ""
            : ` ⚠ Slid ${dodgedIn > 0 ? "up" : "down"} ${Math.abs(dodgedIn).toFixed(3)}in off its 16in station to clear the girt row.`),
      });
    }
  }
  return members;
}

/** 3/4in plywood faces on both tall/long sides, full height x panel
 * thickness — the "safety buffer"-style side cladding that makes the core
 * 25.5in wide overall. */
function buildColumnSidePly(
  depthIn: number,
  heightIn: number,
  coreWidthIn: number = COLUMN_CORE_WIDTH_IN,
  /** The panel's mitre, in FULL-PANEL coordinates — this sheet is the panel's
   *  own end face, so it is the one member that is not built in core space. */
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
  totalWidthIn: number = coreWidthIn + 2 * COLUMN_SIDE_PLY_THICKNESS_IN,
): PanelMember[] {
  return (["left", "right"] as const).map((side) => {
    const squareXIn = side === "left" ? 0 : coreWidthIn + COLUMN_SIDE_PLY_THICKNESS_IN;
    const atEnd = side === "left" ? "start" : "end";
    const cut = panelPlanMitreCutsEnd(planMitreIn, atEnd);

    /**
     * ⚠ **THIS SHEET IS THE PANEL'S END FACE, so at a mitred corner it IS
     * the mitre — it turns onto the cut rather than being cut by it.**
     *
     * Everything else in this panel runs along the wall and meets the mitre
     * edge-on. The side ply does not: it is the face two panels press
     * together at a corner, so the 22½° is the plane it lies in. Clipping it
     * square would have left **nothing at all at the interior face** —
     * measured, a 3/4in sheet at x 0 to 0.75 against a cut that starts at
     * 6.42in there.
     *
     * ⚠ **So it is a different CUT SIZE, which is the part a shop notices**:
     * lying on the rake it spans `depth / cos(rake)` across — **16.78in on a
     * 15½in wall at an octagon corner**, not 15½. Its thickness is unchanged,
     * because that is measured perpendicular to its own faces either way.
     *
     * In plan it becomes a parallelogram: at each depth it runs from the cut
     * to `thickness / cos(rake)` inboard of it. Two quads at two depths, which
     * is `trapezoidFarCornersIn` — the same mechanism the dual bevel uses,
     * on the other axis.
     */
    if (!cut) {
      return {
        memberId: `side_ply_${side}`,
        material: "plywood" as const,
        speciesGrade: null,
        plySpec: COLUMN_SIDE_PLY_SPEC,
        nominalSize: null,
        actualDimsIn: { thicknessIn: COLUMN_SIDE_PLY_THICKNESS_IN, widthIn: depthIn, lengthIn: heightIn },
        orientation: "vertical" as const,
        position: { xIn: squareXIn, yIn: 0, zIn: 0, rotationDeg: 0 },
        role: "skin" as const,
        qty: 1,
        notes: `${side} face, full height x panel thickness.`,
      };
    }

    const rakeDeg = panelPlanMitreAngleDeg(planMitreIn, depthIn, atEnd);
    const cosRake = Math.cos((rakeDeg * Math.PI) / 180);
    /* The sheet's own width measured ALONG the face it now lies in. */
    const faceWidthIn = depthIn / cosRake;
    /* A perpendicular thickness becomes this much of an x offset on a raked
       face — the same `1 / cos` the gable's plumb cuts use. */
    const alongXIn = COLUMN_SIDE_PLY_THICKNESS_IN / cosRake;
    const faceAt = (atDepthIn: number) => {
      const span = panelPlanMitreXRangeIn(planMitreIn, totalWidthIn, depthIn, atDepthIn);
      return side === "left"
        ? { fromXIn: span.startIn, toXIn: span.startIn + alongXIn }
        : { fromXIn: span.endIn - alongXIn, toXIn: span.endIn };
    };
    const quadAt = (atDepthIn: number) => {
      const { fromXIn, toXIn } = faceAt(atDepthIn);
      return [
        { xIn: fromXIn, zIn: 0 },
        { xIn: toXIn, zIn: 0 },
        { xIn: toXIn, zIn: heightIn },
        { xIn: fromXIn, zIn: heightIn },
      ] as [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D];
    };
    const near = quadAt(0);
    const far = quadAt(depthIn);
    return {
      memberId: `side_ply_${side}`,
      material: "plywood" as const,
      speciesGrade: null,
      plySpec: COLUMN_SIDE_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: {
        thicknessIn: COLUMN_SIDE_PLY_THICKNESS_IN,
        widthIn: faceWidthIn,
        lengthIn: heightIn,
      },
      orientation: "vertical" as const,
      position: {
        xIn: Math.min(near[0]!.xIn, far[0]!.xIn),
        yIn: depthIn / 2,
        zIn: 0,
        rotationDeg: 0,
        trapezoidCornersIn: near,
        trapezoidFarCornersIn: far,
        trapezoidDepthIn: depthIn,
      },
      role: "skin" as const,
      qty: 1,
      notes:
        `${side} face, full height — this is the panel's MITRED end, so the sheet lies in the ` +
        `${rakeDeg.toFixed(2)}deg face rather than square to the wall. It measures ` +
        `${faceWidthIn.toFixed(2)}in across that face, not the wall's ${depthIn.toFixed(2)}in depth.`,
    };
  });
}

/**
 * Every physical member of a Column Panel: a 24in-wide Standard Panel core
 * (skins, plate 2x4s, 4 corner studs, 2 girt rows, optional nailer) shifted
 * over by `COLUMN_SIDE_PLY_THICKNESS_IN` so it sits between two 3/4in
 * plywood side faces, plus 2x4 blocking every 16in on both edges. Overall
 * width = `COLUMN_TOTAL_WIDTH_IN` (25.5in), independent of the app's
 * user-selected `standardWidthIn` — a Column Panel is always this size.
 */
export function buildColumnPanelMembers(
  depthIn: number,
  heightIn: number,
  includeNailer: boolean,
  /** The project's girt style. Defaults to `LEGACY_GIRT_STYLE`, which is what
   * this app built before girts had styles — never to the project default,
   * so an un-taught call site draws a stale panel rather than a wrong one. */
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
): PanelMember[] {
  return buildColumnStyleMembers(COLUMN_TOTAL_WIDTH_IN, depthIn, heightIn, includeNailer, girtStyle);
}

/**
 * The same construction at a GIVEN overall width — the Corner Panel's builder
 * (see `buildCornerPanelMembers`), and the only reason this is separate from
 * `buildColumnPanelMembers`.
 *
 * **Why a corner panel needs it and a column panel does not.** A Column Panel
 * is always `COLUMN_TOTAL_WIDTH_IN`; nothing in the app ever asks for another
 * one. A **corner** slot is not fixed at all: the tiler clamps it down on a
 * wall too short for it, merges two of them into one, and — since corner
 * absorb — widens a pair to share a wall in the 51in-75.5in band. So a corner
 * slot's real width runs the whole `panelWidthInRange`, and Tommy confirmed
 * (2026-09-25) that the part can be built that way: *"Yes — any width in the
 * 24-48in band."*
 *
 * **The defect this fixes, which was live before it.** `buildCornerPanelMembers`
 * was `buildColumnPanelMembers` re-exported, so a 36in corner slot was framed
 * with 25.5in of members — **10.5in short in Framed 3D, in the OBJ export, and
 * on the per-unique-panel shop fabrication page, which described a 25.5in panel
 * for a 36in part.** A shop sheet describing the wrong width is a part cut
 * wrong.
 *
 * Nothing about the construction is invented here: every member that scales
 * with width already took a width argument (`buildSkins`/`buildPlates`/
 * `buildCornerStuds`/`buildGirtRows` — a Standard Panel has used them at any
 * width from 15.75in to 48in since it existed), the blocking length tracks the
 * plate runners exactly as Tommy specified, and the two 3/4in side plywood
 * faces stay 3/4in. The core is simply `totalWidthIn` less those two faces.
 *
 * ⚠ **Structural estimates deliberately do NOT use this.** A wider section
 * reports a HIGHER built-up bearing capacity (see
 * `computeBuiltUpColumnBearingCapacityLb`, which derives I and r from these
 * members' real positions), and nobody has confirmed that a widened corner's
 * cladding braces the section the same way. Bearing is still taken from the
 * nominal 25.5in build, which is the conservative direction. Recorded in the
 * spec's `## Open Items` — *"Does a WIDER corner panel carry more axial
 * load?"* — rather than quietly improved. (That item was added to the list
 * 2026-09-26; this pointer previously named an Open Items list the question was
 * not actually in.)
 */
export function buildColumnStyleMembers(
  totalWidthIn: number,
  depthIn: number,
  heightIn: number,
  includeNailer: boolean,
  /** The project's girt style. Defaults to `LEGACY_GIRT_STYLE`, which is what
   * this app built before girts had styles — never to the project default,
   * so an un-taught call site draws a stale panel rather than a wrong one. */
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
  /**
   * ⚠ **THE 22½° PLAN MITRE — this panel's ends cut on an angle in PLAN, so
   * two walls meeting at an octagon corner stop sharing wood.**
   *
   * > *"The octagon Gable pieces need to be cut like octagon corners."* —
   * > Tommy, 2026-11-16. The gable row was cut that day; **this is the story
   * > below it, which had the identical defect.**
   *
   * Measured on the 16ft Octagon: every corner rakes **22.50deg**, a 15½in
   * wall pulls its short face back **6.4203in**, and until it does the two
   * walls' panel runs share **99.51 in² of plan area at each of the eight
   * corners** — `t² x tan(22.5deg)`, the two triangles nobody was cutting,
   * over the full height of the wall. Every octagon wall tiles
   * `corner 25.5 | gap 0.5 | standard 28 | safety-oct-corner 25.5` starting
   * at x = 0, so both end panels sit on the corner point.
   *
   * ⚠ **The 2D plan has drawn this trapezoid since 2026-09** —
   * `computeSlotRects` recedes a corner slot's interior edge by
   * `thickness x tan(turn/2)` — and the MEMBERS never followed. The drawing
   * was right and the part was not.
   *
   * ⚠ **Defaults to nothing cut back**, which is byte-identical to every
   * column and corner panel this app has ever built.
   */
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
): PanelMember[] {
  const studSpanIn = heightIn - 2 * SKIN_THICKNESS_IN;
  const coreWidthIn = totalWidthIn - 2 * COLUMN_SIDE_PLY_THICKNESS_IN;
  // A width at or under the two side faces leaves no core to build. Defensive
  // only — no caller can produce it today (the narrowest corner slot the tiler
  // emits is a clamped corner on a wall the run-stop refusal already rejects
  // below 24in) — and it returns the faces that DO fit rather than lumber of
  // negative length, which would reach the cut list as a real part.
  if (coreWidthIn <= 0) return buildColumnSidePly(depthIn, heightIn, Math.max(0, coreWidthIn));

  /**
   * ⚠ **The mitre in CORE coordinates.** The core is built at `coreWidthIn`
   * and then shifted right by one side-ply thickness, so a pull-back measured
   * from the finished panel's end is that much smaller measured from the
   * core's. Both faces of a cut end move by the same amount, which is what
   * keeps the cut a straight line through the depth.
   *
   * ⚠ **Per END, via `panelPlanMitreCutsEnd`.** Subtracting blindly would
   * turn an uncut end's honest `0` into `-0.75`, and `hasPanelPlanMitre` would
   * then call a square panel mitred and rebuild parts that must stay
   * byte-identical.
   */
  /**
   * ⚠ **How much x the side ply eats at each end — and on a MITRED end that
   * is NOT its 3/4in thickness.**
   *
   * Lying square to the wall a 3/4in sheet occupies 3/4in of x. Lying in a
   * 22½° face it occupies `3/4 / cos(22½°)` = **0.812in**, because x is no
   * longer perpendicular to it. Getting this wrong by that 0.062in is not
   * cosmetic: it put the end post, both full-depth skins and every exterior
   * blocking board INTO the side ply, which the overlap audit reported and
   * the picture hid.
   */
  const sidePlyAlongXIn = (atEnd: "start" | "end") => {
    if (!panelPlanMitreCutsEnd(planMitreIn, atEnd)) return COLUMN_SIDE_PLY_THICKNESS_IN;
    const rakeDeg = panelPlanMitreAngleDeg(planMitreIn, depthIn, atEnd);
    return COLUMN_SIDE_PLY_THICKNESS_IN / Math.cos((rakeDeg * Math.PI) / 180);
  };
  const alongStartIn = sidePlyAlongXIn("start");
  const alongEndIn = sidePlyAlongXIn("end");

  /**
   * ⚠ **The window everything INSIDE the side ply has to live in**, in the
   * finished panel's own coordinates: the mitre pushed inboard by whatever
   * the sheet at that end occupies. Not the mitre line itself — the sheet is
   * already standing on that.
   */
  const insetMitre: PanelPlanMitre = {
    startExtIn: planMitreIn.startExtIn + alongStartIn,
    startIntIn: planMitreIn.startIntIn + alongStartIn,
    endExtIn: planMitreIn.endExtIn + alongEndIn,
    endIntIn: planMitreIn.endIntIn + alongEndIn,
  };

  /**
   * ⚠ **The same window in CORE coordinates.** The core is built at
   * `coreWidthIn` and shifted right by one side-ply thickness, so every
   * pull-back measured from the finished panel's end is that much smaller
   * measured from the core's. Subtracting the same constant from all four
   * keeps the cut a straight line through the depth, and on a square panel it
   * returns exactly zero — which is what keeps those byte-identical.
   */
  const coreMitre: PanelPlanMitre = {
    startExtIn: insetMitre.startExtIn - COLUMN_SIDE_PLY_THICKNESS_IN,
    startIntIn: insetMitre.startIntIn - COLUMN_SIDE_PLY_THICKNESS_IN,
    endExtIn: insetMitre.endExtIn - COLUMN_SIDE_PLY_THICKNESS_IN,
    endIntIn: insetMitre.endIntIn - COLUMN_SIDE_PLY_THICKNESS_IN,
  };

  /* Each wythe's own posts, and therefore where the boards that run between
     them end. One expression for both, so the plates, the blocking and the
     posts cannot disagree about where a post stands. */
  const extPosts = mitredPostsForBand(coreMitre, coreWidthIn, depthIn, 0, PLATE_2X4_WIDTH_IN, PLATE_2X4_THICKNESS_IN);
  const intPosts = mitredPostsForBand(
    coreMitre,
    coreWidthIn,
    depthIn,
    depthIn - PLATE_2X4_WIDTH_IN,
    depthIn,
    PLATE_2X4_THICKNESS_IN,
  );
  /* ⚠ Blocking runs BETWEEN THE CORNER STUDS — its own note says so — so it
     takes its wythe's POST run and not merely a window clear of the cut. The
     first version read blocking's own shallower 1½in band, which let it start
     0.70in inside the exterior post it is supposed to butt. */
  /* A girt bar and a ring rail run the FULL depth, so the only x at which
     they clear the cut is the one the deepest face allows. */
  const girtSpanIn = panelPlanMitreClearXRangeIn(coreMitre, coreWidthIn, depthIn, 0, depthIn);
  /**
   * ⚠ **A MITRED CORNER PANEL TOO NARROW FOR THE ROW GIVES UP THE ROW, NOT
   * THE MITRE — the same answer the gable row already gives, and found in the
   * BROWSER rather than by any test.**
   *
   * The app's corner panel is **15½ in** wide (`cornerPanelWidthIn`), so its
   * core is 14in and a 22½° cut on a 15½ in wall takes 6.482in of that. A girt
   * row puts a bar 1½ in inside each end of its window and each bar is 3½ in
   * across, so it needs 10in and the window leaves **7.456in** — and the two
   * bars then **overlapped EACH OTHER by 2.482in**, on every row, on all
   * sixteen corner panels of an octagon. Measured in the Review Log, which
   * named it `girt_1_bar_left x girt_1_bar_right`.
   *
   * ⚠ **Every unit test missed it because they all built a 25½ in panel** —
   * `COLUMN_TOTAL_WIDTH_IN`, which is the COLUMN's width and the one width the
   * app never gives a corner panel. A 25½ in core has room and shows nothing.
   *
   * What a girt braces is the clear span between the panel's two end posts,
   * and on a mitred corner panel that span is **4½ in** against the 3ft his own
   * spacing rule is written around. So the row goes rather than the cut, as it
   * does on a narrow gable tile, and the Review Log names the panels.
   *
   * ⚠ **No verticals are passed, deliberately.** The gable hands this
   * predicate its centre nailer because a gable's nailer CANNOT move — a centre
   * vertical stacks on the wall stud below it. A corner panel's optional nailer
   * can and does (`nailerSlideClearOfGirtRowIn`), so asking about it here would
   * drop a row that only needed the nailer to step aside.
   */
  /**
   * ⚠ **And the nailer's own room is part of the SAME question, so that it is
   * never dropped without anyone being told.**
   *
   * There is a narrow band — a girt window between 10in and 13½ in — where two
   * bars fit but the 3½ in nailer has nowhere left to butt. Left to themselves
   * the two rules above would keep the row and quietly lose the nailer, which
   * is the failure mode this whole fix exists to stop.
   *
   * In that band the ROW goes instead, and the measurement says why: the clear
   * span between the two bars there is **0 to 3½ in**, so the blocking or web
   * bridging them is a token piece bracing nothing, while the nailer is a real
   * 1½ in face the plasterer finishes against. The dropped row is reported in
   * the Review Log; a dropped nailer would not be.
   */
  const nailerSlideIfKeptIn = includeNailer
    ? nailerSlideClearOfGirtRowIn(girtStyle, coreWidthIn, girtSpanIn.startIn, girtSpanIn.endIn)
    : 0;
  const girtRowFitsIn =
    gableGirtRowFitsMitredSpan(coreWidthIn, girtSpanIn.startIn, girtSpanIn.endIn, []) &&
    nailerSlideIfKeptIn !== null;

  const core: PanelMember[] = [
    ...buildSkins(coreWidthIn, depthIn, heightIn),
    /* ⚠ Two calls, because the two wythes' plates are no longer the same
       board — see `buildPlates`' own run parameters. `buildPlates` emits both
       wythes, so each call's other wythe is discarded by id. */
    ...buildPlates(coreWidthIn, depthIn, heightIn, extPosts.runFromXIn, extPosts.runToXIn).filter((m) =>
      m.memberId.endsWith("_ext"),
    ),
    ...buildPlates(coreWidthIn, depthIn, heightIn, intPosts.runFromXIn, intPosts.runToXIn).filter((m) =>
      m.memberId.endsWith("_int"),
    ),
    /* ⚠ The post positions, not the mitre — see `buildCornerStuds`' own note
       on the import cycle that closed. */
    ...buildCornerStuds(coreWidthIn, depthIn, heightIn, [extPosts, intPosts]),
    ...(girtRowFitsIn
      ? buildGirtRows(
          COLUMN_GIRT_ROW_COUNT,
          coreWidthIn,
          depthIn,
          studSpanIn,
          undefined,
          girtStyle,
          girtSpanIn.startIn,
          girtSpanIn.endIn,
        )
      : []),
  ];
  if (includeNailer) {
    /* ⚠ The nailer SLIDES clear of the girt bars the mitre drove inboard — see
       `nailerSlideClearOfGirtRowIn`. Zero on every square panel, and `null`
       when the bay cannot hold a nailer at all, which no panel the app lays
       out reaches. */
    /* ⚠ Only a row that was actually BUILT can push the nailer. Asking when
       the row was dropped would have taken the nailer out too — the window it
       measures against is the one that could not hold the row in the first
       place — and that is exactly what it silently did until the browser
       showed a 15½ in corner panel one member short. */
    const nailerSlideIn = girtRowFitsIn ? (nailerSlideIfKeptIn ?? 0) : 0;
    core.push(
      buildNailer(
        coreWidthIn,
        heightIn,
        nailerSlideIn,
        nailerSlideIn === 0
          ? undefined
          : "held against the inboard face of the girt bar the plan mitre drove inboard, so it needs no measurement",
      ),
    );
  }

  /* ⚠ Cut AFTER the shift, not before: the ring and the verticals it is cut
     around both move by the side ply's thickness, and the pass reads real
     positions. See `cutRingGirtsAroundVerticals`. */
  const inside = cutRingGirtsAroundVerticals(
    [
      ...shiftMembersX(core, COLUMN_SIDE_PLY_THICKNESS_IN),
      ...shiftMembersX(
        buildColumnBlocking(
          depthIn,
          studSpanIn,
          coreWidthIn,
          {
            exterior: { fromXIn: extPosts.runFromXIn, toXIn: extPosts.runToXIn },
            interior: { fromXIn: intPosts.runFromXIn, toXIn: intPosts.runToXIn },
          },
          /* ⚠ Only the rows that were actually BUILT. Asking for the bands
             of a girt row this panel dropped would push the blocking off its
             16in station to dodge a member that is not there — the same
             trap `nailerSlideIfKeptIn` records two screens up. */
          girtRowFitsIn
            ? girtRowCentreZsIn(COLUMN_GIRT_ROW_COUNT, studSpanIn).map((centreZIn) => ({
                bottomZIn: centreZIn - PLATE_2X4_THICKNESS_IN / 2,
                topZIn: centreZIn + girtRowTopAboveCentreIn(girtStyle),
              }))
            : [],
        ),
        COLUMN_SIDE_PLY_THICKNESS_IN,
      ),
    ],
    depthIn,
  );
  /**
   * ⚠ **The cut pass runs on everything INSIDE the side ply, against the
   * INSET window — and the side ply is added afterwards.**
   *
   * Two reasons it is split that way. The sheet is already standing in the
   * cut, so passing it through a function whose job is to cut things back to
   * the cut would clip it to nothing. And everything else has to stop at that
   * sheet's inner face rather than at the mitre line, or it ends up inside
   * the sheet — which is exactly what the two full-depth plywood skins did,
   * since they are the only members here that genuinely run the whole width.
   */
  return [
    ...mitrePanelMembersInPlan(inside, totalWidthIn, depthIn, insetMitre).members,
    ...buildColumnSidePly(depthIn, heightIn, coreWidthIn, planMitreIn, totalWidthIn),
  ];
}

/**
 * Wraps `buildColumnPanelMembers` in the full shared component schema —
 * see `buildStandardPanelSchema`'s doc comment for the same rationale.
 */
export function buildColumnPanelSchema(
  depthIn: number,
  heightIn: number,
  includeNailer: boolean,
  /** The project's girt style. Defaults to `LEGACY_GIRT_STYLE`, which is what
   * this app built before girts had styles — never to the project default,
   * so an un-taught call site draws a stale panel rather than a wrong one. */
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
): PanelComponentSchema {
  return {
    schemaVersion: "0.1",
    componentType: "panel",
    id: "column_panel",
    displayName: "Column Panel",
    status: "draft",
    derivedFrom: "standard_panel",
    overallDimensions: { heightIn, widthIn: COLUMN_TOTAL_WIDTH_IN, depthIn },
    members: buildColumnPanelMembers(depthIn, heightIn, includeNailer, girtStyle),
    fasteners: [],
    notes: [
      {
        type: "deviation",
        text: "Blocking row count/spacing (every 16in o.c.) is an interpretation of Tommy's spec, not independently confirmed against a shop drawing.",
      },
    ],
    disclaimer: "Reference only — not engineered, not for construction.",
  };
}
