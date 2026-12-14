import {
  gapEndFarthestFrom,
  clipDeckPanelsToFootprint,
  deckHoleRunSplitPointsIn,
  deckPanelPlacements,
  clipRoofBandPanels,
  deckRunSplitPointsIn,
  footprintSpanAndRun,
  planDeckRunWidths,
  roofBandCutPlanAreaSqFt,
  roofBandCutToMitre,
  roofBearingBands,
  ringRoofGableBlockReason,
  roofNeedsRidgeBeam,
  simpleRoofPlanes,
  wallGeometryFor,
  type CompassDirection,
  type CornerId,
  type DeckPanelCutSegment,
  type Footprint,
  type PanelSlot,
  type RoofForm,
} from "@building-integrity/geometry";
import {
  SAFETY_GAP_NO_ENGINEERING_NOTE,
  buildDeckSafetyGapMembers,
  buildFloorRoofPanelMembers,
  floorRoofGirtDodgeSummary,
  safetyGapPlySpecFor,
  safetyGapSheetThicknessIn,
  roofBraceGirtAvoidBandsIn,
  buildRoofPanelCapMembers,
  columnBearingGirtPositionsIn,
  FLOOR_ROOF_PANEL_WIDTH_IN,
  floorRoofPanelCutLengthIn,
  floorRoofPanelMinimumWidthIn,
  floorRoofPanelOutlineSection,
  planFloorRoofPanelRun,
  ridgeBeamLayout,
  roofPanelCapOutlineSection,
  roofTopAboveRooflineIn,
  type FloorRoofPanelMitre,
  type FloorRoofGirtDodgeSummary,
  type FloorRoofPanelOptions,
  type FloorRoofPanelRole,
  type FloorRoofPanelInstance,
  type FloorRoofPanelRunPlan,
  type PanelMember,
} from "@building-integrity/panel-catalog";
import { planRoofRunBracing, type RoofRunBracing } from "./roofBracePlan";
import { wallBearingPointsFor } from "./panelStacking";

const IN_PER_FT = 12;

/** Where a panel sits in the world, in the frame `Building3DView` draws in. */
export interface DeckPanelWorldPlacement {
  anchorX: number;
  anchorZ: number;
  anchorYFt: number;
  rotationRad: number;
  /** How far the panel is tipped off flat: 0 for a floor, the pitch for a roof. */
  tiltRad: number;
}

/**
 * One row of panels: a building's floor, or one plane of its roof.
 *
 * A roof has as many runs as it has planes, which is why the run — not the
 * building — is what carries the sheathing module and the panel names.
 */
export interface DeckPanelTakeoffRun {
  index: number;
  kind: "floor" | "roof";
  /** Which roof plane this run lies on; undefined on a floor. */
  planeIndex: number | undefined;
  /**
   * ⚠ **Which BAND UP THE SLOPE this run is, 0 at the eave — B34 stride 3c.**
   *
   * A plane crossed by an interior wall becomes two or more runs of panels
   * rather than one, each landing on that wall from its own side. `0` on every
   * roof without a bearing line, which is every roof this app built before
   * 2026-11-17, and `undefined` on a floor. See `roofBearingLines.ts`.
   */
  slopeBandIndex: number | undefined;
  /** The compass direction that plane looks. Undefined on a floor. */
  facing: CompassDirection | undefined;
  /** How far the row of panels repeats. A roof plane's is its eave, less the
   * gable-wall inset at each end. */
  runIn: number;
  /** What one panel reaches: a floor's span, or a roof's real SLOPED length. */
  spanIn: number;
  /** Names, roles, the 8ft sheathing module, and the too-narrow warning. */
  plan: FloorRoofPanelRunPlan;
}

/**
 * ⚠⚠ **One girt the deck is carrying because a rough opening lands
 * there** — his 2026-12-03 ask, reported rather than silent.
 *
 * `spanIn` is the station in the PANEL's own Z. Only walls that lie ALONG a
 * panel appear: a wall across the panels bears on their ends, which already
 * carry his B23 pair. See `openingGirtStationsForDeck`.
 */
export interface DeckOpeningGirt {
  wallId: string;
  /** Where across the run the wall's centre line sits — which panel. */
  acrossRunIn: number;
  /** The jack stud's station along that panel's span. */
  spanIn: number;
}

/**
 * ⚠⚠ **EVERY DECK SEAM, IN BUILDING INCHES, by the axis it is measured
 * along** — what a wall panel needs in order to put a stud under one.
 *
 * > *"Is there a way to make absorption happen to get everything back on
 * > track to the pattern, while placing vertical studs or cripples ...
 * > Connect the seam?"* — Tommy, 2026-12-03
 *
 * ⚠ **A seam is a panel EDGE, and both edges of every panel are in here.**
 * A wall panel's own edge coinciding with one is the good case, not a
 * duplicate to filter: `planSeamStuds` skips a station on its own edge
 * because the panel JOINT carries it, so the two lists are read together and
 * neither has to know about the other.
 *
 * ⚠⚠ **FLOOR AND ROOF BOTH, AND BUILDING THIS LIST IS HOW THEY WERE
 * CAUGHT DISAGREEING.** The roof's `runStartInsetIn` (2026-12-02) made its
 * run begin on the building's grid rather than at its own gable inset, and
 * its own comment claims the field *"lands on the floor's own seams"*. It
 * did not: a roof plane's run DIRECTION comes from that plane's winding, so
 * the floor laid the 24in module up from x=0 while the roof laid it down
 * from the far gable wall, and the two leftovers landed at opposite ends of
 * the building. Measured here on the Tiny House: **24 stations in two
 * interleaved families 17in apart**, sharing only the run's own two ends.
 * `leftoverAtRunStart` closes it, and this list is now 14 stations with
 * every roof seam on a floor seam. `planSeamStuds` dedupes them, so one
 * stud serves both; where a building ever makes them differ again, each
 * gets its own.
 *
 * ⚠ A roof plane whose eave is not axis-aligned contributes nothing: its
 * run coordinate is a projection rather than a position, which is the same
 * reason `clipRoofBandPanels` refuses to cut one.
 */
export interface DeckSeamStations {
  x: number[];
  y: number[];
}

export interface DeckPanelTakeoffInstance {
  /** Stable id, and the same one the 3D view uses for its React keys. */
  id: string;
  /** `F1`/`R1`, his own naming, with the plane's facing added when a roof has
   * more than one run — otherwise both planes would start again at R1. */
  name: string;
  kind: "floor" | "roof";
  role: FloorRoofPanelRole;
  runIndex: number;
  /** Which roof plane this panel is on; undefined on a floor. */
  planeIndex: number | undefined;
  /** Which band up the slope, 0 at the eave; undefined on a floor. See
   *  `DeckPanelTakeoffRun.slopeBandIndex`. */
  slopeBandIndex: number | undefined;
  /** The compass direction a roof plane looks, for the shop sheet's location
   * line — the same label the user reads elsewhere. Undefined on a floor. */
  facing: CompassDirection | undefined;
  /** How far along the run (floor) or along the eave (roof) this panel starts. */
  atIn: number;
  widthIn: number;
  /** The panel's own span: a floor's span, or a roof's real SLOPED length. */
  spanIn: number;
  /** The group of identical panels this one belongs to. */
  groupKey: string;
  world: DeckPanelWorldPlacement;
}

export interface DeckPanelTakeoffGroup {
  /** Stable per unique panel, for React keys and sheet ids. */
  key: string;
  kind: "floor" | "roof";
  role: FloorRoofPanelRole;
  widthIn: number;
  spanIn: number;
  /**
   * ⚠ **What the SHOP cuts to — the panel's LONG POINT.**
   *
   * Equal to `spanIn` on every square panel, which is every panel on a box
   * building. On a mitred one `spanIn` is the ENVELOPE and this is the longest
   * edge inside it: on the 16ft Octagon's leading deck panel, 135.75in against
   * a 192in envelope. Carried as its own field rather than recomputed at the
   * sheet, so the number on the drawing and the number in the model cannot
   * drift apart.
   */
  cutLengthIn: number;
  /** The run the first copy belongs to, for the sheet's "panel N of M across
   * a 40ft run" line and its sheathing note. */
  runIndex: number;
  /** Exactly what built `members` — so a consumer can rebuild or re-read it
   * without reconstructing the options and risking a different panel. */
  options: FloorRoofPanelOptions;
  members: PanelMember[];
  /**
   * The eave cap, kept as its own field rather than folded into `members`.
   *
   * ⚠ **It is DRAWN now.** It was held out of the 3D view while every one of
   * its pieces sat at `{x:0, y:0, z:0}` — web, seat and stiffeners stacked at
   * the panel's end rather than placed as a true L — because drawing them
   * would have put several members in one place. That is also what Tommy was
   * seeing: *"there is a several inch gap under where the roof panels bear."*
   * The part that fills it existed only on paper.
   *
   * It is placed in its real void now (see `buildRoofPanelCapMembers`), so
   * both the sheet and the view carry it. The field stays separate because a
   * consumer still has reason to tell the panel from the cap it lands on —
   * they are two fabricated parts, not one.
   */
  capMembers: PanelMember[];
  /**
   * ⚠ **THE ROOF PLANE BRACING this panel's share of — its own field, because
   * it is NOT derivable from `options`.**
   *
   * Every other member on a deck panel follows from the panel's own width,
   * span, depth, pitch and mitre. These boards do not: they are pieces of one
   * figure laid across the WHOLE run, cut at the panel seams, so which pieces
   * land in a given panel depends on where that panel sits in the run and on
   * how wide its neighbours are. See `planRoofRunBracing`.
   *
   * They ARE part of the panel the shop builds — nailed flat on its exterior
   * face before it ships — so the sheet, the cut list, the weight, the export
   * and the 3D view all carry them. The field is separate only so that
   * *"exactly what built `members`"* stays true of `options`.
   *
   * Empty on every floor panel, and on a roof run that refuses to be braced
   * (see `DeckPanelTakeoff.roofBracing`).
   */
  braceMembers: PanelMember[];
  /**
   * ⚠ **WHAT THE GIRTS GAVE UP TO CLEAR THE BRACING.** Derived from
   * `options` like `members` is, and from the same function the builder uses,
   * so the sheet cannot describe a girt the 3D view does not draw.
   */
  girtDodge: FloorRoofGirtDodgeSummary;
  /** The panel's silhouette in (depth, span), for the box/membrane views. */
  sectionIn: { yIn: number; zIn: number }[];
  /**
   * ⚠ The EAVE CAP's own silhouette, which those views also need.
   *
   * > *"the box and membrane views still have the roof panels' bottoms
   * > raised up"* — Tommy, 2026-11-01. The panel really is raised: it is
   * cut back to a level seat so it can bear on a level plate, and the cap
   * fills what is underneath. The framed view has drawn it since the cap
   * was placed properly; a silhouette of the panel alone had nothing to
   * draw. Empty on a floor, and on a roof with no bearing seat.
   */
  capSectionIn: { yIn: number; zIn: number }[];
  instances: DeckPanelTakeoffInstance[];
}

/** One roof run's bracing, with the run it belongs to, for the Review Log. */
export interface RoofRunBracingReport extends RoofRunBracing {
  runIndex: number;
  facing: CompassDirection | undefined;
  /** How many panels across this run, and how many boards in all. */
  panelCount: number;
  boardCount: number;
}

export interface DeckPanelTakeoff {
  runs: DeckPanelTakeoffRun[];
  instances: DeckPanelTakeoffInstance[];
  groups: DeckPanelTakeoffGroup[];
  /**
   * ⚠ One entry per roof run, braced or refused — never an empty list standing
   * in for "nothing to say". A run that cannot be braced says so in words, and
   * a braced one carries what the snap spent, so the Review Log can print
   * either. See `planRoofRunBracing`.
   */
  roofBracing: RoofRunBracingReport[];
  /** In words, not an empty list, when a deck cannot be panelised. */
  floorRefusal: string | null;
  roofRefusal: string | null;
  /**
   * ⚠ **Which deck is empty because the PROJECT does not include it**, as
   * opposed to empty because it could not be planned. His 2026-12-10 scope
   * switches; see `DeckPanelTakeoffInput.includeFloorPanels`.
   *
   * Both refusal fields stay `null` when a deck is switched off, because
   * nothing was refused — so a reader that only looked at those two could not
   * tell a scoped-out roof from a roof that failed in silence. This is the
   * field that tells them apart, and the Review Log prints from it.
   */
  excludedByScope: { floor: boolean; roof: boolean };
  /**
   * ⚠ **In words when a courtyard edge fell INSIDE a floor panel's width**, so
   * that one panel is built as a single part bridging the open court instead
   * of as the two parts it really is. Null on every building where the cut is
   * clean, which is every building without a courtyard and both courtyard
   * templates as drawn.
   *
   * Reported rather than refused — the panel is still built, still drawn and
   * still priced, exactly as the whole floor used to be. See
   * `DeckPanelCut.straddlesHoleEdge`.
   */
  floorHoleWarning: string | null;
  /** Real covered area per kind — what a $/sqft rate applies to. A roof's is
   * its SLOPED area, which is the material actually bought and hung. */
  coverageSqFt: { floor: number; roof: number };
  /**
   * ⚠⚠ **Every girt the deck is carrying for a rough opening** — his
   * 2026-12-03 ask, in the result so the Review Log can say so rather than
   * the reinforcement being invisible.
   *
   * Empty when the caller hands over no wall slots, and empty on a building
   * whose openings all sit on walls that bear on panel ENDS — which is not
   * the same thing, so the Review Log must not read an empty list as "not
   * wired". `openingGirtsRequested` is false in the first case and true in
   * the second.
   */
  openingGirts: DeckOpeningGirt[];
  /** Whether the caller asked for them at all — see `openingGirts`. */
  openingGirtsRequested: boolean;
  /**
   * ⚠⚠ **Where the walls above and below have to put a stud** — see
   * `DeckSeamStations`. Sorted, deduped to the 1/8in grid's own precision.
   */
  seamStationsIn: DeckSeamStations;
  /** Every safety gap on a deck, and the notes from runs that could not take
   *  one. Both empty on a building drawn before 2026-12-04's rule. */
  safetyGaps: DeckSafetyGap[];
  safetyGapNotes: string[];
  /** The gaps' plywood, grouped per unique strip. Empty whenever
   *  `safetyGaps` is. */
  safetyGapGroups: DeckSafetyGapGroup[];
}

/** Sorted, and deduped at the 1/8in grid's own precision — a floor seam and
 *  a roof seam at the same station are one place to put a stud, not two. */
/**
 * ⚠⚠ **ONE SAFETY GAP ON A DECK — his 2026-11-26 ask, *"safety gaps in the
 * floor and the roof and the gable ends would be awesome as well"*, answered
 * *"Yes, floor and roof both."***
 *
 * Reported rather than silent, because a gap is **not a panel**: it builds no
 * members, claims no coverage and carries no price, so nothing in the panel
 * lists would mention it. See `planDeckSafetyGaps` for the rule.
 */
export interface DeckSafetyGap {
  runIndex: number;
  kind: "floor" | "roof";
  /** The gap's own name in its run's series, e.g. `F13`. */
  name: string;
  widthIn: number;
  /** How far along the run its near edge sits. */
  atIn: number;
  /** Which neighbour gave up the width for it. */
  donorSide: "before" | "after";
  /**
   * ⚠⚠ **THE GAP'S OWN PLYWOOD — stride 2, 2026-12-04.** Stride 1 left this
   * list empty on purpose and said so in the Review Log: the gap's dimensions
   * were right and its money was not, because nothing was built for it.
   *
   * Usually one strip. **More than one on a courtyard**, where the gap's
   * station crosses the open court and the deck there is two parts — the same
   * reason one planned panel can be more than one real panel (see the
   * segments note in the floor loop). Zero never happens for a gap that was
   * placed.
   */
  sheets: DeckSafetyGapSheet[];
  /**
   * ⚠ **The gap's own covered area, measured by the SAME trapezoid the
   * neighbouring panel's is**, so the deck claims the ground it stands on
   * exactly once. Stride 1 left this out of `coverageSqFt` and the building's
   * floor area therefore FELL by one strip per gap; adding it back restores
   * the pre-gap figure exactly, which is asserted rather than described.
   */
  coverageSqFt: number;
}

/** One plywood strip in a deck safety gap. Its `thicknessIn` is the gap's
 *  reserved width resolved to a real sheet (3/4in 5-ply or 1/2in 3-ply CDX,
 *  `safetyGapSheetThicknessIn`), exactly as a wall gap's is. */
export interface DeckSafetyGapSheet {
  thicknessIn: number;
  /** Through the deck's depth — the same `Y` a wall gap's sheet spans. */
  depthIn: number;
  /**
   * ⚠⚠ **WHERE THE STRIP STANDS, in the same placement a deck PANEL
   * carries — stride 2's 3D half.**
   *
   * A gap sheet's local frame is a deck panel's local frame with different
   * numbers in it (see `buildDeckSafetyGapMembers`): `X` across the run is the
   * sheet's thickness where a panel's is its width, `Y` is the depth on both,
   * `Z` is the span on both. So this is computed by the SAME expression the
   * panel beside it uses — `placeDeckSegment` for a floor, the band origin
   * plus `roofTopAboveRooflineIn` for a roof — rather than by a second
   * convention a drawing could disagree with.
   */
  world: DeckPanelWorldPlacement;
  /** Along the span. ⚠ On a MITRED run this is the FULL span, so the strip
   *  errs LONG and is trimmed on site; a 3/4in-wide strip's two edges differ
   *  by under 1/3in at an octagon's 22.5deg, and erring long is the safe
   *  direction for a shim. */
  cutLengthIn: number;
}

/**
 * ⚠⚠ **IDENTICAL GAP STRIPS, GROUPED — one sheet drawing, N copies**, the same
 * bargain `DeckPanelTakeoffGroup` strikes and the same one a WALL gap already
 * had (its fabrication group has been keyed on its sheet thickness since the
 * gap replaced the safety panel).
 *
 * ⚠ **A group carries NO `options`**, unlike a panel group, because a gap is
 * not built from `FloorRoofPanelOptions` and never was — it is one plywood
 * strip. Faking an options object to fit the panel shape would make
 * *"exactly what built `members`"* false for every panel group that reads it.
 */
export interface DeckSafetyGapGroup {
  key: string;
  kind: "floor" | "roof";
  thicknessIn: number;
  depthIn: number;
  cutLengthIn: number;
  /** The real sheet spec — `safetyGapPlySpecFor`, the one list his ruling
   *  put all three gap kinds on. */
  plySpec: string;
  members: PanelMember[];
  /**
   * One per strip the building needs — the same shape every other fabrication
   * group here carries, so this drops into `toExportableAssemblies` without a
   * `count` field that only this pipeline would have.
   */
  instances: DeckSafetyGapInstance[];
  /** ⚠ Quoted on every sheet and export row — see the constant's own comment
   *  for his reason. A gap carries no bearing, no shear and no panel count. */
  noEngineeringNote: string;
}

/** One installed strip. `name` is the gap's own name in its run's series; a
 *  gap split by a courtyard names its second strip `F13B`, the same `B` rule
 *  a split floor PANEL uses. */
export interface DeckSafetyGapInstance {
  name: string;
  kind: "floor" | "roof";
  runIndex: number;
  /** How far along the run the gap sits. */
  atIn: number;
  /** Taken straight off the strip's own `DeckSafetyGapSheet.world`, so the
   *  3D view places a gap by reading an instance exactly as it places a
   *  panel. */
  world: DeckPanelWorldPlacement;
}

/**
 * ⚠⚠ **WHICH PANEL EDGES ARE MODULE STATIONS, once a run carries gaps.**
 *
 * A gap and its donor together span exactly one module — that is what
 * absorbing means — so **the boundary between those two is not on the grid.**
 * Publishing it would hand `seamStudXsForWallSlots` a station 3/4in from a
 * real panel joint, and the wall above would grow a stud 3/4in from the
 * doubled stud already there: an overlapping member, stated confidently on a
 * shop sheet. So the shared edge is never pushed, by either side of it.
 *
 * The gap's OTHER edge is a real boundary and is still published — by the
 * neighbour on the far side, which pushes it as its own edge.
 */
function deckGapStationMask(instances: readonly FloorRoofPanelInstance[]): {
  isGap: (index: number) => boolean;
  suppressNear: Set<number>;
  suppressFar: Set<number>;
} {
  const suppressNear = new Set<number>();
  const suppressFar = new Set<number>();
  instances.forEach((inst, index) => {
    if (inst.role !== "safety-gap") return;
    if (inst.gapDonorSide === "after") suppressNear.add(index + 1);
    else suppressFar.add(index - 1);
  });
  return { isGap: (index) => instances[index]?.role === "safety-gap", suppressNear, suppressFar };
}

function dedupeStationsIn(stationsIn: readonly number[]): number[] {
  return Array.from(new Set(stationsIn.map((v) => Number(v.toFixed(4))))).sort((a, b) => a - b);
}

export interface DeckPanelTakeoffInput {
  footprint: Footprint | null;
  /** The wall/panel depth, which is also a deck panel's depth AND how wide
   * the two edge panels of every run are. */
  depthIn: number;
  /**
   * ⚠ **The deck FIELD module — half the project's standard wall width**
   * (Tommy, 2026-11-19, snapping that dial to 48/39/36/32/24). Omitted, 24in:
   * the answer at the 48in default, so every existing caller is unchanged.
   *
   * It is what makes his 2026-10-23 rule hold at every setting rather than
   * only at 48 — *"2' wide panels everywhere else with 4' wall panels with a
   * center nailer"* — so a deck seam lands under either a wall panel's edge
   * or its centre nailer whatever the dial says.
   */
  fieldPanelWidthIn?: number;
  roofForm: RoofForm;
  /** Withheld on a shape with no resolved pitch — then there is no roof plane
   * to lay anything on, and no roof panels, rather than guessed ones. */
  roofPitchIn12: number | undefined;
  roofEaveHeightFt: number | undefined;
  roofTallSideNorth?: boolean;
  /** How far the roof stops short of each gable wall, which is the gable
   * panel's own depth when the gable ends run full height and 0 otherwise. */
  roofGableEndInsetIn: number;
  /**
   * ⚠ **Cut the roof to the building, or keep the simple overhang — his
   * choice, 2026-11-18.**
   *
   * > *"can we have the roof be basically cut to fit the raised octagon gable
   * > perimeter?"* ... *"i do like the simple overhang as an option."*
   *
   * On, every roof panel is cut by a PLUMB plane following the footprint, the
   * way the floor deck has been since 2026-11-16. Off, the roof is laid across
   * the building's bounding box and overhangs the chamfers, which is what it
   * did before this existed. ⚠ On a RECTANGLE the two are the same roof, so
   * the toggle does nothing there and every box building is untouched either
   * way.
   */
  roofCutToFootprint?: boolean;
  /**
   * ⚠⚠ **THE GROUND STORY'S SLOTS, so the deck can put a girt under
   * every rough opening — his ask, 2026-12-03.**
   *
   * > *"we should be having rough openings be landing properly ... either
   * > absorbiton needs to happen or simply make sure theres a structural girt
   * > in the floor panel there or something."*
   *
   * ⚠ **It is derived HERE rather than by the caller** for the reason this
   * whole module exists: `page.tsx` and `Building3DView` each plan nothing
   * and read one takeoff, so a sheet and a drawing cannot describe different
   * panels. Two callers each working out their own girt stations is exactly
   * the shape that bug had.
   *
   * Left out, no opening girts are placed and every existing call is
   * byte-identical.
   */
  wallSlotsByWallId?: Record<string, PanelSlot[]>;
  /** Needed with `wallSlotsByWallId`, to ask `wallGeometryFor` where each
   *  wall's run really starts — a reflex corner makes a wall LONGER than
   *  its own `lengthFt` and the run begins before its corner. */
  primaryCornerIds?: Set<string>;
  leastAccessibleCorner?: CornerId;
  /**
   * ⚠⚠ **IS THIS PROJECT SELLING A FLOOR? — his 2026-12-10 scope switch.**
   *
   * > *"This project will not include roof or floor panels ... when they are
   * > toggled off, they should not be included in any count nor shown in the
   * > model nor shop drawings etc."*
   *
   * Off, **no floor is planned at all**: no runs, no panels, no groups, no
   * coverage, no safety gaps — and so nothing for the ~20 readers downstream
   * of this takeoff to count, draw, price or print. This is the only place it
   * has to be asked, which is exactly why the switch lives here rather than
   * being threaded to each of them: a reader written next month is covered
   * the day it is written. See `ProjectScope` in `packages/geometry`.
   *
   * ⚠ **IT ALSO EMPTIES `seamStationsIn` AND `openingGirts`, and that is
   * correct rather than collateral.** Both are consequences of a floor panel
   * existing: a seam stud goes where two deck panels meet, and an opening
   * girt goes in the deck under a rough opening. With no deck there is no
   * seam and no girt to put one in, so a wall built against a floor BI is not
   * supplying must not carry framing that only makes sense against one.
   * Measured on the Tiny House 2026-12-10: see `projectScopeDeck.test.ts`.
   *
   * Omitted, true — every existing caller is unchanged.
   */
  includeFloorPanels?: boolean;
  /**
   * ⚠⚠ **IS THIS PROJECT SELLING A ROOF? — the same switch, the other deck.**
   *
   * Off, no roof plane is laid and no roof panel is planned. ⚠ **This is half
   * the roof answer**: a courtyard ring's roof is a different takeoff
   * (`computeRingRoofTakeoff`) and has to be asked separately, which is the
   * one place this switch can be got wrong. The two are never both non-zero —
   * a ring refuses this deck roof outright — but they are both non-empty
   * *readers*, so both need the flag.
   *
   * ⚠ **The GABLE row is NOT a roof panel and stays.** It prices in the
   * `roof` bucket for historical reasons but it is a wall product: the row of
   * panels on top of the main wall that closes the triangle. Switching the
   * roof off must not open the top of the building.
   *
   * Omitted, true.
   */
  includeRoofPanels?: boolean;
}

const EMPTY: DeckPanelTakeoff = {
  runs: [],
  instances: [],
  groups: [],
  roofBracing: [],
  floorRefusal: null,
  roofRefusal: null,
  /* ⚠ FALSE, not "unknown": `EMPTY` is returned when there is no FOOTPRINT,
     which is a building that does not exist yet rather than a project that
     has chosen to sell less. */
  excludedByScope: { floor: false, roof: false },
  floorHoleWarning: null,
  coverageSqFt: { floor: 0, roof: 0 },
  openingGirts: [],
  openingGirtsRequested: false,
  seamStationsIn: { x: [], y: [] },
  safetyGaps: [],
  safetyGapNotes: [],
  safetyGapGroups: [],
};

/** The girt signature, so two panels group together only if a shop would cut
 * them the same. A floor panel carrying a column's pair of girts is a
 * DIFFERENT part from its neighbour, and gets its own sheet. */
function optionsKey(o: FloorRoofPanelOptions, role: FloorRoofPanelRole, braceSignature = "nobrace"): string {
  return [
    o.kind,
    role,
    o.widthIn.toFixed(3),
    o.lengthIn.toFixed(3),
    o.depthIn.toFixed(3),
    (o.structuralGirtEnds ?? []).join("+") || "none",
    (o.extraStructuralGirtsAtIn ?? []).map((v) => v.toFixed(2)).join("+") || "none",
    o.pitchIn12 === undefined ? "flat" : o.pitchIn12.toFixed(3),
    o.bearingSeatDepthIn === undefined ? "noseat" : o.bearingSeatDepthIn.toFixed(3),
    /* ⚠ A sloped tall-end bearing builds a panel with no wedge — two fewer
       members and a shorter plumb face — so it is part of the identity. Left
       out, a shed's top band could share a sheet with a peaked plane's. */
    o.tallEndBearing ?? "level",
    /* ⚠ **THE MITRE IS PART OF THE IDENTITY, and leaving it out cut eight
       panels in ten to the wrong shape.** Measured on the 16ft Octagon the
       first time this was wired without it: ten floor panels collapsed into
       three groups, and a group builds ONE member set for every copy — so the
       panels over the far corner were fabricated from the near corner's cut.
       Two panels of the same width and span are only the same panel if the
       building takes the same bite out of both. */
    o.mitreIn
      ? [o.mitreIn.startNearIn, o.mitreIn.startFarIn, o.mitreIn.endNearIn, o.mitreIn.endFarIn]
          .map((v) => v.toFixed(3))
          .join("/")
      : "square",
    /* ⚠ **THE BRACING IS PART OF THE IDENTITY, for the same reason the mitre
       is.** Two roof panels of equal width and span carry different pieces of
       the plane's figure depending on where in the run they sit — one holds a
       leg of the X, its neighbour a carrot's foot — and a group builds ONE
       member set for every copy. Left out, the whole run would be fabricated
       from whichever panel happened to be grouped first. It is the pieces'
       GEOMETRY, not the bay they came from: see `RoofRunPanelBracing`.

       ⚠ **APPENDED, AND ONLY WHEN THERE IS BRACING**, so an unbraced panel's
       key is byte-identical to the one it had before bracing existed. Every
       floor panel on every building is such a panel, and so is every panel of
       a mitred roof. A key is a React key and half of a `shop-fab-` DOM id,
       and there is no reason to churn either for a panel that did not
       change. */
    ...(braceSignature === "nobrace" ? [] : [braceSignature]),
  ].join("-");
}

/**
 * ⚠ **THE ONE FLOOR AND ROOF PANEL TAKEOFF — the panels the building
 * actually has, for every consumer that draws, counts, weighs or prices
 * them.**
 *
 * It exists because there were two, and they disagreed:
 *
 * - The 3D view laid the roof on its real PLANES — per plane, repeating along
 *   each eave, inset at the gable walls, each panel spanning the real SLOPED
 *   length. Floors got a structural girt at each end, plus the extra pair
 *   under every ridge column.
 * - The Shop Fabrication pages planned ONE flat run off the footprint's own
 *   span, with no planes, no inset, no slope and no girts at all.
 *
 * So the shop sheet for a floor panel was missing real members, and the sheet
 * for a roof panel described a panel of a different width and length from the
 * one on screen. That is the same class of defect as the gable lift the cut
 * list did not carry (see `gableTileRoofTopLiftIn`) — a drawing that does not
 * describe the building — and one function is the only fix that holds.
 *
 * ⚠ It computes BOTH kinds regardless of any toggle. The 3D view hides decks
 * by its own view switches and the documents gate on whether a floor or roof
 * system is enabled; those are different questions, and a takeoff that
 * answered either of them would be wrong for the other.
 *
 * ⚠ Panel WIDTHS, names, roles and the sheathing module come from
 * `planFloorRoofPanelRun`, which is the one planner for a row of deck panels.
 * This function adds what only the building knows: where each panel lands in
 * the world, which girts a column puts in it, and what its members are.
 */
/**
 * Turn one clipped panel into the mitre its members are built from.
 *
 * ⚠ **THE PANEL'S OWN Z RUNS BACKWARDS ON ONE OF THE TWO ORIENTATIONS, and
 * this is the trap of the whole wiring.** `deckPanelPlacements` lays a run
 * two ways: with `axis === "y"` the panel is anchored at `(minX, minY)`
 * unrotated, so its local Z counts up from `minY` — exactly the direction
 * `deckSpanRangeFtAt` measures. With `axis === "x"` the panel is anchored at
 * **maxX** and yawed 90°, so its local Z counts DOWN from `maxX` while the
 * clip still measures up from `minX`. Feeding the clip straight through would
 * mirror the cut: the right AREA, taken off the wrong wall.
 *
 * ⚠ **AND NO OCTAGON CAN CATCH IT — measured, not assumed.** An octagon is
 * symmetric across the span as well as along the run, so swapping a panel's
 * two ends is a no-op on every panel of one. Reversing this flag left the
 * whole octagon suite green. The test that does catch it builds a box with a
 * single chamfered corner by hand; see *"which SIDE of the panel the cut
 * lands on"* in `deckPanelTakeoff.test.ts`. Until the draw-wall tool can make
 * such a shape this flip is defensive rather than load-bearing, which is
 * worth knowing before anyone "simplifies" it away.
 *
 * ⚠ **`lengthIn` stays the panel's full envelope** (`spanIn`), so the mitre
 * is expressed as a pull-back from each end rather than as a new length. See
 * `FloorRoofPanelOptions.mitreIn`.
 *
 * Returns undefined when nothing is cut, so a box building never carries a
 * mitre field at all — which is what keeps its group keys unchanged.
 */
function mitreFromCut(
  cut: DeckPanelCutSegment,
  spanIn: number,
  spanRunsBackwards: boolean,
): FloorRoofPanelMitre | undefined {
  const nearStartIn = spanRunsBackwards ? spanIn - cut.nearEndIn : cut.nearStartIn;
  const nearEndIn = spanRunsBackwards ? spanIn - cut.nearStartIn : cut.nearEndIn;
  const farStartIn = spanRunsBackwards ? spanIn - cut.farEndIn : cut.farStartIn;
  const farEndIn = spanRunsBackwards ? spanIn - cut.farStartIn : cut.farEndIn;
  const mitre: FloorRoofPanelMitre = {
    startNearIn: nearStartIn,
    startFarIn: farStartIn,
    endNearIn: spanIn - nearEndIn,
    endFarIn: spanIn - farEndIn,
  };
  const cutsAnything =
    Math.abs(mitre.startNearIn) > 1e-6 ||
    Math.abs(mitre.startFarIn) > 1e-6 ||
    Math.abs(mitre.endNearIn) > 1e-6 ||
    Math.abs(mitre.endFarIn) > 1e-6;
  return cutsAnything ? mitre : undefined;
}

/**
 * One deck panel's segment turned into the panel the shop builds: its own
 * envelope along the span, where that envelope sits in the world, and the
 * mitre the building takes out of it.
 *
 * ⚠⚠ **A SEGMENT GETS A TIGHT ENVELOPE AND A SOLID PANEL KEEPS THE FULL
 * ONE, and that asymmetry is deliberate.** A panel across a courtyard ring is
 * 12ft of floor at a station whose bounding box is 40ft wide; described as a
 * 40ft envelope with a 28ft pull-back it would be geometrically right and
 * read as nonsense — the shop sheet would say *"measures 12ft at its long
 * point (laid out in a 40ft span)"*, and the group key would separate the two
 * sides of the court for no reason. So a segment is described by its own
 * extent and anchored where it starts.
 *
 * A panel that is its station's ONLY segment keeps `spanIn` as its envelope,
 * untouched. That is every rectangle, every octagon and every bump-out, whose
 * panels, group keys, cut lengths and shop sheets are therefore byte-identical
 * to what they were before a courtyard could cut a hole in a floor.
 */
function placeDeckSegment(
  segment: DeckPanelCutSegment,
  spanIn: number,
  spanRunsBackwards: boolean,
  tight: boolean,
): { lengthIn: number; localStartIn: number; mitreIn: FloorRoofPanelMitre | undefined } {
  const full = mitreFromCut(segment, spanIn, spanRunsBackwards);
  if (!tight) return { lengthIn: spanIn, localStartIn: 0, mitreIn: full };
  /* The envelope in the PANEL's own Z, which is what `mitreFromCut` has
     already mirrored for the backwards orientation. */
  const localStartIn = full ? Math.min(full.startNearIn, full.startFarIn) : 0;
  const localEndIn = full ? spanIn - Math.min(full.endNearIn, full.endFarIn) : spanIn;
  const lengthIn = localEndIn - localStartIn;
  const shifted: FloorRoofPanelMitre | undefined = full
    ? {
        startNearIn: full.startNearIn - localStartIn,
        startFarIn: full.startFarIn - localStartIn,
        endNearIn: localEndIn - (spanIn - full.endNearIn),
        endFarIn: localEndIn - (spanIn - full.endFarIn),
      }
    : undefined;
  const keeps =
    shifted !== undefined &&
    (Math.abs(shifted.startNearIn) > 1e-6 ||
      Math.abs(shifted.startFarIn) > 1e-6 ||
      Math.abs(shifted.endNearIn) > 1e-6 ||
      Math.abs(shifted.endFarIn) > 1e-6);
  return { lengthIn, localStartIn, mitreIn: keeps ? shifted : undefined };
}

/**
 * ⚠⚠ **WHERE A ROUGH OPENING PUTS ITS LOAD INTO THE FLOOR, in each
 * panel's own span coordinate — his 2026-12-03 ask.**
 *
 * **Only walls that run ALONG a panel are here, and that is the whole
 * point.** A deck's panels are laid side by side across the run and each
 * spans the other way, so:
 *
 * - A wall PARALLEL TO THE RUN crosses every panel, at their ENDS — and a
 *   panel end already carries `structuralGirtEnds`, his B23 pair, one under
 *   each toe-up board. An opening there is already bearing on a girt
 *   wherever it falls. Nothing to add.
 * - A wall PARALLEL TO THE SPAN lies along ONE panel for its whole length,
 *   and that panel has girts only at its two far-away ends. **An opening
 *   here has nothing under its jack studs at all**, which is the gap he
 *   pointed at, and it is also the case where "make the RO land on the grid"
 *   cannot help: there are no seams along that wall to land on.
 *
 * Returns, per deck panel position across the run, the span stations a girt
 * is wanted at. `columnBearingGirtPositionsIn` is reused rather than copied
 * — his *"one under each side of the panel resting above it"* is the same
 * rule for a header as for a column.
 */
function openingGirtStationsForDeck(input: {
  footprint: Footprint;
  wallSlotsByWallId: Record<string, PanelSlot[]>;
  primaryCornerIds: Set<string>;
  leastAccessibleCorner: CornerId;
  depthIn: number;
  /** The axis a panel's LENGTH runs along — `footprintSpanAndRun`'s own. */
  spanAxis: "x" | "y";
  minXIn: number;
  maxXIn: number;
  minYIn: number;
}): DeckOpeningGirt[] {
  const { footprint, spanAxis } = input;
  const corners = footprint.corners.map((c) => c.point);
  const planCentreIn = {
    x: (corners.reduce((s, p) => s + p.x, 0) / corners.length) * IN_PER_FT,
    y: (corners.reduce((s, p) => s + p.y, 0) / corners.length) * IN_PER_FT,
  };
  const out: DeckOpeningGirt[] = [];
  for (const wall of footprint.walls) {
    const slots = input.wallSlotsByWallId[wall.id];
    if (!slots || slots.length === 0) continue;
    const geometry = wallGeometryFor(
      footprint,
      wall.id,
      input.primaryCornerIds,
      input.leastAccessibleCorner,
      input.depthIn,
    );
    if (!geometry) continue;
    const startCorner = footprint.corners.find((c) => c.id === wall.startCorner)?.point;
    const endCorner = footprint.corners.find((c) => c.id === wall.endCorner)?.point;
    if (!startCorner || !endCorner) continue;
    const bearing = wallBearingPointsFor({
      wallId: wall.id,
      startPointIn: { x: startCorner.x * IN_PER_FT, y: startCorner.y * IN_PER_FT },
      endPointIn: { x: endCorner.x * IN_PER_FT, y: endCorner.y * IN_PER_FT },
      planCentreIn,
      thicknessIn: input.depthIn,
      runStartOffsetIn: geometry.runStartOffsetIn,
      slots,
    });
    /* Only a wall lying ALONG a panel — see this function's own note. */
    if (bearing.axis !== spanAxis) continue;
    for (const alongIn of bearing.openingBearingIn) {
      /* ⚠ **THE PANEL'S Z=0 IS NOT ALWAYS THE AXIS MINIMUM.**
         `placeDeckSegment` is told `spanRunsBackwards = axis === "x"`, so a
         span along X is measured from the far end. Getting this backwards
         puts every girt at `span - z`, which on a symmetric building looks
         almost right and is wrong at every opening. */
      const spanLocalIn = spanAxis === "y" ? alongIn - input.minYIn : input.maxXIn - alongIn;
      out.push({
        wallId: wall.id,
        acrossRunIn: bearing.acrossIn - (spanAxis === "y" ? input.minXIn : input.minYIn),
        spanIn: Number(spanLocalIn.toFixed(4)),
      });
    }
  }
  return out;
}

export function computeDeckPanelTakeoff(input: DeckPanelTakeoffInput): DeckPanelTakeoff {
  const {
    footprint,
    depthIn,
    fieldPanelWidthIn = FLOOR_ROOF_PANEL_WIDTH_IN,
    roofForm,
    roofPitchIn12,
    roofEaveHeightFt,
    roofTallSideNorth,
    roofGableEndInsetIn,
    roofCutToFootprint = false,
    wallSlotsByWallId,
    primaryCornerIds,
    leastAccessibleCorner,
    includeFloorPanels = true,
    includeRoofPanels = true,
  } =
    input;
  if (!footprint) return EMPTY;

  const runs: DeckPanelTakeoffRun[] = [];
  const instances: DeckPanelTakeoffInstance[] = [];
  const byKey = new Map<
    string,
    {
      options: FloorRoofPanelOptions;
      role: FloorRoofPanelRole;
      runIndex: number;
      /* ⚠ Carried on the GROUP rather than rebuilt from `options`, because
         these boards cannot be rebuilt from `options` — see
         `DeckPanelTakeoffGroup.braceMembers`. The first copy's are the
         group's, which is sound precisely because the brace geometry is in
         the group key. */
      braceMembers: PanelMember[];
      instances: DeckPanelTakeoffInstance[];
    }
  >();
  const push = (
    instance: DeckPanelTakeoffInstance,
    options: FloorRoofPanelOptions,
    role: FloorRoofPanelRole,
    braceMembers: PanelMember[] = [],
  ) => {
    instances.push(instance);
    const existing = byKey.get(instance.groupKey);
    if (existing) existing.instances.push(instance);
    else
      byKey.set(instance.groupKey, {
        options,
        role,
        runIndex: instance.runIndex,
        braceMembers,
        instances: [instance],
      });
  };
  const roofBracing: RoofRunBracingReport[] = [];

  /* ⚠ Where the ridge columns come down, so the floor panels under them carry
     the extra girts he asked for: *"one under each side of the panel resting
     above it."* Read here rather than in the view, because the shop sheet
     needs them at least as much as the picture does — a floor panel built
     without them is a panel built to carry a column it cannot. */
  /* ⚠ **AND ONLY WHEN THERE REALLY IS A RIDGE BEAM — B34 stride 3c.** Stride 3
     stopped building the beam and its columns when a WALL runs under the ridge,
     but this block kept laying extra structural girts in the floor panels
     underneath them: reinforcement for posts that are not built, on every
     Multiplex, in the shop sheets and in the weight. Found by reading this
     function rather than by any test, which is the honest record — the girts
     change no panel COUNT, so nothing on screen moves. `roofNeedsRidgeBeam` is
     the same single gate `ridgeBeamForPlan` reads, which is the point of it
     having become one. */
  /* ⚠⚠ **AND NOT ON A RING, which is the same fault one layer down.** A
     courtyard has no gable walls, so `roofNeedsRidgeBeam` says true, and
     `simpleRoofPlanes` happily lays a peak over the BOUNDING BOX — a ridge
     straight across the open court. The deck roof under it has been refused
     since 2026-11-29, but this block went on reinforcing the FLOOR for the
     columns of a beam that is not built, on both courtyard templates.
     Measured on the Square Courtyard: six floor panels carrying an extra
     structural girt each, in the weight, in the board feet and on their own
     separate shop sheets. The gate is the one the roof already uses, so the
     two cannot drift apart. */
  /* ⚠⚠ **A GIRT UNDER EVERY ROUGH OPENING ON A WALL THAT LIES ALONG A
     PANEL** — his 2026-12-03 answer to what to do when an opening cannot be
     made to land on the grid. See `openingGirtStationsForDeck`, which holds
     the reasoning for why only those walls are in it. Empty unless the
     caller hands over the wall slots. */
  const deckBounds = footprintSpanAndRun(footprint);

  /**
   * ⚠⚠ **WHICH END OF A DECK RUN ITS FIRST SAFETY GAP GOES BESIDE** — his
   * 2026-11-26 *"safety gaps in the floor and the roof ... would be awesome as
   * well"*, answered *"Yes, floor and roof both."*
   *
   * **The same marker the walls use**, through the same function
   * (`gapEndFarthestFrom`): you work toward the corner you cannot reach and
   * take up the error at the end you can. A deck answering from a different
   * marker from the walls stacked over it is how a building stops looking
   * deliberate — and it is the exact fault `gridOriginEndFor` was written to
   * fix on 2026-12-02, one level up.
   *
   * ⚠ **Measured along the AXIS, not per run.** Both long walls of a pair lie
   * along one building axis, so the answer is a property of the axis, and a
   * roof plane running backwards along it (`runSign === -1`) gets the same
   * building end by flipping which end of its own width list that is.
   *
   * ⚠ Null when no caller handed over a least-accessible corner, and then
   * **no deck gets a gap at all** — every building drawn before this rule
   * plans exactly the run it planned before, byte for byte, rather than
   * silently acquiring gaps from a default marker nobody chose.
   */
  const deckGapEndForAxis = (axis: "x" | "y"): "start" | "end" | undefined => {
    if (leastAccessibleCorner === undefined) return undefined;
    const marker = footprint.corners.find((c) => c.id === leastAccessibleCorner);
    if (marker === undefined) return undefined;
    const otherMid =
      axis === "x" ? (deckBounds.minY + deckBounds.maxY) / 2 : (deckBounds.minX + deckBounds.maxX) / 2;
    const lowIn = axis === "x" ? deckBounds.minX : deckBounds.minY;
    const highIn = axis === "x" ? deckBounds.maxX : deckBounds.maxY;
    const at = (along: number) => (axis === "x" ? { x: along, y: otherMid } : { x: otherMid, y: along });
    return gapEndFarthestFrom(at(lowIn), at(highIn), marker.point);
  };
  /* ⚠⚠ **AND ONLY IF THERE IS A FLOOR TO PUT THEM IN — caught by
     `projectScopeDeck.test.ts` on its first run, 2026-12-10.** This block sits
     ABOVE the floor block rather than inside it, because the stations are read
     from the WALLS; so gating the floor block alone left the takeoff reporting
     3 opening girts on a building with no floor panels. A girt is a board
     inside a deck panel: no panel, no board. The other field with this shape,
     `seamStationsIn`, is filled from inside the floor block and was already
     correct, which is exactly why one of the two was missed. */
  const openingGirtStations =
    includeFloorPanels && wallSlotsByWallId && primaryCornerIds
      ? openingGirtStationsForDeck({
          footprint,
          wallSlotsByWallId,
          primaryCornerIds,
          leastAccessibleCorner: leastAccessibleCorner ?? footprint.corners[0]!.id,
          depthIn,
          spanAxis: deckBounds.axis,
          minXIn: deckBounds.minX * IN_PER_FT,
          maxXIn: deckBounds.maxX * IN_PER_FT,
          minYIn: deckBounds.minY * IN_PER_FT,
        })
      : [];

  const columnGirtAlongIn: number[] = [];
  if (
    roofForm === "peaked" &&
    roofPitchIn12 !== undefined &&
    roofEaveHeightFt !== undefined &&
    ringRoofGableBlockReason(footprint) === null &&
    roofNeedsRidgeBeam(roofForm, footprint)
  ) {
    const peaked = simpleRoofPlanes(footprint, {
      form: "peaked",
      pitchIn12: roofPitchIn12,
      eaveHeightFt: roofEaveHeightFt,
    });
    const plane = peaked.planes[0];
    if (peaked.refusal === null && plane) {
      const layout = ridgeBeamLayout({ ridgeStartFt: plane.highStart, ridgeEndFt: plane.highEnd });
      /* ⚠ ENDS INCLUDED. The gable walls bear the ridge through a real column
         panel, so the floor under them needs the same pair of girts an
         interior post gets — and those are the two the floor would otherwise
         never see, because `columns` deliberately excludes the ends. */
      for (const column of [...layout.columns, ...layout.endBearings]) {
        columnGirtAlongIn.push(...columnBearingGirtPositionsIn(column.alongIn, column.widthIn, []).girtAtIn);
      }
    }
  }

  // --- Floor ---------------------------------------------------------------
  let floorRefusal: string | null = null;
  let floorCoverageSqFt = 0;
  /* ⚠ Panels whose two edges disagree about how many parts they are — a
     court edge that fell INSIDE a panel's width because the width planner had
     to give up that joint. Reported, never refused: such a panel is built as
     the single bridging bite it always was. See
     `DeckPanelCut.straddlesHoleEdge`. */
  const floorStraddleNames: string[] = [];
  /* ⚠ **Both edges of every deck panel, in building inches.** Filled by the
     floor block and the roof block alike — see `DeckSeamStations`. */
  const seamStationsIn: DeckSeamStations = { x: [], y: [] };
  const safetyGaps: DeckSafetyGap[] = [];
  const safetyGapNotes: string[] = [];
  /* ⚠ **The whole floor, behind one switch** — see `includeFloorPanels`. The
     block was already a bare `{ }` scope, so this is the condition it never
     had rather than a restructuring: everything inside it is untouched. */
  if (includeFloorPanels) {
    const { spanFt, runFt, axis } = footprintSpanAndRun(footprint);
    /* ⚠ **WHERE THE RUN HAS TO LAND A JOINT**, so that no panel straddles a
       corner of the building — his cut-to-fit decision of 2026-11-15. Empty
       on a box, which is what keeps every rectangle building planning its
       widths exactly as it did (the 24in module and the redistributed tail),
       byte for byte. */
    const splitAtIn = deckRunSplitPointsIn(footprint);
    const forcedWidthsIn =
      splitAtIn.length > 0
        ? planDeckRunWidths(
            runFt * IN_PER_FT,
            splitAtIn,
            floorRoofPanelMinimumWidthIn(true),
            /* ⚠ His own floor module as the CEILING for a segment — half a
               wall panel, not the whole one. A segment is divided into as few
               equal panels as fit under it, so the widths stay as near the
               module as a corner-bounded stretch allows. */
            fieldPanelWidthIn,
            depthIn,
            /* ⚠ **A COURTYARD'S OWN CORNERS OUTRANK THE BUILDING'S** when a
               sliver forces one of two joints to be given up. On the Octagon
               Courtyard the court opens 6.5in before the outer octagon's
               facet ends, and the boundary sacrificed used to be the court's
               — leaving one floor panel bridging open air. Empty on every
               building with one loop. */
            deckHoleRunSplitPointsIn(footprint),
          )
        : undefined;
    /* The floor run is laid from the LOW coordinate along its own axis
       upward — see `floorRunOriginIn` — so the building end and the width
       list's end are the same end. */
    const plan = planFloorRoofPanelRun({
      kind: "floor",
      fieldPanelWidthIn,
      runLengthIn: runFt * IN_PER_FT,
      spanIn: spanFt * IN_PER_FT,
      depthIn,
      forcedWidthsIn,
      ...(() => {
        const end = deckGapEndForAxis(deckBounds.axis === "y" ? "x" : "y");
        return end === undefined ? {} : { safetyGapEnd: end };
      })(),
    });
    floorRefusal = plan.refusal;
    if (plan.refusal === null) {
      const placed = deckPanelPlacements(
        footprint,
        plan.instances.map((i) => i.widthIn),
      );
      /* The cut itself: how far the building reaches across the span at each
         panel's two edges. A box returns every panel full-span and square. */
      const cuts = clipDeckPanelsToFootprint(
        footprint,
        plan.instances.map((i) => i.widthIn),
      );
      floorRefusal = placed.refusal;
      if (placed.refusal === null) {
        const runIndex = runs.length;
        runs.push({
          index: runIndex,
          kind: "floor",
          planeIndex: undefined,
          slopeBandIndex: undefined,
          facing: undefined,
          runIn: placed.runIn,
          spanIn: placed.spanIn,
          plan,
        });
        /* ⚠ **The RUN axis is the one the span is NOT on**, and the run is
           measured from the low end of it — the same convention
           `openingGirtStationsForDeck` reads (`acrossRunIn` is a position
           along the run, measured from `minX`/`minY`). */
        const floorRunAxis: "x" | "y" = axis === "y" ? "x" : "y";
        const floorRunOriginIn = (floorRunAxis === "x" ? deckBounds.minX : deckBounds.minY) * IN_PER_FT;
        const floorGaps = deckGapStationMask(plan.instances);
        for (const p of placed.placements) {
          const planned = plan.instances[p.index]!;
          const cut = cuts[p.index];
          /* ⚠ **A GAP IS NOT A PANEL — but since stride 2 it IS a part.** No
             framing, no panel group, no panel count, and **no engineering
             values at all** (see `SAFETY_GAP_NO_ENGINEERING_NOTE` for his
             reason). What it does carry is the one plywood strip that fills it,
             and the ground it stands on.

             ⚠ **Its coverage uses the same trapezoid as the panel below**, not
             a rectangle — so a mitred deck does not overclaim the strip any
             more than it overclaims a panel, and the deck's total returns to
             exactly what it was before gaps existed. */
          if (floorGaps.isGap(p.index)) {
            /* ⚠ **THE SAME SEGMENTS AND THE SAME `placeDeckSegment` AS THE
               PANEL PATH BELOW**, not a second reading of the cut. A courtyard
               splits the gap exactly where it splits the panel at that station,
               and the envelope and the anchor both have to come out of the one
               function or the strip is drawn somewhere the deck is not. */
            const gapSegments: DeckPanelCutSegment[] = cut
              ? cut.segments
              : [
                  {
                    nearStartIn: 0,
                    nearEndIn: p.spanIn,
                    farStartIn: 0,
                    farEndIn: p.spanIn,
                    maxLengthIn: p.spanIn,
                    isMitred: false,
                  },
                ];
            const gapTight = gapSegments.length > 1;
            let gapCoverageSqFt = 0;
            const sheets: DeckSafetyGapSheet[] = [];
            for (const segment of gapSegments) {
              const gapPlacement = placeDeckSegment(segment, p.spanIn, axis === "x", gapTight);
              gapCoverageSqFt +=
                ((segment.nearEndIn - segment.nearStartIn + (segment.farEndIn - segment.farStartIn)) / 2 / IN_PER_FT) *
                (p.widthIn / IN_PER_FT);
              sheets.push({
                thicknessIn: safetyGapSheetThicknessIn(p.widthIn),
                depthIn,
                cutLengthIn: gapPlacement.lengthIn,
                world: {
                  anchorX: p.anchorX - (axis === "x" ? gapPlacement.localStartIn / IN_PER_FT : 0),
                  anchorZ: p.anchorZ + (axis === "x" ? 0 : gapPlacement.localStartIn / IN_PER_FT),
                  anchorYFt: 0,
                  rotationRad: p.rotationRad,
                  tiltRad: 0,
                },
              });
            }
            floorCoverageSqFt += gapCoverageSqFt;
            safetyGaps.push({
              runIndex,
              kind: "floor",
              name: planned.name,
              widthIn: p.widthIn,
              atIn: p.atIn,
              donorSide: planned.gapDonorSide ?? "before",
              sheets,
              coverageSqFt: gapCoverageSqFt,
            });
            continue;
          }
          if (!floorGaps.suppressNear.has(p.index)) seamStationsIn[floorRunAxis].push(floorRunOriginIn + p.atIn);
          if (!floorGaps.suppressFar.has(p.index)) {
            seamStationsIn[floorRunAxis].push(floorRunOriginIn + p.atIn + p.widthIn);
          }
          /* ⚠⚠ **ONE PLANNED PANEL CAN BE MORE THAN ONE REAL PANEL, and a
             courtyard is why.** A station through a ring crosses the outer
             wall, the ring, the open court, the ring again and the far wall,
             so the panel planned there is two parts — each reaching from an
             outer wall to a court wall, each bearing at both ends. Before
             2026-11-29 there was one, laid straight across the court: on the
             Square Courtyard tile **1,600 sq ft of floor on a 1,344 sq ft
             building**, 256 sq ft of it over a hole, about $6,400, with its
             panels, joists, straw, weight and carbon all counted.

             ⚠ On every building with no hole this is a single segment holding
             exactly the numbers the old code read, so a rectangle, an octagon
             and a bump-out are untouched. */
          const segments: DeckPanelCutSegment[] = cut
            ? cut.segments
            : [
                {
                  nearStartIn: 0,
                  nearEndIn: p.spanIn,
                  farStartIn: 0,
                  farEndIn: p.spanIn,
                  maxLengthIn: p.spanIn,
                  isMitred: false,
                },
              ];
          if (cut?.straddlesHoleEdge) floorStraddleNames.push(planned.name);
          const tight = segments.length > 1;
          for (const [segmentIndex, segment] of segments.entries()) {
            const placement = placeDeckSegment(segment, p.spanIn, axis === "x", tight);
            const options: FloorRoofPanelOptions = {
              kind: "floor",
              widthIn: p.widthIn,
              depthIn,
              lengthIn: placement.lengthIn,
              /* ⚠ **BOTH ENDS OF A COURTYARD SEGMENT HAVE A WALL OVER THEM**
                 — the outer wall at one end and the court's own wall at the
                 other — so the pair of structural girts belongs at each, just
                 as on a solid building. That is not a coincidence of the code:
                 it is the whole reason the court has to be CUT OUT rather than
                 merely subtracted from the area. */
              structuralGirtEnds: ["start", "end"],
              /* ⚠ A column sits over the middle of the SPAN, so its girts go at
                 mid-span of whichever panels it crosses. Positions along the run
                 pick which panels those are. */
              extraStructuralGirtsAtIn: [
                ...columnGirtAlongIn
                  .filter((alongIn) => alongIn >= p.atIn && alongIn < p.atIn + p.widthIn)
                  .map(() => placement.lengthIn / 2),
                /* ⚠ **The opening girts, in THIS panel's own Z.** Picked by
                   the wall's centre line across the run, then shifted by the
                   segment's own start so a clipped panel (a courtyard's) puts
                   them where its material actually is. Anything outside the
                   segment belongs to a different piece of the same run.
                   ⚠ A station that lands on a girt already there is dropped
                   by `buildFloorRoofPanelMembers` itself — *"two girts in
                   one place is one girt"* — so an opening beside a wall
                   bearing end costs nothing. */
                ...openingGirtStations
                  .filter((g) => g.acrossRunIn >= p.atIn && g.acrossRunIn < p.atIn + p.widthIn)
                  .map((g) => g.spanIn - placement.localStartIn)
                  .filter((zIn) => zIn > 0 && zIn < placement.lengthIn),
              ],
              ...(placement.mitreIn ? { mitreIn: placement.mitreIn } : {}),
            };
            /* ⚠ **THE AREA IS THE TRAPEZOID'S, NOT THE RECTANGLE'S**, and this
               is the line that stops the deck overclaiming. Measured before it:
               on the 16ft Octagon the deck read 256 sq ft against the building's
               212.1 — 20.7% over, and that number reaches the price. */
            floorCoverageSqFt +=
              ((segment.nearEndIn - segment.nearStartIn + (segment.farEndIn - segment.farStartIn)) / 2 / IN_PER_FT) *
              (p.widthIn / IN_PER_FT);
            push(
              {
                id: segmentIndex === 0 ? `floor-${p.index}` : `floor-${p.index}-s${segmentIndex}`,
                /* ⚠ **NO HYPHEN IN A PANEL NAME** — his standing rule — and
                   the first segment keeps the planned name unchanged, so the
                   `F7` in a too-narrow warning still names a panel that
                   exists. The second part of a split panel is `F7B`. */
                name:
                  segmentIndex === 0
                    ? planned.name
                    : `${planned.name}${String.fromCharCode(65 + segmentIndex)}`,
                kind: "floor",
                role: planned.role,
                runIndex,
                planeIndex: undefined,
                slopeBandIndex: undefined,
                facing: undefined,
                atIn: p.atIn,
                widthIn: p.widthIn,
                spanIn: placement.lengthIn,
                groupKey: optionsKey(options, planned.role),
                world: {
                  /* The floor deck hangs below Z=0, the finished floor the walls
                     stand on — the datum the bale foundation hangs from too. */
                  /* ⚠ **A SEGMENT IS SHIFTED ALONG THE PANEL'S OWN +Z**, which
                     is world +Y when the run is unrotated and world —X when it
                     is yawed 90 degrees. `placeDeckSegment` has already mirrored
                     the measurement for that second case, so this is one
                     expression and not two. */
                  anchorX: p.anchorX - (axis === "x" ? placement.localStartIn / IN_PER_FT : 0),
                  anchorZ: p.anchorZ + (axis === "x" ? 0 : placement.localStartIn / IN_PER_FT),
                  anchorYFt: 0,
                  rotationRad: p.rotationRad,
                  tiltRad: 0,
                },
              },
              options,
              planned.role,
            );
          }
        }
      }
    }
  }

  // --- Roof ----------------------------------------------------------------
  let roofRefusal: string | null = null;
  let roofCoverageSqFt = 0;
  /* ⚠ **A RING'S ROOF IS NOT THIS ROOF, and it used to be built anyway.**
     `simpleRoofPlanes` lays its planes over the BOUNDING BOX, so a courtyard
     ring got a full gable roof across the whole square — over the courtyard
     that is open to the sky, on a building with no pair of opposite walls for
     a roof-catcher beam to span between. Measured on the Square Courtyard
     tile 2026-11-29: **40 rectangular roof panels and 1,577.6 sq ft of
     priced coverage**, none of which the 3D view would draw, while the
     tapered ring panels it DID draw were free.
     `computeRingRoofTakeoff` answers for a ring's roof now, and the FLOOR is
     cut to the court by this same function a few lines up — a ring does have a
     floor, it just has a hole in it. */
  const ringReason = ringRoofGableBlockReason(footprint);
  /* ⚠ **FIRST, before every geometric reason a roof might not get built** —
     see `includeRoofPanels`. It is first because scope outranks geometry: a
     project not selling a roof should not be told its pitch is unresolved or
     that a ring took the job. `roofRefusal` stays null because nothing was
     refused; `excludedByScope.roof` is what says so, and it says it once. */
  if (!includeRoofPanels) {
    roofRefusal = null;
  } else if (ringReason !== null) {
    roofRefusal = `${ringReason} So this deck roof is not built; the ring roof's own takeoff builds it instead.`;
  } else if (roofPitchIn12 === undefined || roofEaveHeightFt === undefined) {
    /* Not a refusal in the sense of something going wrong: with no resolved
       pitch there is no plane to lay a panel on, and a guessed one cut
       through his gable panels the last time it was tried. */
    roofRefusal = null;
  } else {
    const roof = simpleRoofPlanes(footprint, {
      form: roofForm,
      pitchIn12: roofPitchIn12,
      eaveHeightFt: roofEaveHeightFt,
      tallSideNorth: roofTallSideNorth,
    });
    roofRefusal = roof.refusal;
    if (roof.refusal === null) {
      /* ⚠ **B34 stride 3c: an interior wall part way up a plane splits its
         run of panels in two**, because an 18ft panel reaches only 15.0ft of
         ground at 8:12 and his 36ft Multiplex needs 18ft a side. Empty on
         every building without one, which returns a single band per plane and
         is byte-identical to what this did before. */
      const bands = roofBearingBands(footprint, roof);
      const tiltRad = Math.atan2(roofPitchIn12, 12);
      const multiPlane = roof.planes.length > 1;
      for (const [planeIndex, plane] of roof.planes.entries()) {
        /* ⚠ A PANEL HAS TO RUN TOWARD ITS OWN HIGH EDGE, and on a peak one of
           the two planes runs the opposite way round the building. The view
           yaws by -rotationRad, which sends the panel's span to the low edge's
           direction turned 90 degrees anticlockwise: inward for the near
           plane, straight OUT of the building for the far one. Walking that
           plane's low edge backwards flips the span to match. */
        const lowMidX = (plane.lowStart.x + plane.lowEnd.x) / 2;
        const lowMidY = (plane.lowStart.y + plane.lowEnd.y) / 2;
        const towardHighX = (plane.highStart.x + plane.highEnd.x) / 2 - lowMidX;
        const towardHighY = (plane.highStart.y + plane.highEnd.y) / 2 - lowMidY;
        const forwardDx = plane.lowEnd.x - plane.lowStart.x;
        const forwardDy = plane.lowEnd.y - plane.lowStart.y;
        const spanPointsInward = -forwardDy * towardHighX + forwardDx * towardHighY > 0;
        const originX = spanPointsInward ? plane.lowStart.x : plane.lowEnd.x;
        const originY = spanPointsInward ? plane.lowStart.y : plane.lowEnd.y;
        const edgeDx = spanPointsInward ? forwardDx : -forwardDx;
        const edgeDy = spanPointsInward ? forwardDy : -forwardDy;
        const fullEdgeLengthIn = Math.hypot(edgeDx, edgeDy) * IN_PER_FT;
        /* ⚠ The roof stops at the gable walls' INSIDE faces when the gable
           ends run full height, so it loses the inset at BOTH ends of the
           eave and starts one inset along. Refuse rather than plan a negative
           run: a building narrower than its own two gable walls has no roof
           to tile. */
        const edgeLengthIn = fullEdgeLengthIn - 2 * roofGableEndInsetIn;
        if (!(edgeLengthIn > 0)) {
          roofRefusal =
            `This roof's eave is ${fullEdgeLengthIn.toFixed(1)}in, which its two full-height gable walls ` +
            `(${roofGableEndInsetIn.toFixed(1)}in each) leave no room inside.`;
          continue;
        }
        const rotationRad = Math.atan2(edgeDy, edgeDx);
        /* ⚠ **THE EAVE'S OWN AXIS, which is NOT the floor's run axis.** A
           floor repeats along whichever axis its joists do not span; a roof
           repeats along its eave, which is the ridge's. They agree on most
           buildings and not on all, and taking the floor's is the mistake the
           cut's own `runAxis` parameter exists to make impossible. */
        const eaveUx = edgeDx / (fullEdgeLengthIn / IN_PER_FT);
        const eaveUy = edgeDy / (fullEdgeLengthIn / IN_PER_FT);
        const runAxis: "x" | "y" = Math.abs(eaveUx) >= Math.abs(eaveUy) ? "x" : "y";
        const runComponent = runAxis === "x" ? eaveUx : eaveUy;
        /* ⚠ **Only an AXIS-ALIGNED eave is cut.** `simpleRoofPlanes` builds
           its planes over the bounding box, so every eave it produces is
           axis-aligned today — and a diagonal one would make the clip's run
           coordinate a projection rather than a position, which is a different
           construction. Refused by not cutting rather than by cutting wrongly. */
        const eaveIsAxisAligned = Math.abs(runComponent) > 1 - 1e-6;
        const cutThisPlane = roofCutToFootprint && eaveIsAxisAligned;
        const runSign: 1 | -1 = runComponent >= 0 ? 1 : -1;
        const runOriginFt = (runAxis === "x" ? originX : originY) + runComponent * (roofGableEndInsetIn / IN_PER_FT);
        const eaveAcrossFt = runAxis === "x" ? lowMidY : lowMidX;
        /* Unit vector along the eave — from the FULL edge, because the inset
           is a distance along that same direction and dividing by the already
           shortened length would scale it wrong. */
        const ux = edgeDx / (fullEdgeLengthIn / IN_PER_FT);
        const uy = edgeDy / (fullEdgeLengthIn / IN_PER_FT);
        /* ⚠ **UP THE SLOPE IN PLAN**, which is the direction a band's start
           moves along. Taken from the plane's own two edge midpoints rather
           than by rotating the eave vector, because the sign of that rotation
           is exactly what `spanPointsInward` above had to work out and getting
           it wrong puts the upper band OUTSIDE the building. */
        const upDx = (plane.highStart.x + plane.highEnd.x) / 2 - lowMidX;
        const upDy = (plane.highStart.y + plane.highEnd.y) / 2 - lowMidY;
        const upLen = Math.hypot(upDx, upDy) || 1;
        const upX = upDx / upLen;
        const upY = upDy / upLen;
        /* The slope length one foot of ground buys at this pitch. Taken as a
           RATIO off the plane rather than recomputed from the pitch, so a band
           and its own plane can never disagree about how steep the roof is. */
        const slopePerRunFt = plane.runFt > 0 ? plane.slopeFt / plane.runFt : 1;
        const upSign: 1 | -1 = (runAxis === "x" ? upY : upX) >= 0 ? 1 : -1;
        /* ⚠ **A panel may not straddle a corner of the building**, or its end
           is a kink and the part is five-sided. The floor takes the same
           boundaries from `deckRunSplitPointsIn`; the roof's are computed in its
           OWN row frame, because that function measures from the footprint's
           minimum along its axis while this row starts at the gable inset and
           may run backwards. */
        const cornerSplitsIn = !cutThisPlane
          ? []
          : [
              ...new Set(
                footprint.corners
                  .map((c) => ((runAxis === "x" ? c.point.x : c.point.y) - runOriginFt) * runSign * IN_PER_FT)
                  .filter((alongIn) => alongIn > 1e-6 && alongIn < edgeLengthIn - 1e-6)
                  .map((alongIn) => Math.round(alongIn * 1e6) / 1e6),
              ),
            ].sort((a, b) => a - b);
        const planeBands = bands[planeIndex]?.bandRunsFt ?? [plane.runFt];
        let groundBeforeFt = 0;
        const multiBand = planeBands.length > 1;

        for (const [slopeBandIndex, bandRunFt] of planeBands.entries()) {
          /* ⚠⚠ **WHAT THIS BAND'S TALL END BEARS ON — and a shed's is NOT
             level.** The top band reaches the plane's own high edge. On a
             PEAKED roof that edge is the ridge, which bears level and wants
             the wedge. On a SHED it is the tall exterior wall, which carries
             the cross-tilted row, and `crossTiltRowHeightsIn` falls that
             row's top inward by `depth x pitch/12` from the same plane and
             the same pitch — its own doc: *"This wall has roof bearing
             directly on it, so its top IS the roof's underside."* So bearing
             there is flush across the full wall depth and a wedge stands the
             panel off it.

             ⚠ Lower bands end on an interior bearing wall, and whether THOSE
             tops are inclined is not settled here — they keep today's level
             answer rather than being changed on an assumption. */
          const isTopBand = slopeBandIndex === planeBands.length - 1;
          const tallEndBearing: "level" | "sloped" =
            roofForm === "shed" && isTopBand ? "sloped" : "level";
          const bandBaseFt = groundBeforeFt;
          groundBeforeFt += bandRunFt;
          const spanIn = bandRunFt * slopePerRunFt * IN_PER_FT;
          const plan = planFloorRoofPanelRun({
            kind: "roof",
            fieldPanelWidthIn,
            runLengthIn: edgeLengthIn,
            spanIn,
            depthIn,
            /* ⚠⚠ **HIS ONE GRID, 2026-12-02.** This run already begins
               `roofGableEndInsetIn` inside the building (the line above
               takes it off BOTH ends of the eave), and it was then laying
               its own 15.5in edge panel from there — so every roof seam sat
               a wall thickness away from the floor seam under it. Measured
               on the Tiny House: the roof shared exactly TWO stations with
               the floor and both were corners. Told the inset, the planner
               drops the edge panel that has nothing to sit under and the
               run's field lands on the floor's own seams. */
            runStartInsetIn: roofGableEndInsetIn,
            /* ⚠⚠ **AND ITS LEFTOVER GOES AT THE BUILDING'S FAR END, not at
               this run's — see `leftoverAtRunStart`.** A roof plane's run
               direction comes from that plane's own winding (`spanPointsInward`
               above), not from the building's grid, so on a plain shed this run
               starts at the HIGH coordinate and walks down while the floor
               walks up from the low one. Both obeyed the inset and their
               leftovers still landed at opposite ends, which put every interior
               roof seam 17in off the floor seam under it on the Tiny House. */
            leftoverAtRunStart: runSign === -1,
            /* ⚠⚠ **AND SO DOES ITS SAFETY GAP**, for the same reason and
               through the same flip. The gap is placed against the BUILDING's
               accessible end, so a plane running backwards along the axis
               (`runSign === -1`) wants the opposite end of its own width list
               to reach the same end of the building. Getting this wrong would
               not break the grid — the gap is absorbed either way — but it
               would put a floor gap and the roof gap above it at opposite
               corners, which is the same "two rules about one building" fault
               `leftoverAtRunStart` exists to stop. */
            ...(() => {
              const end = deckGapEndForAxis(runAxis);
              if (end === undefined) return {};
              const flipped = runSign === -1 ? (end === "end" ? "start" : "end") : end;
              return { safetyGapEnd: flipped as "start" | "end" };
            })(),
            pitchIn12: roofPitchIn12,
            ...(cutThisPlane && cornerSplitsIn.length > 0
              ? {
                  forcedWidthsIn: planDeckRunWidths(
                    edgeLengthIn,
                    cornerSplitsIn,
                    floorRoofPanelMinimumWidthIn(false),
                    fieldPanelWidthIn,
                    depthIn,
                  ),
                }
              : {}),
          });
          if (plan.refusal !== null) {
            roofRefusal = plan.refusal;
            continue;
          }
          const runIndex = runs.length;
          runs.push({
            index: runIndex,
            kind: "roof",
            planeIndex,
            slopeBandIndex,
            facing: plane.facing,
            runIn: edgeLengthIn,
            spanIn,
            plan,
          });
          /* Where this band's own eave sits: `bandBaseFt` of ground up the
             slope from the plane's, and the matching rise above it. */
          const bandLowHeightFt = plane.lowHeightFt + (bandBaseFt * roofPitchIn12) / 12;
          const bandOriginX = originX + upX * bandBaseFt;
          const bandOriginY = originY + upY * bandBaseFt;
          /* The cut itself: how far the building reaches up this band's slope
             at every panel's two edges, in PLAN. A rectangle returns every
             panel full-span and square, so nothing moves on one. */
          const bandCuts = cutThisPlane
            ? clipRoofBandPanels(footprint, {
                runAxis,
                runOriginFt,
                runSign,
                eaveAcrossFt,
                upSign,
                bandBaseIn: bandBaseFt * IN_PER_FT,
                bandRunIn: bandRunFt * IN_PER_FT,
                panelWidthsIn: plan.instances.map((inst) => inst.widthIn),
              })
            : [];
          /* ⚠ **THE BRACING IS PLANNED FOR THE WHOLE RUN BEFORE ANY PANEL IS
             BUILT, and it has to be.** One figure crosses every seam, so which
             boards a panel carries is a fact about the run. Planned once here
             rather than per panel, which is also what keeps a 40-panel roof
             from laying the figure 40 times on every render. */
          const bracing = planRoofRunBracing({
            panelWidthsIn: plan.instances.map((inst) => inst.widthIn),
            panelMitred: plan.instances.map((_, i) => bandCuts[i]?.isMitred === true),
            spanIn,
            depthIn,
            optionsForWidthIn: (widthIn) => ({
              kind: "roof",
              widthIn,
              depthIn,
              lengthIn: spanIn,
              structuralGirtEnds: [],
              pitchIn12: roofPitchIn12,
              bearingSeatDepthIn: depthIn,
              /* ⚠ The bracing reads the panel's own clear band, which the
                 wedge moves — so it has to see the same bearing the real
                 panel does, or the figure is laid for a different solid. */
              tallEndBearing,
            }),
          });
          roofBracing.push({
            ...bracing,
            runIndex,
            facing: plane.facing,
            panelCount: plan.instances.length,
            boardCount: bracing.perPanel.reduce((n, p) => n + p.members.length, 0),
          });
          const roofGaps = deckGapStationMask(plan.instances);
          for (const [i, planned] of plan.instances.entries()) {
          /* ⚠⚠ **ONE NAME FORMULA FOR THE PANEL *AND* THE GAP STRIP ON THIS
             RUN, because they come out of ONE planned series.** `planRun`
             numbers R1, R2, R3 ... across a plane's panels and its gap slots
             alike, and that series RESTARTS on every plane and every slope
             band — so the plane's facing and the band index are what make a
             name unique, and anything named off `planned.name` without them
             is a name a second part already has.

             ⚠ **The gap branch below used the bare `planned.name` until
             2026-12-12, and it was wrong exactly as the panel branch's own
             comment predicted.** Measured on the two-storey Four-plex: its
             roof has two planes, so `R2`, `R5`, `R15` and `R18` each named
             TWO different strips of two different cut lengths (134 7/16in and
             125 1/8in). The panel branch has carried the suffix since bands
             were added; the gap branch, a hundred lines above it, was never
             given it. Hence one `const` read by both rather than two
             expressions that agree on a shed. */
          const nameFor = (base: string): string =>
            multiBand
              ? `${base} (${plane.facing} band ${slopeBandIndex + 1})`
              : multiPlane
                ? `${base} (${plane.facing})`
                : base;
          if (roofGaps.isGap(i)) {
            /* ⚠ One strip, never two: a hole in the deck is what splits a
               floor panel, and a ring refuses the deck roof outright — so a
               roof run never crosses one. Coverage is the roof's own
               expression, sloped, exactly as a panel's is. */
            const gapBandCut = bandCuts[i];
            const gapCoverageSqFt = gapBandCut
              ? roofBandCutPlanAreaSqFt(gapBandCut, planned.widthIn) * slopePerRunFt
              : (planned.widthIn / IN_PER_FT) * (bandRunFt * slopePerRunFt);
            roofCoverageSqFt += gapCoverageSqFt;
            safetyGaps.push({
              runIndex,
              kind: "roof",
              /* ⚠ The panel's own formula, not `planned.name` — see `nameFor`.
                 The ledger keys a strip by `Deck safety gap|<name>`, so a
                 collision here is two strips sharing ONE four-digit number on
                 the shop packet, which is what it was doing. */
              name: nameFor(planned.name),
              widthIn: planned.widthIn,
              atIn: planned.atIn,
              donorSide: planned.gapDonorSide ?? "before",
              sheets: [
                {
                  thicknessIn: safetyGapSheetThicknessIn(planned.widthIn),
                  depthIn,
                  cutLengthIn: spanIn,
                  /* ⚠ The SAME three expressions a roof panel's own placement
                     uses a few dozen lines down, `roofTopAboveRooflineIn`
                     included: the anchor is the strip's TOP at its low edge,
                     because member Y runs downward once the piece is tipped. */
                  world: {
                    anchorX: bandOriginX + ux * ((roofGableEndInsetIn + planned.atIn) / IN_PER_FT),
                    anchorZ: bandOriginY + uy * ((roofGableEndInsetIn + planned.atIn) / IN_PER_FT),
                    anchorYFt: bandLowHeightFt + roofTopAboveRooflineIn(depthIn, roofPitchIn12) / IN_PER_FT,
                    rotationRad,
                    tiltRad,
                  },
                },
              ],
              coverageSqFt: gapCoverageSqFt,
            });
            continue;
          }
          const bandCut = bandCuts[i];
          const braceMembers = bracing.perPanel[i]?.members ?? [];
          const braceGirtStationsIn = bracing.perPanel[i]?.girtStationsIn;
          /* ⚠ **PLAN inches become SLOPE inches here and nowhere else.** A
             panel is the hypotenuse over the ground it covers, so a chamfer that
             takes 12in of ground takes 12.65in off the panel at 4:12. Handing the
             plan figure straight to the panel builder would cut every mitred roof
             panel short, by more the steeper the roof. */
          const mitreIn = bandCut?.isMitred
            ? roofBandCutToMitre(bandCut, bandRunFt * IN_PER_FT, slopePerRunFt)
            : undefined;
          const options: FloorRoofPanelOptions = {
            kind: "roof",
            widthIn: planned.widthIn,
            depthIn,
            lengthIn: spanIn,
            ...(mitreIn ? { mitreIn } : {}),
            /* A roof panel never carries one: *"their weight should be on
               both the inner and outer wyth of the wall panel."* */
            structuralGirtEnds: [],
            /* ⚠ The pitch is what PLUMB-CUTS the tall end, and the wall depth
               is what gives it a LEVEL bearing via the wedge. */
            pitchIn12: roofPitchIn12,
            bearingSeatDepthIn: depthIn,
            tallEndBearing,
            /* ⚠ **THE GIRTS DODGE THE BRACING, and the bands have to be in
               `options` because `options` is what builds the members — one
               member set per GROUP, further down. Handing the braces to the
               builder any other way would give the 3D view a girt in one place
               and the shop sheet a girt in another.

               ⚠ They do NOT need to join the group key. A band is a pure
               function of this panel's brace pieces, and the pieces' geometry
               is already in the key as `braceSignature` — so two panels with
               equal keys cannot have unequal bands. Adding them would churn
               every braced panel's React key and `shop-fab-` DOM id for a
               distinction the key already draws. */
            /* ⚠ **THE ZIGZAG PUTS THE GIRTS WHERE ITS BAYS END**, so the
               stations travel with the boards and REPLACE the spacing rule
               for this panel. A girt off its bay boundary is a girt a
               diagonal runs into, so the two cannot be decided separately.
               Equal bays under his 5ft maximum — see `planRoofZigzag`. */
            ...(braceGirtStationsIn !== undefined ? { girtStationsIn: braceGirtStationsIn } : {}),
            /* ⚠ **THE DODGE IS NOT RUN WHEN THE ZIGZAG IS PLACING THE GIRTS**,
               because an odd traverse count already keeps every diagonal off
               every girt — there is nothing to dodge. It stays wired for any
               roof whose bracing comes from somewhere else, and for the
               before/after the tests measure. */
            ...(braceMembers.length > 0 && braceGirtStationsIn === undefined
              ? { avoidGirtZBandsIn: roofBraceGirtAvoidBandsIn(braceMembers) }
              : {}),
          };
          /* ⚠ **THE TRAPEZOID'S AREA, NOT THE RECTANGLE'S**, the line that stops
             the roof overclaiming exactly as the floor's own does. Measured on the
             16ft Octagon, the floor read 256 sq ft against the building's 212.1
             before its cut landed; a roof over a bounding box is the same 20.7%
             over, and that number reaches the price. */
          roofCoverageSqFt += bandCut
            ? roofBandCutPlanAreaSqFt(bandCut, planned.widthIn) * slopePerRunFt
            : (planned.widthIn / IN_PER_FT) * (bandRunFt * slopePerRunFt);
          /* The inset is where the row STARTS, so a panel's distance into the
             building is its distance along the plan plus that inset. */
          const alongFt = (roofGableEndInsetIn + planned.atIn) / IN_PER_FT;
          /* ⚠ Only an axis-aligned eave has a run coordinate that IS a
             position; a diagonal one would project. Same gate the band clip
             uses, and for the same reason. */
          if (eaveIsAxisAligned) {
            const atIn = runOriginFt * IN_PER_FT + runSign * planned.atIn;
            if (!roofGaps.suppressNear.has(i)) seamStationsIn[runAxis].push(atIn);
            if (!roofGaps.suppressFar.has(i)) seamStationsIn[runAxis].push(atIn + runSign * planned.widthIn);
          }
          push(
            {
              id: `roof-${planeIndex}-${slopeBandIndex}-${i}`,
              /* ⚠ `nameFor` — see its own note at the top of this loop. The
                 band has to be in the name once there is more than one, or
                 both bands start again at R1 on the same plane and a crew has
                 two different panels both called R1 (E). */
              name: nameFor(planned.name),
              kind: "roof",
              role: planned.role,
              runIndex,
              planeIndex,
              slopeBandIndex,
              facing: plane.facing,
              atIn: planned.atIn,
              widthIn: planned.widthIn,
              spanIn,
              groupKey: optionsKey(options, planned.role, bracing.perPanel[i]?.signature),
              world: {
                anchorX: bandOriginX + ux * alongFt,
                anchorZ: bandOriginY + uy * alongFt,
                /* ⚠ The anchor is the panel's TOP at its low edge, because
                   member Y runs downward once the panel is tipped, so it has
                   to clear the plane by the panel's PLUMB thickness for the
                   underside to land on it. `roofTopAboveRooflineIn` is that
                   number and the gable's lift reads the SAME function. */
                anchorYFt: bandLowHeightFt + roofTopAboveRooflineIn(depthIn, roofPitchIn12) / IN_PER_FT,
                rotationRad,
                tiltRad,
              },
            },
            options,
            planned.role,
            braceMembers,
          );
          }
        }
      }
    }
  }

  /**
   * ⚠ **GROUPED BY WHAT A SHOP WOULD CUT ONCE** — kind, thickness, depth and
   * cut length, each to the 1/8in grid the rest of this file reports on. Two
   * gaps on runs of different span are two parts; two gaps on the same run are
   * one part twice.
   */
  const gapGroupMap = new Map<string, DeckSafetyGapGroup>();
  for (const gap of safetyGaps) {
    for (const [sheetIndex, sheet] of gap.sheets.entries()) {
      const key = [
        "gap",
        gap.kind,
        sheet.thicknessIn.toFixed(3),
        sheet.depthIn.toFixed(3),
        sheet.cutLengthIn.toFixed(3),
      ].join("|");
      /* ⚠ **NO HYPHEN IN A NAME** — his standing rule — and the first strip
         keeps the gap's own name, so a note naming `F13` still names a part
         that exists. A courtyard's second strip is `F13B`. */
      const instance: DeckSafetyGapInstance = {
        name: sheetIndex === 0 ? gap.name : `${gap.name}B`,
        kind: gap.kind,
        runIndex: gap.runIndex,
        atIn: gap.atIn,
        world: sheet.world,
      };
      const existing = gapGroupMap.get(key);
      if (existing) {
        existing.instances.push(instance);
        continue;
      }
      gapGroupMap.set(key, {
        key,
        kind: gap.kind,
        thicknessIn: sheet.thicknessIn,
        depthIn: sheet.depthIn,
        cutLengthIn: sheet.cutLengthIn,
        plySpec: safetyGapPlySpecFor(sheet.thicknessIn),
        /* Built ONCE per unique strip, like a panel group's members. */
        members: buildDeckSafetyGapMembers(sheet.depthIn, sheet.cutLengthIn, sheet.thicknessIn),
        instances: [instance],
        noEngineeringNote: SAFETY_GAP_NO_ENGINEERING_NOTE,
      });
    }
  }
  const safetyGapGroups: DeckSafetyGapGroup[] = [...gapGroupMap.values()];

  const groups: DeckPanelTakeoffGroup[] = [...byKey.entries()].map(
    ([key, { options, role, runIndex, braceMembers, instances: groupInstances }]) => ({
      key,
      kind: options.kind,
      role,
      widthIn: options.widthIn,
      spanIn: options.lengthIn,
      cutLengthIn: floorRoofPanelCutLengthIn(options),
      runIndex,
      options,
      /* Built ONCE per unique panel, not once per copy — the whole point of
         grouping, and what keeps a 40-panel roof from building 40 member sets
         on every render. */
      members: buildFloorRoofPanelMembers(options),
      capMembers:
        options.kind === "roof" && options.pitchIn12 !== undefined
          ? buildRoofPanelCapMembers(options, "eave", options.pitchIn12)
          : [],
      braceMembers,
      girtDodge: floorRoofGirtDodgeSummary(options),
      capSectionIn:
        options.kind === "roof" && options.pitchIn12 !== undefined
          ? roofPanelCapOutlineSection(options, options.pitchIn12)
          : [],
      sectionIn: floorRoofPanelOutlineSection(options),
      instances: groupInstances,
    }),
  );

  return {
    runs,
    instances,
    groups,
    roofBracing,
    floorRefusal,
    floorHoleWarning:
      floorStraddleNames.length === 0
        ? null
        : `Floor ${floorStraddleNames.length === 1 ? "panel" : "panels"} ${floorStraddleNames.join(", ")} ` +
          `${floorStraddleNames.length === 1 ? "has" : "have"} a courtyard edge falling inside ${
            floorStraddleNames.length === 1 ? "its" : "their"
          } own width, so ` +
          `${floorStraddleNames.length === 1 ? "it is" : "they are"} built as one part bridging the open court rather than as the two ` +
          "parts the building really has. The run has to land a joint on every corner for a panel to be cut to it, and the " +
          "stretch between this court corner and the wall corner beside it is narrower than the minimum panel width, so one " +
          "of the two joints had to be given up.",
    roofRefusal,
    /* ⚠ **WHY A DECK IS EMPTY, told apart from HOW it failed.** A reader that
       prints "no roof panels" needs to know whether that is a refusal to
       investigate or a scope the user chose, and `roofRefusal === null` means
       both. Without this, switching the roof off would read on the Review Log
       exactly like a roof that silently failed to plan. */
    excludedByScope: { floor: !includeFloorPanels, roof: !includeRoofPanels },
    coverageSqFt: { floor: floorCoverageSqFt, roof: roofCoverageSqFt },
    openingGirts: openingGirtStations,
    openingGirtsRequested: wallSlotsByWallId !== undefined && primaryCornerIds !== undefined,
    safetyGaps,
    safetyGapNotes,
    safetyGapGroups,
    seamStationsIn: {
      x: dedupeStationsIn(seamStationsIn.x),
      y: dedupeStationsIn(seamStationsIn.y),
    },
  };
}
