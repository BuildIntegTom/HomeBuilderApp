import { describe, expect, it } from "vitest";
import {
  decideRoofForm,
  maxRingRoofPitchIn12,
  maxRoofPanelGroundRunIn,
  roofPanelLengthForGroundRunIn,
} from "./roofPanelSpanLimit";
import { MAX_PANEL_LENGTH_IN } from "./ringFacetPanels";

describe("⚠ 16ft is a HORIZONTAL number and a roof panel is not horizontal", () => {
  it("what 18ft of panel actually reaches, pitch by pitch", () => {
    /* The table that made him agree this should be computed. His 16ft holds
       to about 6:12 and stops being true above it. Measured, not estimated. */
    const reach = (pitch: number) => Number((maxRoofPanelGroundRunIn(pitch) / 12).toFixed(2));
    expect(reach(2)).toBe(17.76);
    expect(reach(4)).toBe(17.08);
    expect(reach(6)).toBe(16.1);
    expect(reach(8)).toBe(14.98);
    expect(reach(12)).toBe(12.73);
  });

  it("⚠ a flat 16ft rule would overrun the panel limit above 6:12", () => {
    for (const pitch of [8, 10, 12]) {
      const needed = roofPanelLengthForGroundRunIn(16 * 12, pitch);
      expect({ pitch, overruns: needed > 18 * 12 }).toEqual({ pitch, overruns: true });
    }
    for (const pitch of [2, 4, 6]) {
      const needed = roofPanelLengthForGroundRunIn(16 * 12, pitch);
      expect({ pitch, overruns: needed > 18 * 12 }).toEqual({ pitch, overruns: false });
    }
  });

  it("the two conversions are inverses of each other", () => {
    for (const pitch of [0, 3, 4, 7, 12]) {
      const ground = maxRoofPanelGroundRunIn(pitch);
      expect(roofPanelLengthForGroundRunIn(ground, pitch)).toBeCloseTo(18 * 12, 6);
    }
  });

  it("a flat roof reaches the panel's full length, because it IS horizontal", () => {
    expect(maxRoofPanelGroundRunIn(0)).toBe(18 * 12);
  });
});

describe("which roof a building gets", () => {
  it("a small building sheds, and says why", () => {
    // "If the roof panels length is 0-16, then gable ends spawn as shed roof"
    const d = decideRoofForm({ buildingWidthIn: 10 * 12, pitchIn12: 4 });
    expect(d.kind).toBe("shed");
    expect(d.panelGroundRunIn).toBe(120);
    expect(d.reason).toContain("clear across");
  });

  it("⚠ a wide building peaks, because one panel cannot reach across it", () => {
    // "if longer than that, then [peaked] roof"
    const d = decideRoofForm({ buildingWidthIn: 30 * 12, pitchIn12: 4 });
    expect(d.kind).toBe("peaked");
    expect(d.panelGroundRunIn).toBe(15 * 12);
    expect(d.reason).toContain("Split at a ridge");
    expect(d.refusal).toBeNull();
  });

  it("⚠ the pitch moves the line, which is the whole point of computing it", () => {
    /* A 17ft building sheds at 2:12 and peaks at 8:12, on the same footprint.
       A fixed 16ft rule would have peaked both or shed both. */
    const width = 17 * 12;
    expect(decideRoofForm({ buildingWidthIn: width, pitchIn12: 2 }).kind).toBe("shed");
    expect(decideRoofForm({ buildingWidthIn: width, pitchIn12: 8 }).kind).toBe("peaked");
  });

  it("a peak can be asked for on a building that does not need one", () => {
    // "some settings to be able to do peaked roof even if it's a small building"
    const d = decideRoofForm({ buildingWidthIn: 10 * 12, pitchIn12: 4, forcePeaked: true });
    expect(d.kind).toBe("peaked");
    expect(d.panelGroundRunIn).toBe(60);
    expect(d.reason).toContain("asked for");
  });

  it("⚠ refuses a building too wide even split at the ridge, naming both numbers", () => {
    /* A 60ft building at 12:12 needs 30ft of ground per side and a 42ft
       panel. Nothing models a bearing line between wall and ridge yet, so it
       says so rather than drawing a panel nobody can build. */
    const d = decideRoofForm({ buildingWidthIn: 60 * 12, pitchIn12: 12 });
    expect(d.refusal).toContain("30.0ft");
    expect(d.refusal).toContain("needs a bearing line");
  });

  it("the panel length it reports is the length the shop would cut", () => {
    const d = decideRoofForm({ buildingWidthIn: 24 * 12, pitchIn12: 6 });
    expect(d.kind).toBe("peaked");
    expect(d.panelLengthIn).toBeCloseTo(roofPanelLengthForGroundRunIn(12 * 12, 6), 9);
    expect(d.panelLengthIn).toBeGreaterThan(12 * 12);
  });
});

describe("⚠⚠ a ring roof's pitch ceiling is a CURVE, not a number", () => {
  /* The answer to his own 2026-12-01 question. A ring roof panel reaches the
     full width of the ring — it cannot be split at a ridge — so the only
     ceiling is the 18ft panel, and it falls away fast as the ring widens. */
  const TABLE: [number, number | null][] = [
    [8, 24],
    [10, 17],
    [12, 13],
    [14, 9],
    [16, 6],
    [18, null],
    [20, null],
  ];

  it("the steepest pitch each ring width reaches, measured", () => {
    for (const [ringFt, expected] of TABLE) {
      expect(maxRingRoofPitchIn12(ringFt * 12, { hardCeilingIn12: 40 })).toBe(expected);
    }
  });

  it("the panel at that pitch fits and the next one up does not", () => {
    for (const [ringFt, expected] of TABLE) {
      if (expected === null) {
        /* ⚠ Even 1:12 overruns — the ring alone is already the whole panel. */
        expect(roofPanelLengthForGroundRunIn(ringFt * 12, 1)).toBeGreaterThan(MAX_PANEL_LENGTH_IN);
        continue;
      }
      expect(roofPanelLengthForGroundRunIn(ringFt * 12, expected)).toBeLessThanOrEqual(MAX_PANEL_LENGTH_IN + 1e-9);
      expect(roofPanelLengthForGroundRunIn(ringFt * 12, expected + 1)).toBeGreaterThan(MAX_PANEL_LENGTH_IN);
    }
  });

  it("⚠ WHY THE APP'S CAP IS 13 — it is what a 12ft ring reaches, so the PANEL decides from there up", () => {
    /* His first guess, 9/12, is exactly a 14ft ring's own ceiling — a sound
       line, and one that would have held a 12ft ring below what it can
       build. Shown the curve he moved the cap to 13 (2026-12-02). */
    expect(maxRingRoofPitchIn12(14 * 12, { hardCeilingIn12: 40 })).toBe(9);
    expect(maxRingRoofPitchIn12(12 * 12, { hardCeilingIn12: 40 })).toBe(13);
    /* At the app's cap of 13, every ring 12ft and wider is limited by its
       own panel rather than by the cap. That is the property the number was
       chosen for, so it is the one asserted. */
    for (const ringFt of [12, 13, 14, 15, 16, 17]) {
      const geometric = maxRingRoofPitchIn12(ringFt * 12, { hardCeilingIn12: 40 });
      expect(geometric === null || geometric <= 13, `${ringFt}ft ring`).toBe(true);
    }
    /* And below 12ft the cap IS doing work — without it the dial would offer
       a 17:12 or a 24:12 roof. */
    expect(maxRingRoofPitchIn12(10 * 12, { hardCeilingIn12: 40 })).toBe(17);
    expect(maxRingRoofPitchIn12(10 * 12, { hardCeilingIn12: 13 })).toBe(13);
  });

  it("returns the LOWER of the preference ceiling and what the ring allows", () => {
    /* A narrow ring: the preference binds. */
    expect(maxRingRoofPitchIn12(12 * 12, { hardCeilingIn12: 9 })).toBe(9);
    /* A wide one: the panel binds, below the preference. */
    expect(maxRingRoofPitchIn12(16 * 12, { hardCeilingIn12: 9 })).toBe(6);
    expect(maxRingRoofPitchIn12(16 * 12, { hardCeilingIn12: 13 })).toBe(6);
  });

  it("a ring with no width has no answer", () => {
    expect(maxRingRoofPitchIn12(0)).toBeNull();
    expect(maxRingRoofPitchIn12(-10)).toBeNull();
  });

  it("⚠ a ring cannot borrow the gable roof's way out, and that is the reason it is capped lower", () => {
    /* `decideRoofForm` halves a too-wide building at a ridge. A 16ft ring at
       9:12 needs a 240in panel; halving it would be a 120in panel, well
       inside the limit — and it is not available, because a panel that stops
       short of either wall leaves its joist hanging. */
    const ringIn = 16 * 12;
    expect(roofPanelLengthForGroundRunIn(ringIn, 9)).toBeGreaterThan(MAX_PANEL_LENGTH_IN);
    expect(roofPanelLengthForGroundRunIn(ringIn / 2, 9)).toBeLessThan(MAX_PANEL_LENGTH_IN);
    expect(decideRoofForm({ buildingWidthIn: ringIn, pitchIn12: 9 }).refusal).toBeNull();
  });
});
