import { describe, expect, it } from "vitest";
import { footprintAreaWithHolesSqFt, footprintHoleAreaSqFt } from "@building-integrity/geometry";
import { computeRingRoofTakeoff, ringRoofPanelCoverageSqFt } from "./ringRoofTakeoff";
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
    /* Four identical facets of a square, so every panel dedupes into a very
       small number of drawings — the point of Scheme B. */
    expect(takeoff.groups.length).toBeLessThanOrEqual(4);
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
