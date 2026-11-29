import {
  ringRoofSlopedPlanes,
  wallCompassDirection,
  type CompassDirection,
  type Footprint,
  type RingRoofSlopedPlane,
} from "@building-integrity/geometry";
import {
  buildTaperedPanelMembers,
  divideRingFacet,
  type PanelMember,
  type TaperedPanelOptions,
} from "@building-integrity/panel-catalog";

const IN_PER_FT = 12;

/**
 * THE ONE TAKEOFF OF A COURTYARD RING'S ROOF.
 *
 * ⚠ **Before this module existed, the ring roof lived entirely inside a 3D
 * rendering memo**, and the consequence was the one this codebase keeps
 * finding: the picture and the paperwork described two different buildings.
 * Measured on the Square Courtyard tile, 2026-11-29:
 *
 * | | the picture | the paperwork |
 * |---|---|---|
 * | roof | 40 tapered ring panels | 40 rectangular **deck** panels |
 * | area | 1,416.7 sq ft up the slope | 1,577.6 sq ft |
 * | price | nothing | $39,440 |
 *
 * The two counts matching at 40 is a coincidence — the Octagon Courtyard
 * drew 32 and charged for 44. The deck roof was a GABLE roof laid over the
 * whole square, courtyard included, on a building that has no pair of
 * opposite walls to span between; `deckPanelTakeoff` refuses the roof on a
 * ring now and this takeoff answers for it instead.
 *
 * So, exactly as `crossTiltTakeoff` did for the tilted gable row: one pure
 * function, called once by `page.tsx` and once by `Building3DView`, and two
 * calls to it can only disagree by being handed different inputs.
 *
 * ⚠ **The panels are longer than the ones the 3D view used to draw.** That
 * memo passed `plane.spanFt` — the HORIZONTAL run — as the panel's length and
 * then tilted the panel, so every panel reached only `span x cos(theta)`
 * across the building and stopped short of the outer wall. At the default
 * 4/12 on a 12ft span that is **7.4in short, all the way round**. A panel's
 * length is its own in-plane dimension, which is the RAFTER length, and the
 * rake angles `divideRingFacet` cuts are in that same plane. Both now get
 * `rafterLengthFt`.
 */

/** Where a panel sits in the world, in the frame `Building3DView` draws in. */
export interface RingRoofWorldPlacement {
  anchorX: number;
  anchorZ: number;
  anchorYFt: number;
  rotationRad: number;
  /** Negative: a ring roof is high at the courtyard and falls OUTWARD, so the
   * panel descends as it runs — the opposite sign from a gable's climb. */
  tiltRad: number;
}

/** One facet of the ring: the roof between one outer wall and the inner wall
 *  facing it across the building. */
export interface RingRoofTakeoffFacet {
  index: number;
  outerWallId: string;
  innerWallId: string;
  /** The compass direction the outer wall looks, for the sheet's location
   * line — the same label every other panel's location is read from. */
  facing: CompassDirection;
  /** The short edge, over the inner (TALL) wall — the ridge end. */
  innerEdgeIn: number;
  /** The long edge, over the outer (low) wall — the eave end. */
  outerEdgeIn: number;
  /** Horizontal run across the building. NOT the panel length. */
  spanIn: number;
  /** The in-plane run, and the panel length. */
  rafterLengthIn: number;
  innerHeightFt: number;
  outerHeightFt: number;
  /** This facet's real sloped area, from the geometry rather than from the
   * panels — the two are asserted equal in `ringRoofTakeoff.test.ts`. */
  surfaceAreaSqFt: number;
  panelCount: number;
  /** True when every panel on this facet came out the same width to within
   * 1/8in — Tommy's *"identical tapered panels"*, one jig for the facet. */
  effectivelyIdentical: boolean;
  /** Why this facet could not be divided, in words, or null. */
  refusal: string | null;
}

export interface RingRoofTakeoffInstance {
  /** Stable id, and the same one the 3D view uses for its React keys. */
  id: string;
  /** `R1 (NE)` — the deck roof's own convention, facet by facet. There is no
   * collision to fear: a ring refuses the deck roof outright, so these are
   * the only `R` panels such a building has. */
  name: string;
  facetIndex: number;
  facing: CompassDirection;
  /** How far along the facet's INNER edge this panel starts. */
  innerAtIn: number;
  groupKey: string;
  world: RingRoofWorldPlacement;
}

export interface RingRoofTakeoffGroup {
  /** Stable per unique panel, for React keys and sheet ids. */
  key: string;
  innerWidthIn: number;
  outerWidthIn: number;
  /** The panel's own length, up the slope. */
  lengthIn: number;
  depthIn: number;
  /** The average of the two end widths — the number a weight or an area has
   * to use, because neither end's width is the panel's width. */
  meanWidthIn: number;
  /** How far each side leans off square. */
  rakeDeg: number;
  /** The real cut length of a side joist, longer than the panel because it
   * leans. */
  joistLengthIn: number;
  /** Exactly what built `members`, so a consumer can re-read it without
   * reconstructing the options and risking a different panel. */
  options: TaperedPanelOptions;
  members: PanelMember[];
  instances: RingRoofTakeoffInstance[];
}

export interface RingRoofTakeoff {
  facets: RingRoofTakeoffFacet[];
  instances: RingRoofTakeoffInstance[];
  groups: RingRoofTakeoffGroup[];
  /**
   * The roof's COVERAGE, summed per panel off each panel's own trapezoid up
   * the slope — the same reading `deckPanelTakeoff.coverageSqFt.roof` takes,
   * and for the same reason: *"floor and roof should be $24/sq ft
   * coverage"*, and a roof's coverage is the material bought and hung.
   */
  coverageSqFt: number;
  /** True when this is not a ring at all, which is every shape the app could
   * draw before 2026-10-22. Distinguishes "no ring roof" from "a ring roof
   * that refused". */
  isRing: boolean;
  /** In words, not an empty roof, when a facet will not divide. */
  refusal: string | null;
}

export interface RingRoofTakeoffInput {
  footprint: Footprint | null;
  /** The panel depth — `thicknessIn`, the same depth every other panel on
   * the building is built to. */
  depthIn: number;
  /** Rise per 12 of run. Undefined and there is no roof to take off.
   *
   * ⚠ A ring roof still has **no pitch control of its own**, so in practice
   * `page.tsx` hands this the catalog default. That is a real gap and the
   * Review Log says so; it is not this module's to invent. */
  roofPitchIn12: number | undefined;
  /** Height of the OUTER eave above the floor, in feet — the LOW side. */
  outerEaveHeightFt: number | undefined;
}

const EMPTY: RingRoofTakeoff = {
  facets: [],
  instances: [],
  groups: [],
  coverageSqFt: 0,
  isRing: false,
  refusal: null,
};

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

/** A panel's own covered area: the trapezoid between its two end widths, up
 *  the slope. Neither end's width would do on its own. */
export function ringRoofPanelCoverageSqFt(innerWidthIn: number, outerWidthIn: number, lengthIn: number): number {
  return (((innerWidthIn + outerWidthIn) / 2) * lengthIn) / 144;
}

function facingOf(footprint: Footprint, wallId: string): CompassDirection {
  const wall = footprint.walls.find((w) => w.id === wallId);
  return wall ? wallCompassDirection(wall, footprint) : "N";
}

export function computeRingRoofTakeoff(input: RingRoofTakeoffInput): RingRoofTakeoff {
  const { footprint, depthIn, roofPitchIn12, outerEaveHeightFt } = input;
  if (!footprint || roofPitchIn12 === undefined || outerEaveHeightFt === undefined) return EMPTY;

  const planes = ringRoofSlopedPlanes(footprint, { pitchIn12: roofPitchIn12, outerEaveHeightFt });
  if (!planes) return EMPTY;

  const facets: RingRoofTakeoffFacet[] = [];
  const instances: RingRoofTakeoffInstance[] = [];
  const groupByKey = new Map<string, RingRoofTakeoffGroup>();
  const refusals: string[] = [];
  let coverageSqFt = 0;

  for (const [facetIndex, plane] of (planes as RingRoofSlopedPlane[]).entries()) {
    const innerEdgeIn = dist(plane.innerStart, plane.innerEnd) * IN_PER_FT;
    const outerEdgeIn = dist(plane.outerStart, plane.outerEnd) * IN_PER_FT;
    const rafterLengthIn = plane.rafterLengthFt * IN_PER_FT;
    const facing = facingOf(footprint, plane.outerWallId);

    /* ⚠ The facet is divided over its IN-PLANE run, not its horizontal span.
       The rake angles come out of this call and they are angles in the roof
       plane, where the two edges are `rafterLengthIn` apart. */
    const division = divideRingFacet({ innerEdgeIn, outerEdgeIn, spanIn: rafterLengthIn });

    const facet: RingRoofTakeoffFacet = {
      index: facetIndex,
      outerWallId: plane.outerWallId,
      innerWallId: plane.innerWallId,
      facing,
      innerEdgeIn,
      outerEdgeIn,
      spanIn: plane.spanFt * IN_PER_FT,
      rafterLengthIn,
      innerHeightFt: plane.innerHeightFt,
      outerHeightFt: plane.outerHeightFt,
      surfaceAreaSqFt: plane.surfaceAreaSqFt,
      panelCount: 0,
      effectivelyIdentical: division.effectivelyIdentical,
      refusal: division.refusal,
    };
    facets.push(facet);
    if (division.refusal !== null) {
      refusals.push(division.refusal);
      continue;
    }

    /* The facet's inner edge is the datum: panels repeat along it and run
       outward and downward from it. */
    const innerLenFt = innerEdgeIn / IN_PER_FT;
    if (innerLenFt <= 0) continue;
    const ux = (plane.innerEnd.x - plane.innerStart.x) / innerLenFt;
    const uy = (plane.innerEnd.y - plane.innerStart.y) / innerLenFt;
    const rotationRad = Math.atan2(uy, ux);
    const tiltRad = -Math.atan2(roofPitchIn12, 12);

    for (const panel of division.panels) {
      const options: TaperedPanelOptions = {
        kind: "roof",
        innerWidthIn: panel.innerWidthIn,
        outerWidthIn: panel.outerWidthIn,
        depthIn,
        lengthIn: rafterLengthIn,
      };
      const built = buildTaperedPanelMembers(options);
      if (built.refusal !== null) {
        refusals.push(built.refusal);
        continue;
      }

      /* ⚠ Rounded into the key so two panels an eighth of an inch apart are
         two drawings, not one — `divideOnEighthGrid` makes near-identical
         panels, and "near" is a real cut difference. */
      const key = [
        panel.innerWidthIn.toFixed(3),
        panel.outerWidthIn.toFixed(3),
        rafterLengthIn.toFixed(3),
        depthIn.toFixed(3),
      ].join("|");
      let group = groupByKey.get(key);
      if (!group) {
        group = {
          key,
          innerWidthIn: panel.innerWidthIn,
          outerWidthIn: panel.outerWidthIn,
          lengthIn: rafterLengthIn,
          depthIn,
          meanWidthIn: (panel.innerWidthIn + panel.outerWidthIn) / 2,
          rakeDeg: built.rakeDeg,
          joistLengthIn: built.joistLengthIn,
          options,
          members: built.members,
          instances: [],
        };
        groupByKey.set(key, group);
      }

      const alongFt = panel.innerAtIn / IN_PER_FT;
      const instance: RingRoofTakeoffInstance = {
        id: `ring-${facetIndex}-${panel.index}`,
        name: `R${panel.index + 1} (${facing})`,
        facetIndex,
        facing,
        innerAtIn: panel.innerAtIn,
        groupKey: key,
        world: {
          anchorX: plane.innerStart.x + ux * alongFt,
          anchorZ: plane.innerStart.y + uy * alongFt,
          anchorYFt: plane.innerHeightFt,
          rotationRad,
          tiltRad,
        },
      };
      group.instances.push(instance);
      instances.push(instance);
      facet.panelCount++;
      coverageSqFt += ringRoofPanelCoverageSqFt(panel.innerWidthIn, panel.outerWidthIn, rafterLengthIn);
    }
  }

  return {
    facets,
    instances,
    groups: [...groupByKey.values()],
    coverageSqFt,
    isRing: true,
    /* One sentence, however many facets said it — every facet of a ring made
       by offsetting is the same shape, so N copies of one refusal is noise. */
    refusal: refusals.length > 0 ? refusals[0]! : null,
  };
}
