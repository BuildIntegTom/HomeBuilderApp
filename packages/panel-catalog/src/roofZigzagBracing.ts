import { PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN } from "./panelMemberHelpers";
import { ANTI_TWIST_SPACING_IN, ANTI_TWIST_WEB_THICKNESS_IN } from "./floorRoofPanelMembers";
import type { RoofBracePiece } from "./roofBraceMembers";

/**
 * ⚠ **THE ZIGZAG — one continuous Warren chain between a roof panel's two
 * joists, with the OSB girts kept and turned into its bay boundaries.**
 *
 * > *"Can we do both the zig zag and OSB girts every 5' or less? I feel like
 * > we gotta have the OSB plate girts. Why get rid of the girts?"*
 * > — Tommy, 2026-11-22
 *
 * He was right to push back. An exterior-only diagonal ties the exterior
 * joist chord and nothing else; the girt's OSB web runs the panel's WHOLE
 * depth, so it is the only thing in the panel restraining both chords
 * against roll, and it resists racking in a plane the zigzag cannot reach.
 * Economy was the weaker argument and the girts stay.
 *
 * ## Why this replaces the plane-wide X and its carrots
 *
 * ⚠ **A 24in panel has 21in of clear width, and that one number decides
 * everything.** A diagonal inside his 30-45deg band climbs `21 * tan(angle)`
 * of span per traverse — **12 to 21in, no more**. A figure laid across the
 * WHOLE plane escapes that by being shallow over a long run, and pays for it
 * three times over: every panel's slice sits at a different height so no two
 * panels are the same part (a 48ft plane was 25 distinct parts), the boards
 * cross the girts, and the snap that put every joint on a seam spent the
 * angles (10 of 20 members outside the band on a 24ft plane, up to 63.9deg).
 *
 * The zigzag stops fighting the panel's proportions and makes the traverse
 * the module. Every piece is the same parallelogram, every field panel is
 * the same part, and nothing crosses anything.
 *
 * ## The odd traverse count is the whole trick
 *
 * ⚠ **A bay carries an ODD number of traverses, so its chain enters at one
 * corner and leaves at the DIAGONALLY OPPOSITE one.** That is what keeps a
 * diagonal off a girt: the only place a board meets a girt's line is at a
 * joist corner, where the girt's own end already is, so every girt's middle
 * stays clear across its full width. An even count would return the chain to
 * the side it started on and force a board to die into the girt mid-span.
 *
 * It also makes each girt end a THREE-WAY node — girt, diagonal and joist
 * meeting at one point — which is the best screwing opportunity in the
 * panel, and the reason the figure can carry tension at all. A butted end
 * bearing on a joist takes compression and nothing else; two members meeting
 * at a node can be toe-screwed into the joist's SIDE grain, which the NDS
 * rates, unlike the end grain a lone butt would need.
 *
 * ## Equal bays, not a datum stride
 *
 * ⚠ **The girts divide the clear band into EQUAL bays rather than marching
 * from a datum at `ANTI_TWIST_SPACING_IN`** (Tommy, 2026-11-22: *"Equal bays
 * sounds great"*). His rule is a MAXIMUM, so equal bays under it still obey
 * it. What it buys is that every bay is the same height, so every piece in
 * the panel is the same piece; a datum stride leaves a short ragged tail bay
 * whose diagonal lands outside the angle band entirely.
 *
 * ⚠ **IT ALSO TAKES GIRTS OUT, which this comment first claimed it would
 * not.** Measured across the Home templates the count falls by 5-29%: the
 * Multiplex 108 -> 72, the Square Courtyard 168 -> 120, the Tank 100 -> 96.
 * Two causes, both real. The stride ran over the panel's whole span and could
 * fit one more station than equal bays inside the braced region do; and the
 * dodge used to ADD girts, because re-datuming from a girt that had moved
 * back left room for another before the far lid. Fewer girts is a saving, not
 * a loss of his rule — `noRoofGirtGapExceedsTheMaximum` in the tests is what
 * holds the rule, by measuring every gap on every panel rather than trusting
 * the spacing it was placed at.
 */
export const ROOF_ZIGZAG_MIN_ANGLE_DEG = 30;
export const ROOF_ZIGZAG_MAX_ANGLE_DEG = 45;

/** His own *"every 5' or less"*, as a MAXIMUM bay rather than a stride. */
export const ROOF_ZIGZAG_MAX_BAY_IN = ANTI_TWIST_SPACING_IN;

/** An anti-twist girt's own thickness along the span: OSB web plus one 2x4. */
export const ROOF_ZIGZAG_GIRT_THICKNESS_IN = ANTI_TWIST_WEB_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;

/**
 * The most traverses a bay may be cut into before the planner gives up. At
 * the 30deg end of his band a 12.5in-wide edge panel needs 9 in a 60in bay,
 * so this is slack rather than a constraint.
 */
const MAX_TRAVERSES_PER_BAY = 21;

export interface RoofZigzagInput {
  /** The joists' inner faces — the clear width a board really spans, **read
   *  at the braced region's own start** (`regionFromIn`, where a piece's
   *  `y1In` is 0). On an unraked panel that is the clear width everywhere. */
  clearXFromIn: number;
  clearXToIn: number;
  /**
   * ⚠ **HOW FAR EACH JOIST'S INNER FACE MOVES ACROSS THE PANEL PER INCH OF
   * SPAN — the one addition that lets a TAPERED panel carry this figure.**
   *
   * A ring roof panel's two joists are not parallel: they splay from the
   * courtyard outward, so the clear width between them grows down the span
   * (19 1/4in to 48in on the Square Courtyard, over a 151.8in span). Both
   * default to 0, which is the rectangular deck panel and leaves every
   * number this planner returns exactly as it was.
   *
   * ⚠ **A traverse's RUN is not the perpendicular width once these are
   * non-zero.** A board from one raked joist to the other crosses a sheared
   * strip, so its run is `(width + widthSlope x y) / (1 -+ slope x tan)` —
   * longer than the perpendicular width when it runs WITH the lean, shorter
   * when it runs against it. That is also why the two directions alternate
   * in length on a raked panel where they are one length on a rectangular
   * one.
   */
  clearXFromSlopePerIn?: number;
  clearXToSlopePerIn?: number;
  /** The clear band on the panel's exterior face, from
   *  `roofBraceTopFaceClearZIn`. */
  regionFromIn: number;
  regionToIn: number;
  /** Bay maximum; defaults to his 5ft. */
  maxBayIn?: number;
  /** A girt's thickness along the span. */
  girtThicknessIn?: number;
  /**
   * ⚠ Which joist the chain's first traverse LEAVES. Panels alternate it
   * along a run so neighbouring panels mirror rather than repeat, which keeps
   * a plane's diagonals from all leaning the same way.
   */
  startAtFarJoist?: boolean;
}

/**
 * ⚠ **ONE BAY'S OWN SOLVE, because a tapered panel's bays are not alike.**
 *
 * On a rectangular panel every bay sees the same clear width, so every bay
 * takes the same traverse count at the same angle and this array is N copies
 * of one row. On a ring panel the clear width grows down the span, so the
 * narrow bay near the courtyard wants more, steeper traverses and the wide
 * bay near the eave wants fewer, and each bay is solved on its own.
 */
export interface RoofZigzagBay {
  index: number;
  /** Where the bay starts in the braced region's own span. */
  fromIn: number;
  heightIn: number;
  traverses: number;
  /** The ONE angle every traverse in this bay sits at. */
  angleDeg: number;
  insetIn: number;
  bandMissDeg: number;
  /** The shortest and longest traverse in the bay — the same number on an
   *  unraked panel, two numbers on a raked one. */
  minLengthIn: number;
  maxLengthIn: number;
}

export interface RoofZigzagPlan {
  /** Ready for `buildRoofBraceMembers` — x across the panel, y from the
   *  region's eave end. */
  pieces: RoofBracePiece[];
  /** Each girt's NEAR face in the panel's own span, which is exactly what
   *  `girtStationsIn` on `FloorRoofPanelOptions` wants. */
  girtStationsIn: number[];
  bayCount: number;
  bayHeightIn: number;
  /** ⚠ Every bay's own solve. On a rectangular panel they are identical and
   *  the scalars below say the same thing; on a tapered one THIS is the
   *  truth and the scalars are the first bay's. */
  bays: RoofZigzagBay[];
  /** ⚠ The FIRST bay's count. Identical in every bay on a rectangular
   *  panel; on a tapered panel read `bays`. */
  traversesPerBay: number;
  /** How far the chain is held off each bay's two ends so a board's CORNERS
   *  clear the girts — `(boardWidth/2) / cos(angle)`. The first bay's. */
  insetIn: number;
  /** The first bay's angle off the eave. */
  angleDeg: number;
  /** The shallowest and steepest angle any bay of this panel sits at. */
  minAngleDeg: number;
  maxAngleDeg: number;
  /** The shortest and longest traverse anywhere in the panel. */
  minTraverseLengthIn: number;
  maxTraverseLengthIn: number;
  /** How far two boards at a node are pulled apart along the joist so their
   *  corners touch rather than overlap — a full end face, `width/cos(angle)`.
   *  The first bay's. */
  stepIn: number;
  /** 0 when every bay's angle is inside his 30-45 band; otherwise how far the
   *  WORST bay falls outside, in degrees. A MISS IS REPORTED, never refused —
   *  his *"where possible"*. */
  bandMissDeg: number;
  /** In words, never an empty list standing in for "nothing to say". */
  refusal: string | null;
}

const nothing = (refusal: string): RoofZigzagPlan => ({
  pieces: [],
  girtStationsIn: [],
  bayCount: 0,
  bayHeightIn: 0,
  bays: [],
  traversesPerBay: 0,
  insetIn: 0,
  angleDeg: 0,
  minAngleDeg: 0,
  maxAngleDeg: 0,
  minTraverseLengthIn: 0,
  maxTraverseLengthIn: 0,
  stepIn: 0,
  bandMissDeg: 0,
  refusal,
});

/** One traverse as the walk works it out, before it becomes a piece. */
interface Traverse {
  y1In: number;
  y2In: number;
  runIn: number;
  fromFar: boolean;
  /** How far this board's corners reach past each of its own endpoints along
   *  the span. Equal to each other, and to every other traverse's, only on an
   *  unraked panel. */
  halfReachStartIn: number;
  halfReachEndIn: number;
}

/**
 * Lay the chain in one roof panel.
 *
 * ⚠ **IT IS PER PANEL, and that is the departure from everything before it.**
 * The X and its carrots were per RUN because a leg crossed panel seams and no
 * panel could work out its own boards. Nothing in the zigzag crosses a seam,
 * so a panel needs only its own clear band and its own clear width — which is
 * what collapses a 48ft plane from 25 distinct parts to the two or three its
 * widths really give.
 *
 * ⚠ **AND IT IS WHY A TAPERED RING PANEL CAN CARRY IT AT ALL.** The deck
 * roof's own path (`planRoofRunBracing`) refuses a mitred run outright,
 * because it lays ONE figure on the run's full rectangle and a panel pulled
 * back from that rectangle would get boards hanging past the building. A ring
 * panel is not pulled back from anything — its two joists ARE its shape — so
 * once this planner knows their rake it can lay the chain inside the real
 * quadrilateral and every board lands on a joist by construction.
 */
export function planRoofZigzag(input: RoofZigzagInput): RoofZigzagPlan {
  const {
    clearXFromIn,
    clearXToIn,
    clearXFromSlopePerIn: pSlope = 0,
    clearXToSlopePerIn: qSlope = 0,
    regionFromIn,
    regionToIn,
    maxBayIn = ROOF_ZIGZAG_MAX_BAY_IN,
    girtThicknessIn = ROOF_ZIGZAG_GIRT_THICKNESS_IN,
    startAtFarJoist = false,
  } = input;

  const widthAtZeroIn = clearXToIn - clearXFromIn;
  const widthSlopeIn = qSlope - pSlope;
  const bandIn = regionToIn - regionFromIn;

  if (!(widthAtZeroIn > 0)) {
    return nothing(
      "⚠ This roof panel is NOT braced. Its joists leave no clear width between them, so there is nowhere for a diagonal to run.",
    );
  }
  if (!(bandIn > 0)) {
    return nothing(
      "⚠ This roof panel is NOT braced. Its end lids leave no clear band on the exterior face, so there is nothing to lay a figure on.",
    );
  }
  if (!(widthAtZeroIn + widthSlopeIn * bandIn > 0)) {
    return nothing(
      `⚠ This roof panel is NOT braced. Its joists converge to nothing inside the braced band: ${widthAtZeroIn.toFixed(
        2,
      )}in of clear width at the band's start closes to ${(widthAtZeroIn + widthSlopeIn * bandIn).toFixed(
        2,
      )}in at its end, so a diagonal there would have no run.`,
    );
  }

  const bayCount = Math.max(1, Math.ceil(bandIn / maxBayIn));
  const girtCount = bayCount - 1;
  const bayHeightIn = (bandIn - girtCount * girtThicknessIn) / bayCount;

  if (!(bayHeightIn > 0)) {
    return nothing(
      `⚠ This roof panel is NOT braced. Dividing its ${bandIn.toFixed(2)}in clear band into ${bayCount} bays under ${maxBayIn}in leaves no room between the ${girtCount} girts.`,
    );
  }

  /** Each joist's inner face at a position in the braced region's own span. */
  const xFromAt = (yIn: number) => clearXFromIn + pSlope * yIn;
  const xToAt = (yIn: number) => clearXToIn + qSlope * yIn;

  /* ⚠ **A BOARD'S CORNER REACHES PAST ITS OWN ENDPOINT, and that governs
     BOTH ends of a bay AND every joint in between.**

     A piece is centred on its line and `PLATE_2X4_WIDTH_IN` across it, so at
     each end its corners run `(width/2) / cos(angle)` further along the span
     than the centreline does — call that the half reach, about 2.2in at 36deg.

     ⚠ **TOMMY'S RULE, 2026-11-22:** *"every diagonal piece is mitered to be a
     flush cut with the joist - and if another diagonal is a node with it, the
     edge/tip of one should meet the edge/tip of the other - varying distances
     depending on angle."* So both ends stay flush cuts on the joist faces —
     the parallelogram, one jig setting, the carrot panel's own part — and the
     two boards at a node are pulled apart along the joist until their CORNERS
     just touch. That separation is a full end face, `width / cos(angle)`, and
     it really does vary with the angle exactly as he says.

     ⚠ **THE BAY IS SOLVED FOR ITS ANGLE, NOT FOR ITS RISE, and on an unraked
     panel the two are the same equation.** Fixing ONE angle per bay is what
     keeps a tapered panel's bay down to one jig setting: every traverse in it
     is cut at the same bevel and only the lengths alternate. Walking the
     chain at a trial angle gives a bay height that rises strictly with that
     angle — a steeper traverse rises more AND reaches further across a
     widening panel — so the angle that closes the bay exactly is found by
     bisection. With both slopes 0 the walk reduces to
     `rise = bayHeight / n - 2 x halfReach`, which is the fixed point this
     used to solve directly, and a test pins the two against each other. */
  /**
   * ⚠⚠ **HOW FAR A BOARD'S CORNERS REACH PAST ITS OWN ENDPOINT ALONG THE
   * SPAN — and on a RAKED joist it is not `(width/2) / cos(angle)`.**
   *
   * That formula is the z-extent of an end face cut on a plane of CONSTANT X.
   * A raked joist's face is a tilted line, so the end face is tilted with it
   * and its reach along the span changes: measured out, it is
   * `(width/2) x sec(angle) / |s - slope x tan(angle)|`, where `s` is +1 when
   * the board runs toward the far joist and -1 when it runs back. With
   * `slope` 0 it collapses to the old `(width/2) / cos(angle)`.
   *
   * ⚠ **The two ends of ONE board do not share it**, because they are cut on
   * two different joists. Getting this wrong is not subtle and not invisible:
   * laying the chain with one inset everywhere put four overlapping member
   * pairs in a ring panel — two boards burying their corners in each other at
   * a node, and two more driven into the girt at a bay boundary. The whole
   * point of the inset is that those corners only TOUCH.
   */
  const halfReachIn = (tanT: number, s: number, slopeIn: number): number | null => {
    const denominator = Math.abs(s - slopeIn * tanT);
    if (!(denominator > 1e-9)) return null;
    return ((PLATE_2X4_WIDTH_IN / 2) * Math.sqrt(1 + tanT * tanT)) / denominator;
  };

  const walk = (
    n: number,
    tanT: number,
    bayFromIn: number,
    firstAtFar: boolean,
  ): { consumedIn: number; traverses: Traverse[] } | null => {
    const traverses: Traverse[] = [];
    let yIn = bayFromIn;
    let atFar = firstAtFar;
    for (let t = 0; t < n; t++) {
      /* The board leaves the joist it is standing on and arrives at the other
         one, so its two end faces are cut on two different rakes. */
      const s = atFar ? -1 : 1;
      const leavesSlope = atFar ? qSlope : pSlope;
      const arrivesSlope = atFar ? pSlope : qSlope;
      const halfReachStartIn = halfReachIn(tanT, s, leavesSlope);
      const halfReachEndIn = halfReachIn(tanT, s, arrivesSlope);
      if (halfReachStartIn === null || halfReachEndIn === null) return null;

      const y1In = yIn + halfReachStartIn;
      /* ⚠ The numerator is the clear width at the traverse's STARTING node
         and the denominator is what the lean does to it. Running toward the
         far joist, that joist runs away at `qSlope`; running back toward the
         near one, the near joist runs away at `pSlope`. A denominator at or
         below zero means the board is PARALLEL to the joist it is reaching
         for and never meets it — real geometry on a steeply raked panel, and
         the reason the search is bounded rather than trusted. */
      const numeratorIn = widthAtZeroIn + widthSlopeIn * y1In;
      const denominator = atFar ? 1 + pSlope * tanT : 1 - qSlope * tanT;
      if (!(numeratorIn > 0) || !(denominator > 1e-9)) return null;
      const runIn = numeratorIn / denominator;
      const riseIn = runIn * tanT;
      traverses.push({
        y1In,
        y2In: y1In + riseIn,
        runIn,
        fromFar: atFar,
        halfReachStartIn,
        halfReachEndIn,
      });
      yIn = y1In + riseIn + halfReachEndIn;
      atFar = !atFar;
    }
    const last = traverses[n - 1]!;
    return { consumedIn: last.y2In + last.halfReachEndIn - bayFromIn, traverses };
  };

  /** The steepest trial angle at which a board is still not parallel to any
   *  of the four joist faces it has to meet or leave, so neither the run nor
   *  the half reach ever walks into the parallel case. */
  const tanCeiling = (() => {
    let ceiling = Math.tan((89.5 * Math.PI) / 180);
    for (const slope of [pSlope, qSlope]) {
      if (slope !== 0) ceiling = Math.min(ceiling, 0.999 / Math.abs(slope));
    }
    return ceiling;
  })();

  /** The angle that closes one bay with `n` traverses, or null when none in
   *  range does. */
  const settle = (
    n: number,
    bayFromIn: number,
    firstAtFar: boolean,
  ): { tanT: number; deg: number; traverses: Traverse[] } | null => {
    let loTan = 1e-12;
    let hiTan = tanCeiling;
    const lo = walk(n, loTan, bayFromIn, firstAtFar);
    const hi = walk(n, hiTan, bayFromIn, firstAtFar);
    if (lo === null || hi === null) return null;
    if (lo.consumedIn >= bayHeightIn) return null;
    if (hi.consumedIn <= bayHeightIn) return null;
    for (let k = 0; k < 200; k++) {
      const midTan = (loTan + hiTan) / 2;
      const mid = walk(n, midTan, bayFromIn, firstAtFar);
      if (mid === null || mid.consumedIn > bayHeightIn) hiTan = midTan;
      else loTan = midTan;
      if (hiTan - loTan < 1e-15 * Math.max(1, hiTan)) break;
    }
    const tanT = (loTan + hiTan) / 2;
    const got = walk(n, tanT, bayFromIn, firstAtFar);
    if (got === null) return null;
    return { tanT, deg: (Math.atan(tanT) * 180) / Math.PI, traverses: got.traverses };
  };

  const missFor = (deg: number) =>
    deg > ROOF_ZIGZAG_MAX_ANGLE_DEG
      ? deg - ROOF_ZIGZAG_MAX_ANGLE_DEG
      : deg < ROOF_ZIGZAG_MIN_ANGLE_DEG
        ? ROOF_ZIGZAG_MIN_ANGLE_DEG - deg
        : 0;

  const pitchIn = bayHeightIn + girtThicknessIn;
  const girtStationsIn: number[] = [];
  for (let b = 0; b < girtCount; b++) {
    girtStationsIn.push(regionFromIn + b * pitchIn + bayHeightIn);
  }

  const pieces: RoofBracePiece[] = [];
  const bays: RoofZigzagBay[] = [];
  let atFarJoist = startAtFarJoist;

  for (let bay = 0; bay < bayCount; bay++) {
    const bayFromIn = bay * pitchIn;

    /* ⚠ **THE BAND IS A PREFERENCE, NOT A GATE** — his *"where possible"*.
       The smallest odd count inside it wins; if none is, the closest one is
       taken and the miss is REPORTED rather than the panel refused. On a 24in
       field panel his corner-to-corner rule puts three traverses at 28.3deg,
       1.7deg under the band, and he chose that over doubling the girts to
       chase it (2026-11-22). Shallower is also the efficient side for a
       diaphragm: a flatter diagonal puts more of its axial force along the
       plane. */
    /* ⚠⚠ **AND THE BAY MAY TURN THE CHAIN ROUND TO GET INSIDE THE BAND —
       which costs nothing on a rectangular panel and is worth a lot on a
       raked one.**

       On an unraked panel the two directions are mirror images, so this loop
       finds the same angle either way and the continuous one wins the tie:
       every number is as it was. On a raked panel they are NOT mirrors. A
       board running WITH the lean has its run multiplied by
       `1 / (1 - slope x tan)` and a board running against it divided, so one
       direction can climb a bay that the other cannot reach at any angle the
       joists allow — measured on the Square Courtyard, inheriting the
       direction left bays at 15.3deg where turning round reaches 28deg, and
       the worst band miss on the tile fell from 14.8deg. */
    let chosen:
      | { n: number; startAtFar: boolean; got: NonNullable<ReturnType<typeof settle>>; miss: number }
      | null = null;
    for (let n = 1; n <= MAX_TRAVERSES_PER_BAY; n += 2) {
      for (const startAtFar of [atFarJoist, !atFarJoist]) {
        const got = settle(n, bayFromIn, startAtFar);
        if (got === null) continue;
        const miss = missFor(got.deg);
        /* The continuous direction is tried first, so a strict improvement is
           what it takes to turn the chain round. */
        if (chosen === null || miss < chosen.miss - 1e-12) chosen = { n, startAtFar, got, miss };
        if (chosen.miss === 0) break;
      }
      if (chosen !== null && chosen.miss === 0) break;
    }

    if (chosen === null) {
      return nothing(
        `⚠ This roof panel is NOT braced. No odd number of traverses closes its ${bayHeightIn.toFixed(
          2,
        )}in bay ${bay + 1} across the ${(widthAtZeroIn + widthSlopeIn * bayFromIn).toFixed(
          2,
        )}in of clear width there — the end faces alone fill the bay, or its joists lean too hard for a diagonal to reach them.`,
      );
    }

    let minLengthIn = Number.POSITIVE_INFINITY;
    let maxLengthIn = 0;
    atFarJoist = chosen.startAtFar;
    for (const [t, traverse] of chosen.got.traverses.entries()) {
      const lengthIn = Math.hypot(traverse.runIn, traverse.y2In - traverse.y1In);
      minLengthIn = Math.min(minLengthIn, lengthIn);
      maxLengthIn = Math.max(maxLengthIn, lengthIn);
      pieces.push({
        figure: "zigzag",
        bayIndex: bay,
        braceIndex: t,
        pieceIndex: 1,
        pieceCount: 1,
        x1In: traverse.fromFar ? xToAt(traverse.y1In) : xFromAt(traverse.y1In),
        y1In: traverse.y1In,
        x2In: traverse.fromFar ? xFromAt(traverse.y2In) : xToAt(traverse.y2In),
        y2In: traverse.y2In,
      });
      atFarJoist = !atFarJoist;
    }

    bays.push({
      index: bay,
      fromIn: bayFromIn,
      heightIn: bayHeightIn,
      traverses: chosen.n,
      angleDeg: chosen.got.deg,
      insetIn: chosen.got.traverses[0]!.halfReachStartIn,
      bandMissDeg: chosen.miss,
      minLengthIn,
      maxLengthIn,
    });
    /* ⚠ No flip between bays beyond the one each traverse already did: an ODD
       traverse count has left the chain on the opposite joist, so the next bay
       simply carries on from where this one finished. That continuity is the
       whole reason the count is odd. */
  }

  const first = bays[0]!;
  return {
    pieces,
    girtStationsIn,
    bayCount,
    bayHeightIn,
    bays,
    traversesPerBay: first.traverses,
    insetIn: first.insetIn,
    angleDeg: first.angleDeg,
    minAngleDeg: Math.min(...bays.map((b) => b.angleDeg)),
    maxAngleDeg: Math.max(...bays.map((b) => b.angleDeg)),
    minTraverseLengthIn: Math.min(...bays.map((b) => b.minLengthIn)),
    maxTraverseLengthIn: Math.max(...bays.map((b) => b.maxLengthIn)),
    stepIn: 2 * first.insetIn,
    bandMissDeg: Math.max(...bays.map((b) => b.bandMissDeg)),
    refusal: null,
  };
}
