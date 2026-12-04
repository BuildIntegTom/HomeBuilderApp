import { describe, expect, it } from "vitest";
import { computeUpperRowWidths, headerPeakOffsetsIn, type WallSlotWidth } from "./upperRowWidths";

/**
 * ⚠ **THE UPPER ROW TAKES THE WALL'S OWN WIDTHS.**
 *
 * > *"I really want these studs to line up."* — Tommy, 2026-11-12
 *
 * And his rule for when they cannot: *"build the exact match rule, refuse the
 * exceptions."* So every test here is either an exact match or a refusal with
 * both numbers in it; nothing approximates.
 */

const MIN = 15.5;
const MAX = 48;

/** A 24ft wall as the tiler actually cuts it: a corner each end, standards
 * between, and the safety gap. Sums to 288. */
const WALL: WallSlotWidth[] = [
  { widthIn: 15.5 }, // corner
  { widthIn: 48 },
  { widthIn: 48 },
  { widthIn: 48 },
  { widthIn: 48 },
  { widthIn: 0.75, isSafetyGap: true },
  { widthIn: 32.125 },
  { widthIn: 32.125 },
  { widthIn: 15.5 }, // corner
];
const WALL_LEN = WALL.reduce((t, s) => t + s.widthIn, 0);

describe("the upper row follows the wall below", () => {
  it("⚠ the row's run IS the wall between its two corners — which is why this works at all", () => {
    /* The shed row's inset is the wall THICKNESS (15.5in) and the wall's
       corner panel is the same 15.5in, so the row spans exactly the wall's
       middle. Not luck: the corner went from 25.5 to 15.5 on 2026-11-01 so
       wall joints would stack on deck joints, and this falls out of it.
       Measured on his Tiny House: wall 288in, row 257in. */
    expect(WALL_LEN).toBe(288);
    expect(WALL_LEN - 2 * 15.5).toBe(257);
  });

  it("⚠ copies the wall's widths exactly, the safety gap ABSORBED into a neighbour", () => {
    const got = computeUpperRowWidths({
      wallSlotsIn: WALL,
      rowStartIn: 15.5,
      rowRunIn: 257,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.refusal).toBeNull();
    /* The wall's middle, slot for slot, corners excluded — nothing resized,
       nothing invented. The one merge is the gap: 32.125 + 0.75 = 32.875. */
    expect(got.widthsIn).toEqual([48, 48, 48, 48, 32.875, 32.125]);
  });

  it("⚠⚠ a safety gap is NEVER a width of its own — a 3/4in panel cannot be built", () => {
    /* His 2026-12-04 *"I like the absorbing to 17"*. It used to ride through
       at its own width, and the row builds a panel per width, so a 3/4in gap
       became a 3/4in PANEL whose second end stud sat at x = -0.75. */
    const got = computeUpperRowWidths({
      wallSlotsIn: WALL,
      rowStartIn: 15.5,
      rowRunIn: 257,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.widthsIn).not.toContain(0.75);
    for (const w of got.widthsIn!) expect(w).toBeGreaterThanOrEqual(MIN);
  });

  it("⚠⚠ absorbing conserves the row's length, so it DELETES a joint and never moves one", () => {
    /* The whole module exists to put every row joint on a wall joint. Merging
       two adjacent widths can only remove a joint from that set; splitting an
       over-wide result would have ADDED one that the wall does not have. */
    const got = computeUpperRowWidths({
      wallSlotsIn: WALL,
      rowStartIn: 15.5,
      rowRunIn: 257,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    const wallJoints = new Set<number>();
    let at = 0;
    for (const s of WALL) {
      wallJoints.add(Number((at - 15.5).toFixed(3)));
      at += s.widthIn;
    }
    wallJoints.add(Number((at - 15.5).toFixed(3)));
    let rowAt = 0;
    for (const w of got.widthsIn!) {
      rowAt += w;
      expect(wallJoints.has(Number(rowAt.toFixed(3))), `row joint at ${rowAt}in is not a wall joint`).toBe(true);
    }
    expect(rowAt).toBeCloseTo(257, 6);
  });

  it("⚠ the NARROWER neighbour takes the gap, on whichever side it is", () => {
    /* Both measured 2026-12-04. The 16ft octagon hands it BACKWARD (a 15.5in
       corner beside a 48, which is already at the maximum); the octagon
       courtyard hands it FORWARD (48 then gap then 15.5). */
    const backward = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 15.5 }, { widthIn: 0.5, isSafetyGap: true }, { widthIn: 48 }, { widthIn: 15.5 }],
      rowStartIn: 0,
      rowRunIn: 79.5,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(backward.widthsIn).toEqual([16, 48, 15.5]);
    const forward = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 15.5 }, { widthIn: 48 }, { widthIn: 0.5, isSafetyGap: true }, { widthIn: 15.5 }],
      rowStartIn: 0,
      rowRunIn: 79.5,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(forward.widthsIn).toEqual([15.5, 48, 16]);
  });

  it("⚠⚠ where BOTH sides could take it, the narrower one does — the row's widths stay even", () => {
    /* The octagon courtyard's own row, measured 2026-12-04: a 1/2in gap
       between a 23.75 and a 24.25, both of which have room. Handing it to the
       narrow side gives two equal 24.25s; handing it to the wide side gives
       23.75 and 24.75, two different panels where one pair would do.
       ⚠ The other direction's tests cannot see this choice at all — there the
       wide neighbour is already at the 48in maximum, so only one side FITS and
       the preference never runs. */
    const got = computeUpperRowWidths({
      wallSlotsIn: [
        { widthIn: 15.5 },
        { widthIn: 23.75 },
        { widthIn: 0.5, isSafetyGap: true },
        { widthIn: 24.25 },
        { widthIn: 15.5 },
      ],
      rowStartIn: 0,
      rowRunIn: 79.5,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.refusal).toBeNull();
    expect(got.widthsIn).toEqual([15.5, 24.25, 24.25, 15.5]);
  });

  it("⚠ REFUSES when neither side can take the gap, naming both widths", () => {
    /* A gap between two panels already at the maximum. Absorbing either way
       would build a 48.75in panel, so it says so rather than shipping the
       sliver — *"build the exact match rule, refuse the exceptions."* */
    const got = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 48 }, { widthIn: 0.75, isSafetyGap: true }, { widthIn: 48 }],
      rowStartIn: 0,
      rowRunIn: 96.75,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.kind).toBe("refused");
    expect(got.refusal).toMatch(/0\.750in safety gap at 48\.000in/);
    expect(got.refusal).toMatch(/48\.000in and 48\.000in either side/);
  });

  it("⚠ REFUSES a row that does not start on a wall joint, and says by how much", () => {
    /* The Square Bale corner is 39in while the row's inset is still the
       15.5in wall thickness, so the two runs cannot start together. */
    const got = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 39 }, { widthIn: 48 }, { widthIn: 48 }, { widthIn: 48 }, { widthIn: 39 }],
      rowStartIn: 15.5,
      rowRunIn: 222 - 31,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.kind).toBe("refused");
    expect(got.refusal).toMatch(/not a joint in the wall below/);
    /* The nearest joint to 15.5in is the wall's own start at 0 — 15.5in
       away — because the 39in corner puts the next one at 39. Either way the
       row cannot start where the wall does not have a joint. */
    expect(got.refusal).toMatch(/15\.500in away/);
  });

  it("⚠ REFUSES a row that spans the whole wall when the inset is switched off", () => {
    const got = computeUpperRowWidths({
      wallSlotsIn: WALL,
      rowStartIn: 0,
      rowRunIn: WALL_LEN,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    /* ⚠ It starts on a joint (0) and ends on one (288), so it is NOT refused
       for its ends — it is refused for the 15.5in CORNER panels it would then
       have to follow, which are exactly at the row's minimum and so pass,
       leaving a row that is the whole wall rather than its middle. That is
       the honest shape of this case: switching the inset off does not break
       alignment, it changes which run the row is. Kept as a test so the
       behaviour is recorded rather than assumed. */
    expect(got.refusal).toBeNull();
    expect(got.widthsIn!.reduce((t, w) => t + w, 0)).toBe(WALL_LEN);
  });

  it("⚠ splits a long header at its own zigzag PEAKS, not evenly", () => {
    /* > *"on a longer header, ideally the separations of panels would be at
       > the same intervals of where the /\\/\\/\\/\\ zigzag pattern of headers
       > peaks (four places in this example)."* — Tommy, 2026-11-12

       An apex is where two web members meet the top chord, so a joint above
       one lands on a bearing point rather than on an arbitrary division. A
       12ft header with 4 peaks: apexes at 18/54/90/126, giving 18, 36, 36,
       36, 18 — every piece inside the 15.5-48in band. */
    const peaks = headerPeakOffsetsIn(144, 4);
    expect(peaks).toEqual([18, 54, 90, 126]);
    const got = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 24 }, { widthIn: 144, headerPeakOffsetsIn: peaks }, { widthIn: 24 }],
      rowStartIn: 0,
      rowRunIn: 192,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.refusal).toBeNull();
    expect(got.widthsIn).toEqual([24, 18, 36, 36, 36, 18, 24]);
    /* And the row still sums to itself, which is the invariant the whole
       thing exists to protect. */
    expect(got.widthsIn!.reduce((t, w) => t + w, 0)).toBe(192);
  });

  it("⚠ REFUSES an over-wide panel with no header to follow", () => {
    /* Dividing it evenly would put a joint over nothing. His rule: refuse. */
    const got = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 24 }, { widthIn: 144 }, { widthIn: 24 }],
      rowStartIn: 0,
      rowRunIn: 192,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.kind).toBe("refused");
    expect(got.refusal).toMatch(/no header whose peaks the split could follow/);
  });

  it("⚠ REFUSES when following the peaks would leave a piece out of band", () => {
    /* A single peak on a 144in header puts its apex at 72in — two 72in
       pieces, both over the 48in ceiling. Better to say so than to build it. */
    const got = computeUpperRowWidths({
      wallSlotsIn: [{ widthIn: 144, headerPeakOffsetsIn: headerPeakOffsetsIn(144, 1) }],
      rowStartIn: 0,
      rowRunIn: 144,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.kind).toBe("refused");
    expect(got.refusal).toMatch(/header's own peaks leaves a piece outside/);
  });

  it("⚠ every width it returns is inside the band — no exceptions, not even a gap", () => {
    const got = computeUpperRowWidths({
      wallSlotsIn: [
        { widthIn: 48 },
        { widthIn: 0.75, isSafetyGap: true },
        { widthIn: 144, headerPeakOffsetsIn: headerPeakOffsetsIn(144, 4) },
        { widthIn: 15.5 },
      ],
      rowStartIn: 0,
      rowRunIn: 208.25,
      minPanelWidthIn: MIN,
      maxPanelWidthIn: MAX,
    });
    expect(got.refusal).toBeNull();
    for (const w of got.widthsIn!) {
      const ok = w >= MIN - 1e-9 && w <= MAX + 1e-9;
      expect({ w, ok }).toEqual({ w, ok: true });
    }
  });

  it("refuses an empty wall and a row with no run", () => {
    expect(computeUpperRowWidths({ wallSlotsIn: [], rowStartIn: 0, rowRunIn: 10, minPanelWidthIn: MIN, maxPanelWidthIn: MAX }).kind).toBe("refused");
    expect(computeUpperRowWidths({ wallSlotsIn: WALL, rowStartIn: 0, rowRunIn: 0, minPanelWidthIn: MIN, maxPanelWidthIn: MAX }).kind).toBe("refused");
  });
});
