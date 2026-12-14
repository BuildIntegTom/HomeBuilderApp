import {
  quantizeFootprint,
  repairWallToEighths,
  shiftSlotCoverage,
  toEighths,
  uncombineSafetyGapSlots,
  wallGeometryFor,
} from "@building-integrity/geometry";
import type {
  BoxBeamCoverage,
  Footprint,
  GableWindowReservation,
  OpeningAnchor,
  PanelSlot,
  RoofBearingAnchorMode,
  RunStopOpeningMemory,
  StoppedSlots,
  Story,
  TrussDoublingStrategy,
  WallRunStop,
} from "@building-integrity/geometry";
import type { Season } from "@building-integrity/calc-engine";
import type { GirtStyle } from "@building-integrity/panel-catalog";
import {
  BALE_FOUNDATION_FIELD_SPACING_DEFAULT_IN,
  BALE_FOUNDATION_TOP_DEPTH_DEFAULT_IN,
  BALE_FOUNDATION_BOTTOM_DEPTH_DEFAULT_IN,
  BALE_FOUNDATION_GAP_DEFAULT_IN,
  BOX_BEAM_SIZE_DEFAULT,
  ROOF_TRUSS_SPACING_DEFAULT_IN,
  priceRates,
  standardPanelHeightIn,
} from "@building-integrity/panel-catalog";
import type {
  BaleFoundationFieldSpacingIn,
  BoxBeamSizeId,
  BracingStyle,
  ClassicTrussTypeId,
  HighPerfTrussBearingShapeId,
  HighPerfTrussCavityDepthIn,
  HighPerfTrussTypeId,
  OctagonRingDiameterFt,
  RoofCatcherBeamShape,
  RoofSystemType,
  RoofTrussSpacingIn,
  SeismicZone,
  StudConfig,
} from "@building-integrity/panel-catalog";
import type { ViewerRole } from "./viewerRole";
import type { MidWallBeam } from "./midWallBeam";
import type { SpanningHeader } from "./spanningHeader";
import type { WallReviewNote } from "./wallReviewNotes";
import type { TilingBasis } from "./tilingBasis";
// Stage 4B, for `parseRedactedProjectFile` only. `redaction.ts` imports
// `ProjectState` back from here with `import type`, which is erased, so this is
// not a runtime cycle.
import { isRedactablePath, moneyStateKeysFor, readRedactionMarker } from "./cloud/redaction";

/**
 * Save/Load a project file — Tommy: "a saveable file that the user or
 * anyone could upload and look at the plans for." Bumps whenever a field
 * is added/renamed/removed from `ProjectState` below, so an old file from
 * a future incompatible version fails loudly (`parseProjectFile`) instead
 * of silently restoring a half-broken layout. One deliberate, bounded
 * exception: `parseProjectFile` also accepts the immediately-prior version
 * and migrates it forward. v18->v19: `boxBeamWallIds` (a plain Set of
 * fully-covered wall ids) became `boxBeamCoverageByWallId` (Tommy: "dragged
 * shorter and snap to the edge of each panel... just one section of the
 * wall") — Box Beam coverage can now start/stop partway through a single
 * wall, not just on/off per whole wall. A v18 file's coverage was always
 * "every slot of this wall" for each listed wall id, so it migrates
 * losslessly to `{startSlotIndex: 0, endSlotIndex: <that wall's own real
 * 2nd-story slot count>}` per wall — no roofline/height math needed this
 * time (v18 already has the real per-wall Truss-Plate-anchored heights).
 * v19->v20: added `midWallBeamsByStoryAndWallId` (Mid-Wall Bond Beam) — a
 * v19 file simply never had any (the feature didn't exist yet), so this
 * migration is trivial (defaults to `{ ground: {}, second: {} }`), unlike
 * v18->v19's real data reshape above.
 * v20->v21: `midWallBeamsByStoryAndWallId`'s own per-wall value changed
 * from a single `MidWallBeam` to a `MidWallBeam[]` (Tommy: multiple beams
 * per wall, each with its own independent horizontal coverage range) — a
 * v20 file's one beam per wall migrates losslessly to a 1-element array,
 * assigned a fresh id and full-width coverage
 * (`{startSlotIndex: 0, endSlotIndex: <that wall's own real slot count
 * for that story>}`), preserving exactly what a v20 file's beam always
 * meant (Stage 1: always full width). The top-level key itself is
 * unchanged (present in both v20 and v21), so no REQUIRED_STATE_KEYS
 * carve-out is needed this time — unlike v18->v19/v19->v20, which each
 * added/renamed a top-level key.
 * v21->v22: `roofProfilePointHeightsFt` changed from an ABSOLUTE height to
 * a RISE above the eave — a v21 file's absolute height migrates losslessly
 * by subtracting that project's own eave height (ground + second story
 * wall height, plus the shared truss-plate bearing height if `roofEnabled`
 * — see `computeSharedRooflineBearingHeightIn`), the same reference
 * `gableEaveHeightIn` in page.tsx already computes. Fixes a real bug: the
 * old absolute semantics meant an unconfigured default height could end up
 * BELOW a tall building's own eave (e.g. a 2-story building's eave sits
 * above the single-story-sane 16ft default), producing a roofline that
 * dips below the eave instead of rising above it.
 * v22->v23: each `MidWallBeam` gained a `kind` field ("box-beam" |
 * "web-braced-lintel") plus `lintelHeightIn` — Tommy: a second Mid-Wall
 * Bond Beam construction, "elongated header panels that have W bracing."
 * (That kind was later renamed "big-header-beam"/`bigHeaderBeamHeightIn` —
 * see remapLegacyBigHeaderBeamKind's own doc comment — but this entry
 * describes the schema as it stood at v22->v23, not current naming.)
 * A v22 file's beams have no `kind` at all — every one of them meant
 * "box-beam" (the only kind that existed), so migration is a straight
 * per-beam `kind: "box-beam"` stamp, `sizeId` passing through unchanged —
 * no cross-field lookups needed, the simplest migration in this file's
 * history so far. (That migration is gone as of v24 — v22 is now two
 * versions back and is rejected, per the one-version-back window.)
 * v23->v24: every stored length is quantized onto the 1/8in grid, so that a
 * wall's panel widths sum EXACTLY to the wall's own length (Tommy: "we must
 * remain absolutely precise on total lengths of wall segments being exactly
 * the same as the addition of all the panels"). Deliberately a load-time
 * REPAIR, not a re-tile: a re-tile would be a couple of lines shorter and
 * would throw away every manual panel-mover adjustment in the file, which is
 * real user work. Footprint corners snap via the same `quantizeFootprint` the
 * geometry ops now use; each slot width rounds independently and the residual
 * is shed round-robin over the standard/braced slots only, widest first — see
 * `repairStateToEighths`. Silent, with no Review Log entry: 1/8in is a shop
 * precision convention, not a building value, and nothing provisional moves.
 * v24->v25 (Project Smearforn, Stage 0): Foundation becomes an optional
 * scope-of-work branch (`foundationEnabled`), beside the Walls/Floors/Roof
 * checkboxes that already existed (Tommy: "I would like the turn off the
 * floor and foundation tools as default for now and primarily focus on
 * panelizing wall systems"). **A v24 file's `foundationEnabled` migrates to
 * `true`, NOT to the new-project default of `false`** — every project ever
 * saved was drawn with a Foundation tab, and a default change must never
 * take one away. That asymmetry (new project: off; existing file: on) is the
 * whole reason this is a version bump: an additive optional key with ONE
 * shared default needs no bump in this file at all (see `wallReviewNotes`,
 * `gableWindowAnchorsByWallId`, `maxPanelHeightIn`, every one of them added
 * without one). Nothing else moves: no length, no slot, no foundation type,
 * pier grid or floor system — those stay in state and in the file whether
 * their tab is shown or not, exactly as Floors and Roof already behaved.
 * Stage 3's own per-wall run-stop record (`wallRunStopsByWallId`) is added
 * here too, inert and empty, so the file format settles once this week
 * rather than twice — see the Smearforn plan's Stage 0.
 *
 * v25->v26 (one price): `priceModifier` becomes `pricePerSqFt`. ⚠ **THIS IS
 * THE FIRST MIGRATION IN THIS FILE'S HISTORY THAT RENAMES A KEY RATHER THAN
 * ADDING ONE**, and the first that cannot carry a stored value across. The old
 * key held a MULTIPLIER (1.3x by default) applied on top of per-panel-type
 * rates; the new one holds a RATE IN DOLLARS per square foot of coverage
 * (25 by default). Those are not convertible: translating a 1.4x markup into
 * a dollar rate would need the building's own areas, which a file parser does
 * not have and must not guess.
 *
 * **So every v25 file migrates to the catalog default of $25/sq ft, and any
 * customised markup it carried is dropped.** That is stated loudly rather than
 * hidden because it moves money: a project somebody had set to 1.5x will open
 * at a different price than it was saved at. It is nevertheless the right
 * answer, because the stored multiplier was double-counting in the first place
 * — Tommy, 2026-11-08, asked directly: *"those rates were all-in prices, the
 * 1.3x is double counting."* A v25 file's price was wrong by construction;
 * there is no faithful value to preserve.
 *
 * The rename is what forces the bump. An additive optional key needs none (see
 * `wallReviewNotes`, `maxPanelHeightIn`); a key whose NAME and UNIT both change
 * needs one, or `parseProjectFile`'s required-key check would reject every
 * existing file with "missing the pricePerSqFt field".
 */
export const PROJECT_FILE_VERSION = 26;

export interface ProjectState {
  /**
   * ⚠ Gable ends run up to the TOP of the roof panels, and the roof pulls
   * back to the gable walls' inner faces. Tommy's default, 2026-10-29.
   *
   * OPTIONAL, so a file saved before it existed still parses — and loads as
   * `true`. Those projects were drawn with the roof running over the gables,
   * so opening one now re-draws it the new way. That is deliberate: a silent
   * second default, kept only inside old files and invisible in the UI,
   * is worse than one visible change.
   */
  gableEndsFullHeight?: boolean;
  /**
   * ⚠ **Cut the roof to the building rather than laying it across the
   * bounding box — his ask of 2026-11-15, built 2026-11-18.**
   *
   * > *"can we have the roof be basically cut to fit the raised octagon
   * > gable perimeter?"* ... *"i do like the simple overhang as an
   * > option."*
   *
   * OPTIONAL, and a file saved before it existed loads as **true** — the
   * same choice `gableEndsFullHeight` above made and for the same reason:
   * a silent second default kept only inside old files is worse than one
   * visible change. ⚠ On a RECTANGLE the two settings draw the same
   * roof, so only an octagon or a courtyard reopens differently.
   */
  roofCutToFootprint?: boolean;
  /**
   * ⚠⚠ **THE RING ROOF'S OWN PITCH — rise per 12 of run, 2026-12-02.**
   *
   * Every other roof in this app reads its pitch off the gable walls' own
   * rise. A ring has no gable ends at all (`ringRoofGableBlockReason`), so
   * there was nothing to read one off and every courtyard in the app was
   * drawn at the catalog default. This is the dial, and it is **the only
   * place a ring roof's pitch is stored**.
   *
   * OPTIONAL, and a file saved before it existed loads as the catalog
   * default — which is the pitch that file was drawn at, so an old
   * courtyard reopens unchanged. Same choice `roofCutToFootprint` above made
   * for the opposite reason: there the old default moved, here it did not.
   *
   * ⚠ It is read ONLY on a ring. A non-ring project carries whatever is in
   * this field and nothing looks at it.
   */
  ringRoofPitchIn12?: number;
  /**
   * ⚠ Which pattern the wall brace overlay lays on every standard panel
   * (B15). The union is spelled out rather than imported for the same
   * reason `shapeTool` below is: this is a FILE SCHEMA, and importing a
   * package's type into it would make a rename there a silent change to
   * what old projects mean. `BracePairPattern` in panel-catalog is the
   * authority on what these DO.
   *
   * OPTIONAL, and a file saved before it existed loads as "superbrace" —
   * which is what those projects were drawn with, since that was the only
   * pattern the overlay had.
   */
  wallBracePattern?: "superbrace" | "braced" | "nailer";
  editorTab: "wall" | "foundation" | "floor" | "roof";
  viewMode: "plan" | "3d";
  /** ⚠ Must track `ShapeTool` in `DrawingToolPen`. Spelled out rather than
   * imported because this is a FILE SCHEMA and importing a component's type
   * into it would make a rename of a button a silent change to what old
   * projects mean. `draw-wall` joined on 2026-10-21; an older build reading
   * a file saved in that mode sees a tool it does not know, which is
   * harmless — the tool is ephemeral UI, and nothing about the BUILDING is
   * carried here. The half-picked corner and the pending split are
   * deliberately not saved at all. */
  shapeTool: "rectangle" | "octagon" | "bump-out" | "edit" | "drag-wall" | "draw-wall";
  footprint: Footprint | null;
  isBumpedOut: boolean;
  primaryCornerIds: Set<string>;
  offsetPx: { x: number; y: number };
  baseWallSlots: Record<string, PanelSlot[]>;
  leastAccessibleCorner: string;
  standardWidthIn: number;
  thicknessIn: number;
  densityLbFt3: number;
  wallHeightFt: number;
  /** A wall column taller than this auto-splits into stacked zones (Tommy:
   * "panels should have a default max height of 10'... this option
   * editable... in the panelizer tab"). Optional (not in
   * REQUIRED_STATE_KEYS) so older project files, which predate this
   * feature, still load — see parseProjectFile's own defaulting. */
  maxPanelHeightIn?: number;
  includeNailer: boolean;
  /**
   * How every girt row in the project is made up — `web` (two 2x4 bars and a
   * plywood web) or `blocking` (the same bars and a 2x6 laid flat, centred in
   * the depth), with `ring` reserved and not built yet.
   *
   * ⚠ **Optional, and absent means `web` — not the current default.** Every
   * file saved before 2026-11-03 was drawn, costed and sheeted with a plywood
   * web, so that is the panel it reopens as. Defaulting it to the new shop
   * default would silently re-cut somebody's saved building. See
   * `LEGACY_GIRT_STYLE`, which is that promise in one word, and
   * `DEFAULT_GIRT_STYLE`, which only a NEW project starts at.
   */
  girtStyle?: GirtStyle;
  /** Every interior/exterior finish AND product checked (Tommy: "change
   * those interior and exterior finishes to check boxes... a repertoire")
   * — replaces the old single-select interiorId/exteriorId. */
  checkedInteriorIds: Set<string>;
  checkedExteriorIds: Set<string>;
  /**
   * The ROOF's own assembly, which is not the wall's.
   *
   * > *"roof exterior is Mento 3000 and interior is intello."* — Tommy,
   * > 2026-11-01, giving the Plaster Master defaults surface by surface
   *
   * Until this existed the app had ONE envelope assembly for the whole
   * building, so a roof could not be Mento over Intello while the walls were
   * plastered both sides — which is the assembly he actually builds.
   *
   * ⚠ **Optional on purpose, so no `PROJECT_FILE_VERSION` bump.** A file
   * saved before this simply has no roof assembly and falls back to his
   * defaults on load; nothing stored is reinterpreted. Same treatment
   * `gableStructuralPanelWallIds` got.
   */
  checkedRoofInteriorIds?: Set<string>;
  checkedRoofExteriorIds?: Set<string>;
  season: Season;
  seismicZone: SeismicZone;
  foundationTypeId: string;
  pierSpacingFt: number;
  zipCode: string;
  role: ViewerRole;
  unitSystem: "imperial" | "metric";
  /**
   * ⚠ **Dollars per square foot of coverage — a RATE, not a multiplier.**
   * Replaced `priceModifier` at v26; see PROJECT_FILE_VERSION's v25->v26 note
   * for why the old value could not be carried across. Defaults to
   * `priceRates.coveragePerSqFt` ($25). A fabricator or proposer may change
   * it; a PUBLIC viewer is always shown the catalog figure instead, never
   * this one.
   *
   * ⚠ This is the app's ONE money key — the single field
   * `apps/web/app/cloud/redaction.ts` classifies as `"money"` and strips from
   * a browsed document. Renaming it means the database's redaction marker
   * names a different path, which is why v26 needs a `browse_schema_redaction`
   * row of its own before any v26 document can be browsed.
   */
  pricePerSqFt: number;
  floorSystemId: string | null;
  perpendicular2x4Enabled: boolean;
  /** Bale Foundation framing (Tommy: "the top framing member, bottom
   * framing member, and gap to be ui changable"). Optional (not in
   * REQUIRED_STATE_KEYS) so older project files, which predate this
   * feature, still load — see parseProjectFile's own defaulting. */
  baleFoundationTopDepthIn?: number;
  baleFoundationBottomDepthIn?: number;
  baleFoundationGapIn?: number;
  baleFoundationFieldSpacingIn?: BaleFoundationFieldSpacingIn;
  /** Rodent/air-sealed steel + clay bottom skin (Tommy: "a default option
   * to add to the bottom of the lowest floor framing member") — default
   * ON, optional for the same old-file-compat reason as the other Bale
   * Foundation fields above. */
  floorBottomSkinEnabled?: boolean;
  roofSystemTypeId: RoofSystemType;
  /** "peaked" = 1 top point (a ridge); "flat-top" = 2 independently
   * adjustable top points (Tommy: "options for peaked trusses with 1 point
   * on the top, or two points to make a triangle shaped with the top
   * chopped off") — the roofline gable-end panels tile up to meet. Global
   * (Roof tab), same as the single ridge height it replaces. */
  roofProfileType: "peaked" | "flat-top";
  /** One real RISE above the eave (ft), per profile point, index-matched to
   * `roofProfileType`'s own point count (length 1 for "peaked", 2 for
   * "flat-top") — fully independent, not forced symmetric. Relative to the
   * eave (not an absolute height) so a project's own default/unconfigured
   * profile always rises above whatever eave height that project actually
   * has (ground + second story + shared truss-plate bearing height), no
   * matter how many stories or what box beam is in play — see
   * `PROJECT_FILE_VERSION`'s own v21->v22 doc comment. */
  roofProfilePointHeightsFt: number[];
  /** Per-wall along-wall position (inches from the wall's start corner) for
   * each profile point, index-matched the same way — Tommy: "drag wall
   * tool the peak of this triangle," now generalized to up to 2
   * independently-placeable points per wall. `null` means "not yet
   * customized" (auto-centered — see computeGableTiledRow's own resolution
   * in page.tsx), same sentinel meaning the old single-position field's
   * absent-entry convention had (an explicit `null` instead of an absent
   * array index, since JSON has no `undefined`). */
  gableProfilePositionsInByWallId: Record<string, (number | null)[]>;
  /** Gable end window panels (Tommy: "add an option to click-edit gable end
   * panels to become window gable end panels") — per-wall reservation list,
   * anchored the same way an opening on a normal wall is (see
   * computeGableTiledRow's own GableWindowReservation doc comment).
   * Optional (not in REQUIRED_STATE_KEYS) so older project files, which
   * predate this feature, still load — see parseProjectFile's own
   * defaulting to an empty record (no gable windows), matching every such
   * file's pre-existing behavior exactly. */
  gableWindowAnchorsByWallId?: Record<string, GableWindowReservation[]>;
  /** A single gable panel can't be fabricated taller than
   * GABLE_PANEL_MAX_HEIGHT_IN (packages/panel-catalog) — this is a
   * user-tunable threshold AT OR BELOW that real physical ceiling; the
   * difference between it and the true truss-bottom height (if any) is
   * filled by a real vertical safety-gap tile instead of silently clamped.
   *
   * ⚠ **That ceiling rose from 96in to the main story panel height on
   * 2026-11-13** (his *"They should be trapezoid and can be up the height of
   * the main story panels"*). A file holding exactly the old 96 is RAISED to
   * the new ceiling on load rather than kept — see page.tsx's load handler,
   * which explains why. A smaller stored value was a real choice and stands. */
  maxGablePanelHeightIn: number;
  trussPlateInsetIn: number;
  /** Energy-heel (raised-heel) truss seat height (Tommy: "have the truss
   * seat be the full panel width AND THEN go vertical for 6in
   * (adjustable)") — 0 disables it. See computeGableTiledRow's own
   * `heelHeightIn` param. */
  heelHeightIn: number;
  /** Where the gable roofline's slope actually starts lifting off — see
   * computeGableTiledRow's/resolveAnchors' own RoofBearingAnchorMode doc
   * comment. Optional (not in REQUIRED_STATE_KEYS) so older project files,
   * which predate this toggle, still load — see parseProjectFile's own
   * defaulting to `"truss-heel"`, matching every such file's pre-existing
   * behavior exactly. */
  roofBearingAnchorMode?: RoofBearingAnchorMode;
  /** Which walls (and exactly which of their own 2nd-story slots) have a
   * Box Beam rather than a Truss Plate (Tommy: "options for being a ring
   * all the way around or just one section of the wall... dragged shorter
   * and snap to the edge of each panel") — see BoxBeamCoverage/
   * computeRoofBearingSegments in the geometry package. A wall with no
   * entry uses a Truss Plate along its own full length. Only meaningful
   * once a 2nd story exists. */
  boxBeamCoverageByWallId: Record<string, BoxBeamCoverage>;
  /** Which box-beam size/material every selected wall uses, project-wide
   * — see BOX_BEAM_SIZE_OPTIONS in boxBeamMembers.ts. */
  boxBeamSizeId: BoxBeamSizeId;
  /** Which walls (on either story) have one or more Mid-Wall Bond Beams,
   * each with its own height/size/horizontal coverage (Tommy: "cellulose
   * box beam"... "same beam, positionable at any height in the wall"...
   * multiple beams per wall, each with independent partial horizontal
   * coverage) — see MidWallBeam/computeWallVerticalBandsForSlot. A story
   * with no entries here uses a single full-height row, exactly as before
   * this feature existed. Story-keyed (unlike boxBeamCoverageByWallId,
   * which is inherently second-story-only) since a bond beam can exist on
   * either story. */
  midWallBeamsByStoryAndWallId: Record<"ground" | "second", Record<string, MidWallBeam[]>>;
  /** Smearforn Stage 2b's spanning ("triple") headers — one header panel
   * over a slot-index RANGE, structurally the same record a Mid-Wall Bond
   * Beam carries (Tommy, 2026-09-24, on the model: "Yes, that's what it
   * is"). See `SpanningHeader`.
   *
   * **Optional, and therefore NOT a `PROJECT_FILE_VERSION` bump.** It is an
   * additive key with ONE shared default — absent (every file ever saved)
   * means no spanning headers, which is byte-identical to today's behaviour
   * — and this file's own v24->v25 note states that such a key needs no bump
   * (`wallReviewNotes`, `gableWindowAnchorsByWallId` and `maxPanelHeightIn`
   * were all added without one). Stage 0 deliberately did NOT pre-land this
   * key, because inventing the stored shape of an unconfirmed model is the
   * thing that log exists to prevent; the model is confirmed now, so the key
   * lands with the feature. It still needs a classification in
   * `cloud/redaction.ts`, which it has (`not-money`). */
  spanningHeadersByStoryAndWallId?: Record<"ground" | "second", Record<string, SpanningHeader[]>>;
  roofCatcherBeamOffsetIn: number;
  roofCatcherBeamShape: RoofCatcherBeamShape;
  /** Octagon roof-catcher ring's outside diameter (ft) — only shown/used
   * when the footprint is an octagon (8 corners), see octagonRingMembers.ts. */
  octagonRingDiameterFt: OctagonRingDiameterFt;
  /** Roof tab's own truss layout editor (Tommy: "the full 'panelized'
   * layout... spacing and doubles at the ends, or every member is a double
   * stud") — which of the 8 truss styles (6 classic + 2 high-performance)
   * is active, plus on-center spacing and sistering strategy. Optional
   * (not in REQUIRED_STATE_KEYS) so older project files, which predate this
   * feature, still load — see parseProjectFile's own defaulting. */
  roofTrussCategory?: "classic" | "high-perf";
  selectedClassicTrussId?: ClassicTrussTypeId;
  highPerfTrussTypeId?: HighPerfTrussTypeId;
  highPerfTrussCavityDepthIn?: HighPerfTrussCavityDepthIn;
  highPerfTrussBearingShapeId?: HighPerfTrussBearingShapeId;
  roofTrussSpacingIn?: RoofTrussSpacingIn;
  roofTrussDoublingStrategy?: TrussDoublingStrategy;
  /** Wall ids with "Add Gable End" enabled in the elevation view — see
   * page.tsx's elevationControls. Capped at 2, and the 2nd must be
   * areWallsOppositePair with the 1st (see gableEndToggleBlockReason in
   * page.tsx) — the roof-catcher beam's run is computed directly from these
   * 2 walls + gablePeakPositionInByWallId via computeRidgeLine, so no
   * separate run-length field needs to round-trip here. */
  gableEndWallIds: Set<string>;
  /** Which of `gableEndWallIds` are in "panels/beam" mode (Tommy: gable end
   * config is "the determining factor" for roof options) — `roofSystemTypeId`
   * above is now DERIVED from this at runtime rather than independently set,
   * but still round-trips here for a legacy-file migration fallback (see
   * parseProjectFile: an old save with `roofSystemTypeId === "structural-panel"`
   * and no entry here defaults every one of its own `gableEndWallIds` into
   * this set instead of silently losing that choice). Optional (not in
   * REQUIRED_STATE_KEYS) — older project files predate this field. */
  gableStructuralPanelWallIds?: Set<string>;
  /** Every real story, ground floor first (page.tsx's own `stories` memo —
   * see the Story type's own doc comment). Only `stories[1]` (if present)
   * round-trips as genuinely independent data here; `stories[0]` is
   * reconstructed on load from `wallHeightFt`/`baseWallSlots` instead (see
   * page.tsx's load handler), so a saved `stories[0]` entry is otherwise
   * unused by the loader — kept for shape-completeness/symmetry, not because
   * anything reads it back out. */
  stories: Story[];
  panelizationType: "loose-packed-braced" | "square-bale-panels" | "timber-frame-curtain";
  timberFrameCurtainPanelType: "standard" | "braced";
  timberFrameCurtainWidthIn: number;
  /** Square Bale Panel-only controls (Tommy: nailer "slide" + "double 2x4
   * studs, or double 2x6 studs"). Nailer offset is a numeric slide amount,
   * not a literal drag gesture yet — see buildNailer's doc comment. */
  nailerOffsetIn: number;
  squareBaleStudConfig: StudConfig;
  /** The DEFAULT pattern/mirror a brand-new braced panel gets
   * auto-suggested with — no longer forces every braced panel project-wide
   * (Tommy: "softly decouple [seismic auto-population] to be an original
   * suggestion... allows the user to change each panel"); each slot's own
   * choice now lives directly in `baseWallSlots` (see `PanelSlot.bracedPattern`). */
  bracingStyle: BracingStyle;
  /** True once this file has gone through the braced-state-is-real-stored-
   * data migration (see page.tsx's load handler) — absent (an old file,
   * predating this field) means `baseWallSlots` has zero "braced" slots
   * stored and needs the one-time corner/spacing seed pass on load, exactly
   * reproducing what the old derived-overlay system would have rendered.
   * Deliberately NOT in `REQUIRED_STATE_KEYS` — its absence is the whole
   * migration signal, not an error. */
  bracedStateSeeded?: boolean;
  /** Landscape title-block metadata (Tommy: "project, site, date, etc.") —
   * see DocumentMetaContext.tsx. Site/date are derived from other state
   * already in this file (zipCode, current date), so only the project name
   * itself needs to round-trip here. */
  /**
   * ⚠ **How a rough opening's jack studs are made up** — and it was NOT
   * SAVED AT ALL until 2026-11-14, which was a real defect rather than an
   * omission: it changes the clear rough opening on both sides, a Big
   * Header's chord lengths and its web's end inset, so a project saved with
   * 2x4 jack studs reopened as plywood and quietly became a different
   * building.
   *
   * ⚠ Spelled out rather than importing `JackStudConfig`, like every union
   * in this file: a rename in panel-catalog must not silently change what an
   * old project means. `jackStudMembers.ts` is the authority on what these
   * DO. **OPTIONAL, so a file saved before it existed loads as `"plywood"`**
   * — which is what those projects were drawn with, since nothing persisted
   * anything else — and therefore not a `PROJECT_FILE_VERSION` bump.
   */
  jackStudConfig?: "plywood" | "2x4-stud" | "plywood+ext-2x4" | "plywood+int-2x4" | "plywood+2x4";
  projectName: string;
  /**
   * ⚠ **Tip4urTime's permanent id for this project, and THE PANEL NUMBERS
   * — `0042` — issued for it.** Both are **OPTIONAL, and therefore NOT a
   * `PROJECT_FILE_VERSION` bump** — a design that has never been issued for
   * fabrication has neither, which is the honest state rather than a default
   * to invent, and an older build reading them simply ignores them.
   *
   * ⚠ **The id never changes, including when the project is renamed** — his
   * requirement, because the name is what a client sees and the id is what a
   * re-import matches.
   *
   * ⚠ **`tip4urTimePanelCodes` IS THE PANEL NUMBER LEDGER — B36 stride 2,
   * 2026-11-18 — and the field keeps its historical name on purpose.** It used
   * to hold one export's private join key (`P-0042`); it now holds the one
   * number the app shows, the sheet prints and the shop stencils. Renaming the
   * field would make an older build read `undefined` and **reissue every number
   * in the project**, which is the single failure this ledger exists to
   * prevent — so the name is wrong and staying.
   *
   * ⚠ **The VALUES changed format and are remapped on load**, which is
   * possible precisely because `P-` is a parseable prefix: see
   * `remapLegacyPanelCodePrefix`. A value remap, not a version migration.
   *
   * ⚠ **Spelled out rather than importing `PanelNumberLedger`.** This is a
   * FILE SCHEMA; importing a package's type would make a rename there a silent
   * change to what old projects mean, which is the rule the fields above
   * already follow. `panelNumber.ts` in panel-catalog is the authority on what
   * these DO — in particular that `nextSeq` never goes backwards, so a deleted
   * panel's number is never reissued to a different panel.
   *
   * ⚠⚠ **`nextSeqByPhase` added 2026-12-13 with the number blocks, and this
   * file is where it would have been LOST.** The normaliser below rebuilds the
   * ledger field by field, so a field the package type gains and this schema
   * does not is dropped on load — every block would restart at its own start
   * and reissue numbers that are already painted on panels. Optional, so no
   * `PROJECT_FILE_VERSION` bump: a file written before the blocks has no
   * counters and falls back to the block starts, which is correct for it.
   *
   * ⚠ Typed `Record<string, number>` rather than `InstallPhase` for the same
   * reason the rest is spelled out: a rename in the package must not silently
   * change what an old project means.
   */
  tip4urTimeProjectId?: string | null;
  tip4urTimePanelCodes?: { codesByKey: Record<string, string>; nextSeq: number; nextSeqByPhase?: Record<string, number> };
  /**
   * When the numbers above were issued, ISO, or absent while they are
   * provisional. ⚠ **Optional, and therefore NOT a `PROJECT_FILE_VERSION`
   * bump** — a project issued before this field existed has a ledger and no
   * date, and the Review Log says exactly that rather than inventing one.
   */
  panelNumbersIssuedAt?: string | null;
  /** Panelizer's own "keyhole" scope-of-work checkboxes (Tommy: "I want
   * this tab to be the keyhole to getting down to what editor tools are
   * needed for this user's project") — gate which of the Wall/Floor/Roof
   * editor tabs are relevant, and which of their own Detail Guide/Shop
   * Drawing pages show up. Foundation has no such checkbox (always
   * relevant). Walls defaults on since a footprint can't exist without it;
   * Floors/Roof default off (Tommy: "default is that walls are the only
   * checked of these three original branches"). */
  wallsEnabled: boolean;
  floorsEnabled: boolean;
  roofEnabled: boolean;
  /**
   * ⚠ **Is this project selling window and door openings? — his 2026-12-10
   * scope switch.** *"We are not selling any window or door packages, just
   * walls and beam boxes for this project."*
   *
   * ⚠ **Optional on purpose, so no `PROJECT_FILE_VERSION` bump**, the same
   * treatment `checkedRoofInteriorIds` got. Absent means **true**, i.e. full
   * scope, which is what every file saved before today meant — and it has to
   * be read that way round: defaulting absent to `false` would reinterpret
   * every stored building as one with no openings for sale.
   *
   * ⚠⚠ **IT IS NOT THE ONLY THING THAT HAS TO BE SAVED FOR THIS SWITCH TO
   * SURVIVE A ROUND TRIP.** Turning it off rewrites the slots — each window
   * becomes a `standard` panel carrying its original self in
   * `PanelSlot.suppressedOpening` — so the slots themselves hold the parked
   * openings and are already saved with the project. This flag is what tells
   * the UI which way the box is set; the geometry is in the slots. Saving one
   * without the other is the failure to watch for.
   */
  openingsEnabled?: boolean;
  /**
   * ⚠⚠ **WALLS DRAWN BUT NOT SUPPLIED — 2026-12-11, for Coventry's two
   * long glass faces.** See `ProjectScope.excludedWallIds`.
   *
   * > *"A hybrid: 2x6 walls run the other way, and they are out of our
   * > scope."* — Tommy, 2026-12-09
   *
   * ⚠ **UNLIKE `openingsEnabled`, THIS ONE IS THE WHOLE TRUTH.** That flag
   * is only half a round trip, because turning openings off rewrites the
   * SLOTS and the geometry lives there. A wall exclusion changes no slot at
   * all — the wall keeps every panel it had so it can still be edited while
   * out of scope, and the exclusion is applied downstream at
   * `allPanelInstances`. So this array IS the state, and saving it is
   * sufficient.
   *
   * ⚠ **Optional, and absent means every wall is in scope**, so no file
   * written before it existed changes meaning and no migration runs. An
   * empty array is never written — see `setWallInScope`.
   */
  excludedWallIds?: string[];
  /** The fourth scope-of-work branch, added in v25 (Tommy: "I would like
   * the turn off the floor and foundation tools as default for now"). New
   * projects start `false`; a v24 file, which has no such key, migrates to
   * `true` so an existing design never silently loses its Foundation tab —
   * see PROJECT_FILE_VERSION's own v24->v25 note. Unchecking it hides the
   * tab and its Detail Guide page; it deletes nothing (`foundationTypeId`,
   * `pierSpacingFt` and every derived pier/foundation geometry stay put). */
  foundationEnabled: boolean;
  /** Stage 3's per-wall unbuilt spans (Tommy: "a stop wall tool so that it
   * is possible to make incomplete walls") — inches from each wall end, on
   * the 1/8in grid. **Inert as of Stage 0**: the key round-trips and is
   * classified, and nothing reads it yet. An absent entry (and an absent
   * record) means a fully panelized wall, which is today's behaviour and
   * every existing file's. */
  wallRunStopsByWallId?: Record<string, WallRunStop>;
  /** Smearforn Stage 3's run-stop opening memory (Tommy, 2026-09-29, choosing
   * between three ways to handle an opening a stop swallows: **"Drop them,
   * and remember"** — *"Openings in the stopped-off part are removed from the
   * built run, but stored so they come straight back if you un-stop the wall.
   * Physically honest — an unbuilt section has no windows — and
   * non-destructive."*).
   *
   * Per story, per wall: the `OpeningAnchor`s an unbuilt span swallowed,
   * plus the pre-stop ORDER they sat in (`RunStopOpeningMemory`). They are not
   * in `baseWallSlots`/`stories[].wallSlots` at all — an unbuilt section of
   * wall has no window in it, so nothing derived from slots (cut list,
   * fabrication groups, shop drawings, price, weight) sees them — and they are
   * not deleted either: reducing or clearing the stop hands them back to the
   * tiler and the wall comes back exactly as it was.
   *
   * The `preStop` half is not redundant bookkeeping: without it a surviving
   * opening's ordinal is re-derived against the SHORTENED run while the
   * remembered one still carries its long-run ordinal, and restoring sorts the
   * two back in the wrong order. See `runStopOpenings.ts`'s module doc comment
   * and the measurement in it.
   *
   * **Keys are pruned to walls the footprint still has, at write time** — see
   * `pruneOpeningMemoryToLiveWalls` in page.tsx. Wall ids are reused, so a
   * memory outliving its wall would resurrect a window on an unrelated one.
   *
   * **Optional, and therefore NOT a `PROJECT_FILE_VERSION` bump**, by this
   * file's own stated rule: it is an additive optional key with ONE shared
   * default — absent (every file ever saved) means nothing was ever withheld,
   * which is byte-identical to today's behaviour. See the v24->v25 note above,
   * which states the rule and names `wallReviewNotes`,
   * `gableWindowAnchorsByWallId`, `maxPanelHeightIn` and
   * `spanningHeadersByStoryAndWallId` as precedents. Deliberately NOT added to
   * `REQUIRED_STATE_KEYS` for the same reason: requiring it would make every
   * project file that predates today unopenable, and this key's absence has an
   * unambiguous meaning. It still needs a classification in
   * `cloud/redaction.ts`, which it has (`not-money`). */
  unbuiltOpeningsByStoryAndWallId?: Record<"ground" | "second", Record<string, RunStopOpeningMemory>>;
  /**
   * TILE-ONCE STAGE 4d — the PANELS a run stop has taken out of each wall,
   * kept so that reducing the stop puts them back exactly as they were.
   *
   * ⚠ Document state, not transient, and that is why it rides the project
   * file: a project saved with a stop and loaded a month later still has to
   * restore its panels when the stop is reduced. Losing it on save would
   * turn a reversible stop into a destructive one, silently.
   *
   * Succeeds `unbuiltOpeningsByStoryAndWallId` above, which remembered
   * OPENINGS by anchor and re-derived their positions on the next re-tile.
   * Remembering the slots restores hand-set widths, braced patterns and
   * types too. Both exist during the changeover; Stage 6 retires the older
   * one.
   *
   * Optional and deliberately NOT in `REQUIRED_STATE_KEYS`, for exactly the
   * reason stated above it: requiring it would make every project file that
   * predates today unopenable, and its absence has an unambiguous meaning
   * (nothing is stopped aside). An additive optional key with one shared
   * default is not a `PROJECT_FILE_VERSION` bump.
   */
  stoppedSlotsByStoryAndWallId?: Record<"ground" | "second", Record<string, StoppedSlots>>;
  /** Engineer role's own per-wall attributed notes (Tommy's Engineer Lens
   * mockup: a free-text note signed "- Eng. Smith") — see
   * wallReviewNotes.ts's own doc comment on why this is a separate concept
   * from reviewLog. Optional (not in REQUIRED_STATE_KEYS) so older project
   * files, which predate this feature, still load — see parseProjectFile's
   * own defaulting to an empty array (no notes), matching every such
   * file's pre-existing behavior exactly. */
  wallReviewNotes?: WallReviewNote[];
  /**
   * REPANELIZE R0 — the settings the saved tiling was PRODUCED UNDER, so a
   * setting changed since then can be shown as pending rather than silently
   * doing nothing. See `tilingBasis.ts`.
   *
   * **Optional, and therefore NOT a `PROJECT_FILE_VERSION` bump**, by this
   * file's own stated rule: an additive optional key with ONE shared
   * default. Absent — every file ever saved, and any project not yet tiled —
   * means the basis is UNKNOWN, and `tilingBasisDifferences` reports nothing
   * for an unknown basis, which is byte-identical to today's behaviour. See
   * the precedents named in the v24->v25 note above.
   *
   * ⚠ Absent deliberately does NOT mean "up to date". Defaulting it to the
   * file's own live settings would assert that nothing is pending, which is
   * a guess about a building this app never tiled — substituting a value for
   * a gap, which is the opposite of this app's rule. Deliberately NOT in
   * `REQUIRED_STATE_KEYS` for the same reason. */
  tilingBasis?: TilingBasis | null;
}

const REQUIRED_STATE_KEYS: (keyof ProjectState)[] = [
  "editorTab",
  "viewMode",
  "shapeTool",
  "footprint",
  "isBumpedOut",
  "primaryCornerIds",
  "offsetPx",
  "baseWallSlots",
  "leastAccessibleCorner",
  "standardWidthIn",
  "thicknessIn",
  "densityLbFt3",
  "wallHeightFt",
  "includeNailer",
  "checkedInteriorIds",
  "checkedExteriorIds",
  "season",
  "seismicZone",
  "foundationTypeId",
  "pierSpacingFt",
  "zipCode",
  "role",
  "unitSystem",
  "pricePerSqFt",
  "floorSystemId",
  "perpendicular2x4Enabled",
  "roofSystemTypeId",
  "roofProfileType",
  "roofProfilePointHeightsFt",
  "gableProfilePositionsInByWallId",
  "maxGablePanelHeightIn",
  "trussPlateInsetIn",
  "heelHeightIn",
  "boxBeamCoverageByWallId",
  "boxBeamSizeId",
  "midWallBeamsByStoryAndWallId",
  "roofCatcherBeamOffsetIn",
  "roofCatcherBeamShape",
  "octagonRingDiameterFt",
  "gableEndWallIds",
  "stories",
  "panelizationType",
  "timberFrameCurtainPanelType",
  "timberFrameCurtainWidthIn",
  "nailerOffsetIn",
  "squareBaleStudConfig",
  "bracingStyle",
  "projectName",
  "wallsEnabled",
  "floorsEnabled",
  "roofEnabled",
  "foundationEnabled",
  /* ⚠ `openingsEnabled` is deliberately NOT here: it is optional, so a file
     that predates it is not missing a required key — it predates one. */
];

/** Keys that exist in v26 and did NOT exist in v25. The required-keys check
 * skips exactly these when reading the one accepted prior version — a v25
 * file is not missing `pricePerSqFt`, it predates it, and refusing to open it
 * would be the "a file must never become unopenable because the format moved"
 * failure this parser exists to avoid. The list is deliberately separate from
 * `REQUIRED_STATE_KEYS` rather than a carve-out inside it, so that when v25
 * falls out of the window it is one deletion, not an edit to the required
 * list.
 *
 * ⚠ v25's own entry (`foundationEnabled`) is deleted here rather than kept:
 * v24 is now outside the accepted window, so skipping it would excuse a key
 * on a version this parser no longer reads — which is how a required-key
 * check quietly stops being one. */
const KEYS_ADDED_IN_V26: readonly string[] = ["pricePerSqFt"];

/** JSON has no Set type — `primaryCornerIds`/`gableEndWallIds`/
 * `checkedInteriorIds`/`checkedExteriorIds` round-trip as plain arrays.
 * `boxBeamCoverageByWallId` is a plain `Record`, not a Set, so it needs no
 * special array treatment here — it flows straight through. */
export interface ProjectFile {
  schemaVersion: number;
  savedAt: string;
  state: Omit<
    ProjectState,
    | "primaryCornerIds"
    | "gableEndWallIds"
    | "gableStructuralPanelWallIds"
    | "checkedInteriorIds"
    | "checkedExteriorIds"
    | "checkedRoofInteriorIds"
    | "checkedRoofExteriorIds"
  > & {
    primaryCornerIds: string[];
    gableEndWallIds: string[];
    gableStructuralPanelWallIds?: string[];
    checkedInteriorIds: string[];
    checkedExteriorIds: string[];
    checkedRoofInteriorIds?: string[];
    checkedRoofExteriorIds?: string[];
  };
}

export function serializeProject(state: ProjectState): ProjectFile {
  return {
    schemaVersion: PROJECT_FILE_VERSION,
    savedAt: new Date().toISOString(),
    state: {
      ...state,
      primaryCornerIds: [...state.primaryCornerIds],
      gableEndWallIds: [...state.gableEndWallIds],
      gableStructuralPanelWallIds: state.gableStructuralPanelWallIds ? [...state.gableStructuralPanelWallIds] : undefined,
      checkedInteriorIds: [...state.checkedInteriorIds],
      checkedExteriorIds: [...state.checkedExteriorIds],
      checkedRoofInteriorIds: state.checkedRoofInteriorIds ? [...state.checkedRoofInteriorIds] : undefined,
      checkedRoofExteriorIds: state.checkedRoofExteriorIds ? [...state.checkedRoofExteriorIds] : undefined,
      // Every save is written post-migration, regardless of whether the
      // in-memory state getting saved originated from an old (unseeded)
      // load — see bracedStateSeeded's own doc comment.
      bracedStateSeeded: true,
    },
  };
}

/**
 * Value-only remap (no `PROJECT_FILE_VERSION` bump — the shape hasn't
 * changed, just the string a beam's own `kind`/height field uses): a file
 * saved before the Mid-Wall Bond Beam's "Web Braced Lintel" kind was
 * renamed "Big Header (Mid-Wall Beam)" still has `kind: "web-braced-lintel"`
 * and `lintelHeightIn` in its raw JSON (both old identifiers — see the
 * Review Log). Applied unconditionally (both the current-version and
 * v22-migrated branches), since even a file saved moments before this
 * rename shipped is otherwise indistinguishable from a current one.
 */
/**
 * ⚠ **Value-only remap (no `PROJECT_FILE_VERSION` bump — the shape has not
 * changed, just the string in each cell): `P-0042` becomes `0042`.** B36
 * stride 2, 2026-11-18.
 *
 * The number was a crew-app join key nobody saw, so it carried a `P-` prefix.
 * It is now the token stencilled on the panel, and his shop has no hyphen
 * stencil (*"there is no huphen stencil. So let's drop the hyphen"*,
 * 2026-09-24). Left unremapped, a project issued before this would paint
 * `P-0042` on a panel while the app showed `0042` everywhere else.
 *
 * ⚠ **Exact, and that is the whole reason a migration was possible here when
 * B36 stride 1's was not.** `P-` is a prefix that parses back; stride 1's
 * ambiguous `C21` was not, which is why its codes were left to be reissued.
 * Only the one known prefix is stripped — anything else is left alone rather
 * than guessed at, because a number that fails to remap would be a panel
 * silently issued a SECOND number.
 *
 * Applied unconditionally, since a file saved moments before this shipped is
 * otherwise indistinguishable from a current one.
 */
function remapLegacyPanelCodePrefix(
  ledger: { codesByKey: Record<string, string>; nextSeq: number; nextSeqByPhase?: Record<string, number> } | undefined,
): { codesByKey: Record<string, string>; nextSeq: number; nextSeqByPhase?: Record<string, number> } | undefined {
  if (!ledger) return ledger;
  const codesByKey = Object.fromEntries(
    Object.entries(ledger.codesByKey).map(([key, code]) => [key, code.startsWith("P-") ? code.slice(2) : code]),
  );
  /* ⚠ Spread, not a field list. This function rebuilds the ledger, and the
     field list it used to carry is exactly what would have dropped
     `nextSeqByPhase` — and the next field after it. */
  return { ...ledger, codesByKey };
}

function remapLegacyBigHeaderBeamKind(
  beamsByStoryAndWallId: Record<"ground" | "second", Record<string, MidWallBeam[]>>,
): Record<"ground" | "second", Record<string, MidWallBeam[]>> {
  const remapStory = (beamsByWallId: Record<string, MidWallBeam[]>): Record<string, MidWallBeam[]> =>
    Object.fromEntries(
      Object.entries(beamsByWallId).map(([wallId, beams]) => [
        wallId,
        beams.map((b) => {
          const raw = b as MidWallBeam & { lintelHeightIn?: number };
          if ((raw.kind as string) !== "web-braced-lintel") return b;
          const { lintelHeightIn, ...rest } = raw;
          return { ...rest, kind: "big-header-beam" as const, bigHeaderBeamHeightIn: lintelHeightIn };
        }),
      ]),
    );
  return { ground: remapStory(beamsByStoryAndWallId.ground ?? {}), second: remapStory(beamsByStoryAndWallId.second ?? {}) };
}

/**
 * v23 -> v24: puts every stored length on the 1/8in grid.
 *
 * Per wall: snap the footprint corners, then round each slot width to eighths
 * independently and shed the residual one eighth at a time, round-robin over
 * the standard/braced slots only, widest first (see `repairWallToEighths`).
 * Fixed-width slots — corner, safety-gap, and the openings — keep their own
 * rounding; they are already eighth-exact in every file this app has written.
 * Applied to `baseWallSlots` and to every story's `wallSlots`. Gable rows are
 * NOT touched here because they are not stored: `computeGableTiledRow` derives
 * them on every render, so they land on the grid the moment the file loads.
 *
 * **Which length a wall is repaired against, and the guard on it.** The target
 * is `wallGeometryFor(...).lengthIn` — the exact length the tiling engine
 * itself uses, corner-ownership insets and all — because that is what the next
 * re-tile will measure against and therefore what the invariant is stated in.
 * But a wall whose stored widths are off that target by more than one eighth
 * PER SLOT was never a tiling of this wall in the first place (hand-edited
 * state, a synthetic fixture, or a footprint/slots pair that drifted apart
 * some other way). Silently stretching such a wall to a length it was never
 * built at would be a real geometry change wearing a rounding repair's
 * clothes, so those walls are instead repaired against their own stored total:
 * still every-width-a-whole-eighth, but without inventing width that was not
 * there.
 *
 * The threshold is one eighth per slot. Deliberately NOT derived from
 * per-slot rounding alone (half an eighth each): `quantizeFootprint` also
 * moves the WALL's own length, by an amount independent of how many slots it
 * has, and on an octagon diagonal that term dominates. The justification is
 * empirical instead, which is the stronger claim anyway — measured across
 * legacy octagons at 8, 12, 20 and 40ft, every one of the eight walls
 * (including the 8ft case where both corners merge) came out with a residual
 * of 0 or 1 eighth. So a real file sits an order of magnitude inside the
 * threshold, and the guard only ever fires on state the tiler never produced.
 *
 * Deliberately UNCONDITIONAL rather than gated on the file's version. It is a
 * true no-op on an already-quantized file (`repairWallToEighths` returns the
 * same array reference), and it is the standing safety net the spec asks for
 * if some future code path ever produces an off-grid width. The cost of that
 * choice, stated rather than hidden: a Stage 2 input-snapping bug would be
 * repaired at load instead of showing up as a visible long fraction.
 *
 * That cost is currently zero, which is why unconditional wins today: the
 * "visible long fraction" signal DOES NOT EXIST YET — `formatImperialFractionIn`
 * still rounds to the nearest eighth silently, by design, until Stage 1b makes
 * it honest. **Revisit when 1b lands**: at that point either version-gate this
 * repair, or have it warn on the dev console when it actually changes a
 * CURRENT-version file, so a Stage 2 escape stays visible instead of being
 * quietly absorbed here.
 */
/** The pre-stop order of a memory that has none worth reading: every anchor
 * withheld, in the order they are stored, each carrying its own payload so the
 * merge's payload path has something to match against. See `openingMemoryStory`
 * on why this rather than an empty `preStop`, which loses them. */
function synthesizedPreStopOrder(unbuilt: readonly OpeningAnchor[]): RunStopOpeningMemory {
  return {
    unbuilt,
    preStop: unbuilt.map((anchor) => ({
      beforeStandardCount: anchor.beforeStandardCount,
      withheld: true,
      // `heightIn` omitted rather than set to `undefined`, matching
      // `payloadOf` in runStopOpenings.ts, so the shape round-trips through
      // JSON unchanged.
      payload:
        anchor.heightIn === undefined
          ? { type: anchor.type, widthIn: anchor.widthIn }
          : { type: anchor.type, widthIn: anchor.widthIn, heightIn: anchor.heightIn },
    })),
  };
}

const isPlainObject = (value: unknown): boolean => !!value && typeof value === "object";

/**
 * One story of Stage 3's opening memory, with any value that is not a
 * `RunStopOpeningMemory` normalized rather than trusted.
 *
 * ⚠ **A malformed value here does not degrade, it WHITE-SCREENS the editor.**
 * `retilePreservingOpeningsWithRunStopMemory` reads `…?.[wall.id]?.unbuilt.length`,
 * so a value that is a bare ARRAY — the shape this feature's own first commit
 * wrote, and which still exists on a live branch — gives `undefined.length` and
 * throws straight out of the tiler: *"Cannot read properties of undefined
 * (reading 'length')"*, with no building on screen and no way back. The rest of
 * this parser validates the keys it requires; this one is optional, so nothing
 * else would catch it.
 *
 * A bare array WAS the withheld anchors, so it is read as exactly that — **and
 * the pre-stop order is SYNTHESIZED from them, one all-withheld entry per
 * anchor, rather than left empty.**
 *
 * ⚠ **An empty `preStop` beside a non-empty `unbuilt` is not a degraded memory,
 * it is a memory that DELETES the openings it claims to hold, silently.**
 * Measured on the fourth review: `mergeRunStopOpenings` emits withheld anchors
 * only by walking `memory.preStop`, on BOTH of its paths, so an empty `preStop`
 * emits none — `mergeRunStopOpenings([door], { unbuilt: [window], preStop: [] })`
 * returns `[door]`. The payloadless fallback that would have spliced them
 * straight out of `unbuilt` is gated on *every* kept entry carrying a payload,
 * and with no kept entries at all that test is vacuously true, so it is never
 * reached. Worse, `runStopRestoreFidelity` reports that same shape `"exact"`
 * (nothing kept, nothing surviving, the `every` vacuous again) — so a fully
 * stopped wall would tell the user its opening comes back *"exactly as drawn"*
 * and then drop it. `retile.ts` writes a wall back into
 * `unbuiltOpeningsByWallId` only when its memory still holds something, so the
 * loss is permanent after one re-tile, and silent.
 *
 * Synthesizing is the option that keeps this function's promise: the anchors are
 * what a bare array actually recorded, and an all-withheld sequence is the only
 * pre-stop order that is TRUE of them — the same shape `withholdEverything`
 * writes for a fully-stopped wall. It does assert there were no survivors, which
 * a bare array cannot tell us; where there are, they sort ahead of the restored
 * openings and `runStopRestoreFidelity` reports `"approximate"`, so nothing is
 * lost and no text promises exactness. The alternative — dropping the value
 * entirely — would be honest about the order and would delete the openings,
 * which is the one thing Tommy's "remember them" decision rules out.
 *
 * A value that is not a memory at all is dropped, leaving the wall with no
 * entry: nothing withheld, which is the state every project saved before this
 * feature is in.
 *
 * **A well-formed value is passed through BY REFERENCE**, so a round trip stays
 * an identity and a field added to the memory later cannot be silently stripped
 * here. "Well-formed" now includes one CORRESPONDENCE check that costs one
 * comparison: `preStop`'s withheld entries must number exactly as many anchors
 * as `unbuilt` holds. The merge walks those two in lockstep
 * (`memory.unbuilt[unbuiltIndex++]!` per withheld entry), so a hand-edited file
 * with more withheld entries than anchors pushes `undefined` into the anchor
 * list and `retileWithOpenings` dereferences it — the same white screen this
 * guard exists for, one field over. A memory that fails the check keeps its
 * anchors and loses its order, exactly as a bare array does.
 */

function openingMemoryStory(value: unknown): Record<string, RunStopOpeningMemory> {
  if (!value || typeof value !== "object") return {};
  const story: Record<string, RunStopOpeningMemory> = {};
  for (const [wallId, memory] of Object.entries(value as Record<string, unknown>)) {
    if (Array.isArray(memory)) {
      // The pre-`preStop` shape: the withheld anchors and nothing else. An
      // element that is not an object cannot be restored and would throw on the
      // way to the tiler, so the whole entry is dropped rather than half-read.
      if (!memory.every(isPlainObject)) continue;
      story[wallId] = synthesizedPreStopOrder(memory as RunStopOpeningMemory["unbuilt"]);
      continue;
    }
    if (!memory || typeof memory !== "object") continue;
    const candidate = memory as RunStopOpeningMemory;
    if (!Array.isArray(candidate.unbuilt) || !candidate.unbuilt.every(isPlainObject)) continue;
    // The recorded order is trustworthy only if it is an array of entries AND
    // its withheld entries correspond one-for-one to the anchors the merge
    // walks them against. Otherwise keep the anchors and synthesize the order.
    const preStop = candidate.preStop;
    const orderCorresponds =
      Array.isArray(preStop) &&
      preStop.every(isPlainObject) &&
      preStop.filter((position) => position.withheld).length === candidate.unbuilt.length;
    story[wallId] = orderCorresponds ? candidate : synthesizedPreStopOrder(candidate.unbuilt);
  }
  return story;
}

/**
 * Un-combines every safety gap a stored file still has merged into a panel
 * — 2026-11-02, and the corner-brace combine that made them is deleted.
 *
 * Tommy: *"I don't want to see any of the panels combined with safety gaps."*
 * Nothing produces a combined slot any more, but nothing re-tiles a stored
 * wall either until somebody edits it, so without this a project saved before
 * today keeps drawing one at a corner. `uncombineSafetyGapSlots` does the
 * split and explains why a split rather than a re-tile.
 *
 * ⚠ **The split restores a PANEL, so stored slot INDICES move, and this is
 * the one place that can put them back.** A Mid-Wall Bond Beam's coverage
 * range, the roofline Box Beam's and a spanning header's are all stored as
 * `[startSlotIndex, endSlotIndex)` against the wall's run — which is the whole
 * reason the combine used to be refused on such walls in the first place
 * (`slotIndicesArePinned`, also deleted). Every restored panel is shifted
 * over with `shiftSlotCoverage`, the same pure helper the insert/delete-panel
 * path uses, so a beam comes back covering the panels it covered before
 * rather than sliding one along on its way to a shop drawing.
 *
 * Deliberately UNCONDITIONAL rather than version-gated, exactly like
 * `repairStateToEighths` below it: a file saved moments before the combine was
 * deleted is indistinguishable from a current one, and this is a true no-op on
 * a wall that has no combined gap (the same array reference comes back).
 *
 * Runs BEFORE the eighths repair, because the repair sheds residuals over the
 * standard/braced slots and the panel this restores is one of them.
 */
function uncombineSafetyGapsInState(state: ProjectState): ProjectState {
  /** wall id -> the indices a restored panel was inserted at, ascending. */
  const groundInsertions: Record<string, number[]> = {};
  const secondInsertions: Record<string, number[]> = {};

  const uncombineAll = (
    byWallId: Record<string, PanelSlot[]> | undefined,
    insertions: Record<string, number[]> | null,
  ): Record<string, PanelSlot[]> =>
    Object.fromEntries(
      Object.entries(byWallId ?? {}).map(([wallId, slots]) => {
        const uncombined = uncombineSafetyGapSlots(slots ?? []);
        if (insertions && uncombined.insertedAt.length > 0) insertions[wallId] = uncombined.insertedAt;
        return [wallId, uncombined.slots];
      }),
    );

  const baseWallSlots = uncombineAll(state.baseWallSlots, groundInsertions);
  /* `stories[1]` is the second story's own independent state; `stories[0]` is
     a saved view over the ground floor that the loader rebuilds from
     `baseWallSlots` and never reads back (see `ProjectState.stories`). It is
     still un-combined, so the file this load would re-save is consistent, but
     its insertions are dropped: the ground floor's come from `baseWallSlots`,
     and counting them twice would shift every ground beam two panels. */
  const stories = (state.stories ?? []).map((story, index) => ({
    ...story,
    wallSlots: uncombineAll(story.wallSlots, index === 1 ? secondInsertions : null),
  }));

  if (Object.keys(groundInsertions).length === 0 && Object.keys(secondInsertions).length === 0) {
    return { ...state, baseWallSlots, stories };
  }

  /** One stored range carried over every panel this wall got back. An insert
   * never empties a range — `shiftSlotCoverage` only returns null on a delete
   * — but the signature allows it, so a null is dropped rather than coerced. */
  const shiftRange = <T extends { startSlotIndex: number; endSlotIndex: number }>(
    range: T,
    insertedAt: readonly number[],
  ): T | null => insertedAt.reduce<T | null>((acc, at) => (acc === null ? null : shiftSlotCoverage(acc, at, 1)), range);

  const shiftList = <T extends { startSlotIndex: number; endSlotIndex: number }>(
    byWallId: Record<string, T[]> | undefined,
    insertions: Record<string, number[]>,
  ): Record<string, T[]> =>
    Object.fromEntries(
      Object.entries(byWallId ?? {}).map(([wallId, ranges]) => {
        const insertedAt = insertions[wallId];
        if (!insertedAt) return [wallId, ranges];
        return [wallId, (ranges ?? []).map((r) => shiftRange(r, insertedAt)).filter((r): r is T => r !== null)];
      }),
    );

  const beams = state.midWallBeamsByStoryAndWallId;
  const headers = state.spanningHeadersByStoryAndWallId;
  return {
    ...state,
    baseWallSlots,
    stories,
    midWallBeamsByStoryAndWallId: {
      ground: shiftList(beams?.ground, groundInsertions),
      second: shiftList(beams?.second, secondInsertions),
    },
    ...(headers
      ? {
          spanningHeadersByStoryAndWallId: {
            ground: shiftList(headers.ground, groundInsertions),
            second: shiftList(headers.second, secondInsertions),
          },
        }
      : {}),
    /* Second story only — the roofline Box Beam has no ground-floor record (see
       `shiftSlotCoverageRecords` in page.tsx, which reads it the same way). */
    boxBeamCoverageByWallId: Object.fromEntries(
      Object.entries(state.boxBeamCoverageByWallId ?? {}).flatMap(([wallId, coverage]) => {
        const insertedAt = secondInsertions[wallId];
        if (!insertedAt) return [[wallId, coverage] as const];
        const shifted = shiftRange(coverage, insertedAt);
        return shifted ? [[wallId, shifted] as const] : [];
      }),
    ),
  };
}

function repairStateToEighths(state: ProjectState): ProjectState {
  if (!state.footprint) return state;
  const footprint = quantizeFootprint(state.footprint);

  const repairWall = (slots: PanelSlot[], wallId: string): PanelSlot[] => {
    const ownTotalIn = slots.reduce((sum, slot) => sum + Math.max(0, toEighths(slot.widthIn)), 0) / 8;
    const geometry = wallGeometryFor(footprint, wallId, state.primaryCornerIds, state.leastAccessibleCorner, state.thicknessIn);
    if (!geometry) return repairWallToEighths(slots, ownTotalIn); // no such wall any more
    const residualEighths = Math.abs(toEighths(geometry.lengthIn) - toEighths(ownTotalIn));
    return repairWallToEighths(slots, residualEighths <= slots.length ? geometry.lengthIn : ownTotalIn);
  };
  const repairAll = (byWallId: Record<string, PanelSlot[]>): Record<string, PanelSlot[]> =>
    Object.fromEntries(Object.entries(byWallId ?? {}).map(([wallId, slots]) => [wallId, repairWall(slots ?? [], wallId)]));

  return {
    ...state,
    footprint,
    baseWallSlots: repairAll(state.baseWallSlots),
    stories: (state.stories ?? []).map((story) => ({ ...story, wallSlots: repairAll(story.wallSlots) })),
  };
}

/** `savedAt` is passed through as the raw string (undefined when absent or not
 * a string) and deliberately NOT validated here: a file with a missing or
 * damaged timestamp is still a loadable design, so it must not be rejected.
 * `resolveTitleBlockDate` decides what an unusable value prints as. */
export type ParseProjectFileResult = { ok: true; state: ProjectState; savedAt: string | undefined } | { ok: false; error: string };

/**
 * Validates just enough to reject something that clearly isn't one of our
 * own exports (wrong version, missing top-level fields) — a system
 * boundary (arbitrary user-uploaded file), not full deep schema
 * validation of every nested footprint/slot shape.
 *
 * NOTHING IS EXCUSED HERE. A file missing a required key is refused, exactly as
 * it always was; the one caller that may excuse a key is
 * `parseRedactedProjectFile` below, and it excuses only the paths a redaction
 * marker names AND the money classification recognises.
 */
export function parseProjectFile(raw: string): ParseProjectFileResult {
  return parseDocument(raw, NOTHING_EXCUSED);
}

const NOTHING_EXCUSED: ReadonlySet<string> = new Set();

function parseDocument(raw: string, excusedStateKeys: ReadonlySet<string>): ParseProjectFileResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }

  if (typeof json !== "object" || json === null) {
    return { ok: false, error: "That file isn't a Building Integrity project (expected a JSON object)." };
  }
  const file = json as Record<string, unknown>;

  const isCurrentVersion = file.schemaVersion === PROJECT_FILE_VERSION;
  const isPriorVersion = file.schemaVersion === PROJECT_FILE_VERSION - 1;
  if (!isCurrentVersion && !isPriorVersion) {
    return {
      ok: false,
      error: `Unsupported project file version (${JSON.stringify(file.schemaVersion)}) — expected ${PROJECT_FILE_VERSION}.`,
    };
  }
  if (typeof file.state !== "object" || file.state === null) {
    return { ok: false, error: "That file is missing its project state." };
  }
  const state = file.state as Record<string, unknown>;

  // v25 (the one prior version this file also accepts) carries every required
  // key EXCEPT the ones v26 introduced — see KEYS_ADDED_IN_V26, which is what
  // this skip reads, and PROJECT_FILE_VERSION's own v25->v26 note for what it
  // defaults to.
  //
  // ⚠ v25->v26 RENAMES a key, which no earlier migration in this file did.
  // So unlike every previous bump there is also a key to IGNORE on the way in:
  // a v25 file carries `priceModifier`, which v26 has no field for. It is
  // dropped below rather than listed here, because this loop only checks for
  // absence — an extra key has never been an error in this parser and must
  // not become one now (a v25 file is not malformed for having been saved by
  // v25).
  for (const key of REQUIRED_STATE_KEYS) {
    if (excusedStateKeys.has(key)) continue;
    if (isPriorVersion && KEYS_ADDED_IN_V26.includes(key)) continue;
    if (!(key in state)) return { ok: false, error: `That file is missing the "${key}" field.` };
  }
  // v25->v26: the renamed key is REMOVED here rather than ignored. `state` is
  // spread wholesale into the returned ProjectState below, and a spread gets
  // no excess-property check, so a v25 file's `priceModifier` would otherwise
  // ride along invisibly in memory and be written back out by
  // serializeProject - putting a dead multiplier into a v26 file and leaving
  // the next reader to wonder which number won.
  delete state.priceModifier;

  if (!Array.isArray(state.primaryCornerIds)) {
    return { ok: false, error: '"primaryCornerIds" should be a list of corner ids.' };
  }
  if (!Array.isArray(state.gableEndWallIds)) {
    return { ok: false, error: '"gableEndWallIds" should be a list of wall ids.' };
  }
  if (!Array.isArray(state.checkedInteriorIds)) {
    return { ok: false, error: '"checkedInteriorIds" should be a list of product ids.' };
  }
  if (!Array.isArray(state.checkedExteriorIds)) {
    return { ok: false, error: '"checkedExteriorIds" should be a list of product ids.' };
  }

  // Every load — v23 or v24 — ends by going through the 1/8in quantization
  // repair; see repairStateToEighths for why it is unconditional.
  return {
    ok: true,
    savedAt: typeof file.savedAt === "string" ? file.savedAt : undefined,
    state: repairStateToEighths(
      uncombineSafetyGapsInState({
      ...(state as unknown as ProjectState),
      stories: state.stories as Story[],
      roofProfileType: state.roofProfileType as "peaked" | "flat-top",
      roofProfilePointHeightsFt: state.roofProfilePointHeightsFt as number[],
      gableProfilePositionsInByWallId: state.gableProfilePositionsInByWallId as Record<string, (number | null)[]>,
      // Optional — absent on any file saved before this feature existed, so
      // every one defaults to no gable windows (the pre-existing behavior
      // every such file was actually built with).
      gableWindowAnchorsByWallId: (state.gableWindowAnchorsByWallId as Record<string, GableWindowReservation[]> | undefined) ?? {},
      maxGablePanelHeightIn: state.maxGablePanelHeightIn as number,
      heelHeightIn: state.heelHeightIn as number,
      // Optional — absent on any file saved before this toggle existed, so
      // every one defaults to "truss-heel" (the pre-existing behavior every
      // such file was actually built with).
      roofBearingAnchorMode: (state.roofBearingAnchorMode as RoofBearingAnchorMode | undefined) ?? "truss-heel",
      boxBeamCoverageByWallId: state.boxBeamCoverageByWallId as Record<string, BoxBeamCoverage>,
      boxBeamSizeId: (state.boxBeamSizeId as BoxBeamSizeId) ?? BOX_BEAM_SIZE_DEFAULT,
      // Optional — absent on any file saved before the truss layout editor
      // existed (see ProjectState's own doc comment above), so every one
      // defaults exactly the way page.tsx's own useState calls do.
      roofTrussCategory: (state.roofTrussCategory as "classic" | "high-perf" | undefined) ?? "classic",
      selectedClassicTrussId: (state.selectedClassicTrussId as ClassicTrussTypeId | undefined) ?? "king-post",
      highPerfTrussTypeId: (state.highPerfTrussTypeId as HighPerfTrussTypeId | undefined) ?? "energy-heel",
      highPerfTrussCavityDepthIn: (state.highPerfTrussCavityDepthIn as HighPerfTrussCavityDepthIn | undefined) ?? 18,
      highPerfTrussBearingShapeId: (state.highPerfTrussBearingShapeId as HighPerfTrussBearingShapeId | undefined) ?? "built-up-3ply-2x12",
      roofTrussSpacingIn: (state.roofTrussSpacingIn as RoofTrussSpacingIn | undefined) ?? ROOF_TRUSS_SPACING_DEFAULT_IN,
      roofTrussDoublingStrategy: (state.roofTrussDoublingStrategy as TrussDoublingStrategy | undefined) ?? "single",
      baleFoundationTopDepthIn: (state.baleFoundationTopDepthIn as number | undefined) ?? BALE_FOUNDATION_TOP_DEPTH_DEFAULT_IN,
      baleFoundationBottomDepthIn: (state.baleFoundationBottomDepthIn as number | undefined) ?? BALE_FOUNDATION_BOTTOM_DEPTH_DEFAULT_IN,
      baleFoundationGapIn: (state.baleFoundationGapIn as number | undefined) ?? BALE_FOUNDATION_GAP_DEFAULT_IN,
      baleFoundationFieldSpacingIn:
        (state.baleFoundationFieldSpacingIn as BaleFoundationFieldSpacingIn | undefined) ?? BALE_FOUNDATION_FIELD_SPACING_DEFAULT_IN,
      /* v25->v26. A v25 file has no `pricePerSqFt`, and its `priceModifier`
         cannot be converted into one - see PROJECT_FILE_VERSION's v25->v26
         note. So every such file opens at the catalog default, which is also
         the only honest answer: the multiplier it carried was double-counting,
         so there is no correct prior price to preserve. */
      pricePerSqFt: (state.pricePerSqFt as number | undefined) ?? priceRates.coveragePerSqFt,
      floorBottomSkinEnabled: (state.floorBottomSkinEnabled as boolean | undefined) ?? true,
      maxPanelHeightIn: (state.maxPanelHeightIn as number | undefined) ?? standardPanelHeightIn.value,
      // Optional — absent on any file saved before this feature existed, so
      // every one defaults to no notes (the pre-existing behavior every
      // such file was actually built with).
      wallReviewNotes: (state.wallReviewNotes as WallReviewNote[] | undefined) ?? [],
      // v24->v25. A v24 file has no such key and was drawn with a Foundation
      // tab, so it gets one: `true`, NOT the new-project default of `false`.
      // A v25 file always carries its own value, and `false ?? true` is
      // `false`, so a deliberately unchecked Foundation survives a round trip.
      foundationEnabled: (state.foundationEnabled as boolean | undefined) ?? true,
      // Stage 3's key, inert: absent (every v24 file, and every v25 file saved
      // before Stage 3 lands) means no wall stops short, which is exactly
      // today's behaviour.
      wallRunStopsByWallId: (state.wallRunStopsByWallId as Record<string, WallRunStop> | undefined) ?? {},
      // Stage 2b's key. Absent — every file saved before this feature, at
      // v25 or at v24 — means no spanning headers, which is byte-identical
      // to today's behaviour, so this is an additive optional key and NOT a
      // version bump.
      //
      // **Absent stays ABSENT**, rather than being defaulted to an empty
      // record here: a load of a file without the key must produce the state
      // that file describes, or a round trip stops being an identity (a test
      // says exactly that). Where it IS present, both halves are normalized,
      // so a file carrying only `ground` can never hand a consumer an
      // undefined `second`.
      ...(state.spanningHeadersByStoryAndWallId
        ? {
            spanningHeadersByStoryAndWallId: {
              ground:
                (state.spanningHeadersByStoryAndWallId as Partial<Record<"ground" | "second", Record<string, SpanningHeader[]>>>).ground ??
                {},
              second:
                (state.spanningHeadersByStoryAndWallId as Partial<Record<"ground" | "second", Record<string, SpanningHeader[]>>>).second ??
                {},
            },
          }
        : {}),
      // Stage 3's opening memory. Absent — every file saved before today, at
      // v25 or at v24 — means nothing was ever withheld from a run, which is
      // byte-identical to today's behaviour, so this is an additive optional
      // key and NOT a version bump (see its own doc comment, and the v24->v25
      // note, which states that rule).
      //
      // **Absent stays ABSENT**, for the same reason
      // `spanningHeadersByStoryAndWallId` above does: a load of a file without
      // the key must produce the state that file describes, or a round trip
      // stops being an identity. Where it IS present both halves are
      // normalized, so a file carrying only `ground` can never hand a consumer
      // an undefined `second`.
      ...(state.unbuiltOpeningsByStoryAndWallId
        ? {
            unbuiltOpeningsByStoryAndWallId: {
              ground: openingMemoryStory(
                (state.unbuiltOpeningsByStoryAndWallId as Partial<Record<"ground" | "second", unknown>>).ground,
              ),
              second: openingMemoryStory(
                (state.unbuiltOpeningsByStoryAndWallId as Partial<Record<"ground" | "second", unknown>>).second,
              ),
            },
          }
        : {}),
      // Both accepted versions (v23 and v24) already carry each beam's own
      // `kind` — v23->v24 changes no beam field at all — so there is no
      // per-version branch here any more. remapLegacyBigHeaderBeamKind still
      // fixes up any "web-braced-lintel" kind left over from before that
      // rename, which is a value remap rather than a version migration.
      midWallBeamsByStoryAndWallId: remapLegacyBigHeaderBeamKind(
        state.midWallBeamsByStoryAndWallId as Record<"ground" | "second", Record<string, MidWallBeam[]>>,
      ),
      /* B36 stride 2 — `P-0042` becomes `0042`. See the function's own note
         for why this one could be migrated exactly and stride 1's could not. */
      tip4urTimePanelCodes: remapLegacyPanelCodePrefix(
        state.tip4urTimePanelCodes as { codesByKey: Record<string, string>; nextSeq: number; nextSeqByPhase?: Record<string, number> } | undefined,
      ),
      primaryCornerIds: new Set(state.primaryCornerIds as string[]),
      gableEndWallIds: new Set(state.gableEndWallIds as string[]),
      // Optional — absent on any file saved before roofSystemTypeId became
      // derived from this. A legacy file that was saved in
      // "structural-panel" mode defaults every one of its own
      // gableEndWallIds into this set instead of silently losing that
      // choice; otherwise (or on a fresh v-current save) it's exactly
      // what was actually saved.
      gableStructuralPanelWallIds: new Set(
        (state.gableStructuralPanelWallIds as string[] | undefined) ??
          (state.roofSystemTypeId === "structural-panel" ? (state.gableEndWallIds as string[]) : []),
      ),
      checkedInteriorIds: new Set(state.checkedInteriorIds as string[]),
      checkedExteriorIds: new Set(state.checkedExteriorIds as string[]),
      /* Undefined, NOT an empty set, on a file saved before the roof had an
         assembly of its own — the caller then applies his defaults. An empty
         set would read as "he unchecked everything on the roof", which is a
         different statement and not one any saved file ever made. */
      checkedRoofInteriorIds: Array.isArray(state.checkedRoofInteriorIds)
        ? new Set(state.checkedRoofInteriorIds as string[])
        : undefined,
      checkedRoofExteriorIds: Array.isArray(state.checkedRoofExteriorIds)
        ? new Set(state.checkedRoofExteriorIds as string[])
        : undefined,
      // LAST, so it wins over every spread and default above: an excused key is
      // held as NaN, never as a substituted number. Empty unless the caller is
      // `parseRedactedProjectFile`. See `blankedExcusedKeys` for why NaN.
      ...blankedExcusedKeys(excusedStateKeys),
      }),
    ),
  };
}

// ---------------------------------------------------------------------------
// Stage 4B: the redacted-aware parse path, BESIDE parseProjectFile
// ---------------------------------------------------------------------------

/**
 * `priceModifier` is in `REQUIRED_STATE_KEYS`, so a document the database's
 * redactor has stripped would otherwise be refused by `parseProjectFile` with
 * "That file is missing the priceModifier field" — a message that reads like a
 * corrupt file, on every browsed project (spec, "The collision with the live
 * parser"). This is the separate path that opens one, and it is deliberately a
 * NEW function rather than a loosening of the old one: nothing that opens a
 * local file or a Stage 2 cloud version can reach the excusing branch.
 *
 * NaN, not 1.0 and not 0. Decision 21's field never leaves the server, so there
 * is no true value to show; the flag convention's own rule (a visible gap beats
 * a plausible substitute) says the substitute must be obviously broken. Every
 * price display is gated on `costsRedacted`, and if a gate is ever missed the
 * screen reads `$NaN` — impossible to mistake for the owner's number — instead
 * of a confident figure built from a defaulted markup.
 */
function blankedExcusedKeys(excusedStateKeys: ReadonlySet<string>): Record<string, number> {
  const blanked: Record<string, number> = {};
  for (const key of excusedStateKeys) blanked[key] = Number.NaN;
  return blanked;
}

export type ParseRedactedProjectFileResult =
  | { ok: true; state: ProjectState; savedAt: string | undefined; costsRedacted: true; removedPaths: string[]; reason: string }
  | { ok: false; error: string };

export const REDACTED_UNMARKED_MESSAGE =
  "That version didn't arrive marked as another company's, so it wasn't opened. Nothing is on screen from it; try again, and tell Tommy if it keeps happening.";

export function redactedUnknownPathMessage(path: string): string {
  return `That version says "${path}" was removed, which this app doesn't know how to open without. It wasn't opened.`;
}

export const REDACTED_FIELD_SURVIVED_MESSAGE =
  "That version still carried a field it said had been removed, so it wasn't opened.";

/**
 * Parse a document served by `browse_version`: the stored document minus every
 * classified money path, plus the top-level `redaction` marker naming what went.
 *
 * FAIL-CLOSED AT EVERY STEP, because this is the one parse that is allowed to
 * accept a document with a required key missing:
 *
 *   * NO MARKER, no excusing. A browsed document always carries one, so a
 *     document without one is a fault — refused, not opened as an ordinary
 *     full document, and not retried through `parseProjectFile`.
 *   * The marker's `schemaVersion` must match the document's own.
 *   * Every removed path must be one the money classification recognises
 *     (`state.priceModifier` today). A marker claiming `state.zipCode` went is
 *     refused rather than opened with a hole in the design.
 *   * A path the marker says was removed must genuinely be ABSENT. If the field
 *     is still there, the server's own account of what it sent is wrong, and
 *     this refuses instead of quietly showing another company's markup.
 *
 * It never removes anything itself: redaction happens in the database, and this
 * only reads what the database did.
 */
export function parseRedactedProjectFile(raw: string): ParseRedactedProjectFileResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That version isn't valid JSON." };
  }
  const marker = readRedactionMarker(json);
  if (!marker) return { ok: false, error: REDACTED_UNMARKED_MESSAGE };

  const file = json as Record<string, unknown>;
  if (file.schemaVersion !== marker.schemaVersion) {
    return { ok: false, error: REDACTED_UNMARKED_MESSAGE };
  }
  const state = (typeof file.state === "object" && file.state !== null ? file.state : {}) as Record<string, unknown>;

  /* ⚠ BOTH checks below are keyed to the DOCUMENT's format, not to the one
     this build writes. The money key was renamed at v26, so a v25 document's
     marker legitimately names `state.priceModifier` while a v26 document's
     names `state.pricePerSqFt`; measuring either against the current build's
     single list refuses a document that is perfectly well formed. An unknown
     format yields null here and is refused outright. */
  const moneyKeys = moneyStateKeysFor(marker.schemaVersion);
  if (moneyKeys === null) return { ok: false, error: REDACTED_UNMARKED_MESSAGE };

  const excused = new Set<string>();
  for (const path of marker.removedPaths) {
    if (!isRedactablePath(path, marker.schemaVersion)) return { ok: false, error: redactedUnknownPathMessage(path) };
    const key = path.slice("state.".length);
    if (key in state) return { ok: false, error: REDACTED_FIELD_SURVIVED_MESSAGE };
    excused.add(key);
  }
  // A money key the marker did NOT name, still sitting in the document, is the
  // same fault from the other side: the redactor should never serve one. Also
  // read for the document's own format, for the same reason.
  for (const key of moneyKeys) {
    if (key in state) return { ok: false, error: REDACTED_FIELD_SURVIVED_MESSAGE };
  }

  const parsed = parseDocument(raw, excused);
  if (!parsed.ok) return parsed;
  return { ok: true, state: parsed.state, savedAt: parsed.savedAt, costsRedacted: true, removedPaths: [...marker.removedPaths], reason: marker.reason };
}
