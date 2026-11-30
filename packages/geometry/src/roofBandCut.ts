import { deckSpanRangeFtAt } from "./deckPanelCut";
import type { Footprint } from "./types";

/* ──────────────────────────────────────────────────────────────────────────
   CUTTING A BAND OF ROOF PANELS TO THE BUILDING

   > *"can we have the roof be basically cut to fit the raised octagon gable
   > perimeter?"* — Tommy, 2026-11-15, and then, asked how the cut is made:
   > *"i imagined roof panels to be cut plumb vertically when plan view looking
   > down on the building. this would in reality make an elongated octagon
   > roof."* — 2026-11-18

   ⚠ **The roof is cut in PLAN and the panels live on a SLOPE**, which is the
   one conversion in here and the one place it can go wrong. A chamfer that
   takes 12in of ground takes 12.6in off a panel at 4:12, because the panel is
   the hypotenuse over the ground it covers. Everything this module returns is
   in PLAN inches; `slopePerRunFt` is the caller's, and `roofBandCutToMitre`
   below is the one place the two meet.

   ⚠ **It is the same cut the FLOOR takes**, through `deckSpanRangeFtAt`, so a
   building cannot be cut one shape underneath and another on top. What it adds
   is the two things a roof has and a floor does not: a run that repeats along
   the EAVE rather than along the floor's own axis, and a band that is only
   part of the way up the slope.
   ────────────────────────────────────────────────────────────────────────── */

/** One roof panel's band, cut to the building at both of its ends. All in
 *  PLAN inches from the band's own start, up the slope. */
export interface RoofBandPanelCut {
  nearStartIn: number;
  nearEndIn: number;
  farStartIn: number;
  farEndIn: number;
  /** True when either end is a sloped cut rather than square. */
  isMitred: boolean;
}

export interface RoofBandCutOptions {
  /** The plan axis the panels repeat along — the eave's own axis, which is the
   *  ridge's. NOT the floor's run axis: they agree on most buildings and not
   *  on all, and taking the floor's is the mistake this parameter exists to
   *  make impossible. */
  runAxis: "x" | "y";
  /** Absolute coordinate on `runAxis` where this row of panels begins. */
  runOriginFt: number;
  /** Which way along `runAxis` the row advances. */
  runSign: 1 | -1;
  /** Absolute coordinate on the OTHER axis of the plane's low (eave) edge. */
  eaveAcrossFt: number;
  /** Which way across the plane climbs from that edge. */
  upSign: 1 | -1;
  /** Plan inches from the plane's low edge to this band's start. */
  bandBaseIn: number;
  /** Plan inches of ground this band covers. */
  bandRunIn: number;
  panelWidthsIn: readonly number[];
}

/**
 * How far the building reaches up the slope at one position along the eave —
 * in PLAN inches from the plane's own low edge, or `null` at a pointed corner.
 */
function reachUpSlopeIn(footprint: Footprint, o: RoofBandCutOptions, alongIn: number): { loIn: number; hiIn: number } | null {
  const runAtFt = o.runOriginFt + (o.runSign * alongIn) / 12;
  const range = deckSpanRangeFtAt(footprint, runAtFt, o.runAxis);
  if (!range) return null;
  const a = (range.startFt - o.eaveAcrossFt) * o.upSign * 12;
  const b = (range.endFt - o.eaveAcrossFt) * o.upSign * 12;
  return { loIn: Math.min(a, b), hiIn: Math.max(a, b) };
}

/**
 * Every panel of one band, cut to the building.
 *
 * ⚠ **The band's own interval bounds the answer.** A peaked roof's plane stops
 * at the ridge and a multi-band plane stops at its bearing wall; the building
 * carries on past both. Without the intersection a panel at the ridge would be
 * reported as reaching the far wall, and the "cut" would lengthen it.
 */
export function clipRoofBandPanels(footprint: Footprint, o: RoofBandCutOptions): RoofBandPanelCut[] {
  const bandEndIn = o.bandBaseIn + o.bandRunIn;
  const clamp = (v: number) => Math.min(Math.max(v, o.bandBaseIn), bandEndIn) - o.bandBaseIn;

  /**
   * ⚠⚠ **READ JUST INSIDE THE PANEL AND PROJECTED BACK OUT, exactly as the
   * floor's clipper does, and for the same reason.**
   *
   * `deckSpanRangeFtAt` counts an edge lying along the span, and a bump-out's
   * or a notch's side wall IS such an edge. At the one station where that
   * wall stands, the reading jumps to the far side of the jog, so the panel
   * ENDING there is cut as though the jog were already under it. Measured on
   * a 40x24 with a 12ft jog 8ft deep (2026-11-29): **16 sq ft of roof** that
   * the building does not have, on a bump-out and on a notch alike, in the
   * area, the weight and the price.
   *
   * Between two corners the outline is a straight line, so reading a hair
   * inside each edge and projecting out is exact rather than approximate —
   * and on a plan with no jog it returns the identical numbers, because there
   * is no station for the reading to jump at.
   */
  const rawAt = (alongIn: number): { loIn: number; hiIn: number } | null =>
    reachUpSlopeIn(footprint, o, alongIn);

  const edgesOf = (atIn: number, widthIn: number) => {
    const deltaIn = widthIn * 1e-6;
    const inNear = rawAt(atIn + deltaIn);
    const inFar = rawAt(atIn + widthIn - deltaIn);
    /* A pointed corner has no width; the panel still has to start somewhere,
       so it collapses to a zero-length end rather than vanishing — the same
       answer `clipDeckPanelsToFootprint` gives the floor. */
    if (!inNear || !inFar) return { near: { startIn: 0, endIn: 0 }, far: { startIn: 0, endIn: 0 } };
    const spread = widthIn - 2 * deltaIn;
    const out = (a: number, b: number, toward: "near" | "far") =>
      spread > 0
        ? toward === "near"
          ? a - ((b - a) * deltaIn) / spread
          : b + ((b - a) * deltaIn) / spread
        : toward === "near"
          ? a
          : b;
    /* ⚠ Clamped to the exact edge reading's own extent, which cannot be
       narrower than the truth: where a corner falls INSIDE the panel the
       outline kinks, and the projection then overshoots by a hair. */
    const exactNear = rawAt(atIn);
    const exactFar = rawAt(atIn + widthIn);
    const pin = (v: number, r: { loIn: number; hiIn: number } | null) =>
      r ? Math.min(Math.max(v, r.loIn), r.hiIn) : v;
    return {
      near: {
        startIn: clamp(pin(out(inNear.loIn, inFar.loIn, "near"), exactNear)),
        endIn: clamp(pin(out(inNear.hiIn, inFar.hiIn, "near"), exactNear)),
      },
      far: {
        startIn: clamp(pin(out(inNear.loIn, inFar.loIn, "far"), exactFar)),
        endIn: clamp(pin(out(inNear.hiIn, inFar.hiIn, "far"), exactFar)),
      },
    };
  };

  const cuts: RoofBandPanelCut[] = [];
  let atIn = 0;
  for (const widthIn of o.panelWidthsIn) {
    const { near, far } = edgesOf(atIn, widthIn);
    cuts.push({
      nearStartIn: near.startIn,
      nearEndIn: near.endIn,
      farStartIn: far.startIn,
      farEndIn: far.endIn,
      isMitred:
        Math.abs(near.startIn - far.startIn) > 1e-6 ||
        Math.abs(near.endIn - far.endIn) > 1e-6 ||
        Math.abs(near.startIn) > 1e-6 ||
        Math.abs(far.startIn) > 1e-6 ||
        Math.abs(near.endIn - o.bandRunIn) > 1e-6 ||
        Math.abs(far.endIn - o.bandRunIn) > 1e-6,
    });
    atIn += widthIn;
  }
  return cuts;
}

/**
 * One band cut, as the pull-backs a panel is built with — **converted from
 * PLAN inches to the panel's own SLOPE inches.**
 *
 * ⚠ This is the conversion the whole module exists to isolate. A roof panel is
 * the hypotenuse over the ground it covers, so a chamfer that takes 12in of
 * ground takes `12 * slopePerRun` off the panel — 12.65in at 4:12. Doing it in
 * plan and handing the number to a panel builder would cut every mitred roof
 * panel short, by more the steeper the roof.
 */
export function roofBandCutToMitre(
  cut: RoofBandPanelCut,
  bandRunIn: number,
  slopePerRun: number,
): { startNearIn: number; startFarIn: number; endNearIn: number; endFarIn: number } {
  return {
    startNearIn: Math.max(0, cut.nearStartIn) * slopePerRun,
    startFarIn: Math.max(0, cut.farStartIn) * slopePerRun,
    endNearIn: Math.max(0, bandRunIn - cut.nearEndIn) * slopePerRun,
    endFarIn: Math.max(0, bandRunIn - cut.farEndIn) * slopePerRun,
  };
}

/** The ground this cut panel really covers, in square feet — the trapezoid's
 *  area, which is what stops the roof overclaiming the way the floor deck used
 *  to. Plan area; the caller multiplies by its own slope factor for coverage. */
export function roofBandCutPlanAreaSqFt(cut: RoofBandPanelCut, widthIn: number): number {
  const near = Math.max(0, cut.nearEndIn - cut.nearStartIn);
  const far = Math.max(0, cut.farEndIn - cut.farStartIn);
  return ((near + far) / 2 / 12) * (widthIn / 12);
}
