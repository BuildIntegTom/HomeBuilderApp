import { describe, expect, it } from "vitest";
import { planSeamStuds, MIN_SEAM_CRIPPLE_IN } from "./seamStudMembers";
import { buildStandardPanelMembers } from "./standardPanelMembers";
import { buildPanelFromRecipe } from "./panelRecipe";
import { bracePairAddedMembers } from "./bracePairPatterns";
import { overlappingMemberPairs } from "./memberPrism";
import { PLATE_2X4_WIDTH_IN } from "./panelMemberHelpers";

const DEPTH_IN = 15.5;
const HEIGHT_IN = 120;

function plain(widthIn: number) {
  return buildStandardPanelMembers(widthIn, DEPTH_IN, HEIGHT_IN, false, "blocking");
}

function patterned(widthIn: number) {
  return buildPanelFromRecipe({
    name: "test",
    widthIn,
    depthIn: DEPTH_IN,
    heightIn: HEIGHT_IN,
    includeNailer: false,
    girtStyle: "blocking",
    added: bracePairAddedMembers({ pattern: "superbrace", widthIn, heightIn: HEIGHT_IN, half: "left", figure: "super-carrot" }),
  });
}

describe("planSeamStuds — a stud AT the deck seam", () => {
  it("adds NOTHING to a 48in panel whose seam is its own centre nailer", () => {
    const members = plain(48);
    const plan = planSeamStuds({ members, widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [24] });
    expect(plan.addedCount).toBe(0);
    expect(plan.placements).toHaveLength(1);
    expect(plan.placements[0]!.outcome).toBe("met");
    /* ⚠ The whole point of the on-grid case: byte-identical. */
    expect(plan.members).toEqual(members);
  });

  it("⚠ puts a PAIR of studs at each seam a 40in door knocked off the module", () => {
    /* A 48in panel starting 8in past a module line: the deck's seams fall at
       16in and 40in across it, where its only verticals are its two end posts
       and a centre nailer at 24in. */
    const members = plain(48);
    const plan = planSeamStuds({ members, widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [16, 40] });
    expect(plan.placements.map((p) => p.outcome)).toEqual(["pair", "pair"]);
    /* One per wythe, per seam. */
    expect(plan.addedCount).toBe(4);
    const addedXs = plan.members
      .filter((m) => m.memberId.startsWith("stud_seam_"))
      .map((m) => m.position.xIn + PLATE_2X4_WIDTH_IN / 2);
    expect(addedXs.sort((a, b) => a - b)).toEqual([16, 16, 40, 40]);
  });

  it("⚠ leaves the panel with NO overlapping members — his standing rule", () => {
    for (const widthIn of [24, 32, 36, 39, 48]) {
      for (const seamXIn of [3, 6, 11.5, 16, 19.75, 23.5, 30, 40, 44]) {
        if (seamXIn >= widthIn) continue;
        const members = plain(widthIn);
        const plan = planSeamStuds({ members, widthIn, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [seamXIn] });
        expect(overlappingMemberPairs(plan.members), `plain ${widthIn}in at ${seamXIn}in`).toEqual([]);
      }
    }
  });

  it("⚠ a seam inside an end post is MET by the panel joint, not doubled up", () => {
    const plan = planSeamStuds({ members: plain(48), widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [0.75] });
    expect(plan.addedCount).toBe(0);
    expect(plan.placements[0]!.outcome).toBe("met");
  });

  it("⚠ CRIPPLES a seam a carrot runs through, and never a full stud", () => {
    const widthIn = 48;
    const members = patterned(widthIn);
    /* The figure's own diagonals cross most of the panel, so a seam away from
       its verticals cannot take a full-height board. */
    const plan = planSeamStuds({ members, widthIn, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [16, 40] });
    expect(plan.placements.every((p) => p.outcome !== "pair")).toBe(true);
    expect(plan.addedCount).toBeGreaterThan(0);
    for (const m of plan.members.filter((m) => m.memberId.startsWith("stud_seam_"))) {
      expect(m.actualDimsIn.lengthIn).toBeGreaterThanOrEqual(MIN_SEAM_CRIPPLE_IN - 1e-6);
    }
    expect(overlappingMemberPairs(plan.members)).toEqual([]);
  });

  it("⚠ A BOUNDING BOX WOULD HAVE REFUSED EVERY PATTERNED PANEL — the brace is clipped as a real quad", () => {
    /* The guard on the design decision in this module's header. A carrot leg's
       aabb spans most of the panel in BOTH x and z; if this planner used it,
       nothing would ever be placed on a braced panel. */
    const plan = planSeamStuds({
      members: patterned(48),
      widthIn: 48,
      depthIn: DEPTH_IN,
      heightIn: HEIGHT_IN,
      seamXsIn: [16],
    });
    expect(plan.placements[0]!.outcome).toBe("single");
    expect(plan.placements[0]!.pieceCount).toBeGreaterThan(0);
  });

  it("⚠ ONE FULL STUD BEATS FIVE CRIPPLES — the blocked wythe gets nothing", () => {
    /* Measured on a Super Carrot before this rule: the seam at 40in took FIVE
       exterior pieces (12/18/12/18/12in) beside one clean full-height board on
       the interior. The interior board is the load path; the five were parts
       for nothing. */
    const plan = planSeamStuds({ members: patterned(48), widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [40] });
    expect(plan.placements[0]!.outcome).toBe("single");
    expect(plan.addedCount).toBe(1);
    expect(plan.members.find((m) => m.memberId === "stud_seam_1_interior")!.actualDimsIn.lengthIn).toBeCloseTo(115.5, 6);
  });

  it("⚠ CRIPPLES only when NEITHER wythe is clear", () => {
    /* A figure on both faces, which no stock pattern draws — built by hand so
       the branch is exercised rather than assumed reachable. */
    const widthIn = 48;
    const members = buildPanelFromRecipe({
      name: "both faces",
      widthIn,
      depthIn: DEPTH_IN,
      heightIn: HEIGHT_IN,
      includeNailer: false,
      girtStyle: "blocking",
      added: [
        { kind: "diagonal", id: "d_ext", fromXIn: 2, fromZIn: 3, toXIn: 46, toZIn: 117, wythe: "exterior" },
        { kind: "diagonal", id: "d_int", fromXIn: 46, fromZIn: 3, toXIn: 2, toZIn: 117, wythe: "interior" },
      ],
    });
    const plan = planSeamStuds({ members, widthIn, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [16] });
    expect(plan.placements[0]!.outcome).toBe("cripples");
    expect(plan.placements[0]!.pieceCount).toBeGreaterThanOrEqual(2);
    expect(overlappingMemberPairs(plan.members)).toEqual([]);
  });

  it("every added piece carries its seam in its own note, so a shop knows what it is for", () => {
    const plan = planSeamStuds({ members: plain(48), widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [16] });
    for (const m of plan.members.filter((m) => m.memberId.startsWith("stud_seam_"))) {
      expect(m.notes).toMatch(/deck seam at 16\.000in/);
    }
  });

  it("a station on the panel's own edge is not a seam inside it", () => {
    const plan = planSeamStuds({ members: plain(48), widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [0, 48] });
    expect(plan.placements).toEqual([]);
    expect(plan.addedCount).toBe(0);
  });

  it("two runs naming the same station cost one stud, not two", () => {
    const plan = planSeamStuds({ members: plain(48), widthIn: 48, depthIn: DEPTH_IN, heightIn: HEIGHT_IN, seamXsIn: [16, 16, 16] });
    expect(plan.addedCount).toBe(2);
  });
});
