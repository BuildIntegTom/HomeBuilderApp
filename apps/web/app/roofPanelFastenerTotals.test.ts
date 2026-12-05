import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { retile, roofSpanFt, type PanelSlot } from "@building-integrity/geometry";
import { computeRoofPanelSeamFastenerWeight } from "@building-integrity/calc-engine";
import { decideRoofForm, seedWindowWidthsIn } from "@building-integrity/panel-catalog";
import { STARTER_TEMPLATES, footprintForPlan, type StarterPlan } from "./starterTemplates";
import { computeDeckPanelTakeoff, type DeckPanelTakeoffInput } from "./deckPanelTakeoff";

/**
 * ⚠⚠ **EVERY ROOF PANEL'S SCREWS, IN THE PROJECT FASTENERS TABLE AND ON THE
 * PANEL'S OWN SHEET — the gap `queue-2026-11-26-template-readiness.md`
 * Addendum 17 filed on 2026-11-29 and left deliberately unfixed.**
 *
 * > *"it should also be perscribed that the roof panels need to have grk's 18"
 * > on all the seams as well as a truss screw at each seam. so basically 4 per
 * > panel."* — Tommy, 2026-11-20
 *
 * From the day he said that until 2026-12-04, that schedule reached exactly
 * one reader: `computePanelWeightBreakdown`'s `fastenerWeightKg`. So a roof
 * panel's screws existed as a number of POUNDS and as nothing else — no count
 * on the panel's sheet, and nothing in the project Fasteners table, which
 * loops the wall panels, the jack studs and the cross-tilted row. A buyer
 * working from that table under-orders by the whole roof.
 *
 * ⚠ **What this file can and cannot reach.** `fastenerItemTotals` is a
 * `useMemo` inside a 1.3MB client component, so no test can import it. The
 * arithmetic it does is re-derived here from the REAL takeoff and pinned; the
 * WIRING — that the memo loops both roof families and that the schedule has
 * exactly one call site — is asserted against the source text, which is this
 * repo's existing answer for a value that only `page.tsx` can compute.
 */

const THICK_IN = 15.5;
const PITCH = 4;
const EAVE_FT = 10;

/** One Home tile, drawn the way the app draws it — the same helper
 *  `deckSafetyGapParts.test.ts` uses, so both files measure one building. */
const drawTemplate = (plan: StarterPlan) => {
  const { footprint } = footprintForPlan(plan);
  const thicknessIn = plan.thicknessIn ?? THICK_IN;
  const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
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
    leastAccessibleCorner: footprint.corners[0]!.id,
  };
  return computeDeckPanelTakeoff(input);
};

const plans = STARTER_TEMPLATES.flatMap((t) => t.options.map((o) => ({ label: `${t.id}/${o.id}`, plan: o.plan })));

const PAGE = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");

/** The memo, start to end, so an assertion about "inside the totals memo"
 *  cannot be satisfied by a match somewhere else in a 1.3MB file. */
const fastenerTotalsMemo = (() => {
  const start = PAGE.indexOf("const fastenerItemTotals = useMemo(() => {");
  expect(start).toBeGreaterThan(0);
  const end = PAGE.indexOf("return { items, totalWeightLb, unmodeledLabels:", start);
  expect(end).toBeGreaterThan(start);
  return PAGE.slice(start, end);
})();

describe("⚠⚠ a roof panel's screws reach the project fastener table", () => {
  it("⚠⚠ the TRUSS SCREW count is exactly 4 per installed roof panel, on every Home tile", () => {
    /* His own *"basically 4 per panel"*, which is the cheapest check there is
       on whether the table saw every panel: it is a flat multiple, so a
       missing group or a group counted once instead of per copy both show. */
    let tilesWithRoof = 0;
    for (const { label, plan } of plans) {
      const takeoff = drawTemplate(plan);
      const roofGroups = takeoff.groups.filter((g) => g.options.kind === "roof");
      const roofPanels = roofGroups.reduce((n, g) => n + g.instances.length, 0);
      if (roofPanels === 0) continue;
      tilesWithRoof += 1;

      const trussScrews = roofGroups.reduce((n, g) => {
        const items = computeRoofPanelSeamFastenerWeight(g.widthIn, g.spanIn).items;
        const truss = items.find((i) => i.label.startsWith("Truss screw"))!;
        return n + truss.count * g.instances.length;
      }, 0);
      expect(trussScrews, label).toEqual(4 * roofPanels);
    }
    /* ⚠ Not every tile has a deck roof — the two courtyards are ring roofs,
       whose panels come through `ringRoofFabricationGroups` instead, and the
       totals memo loops that list separately. */
    expect(tilesWithRoof).toBeGreaterThanOrEqual(5);
  });

  it("⚠⚠ the GRK count is per EDGE per copy, not per group — pinned on the Tiny House", () => {
    const takeoff = drawTemplate(STARTER_TEMPLATES.find((t) => t.id === "tiny-house")!.options[0]!.plan);
    const roofGroups = takeoff.groups.filter((g) => g.options.kind === "roof");
    const roofPanels = roofGroups.reduce((n, g) => n + g.instances.length, 0);

    /* Re-derived from his words rather than from the function: two long edges
       up the slope and two short ones across it, 18in o.c., a floor of one
       screw on an edge under the spacing. If this and
       `computeRoofPanelSeamFastenerWeight` ever disagree, one of them has
       stopped meaning *"grk's 18in on all the seams"*. */
    const perEdge = (edgeIn: number) => Math.max(1, Math.round(edgeIn / 18));
    const expectedGrk = roofGroups.reduce(
      (n, g) => n + (2 * perEdge(g.spanIn) + 2 * perEdge(g.widthIn)) * g.instances.length,
      0,
    );
    const actualGrk = roofGroups.reduce((n, g) => {
      const grk = computeRoofPanelSeamFastenerWeight(g.widthIn, g.spanIn).items.find((i) =>
        i.label.startsWith("4in GRK"),
      )!;
      return n + grk.count * g.instances.length;
    }, 0);

    expect(actualGrk).toEqual(expectedGrk);
    /* ⚠ **A GROUP IS NOT A PANEL.** The Tiny House's roof is a handful of
       drawings and many more panels, so a loop that forgot the copy count
       would under-count by a factor of several — which is exactly the shape
       of the omission being fixed, one list instead of none. */
    expect(roofGroups.length).toBeLessThan(roofPanels);
    expect(actualGrk).toBeGreaterThan(roofPanels * 4);
  });

  it("⚠⚠ the totals memo loops BOTH roof families, one copy per installed panel", () => {
    /* The deck roof, through the one keyed map both readers share. */
    expect(fastenerTotalsMemo).toContain("deckRoofFastenersByGroupKey.get(group.key)");
    expect(fastenerTotalsMemo).toContain("for (const group of deckPanelTakeoff.groups)");
    /* And the ring roof, which carries its own result on the group. */
    expect(fastenerTotalsMemo).toContain("for (const group of ringRoofFabricationGroups)");
    /* Per COPY in both cases, the same shape the cross-tilted row already
       used — three `instances.length` loops, no more and no fewer. */
    expect(fastenerTotalsMemo.match(/for \(let copy = 0; copy < group\.instances\.length; copy\+\+\)/g)).toHaveLength(
      3,
    );
  });

  it("⚠⚠ ONE call site per roof FAMILY, so no sheet and the table can disagree", () => {
    /* ⚠ The whole point of `deckRoofFastenersByGroupKey`. Before it, the
       weight breakdown called the schedule inline on a deck roof panel;
       adding a second caller for the table would have been two call sites
       with the SAME arguments, which is the drift this repo keeps finding
       (see the `export_seam` and `gable_roof_flush_junction` notes). The
       import line and the doc-comment mentions are not calls.

       ⚠ **TWO is the right number, not one**, and the first draft of this
       assertion had it wrong: a RING roof panel is a different part asked a
       different question — `meanWidthIn` and `lengthIn`, because neither end's
       width is that panel's width — so it is its own call. What must never
       appear is a THIRD. */
    const calls = PAGE.match(/computeRoofPanelSeamFastenerWeight\(/g) ?? [];
    expect(calls).toHaveLength(2);
    /* The deck roof's, inside the map both its readers look up. */
    expect(PAGE).toContain("byKey.set(group.key, computeRoofPanelSeamFastenerWeight(group.widthIn, group.spanIn))");
    /* The ring roof's, on the group its sheet and the table both read. */
    expect(PAGE).toContain("computeRoofPanelSeamFastenerWeight(group.meanWidthIn, group.lengthIn)");
    /* And nothing recomputes it beside the weight breakdown any more — the
       breakdown reads the hoisted result, which is what lets the sheet print
       the same screws it was weighed with. */
    expect(PAGE).toContain("fastenerWeightKg: fasteners === null ? null : fasteners.totalWeightKg,");
  });

  it("⚠⚠ a FLOOR panel is still absent rather than zero, and the table says so by name", () => {
    /* His convention, and this file's: `null` reads as *"nobody has said"*
       where 0 reads as *"no fasteners"* on a panel screwed together
       throughout. A floor panel has no schedule, so it belongs in the
       table's own not-modeled line rather than silently missing from it. */
    expect(fastenerTotalsMemo).toContain('unmodeledLabels.add("Floor panel")');
    expect(fastenerTotalsMemo).toContain('unmodeledLabels.add("Deck safety gap strip")');
    expect(fastenerTotalsMemo).toContain('group.options.kind === "floor"');
    /* Every tile with a deck has floor panels, so that line is never
       hypothetical. */
    for (const { label, plan } of plans) {
      const takeoff = drawTemplate(plan);
      expect(takeoff.groups.some((g) => g.options.kind === "floor"), label).toBe(true);
    }
  });

  it("⚠⚠ the deck sheet's two STALE sentences are gone, and only a floor panel claims no schedule", () => {
    /* ⚠⚠ **BOTH OF THESE CONTRADICTED THE TABLE A FEW INCHES ABOVE THEM**
       from 2026-11-20 to 2026-12-04, on one sheet that serves floor AND
       roof: the Weight checker printed a real fastener weight for every roof
       panel while the prose said no schedule existed and the shear note gave
       the missing schedule as its reason. `apps/web/AGENTS.md` records the
       family — *"when a comment and an assertion disagree, the COMMENT is the
       spec"* — and here the assertion was the right one. */
    expect(PAGE).not.toContain("no fastener\n          schedule exists for these panels");
    expect(PAGE).not.toContain(
      "A floor or roof panel's diaphragm value would come from its plywood lids and their nailing, and no nailing schedule has been given.",
    );
    /* What replaced them is conditioned on the panel's own kind. */
    expect(PAGE).toContain("no fastener schedule exists for a floor panel");
    expect(PAGE).toContain("no nailing schedule has been given for a floor panel");
    expect(PAGE).toContain("NOT for want of a nailing schedule");
  });

  it("⚠⚠ both roof sheets print the COUNT, and both name the screw they weighed", () => {
    /* A fitter needs to know four go in; a buyer needs the per-drawing
       multiple. Until 2026-12-04 both sheets ALSO had to warn that the pounds
       were low by four screws; now they name the product and say the figure
       errs high by its packaging instead. ⚠ The stale sentence must be gone
       from BOTH sheets — one sheet updated and one not is how a shop packet
       comes to contradict itself. */
    expect(PAGE.match(/Fasteners, per panel — \$\{group\.fasteners/g)).toHaveLength(2);
    expect(PAGE).not.toContain("LOW by four screws");
    expect(PAGE.match(/Simpson Strong-Drive SDWC T30/g)).toHaveLength(2);
    /* ⚠ And NEITHER sheet may still call the product pending: he confirmed
       the drive on 2026-12-04. What both must still say is that the WEIGHT
       comes from a pack figure that includes the box. */
    expect(PAGE).not.toContain("pending BI confirmation");
    expect(PAGE.match(/errs high/g)).toHaveLength(2);
    /* The deck sheet's list is gated on there being a schedule at all, so a
       FLOOR panel's sheet does not grow an empty Fasteners line. */
    expect(PAGE).toContain("{group.fasteners !== null && (");
  });

  it("⚠ the truss screw carries a real weight now, and the count did not move", () => {
    const items = computeRoofPanelSeamFastenerWeight(24, 150).items;
    const truss = items.find((i) => i.label.startsWith("Truss screw"))!;
    /* ⚠ THE COUNT IS THE PART THAT MUST NOT HAVE MOVED. Weighing a screw is
       not a reason for four per panel to become anything else, and his
       "basically 4 per panel" is the only authority for that number. */
    expect(truss.count).toEqual(4);
    expect(truss.unitWeightLb).toBeCloseTo(19.7 / 500, 12);
    expect(truss.totalWeightLb).toBeGreaterThan(0);
    expect(truss.label).toContain("SDWC T30");
    const grk = items.find((i) => i.label.startsWith("4in GRK"))!;
    expect(grk.totalWeightLb).toBeGreaterThan(0);
  });
});
