import { describe, expect, it } from "vitest";
import { divideRingFacet, MAX_PANEL_LENGTH_IN, MAX_PANEL_WIDTH_IN } from "./ringFacetPanels";

/* The facets measured off `ringRoofPlanes` for real octagon rings — inner
   edge, outer edge, span, and what the building is. */
const REAL_FACETS: [string, number, number, number][] = [
  ["40ft octagon, 12ft ring", 79.5, 198.75, 144],
  ["40ft octagon, 10ft ring", 99.25, 198.75, 120],
  ["60ft octagon, 14ft ring", 159, 298.25, 168],
  ["30ft octagon, 8ft ring", 69.5, 149, 96],
];

describe("dividing a ring facet into tapered panels", () => {
  it("⚠ every panel reaches both walls, which is the whole point", () => {
    /* "They need their joists to all bear on the panel below it." A panel's
       joists live on its side edges, so a panel that reaches both walls lands
       both joists. Every panel here spans the full width by construction —
       this asserts the division never invents a panel that does not. */
    for (const [name, innerIn, outerIn, spanIn] of REAL_FACETS) {
      const division = divideRingFacet({ innerEdgeIn: innerIn, outerEdgeIn: outerIn, spanIn });
      expect({ name, refusal: division.refusal }).toEqual({ name, refusal: null });
      expect({ name, panels: division.panels.length > 0 }).toEqual({ name, panels: true });
    }
  });

  it("⚠ the panels sum to both edges exactly, on the 1/8in grid", () => {
    // His dimensional-tightness rule, applied to a facet that tapers.
    for (const [name, innerIn, outerIn, spanIn] of REAL_FACETS) {
      const { panels } = divideRingFacet({ innerEdgeIn: innerIn, outerEdgeIn: outerIn, spanIn });
      const innerSum = panels.reduce((a, p) => a + p.innerWidthIn, 0);
      const outerSum = panels.reduce((a, p) => a + p.outerWidthIn, 0);
      expect({ name, innerSum }).toEqual({ name, innerSum: innerIn });
      expect({ name, outerSum }).toEqual({ name, outerSum: outerIn });
      for (const p of panels) {
        expect({ name, i: p.index, grid: Number.isInteger(p.innerWidthIn * 8) }).toEqual({ name, i: p.index, grid: true });
        expect({ name, i: p.index, grid: Number.isInteger(p.outerWidthIn * 8) }).toEqual({ name, i: p.index, grid: true });
      }
    }
  });

  it("no panel is wider than the press will take", () => {
    for (const [name, innerIn, outerIn, spanIn] of REAL_FACETS) {
      const { panels } = divideRingFacet({ innerEdgeIn: innerIn, outerEdgeIn: outerIn, spanIn });
      for (const p of panels) {
        expect({ name, i: p.index, over: p.outerWidthIn > MAX_PANEL_WIDTH_IN + 1e-9 }).toEqual({ name, i: p.index, over: false });
      }
    }
  });

  it("⚠ near-identical, not identical — the 1/8in grid sees to that", () => {
    /* A 40ft octagon with a 10ft ring divides its 99 1/4in inner edge five
       ways into 19.85in, which is not a fraction anybody cuts. So the panels
       come out within 1/8in of each other rather than equal, and one jig
       still covers the facet. */
    const { panels, effectivelyIdentical } = divideRingFacet({ innerEdgeIn: 99.25, outerEdgeIn: 198.75, spanIn: 120 });
    expect(panels).toHaveLength(5);
    expect(panels.map((p) => p.innerWidthIn)).toEqual([19.875, 19.875, 19.875, 19.875, 19.75]);
    expect(panels.map((p) => p.outerWidthIn)).toEqual([39.75, 39.75, 39.75, 39.75, 39.75]);
    expect(effectivelyIdentical).toBe(true);
  });

  /**
   * ⚠⚠ **THIS TEST'S OWN DESCRIPTION WAS RIGHT AND ITS ASSERTIONS WERE THE
   * BUG.** It said the end panels carry the hip rake, then asserted the
   * first panel's start edge was square and the last panel's end edge
   * carried the WHOLE splay — the fan shifted by half the taper, with the
   * true hip angle landing in the middle of the facet where the panel is
   * actually square. Both edges are measured from the facet's centreline
   * now, so the description and the numbers agree.
   */
  it("the end panels carry the hip rake and the rest share the splay", () => {
    /* A facet 99.25in inside and 198.75in outside over a 120in run splays by
       half the difference at each end: atan(49.75 / 120) = 22.5deg. */
    const { panels } = divideRingFacet({ innerEdgeIn: 99.25, outerEdgeIn: 198.75, spanIn: 120 });
    const hipDeg = (Math.atan2((198.75 - 99.25) / 2, 120) * 180) / Math.PI;
    expect(hipDeg).toBeCloseTo(22.5, 1);
    expect(panels[0]!.startRakeDeg).toBeCloseTo(-hipDeg, 6);
    expect(panels[panels.length - 1]!.endRakeDeg).toBeCloseTo(hipDeg, 6);
    /* ⚠ And the MIDDLE of the facet is square, which is the half the old
       numbers put at the hip. Five panels, so panel 2 straddles the centre. */
    expect(panels[2]!.startRakeDeg).toBeLessThan(0);
    expect(panels[2]!.endRakeDeg).toBeGreaterThan(0);
    expect(Math.abs(panels[2]!.startRakeDeg + panels[2]!.endRakeDeg)).toBeLessThan(0.2);
    // Each interior edge leans more than the one before it, monotonically.
    for (let i = 1; i < panels.length; i++) {
      expect({ i, grows: panels[i]!.startRakeDeg > panels[i - 1]!.startRakeDeg }).toEqual({ i, grows: true });
    }
  });

  /**
   * ⚠⚠ **THE PANELS HAVE TO TILE THE FACET, and nothing checked that they
   * did.** Built isosceles and anchored at their inner offsets, the ten
   * panels of a 480in facet covered 220.8in of its outer edge and overlapped
   * each other by 28 3/4in apiece. `outerOffsetIn` is what places each one.
   */
  it("⚠⚠ the panels tile the facet: no gap, no overlap, both edges exactly", () => {
    for (const [innerEdgeIn, outerEdgeIn, spanIn] of [
      [192, 480, 151.79],
      [99.25, 198.75, 120],
      [79.5, 198.75, 144],
    ] as [number, number, number][]) {
      const { panels } = divideRingFacet({ innerEdgeIn, outerEdgeIn, spanIn });
      const half = (outerEdgeIn - innerEdgeIn) / 2;
      let expectedOuterLeft = -half;
      let expectedInnerLeft = 0;
      for (const p of panels) {
        /* Each panel's outer end picks up exactly where the last one left
           off, in the facet's own frame. */
        expect(p.outerOffsetIn + expectedInnerLeft).toBeCloseTo(expectedOuterLeft, 9);
        expectedInnerLeft += p.innerWidthIn;
        expectedOuterLeft += p.outerWidthIn;
      }
      /* And together they land exactly on the far hip at both edges. */
      expect(expectedInnerLeft).toBeCloseTo(innerEdgeIn, 9);
      expect(expectedOuterLeft).toBeCloseTo(outerEdgeIn - half, 9);
    }
  });

  it("⚠ takes a measured offset when a ring is not concentric", () => {
    /* The default is the isosceles assumption; a caller with the real plan
       geometry overrides it rather than letting the assumption skew every
       panel on the facet. */
    const flush = divideRingFacet({ innerEdgeIn: 99.25, outerEdgeIn: 198.75, spanIn: 120, outerStartOffsetIn: 0 });
    expect(flush.panels[0]!.startRakeDeg).toBeCloseTo(0, 9);
    expect(flush.panels[0]!.outerOffsetIn).toBeCloseTo(0, 9);
  });

  it("positions follow the widths along both edges", () => {
    const { panels } = divideRingFacet({ innerEdgeIn: 79.5, outerEdgeIn: 198.75, spanIn: 144 });
    let innerAt = 0;
    let outerAt = 0;
    for (const p of panels) {
      expect({ i: p.index, innerAt: p.innerAtIn, outerAt: p.outerAtIn }).toEqual({ i: p.index, innerAt, outerAt });
      innerAt += p.innerWidthIn;
      outerAt += p.outerWidthIn;
    }
  });

  it("⚠ refuses a facet that tapers too hard, and says what gives", () => {
    /* The squeeze is real: the outer edge sets a floor on the panel count and
       the inner edge sets a ceiling. A deep ring on a small courtyard runs
       them together. */
    const division = divideRingFacet({ innerEdgeIn: 20, outerEdgeIn: 200, spanIn: 150 });
    expect(division.panels).toEqual([]);
    expect(division.refusal).toContain("tapers too hard");
    expect(division.refusal).toContain("at least 5 panels");
    expect(division.refusal).toContain("at most 1");
  });

  it("refuses nonsense instead of dividing it", () => {
    expect(divideRingFacet({ innerEdgeIn: 0, outerEdgeIn: 100, spanIn: 120 }).refusal).toContain("no edges");
    expect(divideRingFacet({ innerEdgeIn: 120, outerEdgeIn: 100, spanIn: 120 }).refusal).toContain("cannot be shorter");
  });

  it("a facet that does not taper at all still divides", () => {
    // A square courtyard's facet, where inner and outer edges match.
    const { panels, refusal } = divideRingFacet({ innerEdgeIn: 96, outerEdgeIn: 96, spanIn: 120 });
    expect(refusal).toBeNull();
    expect(panels).toHaveLength(2);
    for (const p of panels) {
      expect(p.innerWidthIn).toBe(48);
      expect(p.outerWidthIn).toBe(48);
      expect(p.startRakeDeg).toBeCloseTo(0, 9);
      expect(p.endRakeDeg).toBeCloseTo(0, 9);
    }
  });
});

describe("⚠⚠ the 18ft panel LENGTH, which nothing checked until 2026-12-02", () => {
  /* `spanIn` here is the facet's IN-PLANE run — the panel's own length — so
     it is the dimension his *"tentitive maximum ... 4' x 18'"* caps, and the
     width half was enforced from the start while this half was not. */
  it("refuses a facet whose panels would be longer than the shop will build", () => {
    const got = divideRingFacet({ innerEdgeIn: 200, outerEdgeIn: 400, spanIn: MAX_PANEL_LENGTH_IN + 0.5 });
    expect(got.panels).toHaveLength(0);
    expect(got.refusal).not.toBeNull();
    expect(got.refusal).toContain("18ft");
    /* It names the two levers, because they are the only two. */
    expect(got.refusal).toContain("narrower ring");
    expect(got.refusal).toContain("shallower pitch");
  });

  it("accepts exactly 18ft, and the half inch past it is what refuses", () => {
    expect(divideRingFacet({ innerEdgeIn: 200, outerEdgeIn: 400, spanIn: MAX_PANEL_LENGTH_IN }).refusal).toBeNull();
    expect(divideRingFacet({ innerEdgeIn: 200, outerEdgeIn: 400, spanIn: MAX_PANEL_LENGTH_IN + 0.5 }).refusal).not.toBeNull();
  });

  it("⚠ a 12ft ring passes at 4:12 and FAILS at 14:12, which is the pitch dial's ceiling in one assertion", () => {
    const ringIn = 12 * 12;
    const lengthAt = (pitchIn12: number) => ringIn * (Math.hypot(12, pitchIn12) / 12);
    expect(divideRingFacet({ innerEdgeIn: 79.5, outerEdgeIn: 198.75, spanIn: lengthAt(4) }).refusal).toBeNull();
    expect(divideRingFacet({ innerEdgeIn: 79.5, outerEdgeIn: 198.75, spanIn: lengthAt(13) }).refusal).toBeNull();
    expect(divideRingFacet({ innerEdgeIn: 79.5, outerEdgeIn: 198.75, spanIn: lengthAt(14) }).refusal).not.toBeNull();
  });

  it("the limit is overridable, because it is a shop capacity rather than a law", () => {
    const got = divideRingFacet({
      innerEdgeIn: 200,
      outerEdgeIn: 400,
      spanIn: 260,
      maxLengthIn: 24 * 12,
    });
    expect(got.refusal).toBeNull();
    expect(got.panels.length).toBeGreaterThan(0);
  });

  it("every REAL facet in this file is inside the limit, so nothing above moved", () => {
    for (const [, innerEdgeIn, outerEdgeIn, spanIn] of REAL_FACETS) {
      expect(spanIn).toBeLessThanOrEqual(MAX_PANEL_LENGTH_IN);
      expect(divideRingFacet({ innerEdgeIn, outerEdgeIn, spanIn }).refusal).toBeNull();
    }
  });
});
