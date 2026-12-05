import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildBuildingObj, buildPanelObj, type WorldPlacedPanel } from "./panelObjExport";
import type { PanelMember } from "./componentSchema";
import { goldenMembers, goldenPanels } from "./objGoldenFixture";

function makeMember(overrides: Partial<PanelMember>): PanelMember {
  return {
    memberId: "test_member",
    material: "dimensional_lumber",
    speciesGrade: null,
    plySpec: null,
    nominalSize: "2x4",
    actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
    orientation: "flat",
    position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
    role: "stud",
    qty: 1,
    ...overrides,
  };
}

function parseObj(obj: string) {
  const vertices = obj
    .split("\n")
    .filter((l) => l.startsWith("v "))
    .map((l) => l.slice(2).trim().split(/\s+/).map(Number));
  const faces = obj
    .split("\n")
    .filter((l) => l.startsWith("f "))
    .map((l) => l.slice(2).trim().split(/\s+/).map(Number));
  const groups = obj
    .split("\n")
    .filter((l) => l.startsWith("g "))
    .map((l) => l.slice(2).trim());
  return { vertices, faces, groups };
}

describe("buildPanelObj", () => {
  it("emits 8 vertices and 6 quad faces per member", () => {
    const members = [makeMember({ memberId: "a" }), makeMember({ memberId: "b" })];
    const obj = buildPanelObj(members, "Test Panel");
    const { vertices, faces, groups } = parseObj(obj);
    expect(groups).toEqual(["a", "b"]);
    expect(vertices).toHaveLength(16);
    expect(faces).toHaveLength(12);
  });

  it("indexes faces globally (1-based, offset by prior members' vertex counts)", () => {
    const members = [makeMember({ memberId: "a" }), makeMember({ memberId: "b" })];
    const { faces } = parseObj(buildPanelObj(members, "Test Panel"));
    // first member's faces reference vertices 1-8
    for (const f of faces.slice(0, 6)) expect(Math.max(...f)).toBeLessThanOrEqual(8);
    // second member's faces reference vertices 9-16
    for (const f of faces.slice(6, 12)) {
      expect(Math.min(...f)).toBeGreaterThanOrEqual(9);
      expect(Math.max(...f)).toBeLessThanOrEqual(16);
    }
  });

  it("centers a flat, unrotated box's vertices on its min-corner + half box size, remapped to Y-up world axes", () => {
    // flat: actualDimsIn (t=1.5,w=3.5,l=10) -> boxSize X=length=10, Y(depth)=width=3.5, Z(height)=thickness=1.5
    // world mapping: worldX=panelX, worldY=panelZ(height), worldZ=panelY(depth)
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
      orientation: "flat",
      position: { xIn: 2, yIn: 1, zIn: 0.75, rotationDeg: 0 },
    });
    const { vertices } = parseObj(buildPanelObj([member], "Test"));
    const xs = vertices.map((v) => v[0]);
    const ys = vertices.map((v) => v[1]);
    const zs = vertices.map((v) => v[2]);
    // worldX center = xIn + lengthIn/2 = 2 + 5 = 7, half-extent 5 -> [2, 12]
    expect(Math.min(...xs)).toBeCloseTo(2, 6);
    expect(Math.max(...xs)).toBeCloseTo(12, 6);
    // worldY center = zIn + thicknessIn/2 = 0.75 + 0.75 = 1.5, half-extent 0.75 -> [0.75, 2.25]
    expect(Math.min(...ys)).toBeCloseTo(0.75, 6);
    expect(Math.max(...ys)).toBeCloseTo(2.25, 6);
    // worldZ center = yIn + widthIn/2 = 1 + 1.75 = 2.75, half-extent 1.75 -> [1, 4.5]
    expect(Math.min(...zs)).toBeCloseTo(1, 6);
    expect(Math.max(...zs)).toBeCloseTo(4.5, 6);
  });

  it("treats a tilted (diagonal) member's position as its center, unrotated (tiltDeg=0) reproducing the plain box bounds", () => {
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
      orientation: "diagonal",
      position: { xIn: 5, yIn: 2, zIn: 3, rotationDeg: 0, tiltDeg: 0 },
    });
    // diagonal box size: X=thickness=1.5, Y(depth)=width=3.5, Z(height)=length=10
    const { vertices } = parseObj(buildPanelObj([member], "Test"));
    const xs = vertices.map((v) => v[0]);
    const ys = vertices.map((v) => v[1]);
    const zs = vertices.map((v) => v[2]);
    expect(Math.min(...xs)).toBeCloseTo(5 - 0.75, 6);
    expect(Math.max(...xs)).toBeCloseTo(5 + 0.75, 6);
    expect(Math.min(...ys)).toBeCloseTo(3 - 5, 6); // worldY = panelZ = 3, half-extent = length/2 = 5
    expect(Math.max(...ys)).toBeCloseTo(3 + 5, 6);
    expect(Math.min(...zs)).toBeCloseTo(2 - 1.75, 6); // worldZ = panelY = 2, half-extent = width/2 = 1.75
    expect(Math.max(...zs)).toBeCloseTo(2 + 1.75, 6);
  });

  it("rotates a tilted member's X/Y extent by tiltDeg around world Z, leaving world Z unchanged", () => {
    // A 90deg tilt should swap the X and Y half-extents (since rotation.z by
    // 90deg maps the local X axis onto world Y and vice versa).
    const member = makeMember({
      actualDimsIn: { thicknessIn: 2, widthIn: 4, lengthIn: 10 },
      orientation: "diagonal",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0, tiltDeg: 90 },
    });
    const { vertices } = parseObj(buildPanelObj([member], "Test"));
    const xs = vertices.map((v) => v[0]);
    const ys = vertices.map((v) => v[1]);
    // untilted half-extents: hx=thickness/2=1, hy=length/2=5 -> tilted 90deg swaps them
    expect(Math.max(...xs)).toBeCloseTo(5, 6);
    expect(Math.max(...ys)).toBeCloseTo(1, 6);
  });

  it("includes a reference-only disclaimer header comment with the given display name", () => {
    const obj = buildPanelObj([makeMember({})], "Standard Panel");
    expect(obj).toContain("# Building Integrity — Standard Panel");
    expect(obj).toMatch(/reference-only/i);
  });

  it("a member carrying trapezoidCornersIn still emits 8 vertices/6 faces, using the trapezoid's own real (non-rectangular) shape instead of the plain box", () => {
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 16.14 },
      orientation: "diagonal",
      position: {
        xIn: 5,
        yIn: 4,
        zIn: 5,
        rotationDeg: 90,
        tiltDeg: 45,
        trapezoidCornersIn: [
          { xIn: 0, zIn: -1.4142 },
          { xIn: 11.4142, zIn: 10 },
          { xIn: 8.5858, zIn: 10 },
          { xIn: 0, zIn: 1.4142 },
        ],
      },
    });
    const { vertices, faces } = parseObj(buildPanelObj([member], "Test"));
    expect(vertices).toHaveLength(8);
    expect(faces).toHaveLength(6);
    // The trapezoid's own panel-space (x,z) pairs map directly to (worldX,
    // worldY) — no rotation/shear math applied, since these corners are
    // already the real absolute shape — paired with worldZ = position.yIn
    // +- half the member's own thickness (the depth span every diagonal
    // brace occupies).
    const xs = vertices.map((v) => v[0]);
    const ys = vertices.map((v) => v[1]);
    const zs = vertices.map((v) => v[2]);
    expect(Math.min(...xs)).toBeCloseTo(0, 4);
    expect(Math.max(...xs)).toBeCloseTo(11.4142, 4);
    expect(Math.min(...ys)).toBeCloseTo(-1.4142, 4);
    expect(Math.max(...ys)).toBeCloseTo(10, 4);
    expect(Math.min(...zs)).toBeCloseTo(4 - 0.75, 4);
    expect(Math.max(...zs)).toBeCloseTo(4 + 0.75, 4);
    // Not a rectangle: the 4 (x,y) corners aren't just 2 unique x's x 2
    // unique y's the way a plain box's would be.
    const uniqueXs = new Set(vertices.slice(0, 4).map((v) => v[0].toFixed(4)));
    expect(uniqueXs.size).toBeGreaterThan(2);
  });
});

describe("buildBuildingObj", () => {
  it("translates an unrotated panel's members by its world anchor, with no other change", () => {
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
    });
    const panels: WorldPlacedPanel[] = [
      { label: "wall1_panel0", worldXIn: 100, worldZIn: 50, rotationRad: 0, members: [member] },
    ];
    const { vertices } = parseObj(buildBuildingObj(panels, "Building"));
    const xs = vertices.map((v) => v[0]);
    const zs = vertices.map((v) => v[2]);
    // Local flat box: worldX in [0,10], worldZ in [0,3.5] before translation.
    expect(Math.min(...xs)).toBeCloseTo(100, 6);
    expect(Math.max(...xs)).toBeCloseTo(110, 6);
    expect(Math.min(...zs)).toBeCloseTo(50, 6);
    expect(Math.max(...zs)).toBeCloseTo(53.5, 6);
  });

  it("rotates a panel's members 90deg around world Y before translating, matching the renderer's -rotationRad convention", () => {
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
    });
    // Local box spans X=[0,10], Z=[0,3.5]. Rotated by rotationRad=PI/2:
    // worldX = x*cos - z*sin = -z (in [-3.5, 0]); worldZ = x*sin + z*cos = x (in [0, 10]).
    const panels: WorldPlacedPanel[] = [
      { label: "wall2_panel0", worldXIn: 0, worldZIn: 0, rotationRad: Math.PI / 2, members: [member] },
    ];
    const { vertices } = parseObj(buildBuildingObj(panels, "Building"));
    const xs = vertices.map((v) => v[0]);
    const zs = vertices.map((v) => v[2]);
    expect(Math.min(...xs)).toBeCloseTo(-3.5, 6);
    expect(Math.max(...xs)).toBeCloseTo(0, 6);
    expect(Math.min(...zs)).toBeCloseTo(0, 6);
    expect(Math.max(...zs)).toBeCloseTo(10, 6);
  });

  it("adds worldYIn as a vertical offset, e.g. a second story stacked above the ground floor", () => {
    const member = makeMember({
      actualDimsIn: { thicknessIn: 1.5, widthIn: 3.5, lengthIn: 10 },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
    });
    const panels: WorldPlacedPanel[] = [
      { label: "story2_panel0", worldXIn: 0, worldZIn: 0, worldYIn: 120, rotationRad: 0, members: [member] },
    ];
    const { vertices } = parseObj(buildBuildingObj(panels, "Building"));
    const ys = vertices.map((v) => v[1]);
    // Local flat box: Y (height) in [0, 1.5] before the +120 offset.
    expect(Math.min(...ys)).toBeCloseTo(120, 6);
    expect(Math.max(...ys)).toBeCloseTo(121.5, 6);
  });

  it("renders a placeholder blob box (min-corner at the world anchor) for a panel with no member geometry", () => {
    const panels: WorldPlacedPanel[] = [
      {
        label: "wall1_panel1",
        worldXIn: 10,
        worldZIn: 20,
        rotationRad: 0,
        members: null,
        blobSizeIn: { widthIn: 40, heightIn: 120, depthIn: 15.5 },
      },
    ];
    const { vertices, groups } = parseObj(buildBuildingObj(panels, "Building"));
    expect(groups).toEqual(["wall1_panel1_placeholder"]);
    const xs = vertices.map((v) => v[0]);
    const ys = vertices.map((v) => v[1]);
    const zs = vertices.map((v) => v[2]);
    expect(Math.min(...xs)).toBeCloseTo(10, 6);
    expect(Math.max(...xs)).toBeCloseTo(50, 6);
    expect(Math.min(...ys)).toBeCloseTo(0, 6);
    expect(Math.max(...ys)).toBeCloseTo(120, 6);
    expect(Math.min(...zs)).toBeCloseTo(20, 6);
    expect(Math.max(...zs)).toBeCloseTo(35.5, 6);
  });

  it("keeps one global vertex/face index count across multiple panels, real and placeholder alike", () => {
    const member = makeMember({});
    const panels: WorldPlacedPanel[] = [
      { label: "p0", worldXIn: 0, worldZIn: 0, rotationRad: 0, members: [member] },
      { label: "p1", worldXIn: 40, worldZIn: 0, rotationRad: 0, members: null, blobSizeIn: { widthIn: 40, heightIn: 120, depthIn: 15.5 } },
      { label: "p2", worldXIn: 80, worldZIn: 0, rotationRad: 0, members: [member, member] },
    ];
    const { vertices, faces, groups } = parseObj(buildBuildingObj(panels, "Building"));
    expect(groups).toEqual(["p0_test_member", "p1_placeholder", "p2_test_member", "p2_test_member"]);
    expect(vertices).toHaveLength(32); // 4 boxes x 8 vertices
    expect(faces).toHaveLength(24); // 4 boxes x 6 faces
    // Last box's faces should reference the last 8 vertices (25-32).
    const lastBoxFaces = faces.slice(-6);
    for (const f of lastBoxFaces) {
      expect(Math.min(...f)).toBeGreaterThanOrEqual(25);
      expect(Math.max(...f)).toBeLessThanOrEqual(32);
    }
  });

  it("includes a reference-only disclaimer header comment with the given display name", () => {
    const obj = buildBuildingObj([], "Whole Building");
    expect(obj).toContain("# Building Integrity — Whole Building");
    expect(obj).toMatch(/reference-only/i);
  });
});

describe("OBJ golden fixture", () => {
  /**
   * Byte-for-byte proof that adding n-gon prism support (`memberFaceIndices`
   * + `vertexCount += corners.length`) changed NOTHING for any member shape
   * that existed before it. `objGolden.fixture.obj` was captured from the
   * exporter before that change and must never be regenerated — regenerating
   * it turns this test into a tautology. If it fails, the exporter's output
   * for ordinary boxes and trapezoid braces moved, which is a regression, not
   * a fixture that needs updating.
   *
   * Read from disk rather than inlined so the 46KB of expected output doesn't
   * drown the surrounding assertions, and compared as raw text (not parsed)
   * so vertex formatting, group names, blank lines and face ordering are all
   * in scope.
   *
   * ⚠ **Regenerated once, on 2026-11-05 (B30), and here is how to tell that
   * apart from the regression the paragraph above warns about.** The fixture's
   * members come from `buildStandardPanelMembers(..., true)`, so a change to
   * what that BUILDS rewrites this file even though the exporter is untouched.
   * B30 laid the nailer flat (Tommy: *"A full height vertical should be 90
   * degrees plan view rotated"*), and the regenerated file differs in exactly
   * **64 `v` lines — the 8 vertices of each of the 4 nailer groups, twice over
   * for the minus and plus side of the diff — and in nothing else**: not one
   * `f` line, group name or other member moved. That is the test a
   * regeneration has to pass before anyone accepts it. A real exporter
   * regression moves faces, ordering or members that nobody touched.
   *
   * ⚠ **Regenerated a second time on 2026-11-06 (B31), same test applied.**
   * The nailer moved up onto the bottom plate — it had been standing on the
   * skin and running through the plate above it. The diff is **32 `v` lines
   * replaced by 32**, in the three `nailer` groups and nowhere else; the
   * centre nailer studs that B31 also turned are filtered out of this fixture
   * by `goldenMembers`, so they do not appear here at all.
   *
   * ⚠ **Not regenerated a third time on 2026-12-05, and that is the point.**
   * The optional nailer stopped being built on a 48in panel — Tommy's call,
   * because the centre nailer stud was already in that exact slot and the app
   * was cutting one BOM board twice — so the fixture's INPUT lost a member
   * while the exporter stood still. `objGoldenFixture.ts` states that board
   * outright instead, the way it already states the gable, the truss plate and
   * the girt web, and this file is unchanged: **zero lines differ.** That is
   * the cheapest possible proof the exporter did not move.
   */
  it("reproduces the pre-n-gon exporter output byte for byte", () => {
    const expected = readFileSync(fileURLToPath(new URL("./objGolden.fixture.obj", import.meta.url)), "utf8");
    const actual = [buildPanelObj(goldenMembers(), "Golden Panel"), buildBuildingObj(goldenPanels(), "Golden Building")].join("\n");
    expect(actual).toBe(expected);
  });
});

describe("n-gon prism members in the OBJ stream", () => {
  const hexRing = [
    { xIn: 0, yIn: 0 },
    { xIn: 10, yIn: 0 },
    { xIn: 14, yIn: 6 },
    { xIn: 10, yIn: 12 },
    { xIn: 0, yIn: 12 },
    { xIn: -4, yIn: 6 },
  ];

  function polyMember(memberId: string): PanelMember {
    return makeMember({
      memberId,
      material: "wire_mesh",
      actualDimsIn: { thicknessIn: 0.125, widthIn: 12, lengthIn: 18 },
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0, planPolygonCornersIn: hexRing },
    });
  }

  /** The regression this guards is silent: a member that emits 2n vertices
   * while the exporter advances a hard-coded 8 produces a file that still
   * opens, with every later face pointing at an earlier member's vertices. */
  it("advances the global vertex count by each member's own corner count, not a fixed 8", () => {
    const obj = buildPanelObj([makeMember({ memberId: "box_before" }), polyMember("poly"), makeMember({ memberId: "box_after" })], "Mixed");
    const { vertices, faces } = parseObj(obj);
    expect(vertices).toHaveLength(8 + 12 + 8);
    // Walk the file in order: no face may reference a vertex that hasn't
    // been written yet, and the last box's faces must land in 21..28.
    const lines = obj.split("\n");
    let seen = 0;
    for (const line of lines) {
      if (line.startsWith("v ")) seen++;
      if (line.startsWith("f ")) {
        for (const idx of line.slice(2).trim().split(/\s+/).map(Number)) {
          expect(idx).toBeGreaterThanOrEqual(1);
          expect(idx).toBeLessThanOrEqual(seen);
        }
      }
    }
    const lastBoxFaces = faces.slice(-6);
    for (const f of lastBoxFaces) {
      expect(Math.min(...f)).toBeGreaterThanOrEqual(21);
      expect(Math.max(...f)).toBeLessThanOrEqual(28);
    }
  });

  it("keeps the same guarantee in a whole-building file, across placed panels and placeholder blobs", () => {
    const panels: WorldPlacedPanel[] = [
      { label: "p0", worldXIn: 0, worldZIn: 0, rotationRad: 0, members: [polyMember("poly")] },
      { label: "p1", worldXIn: 40, worldZIn: 0, rotationRad: Math.PI / 2, members: null, blobSizeIn: { widthIn: 40, heightIn: 120, depthIn: 15.5 } },
      { label: "p2", worldXIn: 80, worldZIn: 0, rotationRad: 0, members: [polyMember("poly2"), makeMember({ memberId: "box" })] },
    ];
    const obj = buildBuildingObj(panels, "Mixed Building");
    expect(parseObj(obj).vertices).toHaveLength(12 + 8 + 12 + 8);
    let seen = 0;
    for (const line of obj.split("\n")) {
      if (line.startsWith("v ")) seen++;
      if (line.startsWith("f ")) {
        for (const idx of line.slice(2).trim().split(/\s+/).map(Number)) expect(idx).toBeLessThanOrEqual(seen);
      }
    }
  });

  it("emits only triangles and quads for an n-gon prism, same as every box today", () => {
    const { faces } = parseObj(buildPanelObj([polyMember("poly")], "Poly"));
    expect(faces).toHaveLength(6 + 2 * 4); // 6 side quads + 4 triangles per cap
    for (const f of faces) expect(f.length).toBeGreaterThanOrEqual(3);
    for (const f of faces) expect(f.length).toBeLessThanOrEqual(4);
  });
});
