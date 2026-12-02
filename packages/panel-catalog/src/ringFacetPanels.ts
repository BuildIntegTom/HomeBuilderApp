import { divideOnEighthGrid, FLOOR_ROOF_MIN_PANEL_WIDTH_IN } from "./floorRoofPanelMembers";

/**
 * The widest panel anybody will build.
 *
 * > *"The tentitive maximum is 4' x 18'. No reason to build such a behemoth
 * > panel that big in both directions though."* — Tommy, 2026-10-23
 *
 * ⚠ Tentative, and his own caveat is the important half: 4ft x 18ft is the
 * corner of the envelope, not a size to aim at. Measured, a 48in x 18ft floor
 * panel comes to about 943lb — wood and straw only, before any plaster.
 */
export const MAX_PANEL_WIDTH_IN = 48;
export const MAX_PANEL_LENGTH_IN = 18 * 12;

/** One tapered panel on a ring-roof facet. */
export interface TaperedRingPanel {
  index: number;
  /** Width at the inner (short) edge of the facet. */
  innerWidthIn: number;
  /** Width at the outer (long) edge. */
  outerWidthIn: number;
  /** Offset from the facet's start along the inner edge. */
  innerAtIn: number;
  /** Offset from the facet's start along the outer edge. */
  outerAtIn: number;
  /**
   * ⚠⚠ **WHERE THE PANEL'S OUTER END SITS RELATIVE TO ITS OWN INNER END**,
   * across the panel, in inches. Negative means the outer end hangs off to
   * the left of the inner end, which is what every panel on the courtyard
   * side of a facet's centre does.
   *
   * This is the number that makes a panel a REAL quadrilateral instead of an
   * isosceles trapezoid, and leaving it out is what put the ring roof's
   * panels in the wrong place until 2026-11-29: built symmetric and anchored
   * at their inner offsets, the ten panels of a 480in facet overlapped each
   * other by 28 3/4in apiece and covered **220.8in of the 480in outer edge**,
   * leaving the ring's four corners open to the sky.
   */
  outerOffsetIn: number;
  /**
   * How far each side edge leans off the span direction. The two end panels
   * carry the hip rake; the ones between share the facet's splay evenly, and
   * the middle of a facet is square.
   *
   * ⚠ **Measured from the facet's CENTRELINE, which is what makes them
   * symmetric.** Until 2026-11-29 both edges were measured from offset zero,
   * so the fan came out 0° at one hip and 62° at the other instead of
   * ±43° — the whole set shifted by half the taper, with the true hip angle
   * sitting in the middle of the facet where the panel is actually square.
   */
  startRakeDeg: number;
  endRakeDeg: number;
}

export interface RingFacetDivision {
  panels: TaperedRingPanel[];
  /** Null when the facet divides; otherwise why it cannot, in words. */
  refusal: string | null;
  /**
   * True when every panel came out the same WIDTH at each edge, to within
   * 1/8in.
   *
   * ⚠ **It does NOT mean one jig covers the facet, and it used to say so.**
   * A facet that tapers cannot be tiled by congruent panels at all: panel
   * widths can match while the SKEW runs from the hip angle at each end to
   * square in the middle, and a skewed panel is a different part. What this
   * buys is one press block and one set of cut widths; the number of
   * drawings is the number of distinct skews, which mirror symmetry halves.
   */
  effectivelyIdentical: boolean;
}

export interface RingFacetDivisionOptions {
  innerEdgeIn: number;
  outerEdgeIn: number;
  spanIn: number;
  maxWidthIn?: number;
  minWidthIn?: number;
  /**
   * The longest panel the shop will build, against which `spanIn` is judged.
   * Defaults to `MAX_PANEL_LENGTH_IN`.
   *
   * ⚠⚠ **A RING'S PANEL LENGTH IS ITS PITCH DIAL'S REAL CEILING, and
   * nothing checked it until 2026-12-02.** `spanIn` here is the facet's
   * IN-PLANE run — the panel's own length — so it grows as `1 / cos` of the
   * pitch over a ring width that never changes. A 12ft ring at 4:12 wants a
   * 151.8in panel and at 14:12 wants 221.3in, past the 18ft maximum, and
   * before this was added the takeoff drew it and priced it without a word.
   * The width limits below were checked from the start; the length was the
   * one dimension of the *"tentitive maximum ... 4' x 18'"* nobody enforced.
   */
  maxLengthIn?: number;
  /**
   * Where the outer edge STARTS relative to the inner edge's start, measured
   * across the facet. Omitted, the facet is taken as an isosceles trapezoid
   * and this is `-(outerEdgeIn - innerEdgeIn) / 2` — true of every ring the
   * app can draw, because an inner ring is made by OFFSETTING the outer one
   * and an offset keeps the two edges concentric.
   *
   * ⚠ A caller that has the real plan geometry should pass the measured
   * value rather than lean on that: a ring whose two loops were edited apart
   * is no longer concentric, and then the assumption silently skews every
   * panel on the facet.
   */
  outerStartOffsetIn?: number;
}

/**
 * Divide one facet of a ring roof into tapered panels that each reach from
 * the inner wall to the outer wall.
 *
 * **Scheme B**, chosen by Tommy 2026-10-23 over bespoke hip panels on a
 * rectangular field: *"Identical tapered panels sounds awesome."*
 *
 * The rule that forces it is his: *"They need their joists to all bear on the
 * panel below it."* On a ring that reduces to a single sentence — every panel
 * must reach from the inner wall to the outer wall — because a panel's joists
 * live on its two side edges, and an edge that stops short of a wall leaves
 * its joist hanging. A sharp triangular hip fails exactly there. Divide the
 * facet into panels that all span the full width and the problem disappears
 * along with the hips.
 *
 * ⚠ **The panels are near-identical, not identical.** Dividing evenly almost
 * never lands on the 1/8in grid: a 40ft octagon with a 10ft ring splits its
 * 99 1/4in inner edge five ways into 19.85in, which is not a fraction anybody
 * cuts. Both edges are divided on the grid instead, so panels differ by at
 * most 1/8in — one jig and one press block still cover the facet, and the run
 * still sums exactly.
 */
export function divideRingFacet(options: RingFacetDivisionOptions): RingFacetDivision {
  const maxWidthIn = options.maxWidthIn ?? MAX_PANEL_WIDTH_IN;
  const minWidthIn = options.minWidthIn ?? FLOOR_ROOF_MIN_PANEL_WIDTH_IN;
  const maxLengthIn = options.maxLengthIn ?? MAX_PANEL_LENGTH_IN;
  const { innerEdgeIn, outerEdgeIn, spanIn } = options;

  const empty = { panels: [], effectivelyIdentical: false };
  if (!(innerEdgeIn > 0) || !(outerEdgeIn > 0) || !(spanIn > 0)) {
    return { ...empty, refusal: "This facet has no edges or no span to divide." };
  }
  if (outerEdgeIn < innerEdgeIn) {
    return { ...empty, refusal: "The outer edge of a ring facet cannot be shorter than its inner edge." };
  }
  /* ⚠ Every panel on a ring reaches the full width by construction — that
     is Scheme B's whole rule — so there is no dividing this facet into
     shorter ones. Either the ring is narrower or the pitch is shallower. */
  if (spanIn > maxLengthIn + 1e-9) {
    return {
      ...empty,
      refusal:
        `Every panel on a ring reaches the full width of the ring, and across this facet that is ` +
        `${(spanIn / 12).toFixed(1)}ft up the slope — longer than the ${(maxLengthIn / 12).toFixed(0)}ft ` +
        `maximum panel the shop will build. A ring roof panel's length is its own width divided by the cosine of ` +
        `the pitch, so what gives is a narrower ring or a shallower pitch; it cannot be split, because a panel ` +
        `that stops short of either wall leaves its joist hanging.`,
    };
  }

  /* The outer edge sets the floor on the count (no panel wider than the
     maximum) and the inner edge sets the ceiling (none narrower than the
     minimum). A ring that taper enough squeezes the two together. */
  const fewest = Math.ceil(outerEdgeIn / maxWidthIn - 1e-9);
  const most = Math.floor(innerEdgeIn / minWidthIn + 1e-9);
  if (fewest > most) {
    return {
      ...empty,
      refusal:
        `This facet tapers too hard to divide: its ${outerEdgeIn.toFixed(2)}in outer edge needs at least ` +
        `${fewest} panels to stay under ${maxWidthIn}in, but its ${innerEdgeIn.toFixed(2)}in inner edge allows ` +
        `at most ${most} before they drop under ${minWidthIn}in. A narrower ring, or a different maximum, is ` +
        "what gives.",
    };
  }

  /* The fewest panels that fit — widest panels, least fabrication, and the
     closest this ever gets to the 4ft module the rest of the building uses. */
  const count = fewest;
  const innerWidths = divideOnEighthGrid(innerEdgeIn, count);
  const outerWidths = divideOnEighthGrid(outerEdgeIn, count);

  /* ⚠ **THE OUTER EDGE DOES NOT START WHERE THE INNER ONE DOES**, and
     measuring both from zero is what shifted the whole fan by half the
     taper. On an isosceles facet the outer edge overhangs by half the
     difference at each end. */
  const outerStartOffsetIn = options.outerStartOffsetIn ?? -(outerEdgeIn - innerEdgeIn) / 2;

  const panels: TaperedRingPanel[] = [];
  let innerAtIn = 0;
  let outerAtIn = 0;
  for (let index = 0; index < count; index++) {
    const innerWidthIn = innerWidths[index]!;
    const outerWidthIn = outerWidths[index]!;
    /* Both ends in ONE frame — the facet's own, measured along the inner
       edge from its start — so the lean of each side edge is the difference
       between where it stands at the two ends. */
    const outerLeftIn = outerStartOffsetIn + outerAtIn;
    const outerOffsetIn = outerLeftIn - innerAtIn;
    panels.push({
      index,
      innerWidthIn,
      outerWidthIn,
      innerAtIn,
      outerAtIn,
      outerOffsetIn,
      startRakeDeg: (Math.atan2(outerOffsetIn, spanIn) * 180) / Math.PI,
      endRakeDeg: (Math.atan2(outerOffsetIn + outerWidthIn - innerWidthIn, spanIn) * 180) / Math.PI,
    });
    innerAtIn += innerWidthIn;
    outerAtIn += outerWidthIn;
  }

  const widest = Math.max(...panels.map((p) => p.outerWidthIn));
  const narrowest = Math.min(...panels.map((p) => p.outerWidthIn));
  const innerSpread = Math.max(...innerWidths) - Math.min(...innerWidths);

  return {
    panels,
    refusal: null,
    effectivelyIdentical: widest - narrowest <= 0.125 + 1e-9 && innerSpread <= 0.125 + 1e-9,
  };
}
