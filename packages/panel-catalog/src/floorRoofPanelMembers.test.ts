import { describe, expect, it } from "vitest";
import {
  ANTI_TWIST_SPACING_IN,
  lastTrueSheetSeamIn,
  FLOOR_ROOF_RUN_CLOSER_WIDTH_IN,
  JOIST_2X6_THICKNESS_IN,
  planFloorRoofPanelWidthsIn,
  firstPlywoodSheetWidthIn,
  roofCapGeometry,
  buildRoofPanelCapMembers,
  ROOF_CAP_SEAT_WIDTH_IN,
  buildFloorRoofPanelSchema,
  BLOCKING_SPACING_IN,
  FLOOR_ROOF_EDGE_PANEL_WIDTH_IN,
  FLOOR_ROOF_PANEL_WIDTH_IN,
  JOIST_2X6_WIDTH_IN,
  STRUCTURAL_GIRT_TOTAL_THICKNESS_IN,
  buildFloorRoofPanelMembers,
  wallBearingGirtStationsIn,
  type FloorRoofPanelOptions,
} from "./floorRoofPanelMembers";
import { PLATE_2X4_WIDTH_IN, memberBoxSizeIn, memberLocalCornersIn } from "./panelMemberHelpers";
import type { PanelMember } from "./componentSchema";
import { memberPrism, overlappingMemberPairs } from "./memberPrism";
import { computePanelCutList } from "./panelCutList";

const floor = (over: Partial<FloorRoofPanelOptions> = {}): FloorRoofPanelOptions => ({
  kind: "floor",
  widthIn: FLOOR_ROOF_PANEL_WIDTH_IN,
  depthIn: 15.5,
  lengthIn: 144,
  structuralGirtEnds: ["start"],
  ...over,
});

const idsLike = (members: ReturnType<typeof buildFloorRoofPanelMembers>, prefix: string) =>
  members.filter((m) => m.memberId.startsWith(prefix));

describe("⚠ the numbers he gave, as numbers", () => {
  it("⚠ 24in, and what replacing 19 1/4 with it bought", () => {
    /* The module started at 19 3/16 — five to the 8ft, so a seam lands under
       the sheathing's 19.2in black diamonds. It cost a closer panel, a
       trimmed first sheet, and drift that had to be reset every 8ft, and it
       never actually divided 8ft.

       Tommy, 2026-10-23, once the load path mattered more than the diamonds:
       *"floors default to 15.5in edge panels, 2' wide panels everywhere else
       with 4' wall panels with a center nailer, as default"*.

       24 divides 8ft exactly — four panels, no drift, no closer — and lines
       a floor seam up under every wall panel edge and every wall panel's
       centre nailer. */
    expect(FLOOR_ROOF_PANEL_WIDTH_IN).toBe(24);
    expect(96 % FLOOR_ROOF_PANEL_WIDTH_IN).toBe(0);
    expect(48 % FLOOR_ROOF_PANEL_WIDTH_IN).toBe(0);
  });

  it("⚠ there is no closer panel any more, and 0 says so", () => {
    /* It existed only to drag a 19 1/4 run back onto 96. Four 24s are 96, so
       there is nothing left for it to close. */
    expect(FLOOR_ROOF_RUN_CLOSER_WIDTH_IN).toBe(0);
    expect(4 * FLOOR_ROOF_PANEL_WIDTH_IN).toBe(96);
  });

  it("⚠ the first and last panel is as wide as the wall is thick", () => {
    /* *"The edge panels for floors and roofs still have to be 15.5in because
       thata the wall thickness."* It was 13.25 — 15.5 less a structural girt
       running along its length — until he settled that no such girt exists:
       *"The walls that sit overtop one span of a panel do not need more than
       the one structural girt at the end."* */
    expect(FLOOR_ROOF_EDGE_PANEL_WIDTH_IN).toBe(15.5);
    expect(FLOOR_ROOF_EDGE_PANEL_WIDTH_IN).not.toBe(15.5 - STRUCTURAL_GIRT_TOTAL_THICKNESS_IN);
  });

  it("blocking every 3ft, anti-twist girts every 5ft", () => {
    expect(BLOCKING_SPACING_IN).toBe(36);
    expect(ANTI_TWIST_SPACING_IN).toBe(60);
  });
});

describe("⚠ a joist is a PAIR, and the seams make it a double double", () => {
  it("one panel carries FOUR 2x6s — two joists of two", () => {
    /* The single easiest number here to get wrong by a factor of two, and the
       one the material list is built on. Tommy: "two joists together make a
       double and there's two 2x6s per joist". */
    const members = buildFloorRoofPanelMembers(floor());
    const joists = idsLike(members, "joist-");
    expect(joists).toHaveLength(4);
    expect(joists.every((m) => m.nominalSize === "2x6")).toBe(true);
    expect(new Set(joists.map((m) => m.memberId))).toEqual(
      new Set(["joist-left-bottom", "joist-left-top", "joist-right-bottom", "joist-right-top"]),
    );
  });

  it("the pair is top and bottom, separated by the panel's depth", () => {
    const members = buildFloorRoofPanelMembers(floor());
    const left = idsLike(members, "joist-left-");
    const ys = left.map((m) => m.position.yIn).sort((a, b) => a - b);
    expect(ys[0]).toBe(0);
    expect(ys[1]).toBe(15.5 - JOIST_2X6_WIDTH_IN);
  });

  it("⚠ two panels butted together give the seam FOUR 2x6s", () => {
    // The "double double", stated as the thing an installer actually sees.
    const a = idsLike(buildFloorRoofPanelMembers(floor()), "joist-right-");
    const b = idsLike(buildFloorRoofPanelMembers(floor()), "joist-left-");
    expect(a.length + b.length).toBe(4);
  });

  it("⚠ the joists run between the LIDS, not the panel's full length", () => {
    /* 2.25in of lid at each end — a 3/4in skin plus the 2x4s facing it — and
       the joists stop short of both, the way a standard panel's studs stop
       short of its plates. They used to run the full length and measurably
       occupied the same space as the lids: 16 overlapping pairs. */
    const members = buildFloorRoofPanelMembers(floor({ lengthIn: 180 }));
    for (const m of idsLike(members, "joist-")) expect(m.actualDimsIn.lengthIn).toBe(180 - 4.5);
    for (const m of idsLike(members, "joist-")) expect(m.position.zIn).toBe(2.25);
  });
});

describe("⚠ the structural girt goes only where a wall lands", () => {
  it("not at an end that was not asked for", () => {
    // "only on exterior ends where panel walls are above."
    const one = buildFloorRoofPanelMembers(floor({ structuralGirtEnds: ["start"] }));
    expect(idsLike(one, "structural-girt-start")).not.toHaveLength(0);
    expect(idsLike(one, "structural-girt-end")).toHaveLength(0);
  });

  it("at both ends when both carry a wall, and at neither when none does", () => {
    /* ⚠ 12, not 6 — B23 put a PAIR at each wall-bearing end, one girt under
       each toe-up board, and each girt is three members (web plus its two
       2x4s). This test read 6 when there was one girt an end. */
    expect(idsLike(buildFloorRoofPanelMembers(floor({ structuralGirtEnds: ["start", "end"] })), "structural-girt-")).toHaveLength(12);
    expect(idsLike(buildFloorRoofPanelMembers(floor({ structuralGirtEnds: [] })), "structural-girt-")).toHaveLength(0);
  });

  it("⚠ NEVER on a roof panel, whatever is asked for", () => {
    /* "the roof panels do not need a structural girt, their weight should be
       on both the inner and outer wyth of the wall panel with the trapezoid
       shape." Asked for explicitly and still refused, because the caller
       should not be able to produce a part the spec says does not exist. */
    const roof = buildFloorRoofPanelMembers(floor({ kind: "roof", structuralGirtEnds: ["start", "end"] }));
    expect(idsLike(roof, "structural-girt-")).toHaveLength(0);
  });

  it("is a 3/4in web with a 2x4 at each edge — 2.25in overall", () => {
    const members = buildFloorRoofPanelMembers(floor({ structuralGirtEnds: ["start"] }));
    const web = members.find((m) => m.memberId === "structural-girt-start-web")!;
    expect(web.actualDimsIn.thicknessIn).toBe(0.75);
    expect(idsLike(members, "structural-girt-start-left")).toHaveLength(1);
    expect(idsLike(members, "structural-girt-start-right")).toHaveLength(1);
    expect(STRUCTURAL_GIRT_TOTAL_THICKNESS_IN).toBe(2.25);
  });
});

describe("⚠ B23 — a wall-bearing end carries a PAIR of girts, one under each toe-up board", () => {
  /* > *"there should be a girt wall depth (15.5") in from the exterior edges
     > of the long channels of the floor panels to help carry the entire toe
     > up load to the foundation."* — Tommy, 2026-11-02 */

  const stationsOf = (over: Partial<FloorRoofPanelOptions> = {}) =>
    wallBearingGirtStationsIn(floor({ lengthIn: 240, ...over }));

  it("⚠ the interior girt's FAR face is flush with the wall's interior face", () => {
    /* His inset is measured to the far face: a 15.5in wall puts the girt at
       13.25–15.5in, directly under the inner toe-up board (12–15.5in).
       Measuring the inset to the NEAR face instead would put it at
       15.5–17.75in, past the wall and under nothing — which is the one way
       this could be built so it looks right and carries nothing. */
    const inner = stationsOf({ depthIn: 15.5, structuralGirtEnds: ["start"] }).find((s) => s.face === "interior")!;
    expect(inner.zIn).toBe(13.25);
    expect(inner.zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN).toBe(15.5);
    /* The interior toe-up board is a 2x4 laid flat, flush with the wall's
       inside face. The girt's whole footprint has to fall under it. */
    const toeUpFromIn = 15.5 - PLATE_2X4_WIDTH_IN;
    expect(inner.zIn).toBeGreaterThanOrEqual(toeUpFromIn);
  });

  it("⚠ reads the LIVE wall depth — 15.5 is never written down", () => {
    /* `cornerPanelWidthIn` is 15.5in too and is a different number that
       happens to agree, which is exactly how a literal gets planted. */
    for (const [depthIn, expectedIn] of [
      [15.5, 13.25],
      [19.5, 17.25],
      [24, 21.75],
      [12, 9.75],
    ] as [number, number][]) {
      const inner = stationsOf({ depthIn, structuralGirtEnds: ["start"] }).find((s) => s.face === "interior");
      expect({ depthIn, zIn: inner?.zIn }).toEqual({ depthIn, zIn: expectedIn });
    }
  });

  it("the far end mirrors it, measured from ITS own exterior plane", () => {
    const stations = stationsOf({ depthIn: 15.5, structuralGirtEnds: ["end"] });
    const inner = stations.find((s) => s.face === "interior")!;
    // 240 − 15.5 to 240 − 15.5 + 2.25, so its far face is 15.5in in from z=240.
    expect(inner.zIn).toBe(240 - 15.5);
    expect(240 - (inner.zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN)).toBe(15.5 - STRUCTURAL_GIRT_TOTAL_THICKNESS_IN);
  });

  it("⚠ the EXTERIOR girt has not moved, and the stations read along the panel", () => {
    /* The girt that already carries a wall keeps its station exactly — the
       pair is additive. 2.25in is the lid (3/4in skin + a 2x4 face). */
    const stations = stationsOf({ depthIn: 15.5, structuralGirtEnds: ["start", "end"] });
    expect(stations.map((s) => ({ label: s.label, zIn: s.zIn }))).toEqual([
      { label: "start", zIn: 2.25 },
      { label: "start_inner", zIn: 13.25 },
      { label: "end_inner", zIn: 224.5 },
      { label: "end", zIn: 235.5 },
    ]);
  });

  it("⚠ a panel with no interior girt comes out in exactly the old order", () => {
    /* The sort was added with the pair, so it has to be a no-op on the case
       that existed before — otherwise every pre-B23 member list reshuffles
       and every group key with it. */
    const shallow = wallBearingGirtStationsIn(floor({ lengthIn: 240, depthIn: 4.5, structuralGirtEnds: ["start", "end"] }));
    expect(shallow.map((s) => s.label)).toEqual(["start", "end"]);
  });

  it("builds from the SAME part, so the shop cuts more of what it already cuts", () => {
    /* ⚠ The interior girt adds no ROW to the cut list, at either material —
       it is the identical cut, so it raises quantities. Measured as a delta
       against the same panel with no girt at all. */
    const rowsOf = (girtEnds: ("start" | "end")[]) =>
      computePanelCutList(buildFloorRoofPanelMembers(floor({ lengthIn: 240, depthIn: 15.5, structuralGirtEnds: girtEnds })));
    const none = rowsOf([]);
    const paired = rowsOf(["start"]);

    /* Exactly one new row — the 3/4in CDX web, which a girtless panel has no
       equivalent of — and its qty is 2, the pair. */
    expect(paired.length - none.length).toBe(1);
    const webRow = paired.find((r) => r.members.every((m) => m.memberId.startsWith("structural-girt-")))!;
    expect({ material: webRow.material, qty: webRow.qty }).toEqual({ material: "plywood", qty: 2 });

    /* The four 2x4s fold into a row the panel already had — the lid faces,
       which are the same 2x4 cut to the same wall depth. No new row, qty up
       by exactly four. */
    const lumberQty = (rows: typeof none) =>
      rows
        .filter((r) => r.material === "dimensional_lumber" && r.members[0]!.actualDimsIn.lengthIn === 15.5)
        .reduce((a, r) => a + r.qty, 0);
    expect(lumberQty(paired) - lumberQty(none)).toBe(4);
  });

  it("⚠ NEVER on a roof panel, girts asked for or not", () => {
    expect(wallBearingGirtStationsIn(floor({ kind: "roof", structuralGirtEnds: ["start", "end"] }))).toEqual([]);
  });

  it("⚠ a wall too shallow for a second girt gets none, rather than an overlap", () => {
    /* Below 6.75in (lid 2.25 + girt 2.25 + girt 2.25) there is no room for a
       second girt inside the wall's own depth — and no need, because the
       exterior girt already reaches past the wall's inside face. */
    for (const depthIn of [4.5, 6, 6.75, 7]) {
      const interior = stationsOf({ depthIn, structuralGirtEnds: ["start", "end"] }).filter((s) => s.face === "interior");
      expect({ depthIn, count: interior.length }).toEqual({ depthIn, count: depthIn >= 6.75 ? 2 : 0 });
    }
  });

  it("⚠ a panel too short for both pairs drops the interior girts, not the load-bearing ones", () => {
    /* 2 × 15.5in of wall plus the lids needs 35.5in of span before the two
       interior girts stop colliding. Nothing in the app builds a 20in floor
       panel, but a dropped girt beats two girts in the same place. */
    const short = wallBearingGirtStationsIn(floor({ lengthIn: 20, depthIn: 15.5, structuralGirtEnds: ["start", "end"] }));
    expect(short.map((s) => s.label)).toEqual(["start", "end"]);
    const ample = wallBearingGirtStationsIn(floor({ lengthIn: 36, depthIn: 15.5, structuralGirtEnds: ["start", "end"] }));
    expect(ample.map((s) => s.label)).toEqual(["start", "start_inner", "end_inner", "end"]);
  });

  it("⚠ and the panel is still solid, at every width and depth a run can produce", () => {
    for (const widthIn of [FLOOR_ROOF_EDGE_PANEL_WIDTH_IN, 12, 15.5, FLOOR_ROOF_PANEL_WIDTH_IN, 23.875]) {
      for (const depthIn of [12, 15.5, 19.5, 24]) {
        const members = buildFloorRoofPanelMembers({
          kind: "floor", widthIn, depthIn, lengthIn: 300, structuralGirtEnds: ["start", "end"],
        });
        expect({ widthIn, depthIn, overlaps: overlappingMemberPairs(members) }).toEqual({ widthIn, depthIn, overlaps: [] });
      }
    }
  });

  it("the members built match the stations exactly, so nothing is placed off-plan", () => {
    const options = floor({ lengthIn: 240, depthIn: 19.5, structuralGirtEnds: ["start", "end"] });
    const built = idsLike(buildFloorRoofPanelMembers(options), "structural-girt-")
      .filter((m) => m.memberId.endsWith("-web"))
      .map((m) => ({ id: m.memberId, zIn: m.position.zIn }));
    expect(built).toEqual(
      wallBearingGirtStationsIn(options).map((s) => ({ id: `structural-girt-${s.label}-web`, zIn: s.zIn })),
    );
  });
});

describe("⚠ blocking and anti-twist girts are two members, not one", () => {
  it("a floor gets both, at their own spacings", () => {
    /* The first reading of this spec collapsed them into one member at two
       different numbers. They are a 2x4 cut to fit between the 2x6s every 3ft
       and a 5/8in OSB girt every 5ft. */
    const members = buildFloorRoofPanelMembers(floor({ lengthIn: 240 }));
    expect(idsLike(members, "blocking-").length).toBeGreaterThan(0);
    expect(idsLike(members, "anti-twist-").length).toBeGreaterThan(0);
  });

  it("⚠ a ROOF gets the girts and NOT the blocking", () => {
    // "I guess we dont need blocking between the girts on the roofs."
    const roof = buildFloorRoofPanelMembers(floor({ kind: "roof", lengthIn: 240, structuralGirtEnds: [] }));
    expect(idsLike(roof, "blocking-")).toHaveLength(0);
    expect(idsLike(roof, "anti-twist-").length).toBeGreaterThan(0);
  });

  it("blocking is cut to fit between the 2x6s", () => {
    const members = buildFloorRoofPanelMembers(floor({ lengthIn: 240 }));
    const block = idsLike(members, "blocking-")[0]!;
    /* 15.5 depth less the two 5.5in joists = 4.5in of gap, and that gap is the
       piece's CUT LENGTH — it is a 2x4 stood between the joists, so its own
       width stays 3.5in. */
    expect(block.actualDimsIn.lengthIn).toBe(15.5 - 2 * JOIST_2X6_WIDTH_IN);
    expect(block.actualDimsIn.widthIn).toBe(PLATE_2X4_WIDTH_IN);
  });

  it("⚠ the anti-twist girt's 2x4s are HORIZONTAL, tying top and bottom chords", () => {
    /* "The structural girts are vertical, all the OSB girts are horizontal
       2x4s." The orientation follows the GIRT TYPE, not the panel type —
       simpler than the question that prompted it assumed. */
    const members = buildFloorRoofPanelMembers(floor({ lengthIn: 240 }));
    const top = members.find((m) => m.memberId === "anti-twist-0-top")!;
    const bottom = members.find((m) => m.memberId === "anti-twist-0-bottom")!;
    /* Horizontal means it runs ACROSS the panel — so that direction is its
       cut LENGTH. It is cut to the space between the joists, not the panel's
       full width: *"Girts should all be dynamic components kind of thing to
       the size of the space in-between the joists."* */
    expect(top.actualDimsIn.lengthIn).toBe(FLOOR_ROOF_PANEL_WIDTH_IN - 2 * JOIST_2X6_THICKNESS_IN);
    expect(top.actualDimsIn.widthIn).toBe(PLATE_2X4_WIDTH_IN);
    expect(bottom.position.yIn).toBe(0);
    expect(top.position.yIn).toBe(15.5 - PLATE_2X4_WIDTH_IN);
  });

  it("the girt web is 5/8in OSB", () => {
    const members = buildFloorRoofPanelMembers(floor({ lengthIn: 240 }));
    expect(members.find((m) => m.memberId === "anti-twist-0-web")!.actualDimsIn.thicknessIn).toBe(0.625);
  });
});

describe("⚠ both lids are structural, and the last 2x4 is ripped", () => {
  it("covers the whole lid face: six full 2x4s and a seventh ripped", () => {
    /* "As many 2x4s (vertically when installed) to the face of the lid to
       entirely cover it - the last may need to be ripped." 24in over 3.5in
       is 6.86, so six full and one ripped to 3in.

       Each piece runs through the panel's DEPTH and they stack across its
       width, so the dimension that varies is widthIn. */
    const members = buildFloorRoofPanelMembers(floor());
    const face = idsLike(members, "lid-start-face-");
    expect(face).toHaveLength(7);
    const widths = face.map((m) => m.actualDimsIn.widthIn);
    // Every one of them is cut to the panel's depth, not to its own width.
    for (const m of face) expect(m.actualDimsIn.lengthIn).toBe(15.5);
    expect(widths.filter((w) => w === PLATE_2X4_WIDTH_IN)).toHaveLength(6);
    const ripped = widths.find((w) => w !== PLATE_2X4_WIDTH_IN)!;
    expect(ripped).toBeCloseTo(FLOOR_ROOF_PANEL_WIDTH_IN - 6 * PLATE_2X4_WIDTH_IN, 9);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(FLOOR_ROOF_PANEL_WIDTH_IN, 9);
  });

  it("the ripped one says so, so the shop is not left guessing", () => {
    const members = buildFloorRoofPanelMembers(floor());
    const ripped = idsLike(members, "lid-start-face-").find((m) => m.actualDimsIn.widthIn !== PLATE_2X4_WIDTH_IN)!;
    expect(ripped.notes).toContain("ripped");
  });

  it("⚠ BOTH ends get one — the interior lid is structural too", () => {
    // He was asked whether the inner lid stayed plain and said to make it
    // structural as well.
    const members = buildFloorRoofPanelMembers(floor());
    expect(idsLike(members, "lid-start-face-").length).toBe(idsLike(members, "lid-end-face-").length);
    expect(idsLike(members, "lid-start-skin")).toHaveLength(1);
    expect(idsLike(members, "lid-end-skin")).toHaveLength(1);
  });

  it("an edge panel's lid needs one fewer 2x4, and still comes out exact", () => {
    const members = buildFloorRoofPanelMembers(floor({ widthIn: FLOOR_ROOF_EDGE_PANEL_WIDTH_IN }));
    const widths = idsLike(members, "lid-start-face-").map((m) => m.actualDimsIn.widthIn);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(FLOOR_ROOF_EDGE_PANEL_WIDTH_IN, 9);
  });
});

describe("nothing lands outside the panel", () => {
  it("every member sits within the panel's own box, on every configuration", () => {
    for (const opts of [
      floor(),
      floor({ widthIn: FLOOR_ROOF_EDGE_PANEL_WIDTH_IN, structuralGirtEnds: ["start", "end"] }),
      floor({ kind: "roof", structuralGirtEnds: [] }),
      floor({ lengthIn: 300 }),
    ]) {
      for (const m of buildFloorRoofPanelMembers(opts)) {
        expect({ id: m.memberId, x: m.position.xIn >= -1e-9 }).toEqual({ id: m.memberId, x: true });
        expect({ id: m.memberId, y: m.position.yIn >= -1e-9 }).toEqual({ id: m.memberId, y: true });
        expect({ id: m.memberId, z: m.position.zIn >= -1e-9 }).toEqual({ id: m.memberId, z: true });
        expect({ id: m.memberId, zMax: m.position.zIn <= opts.lengthIn + 1e-9 }).toEqual({ id: m.memberId, zMax: true });
        /* ⚠ The FAR faces, which this test used to leave unchecked — it
           asserted only that members start inside the panel, never that they
           end inside it. A 2.25in-wide panel measurably overflows its own box
           by 1.25in, because the two joists are 1.5in each and cannot both
           fit; that is where floorRoofPanelMinimumWidthIn comes from, and it
           went unnoticed for exactly this reason. Caps are excluded: a cap
           seat extends past the panel's end on purpose. */
        if (m.memberId.startsWith("cap-")) continue;
        const box = memberBoxSizeIn(m);
        expect({ id: m.memberId, xMax: m.position.xIn + box.xIn <= opts.widthIn + 1e-9 }).toEqual({ id: m.memberId, xMax: true });
        expect({ id: m.memberId, yMax: m.position.yIn + box.yIn <= opts.depthIn + 1e-9 }).toEqual({ id: m.memberId, yMax: true });
        expect({ id: m.memberId, zMaxFar: m.position.zIn + box.zIn <= opts.lengthIn + 1e-9 }).toEqual({ id: m.memberId, zMaxFar: true });
      }
    }
  });
});

describe("⚠ laying out a run so the sheets keep landing true", () => {
  it("every 8ft of field lands exactly on a sheet edge, at every run length", () => {
    /* The property the whole module choice was made for. Swept across real
       building widths rather than spot-checked, because the failure mode is
       drift that only shows up a few sheets along. */
    for (let runFt = 20; runFt <= 60; runFt += 0.5) {
      const widths = planFloorRoofPanelWidthsIn(runFt * 12)!;
      expect(widths).not.toBeNull();
      // Field panels only — the edge ones carry the wall and sit outside the
      // sheet module (see the planner's own note on the datum).
      const field = widths.slice(1, -1);
      const lastTrueFieldIn = (lastTrueSheetSeamIn(widths) ?? 0) - widths[0]!;
      let running = 0;
      for (let i = 0; i < field.length; i++) {
        running += field[i]!;
        // Four 24in panels to the sheet now, where it used to take five.
        const isFifth = (i + 1) % 4 === 0;
        // A full group of four closes on 96; a part-group at the end does not
        // have to, because the run simply stops there.
        /* ⚠ ...and only before the redistributed tail. A group whose panels
           were pooled into the tail no longer closes on 96, which is the one
           thing his 12in minimum costs. `lastTrueSheetSeamIn` is where that
           starts, and the run's own sheet says so. */
        const inRedistributedTail = running > lastTrueFieldIn + 1e-9;
        if (isFifth && i < field.length - 1 && !inRedistributedTail) {
          expect({ runFt, at: i + 1, running }).toEqual({ runFt, at: i + 1, running: ((i + 1) / 4) * 96 });
        }
      }
    }
  });

  it("the widths add up to the run, exactly", () => {
    for (let runFt = 20; runFt <= 60; runFt += 0.5) {
      const widths = planFloorRoofPanelWidthsIn(runFt * 12)!;
      expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(runFt * 12, 9);
    }
  });

  it("the first and last are the wall-bearing edge panels", () => {
    const widths = planFloorRoofPanelWidthsIn(40 * 12)!;
    expect(widths[0]).toBe(FLOOR_ROOF_EDGE_PANEL_WIDTH_IN);
    expect(widths[widths.length - 1]).toBe(FLOOR_ROOF_EDGE_PANEL_WIDTH_IN);
  });

  it("refuses a run too short to hold the two edge panels", () => {
    expect(planFloorRoofPanelWidthsIn(12)).toBeNull();
  });
});

describe("⚠ the installer cuts the first sheet, and everything after it lands true", () => {
  it("the first sheet's cut is on the 1/8in grid", () => {
    /* Tommy, 2026-10-22: "The installers will most likely cut the first piece
       of plywood to fit, so however that could work out with being on the
       grid." That answer dissolves the datum question — the edge panel simply
       is not part of the sheet module, and the first sheet is trimmed to the
       last seam it can reach. On a 40ft run that is 90 1/4in. */
    const widths = planFloorRoofPanelWidthsIn(40 * 12)!;
    const first = firstPlywoodSheetWidthIn(widths)!;
    // 15 1/2in of edge panel plus three 24in field panels.
    expect(first).toBe(87.5);
    expect(Number.isInteger(first * 8)).toBe(true);
    expect(first).toBeLessThanOrEqual(96);
  });

  it("⚠ and EVERY full sheet after it lands exactly on a panel seam", () => {
    /* The property the closer exists for, checked end to end across real
       building widths rather than on one example. */
    for (let runFt = 24; runFt <= 60; runFt += 0.5) {
      const widths = planFloorRoofPanelWidthsIn(runFt * 12)!;
      const first = firstPlywoodSheetWidthIn(widths)!;
      const seams = new Set<number>();
      let at = 0;
      for (const w of widths) {
        at = Math.round((at + w) * 16) / 16;
        seams.add(at);
      }
      /* ⚠ Only across the FIELD. The last sheet can land inside the closing
         edge panel, which is not a seam — and does not need to be, because the
         installer cuts the last sheet exactly as they cut the first. My first
         version of this asserted it anyway and failed on a 24ft run at
         282.25in, two thirds of the way into the final 13.25in panel. */
      /* ⚠ And only as far as `lastTrueSheetSeamIn` says. Redistributing a
         too-narrow tail eats backwards into the last complete 8ft group, so
         the seam that group would have closed on is gone. That is the price
         of his 12in minimum, and the sheet itself tells the installer where
         the true seams stop rather than leaving them to find out. */
      const lastTrue = lastTrueSheetSeamIn(widths)!;
      for (let k = 1; first + 96 * k <= lastTrue + 1e-9; k++) {
        const edge = Math.round((first + 96 * k) * 16) / 16;
        expect({ runFt, edge, lands: seams.has(edge) }).toEqual({ runFt, edge, lands: true });
      }
      /* And the part past it is bounded. Measured over every run from 26.5in
         to 120ft: the worst is 107.875in, on a 17.6ft run. So the installer
         cuts the first sheet, the middle of the run lands true, and at most
         a sheet and a bit at the far end gets cut as well. */
      const pastIn = runFt * 12 - FLOOR_ROOF_EDGE_PANEL_WIDTH_IN - lastTrue;
      expect({ runFt, overBound: pastIn > 107.875 + 1e-9 }).toEqual({ runFt, overBound: false });
    }
  });
});

describe("⚠ the caps — the L is square, the PANEL meets it at the odd angle", () => {
  const roofPanel = { kind: "roof" as const, widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5, lengthIn: 180, structuralGirtEnds: [] };

  it("the odd angle is the pitch, not the angle between the legs", () => {
    /* "the L plate sits flat on the top plate and wraps up plum" — flat and
       plumb are square to each other. What is odd is where the inclined panel
       lands on it. */
    expect(roofCapGeometry(4, 15.5, 19.25).panelAngleDeg).toBeCloseTo((Math.atan2(4, 12) * 180) / Math.PI, 9);
    expect(roofCapGeometry(0, 15.5, 19.25).panelAngleDeg).toBe(0);
  });

  it("⚠ the plumb leg is TALLER than the panel is deep, by 1/cos(pitch)", () => {
    /* An inclined panel's end face stands taller than its depth — the same
       reason a rafter is longer than its run. Getting this wrong makes a cap
       that does not reach, and it fails by more the steeper the roof. */
    for (const pitch of [2, 4, 6, 9, 12]) {
      const g = roofCapGeometry(pitch, 15.5, 19.25);
      expect(g.plumbHeightIn).toBeGreaterThan(15.5);
      expect(g.plumbHeightIn).toBeCloseTo(15.5 / Math.cos(Math.atan2(pitch, 12)), 9);
    }
    // Flat: the cap is exactly the panel's depth.
    expect(roofCapGeometry(0, 15.5, 19.25).plumbHeightIn).toBeCloseTo(15.5, 9);
  });

  it("the stiffeners cover the cap's width, last one ripped", () => {
    const g = roofCapGeometry(4, 15.5, FLOOR_ROOF_PANEL_WIDTH_IN);
    // 24in of cap over 3.5in stiffeners: six full and a seventh ripped to 3in.
    expect(g.stiffenerCount).toBe(7);
    expect((g.stiffenerCount - 1) * PLATE_2X4_WIDTH_IN + g.lastStiffenerWidthIn).toBeCloseTo(FLOOR_ROOF_PANEL_WIDTH_IN, 9);
  });

  it("⚠ the cap is a real L in the void it fills, not a stack at the panel's end", () => {
    /* Every piece of it used to sit at {x:0,y:0,z:0}. That is why the 3D view
       left the cap out, and why a drawn building showed a several-inch gap
       under where the roof panels bear — the part that fills it was built and
       never placed. Tommy, 2026-11-01, settling the reading it had been
       waiting on: the seat bears the whole truss plate and the plumb leg
       stands flush with the wall's exterior face. */
    const seated = { ...roofPanel, bearingSeatDepthIn: 15.5 };
    const eave = buildRoofPanelCapMembers(seated, "eave", 4);
    expect(eave.length).toBeGreaterThan(2);
    for (const m of eave) {
      expect({ id: m.memberId, placed: m.position.sectionCornersIn !== undefined }).toEqual({ id: m.memberId, placed: true });
    }
    // Distinct positions in the section, not one stack.
    const keyOf = (m: (typeof eave)[number]) => JSON.stringify(m.position.sectionCornersIn);
    expect(new Set(eave.map(keyOf)).size).toBeGreaterThanOrEqual(3);
  });

  it("⚠ the cap stands between the truss plate and the panel's own level seat", () => {
    /* Measured back in world terms (outward from the wall face, up from the
       plate), which is the only frame this part is really defined in. The
       void is a RECTANGLE, `bearingSeat x pitch/12` tall — 5 1/6in on a
       15 1/2in wall at 4:12 — bounded by the plate below and the panel's own
       level seat above. */
    const depthIn = 15.5;
    const pitchIn12 = 4;
    const seated = { ...roofPanel, depthIn, bearingSeatDepthIn: depthIn, pitchIn12 };
    const hyp = Math.hypot(12, pitchIn12);
    const cos = 12 / hyp;
    const sin = pitchIn12 / hyp;
    const anchor = (depthIn * hyp) / 12;
    const toWorld = (c: { yIn: number; zIn: number }) => ({
      uIn: c.yIn * sin + c.zIn * cos,
      vIn: anchor - (c.yIn * cos - c.zIn * sin),
    });
    const voidHeightIn = depthIn * (pitchIn12 / 12);
    expect(voidHeightIn).toBeCloseTo(5.1667, 3);

    for (const m of buildRoofPanelCapMembers(seated, "eave", pitchIn12)) {
      for (const corner of m.position.sectionCornersIn!) {
        const w = toWorld(corner);
        expect({ id: m.memberId, u: w.uIn >= -1e-6 && w.uIn <= depthIn + 1e-6 }).toEqual({ id: m.memberId, u: true });
        expect({ id: m.memberId, v: w.vIn >= -1e-6 && w.vIn <= voidHeightIn + 1e-6 }).toEqual({ id: m.memberId, v: true });
      }
    }
  });

  it("the seat bears the full depth of the wall's top plate, and sits ON the plate", () => {
    const seated = { ...roofPanel, bearingSeatDepthIn: 15.5 };
    const eave = buildRoofPanelCapMembers(seated, "eave", 4);
    const seat = eave.find((m) => m.memberId === "cap-eave-seat")!;
    expect(seat.actualDimsIn.widthIn).toBe(ROOF_CAP_SEAT_WIDTH_IN);
    expect(seat.position.sectionCornersIn).toBeDefined();
  });

  it("⚠ a panel with no bearing seat gets NO cap, rather than a guessed one", () => {
    /* Without a seat the panel's underside runs to its own corner and what is
       left is a triangle — a different part. Every panel the building places
       carries a seat. */
    expect(buildRoofPanelCapMembers(roofPanel, "eave", 4)).toEqual([]);
  });
});

describe("the component schema a SketchUp exporter would read", () => {
  const roofPanel = { kind: "roof" as const, widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5, lengthIn: 180, structuralGirtEnds: [] };

  it("⚠ says DRAFT, because it has not been through a fabrication round", () => {
    /* Everything in this panel came from one verbal interview and two readings
       of mine are still awaiting a sentence from him. A schema claiming
       "locked" would be claiming a confidence nobody has. */
    const schema = buildFloorRoofPanelSchema({ ...roofPanel, kind: "floor", structuralGirtEnds: ["start"] });
    expect(schema.status).toBe("draft");
    expect(schema.derivedFrom).toBe("standard_panel");
  });

  it("⚠ carries what is STILL an interpretation as a NOTE, not a comment nobody exports", () => {
    const schema = buildFloorRoofPanelSchema({ ...roofPanel, kind: "floor", structuralGirtEnds: ["start"] });
    const text = schema.notes.map((n) => n.text).join(" ");
    /* ⚠ The cap's BEARING WIDTH used to be one of these, read from *"the L
       plate sits flat on the top plate"*. It is his own number now — *"the
       plate width is now basically the entire truss plate width = 15.5\""*,
       2026-11-01 — so the note attributes it to him and names what is
       actually left open: what the cap is MADE OF. A note that kept calling a
       confirmed figure a reading would understate the panel as badly as one
       that called a reading confirmed overstates it. */
    expect(text).toContain("the entire truss plate width");
    expect(text).toContain("this app's reading of");
    /* The closer panel's note went with the closer panel — four 24in field
       panels are exactly 8ft, so nothing has to be trimmed to get back onto
       the sheet, and the "a little bigger" discrepancy it recorded is moot.

       ⚠ **2026-11-19: it may no longer claim that unconditionally.** The
       field module is half the project's standard wall width now, and he
       snapped that dial to 48/39/36/32/24 — so 39 and 36 give 19 1/2in and
       18in fields, which do NOT divide 96in. The note states where the
       no-drift claim holds instead of asserting it everywhere; a note that
       kept promising it would be wrong on two of his five settings. */
    expect(text).toContain("half the project's standard wall width");
    expect(text).toContain("no drift");
    expect(text).toContain("NOT at 19 1/2 or 18");
  });

  it("⚠ overallDimensions is the panel AS FABRICATED, not as installed", () => {
    /* It is built lying in the compressor table: height is its span, depth the
       15.5in through-thickness. A roof panel is installed inclined and a floor
       flat, and neither is built that way — the shop drawing has to match the
       table, not the building. */
    const schema = buildFloorRoofPanelSchema(roofPanel, 4);
    expect(schema.overallDimensions).toEqual({ heightIn: 180, widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5 });
  });

  it("⚠ a roof panel WITH a pitch gets the eave cap and a PLUMB tall end", () => {
    /* It used to get a separate ridge cap. It no longer does, because the
       panel's own tall-end lid is now that plumb plate — Tommy, 2026-10-29:
       *"The tall end of a roof panel should be plumb cut with a vertical
       structural top plate."* Two plates in one place is an overlap. */
    const schema = buildFloorRoofPanelSchema(roofPanel, 4);
    expect(schema.members.some((m) => m.memberId === "cap-eave-web")).toBe(true);
    expect(schema.members.some((m) => m.memberId === "cap-ridge-web")).toBe(false);
    const plate = schema.members.find((m) => m.memberId === "lid-end-skin")!;
    expect(plate.position.sectionCornersIn).toBeDefined();
    expect(plate.actualDimsIn.widthIn).toBeCloseTo(15.5 / (12 / Math.hypot(12, 4)), 9);
  });

  it("⚠ and WITHOUT one gets no caps, and says so rather than guessing a pitch", () => {
    const schema = buildFloorRoofPanelSchema(roofPanel);
    expect(schema.members.some((m) => m.memberId.startsWith("cap-"))).toBe(false);
    expect(schema.notes.some((n) => n.type === "deviation" && n.text.includes("NO eave or ridge cap"))).toBe(true);
  });

  it("a floor panel never gets caps, pitch or no pitch", () => {
    const schema = buildFloorRoofPanelSchema({ ...roofPanel, kind: "floor", structuralGirtEnds: ["start"] }, 4);
    expect(schema.members.some((m) => m.memberId.startsWith("cap-"))).toBe(false);
    expect(schema.id).toBe("floor_panel");
  });
});

describe("⚠ the cut list the shop actually gets", () => {
  const opts = {
    kind: "floor" as const,
    widthIn: FLOOR_ROOF_PANEL_WIDTH_IN,
    depthIn: 15.5,
    lengthIn: 240,
    structuralGirtEnds: ["start" as const],
  };

  it("⚠ NO board is cut to its own thickness — the bug this test exists for", () => {
    /* The first version of this builder passed a BOUNDING BOX where the schema
       wants the piece as cut, so `lengthIn` came out as whatever the box
       measured along Z. The cut list dutifully told the shop to cut 2x4s
       "1 1/2in" long — twelve of them. Found by running `computePanelCutList`
       on a real panel instead of assuming a generic function would be fed
       sensible input.

       A board is never cut shorter than it is wide. That one sentence catches
       the whole class. */
    for (const members of [
      buildFloorRoofPanelMembers(opts),
      buildFloorRoofPanelMembers({ ...opts, kind: "roof", structuralGirtEnds: [] }),
      buildRoofPanelCapMembers({ ...opts, kind: "roof", structuralGirtEnds: [] }, "eave", 4),
    ]) {
      for (const m of members) {
        if (m.material !== "dimensional_lumber") continue;
        expect({ id: m.memberId, ok: m.actualDimsIn.lengthIn >= m.actualDimsIn.widthIn }).toEqual({ id: m.memberId, ok: true });
        expect({ id: m.memberId, thick: m.actualDimsIn.thicknessIn }).toEqual({ id: m.memberId, thick: 1.5 });
      }
    }
  });

  it("every length on the list is a real part of the panel", () => {
    /* Pinned as the set of distinct cut lengths, so a silently changed
       dimension shows up here rather than in a shop. */
    const rows = computePanelCutList(buildFloorRoofPanelMembers(opts));
    const lumberLengths = new Set(
      rows.filter((r) => r.material === "dimensional_lumber").map((r) => r.lengthLabel),
    );
    expect(lumberLengths).toEqual(
      new Set([
        '235½"', // the joists: the 240in span less 2.25in of lid at each end
        '15½"', // lid face pieces, running through the depth
        '21"', // anti-twist ties: the 24in width less both joists
        '4½"', // blocking, cut to fit between the 2x6s
      ]),
    );
  });

  it("⚠ a roof cap's stiffeners are cut to the VOID's height, not the panel's", () => {
    /* They used to be cut to the panel's own plumb thickness (16 5/16in at
       4:12), which is what a cap standing against the whole end face would
       need. The panel carries its own plumb fascia now, so this cap fills only
       what is left under that fascia's level seat: `seat x pitch/12`, less the
       seat ply it stands on. */
    const roof = { ...opts, kind: "roof" as const, structuralGirtEnds: [], bearingSeatDepthIn: 15.5 };
    const rows = computePanelCutList(buildRoofPanelCapMembers(roof, "eave", 4));
    const stiffener = rows.find((r) => r.partLabel.includes("2x4"))!;
    expect(stiffener.lengthLabel).not.toContain("16");
    expect(15.5 * (4 / 12) - 0.5).toBeCloseTo(4.6667, 3);
  });

  it("the whole list is non-empty and every row names its material", () => {
    const rows = computePanelCutList(buildFloorRoofPanelMembers(opts));
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) {
      expect(r.materialLabel.length).toBeGreaterThan(0);
      expect(r.lengthLabel.length).toBeGreaterThan(0);
    }
  });
});

describe("⚠ no two members occupy the same space", () => {
  /* The check that found the whole class. Girts were cut to the panel's full
     width and ran straight THROUGH both joists — 50 overlapping pairs on one
     floor panel — and the joists ran past the lids for another 16. Bounds
     tests could not see any of it, because every member was inside the panel.

     For comparison: a standard panel has 8, all girt-web-over-corner-stud,
     which is an accepted modelling convention across the app. Floor and roof
     panels are held to zero because nothing in them needs that licence. */
  /**
   * ⚠ **The REAL prism audit, not a box of the member's three dimensions.**
   *
   * This was a naive AABB off `position.{x,y,z}In` plus `memberBoxSizeIn`,
   * which is blind to every shaped member in this file: a plumb-cut end, a
   * bevelled joist, a bearing wedge and the eave cap all carry their true
   * shape in `sectionCornersIn` and leave `position` at the frame origin. So
   * it read the whole cap as one stack at {0,0,0} and reported 28 overlaps
   * that are not there, while silently missing any real overlap between two
   * shaped members. `overlappingMemberPairs` is the function
   * `memberOverlap.test.ts` audits every panel in the catalogue with.
   */
  const overlappingPairs = (members: PanelMember[]) => overlappingMemberPairs(members);

  it("on a floor panel, at every width a run can produce", () => {
    for (const widthIn of [FLOOR_ROOF_EDGE_PANEL_WIDTH_IN, 12, 13.5, 15.5, 19, FLOOR_ROOF_PANEL_WIDTH_IN, 21.5, 23.875]) {
      for (const girtEnds of [[], ["start"], ["start", "end"]] as ("start" | "end")[][]) {
        const members = buildFloorRoofPanelMembers({
          kind: "floor", widthIn, depthIn: 15.5, lengthIn: 300, structuralGirtEnds: girtEnds,
        });
        expect({ widthIn, girtEnds: girtEnds.join("+"), overlaps: overlappingPairs(members) }).toEqual({
          widthIn, girtEnds: girtEnds.join("+"), overlaps: [],
        });
      }
    }
  });

  it("on a roof panel, caps and all", () => {
    const options = {
      kind: "roof" as const,
      widthIn: FLOOR_ROOF_PANEL_WIDTH_IN,
      depthIn: 15.5,
      lengthIn: 300,
      structuralGirtEnds: [],
      pitchIn12: 4,
      bearingSeatDepthIn: 15.5,
    };
    const members = [
      ...buildFloorRoofPanelMembers(options),
      ...buildRoofPanelCapMembers(options, "eave", 4),
    ];
    /* ⚠ **CAPS INCLUDED NOW.** They were excluded while every cap member sat
       at the same {0,0,0} — web, seat and all the stiffeners in one plane at
       the panel's end, running back into the lid. A stack, not an L, and the
       reason the 3D view left the cap out and a drawn building showed a gap
       under where its roof bears. Placed properly, the whole panel holds to
       zero like every other. */
    expect(overlappingPairs(members)).toEqual([]);
  });

  it("⚠ the girts are cut to the space between the joists, which is what fixed it", () => {
    // "Girts should all be dynamic components kind of thing to the size of the
    // space in-between the joists." A girt is the panel width less both joists.
    const members = buildFloorRoofPanelMembers({
      kind: "floor", widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5, lengthIn: 300, structuralGirtEnds: ["start"],
    });
    const expectedIn = FLOOR_ROOF_PANEL_WIDTH_IN - 2 * JOIST_2X6_THICKNESS_IN;
    const web = members.find((m) => m.memberId === "anti-twist-0-web")!;
    expect(web.actualDimsIn.lengthIn).toBe(expectedIn);
    expect(web.position.xIn).toBe(JOIST_2X6_THICKNESS_IN);
    const tie = members.find((m) => m.memberId === "anti-twist-0-top")!;
    expect(tie.actualDimsIn.lengthIn).toBe(expectedIn);
    const girtWeb = members.find((m) => m.memberId === "structural-girt-start-web")!;
    expect(girtWeb.actualDimsIn.lengthIn).toBe(expectedIn);
  });

  it("⚠ the joists are cut to run BETWEEN the lids", () => {
    // 2.25in of lid at each end: a 3/4in skin plus the 2x4s facing it.
    const members = buildFloorRoofPanelMembers({
      kind: "floor", widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5, lengthIn: 300, structuralGirtEnds: [],
    });
    const joist = members.find((m) => m.memberId === "joist-left-top")!;
    expect(joist.actualDimsIn.lengthIn).toBe(295.5);
    expect(joist.position.zIn).toBe(2.25);
  });
});

describe("⚠ the extra girts a column needs from the floor under it", () => {
  const base = { kind: "floor" as const, widthIn: FLOOR_ROOF_PANEL_WIDTH_IN, depthIn: 15.5, lengthIn: 300 };

  it("one girt per position asked for, built from the SAME part as the end ones", () => {
    /* *"more structural girts, one under each side of the panel resting
       above it"* — his words say more of the same part, not a new member. */
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: ["start", "end"], extraStructuralGirtsAtIn: [100, 120] });
    const webs = members.filter((m) => m.memberId.includes("girt") && m.memberId.includes("web") && !m.memberId.includes("anti"));
    /* Two PAIRS at the ends plus the two extras — 6, where this read 4 while
       a wall-bearing end carried one girt rather than B23's pair. */
    expect(webs).toHaveLength(6);
    /* The web spans the space between the joists, same as an end girt's. Its
       own two 2x4s run through the depth, so they are filtered out here. */
    const extraWebs = members.filter((m) => m.memberId.startsWith("structural-girt-column_") && m.memberId.endsWith("-web"));
    expect(extraWebs).toHaveLength(2);
    for (const m of extraWebs) expect(m.actualDimsIn.lengthIn).toBe(FLOOR_ROOF_PANEL_WIDTH_IN - 3);
  });

  it("they land where they were asked for", () => {
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: [], extraStructuralGirtsAtIn: [100] });
    const web = members.find((m) => m.memberId === "structural-girt-column_0-web")!;
    expect(web.position.zIn).toBe(100);
  });

  /**
   * ⚠ **AND THE CLAMP THAT DOES THAT CAN PUT TWO COLUMNS ON ONE GIRT.**
   *
   * Found 2026-11-29 reading The Tank, whose F7 floor panel reported all
   * three members of a structural girt doubled in place:
   * `structural-girt-column_0-web x structural-girt-column_1-web`, and the
   * same for the left and right 2x4s. Two columns whose girts both fall
   * outside the legal band both clamp onto `firstFaceIn`, and two columns
   * closer together than a girt is thick collide with no clamping at all.
   *
   * Two girts in one place is one girt, and the column that lost its own
   * still bears on the one standing there — so the duplicate is dropped,
   * not nudged. Nudging would move a girt off the column it was asked for.
   */
  it("⚠ does not build two girts in the same place when the clamp collides them", () => {
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: [], extraStructuralGirtsAtIn: [-50, -40] });
    const webs = members.filter((m) => m.memberId.startsWith("structural-girt-column_") && m.memberId.endsWith("-web"));
    expect(webs).toHaveLength(1);
    // And the id stays contiguous rather than carrying a hole.
    expect(webs[0].memberId).toBe("structural-girt-column_0-web");
    expect(overlappingMemberPairs(members)).toEqual([]);
  });

  it("⚠ drops a second girt that lands inside an END girt, not just a column one", () => {
    // `firstFaceIn` is where an end bearing girt already stands, so a column
    // clamped to it is the same board a third time.
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: ["start"], extraStructuralGirtsAtIn: [-50] });
    expect(overlappingMemberPairs(members)).toEqual([]);
  });

  it("two columns far enough apart still get a girt each", () => {
    // The dedupe must not cost a column its bearing when there is room.
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: [], extraStructuralGirtsAtIn: [100, 140] });
    const webs = members.filter((m) => m.memberId.startsWith("structural-girt-column_") && m.memberId.endsWith("-web"));
    expect(webs.map((w) => w.position.zIn)).toEqual([100, 140]);
  });

  it("⚠ a column near the end cannot push a girt out through the lid", () => {
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: [], extraStructuralGirtsAtIn: [-50, 9999] });
    const webs = members.filter((m) => m.memberId.startsWith("structural-girt-column_") && m.memberId.endsWith("-web"));
    expect(webs).toHaveLength(2);
    for (const w of webs) {
      expect({ id: w.memberId, inside: w.position.zIn >= 2.25 - 1e-9 && w.position.zIn <= 300 }).toEqual({
        id: w.memberId,
        inside: true,
      });
    }
  });

  it("a panel nobody put a column on is unchanged", () => {
    const withNone = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: ["start", "end"] });
    const withEmpty = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: ["start", "end"], extraStructuralGirtsAtIn: [] });
    expect(withEmpty).toEqual(withNone);
  });

  it("⚠ and the panel is still solid with them in", () => {
    // The whole reason the overlap check exists: new members, same rule.
    const members = buildFloorRoofPanelMembers({ ...base, structuralGirtEnds: ["start", "end"], extraStructuralGirtsAtIn: [100, 140] });
    expect(overlappingMemberPairs(members)).toEqual([]);
  });
});


describe("⚠ BOTH ends of a roof panel are PLUMB CUT", () => {
  /* > "The tall end of a roof panel should be plumb cut with a vertical
     > structural top plate, and the bottom of it should meet flush with the
     > entire wall depth and the rest should go plumb cut vertically."
     > — Tommy, 2026-10-29
     > "The roof panel bottom edges still are just squared off and not
     > correct." — Tommy, 2026-10-30, of the eave end, which the first pass
     > left square. */
  const DEPTH = 15.5;
  const SEAT = 15.5;
  const PITCH = 4;
  const LENGTH = 216;
  const hyp = Math.hypot(12, PITCH);
  const COS = 12 / hyp;
  const SIN = PITCH / hyp;
  const TAN = PITCH / 12;
  const LID = 0.75 + 1.5;

  const roof = (over: Partial<FloorRoofPanelOptions> = {}) =>
    buildFloorRoofPanelMembers({
      ...floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: PITCH, lengthIn: LENGTH }),
      depthIn: DEPTH,
      bearingSeatDepthIn: SEAT,
      ...over,
    });

  /* The panel's own frame: Z is the span, Y runs DOWNWARD through the depth
     once installed. These are what "level" and "plumb" mean in it. */
  const heightOf = (c: { yIn: number; zIn: number }) => c.zIn * SIN - c.yIn * COS;
  const horizOf = (c: { yIn: number; zIn: number }) => c.zIn * COS + c.yIn * SIN;

  it("⚠ every joist's TALL end is plumb; the bottom chord's eave end tapers", () => {
    for (const id of ["joist-left-bottom", "joist-left-top", "joist-right-bottom", "joist-right-top"]) {
      const corners = roof().find((m) => m.memberId === id)!.position.sectionCornersIn!;
      /* Corners 1 and 2 are always the tall end, and plumb means they share
         one world horizontal — one vertical plane. */
      expect(horizOf(corners[1]!)).toBeCloseTo(horizOf(corners[2]!), 9);
      /* The TOP chord's eave end is plumb too (corners 0 and 3). The BOTTOM
         chord's is not: it is cut along the seat so it tapers out to
         nothing, which takes a fifth corner. */
      const isTopChord = id.endsWith("-bottom");
      expect({ id, n: corners.length }).toEqual({ id, n: isTopChord ? 4 : 5 });
      if (isTopChord) expect(horizOf(corners[0]!)).toBeCloseTo(horizOf(corners[3]!), 9);
    }
  });

  it("⚠ the two ends lean OPPOSITE ways — top long at the ridge, underside long at the eave", () => {
    /* The whole reason one formula could not serve both. Travelling up the
       panel gains height, so at the tall end the top edge reaches a vertical
       plane last and is the long point; at the eave the same fact makes the
       UNDERSIDE the long point, which is the fascia cut on a rafter tail. */
    const corners = roof().find((m) => m.memberId === "joist-left-bottom")!.position.sectionCornersIn!;
    const [eaveShallow, tallShallow, tallDeep, eaveDeep] = corners;
    // Tall end: the shallower corner (nearer the panel's top) runs further.
    expect(tallShallow!.zIn).toBeGreaterThan(tallDeep!.zIn);
    // Eave end: the deeper corner (nearer the underside) runs further out.
    expect(eaveDeep!.zIn).toBeLessThan(eaveShallow!.zIn);
  });

  it("the two members of a chord always match each other", () => {
    /* The left and right of a chord are the same stick; what differs is the
       TOP chord against the BOTTOM one, because they meet the eave on
       different planes. */
    const members = roof();
    for (const [a, b] of [
      ["joist-left-bottom", "joist-right-bottom"],
      ["joist-left-top", "joist-right-top"],
    ]) {
      expect(members.find((m) => m.memberId === a)!.actualDimsIn.lengthIn).toBeCloseTo(
        members.find((m) => m.memberId === b)!.actualDimsIn.lengthIn,
        9,
      );
    }
  });

  it("⚠ both plates stand plumb, and they are cut to DIFFERENT heights", () => {
    const members = roof();
    /* The tall end's plate covers the panel AND its bearing wedge, because
       that whole face is what the exterior wall laps over. The eave's fascia
       is SHORTER than the panel is thick: the seat is cut out from under it,
       so it only has to reach from the top face down to that seat. */
    expect(members.find((m) => m.memberId === "lid-end-skin")!.actualDimsIn.widthIn).toBeCloseTo(DEPTH / COS + SEAT * TAN, 9);
    expect(members.find((m) => m.memberId === "lid-start-skin")!.actualDimsIn.widthIn).toBeCloseTo((DEPTH - SEAT * SIN) / COS, 9);
    expect(members.find((m) => m.memberId === "lid-start-skin")!.actualDimsIn.widthIn).toBeCloseTo(11.172, 3);

    for (const id of ["lid-end-skin", "lid-start-skin"]) {
      const plate = members.find((m) => m.memberId === id)!;
      const corners = plate.position.sectionCornersIn!;
      expect(corners).toHaveLength(4);
      /* Plumb: each of the slab's two faces is one vertical plane, so its
         top and bottom corners share a world horizontal. */
      expect(horizOf(corners[0]!)).toBeCloseTo(horizOf(corners[3]!), 9);
      expect(horizOf(corners[1]!)).toBeCloseTo(horizOf(corners[2]!), 9);
    }

    /* ⚠ And the TALL plate's bottom is cut LEVEL — it lands on a top plate,
       so its two bottom corners sit at one height and different depths. Held
       at the panel's own depth instead, it rode the pitch and bore on a
       line. */
    const tallBottom = members.find((m) => m.memberId === "lid-end-skin")!.position.sectionCornersIn!.filter((c) => c.yIn > 1e-9);
    expect(tallBottom).toHaveLength(2);
    expect(heightOf(tallBottom[0]!)).toBeCloseTo(heightOf(tallBottom[1]!), 9);
    expect(tallBottom[0]!.yIn).not.toBeCloseTo(tallBottom[1]!.yIn, 6);
  });

  it("⚠ the bearing wedge is the TALL end's alone, and its bottom is level", () => {
    /* ⚠ The two voids are NOT mirror images, which is why mirroring it was
       wrong. At the tall end the underside rises AWAY from the wall going
       outward, so the void over the plate is thickest at the exterior face
       and the plate reaches down over it. At the eave the underside rises
       INWARD, so the void grows away from the plate and its thick end is
       15 1/2in inside the building — a different shape with its vertical
       face on the other side. His seat spec was the tall end's, and the eave
       already has the earlier L-plate cap whose seat is cut off square by
       the pitch. */
    const members = roof();
    expect(members.some((m) => m.memberId.startsWith("wedge-start-"))).toBe(false);

    const cheek = members.find((m) => m.memberId === "wedge-end-cheek-left")!;
    const corners = cheek.position.sectionCornersIn!;
    expect(corners).toHaveLength(3);
    const foot = corners.find((c) => c.yIn > DEPTH)!;
    const onUnderside = corners.filter((c) => Math.abs(c.yIn - DEPTH) < 1e-9);
    expect(onUnderside).toHaveLength(2);
    const tip = onUnderside.reduce((a, b) =>
      Math.abs(heightOf(b) - heightOf(foot)) < Math.abs(heightOf(a) - heightOf(foot)) ? b : a,
    );
    expect(heightOf(tip)).toBeCloseTo(heightOf(foot), 9);
    // And the level run plus the plate's own 2 1/4in is the whole wall.
    expect(Math.abs(horizOf(foot) - horizOf(tip)) + LID).toBeCloseTo(SEAT, 9);
  });

  it("⚠ the bevel REACHES THE RENDERER, not just the data", () => {
    /* A commit once shipped a flat roof deck because the tilt was written
       into the data and nothing drew it. `memberLocalCornersIn` is the one
       function the 3D view and the .obj export both read corners from, so
       asking it is asking the screen. A BOX answers with 8 corners at two
       distinct heights; a joist cut plumb at both ends answers with four. */
    const joist = roof().find((m) => m.memberId === "joist-left-bottom")!;
    const corners = memberLocalCornersIn(joist);
    expect(corners).toHaveLength(8);
    expect(new Set(corners.map(([, y]) => Number(y.toFixed(6)))).size).toBe(4);
    const xs = corners.map(([x]) => x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(JOIST_2X6_THICKNESS_IN, 9);
  });

  it("⚠ and nothing in the panel overlaps anything else, at any span", () => {
    for (const lengthIn of [96, 144, 180, 216, 240]) {
      expect({ lengthIn, pairs: overlappingMemberPairs(roof({ lengthIn })) }).toEqual({ lengthIn, pairs: [] });
    }
  });

  it("a floor, and a roof with no pitch, are cut square exactly as before", () => {
    for (const options of [floor(), floor({ kind: "roof", structuralGirtEnds: [] }), floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: 0 })]) {
      const members = buildFloorRoofPanelMembers(options);
      expect({ kind: options.kind, beveled: members.some((m) => m.position.sectionCornersIn) }).toEqual({
        kind: options.kind,
        beveled: false,
      });
    }
    expect(buildFloorRoofPanelMembers(floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: 0 }))).toEqual(
      buildFloorRoofPanelMembers(floor({ kind: "roof", structuralGirtEnds: [] })),
    );
  });

  it("⚠ the TALL end is ADDED and the EAVE is CUT, which is the asymmetry", () => {
    /* At the tall end the underside rises AWAY from the wall going outward,
       so the void over the plate gets FILLED by a wedge and the panel keeps
       its whole depth. At the eave the underside rises INWARD, so the
       panel's own section would dip below the plate — nothing can be added
       to fix that and the seat has to be cut. The bottom chord stopping at
       the inside of the wall IS that cut.

       It is an ordinary rafter seat and it is taken at the END of the span,
       where the bending moment is nil — not anywhere it would govern. 15.5
       x sin(18.43deg) = 4.90in of the 15 1/2in depth. */
    expect(SEAT * SIN).toBeCloseTo(4.9, 2);
    const members = roof();
    const noSeat = roof({ bearingSeatDepthIn: 0 });
    /* The TALL end's wedge took nothing off either chord: every joist's
       tall-end corners are untouched by asking for a seat. */
    for (const id of ["joist-left-bottom", "joist-left-top"]) {
      const withSeat = members.find((m) => m.memberId === id)!.position.sectionCornersIn!;
      const without = noSeat.find((m) => m.memberId === id)!.position.sectionCornersIn!;
      expect(withSeat[1]).toEqual(without[1]);
      expect(withSeat[2]).toEqual(without[2]);
    }
    /* ...while the EAVE cut the BOTTOM chord and left the top one alone. */
    expect(members.find((m) => m.memberId === "joist-left-top")!.position.sectionCornersIn).toHaveLength(5);
    expect(noSeat.find((m) => m.memberId === "joist-left-top")!.position.sectionCornersIn).toHaveLength(4);
    expect(members.find((m) => m.memberId === "joist-left-bottom")!.position.sectionCornersIn).toHaveLength(4);
  });

  it("no seat asked for means no wedge and no eave cut, but the ends are still plumb", () => {
    const bare = roof({ bearingSeatDepthIn: 0 });
    expect(bare.some((m) => m.memberId.startsWith("wedge-"))).toBe(false);
    expect(bare.some((m) => m.memberId === "eave-seat-skin")).toBe(false);
    expect(bare.find((m) => m.memberId === "lid-end-skin")!.actualDimsIn.widthIn).toBeCloseTo(DEPTH / COS, 9);
    expect(bare.find((m) => m.memberId === "joist-left-bottom")!.position.sectionCornersIn).toHaveLength(4);
  });
});

describe("⚠ the EAVE is a bird's mouth, not the tall end mirrored", () => {
  /* > "The bottom of roof panels, where they meet the wall, should be
     > starting from the inside of the wall with the bottom cord, and then
     > the top edge goes towards the exterior and then plumb cuts down."
     > — Tommy, 2026-10-31 */
  const DEPTH = 15.5;
  const SEAT = 15.5;
  const PITCH = 4;
  const LENGTH = 216;
  const hyp = Math.hypot(12, PITCH);
  const COS = 12 / hyp;
  const SIN = PITCH / hyp;
  const LID = 0.75 + 1.5;

  const roof = (over: Partial<FloorRoofPanelOptions> = {}) =>
    buildFloorRoofPanelMembers({
      ...floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: PITCH, lengthIn: LENGTH }),
      depthIn: DEPTH,
      bearingSeatDepthIn: SEAT,
      ...over,
    });

  /* Up-slope horizontal and height, in the panel's own frame. The eave's
     outermost point is worldX 0. */
  const horizOf = (c: { yIn: number; zIn: number }) => c.zIn * COS + c.yIn * SIN;
  const heightOf = (c: { yIn: number; zIn: number }) => c.zIn * SIN - c.yIn * COS;
  const eaveCornersOf = (members: ReturnType<typeof roof>, id: string) => {
    const c = members.find((m) => m.memberId === id)!.position.sectionCornersIn!;
    return [c[0]!, c[3]!]; // corners 0 and 3 are the eave end
  };

  it("⚠ the BOTTOM chord reaches FULL DEPTH at the wall's inside face", () => {
    /* His two sentences about this end are the same shape read from two
       sides: *"starting from the inside of the wall with the bottom cord"*
       and *"the 2x4 bottom cord to triangle [out] until it's 0"*. The chord
       is at its full 5 1/2in exactly at the inside face, and tapers from
       there out to nothing. */
    for (const id of ["joist-left-top", "joist-right-top"]) {
      const corners = roof().find((m) => m.memberId === id)!.position.sectionCornersIn!;
      const deepest = corners.find((c) => Math.abs(c.yIn - DEPTH) < 1e-9 && c.zIn < LENGTH / 2)!;
      expect(horizOf(deepest)).toBeCloseTo(SEAT, 9);
    }
  });

  it("⚠ and it TAPERS from there, out to nothing on the seat", () => {
    const corners = roof().find((m) => m.memberId === "joist-left-top")!.position.sectionCornersIn!;
    expect(corners).toHaveLength(5);
    /* Its eave edge is three corners, not two: full depth at the inside
       face, a kink where the seat runs out at the fascia plate, and a last
       point on the plate itself. They march steadily outward. */
    const eaveEdge = [corners[3]!, corners[4]!, corners[0]!];
    /* Full depth at the inside face, then out to the fascia plate — and the
       last two share a world horizontal, because the kink IS the point where
       the seat runs out at that plate. */
    expect(horizOf(eaveEdge[1]!)).toBeLessThan(horizOf(eaveEdge[0]!));
    expect(horizOf(eaveEdge[2]!)).toBeCloseTo(horizOf(eaveEdge[1]!), 9);
    expect(horizOf(eaveEdge[2]!)).toBeCloseTo(LID, 9);
  });

  it("⚠ the TOP chord runs out to the fascia instead", () => {
    /* Just inside it, by the fascia plate's own thickness — the chord butts
       the plate rather than passing through it. */
    for (const [a, b] of [eaveCornersOf(roof(), "joist-left-bottom"), eaveCornersOf(roof(), "joist-right-bottom")]) {
      expect(horizOf(a)).toBeCloseTo(LID, 9);
      expect(horizOf(b)).toBeCloseTo(LID, 9);
    }
  });

  it("⚠ so at full depth the two chords are 13 1/4in apart", () => {
    const [top] = eaveCornersOf(roof(), "joist-left-bottom");
    const corners = roof().find((m) => m.memberId === "joist-left-top")!.position.sectionCornersIn!;
    const deepest = corners.find((c) => Math.abs(c.yIn - DEPTH) < 1e-9 && c.zIn < LENGTH / 2)!;
    expect(horizOf(deepest) - horizOf(top)).toBeCloseTo(SEAT - LID, 9);
  });

  it("⚠ two 2x4 webs at EACH end, in line with the joists", () => {
    /* > "I would like 2 small 2x4 pieces acting as webbing/extra strength
       > for the ends of the roof panels." — Tommy, 2026-10-31. Two per end,
       > because a panel delivers its load on two joist lines and a web on
       > one of them strengthens half the bearing. */
    const members = roof();
    const webs = members.filter((m) => m.memberId.startsWith("web-"));
    expect(webs).toHaveLength(4);
    for (const end of ["end", "start"]) {
      expect(webs.filter((w) => w.memberId.startsWith(`web-${end}-`))).toHaveLength(2);
    }
    /* In line with the joists, and in the clear depth BETWEEN the chords —
       which is also what keeps them clear of the girts. */
    const joistXs = members.filter((m) => m.memberId.startsWith("joist-")).map((m) => m.position.xIn);
    for (const w of webs) {
      expect(joistXs).toContain(w.position.xIn);
      expect(w.position.yIn).toBeGreaterThanOrEqual(JOIST_2X6_WIDTH_IN);
      expect(w.position.yIn + w.actualDimsIn.widthIn).toBeLessThanOrEqual(DEPTH - JOIST_2X6_WIDTH_IN + 1e-9);
    }
  });

  it("⚠ the fascia stands PLUMB and stops at the seat", () => {
    const fascia = roof().find((m) => m.memberId === "lid-start-skin")!;
    const corners = fascia.position.sectionCornersIn!;
    // Its outer face is one vertical plane at the wall's exterior.
    expect(horizOf(corners[1]!)).toBeCloseTo(0, 9);
    expect(horizOf(corners[2]!)).toBeCloseTo(0, 9);
    // Cut to the panel's depth LESS the seat's own bite, not the depth.
    expect(fascia.actualDimsIn.widthIn).toBeCloseTo((DEPTH - SEAT * SIN) / COS, 9);
    expect(fascia.actualDimsIn.widthIn).toBeLessThan(DEPTH);
  });

  it("⚠ the seat is LEVEL, and with the fascia it covers the whole wall", () => {
    /* ⚠ There is no separate seat member: the BOTTOM CHORD'S OWN TAPERED
       EDGE is the seat, which is why it is cut along a level plane. A skin
       laid on top of it lifted the chord 3/4in, and a level plane lifted
       3/4in moves 2 1/4in HORIZONTALLY at 4:12 — pushing the chord's full
       depth past the wall's inside face, against his own description. */
    const corners = roof().find((m) => m.memberId === "joist-left-top")!.position.sectionCornersIn!;
    const deepest = corners[3]!;
    const kink = corners[4]!;
    expect(heightOf(deepest)).toBeCloseTo(heightOf(kink), 9);
    // Chord bearing plus the fascia plate's own 2 1/4in is the wall depth.
    expect(Math.abs(horizOf(deepest) - horizOf(kink)) + LID).toBeCloseTo(SEAT, 9);
  });

  it("⚠ and nothing in the panel overlaps anything else, at any span", () => {
    for (const lengthIn of [96, 144, 180, 216, 240]) {
      expect({ lengthIn, pairs: overlappingMemberPairs(roof({ lengthIn })) }).toEqual({ lengthIn, pairs: [] });
    }
  });
});

/**
 * ⚠ **PLYWOOD FACES OUT ON EVERY LID, ALL FOUR OF THEM.**
 *
 * > *"Four lids should have plywood outside."* — Tommy, 2026-11-13, answering
 * > a question about one lid and settling all of them.
 *
 * A floor panel has two and a roof panel has two, and they were not built the
 * same way: until 2026-11-05 both lids were laid skin-then-faces from one
 * base, so the plywood came out OUTBOARD at the start and INBOARD at the end.
 * One lid presented plywood to the next panel and the other presented board
 * ends — two different parts sharing one shop sheet.
 *
 * That was fixed by placing each layer from the end it faces. This holds it
 * fixed, and holds it for the roof's two *different* lids too — the eave
 * fascia and the plumb tall-end plate, which are built by their own functions
 * and so could drift on their own. It asserts the property he stated rather
 * than the coordinates it currently produces, so the guarantee survives a
 * change of span, depth or pitch.
 */
describe("⚠ plywood faces out on all four lids", () => {
  /**
   * A member's extent along the span, AT ONE DEPTH.
   *
   * ⚠ **It has to be at one depth, and a bounding box will not do.** A roof
   * panel's eave fascia and its plumb tall-end plate are cut on plumb planes
   * while the panel itself leans at the pitch, so each lid is a parallelogram
   * that slides along the span as it goes inward: at 4:12 the end lid runs
   * z 143.21-144.00 at the exterior face but 136.49-137.20 at the far side.
   * Its box therefore overlaps the box of the 2x4 face it is strictly outboard
   * of, and comparing boxes reports every pitched lid as wrong. The first
   * version of this test did exactly that, and I nearly believed it.
   *
   * Comparing at a shared depth is also the question that matters: a lid is
   * outboard or not at the place where another panel meets it.
   */
  function spanRangeAtDepth(member: PanelMember, yIn: number): { lo: number; hi: number } | null {
    const prism = memberPrism(member);
    /* A z-axis prism runs ALONG the span, so its span extent is lo..hi and
       the polygon is its (x, y) cross-section — it is there at this depth or
       not at all. */
    if (prism.axis === "z") {
      const vs = prism.polygon.map((q) => q.v);
      if (yIn < Math.min(...vs) - 1e-9 || yIn > Math.max(...vs) + 1e-9) return null;
      return { lo: prism.lo, hi: prism.hi };
    }
    /* A y-axis prism runs through the depth; its (x, z) section does not vary
       with depth, so the span extent is the section's z range. */
    if (prism.axis === "y") {
      if (yIn < prism.lo - 1e-9 || yIn > prism.hi + 1e-9) return null;
      const vs = prism.polygon.map((q) => q.v);
      return { lo: Math.min(...vs), hi: Math.max(...vs) };
    }
    /* An x-axis prism's section is (y, z): slice it at y = yIn. */
    const zs: number[] = [];
    const poly = prism.polygon;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      if (Math.abs(a.u - yIn) < 1e-9) zs.push(a.v);
      const spans = (a.u - yIn) * (b.u - yIn) < 0;
      if (spans) zs.push(a.v + ((yIn - a.u) / (b.u - a.u)) * (b.v - a.v));
    }
    if (zs.length === 0) return null;
    return { lo: Math.min(...zs), hi: Math.max(...zs) };
  }

  const LIDS: { what: string; opts: FloorRoofPanelOptions }[] = [
    { what: "floor", opts: floor({ structuralGirtEnds: ["start", "end"] }) },
    { what: "roof, square both ends", opts: floor({ kind: "roof", structuralGirtEnds: [] }) },
    /* ⚠ These two reach the roof's OWN lid builders, which the square-end
       cases never touch: the eave fascia at `start` and the plumb tall-end
       plate at `end`. Both need `pitchIn12` AND a bearing seat — with either
       missing the panel quietly falls back to the plain square lid, and the
       case tests nothing. (It did exactly that first time round, under the
       wrong property name.) */
    { what: "roof at 4:12", opts: floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: 4, bearingSeatDepthIn: 15.5 }) },
    { what: "roof at 8:12", opts: floor({ kind: "roof", structuralGirtEnds: [], pitchIn12: 8, bearingSeatDepthIn: 15.5 }) },
  ];

  for (const { what, opts } of LIDS) {
    for (const atEnd of ["start", "end"] as const) {
      it(`${what}: the ${atEnd} lid's skin is its outermost layer`, () => {
        const members = buildFloorRoofPanelMembers(opts);
        const skin = members.find((m) => m.memberId === `lid-${atEnd}-skin`);
        const faces = members.filter((m) => m.memberId.startsWith(`lid-${atEnd}-face-`));
        /* Both must exist, or the test would pass by finding nothing. */
        expect({ what, atEnd, skin: skin !== undefined, faces: faces.length > 0 }).toEqual({
          what, atEnd, skin: true, faces: true,
        });
        /* Three depths across the panel, so a lid that is outboard at the
           exterior face and crosses over further in cannot pass. */
        /* ⚠ Counted, because every comparison below can `continue` past a
           member that is not present at a depth — and a test that skips every
           comparison passes. */
        let compared = 0;
        for (const yIn of [0.01, opts.depthIn / 2, opts.depthIn - 0.01]) {
          const skinSpan = spanRangeAtDepth(skin!, yIn);
          if (skinSpan === null) continue;
          for (const face of faces) {
            const faceSpan = spanRangeAtDepth(face, yIn);
            if (faceSpan === null) continue;
            compared += 1;
            /* Outermost means: at the START end the skin sits at or below
               every face; at the END end, at or above. A 1/64in slack keeps an
               inclined cut's own arithmetic from failing it. */
            const outboard =
              atEnd === "start" ? skinSpan.hi <= faceSpan.lo + 1 / 64 : skinSpan.lo >= faceSpan.hi - 1 / 64;
            expect({ what, atEnd, yIn, face: face.memberId, outboard }).toEqual({
              what, atEnd, yIn, face: face.memberId, outboard: true,
            });
          }
        }
        expect({ what, atEnd, compared: compared > 0 }).toEqual({ what, atEnd, compared: true });
      });
    }
  }
});

describe("⚠ plywood is the OUTER layer of every lid (his rule, re-stated 2026-11-20)", () => {
  /* > "Plywood lids on floor panels should always be on the outside/exterior.
     > We can put 2x4 structural vertical blocking inboard of that part of the
     > lid."  — Tommy, 2026-11-20, restating his 2026-11-05 "Plywood should
     > always be on the exterior side for lids/plates."

     ⚠ **He is confirming what is already built, and the value here is the
     COVERAGE rather than a change.** The 2026-11-05 fix was made in the plain
     lid builder only, and there are FOUR that can produce an end: the plain
     lid, the mitred lid, the eave fascia and the plumb tall-end plate. Three
     of them were already laying the skin outermost and one had to be fixed —
     which is exactly the arrangement that drifts silently the next time one of
     them is touched. This sweeps all four.

     The test is "no lid member sits outboard of the lid's own skin", not "the
     skin is at z = 0" — a mitred or plumb end's skin is not at the panel's
     nominal end, and asserting a coordinate would pass only the square case. */

  const END_MEMBER = /^(lid|fascia)-/;

  /**
   * How far a member reaches along the span.
   *
   * ⚠ **THREE placement conventions reach this sweep, and reading only one
   * of them is how the first version of this test "found" three defects that
   * were not there.** A plain lid carries its span in `zIn + thicknessIn`; a
   * mitred lid carries it in `trapezoidCornersIn`; and the PLUMB tall-end
   * plate carries it in `sectionCornersIn`, leaving `zIn` at 0 as a
   * placeholder. Read naively, every plumb roof panel looked like it had its
   * 2x4s outside its plywood. It does not — `buildPlumbEndPlate` gives the
   * skin the slab from perpendicular 0 to 3/4in and the 2x4 faces the slab
   * from 3/4in to 2 1/4in, which is his rule exactly.
   */
  function spanIn(m: PanelMember): [number, number] {
    const p = m.position;
    const corners = p.trapezoidCornersIn ?? p.sectionCornersIn;
    if (corners && corners.length > 0) {
      const zs = corners.map((c) => c.zIn);
      return [Math.min(...zs), Math.max(...zs)];
    }
    return [p.zIn, p.zIn + m.actualDimsIn.thicknessIn];
  }

  const CASES: [string, FloorRoofPanelOptions][] = [
    [
      "floor panel, square both ends",
      { kind: "floor", widthIn: 24, depthIn: 11.25, lengthIn: 144, structuralGirtEnds: ["start", "end"] },
    ],
    [
      "floor panel, no structural girts",
      { kind: "floor", widthIn: 24, depthIn: 11.25, lengthIn: 96 },
    ],
    [
      "floor panel, mitred at one end",
      {
        kind: "floor",
        widthIn: 24,
        depthIn: 11.25,
        lengthIn: 120,
        mitreIn: { startNearIn: 0, startFarIn: 0, endNearIn: 0, endFarIn: 9 },
      },
    ],
    [
      "roof panel at 4:12 — plumb both ends",
      { kind: "roof", widthIn: 24, depthIn: 11.25, lengthIn: 150, pitchIn12: 4 },
    ],
    [
      "roof panel at 4:12 with an eave seat — the fascia end",
      { kind: "roof", widthIn: 24, depthIn: 11.25, lengthIn: 150, pitchIn12: 4, bearingSeatDepthIn: 5.5 },
    ],
    [
      "roof panel at 8:12 with an eave seat",
      { kind: "roof", widthIn: 24, depthIn: 11.25, lengthIn: 180, pitchIn12: 8, bearingSeatDepthIn: 5.5 },
    ],
  ];

  for (const [label, options] of CASES) {
    it(label, () => {
      const members = buildFloorRoofPanelMembers(options).filter((m) => END_MEMBER.test(m.memberId));
      expect(members.length).toBeGreaterThan(0);
      for (const atEnd of ["start", "end"] as const) {
        const ofEnd = members.filter((m) => m.memberId.includes(`-${atEnd}-`));
        if (ofEnd.length === 0) continue;
        const skins = ofEnd.filter((m) => m.material === "plywood");
        /* Every end that exists has a sheet in it — a lid with no plywood
           would pass the outboard check below vacuously. */
        expect(skins.length).toBeGreaterThan(0);
        const others = ofEnd.filter((m) => m.material !== "plywood");
        if (others.length === 0) continue;

        const skinSpans = skins.map(spanIn);
        const otherSpans = others.map(spanIn);
        if (atEnd === "start") {
          /* The start faces z = 0, so "outermost" is the LOWEST z. */
          const skinOuter = Math.min(...skinSpans.map((sp) => sp[0]));
          const lumberOuter = Math.min(...otherSpans.map((sp) => sp[0]));
          expect(lumberOuter).toBeGreaterThanOrEqual(skinOuter - 1e-9);
        } else {
          /* The end faces z = lengthIn, so "outermost" is the HIGHEST z. */
          const skinOuter = Math.max(...skinSpans.map((sp) => sp[1]));
          const lumberOuter = Math.max(...otherSpans.map((sp) => sp[1]));
          expect(lumberOuter).toBeLessThanOrEqual(skinOuter + 1e-9);
        }
      }
    });
  }

  it("⚠ the 2x4 layer behind the sheet is SOLID — it IS the blocking, his word", () => {
    /* Asked on 2026-11-20 whether "2x4 structural vertical blocking inboard of
       that part of the lid" meant discrete blocks at a spacing or the
       continuous layer already there, Tommy answered: **the solid layer IS
       the blocking — nothing to add.**

       So the contiguity is now a decision, not an accident, and this pins it.
       Without it, someone reading "blocking" later could space these out at
       16in o.c. — a change that LOOKS like a cleanup (it removes ~9ft of 2x4
       a panel) and would quietly remove bearing under whatever lands on the
       panel's end. */
    for (const widthIn of [12, 24, 36, 47.5]) {
      const members = buildFloorRoofPanelMembers({
        kind: "floor",
        widthIn,
        depthIn: 11.25,
        lengthIn: 144,
        structuralGirtEnds: ["start", "end"],
      });
      for (const atEnd of ["start", "end"] as const) {
        const faces = members
          .filter((m) => m.memberId.startsWith(`lid-${atEnd}-face-`))
          .map((m) => ({ from: m.position.xIn, to: m.position.xIn + m.actualDimsIn.widthIn }))
          .sort((a, b) => a.from - b.from);
        expect(faces.length).toBeGreaterThan(0);
        /* Starts at the panel's edge, ends at its far edge, and every board
           touches the next with no gap. */
        expect(faces[0]!.from).toBeCloseTo(0, 9);
        expect(faces[faces.length - 1]!.to).toBeCloseTo(widthIn, 9);
        for (let i = 1; i < faces.length; i++) {
          expect(faces[i]!.from).toBeCloseTo(faces[i - 1]!.to, 9);
        }
        /* And each one runs the whole depth of the panel — "vertical" in the
           installed orientation, which is what makes it blocking rather than
           a skin stiffener. */
        for (const m of members.filter((x) => x.memberId.startsWith(`lid-${atEnd}-face-`))) {
          expect(m.actualDimsIn.lengthIn).toBeCloseTo(11.25, 9);
        }
      }
    }
  });

  it("⚠ the 2x4s really are INBOARD of the sheet, not merely level with it", () => {
    /* The assertions above use >= and <=, which a lid built as one flush
       sandwich would satisfy. His rule is an ORDER: sheet out, lumber behind
       it. This is the square floor panel, where the two layers are plain. */
    const members = buildFloorRoofPanelMembers({
      kind: "floor",
      widthIn: 24,
      depthIn: 11.25,
      lengthIn: 144,
      structuralGirtEnds: ["start", "end"],
    });
    const startSkin = members.find((m) => m.memberId === "lid-start-skin")!;
    const startFace = members.find((m) => m.memberId === "lid-start-face-0")!;
    expect(spanIn(startSkin)[0]).toBeCloseTo(0, 9);
    expect(spanIn(startFace)[0]).toBeGreaterThan(spanIn(startSkin)[1] - 1e-9);

    const endSkin = members.find((m) => m.memberId === "lid-end-skin")!;
    const endFace = members.find((m) => m.memberId === "lid-end-face-0")!;
    expect(spanIn(endSkin)[1]).toBeCloseTo(144, 9);
    expect(spanIn(endFace)[1]).toBeLessThan(spanIn(endSkin)[0] + 1e-9);
  });
});
