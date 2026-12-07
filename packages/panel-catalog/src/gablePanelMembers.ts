import { standardPanelHeightIn } from "./data";
import type {
  PanelComponentSchema,
  PanelMember,
  PanelSpacePoint2D,
} from "./componentSchema";
import {
  LUMBER_SPECIES_GRADE,
  PLATE_2X4_THICKNESS_IN,
  PLATE_2X4_WIDTH_IN,
  PLATE_END_CLEARANCE_IN,
  SKIN_PLY_SPEC,
  SKIN_THICKNESS_IN,
  GIRT_WEB_THICKNESS_IN,
  braceLongestEdgeIn,
  LEGACY_GIRT_STYLE,
  buildGirtRows,
  type GirtStyle,
  buildNailer,
  NAILER_LENGTH_DEFICIT_IN,
  NAILER_WIDTH_IN,
  plumbEndedSlopedBoardCornersIn,
  cutRingGirtsAroundVerticals,
  girtRowTopAboveCentreIn,
  centreNailerStudSpansIn,
  MAX_STUD_SPACING_IN,
} from "./panelMemberHelpers";
import {
  NO_PANEL_PLAN_MITRE,
  type PanelPlanMitre,
  type PlanMitreRefusal,
  gableGirtRowFitsMitredSpan,
  hasPanelPlanMitre,
  mitredPostsForBand,
  mitrePanelMembersInPlan,
  panelPlanMitreClearXRangeIn,
  panelPlanMitreFits,
} from "./panelPlanMitre";

/**
 * ⚠ **How many girts a gable panel gets, and where — measured off its
 * SHORT edge, not its tall point.**
 *
 * > *"If the shorter height of a stud on a Gable end panel is less than 2',
 * > then no girts are needed. I am seeing a lot of girts/noggings very close
 * > to each other on gable end panels. If the shorter stud length (or really
 * > from bottom of panel to top tip of shorter stud member) is between 2-3',
 * > then one girt should be placed, it's top height flush with the lower
 * > butt corner of that shorter stud. Gable end panels 3'+ should follow the
 * > typical girt rules (one for every 3' or less so that there are no spaces
 * > that are 3' that aren't braced laterally. Whatever the top height of the
 * > pointy tall end of a Gable end panel is is less relevant for this
 * > equation."* — Tommy, 2026-11-01
 *
 * This replaces a flat `GABLE_GIRT_ROW_COUNT = 2` — two rows spread evenly
 * over the short stud whatever its length, which is exactly why he was
 * seeing *"a lot of girts/noggings very close to each other"*: on a tile
 * whose short edge is 10in, two rows land 3in apart.
 *
 * ⚠ **The driver is the SHORT edge and he said so twice** — "the shorter
 * height of a stud", and then "whatever the top height of the pointy tall
 * end ... is less relevant". A gable tile's two edges can differ by feet,
 * and bracing the short side is what the girt is for.
 *
 * ⚠ **The middle band's girt is placed against a real feature, not a
 * fraction**: its TOP (the web's top face, since the web rests on the bars)
 * is flush with the short stud's lower butt corner. Everything above 3ft
 * falls back to the even spread every other panel uses, sized so no unbraced
 * span exceeds 3ft.
 */
export const GABLE_GIRT_NONE_BELOW_IN = 24;
export const GABLE_GIRT_SINGLE_MAX_IN = 36;
/** The standard rule's own ceiling: *"one for every 3' or less so that there
 * are no spaces that are 3' that aren't braced laterally."* */
export const GABLE_GIRT_MAX_UNBRACED_SPAN_IN = 36;

export interface GableGirtPlan {
  rowCount: number;
  /** Non-null only in the 2ft-3ft band, where the one row is placed against
   * the short stud's own top rather than at a fraction of the span. */
  centerZsIn: number[] | null;
}

/**
 * `shortStudSpanIn` is the SHORTER edge's stud span — bottom skin to the top
 * of that stud, which is his *"from bottom of panel to top tip of shorter
 * stud member"* less the bottom skin he measures from.
 */
export interface GableGirtClearance {
  /**
   * The highest z any member of the row may reach — the underside of the
   * sloped top plate at its own LOW end, which is the lowest point of the
   * lowest board above the girt.
   */
  maxRowTopZIn: number;
  /** How far the row's tallest member stands above its centre, per style —
   *  see `girtRowTopAboveCentreIn`. */
  rowTopAboveCentreIn: number;
}

export function gableGirtPlan(
  shortStudSpanIn: number,
  clearance?: GableGirtClearance,
): GableGirtPlan {
  /* His measurement starts at the BOTTOM OF THE PANEL, which is the outside
     of the bottom skin, while the stud starts on top of it. */
  const fromPanelBottomIn = SKIN_THICKNESS_IN + shortStudSpanIn;
  if (!(shortStudSpanIn > 0)) return { rowCount: 0, centerZsIn: null };
  if (fromPanelBottomIn < GABLE_GIRT_NONE_BELOW_IN)
    return { rowCount: 0, centerZsIn: null };
  if (fromPanelBottomIn <= GABLE_GIRT_SINGLE_MAX_IN) {
    /* ⚠ Solved backwards from the TOP, because that is what he specified. */
    const studTopZIn = SKIN_THICKNESS_IN + shortStudSpanIn;
    /**
     * ⚠ **THE ROW DROPS TO CLEAR THE SLOPED TOP PLATE — his call, 2026-11-14.**
     *
     * Flush with the short stud's butt corner put the row's top exactly where
     * the plate's own low end already is: the plate descends into that same
     * corner, so the two were in the same place for every tile whose short
     * edge is under about 3ft, in BOTH gable orientations and in all three
     * girt styles. The 96in overlap gate never sampled a tile that short.
     *
     * > *"It doesn't necessarily matter where girts are. As long as they are
     * > spaced every 3 ft or less they most certainly can be less to
     * > accommodate space for the top."* — Tommy, 2026-11-14
     *
     * So the flush rule gives way and the spacing rule governs, which costs
     * nothing: one row inside a span of 3ft or less leaves both gaps under
     * 3ft wherever it sits. The drop is the plate's own vertical thickness
     * plus the skin's, measured rather than named, so it follows the pitch.
     *
     * ⚠ The 3ft-and-up branch below needs no clamp and is deliberately not
     * given one: `ceil(span / 36) − 1` rows spread evenly put the topmost row
     * at least 18in below the stud top, against a drop of under 2in at any
     * pitch. A clamp there could only bunch rows for no reason.
     */
    const rowTopZIn = Math.min(studTopZIn, clearance?.maxRowTopZIn ?? Infinity);
    /* A row's top face is its own tallest member's, which the plywood web,
       the 2x6 blocking and the ring each reach differently. Defaults to the
       web — what this app built before girts had styles. */
    const topAboveCentreIn =
      clearance?.rowTopAboveCentreIn ??
      PLATE_2X4_THICKNESS_IN / 2 + GIRT_WEB_THICKNESS_IN;
    const centerZIn = rowTopZIn - topAboveCentreIn;
    /* A row cannot hang below the bottom skin. Below ~2.75in of stud there
       is no room for one at all, and that is already inside the "no girts"
       band — this is a floor, not a second rule. */
    if (centerZIn - PLATE_2X4_THICKNESS_IN / 2 <= SKIN_THICKNESS_IN)
      return { rowCount: 0, centerZsIn: null };
    return { rowCount: 1, centerZsIn: [centerZIn] };
  }
  /* 3ft and up: the ordinary rule. n rows spread evenly leave n+1 gaps of
     span/(n+1), so the smallest n with every gap at or under 3ft is
     ceil(span / 36) - 1. */
  return {
    rowCount: Math.max(
      0,
      Math.ceil(shortStudSpanIn / GABLE_GIRT_MAX_UNBRACED_SPAN_IN) - 1,
    ),
    centerZsIn: null,
  };
}

/**
 * Rip angle/length for a Gable End Panel's sloped top plate + top skin
 * (Tommy: "the plywood of the top plate should also be called out what
 * angle and length it should be ripped at") — pure trig off the two edge
 * heights, kept independent of the member-geometry builder so a UI can
 * show this callout without building full member geometry first.
 * `leftHeightIn`/`rightHeightIn` are the panel's own real edge heights at
 * local x=0 and x=widthIn respectively — either can be the taller one
 * (see buildGablePanelMembers's own doc comment on why order matters here
 * now). `angleDeg` is signed (positive = rising left-to-right); callers
 * that only want the physical rip magnitude (e.g. a shop-drawing callout,
 * where the cut is the same either way) should take `Math.abs()` of it.
 */
export function computeGableRipCallout(
  widthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
): { angleDeg: number; lengthIn: number } {
  const riseIn = rightHeightIn - leftHeightIn;
  return {
    angleDeg: (Math.atan2(riseIn, widthIn) * 180) / Math.PI,
    lengthIn: Math.hypot(widthIn, riseIn),
  };
}

/**
 * The 4 corner studs, left edge pair + right edge pair.
 *
 * ⚠ **The top is a REAL rake cut now, not a plain box.** It used to be
 * *"angle-cut top simplified to a plain box (not a true bevel)"*, which on a
 * 4:12 roof leaves the stud's flat top crossing the sloped skin above it by
 * half an inch over its own 1 1/2in — one corner buried in the skin and the
 * other hanging under a gap. Tommy, 2026-11-01, with a sketch: *"The corners
 * of the gable end panels are not plumb cut... This applies to any gable or
 * inclined panel."*
 *
 * The two SIDES stay plumb (a stud is vertical) and the TOP follows the
 * underside of the top skin across the stud's own thickness, so the stud and
 * the skin meet on a line instead of crossing. `topUndersideAtXIn` is handed
 * in rather than derived here, so the stud, the plates and the skin are all
 * reading one roofline.
 */
function buildGableCornerStuds(
  widthIn: number,
  depthIn: number,
  leftStudSpanIn: number,
  rightStudSpanIn: number,
  /** The top skin's underside at a panel x AND a panel depth — see
   *  `topUndersideAtIn`. A stud reads it at its own depth, which is what
   *  makes a compound bevel land on the stud instead of over it. */
  topUndersideAtIn: (xIn: number, yIn: number) => number,
  /** Rise of the top plane per inch of depth. 0 on a box. */
  crossSlope: number,
  /**
   * ⚠ **The panel's mitred plan ends — why an end post MOVES rather than
   * being cut.**
   *
   * > *"Sheets and plates follow it; the sticks stay square and slide inboard
   * > until they clear."* — Tommy, 2026-11-16, asked how a 22½° octagon
   * > corner is framed.
   *
   * Measured before that question was put to him: an end post stands at
   * x 0 to 1½ in through 3½ in of depth, and cutting it to a 22½° mitre
   * leaves **0.051in of it at its deep face**. That is not a part. So it
   * slides, square, by whatever its OWN wythe needs — 1.449in for the
   * exterior one and 6.420in for the interior one on a 15½ in wall, which is
   * why the two wythes' end posts stop lining up with each other. That is
   * what a mitre means.
   *
   * ⚠ **It has to happen HERE and not in the general plan-mitre pass**: a
   * gable post's top is cut to the roof plane at its own x, so moving it
   * without re-reading the plane would leave the top at the height it had
   * further along the rake — 0.34in out on a 16ft Octagon facet, and
   * invisible in elevation.
   */
  planMitreIn: PanelPlanMitre,
): PanelMember[] {
  const cornerYs = [0, depthIn - PLATE_2X4_WIDTH_IN];
  const heights = [leftStudSpanIn, rightStudSpanIn];
  const edgeLabels = ["left", "right"];
  const members: PanelMember[] = [];
  let idx = 0;
  for (const yIn of cornerYs) {
    /* This wythe's own clear window: the tighter of its two depth faces,
       because a post 3 1/2in deep is clear of the cut only once its deeper
       face is. */
    const posts = mitredPostsForBand(
      planMitreIn,
      widthIn,
      depthIn,
      yIn,
      yIn + PLATE_2X4_WIDTH_IN,
      PLATE_2X4_THICKNESS_IN,
    );
    const cornerXs: [number, number] = [posts.leftXIn, posts.rightXIn];
    for (let side = 0; side < 2; side++) {
      idx++;
      /* ⚠ No stud where the panel has no height for one. The ids stay with
         their own corner (idx still advances), so `stud_corner_3` means the
         same corner whether or not its neighbour exists. */
      if (!(heights[side]! > 0)) continue;
      const nearXIn = cornerXs[side]!;
      const farXIn = nearXIn + PLATE_2X4_THICKNESS_IN;
      /* ⚠ **A STUD'S TOP FOLLOWS THE PLANE AND ITS BOTTOM DOES NOT**, which
         is why this reads the two depth faces separately instead of shearing
         the whole board. A uniform shear tipped the bottom too and pushed the
         stud through the bottom skin — see `trapezoidFarCornersIn`. */
      const centreDepthIn = yIn + PLATE_2X4_WIDTH_IN / 2;
      /* Every top corner this post can have: its own two x's, each read at
         each of its two depth faces — four on a compound cut, two when the
         top is not bevelled. */
      const topZsIn = [yIn, yIn + PLATE_2X4_WIDTH_IN].flatMap((atDepthIn) => [
        topUndersideAtIn(nearXIn, atDepthIn),
        topUndersideAtIn(farXIn, atDepthIn),
      ]);
      /**
       * ⚠ **NO POST WHERE THE LID IS BELOW THE FLOOR.**
       *
       * This replaces a `Math.max(SKIN_THICKNESS_IN, …)` on each corner,
       * which took a corner the plane put UNDER the bottom skin's top face
       * and lifted it to that face — drawing a 1 1/2in triangular scrap of
       * 2x4 inside the plywood above it. The band is exact and it is a
       * function of the RAKE alone: a low edge in
       * `(1.5, SKIN_THICKNESS_IN + SKIN_THICKNESS_IN / cos(rake)]`, measured
       * to 0.005in at five pitches. That is 1.500–1.541in at the 4:12
       * default, 1.500–1.811in at 12:12 and 1.500–2.427in at 24:12.
       *
       * ⚠ **It is the SLOPE that reaches it, and no gable case in
       * `memberOverlap.test.ts` had ever varied one** — every gable in that
       * sweep rises a fixed 24in over a fixed 48in width, so the band it
       * needed was 0.089in wide and sat between two steps of the grid.
       *
       * Nothing is invented here: below 1 1/2in of edge there has never been
       * a post at this corner (`heights[side] > 0` above), because the stud
       * span is the edge less its own two skins. This extends that same rule
       * to the whole region where the plane leaves no room for one, rather
       * than giving the post a height the roof does not. The low corner is
       * then the two skins and the tapered `merged_plate` wedge inboard of
       * the post line, which is untouched.
       */
      if (!(Math.min(...topZsIn) > SKIN_THICKNESS_IN)) continue;
      const faceCornersIn = (atDepthIn: number) => {
        const nearTopZIn = topUndersideAtIn(nearXIn, atDepthIn);
        const farTopZIn = topUndersideAtIn(farXIn, atDepthIn);
        return [
          { xIn: nearXIn, zIn: SKIN_THICKNESS_IN },
          { xIn: farXIn, zIn: SKIN_THICKNESS_IN },
          { xIn: farXIn, zIn: farTopZIn },
          { xIn: nearXIn, zIn: nearTopZIn },
        ] as [
          PanelSpacePoint2D,
          PanelSpacePoint2D,
          PanelSpacePoint2D,
          PanelSpacePoint2D,
        ];
      };
      const cornersIn = faceCornersIn(yIn);
      const farFaceCornersIn = faceCornersIn(yIn + PLATE_2X4_WIDTH_IN);
      /* The long point over BOTH faces. ⚠ It carries no `> 0` guard of its
         own any more: the guard above puts every one of these corners above
         the bottom skin, so the highest of them is above it too. */
      const longPointIn = Math.max(...topZsIn) - SKIN_THICKNESS_IN;
      members.push({
        memberId: `stud_corner_${idx}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        /* ⚠ The LONG POINT, the way every other angle-cut member in this app
           is dimensioned — a shop cuts to the long point and reads the angle
           off the note. */
        actualDimsIn: {
          thicknessIn: PLATE_2X4_THICKNESS_IN,
          widthIn: PLATE_2X4_WIDTH_IN,
          lengthIn: longPointIn,
        },
        orientation: "vertical",
        position: {
          xIn: nearXIn,
          yIn: centreDepthIn,
          zIn: SKIN_THICKNESS_IN,
          rotationDeg: 0,
          trapezoidCornersIn: cornersIn,
          /* A stud stands on its 1 1/2in thickness and runs 3 1/2in through
             the panel — see `trapezoidDepthIn`. */
          trapezoidDepthIn: PLATE_2X4_WIDTH_IN,
          ...(crossSlope !== 0 && { trapezoidFarCornersIn: farFaceCornersIn }),
        },
        role: "stud",
        qty: 1,
        notes:
          `${edgeLabels[side]} edge — bottom is a square cut flush to the bottom plate; top is cut to the roof rake ` +
          `so it lands flush on the underside of the top skin.` +
          (Math.abs(nearXIn - (side === 0 ? 0 : widthIn - PLATE_2X4_THICKNESS_IN)) > 1e-9
            ? ` This post is SQUARE-CUT and stands ${nearXIn.toFixed(3)}in in from the panel's ` +
              `${side === 0 ? "left" : "right"} end, clear of that end's mitre — the sheets and plates take the angle.`
            : "") +
          (crossSlope === 0
            ? ""
            : ` That top is a COMPOUND cut: also bevel it ` +
              `${((Math.atan(Math.abs(crossSlope)) * 180) / Math.PI).toFixed(2)}deg across the stud's 3 1/2in depth, ` +
              `${(Math.abs(crossSlope) * PLATE_2X4_WIDTH_IN).toFixed(3)}in of fall from one face to the other.`),
      });
    }
  }
  return members;
}

/**
 * Every physical member of a Gable End Panel (Tommy): a Standard Panel
 * core whose top is cut at the roof pitch instead of flat — trapezoidal
 * envelope, not rectangular. The left/right edge heights are supplied
 * directly per instance; no roof/ridge system exists yet to derive them
 * from automatically (see the gable-multistory-roof-strategy memory —
 * that auto-derivation from a roof pitch + bottom-of-truss height is the
 * long-term target).
 *
 * Bottom skin/plates are flat and unchanged from a Standard Panel. The 2
 * edge stud pairs each get their own height with an angle-cut top
 * (simplified to a plain box, not true beveled geometry). The top plate
 * 2x4s and top skin run the full sloped rip length, modeled as tilted
 * ("diagonal") members using the same convention as the Braced Panel's
 * brace.
 *
 * Girt rows and the optional nailer use the SHORTER edge's (more
 * conservative) stud span for vertical spacing/length, whichever end that
 * actually is — a real gable panel's taller-edge side may need additional
 * fill rows, not modeled here. Flag for refinement, same as the Braced
 * Panel's own draft status.
 */
/** A Gable End Panel is a short add-on cap sitting above the wall's own
 * eave line, not a full-height wall panel — Tommy: "gable panels...can be
 * up to 8' tall." `leftHeightIn`/`rightHeightIn` are this panel's own real
 * height at local x=0 and x=widthIn respectively — already relative to the
 * eave line (a caller subtracts the roofline's own base height before
 * calling this), and already relative to true world position (a caller
 * placing this panel at a real wall position must NOT reorder these into
 * "low then high" — a tile whose real roofline descends left-to-right
 * (e.g. one to the right of a single peak) needs `leftHeightIn >
 * rightHeightIn` here, or the built panel ends up mirrored: physically
 * correct in isolation, but facing the wrong way once placed in the real
 * scene). Either can be the taller one — there is no ordering
 * requirement. */
/**
 * ⚠ **SUPERSEDED 2026-11-13: it is the MAIN STORY PANEL HEIGHT, not 8ft.**
 *
 * > *"Also gable end panels I noticed aren't trapezoid above a certain point.
 * > Maybe there's a threshold or I remember putting some setting in the make
 * > them flat…? They should be trapezoid and can be up the height of the main
 * > story panels."* — Tommy, 2026-11-13
 *
 * This was `96` on his earlier *"gable panels…can be up to 8' tall"*, and the
 * 8ft was doing two jobs: a real fabrication ceiling AND the point at which
 * `capGableTileHeights` flattens a tile's top and hands the remainder to a
 * vertical filler. So a gable steeper or wider than 8ft of rise stopped being
 * a trapezoid and became a flat-topped box with a filler above it — which is
 * the *"aren't trapezoid above a certain point"* he is describing.
 *
 * His new figure raises both: a gable panel may be built as tall as a wall
 * panel. Read from `standardPanelHeightIn` rather than written as 120, so the
 * two cannot drift — it is the same number the ground floor's own panels are
 * built at, which is what *"the height of the main story panels"* says.
 *
 * ⚠ It does NOT follow a custom `wallHeightFt`. A project whose walls are set
 * to 12ft still caps its gables at the catalog's standard panel height. That
 * is the narrower reading of his words and the one that needs no new
 * plumbing; if he wants it to track the project's own wall height, this
 * becomes a parameter the caller supplies, the way `girtStyle` already is.
 */
export const GABLE_PANEL_MAX_HEIGHT_IN = standardPanelHeightIn.value;

/**
 * The 8ft ceiling this carried until 2026-11-13, kept only so a loader can
 * recognise a stored project that was pinned at it and raise that project to
 * the new ceiling. Not a limit any more — nothing builds against it.
 */
export const LEGACY_GABLE_PANEL_MAX_HEIGHT_IN = 96;

/** ⚠ The floor, and it is a GEOMETRIC one rather than a fabrication
 * judgement: a Gable End Panel's studs span its height less its two 3/4in
 * skins, so under 1 1/2in they are negative. Not a minimum anyone chose —
 * the smallest height at which the panel this builder makes still exists. */
export const GABLE_PANEL_MIN_HEIGHT_IN = 2 * SKIN_THICKNESS_IN;

/**
 * ⚠ **The buildable test, in ONE place instead of at every call site.**
 *
 * `buildGablePanelMembers` THROWS on a panel whose taller edge cannot carry
 * its own two skins, and that throw lands inside a `useMemo` and takes the
 * page down rather than one panel. The 2026-10-31 crash was fixed in the
 * builder; the 2026-11-13 one survived it *because the clamp lived at a call
 * site*, and on 2026-11-14 a third call site was found the same way — the
 * moment gable windows started being auto-spawned, a window whose head
 * reaches its own roofline leaves a cap of no height, which is a legitimate
 * answer and not an error.
 *
 * So: ask here. `null` means there is genuinely no panel to build. A caller
 * that wants the refusal's REASON still calls the builder directly.
 */
export function buildGablePanelMembersIfBuildable(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  includeNailer: boolean,
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
  topCrossRiseIn = 0,
  /** See `buildGablePanelMembers`' own parameter. Forwarded, not re-derived. */
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
): PanelMember[] | null {
  /* ⚠ The TALLEST CORNER of the top plane, not the taller edge: a compound
     bevel lifts one depth face above the other, so on an octagon facet the
     two numbers differ by the full cross rise. */
  if (
    gableTallestCornerIn(leftHeightIn, rightHeightIn, topCrossRiseIn) <
    GABLE_PANEL_MIN_HEIGHT_IN
  )
    return null;
  return buildGablePanelMembers(
    widthIn,
    depthIn,
    leftHeightIn,
    rightHeightIn,
    includeNailer,
    girtStyle,
    topCrossRiseIn,
    planMitreIn,
  );
}

/**
 * The top plane's highest and lowest corner, which is what the fabrication
 * floor and ceiling have to be judged against once the top is a PLANE rather
 * than a line.
 *
 * `leftHeightIn`/`rightHeightIn` are read at the panel's EXTERIOR face
 * (member-space y = 0, the reference face everything in this app measures
 * from), and `topCrossRiseIn` is how much higher the plane stands at the
 * INTERIOR face. Signed: on a 16ft Octagon shed the NE facet's interior face
 * is 3.653in LOWER and the SE facet's is 3.653in higher.
 */
export function gableTallestCornerIn(
  leftHeightIn: number,
  rightHeightIn: number,
  topCrossRiseIn: number,
): number {
  return Math.max(leftHeightIn, rightHeightIn) + Math.max(0, topCrossRiseIn);
}

export function gableShortestCornerIn(
  leftHeightIn: number,
  rightHeightIn: number,
  topCrossRiseIn: number,
): number {
  return Math.min(leftHeightIn, rightHeightIn) + Math.min(0, topCrossRiseIn);
}

/**
 * ⚠ **The dip of a gable's top plane, which is the ROOF'S OWN PITCH on every
 * facet — not the rake you see in elevation.**
 *
 * A wall at an angle to the roof's fall splits that fall between its length
 * and its depth: a 16ft Octagon facet at 4:12 rakes 2.83:12 along the wall
 * and falls 2.83:12 across its depth, and `hypot` of the two is 4:12 again.
 * Every thickness-to-vertical conversion in the top assembly has to use THIS
 * angle; using the rake alone is the same class of error as the 2026-10-31
 * perpendicular-vs-vertical bug, and on a diagonal facet it is 7x larger.
 */
export function gableTopPlaneDipRad(
  rakeSlope: number,
  crossSlope: number,
): number {
  return Math.atan(Math.hypot(rakeSlope, crossSlope));
}

/**
 * ⚠ **Does this tile's top plate run down into its bottom plate at either
 * depth face?** — the test that decides whether a dual bevel can be carried.
 *
 * True means the tile is in the merge band, where the top and bottom plates
 * already want the same wood (see `mergedPlate`). That merge is solved along
 * the panel's WIDTH only, so a bevel through the DEPTH would need a wedge
 * tapered both ways — a part nobody has specified.
 *
 * Exported so the decision can be asked for without building a panel, and so
 * it can be tested on its own.
 */
export function gableTopDivesIntoBottom(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  /** ⚠ The cross RISE in inches, exactly as `buildGablePanelMembers` takes
   *  it — not a slope. The two took different units for an hour and the test
   *  that caught it looked like a geometry failure, not a unit one. */
  topCrossRiseIn: number,
): boolean {
  if (!(widthIn > 0) || !(depthIn > 0)) return false;
  const crossSlope = topCrossRiseIn / depthIn;
  const rakeSlope = (rightHeightIn - leftHeightIn) / widthIn;
  const cos = Math.cos(gableTopPlaneDipRad(rakeSlope, crossSlope));
  const bottomPlateTopZIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const lowXIn = leftHeightIn <= rightHeightIn ? PLATE_END_CLEARANCE_IN : widthIn - PLATE_END_CLEARANCE_IN;
  const undersideAt = (atDepthIn: number) =>
    leftHeightIn +
    rakeSlope * lowXIn +
    crossSlope * atDepthIn -
    (SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN) / cos;
  /**
   * ⚠ **THE TWO DEPTH FACES, NOT THE TWO WYTHES' MIDDLES — 2026-12-06.**
   *
   * `buildGablePanelMembers`' own doc for this guard has always said the
   * bevel is carried *"only while the top assembly clears the bottom one at
   * BOTH depth faces"*. This line read the wythes' CENTRE depths instead, and
   * a top plate is `PLATE_2X4_WIDTH_IN` across: under a cross tilt its outer
   * depth face hangs `(PLATE_2X4_WIDTH_IN / 2) x crossSlope` lower than its
   * centre — 0.41in on a 4:12 octagon facet. So a tile whose centre line
   * cleared by less than that was told it could carry the bevel, and then
   * drew `top_plate_2x4_ext` through `bottom_plate_2x4_ext`.
   *
   * ⚠ **It was reachable, which is why this is a fix and not a tidy-up.**
   * Swept over every octagon the app can draw (8–40ft in 3/16in steps,
   * pitches 2–12, shed and peaked, tiled and mitred as `page.tsx` composes
   * them): **225 of 83,589 bevelled gable tiles** had the pair overlapping,
   * on a 9ft 9in octagon at 3:12 and on three size bands at 2:12. The band
   * of low edges it let through is a fraction of an inch wide and sits at
   * **4.15–4.56in** at 4:12 where the cross rise is positive and
   * **7.80–8.22in** where it is negative — exactly where a facet's last
   * tile before the eave lives. `gableCompoundBevel.test.ts` pins it at four
   * pitches; it widens and climbs with the tilt (3.77–5.01in and
   * 14.73–15.97in at 12:12).
   *
   * Sampling `[0, depthIn]` is the whole top assembly's lowest corner: each
   * wythe's plate band runs to one of those two faces, so the lower wythe's
   * own outer face is read exactly rather than approximated.
   *
   * ⚠ **Tommy's call, 2026-12-06, asked with the 225 in hand:** build such
   * a tile SQUARE-TOPPED, as every gable was before 2026-11-16, rather than
   * specifying the two-way tapered wedge. The Review Log entry that names
   * refused tiles covers these with no change — it reads this same function.
   */
  return [0, depthIn].some((y) => undersideAt(y) < bottomPlateTopZIn);
}

export function buildGablePanelMembers(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  includeNailer: boolean,
  /** The project's girt style. Defaults to `LEGACY_GIRT_STYLE`, which is what
   * this app built before girts had styles — never to the project default,
   * so an un-taught call site draws a stale panel rather than a wrong one. */
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
  /**
   * ⚠ **THE SECOND BEVEL: how much higher the top plane stands at the
   * panel's INTERIOR face than at its exterior one.** Signed, inches.
   *
   * > *"You're right, it is not flush for the roof at the top, can we make
   * > the top of Gable and dual beveled So that the roof can meet it?"* —
   * > Tommy, 2026-11-16
   *
   * The panel's top has always been a straight rake between
   * `leftHeightIn` and `rightHeightIn`, which is the whole top only where
   * the roof is level across the wall's depth. That is true for every wall
   * of a box and false for most walls of an octagon: measured on the 16ft
   * Octagon shed at 4:12, four of the six facets carrying a gable row
   * needed 3.653in of fall across their 15 1/2in depth and got none, so
   * the roof could not sit on them.
   *
   * Asked how the shop should make the compound top, he chose to **rip the
   * gable's own top** on a compound setting over adding a tapered bevel
   * plate above a square-topped panel. So the top skin, both top plates and
   * every stud under them carry it, and their notes give the second angle
   * and its fall.
   *
   * ⚠ **Defaults to 0, which is byte-identical to every gable this app has
   * ever built** — and 0 is the right answer for a box, not a stand-in for
   * an unknown.
   */
  topCrossRiseIn = 0,
  /**
   * ⚠ **THE PLAN MITRE: this panel's ends cut on an angle in PLAN, so two
   * walls meeting at an octagon corner stop sharing wood.**
   *
   * > *"The octagon Gable pieces need to be cut like octagon corners."* —
   * > Tommy, 2026-11-16
   *
   * Measured on the 16ft Octagon before any of it was built: every corner
   * rakes **22.50deg**, the short face pulls back **6.4203in** on a 15 1/2in
   * wall, and until it does the two facets' rows **share 99.51 in^2 of plan
   * area at each of the eight corners** — exactly the two mitre triangles
   * nobody was cutting.
   *
   * See `PanelPlanMitre` for which pieces follow the angle (sheets and
   * plates) and which slide in square (every stick), and for the measurement
   * that ruled out cutting the posts.
   *
   * ⚠ **Defaults to nothing cut back, which is byte-identical to every
   * panel this app has ever built** — and that is the right answer for a box,
   * not a stand-in for an unknown.
   */
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
): PanelMember[] {
  return buildGablePanelMembersReportingMitre(
    widthIn,
    depthIn,
    leftHeightIn,
    rightHeightIn,
    includeNailer,
    girtStyle,
    topCrossRiseIn,
    planMitreIn,
  ).members;
}

/**
 * ⚠ **The same panel, plus anything the plan mitre could not be applied to.**
 *
 * `buildGablePanelMembers` drops those members — a piece the cut leaves
 * nothing of is not a piece — and a dropped member is the failure mode that
 * hides, because the panel still draws and still prices. The whole-tile
 * `panelPlanMitreFits` guard is what a human reads; this is what the test
 * sweep reads, so "nothing slips past that guard" is pinned rather than
 * asserted.
 */
export function buildGablePanelMembersReportingMitre(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  includeNailer: boolean,
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
  topCrossRiseIn = 0,
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
): { members: PanelMember[]; refusals: PlanMitreRefusal[] } {
  /**
   * ⚠ **A panel too short to be mitred is built SQUARE, and says so.**
   *
   * Once both end posts have slid in there has to be somewhere for them to
   * stand; below `MIN_MITRED_INTERIOR_LENGTH_IN` there is not. The same shape
   * of decision as `gableTopDivesIntoBottom` above — refuse the feature,
   * build the panel this app already built, and report it where a human will
   * meet it rather than drawing a part nobody can make.
   *
   * ⚠ **A refused tile leaves its corner's overlap in place.** The Review
   * Log entry has to say that, because a tile quietly built square beside
   * mitred neighbours reads as correct.
   */
  const planMitre = panelPlanMitreFits(planMitreIn, widthIn, depthIn)
    ? planMitreIn
    : NO_PANEL_PLAN_MITRE;
  /* ⚠ The highest and lowest CORNERS of the top plane. With a cross rise the
     taller EDGE is no longer the panel's tallest point. */
  const tallerHeightIn = gableTallestCornerIn(
    leftHeightIn,
    rightHeightIn,
    topCrossRiseIn,
  );
  /** Rise of the top plane per inch of depth, as ASKED for. */
  const requestedCrossSlope = depthIn > 0 ? topCrossRiseIn / depthIn : 0;
  /**
   * ⚠ **A TILE THAT RUNS OUT CANNOT CARRY A BEVEL, and it says so instead of
   * drawing one.**
   *
   * Where a gable tile tapers toward nothing, its sloped top plate already
   * runs down through its own bottom plate and the pair becomes one tapered
   * board — *"Let two plates become one board."* (Tommy, 2026-11-14). That
   * merge is solved along the panel's WIDTH. Tilt the top through the depth as
   * well and the same collision arrives at one depth face and not the other,
   * so the part the shop would need is a wedge tapered in two directions at
   * once. Nobody has specified that part.
   *
   * Measured before this guard: four gable tiles on the 16ft Octagon appeared
   * in the Review Log as *"two members in the same volume — not buildable as
   * drawn"*, on a building that had none before the bevel.
   *
   * So the bevel is carried only while the top assembly clears the bottom one
   * at BOTH depth faces across the whole plate run. Below that the tile is
   * built exactly as it was before 2026-11-16 — flat across its depth — and
   * `gableBevelRefusedReason` says why, in the member's own note. On the 16ft
   * Octagon it is the last tile of the SE and SW facets.
   *
   * ⚠ **WHAT A SQUARE TOP ACTUALLY LEAVES — measured 2026-12-06, and it is
   * not "an inch or two".** This comment used to excuse the cost by saying the
   * roof above such a tile is within an inch or two of the eave. Its HEIGHT is;
   * the GAP under the roof is not. `topAtIn` reads the plane at the panel's
   * exterior face (`yIn = 0`) and `crossSlope = 0` carries that one height
   * across the whole depth, so the exterior face lands flush and the entire
   * mismatch collects at the interior one.
   *
   * Swept over every drawable octagon (8–40ft in 3/16in steps × pitches 2–12
   * × shed and peaked), every tile this gate refuses has its cross rise in
   * the SAME direction — the roof higher INSIDE, on all of them, by
   * **1.83–2.74in** across the 15 1/2in depth, on tiles 3.82–4.35in tall at
   * the low edge and 24–37in wide. **None go the other way**, so a square top
   * never stands proud of the roof; it leaves a wedge of air opening inward.
   *
   * ⚠ That wedge is the part Tommy declined to specify on 2026-11-16 when he
   * chose to rip the gable's own top rather than add a tapered plate above a
   * square-topped panel. It is open whether anything fills it: if the roof
   * lands on a sloped bearing member crossing the top of the wall, that member
   * occupies the wedge and a square top under it is correct, not a shortfall.
   */
  const bevelFits = !gableTopDivesIntoBottom(widthIn, depthIn, leftHeightIn, rightHeightIn, topCrossRiseIn);
  /** Rise of the top plane per inch of depth. 0 on a box, and every
   *  `crossSlope !== 0` guard below is what keeps a box byte-identical. */
  const crossSlope = bevelFits ? requestedCrossSlope : 0;
  /**
   * ⚠ **A PANEL WITH NO HEIGHT AT ALL IS NOT A PANEL** — but a panel with
   * ONE edge at nothing is a TRIANGLE, and that is an ordinary gable part.
   *
   * > *"We can take little gable end panels all the way to the end."*
   *
   * The first version of this guard refused on the SHORTER edge, and it was
   * wrong in a way that took the whole app down: a gable row ending at a
   * shed's low corner, and the triangular cap above a gable window that
   * reaches its own roofline, both hand this builder a legitimate 0in edge.
   * Refusing them threw inside the 3D view's render — *"This page couldn't
   * load whenever I lift my fingers off of the shape draw on mobile"* (Tommy,
   * 2026-10-31). One `Math.max(0, ...)` upstream, and the page was gone.
   *
   * So the refusal is about the PANEL: if even its taller edge cannot carry
   * its own two skins, there is nothing to build. The short edge is handled
   * where it actually bites — the corner studs there are omitted rather than
   * cut to a negative length (which IS what this used to put in the cut list:
   * `stud_corner_1 = -0.50in` at a 1in tile).
   */
  if (tallerHeightIn < GABLE_PANEL_MIN_HEIGHT_IN) {
    throw new Error(
      `No corner of this Gable End Panel (${leftHeightIn} and ${rightHeightIn} across ${widthIn}in, cross rise ` +
        `${topCrossRiseIn}in) reaches the ` +
        `${GABLE_PANEL_MIN_HEIGHT_IN}in it needs for its own two skins, so there is no panel here to build. A sliver ` +
        `this short belongs in the row as a safety-gap filler, not as a fabricated panel.`,
    );
  }
  if (tallerHeightIn > GABLE_PANEL_MAX_HEIGHT_IN) {
    throw new Error(
      `The taller edge height (${tallerHeightIn}) exceeds the ${GABLE_PANEL_MAX_HEIGHT_IN}in (${GABLE_PANEL_MAX_HEIGHT_IN / 12}ft) max a single Gable End Panel can be built at — this should be the panel's own height above the eave line, not an absolute floor height.`,
    );
  }

  const plateLengthIn = widthIn - 2 * PLATE_END_CLEARANCE_IN;
  /* ⚠ Clamped at zero, and `buildGableCornerStuds` then OMITS the pair that
     lands there. At a triangle's tip the two skins and the plates meet with
     no room between them — there is no stud, which is a different statement
     from a stud of length -1.5in. */
  const leftStudSpanIn = Math.max(0, leftHeightIn - 2 * SKIN_THICKNESS_IN);
  const rightStudSpanIn = Math.max(0, rightHeightIn - 2 * SKIN_THICKNESS_IN);
  const shorterStudSpanIn = Math.min(leftStudSpanIn, rightStudSpanIn);
  const { angleDeg: ripAngleDeg, lengthIn: ripLengthIn } =
    computeGableRipCallout(widthIn, leftHeightIn, rightHeightIn);
  // The top plate 2x4s must run PARALLEL to the top skin (same roof pitch,
  // just a shorter run since they're inset by PLATE_END_CLEARANCE_IN at
  // each end, same as every other plate in this app) — so their own
  // endpoint heights are read off the SAME roofline trend line the skin
  // uses (leftHeightIn -> rightHeightIn over the full widthIn), evaluated
  // at the plate's own inset x positions, not the skin's raw full-width
  // edge heights (Tommy: "the top plate's 2x4's...don't seem to be in
  // parallel with the plywood" — using the raw edge heights at an inset x
  // made the plate's own rise/run steeper than the skin's real pitch).
  const heightAtXIn = (xIn: number) =>
    leftHeightIn + ((rightHeightIn - leftHeightIn) * xIn) / widthIn;
  const platePeakLeftIn = heightAtXIn(PLATE_END_CLEARANCE_IN);
  const platePeakRightIn = heightAtXIn(widthIn - PLATE_END_CLEARANCE_IN);
  const { angleDeg: platePlumbCutAngleDeg, lengthIn: plateRipLengthIn } =
    computeGableRipCallout(plateLengthIn, platePeakLeftIn, platePeakRightIn);
  // A "plumb cut" at a sloped board's own end (where it butts a vertical
  // corner stud) needs the saw angled by the SAME pitch angle as the rip
  // itself (Tommy: "mitered plumb cut...flush to the studs") — the cut
  // face's own extra length beyond a square cut, measured across the
  // board's thickness, is thicknessIn / cos(angle).
  const plumbCutEdgeLengthIn = (thicknessIn: number) =>
    thicknessIn / Math.cos((ripAngleDeg * Math.PI) / 180);
  /** The rake as a slope, which is what the plane's own dip is built from. */
  const rakeSlope = widthIn > 0 ? (rightHeightIn - leftHeightIn) / widthIn : 0;
  /** ⚠ The plane's TRUE dip — the roof's pitch on every facet, not the rake.
   *  See `gableTopPlaneDipRad`; with no cross rise it IS the rake angle, so a
   *  box's arithmetic is unchanged to the last bit. */
  const planeDipRad = gableTopPlaneDipRad(rakeSlope, crossSlope);
  /** The bevel the shop sets across a board's width, and its fall. */
  const crossBevelDeg = (Math.atan(Math.abs(crossSlope)) * 180) / Math.PI;
  /* ⚠ **The refusal is NOT written onto the members, and that is a decision
     with a history.** It went on the schema first — but
     `buildGablePanelSchema` has no consumer in the app at all. It went on the
     top skin's note second — but the cut list builds its own note from the
     geometry and never reads `member.notes` either. Both were written, tested,
     and invisible. A refused tile is therefore byte-identical to the panel
     this app built before 2026-11-16, in wood AND in words, and the reason
     lives where a human will actually meet it: the Review Log
     (`gableBevelRefusedReviewEntries` in page.tsx). */
  const crossBevelNote = (acrossIn: number) =>
    crossSlope === 0
      ? ""
      : ` COMPOUND CUT: bevel the saw ${crossBevelDeg.toFixed(2)}deg across the board as well, ` +
        `${(Math.abs(crossSlope) * acrossIn).toFixed(3)}in of fall over its ${acrossIn}in — the ` +
        `${crossSlope > 0 ? "interior" : "exterior"} face is the high one. The missing wedge the jig is cut from is ` +
        `${acrossIn}in across by ${(Math.abs(crossSlope) * acrossIn).toFixed(3)}in.`;
  /**
   * ⚠ **A PERPENDICULAR THICKNESS IS NOT A VERTICAL ONE**, and the top
   * assembly used to subtract them as if they were.
   *
   * `tiltedMember` takes a CENTRELINE and lays the board's thickness
   * perpendicular to it, so dropping a centreline by half the board's
   * thickness leaves its top face `half x (1/cos - 1)` ABOVE where it was
   * meant to be. Measured at 4:12: the top skin stood 0.020in proud of the
   * edge height it was handed, and the 2x4 plate beneath it ran 0.081in INTO
   * the skin it is supposed to sit under.
   *
   * Small numbers, and exactly the ones that stop a gable's top plate
   * finishing flush with the roof above it — which is what he asked for.
   * Dividing by cos turns a perpendicular offset into the vertical drop that
   * puts the face where it was asked for.
   */
  const verticalForPerpendicularIn = (perpendicularIn: number) =>
    perpendicularIn / Math.cos(planeDipRad);

  /**
   * ⚠ **ONE roofline, read by the skin, the plates and the corner studs
   * alike.**
   *
   * `topAtXIn` is the panel's own top surface — the top face of the top
   * skin, which is the surface the roof above sits on and the one
   * `leftHeightIn`/`rightHeightIn` name. Everything below it is measured
   * down from there in VERTICAL inches, never perpendicular ones: a board
   * sloped at θ and cut plumb stands `thickness / cos θ` tall, and the two
   * were subtracted as if equal twice before (see
   * `verticalForPerpendicularIn` above, and the gable-roof flush junction
   * that took four passes).
   */
  const topAtIn = (xIn: number, yIn: number) =>
    leftHeightIn +
    ((rightHeightIn - leftHeightIn) * xIn) / widthIn +
    crossSlope * yIn;
  /** ⚠ The MID-DEPTH reading, for the places where the answer genuinely does
   *  not depend on depth — the rip callout, and the solves for where the top
   *  plane runs into the bottom of the panel on a tapering tile. Identical to
   *  the old single-argument `topAtXIn` whenever there is no cross rise. */
  const topAtXIn = (xIn: number) => topAtIn(xIn, depthIn / 2);
  const skinVerticalThicknessIn = verticalForPerpendicularIn(SKIN_THICKNESS_IN);
  const plateVerticalThicknessIn = verticalForPerpendicularIn(
    PLATE_2X4_THICKNESS_IN,
  );
  /** The top skin's underside: what the corner studs reach and what the top
   * plates hang beneath — at a given panel x AND depth. */
  const topUndersideAtIn = (xIn: number, yIn: number) =>
    topAtIn(xIn, yIn) - skinVerticalThicknessIn;
  const topUndersideAtXIn = (xIn: number) => topUndersideAtIn(xIn, depthIn / 2);

  /**
   * A sloped top board with PLUMB (vertical) ends, the shape these members'
   * own cut-list notes have been describing all along — see
   * `plumbEndedSlopedBoardCornersIn`. `tiltedMember` drew them as rectangles
   * rotated about their centres, so the ends came out square to the rip and
   * the panel's corners were visibly wrong: *"The corners of the gable end
   * panels are not plumb cut"* (Tommy, 2026-11-01).
   */
  const slopedTopBoard = (
    memberId: string,
    material: PanelMember["material"],
    plySpec: PanelMember["plySpec"],
    nominalSize: PanelMember["nominalSize"],
    perpendicularThicknessIn: number,
    crossWidthIn: number,
    fromXIn: number,
    toXIn: number,
    /** This board's own TOP face, at a panel x and a panel depth. Both faces
     *  are parallel to the top plane for a plate or a skin, so this is read at
     *  the two depth extremes and the prism joins them. */
    topAtIn_: (xIn: number, yIn: number) => number,
    centerDepthIn: number,
    role: PanelMember["role"],
    notes: string,
  ): PanelMember => {
    const verticalThicknessIn = verticalForPerpendicularIn(
      perpendicularThicknessIn,
    );
    const nearDepthIn = centerDepthIn - crossWidthIn / 2;
    const farDepthIn = centerDepthIn + crossWidthIn / 2;
    const faceCornersIn = (atDepthIn: number) =>
      plumbEndedSlopedBoardCornersIn(
        fromXIn,
        topAtIn_(fromXIn, atDepthIn),
        toXIn,
        topAtIn_(toXIn, atDepthIn),
        verticalThicknessIn,
      );
    const cornersIn = faceCornersIn(nearDepthIn);
    const farFaceCornersIn = faceCornersIn(farDepthIn);
    const topAtFromXIn = topAtIn_(fromXIn, nearDepthIn);
    const topAtToXIn = topAtIn_(toXIn, nearDepthIn);
    return {
      memberId,
      material,
      speciesGrade:
        material === "dimensional_lumber" ? LUMBER_SPECIES_GRADE : null,
      plySpec,
      nominalSize,
      actualDimsIn: {
        thicknessIn: perpendicularThicknessIn,
        widthIn: crossWidthIn,
        /* The LONG POINT — the rake-length of the board's own top edge,
           which is what a shop cuts to. Over BOTH depth faces: a compound cut
           makes one face's edge the longer. */
        lengthIn: Math.max(
          braceLongestEdgeIn(cornersIn),
          braceLongestEdgeIn(farFaceCornersIn),
        ),
      },
      orientation: "diagonal",
      position: {
        xIn: (fromXIn + toXIn) / 2,
        yIn: centerDepthIn,
        zIn: (topAtFromXIn + topAtToXIn) / 2 - verticalThicknessIn / 2,
        rotationDeg: 0,
        tiltDeg: ripAngleDeg,
        trapezoidCornersIn: cornersIn,
        /* It stands on its thickness and runs `crossWidthIn` through the
           panel's depth — see `trapezoidDepthIn`. */
        trapezoidDepthIn: crossWidthIn,
        /* ⚠ The compound bevel: the far depth face is the SAME plane read
           further through the wall. Both of this board's faces are parallel to
           it, which is what makes the two quads a translation of each other —
           a stud's are not. */
        ...(crossSlope !== 0 && { trapezoidFarCornersIn: farFaceCornersIn }),
      },
      role,
      qty: 1,
      notes,
    };
  };

  /* ─────────────────────────────────────────────────────────────────────────
     ⚠ **WHERE THE TWO PLATES WOULD CROSS, THEY ARE ONE BOARD.**

     > *"Let two plates become one board."* — Tommy, 2026-11-14, choosing
     > between that and refusing the tile outright.

     A gable tile whose LOW edge is only a few inches tall runs its sloped top
     plate down THROUGH its own flat bottom plate: the two want the same wood.
     Found by the height sweep (`gable sliver`) on 2026-11-14, over a low edge
     of 1.5 to 4in — a band nothing in this app had ever built.

     It is local to the low end — over the rest of the panel the two plates are
     properly apart — so the merge is a ZONE, not a whole-panel rule, and the
     cavity above the bottom plate survives everywhere it already exists. In
     the zone the pair becomes a single board **tapered** between the bottom
     skin's top face and the top skin's underside: the shop rips one wedge
     rather than cutting two boards that occupy the same wood. The same move as
     a header too shallow to brace becoming a solid beam, shipped the same day.

     ⚠ **The wedge stops where it runs out of thickness**, not at the panel's
     end. Inboard of the x at which the top skin's own underside reaches the
     bottom skin's top face there is no board at all, only the two skins —
     forcing one in there is what drew a negative-thickness member.
     ─────────────────────────────────────────────────────────────────────── */
  /**
   * ⚠ **A PLATE RUN ENDS AT ITS OWN WYTHE'S END POST, and on a mitred panel
   * the two wythes' posts are no longer at the same x.**
   *
   * This was the constant `PLATE_END_CLEARANCE_IN` at each end, which is the
   * same 1 1/2in as a post's thickness — the clearance WAS the post. Saying
   * so out loud is what lets a mitre move it: the post slides inboard by
   * whatever its own wythe needs (1.449in for the exterior one, 6.420in for
   * the interior one on a 15 1/2in wall) and its plates follow it.
   *
   * ⚠ **And this is the one place his 2026-11-16 answer had to be read
   * against the panel as it is actually built.** He said *sheets and plates
   * follow the 22½°*; measured, a plate CANNOT. These plates are edge rails
   * running BETWEEN the posts in the same height band, not sole plates under
   * them — so a plate run out to the mitre face occupies exactly the wood its
   * own end post stands in, which the overlap audit reports and the picture
   * hides. The two full-depth plywood SHEETS are the only pieces that reach
   * the mitre face, and they are the ones that take the angle.
   *
   * With no mitre this returns `1.5` and `widthIn - 1.5` exactly, which is
   * byte-identical to the constants it replaced.
   */
  const plateRunAtDepth = (centreDepthIn: number) => {
    const posts = mitredPostsForBand(
      planMitre,
      widthIn,
      depthIn,
      centreDepthIn - PLATE_2X4_WIDTH_IN / 2,
      centreDepthIn + PLATE_2X4_WIDTH_IN / 2,
      PLATE_2X4_THICKNESS_IN,
    );
    return { fromXIn: posts.runFromXIn, toXIn: posts.runToXIn };
  };
  /** The two wythes' plate runs, which differ only on a mitred panel. */
  const extPlateRunIn = plateRunAtDepth(PLATE_2X4_WIDTH_IN / 2);
  const intPlateRunIn = plateRunAtDepth(depthIn - PLATE_2X4_WIDTH_IN / 2);
  /** The underside of a sloped top plate hanging beneath the top skin, at a
   *  given panel x and depth. */
  const plateUndersideAtIn = (xIn: number, yIn: number) =>
    topUndersideAtIn(xIn, yIn) - plateVerticalThicknessIn;
  /** The same at MID-DEPTH — used only where the answer does not depend on
   *  depth (the plate-crossing solve on a tapering tile). */
  const plateUndersideAtXIn = (xIn: number) =>
    plateUndersideAtIn(xIn, depthIn / 2);
  /** The top face of the flat bottom plate, which is what it has to clear. */
  const bottomPlateTopZIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const lowIsLeft = leftHeightIn <= rightHeightIn;
  /** The LOW and HIGH ends of one wythe's plate run. Per wythe, because a
   *  mitre moves one wythe's ends and not the other's. */
  const lowPlateXAtDepth = (centreDepthIn: number) => {
    const run = plateRunAtDepth(centreDepthIn);
    return lowIsLeft ? run.fromXIn : run.toXIn;
  };
  const highPlateXAtDepth = (centreDepthIn: number) => {
    const run = plateRunAtDepth(centreDepthIn);
    return lowIsLeft ? run.toXIn : run.fromXIn;
  };
  /**
   * ⚠ **WHERE THE TWO PLATES CROSS, AT ONE DEPTH — and it is a different x
   * for each wythe once the top is dual bevelled.**
   *
   * This was solved once at the panel's MID-DEPTH, which is right while the
   * top is level across the wall and wrong the moment it is not. On a 16ft
   * Octagon facet the two wythes' plate undersides sit 2.83in apart, so the
   * lower one dives into the bottom plate well inboard of where the middle
   * says it does. Measured: four gable tiles on the 16ft Octagon reported
   * `bottom_plate_2x4_ext x top_plate_2x4_ext` and friends in the Review Log
   * — *"not buildable as drawn"* — where the same building had none before
   * the bevel. The two wythes get their own answer instead.
   */
  const plateCrossAtDepth = (atDepthIn: number) => {
    const lowPlateXIn = lowPlateXAtDepth(atDepthIn);
    const highPlateXIn = highPlateXAtDepth(atDepthIn);
    const undersideAtLowIn = plateUndersideAtIn(lowPlateXIn, atDepthIn);
    const undersideAtHighIn = plateUndersideAtIn(highPlateXIn, atDepthIn);
    const crosses = undersideAtLowIn < bottomPlateTopZIn;
    /* Linear in x, so one division finds the crossover. Clamped to the high
       end for the degenerate tile where even there the two do not fit: the
       pair then disappears entirely and the wedge IS the whole plate run. */
    const fraction =
      undersideAtHighIn > undersideAtLowIn
        ? Math.min(
            1,
            Math.max(
              0,
              (bottomPlateTopZIn - undersideAtLowIn) /
                (undersideAtHighIn - undersideAtLowIn),
            ),
          )
        : 1;
    return {
      crosses,
      xIn: crosses
        ? lowPlateXIn + fraction * (highPlateXIn - lowPlateXIn)
        : lowPlateXIn,
    };
  };
  /**
   * ⚠ **AND THE TWO SKINS, at a triangle's feather edge.**
   *
   * Nothing had built this band before 2026-11-14 either. Where the tile
   * tapers toward nothing, the sloped top skin's underside drops below the
   * flat bottom skin's top face: two 3/4in sheets in less than 1 1/2in of
   * panel. Same answer as the plates, and physically the only one — at the
   * feather edge there is one sheet of plywood, so the BOTTOM skin stops where
   * it no longer fits and the top skin runs on alone to the point.
   *
   * It is the top skin that continues because its top face IS the panel's
   * stated edge height, the surface the roof above sits on.
   */
  const skinMergeAtDepth = (atDepthIn: number) => {
    const slopePerIn = (rightHeightIn - leftHeightIn) / widthIn;
    if (slopePerIn === 0) return lowIsLeft ? 0 : widthIn;
    const xIn =
      (SKIN_THICKNESS_IN + skinVerticalThicknessIn - topAtIn(0, atDepthIn)) /
      slopePerIn;
    return Math.min(widthIn, Math.max(0, xIn));
  };
  /* ⚠ The BOTTOM SKIN is one board across the whole depth, so it has to stop
     where the top skin reaches it at the LOWEST depth face — not at the
     average. Anywhere short of that the two sheets want the same 3/4in. */
  const lowDepthFaceIn = crossSlope >= 0 ? 0 : depthIn;
  const skinMergeXIn = skinMergeAtDepth(lowDepthFaceIn);
  const bottomSkinFromXIn = lowIsLeft ? skinMergeXIn : 0;
  const bottomSkinLengthIn = lowIsLeft ? widthIn - skinMergeXIn : skinMergeXIn;
  /**
   * One wythe's whole answer: where its plates cross, where its wedge runs,
   * and what span its ordinary pair still covers.
   *
   * ⚠ Per wythe rather than per panel — see `plateCrossAtDepth`. With no cross
   * rise both wythes get the same numbers, which is the panel this app has
   * always built.
   */
  const wytheMergeAtDepth = (atDepthIn: number) => {
    const cross = plateCrossAtDepth(atDepthIn);
    const run = plateRunAtDepth(atDepthIn);
    const lowPlateXIn = lowPlateXAtDepth(atDepthIn);
    /** The wedge's thin end: where the top skin's underside meets the bottom
     *  skin's top face. Clamped into the plate run at both ends. */
    const thinXIn = (() => {
      const slopePerIn = (rightHeightIn - leftHeightIn) / widthIn;
      if (slopePerIn === 0) return lowPlateXIn;
      const xIn = skinMergeAtDepth(atDepthIn);
      return lowIsLeft
        ? Math.max(lowPlateXIn, Math.min(cross.xIn, xIn))
        : Math.min(lowPlateXIn, Math.max(cross.xIn, xIn));
    })();
    const fromXIn = lowIsLeft ? cross.xIn : run.fromXIn;
    const toXIn = lowIsLeft ? run.toXIn : cross.xIn;
    const lengthIn = toXIn - fromXIn;
    return {
      crossXIn: cross.xIn,
      wedgeThinXIn: thinXIn,
      hasMergedPlate: cross.crosses && Math.abs(cross.xIn - thinXIn) > 1e-9,
      fromXIn,
      toXIn,
      lengthIn,
      hasPair: lengthIn > 1e-9,
      /* The rip callout has to describe the board that is actually cut, so it
         is taken over the plated span rather than the full run — identical
         when nothing merged, and short by the wedge when something did. */
      ripLengthIn: computeGableRipCallout(
        lengthIn,
        heightAtXIn(fromXIn),
        heightAtXIn(toXIn),
      ).lengthIn,
    };
  };
  const extWythe = wytheMergeAtDepth(PLATE_2X4_WIDTH_IN / 2);
  const intWythe = wytheMergeAtDepth(depthIn - PLATE_2X4_WIDTH_IN / 2);
  /* ⚠ The BOTTOM plates are one pair at one span, so they take the wider of
     the two wythes' plated runs; each top plate takes its own. */
  const platedFromXIn = Math.min(extWythe.fromXIn, intWythe.fromXIn);
  const platedToXIn = Math.max(extWythe.toXIn, intWythe.toXIn);
  const platedLengthIn = platedToXIn - platedFromXIn;
  /** ⚠ ...and then each one is clamped back to its OWN wythe's post faces.
   *  The "wider of the two" above is about the plate MERGE, which can shorten
   *  one wythe's pair; a mitre moves one wythe's ENDS, and the wider run
   *  would reach past the post that wythe's plate has to butt against.
   *  Identical to the unclamped span whenever there is no mitre. */
  const bottomPlateRunIn = (run: { fromXIn: number; toXIn: number }) => {
    const fromXIn = Math.max(platedFromXIn, run.fromXIn);
    const toXIn = Math.min(platedToXIn, run.toXIn);
    return { fromXIn, lengthIn: Math.max(0, toXIn - fromXIn) };
  };
  const extBottomPlateIn = bottomPlateRunIn(extPlateRunIn);
  const intBottomPlateIn = bottomPlateRunIn(intPlateRunIn);
  const hasPlatePair = extWythe.hasPair || intWythe.hasPair;
  /** The tapered board the pair becomes: flat on the bottom skin, following
   *  the top skin's underside above it. */
  const mergedPlate = (memberId: string, nearDepthIn: number): PanelMember => {
    /* ⚠ This wythe's own crossover, not the panel's — on a dual-bevelled top
       the two wedges are different boards. */
    const wythe = wytheMergeAtDepth(nearDepthIn + PLATE_2X4_WIDTH_IN / 2);
    const x0 = Math.min(wythe.wedgeThinXIn, wythe.crossXIn);
    const x1 = Math.max(wythe.wedgeThinXIn, wythe.crossXIn);
    /* At this wedge's OWN mid-depth — the two wythes' wedges are different
       boards at different depths, so on a bevelled top they are different
       tapers too. */
    const centreDepthIn = nearDepthIn + PLATE_2X4_WIDTH_IN / 2;
    const undersideIn = (xIn: number) => topUndersideAtIn(xIn, centreDepthIn);
    /* ⚠ Like a stud, the wedge's BOTTOM lies flat on the bottom skin while its
       top follows the plane, so the two depth faces are read separately. */
    const faceCornersIn = (atDepthIn: number) =>
      [
        {
          xIn: x0,
          zIn: Math.max(SKIN_THICKNESS_IN, topUndersideAtIn(x0, atDepthIn)),
        },
        {
          xIn: x1,
          zIn: Math.max(SKIN_THICKNESS_IN, topUndersideAtIn(x1, atDepthIn)),
        },
        { xIn: x1, zIn: SKIN_THICKNESS_IN },
        { xIn: x0, zIn: SKIN_THICKNESS_IN },
      ] as [
        PanelSpacePoint2D,
        PanelSpacePoint2D,
        PanelSpacePoint2D,
        PanelSpacePoint2D,
      ];
    const cornersIn = faceCornersIn(nearDepthIn);
    const farFaceCornersIn = faceCornersIn(nearDepthIn + PLATE_2X4_WIDTH_IN);
    const thinIn = Math.max(
      0,
      undersideIn(lowIsLeft ? x0 : x1) - SKIN_THICKNESS_IN,
    );
    const thickIn = Math.max(
      0,
      undersideIn(lowIsLeft ? x1 : x0) - SKIN_THICKNESS_IN,
    );
    return {
      memberId,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: {
        thicknessIn: PLATE_2X4_THICKNESS_IN,
        widthIn: PLATE_2X4_WIDTH_IN,
        lengthIn: x1 - x0,
      },
      orientation: "diagonal",
      position: {
        xIn: (x0 + x1) / 2,
        yIn: centreDepthIn,
        zIn:
          (SKIN_THICKNESS_IN +
            Math.max(SKIN_THICKNESS_IN, undersideIn((x0 + x1) / 2))) /
          2,
        rotationDeg: 0,
        tiltDeg: 0,
        trapezoidCornersIn: cornersIn,
        trapezoidDepthIn: PLATE_2X4_WIDTH_IN,
        ...(crossSlope !== 0 && { trapezoidFarCornersIn: farFaceCornersIn }),
      },
      role: "plate",
      qty: 1,
      notes:
        `${memberId.endsWith("_ext") ? "exterior" : "interior"}-wythe edge — ONE BOARD where the top and bottom plates ` +
        `would otherwise cross. Rip a 2x4 to a taper: ${thickIn.toFixed(2)}in thick at the inboard end, ` +
        `${thinIn.toFixed(2)}in at the low end, ${(x1 - x0).toFixed(2)}in long. It lies flat on the bottom skin and ` +
        `follows the top skin's underside. Tommy, 2026-11-14: "Let two plates become one board."` +
        crossBevelNote(PLATE_2X4_WIDTH_IN),
    };
  };

  /* ─────────────────────────────────────────────────────────────────────────
     ⚠ **THE GABLE ROW GETS THE SAME CENTRE STUDS THE WALL BELOW HAS.**

     > *"I really want to see these studs lining up perfectly with the row
     > below them, it does not appear that way on the app live right now."*
     > — Tommy, 2026-11-14

     Measured 2026-11-14 and he is right: a 48in wall panel carries a PAIR of
     centre studs at x = 22.25, one per wythe, and the 48in gable tile sitting
     on it carried **none** — four corner studs and nothing between them. The
     row joints had been aligned since B3; the studs INSIDE the tiles never
     were, so a gable end showed a stud under every tile edge and a 48in hole
     everywhere a wall panel's own centre stud came up to meet it.

     Same rule, same x: `MAX_STUD_SPACING_IN` over the tile's own width, and a
     gable tile's width IS a wall slot's width (B3, `computeGableTiledRow`
     takes the wall's joints), so the two land on each other by construction
     rather than by coincidence. That is the load path his module decision was
     for — *"load bearing as straight down as possible"*.

     ⚠ **The one difference is the TOP**, and it is why this cannot just call
     `buildCentreNailerStuds`: a gable's top plate is sloped, so each stud is
     cut to the plate's underside AT ITS OWN X, and a stud whose x has no room
     left (inside the merged-plate wedge at a tapering end) is omitted rather
     than built at a negative length.
     ─────────────────────────────────────────────────────────────────────── */
  const gableCentreStuds = (): PanelMember[] => {
    const out: PanelMember[] = [];
    for (const [spanIndex, [fromXIn, toXIn]] of centreNailerStudSpansIn(
      widthIn,
    ).entries()) {
      /* The LOWER of the stud's own two x edges, so it never pokes up through
         the sloped plate on its high side. */
      /* ⚠ PER FACE, because the plate above tilts through the depth too: the
         exterior and interior centre studs of one span are different lengths
         on a bevelled top. Reading one and building both is exactly the
         mistake that made the first compound-bevel test fixture overlap. */
      for (const [face, centreYIn] of [
        ["exterior", PLATE_2X4_THICKNESS_IN / 2],
        ["interior", depthIn - PLATE_2X4_THICKNESS_IN / 2],
      ] as [string, number][]) {
        const ceilingAtIn = (xIn: number) => plateUndersideAtIn(xIn, centreYIn);
        const ceilingZIn = Math.min(ceilingAtIn(fromXIn), ceilingAtIn(toXIn));
        const lengthIn = ceilingZIn - bottomPlateTopZIn;
        /* No room at all: this x is inside the taper, where the two plates
           have already become one board. Nothing to stand. */
        if (!(lengthIn > 0)) continue;
        /* Raked to the plate above, like the corner studs beside it — a square
           top would leave a wedge up to 3 1/2in x the pitch open under the
           plate it is meant to carry. Corner order matches
           `buildGableCornerStuds`: 0 and 1 the level bottom, 2 and 3 the
           rake. */
        /* Laid flat, so it runs 1 1/2in through the depth; its top follows
           the plate above and its bottom stays on the bottom plate. */
        const faceCornersIn = (atDepthIn: number) =>
          [
            { xIn: fromXIn, zIn: bottomPlateTopZIn },
            { xIn: toXIn, zIn: bottomPlateTopZIn },
            { xIn: toXIn, zIn: plateUndersideAtIn(toXIn, atDepthIn) },
            { xIn: fromXIn, zIn: plateUndersideAtIn(fromXIn, atDepthIn) },
          ] as [
            PanelSpacePoint2D,
            PanelSpacePoint2D,
            PanelSpacePoint2D,
            PanelSpacePoint2D,
          ];
        const cornersIn = faceCornersIn(centreYIn - PLATE_2X4_THICKNESS_IN / 2);
        const farFaceCornersIn = faceCornersIn(
          centreYIn + PLATE_2X4_THICKNESS_IN / 2,
        );
        const longPointIn =
          Math.max(
            ...cornersIn.map((c) => c.zIn),
            ...farFaceCornersIn.map((c) => c.zIn),
          ) - bottomPlateTopZIn;
        out.push({
          memberId: `stud_centre_${spanIndex + 1}_${face}`,
          material: "dimensional_lumber",
          speciesGrade: LUMBER_SPECIES_GRADE,
          plySpec: null,
          nominalSize: "2x4",
          /* The LONG POINT, like every other rake-cut member here. */
          actualDimsIn: {
            thicknessIn: PLATE_2X4_THICKNESS_IN,
            widthIn: PLATE_2X4_WIDTH_IN,
            lengthIn: longPointIn,
          },
          orientation: "vertical",
          position: {
            xIn: fromXIn,
            yIn: centreYIn,
            zIn: bottomPlateTopZIn,
            rotationDeg: 90,
            trapezoidCornersIn: cornersIn,
            /* Laid FLAT (B30): 3 1/2in along the wall, 1 1/2in into the panel,
               which is what gives a seam above it a 3 1/2in face to bear on. */
            trapezoidDepthIn: PLATE_2X4_THICKNESS_IN,
            ...(crossSlope !== 0 && {
              trapezoidFarCornersIn: farFaceCornersIn,
            }),
          },
          role: "stud",
          qty: 1,
          notes:
            spanIndex === 0 && face === "exterior"
              ? `centre nailer — same ${MAX_STUD_SPACING_IN}in rule and same x as the wall panel below, so the studs stack. ` +
                `Long point ${longPointIn.toFixed(2)}in, top cut to the roof rake so it lands flush under the top plate.` +
                crossBevelNote(PLATE_2X4_THICKNESS_IN)
              : undefined,
        });
      }
    }
    return out;
  };

  const members: PanelMember[] = [
    {
      memberId: "bottom_plate_skin",
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: {
        thicknessIn: SKIN_THICKNESS_IN,
        widthIn: depthIn,
        lengthIn: bottomSkinLengthIn,
      },
      orientation: "flat",
      position: { xIn: bottomSkinFromXIn, yIn: 0, zIn: 0, rotationDeg: 0 },
      role: "skin",
      qty: 1,
      /* Short of the full width only on a tile that tapers below its own two
         sheets — see `skinMergeXIn`. On every ordinary panel this is the full
         width and the note is absent. */
      ...(bottomSkinLengthIn < widthIn - 1e-9 && {
        notes:
          `Cut ${bottomSkinLengthIn.toFixed(2)}in, not the panel's full ${widthIn.toFixed(2)}in: the tile tapers below ` +
          `1 1/2in before its ${lowIsLeft ? "left" : "right"} end, and the top skin alone carries the last ` +
          `${(widthIn - bottomSkinLengthIn).toFixed(2)}in to the point. One sheet, not two.`,
      }),
    },
    /* ⚠ The pair is absent on a tile whose whole plate run merged — see
       `hasPlatePair`. A zero-length board is not a board. */
    ...(hasPlatePair
      ? ([
          {
            memberId: "bottom_plate_2x4_ext",
            material: "dimensional_lumber",
            speciesGrade: LUMBER_SPECIES_GRADE,
            plySpec: null,
            nominalSize: "2x4",
            actualDimsIn: {
              thicknessIn: PLATE_2X4_THICKNESS_IN,
              widthIn: PLATE_2X4_WIDTH_IN,
              lengthIn: extBottomPlateIn.lengthIn,
            },
            orientation: "flat",
            position: {
              xIn: extBottomPlateIn.fromXIn,
              yIn: 0,
              zIn: SKIN_THICKNESS_IN,
              rotationDeg: 0,
            },
            role: "plate",
            qty: 1,
            notes: "exterior-wythe edge",
          },
          {
            memberId: "bottom_plate_2x4_int",
            material: "dimensional_lumber",
            speciesGrade: LUMBER_SPECIES_GRADE,
            plySpec: null,
            nominalSize: "2x4",
            actualDimsIn: {
              thicknessIn: PLATE_2X4_THICKNESS_IN,
              widthIn: PLATE_2X4_WIDTH_IN,
              lengthIn: intBottomPlateIn.lengthIn,
            },
            orientation: "flat",
            position: {
              xIn: intBottomPlateIn.fromXIn,
              yIn: depthIn - PLATE_2X4_WIDTH_IN,
              zIn: SKIN_THICKNESS_IN,
              rotationDeg: 0,
            },
            role: "plate",
            qty: 1,
            notes: "interior-wythe edge",
          },
        ] as PanelMember[])
      : []),
    ...(extWythe.hasMergedPlate ? [mergedPlate("merged_plate_ext", 0)] : []),
    ...(intWythe.hasMergedPlate
      ? [mergedPlate("merged_plate_int", depthIn - PLATE_2X4_WIDTH_IN)]
      : []),
    ...buildGableCornerStuds(
      widthIn,
      depthIn,
      leftStudSpanIn,
      rightStudSpanIn,
      topUndersideAtIn,
      crossSlope,
      planMitre,
    ),
    ...gableCentreStuds(),
    ...(extWythe.hasPair
      ? [
          slopedTopBoard(
            "top_plate_2x4_ext",
            "dimensional_lumber",
            null,
            "2x4",
            PLATE_2X4_THICKNESS_IN,
            PLATE_2X4_WIDTH_IN,
            extWythe.fromXIn,
            extWythe.toXIn,
            topUndersideAtIn,
            PLATE_2X4_WIDTH_IN / 2,
            "plate",
            `exterior-wythe edge — rip parallel to the top skin, at ${platePlumbCutAngleDeg.toFixed(2)}deg, cut to ${extWythe.ripLengthIn.toFixed(2)}in long (point to butt). Ends are plumb-cut (vertical), flush to each corner stud's face — not square to the rip — extending the board's 1.5in thickness to a ${plumbCutEdgeLengthIn(PLATE_2X4_THICKNESS_IN).toFixed(2)}in cut edge.` +
              crossBevelNote(PLATE_2X4_WIDTH_IN),
          ),
        ]
      : []),
    ...(intWythe.hasPair
      ? [
          slopedTopBoard(
            "top_plate_2x4_int",
            "dimensional_lumber",
            null,
            "2x4",
            PLATE_2X4_THICKNESS_IN,
            PLATE_2X4_WIDTH_IN,
            intWythe.fromXIn,
            intWythe.toXIn,
            topUndersideAtIn,
            depthIn - PLATE_2X4_WIDTH_IN / 2,
            "plate",
            `interior-wythe edge — rip parallel to the top skin, at ${platePlumbCutAngleDeg.toFixed(2)}deg, cut to ${intWythe.ripLengthIn.toFixed(2)}in long (point to butt). Ends are plumb-cut (vertical), flush to each corner stud's face — not square to the rip — extending the board's 1.5in thickness to a ${plumbCutEdgeLengthIn(PLATE_2X4_THICKNESS_IN).toFixed(2)}in cut edge.` +
              crossBevelNote(PLATE_2X4_WIDTH_IN),
          ),
        ]
      : []),
    slopedTopBoard(
      "top_plate_skin",
      "plywood",
      SKIN_PLY_SPEC,
      null,
      SKIN_THICKNESS_IN,
      depthIn,
      0,
      widthIn,
      /* ⚠ The skin's top face IS the panel's stated edge height, exactly —
         no half-thickness correction, because the corners name the face
         rather than a centreline. That is what makes a gable's top plate
         finish flush with the roof above it, which is what he asked for and
         what the centreline reading kept missing by hundredths. */
      /* ⚠ The PLANE, not a single height. The skin's top face IS the panel's
         stated top surface, and on a bevelled facet that surface is read at
         both depth faces rather than once at the middle. */
      topAtIn,
      depthIn / 2,
      "skin",
      /* ⚠ **THE SHEET MAY BE CUT SQUARE, and the note says what that costs.**
         > *"Plywood should just be cut perpendicular on these with a note in
         > the shop drawing saying to be ~1/4\" bottom plate piece is proud of
         > the plywood."* — Tommy, 2026-11-01
         A 3/4in sheet lying at the rake, cut square to its own faces rather
         than plumb, puts its lower corner `thickness x sin(rake)` along the
         slope from where a plumb cut would — 0.237in at 4:12, his "~1/4in" —
         and the plate below finishes that much proud of it.
         ⚠ The MODEL keeps the plumb cut. A square-cut sheet aligned to the
         panel's own ends overhangs the high end by that same 1/4in and runs
         into the next panel, which is worse on a drawing than a plate
         standing proud. So this is carried as a shop allowance on the cut
         list rather than as a different shape, and it is one of the readings
         in the Review Log. */
      `Rip at ${ripAngleDeg.toFixed(2)}deg, cut to ${ripLengthIn.toFixed(2)}in long (point to butt). Panel-width edges are drawn plumb-cut (vertical), flush to each corner stud's face — extending the sheet's 0.75in thickness to a ${plumbCutEdgeLengthIn(SKIN_THICKNESS_IN).toFixed(2)}in cut edge. CUTTING THEM SQUARE (perpendicular to the sheet) is accepted: the top plate below then finishes about ${(SKIN_THICKNESS_IN * Math.sin((ripAngleDeg * Math.PI) / 180)).toFixed(3)}in proud of the plywood, which is expected and needs no shim.` +
        crossBevelNote(depthIn),
    ),
    /* ⚠ Girts are spaced across the SHORTER edge's clear span, so a panel
       tapering to nothing has none: they would otherwise stack on the bottom
       skin, or (before the clamp above) sit at a negative height outside the
       panel altogether. A triangle this shallow is skins, plates and its one
       standing stud. */
    ...(() => {
      /* ⚠ By the SHORT edge, per `gableGirtPlan` — it replaced a flat two
         rows, which bunched girts inches apart on a short tile. */
      /* ⚠ The LOW end's plate underside, whichever end that is. The sweep
         only ever built a left-low gable, so the mirror-image overlap on a
         right-low tile was pinned nowhere — it is swept in both directions
         now. */
      /* ⚠ At the depth face where the plane is LOWER, so a girt clears the
         plate on both wythes rather than on the average of them. */
      const lowFaceYIn = crossSlope >= 0 ? 0 : depthIn;
      /* Read at that same face, so a mitred wythe's own moved plate end is
         what the row is measured against. */
      const lowEndPlateXIn = lowPlateXAtDepth(lowFaceYIn);
      const plan = gableGirtPlan(shorterStudSpanIn, {
        maxRowTopZIn: plateUndersideAtIn(lowEndPlateXIn, lowFaceYIn),
        rowTopAboveCentreIn: girtRowTopAboveCentreIn(girtStyle),
      });
      /* ⚠ A girt bar and a ring rail run the FULL depth of the wall, so the
         only x at which they clear a mitre is the one the deepest face allows
         — and handed that window, every offset inside the row lands exactly
         where it does at a square end, with the bar against the slid post's
         inner face. See `buildGirtRows`' own `spanFromXIn`. */
      const girtSpanIn = panelPlanMitreClearXRangeIn(planMitre, widthIn, depthIn, 0, depthIn);
      /**
       * ⚠ **A MITRED TILE TOO NARROW FOR A ROW GETS NO ROW — and that is a
       * decision about girts, not about the mitre.**
       *
       * Moving a full-depth bar inboard by the whole 6.420in pull-back lands
       * it on the panel's own centre nailer on a narrow tile, and the nailer
       * cannot move: a centre vertical stacks on the wall stud below it.
       * Measured on the 16ft Octagon, whose gable row tiles to **19 7/8in**
       * panels: the bar wants x 7.920 to 11.420 and the nailer stands at
       * 8.188 to 11.688.
       *
       * Refusing the MITRE for that would have made his whole ask inert on
       * the building he asked about. Refusing the ROW costs almost nothing:
       * what a girt braces is the clear span between the posts, and a mitred
       * 19 7/8in tile's interior span is **10.5in** — well inside the 36in
       * his own rule names (`GABLE_GIRT_MAX_UNBRACED_SPAN_IN`). It is the
       * same answer `gableGirtPlan` already gives a short tile.
       *
       * ⚠ With no mitre this is never false, which is what keeps every
       * existing panel byte-identical.
       */
      const verticalSpansIn: [number, number][] = (() => {
        const centres = centreNailerStudSpansIn(widthIn);
        if (centres.length > 0) return centres;
        return includeNailer
          ? [[widthIn / 2 - PLATE_2X4_WIDTH_IN / 2, widthIn / 2 + PLATE_2X4_WIDTH_IN / 2]]
          : [];
      })();
      if (!gableGirtRowFitsMitredSpan(widthIn, girtSpanIn.startIn, girtSpanIn.endIn, verticalSpansIn)) return [];
      return buildGirtRows(
        plan.rowCount,
        widthIn,
        depthIn,
        shorterStudSpanIn,
        plan.centerZsIn ?? undefined,
        girtStyle,
        girtSpanIn.startIn,
        girtSpanIn.endIn,
      );
    })(),
  ];
  /* ⚠ The optional nailer is SKIPPED once a centre stud already stands at
     mid-width: it is the same board at the same x, and B21's own rule is that
     the overlay is a guarantee rather than a generator — it adds a board only
     where the stud rule does not already put one. (A standard panel still
     builds both; that pre-existing duplicate is pinned as
     `stud_centre_N_exterior x nailer` in the overlap sweep.) */
  /**
   * ⚠ **AND SKIPPED WHERE THE SHORT EDGE LEAVES IT NO LENGTH —
   * 2026-12-05.** A nailer stands plate face to plate face, so its length is
   * its edge less `NAILER_LENGTH_DEFICIT_IN` (two skins and two plates,
   * 4 1/2in, read off the confirmed 120in reference BOM). A gable's nailer
   * takes the SHORTER edge, and a tapering tile's shorter edge is legitimately
   * a couple of inches — which cut a board of NEGATIVE length and stood it
   * below the floor: `bottom_plate_skin x nailer` and
   * `bottom_plate_2x4_ext x nailer`, on every width narrow enough to have no
   * centre stud (12 to 24in; 30in and up were already clean because the stud
   * rule takes the nailer's place there).
   *
   * Nothing new is decided here — this is the same yielding the optional
   * nailer already does at mid-width, and the same "no board where the panel
   * has no room for one" rule the corner posts and the girt rows follow. The
   * threshold is the deficit constant, not a number chosen to make it fit.
   */
  /**
   * ⚠ **AND NEVER LONGER THAN THE PLATE ABOVE IT — the compound bevel.**
   *
   * The shorter-edge rule is Tommy's and it stays: *"Girt rows/nailer use the
   * shorter edge's stud span for vertical spacing, not the full slope."* On a
   * tile with a flat top across its depth that rule is already conservative,
   * because the nailer stands at MID-WIDTH where the plane is half a tile's
   * rise above the short edge.
   *
   * ⚠ **A dual-bevelled top breaks that at ANY height**, and that is how it
   * was reaching `top_plate_2x4_ext x nailer` on tiles with 96in edges. His
   * rule reads a HEIGHT; what has to be cleared is a plate's UNDERSIDE, and
   * tilting the top plane through the depth moves the two apart twice over:
   *
   * - every vertical section through the lid thickens by `1 / cos(dip)`, so
   *   the skin and the plate together hang 0.062in lower at a 4:12 facet's
   *   13.26deg dip — against a plate only 1 1/2in thick, that is the whole
   *   overlap;
   * - and a NEGATIVE cross rise tips the plane down across the nailer's own
   *   3 1/2in of depth, which costs another 0.887in at the same facet.
   *
   * The stated edge height is the EXTERIOR face's, so a positive cross rise
   * lifts the interior and leaves the exterior alone — which is why the
   * first of those two is so small and still bit every narrow facet gable on
   * a diagonal wall. That is the building he asked about on 2026-11-16.
   *
   * So the length is the SHORTER of his rule and the room actually above the
   * board — the lowest plate underside over the nailer's own footprint, read
   * at both of its x's and across the exterior wythe's own depth band. On an
   * ordinary gable his rule still wins and the board is unchanged, which the
   * tests assert directly rather than by inspection.
   */
  const nailerRoomEdgeIn =
    Math.min(
      ...[widthIn / 2 - NAILER_WIDTH_IN / 2, widthIn / 2 + NAILER_WIDTH_IN / 2].flatMap((xIn) =>
        [0, PLATE_2X4_WIDTH_IN].map((yIn) => plateUndersideAtIn(xIn, yIn)),
      ),
    ) +
    SKIN_THICKNESS_IN +
    PLATE_2X4_THICKNESS_IN;
  const nailerEdgeIn = Math.min(Math.min(leftHeightIn, rightHeightIn), nailerRoomEdgeIn);
  if (
    includeNailer &&
    centreNailerStudSpansIn(widthIn).length === 0 &&
    nailerEdgeIn - NAILER_LENGTH_DEFICIT_IN > 0
  ) {
    members.push(buildNailer(widthIn, nailerEdgeIn));
  }
  /* See `buildStandardPanelMembers` — a ring's rails are cut around the
     panel's verticals once the panel is whole. */
  const whole = cutRingGirtsAroundVerticals(members, depthIn);
  /* ⚠ **The plan mitre is the LAST pass, over the finished panel.** Ring
     rails have to be cut around the verticals before anything is cut back to
     the mitre, or the cut pass measures rails that the mitre is about to
     shorten. Every piece this leaves alone is returned by identity, which is
     what keeps a box building byte-identical.
     ⚠ Per-member refusals are dropped rather than reported from here: the
     whole-tile `panelPlanMitreFits` guard above is what a human reads, and
     that nothing slips past it is pinned by a width/height sweep in
     `gablePlanMitre.test.ts`, which reads the report this returns. */
  return mitrePanelMembersInPlan(whole, widthIn, depthIn, planMitre);
}

/**
 * ⚠ **Does the plan mitre cost this tile its girt row?**
 *
 * A girt bar runs the full depth of the wall, so a mitre moves it inboard by
 * the whole interior pull-back — 6.420in on a 15 1/2in wall — and on a narrow
 * tile that lands it on the panel's own centre nailer, which cannot move. The
 * row is then not built (see `gableGirtRowFitsMitredSpan`), which is the same
 * answer `gableGirtPlan` already gives a short tile and costs little: what a
 * girt braces is the clear span between the posts, and a mitred 19 7/8in
 * tile's is 10 1/2in against the 36in his own rule names.
 *
 * ⚠ It still has to be SAID, because a part quietly built with fewer pieces
 * than its neighbours reads as correct. This answers the Review Log's
 * question, and it answers it by building the two panels and comparing rather
 * than by restating the girt rules a second time — two rules that can drift
 * apart are worse than two builds. Only ever called for tiles that really
 * carry a mitre, which on the 16ft Octagon is 12 of 24.
 */
export function gableMitreDropsGirtRow(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  includeNailer: boolean,
  girtStyle: GirtStyle,
  planMitreIn: PanelPlanMitre,
): boolean {
  if (!hasPanelPlanMitre(planMitreIn)) return false;
  const girtCount = (members: PanelMember[]) =>
    members.filter((m) => m.role === "girt" || m.role === "girt_web").length;
  const square = buildGablePanelMembersIfBuildable(
    widthIn,
    depthIn,
    leftHeightIn,
    rightHeightIn,
    includeNailer,
    girtStyle,
  );
  if (!square || girtCount(square) === 0) return false;
  const mitred = buildGablePanelMembersIfBuildable(
    widthIn,
    depthIn,
    leftHeightIn,
    rightHeightIn,
    includeNailer,
    girtStyle,
    0,
    planMitreIn,
  );
  return mitred !== null && girtCount(mitred) === 0;
}

/**
 * Wraps `buildGablePanelMembers` in the full shared component schema —
 * see `buildStandardPanelSchema`'s doc comment for the same rationale.
 * `overallDimensions.heightIn` is the TALLER edge height (whichever side
 * that is) — the envelope is trapezoidal, not a uniform rectangle.
 */
export function buildGablePanelSchema(
  widthIn: number,
  depthIn: number,
  leftHeightIn: number,
  rightHeightIn: number,
  includeNailer: boolean,
  /** The project's girt style. Defaults to `LEGACY_GIRT_STYLE`, which is what
   * this app built before girts had styles — never to the project default,
   * so an un-taught call site draws a stale panel rather than a wrong one. */
  girtStyle: GirtStyle = LEGACY_GIRT_STYLE,
  /** See `buildGablePanelMembers`. 0 is a box, and is the default. */
  topCrossRiseIn = 0,
): PanelComponentSchema {
  const { angleDeg: ripAngleDeg, lengthIn: ripLengthIn } =
    computeGableRipCallout(widthIn, leftHeightIn, rightHeightIn);
  /* ⚠ The slope the panel ACTUALLY carries — the builder refuses it on a tile
     that runs out, and a schema describing a bevel the members do not have is
     the same defect as a sheet describing the wrong width. */
  const crossSlope =
    depthIn > 0 && !gableTopDivesIntoBottom(widthIn, depthIn, leftHeightIn, rightHeightIn, topCrossRiseIn)
      ? topCrossRiseIn / depthIn
      : 0;
  const crossBevelDeg = (Math.atan(Math.abs(crossSlope)) * 180) / Math.PI;
  return {
    schemaVersion: "0.1",
    componentType: "panel",
    id: "gable_panel",
    displayName: "Gable End Panel",
    status: "draft",
    derivedFrom: "standard_panel",
    /* ⚠ The TALLEST CORNER of the top plane. With a compound bevel the taller
       EDGE is not the panel's tallest point — one depth face stands the whole
       cross rise above the other. */
    overallDimensions: {
      heightIn: gableTallestCornerIn(
        leftHeightIn,
        rightHeightIn,
        topCrossRiseIn,
      ),
      widthIn,
      depthIn,
    },
    members: buildGablePanelMembers(
      widthIn,
      depthIn,
      leftHeightIn,
      rightHeightIn,
      includeNailer,
      girtStyle,
      topCrossRiseIn,
    ),
    fasteners: [],
    notes: [
      {
        type: "deviation",
        text:
          "Trapezoidal envelope — edge stud angle cuts are simplified to plain boxes, not true beveled geometry. " +
          "Girt rows/nailer use the shorter edge's stud span for vertical spacing, not the full slope. No diagonal " +
          "bracing — standard panel with an inclined top only, for the default construction.",
      },
      {
        type: "warning",
        text:
          `Top skin rip: ${Math.abs(ripAngleDeg).toFixed(2)}deg, ${ripLengthIn.toFixed(2)}in long. Left/right edge heights are ` +
          "supplied manually — no roof/ridge system exists yet to derive them automatically.",
      },
      ...(crossSlope !== 0 || topCrossRiseIn === 0
        ? []
        : [
            {
              type: "warning" as const,
              /* ⚠ A tile quietly built flat where its neighbours are bevelled
                 is exactly the kind of thing that reads as correct. */
              text:
                `The roof falls ${Math.abs(topCrossRiseIn).toFixed(2)}in across this wall's depth, but this tile ` +
                "tapers into the band where its own top and bottom plates already merge into one board. A dual " +
                "bevel there would need a wedge tapered in two directions at once, which nobody has specified, so " +
                "this tile is built FLAT across its depth, at the height the roof plane has at the panel's EXTERIOR " +
                "face. That face lands flush; the whole mismatch collects at the interior one, where the roof runs " +
                `${Math.abs(topCrossRiseIn).toFixed(2)}in ${topCrossRiseIn > 0 ? "ABOVE" : "BELOW"} this tile's top. ` +
                "Check what carries the roof over this tile before closing it in.",
            },
          ]),
      ...(crossSlope === 0
        ? []
        : [
            {
              type: "warning" as const,
              /* ⚠ Named rather than implied, because a compound bevel is
                 invisible in elevation: the drawing of this panel looks
                 exactly like the square-topped one. */
              text:
                `COMPOUND (dual) bevel top: the panel is raked ${Math.abs(ripAngleDeg).toFixed(2)}deg along its width ` +
                `AND bevelled ${crossBevelDeg.toFixed(2)}deg across its ${depthIn}in depth, ` +
                `${Math.abs(topCrossRiseIn).toFixed(3)}in of fall with the ` +
                `${topCrossRiseIn > 0 ? "interior" : "exterior"} face high. This is what lets a roof plane that falls ` +
                "THROUGH the wall — any wall at an angle to the roof's fall, which is most walls of an octagon — sit " +
                "flush on it. It does not show in the elevation view.",
            },
          ]),
    ],
    disclaimer: "Reference only — not engineered, not for construction.",
  };
}
