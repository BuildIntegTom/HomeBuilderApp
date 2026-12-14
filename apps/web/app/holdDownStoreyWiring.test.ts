import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { computeHoldDownPreSpec } from "@building-integrity/calc-engine";
import { segmentIsCarriedBelow, wallShearSegments, type PanelSlot } from "@building-integrity/geometry";

/**
 * ⚠⚠ **The hold-down wiring lives inside a 1.3MB client component that no
 * test can import**, which is the same bind `footprintChangeSeam.test.ts`
 * and `wallScopeLifecycle.test.ts` are in. So the arithmetic is tested
 * against the real exported functions, and the WIRING is tested by reading
 * the source — a blunt instrument, but a correct module nobody calls is a
 * failure mode this repo has shipped before ([[per-wall-scope]]).
 */
const PAGE = readFileSync(join(__dirname, "page.tsx"), "utf8");

const slot = (type: PanelSlot["type"], widthIn: number): PanelSlot => ({ type, widthIn });

describe("⚠ the hold-down pre-spec is wired to every storey", () => {
  it("walks `stories`, not the ground floor's own slots", () => {
    const memo = PAGE.slice(PAGE.indexOf("const holdDownPreSpecs = useMemo"));
    const body = memo.slice(0, memo.indexOf("const holdDownPreSpecReviewEntries"));
    expect(body).toContain("stories.map");
    expect(body).toContain("shopDrawingsByStory");
    /* The ground-only source it replaced. Its absence here is the fix. */
    expect(body).not.toContain("baseWallSlots");
  });

  it("⚠⚠ reads each WALL's built height, not the storey's", () => {
    /* A dividing wall that carries the roof is built taller than the storey
       it stands on. Reading the storey height halved h/b on every such row
       of the Four-plex, while the dead load beside it was already right. */
    const memo = PAGE.slice(PAGE.indexOf("const holdDownPreSpecs = useMemo"));
    const body = memo.slice(0, memo.indexOf("const holdDownPreSpecReviewEntries"));
    expect(body).toContain("wallHeightInFor");
    expect(body).toContain("roofBearingModel");
    expect(body).toMatch(/wallShearSegments\(slots, wallHeightInFor\(/);
  });

  it("⚠ a wall that is drawn but not supplied gets no pre-spec", () => {
    const memo = PAGE.slice(PAGE.indexOf("const holdDownPreSpecs = useMemo"));
    const body = memo.slice(0, memo.indexOf("const holdDownPreSpecReviewEntries"));
    expect(body).toContain("excludedWallIds.has(wallId)");
  });

  it("⚠ the sheet is a FORMAL document, so Export PDF carries it", () => {
    /* A Review Log entry reaches no export at all, which is why the whole
       hold-down feature was invisible to the person it is written for. */
    expect(PAGE).toContain('{ id: "hold-down-uplift", label: "Hold-Downs & Uplift" }');
    const formal = PAGE.slice(PAGE.indexOf("const formalDocumentNoteIds"));
    expect(formal.slice(0, 400)).toContain('"hold-down-uplift"');
  });
});

describe("⚠ the arithmetic the wiring hands to the module", () => {
  /** A ground wall with a window in the middle, and an upper wall with none. */
  const ground: PanelSlot[] = [slot("standard", 48), slot("window", 48), slot("standard", 48)];
  const upper: PanelSlot[] = [slot("standard", 48), slot("standard", 48), slot("standard", 48)];

  it("an upper segment over a ground opening is reported as not reaching the base", () => {
    const below = wallShearSegments(ground, 120);
    const above = wallShearSegments(upper, 120);
    expect(above).toHaveLength(1);
    const seg = above[0]!;
    const continuousToBase = segmentIsCarriedBelow(below, seg.startIn, seg.endIn);
    expect(continuousToBase).toBe(false);
    const spec = computeHoldDownPreSpec({
      segmentId: "AB slots 0–2",
      widthIn: seg.widthIn,
      heightIn: 120,
      heightToBaseIn: 240,
      panelCount: seg.panelCount,
      deadLoadLb: 1200,
      storyLabel: "Second Story",
      continuousToBase,
    })!;
    expect(spec.continuousToBase).toBe(false);
    /* And the lever arm is the building's, not the storey's. */
    expect(spec.baseAspectRatio).toBeCloseTo(240 / seg.widthIn, 9);
  });

  it("⚠ the same wall unbroken below IS carried, so the two cases differ by the opening alone", () => {
    const below = wallShearSegments(upper, 120);
    const above = wallShearSegments(upper, 120);
    expect(segmentIsCarriedBelow(below, above[0]!.startIn, above[0]!.endIn)).toBe(true);
  });

  it("⚠ weight from above is shared by OVERLAP, so two storeys tiled differently still add up", () => {
    /* The share rule page.tsx applies: a slot's weight lands on a segment in
       proportion to how much of that slot is over it. Pinned here because
       the inline helper cannot be imported. */
    const shareOf = (span: { startIn: number; endIn: number; weightLb: number }, startIn: number, endIn: number) => {
      const widthIn = span.endIn - span.startIn;
      if (!(widthIn > 0)) return 0;
      return (span.weightLb * Math.max(0, Math.min(span.endIn, endIn) - Math.max(span.startIn, startIn))) / widthIn;
    };
    const upperSlot = { startIn: 24, endIn: 72, weightLb: 400 };
    /* Half of it sits over a segment running 0..48. */
    expect(shareOf(upperSlot, 0, 48)).toBeCloseTo(200, 9);
    /* All of it over a segment that contains it. */
    expect(shareOf(upperSlot, 0, 144)).toBeCloseTo(400, 9);
    /* None of it over a segment past its far edge. */
    expect(shareOf(upperSlot, 96, 144)).toBe(0);
    /* And a zero-width slot never divides by zero. */
    expect(shareOf({ startIn: 10, endIn: 10, weightLb: 50 }, 0, 48)).toBe(0);
  });
});
