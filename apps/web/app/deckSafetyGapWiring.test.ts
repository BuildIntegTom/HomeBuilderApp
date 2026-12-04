import { describe, expect, it } from "vitest";
import {
  SAFETY_GAP_SPACING_TARGET_IN,
  SAFETY_GAP_SPACING_TOLERANCE_IN,
  buildRectangleFootprint,
  retile,
  roofSpanFt,
  safetyGapWidthForRunIn,
  type PanelSlot,
} from "@building-integrity/geometry";
import {
  DECK_SAFETY_GAP_NARROW_MAX_RUN_IN,
  DECK_SAFETY_GAP_SPACING_TARGET_IN,
  DECK_SAFETY_GAP_SPACING_TOLERANCE_IN,
  decideRoofForm,
  deckSafetyGapWidthForRunIn,
  seedWindowWidthsIn,
} from "@building-integrity/panel-catalog";
import { STARTER_TEMPLATES, footprintForPlan, type StarterPlan } from "./starterTemplates";
import { computeDeckPanelTakeoff, type DeckPanelTakeoffInput } from "./deckPanelTakeoff";

/**
 * ⚠⚠ **THE DECKS GET THE WALL'S OWN SAFETY GAPS — his 2026-11-26 ask,
 * answered *"Yes, floor and roof both."***
 *
 * `deckSafetyGaps.test.ts` pins the RULE against hand-written width lists.
 * What it cannot see is the wiring: whether a real building's decks actually
 * get gaps, whether the module grid the walls stack on survived them, and
 * whether the two packages' hand-kept copies of his figures still agree. That
 * is the lesson `AGENTS.md` records — **when a feature's value is "X now
 * reaches Y", assert it on the object Y receives.**
 */

const THICK_IN = 15.5;
const PITCH = 4;
const EAVE_FT = 10;

/** One Home tile, drawn the way the app draws it. */
const drawTemplate = (plan: StarterPlan, withGaps: boolean) => {
  const { footprint } = footprintForPlan(plan);
  const thicknessIn = plan.thicknessIn ?? THICK_IN;
  const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
  /* Fixed: the opening seeder is random by design. */
  const wallSlotsByWallId: Record<string, PanelSlot[]> = retile(
    footprint,
    footprint.corners[0]!.id,
    primaryCornerIds,
    48,
    THICK_IN,
    thicknessIn,
    { windowWidthsIn: seedWindowWidthsIn.value, randomFn: () => 0.5 },
    {},
    true,
  );
  const roofForm =
    decideRoofForm({ buildingWidthIn: roofSpanFt(footprint) * 12, pitchIn12: PITCH }).kind === "shed"
      ? "shed"
      : "peaked";
  const input: DeckPanelTakeoffInput = {
    footprint,
    depthIn: thicknessIn,
    fieldPanelWidthIn: 24,
    roofForm,
    roofPitchIn12: PITCH,
    roofEaveHeightFt: EAVE_FT,
    roofGableEndInsetIn: thicknessIn,
    wallSlotsByWallId,
    primaryCornerIds,
    /* ⚠ **The marker is what switches the gaps on.** With no least-accessible
       corner there is no end to place one against, and the run is planned
       exactly as it was before 2026-12-04 — which is what makes a clean
       before/after on one building possible at all. */
    ...(withGaps ? { leastAccessibleCorner: footprint.corners[0]!.id } : {}),
  };
  return computeDeckPanelTakeoff(input);
};

const plans = STARTER_TEMPLATES.flatMap((t) => t.options.map((o) => ({ label: `${t.id}/${o.id}`, plan: o.plan })));

describe("⚠⚠ a floor and a roof run carry safety gaps", () => {
  it("⚠⚠ the two packages' hand-kept copies of his figures still agree", () => {
    /* `packages/geometry` and `packages/panel-catalog` are SIBLINGS and
       neither depends on the other, so the deck rule holds its own copies of
       the wall's numbers — the same arrangement geometry already has for
       panel-catalog's 15.5in minimum. This is the test that stops the pair
       drifting silently, which a comment alone cannot. */
    expect(DECK_SAFETY_GAP_SPACING_TARGET_IN).toEqual(SAFETY_GAP_SPACING_TARGET_IN);
    expect(DECK_SAFETY_GAP_SPACING_TOLERANCE_IN).toEqual(SAFETY_GAP_SPACING_TOLERANCE_IN);
    /* And the two-tier width, swept either side of the 144in threshold
       through BOTH implementations rather than compared as constants. */
    for (const runIn of [0.125, 48, 143.875, 144, 144.125, 288, 663]) {
      expect(deckSafetyGapWidthForRunIn(runIn), `${runIn}in`).toEqual(safetyGapWidthForRunIn(runIn));
    }
    expect(DECK_SAFETY_GAP_NARROW_MAX_RUN_IN).toEqual(144);
  });

  it("⚠⚠ the Tiny House: both decks get one, at the same end of the building", () => {
    const takeoff = drawTemplate({ shape: "rectangle", widthFt: 24, depthFt: 16 }, true);
    const floor = takeoff.safetyGaps.filter((g) => g.kind === "floor");
    const roof = takeoff.safetyGaps.filter((g) => g.kind === "roof");
    expect(floor).toHaveLength(1);
    expect(roof).toHaveLength(1);
    expect(takeoff.safetyGapNotes).toEqual([]);
    /* ⚠ 288in and 257in are both over the 144in threshold, so both are 3/4in. */
    expect(floor[0]!.widthIn).toEqual(0.75);
    expect(roof[0]!.widthIn).toEqual(0.75);

    /* ⚠⚠ **THE SAME END OF THE BUILDING, which is the part that needed
       getting right.** A roof plane's run direction comes from its own
       winding, so on a shed the roof walks the axis backwards while the floor
       walks it forwards — the exact asymmetry `leftoverAtRunStart` was written
       for on 2026-12-02. Both gaps land in the far half of a 288in run. */
    const floorRun = takeoff.runs.find((r) => r.index === floor[0]!.runIndex)!;
    const roofRun = takeoff.runs.find((r) => r.index === roof[0]!.runIndex)!;
    expect(floor[0]!.atIn / floorRun.runIn).toBeGreaterThan(0.5);
    expect(roof[0]!.atIn / roofRun.runIn).toBeLessThan(0.5);
  });

  it("⚠ a 48ft run gets two and a 55ft run three — one per 24ft, measured", () => {
    const tank = drawTemplate(STARTER_TEMPLATES.find((t) => t.id === "the-tank")!.options[0]!.plan, true);
    const tankFloor = tank.safetyGaps.filter((g) => g.kind === "floor");
    expect(tankFloor).toHaveLength(2);
    const apartIn = Math.abs(tankFloor[1]!.atIn - tankFloor[0]!.atIn);
    expect(Math.abs(apartIn - SAFETY_GAP_SPACING_TARGET_IN)).toBeLessThanOrEqual(SAFETY_GAP_SPACING_TOLERANCE_IN);

    const cindy = drawTemplate(STARTER_TEMPLATES.find((t) => t.id === "the-cindy")!.options[0]!.plan, true);
    expect(cindy.safetyGaps.filter((g) => g.kind === "floor")).toHaveLength(3);
  });

  describe("⚠⚠ and the module grid the walls stack on does not move", () => {
    it.each(plans)("$label", ({ plan }) => {
      const before = drawTemplate(plan, false);
      const after = drawTemplate(plan, true);
      const fmt = (v: readonly number[]) => v.map((n) => n.toFixed(4)).join(",");

      /* ⚠⚠ **THE WHOLE ARGUMENT FOR A DECK GAP, asserted.** A gap added to a
         run would lengthen it and push every seam after it off the 24in
         module; a gap ABSORBED from its neighbour occupies no module at all.
         His own 2026-12-02 choice is what makes this line able to pass. */
      expect(fmt(after.seamStationsIn.x), "x stations moved").toEqual(fmt(before.seamStationsIn.x));
      expect(fmt(after.seamStationsIn.y), "y stations moved").toEqual(fmt(before.seamStationsIn.y));

      /* ⚠ A gap is not a panel: the panel COUNT is unchanged too. One planned
         panel becomes (narrower panel + gap), and the gap is then skipped. */
      expect(after.instances.length).toEqual(before.instances.length);

      /* ⚠ And the run is still the run, to the eighth — the conservation the
         stations above depend on, read off each run's own width list. */
      for (const run of after.runs) {
        const sumIn = run.plan.instances.reduce((total, i) => total + i.widthIn, 0);
        expect(Math.abs(sumIn - run.runIn), `${run.kind} run ${run.index}`).toBeLessThanOrEqual(1 / 8);
      }
    });

    it("⚠ the sweep is not vacuous — the tiles really do get gaps", () => {
      const total = plans.reduce((n, { plan }) => n + drawTemplate(plan, true).safetyGaps.length, 0);
      expect(total).toBeGreaterThan(20);
    });
  });

  it("⚠ no deck gap is ever below the narrow width or above the wide one", () => {
    for (const { label, plan } of plans) {
      for (const gap of drawTemplate(plan, true).safetyGaps) {
        expect([0.5, 0.75], `${label} ${gap.name}`).toContain(gap.widthIn);
      }
    }
  });

  it("⚠ a building with no least-accessible corner gets NO gaps, byte for byte", () => {
    /* The guarantee that every project saved before this rule opens exactly
       as it did. The marker is the switch. */
    const footprint = buildRectangleFootprint(24, 16);
    const bare = computeDeckPanelTakeoff({
      footprint,
      depthIn: THICK_IN,
      fieldPanelWidthIn: 24,
      roofForm: "shed",
      roofPitchIn12: PITCH,
      roofEaveHeightFt: EAVE_FT,
      roofGableEndInsetIn: THICK_IN,
    });
    expect(bare.safetyGaps).toEqual([]);
    expect(bare.safetyGapNotes).toEqual([]);
    expect(bare.runs.every((r) => r.plan.instances.every((i) => i.role !== "safety-gap"))).toBe(true);
  });
});
