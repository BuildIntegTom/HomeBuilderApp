import type { PanelSlot, PanelSlotType } from "./types";

/**
 * ⚠⚠ **A SHEAR SEGMENT IS A RUN OF TIED PANELS, NOT ONE PANEL — his
 * 2026-12-10 call, and it corrects an attribution of mine.**
 *
 * > *"column panels are way stronger cause the studs are closer together and
 * > since they have grks in the with their neighbors it should be a locked
 * > together wall ... I feel like 15.5 in by 15.5 in column panels / corner
 * > panels are fine"* — Tommy
 *
 * ⚠⚠ **WHERE THE 2.5:1 / 3.0:1 LIMIT ACTUALLY CAME FROM, because I filed it
 * wrong.** I recorded it in `holdDownPreSpec.ts` three times as *"Larry's own
 * limit"*. It is not. It appears once, in
 * `docs/K_Panel_Design_Conversation_Record-2026-12-04.txt:71`, under an `A:`
 * — and that document's own header says the `Q:` lines are *"the questions
 * asked (in the engineer's words)"* while the `A:` lines are the answers of
 * the assistant Larry was driving. The verb is **"Proposed"**, and the
 * sentence sits inside the UNBRACED-diagonal paragraph, immediately after
 * *"buckling governs at every height"*. So it reads as a screen on the K
 * figure's own diagonal, which is exactly what Tommy guessed.
 *
 * ⚠⚠ **AND THE PANELS IT WAS FLAGGING CARRY NO DIAGONAL AT ALL.**
 * `bracedPlacement` braces `"standard"|"braced"` slots only; a `corner` or
 * `column` slot is never brace-eligible. The app was screening panels with no
 * diagonal in them against a limit derived from diagonal buckling.
 *
 * ⚠ **This is the question Larry raised himself and nobody answered.** From
 * his 2026-11-23 document: *"whether you'll design on a per-panel basis (one
 * 1.2 m module as the shear element) or on a wall-segment basis (multiple
 * panels acting together via splines). This determines whether chord forces
 * and hold-downs occur at every panel or only at the ends of each segment."*
 * And: *"plan on a hold-down at each chord of a K panel, **or at the ends of
 * each braced wall segment if the panels are tied together**."* Grepping the
 * December record for `segment`, `spline`, `tied together` and `shear
 * element` returns **nothing** — it was raised and never returned to.
 *
 * ⚠ **The tie is real, specified and `confirmed`.** `scheduleCapacity`'s
 * *Panel to panel* rows are 5/16 GRK RSS 4in at 16in o.c. exterior and 24in
 * interior, 236 lbf each (ESR-2442 Table 3, tested), 378 lbf at CD 1.6 —
 * **283 plf + 189 plf**, about **4,500 lb down a 9ft vertical joint** against
 * the 3,610 lb that governed Larry's whole 40ft end wall.
 *
 * ⚠⚠ **WHAT THIS DOES NOT DO, and it is the half worth reading.** Segmenting
 * is not a blanket exemption. **A narrow pier between two windows is still a
 * narrow segment**, and that is precisely the case an aspect limit exists
 * for — a 15.5in column between two openings on a 9ft wall is 6.97:1 whether
 * you model per panel or per segment. What segmenting fixes is the *other*
 * case: a 15.5in corner panel in an unbroken 24ft run is part of a 0.38:1
 * segment, not a 6.97:1 element. The app was reporting the second as the
 * first.
 *
 * ⚠ **Segment behaviour is a STIFFNESS question, not only a strength one**,
 * and that part is Larry's. Screws strong enough to carry the shear across a
 * joint are not automatically stiff enough to make four panels act as one
 * element. Nothing here asserts they are: this module reports the segments a
 * wall has, and what their aspect ratios would be if the tie holds.
 */

/**
 * Slot types that are full height and can carry in-plane shear, so they
 * belong to a segment and add their width to it.
 *
 * ⚠ `column` and `corner` are in this list, and that is the point of the
 * module: they are full-height piers. They are simply never *brace*-eligible,
 * which is a different question from whether they are part of a shear line.
 *
 * ⚠ **WHAT IS DELIBERATELY ABSENT, and why — inherited 2026-12-11 from the
 * per-PANEL predicate this list replaced.** A `big-header`, a header and a
 * sill all SPAN AN OPENING rather than reach the ground, so there is no toe
 * to overturn about and no hold-down to spec. A gable cap stands on the
 * panel below it, not on the foundation. A floor or roof panel is not a
 * shear wall. And a `safety-gap` carries no engineering value on purpose —
 * it is a spacer, not a panel.
 *
 * ⚠ Each of those is also a segment BOUNDARY, which is the half that
 * matters: leaving a header out does not merely skip it, it correctly breaks
 * the shear line in two at the opening.
 */
const SEGMENT_MEMBER_TYPES: readonly PanelSlotType[] = [
  "standard",
  "braced",
  "column",
  "corner",
  "safety-oct-corner",
];

/**
 * Why a segment ended where it did. Kept on the segment so a reader is never
 * left inferring it from positions — the two boundary kinds mean different
 * things to an engineer, and a wall end is not an opening.
 */
export type SegmentBoundary = "wall-end" | "opening" | "void" | "safety-gap";

export interface WallShearSegment {
  /** First slot in the segment. */
  startSlotIndex: number;
  /** One past the last slot in the segment. */
  endSlotIndex: number;
  /** How many panels are tied together here. */
  panelCount: number;
  /** The segment's total width — the sum of its panels' widths. */
  widthIn: number;
  /** `heightIn / widthIn`, the ratio an aspect limit is about. */
  aspectRatio: number;
  /** Where the segment starts along its wall, in inches from the wall's own
   *  slot-zero edge — the SUM of every preceding slot's width, openings
   *  included.
   *
   *  ⚠⚠ **This is what makes a segment comparable ACROSS STOREYS, and slot
   *  indices are not.** A second storey's openings need not line up with the
   *  ground's, so `slots 2–5` on one storey and `slots 2–5` on another are
   *  two different stretches of wall. Anything asking "what is under this
   *  pier" or "what bears on this segment" has to ask in inches. */
  startIn: number;
  /** One past the segment's far edge, in the same coordinate. */
  endIn: number;
  /** What ended the segment at each end. */
  startBoundary: SegmentBoundary;
  endBoundary: SegmentBoundary;
}

function boundaryFor(type: PanelSlotType | undefined): SegmentBoundary {
  if (type === undefined) return "wall-end";
  if (type === "window" || type === "door" || type === "big-header") return "opening";
  if (type === "safety-gap") return "safety-gap";
  return "void";
}

/**
 * Every tied shear segment on one wall, in slot order.
 *
 * ⚠ **An opening breaks a segment**, which is the ordinary segmented
 * shear-wall model: a window or a door interrupts the full-height line, so
 * the piers either side of it are separate elements. `big-header` breaks too
 * — it is the header over a wide opening, not a full-height panel.
 *
 * ⚠ **A safety gap breaks it as well, and in practice that costs nothing.**
 * The gap is a 3/4in spacer rather than a panel, so the panels either side of
 * it are not screwed to each other — which is the whole basis of the tie. It
 * is also placed at a wall END by `computeGapEnd` (furthest from the
 * least-accessible corner), so on a real wall it sits at a boundary that was
 * already a boundary. Treating it as a break is the conservative reading and
 * is cheap; if it ever moves mid-wall, this is where that shows up.
 *
 * ⚠ **A segment of zero width is not returned.** A wall that is nothing but
 * openings has no shear segments, which is a true and useful answer.
 */
export function wallShearSegments(slots: readonly PanelSlot[], wallHeightIn: number): WallShearSegment[] {
  const segments: WallShearSegment[] = [];
  let runStart: number | null = null;
  let runStartIn = 0;
  let runWidthIn = 0;
  let runCount = 0;
  /* ⚠ Advances on EVERY slot, not only the ones in a segment — an opening
     is a stretch of wall even though it is not a shear element, and a
     position that skipped it would put every segment past it in the wrong
     place. */
  let atIn = 0;

  const close = (endIndex: number): void => {
    if (runStart === null || runCount === 0 || runWidthIn <= 0) {
      runStart = null;
      runWidthIn = 0;
      runCount = 0;
      return;
    }
    segments.push({
      startSlotIndex: runStart,
      endSlotIndex: endIndex,
      panelCount: runCount,
      widthIn: runWidthIn,
      aspectRatio: wallHeightIn / runWidthIn,
      startIn: runStartIn,
      endIn: runStartIn + runWidthIn,
      startBoundary: boundaryFor(slots[runStart - 1]?.type),
      endBoundary: boundaryFor(slots[endIndex]?.type),
    });
    runStart = null;
    runWidthIn = 0;
    runCount = 0;
  };

  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i]!;
    if (SEGMENT_MEMBER_TYPES.includes(slot.type)) {
      if (runStart === null) {
        runStart = i;
        runStartIn = atIn;
      }
      runWidthIn += slot.widthIn;
      runCount++;
      atIn += slot.widthIn;
      continue;
    }
    close(i);
    atIn += slot.widthIn;
  }
  close(slots.length);
  return segments;
}

/**
 * ⚠⚠ **Does a single shear segment below carry this whole stretch of wall?**
 *
 * The question a second-storey pier raises: the uplift at its end chord has
 * to get to the foundation, and it only does if there is a chord under it.
 * A pier standing over a ground-floor window has none — its load path down
 * is through a header, which is a different detail and a different
 * calculation, and one this app does not do.
 *
 * ⚠ **A SINGLE segment, not the union of several.** Two piers either side of
 * an opening together span the interval, and they are still two elements
 * with an opening between them — reading their union as continuity is the
 * exact mistake this function exists to prevent.
 *
 * ⚠ `toleranceIn` exists because the storeys are tiled independently: a
 * second storey's run can land an eighth of an inch off the ground's at the
 * same station without the two being different walls. It defaults to 1/4in,
 * which is well under the narrowest panel this app will build.
 */
export function segmentIsCarriedBelow(
  segmentsBelow: readonly WallShearSegment[],
  startIn: number,
  endIn: number,
  toleranceIn = 0.25,
): boolean {
  return segmentsBelow.some((below) => below.startIn <= startIn + toleranceIn && below.endIn >= endIn - toleranceIn);
}

/**
 * How much of `[startIn, endIn)` each of `segmentsBelow` overlaps — the
 * weighting a tributary from above is shared out by.
 *
 * ⚠ Returned as a plain overlap in inches rather than a fraction, because
 * the two callers want different denominators: one shares a weight down,
 * the other asks how much of a pier is actually supported.
 */
export function segmentOverlapIn(seg: WallShearSegment, startIn: number, endIn: number): number {
  return Math.max(0, Math.min(seg.endIn, endIn) - Math.max(seg.startIn, startIn));
}

/**
 * The segment a given slot belongs to, or `null` for a slot that is not part
 * of any shear line (an opening, a void, the safety gap).
 *
 * ⚠ **This is what a per-panel reader should call instead of dividing the
 * wall height by the panel's own width.** That division is the thing this
 * whole module exists to stop.
 */
export function shearSegmentForSlot(
  segments: readonly WallShearSegment[],
  slotIndex: number,
): WallShearSegment | null {
  return segments.find((s) => slotIndex >= s.startSlotIndex && slotIndex < s.endSlotIndex) ?? null;
}

/** The worst (highest) aspect ratio on a wall, or `null` if it has no segments. */
export function worstSegmentAspectRatio(segments: readonly WallShearSegment[]): number | null {
  if (segments.length === 0) return null;
  return Math.max(...segments.map((s) => s.aspectRatio));
}
