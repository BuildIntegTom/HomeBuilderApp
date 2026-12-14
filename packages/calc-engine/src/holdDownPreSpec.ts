import type { DerivationInput, DerivationInputStatus } from "./shearDerivation";

/**
 * ⚠ **HOLD-DOWN PRE-SPECS — 2026-12-09, at his *"hold down pre-specs sounds
 * great"*, for Coventry.**
 *
 * Coventry's strawbale walls are a line of parallel cross-walls with glass
 * between them. In their own plane they are fine; the question a reviewing
 * engineer asks first is what holds the END of a narrow panel DOWN when that
 * plane racks.
 *
 * ## ⚠⚠ 2026-12-10 — IT MEASURES A WALL SEGMENT NOW, NOT A PANEL
 *
 * > *"column panels are way stronger cause the studs are closer together and
 * > since they have grks in the with their neighbors it should be a locked
 * > together wall."* — Tommy
 *
 * The first version divided the wall height by ONE PANEL'S width, which made
 * every 15.5in corner panel read 6.97:1 on a 9ft wall. It now reads a
 * `WallShearSegment` — a run of full-height panels tied by the app's own
 * `Panel to panel` screw schedule, bounded by openings. The same corner panel
 * in an unbroken 24ft run is part of a **0.40:1** segment.
 *
 * ⚠⚠ **AND THE 2.5 / 3.0 LIMITS ARE NOT LARRY'S. I FILED THEM WRONG.**
 * They appear once, in `K_Panel_Design_Conversation_Record-2026-12-04.txt:71`,
 * under an `A:` — and that document's own header says the `Q:` lines are
 * *"the questions asked (in the engineer's words)"* while the `A:` lines are
 * the answers of the assistant Larry was driving. The verb is **"Proposed"**,
 * and the sentence sits inside the UNBRACED-diagonal paragraph, right after
 * *"buckling governs at every height"* — so it reads as a screen on the K
 * figure's own diagonal. The panels this module was flagging
 * (`corner`, `column`) carry **no diagonal at all**: `bracedPlacement` braces
 * `"standard"|"braced"` slots only.
 *
 * ⚠ **Larry raised the per-panel-vs-per-segment question himself and it was
 * never answered.** From his 2026-11-23 document: *"whether you'll design on
 * a per-panel basis ... or on a wall-segment basis (multiple panels acting
 * together via splines). This determines whether chord forces and hold-downs
 * occur at every panel or only at the ends of each segment."* And: *"plan on
 * a hold-down at each chord of a K panel, **or at the ends of each braced
 * wall segment if the panels are tied together**."*
 *
 * ⚠ **Segmenting is not a blanket exemption.** A narrow pier between two
 * windows is a narrow SEGMENT and still reports 6.97:1 — which is the case
 * an aspect limit is actually for. See `wallShearSegments.ts`.
 *
 * ⚠ **Whether the tie is STIFF enough is Larry's, not ours.** Screws strong
 * enough to carry the shear across a joint are not automatically stiff enough
 * to make four panels act as one element. Nothing here asserts they are.
 *
 * ## ⚠ IT GIVES A COEFFICIENT, NOT A FORCE, AND THAT IS THE WHOLE POINT
 *
 * This app has **no lateral load**. No wind speed, no seismic coefficient, no
 * exposure, no site — Tommy's own standing instruction is that it should
 * *"prime an engineer to look at"* rather than *"prescribe an engineer
 * seismic zone thing"*. So the output is uplift **per 1,000 lb of in-plane
 * shear delivered to this panel**, which is pure geometry and pure arithmetic
 * and needs no load at all. The engineer multiplies by their own V.
 *
 * Anything else would be inventing a demand, which is the one thing this app
 * refuses to do ([[flags-check-lives-in-spec]]).
 *
 * ## The model, named rather than hidden
 *
 * Rigid-body overturning about the compression toe, resultant dead load at
 * mid-width:
 *
 * ```
 *   T · b  =  V · h  −  0.6 · D · (b / 2)
 *   T      =  V · (h / b)  −  0.3 · D
 * ```
 *
 * - `0.6 D` is the ASD load combination's dead-load factor for overturning —
 *   a code constant, not a choice.
 * - **The headline answer counts only the segment's own modelled weight.**
 *   **It errs toward MORE uplift, never less**, which is the right direction
 *   for a pre-spec somebody signs.
 * - Nothing here is a hold-down SELECTION. No anchor, no embedment, no
 *   bolt — this says how much uplift there is to resist and leaves the device
 *   to the engineer.
 *
 * ## ⚠⚠ 2026-12-11 — IT KNOWS ABOUT STOREYS AND ABOUT WHAT BEARS ON IT
 *
 * > *"Can we adjust the engineering rules for hold Downs and uplift and all
 * > that stuff ... to accommodate second story and beams and all this. It
 * > should all make sense."* — Tommy
 *
 * Three things were wrong for a two-storey building, and all three were
 * wrong in the direction of saying less than it knew:
 *
 * **1. The upper storey was not checked at all.** The caller ran the ground
 * storey only. A second-storey pier over a ground-floor opening is exactly
 * the narrow element this check exists for, and nothing looked at it.
 *
 * **2. A ground segment got NO dead-load relief on a two-storey building** —
 * not even from its own panels — because the caller could not tell one
 * storey's weight from another's. That is conservative, but it is
 * conservative by throwing information away rather than by choosing to.
 *
 * **3. The LEVER ARM stopped at the storey's own ceiling.** `h / b` is right
 * for shear delivered to the top of THIS storey. Shear delivered to the top
 * of the storey ABOVE reaches the foundation chord through a longer arm —
 * the full height from the base. That is pure geometry, so this module can
 * say it without inventing a vertical distribution, and `baseAspectRatio`
 * does: **uplift at the FOUNDATION per 1,000 lb delivered to this segment's
 * own top.** On the ground storey the two ratios are equal, so nothing moves
 * on a one-storey building.
 *
 * ⚠ **`continuousToBase` is the caveat that makes `baseAspectRatio` honest.**
 * It assumes the wall carries this segment's width all the way down. The
 * caller checks it against the storey below's own segments; when it is
 * false, this segment is a pier standing on something else's header and the
 * note says so rather than quoting a ratio that assumes a chord that is not
 * there.
 *
 * ⚠ **What bears on the segment from above is reported SEPARATELY and never
 * folded into the headline.** `deadLoadAboveLb` is upper-storey panels over
 * the same plan interval, plus any beam seated on this segment. It produces
 * `netUpliftWithAboveLb`, a second, less conservative number, named as such.
 * The engineer chooses which to design to; the app does not choose for them,
 * and the default stays the one that overstates uplift.
 */

/** The aspect-ratio limits this module screens against.
 *
 *  ⚠ **PROVENANCE, corrected 2026-12-10: these are NOT Larry's.** They were
 *  *proposed* by the assistant Larry was driving, for an UNBRACED K diagonal
 *  where buckling governs — see this file's header. They are kept because an
 *  aspect limit of this order is also an ordinary shear-wall concept in its
 *  own right (SDPWS limits h/b for wood shear walls, about overturning and
 *  drift rather than about diagonals), and because having a number to report
 *  against is better than having none. `pending-BI-confirmation`, and the
 *  question for Larry is in the Review Log entry's own note. */
export const HOLD_DOWN_ASPECT_STANDARD_MAX = 2.5;
export const HOLD_DOWN_ASPECT_ABSOLUTE_MAX = 3.0;

/** ASCE 7 ASD: the fraction of dead load that may be counted against
 *  overturning. A code constant. */
export const OVERTURNING_DEAD_LOAD_FACTOR = 0.6;

/** The shear this module quotes uplift against, because the app knows no real
 *  one. A round number, deliberately: it is a unit, not an estimate. */
export const HOLD_DOWN_REFERENCE_SHEAR_LB = 1000;

export type HoldDownAspectTier = "within-standard" | "past-standard" | "past-maximum";

export interface HoldDownPreSpecInput {
  /** However the caller names this SEGMENT — a wall id and a slot range, or
   *  the panels in it. This module does not invent one. */
  segmentId: string;
  /** `b` — the segment's in-plane length: the SUM of its tied panels' widths,
   *  not any one panel's. */
  widthIn: number;
  /** `h` — the storey height the segment stands at.
   *
   *  ⚠ **The STOREY's height, not a band's.** The per-panel version read a
   *  band's own height, because a band under a bond beam is a shorter panel.
   *  A segment overturns as a full-height element: the beam does not relieve
   *  the chord at the segment's end, it just divides the panels. */
  heightIn: number;
  /** How many panels are tied into this segment. Reported so a reader can see
   *  whether the tie is doing any work — a 1-panel segment IS the old
   *  per-panel answer, stated rather than hidden. */
  panelCount: number;
  /** `D` — the modelled weight of every panel in the segment, straw and wood. */
  deadLoadLb: number;
  /** How the storey this segment stands on is named on a drawing — "Ground
   *  storey", "Second storey". Absent means a building with one storey, and
   *  everything below behaves exactly as it did before storeys existed. */
  storyLabel?: string;
  /** The height from the BUILDING'S BASE to the top of this storey.
   *
   *  ⚠ Defaults to `heightIn`, which is the ground storey's own answer — so
   *  a caller that does not pass it gets the pre-2026-12-11 behaviour
   *  exactly. On an upper storey it is the sum of every storey height up to
   *  and including this one, and it is what sets `baseAspectRatio`. */
  heightToBaseIn?: number;
  /** `D_above` — the modelled weight bearing on this segment from above:
   *  upper-storey panels over the same plan interval, plus any beam seated
   *  on it. Zero on a top storey, and zero whenever the caller does not
   *  know. Never folded into `netUpliftLb`. */
  deadLoadAboveLb?: number;
  /** Whether a shear segment at least this wide exists on every storey
   *  below, so the chord this uplift arrives at actually reaches the
   *  foundation. True by definition on the ground storey; the caller checks
   *  it for every storey above. Defaults to true. */
  continuousToBase?: boolean;
  /** Whether a beam is seated on this segment — reported because a beam
   *  bearing is both a dead load that HELPS here and a perpendicular
   *  compression demand that is checked elsewhere
   *  (`bearingPerpendicular.ts`). Defaults to false. */
  carriesBeam?: boolean;
}

export interface HoldDownPreSpec {
  segmentId: string;
  /** How many panels are tied into this segment. */
  panelCount: number;
  /** The segment's own in-plane length. */
  widthIn: number;
  /** h / b, over the SEGMENT's width. */
  aspectRatio: number;
  tier: HoldDownAspectTier;
  /** Uplift at the windward end per `HOLD_DOWN_REFERENCE_SHEAR_LB` of
   *  in-plane shear, BEFORE dead load is taken off. Pure geometry. */
  grossUpliftLb: number;
  /** `0.3 · D` — half of `0.6 D`, because the resultant acts at mid-width. */
  resistingDeadLoadLb: number;
  /** Gross less resisting, floored at zero. */
  netUpliftLb: number;
  /** The in-plane shear at which net uplift first appears. Below this the
   *  panel's own weight holds it down and no device is needed — which is a
   *  real and useful answer, not a missing one. */
  shearAtFirstUpliftLb: number;
  /** The storey this segment stands on, as a drawing names it. Empty string
   *  on a one-storey building, where naming it would be noise. */
  storyLabel: string;
  /** Height from the building's base to the top of this storey. Equal to
   *  `heightIn` on the ground storey. */
  heightToBaseIn: number;
  /** `heightToBaseIn / widthIn` — uplift at the FOUNDATION chord per
   *  `HOLD_DOWN_REFERENCE_SHEAR_LB` delivered to this segment's own top.
   *  Equal to `aspectRatio` on the ground storey.
   *
   *  ⚠ It is NOT screened against the aspect limits. Those are a limit on a
   *  shear element's own proportions, which is `aspectRatio`'s job; this is
   *  a lever arm. Tiering it would invent a rule nobody has stated. */
  baseAspectRatio: number;
  /** `HOLD_DOWN_REFERENCE_SHEAR_LB x baseAspectRatio`. */
  grossUpliftAtBaseLb: number;
  /** Whether the chord this uplift arrives at reaches the foundation. */
  continuousToBase: boolean;
  /** The modelled weight bearing on this segment from above. */
  deadLoadAboveLb: number;
  /** `0.3 x deadLoadAboveLb` — the part of it that reaches the hold-down. */
  resistingDeadLoadAboveLb: number;
  /** Net uplift once the weight above is counted too. **The second answer,
   *  never the headline**: it is less conservative, and whether a tributary
   *  the app merely models may be relied on is the engineer's call. */
  netUpliftWithAboveLb: number;
  /** Whether a beam is seated on this segment. */
  carriesBeam: boolean;
}

export function holdDownAspectTier(aspectRatio: number): HoldDownAspectTier {
  if (aspectRatio <= HOLD_DOWN_ASPECT_STANDARD_MAX) return "within-standard";
  if (aspectRatio <= HOLD_DOWN_ASPECT_ABSOLUTE_MAX) return "past-standard";
  return "past-maximum";
}

export function computeHoldDownPreSpec(input: HoldDownPreSpecInput): HoldDownPreSpec | null {
  /* A panel with no width or no height is not a panel. Null rather than
     Infinity: a sheet that printed `Infinity:1` would be read as a bug by the
     one person it is written for. */
  if (!(input.widthIn > 0) || !(input.heightIn > 0)) return null;
  const aspectRatio = input.heightIn / input.widthIn;
  const grossUpliftLb = HOLD_DOWN_REFERENCE_SHEAR_LB * aspectRatio;
  const resistingDeadLoadLb = (OVERTURNING_DEAD_LOAD_FACTOR / 2) * Math.max(0, input.deadLoadLb);
  const netUpliftLb = Math.max(0, grossUpliftLb - resistingDeadLoadLb);
  /* ⚠ Never SHORTER than the storey's own height: a caller that mistakenly
     passed a storey height where a cumulative one belongs would otherwise
     quote a lever arm smaller than the one it already reports, which reads
     as relief. The floor makes that impossible. */
  const heightToBaseIn = Math.max(input.heightIn, input.heightToBaseIn ?? input.heightIn);
  const baseAspectRatio = heightToBaseIn / input.widthIn;
  const deadLoadAboveLb = Math.max(0, input.deadLoadAboveLb ?? 0);
  const resistingDeadLoadAboveLb = (OVERTURNING_DEAD_LOAD_FACTOR / 2) * deadLoadAboveLb;
  return {
    segmentId: input.segmentId,
    panelCount: input.panelCount,
    widthIn: input.widthIn,
    aspectRatio,
    tier: holdDownAspectTier(aspectRatio),
    grossUpliftLb,
    resistingDeadLoadLb,
    netUpliftLb,
    shearAtFirstUpliftLb: aspectRatio > 0 ? resistingDeadLoadLb / aspectRatio : 0,
    storyLabel: input.storyLabel ?? "",
    heightToBaseIn,
    baseAspectRatio,
    grossUpliftAtBaseLb: HOLD_DOWN_REFERENCE_SHEAR_LB * baseAspectRatio,
    continuousToBase: input.continuousToBase ?? true,
    deadLoadAboveLb,
    resistingDeadLoadAboveLb,
    netUpliftWithAboveLb: Math.max(0, grossUpliftLb - resistingDeadLoadLb - resistingDeadLoadAboveLb),
    carriesBeam: input.carriesBeam ?? false,
  };
}

/** The sentence a drawing or a Review Log entry carries for one panel. Written
 *  for the engineer, in their units, saying what is NOT known as plainly as
 *  what is. */
export function holdDownPreSpecNote(spec: HoldDownPreSpec): string {
  const ratio = `${spec.aspectRatio.toFixed(2)}:1`;
  const limit =
    spec.tier === "within-standard"
      ? `inside the ${HOLD_DOWN_ASPECT_STANDARD_MAX}:1 standard limit`
      : spec.tier === "past-standard"
        ? `past the ${HOLD_DOWN_ASPECT_STANDARD_MAX}:1 standard limit and inside the ${HOLD_DOWN_ASPECT_ABSOLUTE_MAX}:1 maximum`
        : `PAST THE ${HOLD_DOWN_ASPECT_ABSOLUTE_MAX}:1 MAXIMUM`;
  const tied =
    spec.panelCount === 1
      ? `a single panel ${Math.round(spec.widthIn)}in wide — nothing is tied to it`
      : `${spec.panelCount} panels tied into ${Math.round(spec.widthIn)}in of wall`;
  const where = spec.storyLabel === "" ? "" : `${spec.storyLabel}, `;
  /* ⚠ The lever-arm sentence only appears when the two ratios DIFFER, i.e.
     on a storey above the ground. On a one-storey building it would restate
     the ratio already given one clause earlier, and a reader who meets the
     same number twice starts looking for the difference. */
  const lever =
    spec.baseAspectRatio > spec.aspectRatio + 1e-9
      ? ` That ratio is this storey's own. Shear delivered to this segment's top reaches the FOUNDATION chord through ` +
        `${Math.round(spec.heightToBaseIn)}in of building, a lever arm of ${spec.baseAspectRatio.toFixed(2)}:1, so the same ` +
        `${HOLD_DOWN_REFERENCE_SHEAR_LB.toLocaleString()} lb is ${Math.round(spec.grossUpliftAtBaseLb).toLocaleString()} lb of ` +
        `uplift at the base. ` +
        (spec.continuousToBase
          ? `The storeys below carry at least this width, so that chord exists.`
          : `⚠ NO SEGMENT AT LEAST THIS WIDE EXISTS BELOW IT — this pier stands over an opening, and where its chord goes ` +
            `from here is a question this app cannot answer.`)
      : "";
  const above =
    spec.deadLoadAboveLb > 0
      ? ` A further ${Math.round(spec.deadLoadAboveLb).toLocaleString()} lb is modelled bearing on this segment from above` +
        `${spec.carriesBeam ? ", including a beam seated on it" : ""}; counting that too would put net uplift at ` +
        `${Math.round(spec.netUpliftWithAboveLb).toLocaleString()} lb. The figure above does NOT count it.`
      : "";
  return (
    `${where}${spec.segmentId}: ${tied}, aspect ratio ${ratio}, ${limit}. ` +
    `Per ${HOLD_DOWN_REFERENCE_SHEAR_LB.toLocaleString()} lb of in-plane shear delivered to this segment, ` +
    `end uplift is ${Math.round(spec.grossUpliftLb).toLocaleString()} lb before dead load and ` +
    `${Math.round(spec.netUpliftLb).toLocaleString()} lb after ${OVERTURNING_DEAD_LOAD_FACTOR} x the segment's own ` +
    `${Math.round(spec.resistingDeadLoadLb / (OVERTURNING_DEAD_LOAD_FACTOR / 2)).toLocaleString()} lb. ` +
    `Net uplift starts at about ${Math.round(spec.shearAtFirstUpliftLb).toLocaleString()} lb of shear. ` +
    lever +
    above +
    ` Uplift is at the segment's two ENDS, not at every panel joint. ` +
    `No lateral load is modelled here, so this is a ` +
    `coefficient for the engineer to apply their own demand to, not a force and not a device selection.`
  );
}

/** The inputs behind one pre-spec, tagged, for a derivation sheet. */
export function holdDownPreSpecInputs(input: HoldDownPreSpecInput, spec: HoldDownPreSpec): DerivationInput[] {
  const tag = (status: DerivationInputStatus) => status;
  return [
    { label: "Segment width, b", value: input.widthIn, unit: "in", status: tag("from-the-drawing"), note: `The sum of ${input.panelCount} tied panels' widths, as tiled — not one panel's.` },
    { label: "Panels tied", value: input.panelCount, unit: "", status: tag("from-the-drawing"), note: "Panels joined by the Panel-to-panel screw schedule with no opening between them." },
    { label: "Storey height, h", value: input.heightIn, unit: "in", status: tag("from-the-drawing"), note: "The segment overturns full height; a bond beam divides the panels but does not relieve the end chord." },
    { label: "Aspect ratio, h/b", value: spec.aspectRatio, unit: ":1", status: tag("app-assumption"), note: `Checked against ${HOLD_DOWN_ASPECT_STANDARD_MAX}:1 standard / ${HOLD_DOWN_ASPECT_ABSOLUTE_MAX}:1 maximum.` },
    { label: "Aspect limit, standard", value: HOLD_DOWN_ASPECT_STANDARD_MAX, unit: ":1", status: tag("pending-BI-confirmation"), note: "PROPOSED by the assistant in Larry's 2026-12-04 conversation, for an unbraced K diagonal — not stated by Larry and not yet confirmed by Building Integrity." },
    { label: "Aspect limit, maximum", value: HOLD_DOWN_ASPECT_ABSOLUTE_MAX, unit: ":1", status: tag("pending-BI-confirmation"), note: "Same source and same caveat as the standard limit." },
    { label: "Reference shear, V", value: HOLD_DOWN_REFERENCE_SHEAR_LB, unit: "lb", status: tag("app-assumption"), note: "A unit, not an estimate. This app models no lateral load; the engineer supplies V." },
    { label: "Dead load factor", value: OVERTURNING_DEAD_LOAD_FACTOR, unit: "", status: tag("code-constant"), note: "ASD load combination for overturning. Applied at mid-width, so 0.3 D reaches the hold-down." },
    { label: "Segment dead load, D", value: input.deadLoadLb, unit: "lb", status: tag("app-assumption"), note: "The modelled weight of this segment's own panels only. Nothing bearing on it from above is counted, which errs toward more uplift." },
    { label: "Gross end uplift, T", value: spec.grossUpliftLb, unit: "lb", status: tag("app-assumption"), note: "V x h/b." },
    { label: "Net end uplift", value: spec.netUpliftLb, unit: "lb", status: tag("app-assumption"), note: "T - 0.3 D, floored at zero. Counts the segment's own weight only." },
    { label: "Height to building base", value: spec.heightToBaseIn, unit: "in", status: tag("from-the-drawing"), note: "Every storey height up to and including this one. Equal to h on the ground storey." },
    { label: "Lever arm at the base, H/b", value: spec.baseAspectRatio, unit: ":1", status: tag("app-assumption"), note: "Uplift at the FOUNDATION chord per 1,000 lb delivered to this segment's own top. Not screened against the aspect limits — it is a lever arm, not a shear element's proportions." },
    {
      label: "Chord continuous to the foundation",
      value: spec.continuousToBase ? 1 : 0,
      unit: "1=yes",
      status: tag(spec.continuousToBase ? "from-the-drawing" : "pending-BI-confirmation"),
      note: spec.continuousToBase
        ? "A shear segment at least this wide exists on every storey below."
        : "⚠ NO segment this wide below it: this pier stands over an opening and its load path down is not modelled.",
    },
    { label: "Dead load bearing from above, D_above", value: spec.deadLoadAboveLb, unit: "lb", status: tag("app-assumption"), note: `Upper-storey panels over the same plan interval${spec.carriesBeam ? ", plus a beam seated on this segment" : ""}. Reported, never folded into the net above.` },
    { label: "Net end uplift counting D_above", value: spec.netUpliftWithAboveLb, unit: "lb", status: tag("app-assumption"), note: "T - 0.3 (D + D_above). The less conservative answer; whether a modelled tributary may be relied on is the engineer's call." },
  ];
}
