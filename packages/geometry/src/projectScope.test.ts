import { describe, expect, it } from "vitest";
import {
  FULL_PROJECT_SCOPE,
  applyOpeningScopeToSlots,
  isOpeningSlotType,
  isPartialScope,
  resolveProjectScope,
  restoreOpeningsInSlots,
  slotsViolatingOpeningScope,
  suppressOpeningsInSlots,
} from "./projectScope";
import type { PanelSlot } from "./types";

/** A window carrying every opening field a window can carry, so the round
 *  trip is proved on a loaded slot rather than a bare one. */
const window48 = (): PanelSlot => ({
  type: "window",
  widthIn: 48,
  heightIn: 36,
  sillHeightIn: 30,
  anchorOffsetIn: 263.5,
  zones: [],
  lockedWidthIn: 48,
});

const door = (): PanelSlot => ({ type: "door", widthIn: 40, heightIn: 80 });
const standard = (widthIn = 48): PanelSlot => ({ type: "standard", widthIn });
const corner = (): PanelSlot => ({ type: "corner", widthIn: 15.5 });

describe("project scope defaults", () => {
  it("is everything on, because he said to keep the app's defaults", () => {
    expect(FULL_PROJECT_SCOPE).toEqual({ floorPanels: true, roofPanels: true, openings: true });
  });

  it("reads an absent scope as full scope, so no saved project changes meaning", () => {
    expect(resolveProjectScope(undefined)).toEqual(FULL_PROJECT_SCOPE);
    expect(isPartialScope(undefined)).toBe(false);
  });

  it("knows a partial scope when any one switch is off", () => {
    expect(isPartialScope({ ...FULL_PROJECT_SCOPE, floorPanels: false })).toBe(true);
    expect(isPartialScope({ ...FULL_PROJECT_SCOPE, roofPanels: false })).toBe(true);
    expect(isPartialScope({ ...FULL_PROJECT_SCOPE, openings: false })).toBe(true);
    expect(isPartialScope(FULL_PROJECT_SCOPE)).toBe(false);
  });

  it("covers window and door and NOT big-header, which is a beam", () => {
    expect(isOpeningSlotType("window")).toBe(true);
    expect(isOpeningSlotType("door")).toBe(true);
    expect(isOpeningSlotType("big-header")).toBe(false);
    expect(isOpeningSlotType("standard")).toBe(false);
  });
});

describe("suppressing openings", () => {
  it("turns a window into a standard panel of exactly the same width", () => {
    const [suppressed] = suppressOpeningsInSlots([window48()]);
    expect(suppressed!.type).toBe("standard");
    expect(suppressed!.widthIn).toBe(48);
  });

  it("keeps the wall length summing to the inch", () => {
    const wall = [corner(), window48(), standard(), door(), corner()];
    const before = wall.reduce((n, s) => n + s.widthIn, 0);
    const after = suppressOpeningsInSlots(wall).reduce((n, s) => n + s.widthIn, 0);
    expect(after).toBe(before);
  });

  it("leaves no opening anywhere for the 69 readers to find", () => {
    const wall = suppressOpeningsInSlots([corner(), window48(), standard(), door()]);
    expect(slotsViolatingOpeningScope(wall, false)).toEqual([]);
    expect(wall.some((s) => s.type === "window" || s.type === "door")).toBe(false);
  });

  it("carries no opening geometry on the panel that replaces it", () => {
    const [suppressed] = suppressOpeningsInSlots([window48()]);
    expect(suppressed!.heightIn).toBeUndefined();
    expect(suppressed!.sillHeightIn).toBeUndefined();
    expect(suppressed!.anchorOffsetIn).toBeUndefined();
  });

  it("does not touch panels that are not openings", () => {
    const wall = [corner(), standard(), { type: "braced", widthIn: 48 } as PanelSlot];
    expect(suppressOpeningsInSlots(wall)).toEqual(wall);
  });
});

describe("restoring openings", () => {
  it("puts a loaded window back field for field", () => {
    const original = window48();
    const back = restoreOpeningsInSlots(suppressOpeningsInSlots([original]));
    expect(back[0]).toEqual(original);
  });

  it("round-trips a whole wall unchanged", () => {
    const wall = [corner(), window48(), standard(), door(), standard(24), corner()];
    expect(restoreOpeningsInSlots(suppressOpeningsInSlots(wall))).toEqual(wall);
  });

  it("is a no-op on a wall that never saw the switch", () => {
    const wall = [corner(), window48(), standard()];
    expect(restoreOpeningsInSlots(wall)).toEqual(wall);
  });
});

describe("applying the switch repeatedly", () => {
  const wall = [corner(), window48(), standard(), door()];

  it("cannot double-wrap and lose the original", () => {
    const once = applyOpeningScopeToSlots(wall, false);
    const twice = applyOpeningScopeToSlots(once, false);
    expect(twice).toEqual(once);
    expect(applyOpeningScopeToSlots(twice, true)).toEqual(wall);
  });

  it("survives being flipped three times", () => {
    let slots = wall;
    for (let i = 0; i < 3; i++) {
      slots = applyOpeningScopeToSlots(slots, false);
      slots = applyOpeningScopeToSlots(slots, true);
    }
    expect(slots).toEqual(wall);
  });

  it("is idempotent in the on direction too", () => {
    expect(applyOpeningScopeToSlots(applyOpeningScopeToSlots(wall, true), true)).toEqual(wall);
  });
});

describe("the guard", () => {
  it("reports nothing while openings are on, whatever the wall holds", () => {
    expect(slotsViolatingOpeningScope([window48(), door()], true)).toEqual([]);
  });

  it("catches a window that got in after the switch went off", () => {
    const wall = [...suppressOpeningsInSlots([window48()]), window48()];
    expect(slotsViolatingOpeningScope(wall, false)).toHaveLength(1);
  });

  it("catches an opening hiding in secondaryType", () => {
    const sneaky: PanelSlot = { type: "standard", widthIn: 48, secondaryType: "window" };
    expect(slotsViolatingOpeningScope([sneaky], false)).toHaveLength(1);
  });
});
