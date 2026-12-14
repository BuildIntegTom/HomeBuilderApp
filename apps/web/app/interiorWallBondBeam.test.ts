import { describe, expect, it } from "vitest";
import { addInteriorWalls, buildRectangleFootprint, isInteriorWallPlanRefusal, planInteriorWallSpans, type Footprint, type PanelSlot } from "@building-integrity/geometry";
import { allPanelInstances } from "./panelInstances";

/**
 * ⚠ **A BOND BEAM ON AN INTERIOR WALL — 2026-12-09, for Coventry's ring beam.**
 *
 * The control has been on an interior wall's own Elevation view since B34 and
 * `allPanelInstances` read `[]` for it, so the beam was DRAWN and the panels
 * under it were not split: no joint, no second panel, no weight, no price.
 * These pin both halves — that an unbeamed interior wall is untouched, and
 * that a beamed one bands like any outline wall.
 */

const THICKNESS_IN = 15.5;
const STORY_HEIGHT_IN = 120;

function withOneInteriorWall(): { fp: Footprint; wallId: string } {
  const base = buildRectangleFootprint(30, 20);
  const plan = planInteriorWallSpans(base, THICKNESS_IN, { axis: "y", atFt: 15 }, THICKNESS_IN);
  if (isInteriorWallPlanRefusal(plan)) throw new Error(plan.message);
  const fp = addInteriorWalls(base, plan.spans);
  return { fp, wallId: fp.interiorWalls![0]!.id };
}

const SLOTS: PanelSlot[] = [
  { type: "standard", widthIn: 48 },
  { type: "standard", widthIn: 48 },
];

/** Full-width, 60in up, 11in deep — the same fixture the outline's own beam
 *  tests use, so the two are comparable by eye. */
const FULL_WIDTH_BEAM = { heightIn: 60, assemblyHeightIn: 11, startSlotIndex: 0, endSlotIndex: 2 };

describe("an interior wall with no bond beam is exactly what it always was", () => {
  it("one instance per slot, and no heightOverrideIn on any of them", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {});
    const mine = instances.filter((i) => i.wallId === wallId);
    expect(mine).toHaveLength(2);
    for (const inst of mine) {
      expect(inst.heightOverrideIn).toBeUndefined();
      expect(inst.midWallBandIndex).toBeUndefined();
    }
  });

  it("and the same when storyHeightIn is not given at all", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48);
    expect(instances.filter((i) => i.wallId === wallId)).toHaveLength(2);
  });
});

describe("⚠ a bond beam on an interior wall BANDS it — this is what was missing", () => {
  it("every slot becomes two panels, below and above", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {
      [wallId]: [FULL_WIDTH_BEAM],
    });
    const mine = instances.filter((i) => i.wallId === wallId);
    expect(mine).toHaveLength(4);
    expect(mine.filter((i) => i.midWallBandIndex === 0)).toHaveLength(2);
    expect(mine.filter((i) => i.midWallBandIndex === 1)).toHaveLength(2);
  });

  it("the two band heights are the story less the beam, and they add up", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {
      [wallId]: [FULL_WIDTH_BEAM],
    });
    const mine = instances.filter((i) => i.wallId === wallId);
    const below = mine.filter((i) => i.midWallBandIndex === 0);
    const above = mine.filter((i) => i.midWallBandIndex === 1);
    for (const inst of below) expect(inst.heightOverrideIn).toBe(60);
    for (const inst of above) expect(inst.heightOverrideIn).toBe(49);
    /* 60 + 11 + 49 = 120. A band that did not add up would be a wall priced
       for more or less height than it has. */
    expect(60 + FULL_WIDTH_BEAM.assemblyHeightIn + 49).toBe(STORY_HEIGHT_IN);
  });

  it("a beam over ONE slot leaves its neighbour a single panel", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {
      [wallId]: [{ ...FULL_WIDTH_BEAM, startSlotIndex: 0, endSlotIndex: 1 }],
    });
    const mine = instances.filter((i) => i.wallId === wallId);
    expect(mine.filter((i) => i.slotIndexInWall === 0)).toHaveLength(2);
    expect(mine.filter((i) => i.slotIndexInWall === 1)).toHaveLength(1);
  });

  it("an OPEN slot under a beam still fabricates nothing — a framed void is a void in every band", () => {
    const { fp, wallId } = withOneInteriorWall();
    const slots: PanelSlot[] = [{ type: "open", widthIn: 48 }, { type: "standard", widthIn: 48 }];
    const instances = allPanelInstances(fp, { [wallId]: slots }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {
      [wallId]: [FULL_WIDTH_BEAM],
    });
    const mine = instances.filter((i) => i.wallId === wallId);
    expect(mine.every((i) => i.slotIndexInWall === 1)).toBe(true);
    expect(mine).toHaveLength(2);
  });

  it("a beam on ANOTHER wall does not band this one", () => {
    const { fp, wallId } = withOneInteriorWall();
    const instances = allPanelInstances(fp, { [wallId]: SLOTS }, 48, "plywood", undefined, undefined, STORY_HEIGHT_IN, {
      AB: [FULL_WIDTH_BEAM],
    });
    expect(instances.filter((i) => i.wallId === wallId)).toHaveLength(2);
  });
});
