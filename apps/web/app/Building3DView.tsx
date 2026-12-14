"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { birdsEyeCameraPosition } from "./birdsEyeCamera";
import { OrbitControls, TransformControls } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, DoubleSide, type Mesh } from "three";
import {
  applyZonesToSlot,
  computeFieldFramingLayout,
  computeFloorMembraneBandPolygons,
  computeInsetPerimeterRing,
  computeRoofBearingSegments,
  computeWallVerticalBandsForSlotWithMaxHeight,
  wallFabricationLengthIn,
  effectiveZonesForSlot,
  isSlotBoxBeamCovered,
  builtWallSpan,
  simpleRoofPlanes,
  defaultTransparentRoofFacing,
  panelSlotBoxes3D,
  wallAxis,
  type BoxBeamCoverage,
  type CornerId,
  type Footprint,
  type PanelSlot,
  type PanelSlotBox3D,
  type WallRunStop,
} from "@building-integrity/geometry";
import {
  allPanelInstances,
  exportGroupLabel,
  panelLabelParts,
  type PanelInstance,
} from "./panelInstances";
import { seriesLabelColor } from "./compassLabelColor";
import { midWallBeamsToGeometry, resolveMidWallBeamAssemblyHeightIn, type MidWallBeam } from "./midWallBeam";
import { resolveSpanningHeaderHeightIn, spanningHeadersToGeometry, wallBandGeometry, type SpanningHeader } from "./spanningHeader";
import { NAMED_PANEL_TYPE_COLORS } from "./panelColors";
import { resolveBracedStyle } from "./bracedStyle";
import { gableTileRoofTopLiftIn, gableWindowCapHeightsIn, gableWindowFit, type GableRowTopMode } from "./gableProfilePoints";
import { planRakedTrussPlateRuns, rakedTrussPlateMembersFor, type GableFacetRoofline } from "./rakedTrussPlatePlan";
import { computeCrossTiltTakeoff } from "./crossTiltTakeoff";
import { computeRingRoofTakeoff } from "./ringRoofTakeoff";
import { standardPanelMembersFor, withSeamStuds } from "./standardPanelMembers";
import { computeDeckPanelTakeoff } from "./deckPanelTakeoff";
import PanelLabel from "./PanelLabel";
import {
  BALE_FOUNDATION_TOP_DEPTH_DEFAULT_IN,
  BALE_FOUNDATION_BOTTOM_DEPTH_DEFAULT_IN,
  BALE_FOUNDATION_GAP_DEFAULT_IN,
  BALE_FOUNDATION_FIELD_SPACING_DEFAULT_IN,
  baleFoundationRingPlan,
  baleFoundationTopFaceZIn,
  buildDoubledStackPair,
  buildFloorBottomSkinMembers,
  buildFramingStackMembers,
  buildRoofCatcherBeamMembers,
  buildStructuralColumnMembers,
  GABLE_PANEL_MAX_HEIGHT_IN,
  GABLE_PANEL_MIN_HEIGHT_IN,
  ridgeBeamLayout,
  ridgeBeamUndersideFt,
  columnStorySegments,
  STEEL_MESH_THICKNESS_IN,
  SUBFLOOR_DEPTH_DEFAULT_IN,
  BOX_BEAM_SIZE_DEFAULT,
  bracingStyleToPatternMirror,
  buildBoxBeamMembers,
  buildBigHeaderBeamMembers,
  buildBigHeaderMembers,
  bigHeaderDefaultHeightIn,
  buildBracedPanelMembers,
  buildBuildingCollada,
  buildBuildingObj,
  buildColumnStyleMembers,
  buildGablePeakPanelMembers,
  buildCornerPanelMembers,
  cornerPanelPlanMitre,
  buildGablePanelMembers,
  NO_PANEL_PLAN_MITRE,
  type PanelPlanMitre,
  buildOpeningAssemblyMembers,
  buildSafetyGapMembers,
  safetyGapSheetThicknessIn,
  buildSquareBaleCornerPanelMembers,
  buildSquareBalePanelMembers,
  buildTrussPlateMembers,
  buildVerticalGapFillerMembers,
  computeBoxBeamAssemblyHeightIn,
  computeBoxBeamHeightDeltaIn,
  computeStandardGirtRowCount,
  computeDoorRoughOpeningHeightIn,
  computeSharedRooflineBearingHeightIn,
  doorRoughOpeningSelectedHeightIn,
  panelHeightInRange,
  sillDefaultHeightIn,
  sillHeaderHeightInRange,
  standardWindowHeightDefaultIn,
  toeUpHeightIn,
  wallAssemblyLayers,
  type BoxBeamSizeId,
  type BracingStyle,
  type JackStudConfig,
  HIDDEN_MEMBER_ROLES_NONE,
  type MemberRole,
  type PanelMember,
  type StudConfig,
  type WorldPlacedPanel,
  LEGACY_GIRT_STYLE,
  type GirtStyle,
  deckFieldWidthForStandardWidthIn,
  shiftMembersZIn,
} from "@building-integrity/panel-catalog";
import PanelMembersGroup, { HiddenMemberRolesProvider, StrawFillProvider } from "./PanelMembersGroup";
import { PANEL_TYPE_COLORS } from "./panelColors";
import { computeOpeningGeometry } from "./openingGeometry";
import { useBrowsing } from "./BrowseModeContext";
import ScalePropsGroup from "./ScalePropsGroup";
import SiteGroup from "./SiteGroup";
import DimensionHandlesGroup from "./DimensionHandlesGroup";
import type { DimensionHandle, DimensionHandleId } from "./dimensionHandles";
import { scalePropsPlanBounds, type PlanBoundsFt } from "./scaleProps";
import {
  SITE_SUN_DIRECTION,
  VOID_SUN_DIRECTION,
  deckGroupRotationX,
  SITE_MIN_EYE_ABOVE_GRASS_FT,
  cameraClampedAboveGround,
  lowestDrawnYFt,
  siteCasterBaseYFt,
  siteGroundYFt,
  siteSunShadow,
  type SitePlacedGroup,
} from "./site";

const CANVAS_WIDTH = 720;
const CANVAS_HEIGHT = 480;
const IN_PER_FT = 12;
const BLOB_COLOR = "#b5b0a8";
// Roof-bearing member (truss plate / box beam) isn't a NamedPanelType (no
// panel instance identity — see roofBearingRenderData), so it has no home
// in panelColors.ts's NAMED_PANEL_TYPE_COLORS; a plain neutral lumber tone.
const ROOF_BEARING_COLOR = "#c2a878";
const EMPTY_ID_SET: Set<string> = new Set();
/** Stable empty default, same reason as the tiles one below it: a fresh object
 *  literal in the parameter list changes identity on every render and would
 *  invalidate the gable memo each time. */
const EMPTY_GABLE_CROSS_RISE_BY_WALL_ID: Record<string, number> = {};
/** Same reason as the record above it: a fresh `{}` in a default argument is
  * a new identity every render, and would re-place every truss plate. */
const EMPTY_GABLE_ROOFLINE_BY_WALL_ID: Record<string, GableFacetRoofline> = {};
const EMPTY_GABLE_PLAN_MITRE_BY_TILE: Record<string, PanelPlanMitre> = {};
const EMPTY_WALL_PLAN_MITRE_BY_WALL_ID: Record<string, PanelPlanMitre> = {};
const EMPTY_SEAM_STUD_XS_BY_WALL_ID: Record<string, number[][]> = {};

const EMPTY_GABLE_TILES_BY_WALL_ID: Record<string, { widthIn: number; xStartIn: number; leftEdgeHeightIn: number; rightEdgeHeightIn: number }[]> =
  {};
const EMPTY_BOX_BEAM_COVERAGE_BY_WALL_ID: Record<string, BoxBeamCoverage> = {};
const EMPTY_MID_WALL_BEAMS_BY_WALL_ID: Record<string, MidWallBeam[]> = {};
// Stable empty defaults, same reason the beam one above exists: a fresh
// object literal in a default parameter is a new identity every render and
// would defeat every memo that lists it.
const EMPTY_SPANNING_HEADERS_BY_WALL_ID: Record<string, SpanningHeader[]> = {};
/** B34 stride 3b. Stable for the same reason as the two above: these records
 *  are in slot-box memo dependency arrays. */
const EMPTY_INTERIOR_BEARING_WALLS: InteriorBearingWallsByWallId = {};
const EMPTY_SPANNING_HEADER_NAMES: Map<string, string> = new Map();
// Standard click-vs-drag screen-space threshold (px) before the Orbit
// tool's click-and-swipe re-centering commits — a plain click stays a
// true no-op below this.
const ORBIT_RETARGET_DRAG_THRESHOLD_PX = 5;

interface Bounds {
  centerX: number;
  centerZ: number;
  maxDim: number;
  /** The plan bounding box itself, feet. U4's scale props stand off its SOUTH
   * and EAST edges — the two the bird's-eye camera opens facing — so they need
   * the edges, not just the centre. Kept on `Bounds` rather than recomputed so
   * the props and the camera cannot disagree about where the building is. */
  box: PlanBoundsFt;
}

function footprintBounds(footprint: Footprint): Bounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const c of footprint.corners) {
    minX = Math.min(minX, c.point.x);
    maxX = Math.max(maxX, c.point.x);
    minZ = Math.min(minZ, c.point.y);
    maxZ = Math.max(maxZ, c.point.y);
  }
  return {
    centerX: (minX + maxX) / 2,
    centerZ: (minZ + maxZ) / 2,
    maxDim: Math.max(maxX - minX, maxZ - minZ, 10),
    box: { minX, maxX, minZ, maxZ },
  };
}

/** Real, real-height door Rough Opening height — see
 * computeDoorRoughOpeningHeightIn's own doc comment. A window's RO height is
 * its own `PanelSlot.heightIn` instead (Tommy: "i want each window
 * individually adjustable"), falling back to `standardWindowHeightDefaultIn`
 * when uncustomized — both openings' headers fill the real remaining space
 * up to the wall's own top plate, via `computeHeaderHeightIn`. */
const DOOR_RO_HEIGHT_IN = computeDoorRoughOpeningHeightIn(doorRoughOpeningSelectedHeightIn.value, toeUpHeightIn.value);

// Each window carries its own sill/RO height (Tommy: "manipulate sill and
// header height with the drag tool" / "i want each window individually
// adjustable") — falls back to the project default when this particular
// slot hasn't been customized. A door's RO always starts at the floor
// (sillHeightIn 0) and uses the fixed real door RO height, not a window's
// slot.heightIn field.
function resolveSillHeightIn(slot: PanelSlot, isDoor: boolean): number {
  return isDoor ? 0 : (slot.sillHeightIn ?? sillDefaultHeightIn.value);
}
function resolveJackStudSpanIn(slot: PanelSlot, isDoor: boolean): number {
  return isDoor ? DOOR_RO_HEIGHT_IN : (slot.heightIn ?? standardWindowHeightDefaultIn.value);
}

/** Real member geometry for every panel type, including window/door
 * openings (Tommy: "why arent the RO's, headers, and sills spawning into
 * the 3d drawing... fill them in") — a whole opening (header + both jack
 * studs + sill(s) for windows) via buildOpeningAssemblyMembers, correctly
 * Z-positioned within the slot's own box. Safety/Gap (including one
 * combined with a corner brace — its bracing itself still isn't modeled in
 * 3D, only its own plywood sheet) is just a single 3/4in plywood sheet now,
 * not an altered Standard Panel. Under Square Bale Panels (Tommy's
 * panelization type), a "standard"-typed slot is actually a Square Bale
 * Panel (blocking-girt construction), not a loose-pack Standard Panel. */
function membersForSlot(
  slot: PanelSlot,
  thicknessIn: number,
  heightIn: number,
  includeNailer: boolean,
  girtStyle: GirtStyle,
  isSquareBalePanelization: boolean,
  squareBaleStudConfig: StudConfig,
  bracingStyle: BracingStyle,
  nailerOffsetIn: number,
  jackStudConfig: JackStudConfig,
  standardWidthIn: number,
  // A Mid-Wall Bond Beam can split a "braced" slot into its own separate
  // bands, each sized to `heightIn` above — a band too short to even
  // warrant a Standard Panel's own girt (computeStandardGirtRowCount === 0)
  // is also too short to properly anchor a diagonal brace's own required
  // middle girt row (computeBracedGirtRowCount floors at 3, never scaling
  // down), so it degrades to a plain "standard" instance instead — see
  // panelInstances.ts's own doc comment on this same degrade. A still-tall
  // band next to a beam keeps its real bracing unaffected.
  isMidWallBandAffected: boolean,
  /**
   * ⚠ **This slot's own 22½° plan mitre, when it is the panel sitting on a
   * building corner.** Zero everywhere else, and on every right angle.
   *
   * Only the CORNER cases read it: a standard panel in the middle of a wall
   * has nothing at either end but the next panel along.
   */
  planMitreIn: PanelPlanMitre = NO_PANEL_PLAN_MITRE,
  /**
   * ⚠ **The deck seams inside this slot, in its own x.** A standard panel
   * takes them through `standardPanelMembersFor`; a braced one has to be told,
   * because its builder knows nothing about them and it has no centre nailer
   * to begin with. Absent — every other slot type, and the second story —
   * leaves the panel byte-identical to the one this view drew before
   * 2026-12-03. See `planSeamStuds`.
   */
  seamStudXsIn?: readonly number[],
): PanelMember[] | null {
  switch (slot.type) {
    case "standard":
      return isSquareBalePanelization
        ? /* ⚠ A Square Bale panel is a whole-bale build at a fixed width and
             takes no seam studs: its own two studs are the bale's, and there
             is no straw bay to let a board into. Left alone deliberately. */
          buildSquareBalePanelMembers(slot.widthIn, thicknessIn, heightIn, includeNailer, squareBaleStudConfig, nailerOffsetIn)
        : standardPanelMembersFor({ ...slot, seamStudXsIn }, slot.widthIn, thicknessIn, heightIn, includeNailer, girtStyle);
    case "braced": {
      if (isMidWallBandAffected && computeStandardGirtRowCount(heightIn) === 0) {
        return standardPanelMembersFor({ ...slot, seamStudXsIn }, slot.widthIn, thicknessIn, heightIn, includeNailer, girtStyle);
      }
      const defaultStyle = bracingStyleToPatternMirror(bracingStyle);
      const style = resolveBracedStyle(slot, defaultStyle.pattern, defaultStyle.mirrored);
      return withSeamStuds(
        buildBracedPanelMembers(slot.widthIn, thicknessIn, heightIn, includeNailer, style.pattern, style.mirrored, false, girtStyle),
        seamStudXsIn,
        slot.widthIn,
        thicknessIn,
        heightIn,
      );
    }
    case "column":
      /* ⚠ `slot.widthIn`, for the same reason the corner case below spells
         out at length — and this is the half of that fix that was missed.
         `buildColumnPanelMembers` is hard-wired to COLUMN_TOTAL_WIDTH_IN on
         the stated grounds that *"nothing in the app ever asks for another
         one"*, which is true of the tiler (cycling a panel to Column
         re-tiles around exactly that reservation) and NOT true of a stored
         file or a hand-dragged width under the tile-once model. When it is
         not true, 25.5in of framing renders inside a wider box and the
         remainder is simply open — Tommy, 2026-11-01: *"extra spaces left
         open from column panels being a fixed width trying to fill a bigger
         slot."* A slot is what the wall reserved; the panel has to fill it
         or the wall has a hole in it.

         ⚠ Bearing is NOT widened with it. `buildColumnStyleMembers`' own doc
         comment records that a wider column's built-up capacity has never
         been confirmed, and the conservative nominal figure stands. This
         changes what is DRAWN to match what was reserved; it claims nothing
         about what the wider panel carries. */
      return buildColumnStyleMembers(slot.widthIn, thicknessIn, heightIn, includeNailer, girtStyle);
    case "big-header":
      return buildBigHeaderMembers(
        slot.widthIn,
        thicknessIn,
        slot.heightIn ?? bigHeaderDefaultHeightIn.value,
        slot.includeSillOnBigHeader ?? false,
        jackStudConfig,
      );
    case "corner":
    case "safety-oct-corner":
      // Square Bale Panels' corner is a wider, asymmetric-stud construction
      // (Tommy: "standard size at 39in") matching the 39in slot the tiling
      // system already reserves for it under this panelization type (see
      // cornerWidthInForTiling in page.tsx) — the plain fixed-25.5in
      // Column/Corner unit only applies to every other panelization type.
      //
      // ⚠ `slot.widthIn`, not the nominal 25.5in. A corner slot is NOT a fixed
      // unit: merge and clamp size it down, and corner absorb widens a pair to
      // share a wall in the 51in-75.5in band (so a 72in wall is two 36in corner
      // panels, and every octagon 10.5ft-15ft across is built of them). With
      // the nominal hard-coded here, such a wall rendered 25.5in of framing in
      // a 36in box — visibly short by up to 21in in Framed 3D and in the OBJ
      // export, since `toWorldPlacedPanel` places these members as-is and
      // performs no width fit. Square Bale's corner stays fixed: its 39in
      // whole-bale body genuinely cannot be built another width, which is why
      // the tiler never widens it (see `cornerMayWidenForTiling`).
      return isSquareBalePanelization
        ? buildSquareBaleCornerPanelMembers(thicknessIn, heightIn, includeNailer, nailerOffsetIn)
        : buildCornerPanelMembers(
            thicknessIn,
            heightIn,
            includeNailer,
            slot.widthIn,
            undefined,
            planMitreIn,
          );
    case "safety-gap":
      /* ⚠ THE SHEET IS AS THICK AS THE SLOT IS WIDE — `safetyGapSheetThicknessIn`,
         not the builder's 3/4in default. Tommy made the wall rule two-tier on
         2026-10-01 (3/4in 5-ply CDX over 144in of run, 1/2in 3-ply CDX at or
         under it) and `page.tsx`'s own note then claimed every instance was
         built that way "at the two places that build members". It was fixed in
         the two places inside `page.tsx` and in NEITHER of the two here, so this
         renderer drew a 3/4in sheet inside a 1/2in slot — a 1/4in overflow into
         the neighbouring panel, on 16 gaps across 2 of the 9 Home tiles (all 8
         of the 16ft Octagon's, 8 of the Octagon Courtyard's 16). Measured
         2026-12-04 off his ruling that all three gap kinds share one plywood
         list. ⚠ The GABLE tile's gap further down is a different rule and is
         correct at a flat 3/4in — see `GABLE_SAFETY_GAP_WIDTH_IN`. */
      return buildSafetyGapMembers(thicknessIn, heightIn, safetyGapSheetThicknessIn(slot.widthIn));
    case "window":
    case "door": {
      const isDoor = slot.type === "door";
      const g = computeOpeningGeometry(
        isDoor,
        slot.widthIn,
        heightIn,
        resolveSillHeightIn(slot, isDoor),
        resolveJackStudSpanIn(slot, isDoor),
        jackStudConfig,
        standardWidthIn,
      );
      return buildOpeningAssemblyMembers(
        slot.widthIn,
        thicknessIn,
        isDoor ? "door" : "window",
        jackStudConfig,
        g.sillHeightIn,
        g.jackStudSpanIn,
        g.headerHeightIn,
        g.sillHeightIn,
        g.sillWidthsIn,
        includeNailer,
      );
    }
    default:
      return null;
  }
}

/** Keys every instance by the single rendered slot it came from — a
 * window/door slot produces multiple instances (1 header + however many
 * sills share its run) sharing one `wallId`+`slotIndexInWall` (see
 * `panelInstances.ts`'s own doc comment), everything else exactly 1. */
/** A slot box, post-processed for a Mid-Wall Bond Beam split — `yOffsetFt`
 * is this box's own offset in FEET from its story's own floor, ADDED to
 * the story `<group>`'s flat Y position, since a beam-affected wall's own
 * above-band box no longer starts at that story's own floor the way every
 * other box still does. `isTopmostBand` marks whichever band (the last
 * one, bottom-to-top — see computeWallVerticalBandsForSlotWithMaxHeight) actually
 * reaches the story's own ceiling; a roofline Box Beam's own per-slot
 * height reduction (see secondStorySlotBoxes below) only ever applies
 * there, since that shortening always comes from the very top of the row
 * regardless of how many bond beams also split it lower down. */
/**
 * ⚠ **How tall each roof-bearing INTERIOR wall is built, and where it breaks —
 * B34 stride 3b, 2026-11-18.** Exactly page.tsx's `roofBearingModel.byWallId`,
 * narrowed to the two fields this view needs.
 */
export type InteriorBearingWallsByWallId = Record<
  string,
  { panelTopIn: number; courseMaxHeightIn: number; aboveStoryIn: number }
>;

/** The same record in FEET, which is what `panelSlotBoxes3D` speaks. */
function interiorBearingHeightFt(byWallId: InteriorBearingWallsByWallId): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [wallId, build] of Object.entries(byWallId)) out[wallId] = build.panelTopIn / IN_PER_FT;
  return out;
}

interface SplitPanelSlotBox3D extends PanelSlotBox3D {
  yOffsetFt: number;
  midWallBandIndex?: number;
  isTopmostBand: boolean;
  /** Which of this slot's own independently-typed vertical zones (see
   * PanelSlotZone) this box renders — undefined for an unsplit slot (a
   * single real band). Real (0 = bottom-most) for any split slot, beam-
   * driven or height-driven alike (Stride 2), index-matched to
   * `midWallBandIndex`. */
  zoneIndex?: number;
}

/** Splits every box on a beam-covered OR max-height-split slot into its
 * own real per-band boxes — different slots of the SAME wall can see
 * different band counts now (each beam has its own horizontal coverage
 * range, and a beam-free slot can independently auto-split by
 * `maxPanelHeightIn`), so bands are computed per slot, not once for the
 * whole wall. Stride 2: a beam-covered slot and a beam-free split slot go
 * through the SAME zone-aware banding — every band gets its own real,
 * independently-typed PanelSlotZone (falling back to
 * `effectiveZonesForSlot`'s "standard" padding until something reconciles
 * real zone data into `slot.zones`), instead of a beam-affected slot
 * sharing one type across every band. Each split band gets a synthetic
 * per-band `slot` (via applyZonesToSlot) so `membersForSlot`'s own type
 * dispatch (which only ever reads a slot's top-level fields) builds the
 * right member geometry for that zone. A slot with only 1 real band (no
 * beam, short enough to fit under `maxPanelHeightIn`) stays a single,
 * unsplit box — same "unaffected = unchanged" contract Stage 1 had. */
function splitForMidWallBeam(
  boxes: PanelSlotBox3D[],
  beamsByWallId: Record<string, MidWallBeam[]>,
  storyHeightIn: number,
  maxPanelHeightIn: number,
  /** Smearforn Stage 2b. A spanning header splits a column exactly as a beam
   * does, so it belongs in the SAME band computation — otherwise 3D would
   * draw a full-height panel through a header the elevation and the named
   * instance list have both already made room for. */
  headersByWallId: Record<string, SpanningHeader[]> = {},
  /**
   * ⚠ **B34 stride 3b — the dividing walls that carry the roof, which are
   * TALLER than this story and band by his own rule rather than the
   * project's.** Keyed by wall id. A wall with no entry (every outline wall,
   * which can never be one) uses `storyHeightIn` and `maxPanelHeightIn`
   * exactly as before.
   *
   * ⚠ It has to override BOTH, and the second is the one easily missed:
   * `courseMaxHeightIn` is `Infinity` under a 16ft peak, so such a wall is
   * deliberately exempt from the max-height setting. Passing only the height
   * would break a 14ft wall into 10ft + 4ft here while `allPanelInstances`
   * named one panel — the model drawn with a joint the cut list has not got.
   */
  interiorBearingWalls: InteriorBearingWallsByWallId = {},
): SplitPanelSlotBox3D[] {
  const result: SplitPanelSlotBox3D[] = [];
  const wallIds = new Set([...Object.keys(beamsByWallId), ...Object.keys(headersByWallId)]);
  const geomByWallId = new Map(
    [...wallIds].map((wallId) => [
      wallId,
      wallBandGeometry(midWallBeamsToGeometry(beamsByWallId[wallId] ?? []), spanningHeadersToGeometry(headersByWallId[wallId] ?? [])),
    ]),
  );
  for (const box of boxes) {
    const geom = geomByWallId.get(box.wallId) ?? [];
    const bearing = interiorBearingWalls[box.wallId];
    const wallHeightIn = bearing?.panelTopIn ?? storyHeightIn;
    const wallMaxHeightIn = bearing?.courseMaxHeightIn ?? maxPanelHeightIn;
    const bands = computeWallVerticalBandsForSlotWithMaxHeight(box.slotIndex, wallHeightIn, geom, wallMaxHeightIn, panelHeightInRange.minIn);
    const isGenuinelyUnaffected = bands.length === 1 && bands[0]!.bottomIn === 0 && bands[0]!.topIn === wallHeightIn;
    if (isGenuinelyUnaffected) {
      result.push({ ...box, yOffsetFt: 0, isTopmostBand: true });
      continue;
    }
    // bands.length === 0 (a beam consumes this slot's ENTIRE story
    // height): pushes nothing — no real box exists there, not a phantom
    // full-height one. 1 partial band or 2+ real bands: each gets its own
    // real per-band box/zone below.
    const zones = effectiveZonesForSlot(box.slot, bands.length);
    bands.forEach((band, i) => {
      result.push({
        ...box,
        slot: applyZonesToSlot(box.slot, [zones[i]!]),
        yOffsetFt: band.bottomIn / IN_PER_FT,
        heightFt: (band.topIn - band.bottomIn) / IN_PER_FT,
        midWallBandIndex: band.bandIndex,
        zoneIndex: i,
        isTopmostBand: i === bands.length - 1,
      });
    });
  }
  return result;
}

function groupInstancesBySlot(instances: PanelInstance[]): Map<string, PanelInstance[]> {
  const map = new Map<string, PanelInstance[]>();
  for (const inst of instances) {
    const key = `${inst.wallId}-${inst.slotIndexInWall}`;
    const existing = map.get(key);
    if (existing) existing.push(inst);
    else map.set(key, [inst]);
  }
  return map;
}

/** A Mid-Wall Bond Beam-affected slot shares one wallId+slotIndex key
 * across its stacked-band instances (same convention a window's own
 * header+sill already use) — this narrows the lookup to just the one
 * band this particular box belongs to, so its label isn't a merge of
 * every band's names. A box with no band (unaffected wall) returns every
 * instance for that key unfiltered, exactly today's behavior. */
function instancesForBox(instancesBySlot: Map<string, PanelInstance[]>, box: SplitPanelSlotBox3D): PanelInstance[] {
  const all = instancesBySlot.get(`${box.wallId}-${box.slotIndex}`) ?? [];
  if (box.midWallBandIndex === undefined) return all;
  return all.filter((i) => i.midWallBandIndex === box.midWallBandIndex);
}

const LABEL_MIN_WIDTH_FT = 0.5;
// Tommy: "double the size of the box view labeling".
const LABEL_SIZE_MULTIPLIER = 2;

/** Each simplified box's own panel-name label, on 3 of its faces (Tommy:
 * "the specific panel label... on the top, largest exterior face... as if
 * looking at it from the exterior" plus, later, "add the label on the top
 * and right side of each panel") — same double-outline white-fill look as
 * the 2D plan view's panel labels, via the shared `PanelLabel`. A slot's
 * box origin is always its EXTERIOR face at local Z=0 (see
 * `panelSlotBoxes3D`'s own doc comment: "Z=depth from the exterior face at
 * the anchor"), so:
 * - Front: sits just outside that face (Z slightly negative), rotated
 *   180deg around Y — a rigid turn-around, not a mirror — so it reads
 *   correctly for a viewer standing outside the building looking at the
 *   wall's exterior face.
 * - Top: sits just above the box's top edge, rotated -90deg around X to
 *   face straight up, for a viewer looking straight down.
 * - Right: sits just past the box's +X edge (its right side as drawn,
 *   i.e. "right" per the wall's own local frame), rotated 90deg around Y
 *   to face outward, for a viewer standing to that side looking back.
 * Skipped entirely for anything too narrow to hold legible text on its
 * front face (e.g. a 0.75in Safety/Gap sheet). */
function WallPanelLabel({
  text,
  subText,
  color,
  widthFt,
  heightFt,
  depthFt,
  faces = ["front", "top", "right"],
}: {
  text: string | undefined;
  /**
   * ⚠ **The location, drawn smaller just under the number — 2026-12-12.**
   *
   * > *"I think having the 0043 is a must on all sheets so the subscript,
   * > double name I think is a good way to describe these panels."*
   *
   * UNDER rather than beside it, which is the one place this differs from the
   * SVG and Konva labels. `PanelLabel` is centre-anchored and drei measures
   * its own text, so there is no x to put a second token at without measuring
   * the first; stacking needs no measurement at all. Omitted or `""` draws the
   * number alone.
   */
  subText?: string;
  /** The glyph colour, his compass coding. Omitted keeps the original
   *  white-fill lettering — see `PanelLabel`. */
  color?: string;
  widthFt: number;
  heightFt: number;
  depthFt: number;
  /** Which faces to label (Tommy: carry the box-view labeling into 3D
   * Framed mode, but "only to the top plate area") — defaults to all 3 so
   * every existing box-mode call site is unaffected. */
  faces?: ("front" | "top" | "right")[];
}) {
  if (!text || widthFt < LABEL_MIN_WIDTH_FT) return null;
  const sub = subText !== undefined && subText !== "" ? subText : undefined;
  /* ⚠ 0.78 of the number, the same ratio the SVG and Konva labels use, so one
     panel does not read as two different conventions in two views. */
  const subScale = 0.78;
  const frontFontSize = Math.max(0.12, Math.min(0.35, heightFt * 0.15, widthFt * 0.3)) * LABEL_SIZE_MULTIPLIER;
  const topFontSize = Math.max(0.1, Math.min(0.3, widthFt * 0.25, depthFt * 0.6)) * LABEL_SIZE_MULTIPLIER;
  const rightFontSize = Math.max(0.1, Math.min(0.3, heightFt * 0.12, depthFt * 0.6)) * LABEL_SIZE_MULTIPLIER;
  return (
    <>
      {faces.includes("front") && (
        <>
          <PanelLabel
            text={text}
            position={[widthFt / 2, heightFt - frontFontSize * 1.3, -0.02]}
            rotation={[0, Math.PI, 0]}
            fontSize={frontFontSize}
            color={color}
          />
          {sub && (
            <PanelLabel
              text={sub}
              position={[widthFt / 2, heightFt - frontFontSize * 1.3 - frontFontSize * 1.0, -0.02]}
              rotation={[0, Math.PI, 0]}
              fontSize={frontFontSize * subScale}
              color={color}
            />
          )}
        </>
      )}
      {faces.includes("top") && (
        <>
          {/* ⚠ The number stays CENTRED across the panel's depth when it is
              alone, and only slides back to make room when there is a
              subscript to put below it — a 15 1/2in-deep top face read from
              straight above has no spare room to lose. */}
          <PanelLabel
            text={text}
            position={[widthFt / 2, heightFt + 0.02, depthFt / 2 - (sub ? topFontSize * 0.55 : 0)]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={topFontSize}
            color={color}
          />
          {sub && (
            <PanelLabel
              text={sub}
              position={[widthFt / 2, heightFt + 0.02, depthFt / 2 + topFontSize * 0.5]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={topFontSize * subScale}
              color={color}
            />
          )}
        </>
      )}
      {/* ⚠ **No subscript on the right face, and that is deliberate.** It is
          the panel seen edge-on across 15 1/2in of depth, which is why its
          font size is already the smallest of the three; a second token there
          would be two unreadable lines instead of one readable one. The number
          is the identity, so the number is what this face keeps. */}
      {faces.includes("right") && (
        <PanelLabel
          text={text}
          position={[widthFt + 0.02, heightFt / 2, depthFt / 2]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={rightFontSize}
          color={color}
        />
      )}
    </>
  );
}

/**
 * ⚠⚠ **A PANEL'S LABEL IN 3D, FROM ITS INSTANCES — 2026-12-12.**
 *
 * `WallPanelLabel` is a presentational leaf: it takes two strings and a
 * colour. This is the one place that turns a group of `PanelInstance`s into
 * those three, so the framed view and the simplified boxes cannot come to
 * disagree about which token is dominant or which colour belongs to a wall.
 *
 * ⚠ A component rather than an inline expression in the JSX, so the
 * derivation is not a closure written into a prop — this file's own history
 * (see `AGENTS.md` on `roofFormFromProfile`) is that a value escaping into an
 * unnamed function in render is how the React Compiler stops being able to see
 * through it.
 */
function NumberedPanelLabel({
  instances,
  panelNumberByName,
  widthFt,
  heightFt,
  depthFt,
  faces,
}: {
  instances: PanelInstance[];
  panelNumberByName?: ReadonlyMap<string, string>;
  widthFt: number;
  heightFt: number;
  depthFt: number;
  faces?: ("front" | "top" | "right")[];
}) {
  const parts = panelLabelParts(instances, panelNumberByName);
  return (
    <WallPanelLabel
      text={parts.primary}
      subText={parts.secondary}
      color={seriesLabelColor(parts.series).background}
      widthFt={widthFt}
      heightFt={heightFt}
      depthFt={depthFt}
      faces={faces}
    />
  );
}

interface WrapSkin {
  color: string;
  coverageKind: "wall-and-roof-interior-surface" | "opening-sill-perimeter";
  side: "interior" | "exterior";
}

/** Which checked products get a 3D Wraps skin (Tommy: "most things dont
 * need an elaborate model, just a skin of color... on the face surface
 * area") — only products with both a `skinColor` AND a coverage rule this
 * view knows how to draw (a whole-surface color, or a sill strip);
 * Tescon Vana (seam-tape-for) is quantity-only, no 3D geometry yet — see
 * the module doc comment on renderSimplifiedSlot. */
function checkedWrapSkins(checkedIds: Set<string>, side: "interior" | "exterior"): WrapSkin[] {
  const skins: WrapSkin[] = [];
  for (const l of wallAssemblyLayers) {
    if (!checkedIds.has(l.id) || !l.skinColor) continue;
    if (l.coverageRule?.kind === "wall-and-roof-interior-surface" || l.coverageRule?.kind === "opening-sill-perimeter") {
      skins.push({ color: l.skinColor, coverageKind: l.coverageRule.kind, side });
    }
  }
  return skins;
}

const SKIN_THICKNESS_FT = 0.02;
// Stacks 2+ skins checked on the same face slightly apart so they don't
// z-fight (Tommy: "just a skin of color... on the face surface area" —
// illustrative layering, not real material thickness).
const SKIN_STACK_STEP_FT = 0.03;

/** One flush-face colored overlay per full-surface skin checked on a side
 * — interior skins stack outward from the interior face (Z=depthFt),
 * exterior skins stack outward from the exterior face (Z=0), per the
 * panel-space convention `panelSlotBoxes3D` already establishes. */
function renderWallSkins(widthFt: number, heightFt: number, depthFt: number, skins: WrapSkin[]) {
  const wallSkins = skins.filter((s) => s.coverageKind === "wall-and-roof-interior-surface");
  return wallSkins.map((skin, i) => {
    const z = skin.side === "interior" ? depthFt + SKIN_STACK_STEP_FT * i : -SKIN_STACK_STEP_FT * i;
    return (
      <mesh key={`${skin.side}-${skin.color}-${i}`} position={[widthFt / 2, heightFt / 2, z]}>
        <boxGeometry args={[widthFt, heightFt, SKIN_THICKNESS_FT]} />
        <meshStandardMaterial color={skin.color} transparent opacity={0.5} side={2} />
      </mesh>
    );
  });
}

/** Same idea as renderWallSkins, but only for a sill's own (narrower)
 * box — Exto Seal (Tommy: "Exto Seal is for window and door sills"). Only
 * ever called for a WINDOW sill box — doors have no sill box in this
 * model at all (floor-level RO), so a door's Exto Seal contribution is
 * quantity-only, not drawn. */
function renderSillSkins(sillWidthFt: number, sillHeightFt: number, depthFt: number, skins: WrapSkin[]) {
  const sillSkins = skins.filter((s) => s.coverageKind === "opening-sill-perimeter");
  return sillSkins.map((skin, i) => {
    const z = skin.side === "interior" ? depthFt + SKIN_STACK_STEP_FT * i : -SKIN_STACK_STEP_FT * i;
    return (
      <mesh key={`${skin.side}-${skin.color}-${i}`} position={[sillWidthFt / 2, sillHeightFt / 2, z]}>
        <boxGeometry args={[sillWidthFt, sillHeightFt, SKIN_THICKNESS_FT]} />
        <meshStandardMaterial color={skin.color} transparent opacity={0.7} side={2} />
      </mesh>
    );
  });
}

/** One simplified-mode slot (Tommy: "for panels to appear as their
 * respective color and just appear as the primary 3D shapes that they
 * are"), now split into a real header box + sill box(es) for a window/door
 * instead of one undivided placeholder (Tommy: "i want headers and sills
 * in the 3d box view to appear as separate panels") — reuses the exact
 * same `computeOpeningGeometry` the full member view builds from, so the
 * two can never drift apart on where the header/sill actually sit. Each
 * box gets its own `PanelLabel` from `instances` (that slot's own ordered
 * `PanelInstance[]` — header first, then each sill, matching
 * `panelInstances.ts`'s own push order).
 *
 * `showWraps`/`wrapSkins` (Tommy: "3d model selected after box mode and is
 * everything box mode is with a few changes: panels not labeled, and the
 * 3D models of the wraps appear") — `showWraps` suppresses every label;
 * `wrapSkins` adds a thin colored overlay per checked product with a
 * drawable coverage rule. Window/door openings themselves don't get a
 * whole-surface skin (the opening is the actual hole in the wall, not
 * wall surface) — only the header box does, since it's still real wall
 * material above the RO. */
function renderSimplifiedSlot(
  box: PanelSlotBox3D,
  heightIn: number,
  jackStudConfig: JackStudConfig,
  standardWidthIn: number,
  instances: PanelInstance[],
  showWraps: boolean,
  wrapSkins: WrapSkin[],
  /**
   * ⚠ **The panel numbers, so the SIMPLIFIED boxes label the same way the
   * framed view does — 2026-12-12.** Without it these three labels were the
   * only panel labels left in the app showing a location where the rest of it
   * shows a number, which is exactly the inconsistency his homogenisation ask
   * is about. Optional: omitted, every label falls back to the location, which
   * is what all three did before this date.
   */
  panelNumberByName?: ReadonlyMap<string, string>,
) {
  const slot = box.slot;
  if (slot.type === "window" || slot.type === "door") {
    const isDoor = slot.type === "door";
    const g = computeOpeningGeometry(
      isDoor,
      slot.widthIn,
      heightIn,
      resolveSillHeightIn(slot, isDoor),
      resolveJackStudSpanIn(slot, isDoor),
      jackStudConfig,
      standardWidthIn,
    );
    const headerHeightFt = g.headerHeightIn / IN_PER_FT;
    const headerYFt = g.roTopZIn / IN_PER_FT;
    const headerInstance = instances.find((i) => i.panelType === "header");
    const headerParts = headerInstance ? panelLabelParts([headerInstance], panelNumberByName) : undefined;
    const sillInstances = instances.filter((i) => i.panelType === "sill");
    const sillParts = sillInstances.map((inst) => panelLabelParts([inst], panelNumberByName));
    let sillCursorFt = g.jackThicknessIn / IN_PER_FT;
    return (
      <>
        <mesh position={[box.widthFt / 2, headerYFt + headerHeightFt / 2, box.depthFt / 2]}>
          <boxGeometry args={[box.widthFt, headerHeightFt, box.depthFt]} />
          <meshStandardMaterial color={NAMED_PANEL_TYPE_COLORS.header} transparent opacity={0.6} />
        </mesh>
        <group position={[0, headerYFt, 0]}>
          <WallPanelLabel
            text={showWraps ? undefined : headerParts?.primary}
            subText={headerParts?.secondary}
            color={headerParts ? seriesLabelColor(headerParts.series).background : undefined}
            widthFt={box.widthFt}
            heightFt={headerHeightFt}
            depthFt={box.depthFt}
          />
          {showWraps && renderWallSkins(box.widthFt, headerHeightFt, box.depthFt, wrapSkins)}
        </group>
        {!isDoor &&
          g.sillWidthsIn.map((sillWidthIn, i) => {
            const sillWidthFt = sillWidthIn / IN_PER_FT;
            const xFt = sillCursorFt;
            sillCursorFt += sillWidthFt;
            const sillHeightFt = g.sillHeightIn / IN_PER_FT;
            return (
              <group key={i} position={[xFt, 0, 0]}>
                <mesh position={[sillWidthFt / 2, sillHeightFt / 2, box.depthFt / 2]}>
                  <boxGeometry args={[sillWidthFt, sillHeightFt, box.depthFt]} />
                  <meshStandardMaterial color={NAMED_PANEL_TYPE_COLORS.sill} transparent opacity={0.6} />
                </mesh>
                <WallPanelLabel
                  text={showWraps ? undefined : sillParts[i]?.primary}
                  subText={sillParts[i]?.secondary}
                  color={sillParts[i] ? seriesLabelColor(sillParts[i]!.series).background : undefined}
                  widthFt={sillWidthFt}
                  heightFt={sillHeightFt}
                  depthFt={box.depthFt}
                />
                {showWraps && renderSillSkins(sillWidthFt, sillHeightFt, box.depthFt, wrapSkins)}
              </group>
            );
          })}
      </>
    );
  }
  const slotParts = instances[0] ? panelLabelParts([instances[0]], panelNumberByName) : undefined;
  return (
    <>
      <mesh position={[box.widthFt / 2, box.heightFt / 2, box.depthFt / 2]}>
        <boxGeometry args={[box.widthFt, box.heightFt, box.depthFt]} />
        <meshStandardMaterial color={PANEL_TYPE_COLORS[slot.type]} transparent opacity={0.6} />
      </mesh>
      <WallPanelLabel
        text={showWraps ? undefined : slotParts?.primary}
        subText={slotParts?.secondary}
        color={slotParts ? seriesLabelColor(slotParts.series).background : undefined}
        widthFt={box.widthFt}
        heightFt={box.heightFt}
        depthFt={box.depthFt}
      />
      {showWraps && renderWallSkins(box.widthFt, box.heightFt, box.depthFt, wrapSkins)}
    </>
  );
}

/**
 * A floor or roof panel drawn as its own SILHOUETTE for the box, membrane
 * and shipping views — the section swept across the panel's width.
 *
 * ⚠ It replaced a `boxGeometry`, and had to. A roof panel stopped being a
 * box once its ends became plumb cuts, its tall end grew a bearing wedge and
 * its eave gained a seat; a box of the same extents keeps exactly the corners
 * those cuts removed. Tommy, 2026-10-31: *"3d box and membrane views spawn a
 * weird inclined toe up on shed roof buildings"* and *"the roof panel is not
 * the same shape as the 3d frames"*.
 *
 * The section arrives in the panel's own frame — `yFt` through the depth,
 * `zFt` along the span — and maps to view space the way `PanelMembersGroup`
 * maps every member: X = width, Y = span, Z = depth.
 */
function DeckOutlinePrism({
  widthFt,
  sectionFt,
  mitreFt,
  color,
}: {
  widthFt: number;
  sectionFt: { yFt: number; zFt: number }[];
  /**
   * ⚠ **THE PLAN MITRE, which this prism cannot get from the section.**
   *
   * `sectionFt` is the panel's silhouette in DEPTH and SPAN, extruded across
   * the width. A mitre is a cut in the other plane entirely — width against
   * span — so a mitred panel drew here as its full rectangle while the framed
   * view beside it drew the cut members. Measured on the 16ft Octagon: the
   * box view's floor deck was the bounding SQUARE under an octagonal
   * building, which is exactly the overhang the cut removes.
   *
   * The fix is a SHEAR rather than a new mesh: the mitre is linear across the
   * width, so clamping each ring's span to its own edge's cut gives the true
   * solid. Undefined leaves the prism exactly as it was.
   */
  mitreFt?: { startNearFt: number; startFarFt: number; endNearFt: number; endFarFt: number; lengthFt: number };
  color: string;
}) {
  const geometry = useMemo(() => {
    const n = sectionFt.length;
    const positions = new Float32Array(n * 2 * 3);
    /* Each ring's own span window. Clamping (rather than shifting) is what
       keeps a section that is already bevelled in depth — a roof's plumb end
       — from being pushed through itself; it is only ever tightened. */
    const clampTo = (zFt: number, startFt: number, endFt: number) =>
      Math.min(Math.max(zFt, startFt), endFt);
    sectionFt.forEach(({ yFt, zFt }, i) => {
      const nearZFt = mitreFt
        ? clampTo(zFt, mitreFt.startNearFt, mitreFt.lengthFt - mitreFt.endNearFt)
        : zFt;
      const farZFt = mitreFt ? clampTo(zFt, mitreFt.startFarFt, mitreFt.lengthFt - mitreFt.endFarFt) : zFt;
      positions[i * 3] = 0;
      positions[i * 3 + 1] = nearZFt;
      positions[i * 3 + 2] = yFt;
      positions[(i + n) * 3] = widthFt;
      positions[(i + n) * 3 + 1] = farZFt;
      positions[(i + n) * 3 + 2] = yFt;
    });
    const indices: number[] = [];
    /* Side quads joining the two rings, then a fan across each cap. The
       outline is convex enough for a fan; it is a silhouette, not framing. */
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      indices.push(i, j, j + n, i, j + n, i + n);
    }
    for (let i = 1; i < n - 1; i++) {
      indices.push(0, i, i + 1);
      indices.push(n, n + i + 1, n + i);
    }
    const geom = new BufferGeometry();
    geom.setAttribute("position", new BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [widthFt, sectionFt, mitreFt]);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} side={DoubleSide} />
    </mesh>
  );
}

/** Enough to see the framing through, not so little it vanishes. */
/** A deck panel's members as INSTALLED — the panel, its eave cap, and its
 * share of the roof plane's bracing. The takeoff keeps all three as separate
 * fields so a consumer can tell them apart, and neither of the two extras is
 * derivable from the panel's own options. Shared by the 3D view and the export
 * so neither can drop one. */
function deckMembersAsInstalled(group: {
  members: PanelMember[];
  capMembers: PanelMember[];
  braceMembers: PanelMember[];
}): PanelMember[] {
  if (group.capMembers.length === 0 && group.braceMembers.length === 0) return group.members;
  return [...group.members, ...group.capMembers, ...group.braceMembers];
}

const ROOF_SEE_THROUGH_OPACITY = 0.25;

/**
 * A box whose TOP is sloped — the real outside shape of a Gable End Panel,
 * for the box, membrane and shipping views.
 *
 * > *"the box view Gable ends are still squared off instead of trapezoid"* —
 * > Tommy, 2026-10-29
 *
 * ⚠ A gable tile's two edges are different heights, so a `boxGeometry` at the
 * taller of them draws material that is not there — and in the membrane view
 * that wrongly-square top is exactly the surface somebody would be pricing
 * wrap for. `leftHeightFt === rightHeightFt` (a column tile, a safety gap, a
 * flat-topped tile under a vertical gap filler) falls out of this as a plain
 * box, so there is no second path to keep in step.
 */
function SlopedTopBox({
  widthFt,
  leftHeightFt,
  rightHeightFt,
  depthFt,
  planMitreFt,
  color,
  opacity = 0.6,
}: {
  widthFt: number;
  leftHeightFt: number;
  rightHeightFt: number;
  depthFt: number;
  /**
   * ⚠ **The 22½° PLAN mitre, so the SOLID view agrees with the framed one.**
   *
   * > *"The octagon Gable pieces need to be cut like octagon corners."* —
   * > Tommy, 2026-11-16
   *
   * The framed view draws real members, which carry the cut. This box is
   * drawn from four numbers, so without this the simplified view keeps the
   * overlap at every octagon corner that the whole change exists to remove —
   * and the simplified view is the one you look at to SEE a corner. A mitre
   * is linear through the depth, so it is a shear of the far face's two x
   * values: the near (exterior) face keeps its full width.
   */
  planMitreFt?: { startExtFt: number; startIntFt: number; endExtFt: number; endIntFt: number };
  color: string;
  opacity?: number;
}) {
  const geometry = useMemo(() => {
    const w = widthFt;
    const d = depthFt;
    const hL = leftHeightFt;
    const hR = rightHeightFt;
    const m = planMitreFt;
    const nearLo = m ? m.startExtFt : 0;
    const nearHi = m ? w - m.endExtFt : w;
    const farLo = m ? m.startIntFt : 0;
    const farHi = m ? w - m.endIntFt : w;
    /* View space, the same frame PanelMembersGroup renders in: X = width,
       Y = up, Z = depth from the exterior face. */
    const corners: [number, number, number][] = [
      [nearLo, 0, 0],
      [nearHi, 0, 0],
      [nearHi, hR, 0],
      [nearLo, hL, 0],
      [farLo, 0, d],
      [farHi, 0, d],
      [farHi, hR, d],
      [farLo, hL, d],
    ];
    const faces: [number, number, number, number][] = [
      [0, 1, 2, 3],
      [4, 7, 6, 5],
      [0, 4, 5, 1],
      [3, 2, 6, 7],
      [0, 3, 7, 4],
      [1, 5, 6, 2],
    ];
    const positions = new Float32Array(corners.length * 3);
    corners.forEach(([x, y, z], i) => {
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
    });
    const indices: number[] = [];
    for (const [a, b, c, e] of faces) indices.push(a, b, c, a, c, e);
    const geom = new BufferGeometry();
    geom.setAttribute("position", new BufferAttribute(positions, 3));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
  }, [widthFt, leftHeightFt, rightHeightFt, depthFt, planMitreFt]);

  /* DoubleSide for the same defensive reason buildPrismGeometry uses it: the
     winding above was reasoned out, not validated against three.js' own
     front-face convention, and a backface-culled panel would read as missing. */
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} transparent opacity={opacity} side={DoubleSide} />
    </mesh>
  );
}

interface Building3DViewProps {
  footprint: Footprint | null;
  wallSlots: Record<string, PanelSlot[]>;
  wallHeightFt: number;
  /**
   * ⚠ **WHERE THE GABLE ROW'S TOP SITS** — see `GableRowTopMode`. The offset
   * itself is derived here from the roof's own pitch and depth rather than
   * passed in, so it cannot disagree with where this same view puts the roof.
   *
   * ⚠ **It was called `gableEndsFullHeight` and took a boolean, and
   * `page.tsx` passed the QUALIFIED `gableRowsCloseOverRoof` into it.** The
   * behaviour was right and the name was not, and on 2026-12-07 a plan was
   * written claiming a defect that did not exist because of it. Renamed with
   * the third case (his raked truss plate) rather than left as a boolean.
   */
  gableRowTopMode?: GableRowTopMode;
  /**
   * ⚠⚠ **The roofline each mitred gable facet's RAKED TRUSS PLATE lies
   * on** — his spine over the gable row, 2026-12-07. Keyed by wall id, and
   * only non-empty on a mitred shape, which is the only place
   * `gableRowTopMode` is `under-truss-plate` and so the only place the row
   * leaves a band for the plate to sit in.
   *
   * ⚠ A facet the RIDGE crosses needs TWO plate runs — see
   * `planRakedTrussPlateRuns` — which is why this carries the crossing
   * rather than only the two corner heights.
   */
  gableRooflineByWallId?: Record<string, GableFacetRoofline>;
  /**
   * ⚠ How far each roof plane pulls BACK from the plan's edge at the two
   * gable ends — the gable walls' own depth, or 0.
   *
   * > *"No longer shall they sit underneath the roof panels, but come all
   * > the way up... There should be a toggle somewhere in the settings that
   * > flips this though so that the roof panels can extend all the way to
   * > both exterior edges of the floor plan over top the gable ends."* —
   * > Tommy, 2026-10-29
   *
   * The gable ends now close the building above the eave, so the roof stops
   * at their inside faces instead of running over them. The pull-back is at
   * BOTH ends of the eave, so a plane loses twice this off its run and its
   * first panel starts this far along.
   *
   * ⚠ This is the eave's own direction, not a plan axis: on an octagon the
   * eave does not run along X or Y, and insetting by a world axis would
   * shorten the wrong thing.
   */
  roofGableEndInsetIn?: number;
  /** The project's girt style — what every girt row in the model is made of. */
  girtStyle?: GirtStyle;
  /** A wall column taller than this auto-splits into stacked, independently-
   * typed zones (page.tsx's own `maxPanelHeightIn`) — only applied to a
   * slot with NO covering Mid-Wall Bond Beam, same restriction
   * allPanelInstances' own maxPanelHeightIn param already has (Stride 1). */
  maxPanelHeightIn: number;
  thicknessIn: number;
  includeNailer: boolean;
  primaryCornerIds: Set<string>;
  /** Stage 3 "a wall that simply ends" — inches at each end of a wall that
   * are deliberately NOT built. **In 3D nothing at all is drawn there**: a
   * ghost solid would read as a wall that exists, which is exactly
   * backwards. Absent/empty = every wall fully panelized, unchanged. */
  wallRunStopsByWallId?: Record<string, WallRunStop>;
  /** Each wall's UNSTOPPED tiling length — the base a stop is clamped
   * against, so this view and page.tsx's own totals cannot disagree. */
  wallTilingLengthInByWallId?: Record<string, number>;
  /** A second story stacked at `wallHeightFt`'s top-plate height, sharing
   * the ground floor's footprint (Tommy: "an option for adding a second
   * level of panels"). `wallSlots` here is a genuinely independent copy of
   * data (see page.tsx's `Story` type/`secondStory` state) — no longer the
   * same object reference the ground floor's own `wallSlots` prop uses —
   * though there's still no editing UI wired up for it yet, so it starts as
   * a mirror of the ground floor and stays that way until a real per-story
   * editor exists. Undefined/null = single story, unchanged from before. */
  secondStory?: { wallHeightFt: number; wallSlots: Record<string, PanelSlot[]> } | null;
  /** Square Bale Panels panelization type (Tommy) — "standard"-typed slots
   * are Square Bale Panels (blocking-girt construction), not loose-pack
   * Standard Panels, when true. */
  isSquareBalePanelization?: boolean;
  /** Square Bale Panel-only stud config + nailer slide offset — ignored
   * when `isSquareBalePanelization` is false. */
  squareBaleStudConfig?: StudConfig;
  /** Which diagonal-brace pattern every "braced"-typed slot uses,
   * project-wide (Tommy: "add another bracing option... Hatch Forward,
   * and Hatch Back"). */
  bracingStyle?: BracingStyle;
  nailerOffsetIn?: number;
  /** Jack stud construction + standard panel width — feed window/door
   * opening assemblies (header/jack-studs/sill) via buildOpeningAssemblyMembers. */
  jackStudConfig: JackStudConfig;
  /**
   * ⚠ **THE PANEL'S OWN NUMBER — `0042` — by instance name. B36 stride 3,
   * 2026-11-18: *"the label IS the number"*.**
   *
   * Handed in, every panel in this view is labelled by its NUMBER rather
   * than by `N3`, which is its LOCATION and is a separate fact. Omitted, the
   * view falls back to the location labels it has always shown — which is
   * what a caller with no project context should get, rather than blanks.
   */
  panelNumberByName?: ReadonlyMap<string, string>;
  standardWidthIn: number;
  /** Bale Foundation floor system (Tommy: "the default option is the
   * double 2x6 + 1.5in gap 'bale foundation'") — Ring A/Ring B/field-stack
   * geometry renders only when true, purely additive below the wall's own
   * existing Z=0 (see baleFoundationTopFaceZIn in panel-catalog). */
  isBaleFoundationFloor?: boolean;
  /** Draw the floor deck's own panels. Gated by the Floors scope checkbox
   * in page.tsx, then by the layer toggle beside the 3D view. */
  showFloorPanels?: boolean;
  /** Draw the roof deck's panels. Same two gates, Roof scope. */
  showRoofPanels?: boolean;
  /** The roof's pitch, so its panels can be laid on the slope instead of
   * flat. Without one there is no plane to lay them on and the deck is
   * withheld. */
  roofPitchIn12?: number;
  /** Height of the roof's LOW edge above the floor. */
  roofEaveHeightFt?: number;
  /** Two planes meeting at a ridge, or one falling across the building. */
  roofForm?: "shed" | "peaked";
  roofTallSideNorth?: boolean;
  /** Draw the whole roof solid. Off by default: half of it is see-through so
   * the building can be looked into without turning the deck off entirely. */
  roofDeckSolid?: boolean;
  /** Walls whose top panels tilt front to back to receive a shed roof. */
  crossTiltWallIds?: Set<string>;
  /**
   * ⚠ **The INTERIOR walls that carry the roof, and how tall they are built —
   * B34 stride 3b.** One record per story, because the roof bears on the TOP
   * story's copy of these walls and only that one grows. From page.tsx's own
   * `roofBearingModel`, so the model, the cut list and the Review Log cannot
   * disagree about where a bearing wall's joints are.
   */
  groundInteriorBearingWalls?: InteriorBearingWallsByWallId;
  secondStoryInteriorBearingWalls?: InteriorBearingWallsByWallId;
  baleFoundationTopDepthIn?: number;
  baleFoundationBottomDepthIn?: number;
  baleFoundationGapIn?: number;
  baleFoundationFieldSpacingIn?: number;
  /** Rodent/air-sealed steel bottom skin (Tommy: "a default option to add
   * to the bottom of the lowest floor framing member") — only meaningful
   * alongside isBaleFoundationFloor. */
  floorBottomSkinEnabled?: boolean;
  /** Site-wide "least accessible corner" marker (page.tsx's own
   * `leastAccessibleCorner`) — the floor bottom skin's 3 opacity bands
   * (Tommy: "dividing the space into one side being opaque and the other
   * side being 75% opaque followed by 50%") radiate from this corner's own
   * resolved point. Missing/no match on `footprint.corners` falls back to
   * the bounding box's own min corner. */
  leastAccessibleCorner?: CornerId;
  /** Real per-wall Gable End Panel tiles (page.tsx's own `gableTilesByWallId`
   * memo, already the single source of truth the Panel Fabrication pages
   * use) — each tile's `leftEdgeHeightIn`/`rightEdgeHeightIn` are absolute
   * (floor-relative) real heights at this tile's own local x=0 (left) and
   * x=widthIn (right), matching how they're stored everywhere else; either
   * can be the taller one (see buildGablePanelMembers's own doc comment on
   * why order matters). This component subtracts its own `roofBaseHeightIn`
   * before building real member geometry, same as page.tsx does, without
   * reordering. Empty/missing wall = no gable tiles there. */
  /**
   * ⚠ **The SECOND bevel on each wall's gable row** — how much higher the
   * roof plane stands at that wall's interior face than at its exterior one,
   * signed, in inches. Absent or 0 for a box and for the two octagon facets
   * that run straight down the roof's fall.
   *
   * > *"can we make the top of Gable and dual beveled So that the roof can
   * > meet it?"* — Tommy, 2026-11-16
   *
   * ⚠ **Passed in rather than derived here.** This view already computes roof
   * planes of its own for other things, and a second derivation is exactly how
   * the shop sheet and the 3D view start describing different parts — the
   * fault `computeDeckPanelTakeoff` exists to have fixed once.
   */
  gableCrossRiseInByWallId?: Record<string, number>;
  /**
   * ⚠ **Each gable tile's own 22 1/2deg PLAN mitre, keyed `wallId|slotIndex`**
   * — page.tsx's `gablePlanMitreByTile`, handed over rather than re-derived.
   *
   * > *"The octagon Gable pieces need to be cut like octagon corners."* —
   * > Tommy, 2026-11-16
   *
   * Per TILE and not per wall, because only the tile that actually reaches a
   * corner takes that corner's cut — and which tile that is depends on safety
   * gaps, the truss-plate inset and any run stop. Absent, or missing a tile,
   * means square, which is every corner of a box.
   */
  gablePlanMitreByTile?: Record<string, PanelPlanMitre>;
  /**
   * ⚠ **Each WALL's two-end plan mitre, for the CORNER PANELS on it** —
   * page.tsx's `wallPlanMitreByWallId`, handed over rather than re-derived.
   *
   * Per WALL rather than per slot, which is what lets the ground story and the
   * second story read one record: `cornerPanelPlanMitre` decides which END a
   * given slot takes, from its index alone.
   */
  wallPlanMitreByWallId?: Record<string, PanelPlanMitre>;
  /**
   * ⚠⚠ **THE DECK SEAMS INSIDE EACH WALL SLOT** — page.tsx's
   * `wallSeamStudXs`, handed over rather than re-derived, per wall and indexed
   * by slot. His 2026-12-03 "absorption" ask: a stud at the seam rather than
   * at the panel's midpoint. See `planSeamStuds`.
   *
   * ⚠ **Handed over, not computed here**, for the reason
   * `deckPanelTakeoffInput`'s own note gives: the only way two calls to one
   * pure function can disagree is by being given different inputs, and this
   * view draws the panels the Shop Fabrication sheets describe.
   *
   * Ground story only — the stations are the floor deck's and the roof's.
   * Absent means every panel is built exactly as it was before that date.
   */
  seamStudXsByWallId?: Record<string, number[][]>;
  gableTilesByWallId?: Record<
    string,
    {
      widthIn: number;
      xStartIn: number;
      leftEdgeHeightIn: number;
      rightEdgeHeightIn: number;
      isSafetyGap?: boolean;
      verticalGapIn?: { leftIn: number; rightIn: number };
      /** This tile has been split into a window (Tommy: "add an option to
       * ⚠ The two edge heights are the roof's UNDERSIDE. The lift that
       * carries a gable up to the roof's TOP is NOT carried here — this
       * view derives it from the roof's own pitch and depth, so it cannot
       * disagree with where this same view puts the roof. Folding it into
       * these heights broke the pitch readout once.
       *
       * click-edit gable end panels to become window gable end panels...
       * dont forget jack studs") — rendered as jack studs + sill below,
       * and a reduced-height Gable End Panel cap above the window's own
       * RO-top instead of one full-height tile. */
      isWindow?: boolean;
      windowHeightIn?: number;
      windowSillHeightIn?: number;
      /** The auto-centered structural Column Panel reserved under a
       * single-peak roofline (Tommy: "panels/beam" mode) — rendered as a
       * real Column Panel, or, when it straddles the ridge, as the
       * five-sided Gable Peak Panel below. */
      isColumn?: boolean;
      /** ⚠ The ridge, when it falls strictly inside this tile — the one tile
       * in a gable row that is not a trapezoid. Absolute wall x, matching
       * `xStartIn`. See `GableTiledPanel.apexXIn` for why it exists and what
       * it measured. */
      apexXIn?: number;
      apexHeightIn?: number;
    }[]
  >;
  /** Whether the Roof system is in scope at all (page.tsx's own
   * `roofEnabled` checkbox) — gates whether a roof-bearing (truss plate/box
   * beam) member renders atop every wall. */
  roofEnabled?: boolean;
  /** Which walls (and exactly which of their own 2nd-story slots) have a
   * Box Beam rather than a Truss Plate (page.tsx's
   * `boxBeamCoverageByWallId`) — only meaningful when `secondStory` is
   * set. Empty/missing = every wall uses a Truss Plate along its own full
   * length, same as before this was a per-wall/per-section choice. */
  boxBeamCoverageByWallId?: Record<string, BoxBeamCoverage>;
  /** Which box-beam size/material every selected wall uses, project-wide
   * (page.tsx's `boxBeamSizeId`) — see BOX_BEAM_SIZE_OPTIONS. */
  boxBeamSizeId?: BoxBeamSizeId;
  /** Which walls (ground floor) have one or more Mid-Wall Bond Beams
   * (page.tsx's own `midWallBeamsByStoryAndWallId.ground`) — a wall with
   * no entry renders exactly as before this feature existed. Bands are
   * computed internally per slot (each beam has its own horizontal
   * coverage range, so different slots of the same wall can see different
   * band counts) via computeWallVerticalBandsForSlotWithMaxHeight, not pre-resolved by
   * the caller. */
  midWallBeamsByWallId?: Record<string, MidWallBeam[]>;
  /** Same as `midWallBeamsByWallId`, for the second story. */
  secondStoryMidWallBeamsByWallId?: Record<string, MidWallBeam[]>;
  /** Smearforn Stage 2b's spanning ("triple") headers, ground floor
   * (page.tsx's own `spanningHeadersByStoryAndWallId.ground`). Fed into the
   * SAME per-slot band computation the beams go through, so the panels
   * beneath a header are built shorter here exactly as they are in the
   * elevation, and the header itself is drawn as real member geometry.
   * A wall with no entry renders exactly as before this feature existed. */
  spanningHeadersByWallId?: Record<string, SpanningHeader[]>;
  /** Same, second story. */
  secondStorySpanningHeadersByWallId?: Record<string, SpanningHeader[]>;
  /** Each header's own building-wide name (`H1`), by header id — used for
   * the OBJ export's group label, so an exported scene names a header the
   * same way the sheet does. Resolved once in page.tsx; never re-derived
   * here, since two independent numberings of one series is how a drawing
   * and a sheet come to disagree. */
  spanningHeaderNameById?: Map<string, string>;
  /** Renders a static, non-interactive SE bird's-eye frame instead of the
   * normal orbit-able preview — used to capture a PNG for the Project
   * Summary page's static rendering (Tommy: "a static 3d rendering image
   * from a SE birdseye view"). Reuses the exact same camera math
   * (birdsEyeCameraPosition) as the interactive preview's own default
   * starting angle, so the two stay visually consistent. */
  captureMode?: boolean;
  /** Called with a `data:image/png` URL of the capture-mode frame, shortly
   * after the scene first renders **and again after every change to it** —
   * so the Project Summary's static rendering is the design the user
   * currently has, not the one they had when the page loaded. (It used to
   * be called literally once per mount; see CaptureFrame's own note for
   * what that cost and how it was measured.) `captureMode`'s Canvas needs
   * `gl={{ preserveDrawingBuffer: true }}` for `toDataURL` to read back a
   * real image (off by default for the interactive view, since it has a
   * small perf cost not worth paying there). Never called twice with the
   * same image, so it cannot drive a state-update loop. */
  onCapture?: (dataUrl: string) => void;
  /** Called when a capture asked for via `captureRequestId` has been dealt
   * with — including when it was skipped because the scene had not changed.
   * A caller that is waiting to print depends on this always arriving. */
  onCaptureDone?: () => void;
  /** True while the captured image is actually on screen (the Project
   * Summary note is open). False leaves the capture dormant — see
   * CaptureFrame. */
  captureLive?: boolean;
  /** Bump to take one capture now regardless of `captureLive`. */
  captureRequestId?: number;
  /** Forwarded to CompassWidget's rotating face — see CompassTracker below. */
  compassRef?: RefObject<HTMLDivElement | null>;
  /** Renders every panel as a single flat-colored box (its own panel-type
   * legend color) instead of its full member-by-member geometry (Tommy:
   * "lets simplify... for panels to appear as their respective color and
   * just appear as the primary 3D shapes that they are") — meant for
   * scenes with many panels at once (e.g. TruckLoad3DView's stacked
   * shipping view) where full wood-member detail would be unreadable
   * clutter, but available as a general toggle here too. Off by default. */
  /** ⚠ **The straw, drawn as a volume — his ask, 2026-11-04:** *"I mean
   * ideally we could also model out the straw too - let's add 3D straw volume
   * infill with texture toggle option."* Every panel in the scene gets a
   * semi-transparent box filling the cavity its own frame encloses, derived
   * from the members by `strawFillBoxIn` so the single-panel preview and the
   * whole building cannot draw it in two different places. Off by default: it
   * is a fabricator's view of a frame first. */
  showStraw?: boolean;
  /** His *"texture toggle"* — swaps the flat fill for a procedural straw
   * texture (generated on a canvas, so it costs no asset). */
  strawTextured?: boolean;
  /**
   * ⚠ **THE MEMBER LAYERS SWITCHED OFF — his ask, 2026-12-07:** *"It would be
   * nice to turn on and off each layer for visualization."*
   *
   * Roles not to draw. Passed straight into `HiddenMemberRolesProvider`,
   * which every `PanelMembersGroup` in the scene reads; see that provider for
   * why it is a context and not thirteen props.
   *
   * ⚠ **Drawing only.** Nothing counted, priced, weighed, cut-listed or
   * exported reads this — those go through the export seam, which the viewer
   * cannot reach. Omitted, every board is drawn, which is this app before
   * layer switches existed.
   */
  hiddenMemberRoles?: ReadonlySet<MemberRole>;
  /**
   * ⚠ **U4 — props for scale.** His ask, 2026-11-05: *"A 6 ft figure, a car, a
   * tree. The cheapest realism in their whole product, and the one thing that
   * tells a client whether a 12 ft wall is big."*
   *
   * Three objects of known size on the ground off the building's south and
   * east faces — the two the bird's-eye camera opens facing. Sizes and
   * placements live in `scaleProps.ts` and are measured by its own test; see
   * that file for which figures are his and which are typical-for-the-class.
   *
   * ⚠ **Scenery, never a part.** Props enter no takeoff, price, weight, sheet
   * or export: `handleDownloadObj`/`handleDownloadCollada` build from
   * `buildExportPanels()`, a data path, not a walk of this scene, so there is
   * no route by which a human figure reaches a cut list.
   *
   * ⚠ **Not forwarded to `captureMode`.** `BuildingSummaryRenderProps` takes
   * design data and no view toggles — `showStraw` is already absent for the
   * same reason — so the Project Summary's printed render never gains scenery.
   * That is U5's own rule (*"a shop drawing never gains scenery"*) applied to
   * the one document this view produces. Reversible in one line if he wants a
   * figure in the client PDF.
   */
  showScaleProps?: boolean;
  /**
   * ⚠ **U5 — a site around the building.** His ask, 2026-11-05: *"Grass,
   * sky, a horizon and a shadow. Ours is a grey void — honest for a fabricator,
   * cold for a client."*
   *
   * ⚠ **This is the 2026-10-29 ground plane back as a switch, and the reason
   * it was deleted is the reason it is a switch.** He turned it off because
   * *"it blocks the floor panels from being visible"* — true, and exactly
   * measurable: the floor deck hangs 15 1/2in BELOW the datum once the view
   * tips it, and the old plane sat at −0.6in, inside it. The grass here is
   * placed one inch under the lowest member the scene actually draws, off the
   * same render data that draws it, so it cannot hide a panel at any floor
   * system. See `site.ts` and `site.test.ts`.
   *
   * ⚠ **Scenery, never a part**, on the same structural footing as U4's
   * props: no takeoff, price, weight, sheet or export reads anything from
   * here, because the exports build from `buildExportPanels()`, a data path
   * rather than a walk of this scene.
   *
   * ⚠ **Not forwarded to `captureMode`**, same as `showScaleProps` and
   * `showStraw` — so the Project Summary's printed render never gains
   * scenery. That is this item's own rule applied to itself.
   */
  showSite?: boolean;
  /**
   * ⚠ **U6 — dimension handles, floating on the model.** His ask,
   * 2026-11-05: *"height ... width, depth of building, as well as the roof
   * slider (slides the peak position), and I guess roof height too."*
   *
   * ⚠ **This view draws them and owns none of them.** The handles are
   * computed in `page.tsx`, which holds every number they read, and every
   * commit goes back out through `onCommitDimension` to the same functions the
   * typed sidebar fields call. That is U6 stride 1's whole point: one resize
   * seam, so a handle cannot become a second way to change a building's size.
   *
   * ⚠ **Not forwarded to `captureMode`**, like the straw, the props and the
   * site — a printed drawing does not gain live controls.
   */
  dimensionHandles?: DimensionHandle[];
  onCommitDimension?: (id: DimensionHandleId, valueFt: number) => void;
  /** The length of the wall a POSITION handle runs along, feet, so a thrown
   * drag can be held on it. */
  dimensionWallLengthFt?: (handle: DimensionHandle) => number;
  simplified?: boolean;
  /** 3D Wraps view (Tommy: "3d model selected after box mode and is
   * everything box mode is with a few changes: panels not labeled, and
   * the 3D models of the wraps appear") — implies `simplified` (same box
   * geometry); suppresses every panel label and adds a colored skin mesh
   * for each checked product with a `skinColor` (see panelColors.ts /
   * wallAssemblyLayers). Off by default. */
  showWraps?: boolean;
  /** Every interior/exterior wall-assembly product currently checked
   * (page.tsx's checkedInteriorIds/checkedExteriorIds) — only consulted
   * when `showWraps` is true. */
  checkedInteriorIds?: Set<string>;
  checkedExteriorIds?: Set<string>;
  /** Which 3D-only editor tool is active (Tommy: "build the 3d viewer into
   * an editor with all the same tools as the 2d plan editor" — Phase 1
   * scope: just Edit-cycle parity + the Sill & Header drag tool; draw/
   * bump-out/drag-wall are deferred, so this is a deliberately separate,
   * smaller vocabulary from the 2D `ShapeTool` union, not a reuse of it).
   * "orbit" (default) leaves every slot non-interactive so OrbitControls
   * has the pointer to itself. */
  tool3D?: "orbit" | "edit" | "sill-header";
  /** Selects one panel slot — only wired up when `tool3D === "edit"`.
   *
   * ⚠ **It cycled the slot's TYPE until B19 retired the cycle** (2026-11-03),
   * matching the 2D Select tool click for click. Both surfaces now select, and
   * the type comes from the right-click menu — which the 3D view does not have
   * yet, because it needs a panel hit test the panel editor needs too and will
   * launch from.
   *
   * The `story` param is real now that the second story is independently-stored
   * data (see the `secondStory` prop's own doc comment). */
  onSelectPanel?: (story: "ground" | "second", wallId: string, slotIndex: number) => void;
  /**
   * ⚠ **Right-click a panel in 3D — B19's third surface, 2026-11-03.**
   *
   * > *"it should work on the plan, the elevation and the 3D view"* — Tommy
   *
   * Client coordinates, like the two 2D surfaces: the menu is a fixed-position
   * portal on `document.body`, so it cannot be clipped by the canvas.
   *
   * ⚠ It is NOT gated behind `tool3D === "edit"`, unlike the left click. The
   * 2D plan does not gate its right click behind the Select tool either, and a
   * menu that only opens once you have armed a tool is a menu nobody finds.
   * What it IS gated on is a right-button DRAG: OrbitControls pans on the right
   * button, and panning the camera should not leave a menu behind. See
   * `rightDragMovedRef`.
   */
  onPanelContextMenu?: (story: "ground" | "second", wallId: string, slotIndex: number, clientX: number, clientY: number) => void;
  /** Commits the bottom handle's dragged position (floor to RO-bottom) —
   * only wired up when `tool3D === "sill-header"`. Same story-forwarding
   * rationale as `onSelectPanel`. */
  onSetWindowSillHeight?: (story: "ground" | "second", wallId: string, slotIndex: number, sillHeightIn: number) => void;
  /** Commits the top handle's dragged position, expressed as the window's
   * own RO height (top edge relative to the bottom handle) — same field
   * `handleSetWindowHeight` already writes for the 2D dropdown. */
  onSetWindowHeight?: (story: "ground" | "second", wallId: string, slotIndex: number, heightIn: number) => void;
}

/** How long a burst of design changes is allowed to settle before the
 * capture canvas is read back. `toDataURL` encodes a 720x480 PNG and the
 * resulting ~140KB string is pushed into `page.tsx` state, so a capture
 * costs a full page re-render — this keeps a continuous gesture (a wall
 * drag, holding an arrow key) to a few captures per second instead of one
 * per frame. Pure debounce, no building number in it. Safe at any length
 * because `captureMode`'s Canvas sets `preserveDrawingBuffer: true`, which
 * is exactly the guarantee that the last rendered frame is still readable
 * later. */
const CAPTURE_SETTLE_MS = 300;

/** A stable no-op, so the optional `onCaptureDone` never changes identity
 * between renders and cannot churn CaptureFrame. */
const NOOP = () => {};

/**
 * ⚠ **POINTS THE CAPTURE CAMERA AT THE BUILDING, which nothing did.**
 *
 * The interactive view gets its aim from `OrbitControls`, which is mounted
 * `{!captureMode && ...}` — so the capture Canvas had no controls and no
 * `lookAt` anywhere in this file. react-three-fiber's own default for a
 * camera created from `camera={{ position }}` is to aim it at the **world
 * origin**, and a footprint drawn from a corner does not sit on the origin.
 * The Project Summary's rendering was therefore framed on a point off the
 * side of the building, which is the other half of *"part of the 3d birds
 * eye of the building is usually cut off"* — the first half being a fit that
 * ignored height (see `birdsEyeCameraPosition`).
 *
 * Aims at the same `defaultTarget` the interactive orbit uses, so the two
 * views agree about what they are looking at.
 */
function CaptureCameraAim({ target }: { target: readonly [number, number, number] }) {
  const camera = useThree((state) => state.camera);
  const [x, y, z] = target;
  /* During render, not in an effect: `set-state-in-effect` is one of the
     rules apps/web/AGENTS.md says may never rise, and this sets no state at
     all — it orients an object r3f already owns, before the frame that reads
     it is drawn. */
  camera.lookAt(x, y, z);
  camera.updateMatrixWorld();
  return null;
}

/**
 * Mounted only in `captureMode` — reads the Canvas's own `gl` via `useThree`
 * and keeps the Project Summary's PNG equal to the current design.
 *
 * ### Why this hangs off `useFrame` and NOT off a list of scene inputs
 *
 * The capture Canvas runs `frameloop="demand"` (see the `<Canvas>` below),
 * so react-three-fiber renders a frame **only** when its reconciler has
 * committed an actual change to the scene graph. That makes "a frame was
 * rendered" and "the design changed" the same event, which is why this
 * needs no dependency array enumerating footprint/slots/heights/beams/
 * headers/roof. An enumerated list is precisely what goes quietly stale:
 * the version this replaces keyed its effect on `[gl, onCapture]`, and
 * `onCapture` is a `useCallback(..., [])` in `page.tsx` — a stable identity
 * — so **the capture fired exactly once per mount and never again.**
 * Measured on a production build of `main` @ `2422fbd`: changing the wall
 * height from 10ft to 16ft moved the summary's own totals (5223.0 lb ->
 * 8114.3 lb, $28031.66 -> $44651.02) and left the rendering image
 * byte-identical, SHA-256 `813dfc105388b943` both sides.
 *
 * ### The two guards, and what each is for
 *
 * - `timerRef` debounces: at most one readback in flight, so a gesture that
 *   renders sixty frames produces one PNG, not sixty.
 * - `lastRef` makes the capture idempotent: if a frame renders that happens
 *   to draw the same pixels, `onCapture` is not called, so no `page.tsx`
 *   state update and no re-render. That is what stops a
 *   capture -> setState -> re-render -> capture cycle from existing at all,
 *   rather than relying on r3f's commit diffing to not invalidate.
 *
 * The read itself still happens on the frame AFTER the draw (the timeout
 * lands outside r3f's own rAF), which is the same ordering the original
 * single-shot version relied on and the reason `preserveDrawingBuffer` is
 * on.
 */
function CaptureFrame({
  onCapture,
  onCaptureDone,
  live,
  captureRequestId,
}: {
  onCapture: (dataUrl: string) => void;
  /** Always called when a REQUESTED capture has been dealt with, including
   * when it was skipped because nothing had changed — so a caller waiting
   * to print cannot hang on a capture that was never needed. */
  onCaptureDone: () => void;
  /** True while something is actually displaying the image (the Project
   * Summary note is open). See the "while nobody is looking" note above. */
  live: boolean;
  /** Bumped to ask for one capture now, whatever `live` is. */
  captureRequestId: number;
}) {
  const { gl, invalidate } = useThree();
  const timerRef = useRef<number | null>(null);
  const lastDataUrlRef = useRef<string>("");
  /** The scene has changed since the last readback. Set from `useFrame`, so
   * it costs a boolean write per frame and never a React render. */
  const dirtyRef = useRef(true);
  const servedRequestRef = useRef(captureRequestId);

  const readBack = () => {
    const dataUrl = gl.domElement.toDataURL("image/png");
    dirtyRef.current = false;
    if (dataUrl === lastDataUrlRef.current) return;
    lastDataUrlRef.current = dataUrl;
    onCapture(dataUrl);
  };

  useFrame(() => {
    // A frame rendered, so under `frameloop="demand"` the scene changed.
    // Marking a ref is the whole cost when nobody is looking.
    dirtyRef.current = true;

    if (servedRequestRef.current !== captureRequestId) {
      servedRequestRef.current = captureRequestId;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      readBack();
      onCaptureDone();
      return;
    }

    if (!live || timerRef.current !== null) return;
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (dirtyRef.current) readBack();
    }, CAPTURE_SETTLE_MS);
  });

  // A request has to land on a frame, and `demand` renders none on its own
  // when the scene has not changed — so ask for one explicitly.
  useEffect(() => {
    invalidate();
  }, [captureRequestId, invalidate]);

  // ⚠ And the same applies to going live, which is the whole open/close
  // path: edits made while the note was CLOSED each rendered a frame and
  // set `dirtyRef`, but re-opening the note changes nothing in this scene,
  // so `demand` would render no further frame and `useFrame` would never
  // run — leaving the note showing the image from before those edits. That
  // is the original stale-summary bug wearing a different hat, so going
  // live forces a frame exactly the way an explicit request does.
  useEffect(() => {
    if (live) invalidate();
  }, [live, invalidate]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );
  return null;
}

/** Drives the CompassWidget (Tommy: "the compass should always be
 * corresponding to the camera angle, even rotating in 3D") — every frame,
 * computes the camera's azimuthal angle around `target` and writes it
 * straight to the compass face's `style.transform` via the forwarded ref.
 * Deliberately NOT React state: a state update here would re-render
 * page.tsx up to 60x/second for a value nothing else needs. */
function CompassTracker({ compassRef, target }: { compassRef: RefObject<HTMLDivElement | null>; target: [number, number, number] }) {
  useFrame(({ camera }) => {
    if (!compassRef.current) return;
    const azimuthRad = Math.atan2(camera.position.x - target[0], camera.position.z - target[2]);
    const azimuthDeg = (azimuthRad * 180) / Math.PI;
    compassRef.current.style.transform = `rotate(${-azimuthDeg}deg)`;
  });
  return null;
}

/** Whole-building 3D preview, built from the SAME per-panel member geometry
 * as each Shop Drawing page's 3D view (Tommy: "is there a way that the 3D
 * Preview button can show these models in their place together on the
 * floor plan?") — one positioned/rotated group per wall slot, each
 * containing that slot's own `PanelMembersGroup`. Column/Corner panels
 * ignore the slot's own tiled width and instead always build at their own
 * fixed fabrication width (`COLUMN_TOTAL_WIDTH_IN`, or 39in for a Square
 * Bale Panels corner) — the group is still sized/positioned to the slot's
 * tiled width, which the tiling system (page.tsx/retile.ts/tiling.ts) keeps
 * exactly equal to that same fixed width, so there's no unrendered gap
 * (Tommy: "we cannot have this type of error happening"). */
export default function Building3DView({
  footprint,
  wallSlots,
  wallHeightFt,
  maxPanelHeightIn,
  thicknessIn,
  gableRowTopMode = "at-roofline",
  gableRooflineByWallId = EMPTY_GABLE_ROOFLINE_BY_WALL_ID,
  roofGableEndInsetIn = 0,
  girtStyle = LEGACY_GIRT_STYLE,
  includeNailer,
  primaryCornerIds,
  wallRunStopsByWallId,
  wallTilingLengthInByWallId,
  secondStory,
  isSquareBalePanelization = false,
  squareBaleStudConfig = "single-2x4",
  bracingStyle = "chevron",
  nailerOffsetIn = 0,
  jackStudConfig,
  panelNumberByName,
  standardWidthIn,
  isBaleFoundationFloor = false,
  showFloorPanels = false,
  showRoofPanels = false,
  roofPitchIn12,
  roofEaveHeightFt,
  roofForm = "peaked",
  roofTallSideNorth,
  roofDeckSolid = false,
  crossTiltWallIds,
  groundInteriorBearingWalls = EMPTY_INTERIOR_BEARING_WALLS,
  secondStoryInteriorBearingWalls = EMPTY_INTERIOR_BEARING_WALLS,
  baleFoundationTopDepthIn = BALE_FOUNDATION_TOP_DEPTH_DEFAULT_IN,
  baleFoundationBottomDepthIn = BALE_FOUNDATION_BOTTOM_DEPTH_DEFAULT_IN,
  baleFoundationGapIn = BALE_FOUNDATION_GAP_DEFAULT_IN,
  baleFoundationFieldSpacingIn = BALE_FOUNDATION_FIELD_SPACING_DEFAULT_IN,
  floorBottomSkinEnabled = false,
  leastAccessibleCorner,
  gableCrossRiseInByWallId = EMPTY_GABLE_CROSS_RISE_BY_WALL_ID,
  gablePlanMitreByTile = EMPTY_GABLE_PLAN_MITRE_BY_TILE,
  wallPlanMitreByWallId = EMPTY_WALL_PLAN_MITRE_BY_WALL_ID,
  seamStudXsByWallId = EMPTY_SEAM_STUD_XS_BY_WALL_ID,
  gableTilesByWallId = EMPTY_GABLE_TILES_BY_WALL_ID,
  roofEnabled = false,
  boxBeamCoverageByWallId = EMPTY_BOX_BEAM_COVERAGE_BY_WALL_ID,
  boxBeamSizeId = BOX_BEAM_SIZE_DEFAULT,
  midWallBeamsByWallId = EMPTY_MID_WALL_BEAMS_BY_WALL_ID,
  secondStoryMidWallBeamsByWallId = EMPTY_MID_WALL_BEAMS_BY_WALL_ID,
  spanningHeadersByWallId = EMPTY_SPANNING_HEADERS_BY_WALL_ID,
  secondStorySpanningHeadersByWallId = EMPTY_SPANNING_HEADERS_BY_WALL_ID,
  spanningHeaderNameById = EMPTY_SPANNING_HEADER_NAMES,
  captureMode = false,
  onCapture,
  onCaptureDone,
  captureLive = false,
  captureRequestId = 0,
  compassRef,
  simplified = false,
  showWraps = false,
  showStraw = false,
  strawTextured = false,
  hiddenMemberRoles = HIDDEN_MEMBER_ROLES_NONE,
  showScaleProps = false,
  showSite = false,
  dimensionHandles,
  onCommitDimension,
  dimensionWallLengthFt,
  checkedInteriorIds = EMPTY_ID_SET,
  checkedExteriorIds = EMPTY_ID_SET,
  tool3D = "orbit",
  onSelectPanel,
  onPanelContextMenu,
  onSetWindowSillHeight,
  onSetWindowHeight,
}: Building3DViewProps) {
  /* Memoised so the provider's value keeps its identity between renders — a
     fresh object every render re-renders every `PanelMembersGroup` in the
     scene, which at a few hundred panels is the whole frame. */
  const strawFill = useMemo(() => ({ show: showStraw, textured: strawTextured }), [showStraw, strawTextured]);
  /* ⚠ Nothing to memoise: `hiddenMemberRoles` goes into the provider as it
     arrives. The caller owns its identity, which is why the default is a
     module-level constant rather than a fresh `new Set()` per render — a new
     empty set every render would invalidate every member group's own memo in
     the building for no change at all. */
  // Stage 4B: another company's design is on screen, browsed read-only. Read
  // from Context rather than taken as a prop — see BrowseModeContext.tsx.
  const browsing = useBrowsing();
  const heightIn = wallHeightFt * IN_PER_FT;
  // Sill & Header drag tool's own selection + drag-in-progress state — a
  // pure 3D-view interaction concern (mirrors how FootprintCanvas.tsx keeps
  // its own pan/zoom fully local rather than lifting it to page.tsx).
  const [selectedWindow, setSelectedWindow] = useState<{ wallId: string; slotIndex: number; story: "ground" | "second" } | null>(
    null,
  );
  const [isDraggingHandle, setIsDraggingHandle] = useState(false);
  useEffect(() => {
    if (tool3D !== "sill-header") setSelectedWindow(null);
  }, [tool3D]);
  // Only one window can be selected at a time, so one pair of refs (rather
  // than a ref per rendered slot) is enough to read each handle's own
  // dragged position back out on release.
  const sillHandleRef = useRef<Mesh>(null);
  const headerHandleRef = useRef<Mesh>(null);

  // Orbit tool re-centering (Tommy: "if you click and swipe on a panel or
  // object, then the camera orbits around that point instead" of the
  // building's own default center) — null means "use the default
  // building-center target", matching today's behavior exactly. Reset
  // whenever the Orbit tool isn't active, so a stale override from a
  // previous session doesn't linger once the user switches tools and back.
  const [orbitTargetOverride, setOrbitTargetOverride] = useState<[number, number, number] | null>(null);
  /* U1 — Reset view, for every user who has orbited themselves under the
     floor. ⚠ Deliberately NOT three's own `controls.reset()`: that restores
     the target the controls were CONSTRUCTED with (the origin), not the
     building's centre, so it would aim the camera at the corner of the world.
     `resetView` below sets the same two values the Canvas mounts with. */
  const controlsRef = useRef<React.ElementRef<typeof OrbitControls> | null>(null);
  useEffect(() => {
    if (tool3D !== "orbit") setOrbitTargetOverride(null);
  }, [tool3D]);
  // Click-vs-drag disambiguation: a plain click on a panel (no follow-up
  // drag) should be a true no-op — changing OrbitControls' own `target`
  // alone never produces a visible camera jump (it only affects where the
  // NEXT orbit gesture rotates around), so a bare click would otherwise
  // silently arm a later, unrelated gesture to behave differently than
  // expected. This ref holds the pointerdown's own screen position + the
  // clicked world point; only once real drag movement is observed does it
  // get promoted into `orbitTargetOverride` state.
  const orbitDragStartRef = useRef<{ clientX: number; clientY: number; worldPoint: [number, number, number] } | null>(null);
  /**
   * ⚠ **Did the right button MOVE before the menu fired?**
   *
   * OrbitControls pans on the right button, so a right-drag across the model
   * is a camera gesture, not a request for a panel menu. Without this, every
   * pan ended with a menu open over wherever the pointer stopped.
   *
   * The same click-vs-drag question `orbitDragStartRef` above answers for the
   * left button, and deliberately a SEPARATE ref rather than a reuse: that one
   * is cleared on pointerup, and on Windows `contextmenu` fires on the right
   * button's RELEASE — after that clear — so it would always read null here.
   * This one survives until the next right-button press.
   */
  const rightDragMovedRef = useRef(false);
  useEffect(() => {
    let startX = 0;
    let startY = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 2) return;
      startX = e.clientX;
      startY = e.clientY;
      rightDragMovedRef.current = false;
    };
    const onMove = (e: PointerEvent) => {
      /* `buttons & 2` — the right button is still held. A plain hover between
         gestures must not count as a drag. */
      if (rightDragMovedRef.current || (e.buttons & 2) === 0) return;
      if (Math.hypot(e.clientX - startX, e.clientY - startY) >= ORBIT_RETARGET_DRAG_THRESHOLD_PX) {
        rightDragMovedRef.current = true;
      }
    };
    /* Capture phase, window level: purely observing a gesture OrbitControls is
       handling at the same time, and never calling stopPropagation or
       preventDefault, so it cannot interfere with it. */
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
    };
  }, []);

  /** One handler shared by both stories' slot groups. */
  const panelContextMenuHandler = (story: "ground" | "second", wallId: string, slotIndex: number) =>
    onPanelContextMenu
      ? (e: { stopPropagation: () => void; nativeEvent: MouseEvent }) => {
          if (rightDragMovedRef.current) return; // a camera pan, not a menu
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          onPanelContextMenu(story, wallId, slotIndex, e.nativeEvent.clientX, e.nativeEvent.clientY);
        }
      : undefined;
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const start = orbitDragStartRef.current;
      if (!start) return;
      const distancePx = Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY);
      if (distancePx < ORBIT_RETARGET_DRAG_THRESHOLD_PX) return;
      setOrbitTargetOverride(start.worldPoint);
      orbitDragStartRef.current = null; // commit once per gesture, then stop tracking
    };
    const handlePointerUp = () => {
      orbitDragStartRef.current = null;
    };
    // Window-level, not on the Canvas/group itself — purely observing an
    // in-progress gesture that OrbitControls is simultaneously handling
    // for the actual rotation; never calls stopPropagation/preventDefault,
    // so it can't interfere with that.
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  const rawSlotBoxes = useMemo(() => {
    if (!footprint) return [];
    /* ⚠ Stride 3b — a bearing dividing wall's boxes are taller than every
       other box in the model. Built here rather than threaded as a fifth
       record of its own, so the feet-vs-inches conversion happens once. */
    return panelSlotBoxes3D(
      footprint,
      wallSlots,
      thicknessIn,
      wallHeightFt,
      primaryCornerIds,
      wallRunStopsByWallId,
      interiorBearingHeightFt(groundInteriorBearingWalls),
    );
  }, [footprint, wallSlots, thicknessIn, wallHeightFt, primaryCornerIds, wallRunStopsByWallId, groundInteriorBearingWalls]);
  // Built flat (nominal height for every slot) above, then split into 1-2
  // real boxes for any wall with a Mid-Wall Bond Beam — mirrors
  // secondStorySlotBoxes' own "build flat, then post-process" pattern
  // below, generalized from overriding a box's height in place to
  // splitting it into two (a beam-covered slot now needs its own Y offset
  // too, not just its own height).
  const slotBoxes = useMemo(
    () =>
      splitForMidWallBeam(
        rawSlotBoxes,
        midWallBeamsByWallId,
        heightIn,
        maxPanelHeightIn,
        spanningHeadersByWallId,
        groundInteriorBearingWalls,
      ),
    [rawSlotBoxes, midWallBeamsByWallId, heightIn, maxPanelHeightIn, spanningHeadersByWallId, groundInteriorBearingWalls],
  );

  const slotRenderData = useMemo(
    () =>
      slotBoxes.map((box) => ({
        box,
        members: membersForSlot(
          box.slot,
          thicknessIn,
          box.heightFt * IN_PER_FT,
          includeNailer,
          girtStyle,
          isSquareBalePanelization,
          squareBaleStudConfig,
          bracingStyle,
          nailerOffsetIn,
          jackStudConfig,
          standardWidthIn,
          box.midWallBandIndex !== undefined,
          /* ⚠ Keyed by WALL, with the slot's own index deciding which end it
             takes — so both stories read one record. */
          cornerPanelPlanMitre(
            wallPlanMitreByWallId[box.wallId] ?? NO_PANEL_PLAN_MITRE,
            box.slotIndex,
          ),
          seamStudXsByWallId[box.wallId]?.[box.slotIndex],
        ),
      })),
    [
      slotBoxes,
      wallPlanMitreByWallId,
      seamStudXsByWallId,
      thicknessIn,
      includeNailer,
      girtStyle,
      isSquareBalePanelization,
      squareBaleStudConfig,
      bracingStyle,
      nailerOffsetIn,
      jackStudConfig,
      standardWidthIn,
    ],
  );

  // Second story: same XZ anchor positions as the ground floor (shares its
  // footprint), just its own wall height for member geometry + a Y offset
  // by the ground floor's own top-plate height. secondStory.wallHeightFt is
  // always the NOMINAL (Truss Plate) height — a slot inside a wall's own
  // Box Beam coverage range (boxBeamCoverageByWallId, which can now cover
  // just PART of a wall's own row) gets its own box built shorter by
  // computeBoxBeamHeightDeltaIn, so wall+beam still reaches the exact same
  // shared roofline as every other slot (see sharedRoofBearingHeightIn's
  // own doc comment). panelSlotBoxes3D is called once at the nominal
  // height (so its own X-offset math sees every wall's own FULL slot list,
  // required for correct positioning), then covered boxes have their own
  // `heightFt` overridden in a light post-process pass — height is fully
  // independent of a box's X/Z position/width, so this is safe.
  const secondStoryHeightIn = secondStory ? secondStory.wallHeightFt * IN_PER_FT : 0;
  /**
   * The second story's boxes BEFORE any band splitting — one box per slot,
   * exactly what `rawSlotBoxes` is for the ground floor.
   *
   * Split out because anything that needs a slot's X/Z ANCHOR has to look it
   * up here and not in the split list: a band split can leave a slot with a
   * box of a different height, several boxes, or — when a beam consumes the
   * slot's whole height — no box at all, and a `.find` by slot index then
   * misses and the thing being anchored is silently not drawn.
   */
  const rawSecondStorySlotBoxes = useMemo(
    () =>
      footprint && secondStory
        ? panelSlotBoxes3D(
            footprint,
            secondStory.wallSlots,
            thicknessIn,
            secondStory.wallHeightFt,
            primaryCornerIds,
            wallRunStopsByWallId,
            interiorBearingHeightFt(secondStoryInteriorBearingWalls),
          )
        : [],
    [footprint, secondStory, thicknessIn, primaryCornerIds, wallRunStopsByWallId, secondStoryInteriorBearingWalls],
  );
  const secondStorySlotBoxes = useMemo(() => {
    if (!footprint || !secondStory) return [];
    const boxes = rawSecondStorySlotBoxes;
    const splitBoxes = splitForMidWallBeam(
      boxes,
      secondStoryMidWallBeamsByWallId,
      secondStory.wallHeightFt * IN_PER_FT,
      maxPanelHeightIn,
      secondStorySpanningHeadersByWallId,
      secondStoryInteriorBearingWalls,
    );
    if (Object.keys(boxBeamCoverageByWallId).length === 0) return splitBoxes;
    const heightDeltaFt = computeBoxBeamHeightDeltaIn(boxBeamSizeId) / IN_PER_FT;
    // Roofline Box Beam always shortens from the very top of the row — only
    // ever applies within whichever band actually reaches the story's own
    // ceiling (isTopmostBand — see splitForMidWallBeam's own doc comment).
    return splitBoxes.map((box) =>
      box.isTopmostBand && isSlotBoxBeamCovered(box.slotIndex, boxBeamCoverageByWallId[box.wallId])
        ? { ...box, heightFt: box.heightFt - heightDeltaFt }
        : box,
    );
  }, [
    footprint,
    secondStory,
    rawSecondStorySlotBoxes,
    secondStoryMidWallBeamsByWallId,
    secondStorySpanningHeadersByWallId,
    secondStoryInteriorBearingWalls,
    boxBeamCoverageByWallId,
    boxBeamSizeId,
    maxPanelHeightIn,
  ]);
  const secondStorySlotRenderData = useMemo(
    () =>
      secondStorySlotBoxes.map((box) => ({
        box,
        // Each box already carries its own real height (see above) — a
        // covered wall's own boxes are shorter than secondStoryHeightIn.
        members: membersForSlot(
          box.slot,
          thicknessIn,
          box.heightFt * IN_PER_FT,
          includeNailer,
          girtStyle,
          isSquareBalePanelization,
          squareBaleStudConfig,
          bracingStyle,
          nailerOffsetIn,
          jackStudConfig,
          standardWidthIn,
          box.midWallBandIndex !== undefined,
          /* ⚠ Keyed by WALL, with the slot's own index deciding which end it
             takes — so both stories read one record. */
          cornerPanelPlanMitre(
            wallPlanMitreByWallId[box.wallId] ?? NO_PANEL_PLAN_MITRE,
            box.slotIndex,
          ),
        ),
      })),
    [
      secondStorySlotBoxes,
      wallPlanMitreByWallId,
      thicknessIn,
      includeNailer,
      girtStyle,
      isSquareBalePanelization,
      squareBaleStudConfig,
      bracingStyle,
      nailerOffsetIn,
      jackStudConfig,
      standardWidthIn,
    ],
  );

  // The roofline's own base height (sum of every story's own wall height —
  // same semantics as page.tsx's own `roofBaseHeightIn`, and provably
  // identical: `wallHeightFt`/`secondStory` here ARE page.tsx's
  // `stories[0].wallHeightFt`/`stories[1]`). Both the gable cap and the
  // roof-bearing member anchor off this.
  const roofBaseHeightIn = heightIn + secondStoryHeightIn;
  // The shared roofline/eave reference every wall agrees on, regardless of
  // which roof-bearing member any individual wall actually uses (Tommy:
  // "the roof lines needs to be respected" — a box-beam wall's own panel
  // row is built shorter to still reach this same height, see the
  // per-wall secondStoryPanelHeightIn logic below). Always the Truss
  // Plate's own (shorter) assembly height. Only relevant/rendered when
  // `roofEnabled`.
  const sharedRoofBearingHeightIn = computeSharedRooflineBearingHeightIn();

  /** The gable row's own base — hoisted out of `gableRenderData` on
   *  2026-12-07 so the RAKED TRUSS PLATE anchors at exactly the height the
   *  row it sits on does. Two copies of this expression would be two
   *  anchors that agree until one of them is edited. */
  const gableEaveHeightIn = roofBaseHeightIn + (roofEnabled ? sharedRoofBearingHeightIn : 0);

  // Real per-wall Gable End Panel tiles (page.tsx's own `gableTilesByWallId`
  // — the same data the Panel Fabrication pages use). Each tile sits on TOP
  // of the roof-bearing member (when one exists), not at the raw eave line,
  // so the two don't interpenetrate — a real stacking interaction neither
  // WallElevationDiagram's own 2D SVG nor anything else resolves today, since
  // roof-bearing has never been drawn alongside gable anywhere until now.
  const gableRenderData = useMemo(() => {
    if (!footprint) return [];
    // The real "eave" reference every tile's own leftEdgeHeightIn/
    // rightEdgeHeightIn is absolute relative to (page.tsx's own
    // gableEaveHeightIn) — flush with the TOP of the roof-bearing member,
    // not the bare wall-top-plate height. Subtracting anything else here
    // would offset every gable panel's own LOCAL geometry by the roof-
    // bearing member's thickness, even though gableBaseYFt (the group's
    // own world-space anchor) already accounts for it correctly.
    const gableBaseYFt = gableEaveHeightIn / IN_PER_FT;
    const result: {
      wallId: string;
      tileIndex: number;
      anchorX: number;
      anchorZ: number;
      rotationRad: number;
      members: PanelMember[];
      widthFt: number;
      heightFt: number;
      /** ⚠ The tile's two REAL edge heights, in the order the roofline
       * gives them — the box views draw the trapezoid from these rather
       * than squaring the tile off at `heightFt`, which is the taller of the
       * two and so overstates one side. Equal on a flat-topped tile. */
      leftHeightFt: number;
      rightHeightFt: number;
      depthFt: number;
      /** ⚠ In FEET, for the simplified box — the framed view reads the cut off
       *  the members themselves. */
      planMitreFt?: { startExtFt: number; startIntFt: number; endExtFt: number; endIntFt: number };
      isSafetyGap: boolean;
      verticalGapHeightFt: number;
    }[] = [];
    for (const [wallId, tiles] of Object.entries(gableTilesByWallId)) {
      const wall = footprint.walls.find((w) => w.id === wallId);
      if (!wall || tiles.length === 0) continue;
      const axis = wallAxis(footprint, wall);
      /* One roof plane over the whole facet, so one number for every tile
         on it — see `gableCrossRiseInByWallId`. */
      const crossRiseIn = gableCrossRiseInByWallId[wallId] ?? 0;
      tiles.forEach((tile, tileIndex) => {
        const offsetFt = tile.xStartIn / IN_PER_FT;
        /* ⚠ This tile's own plan mitre — keyed by the SAME negative slot
           index `panelInstances.ts` gives a gable tile, so the model and the
           shop sheet cannot disagree about which tile is the corner one. */
        const planMitreIn =
          gablePlanMitreByTile[`${wallId}|${-(tileIndex + 1)}`] ?? NO_PANEL_PLAN_MITRE;
        // Pass leftLocalIn/rightLocalIn straight through in this same
        // order — NOT min/max'd — so a tile whose real roofline falls
        // left-to-right (e.g. one to the right of a peak) builds correctly
        // mirrored, instead of always assuming the low edge is on the left.
        /* ⚠ THE LIFT IS READ FROM THE SAME FUNCTION THE ROOF'S ANCHOR USES,
           with the same depth and the same pitch, so a gable's top plate
           finishes flush with the roof's top surface by construction rather
           than by two pieces of trigonometry agreeing.

           It is applied HERE and nowhere upstream: the tile's two edge
           heights are the roof's UNDERSIDE, which is what every pitch and
           truss derivation in page.tsx reads off them. Folding it in broke
           the pitch readout once already.

           ⚠ Clamped to the Gable End Panel's own fabrication maximum, which
           `buildGablePanelMembers` enforces by THROWING — and a throw in
           here takes the whole viewport, not one panel. page.tsx already
           leaves room for the lift when it caps; this is the belt to that
           braces, because the two use different pitches on a flat-top
           roofline. */
        /* ⚠ FALLS BACK TO THE TILE'S OWN RAKE when no pitch prop arrives,
           because a missing pitch used to make the lift silently ZERO — the
           gable then stopped at the roof's underside and read as *"still not
           tall enough"*. `roofPitchIn12` comes from `roofTrussLayoutContext`,
           which withholds itself on several shapes; the rake a gable tile is
           already cut to IS the roof's pitch, so it is the right answer and
           not a guess. */
        const appliedLiftIn = gableTileRoofTopLiftIn(
          tile,
          gableRowTopMode,
          thicknessIn,
          roofPitchIn12,
          gableEaveHeightIn,
          GABLE_PANEL_MAX_HEIGHT_IN,
        );
        const leftLocalIn = tile.leftEdgeHeightIn + appliedLiftIn - gableEaveHeightIn;
        const rightLocalIn = tile.rightEdgeHeightIn + appliedLiftIn - gableEaveHeightIn;
        /* ⚠ **`Math.max` OF THE TWO EDGES IS NO LONGER THE TOP.** A column
           tile straddling the ridge carries it in `apexHeightIn`, and the
           ridge is the tallest point on the tile by definition — see
           `GableTiledPanel.apexXIn`. Reading only the edges would size the
           panel, its straw volume and its box short by half the tile's width
           times the pitch. */
        const apexLocalIn =
          tile.apexHeightIn === undefined ? undefined : tile.apexHeightIn + appliedLiftIn - gableEaveHeightIn;
        const tallerLocalIn = Math.max(leftLocalIn, rightLocalIn, apexLocalIn ?? Number.NEGATIVE_INFINITY);
        let members: PanelMember[];
        if (tile.isColumn) {
          // Real, fabricable structural Column Panel (Tommy: "panels/beam"
          // mode) — reuses the SAME builder a normal ground-level column
          // already uses, just at this tile's own local height (flat top,
          // leftLocalIn === rightLocalIn by construction — see
          // computeGableTiledRow's own columnReservationWidthIn doc
          // comment) instead of a full story height.
          /* ⚠ `tile.widthIn`, not the nominal 25.5in — the same correction
             the wall-slot column case above carries. A gable column's
             reservation comes from `columnReservationWidthIn`, which the
             caller supplies; building a fixed width inside it would leave
             the same open strip. */
          /* ⚠ **THE GABLE PEAK PANEL, five-sided when the ridge is inside
             it** — his shape, from his own SketchUp drawings on 2026-11-13:
             a flat-topped Column Panel with tapered 2x4 wedges on its top
             deck and a plumb-cut plywood lid over each slope.

             ⚠ **This was `buildColumnStyleMembers`, and that was a second
             defect of its own** — found by the session that was briefed on
             this before his sketches landed. A column in the gable row IS a
             Gable Peak Panel; page.tsx has built it as one, with its furring
             box and its two 2x6 packs, since 2026-11-12. So this view was
             drawing a plain Column Panel for a part the shop sheet describes
             with a box and four 2x6s in it — AND drawing it with the LEGACY
             girt style while every other panel in this same function honours
             the project's. Both follow from calling the same builder page.tsx
             calls, which is what this now does.

             ⚠ `appliedLiftIn` is this view's own "how far below the panel's
             top the roofline sits". These heights are the LIFTED ones and the
             ridge beam belongs under the roof deck rather than up inside its
             thickness; page.tsx derives the same number from the roof's pitch
             (`gablePeakRooflineBelowTopIn`), and here the lift that was
             actually applied is the honest answer, clamping included. */
          const edgeTopLocalIn = Math.min(leftLocalIn, rightLocalIn);
          const gablePeakTop =
            apexLocalIn === undefined || tile.apexXIn === undefined
              ? undefined
              : {
                  apexOffsetXIn: tile.apexXIn - tile.xStartIn,
                  leftRiseIn: leftLocalIn - edgeTopLocalIn,
                  apexRiseIn: apexLocalIn - edgeTopLocalIn,
                  rightRiseIn: rightLocalIn - edgeTopLocalIn,
                };
          members = buildGablePeakPanelMembers(
            thicknessIn,
            /* ⚠ The EDGE, not the ridge, once there is a ridge to carry: the
               profile above holds the rest of the shape. With no apex the two
               are the same number and this is the flat-topped panel exactly
               as before. */
            gablePeakTop ? edgeTopLocalIn : tallerLocalIn,
            includeNailer,
            girtStyle,
            tile.widthIn,
            appliedLiftIn,
            gablePeakTop,
          );
        } else if (tile.isWindow) {
          // Gable window (Tommy: "add an option to click-edit gable end
          // panels to become window gable end panels... this is just a
          // small version of an inclined panel that should follow all of
          // inclined panel dynamics. the only difference is that it uses
          // the top of the RO below it as its slot. dont forget jack
          // studs") — 2 pieces, both reused builders, no new shapes:
          // jack studs + sill from buildOpeningAssemblyMembers (its own
          // header discarded — the upper gable cap takes that structural
          // role instead), plus a second, smaller buildGablePanelMembers
          // call for the cap, shifted up by the window's own RO-top.
          /* ───────────────────────────────────────────────────────────
             ⚠ **HIS OWN DESCRIPTION, 2026-11-15, AND IT IS SIMPLER THAN WHAT
             WAS HERE:**

             > *"the only difference between a regular tilted top gable panel
             > and a tilted top gable window is that the bottom plate on the
             > window panel is raised up and plywood jack studs placed under
             > it. the truss plate detail becomes the sill."*

             So there is **no new part and no header body**. The gable panel is
             the SAME panel — same sloped top, same girts, same everything —
             standing on two jack studs instead of on the plate, and the
             opening is the space they leave beneath it.

             ⚠ **THE TRUSS PLATE IS THE SILL.** Nothing is fabricated for it.
             This path used to build sill runs and start the jack studs a sill
             height up, so the opening floated above the row's own base — which
             is the thing his earlier *"bottom edge is just the truss plate"*
             had already ruled out. `buildOpeningAssemblyMembers` still does
             the work; it is simply given a zero sill and asked to start at 0.
             ─────────────────────────────────────────────────────────── */
          const windowHeightIn = tile.windowHeightIn ?? standardWindowHeightDefaultIn.value;
          /* ⚠ **THE PANEL COMES FIRST NOW — Tommy, 2026-11-19.** This used to
             be `roTopZIn = windowHeightIn` flat, so the opening took its full
             height and the gable panel above it got the leftovers, which on a
             shed Tiny House was 3.2in at the tile's short edge. `gableWindowFit`
             owns the decision for all three drawings: the panel keeps 16in at
             its SHORT edge and the opening is what is left under it. */
          /* ⚠ **AND IT IS ASKED ON THE ROOFLINE, NOT ON THE LIFTED TOP —
             2026-11-23.** `leftLocalIn`/`rightLocalIn` carry `appliedLiftIn`,
             which is this view's own business: it raises a gable panel's top
             plate so it finishes flush with the roof's TOP surface. Handing
             those to `gableWindowFit` made this view answer a different
             question from the other two, which read the tile's own edges
             (`panelInstances`: `tile.leftEdgeHeightIn - gableEaveHeightIn`).

             The lift is ~16 3/8in on a 4:12 roof at 15.5in, and it lands on
             BOTH edges, so the short edge looks a lift taller than it is and
             the opening is allowed to grow into room that is roof thickness
             rather than panel. Measured on the Tiny House's east gable window
             (tile rising 62.75in / 52.75in above the eave): the elevation and
             the shop sheet put its head at **36.75in** and this view put it at
             **48in** — an opening 11 1/4in taller than the one being
             fabricated, with the panel above it reshaped to match.

             ⚠ **The unlifted basis is the right one and that is already on
             record** — `seedGableWindows`' own guard judges tiles on it, and
             `gableWindowRooflineReviewEntries` in page.tsx exists to say why
             the lifted basis is the wrong one to judge a window on.

             ⚠ **The CAP still measures lifted**, below: where the opening's
             head goes is a fabrication question every drawing must answer the
             same way, but how tall the panel over it is drawn is this view's
             own, and it has to reach the lifted roofline like every other
             tile in the row or it would leave the gap his 2026-11-19 note was
             about. Two different questions, two different bases, on purpose. */
          const fit = gableWindowFit(
            tile.leftEdgeHeightIn - gableEaveHeightIn,
            tile.rightEdgeHeightIn - gableEaveHeightIn,
            windowHeightIn,
          );
          const roTopZIn = fit.roTopZIn;
          const lowerMembers = buildOpeningAssemblyMembers(
            tile.widthIn,
            thicknessIn,
            "window",
            jackStudConfig,
            0,
            roTopZIn,
            0,
            0,
            [],
            includeNailer,
          ).filter((m) => !m.memberId.startsWith("header_"));
          /* ⚠ **`null` HERE INSTEAD OF A CRASH.** A window in a short gable
             tile clamped BOTH cap edges to 0 and handed the builder a panel
             of no height, which it refuses by THROWING — inside this render,
             so it took the viewport, not the panel. See
             `gableWindowCapHeightsIn`, which owns that decision and is
             tested. A window whose head reaches its own roofline simply has
             no gable material above it. */
          /* ⚠ Still asked, and now it should essentially never refuse: a
             window that does not fit is refused by `gableWindowFit` above,
             which measures the short edge. This stays as the fabrication-level
             floor — can the builder physically return members — because the
             two questions are genuinely different and the cheaper one is not
             a substitute for the other. */
          const cap = fit.fits
            ? gableWindowCapHeightsIn(leftLocalIn, rightLocalIn, roTopZIn, GABLE_PANEL_MIN_HEIGHT_IN)
            : ({ kind: "none", exceedsRooflineIn: 0 } as const);
          /* ⚠ **`shiftMembersZIn`, NOT a `zIn` bump — this was torn in half
             until 2026-12-02.** A gable panel's corner studs, centre nailer
             and raked top plate carry their real geometry in
             `trapezoidCornersIn` (plus `trapezoidFarCornersIn` for a dual
             bevel); only its plain boxes live at `position.zIn`, and
             `shiftMembersZIn` is the one thing that knows all of them.
             Raising the cap by writing `zIn` alone
             therefore moved the raised bottom plate and the girts to the
             rough-opening head and left every shaped member standing at the
             gable row's own base. Measured on the Tiny House's WEST gable
             (tile BC_1, RO head 33 1/2in above the row): bottom plate at
             155.71in and girt at 183.18in, against corner studs at 123.00in
             and a top plate at 152.72in — a girt 19in ABOVE the plate it is
             supposed to hang under, which is his *"gable window panels on the
             east and west sides are still not spotted correctly."* */
          const capMembers =
            cap.kind === "none"
              ? []
              : shiftMembersZIn(
                  buildGablePanelMembers(
                    tile.widthIn,
                    thicknessIn,
                    cap.leftIn,
                    cap.rightIn,
                    includeNailer,
                    girtStyle,
                    crossRiseIn,
                    planMitreIn,
                  ),
                  roTopZIn,
                );
          members = [...lowerMembers, ...capMembers];
        } else {
          members = tile.isSafetyGap
            ? /* ⚠ A GABLE gap is a flat 3/4in BY DECISION, so no
                 `safetyGapSheetThicknessIn` here — `GABLE_SAFETY_GAP_WIDTH_IN`
                 is 0.75 at every segment length, and whether a short gable
                 segment wants the wall's 1/2in is an open item in the spec
                 ("Does a GABLE row's short segment want a 1/2in gap?"). Do not
                 "align" this with the wall case above without that decision. */
              buildSafetyGapMembers(thicknessIn, tallerLocalIn)
            : buildGablePanelMembers(
                tile.widthIn,
                thicknessIn,
                leftLocalIn,
                rightLocalIn,
                includeNailer,
                girtStyle,
                crossRiseIn,
                planMitreIn,
              );
        }
        // A vertical safety-gap filler (Tommy: "an ability to put a safety
        // gap inbetween the truss bottom and the gable end top") stacks
        // directly above this (now always flat, when a gap exists) tile's
        // own top, up to the true roofline — additive, not a replacement.
        // leftLocalIn === rightLocalIn whenever a gap exists
        // (capGableTileHeights's own guarantee), so either works as the
        // flat top's own Z-offset.
        if (tile.verticalGapIn) {
          members.push(
            ...shiftMembersZIn(
              buildVerticalGapFillerMembers(tile.widthIn, thicknessIn, tile.verticalGapIn.leftIn, tile.verticalGapIn.rightIn),
              leftLocalIn,
            ),
          );
        }
        result.push({
          wallId,
          tileIndex,
          anchorX: axis.startXFt + axis.dirX * offsetFt,
          anchorZ: axis.startZFt + axis.dirZ * offsetFt,
          rotationRad: axis.rotationRad,
          members,
          widthFt: tile.widthIn / IN_PER_FT,
          heightFt: tallerLocalIn / IN_PER_FT,
          /* A column tile and a safety gap are flat-topped by construction,
             so both edges read the taller height; everything else keeps its
             own roofline, unmirrored, the same way `members` above does. */
          leftHeightFt: (tile.isColumn || tile.isSafetyGap ? tallerLocalIn : leftLocalIn) / IN_PER_FT,
          rightHeightFt: (tile.isColumn || tile.isSafetyGap ? tallerLocalIn : rightLocalIn) / IN_PER_FT,
          depthFt: thicknessIn / IN_PER_FT,
          isSafetyGap: !!tile.isSafetyGap,
          verticalGapHeightFt: Math.max(tile.verticalGapIn?.leftIn ?? 0, tile.verticalGapIn?.rightIn ?? 0) / IN_PER_FT,
          /* ⚠ The same cut the members carry, in feet, so the SIMPLIFIED box
             agrees with the framed one — and the simplified view is the one
             you look at to see a corner. */
          ...(planMitreIn === NO_PANEL_PLAN_MITRE
            ? {}
            : {
                planMitreFt: {
                  startExtFt: planMitreIn.startExtIn / IN_PER_FT,
                  startIntFt: planMitreIn.startIntIn / IN_PER_FT,
                  endExtFt: planMitreIn.endExtIn / IN_PER_FT,
                  endIntFt: planMitreIn.endIntIn / IN_PER_FT,
                },
              }),
        });
      });
    }
    return result.map((r) => ({ ...r, anchorYFt: gableBaseYFt }));
  }, [footprint, gableEaveHeightIn, gableRowTopMode, gableCrossRiseInByWallId, gablePlanMitreByTile, gableTilesByWallId, roofPitchIn12, thicknessIn, includeNailer, girtStyle, jackStudConfig]);

  /**
   * ⚠⚠ **THE RAKED TRUSS PLATE, PLACED — his spine over the gable row.**
   *
   * > *"a 2x4 above the outer wythe and a 2x4 above the interior wythe both
   * > laying flat with a 3/4-in piece of plywood on top ... they just simply
   * > are slanted lined up flush where they meet the panel and then run wild
   * > wherever they go. At the top of the 3/4 in member of the truss plate
   * > may lie the roof panels."* — Tommy, 2026-12-07
   *
   * Per FACET, not per panel, which is `rakedTrussPlateMembers`' own
   * convention and the level plate's: *"run wild wherever they go"* plus
   * *"a spine holding all of the panels together"* means the plate's length
   * is the wall's run.
   *
   * ⚠ **THE ROOF DOES NOT MOVE.** The plate occupies the band the gable row
   * gave up in `gableRowTopMode === "under-truss-plate"`, and its TOP face is
   * the roof's underside. Both sides read `rakedTrussPlatePlumbHeight*` for
   * the same plane, so the junction is flush by construction rather than by
   * two pieces of trigonometry agreeing — measured 2026-12-07 at **2.3717in
   * on every facet and every ridge half of both octagons**, because the plane
   * is the roof and the roof is one pitch.
   *
   * ⚠ **Anchored at the EAVE**, like every gable tile, because the run's
   * `leftTopIn`/`rightTopIn` are heights above it.
   *
   * ⚠ **Drawn as real boards in BOTH views on purpose.** A simplified box
   * is drawn from a flat bottom and a sloped top; this assembly's bottom
   * rakes too, so a box would misreport the one face that matters — the
   * gable row's top, which is what it lands on. Three boards per run is not
   * what the simplified view exists to avoid.
   */
  const rakedTrussPlateRenderData = useMemo(() => {
    const out: {
      wallId: string;
      runIndex: number;
      anchorX: number;
      anchorZ: number;
      rotationRad: number;
      members: PanelMember[];
    }[] = [];
    if (!footprint || !roofEnabled || gableRowTopMode !== "under-truss-plate") return out;
    for (const [wallId, facet] of Object.entries(gableRooflineByWallId)) {
      /* ⚠ No row, no plate. A facet whose roofline is shorter than a
         buildable tile gets no gable row at all (`tallerAboveEaveIn >
         GABLE_PANEL_MIN_HEIGHT_IN`), and a plate spanning thin air above a
         plain wall is worse than none. */
      if (!(gableTilesByWallId[wallId]?.length ?? 0)) continue;
      const wall = footprint.walls.find((w) => w.id === wallId);
      if (!wall) continue;
      const axis = wallAxis(footprint, wall);
      planRakedTrussPlateRuns(facet).forEach((run, runIndex) => {
        const offsetFt = run.fromXIn / IN_PER_FT;
        out.push({
          wallId,
          runIndex,
          anchorX: axis.startXFt + axis.dirX * offsetFt,
          anchorZ: axis.startZFt + axis.dirZ * offsetFt,
          rotationRad: axis.rotationRad,
          members: rakedTrussPlateMembersFor(run, thicknessIn).members,
        });
      });
    }
    return out;
  }, [footprint, roofEnabled, gableRowTopMode, gableRooflineByWallId, gableTilesByWallId, thicknessIn]);
  /* ⚠ `standardWidthIn` left this dep list on 2026-11-15: it was read only
     by the `computeOpeningGeometry` call a gable window used to make to
     find its sill run, and a gable window has no sill. */

  // 1-3 real roof-bearing (truss plate/box beam) segments per wall (see
  // computeRoofBearingSegments) — a wall with partial Box Beam coverage
  // gets its own Truss Plate remainder segment(s) on either side, each
  // sized to its own real length — same member builders the Panel
  // Fabrication pages already use, just placed in world space here. Box
  // beam is a per-wall/per-section choice now (boxBeamCoverageByWallId),
  // not automatic once secondStory exists.
  const roofBearingRenderData = useMemo(() => {
    if (!footprint || !roofEnabled) return [];
    const result: {
      wallId: string;
      segmentIndex: number;
      anchorX: number;
      anchorZ: number;
      anchorYIn: number;
      rotationRad: number;
      members: PanelMember[];
      widthFt: number;
      heightFt: number;
      depthFt: number;
    }[] = [];
    for (const wall of footprint.walls) {
      const axis = wallAxis(footprint, wall);
      const slots = secondStory?.wallSlots[wall.id] ?? [];
      // A roof-bearing plate sits on TOP of this wall's panels, so where
      // there are no panels there is no plate — the span is the BUILT run,
      // not the raw wall (Stage 3).
      //
      // **`startXIn` is RUN-relative in both branches, and the stop is
      // added once at the anchor below.** `computeRoofBearingSegments`
      // measures from the slot run's own origin, not from the wall's true
      // corner, so the multi-story branch shrinks for free in LENGTH but
      // not in POSITION: with a start stop the run begins further along the
      // wall and the beam would be drawn that far back, overlapping the
      // unbuilt span and falling short at the far end. Making the
      // single-story branch run-relative too keeps the two symmetric, so
      // the shift can be applied in exactly one place instead of being
      // baked into one branch and missing from the other.
      // `builtWallSpan`, not a local clamp against the raw length: a stop is
      // clamped against the TILING length, and clamping it here against the
      // raw one instead left this view disagreeing with page.tsx's own
      // fabrication groups by up to a wall thickness on a butting wall.
      const rawLengthIn = wall.lengthFt * IN_PER_FT;
      const runStop = builtWallSpan(rawLengthIn, wallTilingLengthInByWallId?.[wall.id] ?? rawLengthIn, wallRunStopsByWallId?.[wall.id]);
      const builtLengthIn = runStop.builtLengthIn;
      const segments = secondStory
        ? computeRoofBearingSegments(slots, boxBeamCoverageByWallId[wall.id])
        : // A wall built to zero gets NO plate at all, not a zero-length
          // one — `computeRoofBearingSegments` already returns [] for an
          // empty run, and this branch has to agree with it.
          builtLengthIn > 0
          ? [{ kind: "truss-plate" as const, startXIn: 0, lengthIn: builtLengthIn }]
          : [];
      segments.forEach((seg, segmentIndex) => {
        const hasBoxBeam = seg.kind === "box-beam";
        const members = hasBoxBeam
          ? buildBoxBeamMembers(seg.lengthIn, thicknessIn, boxBeamSizeId)
          : buildTrussPlateMembers(seg.lengthIn, thicknessIn);
        const assemblyHeightIn = hasBoxBeam ? computeBoxBeamAssemblyHeightIn(boxBeamSizeId) : sharedRoofBearingHeightIn;
        // A box-beam segment's own row is built shorter (see
        // secondStorySlotBoxes above) so the beam itself must anchor lower
        // by that exact same delta — its own top still reaches
        // roofBaseHeightIn (the shared roofline), same as a Truss Plate
        // segment.
        const anchorYIn = hasBoxBeam ? roofBaseHeightIn - computeBoxBeamHeightDeltaIn(boxBeamSizeId) : roofBaseHeightIn;
        // Run-relative segment position + where the run itself starts. Only
        // the run STOP is added here: a wall that butts a longer neighbour
        // has its slots start `thicknessIn` in as well, and this anchor has
        // always ignored that. That is a PRE-EXISTING, RENDER-ONLY offset on
        // butting walls, unrelated to Stage 3 and deliberately not changed
        // here — fixing it would move the roof-bearing render on every
        // existing two-story project. Still open; noted rather than silently
        // left.
        //
        // **Not to be confused with the plate's CUT LENGTH**, which is a
        // different question with a different answer. This memo's `widthFt`
        // comes from `seg.lengthIn` and never reaches a fabrication sheet;
        // the sheet is cut by `roofBearingFabricationGroups`, and Tommy
        // settled on 2026-09-25 that it correctly spans the full wall line
        // because top plates LAP AT THE CORNERS. The two got conflated once.
        const offsetFt = (seg.startXIn + runStop.startStopIn) / IN_PER_FT;
        result.push({
          wallId: wall.id,
          segmentIndex,
          anchorX: axis.startXFt + axis.dirX * offsetFt,
          anchorZ: axis.startZFt + axis.dirZ * offsetFt,
          anchorYIn,
          rotationRad: axis.rotationRad,
          members,
          widthFt: seg.lengthIn / IN_PER_FT,
          heightFt: assemblyHeightIn / IN_PER_FT,
          depthFt: thicknessIn / IN_PER_FT,
        });
      });
    }

    /**
     * ⚠ **AND THE PLATE ON EVERY DIVIDING WALL THAT CARRIES THE ROOF — B34
     * stride 3b, 2026-11-18.** His answer: *"A truss plate, like an exterior
     * wall"*.
     *
     * A second loop rather than a branch, for the same reason the slot boxes
     * have one: everything above is about the outline — the wall axis walked
     * off two corners, the built run, the run stop, the box-beam choice. An
     * interior wall has its own two points and one segment.
     *
     * ⚠ **It anchors at `roofBaseHeightIn + aboveStoryIn`, not at
     * `roofBaseHeightIn`.** That is the whole difference between this plate
     * and an eave wall's: the roof over a ridge or purlin wall is higher than
     * the eave by exactly the rise its panels were built taller by, so the
     * plate rides up with them. Anchored at the shared roofline instead, it
     * would be drawn buried in the middle of the wall it is meant to cap.
     */
    /* Which story's record applies is settled the same way page.tsx settles
       it: the roof bears on the TOP story, so a two-story building's plates
       ride on the second story's copy of these walls. Exactly one of the two
       records is ever non-empty. */
    const plateByWallId = secondStory ? secondStoryInteriorBearingWalls : groundInteriorBearingWalls;
    for (const wall of footprint.interiorWalls ?? []) {
      const build = plateByWallId[wall.id];
      if (!build) continue;
      const lengthIn = wallFabricationLengthIn(wall);
      if (!(lengthIn > 0)) continue;
      const dx = wall.end.x - wall.start.x;
      const dz = wall.end.y - wall.start.y;
      const length = Math.hypot(dx, dz) || 1;
      const dir = { x: dx / length, z: dz / length };
      /* Straddling the stored line, exactly as the wall's own boxes do — see
         `panelSlotBoxes3D`'s interior loop. */
      const across = { x: -dir.z, z: dir.x };
      const depthFt = thicknessIn / IN_PER_FT;
      result.push({
        wallId: wall.id,
        segmentIndex: 0,
        anchorX: wall.start.x - (across.x * depthFt) / 2,
        anchorZ: wall.start.y - (across.z * depthFt) / 2,
        anchorYIn: roofBaseHeightIn + build.aboveStoryIn,
        rotationRad: Math.atan2(dz, dx),
        members: buildTrussPlateMembers(lengthIn, thicknessIn),
        widthFt: lengthIn / IN_PER_FT,
        heightFt: sharedRoofBearingHeightIn / IN_PER_FT,
        depthFt,
      });
    }
    return result;
  }, [
    footprint,
    roofEnabled,
    secondStory,
    groundInteriorBearingWalls,
    secondStoryInteriorBearingWalls,
    boxBeamCoverageByWallId,
    boxBeamSizeId,
    thicknessIn,
    sharedRoofBearingHeightIn,
    roofBaseHeightIn,
    // Read at the top of this memo (Stage 3). Missing, a single-story
    // building kept drawing its truss plate at FULL length across an
    // unbuilt span until something unrelated invalidated the memo — the
    // exact failure this stage exists to prevent, relocated one layer up.
    // `rawSlotBoxes` lists it, so the panels moved and the plate did not.
    wallRunStopsByWallId,
    wallTilingLengthInByWallId,
  ]);

  // Bale Foundation's own rim rings + field stacks (Tommy: "the default
  // option is the double 2x6 + 1.5in gap 'bale foundation'") — purely
  // additive, anchored entirely below the wall's own existing Z=0 (see
  // baleFoundationTopFaceZIn's own doc comment), so nothing about existing
  // wall/roof placement changes. Each ring segment/field line becomes one
  // positioned group, same "anchor at the segment's own start point,
  // rotate by -rotationRad" convention roofBearingRenderData uses.
  /* The floor and roof decks, placed the same way the bale foundation's
     framing is: one group per panel, anchored in plan, with its members drawn
     in the panel's own frame.

     ⚠ A panel's members are built AS FABRICATED — lying in the compressor
     table, so the panel's own Z is its span, the same axis a wall panel uses
     for its height. Installing a floor means tipping it flat, which is the
     inner group's job below. Nothing bakes that into the members, because the
     shop drawing has to keep showing the panel the way it is built. */
  /* ⚠ ONE takeoff, read by the view AND by every document — see
     `computeDeckPanelTakeoff`. This view used to plan its own panels here:
     per plane, inset at the gables, span up the real slope, with the column
     girts in the floor. The Shop Fabrication pages planned a different set,
     flat and girtless, off the footprint's own span. Both were live, so the
     sheet a builder cut from described a panel the view never drew.

     Kept in its own memo, separate from the render mapping below, so that
     toggling a view switch does not re-plan the building. */
  const deckTakeoff = useMemo(
    () =>
      computeDeckPanelTakeoff({
        footprint,
        depthIn: thicknessIn,
        /* ⚠ Half the standard wall width — so the decks this view draws move
           with the Standard width dial exactly as the walls do, and a deck
           seam keeps landing under a wall panel's edge or its centre nailer.
           Before 2026-11-19 this view planned its decks at a hardcoded 24in
           while the walls followed the dial. */
        fieldPanelWidthIn: deckFieldWidthForStandardWidthIn(standardWidthIn),
        roofForm,
        roofPitchIn12,
        roofEaveHeightFt,
        roofTallSideNorth,
        roofGableEndInsetIn,
        /* ⚠ **The girts under the rough openings come from the TAKEOFF, not
           from this view** — his 2026-12-03 ask, derived in the one place
           both the drawing and the sheet read. Passing the slots is all this
           view has to do; working the stations out here would be the second
           plan `computeDeckPanelTakeoff` exists to have ended. */
        wallSlotsByWallId: wallSlots,
        primaryCornerIds,
        ...(leastAccessibleCorner ? { leastAccessibleCorner } : {}),
      }),
    [footprint, thicknessIn, standardWidthIn, roofForm, roofPitchIn12, roofEaveHeightFt, roofTallSideNorth, roofGableEndInsetIn, wallSlots, primaryCornerIds, leastAccessibleCorner],
  );

  const deckRenderData = useMemo(() => {
    if (!showFloorPanels && !showRoofPanels) return [];
    const groupByKey = new Map(deckTakeoff.groups.map((g) => [g.key, g]));
    /* ⚠ Half the roof is see-through so a new project shows the inside of the
       building rather than a lid. Applied as each member's own
       `opacityOverride`, which the renderer already honours, rather than as a
       whole-group material — so the framing still reads as framing through it
       instead of becoming a flat ghost.

       One entry per roof plane, in plane order, which is what this used to be
       handed as `roof.planes`.

       ⚠ **DEDUPED SINCE B34 STRIDE 3c.** A plane with an interior wall under
       it is now several RUNS rather than one, so a straight map over runs
       listed the same facing twice and this stopped being "one entry per
       plane" the moment a Multiplex was drawn. `defaultTransparentRoofFacing`
       happens not to care, which is exactly why it is worth fixing here
       rather than relying on that. */
    const roofFacings = [
      ...new Set(deckTakeoff.runs.flatMap((r) => (r.kind === "roof" && r.facing ? [r.facing] : []))),
    ].map((facing) => ({ facing }));
    const seeThroughFacing = roofDeckSolid ? null : defaultTransparentRoofFacing(roofFacings);

    return deckTakeoff.instances.flatMap((instance) => {
      if (instance.kind === "floor" ? !showFloorPanels : !showRoofPanels) return [];
      const group = groupByKey.get(instance.groupKey);
      if (!group) return [];
      return [
        {
          id: instance.id,
          kind: instance.kind,
          anchorX: instance.world.anchorX,
          anchorZ: instance.world.anchorZ,
          anchorYFt: instance.world.anchorYFt,
          rotationRad: instance.world.rotationRad,
          tiltRad: instance.world.tiltRad,
          /**
           * ⚠ The panel's own SILHOUETTE for the box and membrane views — its
           * real outline in (depth, span), not three extents.
           *
           * It was three extents, and a box drawn from them stopped matching
           * the panel the moment its ends became plumb cuts: *"the roof panel
           * is not the same shape as the 3d frames, it doesn't land right and
           * is squared off wrong"* / *"a weird inclined toe up"* (Tommy,
           * 2026-10-31). The box kept the corners the cuts removed.
           *
           * Both views now extrude the SAME outline the framed view is built
           * against, so they cannot disagree about the shape again.
           */
          outlineIn: {
            widthIn: instance.widthIn,
            section: group.sectionIn,
            capSection: group.capSectionIn,
            /* The plan cut, which the section cannot carry — see
               `DeckOutlinePrism`'s own `mitreFt`. */
            mitreIn: group.options.mitreIn,
            lengthIn: group.options.lengthIn,
          },
          /* ⚠ **THE EAVE CAP IS DRAWN NOW.** It was held out while its pieces
             were all stacked at the panel's end rather than placed as a true
             L — drawing them would have put the web, the seat and every
             stiffener in one place. That is also why a drawn building showed
             *"a several inch gap under where the roof panels bear"*: the part
             that fills it existed only on paper. It is placed in the void it
             fills now, so it is part of the panel here as it is on the
             sheet. */
          members:
            instance.facing !== undefined && instance.facing === seeThroughFacing
              ? deckMembersAsInstalled(group).map((m) => ({ ...m, opacityOverride: ROOF_SEE_THROUGH_OPACITY }))
              : deckMembersAsInstalled(group),
        },
      ];
    });
  }, [deckTakeoff, showFloorPanels, showRoofPanels, roofDeckSolid]);

  /**
   * ⚠⚠ **A DECK SAFETY GAP'S OWN PLYWOOD STRIP, DRAWN — stride 2,
   * 2026-12-04.** Stride 1 reserved the width in the plan and built nothing, so
   * a drawn building had a 3/4in slot of empty air at one end of every deck
   * run while the Review Log said the dimensions were right and the money was
   * not.
   *
   * ⚠ **It is read off the takeoff's own `safetyGapGroups`, not planned
   * here** — the same rule the deck panels above it follow, and the reason
   * `computeDeckPanelTakeoff` exists. The strip's placement comes from the
   * takeoff too (`DeckSafetyGapSheet.world`), computed by the SAME
   * `placeDeckSegment` / band-origin expressions as the panel beside it.
   *
   * ⚠ **No `outlineIn`, and that is not an omission.** A gap is ONE plywood
   * sheet, so its framed view and its silhouette are the same box — there is
   * no plumb cut to lose the corners of, which is the whole reason
   * `DeckOutlinePrism` exists for a panel. Both views draw the member.
   *
   * ⚠ **NO ENGINEERING VALUE COMES OFF THIS** — see
   * `SAFETY_GAP_NO_ENGINEERING_NOTE` for his reason. It is drawn so a person
   * can see the slot is filled, and assembled it has the neighbouring panels'
   * own studs hard against both faces.
   */
  const deckSafetyGapRenderData = useMemo(() => {
    if (!showFloorPanels && !showRoofPanels) return [];
    return deckTakeoff.safetyGapGroups.flatMap((group) =>
      group.instances.flatMap((instance) => {
        if (instance.kind === "floor" ? !showFloorPanels : !showRoofPanels) return [];
        return [
          {
            id: `${group.key}-${instance.name}`,
            kind: instance.kind,
            anchorX: instance.world.anchorX,
            anchorZ: instance.world.anchorZ,
            anchorYFt: instance.world.anchorYFt,
            rotationRad: instance.world.rotationRad,
            tiltRad: instance.world.tiltRad,
            members: group.members,
          },
        ];
      }),
    );
  }, [deckTakeoff, showFloorPanels, showRoofPanels]);

  /* The ridge beam and the columns under it.

     > *"two sets of roof panels... resting on a center beam... the center
     > beam now must be supported by column panels directly below it all the
     > way to the foundation."*

     Peaked roofs only: a shed has no ridge to run a beam along. */
  /**
   * The cross-tilted panels along a shed's tall wall. Their tops rise from
   * the outside face to the inside one, so the inclined roof lands flush
   * instead of on a corner.
   *
   * ⚠ **Off the shared takeoff, not planned here.** This used to be a loop
   * that divided the wall, built the members and threw everything else away,
   * which is why the row reached the picture and no document: no count, no
   * materials, no weight, no screws, no price, no shop sheet. One takeoff now
   * answers for the view and the paperwork alike — see `crossTiltTakeoff.ts`.
   */
  const crossTiltRenderData = useMemo(() => {
    const takeoff = computeCrossTiltTakeoff({
      footprint,
      crossTiltWallIds,
      depthIn: thicknessIn,
      roofPitchIn12,
      roofEaveHeightFt,
      roofGableEndInsetIn,
      wallHeightFt,
    });
    const membersByGroup = new Map(takeoff.groups.map((g) => [g.key, g.members]));
    return takeoff.instances.map((instance) => ({
      id: instance.id,
      anchorX: instance.world.anchorX,
      anchorZ: instance.world.anchorZ,
      anchorYFt: instance.world.anchorYFt,
      rotationRad: instance.world.rotationRad,
      members: membersByGroup.get(instance.groupKey) ?? [],
    }));
  }, [footprint, crossTiltWallIds, roofPitchIn12, roofEaveHeightFt, roofGableEndInsetIn, thicknessIn, wallHeightFt]);

  /* A COURTYARD RING's roof: tapered panels fanning across each facet.
     Scheme B — no hips, every panel reaching from the inner wall to the
     outer one, which is what makes every joist bear at both ends.

     ⚠ **This memo used to BE the ring roof**, geometry and all, and that is
     why the roof reached the picture and no document: no count, no materials,
     no weight, no screws, no price, no shop sheet. One takeoff now answers
     for the view and the paperwork alike — see `ringRoofTakeoff.ts`, which
     also fixes the panel length this memo had wrong (it passed the horizontal
     SPAN and then tilted the panel, leaving every one of them 7.4in short of
     the outer wall at 4/12). */
  const ringRoofRenderData = useMemo(() => {
    if (!showRoofPanels) return [];
    const takeoff = computeRingRoofTakeoff({
      footprint,
      depthIn: thicknessIn,
      roofPitchIn12,
      outerEaveHeightFt: roofEaveHeightFt,
    });
    /* ⚠ **The EAVE CAP is drawn WITH the panel**, the same composition
       `deckMembersAsInstalled` does for a deck panel. It is a separate
       fabricated part and a separate field, but it is a solid that exists in
       the building, and leaving it out of the view is what hid the deck
       roof's own "several inch gap under where the roof panels bear" for a
       fortnight. */
    const membersByGroup = new Map(
      takeoff.groups.map((g) => [g.key, g.capMembers.length === 0 ? g.members : [...g.members, ...g.capMembers]]),
    );
    return takeoff.instances.map((instance) => ({
      id: instance.id,
      anchorX: instance.world.anchorX,
      anchorZ: instance.world.anchorZ,
      anchorYFt: instance.world.anchorYFt,
      rotationRad: instance.world.rotationRad,
      tiltRad: instance.world.tiltRad,
      members: membersByGroup.get(instance.groupKey) ?? [],
    }));
  }, [footprint, showRoofPanels, roofPitchIn12, roofEaveHeightFt, thicknessIn]);

  const ridgeRenderData = useMemo(() => {
    if (!footprint || !showRoofPanels || roofPitchIn12 === undefined || roofEaveHeightFt === undefined) return [];
    if (roofForm !== "peaked") return [];
    const roof = simpleRoofPlanes(footprint, { form: "peaked", pitchIn12: roofPitchIn12, eaveHeightFt: roofEaveHeightFt });
    const plane = roof.planes[0];
    if (roof.refusal !== null || !plane) return [];

    const layout = ridgeBeamLayout({ ridgeStartFt: plane.highStart, ridgeEndFt: plane.highEnd });
    if (layout.refusal !== null) return [];

    const out: {
      id: string;
      anchorX: number;
      anchorZ: number;
      anchorYFt: number;
      rotationRad: number;
      members: PanelMember[];
    }[] = [];
    const ridgeRad = Math.atan2(plane.highEnd.y - plane.highStart.y, plane.highEnd.x - plane.highStart.x);
    /**
     * ⚠ **THE BEAM NOW SITS INSIDE THE GABLE PEAK PANEL, NOT ON TOP OF IT.**
     *
     * > *"a furred out slot inside the straw… to house the beam"* — Tommy,
     * > 2026-11-10, and on 2026-11-12: *"The housing of the beam goes all the
     * > way to the peak and matches the other panels - yes."*
     *
     * Its top face used to BE the ridge, because it balanced on a column
     * panel cut short by its own depth (B9). The panel now closes to the
     * roofline and the beam drops into the plywood box inside it, so the
     * ridge is the panel's top and the beam hangs below it by the box's lid
     * and his quarter inch of clearance.
     *
     * ⚠ Read from `gablePeakSlotIn` rather than written out again here. The
     * box's own geometry decides where the beam lands, and a second copy of
     * that arithmetic in the renderer is how the view and the shop drawings
     * come to describe different buildings — which is the exact fault B9 was
     * fixing when it found the beam floating 0.75in on nominal-versus-actual.
     */
    /* ⚠ **NO LONGER A CONSTANT, because the peak is five-sided.**
       `GABLE_PEAK_BEAM_TOP_BELOW_PANEL_TOP_IN` measures from the PANEL'S
       top, and that was the ridge while the panel was flat-topped. The
       panel's body now stops at its lower edge less one lid, so the box the
       beam drops into is `apexRise + lid` further down — 5.04in on The Tank
       at 4:12. Holding the constant here would have drawn the beam up
       through the lid of its own box, which is the B9 fault that was caught
       at 0.75in. `ridgeBeamUndersideFt` is the one derivation the renderer,
       the shop sheets and the price all read. */
    /* ⚠ **ONE DERIVATION, shared with whatever prices and cuts this beam.**
       This was three lines of arithmetic here, and on 2026-11-15 the ridge
       beam gained a fabrication group that needs the same answer to work out
       its posts' heights. Two copies of this subtraction is precisely the B9
       fault — the beam floated 0.75in above the column carrying it on
       nominal-versus-actual — and a second copy on the PRICING side would be
       worse, because a post cut to the wrong height still prices. */
    const beamUnderFt = ridgeBeamUndersideFt(plane.highHeightFt, roofPitchIn12 ?? 0);

    for (const segment of layout.segments) {
      out.push({
        id: `beam-${segment.index}`,
        anchorX: segment.startFt.x,
        anchorZ: segment.startFt.y,
        anchorYFt: beamUnderFt,
        rotationRad: ridgeRad,
        /* ⚠ The pitch, so the beam gets its triangle cap — the bearing face
           for the roof panels' plumb-cut ends (his 2026-11-20). The same
           `roofPitchIn12 ?? 0` the beam's own underside is derived from a few
           lines above, so the cap and the drop cannot disagree. */
        members: buildRoofCatcherBeamMembers(segment.spanIn, roofPitchIn12 ?? 0),
      });
    }

    /* ⚠ Columns reach the foundation, BROKEN AT EVERY FLOOR. A single stick
       from the foundation to the beam would pass straight through each floor
       deck on the way, which is unbuildable and exactly the overlap this app
       forbids. What has to be continuous is the load PATH: a segment per
       story, each bearing on the floor below and directly over the one
       beneath. */
    const storyHeightsFt = secondStory ? [wallHeightFt, secondStory.wallHeightFt] : [wallHeightFt];
    for (const column of layout.columns) {
      for (const segment of columnStorySegments(storyHeightsFt, beamUnderFt)) {
        const built = buildStructuralColumnMembers({ heightIn: segment.heightIn });
        if (built.refusal !== null) continue;
        out.push({
          id: `column-${column.index}-story-${segment.storyIndex}`,
          /* Centred on the ridge, so the beam lands on the middle of it. */
          anchorX: column.atFt.x - (Math.cos(ridgeRad) * column.widthIn) / 2 / IN_PER_FT,
          anchorZ: column.atFt.y - (Math.sin(ridgeRad) * column.widthIn) / 2 / IN_PER_FT,
          anchorYFt: segment.baseFt,
          rotationRad: ridgeRad,
          members: built.members,
        });
      }
    }
    return out;
  }, [footprint, showRoofPanels, roofPitchIn12, roofEaveHeightFt, roofForm, wallHeightFt, secondStory]);

  const baleFoundationRenderData = useMemo(() => {
    if (!footprint || !isBaleFoundationFloor) return [];
    const result: { id: string; anchorX: number; anchorZ: number; anchorYFt: number; rotationRad: number; members: PanelMember[] }[] = [];
    const topFaceZIn = baleFoundationTopFaceZIn(SUBFLOOR_DEPTH_DEFAULT_IN);
    const stackHeightIn = baleFoundationTopDepthIn + baleFoundationGapIn + baleFoundationBottomDepthIn;
    const bottomZIn = topFaceZIn - stackHeightIn;
    const anchorYFt = bottomZIn / IN_PER_FT;

    // Both ring insets, the doubled-pair width, and where the field
    // stacks start come from ONE shared derivation, which the 2D
    // FloorCanvas feed in page.tsx reads too — see this app's own history
    // of those two copies drifting apart. baleFoundationRingPlan carries
    // the bracket-the-wall rule and its interpretations.
    const ringPlan = baleFoundationRingPlan(thicknessIn);
    for (const { name, insetIn } of ringPlan.rings) {
      for (const seg of computeInsetPerimeterRing(footprint, insetIn, primaryCornerIds)) {
        result.push({
          id: `ring-${name}-${seg.wallId}`,
          anchorX: seg.startPoint.x,
          anchorZ: seg.startPoint.y,
          anchorYFt,
          rotationRad: seg.rotationRad,
          members: buildDoubledStackPair(
            `ring_${name}_${seg.wallId}`,
            seg.lengthFt * IN_PER_FT,
            baleFoundationTopDepthIn,
            baleFoundationBottomDepthIn,
            baleFoundationGapIn,
          ),
        });
      }
    }
    // One entry per SPAN, not per bay — computeFieldFramingLayout clips each
    // bay to the footprint polygon, so a notch can cut one bay into several
    // disjoint stacks. `line.id` already carries the span index, which is what
    // keeps this group id (and the OBJ `g` label built from it below) unique;
    // without it two stacks would silently export as one group.
    for (const line of computeFieldFramingLayout(footprint, ringPlan.fieldInsetIn, baleFoundationFieldSpacingIn)) {
      const lengthFt = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
      result.push({
        id: `field-${line.id}`,
        anchorX: line.x1,
        anchorZ: line.y1,
        anchorYFt,
        rotationRad: Math.atan2(line.y2 - line.y1, line.x2 - line.x1),
        members: buildFramingStackMembers(`field_${line.id}`, lengthFt * IN_PER_FT, baleFoundationTopDepthIn, baleFoundationBottomDepthIn, baleFoundationGapIn),
      });
    }
    if (floorBottomSkinEnabled) {
      const xs = footprint.corners.map((c) => c.point.x);
      const zs = footprint.corners.map((c) => c.point.y);
      const minX = Math.min(...xs);
      const minZ = Math.min(...zs);
      const nearPoint = footprint.corners.find((c) => c.id === leastAccessibleCorner)?.point ?? { x: minX, y: minZ };
      // The skin is the FOOTPRINT POLYGON clipped into opacity bands, not
      // the footprint's bounding box (Tommy: "lets make that the same size
      // as the footprint") — so a bump-out, notch or octagon no longer
      // overhangs the real floor. Each piece's ring maps straight into
      // member space (X = width, Y = depth) off the same min-corner anchor
      // this group is already placed at.
      const pieces = computeFloorMembraneBandPolygons(footprint, nearPoint).map((piece) => ({
        bandIndex: piece.bandIndex,
        pieceIndex: piece.pieceIndex,
        cornersIn: piece.polygon.map((p) => ({ xIn: (p.x - minX) * IN_PER_FT, yIn: (p.y - minZ) * IN_PER_FT })),
      }));
      result.push({
        id: "floor-bottom-skin",
        anchorX: minX,
        anchorZ: minZ,
        anchorYFt: (bottomZIn - STEEL_MESH_THICKNESS_IN) / IN_PER_FT,
        rotationRad: 0,
        members: buildFloorBottomSkinMembers(pieces),
      });
    }
    return result;
  }, [
    footprint,
    isBaleFoundationFloor,
    thicknessIn,
    primaryCornerIds,
    baleFoundationTopDepthIn,
    baleFoundationBottomDepthIn,
    baleFoundationGapIn,
    baleFoundationFieldSpacingIn,
    floorBottomSkinEnabled,
    leastAccessibleCorner,
  ]);

  // Mid-Wall Bond Beam's own member geometry, one per BEAM (either story,
  // a wall can have several) — mirrors roofBearingRenderData's own
  // pattern (wallAxis for X/Z placement, buildBoxBeamMembers for the
  // assembly), just anchored at that beam's own real height within its
  // own story instead of always at the roofline. Each beam's own
  // horizontal placement/length comes from that story's own cumulative
  // slot-offset array — the same "slot index -> real X offset" lookup the
  // roofline box beam already uses, just without needing
  // computeRoofBearingSegments' 3-way split (a single beam's own coverage
  // is always one contiguous run).
  const midWallBeamRenderData = useMemo(() => {
    if (!footprint) return [];
    const result: {
      wallId: string;
      story: "ground" | "second";
      /** Which of the two things sharing this list a record is. Carried as a
       * real field so no consumer has to read `beamId`'s prefix back to find
       * out — see the spanning-header branch below. */
      kind: "mid-wall-beam" | "spanning-header";
      beamId: string;
      anchorX: number;
      anchorZ: number;
      anchorYIn: number;
      rotationRad: number;
      members: PanelMember[];
      widthFt: number;
      heightFt: number;
      depthFt: number;
    }[] = [];
    const storiesData: {
      story: "ground" | "second";
      wallSlots: Record<string, PanelSlot[]>;
      beams: Record<string, MidWallBeam[]>;
      headers: Record<string, SpanningHeader[]>;
      baseYIn: number;
    }[] = [{ story: "ground", wallSlots, beams: midWallBeamsByWallId, headers: spanningHeadersByWallId, baseYIn: 0 }];
    if (secondStory) {
      storiesData.push({
        story: "second",
        wallSlots: secondStory.wallSlots,
        beams: secondStoryMidWallBeamsByWallId,
        headers: secondStorySpanningHeadersByWallId,
        baseYIn: heightIn,
      });
    }
    for (const { story, wallSlots: storyWallSlots, beams, headers, baseYIn } of storiesData) {
      for (const wall of footprint.walls) {
        const wallBeams = beams[wall.id];
        const wallHeaders = headers[wall.id] ?? [];
        if ((!wallBeams || wallBeams.length === 0) && wallHeaders.length === 0) continue;
        const axis = wallAxis(footprint, wall);
        const slots = storyWallSlots[wall.id] ?? [];
        const offsetsIn = slots.reduce<number[]>((acc, s) => [...acc, acc[acc.length - 1]! + s.widthIn], [0]);
        // Stage 2b: a spanning header draws as the real header panel it is
        // (buildBigHeaderMembers at its own derived span), in the space the
        // band split above already left for it. Placed by the same wallAxis
        // + slot-offset math the beams use one loop down — nothing about
        // where a thing sits on a wall is re-derived for it.
        for (const header of wallHeaders) {
          const startXIn = offsetsIn[header.startSlotIndex] ?? 0;
          const endXIn = offsetsIn[header.endSlotIndex] ?? 0;
          const lengthIn = Math.max(0, endXIn - startXIn);
          if (lengthIn <= 0) continue;
          const assemblyHeightIn = resolveSpanningHeaderHeightIn(header);
          // ⚠ Anchored on the FIRST PANEL IT SPANS, not on `wallAxis` plus a
          // slot offset — and the difference is real, not tidiness. A slot
          // offset is measured from the panel RUN's origin, while
          // `axis.startXFt` is the wall's true corner, and on a wall that
          // butts a longer neighbour the run starts a wall-thickness in.
          // The browser harness measured the gap: **15.5in of drift**, a
          // header floating off the panels it is carried by.
          //
          // The beam loop just below has the same shape and the same drift.
          // It is PRE-EXISTING and deliberately left alone here: fixing it
          // would move the rendered beam on every existing project, which is
          // the same call Stage 3 made about the roof-bearing anchor. Noted
          // rather than quietly matched — see the report.
          //
          // ⚠ Both stories look the anchor up in their own RAW (pre-split)
          // box list. Reading the second story's already-split list (the
          // asymmetry this line used to carry) is harmless right up until a
          // beam consumes a slot's whole height — then that slot has no box
          // in the split list, this `.find` misses, and the header is simply
          // not drawn, with nothing said.
          const anchorBox = (story === "ground" ? rawSlotBoxes : rawSecondStorySlotBoxes).find(
            (b) => b.wallId === wall.id && b.slotIndex === header.startSlotIndex,
          );
          if (!anchorBox) continue;
          result.push({
            wallId: wall.id,
            story,
            // The real discriminant. Everything downstream (the OBJ label,
            // above all) branches on THIS and never on the shape of `beamId` —
            // a string prefix is the shape that cost this repo the hyphen
            // parse in `combinedPanelLabel` and the verb parse in
            // `applyPlacementResult`, and a feature whose own doc comments
            // cite both should not add a third.
            kind: "spanning-header",
            beamId: `spanningheader_${spanningHeaderNameById.get(header.id) ?? header.id}`,
            anchorX: anchorBox.anchorX,
            anchorZ: anchorBox.anchorZ,
            anchorYIn: baseYIn + header.heightIn,
            rotationRad: anchorBox.rotationRad,
            members: buildBigHeaderMembers(lengthIn, thicknessIn, assemblyHeightIn, false, jackStudConfig),
            widthFt: lengthIn / IN_PER_FT,
            heightFt: assemblyHeightIn / IN_PER_FT,
            depthFt: thicknessIn / IN_PER_FT,
          });
        }
        if (!wallBeams || wallBeams.length === 0) continue;
        for (const beam of wallBeams) {
          const startXIn = offsetsIn[beam.startSlotIndex] ?? 0;
          const endXIn = offsetsIn[beam.endSlotIndex] ?? 0;
          const lengthIn = Math.max(0, endXIn - startXIn);
          if (lengthIn <= 0) continue;
          const assemblyHeightIn = resolveMidWallBeamAssemblyHeightIn(beam);
          const members =
            beam.kind === "big-header-beam"
              ? buildBigHeaderBeamMembers(lengthIn, thicknessIn, assemblyHeightIn)
              : buildBoxBeamMembers(lengthIn, thicknessIn, beam.sizeId);
          const offsetFt = startXIn / IN_PER_FT;
          result.push({
            wallId: wall.id,
            story,
            kind: "mid-wall-beam",
            beamId: beam.id,
            anchorX: axis.startXFt + axis.dirX * offsetFt,
            anchorZ: axis.startZFt + axis.dirZ * offsetFt,
            anchorYIn: baseYIn + beam.heightIn,
            rotationRad: axis.rotationRad,
            members,
            widthFt: lengthIn / IN_PER_FT,
            heightFt: assemblyHeightIn / IN_PER_FT,
            depthFt: thicknessIn / IN_PER_FT,
          });
        }
      }
    }
    return result;
    // ⚠ Every input this memo READS is listed, including the three Stage 2b
    // ones. The stale-memo defect Stage 3's review found was exactly this
    // array one entry short: the truss plate stayed drawn at full length
    // across an unbuilt span because the memo did not list the stop map.
  }, [
    footprint,
    wallSlots,
    secondStory,
    midWallBeamsByWallId,
    secondStoryMidWallBeamsByWallId,
    spanningHeadersByWallId,
    secondStorySpanningHeadersByWallId,
    spanningHeaderNameById,
    rawSlotBoxes,
    // ⚠ `rawSecondStorySlotBoxes`, not `secondStorySlotBoxes` — this memo's
    // anchor lookup moved to the raw list and this array has to move with it.
    // Listing the old one would have been a memo that reads one value and
    // watches another: the second story's headers would have stayed drawn at
    // stale anchors, which is precisely the stale-memo defect the comment
    // above describes. Caught by the `exhaustive-deps` WARNING, which is why
    // this app's notes insist a lint delta counts warnings.
    rawSecondStorySlotBoxes,
    thicknessIn,
    heightIn,
    jackStudConfig,
  ]);

  // Panel-name labels (Tommy: "the specific panel label (N1 for example)
  // to appear on... the simplified box 3d views") — a pure re-derivation of
  // the exact same compass-direction naming `page.tsx`'s own `allInstances`
  // uses (same footprint/wallSlots/standardWidthIn/jackStudConfig inputs),
  // so labels here can never drift out of sync with the 2D view or Shop
  // Drawing pages' own numbering. Second story reuses the ground floor's
  // wallSlots today (no independent per-story data yet), so it currently
  // resolves to the same names — computed separately anyway so this stays
  // correct once a real per-story model exists.
  const groundInstancesBySlot = useMemo(
    () =>
      groupInstancesBySlot(
        footprint
          ? allPanelInstances(
              footprint,
              wallSlots,
              standardWidthIn,
              jackStudConfig,
              undefined,
              undefined,
              heightIn,
              // Beams AND spanning headers. ⚠ This matters even though a
              // header alone leaves a covered slot with one band: a slot
              // carrying BOTH a beam and a header splits into two, and a
              // naming pass that saw only the beams would count a different
              // number of instances than page.tsx does — i.e. the 3D labels
              // and the panel schedule would disagree about which panel is
              // N7.
              Object.fromEntries(
                [...new Set([...Object.keys(midWallBeamsByWallId), ...Object.keys(spanningHeadersByWallId)])].map((id) => [
                  id,
                  wallBandGeometry(
                    midWallBeamsToGeometry(midWallBeamsByWallId[id] ?? []),
                    spanningHeadersToGeometry(spanningHeadersByWallId[id] ?? []),
                  ),
                ]),
              ),
            )
          : [],
      ),
    [footprint, wallSlots, standardWidthIn, jackStudConfig, heightIn, midWallBeamsByWallId, spanningHeadersByWallId],
  );
  const secondStoryInstancesBySlot = useMemo(
    () =>
      groupInstancesBySlot(
        footprint && secondStory
          ? allPanelInstances(
              footprint,
              secondStory.wallSlots,
              standardWidthIn,
              jackStudConfig,
              undefined,
              undefined,
              secondStory.wallHeightFt * IN_PER_FT,
              // Same joined list as the ground floor above, same reason.
              Object.fromEntries(
                [...new Set([...Object.keys(secondStoryMidWallBeamsByWallId), ...Object.keys(secondStorySpanningHeadersByWallId)])].map(
                  (id) => [
                    id,
                    wallBandGeometry(
                      midWallBeamsToGeometry(secondStoryMidWallBeamsByWallId[id] ?? []),
                      spanningHeadersToGeometry(secondStorySpanningHeadersByWallId[id] ?? []),
                    ),
                  ],
                ),
              ),
            )
          : [],
      ),
    [footprint, secondStory, standardWidthIn, jackStudConfig, secondStoryMidWallBeamsByWallId, secondStorySpanningHeadersByWallId],
  );

  const wrapSkins = useMemo(
    () =>
      showWraps ? [...checkedWrapSkins(checkedInteriorIds, "interior"), ...checkedWrapSkins(checkedExteriorIds, "exterior")] : [],
    [showWraps, checkedInteriorIds, checkedExteriorIds],
  );

  /* ⚠ ONE walk of the building, feeding BOTH downloads. Two exports built
     from two walks is how a drawing and a cut list come to describe
     different buildings — the defect the floor-and-roof takeoff exists to
     prevent — and an export is a drawing like any other. */
  const buildExportPanels = (): WorldPlacedPanel[] => {
    /* ⚠ A panel is named the way its own SHEET names it — `N3`, not
       `AB_7`. The export's group names are what a person reads in
       SketchUp's Outliner, and a model whose groups are called something
       other than the panel schedule is a model nobody can check against the
       schedule. The wall/slot string stays as the fallback for anything the
       instance pipeline does not name (and as the band suffix), so nothing
       ever exports as an empty group.

       ⚠ **B36 stride 3 — the NUMBER leads and the location follows it in the
       same token**: `0042_N3`. That is the one place in this stride where the
       two facts ARE concatenated, and it is forced — a group name in an OBJ
       file is a single string with nowhere to put a second field. Number
       first so the Outliner sorts in panel order; the location kept because
       it is what somebody standing in the model is looking for. */
    const toWorldPlacedPanel =
      (labelPrefix: string, worldYIn: number, instancesBySlot: Map<string, PanelInstance[]>) =>
      ({ box, members }: { box: (typeof slotRenderData)[number]["box"]; members: PanelMember[] | null }): WorldPlacedPanel => ({
        label: `${labelPrefix}${exportGroupLabel(instancesForBox(instancesBySlot, box), panelNumberByName) || `${box.wallId}_${box.slotIndex}`}${box.midWallBandIndex !== undefined ? `_band${box.midWallBandIndex}` : ""}`,
        worldXIn: box.anchorX * IN_PER_FT,
        worldZIn: box.anchorZ * IN_PER_FT,
        worldYIn: worldYIn + box.yOffsetFt * IN_PER_FT,
        rotationRad: box.rotationRad,
        members,
        blobSizeIn: members
          ? undefined
          : { widthIn: box.widthFt * IN_PER_FT, heightIn: box.heightFt * IN_PER_FT, depthIn: box.depthFt * IN_PER_FT },
      });
    const panels: WorldPlacedPanel[] = [
      ...slotRenderData.map(toWorldPlacedPanel("", 0, groundInstancesBySlot)),
      ...secondStorySlotRenderData.map(toWorldPlacedPanel("story2_", heightIn, secondStoryInstancesBySlot)),
      ...gableRenderData.map(
        ({ wallId, tileIndex, anchorX, anchorZ, anchorYFt, rotationRad, members }): WorldPlacedPanel => ({
          label: `gable_${wallId}_${tileIndex}`,
          worldXIn: anchorX * IN_PER_FT,
          worldZIn: anchorZ * IN_PER_FT,
          worldYIn: anchorYFt * IN_PER_FT,
          rotationRad,
          members,
        }),
      ),
      ...roofBearingRenderData.map(
        ({ wallId, segmentIndex, anchorX, anchorZ, anchorYIn, rotationRad, members }): WorldPlacedPanel => ({
          label: `roofbearing_${wallId}_${segmentIndex}`,
          worldXIn: anchorX * IN_PER_FT,
          worldZIn: anchorZ * IN_PER_FT,
          worldYIn: anchorYIn,
          rotationRad,
          members,
        }),
      ),
      ...midWallBeamRenderData.map(
        ({ wallId, story, kind, beamId, anchorX, anchorZ, anchorYIn, rotationRad, members }): WorldPlacedPanel => ({
          // A spanning header labels itself rather than being filed under
          // `midwallbeam_` — an export should name a header the way its own
          // sheet does. Chosen by the record's own `kind`, NEVER by
          // `beamId.startsWith("spanningheader_")`: an id is a display/export
          // string, and logic that reads one back is the shape that cost this
          // repo `combinedPanelLabel`'s hyphen parse and the placement
          // notice's verb parse. (The id still carries the prefix, because the
          // OBJ group names the harness reads are built from it.)
          label: kind === "spanning-header" ? `${beamId}_${story}_${wallId}` : `midwallbeam_${story}_${wallId}_${beamId}`,
          worldXIn: anchorX * IN_PER_FT,
          worldZIn: anchorZ * IN_PER_FT,
          worldYIn: anchorYIn,
          rotationRad,
          members,
        }),
      ),
      /* ⚠ NOT included: the OBJ exporter has no way to express the tip the
         view applies above, so a deck panel would land in the file standing on
         end. Left out deliberately rather than exported wrong — the decks are
         a view layer until the exporter can place them.

         ⚠ **The deck SAFETY GAP strips are out for exactly the same reason**,
         and that is not an oversight of stride 2: a strip rides
         `deckGroupRotationX` with the panel beside it, so including it here
         would stand one 3/4in sheet on end in the middle of a floor that is
         not in the file at all. They go back in with the decks. */
      /* The cross-tilted row DOES export, because nothing about it needs the
         tip: the view places it with a Y rotation alone, exactly like a gable
         or a ridge panel, and its ripped members carry their shape in
         `sectionCornersIn`, which `memberPrism` already extrudes. */
      ...crossTiltRenderData.map(
        ({ id, anchorX, anchorZ, anchorYFt, rotationRad, members }): WorldPlacedPanel => ({
          label: id,
          worldXIn: anchorX * IN_PER_FT,
          worldZIn: anchorZ * IN_PER_FT,
          worldYIn: anchorYFt * IN_PER_FT,
          rotationRad,
          members,
        }),
      ),
      ...baleFoundationRenderData.map(
        ({ id, anchorX, anchorZ, anchorYFt, rotationRad, members }): WorldPlacedPanel => ({
          label: `balefoundation_${id}`,
          worldXIn: anchorX * IN_PER_FT,
          worldZIn: anchorZ * IN_PER_FT,
          worldYIn: anchorYFt * IN_PER_FT,
          rotationRad,
          members,
        }),
      ),
    ];
    return panels;
  };

  const download = (text: string, filename: string, mimeType: string) => {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadObj = () => download(buildBuildingObj(buildExportPanels(), "Building"), "building.obj", "text/plain");

  /* ⚠ The SAME panel list the OBJ download uses — see `buildExportPanels`.
     Two exports built from two walks of the building is how a drawing and a
     cut list come to describe different buildings, which is the defect the
     floor-and-roof takeoff exists to prevent. The only difference between
     these two downloads is the shape of the file.

     COLLADA because SketchUp reads its scene GRAPH: each panel lands as its
     own named group in the Outliner, where an OBJ arrives as one lump. ⚠ It
     is NOT parametric, and SketchUp's free WEB tier will not open a .dae —
     see `buildBuildingCollada`'s own doc comment for both. */
  const handleDownloadCollada = () =>
    download(
      buildBuildingCollada(buildExportPanels(), "Building", new Date().toISOString()),
      "building.dae",
      "model/vnd.collada+xml",
    );

  if (!footprint) {
    return (
      <div
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          border: "1px solid #ccc",
          background: "#fcfcfa",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#999",
        }}
      >
        Click and drag to draw the footprint
      </div>
    );
  }

  const footprintBoundsRaw = footprintBounds(footprint);
  // A second story makes the building taller without making the footprint
  // any wider — factor total height into the camera distance too, so the
  // default starting view doesn't come in cropped against the roofline.
  const totalHeightFt = wallHeightFt + (secondStory ? secondStory.wallHeightFt : 0);
  /* ⚠ **U4: with props on, the camera frames the props too.** Without this the
     view is fitted to the BUILDING and the car is drawn half past the edge of
     the canvas — measured in the browser 2026-11-07 on the 24 x 16 Tiny House.
     The union comes from `scalePropsPlanBounds`, which reads the same
     placements `ScalePropsGroup` draws, so the camera cannot pull back to
     frame props that are somewhere else. The TARGET is untouched below: the
     building stays the subject and the extra room opens on the side the props
     are on. */
  const framedBox = showScaleProps ? scalePropsPlanBounds(footprintBoundsRaw.box) : footprintBoundsRaw.box;
  const bounds: Bounds = {
    ...footprintBoundsRaw,
    maxDim: Math.max(framedBox.maxX - framedBox.minX, framedBox.maxZ - framedBox.minZ, footprintBoundsRaw.maxDim, totalHeightFt),
  };
  /* ⚠ **U5: the two things this app draws BELOW the datum**, handed to
     `lowestDrawnYFt` so the grass goes under them rather than through them.
     The floor deck is anchored at Y = 0 and tipped by `deckGroupRotationX`,
     which swings its 15 1/2in depth downwards; the bale foundation hangs
     below the datum outright, bottom skin included. Everything else — walls,
     gables, roof panels, beams, the ridge column, the cross-tilt row — is
     anchored at or above 0, which `lowestDrawnYFt`'s own `min(0, …)` floor
     already covers, so walking their members would cost a pass over the whole
     building to learn a number that cannot change. Computed only when the
     site is ON: off, this is an empty array and costs nothing. */
  const siteFloorGroups: SitePlacedGroup[] = showSite
    ? deckRenderData
        .filter((d) => d.kind === "floor")
        .map((d) => ({
          anchorYFt: d.anchorYFt,
          frame: { kind: "deck" as const, tiltRad: d.tiltRad },
          members: d.members,
        }))
    : [];
  const siteGroups: SitePlacedGroup[] = showSite
    ? [
        ...siteFloorGroups,
        ...baleFoundationRenderData.map((g) => ({
          anchorYFt: g.anchorYFt,
          frame: { kind: "upright" as const },
          members: g.members,
        })),
      ]
    : [];
  /* ⚠ **How tall U5's shadow caster stands.** The top of the roof where this
     building has one — `simpleRoofPlanes` already answers that for both a shed
     and a peak, and refuses on a plan it cannot resolve — and the top of the
     walls where it does not. A shadow thrown only by the walls would come out
     about a quarter short on a gable, which is the sort of wrongness nobody
     can name and everybody can feel. Computed only when the site is ON. */
  const siteRoofHighFt =
    showSite && roofEnabled && roofForm !== undefined && roofPitchIn12 !== undefined && roofEaveHeightFt !== undefined
      ? (() => {
          const roof = simpleRoofPlanes(footprint, {
            form: roofForm,
            pitchIn12: roofPitchIn12,
            eaveHeightFt: roofEaveHeightFt,
          });
          return roof.refusal !== null ? 0 : Math.max(0, ...roof.planes.map((plane) => plane.highHeightFt));
        })()
      : 0;
  /* The footprint's own outline for the shadow caster. A fresh array each
     render is fine: `casterGeometry`'s cache is keyed by the corners' VALUES,
     not by the array's identity. */
  const footprintCornersFt = footprint.corners.map((corner) => ({ x: corner.point.x, z: corner.point.y }));
  /* ⚠ **Two measurements, because a floor panel gets more air than anything
     else.** Everything drawn sets the one-inch clearance; the floor decks on
     their own set a two-foot minimum, per his 2026-11-08 *"we cant be having
     it look like these panels — when made of floor panels — are touching the
     ground."* `null` when there are no floor decks at all, NOT the `0` an
     empty list would measure — see `siteGroundYFt`, where defaulting to `0`
     dropped the grass two feet under every floorless building. */
  /* ⚠ **The floor's two feet of air is a FALLBACK, not an override.** Passed
     only when there are floor panels AND nothing bears on the ground — i.e.
     no bale foundation is drawn. With a foundation, the foundation defines
     grade and meets it, and the deck's clearance is whatever the foundation
     gives it. Getting this wrong (taking a `min` of the two rules instead)
     left a 3ft foundation floating two and a half inches above the grass; see
     `SITE_FLOOR_PANEL_AIR_GAP_FT`. */
  const somethingBearsOnGround = baleFoundationRenderData.length > 0;
  const siteLowestDrawnY = lowestDrawnYFt(siteGroups);
  const siteGroundY = siteGroundYFt(
    siteLowestDrawnY,
    siteFloorGroups.length > 0 && !somethingBearsOnGround ? lowestDrawnYFt(siteFloorGroups) : null,
  );
  /* ⚠ **The caster stands on the BUILDING, not on the lawn**, which is what
     makes the two feet of air readable at all — see `siteCasterBaseYFt`. Based
     at the grass it filled the gap with invisible mass and welded the shadow
     to the footprint, so a deck standing in air drew the picture of a deck
     standing on the ground. */
  const siteCasterBaseY = siteCasterBaseYFt(siteGroundY, siteLowestDrawnY);
  const siteCasterHeightFt = showSite ? Math.max(totalHeightFt, siteRoofHighFt) - siteCasterBaseY : 0;
  const siteSunShadowCamera = siteSunShadow(bounds.maxDim, framedBox);
  /* ⚠ **The sun only moves when there is a site to see it in.** With the site
     off nothing casts and nothing is drawn in the sky, so the light's azimuth
     is purely about reading the frame and stays exactly where it has always
     been. With the site on it has to stand somewhere its shadow is visible —
     see `SITE_SUN_DIRECTION` for the measurement that forced it. */
  const sunDirection = showSite ? SITE_SUN_DIRECTION : VOID_SUN_DIRECTION;
  /* ⚠ **The capture Canvas is a known 720 x 480. The interactive one is
     not** — it is CANVAS_HEIGHT tall and as wide as its column happens to
     be, which changes with the window, the sidebar and the HIDE tab.
     Fitting against a guessed-too-wide aspect crops the building's ends:
     measured at 16/9 in a ~700px column, the 48ft wall ran off the right
     edge. Assuming a SQUARE canvas instead can only err the safe way — any
     canvas wider than it is tall then shows more than the fit asked for,
     never less — and the cost is some margin on a wide screen, on a view
     the user can orbit from the moment it opens. */
  const cameraAspect = captureMode ? CANVAS_WIDTH / CANVAS_HEIGHT : 1;
  /**
   * ⚠ **The top of the building to be FRAMED, which is not the wall height.**
   *
   * Three candidates, and all three are needed:
   *  - `totalHeightFt` — the walls, and the only one the old fit knew about.
   *  - `siteRoofHighFt` — the roof plane's high point, but it is computed
   *    only `showSite &&`, and `showSite` is never forwarded to
   *    `captureMode`. So on the Project Summary's own render it is **0**,
   *    which is exactly the surface the cut-off complaint came from.
   *  - the gable row's own tiles, which ARE forwarded to `captureMode` and
   *    carry absolute heights above the floor line. This is what gives the
   *    capture a real roof height to frame against.
   */
  const gableTopFt =
    Math.max(
      0,
      ...Object.values(gableTilesByWallId ?? {})
        .flat()
        .flatMap((tile) => [tile.leftEdgeHeightIn, tile.rightEdgeHeightIn]),
    ) / 12;
  const framedTopFt = Math.max(totalHeightFt, siteRoofHighFt, gableTopFt);
  const framedTargetYFt = framedTopFt / 2;
  const cameraPosition = birdsEyeCameraPosition({
    box: bounds.box,
    centerX: bounds.centerX,
    centerZ: bounds.centerZ,
    yMinFt: 0,
    yMaxFt: framedTopFt,
    targetYFt: framedTargetYFt,
    fovDeg: 50,
    aspect: cameraAspect,
  });
  const defaultTarget: [number, number, number] = [footprintBoundsRaw.centerX, framedTargetYFt, footprintBoundsRaw.centerZ];
  const target: [number, number, number] = orbitTargetOverride ?? defaultTarget;

  /**
   * ⚠ **The orbit's floor — the lawn is the one thing the camera cannot go
   * through.** Tommy, 2026-11-09, on the two feet of air under a floor panel:
   * *"I cannot see the 2-ft spacing... I can orbit down to exactly level and
   * it looks like there is no space at all."* The gap was real (measured that
   * day: deck bottom −1.2917ft, grass −3.2917ft) and unreachable — a deck
   * hides its own underside from every eye above it, and the only eye below it
   * was one that had already fallen through the ground plane into the blank
   * white page on its far side, because `OrbitControls` is mounted with no
   * `maxPolarAngle`. Stopping at the grass lands the eye in that two-foot slot
   * instead of past it.
   *
   * ⚠ **Only with the SITE ON.** The grey void has no floor, and reading a
   * floor panel from underneath is an ordinary fabrication view — see
   * `cameraClampedAboveGround`, which holds the arithmetic and the reasoning.
   *
   * It fires on OrbitControls' own `change`, so it corrects a camera the user
   * has already moved rather than fighting the gesture; the next `update()`
   * re-derives the orbit from wherever this left it.
   */
  const keepEyeAboveGrass = () => {
    if (!showSite) return;
    const controls = controlsRef.current;
    if (!controls) return;
    const camera = controls.object;
    const next = cameraClampedAboveGround(
      [camera.position.x, camera.position.y, camera.position.z],
      [controls.target.x, controls.target.y, controls.target.z],
      siteGroundY + SITE_MIN_EYE_ABOVE_GRASS_FT,
    );
    if (next === null) return;
    camera.position.set(next[0], next[1], next[2]);
  };

  /* ⚠ Clears the orbit-target OVERRIDE as well as moving the camera. A
     double-click on a panel promotes that panel's centre into
     `orbitTargetOverride`, and leaving it set would mean the view resets to a
     camera position that no longer matches what it is pointed at. */
  const resetView = () => {
    setOrbitTargetOverride(null);
    const controls = controlsRef.current;
    if (!controls) return;
    controls.object.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);
    controls.target.set(defaultTarget[0], defaultTarget[1], defaultTarget[2]);
    controls.update();
  };


  // Sill & Header drag tool (Tommy: "manipulate sill and header height with
  // the drag tool") — only rendered for the currently-selected window slot,
  // as 2 small Y-axis-only TransformControls handles at its RO's bottom
  // (sill) and top (header) edges. The scene's Y axis is in FEET (see the
  // second-story stacking above, which uses `wallHeightFt` directly as a Y
  // offset) while sill/window heights are stored in INCHES — every
  // conversion here divides/multiplies by IN_PER_FT accordingly.
  const renderSillHeaderHandles = (box: (typeof slotBoxes)[number], story: "ground" | "second") => {
    if (
      tool3D !== "sill-header" ||
      box.slot.type !== "window" ||
      !selectedWindow ||
      selectedWindow.story !== story ||
      selectedWindow.wallId !== box.wallId ||
      selectedWindow.slotIndex !== box.slotIndex
    ) {
      return null;
    }
    const sillHeightIn = box.slot.sillHeightIn ?? sillDefaultHeightIn.value;
    const windowHeightIn = box.slot.heightIn ?? standardWindowHeightDefaultIn.value;
    const xLocal = box.widthFt / 2;
    const zLocal = box.depthFt / 2;
    const sillYFt = sillHeightIn / IN_PER_FT;
    const headerYFt = (sillHeightIn + windowHeightIn) / IN_PER_FT;

    const commitSill = () => {
      setIsDraggingHandle(false);
      const draggedYFt = sillHandleRef.current?.position.y;
      if (draggedYFt === undefined) return;
      const rawIn = draggedYFt * IN_PER_FT;
      const effectiveWallHeightFt = story === "second" && secondStory ? secondStory.wallHeightFt : wallHeightFt;
      const maxSillHeightIn = effectiveWallHeightFt * IN_PER_FT - windowHeightIn;
      const clampedIn = Math.min(Math.max(rawIn, sillHeaderHeightInRange.minIn), Math.min(sillHeaderHeightInRange.maxIn, maxSillHeightIn));
      onSetWindowSillHeight?.(story, box.wallId, box.slotIndex, clampedIn);
    };
    const commitHeader = () => {
      setIsDraggingHandle(false);
      const draggedYFt = headerHandleRef.current?.position.y;
      if (draggedYFt === undefined) return;
      const rawTopIn = draggedYFt * IN_PER_FT;
      onSetWindowHeight?.(story, box.wallId, box.slotIndex, Math.max(1, rawTopIn - sillHeightIn));
    };

    return (
      <>
        <TransformControls mode="translate" showX={false} showZ={false} onMouseDown={() => setIsDraggingHandle(true)} onMouseUp={commitSill}>
          <mesh ref={sillHandleRef} position={[xLocal, sillYFt, zLocal]}>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color="#2f8f4e" />
          </mesh>
        </TransformControls>
        <TransformControls mode="translate" showX={false} showZ={false} onMouseDown={() => setIsDraggingHandle(true)} onMouseUp={commitHeader}>
          <mesh ref={headerHandleRef} position={[xLocal, headerYFt, zLocal]}>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color="#c0392b" />
          </mesh>
        </TransformControls>
      </>
    );
  };

  return (
    /* U1 — the interactive view FILLS its column; only the capture canvas
       keeps the fixed 720x480, because that figure is the PNG's own size.
       Without this the HIDE tab folds the left bar away and the model stays
       exactly as big as it was, which is not what the tab is for: *"the 3D
       view fights the left bar for width."* r3f resizes its own drawing
       buffer to the element, so nothing else has to know. */
    <div style={{ width: captureMode ? CANVAS_WIDTH : "100%" }}>
      {/* Stage 4B: no Export as OBJ while a browsed design is on screen
          (decision 23). The 3D view itself stays — browsing is "design yes,
          money no", and the model is part of the design. */}
      {!captureMode && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}>
          {/* U1. Outside the `browsing` gate the exports sit behind: a browsed
              design is "design yes, money no", and putting the camera back is
              neither — it is how you look at the thing at all. */}
          <button
            type="button"
            onClick={resetView}
            style={{ fontSize: 12 }}
            title="Put the camera back where it started \u2014 the same bird's-eye angle and distance this view opens at."
          >
            Reset view
          </button>
          {!browsing && (
            <>
              <button type="button" onClick={handleDownloadObj} style={{ fontSize: 12, marginLeft: 6 }}>
                Export as OBJ
              </button>
              <button type="button" onClick={handleDownloadCollada} style={{ fontSize: 12, marginLeft: 6 }}>
                Export as COLLADA (.dae)
              </button>
            </>
          )}
        </div>
      )}
      <div
        style={{
          width: captureMode ? CANVAS_WIDTH : "100%",
          height: CANVAS_HEIGHT,
          border: captureMode ? "none" : "1px solid #ccc",
        }}
      >
        <Canvas
          camera={{ position: cameraPosition, fov: 50, near: 0.1, far: 10000 }}
          /* react-three-fiber's default is `frameloop="always"`, which
             renders at 60fps for as long as the Canvas is mounted. For the
             interactive view that is correct and wanted: it has OrbitControls
             and a user looking at it, and it is mounted only on the 3D view
             stop (`page.tsx` renders it in the else-branch of
             `viewMode === "elevation" ? ... : viewMode === "plan" ? ...`), so
             it stops costing anything the moment the user leaves 3D.

             `captureMode` is the opposite case and was the bug. Its Canvas is
             `BuildingSummaryRender`'s, mounted unconditionally whenever a
             footprint exists and parked at `left: -9999px`; measured on a
             production build of `main` @ `2422fbd` it issued ~29,700 WebGL
             draw calls per second while the user sat idle in plan view at 19
             panels, for a PNG it had already taken. `demand` renders only
             when r3f's reconciler commits a change to the scene, which is
             also exactly when the PNG needs re-taking — see CaptureFrame. */
          /* ⚠ U5. Free while nothing casts or receives: three's shadow pass
             walks the scene and renders nothing when no object has the flags.
             `captureMode` never gets the site (`showSite` is not forwarded to
             it), so the Project Summary's render is untouched either way. */
          shadows
          frameloop={captureMode ? "demand" : "always"}
          gl={captureMode ? { preserveDrawingBuffer: true } : undefined}
          onPointerMissed={() => {
            if (tool3D === "orbit") setOrbitTargetOverride(null);
          }}
        >
          {captureMode && <CaptureCameraAim target={target} />}
          {captureMode && onCapture && (
            <CaptureFrame
              onCapture={onCapture}
              onCaptureDone={onCaptureDone ?? NOOP}
              live={captureLive}
              captureRequestId={captureRequestId}
            />
          )}
          <ambientLight intensity={0.6} />
          {/* ⚠ One sun for the whole scene: this light, the sky's own sun disc
              and the shadow on the lawn are all built from `sunDirection`, so
              the lit side of the building, the bright side of the sky and the
              side the shadow falls on cannot drift apart. */}
          <directionalLight
            position={[
              bounds.maxDim * sunDirection[0],
              bounds.maxDim * sunDirection[1],
              bounds.maxDim * sunDirection[2],
            ]}
            intensity={0.8}
            /* ⚠ Casting only with the site on. With it off nothing in the
               scene casts or receives, so three's shadow pass has nothing to
               render and the fabricator's view costs exactly what it did
               before. See `siteSunShadow` for how the camera is sized. */
            castShadow={showSite}
            /* ⚠ **Without this the shadow camera keeps its DEFAULT 10ft box.**
               r3f writes `shadow-camera-left` and friends straight onto the
               camera object, and three never recomputes a camera's projection
               matrix on its own — so the frustum stays at the ±5ft default and
               a 24ft building casts almost nothing. Measured in the browser
               2026-11-07: no shadow at all until this line existed. */
            onUpdate={(light) => light.shadow.camera.updateProjectionMatrix()}
            shadow-mapSize-width={siteSunShadowCamera.mapSize}
            shadow-mapSize-height={siteSunShadowCamera.mapSize}
            shadow-camera-left={-siteSunShadowCamera.halfSizeFt}
            shadow-camera-right={siteSunShadowCamera.halfSizeFt}
            shadow-camera-top={siteSunShadowCamera.halfSizeFt}
            shadow-camera-bottom={-siteSunShadowCamera.halfSizeFt}
            shadow-camera-near={siteSunShadowCamera.nearFt}
            shadow-camera-far={siteSunShadowCamera.farFt}
            shadow-normalBias={siteSunShadowCamera.normalBiasFt}
          />
          {/* ⚠ **U5 — the site.** Outside `StrawFillProvider` below, same
              reason as the props: a lawn is not a panel and has no cavity.
              `siteGroundYFt` of the scene's own lowest member is what keeps it
              from burying the floor deck — see `showSite`'s doc comment. The
              shadow is handed the CAMERA's framed box, so with props on their
              shadows land too. */}
          {showSite && (
            <SiteGroup
              groundYFt={siteGroundY}
              maxDimFt={bounds.maxDim}
              centerXFt={bounds.centerX}
              centerZFt={bounds.centerZ}
              footprintCornersFt={footprintCornersFt}
              casterBaseYFt={siteCasterBaseY}
              casterHeightFt={siteCasterHeightFt}
              sunDirection={sunDirection}
            />
          )}
          {/* U4. Outside StrawFillProvider below on purpose: a prop is not a
              panel and has no cavity, so it has no business inside the
              provider every PanelMembersGroup reads. The label grows with the
              building because the camera pulls back with it — at a fixed
              size, 6'-0" is unreadable on the Cindy. */}
          {showScaleProps && <ScalePropsGroup bounds={bounds.box} labelScaleFt={Math.max(0.6, bounds.maxDim * 0.04)} />}
          {/* ⚠ **U6's handles.** Outside `StrawFillProvider` for the same
              reason as the props and the site: they are not panels. They are
              DOM, floated at a scene point by drei's `Html`, so the number is
              a real text field that takes an eighth and feet-inches rather
              than a 3D widget that cannot. */}
          {dimensionHandles && dimensionHandles.length > 0 && onCommitDimension && (
            <DimensionHandlesGroup
              handles={dimensionHandles}
              onCommit={onCommitDimension}
              wallLengthFtFor={dimensionWallLengthFt ?? (() => 0)}
            />
          )}
          {/* ⚠ One provider for the whole scene rather than a prop on each of
              the eleven `PanelMembersGroup`s below — wall slots, gable tiles,
              opening assemblies, both decks, the bale foundation. A prop would
              have to be threaded through every one of them to say one thing,
              and the next `PanelMembersGroup` somebody adds would silently
              draw no straw. */}
          <StrawFillProvider value={strawFill}>
          <HiddenMemberRolesProvider value={hiddenMemberRoles}>
          {/* ⚠ THE GROUND PLANE IS OFF. Tommy, 2026-10-29: *"it blocks the
              floor panels from being visible and doesn't really illustrate
              anything for the user"*. It is the Y=0 datum every panel is
              placed against, but a datum does not have to be drawn — and
              drawn as an opaque sheet 0.05ft below zero it hid the one thing
              a floor panel view exists to show. For the record, bringing
              it back is a `<mesh position={[bounds.centerX, -0.05,
              bounds.centerZ]} rotation={[-Math.PI/2,0,0]}>` with a
              `planeGeometry` of `bounds.maxDim * 3`. */}
          {slotRenderData.map(({ box, members }) => (
            <group
              key={`${box.wallId}-${box.slotIndex}-${box.midWallBandIndex ?? "full"}`}
              position={[box.anchorX, box.yOffsetFt, box.anchorZ]}
              rotation={[0, -box.rotationRad, 0]}
              onClick={
                tool3D === "edit"
                  ? (e) => {
                      e.stopPropagation();
                      onSelectPanel?.("ground", box.wallId, box.slotIndex);
                    }
                  : tool3D === "sill-header" && box.slot.type === "window"
                    ? (e) => {
                        e.stopPropagation();
                        setSelectedWindow({ wallId: box.wallId, slotIndex: box.slotIndex, story: "ground" });
                      }
                    : undefined
              }
              onContextMenu={panelContextMenuHandler("ground", box.wallId, box.slotIndex)}
              onPointerDown={
                tool3D === "orbit"
                  ? (e) => {
                      orbitDragStartRef.current = {
                        clientX: e.nativeEvent.clientX,
                        clientY: e.nativeEvent.clientY,
                        worldPoint: [e.point.x, e.point.y, e.point.z],
                      };
                    }
                  : undefined
              }
            >
              {!simplified && members ? (
                <>
                  <PanelMembersGroup
                    members={members}
                    colorOverride={box.slot.type === "safety-gap" ? PANEL_TYPE_COLORS["safety-gap"] : undefined}
                  />
                  {/* ⚠ **The NUMBER, in its wall's compass colour, with the
                      location under it — 2026-12-12.** See `panelLabelParts`;
                      this used to print the number alone, because
                      `combinedPanelLabel` returns one string and that string
                      becomes the number as soon as the project has any. */}
                  <NumberedPanelLabel
                    faces={["top"]}
                    instances={instancesForBox(groundInstancesBySlot, box)}
                    panelNumberByName={panelNumberByName}
                    widthFt={box.widthFt}
                    heightFt={box.heightFt}
                    depthFt={box.depthFt}
                  />
                </>
              ) : simplified ? (
                renderSimplifiedSlot(
                  box,
                  box.heightFt * IN_PER_FT,
                  jackStudConfig,
                  standardWidthIn,
                  instancesForBox(groundInstancesBySlot, box),
                  showWraps,
                  wrapSkins,
                  panelNumberByName,
                )
              ) : (
                <mesh position={[box.widthFt / 2, box.heightFt / 2, box.depthFt / 2]}>
                  <boxGeometry args={[box.widthFt, box.heightFt, box.depthFt]} />
                  <meshStandardMaterial color={BLOB_COLOR} transparent opacity={0.6} />
                </mesh>
              )}
              {renderSillHeaderHandles(box, "ground")}
            </group>
          ))}
          {secondStorySlotRenderData.map(({ box, members }) => (
            <group
              key={`story2-${box.wallId}-${box.slotIndex}-${box.midWallBandIndex ?? "full"}`}
              position={[box.anchorX, wallHeightFt + box.yOffsetFt, box.anchorZ]}
              rotation={[0, -box.rotationRad, 0]}
              onClick={
                tool3D === "edit"
                  ? (e) => {
                      e.stopPropagation();
                      onSelectPanel?.("second", box.wallId, box.slotIndex);
                    }
                  : tool3D === "sill-header" && box.slot.type === "window"
                    ? (e) => {
                        e.stopPropagation();
                        setSelectedWindow({ wallId: box.wallId, slotIndex: box.slotIndex, story: "second" });
                      }
                    : undefined
              }
              onContextMenu={panelContextMenuHandler("second", box.wallId, box.slotIndex)}
              onPointerDown={
                tool3D === "orbit"
                  ? (e) => {
                      orbitDragStartRef.current = {
                        clientX: e.nativeEvent.clientX,
                        clientY: e.nativeEvent.clientY,
                        worldPoint: [e.point.x, e.point.y, e.point.z],
                      };
                    }
                  : undefined
              }
            >
              {!simplified && members ? (
                <>
                  <PanelMembersGroup
                    members={members}
                    colorOverride={box.slot.type === "safety-gap" ? PANEL_TYPE_COLORS["safety-gap"] : undefined}
                  />
                  {/* ⚠ **The NUMBER, in its wall's compass colour, with the
                      location under it — 2026-12-12.** See `panelLabelParts`;
                      this used to print the number alone, because
                      `combinedPanelLabel` returns one string and that string
                      becomes the number as soon as the project has any. */}
                  <NumberedPanelLabel
                    faces={["top"]}
                    instances={instancesForBox(secondStoryInstancesBySlot, box)}
                    panelNumberByName={panelNumberByName}
                    widthFt={box.widthFt}
                    heightFt={box.heightFt}
                    depthFt={box.depthFt}
                  />
                </>
              ) : simplified ? (
                renderSimplifiedSlot(
                  box,
                  box.heightFt * IN_PER_FT,
                  jackStudConfig,
                  standardWidthIn,
                  instancesForBox(secondStoryInstancesBySlot, box),
                  showWraps,
                  wrapSkins,
                  panelNumberByName,
                )
              ) : (
                <mesh position={[box.widthFt / 2, box.heightFt / 2, box.depthFt / 2]}>
                  <boxGeometry args={[box.widthFt, box.heightFt, box.depthFt]} />
                  <meshStandardMaterial color={BLOB_COLOR} transparent opacity={0.6} />
                </mesh>
              )}
              {renderSillHeaderHandles(box, "second")}
            </group>
          ))}
          {gableRenderData.map(
            ({
              wallId,
              tileIndex,
              anchorX,
              anchorZ,
              anchorYFt,
              rotationRad,
              members,
              widthFt,
              heightFt,
              leftHeightFt,
              rightHeightFt,
              depthFt,
              planMitreFt,
              isSafetyGap,
              verticalGapHeightFt,
            }) => (
              <group key={`gable-${wallId}-${tileIndex}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
                {simplified ? (
                  <>
                    <SlopedTopBox
                      widthFt={widthFt}
                      leftHeightFt={leftHeightFt}
                      rightHeightFt={rightHeightFt}
                      depthFt={depthFt}
                      planMitreFt={planMitreFt}
                      color={isSafetyGap ? NAMED_PANEL_TYPE_COLORS["safety-gap"] : NAMED_PANEL_TYPE_COLORS.gable}
                    />
                    {verticalGapHeightFt > 0 && (
                      <mesh position={[widthFt / 2, heightFt + verticalGapHeightFt / 2, depthFt / 2]}>
                        <boxGeometry args={[widthFt, verticalGapHeightFt, depthFt]} />
                        <meshStandardMaterial color={NAMED_PANEL_TYPE_COLORS["safety-gap"]} transparent opacity={0.6} />
                      </mesh>
                    )}
                  </>
                ) : (
                  <PanelMembersGroup members={members} />
                )}
              </group>
            ),
          )}
          {rakedTrussPlateRenderData.map(({ wallId, runIndex, anchorX, anchorZ, rotationRad, members }) => (
            <group
              key={`rakedplate-${wallId}-${runIndex}`}
              position={[anchorX, gableEaveHeightIn / IN_PER_FT, anchorZ]}
              rotation={[0, -rotationRad, 0]}
            >
              <PanelMembersGroup members={members} />
            </group>
          ))}
          {roofBearingRenderData.map(({ wallId, segmentIndex, anchorX, anchorZ, anchorYIn, rotationRad, members, widthFt, heightFt, depthFt }) => (
            <group
              key={`roofbearing-${wallId}-${segmentIndex}`}
              position={[anchorX, anchorYIn / IN_PER_FT, anchorZ]}
              rotation={[0, -rotationRad, 0]}
            >
              {simplified ? (
                <mesh position={[widthFt / 2, heightFt / 2, depthFt / 2]}>
                  <boxGeometry args={[widthFt, heightFt, depthFt]} />
                  <meshStandardMaterial color={ROOF_BEARING_COLOR} transparent opacity={0.6} />
                </mesh>
              ) : (
                <PanelMembersGroup members={members} />
              )}
            </group>
          ))}
          {midWallBeamRenderData.map(({ beamId, anchorX, anchorZ, anchorYIn, rotationRad, members, widthFt, heightFt, depthFt }) => (
            <group key={`midwallbeam-${beamId}`} position={[anchorX, anchorYIn / IN_PER_FT, anchorZ]} rotation={[0, -rotationRad, 0]}>
              {simplified ? (
                <mesh position={[widthFt / 2, heightFt / 2, depthFt / 2]}>
                  <boxGeometry args={[widthFt, heightFt, depthFt]} />
                  <meshStandardMaterial color={ROOF_BEARING_COLOR} transparent opacity={0.6} />
                </mesh>
              ) : (
                <PanelMembersGroup members={members} />
              )}
            </group>
          ))}
          {ringRoofRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, tiltRad, members }) => (
            <group key={`ring-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              <group rotation={[deckGroupRotationX(tiltRad), 0, 0]}>
                <PanelMembersGroup members={members} />
              </group>
            </group>
          ))}
          {crossTiltRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, members }) => (
            <group key={`crosstilt-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              <PanelMembersGroup members={members} />
            </group>
          ))}
          {ridgeRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, members }) => (
            <group key={`ridge-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              <PanelMembersGroup members={members} />
            </group>
          ))}
          {deckSafetyGapRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, tiltRad, members }) => (
            <group key={`deckgap-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              {/* The same tip the panel beside it takes — a gap strip's local
                  frame IS a deck panel's, so it rides `deckGroupRotationX`
                  rather than a second rotation of its own. */}
              <group rotation={[deckGroupRotationX(tiltRad), 0, 0]}>
                <PanelMembersGroup members={members} />
              </group>
            </group>
          ))}
          {deckRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, tiltRad, outlineIn, members }) => (
            <group key={`deck-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              {/* ⚠ Tips the panel off its end and onto the plane it belongs
                  on. Its members are built lying in the compressor table, so
                  the panel's own Z — its span — comes through as three.js Y,
                  standing upright. A quarter turn LESS the roof's pitch sends
                  that span out along the slope; a floor passes tiltRad 0 and
                  gets the flat case exactly.

                  ⚠ This read `Math.PI / 2` with no tilt term until
                  2026-10-26. The commit that was meant to introduce it was
                  written by a script that threw before writing the file, so
                  the deck went on drawing FLAT while the data carried a tilt
                  nothing used. */}
              <group rotation={[deckGroupRotationX(tiltRad), 0, 0]}>
                {simplified ? (
                  /* ⚠ THE PANEL'S REAL SILHOUETTE, not a box of its extents.
                     A box kept the corners the plumb cuts removed, which is
                     the *"weird inclined toe up"* on a shed. Extruded across
                     the width from the SAME outline the framed view is built
                     against, in the panel's own frame — span along three.js
                     Y, depth along Z, the mapping PanelMembersGroup uses. */
                  <>
                    <DeckOutlinePrism
                      widthFt={outlineIn.widthIn / IN_PER_FT}
                      sectionFt={outlineIn.section.map((c) => ({ yFt: c.yIn / IN_PER_FT, zFt: c.zIn / IN_PER_FT }))}
                      mitreFt={
                        outlineIn.mitreIn
                          ? {
                              startNearFt: outlineIn.mitreIn.startNearIn / IN_PER_FT,
                              startFarFt: outlineIn.mitreIn.startFarIn / IN_PER_FT,
                              endNearFt: outlineIn.mitreIn.endNearIn / IN_PER_FT,
                              endFarFt: outlineIn.mitreIn.endFarIn / IN_PER_FT,
                              lengthFt: outlineIn.lengthIn / IN_PER_FT,
                            }
                          : undefined
                      }
                      color={PANEL_TYPE_COLORS.standard}
                    />
                    {/* ⚠ **And the EAVE CAP**, which is why these two views
                        showed the roof *"raised up"* while the framed one did
                        not. The panel IS raised — it is cut back to a level
                        seat so it can bear on a level plate — and the cap is
                        the separate part that fills what is underneath. A
                        silhouette of the panel alone had nothing to draw
                        there. */}
                    {outlineIn.capSection.length > 0 && (
                      <DeckOutlinePrism
                        widthFt={outlineIn.widthIn / IN_PER_FT}
                        sectionFt={outlineIn.capSection.map((c) => ({ yFt: c.yIn / IN_PER_FT, zFt: c.zIn / IN_PER_FT }))}
                        color={PANEL_TYPE_COLORS.standard}
                      />
                    )}
                  </>
                ) : (
                  <PanelMembersGroup members={members} />
                )}
              </group>
            </group>
          ))}
          {baleFoundationRenderData.map(({ id, anchorX, anchorZ, anchorYFt, rotationRad, members }) => (
            <group key={`balefoundation-${id}`} position={[anchorX, anchorYFt, anchorZ]} rotation={[0, -rotationRad, 0]}>
              <PanelMembersGroup members={members} />
            </group>
          ))}
          </HiddenMemberRolesProvider>
          </StrawFillProvider>
          {!captureMode && (
            <OrbitControls
              ref={controlsRef}
              target={target}
              makeDefault
              enabled={!isDraggingHandle}
              onChange={keepEyeAboveGrass}
            />
          )}
          {!captureMode && compassRef && <CompassTracker compassRef={compassRef} target={target} />}
        </Canvas>
      </div>
    </div>
  );
}
