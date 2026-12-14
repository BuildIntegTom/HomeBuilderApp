import { describe, expect, it } from "vitest";
import {
  computeHoldDownPreSpec,
  holdDownAspectTier,
  holdDownPreSpecInputs,
  holdDownPreSpecNote,
  HOLD_DOWN_ASPECT_ABSOLUTE_MAX,
  HOLD_DOWN_ASPECT_STANDARD_MAX,
  HOLD_DOWN_REFERENCE_SHEAR_LB,
  OVERTURNING_DEAD_LOAD_FACTOR,
} from "./holdDownPreSpec";

describe("holdDownAspectTier — Larry's own limits", () => {
  it("names the three tiers at their exact boundaries", () => {
    expect(holdDownAspectTier(1)).toBe("within-standard");
    expect(holdDownAspectTier(HOLD_DOWN_ASPECT_STANDARD_MAX)).toBe("within-standard");
    expect(holdDownAspectTier(HOLD_DOWN_ASPECT_STANDARD_MAX + 1e-9)).toBe("past-standard");
    expect(holdDownAspectTier(HOLD_DOWN_ASPECT_ABSOLUTE_MAX)).toBe("past-standard");
    expect(holdDownAspectTier(HOLD_DOWN_ASPECT_ABSOLUTE_MAX + 1e-9)).toBe("past-maximum");
  });
});

describe("computeHoldDownPreSpec", () => {
  it("a 48in x 120in standard panel: 2.5:1, exactly on the standard limit", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "N1", widthIn: 48, heightIn: 120, panelCount: 1, deadLoadLb: 400 })!;
    expect(spec.aspectRatio).toBeCloseTo(2.5, 12);
    expect(spec.tier).toBe("within-standard");
    expect(spec.grossUpliftLb).toBeCloseTo(2500, 9);
    /* 0.6 D at mid-width reaches the hold-down as 0.3 D. */
    expect(spec.resistingDeadLoadLb).toBeCloseTo(120, 9);
    expect(spec.netUpliftLb).toBeCloseTo(2380, 9);
  });

  it("⚠ a 15.5in pier at a 9ft storey is 6.97:1 — the figure that made this worth building", () => {
    /* [[panel-minimum-is-panel-depth]] lets a panel this narrow out of the
       shop, counted at full shear value. Larry's maximum is 3.0. */
    const spec = computeHoldDownPreSpec({ segmentId: "C1", widthIn: 15.5, heightIn: 108, panelCount: 1, deadLoadLb: 150 })!;
    expect(spec.aspectRatio).toBeCloseTo(6.9677, 3);
    expect(spec.tier).toBe("past-maximum");
  });

  it("⚠ Coventry's two-storey pier: 16in wide, 19'-1\" tall, h/b past 14", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "IW1", widthIn: 15.5, heightIn: 229, panelCount: 1, deadLoadLb: 320 })!;
    expect(spec.aspectRatio).toBeGreaterThan(14);
    expect(spec.tier).toBe("past-maximum");
  });

  it("gives a COEFFICIENT, not a force — uplift scales exactly with the reference shear", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "X", widthIn: 40, heightIn: 100, panelCount: 1, deadLoadLb: 0 })!;
    expect(spec.grossUpliftLb).toBeCloseTo(HOLD_DOWN_REFERENCE_SHEAR_LB * 2.5, 9);
    /* With no dead load there is nothing to subtract, so net is gross and
       uplift begins at zero shear. */
    expect(spec.netUpliftLb).toBeCloseTo(spec.grossUpliftLb, 9);
    expect(spec.shearAtFirstUpliftLb).toBeCloseTo(0, 9);
  });

  it("a heavy, squat panel holds itself down until a real shear arrives", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "W", widthIn: 192, heightIn: 96, panelCount: 1, deadLoadLb: 5000 })!;
    expect(spec.aspectRatio).toBeCloseTo(0.5, 12);
    expect(spec.netUpliftLb).toBe(0);
    /* 0.3 x 5000 = 1500 lb resisting, divided by h/b = 0.5 -> 3000 lb. */
    expect(spec.shearAtFirstUpliftLb).toBeCloseTo(3000, 9);
  });

  it("⚠ the net never goes negative — a floor, not a credit", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "W", widthIn: 192, heightIn: 96, panelCount: 1, deadLoadLb: 50_000 })!;
    expect(spec.netUpliftLb).toBe(0);
  });

  it("refuses a panel with no width or no height rather than printing Infinity", () => {
    expect(computeHoldDownPreSpec({ segmentId: "z", widthIn: 0, heightIn: 96, panelCount: 1, deadLoadLb: 1 })).toBeNull();
    expect(computeHoldDownPreSpec({ segmentId: "z", widthIn: 48, heightIn: 0, panelCount: 1, deadLoadLb: 1 })).toBeNull();
  });
});

describe("what the engineer reads", () => {
  it("the note says the ratio, the limit it is against, and that no load is modelled", () => {
    const spec = computeHoldDownPreSpec({ segmentId: "C1", widthIn: 15.5, heightIn: 108, panelCount: 1, deadLoadLb: 150 })!;
    const note = holdDownPreSpecNote(spec);
    expect(note).toContain("6.97:1");
    expect(note).toContain(`PAST THE ${HOLD_DOWN_ASPECT_ABSOLUTE_MAX}:1 MAXIMUM`);
    expect(note).toContain("No lateral load is modelled here");
    expect(note).toContain("not a force and not a device selection");
  });

  it("⚠ every input carries a provenance tag, and the dead-load factor is a code constant", () => {
    const input = { segmentId: "C1", widthIn: 15.5, heightIn: 108, panelCount: 1, deadLoadLb: 150 };
    const rows = holdDownPreSpecInputs(input, computeHoldDownPreSpec(input)!);
    expect(rows.every((r) => r.status.length > 0)).toBe(true);
    const factor = rows.find((r) => r.label === "Dead load factor")!;
    expect(factor.value).toBe(OVERTURNING_DEAD_LOAD_FACTOR);
    expect(factor.status).toBe("code-constant");
    /* ⚠ The limits are NOT Larry's — corrected 2026-12-10. They were
       PROPOSED by the assistant inside his conversation, for an unbraced K
       diagonal. Either way they are not Building Integrity's. */
    for (const label of ["Aspect limit, standard", "Aspect limit, maximum"]) {
      expect(rows.find((r) => r.label === label)!.status).toBe("pending-BI-confirmation");
    }
    /* The reference shear must never read as an estimate of a real load. */
    expect(rows.find((r) => r.label === "Reference shear, V")!.status).toBe("app-assumption");
  });
});

describe("⚠⚠ storeys — 2026-12-11, at his \"accommodate second story and beams\"", () => {
  const SEG = { segmentId: "N slots 0–3", widthIn: 48, panelCount: 4, deadLoadLb: 1600 };

  it("a caller that says nothing about storeys gets exactly the old answer", () => {
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120 })!;
    expect(spec.storyLabel).toBe("");
    expect(spec.heightToBaseIn).toBe(120);
    /* The lever arm and the ratio are the same number on the ground storey,
       which is what makes this change invisible on a one-storey building. */
    expect(spec.baseAspectRatio).toBeCloseTo(spec.aspectRatio, 12);
    expect(spec.grossUpliftAtBaseLb).toBeCloseTo(spec.grossUpliftLb, 9);
    expect(spec.continuousToBase).toBe(true);
    expect(spec.deadLoadAboveLb).toBe(0);
    expect(spec.netUpliftWithAboveLb).toBeCloseTo(spec.netUpliftLb, 9);
    expect(spec.carriesBeam).toBe(false);
  });

  it("⚠ a SECOND-storey segment reaches the foundation through a longer arm", () => {
    const spec = computeHoldDownPreSpec({
      ...SEG,
      heightIn: 120,
      heightToBaseIn: 240,
      storyLabel: "Second storey",
    })!;
    /* Its own racking is still 120/48 — the aspect limit is about the
       element's proportions, and those did not change. */
    expect(spec.aspectRatio).toBeCloseTo(2.5, 12);
    expect(spec.tier).toBe("within-standard");
    /* But the same 1,000 lb delivered to its top is twice the uplift at the
       base chord, which is the whole point of the field. */
    expect(spec.baseAspectRatio).toBeCloseTo(5, 12);
    expect(spec.grossUpliftAtBaseLb).toBeCloseTo(5000, 9);
    expect(spec.grossUpliftAtBaseLb).toBeCloseTo(2 * spec.grossUpliftLb, 9);
  });

  it("⚠ the lever arm is never SHORTER than the storey's own height", () => {
    /* A caller that passed a storey height where a cumulative one belongs
       would otherwise quote relief. The floor makes it impossible. */
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120, heightToBaseIn: 60 })!;
    expect(spec.heightToBaseIn).toBe(120);
    expect(spec.baseAspectRatio).toBeCloseTo(spec.aspectRatio, 12);
  });

  it("⚠⚠ what bears from above is a SECOND answer and never moves the headline", () => {
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120, deadLoadAboveLb: 4000 })!;
    /* 0.3 x 1600 = 480 off a 2,500 lb gross. */
    expect(spec.netUpliftLb).toBeCloseTo(2020, 9);
    /* 0.3 x 4000 = 1200 more, but only in the second figure. */
    expect(spec.resistingDeadLoadAboveLb).toBeCloseTo(1200, 9);
    expect(spec.netUpliftWithAboveLb).toBeCloseTo(820, 9);
    expect(spec.netUpliftWithAboveLb).toBeLessThan(spec.netUpliftLb);
  });

  it("the with-above figure is floored at zero like its conservative twin", () => {
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120, deadLoadAboveLb: 500_000 })!;
    expect(spec.netUpliftWithAboveLb).toBe(0);
    expect(spec.netUpliftLb).toBeGreaterThan(0);
  });

  it("a negative or absent load from above is read as nothing, not as a credit", () => {
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120, deadLoadAboveLb: -900 })!;
    expect(spec.deadLoadAboveLb).toBe(0);
    expect(spec.netUpliftWithAboveLb).toBeCloseTo(spec.netUpliftLb, 9);
  });

  it("⚠⚠ a pier standing over an opening says its chord does NOT reach the base", () => {
    const spec = computeHoldDownPreSpec({
      ...SEG,
      widthIn: 15.5,
      panelCount: 1,
      heightIn: 120,
      heightToBaseIn: 240,
      storyLabel: "Second storey",
      continuousToBase: false,
    })!;
    expect(spec.continuousToBase).toBe(false);
    const note = holdDownPreSpecNote(spec);
    expect(note).toContain("Second storey");
    expect(note).toContain("NO SEGMENT AT LEAST THIS WIDE EXISTS BELOW IT");
    const row = holdDownPreSpecInputs(
      { ...SEG, widthIn: 15.5, panelCount: 1, heightIn: 120, heightToBaseIn: 240, continuousToBase: false },
      spec,
    ).find((r) => r.label === "Chord continuous to the foundation")!;
    expect(row.value).toBe(0);
    expect(row.status).toBe("pending-BI-confirmation");
  });

  it("⚠ the ground storey's note does NOT repeat the ratio as a lever arm", () => {
    const note = holdDownPreSpecNote(computeHoldDownPreSpec({ ...SEG, heightIn: 120 })!);
    expect(note).not.toContain("lever arm");
    expect(note).not.toContain("FOUNDATION chord");
  });

  it("a beam seated on the segment is named in the note when it is carrying one", () => {
    const spec = computeHoldDownPreSpec({ ...SEG, heightIn: 120, deadLoadAboveLb: 2200, carriesBeam: true })!;
    expect(holdDownPreSpecNote(spec)).toContain("including a beam seated on it");
  });

  it("⚠ Coventry's own case: a 15.5in pier on the upper storey of a 19ft building", () => {
    const spec = computeHoldDownPreSpec({
      segmentId: "IW1 slots 2–2",
      widthIn: 15.5,
      panelCount: 1,
      heightIn: 108,
      heightToBaseIn: 229,
      deadLoadLb: 320,
      storyLabel: "Second storey",
    })!;
    expect(spec.aspectRatio).toBeCloseTo(6.97, 2);
    expect(spec.tier).toBe("past-maximum");
    /* 229 / 15.5 — the figure the old module could not say at all. */
    expect(spec.baseAspectRatio).toBeGreaterThan(14);
    expect(spec.grossUpliftAtBaseLb).toBeGreaterThan(spec.grossUpliftLb * 2);
  });
});
