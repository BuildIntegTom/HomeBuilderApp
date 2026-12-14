import { describe, expect, it } from "vitest";
import {
  bearingAreaFactorCb,
  computePerpendicularBearing,
  perpendicularBearingInputs,
  perpendicularBearingNote,
  CB_ADDED_LENGTH_IN,
  CB_MAX_BEARING_LENGTH_IN,
  FC_PERP_TIGHT_DEFORMATION_FACTOR,
  SPF_FC_PERP_PSI,
} from "./bearingPerpendicular";
import { SPF_NO2_FC_PSI } from "./panelStructuralEstimates";

describe("⚠ the gap this module closes", () => {
  it("Fc⊥ is far weaker than the Fc the rest of the app computes with", () => {
    /* The whole reason this exists: `panelStructuralEstimates` works in
       compression PARALLEL to grain, which is what a stud sees. A beam
       landing on a plate loads it across the grain instead. */
    expect(SPF_FC_PERP_PSI).toBeLessThan(SPF_NO2_FC_PSI);
    expect(SPF_NO2_FC_PSI / SPF_FC_PERP_PSI).toBeGreaterThan(2.5);
  });
});

describe("bearingAreaFactorCb — NDS 3.10.4", () => {
  it("credits a short bearing away from the member's end", () => {
    expect(bearingAreaFactorCb(3, true)).toBeCloseTo((3 + CB_ADDED_LENGTH_IN) / 3, 12);
    expect(bearingAreaFactorCb(1.5, true)).toBeCloseTo(1.25, 12);
  });

  it("⚠ gives NO credit at a member end — the case a beam over an opening is in", () => {
    expect(bearingAreaFactorCb(3, false)).toBe(1);
    expect(bearingAreaFactorCb(1.5, false)).toBe(1);
  });

  it("gives no credit at or past 6in, and never returns less than 1", () => {
    expect(bearingAreaFactorCb(CB_MAX_BEARING_LENGTH_IN, true)).toBe(1);
    expect(bearingAreaFactorCb(12, true)).toBe(1);
    for (const lb of [0.25, 1, 2.5, 5.9, 6, 9]) {
      expect(bearingAreaFactorCb(lb, true)).toBeGreaterThanOrEqual(1);
    }
  });

  it("refuses to divide by zero", () => {
    expect(bearingAreaFactorCb(0, true)).toBe(1);
    expect(bearingAreaFactorCb(-1, true)).toBe(1);
  });
});

describe("computePerpendicularBearing", () => {
  it("a 3.5in beam across a 2x4 top plate laid flat", () => {
    const r = computePerpendicularBearing({
      seatId: "RB east end",
      bearingLengthIn: 3.5,
      bearingWidthIn: 3.5,
      supportWidthIn: 3.5,
      atLeast3inFromEnd: true,
    })!;
    expect(r.bearingAreaIn2).toBeCloseTo(12.25, 9);
    expect(r.cb).toBeCloseTo((3.5 + 0.375) / 3.5, 12);
    expect(r.allowableLb).toBeCloseTo(SPF_FC_PERP_PSI * r.cb * 12.25, 6);
    /* The headline number, so it is worth pinning: ~5,760 lb. */
    expect(r.allowableLb).toBeGreaterThan(5500);
    expect(r.allowableLb).toBeLessThan(6000);
  });

  it("⚠ the same seat at the plate's END is weaker, because Cb is gone", () => {
    const base = { bearingLengthIn: 3.5, bearingWidthIn: 3.5, supportWidthIn: 3.5 };
    const away = computePerpendicularBearing({ seatId: "a", ...base, atLeast3inFromEnd: true })!;
    const atEnd = computePerpendicularBearing({ seatId: "b", ...base, atLeast3inFromEnd: false })!;
    expect(atEnd.allowableLb).toBeLessThan(away.allowableLb);
    expect(away.allowableLb / atEnd.allowableLb).toBeCloseTo(away.cb, 9);
  });

  it("⚠ a beam wider than its support is clamped, and says so", () => {
    const r = computePerpendicularBearing({
      seatId: "wide",
      bearingLengthIn: 3.5,
      bearingWidthIn: 7.25,
      supportWidthIn: 3.5,
      atLeast3inFromEnd: true,
    })!;
    expect(r.widerThanSupport).toBe(true);
    /* Clamped to the support, not to the beam — bearing on air is not bearing. */
    expect(r.bearingAreaIn2).toBeCloseTo(3.5 * 3.5, 9);
    expect(perpendicularBearingNote(r)).toContain("WIDER than what carries it");
  });

  it("the tight-deformation figure is reported, never substituted", () => {
    const r = computePerpendicularBearing({
      seatId: "t",
      bearingLengthIn: 3.5,
      bearingWidthIn: 3.5,
      supportWidthIn: 3.5,
      atLeast3inFromEnd: true,
    })!;
    expect(r.allowableTightDeformationLb).toBeCloseTo(r.allowableLb * FC_PERP_TIGHT_DEFORMATION_FACTOR, 9);
    expect(r.allowableTightDeformationLb).toBeLessThan(r.allowableLb);
  });

  it("⚠ an unknown dead load reads as unknown, not as zero", () => {
    const r = computePerpendicularBearing({
      seatId: "u",
      bearingLengthIn: 3.5,
      bearingWidthIn: 3.5,
      supportWidthIn: 3.5,
      atLeast3inFromEnd: true,
    })!;
    expect(r.modeledDeadLoadLb).toBeNull();
    expect(r.deadLoadFractionOfAllowable).toBeNull();
    expect(perpendicularBearingNote(r)).toContain("models no gravity load at this seat");
  });

  it("a known dead load is reported as a FRACTION and labelled dead-only", () => {
    const r = computePerpendicularBearing({
      seatId: "k",
      bearingLengthIn: 3.5,
      bearingWidthIn: 3.5,
      supportWidthIn: 3.5,
      atLeast3inFromEnd: true,
      modeledDeadLoadLb: 1200,
    })!;
    expect(r.deadLoadFractionOfAllowable).toBeCloseTo(1200 / r.allowableLb, 12);
    const note = perpendicularBearingNote(r);
    expect(note).toContain("dead load only");
    expect(note).toContain("never the demand");
  });

  it("refuses a seat with no area rather than printing zero capacity as a fact", () => {
    expect(computePerpendicularBearing({ seatId: "z", bearingLengthIn: 0, bearingWidthIn: 3.5, supportWidthIn: 3.5, atLeast3inFromEnd: true })).toBeNull();
    expect(computePerpendicularBearing({ seatId: "z", bearingLengthIn: 3.5, bearingWidthIn: 0, supportWidthIn: 3.5, atLeast3inFromEnd: true })).toBeNull();
    expect(computePerpendicularBearing({ seatId: "z", bearingLengthIn: 3.5, bearingWidthIn: 3.5, supportWidthIn: 0, atLeast3inFromEnd: true })).toBeNull();
  });
});

describe("what the engineer reads", () => {
  it("⚠⚠ the note and the rows BOTH say CD does not apply — the 1.6 trap", () => {
    const input = { seatId: "s", bearingLengthIn: 3.5, bearingWidthIn: 3.5, supportWidthIn: 3.5, atLeast3inFromEnd: true };
    const r = computePerpendicularBearing(input)!;
    expect(perpendicularBearingNote(r)).toContain("excludes Fc⊥ from CD");
    const cd = perpendicularBearingInputs(input, r).find((row) => row.label.startsWith("CD"))!;
    expect(cd.value).toBe(1);
    expect(cd.status).toBe("code-constant");
    expect(cd.note).toContain("not by omission");
  });

  it("every row carries a provenance tag, and Fc⊥ is not presented as confirmed", () => {
    const input = { seatId: "s", bearingLengthIn: 3.5, bearingWidthIn: 3.5, supportWidthIn: 3.5, atLeast3inFromEnd: true, modeledDeadLoadLb: 900 };
    const rows = perpendicularBearingInputs(input, computePerpendicularBearing(input)!);
    expect(rows.every((row) => row.status.length > 0)).toBe(true);
    expect(rows.find((row) => row.label.startsWith("Fc⊥ —"))!.status).toBe("pending-BI-confirmation");
    /* The allowable must never read as a published figure. */
    expect(rows.find((row) => row.label === "Allowable bearing at this seat")!.status).toBe("app-assumption");
    expect(rows.some((row) => row.label === "Modelled dead weight at this seat")).toBe(true);
  });

  it("⚠⚠ the Cb row explains WHY it is 1.0, and the two reasons are different", () => {
    /* Caught on the rendered sheet: a 12in bearing produced Cb 1.0 while the
       note beside it explained the END rule, which sends a reader to the
       wrong clause of NDS 3.10.4. */
    const cbNote = (bearingLengthIn: number, atLeast3inFromEnd: boolean): string => {
      const input = { seatId: "s", bearingLengthIn, bearingWidthIn: 3.5, supportWidthIn: 3.5, atLeast3inFromEnd };
      return perpendicularBearingInputs(input, computePerpendicularBearing(input)!).find((r) => r.label.startsWith("Cb"))!.note;
    };
    expect(cbNote(3.5, true)).toContain("fibres just outside it");
    expect(cbNote(3.5, false)).toContain("within 3in of the support's end");
    expect(cbNote(12, true)).toContain("or longer");
    /* And the long-bearing note must NOT claim the end rule. */
    expect(cbNote(12, true)).not.toContain("3in of the support's end");
  });

  it("an unknown dead load contributes no row at all", () => {
    const input = { seatId: "s", bearingLengthIn: 3.5, bearingWidthIn: 3.5, supportWidthIn: 3.5, atLeast3inFromEnd: true };
    const rows = perpendicularBearingInputs(input, computePerpendicularBearing(input)!);
    expect(rows.some((row) => row.label === "Modelled dead weight at this seat")).toBe(false);
  });
});
