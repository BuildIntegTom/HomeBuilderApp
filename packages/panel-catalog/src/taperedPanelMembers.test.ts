import { describe, expect, it } from "vitest";
import { buildTaperedPanelCapMembers, buildTaperedPanelMembers } from "./taperedPanelMembers";
import { divideRingFacet } from "./ringFacetPanels";
import { eaveCut, plumbEndCut } from "./floorRoofPanelMembers";
import { overlappingMemberPairs } from "./memberPrism";

/* The 40ft octagon with a 10ft ring, measured off ringRoofPlanes. */
const FACET = { innerEdgeIn: 99.25, outerEdgeIn: 198.75, spanIn: 120 };

describe("⚠ a panel whose ends are different widths", () => {
  it("its two side joists are NOT parallel, which is the whole point", () => {
    /* A ring's outer edge is longer than its inner one, so a panel spanning
       between them splays. Joists laid out square would stick out of one end
       and fall short at the other. */
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    expect(built.refusal).toBeNull();
    const joists = built.members.filter((m) => m.memberId.startsWith("tapered_joist_"));
    expect(joists).toHaveLength(4);
    const tilts = joists.map((j) => j.position.tiltDeg!);
    // Equal and opposite: the two sides lean away from each other.
    expect(new Set(tilts.map(Math.abs)).size).toBe(1);
    expect(tilts.some((t) => t > 0)).toBe(true);
    expect(tilts.some((t) => t < 0)).toBe(true);
  });

  it("⚠ a raked joist is cut LONGER than the span it covers", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    /* Isosceles by default, so the two sides agree. */
    expect(built.startJoistLengthIn).toBeGreaterThan(120);
    expect(built.startJoistLengthIn).toBeCloseTo(Math.hypot(120, 12), 9);
    expect(built.endJoistLengthIn).toBeCloseTo(built.startJoistLengthIn, 9);
    for (const j of built.members.filter((m) => m.memberId.startsWith("tapered_joist_"))) {
      expect(j.actualDimsIn.lengthIn).toBeCloseTo(built.startJoistLengthIn, 9);
    }
  });

  /**
   * ⚠⚠ **A PANEL OFF THE CENTRE OF A FACET LEANS THE SAME WAY AT BOTH
   * SIDES**, and until 2026-11-29 this builder could not say so: every panel
   * came out isosceles. Ten isosceles panels anchored along a 192in inner
   * edge covered **220.8in of a 480in outer edge** and overlapped each other
   * by 28 3/4in apiece, which is a ring roof with its four corners open.
   */
  it("⚠⚠ builds a SKEWED panel when it is given one", () => {
    const built = buildTaperedPanelMembers({
      kind: "roof",
      innerWidthIn: 19.25,
      outerWidthIn: 48,
      depthIn: 15.5,
      lengthIn: 151.79,
      /* The hip panel of a square ring's facet: its outer end hangs 144in to
         the left of its inner end. */
      outerOffsetIn: -144,
    });
    expect(built.refusal).toBeNull();
    expect(built.startRakeDeg).toBeCloseTo((Math.atan2(-144, 151.79) * 180) / Math.PI, 9);
    expect(built.endRakeDeg).toBeCloseTo((Math.atan2(-144 + 48 - 19.25, 151.79) * 180) / Math.PI, 9);
    /* BOTH negative: the panel leans one way, it does not splay. */
    expect(built.startRakeDeg).toBeLessThan(0);
    expect(built.endRakeDeg).toBeLessThan(0);
    expect(built.startJoistLengthIn).not.toBeCloseTo(built.endJoistLengthIn, 3);
    /* And the outer lid is where the skew puts it, not centred. */
    const outerLid = built.members.find((m) => m.memberId === "tapered_lid_outer_skin")!;
    expect(outerLid.position.xIn).toBeCloseTo(-144, 9);
    const innerLid = built.members.find((m) => m.memberId === "tapered_lid_inner_skin")!;
    expect(innerLid.position.xIn).toBeCloseTo(0, 9);
  });

  it("⚠ and the default is still the isosceles panel, unchanged", () => {
    const skewed = buildTaperedPanelMembers({
      kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120, outerOffsetIn: -12,
    });
    const plain = buildTaperedPanelMembers({
      kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120,
    });
    expect(skewed.members.map((m) => m.position.xIn)).toEqual(plain.members.map((m) => m.position.xIn));
  });

  it("each lid is cut to its OWN end's width", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    const inner = built.members.find((m) => m.memberId === "tapered_lid_inner_skin")!;
    const outer = built.members.find((m) => m.memberId === "tapered_lid_outer_skin")!;
    expect(inner.actualDimsIn.lengthIn).toBe(16);
    expect(outer.actualDimsIn.lengthIn).toBe(40);
    expect(outer.notes).toContain("NOT the other end's width");
  });

  it("⚠ every anti-twist girt is a different length, because the panel widens", () => {
    /* One cut length for all of them would be right in at most one place. */
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 240 });
    /* Webs only — each girt also carries two 2x4 ties cut to the same clear
       width, so counting them all would compare each length with itself. */
    const girts = built.members.filter((m) => m.memberId.startsWith("tapered_anti_twist_") && m.memberId.endsWith("_web"));
    expect(girts.length).toBeGreaterThan(1);
    const lengths = girts.map((g) => g.actualDimsIn.lengthIn);
    expect(new Set(lengths).size).toBe(lengths.length);
    // And they grow toward the wide end.
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
  });

  it("a panel that does not taper is still built, with no rake", () => {
    const built = buildTaperedPanelMembers({ kind: "floor", innerWidthIn: 24, outerWidthIn: 24, depthIn: 15.5, lengthIn: 120 });
    expect(built.startRakeDeg).toBeCloseTo(0, 12);
    expect(built.endRakeDeg).toBeCloseTo(0, 12);
    expect(built.startJoistLengthIn).toBe(120);
    expect(built.endJoistLengthIn).toBe(120);
  });

  it("⚠ refuses an end too narrow for its own joists", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 2, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    expect(built.members).toEqual([]);
    expect(built.refusal).toContain("cannot hold the two joists");
  });

  it("refuses a panel with no span or no width", () => {
    expect(buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 0, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 }).refusal).toContain("width at both ends");
    expect(buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 16, outerWidthIn: 40, depthIn: 15.5, lengthIn: 0 }).refusal).toContain("span and a depth");
  });
});

describe("⚠ the panels a real ring facet asks for are all buildable", () => {
  it("every one that divideRingFacet returns, builds", () => {
    /* The two halves have to agree: a division that produces a panel the
       builder refuses would be a ring roof that cannot be made. */
    const division = divideRingFacet(FACET);
    expect(division.refusal).toBeNull();
    expect(division.panels.length).toBeGreaterThan(0);
    for (const panel of division.panels) {
      const built = buildTaperedPanelMembers({
        kind: "roof",
        innerWidthIn: panel.innerWidthIn,
        outerWidthIn: panel.outerWidthIn,
        depthIn: 15.5,
        lengthIn: FACET.spanIn,
      });
      expect({ index: panel.index, refusal: built.refusal }).toEqual({ index: panel.index, refusal: null });
    }
  });

  it("and their rakes are small, which is what makes them near-identical", () => {
    const division = divideRingFacet(FACET);
    for (const panel of division.panels) {
      const built = buildTaperedPanelMembers({
        kind: "roof",
        innerWidthIn: panel.innerWidthIn,
        outerWidthIn: panel.outerWidthIn,
        depthIn: 15.5,
        lengthIn: FACET.spanIn,
      });
      /* Built isosceles here on purpose: this block is about the builder's
         own output, not about where a panel sits on its facet. */
      expect({ index: panel.index, gentle: Math.abs(built.endRakeDeg) < 6 }).toEqual({
        index: panel.index,
        gentle: true,
      });
    }
  });
});

describe("⚠ a tapered panel is built to the SAME spec as a rectangular one", () => {
  it("both lids are structural, faced with 2x4s and the last ripped", () => {
    /* It was not, and that is what made a ring roof look thin: 7 members
       against the rectangular panel's 23. His spec says both lids carry
       "as many 2x4s to the face of the lid to entirely cover it — the last
       may need to be ripped", and a tapered panel is still a panel. */
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 20, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    for (const [end, widthIn] of [["inner", 20], ["outer", 40]] as [string, number][]) {
      const faces = built.members.filter((m) => m.memberId.startsWith(`tapered_lid_${end}_face_`));
      expect({ end, any: faces.length > 0 }).toEqual({ end, any: true });
      const total = faces.reduce((a, m) => a + m.actualDimsIn.widthIn, 0);
      expect({ end, total }).toEqual({ end, total: widthIn });
    }
  });

  it("⚠ the WIDE lid takes more 2x4s than the narrow one, as it must", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 20, outerWidthIn: 40, depthIn: 15.5, lengthIn: 120 });
    const inner = built.members.filter((m) => m.memberId.startsWith("tapered_lid_inner_face_")).length;
    const outer = built.members.filter((m) => m.memberId.startsWith("tapered_lid_outer_face_")).length;
    expect(outer).toBeGreaterThan(inner);
  });

  it("every anti-twist girt carries its two 2x4 ties", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 20, outerWidthIn: 40, depthIn: 15.5, lengthIn: 240 });
    const webs = built.members.filter((m) => m.memberId.endsWith("_web"));
    const ties = built.members.filter((m) => /_anti_twist_\d+_(top|bottom)$/.test(m.memberId));
    expect(ties).toHaveLength(webs.length * 2);
    // And a tie matches its own web's length, not some fixed number.
    for (const web of webs) {
      const i = web.memberId.match(/_(\d+)_web$/)![1];
      const pair = ties.filter((t) => t.memberId.includes(`_anti_twist_${i}_`));
      for (const t of pair) expect(t.actualDimsIn.lengthIn).toBe(web.actualDimsIn.lengthIn);
    }
  });

  it("⚠ it is no longer the sparse panel it was", () => {
    const built = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 19.875, outerWidthIn: 39.75, depthIn: 15.5, lengthIn: 120 });
    expect(built.members.length).toBeGreaterThan(20);
  });
});

/* ------------------------------------------------------------------------ *
 * ⚠⚠ THE TWO END CUTS (2026-12-01)
 *
 * Until this block a ring roof panel ended SQUARE to its own slope at both
 * ends, where a deck roof panel has been plumb cut since 2026-10-29. The
 * geometry is borrowed outright from `plumbEndCut` and `eaveCut` and mapped
 * through `z -> lengthIn - z`, because this panel's span runs the other way:
 * its z = 0 is the TALL (courtyard) end and its z = lengthIn is the EAVE.
 * ------------------------------------------------------------------------ */

const PITCH = 4;
const DEPTH = 15.5;
const CUT = {
  kind: "roof" as const,
  innerWidthIn: 19.25,
  outerWidthIn: 48,
  depthIn: DEPTH,
  lengthIn: 151.79,
  pitchIn12: PITCH,
  bearingSeatDepthIn: DEPTH,
};
/** The same panel at the middle of a facet (barely raked) and at its hip. */
const MID = { ...CUT, outerOffsetIn: -14.375 };
const HIP = { ...CUT, outerOffsetIn: -144 };

const COS = 12 / Math.hypot(12, PITCH);
const TAN = PITCH / 12;
const SKIN = 0.75;
const LID = 0.75 + 1.5;

describe("⚠⚠ a ring roof panel's end cuts", () => {
  it("is byte-identical with no pitch, which is what every FLOOR still gets", () => {
    const plain = buildTaperedPanelMembers({ ...MID, pitchIn12: undefined, bearingSeatDepthIn: undefined });
    for (const m of plain.members) {
      expect(m.position.sectionCornersIn).toBeUndefined();
      expect(m.position.trapezoidCornersIn).toBeUndefined();
    }
    /* The joists are plain tilted boxes, as they were. */
    expect(plain.members.filter((m) => m.position.tiltDeg !== undefined)).toHaveLength(4);
    expect(plain.eaveBirdsMouthApproximation).toBeNull();
    expect(buildTaperedPanelCapMembers({ ...MID, pitchIn12: undefined })).toEqual([]);
  });

  it("⚠ the TALL end's top face is the long point, pulled back by depth x pitch through the depth", () => {
    const built = buildTaperedPanelMembers(MID);
    const skin = built.members.find((m) => m.memberId === "tapered_lid_inner_skin")!;
    const section = skin.position.sectionCornersIn!;
    expect(section).toHaveLength(4);
    const atTop = section.filter((c) => Math.abs(c.yIn) < 1e-9).map((c) => c.zIn).sort((a, b) => a - b);
    const atUnder = section.filter((c) => Math.abs(c.yIn - DEPTH) < 1e-9).map((c) => c.zIn).sort((a, b) => a - b);
    /* The top face starts the panel; the underside starts `depth x tan` in. */
    expect(atTop[0]).toBeCloseTo(0, 9);
    expect(atUnder[0]).toBeCloseTo(DEPTH * TAN, 9);
    /* And the plate is cut to the PLUMB height, not to the panel's depth. */
    expect(skin.actualDimsIn.widthIn).toBeCloseTo(DEPTH / COS, 9);
    expect(skin.actualDimsIn.widthIn).toBeGreaterThan(DEPTH);
  });

  it("⚠⚠ the TALL end carries NO bearing wedge, where a deck roof panel does", () => {
    /* The courtyard wall carries the cross-tilted row, whose inclined top
       plate IS this roof's plane — bearing is already flush across the
       full wall depth, so a wedge would stand the panel OFF its own bearing.
       A deck roof's tall end is a ridge beam or a gable peak and bears
       LEVEL, which is what a wedge is for. */
    const built = buildTaperedPanelMembers(MID);
    expect(built.members.filter((m) => m.memberId.includes("wedge"))).toHaveLength(0);
    /* Nothing at that end reaches past the panel's own underside. */
    for (const m of built.members) {
      for (const c of m.position.sectionCornersIn ?? []) {
        if (c.zIn < CUT.lengthIn / 2) expect(c.yIn).toBeLessThanOrEqual(DEPTH + 1e-9);
      }
    }
  });

  it("⚠ the EAVE is cut back to a LEVEL SEAT, and its fascia stands on that seat", () => {
    const built = buildTaperedPanelMembers(MID);
    const eave = eaveCut({
      kind: "roof",
      widthIn: 24,
      depthIn: DEPTH,
      lengthIn: CUT.lengthIn,
      pitchIn12: PITCH,
      bearingSeatDepthIn: DEPTH,
    })!;
    const skin = built.members.find((m) => m.memberId === "tapered_lid_outer_skin")!;
    /* Cut to the depth LESS the seat's own bite, not to the panel's depth
       — running it the full depth would put it below the truss plate. */
    expect(skin.actualDimsIn.widthIn).toBeCloseTo(eave.seatYIn / eave.cos, 9);
    expect(skin.actualDimsIn.widthIn).toBeLessThan(DEPTH);
    /* The seat is LEVEL, so each of the slab’s two plumb edges meets it at
       its own depth: the outer face at `seatYIn` and the inner one 3/4in
       further in, which is 0.237in deeper. */
    const ys = skin.position.sectionCornersIn!.map((c) => c.yIn);
    expect(Math.min(...ys.filter((y) => y > 1e-9))).toBeCloseTo(eave.seatYIn, 9);
    expect(Math.max(...ys)).toBeCloseTo(eave.seatBottomYIn(SKIN), 9);
  });

  it("⚠⚠ the whole mirror is z -> lengthIn - z, asserted against the rectangular panel's own cut", () => {
    /* Rather than re-deriving the trigonometry and getting a sign backwards
       in a way that still looks plausible. */
    const built = buildTaperedPanelMembers(MID);
    const plumb = plumbEndCut(
      { kind: "roof", widthIn: 24, depthIn: DEPTH, lengthIn: CUT.lengthIn, pitchIn12: PITCH },
      "end",
    )!;
    const skin = built.members.find((m) => m.memberId === "tapered_lid_inner_skin")!;
    for (const corner of skin.position.sectionCornersIn!) {
      const rectZ = CUT.lengthIn - corner.zIn;
      /* Every corner of the tall-end skin lies on one of the two plumb planes
         the rectangular panel's own tall end has. */
      const onFace = Math.abs(rectZ - plumb.setBackAtYIn(corner.yIn, 0)) < 1e-9;
      const onBack = Math.abs(rectZ - plumb.setBackAtYIn(corner.yIn, SKIN)) < 1e-9;
      expect(onFace || onBack).toBe(true);
    }
  });

  it("⚠ a joist is raked in PLAN and cut through its DEPTH, so it carries both quads", () => {
    const built = buildTaperedPanelMembers(HIP);
    const joists = built.members.filter((m) => m.memberId.startsWith("tapered_joist_"));
    expect(joists).toHaveLength(4);
    for (const j of joists) {
      const near = j.position.trapezoidCornersIn!;
      const far = j.position.trapezoidFarCornersIn!;
      expect(near).toHaveLength(4);
      expect(far).toHaveLength(4);
      /* The depth-face pair is the whole mechanism, and `yIn` is its CENTRE. */
      expect(j.position.trapezoidDepthIn).toBeCloseTo(5.5, 9);
      /* A board 1 1/2in thick PERPENDICULAR to a raked axis is wider than
         1 1/2in measured across the panel, and the quad has to say so. */
      const band = Math.abs(near[1]!.xIn - near[0]!.xIn);
      const rakeDeg = j.memberId.includes("left") ? built.startRakeDeg : built.endRakeDeg;
      expect(band).toBeGreaterThan(1.5);
      expect(band).toBeCloseTo(1.5 / Math.cos((rakeDeg * Math.PI) / 180), 9);
    }
  });

  it("⚠ the chord at the TOP face runs to the fascia; the one at the UNDERSIDE takes the seat", () => {
    const built = buildTaperedPanelMembers(MID);
    const top = built.members.find((m) => m.memberId === "tapered_joist_left_bottom")!;
    const under = built.members.find((m) => m.memberId === "tapered_joist_left_top")!;
    /* `bottom` is the chord at y = 0, which on an installed roof panel is the
       TOP face — `yIn` is measured from the exterior face on every panel
       here. The chord at the underside is cut back much further at the eave,
       because the seat is cut from under it. */
    const eaveOf = (m: typeof top) => Math.max(...m.position.trapezoidFarCornersIn!.map((c) => c.zIn));
    expect(eaveOf(top)).toBeGreaterThan(eaveOf(under));
    expect(top.notes).toContain("runs out to the fascia");
    expect(under.notes).toContain("bears on the truss plate");
  });

  it("⚠⚠ the bird's mouth is ONE plane where it should be two, and it errs SHORT", () => {
    /* The honest statement of the one approximation left. A five-cornered cut
       on a plan-raked board has nowhere to put its fifth corner, so the cut
       is the single plane through the true boundary at each depth face. */
    const approx = buildTaperedPanelMembers(MID).eaveBirdsMouthApproximation!;
    expect(approx).not.toBeNull();
    expect(approx.chord).toBe("top");
    /* Measured, not guessed: 3.27in at 11 3/8in into a 15 1/2in panel at
       4/12 with a 15 1/2in seat. */
    expect(approx.worstGapIn).toBeCloseTo(3.275, 2);
    expect(approx.atDepthIn).toBeGreaterThan(DEPTH - 5.5);
    expect(approx.atDepthIn).toBeLessThan(DEPTH);
    /* SHORT means POSITIVE: the true boundary is further along the span than
       the plane drawn, so the chord stops inboard of the seat rather than
       through it. A negative reading would be a chord fouling the wall. */
    expect(approx.worstGapIn).toBeGreaterThan(0);
  });

  it("⚠⚠ nothing overlaps anything — panel or cap, at a facet's middle and at its hip", () => {
    /* His standing rule of 2026-10-23. This audit also caught a defect that
       PREDATES the end cuts: every anti-twist girt was cut to the width at
       its NEAR face and ran into both raked joists at its far one — 8
       overlapping pairs on a barely-raked panel and 12 at a hip. */
    for (const options of [MID, HIP]) {
      const built = buildTaperedPanelMembers(options);
      expect(overlappingMemberPairs(built.members)).toEqual([]);
      const cap = buildTaperedPanelCapMembers(options);
      expect(cap.length).toBeGreaterThan(0);
      expect(overlappingMemberPairs([...built.members, ...cap])).toEqual([]);
    }
  });

  it("⚠ a girt strides inside the band the END CUTS leave, not the panel's full span", () => {
    /* A plumb cut reaches `depth x pitch/12` into the panel past its own
       corner — 5 1/6in at 4/12 — and the eave's bird's mouth reaches
       further still. Striding from the old square-lid datum pushed the first
       girt into the tall-end plate. */
    const webs = buildTaperedPanelMembers(MID).members.filter((m) => m.memberId.endsWith("_web"));
    expect(webs.length).toBeGreaterThan(0);
    expect(Math.min(...webs.map((m) => m.position.zIn))).toBeGreaterThan(DEPTH * TAN + LID);
  });

  it("⚠ the EAVE CAP is mirrored to the eave and slid to the panel's own outer end", () => {
    const cap = buildTaperedPanelCapMembers(HIP);
    expect(cap.length).toBeGreaterThan(0);
    for (const m of cap) {
      expect(m.memberId.startsWith("tapered_cap_eave")).toBe(true);
      /* Every piece sits at the OUTER end of the span, not at z = 0 where
         `buildRoofPanelCapMembers` builds it. */
      for (const c of m.position.sectionCornersIn ?? []) expect(c.zIn).toBeGreaterThan(CUT.lengthIn / 2);
      /* And across the panel's outer end, which starts at `outerOffsetIn`. */
      expect(m.position.xIn).toBeGreaterThanOrEqual(HIP.outerOffsetIn - 1e-9);
      expect(m.position.xIn).toBeLessThanOrEqual(HIP.outerOffsetIn + HIP.outerWidthIn + 1e-9);
    }
  });

  it("⚠ it REFUSES a panel with no room left between its two end cuts", () => {
    const built = buildTaperedPanelMembers({ ...MID, lengthIn: 18 });
    expect(built.refusal).toContain("between its two end cuts");
    expect(built.members).toHaveLength(0);
  });

  it("a joist's CUT length is shorter than the side edge it follows", () => {
    const built = buildTaperedPanelMembers(HIP);
    expect(built.startJoistCutLengthIn).toBeLessThan(built.startJoistLengthIn);
    expect(built.endJoistCutLengthIn).toBeLessThan(built.endJoistLengthIn);
    /* The two sides differ, because the panel is skewed. */
    expect(Math.abs(built.startJoistCutLengthIn - built.endJoistCutLengthIn)).toBeGreaterThan(1);
  });
});

/**
 * ⚠⚠ **A RING ROOF PANEL'S DIAPHRAGM FIGURE — the last of the three things
 * the courtyard roof audit left open, built 2026-12-01.**
 *
 * Before this a ring roof panel had its joists, its two structural lids, its
 * anti-twist girts and (from the same morning) its two end cuts, and nothing
 * diagonal at all: nothing in it resisted racking in the plane of the roof,
 * while every deck roof plane had carried the zigzag since 2026-11-22.
 */
describe("⚠⚠ a ring roof panel's bracing", () => {
  const bracesOf = (members: ReturnType<typeof buildTaperedPanelMembers>["members"]) =>
    members.filter((m) => m.role === "brace");

  it("⚠ is ON by default for a pitched ROOF panel, and `braced: false` is byte-identical to before", () => {
    const on = buildTaperedPanelMembers(MID);
    const off = buildTaperedPanelMembers({ ...MID, braced: false });
    expect(on.bracing).not.toBeNull();
    expect(on.bracing!.refusal).toBeNull();
    expect(bracesOf(on.members).length).toBeGreaterThan(0);
    expect(off.bracing).toBeNull();
    expect(bracesOf(off.members)).toHaveLength(0);
    /* Everything that is not a brace is the same board in the same place: the
       figure ADDS members and moves the girts, and touches nothing else. */
    const notBrace = (m: { role: string }) => m.role !== "brace";
    expect(JSON.stringify(on.members.filter(notBrace).filter((m) => !m.memberId.includes("anti_twist")))).toBe(
      JSON.stringify(off.members.filter((m) => !m.memberId.includes("anti_twist"))),
    );
  });

  it("⚠ is never asked for on a FLOOR panel, or on a roof with no pitch", () => {
    const floor = buildTaperedPanelMembers({ ...MID, kind: "floor" });
    expect(floor.bracing).toBeNull();
    expect(bracesOf(floor.members)).toHaveLength(0);
    const flat = buildTaperedPanelMembers({ kind: "roof", innerWidthIn: 19.25, outerWidthIn: 48, depthIn: DEPTH, lengthIn: 151.79 });
    expect(flat.bracing).toBeNull();
    expect(bracesOf(flat.members)).toHaveLength(0);
  });

  /**
   * ⚠⚠ **NOTHING OVERLAPS ANYTHING, at a facet's middle AND at its hip.** The
   * figure shares the panel's outermost 1 1/2in with the girts' own ties and
   * their OSB webs, so the only thing keeping them apart is that the girts
   * sit on the figure's own bay boundaries and every board's corners are held
   * off them. Four pairs overlapped the first time this ran.
   */
  it("⚠⚠ puts nothing inside anything — panel, cap, braces, girts, both panels", () => {
    for (const options of [MID, HIP]) {
      const built = buildTaperedPanelMembers(options);
      expect(built.refusal).toBeNull();
      expect(bracesOf(built.members).length).toBeGreaterThan(0);
      expect(overlappingMemberPairs(built.members)).toEqual([]);
      expect(overlappingMemberPairs([...built.members, ...buildTaperedPanelCapMembers(options)])).toEqual([]);
    }
  });

  /**
   * ⚠ **THE GIRTS MOVE ONTO THE FIGURE, which is the point of planning it
   * first.** A girt off a bay boundary is a girt a diagonal runs into — the
   * same rule `planRoofRunBracing` hands a rectangular panel through
   * `girtStationsIn`. On this panel they are no longer on a plain 5ft stride
   * from the tall-end cut.
   */
  it("⚠ sits its anti-twist girts on the figure's bay boundaries, not on a stride", () => {
    const braced = buildTaperedPanelMembers(MID);
    const unbraced = buildTaperedPanelMembers({ ...MID, braced: false });
    const webZs = (built: typeof braced) =>
      built.members.filter((m) => m.memberId.endsWith("_web")).map((m) => m.position.zIn);
    expect(webZs(braced)).not.toEqual(webZs(unbraced));
    /* There are exactly as many girts as there are bay boundaries. */
    expect(webZs(braced)).toHaveLength(braced.bracing!.bayCount - 1);
    /* And his 5ft maximum still holds, measured gap by gap rather than
       trusted from the spacing they were placed at. */
    const sorted = [...webZs(braced)].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i]! - sorted[i - 1]!).toBeLessThanOrEqual(60 + 1e-9);
  });

  /**
   * ⚠ **A BRACE LIES FLAT IN THE PANEL'S EXTERIOR 1 1/2in, and `yIn` is
   * measured FROM the exterior face.** The deck roof put every roof brace on
   * the INTERIOR for months on exactly this premise being inverted, and it
   * was invisible to every gate but Tommy's own eye.
   */
  it("⚠ lays every brace flat in the panel's exterior 1 1/2in", () => {
    const built = buildTaperedPanelMembers(MID);
    for (const brace of bracesOf(built.members)) {
      expect(brace.position.yIn).toBeCloseTo(0.75, 9);
      expect(brace.actualDimsIn.thicknessIn).toBeCloseTo(1.5, 9);
      expect(brace.actualDimsIn.widthIn).toBeCloseTo(3.5, 9);
      expect(brace.position.trapezoidCornersIn).toHaveLength(4);
    }
  });

  /**
   * ⚠⚠ **TWO JIG SETTINGS AND A LONG POINT, where a deck roof's brace has one
   * setting and no long point at all.** Both ends are cut flush on a joist;
   * these joists are RAKED and not parallel to each other, so the two cuts
   * diverge. A cut list that printed the centreline length here would
   * under-cut the board.
   */
  it("⚠⚠ cuts a raked brace at TWO bevels, and to a long point past its centreline", () => {
    const built = buildTaperedPanelMembers(HIP);
    const braces = bracesOf(built.members);
    expect(braces.length).toBeGreaterThan(0);
    for (const brace of braces) {
      const corners = brace.position.trapezoidCornersIn!;
      const lowIn = Math.hypot(corners[1]!.xIn - corners[0]!.xIn, corners[1]!.zIn - corners[0]!.zIn);
      const highIn = Math.hypot(corners[2]!.xIn - corners[3]!.xIn, corners[2]!.zIn - corners[3]!.zIn);
      /* The two long edges differ, which is what a long point MEANS. */
      expect(Math.abs(lowIn - highIn)).toBeGreaterThan(0.01);
      expect(brace.actualDimsIn.lengthIn).toBeCloseTo(Math.max(lowIn, highIn), 9);
      expect(brace.notes).toMatch(/TWO jig settings/);
      expect(brace.notes).toMatch(/LONG POINT/);
    }
  });

  it("reports its angles, its bays and its band miss rather than hiding them", () => {
    const built = buildTaperedPanelMembers(MID);
    const bracing = built.bracing!;
    expect(bracing.refusal).toBeNull();
    expect(bracing.pieceCount).toBe(bracing.traversesPerBay.reduce((n, t) => n + t, 0));
    expect(bracing.anglesDeg).toHaveLength(bracing.bayCount);
    for (const traverses of bracing.traversesPerBay) expect(traverses % 2).toBe(1);
    /* A tapered panel cannot hold his whole band in one bay height — the
       clear width across it is not one number — so the miss is real and
       reported. It is small, and the Review Log carries the why. */
    expect(bracing.bandMissDeg).toBeGreaterThanOrEqual(0);
    expect(bracing.bandMissDeg).toBeLessThan(10);
    expect(bracing.maxTraverseLengthIn).toBeGreaterThan(bracing.minTraverseLengthIn);
    /* No board reaches out of the braced region into an end lid. */
    expect(bracing.lidBiteIn).toBeCloseTo(0, 9);
  });

  /**
   * ⚠ **REPORTED, NEVER REFUSED.** A panel whose braced band is too short for
   * the figure keeps its joists, its lids and its girts and says in words
   * that it has no diagonals — the house pattern for a part that is wanted
   * and cannot be built.
   */
  it("⚠ keeps its other members and REPORTS a refusal when the figure cannot be laid", () => {
    /* A panel whose joists CONVERGE: 60in of width at the courtyard closing
       to 3in at the eave over a 40in rafter. It frames — its narrow end still
       holds two joists — and the two joists meet before the braced band ends,
       so there is nowhere inside it for a diagonal to run. */
    const pinched = buildTaperedPanelMembers({
      ...MID,
      innerWidthIn: 60,
      outerWidthIn: 3.1,
      lengthIn: 40,
    });
    expect(pinched.refusal).toBeNull();
    expect(pinched.members.length).toBeGreaterThan(0);
    expect(bracesOf(pinched.members)).toHaveLength(0);
    expect(pinched.bracing).not.toBeNull();
    expect(pinched.bracing!.refusal).toMatch(/NOT braced/);
    expect(pinched.bracing!.pieceCount).toBe(0);
  });
});
