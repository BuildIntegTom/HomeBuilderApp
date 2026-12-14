import { describe, expect, it } from "vitest";
import {
  addCourtyard,
  retile,
  wallGeometryFor,
  buildOctagonFootprint,
  buildRectangleFootprint,
  footprintAreaWithHolesSqFt,
  footprintSpanAndRun,
  insertBumpOut,
  isMiteredShape,
  isOffsetRefusal,
  simpleRoofPlanes,
  type Footprint,
} from "@building-integrity/geometry";
import {
  overlappingMemberPairs,
  roofTopAboveRooflineIn,
} from "@building-integrity/panel-catalog";
import { computeDeckPanelTakeoff, type DeckPanelTakeoffInput } from "./deckPanelTakeoff";

/**
 * ⚠ **THE JUNCTION, not either side of it.**
 *
 * There were two floor-and-roof plans and they disagreed: the 3D view laid
 * the roof on its real planes, inset at the gable walls, spanning the real
 * slope, and gave the floor its girts; the Shop Fabrication pages planned one
 * flat, girtless run off the footprint's own span. Both were tested. Both
 * passed. Neither test could see the other plan.
 *
 * So these tests are about the thing a sheet and a drawing have to AGREE on —
 * that a panel named on a sheet is a panel the building has, at the width,
 * span and member count it is drawn at — rather than about either consumer's
 * own arithmetic.
 */

const IN_PER_FT = 12;
const DEPTH_IN = 15.5;

const input = (over: Partial<DeckPanelTakeoffInput> = {}): DeckPanelTakeoffInput => ({
  footprint: buildRectangleFootprint(40, 20),
  depthIn: DEPTH_IN,
  roofForm: "peaked",
  roofPitchIn12: 4,
  roofEaveHeightFt: 10,
  roofGableEndInsetIn: DEPTH_IN,
  ...over,
});

describe("one takeoff, so a sheet and a drawing describe the same panel", () => {
  it("every placed panel belongs to exactly one group, and that group is its own width and span", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    expect(takeoff.instances.length).toBeGreaterThan(0);

    const grouped = takeoff.groups.flatMap((g) => g.instances.map((i) => i.id));
    expect(grouped.slice().sort()).toEqual(takeoff.instances.map((i) => i.id).sort());
    expect(new Set(grouped).size).toBe(takeoff.instances.length);

    for (const group of takeoff.groups) {
      for (const i of group.instances) {
        expect({ id: i.id, w: i.widthIn, s: i.spanIn, k: i.kind }).toEqual({
          id: i.id,
          w: group.widthIn,
          s: group.spanIn,
          k: group.kind,
        });
      }
    }
  });

  it("⚠ the eave cap lands ON the truss plate — the several-inch gap, closed", () => {
    /* > *"I also see that the gable ends sit directly on the wall panel top
       > plates, while there is a several inch gap under where the roof panels
       > bear."* — Tommy
       The gap was real and it was 15 1/2in wide by `depth x pitch/12` tall
       (5 1/6in at 4:12), running the whole length of every eave. A roof panel
       is cut back to a LEVEL seat so it can bear on a level plate, and the L
       that fills the space under that seat was built at {0,0,0} and never
       placed — so the view drew the panel floating and left the cap out.

       This walks the cap's corners all the way out into the world, through
       the very anchor and tilt `Building3DView` uses, and checks the bottom
       of it sits on the plate: the eave height the takeoff was handed. */
    const eaveHeightFt = 10 + 2.25 / IN_PER_FT; // wall top + the truss plate's own 2 1/4in
    const takeoff = computeDeckPanelTakeoff(input({ roofEaveHeightFt: eaveHeightFt }));
    const roof = takeoff.instances.filter((i) => i.kind === "roof");
    expect(roof.length).toBeGreaterThan(0);

    const byKey = new Map(takeoff.groups.map((g) => [g.key, g]));
    let checked = 0;
    for (const instance of roof) {
      const group = byKey.get(instance.groupKey)!;
      expect(group.capMembers.length).toBeGreaterThan(0);
      const tilt = instance.world.tiltRad;
      /* The view tips the panel by (90deg - pitch) about X, so a member's
         (depth, span) lands in the world as (out from the eave, up). */
      const anchorYIn = instance.world.anchorYFt * IN_PER_FT;
      const plateTopIn = eaveHeightFt * IN_PER_FT;
      for (const m of group.capMembers) {
        for (const c of m.position.sectionCornersIn!) {
          const vIn = anchorYIn - (c.yIn * Math.cos(tilt) - c.zIn * Math.sin(tilt));
          /* Never below the plate, and never more than the void is tall. */
          expect({ id: m.memberId, onPlate: vIn >= plateTopIn - 1e-6 }).toEqual({ id: m.memberId, onPlate: true });
        }
        checked++;
      }
      /* And the cap really does reach DOWN to the plate rather than hovering:
         its lowest corner is the plate's own top. */
      const lowest = Math.min(
        ...group.capMembers.flatMap((m) =>
          m.position.sectionCornersIn!.map((c) => anchorYIn - (c.yIn * Math.cos(tilt) - c.zIn * Math.sin(tilt))),
        ),
      );
      expect(lowest).toBeCloseTo(plateTopIn, 6);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("⚠ every group's members were built from the options the group reports", () => {
    /* The defect this replaces was a group whose options said one thing and
       whose members were built from another. A group that carries both can be
       checked against itself. */
    const takeoff = computeDeckPanelTakeoff(input());
    for (const group of takeoff.groups) {
      expect({ key: group.key, w: group.options.widthIn, l: group.options.lengthIn, d: group.options.depthIn }).toEqual({
        key: group.key,
        w: group.widthIn,
        l: group.spanIn,
        d: DEPTH_IN,
      });
      expect(group.members.length).toBeGreaterThan(0);
      for (const m of group.members) {
        expect({ key: group.key, id: m.memberId, neg: Object.values(m.actualDimsIn).some((v) => v < 0) }).toEqual({
          key: group.key,
          id: m.memberId,
          neg: false,
        });
      }
    }
  });

  it("⚠ a unique panel is a unique sheet: 59 panels on this building, 6 parts", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    expect(takeoff.instances.filter((i) => i.kind === "floor")).toHaveLength(21);
    /* Both roof planes are the same length, so their 19 panels are 19 of the
       same parts — and because the two planes produce identical options they
       collapse into the SAME groups rather than two parallel sets. */
    /* ⚠ **20 PER PLANE UNTIL 2026-12-02, AND THE ONE IT LOST WAS AN EDGE
       PANEL THAT SAT UNDER NOTHING.** His one-grid rule: a roof run already
       begins one wall thickness inside the building (the gable inset), and
       it was then laying its OWN 15.5in edge panel from there — so every
       roof seam stood a wall thickness away from the floor seam beneath it.
       `runStartInsetIn` drops the panel with nothing to sit under, and the
       run's field lands on the floor's own seams instead. Fewer, wider
       panels; identical coverage, weight and price, because an edge panel's
       area does not vanish, it joins the field. */
    expect(takeoff.instances.filter((i) => i.kind === "roof")).toHaveLength(38);
    expect(takeoff.groups.filter((g) => g.kind === "roof").every((g) => g.instances.length % 2 === 0)).toBe(true);

    /* ⚠ **"A HANDFUL OF PARTS" IS OVER, AND THE ROOF BRACING IS WHY — this
       assertion was `< 10` and the building now makes 24.**

       The 21 floor panels are still 4 parts. The 40 roof panels are 20, one
       per position along a plane, because each carries a different slice of
       one figure laid across the whole plane: a leg of the X climbs
       continuously from eave corner to ridge corner, so the board in the
       third panel is at a different height from the board in the fourth.

       ⚠ **AND THE ZIGZAG GAVE IT BACK: 24 parts to 7, the roof's 20 to 3.**
       The figure is per PANEL now, laid in the panel's own clear width
       between its own joists, so two panels of the same width carry boards
       identical to the thousandth of an inch wherever they sit along the
       plane. What used to be 20 shop sheets for a roof is 3 — one per
       distinct width. The lever really was the figure rather than the module,
       which is the opposite of what this comment used to say. */
    expect(takeoff.groups.filter((g) => g.kind === "floor")).toHaveLength(4);
    /* ⚠ 3 until 2026-12-02. The roof's distinct widths were 15.5 / 24 / the
       closer; the 15.5in edge part is gone with the edge panel. The FLOOR
       still has its four, because a floor run starts at the building's own
       face and its 15.5in edge panels are what the walls stand on. */
    expect(takeoff.groups.filter((g) => g.kind === "roof")).toHaveLength(2);
    expect(takeoff.groups).toHaveLength(6);
  });

  /* ⚠ **THE BRACING REACHES THE PANELS, which is the whole point of the
     wiring and the one thing no package test could check.** */
  it("⚠ hands every roof panel a whole zigzag, and no floor panel any", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    /* ⚠ **NOT FOUR ANY MORE, and the number is no longer the point.** His
       carrot pattern happened to put four pieces in every panel; a zigzag
       puts an ODD count in every bay and as many bays as the span needs, so
       a 15.5in edge panel takes 10 here and a 24in field panel 6. What has
       to hold is that every roof panel has a chain and no floor panel has
       anything.

       ⚠ **Two entries, not three, since 2026-12-02** — the roof lost its
       15.5in edge part (and with it the 10-piece chain) when the run stopped
       laying an edge panel it had nothing to sit under. See the one-grid
       note on the test above. */
    for (const group of takeoff.groups) {
      const braces = group.braceMembers.length;
      expect({ kind: group.kind, braced: braces > 0 }).toEqual({
        kind: group.kind,
        braced: group.kind === "roof",
      });
    }
    expect(
      takeoff.groups.filter((g) => g.kind === "roof").map((g) => g.braceMembers.length),
    ).toEqual([6, 6]);
    /* Every board lies flat in the panel's outermost 1 1/2in — its exterior
       face, which on a roof panel is the top — so the sheathing lies flat
       over both the brace and the joists.

       ⚠ **`yIn` IS 0.75, NOT `depthIn - 0.75`.** This pinned the far face
       until 2026-11-22, which is the very defect Tommy saw in the 3D view:
       *"diagonal roof bracing is appearing on the bottom/underside of the
       roof panels instead of the exterior/top"*. The comment directly above
       was already right — only the number was wrong — so nothing here read
       as suspicious. */
    for (const group of takeoff.groups.filter((g) => g.kind === "roof")) {
      for (const member of group.braceMembers) {
        expect(member.orientation).toBe("diagonal");
        expect(member.position.rotationDeg).toBe(90);
        expect(member.nominalSize).toBe("2x4");
        expect(member.position.yIn).toBeCloseTo(0.75, 9);
      }
    }
  });

  /**
   * ⚠⚠ **ONE GRID — his rule of 2026-12-02, asserted on the two runs that
   * have to agree.**
   *
   * > *"I want the center line between joists/seam of panels of the floor to
   * > be vertically lined up with the studs/seam of wall panels to be lined
   * > up with the Gable end panels seam, And for those to be lined up with
   * > the [seam] between two joists/ roof panels."*
   *
   * The floor and the roof are the two the app plans itself, so they are the
   * two it can be held to. Measured before the fix on the Tiny House: the
   * roof shared exactly TWO stations with the floor and both were corners,
   * because the roof run begins one wall thickness inside the building and
   * was then laying its own 15.5in edge panel from there.
   *
   * ⚠ Asserted as a SUBSET in building space, not as a list of numbers. The
   * roof has fewer seams than the floor (it is shorter by a wall at each
   * end), and the floor's in-between seams are the ones that land on a wall
   * panel's middle — so "every roof seam is a floor seam" is the real rule
   * and a literal list would only pin this one fixture.
   *
   * ⚠⚠ **THIS TEST MEASURED RUN COORDINATES AND CLAIMED BUILDING SPACE,
   * AND IT PASSED ON A BUILDING THAT WAS OFF-GRID — corrected 2026-12-03.**
   * It walked each run's widths forward from `DEPTH_IN`, which assumes every
   * run goes the same way the floor does. **A roof plane's run direction
   * comes from that plane's own winding**, so a gable roof has one plane
   * running each way, and the backward one's seams were `runLength mod field`
   * off the floor's while this assertion read them as exact. It is the family
   * `AGENTS.md` records twice over: a comment (here, a title) that states the
   * intent while the line below it measures something else. It now reads each
   * panel's `world` anchor, which is where the part actually is.
   */
  it("⚠⚠ every ROOF seam lands on a FLOOR seam, in building space", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    /** A panel's two edges along the run, in BUILDING inches on the run's own
     *  axis — read off the placement, not off the plan. */
    const seamsIn = (runIndex: number) => {
      const out: number[] = [];
      for (const i of takeoff.instances.filter((x) => x.runIndex === runIndex)) {
        const alongX = Math.abs(Math.cos(i.world.rotationRad)) >= Math.abs(Math.sin(i.world.rotationRad));
        const at0 = (alongX ? i.world.anchorX : i.world.anchorZ) * IN_PER_FT;
        const sign = (alongX ? Math.cos(i.world.rotationRad) : Math.sin(i.world.rotationRad)) >= 0 ? 1 : -1;
        out.push(+at0.toFixed(6), +(at0 + sign * i.widthIn).toFixed(6));
      }
      return out;
    };
    const floorRun = takeoff.runs.find((r) => r.kind === "floor");
    expect(floorRun).toBeDefined();
    const floorSeams = new Set(seamsIn(floorRun!.index));
    expect(floorSeams.size).toBeGreaterThan(4);

    const roofRuns = takeoff.runs.filter((r) => r.kind === "roof");
    expect(roofRuns.length).toBeGreaterThan(0);
    for (const run of roofRuns) {
      const roof = seamsIn(run.index);
      expect(roof.length, `roof run ${run.index} has seams`).toBeGreaterThan(0);
      const offGrid = [...new Set(roof.filter((s) => !floorSeams.has(s)))];
      expect(offGrid, `roof run ${run.index}: seams that are not floor seams`).toEqual([]);
    }
  });

  /**
   * ⚠⚠ **AND THE LEFTOVER IS AT THE SAME END OF THE BUILDING ON BOTH
   * DECKS, which is the clause that was missing.**
   *
   * `gridOriginEndFor` states the rule in two parts — same start, same
   * leftover end — and `runStartInsetIn` only answered the first. Asserted
   * on the odd panel's own position rather than on its index in the plan,
   * because its index is exactly what moved.
   */
  it("⚠ both decks put their odd panel at the same end of the building", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    /** The midpoint, in building inches along the run axis, of the one panel
     *  that is neither a field panel nor an edge panel. */
    const oddMidpointIn = (runIndex: number): number | null => {
      for (const i of takeoff.instances.filter((x) => x.runIndex === runIndex)) {
        if (i.role !== "remainder") continue;
        const alongX = Math.abs(Math.cos(i.world.rotationRad)) >= Math.abs(Math.sin(i.world.rotationRad));
        const at0 = (alongX ? i.world.anchorX : i.world.anchorZ) * IN_PER_FT;
        const sign = (alongX ? Math.cos(i.world.rotationRad) : Math.sin(i.world.rotationRad)) >= 0 ? 1 : -1;
        return at0 + (sign * i.widthIn) / 2;
      }
      return null;
    };
    const floorRun = takeoff.runs.find((r) => r.kind === "floor")!;
    const floorOdd = oddMidpointIn(floorRun.index);
    /* Non-vacuity: a run that divides evenly has no odd panel and this test
       would assert nothing at all. */
    expect(floorOdd, "the fixture's floor run has no leftover panel").not.toBeNull();

    for (const run of takeoff.runs.filter((r) => r.kind === "roof")) {
      const roofOdd = oddMidpointIn(run.index);
      if (roofOdd === null) continue;
      /* Same HALF of the building, which is all "the same end" can mean when
         the two runs are different lengths. */
      const mid = takeoff.runs.find((r) => r.kind === "floor")!.runIn / 2;
      expect(roofOdd > mid, `roof run ${run.index} leftover at ${roofOdd.toFixed(1)}in`).toEqual(floorOdd! > mid);
    }
  });

  /* ⚠ **AND THE GIRTS DODGE THEM, through the takeoff rather than only in
     the planner.** A mutation run found this gap by deleting the one line in
     `deckPanelTakeoff` that hands a panel its brace bands: every test still
     passed, because the end-to-end brace test builds its own options and the
     catalog's tests call the planner directly. The whole feature could have
     been unwired and the suite would have stayed green. */
  it("⚠ wires the GIRT STATIONS into the panel the takeoff BUILDS", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    const roof = takeoff.groups.filter((g) => g.kind === "roof");
    expect(roof.length).toBeGreaterThan(0);

    /* ⚠ **THE SEAM MOVED, AND THE REASON THIS TEST EXISTS DID NOT.** It used
       to assert `avoidGirtZBandsIn`, because the girts dodged the bracing.
       The zigzag places the girts instead, so what has to reach `options` is
       `girtStationsIn` — and `options` is what builds `members`, so a panel
       whose stations never arrived would draw its girts on the plain stride
       and put one through a diagonal. The mutation run that created this test
       deleted the one wiring line and left every other test green; the same
       deletion has to fail here. */
    const byRun = new Map(takeoff.roofBracing.map((r) => [r.runIndex, r]));
    for (const group of roof) {
      const report = byRun.get(group.runIndex);
      const planned = report?.perPanel.find((p) => p.members.length === group.braceMembers.length);
      expect(group.options.girtStationsIn, group.key).toBeDefined();
      expect(planned, group.key).toBeDefined();
      expect([...group.options.girtStationsIn!], group.key).toEqual(planned!.girtStationsIn);
    }

    /* ⚠ And the CONSEQUENCE in the members, which is the half that cannot be
       faked: no anti-twist girt shares volume with a brace board on any roof
       panel. That is what the stations are FOR. The dodge reports nothing
       moved and nothing is stuck, because there was never anything in the
       way. */
    for (const group of roof) {
      const all = [...group.members, ...group.braceMembers];
      const girtBrace = overlappingMemberPairs(all).filter(
        (pair) => /anti-twist/.test(pair) && /roof-brace/.test(pair),
      );
      expect(girtBrace, group.key).toEqual([]);
      expect(group.girtDodge.shiftedCount, group.key).toBe(0);
      expect(group.girtDodge.crossesBraceCount, group.key).toBe(0);
      expect(group.girtDodge.antiTwistCount, group.key).toBeGreaterThan(0);
    }

    /* ⚠ **THE DODGE IS OFF, NOT BROKEN.** A roof panel placing its girts from
       the zigzag has no bands to avoid, so `avoidGirtZBandsIn` is absent — a
       different thing from being present and empty, and the distinction is
       what keeps `planFloorRoofGirtStationsIn` out of the path entirely. */
    for (const group of roof) {
      expect(group.options.avoidGirtZBandsIn, group.key).toBeUndefined();
    }

    /* No floor panel has either, and its girts still come from the stride. */
    for (const group of takeoff.groups.filter((g) => g.kind === "floor")) {
      expect(group.options.avoidGirtZBandsIn, group.key).toBeUndefined();
      expect(group.options.girtStationsIn, group.key).toBeUndefined();
    }
  });

  /* ⚠ **AN UNBRACED PANEL'S KEY IS WHAT IT ALWAYS WAS.** The signature is
     APPENDED and only when there is bracing, so every floor panel on every
     building — and every panel of a mitred roof — keeps the key it had before
     the bracing existed. A key is a React key and half of a `shop-fab-` DOM
     id, and churning either for a panel that did not change is churn for
     nothing. */
  it("⚠ leaves an unbraced panel's group key untouched", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    for (const group of takeoff.groups.filter((g) => g.kind === "floor")) {
      expect(group.key).not.toContain("nobrace");
      expect(group.key).not.toContain("zigzag");
      expect(group.key.endsWith("square")).toBe(true);
    }
    /* And a braced one really does carry it, or the key would be a lie. */
    for (const group of takeoff.groups.filter((g) => g.kind === "roof")) {
      expect(group.key).toContain("zigzag");
    }
  });

  it("⚠ reports one bracing entry per roof run, braced or refused", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    const roofRuns = takeoff.runs.filter((r) => r.kind === "roof");
    expect(takeoff.roofBracing).toHaveLength(roofRuns.length);
    for (const report of takeoff.roofBracing) {
      expect(report.refusal).toBeNull();
      expect(report.snapped).toBe(true);
      /* ⚠ Was `panelCount * 4`, his carrot pattern's own property. A zigzag's
         count follows the panel's width and span, so the report's own sum is
         what it has to agree with. */
      expect(report.boardCount).toBe(report.perPanel.reduce((n, pp) => n + pp.members.length, 0));
      expect(report.boardCount).toBeGreaterThan(report.panelCount);
      /* His band, and the sentence that says what snapping spent. Never a
         verdict: a sentence an engineer reads must not say pass or fail. */
      expect(report.minMemberAngleDeg).toBeGreaterThan(0);
      expect(report.maxMemberAngleDeg).toBeGreaterThanOrEqual(report.minMemberAngleDeg);
      expect(report.why.length).toBeGreaterThan(40);
      expect(report.why).not.toMatch(/(pass|fail)/i);
    }
  });

  it("⚠ every panel name is unique, across both roof planes", () => {
    /* Each plane's own run restarts at R1, so without the facing suffix a
       shop sheet would list two different panels under one name. */
    const takeoff = computeDeckPanelTakeoff(input());
    const names = takeoff.instances.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    // Both planes have a first panel, and they are told apart by their facing.
    expect(names.filter((n) => n.startsWith("R1 ")).sort()).toEqual(["R1 (N)", "R1 (S)"]);
  });
});

describe("the roof the takeoff plans is the roof the building has", () => {
  it("⚠ a roof panel spans the real SLOPE, not the ground it covers", () => {
    /* The second plan used the footprint's own span. On a 20ft building at
       4:12 that is 2 wrong in every 100 — on every roof panel, on every
       sheet, in every price. */
    const takeoff = computeDeckPanelTakeoff(input());
    const roof = simpleRoofPlanes(buildRectangleFootprint(40, 20), {
      form: "peaked",
      pitchIn12: 4,
      eaveHeightFt: 10,
    });
    const slopeIn = roof.planes[0]!.slopeFt * IN_PER_FT;
    expect(slopeIn).toBeGreaterThan(10 * IN_PER_FT);
    for (const i of takeoff.instances.filter((i) => i.kind === "roof")) {
      expect({ id: i.id, span: i.spanIn }).toEqual({ id: i.id, span: slopeIn });
    }
  });

  it("⚠ the roof row starts one gable wall in and ends one short, and never overruns the eave", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    for (const run of takeoff.runs.filter((r) => r.kind === "roof")) {
      const panels = takeoff.instances.filter((i) => i.runIndex === run.index);
      expect(panels[0]!.atIn).toBe(0);
      const covered = panels.reduce((a, i) => a + i.widthIn, 0);
      // His standing rule: the parts sum to the whole, exactly.
      expect({ run: run.index, covered }).toEqual({ run: run.index, covered: run.runIn });
      // And the whole is the eave less a gable wall at each end.
      expect({ run: run.index, runIn: run.runIn }).toEqual({ run: run.index, runIn: 40 * IN_PER_FT - 2 * DEPTH_IN });
    }
  });

  it("a roof panel's anchor clears the roof plane by the panel's own plumb thickness", () => {
    /* The same number the gable's lift reads — see `gableTileRoofTopLiftIn`.
       If these two ever stop agreeing, the gable row and the roof it meets
       part company at the junction, which is the bug that cost four passes
       on 2026-10-31. */
    const takeoff = computeDeckPanelTakeoff(input());
    const roof = simpleRoofPlanes(buildRectangleFootprint(40, 20), {
      form: "peaked",
      pitchIn12: 4,
      eaveHeightFt: 10,
    });
    const liftFt = roofTopAboveRooflineIn(DEPTH_IN, 4) / IN_PER_FT;
    for (const i of takeoff.instances.filter((i) => i.kind === "roof")) {
      const plane = roof.planes[i.planeIndex!]!;
      expect(i.world.anchorYFt).toBeCloseTo(plane.lowHeightFt + liftFt, 9);
    }
  });

  it("⚠ no pitch, no roof panels — and that is not an error", () => {
    const takeoff = computeDeckPanelTakeoff(input({ roofPitchIn12: undefined }));
    expect(takeoff.instances.filter((i) => i.kind === "roof")).toEqual([]);
    expect(takeoff.roofRefusal).toBeNull();
    // The floor is unaffected: it does not need a roof to exist.
    expect(takeoff.instances.filter((i) => i.kind === "floor")).toHaveLength(21);
  });

  it("⚠ a building narrower than its own two gable walls says so, in words", () => {
    const takeoff = computeDeckPanelTakeoff(input({ roofGableEndInsetIn: 400 }));
    expect(takeoff.roofRefusal).toContain("gable walls");
    expect(takeoff.instances.filter((i) => i.kind === "roof")).toEqual([]);
  });
});

describe("the floor the takeoff plans is the floor the building has", () => {
  it("⚠ a floor panel carries a girt at each span end; a roof panel carries none", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    for (const group of takeoff.groups) {
      const girts = group.members.filter((m) => m.memberId.startsWith("structural-girt-"));
      if (group.kind === "roof") expect({ key: group.key, girts: girts.length }).toEqual({ key: group.key, girts: 0 });
      else expect(girts.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("⚠ the floor panels under a ridge column carry the column's extra girts, and get their own sheet", () => {
    /* *"one under each side of the panel resting above it."* The old shop
       sheet knew nothing about these, so a builder cutting from it built a
       floor panel that could not carry the column landing on it. */
    const takeoff = computeDeckPanelTakeoff(input());
    const withExtra = takeoff.groups.filter(
      (g) => g.kind === "floor" && (g.options.extraStructuralGirtsAtIn ?? []).length > 0,
    );
    expect(withExtra.length).toBeGreaterThan(0);
    for (const group of withExtra) {
      const girts = new Set(group.members.filter((m) => m.memberId.startsWith("structural-girt-")).map((m) => m.memberId));
      // Two ends plus at least one column girt, all of them distinct parts.
      expect(girts.size).toBeGreaterThan(2);
    }
    // And a panel with a column on it is NOT grouped with a plain neighbour.
    const plain = takeoff.groups.filter((g) => g.kind === "floor" && (g.options.extraStructuralGirtsAtIn ?? []).length === 0);
    expect(plain.length).toBeGreaterThan(0);
    for (const a of withExtra) for (const b of plain) expect(a.key).not.toBe(b.key);
  });

  it("⚠ a shed has no ridge, so no floor panel carries a column girt", () => {
    const takeoff = computeDeckPanelTakeoff(input({ roofForm: "shed" }));
    expect(takeoff.instances.filter((i) => i.kind === "roof").length).toBeGreaterThan(0);
    for (const group of takeoff.groups.filter((g) => g.kind === "floor")) {
      expect({ key: group.key, extra: (group.options.extraStructuralGirtsAtIn ?? []).length }).toEqual({
        key: group.key,
        extra: 0,
      });
    }
  });

  it("the floor fills the footprint exactly, and the coverage is what a $/sqft rate would charge for", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    const covered = takeoff.instances
      .filter((i) => i.kind === "floor")
      .reduce((a, i) => a + (i.widthIn / IN_PER_FT) * (i.spanIn / IN_PER_FT), 0);
    expect(covered).toBeCloseTo(40 * 20, 9);
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(40 * 20, 9);
    /* ⚠ The roof's coverage is its SLOPED area, which is what is bought and
       hung — bigger than the ground it shades. */
    expect(takeoff.coverageSqFt.roof).toBeGreaterThan(40 * 20 * 0.9);
  });

  it("no footprint, no panels, and nothing pretends otherwise", () => {
    const takeoff = computeDeckPanelTakeoff(input({ footprint: null }));
    expect(takeoff.instances).toEqual([]);
    expect(takeoff.groups).toEqual([]);
    expect(takeoff.runs).toEqual([]);
    expect(takeoff.coverageSqFt).toEqual({ floor: 0, roof: 0 });
  });
});

describe("⚠ the eave cap is on the sheet and not in the model, deliberately", () => {
  it("a pitched roof panel carries cap members, apart from its own", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    const roofGroups = takeoff.groups.filter((g) => g.kind === "roof");
    expect(roofGroups.length).toBeGreaterThan(0);
    for (const group of roofGroups) {
      expect(group.capMembers.length).toBeGreaterThan(0);
      // Kept OUT of `members`, which is what the 3D view draws.
      expect(group.members.some((m) => m.memberId.startsWith("cap-"))).toBe(false);
      /* And this is WHY: every cap piece is still at the panel's end, so
         drawing them would stack three members in one place. When the L
         becomes real geometry this assertion is the one to delete. */
      const zs = new Set(group.capMembers.map((m) => m.position.zIn));
      expect(zs).toEqual(new Set([0]));
    }
  });

  it("a floor panel has no cap at all", () => {
    const takeoff = computeDeckPanelTakeoff(input());
    for (const group of takeoff.groups.filter((g) => g.kind === "floor")) {
      expect({ key: group.key, caps: group.capMembers.length }).toEqual({ key: group.key, caps: 0 });
    }
  });
});

describe("⚠ the floor deck is cut to the building it sits on", () => {
  /**
   * > *"can we have the roof be basically cut to fit the raised octagon gable
   * > perimeter?"* — Tommy, 2026-11-15, choosing **mitred ends** over a
   * > stepped edge or keeping the overhang as an eave, and asking for the
   * > floor to get the same treatment.
   *
   * Measured on the live code before any of it was written: on an octagon the
   * deck was laid across the bounding SQUARE, so it claimed **20.7%** more
   * than the building — 256.0 sq ft against 212.05 on the 16ft tile, and
   * 1024.0 against 848.22 on the 32ft.
   */
  const octagonInput = (ft: number): DeckPanelTakeoffInput => ({
    footprint: buildOctagonFootprint(ft, ft),
    depthIn: 15.5,
    roofForm: "shed",
    roofPitchIn12: 4,
    roofEaveHeightFt: 10,
    roofGableEndInsetIn: 0,
  });

  /** ⚠ **The same octagon with its roof CUT to the footprint**, which is
   *  what the app does and what `octagonInput` above leaves off. That one
   *  missing flag is why no test here reached the crash recorded below: with
   *  it off, a roof panel keeps its bounding box and no member is oblique, so
   *  no pair ever takes the 3D overlap path. */
  const cutOctagonInput = (ft: number): DeckPanelTakeoffInput => ({
    ...octagonInput(ft),
    roofCutToFootprint: true,
  });

  it("⚠ a BOX is untouched, down to its panel widths", () => {
    /* THE safety property: every rectangle building in the app goes through
       this code, and the cut must be invisible to it. 15.5in edge panels,
       24in field panels and a 17in redistributed tail — his own module and
       his own tail rule, unchanged. */
    const takeoff = computeDeckPanelTakeoff(input());
    const floor = takeoff.instances.filter((i) => i.kind === "floor");
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(40 * 20, 6);
    /* His own module and his own tail rule: 15.5in edge panels, 24in field
       panels, and a 17in redistributed tail. Unchanged by the cut. */
    expect([...new Set(floor.map((i) => Number(i.widthIn.toFixed(4))))]).toEqual([15.5, 24, 17]);
    expect(floor).toHaveLength(21);
    for (const g of takeoff.groups.filter((g) => g.kind === "floor")) {
      expect(g.options.mitreIn, "a box has no mitred panel").toBeUndefined();
    }
  });

  it("⚠ THE OVERLAP AUDIT RUNS ON AN OCTAGON AT ALL — it used to throw, 2026-11-24", () => {
    /* ⚠ **This is the test that was missing, and the app crashed for want of
       it.** Tommy: *"octagons are unable to work on the browser."* Drawing
       either Octagon tile took the whole page down with
       **`Cannot read properties of undefined (reading '0')`** out of
       `normalsOf`, inside `page.tsx`'s own `deckMemberOverlapReviewEntries`.

       `convexSolidsOverlap` walked `BOX_FACES` for both solids — a silent
       assumption that a member is eight corners in box topology. A roof
       panel's tall end carries a bearing wedge whose section ring is a
       TRIANGLE (6 corners), so `corners[7]` was `undefined`.

       ⚠ **Why nothing caught it, and it needed BOTH halves.** A rectangle
       building has the 6-corner wedge but no mitre, so no member is oblique
       and no pair ever reaches the 3D path. An octagon is mitred, which makes
       members oblique, which is what routes them there. Every roof case in
       `memberOverlap.test.ts` was square in plan; every mitre fixture was a
       FLOOR panel, which has no wedge. The crash lived exactly in the gap
       between two well-tested things.

       So this asserts the only thing that actually matters: the audit
       COMPLETES on the real building the Home tile draws. What it finds is
       pinned below it. */
    for (const ft of [16, 32]) {
      for (const roofForm of ["shed", "peaked"] as const) {
        const roof = computeDeckPanelTakeoff({ ...cutOctagonInput(ft), roofForm }).groups.filter(
          (g) => g.kind === "roof",
        );
        expect(roof.length, `${ft}ft ${roofForm} octagon has roof groups`).toBeGreaterThan(0);
        for (const group of roof) {
          expect(
            () => overlappingMemberPairs([...group.members, ...group.braceMembers]),
            `${roofForm} ${group.key}`,
          ).not.toThrow();
        }
      }

      /* ⚠⚠ **THE CRASH SHAPE IS A PEAKED ROOF'S NOW, and that is the whole
         point of this paragraph.** It used to be asserted on the SHED fixture
         above — which is exactly the case that stopped carrying a wedge on
         2026-12-07, when a shed's tall end was found to bear on an inclined
         plate (see `tallEndBearing`). Re-pinned rather than relaxed: a peaked
         octagon's panels are still mitred AND still wedge at the ridge, which
         bears level, so the 6-corner-section topology that took the page down
         on 2026-11-24 is still exercised on a real building.

         ⚠ Both halves on the SAME group, not merely present somewhere in the
         building — a mitred panel over here and a wedge over there is the
         arrangement that passed for months. */
      const peaked = computeDeckPanelTakeoff({
        ...cutOctagonInput(ft),
        roofForm: "peaked",
      }).groups.filter((g) => g.kind === "roof");
      const crashShaped = peaked.filter(
        (g) =>
          g.options.mitreIn !== undefined &&
          [...g.members, ...g.braceMembers].some((m) => /wedge-end-cheek/.test(m.memberId)),
      );
      expect(
        crashShaped.length,
        `${ft}ft peaked: a mitred roof panel that also carries a wedge`,
      ).toBeGreaterThan(0);
    }
  });

  it("⚠⚠ a SHED's tall end bears on an INCLINED plate, so it gets NO wedge (2026-12-07)", () => {
    /* > *"an inclined top plate sloped to receive the roof panels"* — the
       cross-tilted row on a shed's tall wall. `crossTiltRowHeightsIn` falls
       its top inward by `depth x pitch/12` from the same plane and the same
       pitch, and its own doc says *"its top IS the roof's underside"*. So
       bearing is flush across the full wall depth and a wedge replaces that
       flush face with a level one — standing the panel OFF its own bearing.

       ⚠ **It was wrong for as long as a shed deck roof has existed**, filed
       as its own task on 2026-12-01 from the ring roof's note, and the ring
       got it right by never asking for a seat.

       ⚠⚠ **AND THE CLASH IS EXACT, NOT APPROXIMATE — which is the real
       argument.** The wedge is the triangle between the sloped underside and
       a level plane: it drops `seat x tan` at the exterior face. The plate
       falls `depth x tan`. `bearingSeatDepthIn` IS the wall depth, so those
       are the same number — 5.167in at 4:12, 15.500in at 12:12. The wedge
       occupies precisely the volume the plate occupies, which is what makes
       it exactly right at a ridge and wholly wrong here.

       ⚠ I first wrote this up as "the wedge is not even the plate's
       complement", off a probe that compared `seat x sin` (a DEPTH offset)
       against `depth x tan` (a HEIGHT). Two different quantities in one
       table. Recorded because the corrected reading is the stronger one and
       because this file's own rule is that a wrong comment becomes the
       spec. */
    const wedged = (g: { members: { memberId: string }[]; braceMembers: { memberId: string }[] }) =>
      [...g.members, ...g.braceMembers].some((m) => /wedge-end-cheek/.test(m.memberId));

    for (const ft of [16, 32]) {
      const shed = computeDeckPanelTakeoff({ ...cutOctagonInput(ft), roofForm: "shed" }).groups.filter(
        (g) => g.kind === "roof",
      );
      expect(shed.length, `${ft}ft shed has roof groups`).toBeGreaterThan(0);
      expect(
        shed.filter(wedged).map((g) => g.key),
        `${ft}ft shed: NO roof group carries a tall-end wedge`,
      ).toEqual([]);
      for (const g of shed) expect(g.options.tallEndBearing).toBe("sloped");
    }

    /* ⚠ And the peaked roof is UNTOUCHED — its tall end is the ridge, which
       bears level and genuinely needs the wedge. Asserted so this change
       cannot be read as "drop the wedge". */
    const peaked = computeDeckPanelTakeoff({
      ...cutOctagonInput(16),
      roofForm: "peaked",
    }).groups.filter((g) => g.kind === "roof");
    expect(peaked.some(wedged)).toBe(true);
    for (const g of peaked) expect(g.options.tallEndBearing).toBe("level");

    /* ⚠ A box shed too, so this is not an octagon-only claim. */
    const boxShed = computeDeckPanelTakeoff(input({ roofForm: "shed" })).groups.filter(
      (g) => g.kind === "roof",
    );
    expect(boxShed.length).toBeGreaterThan(0);
    expect(boxShed.filter(wedged).map((g) => g.key)).toEqual([]);
  });

  it("⚠ dropping the wedge is REAL material, not a flag flip", () => {
    /* The wedge is members and plumb height, so removing it has to show up in
       both. Measured rather than asserted as a count: the shed's groups carry
       strictly fewer members than the same panels would with a level bearing,
       and the difference is exactly the wedge's own pieces. */
    const shed = computeDeckPanelTakeoff({ ...cutOctagonInput(16), roofForm: "shed" }).groups.filter(
      (g) => g.kind === "roof",
    );
    const wedgePieces = shed.flatMap((g) =>
      [...g.members, ...g.braceMembers].filter((m) => /wedge/.test(m.memberId)),
    );
    expect(wedgePieces).toEqual([]);
    /* ⚠ The EAVE's bird's mouth survives, which is the whole reason this
       needed a second field instead of zeroing `bearingSeatDepthIn`. */
    expect(shed.every((g) => g.options.bearingSeatDepthIn === DEPTH_IN)).toBe(true);
    expect(
      shed.some((g) => [...g.members].some((m) => /lid-start/.test(m.memberId))),
      "the eave lid is still built",
    ).toBe(true);
  });

  it("⚠ AND NOTHING IS IN THE SAME VOLUME — the mitred roof panel is clean, 2026-11-25", () => {
    /* Pinned separately from the crash above, because they are two different
       claims — that the audit runs, and what it says once it does.

       ⚠ **WHAT IT SAID WHEN IT FIRST RAN: 21 pairs on one panel.** Written
       here because the number is the evidence, and because it was reported as
       *"2 deck panel types with two members in the same volume"* on BOTH
       Octagon tiles for a day — the eave lid skin inside both left joists,
       the tall-end lid inside three of its own face boards, an anti-twist web
       inside its own two flanges. It was always true; `convexSolidsOverlap`
       threw before it could say so, so the building with the most to report
       was the one that could not speak.

       ⚠ **Three defects behind it, all in `roofPlanMitre.ts`** (2026-11-25):

       1. **The cut was not plumb.** It bounded Z, which on a TILTED panel is
          a cut square to the roof surface. The plumb plane is
          `zIn + yIn * pitch/12` — 5.17in of span across 15 1/2in at 4:12,
          zero at the top face where every drawn number is measured.
       2. **A cut shortens a board across the WIDTH too.** A board the plane
          had gone clean past at one of its X faces kept its full width, as a
          wedge sweeping the panel: the eave lid skin claimed all 20.375in
          where 0.755in of it survives.
       3. **A clamp is not a clip.** Moving corners onto the cut line is the
          true cut only where the crossing edge runs at constant depth, which
          a plain box ring breaks — an anti-twist web kept its whole 15 1/2in
          depth where the cut leaves 0.72in.

       ⚠ So this now asserts ZERO, which is the standing no-overlapping-members
       rule, and it keeps the count in the assertion rather than a boolean so
       that a regression reads as a number. */
    const offenders: Record<number, string[]> = {};
    for (const ft of [16, 32]) {
      const pairs: string[] = [];
      for (const group of computeDeckPanelTakeoff(cutOctagonInput(ft)).groups.filter((g) => g.kind === "roof")) {
        for (const pair of overlappingMemberPairs([...group.members, ...group.braceMembers])) {
          pairs.push(`${group.key}: ${pair}`);
        }
      }
      offenders[ft] = pairs;
    }
    expect(offenders).toEqual({ 16: [], 32: [] });
  });

  it("⚠ an octagon's floor deck is the OCTAGON's area, not its bounding square", () => {
    for (const [ft, cut, box] of [
      [16, 212.05, 256],
      [32, 848.22, 1024],
    ] as const) {
      const takeoff = computeDeckPanelTakeoff(octagonInput(ft));
      expect(takeoff.floorRefusal).toBeNull();
      expect(takeoff.coverageSqFt.floor, `${ft}ft octagon`).toBeCloseTo(cut, 1);
      /* And the overhang this removes, which is the number he was looking
         at on screen. */
      expect(box - takeoff.coverageSqFt.floor).toBeCloseTo(box - cut, 1);
    }
  });

  it("⚠ every corner of the building lands ON a panel joint", () => {
    /* Without this a panel straddles a corner, its end is five-sided, and
       the trapezoid the clipper describes cuts INSIDE the wall there. */
    const takeoff = computeDeckPanelTakeoff(octagonInput(16));
    const floor = takeoff.instances.filter((i) => i.kind === "floor");
    const joints = [0, ...floor.map((i) => i.atIn + i.widthIn)];
    /* The 16ft Octagon's own two interior corners, in inches along the run:
       the leg is (16 − 6.625)/2 = 4.6875ft. */
    for (const cornerIn of [4.6875 * 12, (16 - 4.6875) * 12]) {
      expect(
        joints.some((j) => Math.abs(j - cornerIn) < 1e-6),
        `corner at ${cornerIn}in is not a joint`,
      ).toBe(true);
    }
  });

  it("⚠ a mitred panel is its OWN panel — the group key carries the cut", () => {
    /* The defect this pins, measured when the cut was first wired: ten floor
       panels collapsed into THREE groups, because the key knew the width and
       the span but not the bite the building takes out of the panel. A group
       builds one member set for all its copies, so the panels over the far
       corner were fabricated from the near corner's cut. */
    const takeoff = computeDeckPanelTakeoff(octagonInput(16));
    const floorGroups = takeoff.groups.filter((g) => g.kind === "floor");
    const mitred = floorGroups.filter((g) => g.options.mitreIn);
    expect(takeoff.instances.filter((i) => i.kind === "floor")).toHaveLength(10);
    expect(mitred).toHaveLength(6);
    expect(floorGroups).toHaveLength(7);
    /* Each mitred group is exactly one panel; only the square middle shares. */
    for (const g of mitred) expect(g.instances).toHaveLength(1);
    expect(floorGroups.find((g) => !g.options.mitreIn)!.instances).toHaveLength(4);
  });

  it("⚠ a mitred panel's members really are cut back, not just labelled", () => {
    const takeoff = computeDeckPanelTakeoff(octagonInput(16));
    const mitred = takeoff.groups.filter((g) => g.kind === "floor" && g.options.mitreIn);
    expect(mitred.length).toBeGreaterThan(0);
    for (const g of mitred) {
      const joists = g.members.filter((m) => m.memberId.startsWith("joist-"));
      expect(joists, g.key).toHaveLength(4);
      /* Bevelled in the X-Z plane, which is what a plan mitre is. */
      for (const j of joists) expect(j.position.trapezoidCornersIn, `${g.key} ${j.memberId}`).toHaveLength(4);
      /* And shorter than the envelope they sit in. */
      expect(Math.max(...joists.map((j) => j.actualDimsIn.lengthIn))).toBeLessThan(g.spanIn);
    }
  });

  it("⚠ the ROOF deck is NOT cut yet, and says so rather than looking cut", () => {
    /* His ask was the roof first. A roof panel's tall end is plumb-cut and
       its eave is cut back — both in the Y-Z plane — and a mitre is a cut in
       the X-Z plane, which `MemberPosition` states are mutually exclusive. So
       the roof is still laid across its bounding box, and the reason is
       carried in code rather than left to be discovered. */
    const takeoff = computeDeckPanelTakeoff(octagonInput(16));
    for (const g of takeoff.groups.filter((g) => g.kind === "roof")) {
      expect(g.options.mitreIn, "the roof must not claim a mitre it cannot build").toBeUndefined();
    }
  });
});

describe("⚠ which SIDE of the panel the cut lands on", () => {
  /**
   * ⚠ **The span's local Z runs BACKWARDS on one of the two run orientations,
   * and no shape the app can draw today would show it.**
   *
   * `deckPanelPlacements` lays a run two ways. With `axis === "y"` the panel
   * is anchored at `(minX, minY)` unrotated, so its local Z counts up from
   * `minY` — the same direction the clipper measures. With `axis === "x"` the
   * panel is anchored at **maxX** and yawed 90°, so its local Z counts DOWN
   * from `maxX` while the clip still measures up from `minX`.
   *
   * ⚠ **An octagon cannot catch this.** It is symmetric across the span as
   * well as along the run, so swapping a panel's two ends is a no-op on every
   * panel of one — which a mutation confirmed: reversing the flag left all 23
   * tests above green. So the shape below is built by hand: a 16ft × 20ft box
   * with ONE corner chamfered, which is asymmetric across the span and runs
   * on the `axis === "x"` orientation. Get the flip wrong and its deck is cut
   * into the opposite wall at the right area.
   */
  const chamferedTallBox = (): Footprint => {
    /* 16ft across, 20ft deep, with the (16, 20) corner cut off. */
    const points = [
      { x: 0, y: 0 },
      { x: 16, y: 0 },
      { x: 16, y: 16 },
      { x: 12, y: 20 },
      { x: 0, y: 20 },
    ];
    const corners = points.map((point, i) => ({ id: String(i), point }));
    const walls = corners.map((corner, i) => {
      const next = corners[(i + 1) % corners.length]!;
      return {
        id: `${corner.id}${next.id}`,
        startCorner: corner.id,
        endCorner: next.id,
        lengthFt: Math.hypot(next.point.x - corner.point.x, next.point.y - corner.point.y),
      };
    });
    return { corners, walls };
  };

  it("⚠ the cut is on the chamfered side of the building, not its mirror", () => {
    const fp = chamferedTallBox();
    /* Depth beats width, so the run goes along Y and this is the reversed
       orientation — the one the flip exists for. */
    expect(footprintSpanAndRun(fp).axis).toBe("x");

    const takeoff = computeDeckPanelTakeoff({
      footprint: fp,
      depthIn: 15.5,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: 0,
    });
    expect(takeoff.floorRefusal).toBeNull();

    /* The LAST panels along the run are the ones over the chamfer: the corner
       runs from (16, 16) to (12, 20), so it is at the far end of the run and
       takes material off the HIGH-x side.

       ⚠ **And the high-x side is the panel's own START**, because local Z
       counts DOWN from `maxX` on this orientation. That is the whole content
       of the flip, and it reads backwards until you work it through: at
       y = 20 the building spans x = 0..12, which is local z = 48..192, so
       48in is missing from the panel's START. */
    const floor = takeoff.instances.filter((i) => i.kind === "floor");
    const last = floor.at(-1)!;
    const group = takeoff.groups.find((g) => g.key === last.groupKey)!;
    const mitre = group.options.mitreIn;
    expect(mitre, "the panel over the chamfer must be mitred").toBeDefined();
    /* ⚠ THE ASSERTION THAT CATCHES THE FLIP. The 4ft chamfer is 48in, and it
       is the panel's FAR edge (the one deeper into the run) that loses all of
       it. Reverse the flag and the whole cut moves to the END, mirroring the
       deck into the opposite wall at exactly the same area. */
    expect(mitre!.startFarIn).toBeCloseTo(48, 6);
    expect(mitre!.endNearIn).toBeCloseTo(0, 6);
    expect(mitre!.endFarIn).toBeCloseTo(0, 6);
    /* The chamfer is a 45° line, so the pull-back grows exactly one inch per
       inch along the run — 15.5in of panel, 15.5in of extra set-back. */
    expect(mitre!.startFarIn - mitre!.startNearIn).toBeCloseTo(last.widthIn, 6);
  });

  it("and the area is the chamfered building's, either way", () => {
    /* Which is exactly why the area alone cannot be the test: 320 less the
       chamfer's 8 sq ft is 312 whichever side it is taken off. */
    const takeoff = computeDeckPanelTakeoff({
      footprint: chamferedTallBox(),
      depthIn: 15.5,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: 0,
    });
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(16 * 20 - (4 * 4) / 2, 1);
  });
});

describe("⚠ the standard width reaches the MITRED deck runs too (2026-11-19)", () => {
  /* A cut-to-footprint roof does not use `planFloorRoofPanelWidthsIn` at all:
     it forces its widths through `planDeckRunWidths`, which takes the module
     as its own ceiling. That call site had the 24in constant hardcoded, so on
     an octagon the roof would have stayed on the old module while every box
     building followed the dial — the one shape where the feature silently
     did nothing. */
  const octagonAt = (fieldPanelWidthIn: number): DeckPanelTakeoffInput => ({
    footprint: buildOctagonFootprint(32, 32),
    depthIn: 15.5,
    fieldPanelWidthIn,
    roofForm: "shed",
    roofPitchIn12: 4,
    roofEaveHeightFt: 10,
    roofGableEndInsetIn: 0,
    roofCutToFootprint: true,
  });

  it("lays a mitred octagon's decks at the module it is given", () => {
    const wide = computeDeckPanelTakeoff(octagonAt(24));
    const narrow = computeDeckPanelTakeoff(octagonAt(12));
    const widthsOf = (t: ReturnType<typeof computeDeckPanelTakeoff>, kind: "floor" | "roof") =>
      t.instances.filter((i) => i.kind === kind).map((i) => Number(i.widthIn.toFixed(4)));

    for (const kind of ["floor", "roof"] as const) {
      const a = widthsOf(wide, kind);
      const b = widthsOf(narrow, kind);
      expect(a.length, `${kind} at 24in`).toBeGreaterThan(0);
      /* A narrower module cuts more, narrower panels — on BOTH decks. */
      expect(b.length, `${kind}: 12in module must make more panels`).toBeGreaterThan(a.length);
      expect(Math.max(...b), `${kind}: 12in module must make narrower panels`).toBeLessThanOrEqual(
        Math.max(...a),
      );
    }
  });
});


/**
 * ⚠⚠ **THERE IS NO FLOOR IN THE COURTYARD.**
 *
 * > *`Can we fix the floor on courtyards to make it so that there is no
 * > floor in the courtyard?`* — Tommy, 2026-11-29
 *
 * Until then every floor panel ran from one outer wall to the opposite one,
 * straight over a court that is open to the sky. On a 40ft square with a 12ft
 * ring that is **1,600 sq ft of floor on a 1,344 sq ft building**: 256 sq ft
 * over a hole, about $6,400 at the list rate, plus its panels, its joists, its
 * straw, its weight and its carbon.
 */
describe("⚠ a courtyard's floor", () => {
  const ringFootprint = (widthFt: number, depthFt: number, insetFt: number): Footprint => {
    const out = addCourtyard(buildRectangleFootprint(widthFt, depthFt), insetFt);
    if (isOffsetRefusal(out)) throw new Error(`refused: $${out.reason}`);
    return out;
  };
  /* A 40ft square with a 12ft ring: the court is the middle 16 x 16. */
  const square = () => ringFootprint(40, 40, 12);
  const ringTakeoff = () => computeDeckPanelTakeoff(input({ footprint: square(), fieldPanelWidthIn: 24 }));

  it("covers the building and not the court", () => {
    const takeoff = ringTakeoff();
    expect(takeoff.floorRefusal).toBeNull();
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(footprintAreaWithHolesSqFt(square()), 6);
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(40 * 40 - 16 * 16, 6);
    /* The number it used to be, so this cannot quietly come back. */
    expect(takeoff.coverageSqFt.floor).not.toBeCloseTo(1600, 1);
  });

  it("builds the panels over the court as TWO parts, each reaching a wall at both ends", () => {
    const takeoff = ringTakeoff();
    const floors = takeoff.instances.filter((i) => i.kind === "floor");
    /* Eight stations cross the court, so eight planned panels become sixteen. */
    const split = floors.filter((i) => i.name.endsWith("B"));
    expect(split).toHaveLength(8);
    expect(floors).toHaveLength(30);
    for (const i of [...split, ...floors.filter((f) => split.some((b) => b.name === `$${f.name}B`))]) {
      /* A 12ft ring, so each part is exactly 12ft of floor. */
      expect(i.spanIn).toBeCloseTo(144, 6);
    }
  });

  it("⚠ and both of a split panel's ends carry their pair of structural girts", () => {
    const takeoff = ringTakeoff();
    const courtGroups = takeoff.groups.filter((g) => g.kind === "floor" && Math.abs(g.spanIn - 144) < 1e-6);
    expect(courtGroups.length).toBeGreaterThan(0);
    for (const g of courtGroups) {
      /* The outer wall at one end, the court's own wall at the other. */
      expect(g.options.structuralGirtEnds).toEqual(["start", "end"]);
    }
  });

  it("anchors the far part on the far side of the court, not on top of the near one", () => {
    const takeoff = ringTakeoff();
    const near = takeoff.instances.find((i) => i.name === "F8")!;
    const far = takeoff.instances.find((i) => i.name === "F8B")!;
    expect(near.atIn).toBeCloseTo(far.atIn, 6);
    expect(near.widthIn).toBeCloseTo(far.widthIn, 6);
    /* Same station along the run, 28ft apart across the span. */
    expect(near.world.anchorX).toBeCloseTo(far.world.anchorX, 6);
    expect(far.world.anchorZ - near.world.anchorZ).toBeCloseTo(28, 6);
  });

  it("⚠ and the two parts are the SAME part, so one drawing covers both", () => {
    const takeoff = ringTakeoff();
    const near = takeoff.instances.find((i) => i.name === "F8")!;
    const far = takeoff.instances.find((i) => i.name === "F8B")!;
    expect(far.groupKey).toBe(near.groupKey);
    /* Sixteen court panels on one sheet, which is the whole economy of it. */
    const group = takeoff.groups.find((g) => g.key === near.groupKey)!;
    expect(group.instances).toHaveLength(16);
  });

  it("⚠⚠ does not reinforce the floor for a ridge beam a ring never gets", () => {
    /* `roofNeedsRidgeBeam` says true on a ring — it has no gable walls — and
       `simpleRoofPlanes` lays a peak over the BOUNDING BOX, a ridge straight
       across the open court. The deck roof under it is refused; the floor
       used to be reinforced for its columns anyway. */
    for (const g of ringTakeoff().groups.filter((x) => x.kind === "floor")) {
      expect(g.options.extraStructuralGirtsAtIn ?? [], g.key).toEqual([]);
    }
    /* And a building that DOES need the beam still gets them. */
    const box = computeDeckPanelTakeoff(input({ footprint: buildRectangleFootprint(40, 20) }));
    const withGirts = box.groups.filter(
      (g) => g.kind === "floor" && (g.options.extraStructuralGirtsAtIn ?? []).length > 0,
    );
    expect(withGirts.length).toBeGreaterThan(0);
  });

  it("names every panel distinctly, with no hyphen", () => {
    const names = ringTakeoff()
      .instances.filter((i) => i.kind === "floor")
      .map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).not.toContain("-");
    expect(names).toContain("F8");
    expect(names).toContain("F8B");
  });

  it("⚠ says nothing when the cut is clean, and both templates are clean", () => {
    expect(ringTakeoff().floorHoleWarning).toBeNull();
    expect(computeDeckPanelTakeoff(input()).floorHoleWarning).toBeNull();
  });

  it("leaves a building with no courtyard exactly as it was", () => {
    for (const footprint of [buildRectangleFootprint(40, 20), buildOctagonFootprint(16, 16)]) {
      const takeoff = computeDeckPanelTakeoff(input({ footprint }));
      const floors = takeoff.instances.filter((i) => i.kind === "floor");
      expect(floors.length).toBeGreaterThan(0);
      const { spanFt } = footprintSpanAndRun(footprint);
      for (const i of floors) {
        /* One part each, spanning the full envelope, named without a suffix. */
        expect(i.spanIn).toBeCloseTo(spanFt * IN_PER_FT, 9);
        expect(i.name).toMatch(/^F\d+$/);
      }
    }
  });
});


/**
 * ⚠⚠ **A BUMP IN OR A BUMP OUT IS NOT ITS OWN BOUNDING BOX, and both decks
 * used to claim the difference.**
 *
 * `deckSpanRangeFtAt` counts an edge lying exactly along the span, and a
 * jog's side wall IS such an edge. At the one station where that wall stands,
 * the reading jumps to the far side of the jog, so the panel ENDING there is
 * cut as though the jog were already under it. Measured 2026-11-29 on a 40x24
 * with a 12ft jog 8ft deep: **floor 1,070.4 sq ft against the building's
 * 1,056** on a bump out and **880.0 against 864** on a bump in, with the roof
 * over by 16 sq ft in both cases.
 */
describe("⚠ a jogged plan is measured as drawn", () => {
  /** A 40 x 24 with a 12ft stretch of its first wall pushed out or pulled in. */
  const jogged = (depthFt: number): Footprint => {
    const base = buildRectangleFootprint(40, 24);
    return insertBumpOut(base, base.walls[0]!.id, 10, 22, depthFt, new Set(base.corners.map((c) => c.id)))
      .footprint;
  };
  const SLOPE = Math.hypot(12, 4) / 12;
  /** The two 15.5in strips at the ends of the run, which the roof insets. */
  const INSET_STRIPS_SQ_FT = (2 * 15.5 * 24) / 12;

  it("the floor covers the building exactly, bump out and bump in alike", () => {
    for (const [label, depthFt, areaSqFt] of [
      ["bump out", 8, 40 * 24 + 12 * 8],
      ["bump in", -8, 40 * 24 - 12 * 8],
    ] as const) {
      const footprint = jogged(depthFt);
      expect(footprintAreaWithHolesSqFt(footprint), label).toBeCloseTo(areaSqFt, 6);
      const takeoff = computeDeckPanelTakeoff(input({ footprint, fieldPanelWidthIn: 24 }));
      expect(takeoff.floorRefusal, label).toBeNull();
      expect(takeoff.coverageSqFt.floor, label).toBeCloseTo(areaSqFt, 6);
    }
  });

  it("⚠ and not the number it used to read, which is what fixes the price", () => {
    const takeoff = computeDeckPanelTakeoff(input({ footprint: jogged(8), fieldPanelWidthIn: 24 }));
    /* 1,070.4 was the old answer: 14.4 sq ft of floor this building has not
       got, at two stations, in the count, the weight and the price. */
    expect(takeoff.coverageSqFt.floor).not.toBeCloseTo(1070.4, 1);
  });

  it("the roof covers the building less its gable insets, exactly", () => {
    for (const [label, depthFt, areaSqFt] of [
      ["bump out", 8, 40 * 24 + 12 * 8],
      ["bump in", -8, 40 * 24 - 12 * 8],
    ] as const) {
      const footprint = jogged(depthFt);
      const takeoff = computeDeckPanelTakeoff(
        input({ footprint, fieldPanelWidthIn: 24, roofCutToFootprint: true }),
      );
      expect(takeoff.roofRefusal, label).toBeNull();
      /* The roof is measured up the slope, so divide back out to plan. */
      const planSqFt = takeoff.coverageSqFt.roof / SLOPE;
      expect(planSqFt, label).toBeCloseTo(areaSqFt - INSET_STRIPS_SQ_FT, 6);
    }
  });

  it("a plain rectangle is untouched by any of it", () => {
    const takeoff = computeDeckPanelTakeoff(
      input({ footprint: buildRectangleFootprint(40, 24), fieldPanelWidthIn: 24, roofCutToFootprint: true }),
    );
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(40 * 24, 6);
    expect(takeoff.coverageSqFt.roof / SLOPE).toBeCloseTo(40 * 24 - INSET_STRIPS_SQ_FT, 6);
  });

  it("and so is an octagon, whose corners were already cut right", () => {
    const footprint = buildOctagonFootprint(16, 16);
    const takeoff = computeDeckPanelTakeoff(input({ footprint, fieldPanelWidthIn: 24 }));
    /* Measured before the cut existed: the deck read 256 sq ft against the
       building's 212.1, 20.7% over. It has read the building ever since. */
    expect(takeoff.coverageSqFt.floor).toBeCloseTo(footprintAreaWithHolesSqFt(footprint), 1);
  });
});

/**
 * ⚠⚠ **A GIRT UNDER EVERY ROUGH OPENING THAT HAS NOTHING ELSE UNDER IT —
 * his 2026-12-03 ask.**
 *
 * > *"we should be having rough openings be landing properly. i think an
 * > actual trick part here is while it is easy enough to make window ROs fit
 * > the parameters of the panel stacking, kind of difficult with a 40 inch
 * > door header... either absorbiton needs to happen or simply make sure
 * > theres a structural girt in the floor panel there or something."*
 *
 * The second half of his sentence is the one that is always available, and
 * it is a rule he has already given for a different part — 2026-10-23, of a
 * column landing on a floor box: *"more structural girts, one under each
 * side of the panel resting above it."* A header's two jack stud packs are
 * the two sides.
 *
 * ⚠ **These build the building with the REAL tiler and read the REAL
 * takeoff.** A fixture that constructs `FloorRoofPanelOptions` itself cannot
 * see the wiring at all — the lesson `AGENTS.md` records from the mutation
 * run that deleted the roof-brace hand-off and left every test green.
 */
describe("⚠⚠ rough openings: a girt in the floor panel under each jack stud", () => {
  const TINY_HOUSE = { widthFt: 24, depthFt: 16 };
  const THICK_IN = 15.5;

  const build = () => {
    const footprint = buildRectangleFootprint(TINY_HOUSE.widthFt, TINY_HOUSE.depthFt);
    const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
    const leastAccessibleCorner = footprint.corners[0]!.id;
    const slots = retile(footprint, leastAccessibleCorner, primaryCornerIds, 48, THICK_IN, THICK_IN, {
      /* Fixed, because the opening seeder is random by design and a moving
         building cannot be asserted against. */
      randomFn: () => 0.5,
      windowWidthsIn: { southIn: 48, elsewhereIn: 48 },
    });
    return { footprint, primaryCornerIds, leastAccessibleCorner, slots };
  };

  const takeoffFor = (withSlots: boolean) => {
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots } = build();
    return computeDeckPanelTakeoff({
      footprint,
      depthIn: THICK_IN,
      fieldPanelWidthIn: 24,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: THICK_IN,
      ...(withSlots ? { wallSlotsByWallId: slots, primaryCornerIds, leastAccessibleCorner } : {}),
    });
  };

  /** Every opening edge on a wall that lies ALONG a deck panel, in building
   *  inches on the span axis — worked out from the slots directly, so the
   *  test is not asking the code under test where the openings are. */
  const spanParallelOpeningEdgesIn = (): number[] => {
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots } = build();
    const edges: number[] = [];
    for (const wall of footprint.walls) {
      const start = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
      const end = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
      /* The Tiny House is 24 wide by 16 deep, so the deck spans Y and the
         walls that lie along a panel are the ones running in Y. */
      if (Math.abs(end.y - start.y) <= Math.abs(end.x - start.x)) continue;
      const geometry = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
      const dir = end.y >= start.y ? 1 : -1;
      let atIn = geometry.runStartOffsetIn;
      for (const slot of slots[wall.id] ?? []) {
        if (slot.type === "window" || slot.type === "door" || slot.type === "big-header") {
          edges.push(Number((start.y * 12 + dir * atIn).toFixed(4)));
          edges.push(Number((start.y * 12 + dir * (atIn + slot.widthIn)).toFixed(4)));
        }
        atIn += slot.widthIn;
      }
    }
    return edges.sort((a, b) => a - b);
  };

  it("⚠ hands the floor panel under a span-parallel wall a girt at EVERY jack stud", () => {
    const edges = spanParallelOpeningEdgesIn();
    /* Non-vacuity: a template with no openings on those walls would pass
       anything below. */
    expect(edges.length).toBeGreaterThanOrEqual(4);

    const takeoff = takeoffFor(true);
    const placed = new Set(
      takeoff.groups
        .filter((g) => g.kind === "floor")
        .flatMap((g) => g.options.extraStructuralGirtsAtIn ?? [])
        .map((z) => Number(z.toFixed(4))),
    );
    /* The deck spans Y from y = 0, so a panel's own Z IS the building Y here
       — see `openingGirtStationsForDeck` on why that is not true when the
       span runs along X. */
    for (const edgeIn of edges) expect([...placed], `jack stud at y=${edgeIn}`).toContain(edgeIn);
  });

  it("⚠⚠ and they become REAL MEMBERS, not just options", () => {
    /* The options are the hand-off; the members are the part. A mutation
       that drops the one line feeding `extraStructuralGirtsAtIn` into the
       builder would leave the row above green. */
    const groups = takeoffFor(true).groups.filter((g) => g.kind === "floor");
    const withExtras = groups.filter((g) => (g.options.extraStructuralGirtsAtIn ?? []).length > 0);
    expect(withExtras.length).toBeGreaterThan(0);
    for (const group of withExtras) {
      const built = new Set(
        group.members
          .filter((m) => m.memberId.includes("structural-girt-column_"))
          .map((m) => m.memberId.replace(/-(web|left|right)$/, "")),
      );
      /* ⚠ Not an equality with the station count: a station that lands on a
         girt the panel already has is DROPPED by the builder — *"two girts
         in one place is one girt"* — and on this building the door's far
         jack stud lands exactly on the wall-bearing end girt at 176.5in.
         What has to hold is that the panel really grew girts. */
      expect(built.size, `panel ${group.widthIn}in`).toBeGreaterThan(0);
      expect(built.size).toBeLessThanOrEqual((group.options.extraStructuralGirtsAtIn ?? []).length);
    }
  });

  it("⚠ a wall ACROSS the panels gets none — its openings already bear on a panel end", () => {
    /* A wall parallel to the RUN crosses every panel at its END, and a panel
       end already carries his B23 pair, one girt under each toe-up board. An
       opening there is bearing on a girt wherever it falls, so adding more
       would be parts nobody asked for. The field panels are the ones only
       such walls stand on. */
    const groups = takeoffFor(true).groups.filter((g) => g.kind === "floor" && g.widthIn === 24);
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) expect(group.options.extraStructuralGirtsAtIn ?? []).toEqual([]);
  });

  it("without the wall slots nothing is placed, so every existing caller is unchanged", () => {
    const groups = takeoffFor(false).groups.filter((g) => g.kind === "floor");
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) expect(group.options.extraStructuralGirtsAtIn ?? []).toEqual([]);
  });
});

/**
 * ⚠⚠ **ON A MITERED SHAPE THE ROOF RUNS OUT TO THE EXTERIOR FACE.**
 *
 * > *"in this 16-ft octagon the roof panels stop on the interior wythe of the
 * > East and West walls and they should be on the exterior."* — Tommy,
 * > 2026-12-06, reading the 3D view
 *
 * `page.tsx` computes this takeoff's `roofGableEndInsetIn`, and it had TWO
 * readers of one flag. `gableRowsCloseOverRoof` was qualified on 2026-11-15
 * — *"on a MITERED shape the rows are not ends, they are bearing"*, so the
 * roof lands ON them rather than being wrapped by them — and the inset was
 * not. An octagon therefore lifted its gable rows correctly and then pulled
 * the roof back off them by a full wall thickness anyway.
 *
 * These tests own the CONSEQUENCE rather than the expression, because the
 * expression lives in a component: the rule is restated here exactly as
 * `page.tsx` states it, and what is asserted is where the roof's panels
 * actually land on a building someone can draw.
 */
describe("⚠⚠ 2026-12-12 — a part's NAME is its key, so no two parts may share one", () => {
  /* His 2026-12-12 numbering scheme makes this load-bearing: the ledger keys a
     part by `<family>|<name>`, so two parts wearing one name take ONE
     four-digit number between them and the shop packet is short a part.

     ⚠⚠ **The roof's GAP STRIPS were doing exactly that** — measured in the
     browser on the two-storey Four-plex, 2026-12-12: two fabrication sheets,
     cut lengths 134 7/16in and 125 1/8in, each listing instances `R2`, `R5`,
     `R15` and `R18`, and the four numbers `0265`–`0268` shared between eight
     strips. `planFloorRoofPanelRun` numbers `R1, R2, R3 …` across a plane's
     panels AND its gap slots from one index, and that series restarts on every
     plane — so the plane's facing is what makes the name unique. The PANEL
     branch has carried it since bands were added; the gap branch, a hundred
     lines earlier in the same loop, never did. Both read one `nameFor` now.

     ⚠ **A GAP IS ONLY PLANNED WHEN `leastAccessibleCorner` IS GIVEN** —
     `deckGapEndForAxis` returns undefined without it and `safetyGapEnd` is
     then omitted entirely. The shared `input()` above does not pass one, so a
     test that forgets it measures a building with no gap strips in it at all
     and passes on nothing. That happened on the first draft of this block. */

  const withGaps = (over: Partial<DeckPanelTakeoffInput> = {}) => {
    const footprint = (over.footprint ?? buildRectangleFootprint(24, 16)) as NonNullable<
      DeckPanelTakeoffInput["footprint"]
    >;
    return computeDeckPanelTakeoff(
      input({ ...over, footprint, leastAccessibleCorner: footprint.corners[0]!.id }),
    );
  };

  const uniq = (xs: readonly string[]) => [...new Set(xs)];
  const dupesOf = (xs: readonly string[]) => uniq(xs.filter((n, i) => xs.indexOf(n) !== i));

  it("⚠⚠ a PEAKED roof's gap strips carry their plane's facing — the suffix that stops the collision", () => {
    const takeoff = withGaps();
    const roofGaps = takeoff.safetyGaps.filter((g) => g.kind === "roof");
    /* ⚠ The fixture has to HAVE gaps on more than one plane, or the suffix
       assertion below is vacuous. 24 x 16 peaked plans one on each. */
    expect(roofGaps.length).toBeGreaterThan(1);
    /* The assertion that fails on the old code: every one of them read a bare
       `R<n>` before 2026-12-12. ⚠ `DeckSafetyGap` carries no `facing` field of
       its own — the panel instances do — so the NAME is the only place a strip
       says which plane it belongs to, which is the whole reason a bare `R2`
       was unrecoverable rather than merely terse. */
    for (const gap of roofGaps) expect(gap.name).toMatch(/^R\d+ \([NSEW]\)$/);
    /* And the two planes really are different planes, so the suffix is doing
       work rather than being the same letter twice. */
    expect(uniq(roofGaps.map((g) => g.name.slice(-2, -1)))).toHaveLength(2);
  });

  it("⚠ and the strips that reach the SHEETS are uniquely named, which is what the ledger keys", () => {
    /* One step further down than the assertion above: `safetyGapGroups` is
       what a fabrication sheet renders and what `panelNumberKeys` stamps, and
       a strip's name survives into it unchanged except for a courtyard's
       second sheet (`F13B`). This is the level the browser found it at. */
    const takeoff = withGaps();
    const strips = takeoff.safetyGapGroups.flatMap((g) =>
      g.instances.map((i) => `${i.kind}|${i.name}`),
    );
    expect(strips.length).toBeGreaterThan(1);
    expect(dupesOf(strips)).toEqual([]);
  });

  it("⚠ every part the takeoff places is uniquely named — panels and strips, across four shapes", () => {
    /* Panels and strips are different FAMILIES on the export seam, so they do
       not collide with each other — but each family must be clean inside
       itself, and a shed, a peak and a bigger box each plan their runs
       differently. */
    for (const over of [
      { roofForm: "peaked" as const },
      { roofForm: "shed" as const },
      { footprint: buildRectangleFootprint(36, 36), roofForm: "peaked" as const },
      { footprint: buildRectangleFootprint(24, 36), roofForm: "peaked" as const },
    ]) {
      const takeoff = withGaps(over);
      expect(dupesOf(takeoff.instances.map((i) => `${i.kind}|${i.name}`))).toEqual([]);
      expect(dupesOf(takeoff.safetyGaps.map((g) => `${g.kind}|${g.name}`))).toEqual([]);
    }
  });

  it("⚠ a SHED roof is ONE plane, so nothing wears a suffix it does not need", () => {
    /* The other half of `nameFor`: a suffix nobody needs is a suffix on every
       stencil in the shop, and his names have no hyphen and no decoration. */
    const takeoff = withGaps({ roofForm: "shed" });
    const roofNames = takeoff.instances.filter((i) => i.kind === "roof").map((i) => i.name);
    const gapNames = takeoff.safetyGaps.filter((g) => g.kind === "roof").map((g) => g.name);
    expect(roofNames.length).toBeGreaterThan(0);
    expect(gapNames.length).toBeGreaterThan(0);
    for (const n of [...roofNames, ...gapNames]) expect(n).toMatch(/^R\d+[A-Z]?$/);
  });
});

describe("⚠ the gable-end inset belongs to boxes, not to mitered shapes", () => {
  const OCT = buildOctagonFootprint(16, 16);
  /** `page.tsx`'s own rule, restated: `gableEndsFullHeight && !isMiteredShape`. */
  const insetFor = (fp: Footprint, gableEndsFullHeight: boolean) =>
    gableEndsFullHeight && !isMiteredShape(fp) ? DEPTH_IN : 0;

  const anchorSpanFt = (fp: Footprint, inset: number, roofForm: "shed" | "peaked") => {
    const t = computeDeckPanelTakeoff(input({ footprint: fp, roofForm, roofGableEndInsetIn: inset }));
    const xs = t.instances
      .filter((i) => i.kind === "roof")
      .map((i) => i.world?.anchorX)
      .filter((n): n is number => typeof n === "number");
    return { lo: Math.min(...xs), hi: Math.max(...xs), count: xs.length };
  };

  it("⚠ the 16ft Octagon's roof reaches the building's exterior faces at BOTH ends of the eave", () => {
    expect(isMiteredShape(OCT)).toBe(true);
    expect(insetFor(OCT, true)).toBe(0);
    for (const form of ["shed", "peaked"] as const) {
      const got = anchorSpanFt(OCT, insetFor(OCT, true), form);
      /* The octagon is 16ft across, so its exterior faces are 0 and 16. */
      expect(got.hi).toBeCloseTo(16, 6);
      expect(got.lo).toBeLessThanOrEqual(1.292 + 1e-9);
    }
  });

  it("⚠ and the defect it replaces: a 15.5in holdback at each end, landing on the INTERIOR faces", () => {
    /* Exactly what the 3D view drew on 2026-12-06. 1.292ft is 15.5in. */
    const shed = anchorSpanFt(OCT, DEPTH_IN, "shed");
    expect(shed.lo).toBeCloseTo(3.292, 3);
    expect(shed.hi).toBeCloseTo(14.708, 3);
    expect(14.708).toBeCloseTo(16 - DEPTH_IN / IN_PER_FT, 3);
    /* Removing it is not cosmetic — it is roof that was not being built. */
    expect(anchorSpanFt(OCT, 0, "shed").count).toBeGreaterThan(shed.count);
    expect(anchorSpanFt(OCT, 0, "peaked").count).toBeGreaterThan(
      anchorSpanFt(OCT, DEPTH_IN, "peaked").count,
    );
  });

  it("⚠ a BOX is untouched — its gable walls still close over the roof", () => {
    const box = buildRectangleFootprint(40, 20);
    expect(isMiteredShape(box)).toBe(false);
    expect(insetFor(box, true)).toBe(DEPTH_IN);
    expect(insetFor(box, false)).toBe(0);
  });
});
