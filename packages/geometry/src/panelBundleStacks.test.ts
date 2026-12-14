import { describe, expect, it } from "vitest";
import {
  computeTruckLoads,
  computeTruckLoadsFromStacks,
  packBundlesIntoStacks,
  type PanelGroup,
  type PanelStack,
  type StackableBundle,
  type TruckDims,
  type TruckLoad,
} from "./truckLoads";

/* The trailer's own view of a bundle (`packBundlesIntoStacks`), and the
   lane/row packer reached directly (`computeTruckLoadsFromStacks`).

   ⚠ These exist because of his 2026-12-14 call: *"I am not tied to how the
   app has previously bundled up/stacked panels — what we are doing now
   should change shipping arrangements because shipping is based on bundles
   and we just defined bundles."* A strapped bundle is the unit of freight;
   the trailer stacks whole bundles on top of each other, never splitting
   one. See `packBundlesIntoStacks`' own doc comment for the two levels. */

/** A 3-panel bundle of uniform-thickness panels, the default shape. */
function bundleOf(number: number, ids: string[], thicknessEachIn: number, widthIn = 48, heightIn = 96): StackableBundle {
  return {
    number,
    panelIds: ids,
    panelThicknessesIn: ids.map(() => thicknessEachIn),
    widthIn,
    heightIn,
    thicknessIn: ids.length * thicknessEachIn,
  };
}

const TRUCK: TruckDims = { lengthIn: 600, widthIn: 100, heightIn: 108 };

describe("packBundlesIntoStacks", () => {
  it("stacks whole bundles on top of each other up to the trailer's own clear height", () => {
    // 108in - 2x3in buffer = 102in usable. A 3-panel bundle of 15.5in panels
    // is 46.5in, so two fit (93in) and a third would be 139.5in.
    const bundles = [1, 2, 3, 4].map((n) => bundleOf(n, [`A${n}`, `B${n}`, `C${n}`], 15.5));
    const stacks = packBundlesIntoStacks(bundles, 108, 3);
    expect(stacks).toHaveLength(2);
    expect(stacks[0]!.panelIds).toEqual(["A1", "B1", "C1", "A2", "B2", "C2"]);
    expect(stacks[1]!.panelIds).toEqual(["A3", "B3", "C3", "A4", "B4", "C4"]);
    expect(stacks[0]!.thicknessIn).toBeCloseTo(93, 6);
  });

  it("never splits one bundle across two stacks", () => {
    // 3 bundles of 46.5in each into a 102in envelope: 2 fit, the third opens
    // a new column rather than putting 1 of its panels on the first.
    const bundles = [1, 2, 3].map((n) => bundleOf(n, [`A${n}`, `B${n}`, `C${n}`], 15.5));
    const stacks = packBundlesIntoStacks(bundles, 108, 3);
    expect(stacks).toHaveLength(2);
    expect(stacks[0]!.panelIds).toHaveLength(6);
    expect(stacks[1]!.panelIds).toEqual(["A3", "B3", "C3"]);
  });

  it("keeps install order: columns in bundle order, panels top first", () => {
    const bundles = [
      bundleOf(1, ["step1", "step2"], 15.5),
      bundleOf(2, ["step3", "step4"], 15.5),
      bundleOf(3, ["step5", "step6"], 15.5),
    ];
    const stacks = packBundlesIntoStacks(bundles, 108, 3);
    expect(stacks.flatMap((s) => s.panelIds)).toEqual(["step1", "step2", "step3", "step4", "step5", "step6"]);
  });

  it("refuses a bundle that would go UNDER one more than 10% bigger than itself", () => {
    // A column fills downward, so the second bundle is the new bottom and has
    // to carry the first. Half the width cannot. Tommy: "smaller panels can
    // always be on top of bigger panels, just not under."
    const wide = bundleOf(1, ["W1", "W2"], 15.5, 48);
    const narrow = bundleOf(2, ["N1", "N2"], 15.5, 24);
    const stacks = packBundlesIntoStacks([wide, narrow], 108, 3);
    expect(stacks).toHaveLength(2);
    expect(stacks[0]!.panelIds).toEqual(["W1", "W2"]);
    expect(stacks[1]!.panelIds).toEqual(["N1", "N2"]);
  });

  it("allows a BIGGER bundle underneath a smaller one — no overhang, always safe", () => {
    // ⚠ The same two bundles the other way round. A symmetric width band
    // refused this and cost a whole truck on a Tiny House.
    const narrow = bundleOf(1, ["N1", "N2"], 15.5, 24, 48);
    const wide = bundleOf(2, ["W1", "W2"], 15.5, 48, 96);
    const stacks = packBundlesIntoStacks([narrow, wide], 108, 3);
    expect(stacks).toHaveLength(1);
    expect(stacks[0]!.panelIds).toEqual(["N1", "N2", "W1", "W2"]);
    expect(stacks[0]!.widthIn).toBe(48);
  });

  it("refuses a shallower bundle under a deeper one, not just a narrower one", () => {
    const deep = bundleOf(1, ["D1"], 15.5, 48, 120);
    const shallow = bundleOf(2, ["S1"], 15.5, 48, 48);
    expect(packBundlesIntoStacks([deep, shallow], 108, 3)).toHaveLength(2);
  });

  it("ships a bundle thicker on its own than the trailer, alone in its own column", () => {
    // 8 x 15.5in = 124in, past the 102in envelope. It must still ship.
    const tall = bundleOf(1, ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8"], 15.5);
    const stacks = packBundlesIntoStacks([tall, bundleOf(2, ["X1"], 15.5)], 108, 3);
    expect(stacks).toHaveLength(2);
    expect(stacks[0]!.panelIds).toHaveLength(8);
    expect(stacks[1]!.panelIds).toEqual(["X1"]);
  });

  it("carries each panel's own thickness, since a column's panels are no longer one depth", () => {
    // A wall bundle (15.5in panels) and a floor bundle (7.25in strips) in one column.
    const wall: StackableBundle = {
      number: 1,
      panelIds: ["N1", "N2"],
      panelThicknessesIn: [15.5, 15.5],
      widthIn: 48,
      heightIn: 96,
      thicknessIn: 31,
    };
    const floor: StackableBundle = {
      number: 2,
      panelIds: ["F1", "F2"],
      panelThicknessesIn: [7.25, 7.25],
      widthIn: 48,
      heightIn: 96,
      thicknessIn: 14.5,
    };
    const stacks = packBundlesIntoStacks([wall, floor], 108, 3);
    expect(stacks).toHaveLength(1);
    expect(stacks[0]!.panelThicknessesIn).toEqual([15.5, 15.5, 7.25, 7.25]);
    expect(stacks[0]!.thicknessIn).toBeCloseTo(45.5, 6);
  });

  it("takes the column's footprint from its widest and deepest member", () => {
    const a = bundleOf(1, ["A"], 15.5, 48, 96);
    const b = bundleOf(2, ["B"], 15.5, 46, 110);
    const stacks = packBundlesIntoStacks([a, b], 108, 3);
    expect(stacks).toHaveLength(1);
    expect(stacks[0]!.widthIn).toBe(48);
    expect(stacks[0]!.heightIn).toBe(110);
  });

  it("skips an empty bundle instead of emitting an empty column", () => {
    const empty: StackableBundle = { number: 1, panelIds: [], panelThicknessesIn: [], widthIn: 48, heightIn: 96, thicknessIn: 0 };
    expect(packBundlesIntoStacks([empty], 108, 3)).toEqual([]);
    expect(packBundlesIntoStacks([], 108, 3)).toEqual([]);
  });
});

describe("computeTruckLoadsFromStacks", () => {
  const allStacksIn = (load: TruckLoad): PanelStack[] => load.rows.flatMap((row) => row.flatMap((lane) => lane.stacks));

  it("packs already-built stacks into lanes, rows and trailers", () => {
    const stacks: PanelStack[] = [1, 2, 3].map((n) => ({
      panelIds: [`P${n}`],
      widthIn: 48,
      heightIn: 96,
      thicknessIn: 15.5,
    }));
    const loads = computeTruckLoadsFromStacks(stacks, TRUCK, 3);
    expect(loads).toHaveLength(1);
    expect(loads[0]!.rows.length).toBeGreaterThan(0);
    expect(loads.flatMap((l) => allStacksIn(l))).toHaveLength(3);
  });

  it("returns no loads at all for no stacks", () => {
    expect(computeTruckLoadsFromStacks([], TRUCK, 3)).toEqual([]);
  });

  /* ⚠ The split on 2026-12-14 must not have moved a single panel for the
     callers that still chunk by group — `computeTruckLoads` now delegates
     its whole second half here, so this pins that the delegation is
     byte-for-byte the old behaviour. */
  it("is exactly what computeTruckLoads does after chunking — same panels, same rows", () => {
    const panels = Array.from({ length: 14 }, (_, i) => ({ id: `N${i + 1}`, widthIn: 48, heightIn: 96 }));
    const groups: PanelGroup[] = [{ panels, thicknessIn: 15.5, defaultHeightIn: 96 }];
    const viaGroups = computeTruckLoads(groups, TRUCK, 3);
    const viaStacks = computeTruckLoadsFromStacks(
      // Same chunking computeTruckLoads applies: floor((108 - 6) / 15.5) = 6 per stack.
      [panels.slice(0, 6), panels.slice(6, 12), panels.slice(12)].map((group) => ({
        panelIds: group.map((p) => p.id),
        widthIn: 48,
        heightIn: 96,
        thicknessIn: 15.5,
      })),
      TRUCK,
      3,
    );
    expect(viaStacks.map((l) => allStacksIn(l).map((s) => s.panelIds))).toEqual(viaGroups.map((l) => allStacksIn(l).map((s) => s.panelIds)));
  });
});
