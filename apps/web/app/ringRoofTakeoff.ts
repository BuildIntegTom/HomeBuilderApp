import {
  ringRoofSlopedPlanes,
  wallCompassDirection,
  type CompassDirection,
  type Footprint,
  type RingRoofSlopedPlane,
} from "@building-integrity/geometry";
import {
  buildTaperedPanelCapMembers,
  buildTaperedPanelMembers,
  divideRingFacet,
  MAX_PANEL_WIDTH_IN,
  roofTopAboveRooflineIn,
  type PanelMember,
  type TaperedPanelBracing,
  type TaperedPanelOptions,
  type TaperedPanelResult,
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
  /**
   * True when every panel on this facet came out the same WIDTH at each edge
   * to within 1/8in.
   *
   * ⚠ **It is not "one jig for the facet", and it was labelled that.** A
   * facet that tapers cannot be tiled by congruent panels: the widths match
   * while the SKEW runs from the hip angle at each end to square in the
   * middle. What it buys is one press block and one pair of cut widths.
   */
  effectivelyIdentical: boolean;
  /** How many DISTINCT panels this facet needs drawn — the number that
   *  answers "how many jigs". */
  distinctPanelCount: number;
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
  /**
   * Where this panel's outer end sits across the panel, relative to its own
   * inner end — the number that makes it the real quadrilateral it has to
   * be. Strongly negative at one hip, strongly positive at the other, near
   * zero in the middle of a facet.
   */
  outerOffsetIn: number;
  /** How far each side leans off square. TWO numbers: a panel off the centre
   * of a facet leans the same way at both sides. */
  startRakeDeg: number;
  endRakeDeg: number;
  /** The real cut length of each side joist, longer than the panel because
   * it leans, and different from the other whenever the panel is skewed.
   *
   * ⚠ This is the panel's raked SIDE EDGE. What the shop cuts a joist to
   * is `startJoistCutLengthIn` — shorter, because the joist stops inboard of
   * both end plates and both of its ends are now plumb cut. */
  startJoistLengthIn: number;
  endJoistLengthIn: number;
  /** What the shop cuts each side joist to: its LONG POINT, with the lids and
   *  both plumb cuts taken off. */
  startJoistCutLengthIn: number;
  endJoistCutLengthIn: number;
  /**
   * ⚠⚠ **THE EAVE CAP — a SECOND fabricated part, under the panel.**
   *
   * The L that fills the void the eave's bird's mouth leaves: a flat leg
   * bearing on the whole truss plate and a plumb leg standing flush with the
   * outer wall's exterior face. Kept as its own field, exactly as
   * `DeckPanelTakeoffGroup.capMembers` is, because a consumer has reason to
   * tell the panel from the cap it lands on — and because `options` has to
   * stay a true description of what built `members`.
   */
  capMembers: PanelMember[];
  /** What the eave's bird's mouth could not be drawn exactly, or null. See
   *  `TaperedPanelResult.eaveBirdsMouthApproximation`. */
  eaveBirdsMouthApproximation: TaperedPanelResult["eaveBirdsMouthApproximation"];
  /** What the zigzag did in this panel, or null when it was never asked
   *  for. Non-null with its own `refusal` when it was asked for and could
   *  not be laid. */
  bracing: TaperedPanelBracing | null;
  /** Exactly what built `members`, so a consumer can re-read it without
   * reconstructing the options and risking a different panel. */
  options: TaperedPanelOptions;
  members: PanelMember[];
  instances: RingRoofTakeoffInstance[];
}

/**
 * ⚠ **HIS WALL MODULE, restated here because this file cannot import
 * `page.tsx`.** A standard wall panel is 48in, so a wall's panel seams — and
 * the DOUBLED STUDS at them — fall every 48in from the wall's own grid
 * origin, with a narrow closer at the far end. See his one-vertical-grid rule:
 * *"I want the center line between joists/seam of panels of the floor to be
 * vertically lined up with the studs/seam of wall panels."*
 */
export const WALL_PANEL_MODULE_IN = 48;

export interface RingFacetBearingAlignment {
  index: number;
  facing: CompassDirection;
  innerEdgeIn: number;
  outerEdgeIn: number;
  panelCount: number;
  /** How far apart this facet's joists land along the INNER wall. */
  joistSpacingIn: number;
  /** Every joist line on the inner wall, the two facet ends included. */
  joistLines: number;
  /** How many of those land on the inner wall's 48in seam grid. */
  onWallModule: number;
}

export interface RingInnerBearingAlignment {
  perFacet: RingFacetBearingAlignment[];
  totalJoistLines: number;
  /** Joist lines that land between the inner wall's studs rather than on one. */
  offModuleJoistLines: number;
  /**
   * Why no re-division fixes it, in this building's own numbers — or null
   * when every joist does land on a stud.
   */
  note: string | null;
}

/**
 * ⚠⚠ **A TAPERING RING CANNOT PUT ITS ROOF JOISTS ON THE INNER WALL'S
 * STUDS, and that is a proof rather than a defect.**
 *
 * Measured 2026-12-07 on both courtyard templates:
 *
 * | template | inner edge | outer edge | panels/facet | joist spacing | on the 48in grid |
 * |---|---|---|---|---|---|
 * | Square Courtyard | 192.00in | 480.00in | 10 | **19.200in** | 2 of 11 |
 * | Octagon Courtyard | 79.50in | 480.00in* | 4 | **19.875in** | 1 of 5 |
 *
 * **36 of 44 joist lines on the Square Courtyard land between studs**, and 32
 * of 40 on the octagon. Only the facet ENDS land on one, and on the octagon
 * only one end does.
 *
 * ⚠ **It is forced, and re-dividing cannot help.** Every panel on a ring
 * reaches BOTH walls (Scheme B — *"a panel that stops short of either wall
 * leaves its joist hanging"*), so one count serves both edges. The OUTER edge
 * sets that count: 480in needs at least 10 panels to stay under the 48in
 * maximum. Dividing the 192in inner edge by 10 gives 19.2in. To land the inner
 * joists on a 48in grid you would need 4 panels — and then the outer panels
 * are 120in wide, two and a half times the maximum. **The taper ratio IS the
 * obstruction** (480/192 = 2.5), and his one-vertical-grid rule simply does
 * not reach a shape whose two edges are different lengths.
 *
 * ⚠ **So what carries them is the WALL TOP, not a stud**, and the ring wall
 * already has the part for it: the level truss plate — two flat 2x4s on the
 * two wythes under a 3/4in plywood cap, continuous along every wall. That is
 * exactly a spine for spreading a joist landing between studs. **Whether those
 * two flat 2x4s carry this joist reaction at 19.2in centres is a real
 * structural question and it is Tommy's**, which is why this reports rather
 * than clamps, and why the Review Log entry it feeds is
 * `pending-BI-confirmation`.
 */
export function ringInnerBearingAlignment(
  facets: RingRoofTakeoffFacet[],
  instances: RingRoofTakeoffInstance[],
  groups: RingRoofTakeoffGroup[],
  wallModuleIn: number = WALL_PANEL_MODULE_IN,
): RingInnerBearingAlignment {
  const widthOf = (groupKey: string) =>
    groups.find((g) => g.key === groupKey)?.innerWidthIn ?? 0;
  const perFacet: RingFacetBearingAlignment[] = [];
  for (const facet of facets) {
    const panels = instances
      .filter((i) => i.facetIndex === facet.index)
      .sort((a, b) => a.innerAtIn - b.innerAtIn);
    if (panels.length === 0) continue;
    /* Every joist line: each panel's own start, plus the facet's far end. */
    const stations = panels.map((p) => p.innerAtIn);
    const last = panels[panels.length - 1]!;
    stations.push(last.innerAtIn + widthOf(last.groupKey));
    /* ⚠ An EIGHTH of tolerance, not an exact match: `divideOnEighthGrid`
       quantizes the widths, so a station that "should" be 96 reads 96.25. A
       stud is 1.5in wide, so an eighth is comfortably on it and a quarter is
       not necessarily — this errs toward calling a near miss a miss. */
    const onWallModule = stations.filter((atIn) => {
      const r = Math.abs(atIn) % wallModuleIn;
      return Math.min(r, wallModuleIn - r) <= 0.125 + 1e-9;
    }).length;
    perFacet.push({
      index: facet.index,
      facing: facet.facing,
      innerEdgeIn: facet.innerEdgeIn,
      outerEdgeIn: facet.outerEdgeIn,
      panelCount: panels.length,
      joistSpacingIn: facet.innerEdgeIn / panels.length,
      joistLines: stations.length,
      onWallModule,
    });
  }
  const totalJoistLines = perFacet.reduce((n, f) => n + f.joistLines, 0);
  const offModuleJoistLines = perFacet.reduce((n, f) => n + (f.joistLines - f.onWallModule), 0);
  if (offModuleJoistLines === 0) return { perFacet, totalJoistLines, offModuleJoistLines, note: null };
  const worst = perFacet.reduce((a, b) => (a.joistSpacingIn <= b.joistSpacingIn ? a : b));
  const taper = worst.innerEdgeIn > 0 ? worst.outerEdgeIn / worst.innerEdgeIn : 0;
  const alignedCount = Math.max(1, Math.round(worst.innerEdgeIn / wallModuleIn));
  return {
    perFacet,
    totalJoistLines,
    offModuleJoistLines,
    note:
      `${offModuleJoistLines} of this ring roof's ${totalJoistLines} joist lines land BETWEEN the inner ` +
      `wall's studs rather than on one. On the ${worst.facing} facet the joists are ` +
      `${worst.joistSpacingIn.toFixed(2)}in apart along a ${worst.innerEdgeIn.toFixed(2)}in inner edge, ` +
      `against the inner wall's ${wallModuleIn}in panel-seam grid. It cannot be re-divided away: every ` +
      `ring panel reaches BOTH walls, so one count serves both edges, and this facet's ` +
      `${worst.outerEdgeIn.toFixed(2)}in outer edge needs ${worst.panelCount} panels to stay under the ` +
      `${MAX_PANEL_WIDTH_IN}in maximum. Aligning the inner end would take ${alignedCount}, which makes the ` +
      `outer panels ${(worst.outerEdgeIn / alignedCount).toFixed(1)}in wide — ` +
      `${(worst.outerEdgeIn / alignedCount / MAX_PANEL_WIDTH_IN).toFixed(1)}x the maximum. The ` +
      `${taper.toFixed(2)}:1 taper is the obstruction. What spreads these landings is the wall's own ` +
      `truss plate (two flat 2x4s under a 3/4in cap, continuous along the wall), NOT a stud under each ` +
      `joist — and whether that plate carries this reaction at these centres is unconfirmed.`,
  };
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
  /**
   * ⚠ Where this roof's joists land on the INNER wall, against that wall's
   * own stud grid — see `ringInnerBearingAlignment`. A tapering ring cannot
   * align them, so this reports the figures and names what spreads the load
   * instead.
   */
  innerBearingAlignment: RingInnerBearingAlignment;
}

export interface RingRoofTakeoffInput {
  footprint: Footprint | null;
  /** The panel depth — `thicknessIn`, the same depth every other panel on
   * the building is built to. */
  depthIn: number;
  /** Rise per 12 of run. Undefined and there is no roof to take off.
   *
   * ⚠ **A ring roof has its own pitch dial as of 2026-12-02** —
   * `ringRoofPitchIn12` in `page.tsx`, which stands exactly where the catalog
   * default used to and reaches this through `deckPanelTakeoffInput`, so the
   * ring's panels, the tilted row that carries them, the 3D view and every
   * sheet are at one pitch by construction.
   *
   * ⚠⚠ **A STEEP PITCH CAN MAKE THE PANEL UNBUILDABLE, and that is the
   * dial's real ceiling.** This is the ring's horizontal width over the
   * cosine of the pitch, and the panel reaches the whole way across by
   * Scheme B's rule — so a ring roof cannot be split the way a wide gable
   * roof splits at a ridge. `divideRingFacet` judges it against
   * `MAX_PANEL_LENGTH_IN` and this takeoff reports the refusal; nothing here
   * clamps the pitch down, because a pitch nobody asked for is the fault the
   * dial was built to end. */
  roofPitchIn12: number | undefined;
  /** Height of the OUTER eave above the floor, in feet — the LOW side. */
  outerEaveHeightFt: number | undefined;
  /**
   * ⚠⚠ **IS THIS PROJECT SELLING A ROOF? — his 2026-12-10 scope switch, and
   * THE HALF OF IT THAT IS EASY TO MISS.**
   *
   * A ring roof is a second takeoff. `computeDeckPanelTakeoff` refuses a
   * ring's roof outright and this function builds it instead, so a project
   * scope applied only there would switch the roof off on every building
   * EXCEPT a courtyard — where it would quietly keep selling the whole
   * tapered fan. The two are never both non-zero, which is exactly what makes
   * the omission invisible on any test building without a courtyard.
   *
   * Off, nothing is planned: no facets, no panels, no coverage, no bearing
   * alignment. ⚠ **And `isRing` goes false with it**, which is deliberate:
   * its one reader gates the Review Log's whole ring-roof section, and a
   * section describing a roof nobody is buying is worse than no section. The
   * scope note says why instead.
   *
   * Omitted, true — every existing caller is unchanged.
   */
  includeRoofPanels?: boolean;
}

const EMPTY: RingRoofTakeoff = {
  facets: [],
  instances: [],
  groups: [],
  coverageSqFt: 0,
  isRing: false,
  refusal: null,
  innerBearingAlignment: { perFacet: [], totalJoistLines: 0, offModuleJoistLines: 0, note: null },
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
  const { footprint, depthIn, roofPitchIn12, outerEaveHeightFt, includeRoofPanels = true } = input;
  /* ⚠ **SCOPE FIRST, before the pitch and the eave are even looked at** — see
     `includeRoofPanels`. A project not selling a roof must not be told its
     ring pitch is unresolved; there is simply no roof to take off. */
  if (!includeRoofPanels) return EMPTY;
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

    /* The facet's own frame: the origin at the inner edge's start, running
       along it. Everything about where a panel sits is measured in it. */
    const innerLenFt0 = innerEdgeIn / IN_PER_FT;
    const ux0 = innerLenFt0 > 0 ? (plane.innerEnd.x - plane.innerStart.x) / innerLenFt0 : 1;
    const uy0 = innerLenFt0 > 0 ? (plane.innerEnd.y - plane.innerStart.y) / innerLenFt0 : 0;
    /* ⚠⚠ **WHERE THE OUTER EDGE STARTS, MEASURED rather than assumed.** On a
       ring made by offsetting this is -(outer - inner)/2 and the facet is an
       isosceles trapezoid; on a ring whose loops were edited apart it is
       not, and assuming would skew every panel on the facet. */
    const outerStartOffsetIn =
      ((plane.outerStart.x - plane.innerStart.x) * ux0 + (plane.outerStart.y - plane.innerStart.y) * uy0) *
      IN_PER_FT;

    /* ⚠ The facet is divided over its IN-PLANE run, not its horizontal span.
       The rake angles come out of this call and they are angles in the roof
       plane, where the two edges are `rafterLengthIn` apart. */
    const division = divideRingFacet({
      innerEdgeIn,
      outerEdgeIn,
      spanIn: rafterLengthIn,
      outerStartOffsetIn,
    });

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
      distinctPanelCount: 0,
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
    const ux = ux0;
    const uy = uy0;
    const rotationRad = Math.atan2(uy, ux);
    const tiltRad = -Math.atan2(roofPitchIn12, 12);

    for (const panel of division.panels) {
      const options: TaperedPanelOptions = {
        kind: "roof",
        innerWidthIn: panel.innerWidthIn,
        outerWidthIn: panel.outerWidthIn,
        depthIn,
        lengthIn: rafterLengthIn,
        /* ⚠ **THE PANEL'S OWN SKEW.** Without it every panel is built
           isosceles, and ten isosceles panels anchored along a 192in inner
           edge cover 220.8in of a 480in outer edge while overlapping each
           other by 28 3/4in apiece. */
        outerOffsetIn: panel.outerOffsetIn,
        /* ⚠⚠ **THE TWO END CUTS, 2026-12-01.** Until this line a ring
           roof panel ended SQUARE to its own slope at both ends: its end face
           stood 18.4° off plumb at 4/12 and it bore on a line rather than
           across the wall under it, where a deck roof panel has been plumb
           cut since 2026-10-29.

           ⚠ **The pitch cuts BOTH ends; the seat is the EAVE's alone.** A
           deck panel's one `bearingSeatDepthIn` builds a bird's mouth at its
           eave AND a wedge under its tall end, because a deck roof's tall end
           is a ridge beam or a gable peak and bears LEVEL. A ring roof's tall
           end is the courtyard wall, and that wall carries the cross-tilted
           row whose inclined top plate IS the roof plane — bearing there is
           already flush across the full wall depth, so a wedge would stand
           the panel OFF its own bearing. See `TaperedPanelOptions`. */
        pitchIn12: roofPitchIn12,
        bearingSeatDepthIn: depthIn,
      };
      const built = buildTaperedPanelMembers(options);
      if (built.refusal !== null) {
        refusals.push(built.refusal);
        continue;
      }

      /* ⚠ Rounded into the key so two panels an eighth of an inch apart are
         two drawings, not one — `divideOnEighthGrid` makes near-identical
         panels, and "near" is a real cut difference. */
      /* ⚠ **THE SKEW IS PART OF THE PANEL'S IDENTITY.** Two panels with the
         same two widths are only the same part if they lean the same way:
         the one at a facet's hip and the one at its centre share every
         dimension and are different shapes. Leaving the offset out of this
         key is what let 40 panels of ten different shapes collapse into two
         drawings. Its MIRROR is a different part too, as it is for a mitred
         floor panel — a left-hand hip cannot be fitted at the right-hand
         one. */
      const key = [
        panel.innerWidthIn.toFixed(3),
        panel.outerWidthIn.toFixed(3),
        rafterLengthIn.toFixed(3),
        depthIn.toFixed(3),
        panel.outerOffsetIn.toFixed(3),
        /* ⚠ The PITCH is part of the panel's identity now that it cuts
           both ends. Two panels of the same four dimensions at different
           pitches are different parts — and while a ring has only one pitch
           today (the catalog default, which is its own Review Log entry), a
           key that leaves out something the members depend on is the bug that
           collapsed ten shapes into two drawings. */
        roofPitchIn12.toFixed(3),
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
          outerOffsetIn: panel.outerOffsetIn,
          /* ⚠ A panel at the middle of a facet is square, and a hair of
             floating-point either side of zero prints as "-0.0°" on its own
             sheet title. Snapped here, at the one place the number is
             published from, rather than at each reader. */
          startRakeDeg: Math.abs(built.startRakeDeg) < 1e-6 ? 0 : built.startRakeDeg,
          endRakeDeg: Math.abs(built.endRakeDeg) < 1e-6 ? 0 : built.endRakeDeg,
          startJoistLengthIn: built.startJoistLengthIn,
          endJoistLengthIn: built.endJoistLengthIn,
          startJoistCutLengthIn: built.startJoistCutLengthIn,
          endJoistCutLengthIn: built.endJoistCutLengthIn,
          eaveBirdsMouthApproximation: built.eaveBirdsMouthApproximation,
          /* ⚠ **THE DIAPHRAGM FIGURE THIS PANEL CARRIES — and it is part of
             the group rather than a building-wide number because every panel
             on a facet solves its own.** A ring facet tapers, so the panel at
             a hip and the panel at the centre take different traverse counts
             at different angles out of the same figure. One number for the
             roof would be the hip panel's or the middle one's, never both. */
          bracing: built.bracing,
          options,
          members: built.members,
          capMembers: buildTaperedPanelCapMembers(options),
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
          /* ⚠⚠ **THE ANCHOR IS THE PANEL'S TOP, so it has to clear the
             roofline by the panel's PLUMB thickness for the UNDERSIDE to
             land on it** — 16 3/8in on a 15 1/2in panel at 4:12, because a
             leaning panel is thicker measured vertically than it is deep.
             The deck roof has read `roofTopAboveRooflineIn` for this since
             2026-10-30 and the ring roof did not, so it hung a whole panel
             depth low: its underside buried into the inner wall's top at one
             end and into the outer wall's at the other, instead of bearing
             on either. The gable end's own lift reads the same function, so
             flush is true by construction rather than by coincidence. */
          anchorYFt: plane.innerHeightFt + roofTopAboveRooflineIn(depthIn, roofPitchIn12) / IN_PER_FT,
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

  /* ⚠ How many drawings each facet really needs — counted from the group
     keys its panels landed in, so it cannot disagree with the sheets. */
  for (const facet of facets) {
    facet.distinctPanelCount = new Set(
      instances.filter((i) => i.facetIndex === facet.index).map((i) => i.groupKey),
    ).size;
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
    innerBearingAlignment: ringInnerBearingAlignment(facets, instances, [...groupByKey.values()]),
  };
}
