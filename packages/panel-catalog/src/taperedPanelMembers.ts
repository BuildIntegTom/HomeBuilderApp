import type { PanelMember } from "./componentSchema";
import { LUMBER_SPECIES_GRADE, PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN, SKIN_THICKNESS_IN } from "./panelMemberHelpers";
import {
  ANTI_TWIST_SPACING_IN,
  ANTI_TWIST_WEB_PLY_SPEC,
  ANTI_TWIST_WEB_THICKNESS_IN,
  JOIST_2X6_THICKNESS_IN,
  JOIST_2X6_WIDTH_IN,
} from "./floorRoofPanelMembers";

/**
 * A floor/roof panel whose two ends are different widths — the panel a ring
 * roof is tiled with.
 *
 * `divideRingFacet` already decides how many of these a facet needs and how
 * wide each end is; this builds one. Scheme B, chosen 2026-10-23: *"Identical
 * tapered panels sounds awesome."*
 *
 * ⚠ **Its two side joists are not parallel.** That is the whole difference
 * from the rectangular panel, and it follows from the facet: a ring's outer
 * edge is longer than its inner one, so a panel spanning between them has to
 * splay. The joists are still straight boards — they just do not run square
 * to the ends.
 */

export interface TaperedPanelOptions {
  kind: "floor" | "roof";
  /** Width at the panel's start (the inner ring on a courtyard roof). */
  innerWidthIn: number;
  /** Width at the far end, which on a ring roof is the longer one. */
  outerWidthIn: number;
  depthIn: number;
  /** How far the panel reaches, inner wall to outer wall. */
  lengthIn: number;
  /**
   * ⚠⚠ **WHERE THE OUTER END SITS ACROSS THE PANEL, relative to its own
   * inner end's left corner.** This is what lets a panel be the real
   * quadrilateral its place on the facet asks for rather than a symmetric
   * trapezoid.
   *
   * Omitted, the panel is ISOSCELES: the outer end overhangs equally at both
   * sides, `-(outerWidthIn - innerWidthIn) / 2`. That is the shape only the
   * panels at a facet's CENTRE really have.
   *
   * ⚠ **Leaving it out is what put a ring roof's panels in the wrong
   * place.** Every panel was built isosceles and anchored at its own inner
   * offset, so on a 480in facet divided ten ways the panels overlapped each
   * other by 28 3/4in apiece and the drawn roof spanned **220.8in of 480in**
   * — the ring's four corners open to the sky while the paperwork, which
   * sums trapezoid areas and never asks where they sit, read exactly right.
   * Measured in the browser 2026-11-29.
   */
  outerOffsetIn?: number;
}

export interface TaperedPanelResult {
  members: PanelMember[];
  /**
   * How far each side leans off square, in degrees — **two numbers, because
   * a panel off the centre of a facet leans the SAME WAY at both sides.**
   * Positive leans toward the panel's end (its right), negative toward its
   * start. An isosceles panel reads `-r` and `+r`; a hip panel on a square
   * ring's facet reads about -43° and -37°.
   */
  startRakeDeg: number;
  endRakeDeg: number;
  /** The real cut length of each side joist, longer than the panel because
   *  it leans — and the two differ whenever the panel is not isosceles. */
  startJoistLengthIn: number;
  endJoistLengthIn: number;
  refusal: string | null;
}

export function buildTaperedPanelMembers(options: TaperedPanelOptions): TaperedPanelResult {
  const { innerWidthIn, outerWidthIn, depthIn, lengthIn } = options;
  const empty = { members: [], startRakeDeg: 0, endRakeDeg: 0, startJoistLengthIn: 0, endJoistLengthIn: 0 };

  if (!(innerWidthIn > 0) || !(outerWidthIn > 0)) {
    return { ...empty, refusal: "A tapered panel needs a width at both ends." };
  }
  if (!(lengthIn > 0) || !(depthIn > 0)) {
    return { ...empty, refusal: "A tapered panel needs a span and a depth." };
  }
  if (Math.min(innerWidthIn, outerWidthIn) < 2 * JOIST_2X6_THICKNESS_IN) {
    return {
      ...empty,
      refusal:
        `The narrow end measures ${Math.min(innerWidthIn, outerWidthIn)}in, which cannot hold the two joists ` +
        `that are ${2 * JOIST_2X6_THICKNESS_IN}in on their own.`,
    };
  }

  /* ⚠ **THE PANEL IS A QUADRILATERAL, NOT NECESSARILY A SYMMETRIC ONE.**
     Its inner end spans local x 0..innerWidthIn and its outer end spans
     `outerOffsetIn` .. `outerOffsetIn + outerWidthIn`, so each side edge
     leans by its own amount and they can lean the SAME way. */
  const outerOffsetIn = options.outerOffsetIn ?? -(outerWidthIn - innerWidthIn) / 2;
  const startSpreadIn = outerOffsetIn;
  const endSpreadIn = outerOffsetIn + outerWidthIn - innerWidthIn;
  const startRakeDeg = (Math.atan2(startSpreadIn, lengthIn) * 180) / Math.PI;
  const endRakeDeg = (Math.atan2(endSpreadIn, lengthIn) * 180) / Math.PI;
  const startJoistLengthIn = Math.hypot(lengthIn, startSpreadIn);
  const endJoistLengthIn = Math.hypot(lengthIn, endSpreadIn);
  /** Where each side edge stands at a fraction `t` down the panel. */
  const leftAt = (t: number) => startSpreadIn * t;
  const rightAt = (t: number) => innerWidthIn + endSpreadIn * t;

  const members: PanelMember[] = [];

  /* ⚠ The joists follow the raked EDGES, so each is recorded by its centre
     with a tilt, the same convention a diagonal brace uses. A joist laid out
     square here would stick out of one end and fall short at the other. */
  for (const [side, sign] of [
    ["left", -1],
    ["right", 1],
  ] as [string, number][]) {
    const innerXIn = sign < 0 ? JOIST_2X6_THICKNESS_IN / 2 : innerWidthIn - JOIST_2X6_THICKNESS_IN / 2;
    const outerXIn =
      sign < 0
        ? outerOffsetIn + JOIST_2X6_THICKNESS_IN / 2
        : outerOffsetIn + outerWidthIn - JOIST_2X6_THICKNESS_IN / 2;
    const rakeHereDeg = sign < 0 ? startRakeDeg : endRakeDeg;
    const joistHereIn = sign < 0 ? startJoistLengthIn : endJoistLengthIn;
    for (const [face, yIn] of [
      ["bottom", 0],
      ["top", depthIn - JOIST_2X6_WIDTH_IN],
    ] as [string, number][]) {
      members.push({
        memberId: `tapered_joist_${side}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x6",
        actualDimsIn: { thicknessIn: JOIST_2X6_THICKNESS_IN, widthIn: JOIST_2X6_WIDTH_IN, lengthIn: joistHereIn },
        orientation: "vertical",
        position: {
          xIn: (innerXIn + outerXIn) / 2,
          yIn,
          zIn: lengthIn / 2,
          rotationDeg: 0,
          tiltDeg: rakeHereDeg,
        },
        role: "stud",
        qty: 1,
        notes:
          face === "bottom"
            ? `raked ${rakeHereDeg.toFixed(2)}deg off square — this side alone; the other leans ` +
              `${(sign < 0 ? endRakeDeg : startRakeDeg).toFixed(2)}deg, and the panel goes from ` +
              `${innerWidthIn}in to ${outerWidthIn}in`
            : undefined,
      });
    }
  }

  /* ⚠ BOTH LIDS ARE STRUCTURAL, same as the rectangular panel's: a skin
     faced with 2x4s laid edge to edge across the whole lid, the last ripped
     to fit. His spec, and it was missing here — a tapered panel came out
     with 7 members where the rectangular one has 23, which is why a ring
     roof looked thin next to everything else. */
  for (const [atEnd, zBase, widthAtEndIn, leftXIn] of [
    ["inner", 0, innerWidthIn, 0],
    ["outer", lengthIn - SKIN_THICKNESS_IN - PLATE_2X4_THICKNESS_IN, outerWidthIn, outerOffsetIn],
  ] as [string, number, number, number][]) {
    const startXIn = leftXIn;
    members.push({
      memberId: `tapered_lid_${atEnd}_skin`,
      material: "plywood",
      speciesGrade: null,
      plySpec: "3/4in_5ply_CDX",
      nominalSize: null,
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: depthIn, lengthIn: widthAtEndIn },
      orientation: "flat",
      position: { xIn: startXIn, yIn: 0, zIn: zBase, rotationDeg: 0 },
      role: "skin",
      qty: 1,
      notes: `${atEnd} lid — ${widthAtEndIn}in wide, which is NOT the other end's width`,
    });

    /* The lid's own 2x4 faces, each running through the DEPTH and stacked
       across this end's width, the last ripped. */
    const fullCount = Math.floor(widthAtEndIn / PLATE_2X4_WIDTH_IN);
    const rippedIn = widthAtEndIn - fullCount * PLATE_2X4_WIDTH_IN;
    const faceWidths = [
      ...Array.from({ length: fullCount }, () => PLATE_2X4_WIDTH_IN),
      ...(rippedIn > 1e-9 ? [rippedIn] : []),
    ];
    let faceXIn = startXIn;
    for (const [faceIndex, faceWidthIn] of faceWidths.entries()) {
      members.push({
        memberId: `tapered_lid_${atEnd}_face_${faceIndex}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: faceWidthIn, lengthIn: depthIn },
        orientation: "horizontal",
        position: { xIn: faceXIn, yIn: 0, zIn: zBase + SKIN_THICKNESS_IN, rotationDeg: 180 },
        role: "stud",
        qty: 1,
        notes:
          faceWidthIn < PLATE_2X4_WIDTH_IN - 1e-9
            ? `ripped to ${faceWidthIn.toFixed(3)}in wide — the last one on the ${atEnd} lid`
            : undefined,
      });
      faceXIn += faceWidthIn;
    }
  }

  /* ⚠ Anti-twist girts are cut to the width AT THEIR OWN STATION, which
     changes down the panel. One cut length for all of them would be right in
     at most one place. */
  const firstFaceIn = SKIN_THICKNESS_IN;
  let index = 0;
  for (let zIn = firstFaceIn + ANTI_TWIST_SPACING_IN; zIn < lengthIn - firstFaceIn; zIn += ANTI_TWIST_SPACING_IN) {
    const t = zIn / lengthIn;
    const clearIn = rightAt(t) - leftAt(t) - 2 * JOIST_2X6_THICKNESS_IN;
    if (clearIn <= 0) continue;
    const girtXIn = leftAt(t) + JOIST_2X6_THICKNESS_IN;
    members.push({
      memberId: `tapered_anti_twist_${index}_web`,
      material: "osb",
      speciesGrade: null,
      plySpec: ANTI_TWIST_WEB_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: ANTI_TWIST_WEB_THICKNESS_IN, widthIn: depthIn, lengthIn: clearIn },
      orientation: "flat",
      position: { xIn: girtXIn, yIn: 0, zIn, rotationDeg: 0 },
      role: "girt_web",
      qty: 1,
      notes: index === 0 ? "cut to the panel's width at THIS station — every one differs" : undefined,
    });
    /* Its two 2x4 ties, horizontal, one tying the top chords and one the
       bottom — the same part the rectangular panel's girts carry, and
       likewise cut to the clear width at this station. */
    for (const [face, yIn] of [
      ["bottom", 0],
      ["top", depthIn - PLATE_2X4_WIDTH_IN],
    ] as [string, number][]) {
      members.push({
        memberId: `tapered_anti_twist_${index}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: clearIn },
        orientation: "flat",
        position: { xIn: girtXIn, yIn, zIn: zIn + ANTI_TWIST_WEB_THICKNESS_IN, rotationDeg: 0 },
        role: "blocking",
        qty: 1,
        notes: index === 0 && face === "bottom" ? `ties the ${face} chords laterally` : undefined,
      });
    }
    index++;
  }

  return { members, startRakeDeg, endRakeDeg, startJoistLengthIn, endJoistLengthIn, refusal: null };
}

/** Re-exported so a caller sizing a tapered panel has the plate constants to
 * hand without reaching into the helpers module. */
export { PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN };
