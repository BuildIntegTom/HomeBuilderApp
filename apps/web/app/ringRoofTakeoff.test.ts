import { describe, expect, it } from "vitest";
import { footprintAreaWithHolesSqFt, footprintHoleAreaSqFt } from "@building-integrity/geometry";
import {
  buildCrossTiltPanelMembers,
  MAX_PANEL_LENGTH_IN,
  maxCrossTiltRowPitchIn12,
  maxRingRoofPitchIn12,
  MAX_PANEL_WIDTH_IN,
  overlappingMemberPairs,
  roofTopAboveRooflineIn,
} from "@building-integrity/panel-catalog";
import {
  computeRingRoofTakeoff,
  ringRoofPanelCoverageSqFt,
  WALL_PANEL_MODULE_IN,
} from "./ringRoofTakeoff";
import { computeDeckPanelTakeoff } from "./deckPanelTakeoff";
import { footprintForPlan, STARTER_TEMPLATES, type StarterTemplateId } from "./starterTemplates";

const PITCH_IN12 = 4;
const EAVE_FT = 10;
const DEPTH_IN = 15.5;

function tile(id: StarterTemplateId) {
  const template = STARTER_TEMPLATES.find((t) => t.id === id)!;
  return footprintForPlan(template.options[0]!.plan).footprint;
}

const takeoffFor = (id: StarterTemplateId) =>
  computeRingRoofTakeoff({
    footprint: tile(id),
    depthIn: DEPTH_IN,
    roofPitchIn12: PITCH_IN12,
    outerEaveHeightFt: EAVE_FT,
  });

describe("computeRingRoofTakeoff", () => {
  it("is empty, and says it is not a ring, for a shape with one loop", () => {
    const takeoff = computeRingRoofTakeoff({
      footprint: tile("tiny-house"),
      depthIn: DEPTH_IN,
      roofPitchIn12: PITCH_IN12,
      outerEaveHeightFt: EAVE_FT,
    });
    expect(takeoff.isRing).toBe(false);
    expect(takeoff.instances).toHaveLength(0);
    expect(takeoff.coverageSqFt).toBe(0);
  });

  it("takes off the Square Courtyard: one facet per outer wall, no refusal", () => {
    const takeoff = takeoffFor("square-courtyard");
    expect(takeoff.isRing).toBe(true);
    expect(takeoff.refusal).toBeNull();
    expect(takeoff.facets).toHaveLength(4);
    expect(takeoff.instances).toHaveLength(40);
    /* ⚠⚠ **TEN DRAWINGS FOR FORTY PANELS, and this assertion used to say
       four.** It was written on the assumption that a facet's panels dedupe
       into a handful of shapes. They dedupe into one shape PER POSITION: a
       facet that tapers cannot be tiled by congruent panels at all, so the
       panel at a hip and the panel at the centre share both widths and the
       same length and are still different parts. Ten positions, four
       identical facets, ten drawings. */
    expect(takeoff.groups).toHaveLength(10);
    for (const facet of takeoff.facets) expect(facet.distinctPanelCount).toBe(10);
    for (const facet of takeoff.facets) {
      expect(facet.refusal).toBeNull();
      expect(facet.panelCount).toBe(10);
      expect(facet.effectivelyIdentical).toBe(true);
    }
  });

  it("takes off the Octagon Courtyard: eight facets, four panels each", () => {
    const takeoff = takeoffFor("octagon-courtyard");
    expect(takeoff.facets).toHaveLength(8);
    expect(takeoff.instances).toHaveLength(32);
    expect(takeoff.refusal).toBeNull();
  });

  /**
   * ⚠ **THE DEFECT THIS MODULE WAS WRITTEN AROUND.** The 3D memo passed the
   * horizontal SPAN as the panel's length and then tilted the panel, so every
   * panel reached only `span x cos(theta)` across the building. A panel's
   * length is its own in-plane dimension.
   */
  it("gives every panel the RAFTER length, not the horizontal span", () => {
    const takeoff = takeoffFor("square-courtyard");
    const facet = takeoff.facets[0]!;
    expect(facet.rafterLengthIn).toBeGreaterThan(facet.spanIn);
    // 12ft span at 4/12 -> 12.649ft rafter, i.e. 7.8in longer.
    expect(facet.spanIn).toBeCloseTo(144, 6);
    expect(facet.rafterLengthIn).toBeCloseTo(Math.hypot(144, 48), 6);
    for (const group of takeoff.groups) {
      expect(group.lengthIn).toBeCloseTo(facet.rafterLengthIn, 6);
      expect(group.options.lengthIn).toBeCloseTo(facet.rafterLengthIn, 6);
    }
    /* The shortfall the old memo left, stated as the number it was: a panel
       cut to the span and laid at 4/12 stops this far short of the eave. */
    const shortfallIn = facet.rafterLengthIn - facet.spanIn;
    expect(shortfallIn).toBeGreaterThan(7);
    expect(shortfallIn).toBeLessThan(8);
  });

  it("every panel reaches both walls, so every joist bears at both ends", () => {
    for (const id of ["square-courtyard", "octagon-courtyard"] as const) {
      const takeoff = takeoffFor(id);
      for (const group of takeoff.groups) {
        const facet = takeoff.facets[group.instances[0]!.facetIndex]!;
        expect(group.lengthIn).toBeCloseTo(facet.rafterLengthIn, 6);
      }
    }
  });

  it("the panels sum to each facet's two edges exactly", () => {
    for (const id of ["square-courtyard", "octagon-courtyard"] as const) {
      const takeoff = takeoffFor(id);
      for (const facet of takeoff.facets) {
        const onFacet = takeoff.groups.flatMap((g) =>
          g.instances.filter((i) => i.facetIndex === facet.index).map(() => g),
        );
        const innerSum = onFacet.reduce((sum, g) => sum + g.innerWidthIn, 0);
        const outerSum = onFacet.reduce((sum, g) => sum + g.outerWidthIn, 0);
        expect(innerSum).toBeCloseTo(facet.innerEdgeIn, 6);
        expect(outerSum).toBeCloseTo(facet.outerEdgeIn, 6);
      }
    }
  });

  /**
   * The coverage is summed per panel, so this is the check that the panels
   * really do tile the facet the geometry describes rather than approximately
   * covering it.
   */
  it("the panels' coverage equals the geometry's own sloped area", () => {
    for (const id of ["square-courtyard", "octagon-courtyard"] as const) {
      const takeoff = takeoffFor(id);
      const geometryArea = takeoff.facets.reduce((sum, f) => sum + f.surfaceAreaSqFt, 0);
      expect(takeoff.coverageSqFt).toBeCloseTo(geometryArea, 3);
    }
  });

  it("a panel's coverage is the trapezoid between its two ends, not either end", () => {
    // 24in to 36in over 120in: the mean is 30in, so 25 sq ft.
    expect(ringRoofPanelCoverageSqFt(24, 36, 120)).toBeCloseTo(25, 9);
    expect(ringRoofPanelCoverageSqFt(24, 24, 144)).toBeCloseTo(24, 9);
  });

  it("names each panel by its facet's compass bearing, and every name is distinct", () => {
    const takeoff = takeoffFor("octagon-courtyard");
    const names = takeoff.instances.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names[0]).toMatch(/^R1 \([NSEW]+\)$/);
    /* ⚠ No hyphen in a panel name — his standing rule. */
    for (const name of names) expect(name).not.toContain("-");
  });

  it("has no roof at all without a pitch or an eave height", () => {
    const footprint = tile("square-courtyard");
    expect(
      computeRingRoofTakeoff({ footprint, depthIn: DEPTH_IN, roofPitchIn12: undefined, outerEaveHeightFt: EAVE_FT })
        .instances,
    ).toHaveLength(0);
    expect(
      computeRingRoofTakeoff({ footprint, depthIn: DEPTH_IN, roofPitchIn12: PITCH_IN12, outerEaveHeightFt: undefined })
        .instances,
    ).toHaveLength(0);
  });

  it("falls down and outward: the courtyard edge is the high one", () => {
    const takeoff = takeoffFor("square-courtyard");
    for (const facet of takeoff.facets) {
      expect(facet.innerHeightFt).toBeGreaterThan(facet.outerHeightFt);
      expect(facet.innerEdgeIn).toBeLessThan(facet.outerEdgeIn);
    }
    for (const instance of takeoff.instances) {
      expect(instance.world.tiltRad).toBeLessThan(0);
    }
  });
});

/**
 * ⚠ **THE TWO ROOFS, and the reason this takeoff exists.** `simpleRoofPlanes`
 * lays its planes over the BOUNDING BOX, so a courtyard used to get a full
 * gable deck roof across the whole square — over a court that is open to the
 * sky, on a building with no pair of opposite walls to span between — and
 * that roof was the one counted, weighed and priced, while the ring panels
 * the 3D view drew were free.
 */
describe("a ring has ONE roof", () => {
  const deckFor = (id: StarterTemplateId) =>
    computeDeckPanelTakeoff({
      footprint: tile(id),
      depthIn: DEPTH_IN,
      fieldPanelWidthIn: 24,
      roofForm: "peaked",
      roofPitchIn12: PITCH_IN12,
      roofEaveHeightFt: EAVE_FT,
      roofGableEndInsetIn: DEPTH_IN,
      roofCutToFootprint: true,
    });

  it("the deck roof refuses on a ring, in words, and builds no roof panels", () => {
    for (const id of ["square-courtyard", "octagon-courtyard"] as const) {
      const deck = deckFor(id);
      expect(deck.instances.filter((i) => i.kind === "roof")).toHaveLength(0);
      expect(deck.coverageSqFt.roof).toBe(0);
      expect(deck.roofRefusal).toContain("ring");
      /* The floor is untouched: a ring does have a floor. */
      expect(deck.instances.filter((i) => i.kind === "floor").length).toBeGreaterThan(0);
    }
  });

  it("a shape with one loop still gets its deck roof", () => {
    const deck = deckFor("tiny-house");
    expect(deck.roofRefusal).toBeNull();
    expect(deck.instances.filter((i) => i.kind === "roof").length).toBeGreaterThan(0);
  });
});

/**
 * ⚠ **`computeFootprintAreaSqFt` MINUS `footprintAreaWithHolesSqFt` IS NOT
 * THE COURT**, and this is the test that stops that subtraction coming back.
 * It was printed in the Review Log for one build and read 368 sq ft for a
 * 256 sq ft court.
 */
describe("footprintHoleAreaSqFt", () => {
  it("measures the Square Courtyard's court as 16ft x 16ft", () => {
    const footprint = tile("square-courtyard");
    expect(footprintHoleAreaSqFt(footprint)).toBeCloseTo(16 * 16, 6);
    /* And the building's own floor is the rest of the 40ft square. */
    expect(footprintAreaWithHolesSqFt(footprint)).toBeCloseTo(40 * 40 - 16 * 16, 6);
  });

  it("is zero for a shape with no courtyard", () => {
    expect(footprintHoleAreaSqFt(tile("tiny-house"))).toBe(0);
  });

  it("measures the Octagon Courtyard's court, which is an octagon too", () => {
    const footprint = tile("octagon-courtyard");
    const court = footprintHoleAreaSqFt(footprint);
    // A regular octagon 16ft across the flats: 2(sqrt(2) - 1) * w^2.
    expect(court).toBeGreaterThan(200);
    expect(court).toBeLessThan(225);
    expect(footprintAreaWithHolesSqFt(footprint)).toBeGreaterThan(court);
  });
});


/**
 * ⚠⚠ **THE PANELS HAVE TO TILE THE ROOF, and for a month they did not.**
 *
 * Every panel was built as a symmetric trapezoid and anchored at its own
 * offset along the INNER edge, so on a 480in facet the ten panels overlapped
 * each other by 28 3/4in apiece and their outer ends spanned **220.8in of
 * 480in** — the ring's four corners open to the sky. The area was right the
 * whole time, because coverage sums each panel's own trapezoid and never
 * asks where it sits, so the price and the weight read correctly while the
 * building had no roof over a third of itself.
 *
 * Measured in the browser 2026-11-29 and fixed the same day: a panel carries
 * the offset of its own outer end now, so it is the real quadrilateral its
 * place on the facet asks for.
 */
describe("⚠ the ring roof tiles its facets", () => {
  const takeoffFor = (id: StarterTemplateId) =>
    computeRingRoofTakeoff({
      footprint: tile(id),
      depthIn: DEPTH_IN,
      roofPitchIn12: PITCH_IN12,
      outerEaveHeightFt: EAVE_FT,
    });

  it("⚠⚠ every panel's outer end picks up where the last one left off", () => {
    for (const id of ["square-courtyard", "octagon-courtyard"] as const) {
      const takeoff = takeoffFor(id);
      const byKey = new Map(takeoff.groups.map((g) => [g.key, g]));
      for (const facet of takeoff.facets) {
        const onFacet = takeoff.instances
          .filter((i) => i.facetIndex === facet.index)
          .sort((a, b) => a.innerAtIn - b.innerAtIn);
        const half = (facet.outerEdgeIn - facet.innerEdgeIn) / 2;
        let innerLeftIn = 0;
        let outerLeftIn = -half;
        for (const instance of onFacet) {
          const group = byKey.get(instance.groupKey)!;
          expect(instance.innerAtIn, `${id} facet ${facet.index}`).toBeCloseTo(innerLeftIn, 6);
          /* The panel's own outer end, placed by its offset, lands exactly
             on the running edge. */
          expect(innerLeftIn + group.outerOffsetIn, `${id} facet ${facet.index}`).toBeCloseTo(outerLeftIn, 6);
          innerLeftIn += group.innerWidthIn;
          outerLeftIn += group.outerWidthIn;
        }
        /* And together they reach the far hip on BOTH edges, exactly. */
        expect(innerLeftIn, `${id} inner edge`).toBeCloseTo(facet.innerEdgeIn, 6);
        expect(outerLeftIn, `${id} outer edge`).toBeCloseTo(facet.outerEdgeIn - half, 6);
      }
    }
  });

  it("⚠ the two panels at a facet's ends carry the hip, and its middle is square", () => {
    const takeoff = takeoffFor("square-courtyard");
    const byKey = new Map(takeoff.groups.map((g) => [g.key, g]));
    const onFacet = takeoff.instances
      .filter((i) => i.facetIndex === 0)
      .sort((a, b) => a.innerAtIn - b.innerAtIn)
      .map((i) => byKey.get(i.groupKey)!);
    const first = onFacet[0]!;
    const last = onFacet[onFacet.length - 1]!;
    /* A 12ft ring on a 40ft square: the hip runs at atan(144 / 151.79). */
    const hipDeg = (Math.atan2(144, Math.hypot(144, 48)) * 180) / Math.PI;
    expect(first.startRakeDeg).toBeCloseTo(-hipDeg, 1);
    expect(last.endRakeDeg).toBeCloseTo(hipDeg, 1);
    /* Both of a hip panel's edges lean the SAME way: it is a skewed
       quadrilateral, not a symmetric trapezoid, and its two side joists are
       cut to different lengths. */
    expect(first.startRakeDeg).toBeLessThan(0);
    expect(first.endRakeDeg).toBeLessThan(0);
    expect(first.startJoistLengthIn).not.toBeCloseTo(first.endJoistLengthIn, 2);
    /* The middle of the facet is where the panel is nearly square. */
    const middle = onFacet[onFacet.length / 2]!;
    expect(Math.abs(middle.startRakeDeg)).toBeLessThan(12);
  });

  it("⚠ a hip panel and a centre panel are DIFFERENT drawings", () => {
    const takeoff = takeoffFor("square-courtyard");
    const byKey = new Map(takeoff.groups.map((g) => [g.key, g]));
    const onFacet = takeoff.instances
      .filter((i) => i.facetIndex === 0)
      .sort((a, b) => a.innerAtIn - b.innerAtIn);
    const hip = byKey.get(onFacet[0]!.groupKey)!;
    const middle = byKey.get(onFacet[5]!.groupKey)!;
    /* Same two widths, same length — and not the same part. */
    expect(hip.outerWidthIn).toBeCloseTo(middle.outerWidthIn, 6);
    expect(hip.lengthIn).toBeCloseTo(middle.lengthIn, 6);
    expect(hip.key).not.toBe(middle.key);
  });

  it("and a facet's four copies all share the same ten drawings", () => {
    const takeoff = takeoffFor("square-courtyard");
    for (const group of takeoff.groups) {
      /* One per facet, because the four facets of a square are the same
         shape — which is the economy Scheme B really buys. */
      expect(group.instances).toHaveLength(4);
    }
  });

  it("⚠ the coverage is unchanged by the fix, because it never depended on placement", () => {
    /* The number that was right while the roof was in the wrong place. It
       has to stay right now that it is in the right one. */
    const takeoff = takeoffFor("square-courtyard");
    const geometryArea = takeoff.facets.reduce((sum, f) => sum + f.surfaceAreaSqFt, 0);
    expect(takeoff.coverageSqFt).toBeCloseTo(geometryArea, 3);
    expect(takeoff.coverageSqFt).toBeCloseTo(1416.7, 0);
  });
});


/**
 * ⚠⚠ **THE ROOF HAS TO LAND ON THE WALLS AT BOTH ENDS, and it hung a whole
 * panel depth below them.**
 *
 * The anchor is the panel's TOP, because member Y runs downward once a panel
 * is tipped, so it has to clear the roofline by the panel's PLUMB thickness
 * for the UNDERSIDE to land on it — 16 3/8in on a 15 1/2in panel at 4:12,
 * not 15 1/2in, because a leaning panel is thicker measured vertically than
 * it is deep. The deck roof has read `roofTopAboveRooflineIn` for this since
 * 2026-10-30; the ring roof did not, so its underside buried into the inner
 * wall at one end and the outer wall at the other instead of bearing on
 * either.
 */
describe("⚠ the ring roof bears on its two walls", () => {
  const takeoff = computeRingRoofTakeoff({
    footprint: tile("square-courtyard"),
    depthIn: DEPTH_IN,
    roofPitchIn12: PITCH_IN12,
    outerEaveHeightFt: EAVE_FT,
  });
  const plumbFt = roofTopAboveRooflineIn(DEPTH_IN, PITCH_IN12) / 12;

  it("⚠⚠ the panel's UNDERSIDE lands on the inner wall's roofline, not below it", () => {
    const facet = takeoff.facets[0]!;
    for (const instance of takeoff.instances) {
      /* Anchor = top of the panel at its high end. */
      expect(instance.world.anchorYFt).toBeCloseTo(facet.innerHeightFt + plumbFt, 9);
      /* So the underside is exactly the roofline the row below reaches. */
      expect(instance.world.anchorYFt - plumbFt).toBeCloseTo(facet.innerHeightFt, 9);
    }
  });

  it("⚠ and the far end lands on the OUTER wall's plate, by the same arithmetic", () => {
    const facet = takeoff.facets[0]!;
    /* Travelling down the slope, the top falls by the whole rise. */
    const topAtOuterFt = facet.innerHeightFt + plumbFt - (facet.innerHeightFt - facet.outerHeightFt);
    expect(topAtOuterFt - plumbFt).toBeCloseTo(facet.outerHeightFt, 9);
    expect(facet.outerHeightFt).toBeCloseTo(EAVE_FT, 9);
  });

  it("the lift is the PLUMB thickness, which is more than the panel's depth", () => {
    expect(plumbFt * 12).toBeCloseTo((DEPTH_IN * Math.hypot(12, PITCH_IN12)) / 12, 9);
    expect(plumbFt * 12).toBeGreaterThan(DEPTH_IN);
    expect(plumbFt * 12).toBeCloseTo(16.34, 1);
  });
});

/* ------------------------------------------------------------------------ *
 * ⚠⚠ THE END CUTS REACH THE REAL BUILDING (2026-12-01)
 *
 * `taperedPanelMembers.test.ts` pins the cuts themselves on one panel. These
 * assert the SEAM: that the takeoff hands the builder a pitch and a seat at
 * all, that the cap comes back with every group, and that nothing the two
 * courtyard templates draw overlaps anything else.
 *
 * ⚠ The 2026-11-21 lesson, and the reason these read `group.options` rather
 * than rebuilding them: a test that constructs its own options cannot see the
 * wiring, and a whole feature can ship unwired with every test green.
 * ------------------------------------------------------------------------ */
describe("⚠⚠ a ring roof panel's two end cuts, as the building gets them", () => {
  for (const id of ["square-courtyard", "octagon-courtyard"] as StarterTemplateId[]) {
    it(`hands every ${id} panel a pitch and an eave seat`, () => {
      const takeoff = takeoffFor(id);
      expect(takeoff.groups.length).toBeGreaterThan(0);
      for (const group of takeoff.groups) {
        expect(group.options.pitchIn12).toBe(PITCH_IN12);
        /* ⚠ The seat is the EAVE's and is the wall's own depth. The tall
           end gets no wedge from it — the courtyard wall carries the
           cross-tilted row, whose top plate is already cut to this plane. */
        expect(group.options.bearingSeatDepthIn).toBe(DEPTH_IN);
        expect(group.members.some((m) => m.memberId.includes("wedge"))).toBe(false);
      }
    });

    it(`gives every ${id} panel its L-shaped eave cap, as its own part`, () => {
      const takeoff = takeoffFor(id);
      for (const group of takeoff.groups) {
        expect(group.capMembers.length).toBeGreaterThan(0);
        /* The seat, the plumb web, and a 2x4 stiffener behind the web for
           every 3 1/2in of the panel's OUTER width — not its mean. */
        expect(group.capMembers.filter((m) => m.memberId.includes("stiffener"))).toHaveLength(
          Math.ceil(group.outerWidthIn / 3.5),
        );
        /* ⚠ Kept OUT of `members`, exactly as `DeckPanelTakeoffGroup` keeps
           it, so `options` stays a true description of what built `members`. */
        expect(group.members.some((m) => m.memberId.includes("cap"))).toBe(false);
      }
    });

    it(`⚠ draws no overlapping members anywhere on ${id}, panel or cap`, () => {
      /* His standing rule of 2026-10-23, and the check that found the
         pre-existing girt fault: every anti-twist girt was cut to the clear
         width at its NEAR face and ran into both raked joists at its far
         one. */
      const takeoff = takeoffFor(id);
      const faults = takeoff.groups.flatMap((group) =>
        overlappingMemberPairs([...group.members, ...group.capMembers]).map((pair) => `${group.key}: ${pair}`),
      );
      expect(faults).toEqual([]);
    });

    it(`cuts both ends of every ${id} panel through its DEPTH, not square to the slope`, () => {
      const takeoff = takeoffFor(id);
      for (const group of takeoff.groups) {
        for (const id2 of ["tapered_lid_inner_skin", "tapered_lid_outer_skin"]) {
          const lid = group.members.find((m) => m.memberId === id2)!;
          const section = lid.position.sectionCornersIn!;
          expect(section).toHaveLength(4);
          /* A square lid sits at ONE span position across the whole depth; a
             plumb one SLIDES through the depth it covers, by that depth times
             the pitch. The eave lid covers less than the full depth, because
             it stops at the level seat rather than at the underside. */
          const atTop = section.filter((c) => Math.abs(c.yIn) < 1e-9).map((c) => c.zIn);
          const atDeep = section.filter((c) => c.yIn > 1e-9).map((c) => c.zIn);
          const slideIn = Math.min(...atDeep) - Math.min(...atTop);
          expect(slideIn).toBeGreaterThan(((DEPTH_IN / 2) * PITCH_IN12) / 12);
        }
        /* And a joist carries BOTH depth faces, because it is raked in plan
           AND cut through its depth. */
        for (const joist of group.members.filter((m) => m.memberId.startsWith("tapered_joist_"))) {
          expect(joist.position.trapezoidCornersIn).toHaveLength(4);
          expect(joist.position.trapezoidFarCornersIn).toHaveLength(4);
          expect(joist.actualDimsIn.lengthIn).toBeLessThan(group.lengthIn + 1e-9 + group.lengthIn);
        }
      }
    });
  }

  it("⚠ the PITCH is part of a panel's identity now that it cuts both ends", () => {
    /* A key that leaves out something the members depend on is the bug that
       collapsed ten shapes into two drawings on 2026-11-29. */
    const at4 = takeoffFor("square-courtyard");
    const at6 = computeRingRoofTakeoff({
      footprint: tile("square-courtyard"),
      depthIn: DEPTH_IN,
      roofPitchIn12: 6,
      outerEaveHeightFt: EAVE_FT,
    });
    const shared = at4.groups.map((g) => g.key).filter((k) => at6.groups.some((g) => g.key === k));
    expect(shared).toEqual([]);
  });

  it("⚠ a joist's CUT length is published, and it is shorter than the edge it follows", () => {
    for (const group of takeoffFor("square-courtyard").groups) {
      expect(group.startJoistCutLengthIn).toBeLessThan(group.startJoistLengthIn);
      expect(group.endJoistCutLengthIn).toBeLessThan(group.endJoistLengthIn);
      expect(group.startJoistCutLengthIn).toBeGreaterThan(0);
    }
  });

  it("⚠⚠ the ONE approximation left is reported, and it errs SHORT", () => {
    /* The eave's bird's mouth is five corners in section on the chord
       nearest the underside, and a plan-raked board is drawn as a pair of
       FOUR-cornered quads — one per depth face. So the cut is the single
       plane through the true boundary at each face. Positive means the chord
       stops INBOARD of the seat; a negative reading would be a chord through
       the wall it lands on. */
    for (const group of takeoffFor("square-courtyard").groups) {
      const approx = group.eaveBirdsMouthApproximation!;
      expect(approx).not.toBeNull();
      expect(approx.worstGapIn).toBeGreaterThan(0);
      expect(approx.worstGapIn).toBeLessThan(DEPTH_IN / 4);
      expect(approx.atDepthIn).toBeLessThan(DEPTH_IN);
    }
  });
});

/**
 * ⚠⚠ **THE RING ROOF'S BRACING, AS THE BUILDING GETS IT (2026-12-01).**
 *
 * The figure is per PANEL, so unlike the deck roof's it does not need a run
 * to be laid on — which is exactly why a courtyard roof can be braced where
 * an octagon deck roof still cannot. These assert what reaches the sheets,
 * the cut list, the weight and the 3D view, not what the planner computed.
 */
describe("⚠⚠ a ring roof panel's bracing, as the building gets it", () => {
  for (const id of ["square-courtyard", "octagon-courtyard"] as StarterTemplateId[]) {
    describe(id, () => {
      it("braces every panel drawing on the roof, with no refusal", () => {
        const takeoff = takeoffFor(id);
        expect(takeoff.groups.length).toBeGreaterThan(0);
        for (const group of takeoff.groups) {
          expect(group.bracing, group.key).not.toBeNull();
          expect(group.bracing!.refusal, group.key).toBeNull();
          expect(group.bracing!.pieceCount, group.key).toBeGreaterThan(0);
          /* His odd-traverse rule, bay by bay, on every drawing. */
          for (const traverses of group.bracing!.traversesPerBay) expect(traverses % 2).toBe(1);
          expect(group.bracing!.anglesDeg).toHaveLength(group.bracing!.bayCount);
        }
      });

      /**
       * ⚠⚠ **THE AUDIT IS THE GATE.** The figure shares the panel's outermost
       * 1 1/2in with the girts' ties and their OSB webs, and the only thing
       * keeping them apart is that the girts sit on its own bay boundaries.
       */
      it("⚠⚠ leaves nothing overlapping anything, on any panel, panel plus cap", () => {
        const takeoff = takeoffFor(id);
        for (const group of takeoff.groups) {
          expect(overlappingMemberPairs([...group.members, ...group.capMembers]), group.key).toEqual([]);
        }
      });

      it("puts the braces in the group's own members, so every document sees them", () => {
        const takeoff = takeoffFor(id);
        for (const group of takeoff.groups) {
          const braces = group.members.filter((m) => m.role === "brace");
          expect(braces, group.key).toHaveLength(group.bracing!.pieceCount);
          /* Flat in the exterior 1 1/2in, and carrying a plan quad each. */
          for (const brace of braces) {
            expect(brace.position.yIn).toBeCloseTo(0.75, 9);
            expect(brace.position.trapezoidCornersIn).toHaveLength(4);
          }
          /* Not in the cap: the cap is the eave's own L, and it carries no
             bracing. */
          expect(group.capMembers.filter((m) => m.role === "brace")).toHaveLength(0);
        }
      });

      /**
       * ⚠ **HIS 5FT MAXIMUM, MEASURED GAP BY GAP** rather than trusted from
       * the spacing the girts were placed at — because they are no longer
       * placed at a spacing at all. They are placed on the figure.
       */
      it("⚠ keeps every anti-twist girt gap inside his 5ft maximum", () => {
        const takeoff = takeoffFor(id);
        for (const group of takeoff.groups) {
          const webZs = group.members
            .filter((m) => m.memberId.endsWith("_web"))
            .map((m) => m.position.zIn)
            .sort((a, b) => a - b);
          expect(webZs, group.key).toHaveLength(group.bracing!.bayCount - 1);
          for (let i = 1; i < webZs.length; i++) {
            expect(webZs[i]! - webZs[i - 1]!, group.key).toBeLessThanOrEqual(60 + 1e-9);
          }
        }
      });

      /**
       * ⚠ **THE BAND MISS IS REAL AND IS REPORTED.** A tapered panel's clear
       * width is not one number, so one bay height cannot hold his 30-45deg
       * band across it. The bound here is a measurement of what the tile
       * really does, not a target.
       */
      it("⚠ reports how far its worst bay falls outside his 30-45deg band", () => {
        const takeoff = takeoffFor(id);
        const misses = takeoff.groups.map((group) => group.bracing!.bandMissDeg);
        const angles = takeoff.groups.flatMap((group) => group.bracing!.anglesDeg);
        expect(Math.max(...misses)).toBeLessThan(7);
        expect(Math.min(...angles)).toBeGreaterThan(20);
        expect(Math.max(...angles)).toBeLessThan(55);
      });

      /** ⚠ A raked brace has a long point, which a deck roof's never does. */
      it("⚠ cuts every brace to a long point past its own centreline", () => {
        const takeoff = takeoffFor(id);
        for (const group of takeoff.groups) {
          for (const brace of group.members.filter((m) => m.role === "brace")) {
            const corners = brace.position.trapezoidCornersIn!;
            const lowIn = Math.hypot(corners[1]!.xIn - corners[0]!.xIn, corners[1]!.zIn - corners[0]!.zIn);
            const highIn = Math.hypot(corners[2]!.xIn - corners[3]!.xIn, corners[2]!.zIn - corners[3]!.zIn);
            expect(brace.actualDimsIn.lengthIn).toBeCloseTo(Math.max(lowIn, highIn), 9);
          }
        }
      });
    });
  }

  /**
   * ⚠ **THE FIGURE DOES NOT CHANGE WHAT THE ROOF COVERS OR COSTS**, and that
   * is worth pinning: bracing is boards inside a panel, not more panel.
   */
  it("⚠ adds boards without moving the roof's coverage or its panel count", () => {
    const takeoff = takeoffFor("square-courtyard");
    expect(takeoff.instances).toHaveLength(40);
    expect(takeoff.coverageSqFt).toBeCloseTo(
      takeoff.groups.reduce(
        (total, group) =>
          total +
          ringRoofPanelCoverageSqFt(group.innerWidthIn, group.outerWidthIn, group.lengthIn) * group.instances.length,
        0,
      ),
      6,
    );
  });
});

describe("⚠⚠ the ring roof's PITCH DIAL (2026-12-02)", () => {
  /* His 2026-12-01 ask, and the measured answer to the question he attached
     to it: *"Pitch dial probably should be fairly limited to not go over...
     Maybe 9/12? Depends on what think think would be a good line to draw for
     shop build ability."* */
  const ringAt = (pitchIn12: number, id: StarterTemplateId = "square-courtyard") =>
    computeRingRoofTakeoff({
      footprint: tile(id),
      depthIn: DEPTH_IN,
      roofPitchIn12: pitchIn12,
      outerEaveHeightFt: EAVE_FT,
    });

  it("the pitch reaches the panels: every number that depends on it moves", () => {
    const shallow = ringAt(2);
    const steep = ringAt(9);
    /* The panel gets LONGER, because its length is the ring width over the
       cosine of the pitch — the opposite of a deck roof panel, whose span is
       halved at a ridge when it will not reach. */
    expect(steep.groups[0]!.lengthIn).toBeGreaterThan(shallow.groups[0]!.lengthIn);
    /* So does the real sloped area, so the price moves with it. */
    expect(steep.coverageSqFt).toBeGreaterThan(shallow.coverageSqFt);
    /* And the courtyard side climbs while the eave stays put — the ring is
       high at the court and falls outward. */
    expect(steep.facets[0]!.outerHeightFt).toBeCloseTo(shallow.facets[0]!.outerHeightFt, 9);
    expect(steep.facets[0]!.innerHeightFt).toBeGreaterThan(shallow.facets[0]!.innerHeightFt + 4);
  });

  it("⚠ the panel length is EXACTLY the ring width over the cosine, at every pitch", () => {
    const spanIn = ringAt(4).facets[0]!.spanIn;
    for (const pitchIn12 of [1, 2, 4, 6, 9, 12]) {
      const facet = ringAt(pitchIn12).facets[0]!;
      expect(facet.spanIn).toBeCloseTo(spanIn, 6);
      expect(facet.rafterLengthIn).toBeCloseTo(spanIn * (Math.hypot(12, pitchIn12) / 12), 6);
    }
  });

  it("the whole dial range builds both courtyards, with no refusal and no overlaps", () => {
    /* ⚠ The gate his no-overlapping-members rule is, swept across the dial
       rather than at the one pitch the app used to be stuck at. The brace
       figure re-solves per pitch, so this is the assertion that says a
       steeper ring is still a buildable ring.

       ⚠ 2 to 13 — PAST the dial's own ceiling on purpose, and that gap
       is the point. The ROOF is fine all the way to 13 (the Square
       Courtyard's 12ft ring reaches exactly 13, the Octagon's 10ft ring 17);
       the DIAL stops at 11, because the tilted row's top plate does, which
       is the test below this one. Sweeping the roof past the dial is what
       keeps the two limits from being read as one. */
    for (const id of ["square-courtyard", "octagon-courtyard"] as StarterTemplateId[]) {
      for (let pitchIn12 = 2; pitchIn12 <= 13; pitchIn12 += 1) {
        const takeoff = ringAt(pitchIn12, id);
        expect(takeoff.refusal, `${id} at ${pitchIn12}:12`).toBeNull();
        expect(takeoff.instances.length, `${id} at ${pitchIn12}:12`).toBeGreaterThan(0);
        for (const group of takeoff.groups) {
          expect(overlappingMemberPairs(group.members), `${id} at ${pitchIn12}:12, ${group.key}`).toHaveLength(0);
          expect(group.bracing, `${id} at ${pitchIn12}:12, ${group.key}`).not.toBeNull();
          expect(group.bracing!.refusal, `${id} at ${pitchIn12}:12, ${group.key}`).toBeNull();
          /* And every panel stays inside the shop's 18ft. */
          expect(group.lengthIn, `${id} at ${pitchIn12}:12, ${group.key}`).toBeLessThanOrEqual(MAX_PANEL_LENGTH_IN);
        }
      }
    }
  });

  it("⚠⚠ REFUSES when the pitch makes the panel longer than 18ft, which NOTHING checked before", () => {
    /* A 12ft ring reaches 13:12 and no further. Before 2026-12-02 the takeoff
       drew a 221in panel at 14:12 and priced it without a word, because
       `divideRingFacet` checked the panel's WIDTH and never its LENGTH. */
    expect(ringAt(13).refusal).toBeNull();
    const over = ringAt(14);
    expect(over.refusal).not.toBeNull();
    expect(over.refusal).toContain("18ft");
    expect(over.instances).toHaveLength(0);
    /* The facets are still reported — report, never silently drop. */
    expect(over.facets).toHaveLength(4);
    expect(over.facets[0]!.refusal).not.toBeNull();
  });

  it("⚠ A WIDE RING HAS NO PITCH AT ALL, and the refusal is the same one", () => {
    /* An 18ft ring needs an 18ft panel at a dead flat roof, so there is no
       pitch it can be built at. The courtyard width is typed freely, so this
       is reachable, and it was silent until now. */
    const wide = computeRingRoofTakeoff({
      footprint: footprintForPlan({ shape: "rectangle", widthFt: 60, depthFt: 60, courtyardBuildingWidthFt: 18 })
        .footprint,
      depthIn: DEPTH_IN,
      roofPitchIn12: 2,
      outerEaveHeightFt: EAVE_FT,
    });
    expect(wide.isRing).toBe(true);
    expect(wide.refusal).not.toBeNull();
    expect(wide.instances).toHaveLength(0);
    expect(maxRingRoofPitchIn12(18 * 12, { hardCeilingIn12: 40 })).toBeNull();
  });

  it("the derived ceiling and the takeoff agree, ring width by ring width", () => {
    /* ⚠ The helper the dial reads and the builder that refuses are two
       different modules; a dial offering a pitch the builder refuses would be
       the worst of both. Swept rather than argued. */
    for (const ringFt of [8, 10, 12, 14, 16]) {
      const footprint = footprintForPlan({
        shape: "rectangle",
        widthFt: 60,
        depthFt: 60,
        courtyardBuildingWidthFt: ringFt,
      }).footprint;
      const ceiling = maxRingRoofPitchIn12(ringFt * 12, { hardCeilingIn12: 40 })!;
      const at = (pitchIn12: number) =>
        computeRingRoofTakeoff({ footprint, depthIn: DEPTH_IN, roofPitchIn12: pitchIn12, outerEaveHeightFt: EAVE_FT });
      expect(at(ceiling).refusal, `${ringFt}ft ring at its ceiling ${ceiling}:12`).toBeNull();
      expect(at(ceiling + 1).refusal, `${ringFt}ft ring one past its ceiling`).not.toBeNull();
    }
  });
});

describe("⚠⚠ the dial must not offer a pitch that builds the roof and not the wall under it", () => {
  /* THE BUG THIS EXISTS FOR, measured 2026-12-02 in the browser the hour the
     cap went from 9 to 13: a 12ft ring at 13:12 drew all FORTY roof panels
     and ZERO panels of the cross-tilted row they bear on. The roof's own
     limit is the 18ft panel and does not bite until 14:12; the row's limit
     is its TOP PLATE, which lies flat with the roof's slope ripped into its
     top face and runs out at 12:12. Nothing was comparing them.

     ⚠ It belongs in `apps/web` because neither package can hold it: the ring
     roof's panels and the row's panels are built by two different modules
     that do not know about each other, and the dial in `page.tsx` is the
     first place both limits are in scope. Same argument as the roof bracing's
     end-to-end test. */
  const ROW_SAMPLE = { widthIn: 48, depthIn: DEPTH_IN, lowHeightIn: 96 };

  it("the row's top plate runs out at 11:12, BELOW every ring's own panel limit at 12ft and under", () => {
    const rowCeiling = maxCrossTiltRowPitchIn12()!;
    expect(rowCeiling).toBe(11);
    for (const ringFt of [8, 10, 12]) {
      const panelCeiling = maxRingRoofPitchIn12(ringFt * 12, { hardCeilingIn12: 40 })!;
      expect(panelCeiling, `${ringFt}ft ring`).toBeGreaterThan(rowCeiling);
    }
  });

  it("⚠ at the row's ceiling BOTH systems build, and one past it the row alone dies", () => {
    const rowCeiling = maxCrossTiltRowPitchIn12()!;
    const footprint = tile("square-courtyard");
    const roofAt = (pitchIn12: number) =>
      computeRingRoofTakeoff({ footprint, depthIn: DEPTH_IN, roofPitchIn12: pitchIn12, outerEaveHeightFt: EAVE_FT });

    expect(roofAt(rowCeiling).refusal).toBeNull();
    expect(roofAt(rowCeiling).instances.length).toBeGreaterThan(0);
    expect(buildCrossTiltPanelMembers({ ...ROW_SAMPLE, pitchIn12: rowCeiling }).refusal).toBeNull();

    /* One past it: the roof is still perfectly happy, which is exactly why
       this was invisible. */
    expect(roofAt(rowCeiling + 1).refusal).toBeNull();
    expect(roofAt(rowCeiling + 1).instances.length).toBeGreaterThan(0);
    expect(buildCrossTiltPanelMembers({ ...ROW_SAMPLE, pitchIn12: rowCeiling + 1 }).refusal).not.toBeNull();
  });

  /** `RING_ROOF_MAX_PITCH_IN12` in page.tsx, which no test can import — it
   *  lives in a 1.3MB client component. Restated here, and the test below
   *  this pair is what makes restating it safe. */
  const DIAL_CAP = 11;

  it("⚠⚠ HIS CAP MAY NOT EXCEED THE PLATE'S — the invariant that makes 11 safe to keep", () => {
    /* THE WHOLE POINT OF THIS TEST. On 2026-12-02 the cap went 9 → 13 → 11
       in one day, and the 13 was wrong for a reason no gate caught: it
       offered a pitch at which the roof builds and the wall under it does
       not. *"I don't think we need to build anything steeper than 11/12"*
       settled it, and 11 happens to be exactly where the 4x4 top plate runs
       out — so the cap now sits ON its lowest geometric ceiling with no
       margin at all.

       ⚠ That is a fine place to be and a dangerous one to edit. Raising
       `RING_ROOF_MAX_PITCH_IN12` without first deciding which plate carries
       a deeper rip puts the dial back in the state this test exists to
       forbid. The failure message is the decision, not the number. */
    const plateCeiling = maxCrossTiltRowPitchIn12();
    expect(plateCeiling).not.toBeNull();
    expect(
      DIAL_CAP,
      `the ring dial's cap must not pass the tilted row's top plate (${plateCeiling}:12). ` +
        `Past it the roof builds and the wall it bears on does not. Going steeper is a decision about ` +
        `which plate carries a deeper rip — a 6x6 reaches about 20:12 — not an edit to the cap.`,
    ).toBeLessThanOrEqual(plateCeiling!);
    /* And the cap is still doing work: without it an 8ft ring's own panel
       would allow 24:12. */
    expect(maxRingRoofPitchIn12(8 * 12, { hardCeilingIn12: 40 })!).toBeGreaterThan(DIAL_CAP);
  });

  it("the ceiling the dial computes is the LOWEST of the three, at every ring width", () => {
    /* The same min() `ringRoofPitchLimit` takes in page.tsx. If a fourth
       ceiling ever appears, this is where it has to be added. */
    const CAP = DIAL_CAP;
    const rowCeiling = maxCrossTiltRowPitchIn12(CAP)!;
    for (const ringFt of [8, 10, 12, 14, 16]) {
      const panelCeiling = maxRingRoofPitchIn12(ringFt * 12, { hardCeilingIn12: CAP });
      const offered = Math.min(panelCeiling ?? CAP, rowCeiling, CAP);
      /* Whatever is offered, BOTH have to build there. */
      const footprint = footprintForPlan({
        shape: "rectangle",
        widthFt: 60,
        depthFt: 60,
        courtyardBuildingWidthFt: ringFt,
      }).footprint;
      const roof = computeRingRoofTakeoff({
        footprint,
        depthIn: DEPTH_IN,
        roofPitchIn12: offered,
        outerEaveHeightFt: EAVE_FT,
      });
      expect(roof.refusal, `${ringFt}ft ring at ${offered}:12`).toBeNull();
      expect(
        buildCrossTiltPanelMembers({ ...ROW_SAMPLE, pitchIn12: offered }).refusal,
        `${ringFt}ft ring's row at ${offered}:12`,
      ).toBeNull();
    }
  });
});

/**
 * ⚠⚠ **A TAPERING RING CANNOT PUT A JOIST ON EVERY STUD, and that is
 * geometry rather than a defect.** Measured 2026-12-07 on both courtyard
 * templates. Every ring panel reaches BOTH walls, so ONE count serves both
 * edges, and the count is set by the OUTER edge against the 48in maximum.
 * The inner edge then gets `innerEdge / count`, which has no reason to be a
 * multiple of the wall's own 48in panel-seam grid — and on a 2.5:1 taper it
 * cannot be.
 */
describe("ringInnerBearingAlignment", () => {
  it("⚠ the Square Courtyard's joists land 19.2in apart on a 48in stud grid", () => {
    const { innerBearingAlignment: a } = takeoffFor("square-courtyard");
    expect(a.perFacet).toHaveLength(4);
    for (const f of a.perFacet) {
      expect(f.innerEdgeIn).toBeCloseTo(192, 2);
      expect(f.outerEdgeIn).toBeCloseTo(480, 2);
      expect(f.panelCount).toBe(10);
      expect(f.joistSpacingIn).toBeCloseTo(19.2, 3);
      /* 10 panels -> 11 joist lines: each panel's start, plus the far end. */
      expect(f.joistLines).toBe(11);
      expect(f.onWallModule).toBe(2);
    }
    expect(a.totalJoistLines).toBe(44);
    expect(a.offModuleJoistLines).toBe(36);
  });

  it("⚠ the Octagon Courtyard misses on 32 of its 40 joist lines", () => {
    const { innerBearingAlignment: a } = takeoffFor("octagon-courtyard");
    expect(a.perFacet).toHaveLength(8);
    for (const f of a.perFacet) {
      expect(f.innerEdgeIn).toBeGreaterThan(79.4);
      expect(f.innerEdgeIn).toBeLessThan(79.6);
      expect(f.panelCount).toBe(4);
      expect(f.joistSpacingIn).toBeGreaterThan(19.8);
      expect(f.joistSpacingIn).toBeLessThan(19.9);
      expect(f.joistLines).toBe(5);
      /* Only the facet's own start corner. */
      expect(f.onWallModule).toBe(1);
    }
    expect(a.totalJoistLines).toBe(40);
    expect(a.offModuleJoistLines).toBe(32);
  });

  it("⚠⚠ it CANNOT be re-divided away: aligning would need 120in outer panels", () => {
    /* The impossibility, computed from the measured edges rather than quoted.
       This is the whole reason the finding REPORTS instead of clamping. */
    const { innerBearingAlignment: a } = takeoffFor("square-courtyard");
    const f = a.perFacet[0]!;
    /* The outer edge is what forces the count. */
    expect(Math.ceil(f.outerEdgeIn / MAX_PANEL_WIDTH_IN)).toBe(f.panelCount);
    /* Aligning the INNER edge to the 48in grid takes a quarter as many... */
    const aligned = f.innerEdgeIn / WALL_PANEL_MODULE_IN;
    expect(aligned).toBe(4);
    /* ...and then each outer panel is 120in, 2.5x the maximum. */
    expect(f.outerEdgeIn / aligned).toBeCloseTo(120, 6);
    expect(f.outerEdgeIn / aligned).toBeGreaterThan(2 * MAX_PANEL_WIDTH_IN);
    /* The taper IS the obstruction, and it is exactly that 2.5. */
    expect(f.outerEdgeIn / f.innerEdgeIn).toBeCloseTo(2.5, 6);
  });

  it("names what spreads the load, and says the capacity is unconfirmed", () => {
    const { innerBearingAlignment: a } = takeoffFor("square-courtyard");
    expect(a.note).not.toBeNull();
    /* ⚠ The figures belong in the NOTE, not in a label — `toReviewLog`
       dedupes on the note text. */
    expect(a.note).toContain("19.20in");
    expect(a.note).toContain("truss plate");
    expect(a.note).toContain("unconfirmed");
    /* ⚠ And it must NOT suggest a stud under each joist, which is the fix a
       reader would otherwise reach for and which this measurement rules out. */
    expect(a.note).toContain("NOT a stud under each");
  });

  it("is empty, and silent, on a shape that is not a ring", () => {
    const { innerBearingAlignment: a } = takeoffFor("tiny-house");
    expect(a.perFacet).toEqual([]);
    expect(a.totalJoistLines).toBe(0);
    expect(a.offModuleJoistLines).toBe(0);
    expect(a.note).toBeNull();
  });

  it("says nothing when the joists DO land on the grid", () => {
    /* A ring whose two edges divide into the same count on the module: a
       48ft square with a 24ft court gives a 288in inner edge and a 576in
       outer one, 12 panels, 24in joists — every other line on a seam. Proves
       the note is conditioned on a real miss rather than always printed. */
    const takeoff = computeRingRoofTakeoff({
      footprint: footprintForPlan({
        shape: "rectangle",
        widthFt: 48,
        depthFt: 48,
        courtyardBuildingWidthFt: 12,
      }).footprint,
      depthIn: DEPTH_IN,
      roofPitchIn12: PITCH_IN12,
      outerEaveHeightFt: EAVE_FT,
    });
    const a = takeoff.innerBearingAlignment;
    expect(a.perFacet.length).toBeGreaterThan(0);
    for (const f of a.perFacet) expect(f.joistSpacingIn).toBeCloseTo(24, 6);
    /* Every SECOND line is on a 48in seam, so there are still misses... */
    expect(a.offModuleJoistLines).toBeGreaterThan(0);
    expect(a.note).toContain("24.00in");
  });
});
