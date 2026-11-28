import { describe, expect, it } from "vitest";
import {
  buildBigHeaderBeamMembers,
  buildBigHeaderMembers,
  buildBracedPanelMembers,
  buildDoorHeaderMembers,
  buildWindowHeaderMembers,
  computePanelCutList,
  memberLocalCornersIn,
  PLATE_2X4_WIDTH_IN,
  type PanelMember,
} from "./index";

/**
 * ⚠ **A 2x4 IS 3½in WIDE, AND FOR MONTHS THE HEADER FAMILY DREW ONE THAT WAS
 * NOT** (found and fixed 2026-11-28).
 *
 * Every truss-web brace in a Door Header, a Window Header, a Big Header and a
 * Big Header Beam was modelled WIDER than the stock it is cut from — by 0.13in
 * on a 24in window header and by **0.689in on a Big Header Beam, 20% of the
 * board**. The cause is in `computeHeaderBraceTrapezoidCornersIn`: a level end
 * carrying `boundaryXIn` shifts its own centreline, that shift changes the
 * board's direction, and the shift was sized from the direction BEFORE it
 * moved. See that function's own doc comment for the arithmetic.
 *
 * ## ⚠ Why this needed a new test rather than a tightened old one
 *
 * The app **was already reporting it.** `describeEndCutForShop` puts *"CHECK:
 * the modelled board is N off this stock width"* on exactly these rows, and
 * three of them print on the Tiny House's own shop drawings. It was being read
 * as a leftover false positive from the 2026-11-25 jig work, because the
 * member that warning was first calibrated against — a braced WALL panel's
 * diagonal — measures exactly 3.5000 and always has. **One family being right
 * is not the family being right.**
 *
 * So this file does not assert the warning stopped firing, which a looser
 * threshold would satisfy. It measures each brace's own 8-corner solid and
 * demands the board be its stock, with no reference to the arithmetic under
 * test — the same shape as `apps/web/app/shopCutCheckOnOctagon.test.ts`, and
 * for the same reason.
 */

/**
 * The board's across-the-cut dimension, measured off the solid: the extent of
 * the prism along the unit normal of its own long face.
 *
 * ⚠ For a true board (long edges parallel) this is the stock width. For a
 * board whose long edges are NOT parallel it reads the widest point, which is
 * why it catches an over-wide parallelogram as well as a true trapezoid.
 */
function solidAcrossIn(member: PanelMember): number | null {
  const corners = memberLocalCornersIn(member);
  if (corners.length !== 8) return null;
  const near = corners.slice(0, 4);
  const seg = (i: number, j: number): [number, number] => [
    near[j]![0] - near[i]![0],
    near[j]![1] - near[i]![1],
  ];
  const len = (e: [number, number]) => Math.hypot(e[0], e[1]);
  const e01 = seg(0, 1);
  const e12 = seg(1, 2);
  const e23 = seg(2, 3);
  const e30 = seg(3, 0);
  /* The longer of the two opposite pairs — the winding can put either pair in
     either slot, the same robust split `describeBraceEndCuts` makes. */
  const longIs0123 = len(e01) + len(e23) > len(e12) + len(e30);
  const longEdge = longIs0123 ? e01 : e12;
  const atCorner = longIs0123 ? 0 : 1;
  if (!(len(longEdge) > 0)) return null;
  const along: [number, number, number] = [longEdge[0], longEdge[1], 0];
  const base = near[atCorner]!;
  const far = corners[atCorner + 4]!;
  const sweep: [number, number, number] = [far[0] - base[0], far[1] - base[1], far[2] - base[2]];
  const normal: [number, number, number] = [
    along[1] * sweep[2] - along[2] * sweep[1],
    along[2] * sweep[0] - along[0] * sweep[2],
    along[0] * sweep[1] - along[1] * sweep[0],
  ];
  const mag = Math.hypot(normal[0], normal[1], normal[2]);
  if (!(mag > 0)) return null;
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of corners) {
    const d = (p[0] * normal[0] + p[1] * normal[1] + p[2] * normal[2]) / mag;
    lo = Math.min(lo, d);
    hi = Math.max(hi, d);
  }
  return hi - lo;
}

const DEPTH_IN = 15.5;

/** Every header-like assembly that builds truss-web braces, at sizes the app
 *  really emits — a door, three window headers (the three the Tiny House
 *  itself prints), and both Big Header forms. */
function bracesByAssembly(): { label: string; members: PanelMember[] }[] {
  return [
    { label: "door header 36x40", members: buildDoorHeaderMembers(36, DEPTH_IN, 40) },
    { label: "window header 24x40", members: buildWindowHeaderMembers(24, DEPTH_IN, 40) },
    { label: "window header 32.125x37", members: buildWindowHeaderMembers(32.125, DEPTH_IN, 37) },
    { label: "window header 48x40", members: buildWindowHeaderMembers(48, DEPTH_IN, 40) },
    /* ⚠ The two worst cases, and NEITHER appears on the Tiny House — the
       template whose shop drawings surfaced this. A walk of one building's
       sheets is not a walk of the catalogue. */
    { label: "big header 96x24", members: buildBigHeaderMembers(96, DEPTH_IN, 24, false, "plywood") },
    { label: "big header 96x24 2x4 jacks", members: buildBigHeaderMembers(96, DEPTH_IN, 24, false, "plywood+2x4") },
    { label: "big header beam 96x24", members: buildBigHeaderBeamMembers(96, DEPTH_IN, 24) },
    { label: "big header beam 144x30", members: buildBigHeaderBeamMembers(144, DEPTH_IN, 30) },
  ];
}

describe("a header truss-web brace is cut from a 2x4, so it is 3.5in across", () => {
  it("every brace in every header-family assembly measures its stock, off the solid", () => {
    let measured = 0;
    for (const { label, members } of bracesByAssembly()) {
      for (const member of members) {
        if (member.role !== "brace") continue;
        if (member.position.trapezoidCornersIn === undefined) continue;
        const solid = solidAcrossIn(member);
        expect(solid, `${label} / ${member.memberId}: no solid`).not.toBeNull();
        /* ⚠ 1e-9, not the shop note's 1/32in. The fixed point converges to
           machine precision, so there is no reason to allow a residual — and
           a loose bound here is exactly how 0.689in went unnoticed. */
        expect(
          solid!,
          `${label} / ${member.memberId}: modelled ${solid!.toFixed(4)}in across, stock is ${PLATE_2X4_WIDTH_IN}in`,
        ).toBeCloseTo(PLATE_2X4_WIDTH_IN, 9);
        measured += 1;
      }
    }
    /* Pinned so this can never pass by finding no braces to measure. */
    expect(measured).toBeGreaterThanOrEqual(20);
  });

  /* ⚠ The regression numbers, so a revert is loud rather than quiet. These
     are what the old code emitted for the perpendicular width of the first
     brace of each assembly; every one of them is wrong, and they are recorded
     here only to say how wrong. */
  it("the four measured regressions are gone, by their own numbers", () => {
    const before: Record<string, number> = {
      "window header 24x40": 3.6285,
      "window header 32.125x37": 3.7097,
      "window header 48x40": 3.7563,
      "door header 36x40": 3.699,
      "big header beam 96x24": 4.189,
    };
    for (const { label, members } of bracesByAssembly()) {
      const was = before[label];
      if (was === undefined) continue;
      const first = members.find((m) => m.role === "brace" && m.position.trapezoidCornersIn)!;
      const now = solidAcrossIn(first)!;
      expect(Math.abs(was - PLATE_2X4_WIDTH_IN), `${label}: regression baseline is not wrong`).toBeGreaterThan(
        1 / 32,
      );
      expect(now).toBeCloseTo(PLATE_2X4_WIDTH_IN, 9);
    }
  });

  /* ⚠ The control, and the reason the bug survived: a braced WALL panel's
     diagonal shifts only ONE end and has always measured its stock exactly.
     The jig CHECK was calibrated against this member in 2026-10, so a header
     brace firing it looked like the warning being wrong rather than the
     board. Pinned so a future change to the shared corner math cannot quietly
     break the family that was right. */
  it("a braced WALL panel's diagonal was always true, and still is", () => {
    for (const pattern of ["chevron", "hatch"] as const) {
      for (const mirrored of [false, true]) {
        const members = buildBracedPanelMembers(48, DEPTH_IN, 120, false, pattern, mirrored, false, "blocking");
        let seen = 0;
        for (const member of members) {
          if (member.role !== "brace" || member.position.trapezoidCornersIn === undefined) continue;
          expect(solidAcrossIn(member)!, `${pattern}/${mirrored} ${member.memberId}`).toBeCloseTo(
            PLATE_2X4_WIDTH_IN,
            9,
          );
          seen += 1;
        }
        expect(seen).toBeGreaterThan(0);
      }
    }
  });

  /* ⚠ A plumb brace has xA === xB. The first version of the fix picked an
     end's converged centre with `nearXIn === xA`, which hands BOTH ends end
     A's centre on such a brace. It is keyed on the end itself now; this is
     the case that would have caught it. */
  it("survives a brace whose two ends share an X", () => {
    for (const { label, members } of bracesByAssembly()) {
      for (const member of members) {
        if (member.role !== "brace") continue;
        const tc = member.position.trapezoidCornersIn;
        if (tc === undefined) continue;
        for (const c of tc) {
          expect(Number.isFinite(c.xIn), `${label}: non-finite corner X`).toBe(true);
          expect(Number.isFinite(c.zIn), `${label}: non-finite corner Z`).toBe(true);
        }
      }
    }
    /* The degenerate shape itself, straight at the corner math. */
    const widthIn = 1;
    const members = buildWindowHeaderMembers(widthIn, DEPTH_IN, 40);
    for (const member of members) {
      if (member.role !== "brace") continue;
      for (const c of member.position.trapezoidCornersIn ?? []) {
        expect(Number.isFinite(c.xIn)).toBe(true);
        expect(Number.isFinite(c.zIn)).toBe(true);
      }
    }
  });
});
