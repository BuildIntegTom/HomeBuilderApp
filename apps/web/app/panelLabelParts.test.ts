import { describe, expect, it } from "vitest";
import { instanceLookupKey, panelLabelParts, type PanelInstance } from "./panelInstances";
import { NO_DIRECTION_LABEL_COLOR, COMPASS_LABEL_COLORS, seriesLabelColor } from "./compassLabelColor";

/**
 * ⚠⚠ **2026-12-12 — ONE NUMBER, ONE SUBSCRIPT, ONE COLOUR, on every drawing.**
 *
 * > *"I think it makes the most sense for each panel to show it's name and the
 * > lettering be colored as to indicate which side it's on: blue north, etc.
 * > ... I think having the 0043 is a must on all sheets so the subscript,
 * > double name I think is a good way to describe these panels."*
 * > — Tommy, 2026-12-12
 *
 * The four drawing surfaces (the interactive plan, the printed plan, the
 * elevation and the 3D view) all read `panelLabelParts`, so every rule the
 * labels follow is testable here rather than in four renderers.
 */

const inst = (over: Partial<PanelInstance> = {}): PanelInstance => ({
  name: "N3",
  direction: "N",
  indexInSeries: 3,
  wallId: "w1",
  panelType: "standard",
  widthIn: 48,
  slotIndexInWall: 2,
  ...over,
});

const numbers = (pairs: [PanelInstance, string][]): ReadonlyMap<string, string> =>
  new Map(pairs.map(([i, code]) => [instanceLookupKey(i), code]));

describe("panelLabelParts", () => {
  it("makes the NUMBER dominant and the location subordinate once a project is numbered", () => {
    const panel = inst();
    const parts = panelLabelParts([panel], numbers([[panel, "0018"]]));
    expect(parts).toEqual({ primary: "0018 P", secondary: "N3", series: "N", typeCode: "P" });
  });

  it("falls back to the location as the PRIMARY token, and prints no subscript, when there is no number", () => {
    /* ⚠ The un-issued case, and the no-project-context case. `N3` large and
       `N3` again small would read as a rendering fault, not as a panel. */
    const parts = panelLabelParts([inst()]);
    expect(parts.primary).toBe("N3 P");
    expect(parts.secondary).toBe("");
    expect(parts.series).toBe("N");
  });

  it("prints no subscript for a panel drawn SINCE an issue, rather than borrowing a neighbour's", () => {
    /* `combinedPanelLabel` falls back whole-group when any member is
       unnumbered — so the pair degrades together, never half and half. */
    const a = inst({ name: "N3" });
    const b = inst({ name: "N4", indexInSeries: 4 });
    const parts = panelLabelParts([a, b], numbers([[a, "0018"]]));
    expect(parts.primary).toBe("N3+4 P");
    expect(parts.secondary).toBe("");
  });

  it("combines a window slot's header and sills into one number pair and one location pair", () => {
    const header = inst({ name: "N3", panelType: "header" });
    const sill = inst({ name: "N4", indexInSeries: 4, panelType: "sill" });
    const parts = panelLabelParts(
      [header, sill],
      numbers([
        [header, "0019"],
        [sill, "0018"],
      ]),
    );
    /* Sorted ascending — `combinedPanelLabel`'s own rule, because the sill
       installs first and a descending pair reads as a typo. */
    /* ⚠ `H+S`, deduped and in the numbers' own order — the header and the
       sill are different PARTS sharing one tile. */
    expect(parts.primary).toBe("0018+0019 H+S");
    expect(parts.secondary).toBe("N3+4");
    expect(parts.series).toBe("N");
  });

  it("⚠ appends the TYPE LETTER to the stencilled token, numbered or not", () => {
    /* His 2026-12-13 standard: the number and the letter are what get sprayed
       onto the panel; the location is a fact about the drawing. So the letter
       belongs on `primary` and must not wait for an issue to appear. */
    const braced = inst({ panelType: "braced" });
    expect(panelLabelParts([braced]).primary).toBe("N3 PB");
    expect(panelLabelParts([braced], numbers([[braced, "0043"]])).primary).toBe("0043 PB");
  });

  it("⚠ refuses a colour when the group does not agree on one wall", () => {
    /* A wrong direction colour is worse than a plainly neutral one. */
    const a = inst({ name: "N3", direction: "N" });
    const b = inst({ name: "E1", direction: "E", indexInSeries: 1 });
    expect(panelLabelParts([a, b]).series).toBeUndefined();
  });

  it("is empty-safe", () => {
    expect(panelLabelParts([])).toEqual({ primary: "", secondary: "", series: undefined, typeCode: "" });
  });

  it("⚠ a NUMBER is not unique across storeys, so the map is read by storey too", () => {
    /* The ground `N3` and the upper `N3` are different panels wearing one
       name — see `instanceLookupKey`. A name-only map would label the upper
       one with the ground panel's number, confidently. */
    const ground = inst({ storyIndex: 0 });
    const upper = inst({ storyIndex: 1 });
    const map = numbers([
      [ground, "0018"],
      [upper, "0131"],
    ]);
    expect(panelLabelParts([ground], map).primary).toBe("0018 P");
    expect(panelLabelParts([upper], map).primary).toBe("0131 P");
  });
});

describe("seriesLabelColor", () => {
  it("gives an outline wall its Feng Shui direction colour", () => {
    expect(seriesLabelColor("N")).toBe(COMPASS_LABEL_COLORS.N);
    expect(seriesLabelColor("SE")).toBe(COMPASS_LABEL_COLORS.SE);
  });

  it("⚠ gives an INTERIOR wall the plainly non-compass colour, not a borrowed direction's", () => {
    /* A dividing wall faces no compass point. `C10` matters as much as `C`:
       the predicate is written against the prefix, so a suffixed series
       cannot slip through and be painted as though it were north. */
    for (const label of ["C", "C2", "C10"] as const) {
      expect(seriesLabelColor(label)).toBe(NO_DIRECTION_LABEL_COLOR);
    }
  });

  it("gives a part with no wall at all the same neutral colour", () => {
    expect(seriesLabelColor(undefined)).toBe(NO_DIRECTION_LABEL_COLOR);
  });

  it("⚠ every colour it can return is dark enough to carry a WHITE halo", () => {
    /* The drawings paint the glyph in the colour and the halo in white (see
       `LABEL_HALO_COLOR`), which is the inverse of the chip. So the property
       the palette needs is the one it already documents — dark enough for
       white text — read from the other side. */
    const relativeLuminance = (hex: string): number => {
      const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      const r = channel(parseInt(hex.slice(1, 3), 16) / 255);
      const g = channel(parseInt(hex.slice(3, 5), 16) / 255);
      const b = channel(parseInt(hex.slice(5, 7), 16) / 255);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const all = [...Object.values(COMPASS_LABEL_COLORS), NO_DIRECTION_LABEL_COLOR];
    for (const color of all) {
      const ratio = (1.0 + 0.05) / (relativeLuminance(color.background) + 0.05);
      expect(ratio).toBeGreaterThan(4.5);
    }
  });
});
