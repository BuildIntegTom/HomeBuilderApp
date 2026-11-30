import type { Footprint, Point } from "./types";
import { footprintSpanAndRun } from "./joistLayout";
import { footprintLoops } from "./footprintLoops";

/* ──────────────────────────────────────────────────────────────────────────
   CUTTING A DECK TO THE BUILDING IT SITS ON

   > *"can we have the roof be basically cut to fit the raised octagon gable
   > perimeter?"* — Tommy, 2026-11-15, choosing mitred ends over a stepped
   > edge or a volunteer overhang, and asking for the floor to match.

   `deckPanelPlacements` lays every panel across the footprint's BOUNDING
   BOX, so each one is full-span. On a rectangle that is the building. On an
   octagon it is a square: measured, the deck claims **20.7%** more than the
   building — 43.9 sq ft on the 16ft tile and 175.7 sq ft on the 32ft — with
   each of the four corners hanging out a right triangle **4.69ft on a side**
   (9.37ft on the 32ft tile).

   ⚠ **What makes this more than a number change is the CUT.** A panel
   crossing a 45-degree facet has to be mitred, and because a panel has
   width, that mitre is a sloped cut ACROSS the panel — the part stops being
   a rectangle and becomes a trapezoid.

   ⚠ **And a trapezoid is only possible if no corner of the building falls
   inside a panel.** A panel straddling the point where a facet meets a flat
   wall would need a five-sided end. So the run is split at every corner
   first (`deckRunSplitPointsIn`), exactly the way the gable row is split at
   the wall joints below it, and then every panel is a clean trapezoid with
   at most one sloped cut at each end.
   ────────────────────────────────────────────────────────────────────────── */

/** Which plan axis the panels repeat along. The other one is the span. */
export function deckRunAxis(footprint: Footprint): "x" | "y" {
  /* `footprintSpanAndRun` names the axis a MEMBER spans; the run is the
     other one. Taken from there rather than from the bounding box directly,
     so a deck and its joists can never be drawn at right angles. */
  return footprintSpanAndRun(footprint).axis === "y" ? "x" : "y";
}

/**
 * How far the building reaches across the span, at one position along the
 * run — both in feet, measured in plan, or `null` where the building has no
 * width at all there (exactly at a pointed corner).
 *
 * ⚠ **It is the OUTER extent, min to max, and on a ring that bridges the
 * courtyard.** Which is what the bounding-box version already did, so no
 * courtyard plan changes behaviour here; a ring's real roof is R5's job and
 * does not come through this function.
 */
export function deckSpanRangeFtAt(
  footprint: Footprint,
  runAtFt: number,
  /** ⚠ **The ROOF repeats along a different axis from the floor** — its panels
   *  run along the eave, which is the ridge's axis, while a floor's run is
   *  whichever axis its joists do not span. They agree on most buildings and
   *  not on all. Omitted, this is the floor's own axis and nothing changes. */
  runAxisOverride?: "x" | "y",
): { startFt: number; endFt: number } | null {
  const runAxis = runAxisOverride ?? deckRunAxis(footprint);
  const at = (p: Point) => (runAxis === "x" ? p.x : p.y);
  const across = (p: Point) => (runAxis === "x" ? p.y : p.x);
  const byId = new Map(footprint.corners.map((c) => [c.id, c.point]));

  let lo = Infinity;
  let hi = -Infinity;
  for (const wall of footprint.walls) {
    const a = byId.get(wall.startCorner);
    const b = byId.get(wall.endCorner);
    if (!a || !b) continue;
    const aAt = at(a);
    const bAt = at(b);
    if (Math.abs(bAt - aAt) < 1e-9) {
      /* An edge running exactly across the span contributes both its ends,
         but only where the line actually meets it. */
      if (Math.abs(aAt - runAtFt) < 1e-9) {
        lo = Math.min(lo, across(a), across(b));
        hi = Math.max(hi, across(a), across(b));
      }
      continue;
    }
    const t = (runAtFt - aAt) / (bAt - aAt);
    if (t < -1e-9 || t > 1 + 1e-9) continue;
    const v = across(a) + Math.min(Math.max(t, 0), 1) * (across(b) - across(a));
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (!(hi > lo)) return null;
  return { startFt: lo, endFt: hi };
}

/** One stretch of building material across the span, in feet. */
export interface DeckSpanInterval {
  startFt: number;
  endFt: number;
}

/**
 * EVERY stretch of building the span crosses at one position along the run,
 * in order, in feet.
 *
 * ⚠⚠ **THIS IS THE FUNCTION A COURTYARD NEEDED, and its absence is why a
 * ring's floor was laid straight across the open court.** `deckSpanRangeFtAt`
 * above answers with ONE interval, min to max, so a station through a ring
 * reads the outer wall to the outer wall and the court in the middle
 * disappears into it. Measured on the Square Courtyard tile 2026-11-29: the
 * floor claimed **1,600 sq ft against the building's 1,344** — 256 sq ft of
 * deck, about $6,400, hanging over a hole, with its panels, joists, straw,
 * weight and carbon all counted.
 *
 * Even-odd scanline: every wall that CROSSES this station contributes one
 * crossing, and the sorted crossings pair up into material / void / material.
 * That is correct for any set of properly nested loops whichever way they
 * wind, which matters because a footprint's inner loop deliberately winds the
 * other way from its outer one.
 *
 * ⚠ **A wall lying exactly ALONG the span contributes nothing**, which is
 * the half-open rule doing its job rather than an omission: such a wall is
 * the boundary of a zero-width slice, and counting its two ends would open a
 * hole one station early. `deckSpanRangeFtAt` does count them, which is why
 * these two functions are not written as one — see the note on sampling in
 * `clipDeckPanelsToFootprint`.
 */
export function deckSpanIntervalsFtAt(
  footprint: Footprint,
  runAtFt: number,
  runAxisOverride?: "x" | "y",
): DeckSpanInterval[] {
  const runAxis = runAxisOverride ?? deckRunAxis(footprint);
  const at = (p: Point) => (runAxis === "x" ? p.x : p.y);
  const across = (p: Point) => (runAxis === "x" ? p.y : p.x);
  const byId = new Map(footprint.corners.map((c) => [c.id, c.point]));

  const crossings: number[] = [];
  for (const wall of footprint.walls) {
    const a = byId.get(wall.startCorner);
    const b = byId.get(wall.endCorner);
    if (!a || !b) continue;
    const aAt = at(a);
    const bAt = at(b);
    /* Half-open in the wall's own direction: a station exactly on a shared
       corner is counted by the wall that leaves it and not by the one that
       arrives, so a vertex never counts twice and a wall along the span
       never counts at all. */
    const lo = Math.min(aAt, bAt);
    const hi = Math.max(aAt, bAt);
    if (!(runAtFt >= lo && runAtFt < hi)) continue;
    const t = (runAtFt - aAt) / (bAt - aAt);
    crossings.push(across(a) + t * (across(b) - across(a)));
  }
  crossings.sort((x, y) => x - y);

  const out: DeckSpanInterval[] = [];
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const startFt = crossings[i]!;
    const endFt = crossings[i + 1]!;
    /* A zero-width pair is a tangent, not a stretch of floor. */
    if (endFt - startFt > 1e-9) out.push({ startFt, endFt });
  }
  return out;
}

/**
 * Where the run has to be split so that no panel straddles a corner of the
 * building — inches from the run's own start, sorted, interior only.
 *
 * ⚠ **Without these a mitred panel cannot be a trapezoid.** A corner inside
 * a panel's width is a kink in that panel's end, and a kinked end is a
 * five-sided part. These are the same kind of forced boundary the gable row
 * already takes from the wall below it.
 */
export function deckRunSplitPointsIn(footprint: Footprint, runAxisOverride?: "x" | "y"): number[] {
  const runAxis = runAxisOverride ?? deckRunAxis(footprint);
  const { minX, maxX, minY, maxY } = footprintSpanAndRun(footprint);
  const runStart = runAxis === "x" ? minX : minY;
  const runEnd = runAxis === "x" ? maxX : maxY;
  const at = (p: Point) => (runAxis === "x" ? p.x : p.y);

  const seen = new Set<number>();
  const out: number[] = [];
  for (const corner of footprint.corners) {
    const alongIn = (at(corner.point) - runStart) * 12;
    /* Interior only: the two ends of the run are not splits, they are ends. */
    if (alongIn <= 1e-6 || alongIn >= (runEnd - runStart) * 12 - 1e-6) continue;
    const key = Math.round(alongIn * 1e6);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(alongIn);
  }
  return out.sort((a, b) => a - b);
}

/**
 * The run positions of the corners that belong to a HOLE — a courtyard's own
 * corners, in inches from the run's start, interior only.
 *
 * ⚠ **These are the boundaries a deck run must not lose**, which is what
 * `planDeckRunWidths`'s `keepSplitAtIn` takes. They are a SUBSET of
 * `deckRunSplitPointsIn`: every corner still forces a joint, and these are
 * the ones that outrank a neighbour when a sliver forces one of the two to be
 * given up. Empty on every building with one loop, so nothing without a
 * courtyard changes.
 */
export function deckHoleRunSplitPointsIn(footprint: Footprint, runAxisOverride?: "x" | "y"): number[] {
  const runAxis = runAxisOverride ?? deckRunAxis(footprint);
  const { minX, maxX, minY, maxY } = footprintSpanAndRun(footprint);
  const runStart = runAxis === "x" ? minX : minY;
  const runEnd = runAxis === "x" ? maxX : maxY;
  const at = (p: Point) => (runAxis === "x" ? p.x : p.y);

  const seen = new Set<number>();
  const out: number[] = [];
  for (const loop of footprintLoops(footprint)) {
    if (loop.isOuter) continue;
    for (const point of loop.points) {
      const alongIn = (at(point) - runStart) * 12;
      if (alongIn <= 1e-6 || alongIn >= (runEnd - runStart) * 12 - 1e-6) continue;
      const key = Math.round(alongIn * 1e6);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(alongIn);
    }
  }
  return out.sort((a, b) => a - b);
}

/**
 * One continuous stretch of ONE deck panel — a part the shop builds.
 *
 * ⚠ **A panel is usually its own single segment, and on a courtyard it is
 * not.** A station through a ring crosses the outer wall, the ring, the open
 * court, the ring again and the far wall, so the panel planned at that
 * station is really TWO panels that happen to share a width and a run
 * position. See `deckSpanIntervalsFtAt`.
 */
export interface DeckPanelCutSegment {
  /** Where the building starts and ends across the span at the panel's NEAR
   *  edge, in inches from the span's own start. */
  nearStartIn: number;
  nearEndIn: number;
  /** The same at its FAR edge. Equal to the near pair on a square-cut panel;
   *  different means a mitre. */
  farStartIn: number;
  farEndIn: number;
  /** The longest this segment has to be, which is what the shop cuts from. */
  maxLengthIn: number;
  /** True when either end is a sloped cut rather than square. */
  isMitred: boolean;
}

/** One deck panel, cut to the building at both of its ends. */
export interface DeckPanelCut {
  /** Inches from the run's start to this panel's near edge. */
  atIn: number;
  widthIn: number;
  /** Where the building starts and ends across the span at the panel's NEAR
   *  edge, in inches from the span's own start. */
  nearStartIn: number;
  nearEndIn: number;
  /** The same at its FAR edge. Equal to the near pair on a square-cut panel;
   *  different means a mitre. */
  farStartIn: number;
  farEndIn: number;
  /** The longest this panel has to be, which is what the shop cuts from. */
  maxLengthIn: number;
  /** True when either end is a sloped cut rather than square. */
  isMitred: boolean;
  /**
   * The real parts — every continuous stretch of panel at this station, in
   * span order.
   *
   * ⚠ **ONE entry on every solid building, holding exactly the four numbers
   * above**, so a rectangle, an octagon and a bump-out all read the same as
   * they did before courtyards were cut. More than one means a hole
   * (a courtyard) passes through this panel and the station builds that many
   * separate parts.
   *
   * ⚠ **EMPTY is possible and is not a fault**: a panel's whole width can
   * fall inside the court on a building whose court touches a wall. The four
   * outer-extent fields above still describe the bounding bite, so a reader
   * that ignores `segments` sees what it always saw; a reader that uses them
   * builds nothing there, which is correct.
   */
  segments: DeckPanelCutSegment[];
  /**
   * ⚠ **Set when the panel's two edges disagree about how many parts it is
   * — the one case these segments cannot describe.** It means a hole opens or
   * closes INSIDE this panel's width, so no run of trapezoids is the truth.
   * `deckRunSplitPointsIn` is what normally prevents it, by landing a joint on
   * every corner including a court's; `planDeckRunWidths` can still merge such
   * a joint away when the stretch it would leave is under the minimum width.
   *
   * Reported rather than refused: `segments` then falls back to the single
   * outer-extent bite, which bridges the hole exactly as the old model did,
   * and the caller can say so.
   */
  straddlesHoleEdge: boolean;
}

/**
 * Cut a run of deck panels to the footprint.
 *
 * ⚠ **A panel is measured at its two EDGES, and that is only honest because
 * the run has been split at every corner** — between two corners the
 * building's outline is a straight line, so the extent across a panel's
 * width is linear and its two edge readings describe the whole cut. Hand
 * this widths that straddle a corner and the panel it returns will be a
 * trapezoid where the real building is five-sided, cutting inside the wall
 * at that corner. `deckRunSplitPointsIn` is what prevents it, and
 * `splitWidthsAtIn` applies it.
 */
export function clipDeckPanelsToFootprint(footprint: Footprint, panelWidthsIn: readonly number[]): DeckPanelCut[] {
  const runAxis = deckRunAxis(footprint);
  const { minX, minY } = footprintSpanAndRun(footprint);
  const runStartFt = runAxis === "x" ? minX : minY;
  const spanStartFt = runAxis === "x" ? minY : minX;

  const cuts: DeckPanelCut[] = [];
  let atIn = 0;
  for (const widthIn of panelWidthsIn) {
    const edge = (alongIn: number) => {
      const r = deckSpanRangeFtAt(footprint, runStartFt + alongIn / 12);
      /* A pointed corner has no width; the panel still has to start
         somewhere, so it collapses to a zero-length end rather than
         vanishing. */
      if (!r) return { startIn: 0, endIn: 0 };
      return { startIn: (r.startFt - spanStartFt) * 12, endIn: (r.endFt - spanStartFt) * 12 };
    };
    const near = edge(atIn);
    const far = edge(atIn + widthIn);
    const maxLengthIn = Math.max(near.endIn - near.startIn, far.endIn - far.startIn);
    const outerSegment: DeckPanelCutSegment = {
      nearStartIn: near.startIn,
      nearEndIn: near.endIn,
      farStartIn: far.startIn,
      farEndIn: far.endIn,
      maxLengthIn,
      isMitred: Math.abs(near.startIn - far.startIn) > 1e-6 || Math.abs(near.endIn - far.endIn) > 1e-6,
    };

    /* ⚠⚠ **SAMPLED JUST INSIDE THE PANEL AND THEN EXTRAPOLATED BACK OUT TO
       ITS EDGES, and that is not fussiness.** A panel edge lands exactly on a
       court corner by construction — `deckRunSplitPointsIn` puts a joint on
       every corner, a court's included — and exactly there the court is a
       zero-width slit whose two walls both lie along the span. Sampled at the
       edge itself, the panel BEFORE the court reads two intervals and its own
       interior reads one, so the panel's two edges disagree about what the
       panel is and nothing can be built from the pair.

       Inside the panel the hole's boundaries move linearly with the station
       (the same straight-line-between-corners fact the whole trapezoid model
       rests on), so sampling a hair inside and projecting back to the edge is
       EXACT, not approximate. */
    const deltaIn = widthIn * 1e-6;
    const sample = (alongIn: number) =>
      deckSpanIntervalsFtAt(footprint, runStartFt + alongIn / 12, runAxis).map((iv) => ({
        startIn: (iv.startFt - spanStartFt) * 12,
        endIn: (iv.endFt - spanStartFt) * 12,
      }));
    const innerNear = sample(atIn + deltaIn);
    const innerFar = sample(atIn + widthIn - deltaIn);
    const spread = widthIn - 2 * deltaIn;
    /* Projecting the pair of inner readings out to the real edges. */
    /* Rounded to a millionth of an inch, which is far finer than anything the
       shop or the ⅛-in grid can see, and which stops the projection's own
       floating-point dust from making two mirror-image panels read as
       different parts: an edge truly at 0 was coming back as -1e-6, and
       `lengthIn` is part of a panel's group key. */
    const tidy = (v: number) => {
      const r = Math.round(v * 1e6) / 1e6;
      /* `+ 0` rather than just `r`: rounding a hair below zero gives NEGATIVE
         zero, which survives arithmetic into an anchor and prints as -0.00. */
      return r === 0 ? 0 : r;
    };
    const toNear = (a: number, b: number) => tidy(spread > 0 ? a - ((b - a) * deltaIn) / spread : a);
    const toFar = (a: number, b: number) => tidy(spread > 0 ? b + ((b - a) * deltaIn) / spread : b);

    let segments: DeckPanelCutSegment[];
    let straddlesHoleEdge = false;
    if (innerNear.length !== innerFar.length) {
      straddlesHoleEdge = true;
      segments = [outerSegment];
    } else {
      /* ⚠⚠ **EVERY PANEL IS PROJECTED, NOT ONLY THE SPLIT ONES — and a
         bump-out is the measurement that settled it.** This branch began as
         the courtyard's alone, with a solid building keeping the exact edge
         readings so that nothing without a hole could move. The exact
         readings are WRONG on a non-convex building, and the byte-identical
         guarantee was protecting the fault:

         `deckSpanRangeFtAt` counts an edge lying exactly ALONG the span,
         which is what a bump-out's or a notch's side wall is. At the one
         station where that wall stands, the reading jumps to the far side of
         the jog — so the panel ENDING there is measured as if the bump were
         already under it. Measured on a 40x24 with a 12ft jog, 8ft deep:
         **floor 1,070.4 sq ft against the building's 1,056** on a bump-out
         and **880.0 against 864** on a notch, 1.4% and 1.9% over, in the
         count, the weight and the price.

         Projecting from just inside each edge has no such station: the two
         samples are inside the panel, where the outline is a straight line.
         It gives the identical answer on a convex building (there is no jog
         to jump at), and the right one on a jogged building. */
      segments = innerNear.map((n, i) => {
        const f = innerFar[i]!;
        /* ⚠ **CLAMPED TO THE BUILDING'S OWN EXTENT AT THAT EDGE**, which the
           exact edge reading already knows. Projecting is only linear while
           the outline between the panel's two edges is a straight line, and
           where a sacrificed corner leaves a KINK inside the panel it is not
           — the projection then overshoots the edge by a few millionths of an
           inch. Outside the building is the one place a segment certainly
           does not reach, so clamping there costs nothing and keeps a true
           edge reading exactly true. */
        const clampNear = (v: number) => Math.min(Math.max(v, near.startIn), near.endIn);
        const clampFar = (v: number) => Math.min(Math.max(v, far.startIn), far.endIn);
        const nearStartIn = clampNear(toNear(n.startIn, f.startIn));
        const nearEndIn = clampNear(toNear(n.endIn, f.endIn));
        const farStartIn = clampFar(toFar(n.startIn, f.startIn));
        const farEndIn = clampFar(toFar(n.endIn, f.endIn));
        return {
          nearStartIn,
          nearEndIn,
          farStartIn,
          farEndIn,
          maxLengthIn: Math.max(nearEndIn - nearStartIn, farEndIn - farStartIn),
          isMitred: Math.abs(nearStartIn - farStartIn) > 1e-6 || Math.abs(nearEndIn - farEndIn) > 1e-6,
        };
      });
    }

    cuts.push({
      atIn,
      widthIn,
      nearStartIn: near.startIn,
      nearEndIn: near.endIn,
      farStartIn: far.startIn,
      farEndIn: far.endIn,
      maxLengthIn,
      isMitred: outerSegment.isMitred,
      segments,
      straddlesHoleEdge,
    });
    atIn += widthIn;
  }
  return cuts;
}

/**
 * Plan a run of deck panel widths that **starts and stops at every corner**,
 * so no panel straddles one.
 *
 * ⚠ **Segment first, then subdivide — patching a planned run does not work,
 * and that was tried.** The obvious move is to take the widths
 * `planFloorRoofPanelRun` already produced and insert a boundary at each
 * corner. On the 16ft Octagon the corners are at 56.25in and 135.75in while
 * the planned run is four 48in panels, so each insert leaves an 8.25in
 * sliver; nudging the nearest joint onto the corner instead would make a
 * 56.25in panel, **wider than the 48in maximum**. Neither split could be
 * placed, every panel still straddled a corner, and the deck came out
 * **207.5 sq ft against the building's 212.1** — cutting INSIDE the wall at
 * all four corners.
 *
 * Segmenting first cannot fail that way: each stretch between corners is
 * divided into as few equal panels as fit under `maxWidthIn`, so the corners
 * are joints by construction. The 16ft Octagon comes out 28.125 / 28.125 /
 * 39.75 / 39.75 / 28.125 / 28.125 instead of four 48s.
 *
 * ⚠ A segment shorter than `minWidthIn` is merged into the one before it
 * rather than built as a sliver — the corner it was protecting then sits
 * inside a panel, and that panel's end is the straight line between its two
 * edges. Better a slightly wrong end on one panel than a part the shop
 * cannot make.
 */
export function planDeckRunWidths(
  totalIn: number,
  splitAtIn: readonly number[],
  minWidthIn: number,
  maxWidthIn: number,
  /**
   * ⚠ **The two panels at the ends of the run, as wide as the wall is
   * thick** — *"The edge panels for floors and roofs still have to be 15.5"
   * because thata the wall thickness."* (Tommy, 2026-10-23).
   *
   * Passed in, it becomes a forced boundary at each end exactly as a corner
   * is, so a mitred run still starts and ends with the panel that carries the
   * wall. Left out, the run is divided from edge to edge — which is what the
   * unit tests here do, and what a caller with no wall above wants.
   */
  edgeWidthIn?: number,
  /**
   * ⚠⚠ **BOUNDARIES THAT MUST SURVIVE — A COURTYARD'S EDGES.**
   *
   * Every boundary here is also in `splitAtIn`; this says which of them are
   * worth more than the others when one has to go. A stretch under
   * `minWidthIn` cannot be built, so some boundary is always sacrificed, and
   * until 2026-11-29 it was always the one on the sliver's LEFT. On the
   * Octagon Courtyard that is the edge of the court itself: the court opens
   * 6.5in before the outer octagon's facet ends, the 6.5in stretch is under
   * the 12in minimum, and the boundary merged away was the court's. One floor
   * panel then bridged the open court — about 3.8 sq ft of deck, and two
   * joist ends, bearing on nothing.
   *
   * Listed here, that boundary is kept and the sliver is folded the other way
   * instead. The sacrifice lands on the outer octagon's corner, where a
   * slightly wrong end cuts INSIDE the wall by about a square foot in total
   * — short rather than hanging over a hole, which is the right way round
   * for a floor.
   *
   * ⚠ Left out, nothing changes: with no boundary preferred, the sliver folds
   * left exactly as it always did, which is what every building without a
   * courtyard still gets.
   */
  keepSplitAtIn?: readonly number[],
): number[] {
  if (!(totalIn > 0) || !(maxWidthIn > 0)) return [];

  /* ⚠ The edge panels are boundaries of the SAME kind as a corner: a joint
     the run has to land on. Folding them in here rather than handling them
     separately is what keeps a corner that falls INSIDE an edge panel from
     being lost — both end up in one sorted list and the sliver rule settles
     them. */
  const edgeBounds =
    edgeWidthIn !== undefined && edgeWidthIn > 0 && 2 * edgeWidthIn < totalIn
      ? [edgeWidthIn, totalIn - edgeWidthIn]
      : [];

  /* The stretches between corners, with slivers folded away so that nothing
     under the minimum survives.

     ⚠ **FOLDING IS DROPPING A BOUNDARY, and which boundary is the whole
     question.** A stretch under `minWidthIn` has no legal panel, so one of
     its two ends has to stop being a joint. Folding a sliver into its LEFT
     neighbour — what this did and still does by default — drops the
     sliver's left boundary. `keepSplitAtIn` is how a caller says that a
     particular boundary is worth more than its neighbour, and the drop goes
     the other way.

     ⚠ **A sliver at the very START has no left neighbour** and used to come
     out as a sub-minimum panel of its own. A corner 4in from the end of the
     run is a real case — the Cindy's own overall rectangle is 55'-3", and
     any future plan with a short return wall reaches it. With no boundary to
     drop on the left there is only the one on the right, which is the fold
     this now makes without needing a second pass to undo the first. */
  const keep = new Set((keepSplitAtIn ?? []).map((v) => Math.round(v * 1e6)));
  const bounds = [
    0,
    ...[...splitAtIn, ...edgeBounds].filter((v) => v > 1e-6 && v < totalIn - 1e-6).sort((a, b) => a - b),
    totalIn,
  ];
  for (;;) {
    let shortAt = -1;
    for (let i = 1; i < bounds.length; i++) {
      if (bounds[i]! - bounds[i - 1]! < minWidthIn - 1e-9) {
        shortAt = i;
        break;
      }
    }
    /* A single stretch under the minimum is the whole deck, and it still has
       to be built. */
    if (shortAt < 0 || bounds.length <= 2) break;
    const canDropLeft = shortAt - 1 > 0;
    const canDropRight = shortAt < bounds.length - 1;
    if (!canDropLeft && !canDropRight) break;
    const preferRight = canDropLeft && canDropRight && keep.has(Math.round(bounds[shortAt - 1]! * 1e6)) && !keep.has(Math.round(bounds[shortAt]! * 1e6));
    bounds.splice(canDropLeft && !preferRight ? shortAt - 1 : shortAt, 1);
  }
  const segments: number[] = [];
  for (let i = 1; i < bounds.length; i++) {
    const lenIn = bounds[i]! - bounds[i - 1]!;
    if (lenIn > 1e-6) segments.push(lenIn);
  }
  if (segments.length === 0) segments.push(totalIn);

  const widths: number[] = [];
  for (const segIn of segments) {
    const count = Math.max(1, Math.ceil(segIn / maxWidthIn - 1e-9));
    const each = segIn / count;
    for (let i = 0; i < count; i++) widths.push(each);
  }
  return widths;
}
