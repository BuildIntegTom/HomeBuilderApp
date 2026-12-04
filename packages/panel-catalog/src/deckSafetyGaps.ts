/**
 * ⚠⚠ **A FLOOR AND A ROOF RUN GET SAFETY GAPS TOO — his 2026-11-26 ask,
 * answered 2026-12-02.**
 *
 * > *"It's kind of occurring to me though that safety gaps in the floor and
 * > the roof and the gable ends would be awesome as well."* — Tommy
 *
 * > *"Yes, floor and roof both."*
 *
 * Gable ends already had them, because a gable row is tiled by the same tiler
 * as the wall under it. The decks had none: `planFloorRoofPanelWidthsIn` lays
 * an edge panel, a field of modules and a remainder, and nothing anywhere
 * reserved an erection gap.
 *
 * ⚠ **NOTHING HERE IS A NEW REAL-WORLD NUMBER.** Every figure is the wall's
 * own, mirrored: the two widths and the 144in threshold from
 * `safetyGapWidthForRunIn`, the 24ft spacing and its ±4ft tolerance from
 * `safetyGapSpacing.ts`, and the end from `gapEndFarthestFrom`. A deck gap
 * that measured differently from a wall gap on the same building would be two
 * rules about one part.
 *
 * ## Why this can exist at all, in his own words
 *
 * > *"I love the number one recommended option here."* — 2026-12-02, picking
 * > **the gap is paid for by the panel beside it**.
 *
 * A gap added to a run lengthens it and knocks every seam after it off the
 * module. A gap **absorbed** from its neighbour occupies no module at all —
 * the gap and the donor together still measure what the donor measured. That
 * is what makes a deck gap safe under his one-vertical-grid rule, and it only
 * became true when he picked absorption. See `one_vertical_grid`.
 *
 * ⚠⚠ **A DECK GAP IS NOT A SEAM.** It adds one interior boundary to the run
 * that the module grid does not have, and the wall above must NOT grow a seam
 * stud there. That is the same call already recorded the other way round for a
 * WALL gap — *"a gap is a spacer, not a panel, so the deck below has no reason
 * to have a seam there"* — and a stud 3/4in from the doubled stud at a panel
 * joint would be an overlapping member besides. `deckSeamStationsIn` therefore
 * reads panel MODULE boundaries, never a gap's own edges.
 */

/** @see safetyGapWidthForRunIn — the wall's own two widths. */
export const DECK_SAFETY_GAP_WIDE_IN = 0.75;
export const DECK_SAFETY_GAP_NARROW_IN = 0.5;

/**
 * ⚠ **Hand-kept duplicates of `@building-integrity/geometry`'s own figures**,
 * the same way `geometry` hand-keeps panel-catalog's 15.5in minimum and for
 * the same reason: the two packages are SIBLINGS and neither depends on the
 * other. Change one and change the other. Pinned against the real wall tiler
 * in `deckSafetyGaps.test.ts` so the pair cannot drift silently.
 */
export const DECK_SAFETY_GAP_NARROW_MAX_RUN_IN = 144;
export const DECK_SAFETY_GAP_SPACING_TARGET_IN = 24 * 12;
export const DECK_SAFETY_GAP_SPACING_TOLERANCE_IN = 4 * 12;

/** The wall's two-tier rule, measured against the RUN. */
export function deckSafetyGapWidthForRunIn(runLengthIn: number): number {
  return runLengthIn > DECK_SAFETY_GAP_NARROW_MAX_RUN_IN ? DECK_SAFETY_GAP_WIDE_IN : DECK_SAFETY_GAP_NARROW_IN;
}

export interface DeckSafetyGapInput {
  /** The run's planned panel widths, in run order. */
  widthsIn: readonly number[];
  /**
   * Which end of the run the FIRST gap goes beside — his least-accessible
   * rule, computed by the caller with `gapEndFarthestFrom` so a deck and the
   * walls over it answer from the same marker.
   */
  gapEnd: "start" | "end";
  /** How wide a gap is, from `deckSafetyGapWidthForRunIn`. */
  gapWidthIn: number;
  /** The narrowest a donor panel may be left at — `FLOOR_ROOF_MIN_PANEL_WIDTH_IN`. */
  minPanelWidthIn: number;
}

/**
 * ⚠⚠ **WHICH SIDE PAID FOR A GAP, and why a caller needs to know.**
 *
 * The gap and its donor together still span one module — that is the whole
 * point of absorbing — so **the boundary BETWEEN them is not a module
 * station.** Every other panel boundary in the run is. A consumer that pushes
 * both edges of every panel would publish an off-grid seam 3/4in from a real
 * one, and `seamStudXsForWallSlots` would then put a stud there, 3/4in from
 * the doubled stud at the panel joint: an overlapping member, and a shop sheet
 * stating it confidently. Inferring the donor from the widths is guesswork;
 * the rule already knows, so it says.
 */
export interface DeckSafetyGapPlacement {
  /** Index into `widthsIn`. */
  index: number;
  /** Which neighbour gave up the width: the panel before the gap, or after. */
  donorSide: "before" | "after";
}

export interface DeckSafetyGapPlan {
  /** The run's widths with the gaps spliced in. Sums to the input's total. */
  widthsIn: number[];
  /** Index into `widthsIn` of each gap, ascending. */
  gapIndexes: number[];
  /** The same gaps, each with the side that paid for it. */
  gaps: DeckSafetyGapPlacement[];
  /**
   * ⚠ Why a gap the rule asked for was NOT placed, in words. Empty on a run
   * that got every gap. A run of two panels both at the minimum has nowhere
   * to take the width from, and that is worth saying rather than silently
   * shipping a deck with no erection gap.
   */
  notes: string[];
}

const EPS = 1e-9;
/**
 * ⚠⚠ **NOTHING HERE ROUNDS TO AN EIGHTH, and the wall's own rule does.**
 *
 * `safetyGapSpacing` runs every figure through `roundToEighthIn` because a
 * WALL's slots are eighth-quantised. A deck run's are not: `planDeckRunWidths`
 * divides a corner-bounded stretch into equal panels, so the octagon
 * courtyard's floor is 20.9in and the 32ft octagon's is 22.714285714285715in.
 * Rounding the donor there LOSES width — measured 2026-12-04, an octagon
 * courtyard floor came back 0.025in short of its own run, which is his
 * dimensional-tightness rule broken by a convenience. The parts sum to the
 * whole exactly; the spacing comparisons carry an epsilon instead.
 */

/**
 * Splice the run's safety gaps in, each one absorbed from a neighbour.
 *
 * ⚠ **THE END PANEL NEVER DONATES.** A deck's edge panel is 15.5in because
 * that is the wall thickness — his 2026-10-23 *"The edge panels for floors and
 * roofs still have to be 15.5" because thata the wall thickness."* — so the
 * donor is always the panel on the INBOARD side of the gap. Where that panel
 * cannot afford it the other side is tried, which on a roof run (no edge panel
 * at all) is an ordinary field panel and perfectly able to.
 *
 * ⚠⚠ **TWO DETAILS OF THE WALL RULE THAT A READING OF HIS WORDS ALONE GETS
 * WRONG**, both found by measuring the real tiler against a first version of
 * this (2026-12-04), which gave a 24ft run two gaps where the wall gives one:
 *
 *   1. **A further gap is decided only once the walk has passed 28ft**, not
 *      whenever some joint happens to be 20–28ft away. `planDirection` calls
 *      its `decide()` on `sinceGapIn > SPACING_MAX_IN` and nowhere else, so a
 *      run that simply ENDS inside the window keeps the one gap it has.
 *   2. **A joint against a terminal panel is excluded.** The wall's own words:
 *      *"a gap there would be the anchor gap's own position at the other end
 *      of the wall. That exclusion is why a 20ft run keeps exactly one gap."*
 *
 * ⚠ It walks INWARD from the anchor only, where the wall walks both ways.
 * The wall has to: a wall can grow at its `gapEnd` side and leave a long
 * stretch between its anchor and its own corner. A deck run is re-planned
 * whole every time the footprint moves — there is no stored gap to be
 * stranded — and the anchor is placed at the FIRST joint in from that end, so
 * the outward stretch is one panel wide by construction.
 */
export function planDeckSafetyGaps(input: DeckSafetyGapInput): DeckSafetyGapPlan {
  const { gapEnd, gapWidthIn, minPanelWidthIn } = input;
  const source = [...input.widthsIn];
  const notes: string[] = [];

  if (!(gapWidthIn > 0) || source.length < 2) {
    if (source.length === 1) {
      notes.push(`This run is a single ${source[0]!.toFixed(2)}in panel, so it has no joint for a safety gap to sit at.`);
    }
    return { widthsIn: source, gapIndexes: [], gaps: [], notes };
  }

  const canPay = (index: number) => {
    const w = source[index];
    return w !== undefined && w - gapWidthIn >= minPanelWidthIn - EPS;
  };
  /** A joint's donor: the panel just passed if it can pay, else the one beyond. */
  const donorFor = (passed: number, beyond: number) => (canPay(passed) ? passed : canPay(beyond) ? beyond : null);

  /* ⚠ **THE ANCHOR: beside the end panel at `gapEnd`** — his *"a safety Gap
     right next to each corner on each wall according to the least
     accessibility placement"*, read for a run rather than a wall. */
  const step: 1 | -1 = gapEnd === "end" ? -1 : 1;
  const terminal = gapEnd === "end" ? source.length - 1 : 0;

  /**
   * ⚠ **THE ANCHOR STEPS INWARD WHEN ITS OWN JOINT CANNOT BE PAID FOR**, and
   * the first version simply gave up and shipped a deck with no erection gap
   * at all. Measured case: `[15.5, 24, 24, 12, 15.5]` from the `end` — the
   * terminal panel may not donate (below) and the 12in neighbour is already at
   * the minimum, so that joint is genuinely unavailable. The next joint in is,
   * and ±2ft of position is well inside his *"approximately"*.
   *
   * ⚠ **THE TERMINAL PANEL NEVER DONATES.** On a floor it is the 15.5in edge
   * panel and 15.5in IS the wall thickness — his 2026-10-23 *"The edge panels
   * for floors and roofs still have to be 15.5" because thata the wall
   * thickness."* On a roof there is no edge panel, and the terminal panel is
   * the odd remainder against the gable wall; charging that rather than the
   * full module beside it is no better, so this is one rule and not two.
   */
  let anchorPassed = terminal + step;
  let anchorDonor: number | null = null;
  let movedIn = 0;
  for (; anchorPassed >= 0 && anchorPassed < source.length; anchorPassed += step) {
    /* ⚠ The joint is between the panel just reached and the one OUTBOARD of
       it, which is `- step` and not `+ step`. Getting that backwards moves
       every gap one panel and flips which side is reported as the donor. */
    const outboard = anchorPassed - step;
    const candidates = [anchorPassed, ...(outboard >= 0 && outboard < source.length ? [outboard] : [])].filter(
      (i) => i !== 0 && i !== source.length - 1,
    );
    const found = candidates.find((i) => canPay(i));
    if (found !== undefined) {
      anchorDonor = found;
      break;
    }
    movedIn += 1;
  }
  if (anchorDonor === null) {
    notes.push(
      `No joint in this run has a panel beside it that can give up ${gapWidthIn.toFixed(2)}in and stay at least ` +
        `${minPanelWidthIn}in wide, so it carries no safety gap.`,
    );
    return { widthsIn: source, gapIndexes: [], gaps: [], notes };
  }
  if (movedIn > 0) {
    notes.push(
      `This run's safety gap sits ${movedIn} panel${movedIn === 1 ? "" : "s"} further in than the ${gapEnd} joint, ` +
        `because no panel at that joint could give up ${gapWidthIn.toFixed(2)}in and stay at least ${minPanelWidthIn}in wide.`,
    );
  }
  /** Each gap as (the index it goes BEFORE in run order, its donor). */
  const planned: { beforeIndex: number; donorIndex: number }[] = [
    { beforeIndex: step === -1 ? anchorPassed + 1 : anchorPassed, donorIndex: anchorDonor },
  ];

  /* ⚠ The 24ft walk, mirroring `planDirection`: collect the joints passed,
     and only CHOOSE one once the stretch has run past 28ft. */
  const min = DECK_SAFETY_GAP_SPACING_TARGET_IN - DECK_SAFETY_GAP_SPACING_TOLERANCE_IN;
  const max = DECK_SAFETY_GAP_SPACING_TARGET_IN + DECK_SAFETY_GAP_SPACING_TOLERANCE_IN;
  let sinceGapIn = 0;
  let joints: { beforeIndex: number; donorIndex: number; offsetIn: number }[] = [];

  const decide = () => {
    const inRange = joints.filter((j) => j.offsetIn >= min - EPS && j.offsetIn <= max + EPS);
    if (inRange.length === 0) {
      const nearest = joints.reduce<{ offsetIn: number } | null>(
        (best, j) =>
          best === null ||
          Math.abs(j.offsetIn - DECK_SAFETY_GAP_SPACING_TARGET_IN) <
            Math.abs(best.offsetIn - DECK_SAFETY_GAP_SPACING_TARGET_IN)
            ? j
            : best,
        null,
      );
      notes.push(
        `A ${sinceGapIn.toFixed(1)}in stretch of this run has no joint 20ft to 28ft from the gap before it` +
          (nearest === null
            ? ", so it carries no further safety gap."
            : ` — the nearest is ${nearest.offsetIn.toFixed(1)}in away — so it carries no further safety gap.`),
      );
      sinceGapIn = 0;
      joints = [];
      return;
    }
    /* "Whatever is closer", ties to the SHORTER spacing so gaps never drift
       outward by accumulating ties across a long run. */
    const chosen = inRange.reduce((best, j) => {
      const dB = Math.abs(best.offsetIn - DECK_SAFETY_GAP_SPACING_TARGET_IN);
      const dJ = Math.abs(j.offsetIn - DECK_SAFETY_GAP_SPACING_TARGET_IN);
      return dJ < dB || (dJ === dB && j.offsetIn < best.offsetIn) ? j : best;
    });
    planned.push({ beforeIndex: chosen.beforeIndex, donorIndex: chosen.donorIndex });
    sinceGapIn -= chosen.offsetIn;
    joints = joints
      .filter((j) => j.offsetIn > chosen.offsetIn)
      .map((j) => ({ ...j, offsetIn: j.offsetIn - chosen.offsetIn }));
  };

  for (let i = anchorPassed; i >= 0 && i < source.length; i += step) {
    sinceGapIn += source[i]!;
    const beyond = i + step;
    /* ⚠ Excluded against a TERMINAL panel: a gap there is the anchor's own
       position at the other end of the run. */
    if (beyond >= 0 && beyond < source.length && beyond !== 0 && beyond !== source.length - 1) {
      const donorIndex = donorFor(i, beyond);
      if (donorIndex !== null) {
        joints.push({ beforeIndex: step === 1 ? i + 1 : i, donorIndex, offsetIn: sinceGapIn });
      }
    }
    if (sinceGapIn > max + EPS) decide();
  }

  /* ⚠ Built as a list of PIECES rather than by splicing an index list: an
     insertion shifts every index after it, and the gap positions are wanted
     in the output's own numbering. The donor is charged on the way past. */
  const charged = [...source];
  for (const { donorIndex } of planned) charged[donorIndex] = charged[donorIndex]! - gapWidthIn;
  const widthsIn: number[] = [];
  const gaps: DeckSafetyGapPlacement[] = [];
  for (let i = 0; i <= charged.length; i++) {
    for (const g of planned.filter((x) => x.beforeIndex === i)) {
      gaps.push({ index: widthsIn.length, donorSide: g.donorIndex < g.beforeIndex ? "before" : "after" });
      widthsIn.push(gapWidthIn);
    }
    if (i < charged.length) widthsIn.push(charged[i]!);
  }
  gaps.sort((a, b) => a.index - b.index);
  return { widthsIn, gapIndexes: gaps.map((g) => g.index), gaps, notes };
}
