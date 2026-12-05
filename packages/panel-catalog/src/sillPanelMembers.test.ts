import { describe, expect, it } from "vitest";
import { buildSillPanelMembers, buildSillPanelSchema } from "./sillPanelMembers";
import { buildStandardPanelMembers } from "./standardPanelMembers";

const WIDTH_IN = 36;
const DEPTH_IN = 15.5;
const HEIGHT_IN = 32;

describe("buildSillPanelMembers", () => {
  it("is identical construction to a Standard Panel at the same dimensions", () => {
    const sill = buildSillPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    const standard = buildStandardPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(sill).toEqual(standard);
  });

  it("includes the nailer when requested, same as the standard panel", () => {
    /* ⚠ **At a width that can still HAVE one.** 36in is two bays, so a centre
       nailer stud already stands on the panel's centre line, and since
       2026-12-05 the optional nailer yields to it rather than being built in
       the same volume. 60in is three bays: the studs land at 20in and 40in and
       the nailer stands between them. The claim here is delegation — the sill
       panel answers exactly as the standard panel does, either way — so both
       widths are asserted rather than only the one that says yes. */
    const ODD_BAY_WIDTH_IN = 60;
    const hasNailer = (members: { role?: string }[]) => members.some((m) => m.role === "nailer");
    for (const widthIn of [WIDTH_IN, ODD_BAY_WIDTH_IN]) {
      const sill = buildSillPanelMembers(widthIn, DEPTH_IN, HEIGHT_IN, true);
      const standard = buildStandardPanelMembers(widthIn, DEPTH_IN, HEIGHT_IN, true);
      expect({ widthIn, nailer: hasNailer(sill) }).toEqual({ widthIn, nailer: hasNailer(standard) });
    }
    expect(hasNailer(buildSillPanelMembers(ODD_BAY_WIDTH_IN, DEPTH_IN, HEIGHT_IN, true))).toBe(true);
    expect(hasNailer(buildSillPanelMembers(WIDTH_IN, DEPTH_IN, HEIGHT_IN, true))).toBe(false);
  });
});

describe("buildSillPanelSchema", () => {
  it("wraps the members with a distinct sill_panel id/displayName", () => {
    const schema = buildSillPanelSchema(WIDTH_IN, DEPTH_IN, HEIGHT_IN, false);
    expect(schema.id).toBe("sill_panel");
    expect(schema.displayName).toBe("Sill Panel");
    expect(schema.overallDimensions).toEqual({ heightIn: HEIGHT_IN, widthIn: WIDTH_IN, depthIn: DEPTH_IN });
    expect(schema.members.length).toBeGreaterThan(0);
  });
});
