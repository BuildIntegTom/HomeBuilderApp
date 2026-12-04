import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { retile, roofSpanFt, type PanelSlot } from "@building-integrity/geometry";
import {
  SAFETY_GAP_NO_ENGINEERING_NOTE,
  SAFETY_GAP_THICKNESS_IN,
  SAFETY_GAP_THIN_THICKNESS_IN,
  decideRoofForm,
  panelTypes,
  safetyGapPlySpecFor,
  seedWindowWidthsIn,
} from "@building-integrity/panel-catalog";
import { STARTER_TEMPLATES, footprintForPlan, type StarterPlan } from "./starterTemplates";
import { computeDeckPanelTakeoff, type DeckPanelTakeoffInput } from "./deckPanelTakeoff";

/**
 * ⚠⚠ **STRIDE 2: A DECK SAFETY GAP IS A PART NOW, AND IT CARRIES NO
 * ENGINEERING VALUE — his 2026-12-04 instruction, both halves.**
 *
 * > *"When assembled the safety gap should have studs from other panels on
 * > either side of it. The safety gap is not necessarily for engineering
 * > because during install it may change to 1/2" or even 1/4" or no plywood
 * > depending on how tight the installers can be. No engineering values for
 * > safety gaps and with a note that says why please."* — Tommy
 *
 * `deckSafetyGapWiring.test.ts` already pins the PLACEMENT (that the gaps
 * exist, that the module grid did not move, that the panel count did not
 * change). What is new here is everything the strip itself brings: its sheet,
 * its placement in the world, the ground it claims back, and the absence of a
 * capacity figure.
 */

const THICK_IN = 15.5;
const PITCH = 4;
const EAVE_FT = 10;

/** One Home tile, drawn the way the app draws it — the same helper
 *  `deckSafetyGapWiring.test.ts` uses, deliberately unchanged so the two files
 *  are measuring the same buildings. */
const drawTemplate = (plan: StarterPlan, withGaps: boolean) => {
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
    ...(withGaps ? { leastAccessibleCorner: footprint.corners[0]!.id } : {}),
  };
  return computeDeckPanelTakeoff(input);
};

const plans = STARTER_TEMPLATES.flatMap((t) => t.options.map((o) => ({ label: `${t.id}/${o.id}`, plan: o.plan })));

/** ⚠ The one template whose coverage genuinely MOVES, and it is not a defect —
 *  see the restoration test for the measured mechanism. */
const DIAGONAL_BOTH_WAYS = "octagon-courtyard/default";

describe("⚠⚠ a deck safety gap's own plywood strip", () => {
  it("⚠⚠ every gap has at least one strip, and a COURTYARD splits one into two", () => {
    for (const { label, plan } of plans) {
      for (const gap of drawTemplate(plan, true).safetyGaps) {
        expect(gap.sheets.length, `${label} ${gap.name}`).toBeGreaterThan(0);
      }
    }
    /* ⚠⚠ **TWO GAPS, THREE STRIPS** on the Square Courtyard. A station
       through the ring crosses the outer wall, the ring, the open court, the
       ring again and the far wall — so the gap planned there is two separate
       strips, each reaching from an outer wall to a court wall, for exactly
       the reason one planned PANEL there is two real panels. A single strip
       laid straight across would be 12ft of plywood over a hole. */
    const court = drawTemplate(STARTER_TEMPLATES.find((t) => t.id === "square-courtyard")!.options[0]!.plan, true);
    expect(court.safetyGaps).toHaveLength(2);
    expect(court.safetyGaps.reduce((n, g) => n + g.sheets.length, 0)).toEqual(3);
    expect(court.safetyGaps.map((g) => g.sheets.length).sort()).toEqual([1, 2]);
    /* And the split one's two strips name themselves the way a split PANEL
       does — `F9` and `F9B`, no hyphen (his standing rule). */
    const split = court.safetyGapGroups.flatMap((g) => g.instances).filter((i) => i.name.endsWith("B"));
    expect(split).toHaveLength(1);
    expect(split[0]!.name).toMatch(/^F\d+B$/);

    /* ⚠⚠ **AND EACH STRIP REACHES ONLY ITS OWN SIDE OF THE COURT, which
       is the assertion a mutation run demanded.** Splitting the gap into two
       sheets is not enough on its own: forcing `gapTight` to false leaves two
       sheets with the SAME anchor, each cut to the full 480in envelope — two
       identical 40ft strips laid straight across a 16ft hole, and every count,
       coverage figure and name above still passes. So measure the envelope and
       the placement, not the sheet count.

       The run is 40ft; its two ring strips are 12ft each. */
    const gap = court.safetyGaps.find((g) => g.sheets.length === 2)!;
    const run = court.runs.find((r) => r.index === gap.runIndex)!;
    for (const sheet of gap.sheets) {
      expect(sheet.cutLengthIn, "a ring strip is not the whole envelope").toBeLessThan(run.spanIn - 1);
      expect(sheet.cutLengthIn).toBeGreaterThan(1);
    }
    /* Two different places along the span, and far enough apart that the court
       is between them rather than a rounding difference. */
    const alongFt = gap.sheets.map((sh) => sh.world.anchorX + sh.world.anchorZ);
    expect(Math.abs(alongFt[1]! - alongFt[0]!), "the two strips stand apart").toBeGreaterThan(10);
    /* Neither strip may reach into the other's: start + length, in span
       inches, must stop before the next one starts. */
    const starts = gap.sheets.map((sh, i) => ({ startIn: alongFt[i]! * 12, endIn: alongFt[i]! * 12 + sh.cutLengthIn }));
    starts.sort((a, b) => a.startIn - b.startIn);
    expect(starts[0]!.endIn, "the near strip stops before the far one begins").toBeLessThanOrEqual(
      starts[1]!.startIn + 1e-6,
    );
  });

  it("⚠⚠ the deck claims the same ground it did before gaps existed", () => {
    /* ⚠⚠ **THE WHOLE POINT OF GIVING A GAP ITS OWN COVERAGE.** Stride 1
       absorbed the gap's width out of its neighbour and claimed nothing for
       the gap, so every building's floor area FELL by one strip per gap — a
       silent price drop. A gap's coverage is now measured by the SAME
       trapezoid its neighbour's is, so the total returns to the pre-gap
       figure exactly. */
    for (const { label, plan } of plans) {
      const before = drawTemplate(plan, false);
      const after = drawTemplate(plan, true);
      const dRoof = after.coverageSqFt.roof - before.coverageSqFt.roof;
      expect(Math.abs(dRoof), `${label} roof`).toBeLessThan(1e-6);
      const dFloor = after.coverageSqFt.floor - before.coverageSqFt.floor;
      if (label === DIAGONAL_BOTH_WAYS) {
        /* ⚠ **THE ONE TEMPLATE THAT MOVES, AND IT IS ARITHMETIC RATHER THAN
           A DEFECT.** On the Octagon Courtyard BOTH boundaries at the gap's
           station are diagonal — the outer chamfer and the inner court wall —
           so sliding 3/4in of width about 24in along the run changes the
           trapezoid's own area. 0.75in x 24in x tan(22.5deg) / 144 is about
           0.05 sq ft, which is the order of what is measured. Bounded at a
           tenth of a square foot rather than asserted exactly, because the
           bound is the claim: on a 1,000+ sq ft building this is not a
           missing strip, and a missing strip would be whole square feet. */
        expect(Math.abs(dFloor), label).toBeLessThan(0.1);
        expect(Math.abs(dFloor), `${label} is the non-zero case on purpose`).toBeGreaterThan(1e-6);
      } else {
        expect(Math.abs(dFloor), `${label} floor`).toBeLessThan(1e-6);
      }
    }
  });

  it("⚠⚠ a gap is ALWAYS flanked by two panels' own framing", () => {
    /* ⚠⚠ **HIS OWN SENTENCE, ASSERTED: *"when assembled the safety gap should
       have studs from other panels on either side of it."*** It is also the
       argument for the gap carrying no capacity of its own — the load path
       either side of it is two real panels, which ARE counted. A gap that
       landed at a run's first or last slot would have framing on one side
       only, and would then be a hole in the deck's edge. */
    let checked = 0;
    for (const { label, plan } of plans) {
      const takeoff = drawTemplate(plan, true);
      for (const gap of takeoff.safetyGaps) {
        const siblings = takeoff.instances.filter((i) => i.runIndex === gap.runIndex);
        const before = siblings.some((i) => Math.abs(i.atIn + i.widthIn - gap.atIn) < 1e-6);
        const after = siblings.some((i) => Math.abs(i.atIn - (gap.atIn + gap.widthIn)) < 1e-6);
        expect(before, `${label} ${gap.name} has nothing before it`).toBe(true);
        expect(after, `${label} ${gap.name} has nothing after it`).toBe(true);
        checked++;
      }
    }
    expect(checked, "the sweep is not vacuous").toBeGreaterThan(20);
  });

  it("⚠ a strip stands IN its slot — its anchor is its neighbour's, one gap width along", () => {
    /* ⚠ The 3D half. A strip is placed by the SAME expression the panel beside
       it is (`placeDeckSegment` on a floor, the band origin on a roof), so the
       nearest panel anchor in the same run is exactly the gap's own width away
       — 3/4in or 1/2in, never a foot and never zero. A strip drawn on top of a
       panel, or out past the building, fails here.

       ⚠ The Octagon Courtyard is excluded from the DISTANCE, not from the
       test: its split strips take a tight envelope along the span at their own
       station, and the neighbour's tight envelope starts a few inches away
       because the chamfer there is diagonal. That is the strip being right
       about its own footprint, which the coverage test above measures. */
    for (const { label, plan } of plans) {
      if (label === DIAGONAL_BOTH_WAYS) continue;
      const takeoff = drawTemplate(plan, true);
      for (const group of takeoff.safetyGapGroups) {
        for (const inst of group.instances) {
          const nearestFt = Math.min(
            ...takeoff.instances
              .filter((i) => i.runIndex === inst.runIndex)
              .map((i) =>
                Math.hypot(
                  i.world.anchorX - inst.world.anchorX,
                  i.world.anchorZ - inst.world.anchorZ,
                  i.world.anchorYFt - inst.world.anchorYFt,
                ),
              ),
          );
          expect(nearestFt, `${label} ${inst.name}`).toBeCloseTo(group.thicknessIn / 12, 6);
        }
      }
    }
  });

  it("⚠ a strip's placement comes off the TAKEOFF, tilted with its own deck", () => {
    const tiny = drawTemplate({ shape: "rectangle", widthFt: 24, depthFt: 16 }, true);
    const floor = tiny.safetyGapGroups.flatMap((g) => g.instances).filter((i) => i.kind === "floor");
    const roof = tiny.safetyGapGroups.flatMap((g) => g.instances).filter((i) => i.kind === "roof");
    expect(floor).toHaveLength(1);
    expect(roof).toHaveLength(1);
    /* A floor lies flat at the datum the walls stand on; a roof strip is
       tipped by the pitch and sits a storey up. Both are the panel's own
       convention, read rather than re-derived. */
    expect(floor[0]!.world.tiltRad).toEqual(0);
    expect(floor[0]!.world.anchorYFt).toEqual(0);
    expect(roof[0]!.world.tiltRad).toBeGreaterThan(0);
    expect(roof[0]!.world.anchorYFt).toBeGreaterThan(EAVE_FT - 1);
  });

  it("⚠⚠ ONE plywood list for all three gap kinds — his 2026-12-04 ruling", () => {
    /* > *"Safety gap / Wall Gap / deck Gap should all be the same plywood
       > materials list. Obviously not exact same since the dimensions of the
       > plywood are a little different. But yes they are all getting either
       > 3/4 in or half inch plywood."* — Tommy

       Asserted through `safetyGapPlySpecFor`, the function a WALL gap already
       went through, rather than against two hand-written spec strings. */
    let wide = 0;
    let thin = 0;
    for (const { label, plan } of plans) {
      for (const group of drawTemplate(plan, true).safetyGapGroups) {
        expect([SAFETY_GAP_THICKNESS_IN, SAFETY_GAP_THIN_THICKNESS_IN], `${label} ${group.key}`).toContain(
          group.thicknessIn,
        );
        expect(group.plySpec, `${label} ${group.key}`).toEqual(safetyGapPlySpecFor(group.thicknessIn));
        if (group.thicknessIn === SAFETY_GAP_THICKNESS_IN) wide++;
        else thin++;
        /* The member is ONE sheet and nothing else — no stud, no plate, no
           girt. A gap that grew framing would have a capacity, which is the
           thing his instruction rules out. */
        expect(group.members).toHaveLength(1);
        expect(group.members[0]!.material).toEqual("plywood");
        expect(group.members[0]!.plySpec).toEqual(group.plySpec);
        /* ⚠ The strip's own three dimensions, in the deck panel's frame:
           thickness across the run, depth through the panel, cut length along
           the span. Same frame a WALL gap's sheet uses, which is why there is
           no second member shape. */
        expect(group.members[0]!.actualDimsIn).toEqual({
          thicknessIn: group.thicknessIn,
          widthIn: group.depthIn,
          lengthIn: group.cutLengthIn,
        });
      }
    }
    expect(wide, "the wide sheet is reached").toBeGreaterThan(0);
    /* ⚠⚠ **MEASURED: NO HOME TEMPLATE REACHES THE 1/2in TIER, and the
       first version of this test asserted that it did.** Every deck run on
       these nine tiles is a whole building side, and the narrowest of them is
       still over the 144in threshold — so the thin sheet is unreachable from
       the sweep above, which read `thin === 0`. That is NOT the wall gap's
       situation: `safetyGapSheetThickness.test.ts` counts sixteen half-inch
       WALL slots across two of the same nine tiles, because a wall run is one
       wall and a deck run is the building. Recorded rather than deleted, so
       nobody re-derives it. */
    expect(thin, "no Home template's deck run is 144in or less").toEqual(0);
    /* So the thin tier is swept on a building small enough to have one. A
       10 x 8 rectangle's long run is 120in, under the threshold. */
    const small = drawTemplate({ shape: "rectangle", widthFt: 10, depthFt: 8 }, true);
    const smallGroups = small.safetyGapGroups;
    expect(smallGroups.length, "a 10 x 8 building still takes gaps").toBeGreaterThan(0);
    for (const group of smallGroups) {
      expect(group.thicknessIn, group.key).toEqual(SAFETY_GAP_THIN_THICKNESS_IN);
      expect(group.plySpec, group.key).toEqual(safetyGapPlySpecFor(SAFETY_GAP_THIN_THICKNESS_IN));
      expect(group.plySpec).not.toEqual(safetyGapPlySpecFor(SAFETY_GAP_THICKNESS_IN));
    }
  });

  it("⚠⚠ NO ENGINEERING VALUES, with his reason attached to every group", () => {
    for (const { label, plan } of plans) {
      for (const group of drawTemplate(plan, true).safetyGapGroups) {
        expect(group.noEngineeringNote, label).toEqual(SAFETY_GAP_NO_ENGINEERING_NOTE);
      }
    }
    /* ⚠ The note is the REASON and not a disclaimer, so it has to say why —
       the install tolerance — and what carries the load instead. A note that
       only said "not engineered" would be the thing every other panel type's
       sheet already says. */
    expect(SAFETY_GAP_NO_ENGINEERING_NOTE).toContain("installers");
    expect(SAFETY_GAP_NO_ENGINEERING_NOTE).toContain("studs against both faces");
    expect(SAFETY_GAP_NO_ENGINEERING_NOTE).toContain("not in the panel count");
  });

  it("⚠⚠ the WALL gap's catalog entry carries the same reason, and is the ONLY confirmed one", () => {
    /* His instruction was about safety gaps, not only about deck ones. A wall
       gap's fabrication sheet used to read *"not yet modeled ... exists YET"*
       off a `pending-BI-confirmation` structural entry, which promises a
       capacity that is never coming.

       ⚠ `confirmed` here means the ABSENCE was confirmed. It is asserted as
       the only such entry in the catalog precisely so that reading `confirmed`
       as "a figure was confirmed" cannot spread: `PanelFabricationPage`
       branches on it. */
    const gap = panelTypes.find((t) => t.id === "safety-gap")!;
    expect(gap.loadBearingCapacity.status).toEqual("confirmed");
    expect(gap.shearValue.status).toEqual("confirmed");
    expect(gap.loadBearingCapacity.note).toEqual(SAFETY_GAP_NO_ENGINEERING_NOTE);
    expect(gap.shearValue.note).toEqual(SAFETY_GAP_NO_ENGINEERING_NOTE);
    const confirmed = panelTypes.filter(
      (t) => t.loadBearingCapacity.status === "confirmed" || t.shearValue.status === "confirmed",
    );
    expect(confirmed.map((t) => t.id)).toEqual(["safety-gap"]);
  });

  it("⚠ a gap is NOT in the panel count, in the export and in the 3D view alike", () => {
    /* ⚠ **A SOURCE-TEXT ASSERTION, because `page.tsx` cannot be imported by a
       test** (it is a 1.26MB client component pulling react-three-fiber). His
       2026-11-14 rule — *"those simply don't count as panels. But maybe they
       count as surface area!"* — reaches the export through exactly one flag,
       and the flag is cheap to delete by accident. */
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const family = page.slice(page.indexOf('panelType: "Deck safety gap"'));
    expect(family).not.toEqual("");
    expect(family.slice(0, 1200)).toContain("countsAsPanel: () => false");
    /* And the strips are DRAWN, which is the other half of stride 2 — the
       slot was 3/4in of empty air in the 3D view for one day. */
    const view = readFileSync(new URL("./Building3DView.tsx", import.meta.url), "utf8");
    expect(view).toContain("deckSafetyGapRenderData");
    expect(view).toContain("deckTakeoff.safetyGapGroups");
  });
});
