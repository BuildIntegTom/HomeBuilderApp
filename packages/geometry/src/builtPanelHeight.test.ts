import { describe, expect, it } from "vitest";
import { builtPanelHeightInForSlot, type MidWallBeamGeometry } from "./index";

const beam = (
  heightIn: number,
  assemblyHeightIn: number,
  startSlotIndex: number,
  endSlotIndex: number,
): MidWallBeamGeometry => ({ heightIn, assemblyHeightIn, startSlotIndex, endSlotIndex });

const STORY = 108.625; // Coventry's own 9'-0⅝"
const BOX = 10.5; // 9x2 LVL + two 3/4in caps

describe("builtPanelHeightInForSlot — what the price may charge for", () => {
  it("an unbeamed slot is the whole storey, to the bit", () => {
    expect(builtPanelHeightInForSlot(0, STORY, [])).toBe(STORY);
  });

  it("a covering beam costs the slot exactly its assembly height", () => {
    expect(builtPanelHeightInForSlot(0, STORY, [beam(98.125, BOX, 0, 21)])).toBeCloseTo(STORY - BOX, 9);
  });

  it("⚠ a beam that does NOT cover this slot costs it nothing", () => {
    expect(builtPanelHeightInForSlot(5, STORY, [beam(98.125, BOX, 0, 2)])).toBe(STORY);
  });

  it("two stacked beams cost their two assemblies", () => {
    const h = builtPanelHeightInForSlot(0, STORY, [beam(40, BOX, 0, 9), beam(90, 12, 0, 9)]);
    expect(h).toBeCloseTo(STORY - BOX - 12, 9);
  });

  it("⚠ a beam flush with the top of the storey leaves no sliver band above it", () => {
    // 98.125 + 10.5 === 108.625 exactly: the ring beam Coventry uses.
    const bands = builtPanelHeightInForSlot(0, STORY, [beam(STORY - BOX, BOX, 0, 21)]);
    expect(bands).toBeCloseTo(98.125, 9);
  });

  it("a beam taller than the storey leaves nothing to charge for", () => {
    expect(builtPanelHeightInForSlot(0, STORY, [beam(0, 999, 0, 21)])).toBe(0);
  });

  it("never returns more than the storey, nor less than zero", () => {
    for (const h of [-50, 0, 37.5, 108.625, 500]) {
      for (const a of [0, 1, BOX, 400]) {
        const built = builtPanelHeightInForSlot(0, STORY, [beam(h, a, 0, 21)]);
        expect(built).toBeGreaterThanOrEqual(0);
        expect(built).toBeLessThanOrEqual(STORY);
      }
    }
  });

  it("⚠ Coventry's own case: 196.83ft of wall loses 172.2 sq ft of billable face", () => {
    const runFt = 2 * (68 + 16.5) + 2 * 13.916667;
    const lostFt = (STORY - builtPanelHeightInForSlot(0, STORY, [beam(98.125, BOX, 0, 99)])) / 12;
    expect(runFt * lostFt).toBeCloseTo(172.2, 1);
    expect(runFt * lostFt * 25).toBeCloseTo(4305.73, 1);
  });
});
