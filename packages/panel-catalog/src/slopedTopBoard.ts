import type { PanelMember } from "./componentSchema";
import {
  LUMBER_SPECIES_GRADE,
  braceLongestEdgeIn,
  plumbEndedSlopedBoardCornersIn,
} from "./panelMemberHelpers";

/**
 * ⚠ **THE ONE BUILDER FOR A BOARD LYING FLAT ON A DOUBLY-TILTED PLANE** — a
 * board raked along its length AND bevelled across its width, with PLUMB
 * (vertical) ends.
 *
 * It was a closure inside `buildGablePanelMembers` until 2026-12-07, which was
 * correct while the gable's top plate was the only such board in the app. The
 * raked truss plate over the gable row is the second, and it is the SAME
 * board — two flat 2x4s and a plywood cap, lying on the roof plane:
 *
 * > *"a 2x4 above the outer wythe and a 2x4 above the interior wythe both
 * > laying flat with a 3/4-in piece of plywood on top. No beveling or ripping
 * > the 2x4s or plywood, they just simply are slanted lined up flush where
 * > they meet the panel and then run wild wherever they go."* — Tommy,
 * > 2026-12-07
 *
 * Promoted rather than copied, on this repo's own rule: a second copy would
 * be two recipes that agree today. The gable's own top plate still calls it
 * through a thin wrapper that binds the context below, so its members are
 * unchanged to the last bit.
 *
 * ⚠ **THE WHOLE DIFFICULTY IS THAT A PERPENDICULAR THICKNESS IS NOT A
 * VERTICAL ONE**, and this app has subtracted them as if they were equal
 * three separate times (see `roofTopAboveRooflineIn`, whose doc records the
 * other two). `tiltedMember` takes a CENTRELINE and lays the thickness
 * perpendicular to it, so dropping a centreline by half a board's thickness
 * leaves its top face `half x (1/cos - 1)` ABOVE where it was asked for —
 * 0.020in on a top skin at 4:12, and 0.081in of a 2x4 plate driven INTO the
 * skin above it. Dividing by `cos(planeDipRad)` is the whole fix.
 */
export interface SlopedPlaneContext {
  /**
   * ⚠ The plane's TRUE dip, `atan(hypot(rakeSlope, crossSlope))` — the roof's
   * pitch on a bevelled facet, NOT the rake. With no cross rise it IS the
   * rake angle, so a box's arithmetic is unchanged to the last bit. See
   * `gableTopPlaneDipRad`.
   */
  planeDipRad: number;
  /** The rake along the board's length, in degrees — what a shop sets the rip
   *  to, and the member's own `tiltDeg`. */
  ripAngleDeg: number;
  /** The fall through the depth, per inch of depth. 0 means no second bevel,
   *  and then no far-face quad is emitted at all. */
  crossSlope: number;
}

/**
 * ⚠ **A DOUBLY-TILTED PLANE'S TRUE DIP, which is NOT its rake** —
 * `atan(hypot(rakeSlope, crossSlope))`.
 *
 * On a bevelled facet a board lies on a plane tilted two ways at once, and the
 * rake alone understates how steeply it really falls. With no cross slope this
 * IS the rake angle, so a box's arithmetic is unchanged to the last bit.
 *
 * `gableTopPlaneDipRad` is the same function under its original name, kept
 * because tests and the gable builder call it there.
 */
export function slopedPlaneDipRad(rakeSlope: number, crossSlope: number): number {
  return Math.atan(Math.hypot(rakeSlope, crossSlope));
}

/** A perpendicular offset turned into the VERTICAL drop that puts a face where
 *  it was asked for. The one conversion this module exists for. */
export function verticalForPerpendicularIn(
  perpendicularIn: number,
  planeDipRad: number,
): number {
  return perpendicularIn / Math.cos(planeDipRad);
}

export interface SlopedTopBoardArgs {
  memberId: string;
  material: PanelMember["material"];
  plySpec: PanelMember["plySpec"];
  nominalSize: PanelMember["nominalSize"];
  /** Across the board's FACE — its thickness measured perpendicular to the
   *  plane it lies on, which is the number his "2 1/4in" is quoted in. */
  perpendicularThicknessIn: number;
  /** How far the board runs through the panel's depth. */
  crossWidthIn: number;
  fromXIn: number;
  toXIn: number;
  /**
   * This board's own TOP face, at a panel x and a panel depth. Both faces are
   * parallel to the plane for a plate or a skin, so it is read at the two
   * depth extremes and the prism joins them.
   */
  topAtIn: (xIn: number, yIn: number) => number;
  centerDepthIn: number;
  role: PanelMember["role"];
  notes: string;
}

/**
 * ⚠ **PLUMB ends, not square ones.** `tiltedMember` drew these as rectangles
 * rotated about their centres, so the ends came out square to the rip and the
 * panel's corners were visibly wrong: *"The corners of the gable end panels
 * are not plumb cut"* — Tommy, 2026-11-01.
 */
export function buildSlopedTopBoard(
  ctx: SlopedPlaneContext,
  args: SlopedTopBoardArgs,
): PanelMember {
  const {
    memberId,
    material,
    plySpec,
    nominalSize,
    perpendicularThicknessIn,
    crossWidthIn,
    fromXIn,
    toXIn,
    topAtIn,
    centerDepthIn,
    role,
    notes,
  } = args;
  const verticalThicknessIn = verticalForPerpendicularIn(
    perpendicularThicknessIn,
    ctx.planeDipRad,
  );
  const nearDepthIn = centerDepthIn - crossWidthIn / 2;
  const farDepthIn = centerDepthIn + crossWidthIn / 2;
  const faceCornersIn = (atDepthIn: number) =>
    plumbEndedSlopedBoardCornersIn(
      fromXIn,
      topAtIn(fromXIn, atDepthIn),
      toXIn,
      topAtIn(toXIn, atDepthIn),
      verticalThicknessIn,
    );
  const cornersIn = faceCornersIn(nearDepthIn);
  const farFaceCornersIn = faceCornersIn(farDepthIn);
  const topAtFromXIn = topAtIn(fromXIn, nearDepthIn);
  const topAtToXIn = topAtIn(toXIn, nearDepthIn);
  return {
    memberId,
    material,
    speciesGrade: material === "dimensional_lumber" ? LUMBER_SPECIES_GRADE : null,
    plySpec,
    nominalSize,
    actualDimsIn: {
      thicknessIn: perpendicularThicknessIn,
      widthIn: crossWidthIn,
      /* The LONG POINT — the rake-length of the board's own top edge, which is
         what a shop cuts to. Over BOTH depth faces: a compound cut makes one
         face's edge the longer. */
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
      tiltDeg: ctx.ripAngleDeg,
      trapezoidCornersIn: cornersIn,
      /* It stands on its thickness and runs `crossWidthIn` through the panel's
         depth — see `trapezoidDepthIn`. */
      trapezoidDepthIn: crossWidthIn,
      /* ⚠ The compound bevel: the far depth face is the SAME plane read
         further through the wall. Both of this board's faces are parallel to
         it, which is what makes the two quads a translation of each other — a
         stud's are not. */
      ...(ctx.crossSlope !== 0 && { trapezoidFarCornersIn: farFaceCornersIn }),
    },
    role,
    qty: 1,
    notes,
  };
}
