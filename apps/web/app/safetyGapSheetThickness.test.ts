import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GABLE_SAFETY_GAP_WIDTH_IN,
  retile,
  safetyGapWidthForRunIn,
  type PanelSlot,
} from "@building-integrity/geometry";
import {
  buildSafetyGapMembers,
  safetyGapPlySpecFor,
  safetyGapSheetThicknessIn,
} from "@building-integrity/panel-catalog";
import { STARTER_TEMPLATES, footprintForPlan, type StarterPlan } from "./starterTemplates";

/**
 * ⚠⚠ **ONE PLYWOOD LIST FOR ALL THREE GAP KINDS.**
 *
 * > *"Safety gap / Wall Gap / deck Gap should all be the same plywood materials
 * > list. Obviously not exact same since the dimensions of the plywood are a
 * > little different. But yes they are all getting either 3/4 in or half inch
 * > plywood."* — Tommy, 2026-12-04
 *
 * He named the MATERIAL, not the threshold. So what this file pins is that
 * every gap's sheet comes out of the same two-entry list and that each one is
 * as thick as its own slot is wide — and, deliberately, that the GABLE gap's
 * flat 3/4in is NOT folded into the wall's two-tier rule, because that is a
 * separate open item he has not answered.
 */
describe("every safety gap's sheet comes from one two-entry plywood list", () => {
  it("the list has exactly two entries and the thickness picks between them", () => {
    expect(safetyGapSheetThicknessIn(0.75)).toBe(0.75);
    expect(safetyGapPlySpecFor(0.75)).toBe("3/4in_5ply_CDX");
    expect(safetyGapSheetThicknessIn(0.5)).toBe(0.5);
    expect(safetyGapPlySpecFor(0.5)).toBe("1/2in_3ply_CDX");
    /* The sheet is exactly as thick as the slot is wide, at both tiers — which
       is what makes "the sheet fits its own slot" a provable property rather
       than a coincidence of two constants that happen to agree. */
    for (const runIn of [96, 120, 144, 144.1, 192, 288]) {
      const widthIn = safetyGapWidthForRunIn(runIn);
      expect(safetyGapSheetThicknessIn(widthIn)).toBe(widthIn);
    }
  });

  it("a GABLE gap is a flat 3/4in and lands on the wide entry of the same list", () => {
    expect(GABLE_SAFETY_GAP_WIDTH_IN).toBe(0.75);
    expect(safetyGapSheetThicknessIn(GABLE_SAFETY_GAP_WIDTH_IN)).toBe(0.75);
    expect(safetyGapPlySpecFor(GABLE_SAFETY_GAP_WIDTH_IN)).toBe("3/4in_5ply_CDX");
  });

  it("the builder's 3/4in DEFAULT is the trap — a 1/2in slot must pass its width", () => {
    const defaulted = buildSafetyGapMembers(15.5, 96)[0]!;
    expect(defaulted.actualDimsIn.thicknessIn).toBe(0.75);
    const correct = buildSafetyGapMembers(15.5, 96, safetyGapSheetThicknessIn(0.5))[0]!;
    expect(correct.actualDimsIn.thicknessIn).toBe(0.5);
    expect(correct.plySpec).toBe("1/2in_3ply_CDX");
  });
});

/**
 * ⚠ **A SOURCE-TEXT ASSERTION, AND HERE IT IS THE ONLY GATE AVAILABLE.**
 * `membersForSlot` lives inside `Building3DView.tsx`, which pulls in
 * react-three-fiber and cannot be imported by a node test — no test in
 * `apps/web` imports that module at all. AGENTS.md's own prescription for a
 * value stranded inside an un-importable component is to pin it by the
 * RELATIONSHIP rather than leave it unpinned, so that is what these two do.
 *
 * They exist because the fix they guard was missed once already: `page.tsx`'s
 * own note claimed the two-tier thickness reached "the two places that build
 * members", and it reached the two inside `page.tsx` and neither of the two
 * here. Measured 2026-12-04: **16 wall gaps across 2 of the 9 Home tiles** were
 * drawn as a 3/4in sheet inside a 1/2in slot.
 */
describe("Building3DView passes each gap's own width (source-text, see note)", () => {
  const src = readFileSync(join(__dirname, "Building3DView.tsx"), "utf8");

  it("the WALL slot case derives the thickness from the slot", () => {
    const at = src.indexOf('case "safety-gap":');
    expect(at).toBeGreaterThan(0);
    const branch = src.slice(at, at + 1400);
    expect(branch).toContain("safetyGapSheetThicknessIn(slot.widthIn)");
  });

  it("⚠ the GABLE tile case deliberately does NOT — it is a different rule", () => {
    const at = src.indexOf("tile.isSafetyGap");
    expect(at).toBeGreaterThan(0);
    const branch = src.slice(at, at + 700);
    expect(branch).toContain("buildSafetyGapMembers(thicknessIn, tallerLocalIn)");
    /* No CALL — the word itself appears in that branch's own comment, which
       is there precisely to stop someone "aligning" it with the wall case. */
    expect(branch).not.toContain("safetyGapSheetThicknessIn(");
  });
});

/**
 * The non-vacuity figure for the paragraph above: if no template ever produced a
 * 1/2in gap, the fix would be unobservable and this file would be pinning
 * nothing. Two of the nine do.
 */
describe("1/2in wall gaps exist in real buildings", () => {
  it("counts them across every drawable Home tile", () => {
    const plans: { label: string; plan: StarterPlan }[] = STARTER_TEMPLATES.flatMap((t) =>
      t.options.map((o) => ({ label: `${t.id}/${o.id}`, plan: o.plan })),
    );
    let half = 0;
    let wide = 0;
    const tilesWithHalf: string[] = [];
    for (const { label, plan } of plans) {
      const { footprint: fp } = footprintForPlan(plan);
      const primary = new Set(fp.corners.map((c) => c.id));
      const slots: Record<string, PanelSlot[]> = retile(
        fp,
        fp.corners[0]!.id,
        primary,
        48,
        15.5,
        plan.thicknessIn ?? 15.5,
      );
      let hereHalf = 0;
      for (const list of Object.values(slots)) {
        for (const s of list) {
          if (s.type !== "safety-gap") continue;
          if (s.widthIn < 0.625) hereHalf++;
          else wide++;
        }
      }
      if (hereHalf > 0) tilesWithHalf.push(label);
      half += hereHalf;
    }
    expect(plans.length).toBe(9);
    expect(half).toBeGreaterThan(0);
    expect(wide).toBeGreaterThan(0);
    /* Measured 2026-12-04: 16 half-inch and 76 wide. Asserted as a floor rather
       than an equality — the window seeder is random by design, and a tile's
       own gap count is not what this file is about. */
    expect(half).toBeGreaterThanOrEqual(16);
    expect(tilesWithHalf).toContain("octagon/16");
  });
});
