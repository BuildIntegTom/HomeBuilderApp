import {
  computeWallVerticalBandsForSlotWithMaxHeight,
  effectiveZonesForSlot,
  interiorWallSeries,
  isSlotBoxBeamCovered,
  wallCompassDirection,
  zoneFromSlot,
  computeSillRunWidths,
  type BoxBeamCoverage,
  type WallSeriesLabel,
  type Footprint,
  type MidWallBeamGeometry,
  type PanelSlot,
  type PanelSlotZone,
  type StoredPanelMemberSpec,
} from "@building-integrity/geometry";
import {
  computeRoughOpeningWidthIn,
  computeStandardGirtRowCount,
  panelHeightInRange,
  standardWindowHeightDefaultIn,
  type BracePattern,
  type JackStudConfig,
} from "@building-integrity/panel-catalog";
import { gableWindowFit } from "./gableProfilePoints";
import { panelGroupTypeCode } from "./panelTypeLetter";

/** Every real structural panel this app can name/count — header and sill
 * are derived from window/door slots (see allPanelInstances), not their
 * own PanelSlot type: a window/door opening isn't a panel itself, but the
 * header above it (and, for a window, the sill below it) are. */
/**
 * ⚠ **Is this column the one at the gable's peak?** — the Gable Peak Panel,
 * with the ridge beam running through its furred box.
 *
 * ONE predicate, because three places have to agree about it: the member
 * builder, the Shop Fabrication group key, and the sheet's own name. Three
 * copies of a type question is how `panelTypeTransition`'s own note says two
 * of them came to be wrong.
 *
 * ⚠ Asked of the EDGE HEIGHTS rather than of a flag on the instance, because
 * `membersForPanelTypeId` is reached both per-instance and per-type-nominal
 * and only the first has an instance to read. A gable TILE is the only column
 * that carries edge heights at all.
 */
export function isGablePeakColumn(panelTypeId: string, leftEdgeHeightIn: number | undefined): boolean {
  return panelTypeId === "column" && leftEdgeHeightIn !== undefined;
}

export type NamedPanelType =
  | "standard"
  | "corner"
  | "safety-oct-corner"
  | "braced"
  | "safety-gap"
  | "header"
  | "sill"
  | "column"
  | "big-header"
  | "gable"
  | "jack-stud";

export interface PanelInstance {
  /** e.g. "N3" — sequential per compass direction, across every wall
   * facing that direction, in true along-wall order (matches how a real
   * shop drawing would number panels along a building side, including
   * multiple wall segments on the same side from a bump-out).
   *
   * **No hyphen, since 2026-09-24.** Tommy: *"I have spray paint stencils in
   * the shop, and there is no huphen stencil. So let's drop the hyphen."*
   * The name is stencilled onto a real panel in a real shop, and the shop
   * owns no hyphen stencil — so the format is decided by which stencils are
   * on a shelf in Columbia, Missouri, which is not something anyone would
   * derive from first principles.
   *
   * **This is a DISPLAY string. Do not parse it.** `direction` and
   * `indexInSeries` below are the same information as real fields, and every
   * consumer that needs a part of the name must read those instead. Parsing
   * it is what broke `combinedPanelLabel` the moment the hyphen went. */
  name: string;
  /** The compass direction this instance's name is built from — a field, so
   * that nothing has to split `name` back apart to recover it. */
  /** ⚠ A compass direction for a wall on the OUTLINE, an interior wall's own
   *  letter (`C`) otherwise — see `WallSeriesLabel`. Widened for B34; every
   *  outline panel's value is unchanged. */
  direction: WallSeriesLabel;
  /**
   * This instance's own index within its series's run, 1-based — the digits
   * in `name`, as a number. See `combinedPanelLabel`.
   *
   * ⚠ **RENAMED FROM `panelNumber` by B36 stride 3, 2026-11-18, because that
   * name now means something else entirely.** A panel's NUMBER is `0042`: one
   * token, stamped at issue, stored, never moving. This is the `3` of `N3` —
   * where the panel sits along its wall, which moves whenever a panel is
   * inserted upstream of it. The two were a field name apart, and the whole
   * point of the stride is that they are different facts.
   */
  indexInSeries: number;
  /**
   * ⚠⚠ **WHICH STOREY THIS PANEL IS ON — 0 is the ground floor. Added
   * 2026-12-12.**
   *
   * ⚠ **Absent means the ground floor**, which is every instance this
   * function has ever produced: `allPanelInstances` is called once per storey
   * and has no idea which one it is being called for, so the CALLER tags the
   * upper storey's list. One place does it (`secondStoryAllInstances` in
   * `page.tsx`) rather than this signature growing a thirteenth positional
   * argument.
   *
   * ⚠ **It exists because a NAME is not unique across storeys.** The series
   * counters restart per call, so a two-storey building has an `N3` on each
   * floor. Until 2026-12-12 only the ground storey reached the export seam and
   * the two never met; now they do, and `panelKey` needs the storey or one
   * number covers two panels. See `instanceLookupKey`.
   *
   * ⚠ A third storey would need its own tag at its own call site. There are
   * two today (`Story.id` is `"ground" | "second"`), so this is complete
   * rather than partial — but it is the line to change, not a loop to write.
   */
  storyIndex?: number;
  wallId: string;
  panelType: NamedPanelType;
  widthIn: number;
  /** This slot's index within its wall's own slots array — lets a caller
   * match an instance back to the same slot a renderer (e.g.
   * computeSlotRects) is drawing, via wallId + slotIndex. A window slot
   * produces multiple instances (1 header + however many sill panels
   * share the run — see `computeSillRunWidths`) sharing the same
   * slotIndexInWall, since they're stacked in elevation, not sequential
   * in plan. */
  slotIndexInWall: number;
  /**
   * ⚠⚠ **The deck seams that fall inside this panel, in its own x from
   * its start edge** — his 2026-12-03 ask, carried on the instance so the
   * shop sheet, the cut list, the weight and the 3D view all build the same
   * panel. See `planSeamStuds` and `seamStudXsForWallSlots`.
   *
   * Absent on every panel type but `standard` and `braced`, and absent
   * whenever the caller hands over no stations — which is byte-identical to
   * every panel this app built before that date.
   */
  seamStudXsIn?: number[];
  /** Only set for "header"/"sill" instances — which opening type produced
   * them ("window" or "door"), since both collapse into the same
   * `panelType` ("header") otherwise. Lets a caller pick a door-header vs.
   * window-header 3D model for what's still one Shop Drawing page/type. */
  sourceSlotType?: PanelSlot["type"];
  /** Only set for "header" instances derived from a "window" slot — that
   * window's own selected height (Tommy: "i want each window individually
   * adjustable"), carried through from `PanelSlot.heightIn`. Undefined =
   * that window hasn't been customized (falls back to the project
   * default, same as the source slot's own field). */
  windowHeightIn?: number;
  /** Only set for "header"/"sill" instances derived from a "window" slot —
   * that window's own sill height (Tommy: "manipulate sill and header
   * height with the drag tool"), carried through from
   * `PanelSlot.sillHeightIn`. Undefined = that window hasn't been
   * customized (falls back to the project default, same as the source
   * slot's own field). */
  sillHeightIn?: number;
  /** Only set for "braced" instances — carried through from
   * `PanelSlot.bracedPattern`/`bracedMirrored` (see that field's own doc
   * comment) so per-instance consumers (Shop Drawing grouping/naming) can
   * tell 2 same-width braced panels of different styles apart without
   * re-reading the source slot. Undefined = not yet decided, resolves to
   * the project default (see `resolveBracedStyle` in bracedStyle.ts). */
  bracedPattern?: BracePattern;
  bracedMirrored?: boolean;
  /**
   * ⚠ **B15 — the PAIR pattern, carried through from
   * `PanelSlot.bracePairPattern`/`bracePairHalf` (see those fields).**
   *
   * The Shop Fabrication sheets build their members through
   * `membersForPanelTypeId`, off these instances. So the pattern has to ride
   * here or the 3D view would draw braces the sheets do not show — the
   * picture and the paperwork describing different panels, which is the one
   * thing the takeoffs in this app exist to prevent.
   *
   * ⚠ **Only a `standard` instance ever carries them**, which is his
   * eligibility answer; `isBraceEligible` is the authority and the overlay
   * only writes the fields onto slots that pass it. A `braced` band that
   * degrades to `standard` (too short to anchor a brace) carries nothing
   * either, because its source slot never had a pattern to carry.
   */
  bracePairPattern?: "superbrace" | "braced" | "nailer";
  bracePairHalf?: "left" | "right";
  /** Which carrot. See `PanelSlot.braceFigure`. */
  braceFigure?: "super-carrot" | "big-carrot" | "little-carrot";
  /**
   * ⚠ **B19 — this panel's own hand-edited member list, carried for the SHOP
   * SHEETS.**
   *
   * > *"When any panel is hand edited and physically made different, it
   * > becomes unique immediately and gets its own separate shop drawing page
   * > because only exact copies of panels should be grouped together."*
   * > — Tommy, 2026-10-25
   *
   * Without it on the instance, an edited 48in standard panel merged onto the
   * same Shop Fabrication page as every unedited 48in standard, and that page
   * drew whichever one happened to be first. A sheet describing a panel that
   * is not the one in the wall is a part built wrong — the same failure the
   * carrot figure's own group key exists to prevent.
   */
  editedMembers?: StoredPanelMemberSpec[];
  /** The user's own name for this panel, from the editor. Shown beside the
   * series name on the sheet, never instead of it. */
  panelName?: string;
  /** Only set for "gable" instances — this tile's own REAL edge heights at
   * its own local x=0 (left) and x=widthIn (right), carried through
   * directly from computeGableTiledRow's own leftHeightIn/rightHeightIn —
   * NOT min/max'd. Either can be the taller one (a tile to one side of a
   * peak rises left-to-right; a tile on the other side falls) — a
   * consumer building real geometry (buildGablePanelMembers) must pass
   * these straight through in this same left/right order, or the built
   * panel ends up mirrored once placed at its own real world position.
   * Undefined for every other panel type. */
  leftEdgeHeightIn?: number;
  rightEdgeHeightIn?: number;
  /**
   * ⚠ **The RIDGE, for the one column tile that straddles it** — the
   * five-sided Gable Peak Panel (`isGablePeakColumn`). `offsetXIn` is
   * measured from this panel's own left edge, not along the wall.
   *
   * Set only when the ridge falls strictly inside the tile; see
   * `GableTiledPanel.apexXIn`. A peak landing on a tile's own edge leaves
   * these undefined and the panel is flat-topped, which is the truthful shape
   * for it.
   *
   * ⚠ **This is what makes `leftEdgeHeightIn`/`rightEdgeHeightIn` above true
   * for a column tile.** Until 2026-11-13 the column push handed the RIDGE
   * height over as both edges, because the panel really was built flat at
   * ridge height and there was nowhere else to put the peak. Both edges now
   * carry the tile's real roofline and the peak lives here, so a consumer
   * that reads only the edges gets a flat-topped panel of the right edge
   * height rather than a silently 6in-tall lie.
   */
  gablePeakApexOffsetXIn?: number;
  gablePeakApexHeightIn?: number;
  /** Only set for "gable" instances that ARE the tiled row's own dedicated
   * horizontal safety-gap tile (see GABLE_SAFETY_GAP_WIDTH_IN) — never a
   * real, fabricated Gable End Panel, just a 3/4in plywood filler at this
   * tile's own local height. Carried through from computeGableTiledRow's
   * own `isSafetyGap`. */
  isSafetyGap?: boolean;
  /** Only set (true) for a second-story instance whose own slot falls
   * inside its wall's Box Beam coverage range (see
   * `isSlotBoxBeamCovered`/`computeRoofBearingSegments` in the geometry
   * package) — this instance's own real built height is shorter than the
   * story's flat nominal height by `computeBoxBeamHeightDeltaIn(sizeId)`,
   * so it still reaches the same roofline as an uncovered instance under a
   * Truss Plate. A pure structural fact, not a baked-in height — the
   * consumer (which already has the nominal height + selected box-beam
   * size in scope) computes the real number. Undefined for every ground-
   * floor instance and every 2nd-story instance not covered. */
  isBoxBeamCovered?: boolean;
  /** Only set for "gable" instances whose real roofline rise exceeds the
   * project's own maxGablePanelHeightIn fabrication ceiling — the real
   * remainder above this (now always flat) tile's own top, per edge
   * independently (either can be 0 — see capGableTileHeights in
   * gableProfilePoints.ts), filled by a dedicated sloped vertical
   * safety-gap filler piece instead of clamped. */
  gableVerticalGapIn?: { leftIn: number; rightIn: number };
  /** This instance's own real fabricated height, when it differs from the
   * flat per-story `wallHeightFt*12` every consumer otherwise assumes —
   * set only when this instance came from a wall split by a Mid-Wall Bond
   * Beam (see `midWallBeamBandsByWallId` below). Undefined = use the flat
   * nominal height, exactly today's behavior. */
  heightOverrideIn?: number;
  /** Only set alongside heightOverrideIn — which of the wall's own bands
   * (0 = lowest, increasing upward) this instance belongs to. Needed
   * because N+1 instances (one per band) can now share the same
   * wallId+slotIndexInWall, the same way a window's header and sill
   * already do — this disambiguates them for any consumer keyed by that
   * pair. A numeric index, not a "below-beam"/"above-beam" label, since a
   * slot covered by multiple Mid-Wall Bond Beams can split into more than
   * 2 bands. */
  midWallBandIndex?: number;
  /**
   * B33 — a **Big Header's own total height**, read off its slot.
   *
   * ⚠ **Not `heightOverrideIn`**, which is the Mid-Wall Bond Beam band's
   * height and means *"this instance is one slice of a wall that got split"*.
   * A Big Header is not a slice of anything: it is a short assembly placed in
   * a full-height slot, and `heightOverrideIn` has to stay free to say that a
   * Big Header sits inside a banded wall. Two different facts, two fields.
   *
   * Undefined = fall back to `bigHeaderDefaultHeightIn` (which is itself
   * `pending-BI-confirmation`), exactly as the 3D view already does.
   */
  bigHeaderHeightIn?: number;
  /** B33 — Big Header only: whether the opt-in sill panel is built below it
   * (Tommy: *"2 with the option to have a sill under it as an option in the
   * left bar but default not"*). The sill is part of the SAME fabricated
   * part — `buildBigHeaderMembers` appends it — so it is a field here rather
   * than a separate Sill instance. */
  includeSillOnBigHeader?: boolean;
}

const SIMPLE_NAMED_TYPES = new Set<PanelSlot["type"]>([
  "corner",
  "safety-oct-corner",
  "standard",
  "braced",
  "safety-gap",
  "column",
  "big-header",
]);

/**
 * Every individual panel instance across the whole footprint, named and
 * counted together in one pass (per compass direction, across every wall
 * facing that direction) — always computed for every nameable type at
 * once, never a caller-supplied subset, so a name always reflects a
 * panel's true position in the full sequence regardless of which types a
 * caller later filters down to (e.g. a Shop Drawing page showing only
 * "header" instances still sees the same numbers as the 2D canvas, which
 * shows every type together).
 *
 * A window/door slot's own widthIn represents the WHOLE assembly's
 * footprint (Tommy: "make sure... the window slot... represents the
 * entire primary space which the headers, RO, and sills are") — the
 * header instance uses that full width directly (it spans corner-to-
 * corner over both jack studs), but a window's sill is narrower (the
 * actual clear Rough Opening, inside the jack studs — see
 * `computeRoughOpeningWidthIn`) and, per Tommy: "sills are short standard
 * panels... if the window spacing or header length exceeds the standard
 * panel width, then create another sill to share the run", may split into
 * several evenly-sized sill instances (see `computeSillRunWidths`) rather
 * than always exactly 1. A door has no sill (floor-level).
 */
export function allPanelInstances(
  footprint: Footprint,
  wallSlots: Record<string, PanelSlot[]>,
  standardWidthIn: number,
  jackStudConfig: JackStudConfig = "plywood",
  /** Real gable-end tiles for whichever walls have "Add Gable End" enabled
   * (Tommy: fix "gable end always spawns to the top" by making each tile a
   * real instance, not one hardcoded full-ridge-height preview) — computed
   * by the caller (page.tsx) via computeGableTiledRow, since that needs
   * roof/peak state this function has no business knowing about. Absent
   * (or a wall with no entry) = no gable instances for that wall, exactly
   * today's behavior — every existing caller omitting this arg is
   * completely unaffected. */
  gableTilesByWallId?: Record<
    string,
    {
      widthIn: number;
      /** Where this tile starts along its wall — the datum `apexXIn` below is
       * measured against, so a column tile's ridge can be put in the panel's
       * own coordinates. Optional, like every other field this function has
       * grown: absent, a column tile is flat-topped, which is exactly what
       * every caller that has no apex either already gets. */
      xStartIn?: number;
      leftEdgeHeightIn: number;
      rightEdgeHeightIn: number;
      isSafetyGap?: boolean;
      verticalGapIn?: { leftIn: number; rightIn: number };
      /** This tile has been split into a window (Tommy: "add an option to
       * click-edit gable end panels to become window gable end panels") —
       * `leftEdgeHeightIn`/`rightEdgeHeightIn` above still describe the
       * tile's own TRUE roofline edges; the split itself (reduced gable cap
       * above the window's RO-top + jack studs/sill below it) happens in
       * this function's own gable-tile loop, using `windowHeightIn`/
       * `windowSillHeightIn` below. */
      isWindow?: boolean;
      windowHeightIn?: number;
      windowSillHeightIn?: number;
      /** ⚠ The ridge, when it falls strictly inside this tile — see
       * `GableTiledPanel.apexXIn`. The one tile in a gable row whose top is
       * not a straight line between its two edges. */
      apexXIn?: number;
      apexHeightIn?: number;
      /** This tile is the auto-centered structural Column Panel reserved
       * under a single-peak roofline (Tommy: "panels/beam" mode) — pushed
       * as a real `"column"` instance (reusing 100% of the existing
       * Column Panel pricing/Shop-Drawing/3D machinery), not a "gable"
       * one, since it's flat-topped and structurally a Column Panel, not
       * a sloped Gable End Panel. */
      isColumn?: boolean;
    }[]
  >,
  /** Which slots of which walls have a Box Beam rather than a Truss Plate
   * (page.tsx's `boxBeamCoverageByWallId`) — only meaningful for a
   * SECOND-STORY call (a caller building ground-floor instances should
   * omit this entirely, same "absent = unaffected" contract
   * `gableTilesByWallId` already has). Drives each real instance's own
   * `isBoxBeamCovered` flag; never applies to "gable" instances (the roof
   * cap sits above this concern entirely). */
  boxBeamCoverageByWallId?: Record<string, BoxBeamCoverage>,
  /** This story's own flat nominal height — only meaningful together with
   * `midWallBeamsByWallId` below; both omitted (or either alone) = every
   * slot renders as one unbanded instance, exactly today's behavior. */
  storyHeightIn?: number,
  /** Which walls (of THIS story) have one or more Mid-Wall Bond Beams,
   * each with its own real height AND its own horizontal coverage range
   * (page.tsx's own midWallBeamsByStoryAndWallId, resolved to geometry via
   * midWallBeamsToGeometry) — a wall with no entry produces exactly
   * today's single instance per slot, completely unaffected. Since each
   * beam has its own horizontal range, different slots of the SAME wall
   * can see different band counts — recomputed per slot (not hoisted per
   * wall) via computeWallVerticalBandsForSlotWithMaxHeight. A slot with N
   * real bands re-runs (header/sill/simple type alike) once per band, each
   * pass's instances getting heightOverrideIn/midWallBandIndex set to that
   * band's own real height/identity, AND its own independent
   * PanelSlotZone (see maxPanelHeightIn below) — a window/door zone is
   * therefore NOT specially excluded or shared across bands; it appears
   * once per band that's actually zoned "window"/"door", each sized
   * against that band's own local height. */
  midWallBeamsByWallId?: Record<string, MidWallBeamGeometry[]>,
  /** A wall column taller than this auto-splits into stacked, independently-
   * typed zones (page.tsx's own `maxPanelHeightIn`) — combines with
   * `midWallBeamsByWallId` above (Stride 2: both go through the same
   * zone-aware banding now — a beam-affected slot's bands are each their
   * own real PanelSlotZone, not a shared copy of the slot's own type).
   * Omitted = beam bands (if any) still compute, just never further
   * subdivided by height — exactly every pre-Stride-2 caller's behavior.
   * Requires `storyHeightIn` to do anything, same as `midWallBeamsByWallId`
   * above. */
  maxPanelHeightIn?: number,
  /** The absolute reference every gable tile's own `leftEdgeHeightIn`/
   * `rightEdgeHeightIn` (and, for a window tile, `windowHeightIn`/
   * `windowSillHeightIn`) is measured against (page.tsx's own
   * `gableEaveHeightIn`) — only needed to split a window tile's own reduced
   * gable-cap heights (a plain gable tile needs nothing beyond its own
   * edge heights already in scope). Omitted = a window tile still gets 2
   * separate instances, just with `undefined` heights instead of the real
   * split — every existing caller either has no gable tiles at all, or (if
   * it does) has no window tiles either, so this is unreachable for them. */
  gableEaveHeightIn?: number,
  /**
   * ⚠ **HOW TALL EACH ROOF-BEARING INTERIOR WALL IS BUILT — B34 stride 3b,
   * 2026-11-18.** Keyed by wall id, from `interiorBearingWallBuilds`.
   *
   * An interior wall that carries the ridge or a purlin runs from its floor to
   * the plate under the roof, not to the story height — the part doing the
   * carrying was the part that was not built. A wall with no entry here (every
   * non-bearing dividing wall, and every wall of a building with no roof) is
   * tiled at the story height exactly as before.
   *
   * ⚠ **`courseMaxHeightIn` is his rule and is NOT the project's
   * `maxPanelHeightIn`**: `Infinity` under a 16ft peak, so such a wall is
   * deliberately exempt from the max-height setting and comes out as one tall
   * panel. See `interiorBearingWallBuilds`.
   */
  interiorBearingWallsByWallId?: Record<string, { panelTopIn: number; courseMaxHeightIn: number }>,
  /**
   * ⚠⚠ **The deck seams inside each wall slot** — per wall, indexed by
   * `slotIndexInWall`, in that slot's own x. His 2026-12-03 "absorption"
   * ask; see `seamStudXsForWallSlots` and `planSeamStuds`.
   *
   * ⚠ **Read INSIDE `pushInstance` rather than threaded through its
   * twenty-five positionals**, which it can do because `wallId` and
   * `slotIndexInWall` are already two of them. One lookup, every instance, no
   * call site changed.
   *
   * ⚠ **Only `standard` and `braced` instances take it**, and that is a
   * correctness gate rather than a shortcut: a GABLE instance's
   * `slotIndexInWall` is its tile's index in the gable row, not a wall slot's,
   * so handing it this wall's slot list would stamp one panel's seams onto a
   * different panel. A gable tile's own seams are a separate question and are
   * not answered here.
   */
  seamStudXsByWallId?: Record<string, number[][]>,
  /**
   * ⚠⚠ **WALLS THIS PROJECT IS NOT SUPPLYING — 2026-12-11, for
   * Coventry's long glass faces. See `ProjectScope.excludedWallIds`.**
   *
   * A wall named here produces **no instances at all**: nothing to
   * fabricate, count, weigh, price, sheet, draw in 3D or export. The wall
   * itself is untouched — it stays in the footprint, the building closes,
   * the roof spans it and the neighbours' corner panels are unaffected.
   *
   * ⚠ **This is the ONE place it is enforced, and that is the design.**
   * Both wall loops below open with `wallSlots[wall.id] ?? []`, so a wall
   * yielding nothing already produces nothing — the same shape an `"open"`
   * slot has always had. Skipping here means every downstream reader is
   * correct without being told, including ones not yet written. Do not add
   * a second filter upstream; a wall must keep its slots so it can still be
   * EDITED while it is out of scope.
   *
   * Absent means every wall is in scope, so every existing caller is
   * unaffected.
   */
  excludedWallIds?: ReadonlySet<string>,
): PanelInstance[] {
  const instances: PanelInstance[] = [];
  /* ⚠ Keyed on the SERIES label, not the compass direction, so an interior
     wall's `C1`, `C2`, … counts in the same place by the same rule — see
     `WallSeriesLabel`. */
  const counters: Partial<Record<WallSeriesLabel, number>> = {};

  const pushInstance = (
    direction: WallSeriesLabel,
    wallId: string,
    panelType: NamedPanelType,
    widthIn: number,
    slotIndexInWall: number,
    sourceSlotType?: PanelSlot["type"],
    windowHeightIn?: number,
    sillHeightIn?: number,
    bracedPattern?: BracePattern,
    bracedMirrored?: boolean,
    leftEdgeHeightIn?: number,
    rightEdgeHeightIn?: number,
    isSafetyGap?: boolean,
    gableVerticalGapIn?: { leftIn: number; rightIn: number },
    isBoxBeamCovered?: boolean,
    heightOverrideIn?: number,
    midWallBandIndex?: number,
    bracePairPattern?: "superbrace" | "braced" | "nailer",
    bracePairHalf?: "left" | "right",
    braceFigure?: "super-carrot" | "big-carrot" | "little-carrot",
    editedMembers?: StoredPanelMemberSpec[],
    panelName?: string,
    /* B33 — one object rather than two more positionals, the same call this
       signature already made for the brace pair: this list is twenty deep and
       the two fields are never meaningful apart. */
    bigHeader?: { heightIn?: number; includeSill: boolean },
    /* The ridge inside a Gable Peak column tile — one object for the same
       reason `bigHeader` is one: the two fields are never meaningful apart. */
    gablePeakApex?: { offsetXIn: number; heightIn: number },
  ) => {
    counters[direction] = (counters[direction] ?? 0) + 1;
    const indexInSeries = counters[direction]!;
    const seamStudXsIn =
      panelType === "standard" || panelType === "braced"
        ? seamStudXsByWallId?.[wallId]?.[slotIndexInWall]
        : undefined;
    instances.push({
      // NO HYPHEN — Tommy, 2026-09-24: "I have spray paint stencils in the
      // shop, and there is no huphen stencil. So let's drop the hyphen."
      // It also makes the app match the drawings he already issues.
      name: `${direction}${indexInSeries}`,
      direction,
      indexInSeries,
      wallId,
      panelType,
      widthIn,
      slotIndexInWall,
      ...(sourceSlotType && { sourceSlotType }),
      ...(windowHeightIn !== undefined && { windowHeightIn }),
      ...(sillHeightIn !== undefined && { sillHeightIn }),
      ...(bracedPattern !== undefined && { bracedPattern }),
      ...(bracedMirrored !== undefined && { bracedMirrored }),
      ...(leftEdgeHeightIn !== undefined && { leftEdgeHeightIn }),
      ...(rightEdgeHeightIn !== undefined && { rightEdgeHeightIn }),
      ...(isSafetyGap !== undefined && { isSafetyGap }),
      ...(gableVerticalGapIn !== undefined && { gableVerticalGapIn }),
      ...(isBoxBeamCovered !== undefined && { isBoxBeamCovered }),
      ...(heightOverrideIn !== undefined && { heightOverrideIn }),
      ...(midWallBandIndex !== undefined && { midWallBandIndex }),
      ...(bracePairPattern !== undefined && { bracePairPattern }),
      ...(bracePairHalf !== undefined && { bracePairHalf }),
      ...(braceFigure !== undefined && { braceFigure }),
      ...(editedMembers !== undefined && { editedMembers }),
      ...(panelName !== undefined && { panelName }),
      ...(seamStudXsIn !== undefined && seamStudXsIn.length > 0 && { seamStudXsIn }),
      ...(bigHeader?.heightIn !== undefined && { bigHeaderHeightIn: bigHeader.heightIn }),
      ...(bigHeader !== undefined && { includeSillOnBigHeader: bigHeader.includeSill }),
      ...(gablePeakApex !== undefined && {
        gablePeakApexOffsetXIn: gablePeakApex.offsetXIn,
        gablePeakApexHeightIn: gablePeakApex.heightIn,
      }),
    });
  };

  for (const wall of footprint.walls) {
    /* ⚠ Out of scope: drawn, but not ours to build. See `excludedWallIds`. */
    if (excludedWallIds?.has(wall.id) === true) continue;
    const slots = wallSlots[wall.id] ?? [];
    const direction = wallCompassDirection(wall, footprint);
    const boxBeamCoverage = boxBeamCoverageByWallId?.[wall.id];
    const midWallBeams = midWallBeamsByWallId?.[wall.id];
    for (let slotIndexInWall = 0; slotIndexInWall < slots.length; slotIndexInWall++) {
      const slot = slots[slotIndexInWall]!;
      /* ⚠ **An OPEN slot is a framed void and produces no panel instance.**
         It owns real wall length so the run still sums, but there is nothing
         to fabricate, count, weigh, price or draw in 3D. Skipped here rather
         than filtered downstream, because this function is where "a slot"
         becomes "a panel" and every total in the app is built from what it
         returns — a single `open` instance leaking out would be a phantom
         panel on the cut list. `NamedPanelType` has no member for it, which is
         the type system saying the same thing. */
      if (slot.type === "open") continue;
      const isBoxBeamCovered = isSlotBoxBeamCovered(slotIndexInWall, boxBeamCoverage) || undefined;
      // Different slots of the SAME wall can see different band counts
      // (each Mid-Wall Bond Beam has its own horizontal range, and a
      // beam-free slot can independently auto-split by maxPanelHeightIn) —
      // recomputed per slot, not hoisted above this loop. A slot affected
      // by neither (no covering beam, tall enough to fit under
      // maxPanelHeightIn as-is) runs exactly one pass, today's unmodified
      // behavior.
      //
      // Stride 2: beam-affected and beam-free slots now go through the
      // SAME zone-aware path — each band gets its own real PanelSlotZone
      // (falling back to "standard" via effectiveZonesForSlot until
      // something reconciles real data into slot.zones), instead of a
      // beam-affected slot sharing one type across every band (the "panel
      // above/below a beam changes together" bug this whole feature
      // exists to fix). maxPanelHeightIn omitted = Infinity, i.e. real
      // beam bands are still computed but never further subdivided —
      // matches every pre-Stride-2 caller that never passed it.
      let bandZonePairs: { band: { bandIndex: number; bottomIn: number; topIn: number } | undefined; zone: PanelSlotZone }[];
      const bands =
        storyHeightIn !== undefined
          ? computeWallVerticalBandsForSlotWithMaxHeight(
              slotIndexInWall,
              storyHeightIn,
              midWallBeams ?? [],
              maxPanelHeightIn ?? Infinity,
              panelHeightInRange.minIn,
            )
          : undefined;
      const isGenuinelyUnaffected =
        bands === undefined || (bands.length === 1 && bands[0]!.bottomIn === 0 && bands[0]!.topIn === storyHeightIn);
      if (isGenuinelyUnaffected) {
        // No covering beam AND short enough to fit under maxPanelHeightIn
        // as-is (or storyHeightIn wasn't given at all) — stays byte-
        // identical to a plain, never-split slot: no heightOverrideIn/
        // midWallBandIndex, straight off the slot's own top-level fields.
        // Keeps a wall's UNAFFECTED slots completely unchanged even once
        // ANOTHER slot on the same wall is split.
        bandZonePairs = [{ band: undefined, zone: zoneFromSlot(slot) }];
      } else if (bands!.length === 0) {
        // A beam consumes this slot's ENTIRE story height — zero real
        // panels here, not a phantom full-height one.
        bandZonePairs = [];
      } else {
        // 1 partial band (a beam ate part of the height but left a real
        // remainder) or 2+ real bands — either way every band gets its own
        // real PanelSlotZone (Stride 2: beam-driven and height-driven
        // splits share this same zone-aware path, instead of a beam-
        // affected slot sharing one type across every band).
        const zones = effectiveZonesForSlot(slot, bands!.length);
        bandZonePairs = bands!.map((band, i) => ({ band, zone: zones[i]! }));
      }
      for (const pair of bandZonePairs) {
        const band = pair.band;
        const zone = pair.zone;
        const heightOverrideIn = band ? band.topIn - band.bottomIn : undefined;
        const midWallBandIndex = band?.bandIndex;
        if (zone.type === "window" || zone.type === "door") {
          pushInstance(
            direction,
            wall.id,
            "header",
            slot.widthIn,
            slotIndexInWall,
            zone.type,
            zone.type === "window" ? zone.heightIn : undefined,
            zone.type === "window" ? zone.sillHeightIn : undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            isBoxBeamCovered,
            heightOverrideIn,
            midWallBandIndex,
          );
          if (zone.type === "window") {
            const roWidthIn = computeRoughOpeningWidthIn(slot.widthIn, jackStudConfig);
            for (const sillWidthIn of computeSillRunWidths(roWidthIn, standardWidthIn)) {
              pushInstance(
                direction,
                wall.id,
                "sill",
                sillWidthIn,
                slotIndexInWall,
                zone.type,
                undefined,
                zone.sillHeightIn,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                isBoxBeamCovered,
                heightOverrideIn,
                midWallBandIndex,
              );
            }
          }
        } else if (SIMPLE_NAMED_TYPES.has(zone.type)) {
          // A Braced Panel's diagonal braces need a real middle girt row to
          // anchor to (computeBracedGirtRowCount floors at 3 rows for
          // exactly this reason, never scaling down for a short panel the
          // way computeStandardGirtRowCount does) — fine for a normal,
          // still-tall band next to a Mid-Wall Bond Beam, but not for a
          // sliver band too short to even warrant a Standard Panel's own
          // girt (Tommy: "a sliver too short to properly anchor a brace
          // shouldn't fake one"). Only a band this short degrades to a
          // plain "standard" instance instead (no bracing, no girt) — its
          // own shear contribution drops from the project totals, matching
          // Tommy's reasoning that the wall's real shear capacity already
          // comes from its other, still-braced bands/runs.
          const bracedDegradesToStandard =
            zone.type === "braced" && heightOverrideIn !== undefined && computeStandardGirtRowCount(heightOverrideIn) === 0;
          pushInstance(
            direction,
            wall.id,
            bracedDegradesToStandard ? "standard" : (zone.type as NamedPanelType),
            slot.widthIn,
            slotIndexInWall,
            undefined,
            undefined,
            undefined,
            zone.type === "braced" && !bracedDegradesToStandard ? zone.bracedPattern : undefined,
            zone.type === "braced" && !bracedDegradesToStandard ? zone.bracedMirrored : undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            isBoxBeamCovered,
            heightOverrideIn,
            midWallBandIndex,
            /* ⚠ B15 — the pair pattern rides to the Shop Fabrication
               sheets, which build their members off these instances.
               ⚠ **B22 — the ZONE's own pattern wins where it has one.**
               This used to read the SLOT only, on the reasoning that pairing
               is a horizontal walk and so belongs to the whole column. The
               walk is horizontal; the ROW it walks is not the column. Taking
               the column's answer braced an upper band wherever the ground
               row happened to be braced and left it bare above every window
               and door — unbraced from the slab to the plate at the one
               place a wall is already weakest. `applyDrawTimeBracing` now
               walks each row in its own right and writes the answer here.
               The slot is still the fallback, for a band nothing has
               reconciled yet (`effectiveZonesForSlot`'s padding), where it
               is exactly the old behaviour rather than a blank panel. */
            zone.bracePairPattern ?? slot.bracePairPattern,
            zone.bracePairHalf ?? slot.bracePairHalf,
            zone.bracePairPattern !== undefined ? zone.braceFigure : slot.braceFigure,
            /* ⚠ B19 — and the panel's own edited members, for the same reason
               the pattern rides: the Shop Fabrication sheets build off these
               instances, and a hand-edited panel that did not carry its edit
               would be drawn and cut as the panel it used to be. */
            slot.editedMembers,
            slot.panelName,
            /* B33 — only a Big Header carries these, and it carries them from
               the SLOT rather than the zone: a Big Header's height is what the
               user typed into its own left-bar field, not a band the wall was
               cut into. */
            zone.type === "big-header" ? { heightIn: slot.heightIn, includeSill: slot.includeSillOnBigHeader ?? false } : undefined,
          );
        }
      }
    }

    // Gable tiles aren't members of this wall's own `slots` array at all
    // (no PanelSlotType exists for them) — appended after the normal loop,
    // continuing this same wall's own direction counter so names interleave
    // correctly (e.g. "N8", "N9", ...) with no collisions. `slotIndexInWall`
    // is negative here — real slot indices are always >= 0, so a negative
    // one can never collide with a per-slot instance-grouping lookup keyed
    // by `${wallId}-${slotIndex}` elsewhere (e.g. Building3DView's
    // groupInstancesBySlot) the way a real 0-based index would risk.
    const gableTiles = gableTilesByWallId?.[wall.id];
    if (gableTiles) {
      gableTiles.forEach((tile, tileIndex) => {
        const slotIndexInWall = -(tileIndex + 1);
        if (tile.isColumn) {
          pushInstance(
            direction,
            wall.id,
            "column",
            tile.widthIn,
            slotIndexInWall,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            /* ⚠ **THE TILE'S REAL EDGES, with the ridge carried separately**
               — see `gablePeakApexOffsetXIn` below.

               Stage 1 handed the RIDGE height over as BOTH edges, and had to:
               the fabricated panel was flat-topped, so passing its edge
               height would have stopped the part short of the ridge by half
               its width times the pitch — 6.38in on a 20ft wall at 6:12, a
               real part cut short, the same class of fault as the "10'
               Column" sheet the note below records. Now that the panel is
               five-sided, the shop sheet describes the same part the 3D view
               draws only if the edges are the edges and the peak is the peak.
               `panelHeightInFor` takes the sheet's stated height from all
               three, so the sheet still reads the panel's tallest point. */
            tile.leftEdgeHeightIn,
            tile.rightEdgeHeightIn,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            /* ⚠ Panel-local, not along the wall: `apexXIn` is absolute wall x
               (like `xStartIn`) and every builder downstream works in the
               panel's own coordinates. */
            tile.apexXIn !== undefined && tile.apexHeightIn !== undefined && tile.xStartIn !== undefined
              ? { offsetXIn: tile.apexXIn - tile.xStartIn, heightIn: tile.apexHeightIn }
              : undefined,
          );
          return;
        }
        if (tile.isWindow) {
          // Gable window (Tommy: "add an option to click-edit gable end
          // panels to become window gable end panels... this is just a
          // small version of an inclined panel that should follow all of
          // inclined panel dynamics. the only difference is that it uses
          // the top of the RO below it as its slot. dont forget jack
          // studs") — 2 real pieces sharing this one tile's own slot index
          // (same "N header + sill(s) share a slotIndexInWall" convention a
          // real wall window already uses): a reduced-height "gable" cap
          // (still built via buildGablePanelMembers, just anchored at the
          // window's own RO-top instead of the eave — no new shape) plus
          // sill instance(s) below it, reusing 100% of the existing
          // "sill" pricing/Shop-Drawing/shipping machinery. Jack studs are
          // derived downstream from this cap instance the same way a real
          // window's jack studs are derived from its own "header" instance
          // (see page.tsx's shippingJackStudRefs, extended to also match a
          // gable cap via sourceSlotType === "window").
          /* ─────────────────────────────────────────────────────────────
             ⚠ **NO SILL, AND THE OPENING GOES DOWN TO THE TRUSS PLATE.**

             > *"Those are made by a Gable inclined panel just turned into a
             > header panel without a sill - bottom edge is just the truss
             > plate."* — Tommy, 2026-11-01

             Both halves of that were wrong here until 2026-11-15. A gable
             window was built like a WALL window: a sill band at the bottom and
             sill instances to fill it, so the rough opening floated
             `sillHeightIn` above the row's own base. His rule is that the
             opening's bottom edge IS the plate the gable row stands on — so
             the sill height is out of the arithmetic entirely, and no sill is
             fabricated.

             ⚠ `tile.windowSillHeightIn` is still CARRIED on the instance, and
             deliberately: a stored project may have one, the elevation editor
             still offers the field, and silently dropping a number somebody
             typed is worse than ignoring it here where the reason is written
             down. It no longer moves anything.
             ───────────────────────────────────────────────────────────── */
          /* ⚠ **THE PANEL COMES FIRST — Tommy, 2026-11-19.** This was the
             third copy of the arithmetic (with the 3D view and the elevation),
             and like both of them it gave the opening its full requested
             height and let the gable panel above take the leftovers. On a shed
             Tiny House that left 3.2in of panel at the tile's short edge:
             *"theres an obvious gap. the tilted part should be flush with the
             top of the roof line like all the other gable panels and the
             window RO space should be under it."* `gableWindowFit` is the one
             rule all three read now, and it measures the SHORT edge. */
          const requestedRoHeightIn = tile.windowHeightIn ?? standardWindowHeightDefaultIn.value;
          const windowHeightIn =
            gableEaveHeightIn !== undefined
              ? gableWindowFit(
                  tile.leftEdgeHeightIn - gableEaveHeightIn,
                  tile.rightEdgeHeightIn - gableEaveHeightIn,
                  requestedRoHeightIn,
                ).roTopZIn
              : requestedRoHeightIn;
          const roTopIn = gableEaveHeightIn !== undefined ? gableEaveHeightIn + windowHeightIn : undefined;
          pushInstance(
            direction,
            wall.id,
            "gable",
            tile.widthIn,
            slotIndexInWall,
            "window",
            tile.windowHeightIn,
            tile.windowSillHeightIn,
            undefined,
            undefined,
            roTopIn !== undefined ? Math.max(0, tile.leftEdgeHeightIn - roTopIn) : undefined,
            roTopIn !== undefined ? Math.max(0, tile.rightEdgeHeightIn - roTopIn) : undefined,
          );
          /* ⚠ **No sill instances. Deleted 2026-11-15, not forgotten** — see the
             block above. A wall window is a header AND a sill; a gable window
             is *"a header panel without a sill"*, because there is nothing
             under its opening but the truss plate. */
          return;
        }
        pushInstance(
          direction,
          wall.id,
          "gable",
          tile.widthIn,
          slotIndexInWall,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          tile.leftEdgeHeightIn,
          tile.rightEdgeHeightIn,
          tile.isSafetyGap,
          tile.verticalGapIn,
        );
      });
    }
  }

  /**
   * ⚠ **THE WALLS THAT ARE NOT ON THE OUTLINE — B34 stride 2, 2026-11-17.**
   *
   * A second loop rather than one over a joined list, because the two differ
   * in every line of it: an interior wall has no compass direction, no corner
   * ownership, no box-beam coverage and no gable row above it. Joining them
   * would mean a conditional on every one of those, and the first time one was
   * missed a dividing wall would quietly take a neighbour's roofline.
   *
   * What it DOES share is everything that matters downstream: the same
   * `pushInstance`, so its panels are counted, weighed, priced, drawn,
   * fabricated and exported exactly like any other wall's. That is the whole
   * claim of *"a wall can be interior"*.
   */
  for (const [index, wall] of (footprint.interiorWalls ?? []).entries()) {
    /* ⚠ Out of scope. Safe to skip BEFORE the series is taken, because
       `interiorWallSeries` is a pure function of the wall's position in the
       list and not of how many in-scope walls came before it — so excluding
       one interior wall cannot renumber the others. Pinned by a test. */
    if (excludedWallIds?.has(wall.id) === true) continue;
    const series = interiorWallSeries(index);
    const slots = wallSlots[wall.id] ?? [];
    /* ⚠ **B34 stride 3b — a wall that carries the roof is taller than its
       story**, and how much taller is not this function's business to work
       out: see `interiorBearingWallsByWallId`. */
    const bearing = interiorBearingWallsByWallId?.[wall.id];
    /* ⚠ **A BOND BEAM CROSSES AN INTERIOR WALL TOO — 2026-12-09, for
       Coventry's ring beam.**

       > *"I believe this would mean it is an lvl inside wythe and an lvl
       > outside wythe with 3/4\" plywood skins on top and bottom."*
       > — Tommy, 2026-12-09, which is `buildBoxBeamMembers` verbatim.

       This read `[]` until today, and the branch below pushed one instance
       per slot whatever was on the wall. So a Mid-Wall Bond Beam placed on an
       interior wall — a control that wall's own Elevation view has offered
       since B34 — **banded nothing**: the panels above and below it stayed
       one panel, and a user got a drawing of a beam with no joint under it.
       A perimeter ring beam that stops at the first cross-wall is not a ring. */
    const midWallBeams = midWallBeamsByWallId?.[wall.id] ?? [];
    for (let slotIndexInWall = 0; slotIndexInWall < slots.length; slotIndexInWall++) {
      const slot = slots[slotIndexInWall]!;
      /* Same rule as the outline loop: a framed void fabricates nothing. */
      if (slot.type === "open") continue;
      if (!SIMPLE_NAMED_TYPES.has(slot.type)) continue;
      if (bearing === undefined) {
        /* ⚠ **No beam on this wall is today's path, untouched.** Routing an
           unbeamed wall through the splitter would set `heightOverrideIn` on
           every panel of every Multiplex, which every reader downstream
           prefers over `wallHeightFt * 12` — the same number by a different
           road, and a different road is how a float drifts. */
        if (midWallBeams.length === 0 || storyHeightIn === undefined) {
          pushInstance(series, wall.id, slot.type as NamedPanelType, slot.widthIn, slotIndexInWall);
          continue;
        }
        /* `Infinity` for the course limit, not `maxPanelHeightIn`: banding an
           interior wall by HEIGHT is `interiorBearingWallBuilds`' job and only
           a roof-bearing wall has an answer for how tall it really is. This
           branch splits for the beam and for nothing else. */
        const beamBands = computeWallVerticalBandsForSlotWithMaxHeight(
          slotIndexInWall,
          storyHeightIn,
          midWallBeams,
          Infinity,
          panelHeightInRange.minIn,
        );
        for (const band of beamBands) {
          pushInstance(
            series,
            wall.id,
            slot.type as NamedPanelType,
            slot.widthIn,
            slotIndexInWall,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            band.topIn - band.bottomIn,
            beamBands.length > 1 ? band.bandIndex : undefined,
          );
        }
        continue;
      }
      /* ⚠ **The SAME band splitter the outline uses**, with the wall's own
         full height standing in for the story height and his own course limit
         standing in for the project's. Not a second greedy loop written here:
         the 3D view bands the identical boxes through the identical function,
         and two implementations of "where does this wall break" is how a plan
         and a model come to draw different joints.

         ⚠ **`heightOverrideIn` is set even when there is only ONE band**, and
         it has to be. Every reader downstream resolves a panel's height as
         `heightOverrideIn ?? wallHeightFt * 12`, so a single 14ft panel that
         left the field empty would be drawn, weighed, cut and stencilled as an
         8ft one — the whole stride, lost to an absent field. */
      const bands = computeWallVerticalBandsForSlotWithMaxHeight(
        slotIndexInWall,
        bearing.panelTopIn,
        /* ⚠ Was `[]`. A beam's own `heightIn` is measured from this story's
           floor and so is `panelTopIn`, so the two share an origin and a
           roof-bearing wall bands for its beam AND its courses in one pass. */
        midWallBeams,
        bearing.courseMaxHeightIn,
        panelHeightInRange.minIn,
      );
      for (const band of bands) {
        pushInstance(
          series,
          wall.id,
          slot.type as NamedPanelType,
          slot.widthIn,
          slotIndexInWall,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          band.topIn - band.bottomIn,
          /* Only a wall that genuinely broke into courses carries a band
             index — his one-panel case is one panel, not band 0 of one. */
          bands.length > 1 ? band.bandIndex : undefined,
        );
      }
    }
  }

  return instances;
}

/**
 * Combines the instances that share a single rendered slot (a window slot
 * has 1 header + however many sills share its run) into one label for that
 * slot's single on-canvas rectangle — e.g. `["N3", "N4", "N5"]` -> `"N3+4+5"`.
 *
 * **⚠ THIS FUNCTION USED TO PARSE ITS INPUT, AND THE HYPHEN DROP BROKE IT
 * SILENTLY.** It was:
 *
 *     const [prefix] = instances[0]!.name.split("-");
 *     const numbers = instances.map((inst) => inst.name.split("-")[1]);
 *     return `${prefix}-${numbers.join("+")}`;
 *
 * With `"N4"`, `split("-")` returns `["N4"]`, so `prefix` became `"N4"` and
 * every entry of `numbers` became `undefined` — rendering
 * **`N4-undefined+undefined`** on every multi-instance slot, which is every
 * window slot in the building. It threw nothing, and no test that did not
 * look at the string would have failed.
 *
 * The fix is not a better regex: the instance now CARRIES its direction and
 * its number as fields (see `PanelInstance`), so this no longer round-trips
 * through its own display string. `panelInstances.test.ts` has a test named
 * for the exact broken rendering, so the failure mode cannot come back
 * quietly through some other parse.
 *
 * The combined label drops the hyphen too — `N3+4+5`. It is a screen and
 * drawing label rather than a stencilled panel id, so the stencil constraint
 * does not strictly bind it, but two conventions one character apart is how
 * the wrong one gets stencilled.
 *
 * ⚠ **B36 stride 3 — HAND IT THE PANEL NUMBERS AND IT LABELS BY NUMBER
 * INSTEAD.** *"the label IS the number"*: `0042`, or `0042+0043` where one
 * drawn rectangle covers a window's header and its sill. The location (`N3`)
 * becomes a separate field wherever a caller shows both, never a second half
 * of the same token.
 *
 * ⚠ **It falls back to the name when ANY instance in the group has no
 * number**, rather than labelling the group half one way and half the other.
 * That happens in two real cases: a caller with no project context (a sheet
 * rendered on its own), and a panel drawn since the project was issued, which
 * genuinely has no number yet. A mixed label would be the worst of the three
 * answers — it would read as a number for the panels that have one and as a
 * location for the panels that do not, in one string.
 */
/**
 * ⚠⚠ **THE KEY EVERY BY-NAME INSTANCE MAP USES — `"0|N3"`, `"1|N3"` — added
 * 2026-12-12.**
 *
 * Three maps are keyed this way: a panel's NUMBER (for every drawing), its
 * compass DIRECTION (for the chip colour) and its POSITION in the install
 * order (`installSequenceItems`). All three hold `PanelInstance`s or instance
 * names and nothing else — they do not know which export family a panel
 * belongs to, which is why they are keyed by name rather than by `panelKey`.
 * That was unambiguous for as long as only the ground storey had numbers.
 *
 * ⚠ **It is not any more, and the failure is a WRONG number rather than a
 * missing one.** `FootprintCanvas` is handed `secondStoryAllInstances` when
 * the second storey is the viewed one, and `Building3DView` draws both
 * storeys from one map. With names alone, every upper-storey panel on the
 * plan and in the model would be labelled with the GROUND panel of the same
 * name — confidently, silently, and on the drawing a crew reads.
 *
 * ⚠ **Build the map with this function and read it with this function.** Both
 * sides calling one formula is the whole protection; a map built with a
 * template literal somewhere else is how the two come to disagree, and a
 * disagreement here reads as "no number" at best.
 */
export function instanceLookupKey(inst: { name: string; storyIndex?: number }): string {
  return `${inst.storyIndex ?? 0}|${inst.name}`;
}

export function combinedPanelLabel(
  instances: PanelInstance[],
  /** Each instance's panel number by `instanceLookupKey` — see
   *  `panelNumbering`. ⚠ Keyed by name AND storey since 2026-12-12; a
   *  name-only map silently labels an upper-storey panel with the ground
   *  panel's number. */
  panelNumberByName?: ReadonlyMap<string, string>,
): string {
  if (instances.length === 0) return "";
  if (panelNumberByName !== undefined) {
    const numbers = instances.map((inst) => panelNumberByName.get(instanceLookupKey(inst)));
    /* ⚠ Sorted, where the series-index branch below keeps instance order. A
       window slot's header and sill arrive header-first, which read as
       `0019+0018` on the plan — a descending pair looks like a typo, and the
       numbers are zero-padded so a lexical sort is a numeric one. */
    if (numbers.every((n): n is string => n !== undefined)) return [...numbers].sort().join("+");
  }
  if (instances.length === 1) return instances[0]!.name;
  const prefix = instances[0]!.direction;
  const indices = instances.map((inst) => inst.indexInSeries);
  return `${prefix}${indices.join("+")}`;
}

/**
 * ⚠ **A 3D MODEL'S GROUP NAME — `0042_N3` — B36 stride 3, 2026-11-18.**
 *
 * The one place in this stride where a panel's NUMBER and its LOCATION are
 * concatenated into one token, and it is forced rather than chosen: a group
 * name in an OBJ file (and in SketchUp's Outliner, which is what a person
 * reads it in) is a single string with nowhere to put a second field.
 *
 * Number first, so the Outliner sorts in panel order; the location kept,
 * because it is what somebody standing in the model is looking for. With no
 * numbers handed in it is exactly the old label, so an export from a caller
 * with no project context is unchanged.
 */
export function exportGroupLabel(
  instances: PanelInstance[],
  panelNumberByName?: ReadonlyMap<string, string>,
): string {
  const location = combinedPanelLabel(instances);
  const numbered = combinedPanelLabel(instances, panelNumberByName);
  return numbered === location ? location : `${numbered}_${location}`;
}

/**
 * ⚠⚠ **A PANEL'S LABEL, AS TWO TOKENS AND A COLOUR — 2026-12-12.**
 *
 * > *"I think it makes the most sense for each panel to show it's name and the
 * > lettering be colored as to indicate which side it's on: blue north, etc.
 * > ... I think having the 0043 is a must on all sheets so the subscript,
 * > double name I think is a good way to describe these panels."*
 * > — Tommy, 2026-12-12
 *
 * `combinedPanelLabel` above answers *"what is the one string for this
 * rectangle"*, and when the project has numbers that string is the NUMBER and
 * the location is gone. That was right for a chip on a shop sheet, which has a
 * second field beside it; it is wrong for the plan, the elevation and the 3D
 * view, which had only the one string and therefore showed only the number.
 *
 * This returns both, plus the series label the colour comes from, so all four
 * drawing surfaces can render the same thing:
 *
 * | field | the Tiny House, issued | the same, un-issued |
 * | --- | --- | --- |
 * | `primary` | `"0018"` | `"N3"` |
 * | `secondary` | `"N3"` | `""` |
 * | `series` | `"N"` | `"N"` |
 *
 * ⚠ **`primary` is never empty and `secondary` may always be.** A caller
 * renders `primary` and treats `secondary` as an optional subscript — so a
 * project with no numbers, a panel drawn since the issue, and a sheet rendered
 * with no project context all degrade to exactly today's single location
 * label rather than to a blank.
 *
 * ⚠ **`secondary` is OMITTED when it would equal `primary`**, which is that
 * un-issued case. Printing `N3` twice, once large and once small, reads as a
 * rendering fault rather than as a panel.
 *
 * ⚠ **`series` is `undefined` when the instances in the group do not agree on
 * one**, rather than taking the first one's. One drawn rectangle covers a
 * window's header and its sills, which always share a wall — so in practice
 * they agree; the guard is there because a wrong colour is a worse answer than
 * a neutral one, and this is the one place a group could ever straddle two
 * walls. See `seriesLabelColor`, which paints `undefined` plainly neutral.
 */
export interface PanelLabelParts {
  /** The dominant token — the number(s) where there are any, else the
   *  location. Never empty for a non-empty group. */
  primary: string;
  /** The subordinate token — the location, or `""` when `primary` IS the
   *  location. */
  secondary: string;
  /** The wall series the colour comes from, or `undefined` when the group
   *  does not agree on one. */
  series: WallSeriesLabel | undefined;
  /**
   * ⚠ **The type code, ALREADY INCLUDED at the end of `primary`** — exposed
   * separately only for a consumer that wants the letter on its own (a shop
   * chip, a legend row). A renderer drawing `primary` must NOT print this
   * again beside it.
   */
  typeCode: string;
}

export function panelLabelParts(
  instances: PanelInstance[],
  /** Each instance's panel number by `instanceLookupKey` — the same map
   *  `combinedPanelLabel` takes. */
  panelNumberByName?: ReadonlyMap<string, string>,
): PanelLabelParts {
  const location = combinedPanelLabel(instances);
  const identity = combinedPanelLabel(instances, panelNumberByName);
  const first = instances[0]?.direction;
  const series = first !== undefined && instances.every((inst) => inst.direction === first) ? first : undefined;
  /* ⚠ **The letter rides on `primary`, not on `secondary`, because `primary`
     is what gets STENCILLED.** His 2026-12-13 standard: the number plus the
     letter are sprayed onto the physical panel, and the location subscript is
     a fact about the drawing, which the panel in the yard knows nothing
     about. So `0043 P` is the panel and `N3` is where it goes.

     ⚠ It rides on the un-numbered fallback too (`N3 P`). A letter that
     appeared only after issue would read as a drawing that changed its own
     notation, and the shop would have no way to tell which it was holding. */
  const typeCode = panelGroupTypeCode(instances);
  const primary = typeCode === "" ? identity : `${identity} ${typeCode}`;
  /* ⚠ Compared on `identity`, NOT on `primary`: `primary` now carries the
     letter, so `primary === location` is never true and an un-issued panel
     would print `N3 P` with `N3` again underneath it. */
  return { primary, secondary: identity === location ? "" : location, series, typeCode };
}
