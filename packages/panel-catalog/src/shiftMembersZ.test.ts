import { describe, expect, it } from "vitest";
import { buildGablePanelMembers } from "./gablePanelMembers";
import { buildFloorRoofPanelMembers } from "./floorRoofPanelMembers";
import { memberLocalCornersIn, shiftMembersZIn } from "./panelMemberHelpers";
import type { PanelMember } from "./componentSchema";

/**
 * ⚠⚠ **`position.zIn` IS NOT WHERE A MEMBER IS.**
 *
 * > *"Gable window panels on the tiny house shed roof east and west sides are
 * > still not spotted correctly in the 3D viewer."* — Tommy, 2026-12-02
 *
 * A gable window's cap is an ordinary Gable End Panel standing on the rough
 * opening's head instead of on the plate, so the 3D view builds it at z = 0
 * and raises it. It raised it by rewriting `position.zIn`, which moves a plain
 * box and does nothing at all to a member whose real geometry is a corner
 * ring. Measured in the browser on the Tiny House's west gable, tile BC_1,
 * with the head 33.46in above the row's base:
 *
 * | member | drawn at | should have been |
 * |---|---|---|
 * | `bottom_plate_skin` (a box) | 155.71in | 155.71in |
 * | `girt_1_bar_left` (a box) | 183.18in | 183.18in |
 * | `stud_corner_1` (a trapezoid) | **123.00in** | 156.46in |
 * | `top_plate_2x4_ext` (a trapezoid) | **152.72in** | 186.18in |
 *
 * — a girt hanging nineteen inches above the top plate it belongs under, and
 * studs standing down inside the window opening.
 *
 * These tests are written against `memberLocalCornersIn`, which is the one
 * function that knows all five placement mechanisms and is what the renderer
 * itself calls. An assertion on `position.zIn` would pass on the broken code.
 */

const DEPTH_IN = 15.5;
const DELTA_IN = 33.46;

/** The view-space (X = width, Y = up, Z = depth) Y band a member occupies. */
function viewYBand(member: PanelMember): { minIn: number; maxIn: number } {
  const ys = memberLocalCornersIn(member).map((c) => c[1]);
  return { minIn: Math.min(...ys), maxIn: Math.max(...ys) };
}

/** The broken shift, kept so the tests can show it failing rather than only
 *  show the fix passing. This is verbatim what `Building3DView` did. */
function bareZInBump(members: PanelMember[], deltaZIn: number): PanelMember[] {
  return members.map((m) => ({ ...m, position: { ...m.position, zIn: m.position.zIn + deltaZIn } }));
}

describe("⚠⚠ raising a built panel moves EVERY placement mechanism (2026-12-02)", () => {
  /* A real gable window cap: the Tiny House's west gable tile, 28 1/8in wide,
     rising 62 3/4in at one edge and 52 3/4in at the other, less the head. */
  const cap = () => buildGablePanelMembers(28.125, DEPTH_IN, 62.75 - DELTA_IN, 52.75 - DELTA_IN, true);

  it("a gable cap carries BOTH mechanisms, which is why one shift is not enough", () => {
    const members = cap();
    expect(members.length).toBeGreaterThan(5);
    /* If this ever reads 0 the test below stops testing anything: a panel of
       plain boxes passes the broken shift too. */
    const shaped = members.filter(
      (m) => m.position.trapezoidCornersIn !== undefined || m.position.sectionCornersIn !== undefined,
    );
    expect(shaped.length, "shaped members in a gable cap").toBeGreaterThan(0);
  });

  it("⚠ EVERY member rises by exactly the shift — the invariant the viewer needs", () => {
    const base = cap();
    const moved = shiftMembersZIn(base, DELTA_IN);
    expect(moved).toHaveLength(base.length);
    for (const [i, before] of base.entries()) {
      const after = moved[i]!;
      const b = viewYBand(before);
      const a = viewYBand(after);
      expect(a.minIn, `${before.memberId} bottom`).toBeCloseTo(b.minIn + DELTA_IN, 6);
      expect(a.maxIn, `${before.memberId} top`).toBeCloseTo(b.maxIn + DELTA_IN, 6);
    }
  });

  it("⚠⚠ and the bare `zIn` bump leaves the shaped members behind — the defect itself", () => {
    const base = cap();
    const bumped = bareZInBump(base, DELTA_IN);
    const leftBehind = base.filter(
      (before, i) => Math.abs(viewYBand(bumped[i]!).minIn - (viewYBand(before).minIn + DELTA_IN)) > 1e-6,
    );
    /* Not an exact count: what matters is that the old way DID leave members
       standing at the row's base, so a reader cannot mistake this change for
       a refactor with no behaviour in it. */
    expect(leftBehind.length, "members a bare zIn bump fails to move").toBeGreaterThan(0);
  });

  it("the SECTION mechanism moves too — a pitched ROOF panel, whose end cuts are sections", () => {
    /* ⚠ A SQUARE floor panel is all plain boxes and would pass the broken
       shift, which is why this case is a roof at a pitch: its plumb end cut
       and its eave bird's mouth are `sectionCornersIn`, the mechanism
       `shiftAndPrefix` never learned about. */
    const base = buildFloorRoofPanelMembers({
      kind: "roof",
      widthIn: 24,
      depthIn: DEPTH_IN,
      lengthIn: 192,
      pitchIn12: 4,
      bearingSeatDepthIn: DEPTH_IN,
    });
    const sections = base.filter((m) => m.position.sectionCornersIn !== undefined);
    expect(sections.length, "section-placed members in a pitched roof panel").toBeGreaterThan(0);
    const moved = shiftMembersZIn(base, DELTA_IN);
    for (const [i, before] of base.entries()) {
      expect(viewYBand(moved[i]!).minIn, before.memberId).toBeCloseTo(viewYBand(before).minIn + DELTA_IN, 6);
    }
  });

  it("a zero shift is the identity, and returns the same array", () => {
    const base = cap();
    expect(shiftMembersZIn(base, 0)).toBe(base);
  });
});
