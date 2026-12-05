import { buildBoxBeamMembers } from "./boxBeamMembers";
import { buildBracedPanelMembers } from "./bracedPanelMembers";
import type { PanelMember } from "./componentSchema";
import { buildGablePanelMembers } from "./gablePanelMembers";
import { LUMBER_SPECIES_GRADE, buildGirtRows, buildNailer, tiltedMember } from "./panelMemberHelpers";
import type { WorldPlacedPanel } from "./panelObjExport";
import { buildStandardPanelMembers } from "./standardPanelMembers";

/**
 * ⚠ The standard panel AS IT WAS when the fixture was captured.
 *
 * The fixture is a frozen record of the EXPORTER's output and must never be
 * regenerated. But its input was never frozen: it calls the live builder, so
 * any member added to the standard panel later changes the input and breaks
 * the comparison without the exporter having moved at all.
 *
 * That happened on 2026-10-23, when 4ft wall panels gained a centre nailer
 * stud. The nailer is not a new member SHAPE — it is an ordinary vertical
 * box, already represented several times over in this fixture — so dropping
 * it loses no coverage, and keeping the input fixed is what lets the fixture
 * go on proving what it was written to prove.
 */
function goldenStandardPanelMembers(): PanelMember[] {
  /* ⚠ **And the OPTIONAL NAILER as it was, re-added by hand from 2026-12-05.**
     `buildStandardPanelMembers` used to push `buildNailer(widthIn, heightIn)`
     for every `includeNailer` call. It no longer does when a centre nailer
     stud already fills that exact slot — which a 48in panel's does, so this
     input lost a member and the frozen file no longer matched, with the
     exporter untouched. Tommy settled that duplicate (see
     `centreNailerStudOccupiesNailerSpanIn`); the fixture's bargain is that its
     INPUT is replayed, not regenerated, so the board is stated here instead.

     Appended LAST, which is where the builder pushed it: after the girt rows
     and after the centre studs this filter drops. A plain flat vertical box is
     a shape this fixture covers many times over, so nothing about the
     exporter's coverage turns on keeping it — only the byte comparison does. */
  return [
    ...buildStandardPanelMembers(48, 14, 96, true).filter((m) => !m.memberId.startsWith("stud_centre_")),
    buildNailer(48, 96),
  ];
}

/**
 * ⚠ The girt web AS IT WAS when the fixture was captured, for the same
 * reason.
 *
 * On 2026-10-23 the web stopped being a flat 8 3/4in and started being ripped
 * to the clear space between the studs it runs past, because at 8 3/4 it
 * measurably stood 1/8in inside every one of them. On this fixture's 14in-deep
 * panels that takes the web to 7in — a change to the PANEL, not to the
 * exporter, and the fixture exists to pin the exporter.
 *
 * A web is a plain flat box, a shape this fixture covers many times over, so
 * holding it at its captured size loses no coverage.
 */
const CAPTURED_GIRT_WEB_HEIGHT_IN = 8.75;

/**
 * ⚠ **The gable panel AS IT WAS when the fixture was captured — and it is
 * now rebuilt here rather than patched out of the live builder.**
 *
 * This had grown into three successive corrections applied on top of
 * `buildGablePanelMembers`: a centreline drop (2026-10-31), the girt rows
 * (2026-11-01), and it would now need a fourth. On 2026-11-01 the gable's
 * top skin, top plates and corner studs stopped being BOXES and became real
 * four-cornered prisms with plumb ends and raked tops (Tommy: *"The corners
 * of the gable end panels are not plumb cut"*), which is a change of SHAPE,
 * not of position — there is nothing left to patch.
 *
 * So the captured members are stated outright. The fixture exists to pin the
 * EXPORTER against every member shape that existed before n-gon prisms, and
 * a tilted box and a plain vertical box are exactly two of those shapes; the
 * live gable's new trapezoids are a shape the braced panel already covers
 * here several times over. Nothing is lost, and the fixture stops moving
 * every time the panel does.
 *
 * ⚠ **This must never be regenerated from the live builder.** That is the
 * whole bargain: a frozen record of what the exporter emitted, replayed.
 */
function goldenGablePanelMembers(): PanelMember[] {
  const widthIn = 48;
  const depthIn = 14;
  const leftIn = 12;
  const rightIn = 60;
  /* The live builder still emits these three unchanged, and reading them
     from it keeps the fixture's input honest about the parts that have NOT
     moved. */
  const live = buildGablePanelMembers(widthIn, depthIn, leftIn, rightIn, false);
  const unchanged = ["bottom_plate_skin", "bottom_plate_2x4_ext", "bottom_plate_2x4_int"].map(
    (id) => live.find((m) => m.memberId === id)!,
  );

  /* Flat-topped boxes, one per corner, in the builder's own id order:
     (near depth, left), (near, right), (far, left), (far, right). */
  const studs: PanelMember[] = [];
  let idx = 0;
  for (const yIn of [0, depthIn - 3.5]) {
    for (const [side, xIn] of [[leftIn, 0] as const, [rightIn, widthIn - 1.5] as const]) {
      idx++;
      studs.push({
        memberId: `stud_corner_${idx}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: side - 1.5 },
        orientation: "vertical",
        position: { xIn, yIn, zIn: 0.75, rotationDeg: 0 },
        role: "stud",
        qty: 1,
      });
    }
  }

  /* Tilted boxes, centreline-anchored, with the pre-2026-10-31 drop: a
     PERPENDICULAR half-thickness subtracted as if it were vertical. */
  const heightAtXIn = (xIn: number) => leftIn + ((rightIn - leftIn) * xIn) / widthIn;
  const tops = [
    tiltedMember(
      "top_plate_2x4_ext",
      "dimensional_lumber",
      null,
      "2x4",
      1.5,
      3.5,
      1.5,
      heightAtXIn(1.5) - 1.5,
      widthIn - 1.5,
      heightAtXIn(widthIn - 1.5) - 1.5,
      3.5 / 2,
      "plate",
      "as captured",
    ),
    tiltedMember(
      "top_plate_2x4_int",
      "dimensional_lumber",
      null,
      "2x4",
      1.5,
      3.5,
      1.5,
      heightAtXIn(1.5) - 1.5,
      widthIn - 1.5,
      heightAtXIn(widthIn - 1.5) - 1.5,
      depthIn - 3.5 / 2,
      "plate",
      "as captured",
    ),
    tiltedMember(
      "top_plate_skin",
      "plywood",
      "3/4in_5ply_CDX",
      null,
      0.75,
      depthIn,
      0,
      leftIn - 0.375,
      widthIn,
      rightIn - 0.375,
      depthIn / 2,
      "skin",
      "as captured",
    ),
  ];

  /* And the two girt rows it carried before the count came off the short
     edge — last in the builder's order, the nailer being off here. */
  return [...unchanged, ...studs, ...tops, ...buildGirtRows(2, widthIn, depthIn, leftIn - 2 * 0.75)];
}

function asCaptured(members: PanelMember[]): PanelMember[] {
  return members.map((m) => {
    /* ⚠ **The chevron's centre connector AS IT WAS when the fixture was
       captured — a plain square-ended vertical box.** On 2026-11-24 its two
       ends were cut to the brace's own pitch, so it stopped being a box and
       became a trapezoid prism. That is a change of SHAPE, and the fixture
       pins the EXPORTER, not the panel.

       Nothing is lost by holding it: a trapezoid prism is the one shape this
       fixture already covers most heavily — eight brace trapezoids across the
       two braced panels here — while a plain vertical box is a shape the
       connector was, at capture, one of the few examples of.

       Rebuilt from the live member rather than hardcoded, so it stays honest
       about where the braces are: the captured box ran between the two
       braces' CENTRELINE crossings at mid-width, and each face is a straight
       line, so the mean of that face's two edge corners is exactly the
       centreline crossing it used to read. */
    if (m.memberId === "brace_center_connector" && m.position.trapezoidCornersIn) {
      const zs = m.position.trapezoidCornersIn.map((c) => c.zIn).sort((a, b) => a - b);
      const bottomZIn = (zs[0]! + zs[1]!) / 2;
      const topZIn = (zs[2]! + zs[3]!) / 2;
      return {
        ...m,
        actualDimsIn: { ...m.actualDimsIn, lengthIn: topZIn - bottomZIn },
        position: {
          xIn: m.position.xIn - m.actualDimsIn.thicknessIn / 2,
          yIn: 0,
          zIn: bottomZIn,
          rotationDeg: 0,
        },
      };
    }
    if (!/^girt_\d+_web$/.test(m.memberId)) return m;
    const nowIn = m.actualDimsIn.widthIn;
    return {
      ...m,
      actualDimsIn: { ...m.actualDimsIn, widthIn: CAPTURED_GIRT_WEB_HEIGHT_IN },
      position: { ...m.position, yIn: m.position.yIn + (nowIn - CAPTURED_GIRT_WEB_HEIGHT_IN) / 2 },
    };
  });
}
import { buildTrussPlateMembers } from "./trussPlateMembers";

/**
 * The member set behind `panelObjExport.test.ts`'s GOLDEN test — a broad,
 * deliberately representative slice of every member shape this app emits
 * today: plain boxes in all four orientations (including the rotationDeg
 * 90/180 variants `memberBoxSizeIn` special-cases), a center-anchored
 * tilted "diagonal", and real trapezoid-prism braces from both brace
 * patterns.
 *
 * It exists as its own module (not inline in the test) so the fixture
 * `objGolden.fixture.obj` could be generated from exactly the same input
 * the test replays. The fixture was captured BEFORE `memberFaceIndices`
 * and the `vertexCount += corners.length` fix landed, and must never be
 * regenerated — the whole point is that it is a frozen record of the
 * exporter's output for every member that existed before n-gon prisms.
 */
export function goldenMembers(): PanelMember[] {
  const handBuilt: PanelMember[] = [
    {
      memberId: "hand_flat",
      material: "plywood",
      speciesGrade: null,
      plySpec: "3/4in_5ply_CDX",
      nominalSize: null,
      actualDimsIn: { thicknessIn: 0.75, widthIn: 14, lengthIn: 48 },
      orientation: "flat",
      position: { xIn: 1.25, yIn: 2.5, zIn: 3.75, rotationDeg: 0 },
      role: "skin",
      qty: 1,
    },
    {
      memberId: "hand_vertical",
      material: "dimensional_lumber",
      speciesGrade: "No. 2 Pine",
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 92.25 },
      orientation: "vertical",
      position: { xIn: 10, yIn: 0, zIn: 0.75, rotationDeg: 0 },
      role: "stud",
      qty: 1,
    },
    {
      memberId: "hand_horizontal",
      material: "dimensional_lumber",
      speciesGrade: "No. 2 Pine",
      plySpec: null,
      nominalSize: "2x6",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 5.5, lengthIn: 48 },
      orientation: "horizontal",
      position: { xIn: 0, yIn: 1, zIn: 20, rotationDeg: 0 },
      role: "plate",
      qty: 1,
    },
    {
      memberId: "hand_horizontal_rot90",
      material: "dimensional_lumber",
      speciesGrade: "No. 2 Pine",
      plySpec: null,
      nominalSize: "2x6",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 5.5, lengthIn: 30 },
      orientation: "horizontal",
      position: { xIn: 4, yIn: 5, zIn: 6, rotationDeg: 90 },
      role: "blocking",
      qty: 1,
    },
    {
      memberId: "hand_horizontal_rot180",
      material: "dimensional_lumber",
      speciesGrade: "No. 2 Pine",
      plySpec: null,
      nominalSize: "2x6",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 5.5, lengthIn: 30 },
      orientation: "horizontal",
      position: { xIn: 7, yIn: 8, zIn: 9, rotationDeg: 180 },
      role: "blocking",
      qty: 1,
    },
    {
      memberId: "hand_diagonal_tilted",
      material: "dimensional_lumber",
      speciesGrade: "No. 2 Pine",
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 60 },
      orientation: "diagonal",
      position: { xIn: 24, yIn: 7, zIn: 48, rotationDeg: 0, tiltDeg: 37.5 },
      role: "brace",
      qty: 1,
    },
    {
      memberId: "hand_mesh_opacity",
      material: "wire_mesh",
      speciesGrade: null,
      plySpec: null,
      nominalSize: null,
      actualDimsIn: { thicknessIn: 0.125, widthIn: 240, lengthIn: 480 },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
      role: "skin",
      qty: 1,
      opacityOverride: 0.75,
    },
  ];

  return [
    ...asCaptured(goldenStandardPanelMembers()),
    ...asCaptured(buildBracedPanelMembers(48, 14, 96, true, "chevron", false, true)),
    ...asCaptured(buildBracedPanelMembers(48, 14, 96, false, "hatch", true, true)),
    ...asCaptured(goldenGablePanelMembers()),
    ...goldenTrussPlateMembers(),
    ...buildBoxBeamMembers(96, 14),
    ...handBuilt,
  ];
}

/**
 * ⚠ **The truss plate AS IT WAS when the fixture was captured** — a 2x4 on
 * the interior wythe and a **2x6** on the exterior, which was his earlier
 * spec: *"a 2x4 run on inside wyth and 2x6 on outside wyth topped with 3/4in
 * plywood"*.
 *
 * On 2026-11-01 he superseded it: *"two 2x4's and a default 8.5" piece of
 * timber HP insulation"*, so the live builder's exterior member is a 2x4 and
 * the Timber HP cavity grew from 6 1/2in to 8 1/2in. That is a change to the
 * PART; this fixture exists to pin the EXPORTER, and three flat boxes are
 * three flat boxes whichever width they are. Stating them here keeps the
 * golden file still.
 *
 * ⚠ **Never regenerate this from the live builder.** That is the bargain:
 * a frozen record of what the exporter emitted, replayed.
 */
function goldenTrussPlateMembers(): PanelMember[] {
  const lengthIn = 96;
  const depthIn = 14;
  const live = buildTrussPlateMembers(lengthIn, depthIn);
  const interior = live.find((m) => m.memberId === "truss_plate_2x4_interior")!;
  const skin = live.find((m) => m.memberId === "truss_plate_skin")!;
  return [
    interior,
    {
      ...live.find((m) => m.memberId === "truss_plate_2x4_exterior")!,
      memberId: "truss_plate_2x6_exterior",
      nominalSize: "2x6",
      actualDimsIn: { thicknessIn: 1.5, widthIn: 5.5, lengthIn },
      notes: "Exterior-wythe edge — its own width is the roof truss's bearing inset from the exterior face.",
    },
    skin,
  ];
}

/** The whole-building counterpart of `goldenMembers` — rotated placements
 * plus the `members: null` placeholder-blob branch, so all three of
 * `panelObjExport.ts`'s vertex-count sites are exercised by the golden. */
export function goldenPanels(): WorldPlacedPanel[] {
  return [
    {
      label: "panel_a",
      worldXIn: 0,
      worldZIn: 0,
      rotationRad: 0,
      members: asCaptured(goldenStandardPanelMembers()),
    },
    {
      label: "panel_b",
      worldXIn: 120.5,
      worldZIn: -37.25,
      worldYIn: 96,
      rotationRad: Math.PI / 2,
      members: asCaptured(buildBracedPanelMembers(48, 14, 96, true, "chevron", true, true)),
    },
    {
      label: "panel_c_blob",
      worldXIn: 240,
      worldZIn: 15,
      rotationRad: Math.PI / 4,
      members: null,
      blobSizeIn: { widthIn: 36, heightIn: 96, depthIn: 14 },
    },
    {
      label: "panel_d",
      worldXIn: 300,
      worldZIn: 60,
      rotationRad: -Math.PI / 3,
      members: goldenTrussPlateMembers(),
    },
  ];
}
