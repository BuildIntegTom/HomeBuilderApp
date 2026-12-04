import { PLATE_2X4_WIDTH_IN } from "./panelMemberHelpers";
import { FLOOR_ROOF_MIN_PANEL_WIDTH_IN } from "./floorRoofPanelMembers";
import { deckSafetyGapWidthForRunIn, planDeckSafetyGaps } from "./deckSafetyGaps";
import {
  FLOOR_ROOF_EDGE_PANEL_WIDTH_IN,
  JOIST_2X6_THICKNESS_IN,
  FLOOR_ROOF_PANEL_WIDTH_IN,
  FLOOR_ROOF_RUN_CLOSER_WIDTH_IN,
  firstPlywoodSheetWidthIn,
  lastTrueSheetSeamIn,
  planFloorRoofPanelWidthsIn,
} from "./floorRoofPanelMembers";

/** What a panel is doing in the run, which is what makes two panels of the
 * same width still worth telling apart on a sheet.
 *
 * ⚠ **`"safety-gap"` is NOT a panel** — his 2026-11-26 ask, *"safety gaps in
 * the floor and the roof ... would be awesome as well"*. It is a plywood
 * spacer that holds a place in the run, so it is excluded from the minimum
 * width check, from `narrowestWidthIn`, and from member building. See
 * `deckSafetyGaps.ts`. */
export type FloorRoofPanelRole = "edge" | "field" | "closer" | "remainder" | "safety-gap";

export interface FloorRoofPanelInstance {
  /** `F1`/`R1`, numbered along the run.
   *
   * Confirmed by Tommy 2026-10-23: *"F1 R1 etc naming stragy is great, I like
   * it."* Wall panels carry a compass direction because a wall has one; a
   * floor panel does not, so this is the simplest series that still reads as
   * a floor panel. */
  name: string;
  widthIn: number;
  /** Distance from the run's start to this panel's near edge. */
  atIn: number;
  role: FloorRoofPanelRole;
  /**
   * ⚠ On a `"safety-gap"` instance only: which neighbour gave up the width.
   * The boundary between a gap and its donor is **not** a module station — see
   * `DeckSafetyGapPlacement`, which explains what goes wrong when a consumer
   * treats it as one.
   */
  gapDonorSide?: "before" | "after";
}

/**
 * ⚠ **This plans the RUN, and nothing else builds a panel from it.**
 *
 * It used to return `groups`, each with its own `members` built straight from
 * `buildFloorRoofPanelSchema` — and that was one of the two disagreeing floor
 * and roof plans `computeDeckPanelTakeoff` exists to replace. A group here
 * knew nothing about the column girts under a ridge post or a roof panel's
 * bearing seat, so the sheet printed from it described a different panel from
 * the one the 3D view drew.
 *
 * Grouping identical panels and building their members is now the takeoff's
 * single job. What stays here is what only the RUN knows: how wide each panel
 * is, what each one is doing in the row, what it is called, how the sheathing
 * above lands on the seams, and which panels came out too narrow to build.
 */
export interface FloorRoofPanelRunPlan {
  instances: FloorRoofPanelInstance[];
  /** How wide to trim the first sheet so every sheet after it lands on a
   * seam. Null when no seam falls within one sheet. */
  firstSheetWidthIn: number | null;
  /** How many 8ft sheets the run takes, first trimmed sheet included. */
  sheetCount: number;
  /** How far down the run the sheets keep landing on a panel seam. Past it
   * the installer cuts, the same as they cut the first sheet — see
   * `lastTrueSheetSeamIn`. */
  lastTrueSheetSeamIn: number | null;
  narrowestWidthIn: number;
  /** Every planned panel narrower than its own members — see
   * `floorRoofPanelMinimumWidthIn`. Empty on a run that works. */
  impossiblePanels: FloorRoofPanelInstance[];
  /** ⚠ Set when `impossiblePanels` is non-empty. The run is still returned
   * in full rather than refused, because a 20ft floor is an ordinary thing to
   * want and the fix is a decision about panel widths, not an error. */
  impossibleWarning: string | null;
  /** Non-null when the run cannot be panelised at all, in words rather than
   * a silent empty list. */
  refusal: string | null;
}

/**
 * The narrowest panel that can physically be built, by kind.
 *
 * ⚠ **Measured, not decided.** Nobody has given floor or roof panels a
 * minimum width the way walls have `fabricationMinPanelWidthIn` (24in, his).
 * So this is the width below which the builder's own members stop fitting:
 *
 * - A panel's two joists are 1.5in of width each, so **3in** is the floor for
 *   any panel at all. At 2.25in the left and right joists measurably OVERLAP
 *   (x 0–1.5 against x 0.75–2.25) and members overflow the panel box by
 *   1.25in.
 * - A structural girt adds two 2x4s laid side by side across the width, 3.5in
 *   each, so a panel carrying one needs **7in**. At exactly 7in they fit edge
 *   to edge with nothing to spare.
 *
 * This is a hard geometric limit, not a judgement about what is sensible to
 * fabricate — an 8in panel fits together and may still be a silly thing to
 * build. That call is his.
 */
export function floorRoofPanelMinimumWidthIn(hasStructuralGirt: boolean): number {
  return hasStructuralGirt ? 2 * PLATE_2X4_WIDTH_IN : 2 * JOIST_2X6_THICKNESS_IN;
}

/**
 * ⚠ **IT HAS TO BE TOLD THE MODULE, NOT ASSUME 24in.** This compares a
 * panel's width to the field module to name it, so with the module hardcoded
 * a dial set to anything but 48 would make EVERY field panel come back as a
 * "remainder" — a run of correctly-sized panels, every one of them labelled
 * as the odd one out, on the shop sheets and in the takeoff.
 */
function roleOf(
  widthIn: number,
  index: number,
  count: number,
  fieldPanelWidthIn: number,
  /** ⚠ A run that starts a wall thickness inside the building has NO edge
   *  panel at that end, and calling its first field panel an "edge" would put
   *  the wrong word on a shop sheet. See `planFloorRoofPanelRun`. */
  hasLeadEdge = true,
  hasTrailEdge = true,
): FloorRoofPanelRole {
  if ((index === 0 && hasLeadEdge) || (index === count - 1 && hasTrailEdge)) return "edge";
  if (Math.abs(widthIn - fieldPanelWidthIn) < 1e-9) return "field";
  if (Math.abs(widthIn - FLOOR_ROOF_RUN_CLOSER_WIDTH_IN) < 1e-9) return "closer";
  return "remainder";
}

export interface FloorRoofPanelRunOptions {
  kind: "floor" | "roof";
  /**
   * ⚠⚠ **WHICH END OF THE RUN THE FIRST SAFETY GAP GOES BESIDE** — his
   * 2026-11-26 *"safety gaps in the floor and the roof ... would be awesome as
   * well"*, answered *"Yes, floor and roof both."*
   *
   * Omitted means no gaps, so **every call written before 2026-12-04 plans the
   * run it always planned, byte for byte.** The caller computes the end with
   * `gapEndFarthestFrom` against the site's least-accessible corner, so a deck
   * and the walls over it answer from the same marker.
   */
  safetyGapEnd?: "start" | "end";
  /** Along the building — how far the row of panels repeats. */
  runLengthIn: number;
  /** What one panel has to reach, which is the panel's own length. */
  spanIn: number;
  /**
   * The wall's thickness, which is ALSO how wide the two edge panels are:
   * *"The edge panels for floors and roofs still have to be 15.5" because
   * thata the wall thickness."* — Tommy, 2026-10-23.
   *
   * ⚠ So a building with a deeper wall gets wider edge panels, here as well
   * as in the 3D view. This used to pass the catalog's 15.5in DEFAULT to
   * `planFloorRoofPanelWidthsIn` while the view passed the real depth, which
   * is how a shop sheet could describe a different set of widths from the
   * panels on screen on any building not 15.5in thick.
   */
  depthIn?: number;
  /**
   * ⚠ **The field module — HALF the project's standard wall width** (Tommy,
   * 2026-11-19, snapping that dial to 48/39/36/32/24). It is what keeps his
   * 2026-10-23 rule true at every setting: a deck seam lands under either a
   * wall panel's edge or its centre nailer. Left out, 24in, which is the
   * answer at the 48in default and keeps every existing call unchanged.
   */
  fieldPanelWidthIn?: number;
  /** Roof only. Without it the panels carry no caps, because a cap's
   * geometry is the pitch. */
  pitchIn12?: number;
  /** Floor only, and passed straight through: which span ends have a wall
   * above. */
  structuralGirtEnds?: ("start" | "end")[];
  /**
   * ⚠ **Widths the CALLER has already planned, for a run whose joints are
   * not free.**
   *
   * A deck over a mitred building has to land a joint on every corner, or a
   * panel straddles one and its end becomes five-sided — see
   * `planDeckRunWidths` and `deckRunSplitPointsIn` in the geometry package,
   * which plan that run. The widths come in here so that **names, roles, the
   * 8ft sheathing module, the minimum-width check and its warning all stay in
   * one place** rather than being reimplemented next to the clipper.
   *
   * ⚠ **Left out, nothing changes**: the run is planned by
   * `planFloorRoofPanelWidthsIn` exactly as before, which is what every BOX
   * building still gets, down to the width.
   *
   * ⚠ **The 8ft plywood module is a casualty on a mitred run, and that is
   * accepted rather than overlooked.** A corner at 56 1/4in is not on the
   * 24in module, so forcing a joint there moves the seams. The alternative is
   * a panel with a kinked end, which the shop cannot make. The gable row
   * above makes the same trade against the wall joints below it.
   */
  forcedWidthsIn?: readonly number[];
  /**
   * ⚠⚠ **HOW FAR INSIDE THE BUILDING THIS RUN BEGINS — his ONE GRID rule,
   * 2026-12-02.**
   *
   * > *"I want the center line between joists/seam of panels of the floor to
   * > be vertically lined up with the studs/seam of wall panels ... And for
   * > those to be lined up with the [seam] between two joists/ roof
   * > panels."* — Tommy
   *
   * A FLOOR run is the whole building, so it begins at 0 and its first panel
   * is the wall's own thickness, sitting directly under the wall. A ROOF run
   * stops at the gable walls' inside faces, so it already begins one wall
   * thickness along — and it was then starting its OWN edge panel from there,
   * which put the whole roof a wall thickness out of phase with the floor
   * under it. Measured on the Tiny House: the roof shared exactly TWO
   * stations with the floor and both were corners.
   *
   * The leading edge panel is therefore `depthIn - runStartInsetIn`, which is
   * the distance from where this run starts to the building's first grid
   * station — 15.5in for a floor (inset 0) and **nothing at all** for a roof
   * inset by the wall. The run's field then lands on the floor's own seams by
   * construction rather than by luck.
   *
   * ⚠ Left out, 0, which is the floor's answer and keeps every existing call
   * byte-identical.
   */
  runStartInsetIn?: number;
  /** The same at the far end. Defaults to `runStartInsetIn`, because every
   *  inset this app applies today is symmetric. */
  runEndInsetIn?: number;
  /**
   * ⚠⚠ **WHICH END OF THE BUILDING THE LEFTOVER PANEL GOES AT — the
   * second half of his one grid, and it was missing.**
   *
   * `gridOriginEndFor` states the rule this run has to obey: *"if both runs
   * start at the same point and put their leftover at the same end, every
   * wall joint is a deck seam."* `runStartInsetIn` above answered the first
   * clause for the roof. **Nothing answered the second**, and a roof plane's
   * run direction comes from that plane's own winding rather than from the
   * building's grid — so on a plain shed the floor laid its 24in module
   * UPWARD from x=0 and the roof laid the identical module DOWNWARD from the
   * far gable wall. Both obeyed the inset; their leftovers landed at
   * opposite ends of the building, and every interior seam came out
   * `runLength mod field` apart.
   *
   * Measured on the Tiny House before this existed: the floor's seams were
   * 15.5 + 24k and the roof's were 32.5 + 24k — **17in apart, every one of
   * them**, with the only two shared stations being the run's own two ends.
   * That is the same number the roof's own `runStartInsetIn` comment claims
   * to have fixed, which is worth knowing: the inset fix was necessary and
   * it was not sufficient.
   *
   * Pass `true` when the run is laid AGAINST the building's grid direction
   * (its start is the higher coordinate along its axis), and the leftover
   * moves to the run's start, which is the building's far end — the same
   * end the floor's leftover is at. Left out, `false`, which is the floor's
   * answer and keeps every existing call byte-identical.
   *
   * ⚠ **Ignored on a mitred run.** `forcedWidthsIn` is computed against
   * corner stations in this run's OWN coordinate, so reversing it would put
   * every joint somewhere there is no corner.
   */
  leftoverAtRunStart?: boolean;
}

/**
 * Every floor (or roof) panel one building needs, grouped so that one shop
 * sheet covers every exact copy — the same bargain the wall panels own
 * fabrication groups make.
 *
 * ⚠ **The panels fill the run exactly and no girt runs along its edges —
 * SETTLED, where this used to be an open flag.** The flag read: the edge
 * panel is 13.25in *"precisely so that the panel plus its 2.25in structural
 * girt comes to the 15.5in wall depth"*, and nothing allocated run for a girt
 * under a wall PARALLEL to the panels. Both halves are now answered and the
 * answer is no girt:
 *
 * - The edge panel is `FLOOR_ROOF_EDGE_PANEL_WIDTH_IN` = **15.5in, the full
 *   wall depth**, not 13.25 — *"The edge panels for floors and roofs still
 *   have to be 15.5" because thata the wall thickness."* The subtraction that
 *   made room for an edge girt was removed with the girt.
 * - *"The walls that sit overtop one span of a panel do not need more than
 *   the one structural girt at the end."* A parallel wall lands square on
 *   that 15.5in edge panel, whose two joists run its whole length directly
 *   under both toe-up boards, so its load is already on framing end to end.
 *
 * ⚠ What a wall CROSSING the panels needs is a different part and it exists:
 * a pair of girts at the bearing end, one under each toe-up board — see
 * `wallBearingGirtStationsIn` (B23). That pair lives inside the panel's own
 * length and still costs the run nothing.
 */
export function planFloorRoofPanelRun(options: FloorRoofPanelRunOptions): FloorRoofPanelRunPlan {
  const edgeWidthIn = options.depthIn ?? FLOOR_ROOF_EDGE_PANEL_WIDTH_IN;
  const fieldWidthIn = options.fieldPanelWidthIn ?? FLOOR_ROOF_PANEL_WIDTH_IN;
  const empty = {
    instances: [],
    firstSheetWidthIn: null,
    sheetCount: 0,
    lastTrueSheetSeamIn: null,
    narrowestWidthIn: 0,
    impossiblePanels: [],
    impossibleWarning: null,
  };

  if (!(options.runLengthIn > 0) || !(options.spanIn > 0)) {
    return { ...empty, refusal: "This building has no run or span to lay panels across yet." };
  }

  /* ⚠ **THE LEADING PANEL IS THE DISTANCE TO THE BUILDING'S FIRST GRID
     STATION, not the wall's thickness** — see `runStartInsetIn`. A floor
     (inset 0) gets the full 15.5in edge panel it always had; a roof already
     inset by the gable wall gets none, and its field therefore lands on the
     floor's own seams. */
  const startInsetIn = options.runStartInsetIn ?? 0;
  const endInsetIn = options.runEndInsetIn ?? startInsetIn;
  const leadEdgeIn = Math.max(0, edgeWidthIn - startInsetIn);
  const trailEdgeIn = Math.max(0, edgeWidthIn - endInsetIn);
  const plannedWidths =
    options.forcedWidthsIn ?? planFloorRoofPanelWidthsIn(options.runLengthIn, leadEdgeIn, fieldWidthIn, trailEdgeIn);
  /* ⚠ See `leftoverAtRunStart`. The reversal is of the WIDTH LIST only —
     the run's origin, direction and total length are untouched, so this moves
     which panel is the odd one and nothing else. */
  const reverseWidths = options.leftoverAtRunStart === true && options.forcedWidthsIn === undefined;
  const widths = plannedWidths === null ? null : reverseWidths ? [...plannedWidths].reverse() : plannedWidths;
  if (widths === null || widths.length === 0) {
    const endsIn = leadEdgeIn + trailEdgeIn;
    return {
      ...empty,
      refusal:
        endsIn > 0
          ? `A ${(options.runLengthIn / 12).toFixed(1)}ft run is shorter than the ` +
            `edge panels it has to start and end with (${endsIn.toFixed(2)}in), so it cannot be ` +
            "panelised at all."
          : `A ${(options.runLengthIn / 12).toFixed(1)}ft run is too short to be panelised at all.`,
    };
  }
  /* ⚠ A mitred run (`forcedWidthsIn`) plans its own ends with `depthIn` and
     has always labelled them "edge" — left exactly as it was, because
     nothing about this change reaches it. */
  /* ⚠ Swapped with the list when the list is reversed, or a reversed run
     would label its far edge panel as its leading one. */
  const hasLeadEdge = options.forcedWidthsIn !== undefined || (reverseWidths ? trailEdgeIn : leadEdgeIn) > 0;
  const hasTrailEdge = options.forcedWidthsIn !== undefined || (reverseWidths ? leadEdgeIn : trailEdgeIn) > 0;

  /* ⚠ **The gaps go in LAST, on the finished width list**, so they are placed
     against the joints the run really has — the reversal, the mitred
     `forcedWidthsIn` and the redistributed tail have all already happened. Each
     is absorbed from a neighbour, so the run's total does not move and no seam
     after it leaves the module. See `planDeckSafetyGaps`. */
  const gapPlan =
    options.safetyGapEnd === undefined
      ? null
      : planDeckSafetyGaps({
          widthsIn: widths,
          gapEnd: options.safetyGapEnd,
          gapWidthIn: deckSafetyGapWidthForRunIn(options.runLengthIn),
          minPanelWidthIn: FLOOR_ROOF_MIN_PANEL_WIDTH_IN,
        });
  const finalWidths = gapPlan === null ? widths : gapPlan.widthsIn;
  const gapAt = new Set(gapPlan?.gapIndexes ?? []);
  const gapSideAt = new Map((gapPlan?.gaps ?? []).map((g) => [g.index, g.donorSide] as const));

  const prefix = options.kind === "floor" ? "F" : "R";
  const instances: FloorRoofPanelInstance[] = [];
  let atIn = 0;
  finalWidths.forEach((widthIn, index) => {
    instances.push({
      name: `${prefix}${index + 1}`,
      widthIn,
      atIn,
      role: gapAt.has(index)
        ? "safety-gap"
        : roleOf(widthIn, index, finalWidths.length, fieldWidthIn, hasLeadEdge, hasTrailEdge),
      ...(gapAt.has(index) ? { gapDonorSide: gapSideAt.get(index) } : {}),
    });
    atIn += widthIn;
  });

  /* ⚠ **The sheathing sees the gap**, because the plywood above really does
     cross it: a sheet seam has to land on a panel edge, and a gap's two edges
     are panel edges 3/4in apart. Feeding it the pre-gap widths would describe
     a deck nobody is building. */
  const firstSheetWidthIn = firstPlywoodSheetWidthIn(finalWidths);
  /* ⚠ A gap is not a panel, so it cannot be the narrowest one, and it is
     never "impossible" for being under a panel's minimum. Both of these read
     the instances rather than the widths for exactly that reason. */
  const realPanels = instances.filter((i) => i.role !== "safety-gap");
  const narrowestWidthIn = realPanels.length > 0 ? Math.min(...realPanels.map((i) => i.widthIn)) : 0;
  const hasGirt = options.kind === "floor" && (options.structuralGirtEnds ?? ["start", "end"]).length > 0;
  const minimumIn = floorRoofPanelMinimumWidthIn(hasGirt);
  const impossiblePanels = realPanels.filter((i) => i.widthIn < minimumIn - 1e-9);

  return {
    instances,
    firstSheetWidthIn,
    lastTrueSheetSeamIn: lastTrueSheetSeamIn(finalWidths),
    sheetCount:
      firstSheetWidthIn === null
        ? Math.ceil(options.runLengthIn / 96)
        : 1 + Math.ceil((options.runLengthIn - firstSheetWidthIn) / 96),
    narrowestWidthIn,
    impossiblePanels,
    impossibleWarning:
      impossiblePanels.length === 0
        ? null
        : `${impossiblePanels.map((i) => `${i.name} (${i.widthIn}in)`).join(", ")} ` +
          `${impossiblePanels.length === 1 ? "is" : "are"} narrower than ${minimumIn}in, which is what ` +
          (hasGirt
            ? "the structural girt's two side-by-side 2x4s alone measure"
            : "the panel's own two joists alone measure") +
          `. Below that the members overlap and spill outside the panel. A ` +
          `${(options.runLengthIn / 12).toFixed(1)}ft run leaves this much over after its full panels, so ` +
          "either the run changes or a panel width does — and no minimum width has been set for " +
          "floor and roof panels yet, so nothing here decides that for you.",
    refusal: null,
  };
}
