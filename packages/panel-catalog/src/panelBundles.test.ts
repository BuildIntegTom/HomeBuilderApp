import { describe, expect, it } from "vitest";

import {
  BUNDLE_HEIGHT_DEFAULT,
  BUNDLE_HEIGHT_MAX,
  BUNDLE_HEIGHT_MIN,
  bundleNumberByPanelKey,
  bundleablePanelsFromAssemblies,
  clampBundleHeight,
  bundleFreight,
  bundleFreightList,
  computePanelBundles,
  type BundleablePanel,
} from "./panelBundles";
import { panelKey } from "./panelKey";

/** A full-size wall panel: 48 x 96, so one layer's capacity is 4608 sq in. */
function p(over: Partial<BundleablePanel> & { step: number }): BundleablePanel {
  return {
    key: `k${over.step}`,
    name: `N${over.step}`,
    family: "Wall panel",
    phase: "wall",
    storyIndex: 0,
    widthIn: 48,
    heightIn: 96,
    depthIn: 15.5,
    ...over,
  };
}

const panelsIn = (bundle: { layers: BundleablePanel[][] }): string[] => bundle.layers.flat().map((x) => x.name);

describe("clampBundleHeight — his 3 to 8", () => {
  it("holds his floor and ceiling", () => {
    expect(clampBundleHeight(1)).toBe(BUNDLE_HEIGHT_MIN);
    expect(clampBundleHeight(2)).toBe(3);
    expect(clampBundleHeight(3)).toBe(3);
    expect(clampBundleHeight(8)).toBe(8);
    expect(clampBundleHeight(9)).toBe(BUNDLE_HEIGHT_MAX);
    expect(clampBundleHeight(900)).toBe(8);
  });

  it("rounds, and falls back to his default on a non-number", () => {
    expect(clampBundleHeight(5.4)).toBe(5);
    expect(clampBundleHeight(5.6)).toBe(6);
    expect(clampBundleHeight(Number.NaN)).toBe(BUNDLE_HEIGHT_DEFAULT);
    expect(clampBundleHeight(Number.POSITIVE_INFINITY)).toBe(3);
    expect(BUNDLE_HEIGHT_DEFAULT).toBe(3);
  });
});

describe("computePanelBundles", () => {
  it("is empty for no panels", () => {
    expect(computePanelBundles([], 3)).toEqual([]);
  });

  it("stacks three full panels as three layers of one, his default height", () => {
    const bundles = computePanelBundles([p({ step: 1 }), p({ step: 2 }), p({ step: 3 })], 3);
    expect(bundles).toHaveLength(1);
    expect(bundles[0]!.layers.map((l) => l.length)).toEqual([1, 1, 1]);
    expect(bundles[0]!.panelCount).toBe(3);
    expect(bundles[0]!.number).toBe(1);
  });

  it("starts a second bundle at the fourth panel, and numbers it 2", () => {
    const bundles = computePanelBundles([1, 2, 3, 4].map((step) => p({ step })), 3);
    expect(bundles.map((b) => b.panelCount)).toEqual([3, 1]);
    expect(bundles.map((b) => b.number)).toEqual([1, 2]);
  });

  it("⚠ lets small panels share a layer — his 'or more if multiple small panels take the place of a full sized panel'", () => {
    /* Six 24in-wide panels: two fill the face of one 48in panel, so three
       layers hold SIX panels rather than three. */
    const half = [1, 2, 3, 4, 5, 6].map((step) => p({ step, widthIn: 24 }));
    const bundles = computePanelBundles([...half, p({ step: 7 })], 3);
    expect(bundles[0]!.layers.map((l) => l.length)).toEqual([2, 2, 2]);
    expect(bundles[0]!.panelCount).toBe(6);
    /* And the full-size panel that follows did NOT get squeezed in. */
    expect(bundles[1]!.panelCount).toBe(1);
  });

  it("⚠ puts the lowest install step on TOP — 'closest to the point of least accessability on top'", () => {
    const bundles = computePanelBundles([p({ step: 9 }), p({ step: 7 }), p({ step: 8 })], 3);
    expect(panelsIn(bundles[0]!)).toEqual(["N7", "N8", "N9"]);
    expect(bundles[0]!.layers[0]![0]!.step).toBe(7);
    expect(bundles[0]!.firstStep).toBe(7);
    expect(bundles[0]!.lastStep).toBe(9);
  });

  it("sorts unsorted input by step rather than trusting the caller's order", () => {
    const bundles = computePanelBundles([p({ step: 4 }), p({ step: 1 }), p({ step: 3 }), p({ step: 2 })], 2);
    expect(bundles.flatMap((b) => b.layers.flat().map((x) => x.step))).toEqual([1, 2, 3, 4]);
  });

  it("⚠ never straddles a phase — the deck is a different day from the walls", () => {
    const bundles = computePanelBundles(
      [
        p({ step: 1, phase: "floor", family: "Deck panel" }),
        p({ step: 2, phase: "floor", family: "Deck panel" }),
        p({ step: 3, phase: "wall" }),
        p({ step: 4, phase: "wall" }),
      ],
      3,
    );
    expect(bundles).toHaveLength(2);
    expect(bundles[0]!.phase).toBe("floor");
    expect(bundles[1]!.phase).toBe("wall");
    expect(bundles[0]!.panelCount).toBe(2);
  });

  it("⚠ never straddles a storey — a crew finishing storey 1 does not want storey 2 in the strap", () => {
    const bundles = computePanelBundles(
      [p({ step: 1 }), p({ step: 2 }), p({ step: 3, storyIndex: 1 }), p({ step: 4, storyIndex: 1 })],
      3,
    );
    expect(bundles).toHaveLength(2);
    expect(bundles.map((b) => b.storyIndex)).toEqual([0, 1]);
  });

  it("⚠ sizes the layer PER PHASE, so a deck's big face does not let four wall panels ride in one layer", () => {
    /* A 96 x 192 deck panel is 4x the face of a 48 x 96 wall panel. One
       project-wide capacity would pack four wall panels into a layer. */
    const bundles = computePanelBundles(
      [
        p({ step: 1, phase: "floor", family: "Deck panel", widthIn: 96, heightIn: 192 }),
        p({ step: 2 }),
        p({ step: 3 }),
        p({ step: 4 }),
        p({ step: 5 }),
      ],
      8,
    );
    const wall = bundles.find((b) => b.phase === "wall")!;
    expect(wall.layers.map((l) => l.length)).toEqual([1, 1, 1, 1]);
  });

  it("honours a bundle height of 8", () => {
    const bundles = computePanelBundles([1, 2, 3, 4, 5, 6, 7, 8, 9].map((step) => p({ step })), 8);
    expect(bundles.map((b) => b.panelCount)).toEqual([8, 1]);
  });

  it("clamps the height it is given rather than trusting it", () => {
    expect(computePanelBundles([1, 2, 3, 4].map((step) => p({ step })), 1)[0]!.panelCount).toBe(3);
    expect(computePanelBundles([1, 2, 3, 4].map((step) => p({ step })), 99)[0]!.panelCount).toBe(4);
  });

  it("measures the lift: footprint from the biggest faces, thickness layer by layer", () => {
    const bundles = computePanelBundles(
      [
        p({ step: 1, widthIn: 24, heightIn: 96, depthIn: 15.5 }),
        p({ step: 2, widthIn: 24, heightIn: 30, depthIn: 9.5 }),
        p({ step: 3, widthIn: 48, heightIn: 96, depthIn: 15.5 }),
      ],
      3,
    );
    const b = bundles[0]!;
    /* Layer 1 holds both narrow panels (24x96 + 24x30 = 3024 <= 4608); its
       thickness is the THICKER of the two, not their sum. */
    expect(b.layers.map((l) => l.length)).toEqual([2, 1]);
    expect(b.footprintWidthIn).toBe(48);
    expect(b.footprintHeightIn).toBe(96);
    expect(b.stackThicknessIn).toBeCloseTo(15.5 + 15.5, 6);
  });

  it("⚠ gives an unmeasurable panel a layer of its own rather than packing it against a capacity", () => {
    const bundles = computePanelBundles(
      [p({ step: 1, widthIn: 24 }), p({ step: 2, widthIn: 0, heightIn: 0 }), p({ step: 3, widthIn: 24 })],
      8,
    );
    expect(bundles[0]!.layers.map((l) => l.map((x) => x.step))).toEqual([[1], [2], [3]]);
  });

  it("does not hang when every panel in a phase is unmeasurable", () => {
    const bundles = computePanelBundles([1, 2, 3, 4].map((step) => p({ step, widthIn: 0 })), 3);
    expect(bundles.map((b) => b.panelCount)).toEqual([3, 1]);
  });

  it("⚠ HIS worked example — '152 P, 153 P, 154 H, 155 S ... a good shop day'", () => {
    /* Two standard panels, then a window's header and its own sill. The pair
       are short, so they share the layer the second standard panel would have
       had to itself. */
    const bundles = computePanelBundles(
      [
        p({ step: 152, name: "152" }),
        p({ step: 153, name: "153" }),
        p({ step: 154, name: "154", widthIn: 48, heightIn: 20 }),
        p({ step: 155, name: "155", widthIn: 48, heightIn: 16 }),
      ],
      3,
    );
    expect(bundles).toHaveLength(1);
    expect(panelsIn(bundles[0]!)).toEqual(["152", "153", "154", "155"]);
    expect(bundles[0]!.layers.map((l) => l.length)).toEqual([1, 1, 2]);
  });
});

describe("bundleNumberByPanelKey", () => {
  it("maps every panel to the bundle it rides in", () => {
    const bundles = computePanelBundles([1, 2, 3, 4, 5].map((step) => p({ step })), 3);
    const byKey = bundleNumberByPanelKey(bundles);
    expect(byKey.get("k1")).toBe(1);
    expect(byKey.get("k3")).toBe(1);
    expect(byKey.get("k4")).toBe(2);
    expect(byKey.size).toBe(5);
  });

  it("is empty for no bundles, and keeps a duplicate key's FIRST bundle", () => {
    expect(bundleNumberByPanelKey([]).size).toBe(0);
    const dupes = computePanelBundles(
      [p({ step: 1, key: "same" }), p({ step: 2, key: "same" }), p({ step: 3 }), p({ step: 4, key: "same" })],
      3,
    );
    expect(bundleNumberByPanelKey(dupes).get("same")).toBe(1);
  });
});

describe("bundleablePanelsFromAssemblies — the export seam", () => {
  const assembly = {
    panelType: "Wall panel",
    widthIn: 48,
    heightIn: 96,
    depthIn: 15.5,
    instanceNames: ["N1", "N2"],
  };

  it("builds one panel per instance name, carrying the assembly's own dimensions", () => {
    const k1 = panelKey("Wall panel", "N1", 0, 0);
    const k2 = panelKey("Wall panel", "N2", 1, 0);
    const out = bundleablePanelsFromAssemblies(
      [assembly],
      new Map([
        [k1, 7],
        [k2, 8],
      ]),
      new Map([
        [k1, "wall" as const],
        [k2, "wall" as const],
      ]),
    );
    expect(out.map((x) => x.name)).toEqual(["N1", "N2"]);
    expect(out.map((x) => x.step)).toEqual([7, 8]);
    expect(out[0]).toMatchObject({ family: "Wall panel", widthIn: 48, heightIn: 96, depthIn: 15.5, storyIndex: 0 });
  });

  it("⚠ carries the STOREY, so an upper N3 is not the ground N3", () => {
    const upper = { ...assembly, instanceNames: ["N3"], instanceStoryIndices: [1] };
    const key = panelKey("Wall panel", "N3", 0, 1);
    const out = bundleablePanelsFromAssemblies([upper], new Map([[key, 4]]), new Map([[key, "wall" as const]]));
    expect(out).toHaveLength(1);
    expect(out[0]!.storyIndex).toBe(1);
    expect(out[0]!.key).toBe(key);
  });

  it("⚠ DROPS a panel with no install step rather than bundling it at step 0", () => {
    const k1 = panelKey("Wall panel", "N1", 0, 0);
    const out = bundleablePanelsFromAssemblies([assembly], new Map([[k1, 7]]), new Map([[k1, "wall" as const]]));
    expect(out.map((x) => x.name)).toEqual(["N1"]);
  });

  it("drops a panel the phase map does not place, and is empty for no assemblies", () => {
    const k1 = panelKey("Wall panel", "N1", 0, 0);
    expect(bundleablePanelsFromAssemblies([assembly], new Map([[k1, 7]]), new Map())).toEqual([]);
    expect(bundleablePanelsFromAssemblies([], new Map(), new Map())).toEqual([]);
  });

  it("feeds computePanelBundles end to end", () => {
    const keys = ["N1", "N2", "N3", "N4"].map((n, i) => panelKey("Wall panel", n, i, 0));
    const out = bundleablePanelsFromAssemblies(
      [{ ...assembly, instanceNames: ["N1", "N2", "N3", "N4"] }],
      new Map(keys.map((k, i) => [k, i + 1])),
      new Map(keys.map((k) => [k, "wall" as const])),
    );
    const bundles = computePanelBundles(out, 3);
    expect(bundles.map((b) => b.panelCount)).toEqual([3, 1]);
    expect(bundleNumberByPanelKey(bundles).get(keys[3]!)).toBe(2);
  });
});

/* ⚠⚠ **The 4-layer bundle — found 2026-12-14 by measuring a real Tiny
   House, not by reading the code.** Every bundle below was going out one
   layer taller than asked for, because `closeBundle` closes the open layer
   first and it was being called with a part-filled layer in hand. Nothing in
   the 24 tests written the day before caught it: every one of them used
   panels that exactly fill a layer, so the layer was always empty at the
   moment the bundle closed.

   It mattered because the trailer stacks straps: a 3-layer strap of 15.5in
   panels is 46.5in and two fit a 94in trailer; a 4-layer strap is 62in and
   two never do. Half the trailer's height, and a third truck. */
describe("a bundle is never taller than asked for", () => {
  /** 36in panels under-fill a 48in layer, so a layer closes part-filled —
   *  the only shape that reproduces it. The one 48in panel is what sets the
   *  phase's layer capacity. */
  const underFilling = [p({ step: 1 }), p({ step: 2, widthIn: 36 }), p({ step: 3, widthIn: 36 }), p({ step: 4, widthIn: 36 }), p({ step: 5, widthIn: 36 })];

  it("closes at exactly the requested layer count when a layer closes part-filled", () => {
    const bundles = computePanelBundles(underFilling, 3);
    expect(bundles[0]!.layers).toHaveLength(3);
    expect(bundles[0]!.layers.map((l) => l.map((x) => x.name))).toEqual([["N1"], ["N2"], ["N3"]]);
    expect(bundles[0]!.stackThicknessIn).toBeCloseTo(46.5, 6);
    expect(bundles[1]!.layers.map((l) => l.map((x) => x.name))).toEqual([["N4"], ["N5"]]);
  });

  it("holds at every height his dial offers", () => {
    for (let height = BUNDLE_HEIGHT_MIN; height <= BUNDLE_HEIGHT_MAX; height++) {
      const panels = Array.from({ length: 40 }, (_, i) => (i === 0 ? p({ step: 1 }) : p({ step: i + 1, widthIn: 36 })));
      for (const bundle of computePanelBundles(panels, height)) {
        expect(bundle.layers.length).toBeLessThanOrEqual(height);
      }
    }
  });

  it("holds when a layer fills exactly, the case that always worked", () => {
    const bundles = computePanelBundles(
      Array.from({ length: 7 }, (_, i) => p({ step: i + 1 })),
      3,
    );
    expect(bundles.map((b) => b.layers.length)).toEqual([3, 3, 1]);
  });
});

/* ⚠ The trailer's own view of a bundle — one box per LAYER. See
   `BundleFreight`'s doc comment for why a layer of two panels is one box and
   not two. */
describe("bundleFreight", () => {
  it("gives the trailer one entry per layer, top first, with that layer's own thickness", () => {
    const bundles = computePanelBundles([p({ step: 1 }), p({ step: 2 }), p({ step: 3 })], 3);
    const freight = bundleFreight(bundles[0]!);
    expect(freight.number).toBe(1);
    expect(freight.panelIds).toEqual(["k1", "k2", "k3"]);
    expect(freight.panelThicknessesIn).toEqual([15.5, 15.5, 15.5]);
    expect(freight.thicknessIn).toBeCloseTo(46.5, 6);
    expect(freight.layerLabels).toEqual(["N1", "N2", "N3"]);
    expect(freight.widthIn).toBe(48);
    expect(freight.heightIn).toBe(96);
  });

  it("collapses a shared layer to one box, labelled with its count", () => {
    // Two 24in panels fill the layer one 48in panel would (the area rule), so
    // the strap stands 2 layers tall, not 3 — and the trailer must see 2.
    const bundles = computePanelBundles([p({ step: 1, widthIn: 24 }), p({ step: 2, widthIn: 24 }), p({ step: 3 })], 3);
    const freight = bundleFreight(bundles[0]!);
    expect(freight.panelIds).toEqual(["k1", "k3"]);
    expect(freight.layerLabels).toEqual(["N1 +1", "N3"]);
    expect(freight.thicknessIn).toBeCloseTo(31, 6);
    /* ⚠⚠ The thickness the trailer stacks must equal the strap's own, never
       the sum of every panel's own depth. That difference is whole trucks: a
       project of paired small panels would be counted twice as tall as it
       stands, and `shippingCost` is truck count x miles x rate. */
    expect(freight.panelThicknessesIn.reduce((a, b) => a + b, 0)).toBeCloseTo(freight.thicknessIn, 6);
  });

  it("takes a layer's thickness from its deepest panel", () => {
    /* ⚠ The full 48in panel is what SETS the wall phase's layer capacity
       (`layerCapacityByPhase` measures it off the building) — without one,
       two 24in panels are each a full panel and take a layer each. */
    const bundles = computePanelBundles(
      [p({ step: 1 }), p({ step: 2, widthIn: 24, depthIn: 7.25 }), p({ step: 3, widthIn: 24, depthIn: 15.5 })],
      3,
    );
    const freight = bundleFreight(bundles[0]!);
    expect(freight.panelIds).toEqual(["k1", "k2"]); // steps 2 and 3 share a layer
    expect(freight.panelThicknessesIn).toEqual([15.5, 15.5]); // the shallow 7.25in panel does not set its layer
    expect(freight.layerLabels).toEqual(["N1", "N2 +1"]);
  });

  it("maps a whole project in order", () => {
    const bundles = computePanelBundles(
      Array.from({ length: 7 }, (_, i) => p({ step: i + 1 })),
      3,
    );
    const freight = bundleFreightList(bundles);
    expect(freight.map((f) => f.number)).toEqual([1, 2, 3]);
    expect(freight.flatMap((f) => f.layerLabels)).toEqual(["N1", "N2", "N3", "N4", "N5", "N6", "N7"]);
  });
});
