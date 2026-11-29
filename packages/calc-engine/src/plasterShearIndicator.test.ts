import { describe, expect, it } from "vitest";
import {
  plasterShearReferenceRows,
  plasterShearReferenceStatus,
} from "@building-integrity/panel-catalog";
import {
  plasterShearAspectRatioFactor,
  plasterShearIndicator,
} from "./plasterShearIndicator";

describe("the transcribed Table 106.16 rows", () => {
  it("keeps clay and lime separate, which is the question Tommy asked", () => {
    const clay = plasterShearReferenceRows.filter((r) => r.binder === "clay");
    const lime = plasterShearReferenceRows.filter((r) => r.binder === "lime");
    expect(clay.map((r) => r.allowableShearPlf)).toEqual([60, 140, 180]);
    expect(lime.map((r) => r.allowableShearPlf)).toEqual([330, 450]);
  });

  it("records that bare plaster on straw, with NO mesh at all, is still worth 60 plf", () => {
    // Tommy: "if 7lbs/cuft straw actually has any sheer associated with it".
    // Bales run ~6.5-8 lb/ft3, so 7 is inside the tested range, and row A1 is
    // the answer: small, real, and code-recognised.
    const a1 = plasterShearReferenceRows.find((r) => r.designation === "A1")!;
    expect(a1.mesh).toBe("none");
    expect(a1.stapleSpacingIn).toBeNull();
    expect(a1.allowableShearPlf).toBe(60);
  });

  it("shows lime beating clay by 2.4-3.2x at 60% of the thickness", () => {
    const limeBest = plasterShearReferenceRows.find((r) => r.designation === "C2")!;
    const clayBest = plasterShearReferenceRows.find((r) => r.designation === "A3")!;
    expect(limeBest.allowableShearPlf / clayBest.allowableShearPlf).toBeCloseTo(2.5, 1);
    expect(limeBest.thicknessEachSideIn).toBeLessThan(clayBest.thicknessEachSideIn);
  });

  it("stays pending-BI-confirmation and says plainly that it is not a BI value", () => {
    expect(plasterShearReferenceStatus.status).toBe("pending-BI-confirmation");
    expect(plasterShearReferenceStatus.note).toContain("not a Building Integrity value");
  });
});

describe("plasterShearAspectRatioFactor — footnote (f)", () => {
  it("gives the full value at 1:1 or better", () => {
    expect(plasterShearAspectRatioFactor(8, 8)).toBe(1);
    expect(plasterShearAspectRatioFactor(24, 8)).toBe(1);
  });

  it("halves it at 2:1 and interpolates between", () => {
    expect(plasterShearAspectRatioFactor(4, 8)).toBeCloseTo(0.5, 6);
    expect(plasterShearAspectRatioFactor(16, 24)).toBeCloseTo(0.75, 6);
  });

  it("REFUSES past 2:1 rather than extrapolating off the end of the table", () => {
    expect(plasterShearAspectRatioFactor(3, 8)).toBeNull();
    expect(plasterShearAspectRatioFactor(1, 10)).toBeNull();
  });

  it("measures height over length, so a long low wall is the good case", () => {
    expect(plasterShearAspectRatioFactor(40, 8)).toBe(1);
    expect(plasterShearAspectRatioFactor(8, 40)).toBeNull();
  });
});

describe("plasterShearIndicator", () => {
  const wall = { wallLengthFt: 24, wallHeightFt: 8 } as const;

  it("is NEVER applicable, on any input, because that is the finding", () => {
    for (const binder of ["clay", "lime", "cement", "cement-lime", "soil-cement"] as const) {
      const r = plasterShearIndicator({ ...wall, binder });
      expect(r.applicable).toBe(false);
      expect(r.inapplicabilityReasons.length).toBeGreaterThanOrEqual(5);
    }
  });

  it("never returns a number without the reasons attached", () => {
    const r = plasterShearIndicator({ ...wall, binder: "lime" });
    expect(r.indicativePlf).not.toBeNull();
    expect(r.inapplicabilityReasons).not.toHaveLength(0);
  });

  it("names the mesh-lap problem, which is the one that actually bites a pre-plastered panel", () => {
    const r = plasterShearIndicator({ ...wall, binder: "lime" });
    expect(r.inapplicabilityReasons.join(" ")).toContain("8 inches");
    expect(r.inapplicabilityReasons.join(" ")).toContain("cannot lap");
  });

  it("takes the stiffest row for the binder — lime C2 at 450 plf", () => {
    const r = plasterShearIndicator({ ...wall, binder: "lime" });
    expect(r.row?.designation).toBe("C2");
    expect(r.indicativePlf).toBeCloseTo(450, 6);
    expect(r.indicativeTotalLb).toBeCloseTo(450 * 24, 6);
  });

  it("applies the 40% wind increase of footnote (h), and only for wind", () => {
    const seismic = plasterShearIndicator({ ...wall, binder: "lime" });
    const wind = plasterShearIndicator({ ...wall, binder: "lime", forWind: true });
    expect(wind.indicativePlf! / seismic.indicativePlf!).toBeCloseTo(1.4, 6);
  });

  it("knocks the value down on a tall narrow wall, and refuses past 2:1", () => {
    const squat = plasterShearIndicator({ wallLengthFt: 8, wallHeightFt: 8, binder: "lime" });
    const tall = plasterShearIndicator({ wallLengthFt: 4, wallHeightFt: 8, binder: "lime" });
    const tooTall = plasterShearIndicator({ wallLengthFt: 3, wallHeightFt: 8, binder: "lime" });
    expect(squat.indicativePlf).toBeCloseTo(450, 6);
    expect(tall.indicativePlf).toBeCloseTo(225, 6);
    expect(tooTall.indicativePlf).toBeNull();
    expect(tooTall.indicativeTotalLb).toBeNull();
    expect(tooTall.inapplicabilityReasons.join(" ")).toContain("2:1 limit");
  });

  it("returns null rather than guessing when the binder has no row", () => {
    // @ts-expect-error — deliberately off-schema, because a UI string could
    // reach here at runtime even though the type forbids it.
    const r = plasterShearIndicator({ ...wall, binder: "gypsum" });
    expect(r.row).toBeNull();
    expect(r.indicativePlf).toBeNull();
    expect(r.inapplicabilityReasons.join(" ")).toContain("no row for a gypsum binder");
  });

  it("handles a zero-length wall without producing NaN or Infinity", () => {
    const r = plasterShearIndicator({ wallLengthFt: 0, wallHeightFt: 8, binder: "lime" });
    expect(r.aspectRatioFactor).toBeNull();
    expect(r.indicativePlf).toBeNull();
    expect(r.indicativeTotalLb).toBeNull();
  });
});

/**
 * The binder gate, added 2026-11-28 when Tommy moved the binder back to Type S
 * hydrated lime. IRC Appendix S §104.4.6.2 allows only a hydraulic or natural
 * hydraulic binder to claim rows C1/C2, so Type S forfeits them.
 *
 * ⚠ The point of these tests is that the forfeit changes the REASONS and not
 * the NUMBER. This module's whole job is to print what the table says and why
 * it is not your wall; blanking the figure when a sixth reason appears would
 * delete the comparison Tommy asked for instead of qualifying it.
 */
describe("plasterShearIndicator — the §104.4.6.2 binder gate", () => {
  const wall = { wallLengthFt: 24, wallHeightFt: 8 } as const;

  it("forfeits the lime rows for Type S, and says so as a SIXTH reason", () => {
    const r = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "type-s-hydrated" });
    expect(r.rowForfeitedByBinder).toBe(true);
    expect(r.inapplicabilityReasons).toHaveLength(6);
    expect(r.inapplicabilityReasons.join(" ")).toContain("§104.4.6.2");
    expect(r.inapplicabilityReasons.join(" ")).toContain("Type S hydrated lime");
  });

  it("DEFAULTS to Type S, so a caller who forgets gets the stricter answer", () => {
    // Building Integrity's own binder. A default of "natural-hydraulic" would
    // have been the flattering one — it drops a caveat off a figure that is
    // already engineer-only — so the default is deliberately the other way.
    const explicit = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "type-s-hydrated" });
    const defaulted = plasterShearIndicator({ ...wall, binder: "lime" });
    expect(defaulted.rowForfeitedByBinder).toBe(true);
    expect(defaulted.inapplicabilityReasons).toEqual(explicit.inapplicabilityReasons);
  });

  it("drops the sixth reason for NHL, and the other five still each stand alone", () => {
    const r = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "natural-hydraulic" });
    expect(r.rowForfeitedByBinder).toBe(false);
    expect(r.inapplicabilityReasons).toHaveLength(5);
    expect(r.inapplicabilityReasons.join(" ")).not.toContain("§104.4.6.2");
    expect(r.applicable).toBe(false);
  });

  it("⚠ changes the REASONS and not the NUMBER — 450 plf either way", () => {
    const typeS = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "type-s-hydrated" });
    const nhl = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "natural-hydraulic" });
    expect(typeS.row?.designation).toBe("C2");
    expect(nhl.row?.designation).toBe("C2");
    expect(typeS.indicativePlf).toBeCloseTo(450, 6);
    expect(typeS.indicativePlf).toBeCloseTo(nhl.indicativePlf!, 6);
    expect(typeS.indicativeTotalLb).toBeCloseTo(nhl.indicativeTotalLb!, 6);
  });

  it("leaves every other binder alone — the gate is on lime plaster only", () => {
    for (const binder of ["clay", "cement", "cement-lime", "soil-cement"] as const) {
      const r = plasterShearIndicator({ ...wall, binder, limeBinder: "type-s-hydrated" });
      expect(r.rowForfeitedByBinder, binder).toBe(false);
      expect(r.inapplicabilityReasons, binder).toHaveLength(5);
    }
  });

  it("does not stack the forfeit onto a binder that has no row at all", () => {
    // @ts-expect-error — deliberately off-schema, same reasoning as above.
    const r = plasterShearIndicator({ ...wall, binder: "gypsum" });
    expect(r.row).toBeNull();
    expect(r.rowForfeitedByBinder).toBe(false);
    expect(r.inapplicabilityReasons.join(" ")).not.toContain("§104.4.6.2");
  });

  it("is still never applicable, for any of the three limes", () => {
    for (const limeBinder of ["type-s-hydrated", "type-s-with-pozzolan", "natural-hydraulic"] as const) {
      expect(plasterShearIndicator({ ...wall, binder: "lime", limeBinder }).applicable).toBe(false);
    }
  });
});

/**
 * **Building Integrity's own binder**, added 2026-11-29 when Tommy said what
 * he actually mixes: *"I mix pozzalon into type S so I believe that it in a
 * way is supposed to set hydraulically."*
 *
 * ⚠ The point of these tests is that a pozzolan-amended Type S is neither
 * of the two answers that already existed. ASTM C1707 specifies the blend as
 * a *pozzolanic hydraulic lime*, so §104.4.6.2 may well be satisfied —
 * and this module is not the place that decides. It must not forfeit the row
 * (that would assert a fact nobody has established) and it must not claim it
 * either, so the uncertainty travels in its own field and its own sentence
 * rather than as a sixth REASON. An uncertain item listed beside five certain
 * ones reads as softening all six.
 */
describe("plasterShearIndicator — Type S with a pozzolan", () => {
  const wall = { wallLengthFt: 24, wallHeightFt: 8 } as const;
  const poz = { ...wall, binder: "lime", limeBinder: "type-s-with-pozzolan" } as const;

  it("does NOT forfeit the row, and does not claim it either", () => {
    const r = plasterShearIndicator(poz);
    expect(r.rowForfeitedByBinder).toBe(false);
    expect(r.binderGateUnresolved).toBe(true);
    expect(r.applicable).toBe(false);
  });

  it("states the open reading in its own words, not as a forfeit", () => {
    const r = plasterShearIndicator(poz);
    const text = r.inapplicabilityReasons.join(" ");
    expect(text).toContain("C1707");
    expect(text).toContain("may well be satisfied");
    // ⚠ It must not say the requirement is unmet — that is the sentence
    // this binder made wrong.
    expect(text).not.toContain("could not be claimed");
  });

  it("⚠ keeps the five structural reasons untouched", () => {
    // The whole argument for leaving the figure engineer-only rests on the
    // five reasons about how a BI panel is BUILT. A material fact about the
    // binder must not subtract from them.
    const neat = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "type-s-hydrated" });
    const r = plasterShearIndicator(poz);
    expect(r.inapplicabilityReasons).toHaveLength(6);
    expect(r.inapplicabilityReasons.slice(0, 5)).toEqual(neat.inapplicabilityReasons.slice(0, 5));
  });

  it("changes the reasons and not the number, same as the other two", () => {
    const r = plasterShearIndicator(poz);
    const nhl = plasterShearIndicator({ ...wall, binder: "lime", limeBinder: "natural-hydraulic" });
    expect(r.row?.designation).toBe("C2");
    expect(r.indicativePlf).toBeCloseTo(450, 6);
    expect(r.indicativePlf).toBeCloseTo(nhl.indicativePlf!, 6);
  });

  it("is a lime-only gate: no unresolved flag on clay or cement", () => {
    for (const binder of ["clay", "cement", "cement-lime", "soil-cement"] as const) {
      const r = plasterShearIndicator({ ...wall, binder, limeBinder: "type-s-with-pozzolan" });
      expect(r.binderGateUnresolved, binder).toBe(false);
      expect(r.inapplicabilityReasons, binder).toHaveLength(5);
    }
  });

  it("⚠ is NOT the default of this module, on purpose", () => {
    // It IS the catalog default, because it is what BI mixes. It is not the
    // default HERE, because a caller that forgets to say should get the
    // strictest answer rather than the one with a caveat softened.
    const defaulted = plasterShearIndicator({ ...wall, binder: "lime" });
    expect(defaulted.rowForfeitedByBinder).toBe(true);
    expect(defaulted.binderGateUnresolved).toBe(false);
  });
});
