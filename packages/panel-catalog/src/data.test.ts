import { COLUMN_TOTAL_WIDTH_IN } from "./columnPanelMembers";
import { describe, expect, it } from "vitest";
import {
  bigHeaderBeamWidthInRange,
  columnMinWidthIn,
  limePlasterBinder,
  limePricePerBagByBinder,
  plasterPozzolanFractionOfBinderVolume,
  plasterPozzolanMaterial,
  plasterPriceDefaults,
  fabricationMinPanelWidthIn,
  cornerPanelWidthIn,
  interiorBearingWallOnePanelPeakLimitIn,
  panelHeightInRange,
  panelThicknessInRange,
  panelWidthInRange,
  sillDefaultHeightIn,
  sillHeaderHeightInRange,
  safetyGapNarrowMaxRunLengthIn,
  safetyGapTwoTierRule,
  sillMinWidthIn,
  looseDensePackWidthIn,
  looseDensePackDefaultThicknessIn,
  looseDensePackThicknessOptionsIn,
  squareBalePanel,
  standardPanelHeightIn,
  standardWindowWidthsIn,
  bigHeaderWidthInRange,
  windowHeaderWidthInRange,
} from "./data";
import { SAFETY_GAP_THICKNESS_IN, SAFETY_GAP_THIN_THICKNESS_IN } from "./safetyGapMembers";

// Confirms the mfr spec sheet's metric values (translated to the app's own
// nearest-1/8in convention) and Tommy's two approved ceiling raises.
describe("panel size-limit ranges", () => {
  it("panelThicknessInRange matches the mfr spec sheet (300-400mm)", () => {
    expect(panelThicknessInRange.minIn).toBeCloseTo(11.75, 3);
    expect(panelThicknessInRange.maxIn).toBeCloseTo(15.75, 3);
  });

  it("panelWidthInRange's min matches the mfr spec sheet, max is Tommy's raised ceiling", () => {
    expect(panelWidthInRange.minIn).toBeCloseTo(15.75, 3);
    expect(panelWidthInRange.maxIn).toBe(48);
  });

  it("panelHeightInRange's min matches the mfr spec sheet, max is Tommy's raised ceiling", () => {
    expect(panelHeightInRange.minIn).toBeCloseTo(15.75, 3);
    /* ⚠ **192in since 2026-11-18, raised from 144 by him** when the 16ft
       rule he gave for a roof-bearing dividing wall turned out to contradict
       this: "16 ft wins... so 16ft is a nice new max height for all panels".
       It is a design ceiling against a 20ft throw compression table he intends
       to build, not a capacity anybody has measured. */
    expect(panelHeightInRange.maxIn).toBe(192);
  });

  it("⚠ and it is the SAME number as the bearing wall's one-panel limit, on purpose", () => {
    /* They were 48in apart for one day and he closed the gap by moving this
       one. Nothing in the app can now ask for a panel taller than the catalog
       allows — and if either number moves alone, the Review Log entry that
       reported the original disagreement speaks again. */
    expect(panelHeightInRange.maxIn).toBe(interiorBearingWallOnePanelPeakLimitIn.value);
  });

  it("columnMinWidthIn matches the mfr spec sheet (424mm) and a COLUMN's real built width satisfies it", () => {
    /* ⚠ This asserted `cornerPanelWidthIn` until 2026-11-01, and only
       because a corner was built to a column's width — both were 25.5in.
       They have diverged, so it now asserts the thing its own name and doc
       comment are about: the COLUMN's real built width. */
    expect(columnMinWidthIn).toBeCloseTo(16.75, 3);
    expect(COLUMN_TOTAL_WIDTH_IN).toBeGreaterThanOrEqual(columnMinWidthIn);
  });

  it("a corner panel is EXEMPT from the manufacturer's 424mm column figure", () => {
    /* ⚠ Asked directly on 2026-11-01, because 15.5in is 1.25in under it:
       Tommy confirmed **corners are exempt** — the 424mm figure covers
       COLUMN panels, and a corner box is its own part now that the two
       widths have diverged. Pinned so the question is answered in the
       record rather than re-asked every time someone notices the gap. */
    expect(cornerPanelWidthIn.value).toBeLessThan(columnMinWidthIn);
    expect(COLUMN_TOTAL_WIDTH_IN).toBeGreaterThanOrEqual(columnMinWidthIn);
  });

  it("bigHeaderBeamWidthInRange matches the mfr spec sheet (400-3000mm)", () => {
    expect(bigHeaderBeamWidthInRange.minIn).toBeCloseTo(15.75, 3);
    expect(bigHeaderBeamWidthInRange.maxIn).toBeCloseTo(118.125, 3);
  });

  it("sillHeaderHeightInRange matches the mfr spec sheet (424-850mm) and the sill default already fits", () => {
    expect(sillHeaderHeightInRange.minIn).toBeCloseTo(16.75, 3);
    expect(sillHeaderHeightInRange.maxIn).toBeCloseTo(33.5, 3);
    expect(sillDefaultHeightIn.value).toBeGreaterThanOrEqual(sillHeaderHeightInRange.minIn);
    expect(sillDefaultHeightIn.value).toBeLessThanOrEqual(sillHeaderHeightInRange.maxIn);
  });

  it("sillMinWidthIn follows the panel minimum, and carries BOTH figures it supersedes", () => {
    // Moved 23.625 -> 24 on 2026-09-24 (Building Integrity's own shop
    // minimum, superseding the manufacturer's 600mm), then 24 -> 15.5 on
    // 2026-11-28 (the panel's own depth). Both older, sourced figures have to
    // SURVIVE — a superseded provenance that gets deleted is
    // indistinguishable from a number nobody ever sourced, and a value that
    // has moved twice should read as having moved twice.
    expect(sillMinWidthIn.value).toBe(15.5);
    expect(sillMinWidthIn.status).toBe("confirmed");
    expect(sillMinWidthIn.note).toContain("600mm");
    expect(sillMinWidthIn.note).toContain("23.622");
    expect(sillMinWidthIn.note).toContain("2026-09-24");
    expect(sillMinWidthIn.note).toContain("2026-11-28");
    // His words and his axis, not a restatement of a number.
    expect(sillMinWidthIn.note).toContain("left to right elevation view");
    expect(sillMinWidthIn.note).toContain("panel depth is");
    // ⚠ A sill took the panel rule because a sill IS a short Standard Panel.
    // That reasoning is what carried the 2026-11-28 change across, so the two
    // must stay equal — if one moves alone, this is the test that says so.
    expect(sillMinWidthIn.value).toBe(fabricationMinPanelWidthIn.value);
  });

  it("fabricationMinPanelWidthIn is the PANEL DEPTH as of 2026-11-28, and keeps the 2ft figure it supersedes", () => {
    expect(fabricationMinPanelWidthIn.value).toBe(15.5);
    expect(fabricationMinPanelWidthIn.status).toBe("confirmed");
    // The note has to carry the AXIS, which is the part that was misread
    // once, and it has to be his words rather than a restatement of a number.
    expect(fabricationMinPanelWidthIn.note).toContain("left to right elevation view");
    // ⚠ BOTH dates: the rule that governs and the one it replaced. A note that
    // kept only the live date would read as if 15.5 had always been the answer.
    expect(fabricationMinPanelWidthIn.note).toContain("2026-11-28");
    expect(fabricationMinPanelWidthIn.note).toContain("2026-09-24");
    // The RULE, not just the number it currently evaluates to.
    expect(fabricationMinPanelWidthIn.note).toContain("panel depth is");
    expect(fabricationMinPanelWidthIn.note).toContain("box column");
  });

  it("⚠ the shop minimum, the corner panel and the default thickness are ONE number", () => {
    /* All three are "the panel's own depth": the minimum is it by Tommy's
       2026-11-28 rule, the corner panel is it so that a corner is square in
       plan (its own note), and the thickness default is where the number comes
       from. They were not all equal before 2026-11-28 — the minimum was 24 —
       and the consequence was that the app's OWN default corner panel was
       8.5in under its own fabrication floor, reported on every building with
       corners in the Review Log.

       ⚠ So this is not tidiness. If a future change moves one of the three, it
       either re-opens that contradiction or silently un-couples the minimum
       from the rule it is supposed to be. Moving all three together is the
       only safe edit, and `cornerPanelWidthIn`'s note says why: the corner
       width is what locks the wall and deck joint pitch together. */
    expect(fabricationMinPanelWidthIn.value).toBe(looseDensePackDefaultThicknessIn.value);
    expect(cornerPanelWidthIn.value).toBe(looseDensePackDefaultThicknessIn.value);
    // The depth the minimum tracks must be a thickness the project can be set
    // to, or the rule is anchored on a number no building ever has.
    expect(looseDensePackThicknessOptionsIn).toContain(fabricationMinPanelWidthIn.value);
  });

  it("⚠ the shop minimum is now BELOW the mfr floor, and that inversion is deliberate", () => {
    // The manufacturer's 400mm floor and Building Integrity's own shop
    // minimum are separate facts, kept separately. If this range's min ever
    // reads 15.5, a sourced number has been overwritten to record an
    // unrelated one.
    expect(panelWidthInRange.minIn).toBeCloseTo(15.75, 3);
    expect(panelWidthInRange.note).toContain("Mfr spec sheet");
    // ⚠ This asserted GREATER THAN until 2026-11-28, when the shop minimum
    // dropped from 24in to 15.5in and crossed under the mfr's 15.75in. The
    // ordering is asserted in the new direction rather than deleted, because
    // "BI's own shop capability outranks the mfr sheet for what BI
    // fabricates" is a standing rule (sillMinWidthIn's note states it), and
    // this quarter inch is the first place in the catalog where that rule is
    // visible in the numbers instead of only in prose. Nothing reads the mfr
    // floor — only its maxIn — so no panel between the two is refused.
    expect(fabricationMinPanelWidthIn.value).toBeLessThan(panelWidthInRange.minIn);
    expect(fabricationMinPanelWidthIn.value).toBeLessThan(panelWidthInRange.maxIn);
  });

  // -------------------------------------------------------------------------
  // THE ABSORB POLICY'S WHOLE FOUNDATION, ASSERTED DIRECTLY.
  //
  // The tiler (packages/geometry/src/tiling.ts) resolves a leftover one of two
  // ways:
  //   * SPLIT it across two panels — legal only if the parts total >= 2 x the
  //     fabrication minimum, since the smaller part is floor(total / 2);
  //   * ABSORB it into one wider panel — legal only if that panel is <= the
  //     catalog's width ceiling.
  // Those two conditions are complementary **only because the ceiling is
  // exactly twice the floor**. They overlap at precisely 48in and leave no
  // gap, which is why every wall length has a legal tiling and why Tommy's
  // "don't refuse the wall length" is survivable — there is no case left to
  // refuse.
  //
  // THE MARGIN IS ZERO. Raise the minimum to 25in, or lower the maximum to
  // 46in, and a band of wall lengths becomes genuinely untileable: neither
  // branch is legal and the tiler can only emit a panel the shop cannot
  // build. That failure is silent — it produces a plausible-looking cut list.
  // So the coupling is asserted here rather than trusted to a comment, and if
  // either number moves this test is the thing that fails.
  // -------------------------------------------------------------------------
  it("the width ceiling is at least twice the fabrication minimum — the absorb policy is total only because of this", () => {
    expect(panelWidthInRange.maxIn).toBeGreaterThanOrEqual(2 * fabricationMinPanelWidthIn.value);
  });

  it("spells out the complementarity: every leftover total is legal to split, to absorb, or to both", () => {
    // Walk every eighth from nothing up to twice the ceiling and check that at
    // least one of the two branches is available. This is the sweep form of
    // the assertion above — it fails for the same reasons, but it names the
    // first wall-length band that would have had no legal answer.
    const floorIn = fabricationMinPanelWidthIn.value;
    const ceilingIn = panelWidthInRange.maxIn;
    const orphans: number[] = [];
    for (let eighths = 0; eighths <= Math.round(2 * ceilingIn * 8); eighths++) {
      const totalIn = eighths / 8;
      const splitIsLegal = Math.floor(eighths / 2) / 8 >= floorIn;
      const absorbIsLegal = totalIn <= ceilingIn;
      // A total under the floor itself has nothing to absorb INTO either —
      // that is the residual case the plan sends to the Review Log, not a
      // hole in the policy.
      if (totalIn >= floorIn && !splitIsLegal && !absorbIsLegal) orphans.push(totalIn);
    }
    expect(orphans.slice(0, 5)).toEqual([]);
  });

  it("every ADU panel width is at or above the fabrication minimum — none of them trips it", () => {
    // Rogers-Sehorn ADU (job 26024), the acceptance test for Smearforn: the
    // real widths off the cut list. The 24in limit must not fire anywhere on
    // this job, and every width must be a whole eighth so it is typeable.
    const aduWidthsIn = [43, 41.5, 37.5, 35, 31.5, 30, 29.5, 28.5, 25.5, 24, 48];
    for (const widthIn of aduWidthsIn) {
      expect(widthIn).toBeGreaterThanOrEqual(fabricationMinPanelWidthIn.value);
      expect(widthIn).toBeLessThanOrEqual(panelWidthInRange.maxIn);
      expect(Math.abs(widthIn * 8 - Math.round(widthIn * 8))).toBeLessThan(1e-9);
    }
  });

  it("every range has a real, non-inverted min/max", () => {
    for (const range of [panelThicknessInRange, panelWidthInRange, panelHeightInRange, bigHeaderBeamWidthInRange, sillHeaderHeightInRange]) {
      expect(range.minIn).toBeLessThan(range.maxIn);
    }
  });
});

// ---------------------------------------------------------------------------
// The 1/8in grid's own premise, asserted rather than assumed.
//
// The wall panelizer quantizes every length onto a 1/8in grid so that a wall's
// panel widths sum exactly to the wall (see packages/geometry/src/eighths.ts).
// That guarantee silently degrades if any catalog dimension it builds on stops
// being a whole eighth — a value like 16.7in would put a fixed-width slot off
// the grid and there is no rounding rule downstream that can recover it. Every
// one of these was already a whole eighth before the grid existed; this is here
// so that stays true rather than being rediscovered later.
//
// Deliberately checked with an inline predicate rather than geometry's own
// `isWholeEighthIn`: packages/panel-catalog has no package dependencies and
// this assertion is not worth giving it one.
// ---------------------------------------------------------------------------
describe("catalog dimensions sit on the 1/8in grid", () => {
  const isWholeEighth = (valueIn: number) => Math.abs(valueIn * 8 - Math.round(valueIn * 8)) < 1e-9;

  const values: [string, number][] = [
    ["cornerPanelWidthIn", cornerPanelWidthIn.value],
    ["looseDensePackWidthIn (the 40in standard)", looseDensePackWidthIn.value],
    ["squareBalePanel.widthIn", squareBalePanel.widthIn],
    ["squareBalePanel.thicknessIn", squareBalePanel.thicknessIn],
    ["standardPanelHeightIn", standardPanelHeightIn.value],
    ["sillDefaultHeightIn", sillDefaultHeightIn.value],
    ["sillMinWidthIn", sillMinWidthIn.value],
    ["columnMinWidthIn", columnMinWidthIn],
    ["fabricationMinPanelWidthIn", fabricationMinPanelWidthIn.value],
    ["looseDensePackDefaultThicknessIn", looseDensePackDefaultThicknessIn.value],
    ["panelWidthInRange.minIn", panelWidthInRange.minIn],
    ["panelWidthInRange.maxIn", panelWidthInRange.maxIn],
    ["panelThicknessInRange.minIn", panelThicknessInRange.minIn],
    ["panelThicknessInRange.maxIn", panelThicknessInRange.maxIn],
    ["panelHeightInRange.minIn", panelHeightInRange.minIn],
    ["panelHeightInRange.maxIn", panelHeightInRange.maxIn],
    ["bigHeaderBeamWidthInRange.minIn", bigHeaderBeamWidthInRange.minIn],
    ["bigHeaderBeamWidthInRange.maxIn", bigHeaderBeamWidthInRange.maxIn],
    ["sillHeaderHeightInRange.minIn", sillHeaderHeightInRange.minIn],
    ["sillHeaderHeightInRange.maxIn", sillHeaderHeightInRange.maxIn],
    // Both of these bound an actual SLOT width, so they bear directly on the
    // sum invariant rather than only on validation messages.
    ["bigHeaderWidthInRange.minIn", bigHeaderWidthInRange.minIn],
    ["bigHeaderWidthInRange.maxIn", bigHeaderWidthInRange.maxIn],
    ["windowHeaderWidthInRange.minIn", windowHeaderWidthInRange.minIn],
    ["windowHeaderWidthInRange.maxIn", windowHeaderWidthInRange.maxIn],
  ];

  it.each(values)("%s is a whole number of eighths", (_name, valueIn) => {
    expect(isWholeEighth(valueIn)).toBe(true);
  });

  it("every selectable wall thickness is a whole eighth", () => {
    // These are subtracted from a wall's tiling length at a butt joint, so an
    // off-grid thickness would knock the whole wall's budget off the grid.
    for (const thicknessIn of looseDensePackThicknessOptionsIn) {
      expect(isWholeEighth(thicknessIn)).toBe(true);
    }
  });

  it("every standard window width is a whole eighth", () => {
    // A window is a fixed-width reservation the plain budget is measured
    // around; off-grid here means off-grid for every panel on that wall.
    for (const widthIn of standardWindowWidthsIn.value) {
      expect(isWholeEighth(widthIn)).toBe(true);
    }
  });

  it("the safety-gap board is a whole eighth, and matches tiling.ts's own copy", () => {
    // packages/geometry duplicates this as WIDE_SAFETY_GAP_WIDTH_IN rather than
    // importing it (geometry has no dependency on panel-catalog).
    expect(SAFETY_GAP_THICKNESS_IN).toBe(0.75);
    expect(isWholeEighth(SAFETY_GAP_THICKNESS_IN)).toBe(true);
  });

  it("so is the narrow tier, and both of them match safetyGapTwoTierRule", () => {
    expect(SAFETY_GAP_THIN_THICKNESS_IN).toBe(0.5);
    expect(isWholeEighth(SAFETY_GAP_THIN_THICKNESS_IN)).toBe(true);
    // The rule entry is the catalog's record of Tommy's decision; the two member
    // constants are what the builder uses. They may not disagree.
    expect(safetyGapTwoTierRule.wideThicknessIn).toBe(SAFETY_GAP_THICKNESS_IN);
    expect(safetyGapTwoTierRule.narrowThicknessIn).toBe(SAFETY_GAP_THIN_THICKNESS_IN);
    expect(isWholeEighth(safetyGapNarrowMaxRunLengthIn.value)).toBe(true);
  });
});

describe("safetyGapTwoTierRule — the two THICKNESSES, which are Tommy's own stated numbers", () => {
  it("is confirmed, not pending, and its note quotes him verbatim", () => {
    // Same standing as fabricationMinPanelWidthIn: a first-hand statement from
    // Building Integrity with a number and a unit, not a researched figure. See
    // the spec's "Provisional Values" convention.
    expect(safetyGapTwoTierRule.status).toBe("confirmed");
    expect(safetyGapTwoTierRule.note).toContain("once below the threshold");
    expect(safetyGapTwoTierRule.note).toContain("the safety gap is 1/2");
    expect(safetyGapTwoTierRule.note).toContain("2026-09-30");
  });

  it("covers ONLY the thicknesses, and says where the threshold's own status lives", () => {
    // ⚠ The split of 2026-10-01. One `status` used to cover three fields, two of
    // which Tommy stated and one of which he hedged. This entry must not grow the
    // threshold back, because a reader checking "is 144in confirmed?" would get
    // this entry's `confirmed` as the answer.
    expect("narrowMaxRunLengthIn" in safetyGapTwoTierRule).toBe(false);
    expect(safetyGapTwoTierRule.note).toContain("safetyGapNarrowMaxRunLengthIn");
  });
});

describe("safetyGapNarrowMaxRunLengthIn — the number he DID NOT state", () => {
  it("is pending, because his sentence hedged it: a question mark, a range, and a deferral", () => {
    // The whole reason this is its own entry. His words were "(of 12'? If it's
    // somewhere around 10-12' rn that's fine)" — so the BAND is his and the point
    // inside it is the app's pre-existing value that he accepted. Presenting that
    // as `confirmed` would read as "he said 144".
    expect(safetyGapNarrowMaxRunLengthIn.status).toBe("pending-BI-confirmation");
    expect(safetyGapNarrowMaxRunLengthIn.value).toBe(144);
    expect(safetyGapNarrowMaxRunLengthIn.note).toContain("ONE CHOICE INSIDE A BAND");
    expect(safetyGapNarrowMaxRunLengthIn.note).toContain("10-12");
  });

  it("says RUN rather than wall, which is the trap the old constant's name carried", () => {
    expect(safetyGapNarrowMaxRunLengthIn.note).toContain("RUN");
  });

  it("does not claim an engineering rationale for 12ft that nobody gave", () => {
    expect(safetyGapNarrowMaxRunLengthIn.note).toContain("no engineering rationale");
  });
});

/**
 * The lime binder, and the one thing that went wrong the LAST time it moved.
 *
 * On 2026-11-26 the binder changed from Type S to NHL in prose — the spec doc,
 * the research doc and the perm note — and `limePricePerBag` was left on its
 * Type S figure, so a lime-exterior project was quoted about 5x under on that
 * line for two days. The binder is a catalog value now, and the second test
 * here is the guard: the two must agree or the suite fails.
 */
describe("limePlasterBinder", () => {
  it("is Type S WITH A POZZOLAN, which is what Tommy actually mixes", () => {
    // 2026-11-29: *"I mix pozzalon into type S so I believe that it in a way
    // is supposed to set hydraulically."* Not a fourth change of mind — the
    // binder was always this, and the catalog had only ever recorded half of
    // it. ASTM C1707 specifies the blend as a pozzolanic hydraulic lime.
    expect(limePlasterBinder.value).toBe("type-s-with-pozzolan");
    expect(limePlasterBinder.status).toBe("confirmed");
    expect(limePlasterBinder.note).toContain("C1707");
    // His 2026-11-28 reason, which is what makes the shear rows irrelevant.
    expect(limePlasterBinder.note).toContain("just a finish coat");
    // And the superseded NHL decision is kept rather than deleted.
    expect(limePlasterBinder.note).toContain("we have to go with NHL");
  });

  it("⚠ keeps saying the pozzolan reaches no price, because it does not", () => {
    // The honest half of 2026-11-29. The mix ratios have four components and
    // pozzolan is not one of them, so a lime-plastered project is quoted
    // without an ingredient that goes into every batch. Delete this
    // expectation only when the Plaster Master actually prices it.
    expect(limePlasterBinder.note).toContain("NOT IN THE MIX MODEL AND NOT IN THE PRICE");
  });

  it("⚠ agrees with limePricePerBag, which is the defect that shipped last time", () => {
    const priceNote = plasterPriceDefaults.limePricePerBag.note;
    const price = plasterPriceDefaults.limePricePerBag.value;
    if (limePlasterBinder.value === "natural-hydraulic") {
      // US retail NHL 3.5 is ~$42-65 per 50lb-equivalent bag. If the default
      // ever moves to NHL, this fails until the price moves with it — on
      // purpose. Do not relax it; change the price.
      expect(priceNote.toUpperCase()).toContain("NHL");
      expect(price).toBeGreaterThanOrEqual(35);
    } else {
      // Both Type S binders buy the SAME 50lb bag of Type S mason's lime at
      // ~$8-20. ⚠ The pozzolan blend also buys a pozzolan, which this
      // number does not cover and must not pretend to — see the test below.
      expect(priceNote).toContain("mason's hydrated lime");
      expect(price).toBeGreaterThanOrEqual(8);
      expect(price).toBeLessThanOrEqual(20);
    }
  });

  it("records what the pozzolan did to the durability argument", () => {
    // It stood for three strides as the one argument against Type S, and it
    // was always about NEAT hydrated lime. The note must keep both halves:
    // that the question was about weathering rather than strength, and that
    // BI's actual mix largely answers it.
    expect(limePlasterBinder.note).toContain("DURABILITY, NOT STRENGTH");
    expect(limePlasterBinder.note).toContain("LARGELY ANSWERED");
    // What is left of it is proportion, not chemistry.
    expect(limePlasterBinder.note).toContain("proportion, not chemistry");
  });

  it("is a DEFAULT and says so, because 2026-11-29 made it switchable", () => {
    // *"It should be easy to switch, perhaps with a toggle to NHL."* A reader
    // of this value must not take it for the only answer the app can give.
    expect(limePlasterBinder.note).toContain("SWITCHABLE AS OF 2026-11-29");
    expect(limePlasterBinder.note).toContain("limePricePerBagByBinder");
  });
});

/**
 * **The price keyed by the binder**, which is the 2026-11-26 defect turned into
 * a shape that cannot repeat it: a `Record` over the binder union, so a third
 * lime would be a type error here until somebody priced it.
 *
 * The tests below are about the COUPLING, not the figures. The two numbers are
 * both placeholders and both allowed to move; what is not allowed is for the
 * binder and the price to stop agreeing.
 */
describe("limePricePerBagByBinder", () => {
  it("prices every binder, and the default binder is one of them", () => {
    // ⚠ This list grew on 2026-11-29 because the Record forced it to: the
    // binder union gained a member and nothing compiled until it was priced.
    // That is the whole point of keying the price by the binder.
    expect(Object.keys(limePricePerBagByBinder).sort()).toEqual([
      "natural-hydraulic",
      "type-s-hydrated",
      "type-s-with-pozzolan",
    ]);
    expect(limePricePerBagByBinder[limePlasterBinder.value]).toBeDefined();
  });

  it("⚠ does not let the pozzolan figures look settled while they are not", () => {
    // Tommy gave both the rule and a worked example on 2026-11-29 and they
    // disagree by 2x: 15% of 5 gal is 3 quarts, he said about 1.5. The rule
    // is encoded because he stated it flatly and hedged the quarts — but
    // the status must stay provisional until he picks one, and the note must
    // keep saying which is which. Do not promote these to "confirmed" on the
    // strength of the sentence alone.
    expect(plasterPozzolanFractionOfBinderVolume.value).toBe(0.15);
    expect(plasterPozzolanFractionOfBinderVolume.status).toBe("pending-BI-confirmation");
    expect(plasterPozzolanFractionOfBinderVolume.note).toContain("FACTOR OF TWO");
    expect(plasterPozzolanMaterial.value).toBe("metakaolin");
    expect(plasterPozzolanMaterial.status).toBe("pending-BI-confirmation");
    // His word, and it is load-bearing: not every batch is metakaolin.
    expect(plasterPozzolanMaterial.note).toContain("PRIMARILY");
  });

  it("⚠ keeps saying the denominator is the LIME, not the batch", () => {
    // The one reading that would be quietly catastrophic: 15% of total volume
    // instead of 15% of the lime is ~3.5x too much pozzolan on a 2.5:1 mix.
    expect(plasterPozzolanFractionOfBinderVolume.note).toContain("NOT THE BATCH");
  });

  it("⚠ prices the pozzolan blend as the SAME Type S bag, and says why", () => {
    // He still buys Type S by the 50lb bag; the pozzolan is a separate
    // material, not a dearer lime. Inflating this number to cover it would
    // bury a missing line item inside a wrong one.
    expect(limePricePerBagByBinder["type-s-with-pozzolan"]).toBe(
      limePricePerBagByBinder["type-s-hydrated"],
    );
  });

  it("⚠ reuses plasterPriceDefaults.limePricePerBag rather than copying it", () => {
    // Identity, not equality: the Plaster Master's own editable field starts
    // from plasterPriceDefaults, so a copy here would be a second number to
    // forget to change — the exact species of defect this map exists to
    // prevent.
    expect(limePricePerBagByBinder["type-s-hydrated"]).toBe(
      plasterPriceDefaults.limePricePerBag,
    );
  });

  it("⚠ keeps NHL materially dearer, which is what the toggle is choosing between", () => {
    // If these ever converged, the cost half of Tommy's 2026-11-28 argument
    // would have evaporated and the default would want revisiting. 2x is a
    // deliberately loose floor on a gap currently around 5x.
    const typeS = limePricePerBagByBinder["type-s-hydrated"].value;
    const nhl = limePricePerBagByBinder["natural-hydraulic"].value;
    expect(nhl).toBeGreaterThan(typeS * 2);
  });

  it("does not pass the NHL figure off as a quote anyone gave BI", () => {
    const nhl = limePricePerBagByBinder["natural-hydraulic"];
    expect(nhl.status).toBe("pending-BI-confirmation");
    expect(nhl.note).toContain("NOT a");
    // And it must keep saying the US premium is distribution rather than
    // grade, since that is what makes the number worth checking locally.
    expect(nhl.note).toContain("GEOGRAPHY, NOT GRADE");
  });
});
