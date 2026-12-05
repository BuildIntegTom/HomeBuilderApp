import { describe, expect, it } from "vitest";
import { buildRectangleFootprint } from "./footprint";
import { buildOctagonFootprint } from "./octagon";
import { wallCompassDirection } from "./wallCompassDirection";
import { insertBumpOut } from "./bumpOut";
import {
  cornerOwnership,
  discardLockedWidths,
  gapEndFor,
  isMiteredShape,
  retile,
  retilePreservingOpenings,
  retilePreservingOpeningsWithRunStopMemory,
  wallGeometryFor,
} from "./retile";
import { reconcileBracedPlacement } from "./bracedPlacement";
import {
  cornerBandMiddleIn,
  getOpeningAnchors,
  retileWithOpenings,
  safetyGapWidthForRunIn,
  TILER_MAX_PANEL_WIDTH_IN,
  TILER_MIN_PANEL_WIDTH_IN,
  type OpeningAnchor,
} from "./tiling";
import type { RunStopOpeningMemory } from "./runStopOpenings";
import type { Footprint, PanelSlot, WallRunStop } from "./types";

const THICKNESS_IN = 15.5;
const STANDARD_WIDTH_IN = 40;
const CORNER_PANEL_WIDTH_IN = 24;
// Huge spacing so only rule 1 (corner-touching) fires, keeping fixture
// outputs predictable for tests that aren't specifically about bracing.
const allPrimary = (fp: Footprint) => new Set(fp.corners.map((c) => c.id));

describe("isMiteredShape", () => {
  it("is false for a rectangle and true for an octagon", () => {
    expect(isMiteredShape(buildRectangleFootprint(30, 20))).toBe(false);
    expect(isMiteredShape(buildOctagonFootprint(30, 20))).toBe(true);
  });
});

describe("gapEndFor", () => {
  it("uses the least-accessible-corner rule on a rectangle", () => {
    const fp = buildRectangleFootprint(30, 20);
    const wallAB = fp.walls.find((w) => w.id === "AB")!;
    // A=(0,0), B=(30,0); least-accessible "A" is closer to start, so the
    // gap goes at the far ("end") side.
    expect(gapEndFor(fp, wallAB, "A")).toBe("end");
  });

  it("uses the per-wall safety-corner rule on an octagon (ignores the passed corner id)", () => {
    const fp = buildOctagonFootprint(30, 20);
    const wall = fp.walls.find((w) => w.id === "01")!;
    // Same result regardless of the (irrelevant, for a mitered shape) 2nd arg.
    expect(gapEndFor(fp, wall, "0")).toBe(gapEndFor(fp, wall, "4"));
  });
});

describe("cornerOwnership", () => {
  it("gives every corner of a plain rectangle to the LONGER wall, which runs through (2026-10-01)", () => {
    const fp = buildRectangleFootprint(30, 20);
    const ownership = cornerOwnership(fp, allPrimary(fp), THICKNESS_IN);
    // AB (30ft) meets BC (20ft) at B: AB is LONGER, so AB runs through and owns
    // the corner, and BC butts into it — inset by thicknessIn at its start.
    //
    // ⚠ This test used to assert the exact opposite ("the (tied)
    // shorter-or-lower-id wall"). Tommy's decision of 2026-09-30/10-01 inverted
    // it: on his 241 x 155in rectangle the short walls were running
    // vertex-to-vertex past where the long walls' panels stopped — *"the short
    // sides seem to protrude a little past where it should."*
    expect(ownership["AB"]!.end).toEqual({ hasCorner: true, insetAmount: 0, extraLengthIn: 0 });
    expect(ownership["BC"]!.start).toEqual({ hasCorner: false, insetAmount: THICKNESS_IN, extraLengthIn: 0 });
    // Both long walls own BOTH their corners; both short walls own neither.
    expect(ownership["AB"]!.start.hasCorner).toBe(true);
    expect(ownership["CD"]!.start.hasCorner).toBe(true);
    expect(ownership["CD"]!.end.hasCorner).toBe(true);
    expect(ownership["BC"]!.end.hasCorner).toBe(false);
    expect(ownership["DA"]!.start.hasCorner).toBe(false);
    expect(ownership["DA"]!.end.hasCorner).toBe(false);
  });

  it("PINWHEELS a square, where every corner is a tie: each wall owns its START corner only", () => {
    // The tiebreak, which is now the common case rather than an exception — a
    // square has four tied corners. A tie goes to the SUCCESSOR wall, so every
    // wall owns its start and butts at its end, every run comes out the same
    // length, and all four walls are the same part. An id- or index-based
    // tiebreak would instead give AB two corners and DA none.
    const fp = buildRectangleFootprint(24, 24);
    const ownership = cornerOwnership(fp, allPrimary(fp), THICKNESS_IN);
    for (const id of ["AB", "BC", "CD", "DA"]) {
      expect(ownership[id]!.start).toEqual({ hasCorner: true, insetAmount: 0, extraLengthIn: 0 });
      expect(ownership[id]!.end).toEqual({ hasCorner: false, insetAmount: THICKNESS_IN, extraLengthIn: 0 });
    }
    // Exactly one owner per corner, which is the property that actually matters.
    const owners = fp.walls.filter((w) => ownership[w.id]!.start.hasCorner).length;
    expect(owners).toBe(4);
  });

  it("is decided on whole EIGHTHS of fabrication length, so a 1/8in difference really does decide it", () => {
    // Not a tolerance, deliberately: the comparison is an integer identity on
    // the same grid the tiler sizes runs from. An octagon — the one shape whose
    // nominally-equal sides can differ by an eighth after snapping — never
    // reaches this rule at all, because all its corners are mitered.
    const square = buildRectangleFootprint(24, 24);
    const tied = cornerOwnership(square, allPrimary(square), THICKNESS_IN);
    expect(tied["AB"]!.end.hasCorner).toBe(false); // tie -> successor

    // 24ft vs 24ft + 1/8in: no longer a tie, and AB (the longer) takes it.
    const nudged = buildRectangleFootprint(24 + 0.125 / 12, 24);
    const broken = cornerOwnership(nudged, allPrimary(nudged), THICKNESS_IN);
    expect(broken["AB"]!.end.hasCorner).toBe(true);
    expect(broken["BC"]!.start.hasCorner).toBe(false);
  });

  it("leaves every corner of an OCTAGON owned by both its walls — mitered corners never ask about length", () => {
    // The flip of 2026-10-01 is gated behind `isRightAngleCorner`, so a mitered
    // shape is untouched by it. Asserted rather than argued, because an octagon's
    // eight sides are NOT bit-identically equal after snapping and a strict
    // length comparison would otherwise flip ownership on a rounding difference.
    for (const fp of [buildOctagonFootprint(30, 20), buildOctagonFootprint(30, 30)]) {
      const ownership = cornerOwnership(fp, allPrimary(fp), THICKNESS_IN);
      for (const wall of fp.walls) {
        expect(ownership[wall.id]).toEqual({
          start: { hasCorner: true, insetAmount: 0, extraLengthIn: 0 },
          end: { hasCorner: true, insetAmount: 0, extraLengthIn: 0 },
        });
      }
    }
    // And on the REGULAR octagon the eight nominally-equal sides really are
    // unequal after snapping, which is what makes this test worth having: a
    // strict length comparison would decide ownership on a rounding difference
    // if it ever ran here. It does not run here. **Measured spread on a 30ft
    // regular octagon: just under 1/5in** — bigger than the 1/16in the corners
    // themselves move, because a 45deg side's length amplifies a corner move
    // (and because the clip ratio is itself irrational). Asserted loosely, since
    // the number that matters is "not zero".
    const regular = buildOctagonFootprint(30, 30);
    const lengths = regular.walls.map((w) => w.lengthFt);
    expect(new Set(lengths.map((l) => l.toFixed(9))).size).toBeGreaterThan(1);
    const spreadIn = (Math.max(...lengths) - Math.min(...lengths)) * 12;
    expect(spreadIn).toBeGreaterThan(1 / 8);
    expect(spreadIn).toBeLessThan(0.25);
  });

  it("matches the pixel-verified reflex-corner rule on a bump-out'd shape", () => {
    const fp = buildRectangleFootprint(30, 20);
    const { footprint: bumped, primaryCornerIds } = insertBumpOut(fp, "AB", 10, 15, 5, allPrimary(fp));
    // corners: A(0), pa(1), paOut(2), pbOut(3), pb(4), B(5), C(6), D(7).
    // Reflex corner at "1" (pa): wall "0-1" (original, has a primary
    // endpoint) must win and extend by thicknessIn; wall "1-2" (new jog)
    // must NOT inset at all (see retile.ts's doc comment for why a flat
    // inset leaves a real gap here — this was originally caught by direct
    // pixel measurement in the browser).
    const ownership = cornerOwnership(bumped, primaryCornerIds, THICKNESS_IN);
    expect(ownership["01"]!.end).toEqual({ hasCorner: true, insetAmount: 0, extraLengthIn: THICKNESS_IN });
    expect(ownership["12"]!.start).toEqual({ hasCorner: false, insetAmount: 0, extraLengthIn: 0 });
  });
});

describe("retile", () => {
  it("produces corner-owning slots at both ends of every wall on a plain rectangle", () => {
    const fp = buildRectangleFootprint(30, 20);
    const slots = retile(fp, "A", allPrimary(fp), STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      expect(slots[wall.id]).toBeDefined();
      expect(slots[wall.id]!.length).toBeGreaterThan(0);
    }
  });

  it("marks a safety-oct-corner slot on every wall of an octagon", () => {
    const fp = buildOctagonFootprint(30, 20);
    const slots = retile(fp, "0", allPrimary(fp), STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      expect(slots[wall.id]!.some((s) => s.type === "safety-oct-corner")).toBe(true);
    }
  });

  it("places NO braced panel on any wall of a freshly drawn building", () => {
    /* ⚠ **This test is the inverse of the one that stood here**, which
       asserted that every wall came back WITH braced panels, each stamped with
       the `bracedSeed`'s default pattern and mirror. Both of the rules that
       put them there were retired on 2026-11-02 (B17) and `BracedSeed` was
       deleted with them — see the record at the top of `bracedPlacement.ts`.
       A freshly drawn building now has plain standard panels, and the wall
       brace pattern lays half a figure on every one of them instead. */
    const fp = buildRectangleFootprint(30, 20);
    const slots = retile(fp, "A", allPrimary(fp), STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      expect(slots[wall.id]!.filter((x) => x.type === "braced"), wall.id).toEqual([]);
      // Non-vacuous: the walls exist and carry real panels.
      expect(slots[wall.id]!.some((x) => x.type === "standard"), wall.id).toBe(true);
    }
  });
});

describe("retilePreservingOpenings", () => {
  it("preserves an existing window on an id-stable wall (dragWall/editWallLength style: same-id old slots passed straight through)", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const plainSlots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    const cdSlots = plainSlots["CD"]!.slice();
    const standardIdx = cdSlots.findIndex((s) => s.type === "standard");
    cdSlots[standardIdx] = { type: "window", widthIn: 36 };
    const oldSlots = { ...plainSlots, CD: cdSlots };

    const nextSlots = retilePreservingOpenings(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      oldSlots);
    expect(nextSlots["CD"]!.some((s) => s.type === "window")).toBe(true);
    // A wall whose old slots were untouched re-tiles identically to plain retile.
    expect(nextSlots["AB"]).toEqual(plainSlots["AB"]);
  });

  it("falls back to a plain (opening-free) tile when a wall has no entry in oldSlotsByNewWallId", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const plainSlots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    const nextSlots = retilePreservingOpenings(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      {});
    expect(nextSlots["AB"]!.some((s) => s.type === "window" || s.type === "door")).toBe(false);
    expect(nextSlots["AB"]).toEqual(plainSlots["AB"]);
  });

  it("preserves an opening across insertBumpOut's id renumbering (a caller-built correlation map), but a brand-new jog wall gets no openings", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const plainSlots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    const cdSlots = plainSlots["CD"]!.slice();
    const standardIdx = cdSlots.findIndex((s) => s.type === "standard");
    cdSlots[standardIdx] = { type: "door", widthIn: 36 };

    const { footprint: bumped, primaryCornerIds: nextPrimary } = insertBumpOut(fp, "AB", 10, 15, 5, primary);
    // Per insertBumpOut's own renumbering (corners: A(0), pa(1), paOut(2),
    // pbOut(3), pb(4), B(5), C(6), D(7) — same convention the
    // cornerOwnership bump-out test above documents), wall "CD"
    // (untouched by the bump-out on "AB") becomes wall "67" — this is
    // exactly the kind of caller-built point-pair correlation
    // handleAddBumpOut assembles in page.tsx.
    const nextSlots = retilePreservingOpenings(
      bumped,
      [...nextPrimary][0]!,
      nextPrimary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      { "67": cdSlots });
    expect(nextSlots["67"]!.some((s) => s.type === "door")).toBe(true);
    // The bump-out's own new jog wall has no old counterpart at all.
    const jogWall = bumped.walls.find((w) => w.startCorner === "1" && w.endCorner === "2")!;
    expect(nextSlots[jogWall.id]!.some((s) => s.type === "window" || s.type === "door")).toBe(false);
  });

  it("preserves a wall's own prior braced-panel decisions (type, pattern, mirror) across a retile, instead of re-seeding them", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const plainSlots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    /* The user turns one standard panel on wall AB into a braced one and
       picks a style for it. ⚠ Hand-placed, because since B17 nothing seeds a
       braced panel for the test to find — which makes this a BETTER fixture
       than the one it replaces: that one flipped the style of a slot the
       seismic rule had already braced, so "preserved" and "re-seeded as
       braced" looked alike in the type and differed only in the style. Here
       the type itself is the user's, so a re-seed would have nothing to
       re-seed and a dropped decision shows up as a plain standard panel. */
    const abSlots = plainSlots["AB"]!.slice();
    const standardIdx = abSlots.findIndex((x) => x.type === "standard");
    expect(standardIdx).toBeGreaterThan(-1);
    abSlots[standardIdx] = { ...abSlots[standardIdx]!, type: "braced", bracedPattern: "hatch", bracedMirrored: true };
    const oldSlots = { ...plainSlots, AB: abSlots };

    // Retile again — if the user's choice were dropped rather than carried,
    // this wall would come back with no braced panel on it at all.
    const nextSlots = retilePreservingOpenings(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      oldSlots);
    const braced = nextSlots["AB"]!.filter((x) => x.type === "braced");
    expect(braced.length).toBe(1);
    expect(braced[0]!.bracedPattern).toBe("hatch");
    expect(braced[0]!.bracedMirrored).toBe(true);
  });
});

describe("openingSeed (default door/window on a freshly-panelized wall)", () => {
  /** The catalog's `seedWindowWidthsIn` - 4ft south, 2ft everywhere else. */
  const SEED_WIDTHS = { southIn: 48, elsewhereIn: 24 };
  const seed = (randomFn: () => number) => ({ randomFn, windowWidthsIn: SEED_WIDTHS });

  it("seeds exactly 1 door + 1 window on a fresh East-facing wall, never at either corner-touching position", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const slots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN, seed(() => 0));
    const bc = slots["BC"]!; // BC faces East (see wallCompassDirection.test.ts)
    expect(bc.filter((s) => s.type === "door").length).toBe(1);
    expect(bc.filter((s) => s.type === "window").length).toBe(1);
    /* ⚠ **The claim is checked directly now.** It used to be inferred: rule
       1 of `applyBracedPlacement` braced the standard panel touching each
       corner, so finding two braces on the wall proved that neither
       corner-touching position had been taken by an opening. Rule 1 was
       retired on 2026-11-02 (B17) and that proxy went with it. His decision
       — a default opening may never take a corner-touching position —
       did not, so the ordinals are read off the wall and asserted as
       themselves, which is a stronger test than the one it replaces. */
    const familyIndices = bc.map((x, i) => (x.type === "standard" || x.type === "braced" ? i : -1)).filter((i) => i !== -1);
    expect(familyIndices.length).toBeGreaterThan(2);
    const openingIndices = bc.map((x, i) => (x.type === "door" || x.type === "window" ? i : -1)).filter((i) => i !== -1);
    expect(openingIndices).toHaveLength(2);
    for (const i of openingIndices) {
      expect(i, `opening at slot ${i} of ${bc.length}`).not.toBe(familyIndices[0]);
      expect(i, `opening at slot ${i} of ${bc.length}`).not.toBe(familyIndices[familyIndices.length - 1]);
    }
  });

  it("⚠ gives the SOUTH wall a 4ft window and every other wall a 2ft one", () => {
    /* > *"Let's auto spawn windows to either be a 4' window on the south side
       >  and 2' windows one per wall on the other walls."* - Tommy, 2026-11-03

       Asked what counts as south, he chose walls facing dead S only. On a
       rectangle that is exactly one of the four. */
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const slots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN, seed(() => 0));
    const byFacing = new Map(fp.walls.map((w) => [w.id, wallCompassDirection(w, fp)]));
    const southWalls = fp.walls.filter((w) => byFacing.get(w.id) === "S");
    expect(southWalls, "a rectangle has exactly one dead-south wall").toHaveLength(1);

    for (const wall of fp.walls) {
      const windows = slots[wall.id]!.filter((x) => x.type === "window");
      expect(windows, `${wall.id} (${byFacing.get(wall.id)})`).toHaveLength(1);
      expect(windows[0]!.widthIn, `${wall.id} (${byFacing.get(wall.id)})`).toBe(
        byFacing.get(wall.id) === "S" ? SEED_WIDTHS.southIn : SEED_WIDTHS.elsewhereIn,
      );
    }
  });

  it("⚠ a door still takes the panel's own width, not a seeded one", () => {
    /* He specified windows and only windows changed - his answer when asked.
       A door's widths come from a door schedule, not from this module. */
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const slots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN, seed(() => 0));
    const doors = Object.values(slots).flat().filter((x) => x.type === "door");
    expect(doors.length).toBeGreaterThan(0);
    for (const d of doors) {
      expect(d.widthIn).not.toBe(SEED_WIDTHS.southIn);
      expect(d.widthIn).not.toBe(SEED_WIDTHS.elsewhereIn);
    }
  });

  it("seeds only a window (no door) on a fresh North-facing wall", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const slots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN, seed(() => 0));
    const ab = slots["AB"]!; // AB faces North
    expect(ab.filter((s) => s.type === "door").length).toBe(0);
    expect(ab.filter((s) => s.type === "window").length).toBe(1);
  });

  it("seeds no default openings at all when openingSeed is omitted (today's exact behavior)", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const slots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      expect(slots[wall.id]!.some((s) => s.type === "window" || s.type === "door")).toBe(false);
    }
  });

  it("skips seeding (and doesn't crash) on a wall too short for any standard slot", () => {
    // Both ends want a corner (24in each) on a 36in wall — resolveCorners
    // merges them into one corner panel spanning the whole wall, with no
    // standard-family slot at all for a default opening to claim.
    const tinyFp: Footprint = {
      corners: [
        { id: "X", point: { x: 0, y: 0 } },
        { id: "Y", point: { x: 3, y: 0 } },
      ],
      walls: [{ id: "XY", startCorner: "X", endCorner: "Y", lengthFt: 3 }],
    };
    const slots = retile(tinyFp, "X", new Set(["X", "Y"]), STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN, seed(() => 0));
    expect(slots["XY"]).toEqual([{ type: "corner", widthIn: 36 }]);
  });

  it("seeds a default window on a wall with no old counterpart when openingSeed is supplied (retilePreservingOpenings)", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const nextSlots = retilePreservingOpenings(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      {},
      seed(() => 0));
    expect(nextSlots["AB"]!.some((s) => s.type === "window")).toBe(true);
  });

  it("never re-seeds a wall whose old slots are being preserved", () => {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const plainSlots = retile(fp, "A", primary, STANDARD_WIDTH_IN, CORNER_PANEL_WIDTH_IN, THICKNESS_IN);
    const nextSlots = retilePreservingOpenings(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      CORNER_PANEL_WIDTH_IN,
      THICKNESS_IN,
      plainSlots,
      seed(() => 0));
    expect(nextSlots["AB"]!.some((s) => s.type === "window" || s.type === "door")).toBe(false);
  });
});

describe("wallGeometryFor", () => {
  it("returns geometry for an existing wall and null for a nonexistent one", () => {
    const fp = buildRectangleFootprint(30, 20);
    const geometry = wallGeometryFor(fp, "AB", allPrimary(fp), "A", THICKNESS_IN);
    expect(geometry).not.toBeNull();
    // AB is the longer wall at both corners (30ft against DA/BC's 20ft), so
    // since 2026-10-01 it RUNS THROUGH both of them and is inset at neither.
    // (It used to be inset at both, for 329in.)
    expect(geometry!.lengthIn).toBeCloseTo(30 * 12, 6);
    expect(geometry!.allowBorrow).toBe(true);

    expect(wallGeometryFor(fp, "nonexistent", allPrimary(fp), "A", THICKNESS_IN)).toBeNull();
  });

  it("disallows borrowing on a mitered (octagon) shape", () => {
    const fp = buildOctagonFootprint(30, 20);
    const geometry = wallGeometryFor(fp, "01", allPrimary(fp), "0", THICKNESS_IN);
    expect(geometry!.allowBorrow).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// CORNER ABSORB, END TO END — the 51in-75.5in two-corner band through the real
// retile path rather than through `tileWall` alone.
//
// The band's own arithmetic is covered in tiling.test.ts. What is covered
// here is the part `tileWall` cannot answer on its own: which walls of a real
// footprint actually own two corners and are actually short enough to land in
// it, and whether a Stage 3 run stop can put one there.
// ---------------------------------------------------------------------------
describe("corner absorb on real footprints", () => {
  const REAL_CORNER_WIDTH_IN = 25.5; // the catalog value — NOT this file's 24in fixture
  /* ⚠ READ FROM THE TILER. These were literals 24 and 48, and the floor moved
     to 15.5in on 2026-11-28 (the panel's own depth — Tommy, "2ft no longer the
     min, panel depth is"). That turned 14 legal panels across these octagons
     into reported "violations" — every one of them between 15.5in and 23.875in,
     i.e. buildable now and not before. Nothing about the shapes changed; the
     fixture's idea of the floor was stale. */
  const FLOOR_IN = TILER_MIN_PANEL_WIDTH_IN;
  const CEILING_IN = TILER_MAX_PANEL_WIDTH_IN;
  /** In the corner-absorb band, asked of the one function that defines it,
   *  rather than re-derived from literal band edges that have now moved twice. */
  const isBandWall = (runIn: number): boolean =>
    cornerBandMiddleIn(runIn, REAL_CORNER_WIDTH_IN, true, true, safetyGapWidthForRunIn(runIn)) !== null;

  /** Every fabricated panel of every wall, checked against the shop's limits
   * and against its own wall's total. Openings and the 0.75in gap board are
   * not fabricated panels for this purpose. */
  function fabricationViolations(
    fp: Footprint,
    slotsByWall: Record<string, import("./types").PanelSlot[]>,
    stops?: Record<string, import("./types").WallRunStop>,
    /** The octagons this helper was written for all name their corners
     * 0-7, so "0" stays the default and every existing caller is unchanged.
     * A rectangle's corners are A-D, and `wallGeometryFor` -> `gapEndFor`
     * throws outright on an id the shape does not have. */
    leastAccessible: string = "0",
  ): string[] {
    const out: string[] = [];
    for (const wall of fp.walls) {
      const slots = slotsByWall[wall.id] ?? [];
      const geometry = wallGeometryFor(fp, wall.id, allPrimary(fp), leastAccessible, THICKNESS_IN, stops)!;
      let sumEighths = 0;
      for (const slot of slots) {
        const fabricated =
          slot.type === "standard" || slot.type === "braced" || slot.type === "corner" || slot.type === "safety-oct-corner";
        if (fabricated && slot.widthIn < FLOOR_IN - 1e-9) {
          out.push(`${wall.id}: ${slot.type} ${slot.widthIn}in is under the ${FLOOR_IN}in minimum`);
        }
        if (fabricated && slot.widthIn > CEILING_IN + 1e-9) {
          out.push(`${wall.id}: ${slot.type} ${slot.widthIn}in is over the ${CEILING_IN}in ceiling`);
        }
        sumEighths += Math.round(slot.widthIn * 8);
      }
      if (sumEighths !== Math.round(geometry.lengthIn * 8)) {
        out.push(`${wall.id}: slots sum to ${sumEighths} eighths, run is ${Math.round(geometry.lengthIn * 8)}`);
      }
    }
    return out;
  }

  it("a small octagon — every wall in the band — now tiles legally on every wall", () => {
    // A regular octagon's side is 0.41421x its bounding box, so EVERY wall of
    // an octagon between 10.26ft and 15.09ft across sits in the 51in-75.5in
    // band, and every wall of an octagon owns BOTH its corners because the
    // corners are mitered. Small octagons were therefore broken outright:
    // each of the eight walls produced a panel the shop cannot build.
    //
    // MIN_DIMENSION_FT is 8ft, so these sizes are all drawable today.
    const violations: string[] = [];
    let bandWalls = 0;
    for (let acrossFt = 10.5; acrossFt <= 15; acrossFt += 0.5) {
      const fp = buildOctagonFootprint(acrossFt, acrossFt);
      const slots = retile(fp, "0", allPrimary(fp), STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
      for (const wall of fp.walls) {
        const runIn = wallGeometryFor(fp, wall.id, allPrimary(fp), "0", THICKNESS_IN)!.lengthIn;
        if (isBandWall(runIn)) bandWalls++;
      }
      violations.push(...fabricationViolations(fp, slots).map((v) => `${acrossFt}ft octagon — ${v}`));
    }
    /* ⚠ 48 of these 80 walls, MEASURED 2026-11-28. It was all 80 until the
       floor dropped to 15.5in, which pulled the band's top edge in from a
       75.375in run to a 66.875in one — so the five largest octagons here
       (13ft and up, whose walls run 67in to 74.625in) now get an ordinary
       gap-plus-panel middle instead of a widened corner pair.

       ⚠ The sweep still has to cover BOTH sides of that edge, which is why
       the range is unchanged rather than trimmed to the 48: the walls that
       left the band are exactly the ones whose new tiling is worth checking,
       and `violations` checks every wall either way. If this count reaches 0
       or 80 the sweep has stopped straddling the edge. */
    expect(bandWalls).toBe(48);
    expect(bandWalls).toBeGreaterThan(0);
    expect(bandWalls).toBeLessThan(80);
    expect(violations.slice(0, 10)).toEqual([]);
  });

  it("an octagon just above the band is untouched, so the fix is not swallowing the normal case", () => {
    const fp = buildOctagonFootprint(20, 20);
    const slots = retile(fp, "0", allPrimary(fp), STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      const runIn = wallGeometryFor(fp, wall.id, allPrimary(fp), "0", THICKNESS_IN)!.lengthIn;
      expect(runIn).toBeGreaterThan(75);
      // A real middle survives — these walls did not become corner pairs.
      expect(slots[wall.id]!.some((s) => s.type === "standard" || s.type === "braced")).toBe(true);
    }
    expect(fabricationViolations(fp, slots).slice(0, 10)).toEqual([]);
  });

  it("⚠ a Stage 3 run stop CANNOT move a wall into the two-corner band — and here is why", () => {
    // This was flagged as the interaction most likely to be missed, on the
    // reasoning that a stop shortens a wall's run and so could drop it into
    // the band. **It cannot, and the reason is structural rather than
    // arithmetic** — worth asserting rather than trusting, because it is the
    // kind of claim that quietly stops being true:
    //
    //   1. A wall's OWN stop takes that end's corner with it
    //      (`applyWallRunStop`), so a stopped wall owns at most one corner
    //      and can never be a two-corner wall at all.
    //   2. The cross-wall orphan rule (`cornerOwnershipWithRunStops`) only
    //      ever zeroes an `insetAmount`, and `cornerOwnership` gives an
    //      inset of 0 to every end that OWNS its corner. So a wall owning
    //      both corners has nothing for a neighbour's stop to change, and
    //      the adjustment only ever makes a wall LONGER in any case.
    //
    // Swept over every wall of a bumped-out shape with a stop at each end of
    // each wall, at several depths: no wall anywhere ends up with two corners
    // and a run in the band, and nothing is ever unbuildable.
    const base = buildRectangleFootprint(20, 16);
    // A bump-out gives the shape both convex and REFLEX corners, so the
    // reflex path is swept here too rather than only the convex one.
    const { footprint: fp, primaryCornerIds: primary } = insertBumpOut(base, "AB", 6, 11, 4, allPrimary(base));
    const violations: string[] = [];
    let twoCornerWallsInBand = 0;
    let twoCornerWallsChecked = 0;
    for (const stopped of fp.walls) {
      for (const end of ["startStopIn", "endStopIn"] as const) {
        for (const stopIn of [6, 18, 36, 60]) {
          const stops = { [stopped.id]: { startStopIn: 0, endStopIn: 0, [end]: stopIn } };
          const slots = retile(
            fp,
            "0",
            primary,
            STANDARD_WIDTH_IN,
            REAL_CORNER_WIDTH_IN,
            THICKNESS_IN,
            undefined,
            stops);
          for (const wall of fp.walls) {
            const geometry = wallGeometryFor(fp, wall.id, primary, "0", THICKNESS_IN, stops)!;
            const unstopped = wallGeometryFor(fp, wall.id, primary, "0", THICKNESS_IN)!;
            if (geometry.hasCornerStart && geometry.hasCornerEnd && geometry.lengthIn > 51 && geometry.lengthIn < 75) {
              twoCornerWallsInBand++;
            }
            // The structural claim itself, stated directly so this cannot
            // pass merely because no wall of this fixture happens to be near
            // the band: a wall that still owns BOTH corners under a stop map
            // has exactly the run it had with no stops at all. Nothing a stop
            // does can move such a wall by even one eighth, in or out of the
            // band.
            if (geometry.hasCornerStart && geometry.hasCornerEnd) {
              twoCornerWallsChecked++;
              if (Math.round(geometry.lengthIn * 8) !== Math.round(unstopped.lengthIn * 8)) {
                violations.push(
                  `stop ${stopped.id} ${end}=${stopIn}: two-corner wall ${wall.id} moved from ${unstopped.lengthIn}in to ${geometry.lengthIn}in`,
                );
              }
            }
          }
          // The sum invariant must survive the stop regardless.
          for (const wall of fp.walls) {
            const sumEighths = (slots[wall.id] ?? []).reduce((s, slot) => s + Math.round(slot.widthIn * 8), 0);
            const runEighths = Math.round(
              wallGeometryFor(fp, wall.id, primary, "0", THICKNESS_IN, stops)!.lengthIn * 8,
            );
            if (sumEighths !== runEighths) {
              violations.push(`stop ${stopped.id} ${end}=${stopIn}: ${wall.id} sums to ${sumEighths}, run is ${runEighths}`);
            }
          }
        }
      }
    }
    expect(twoCornerWallsInBand).toBe(0);
    // Non-vacuous: the sweep really did look at two-corner walls under stops.
    expect(twoCornerWallsChecked).toBeGreaterThan(50);
    expect(violations.slice(0, 10)).toEqual([]);
  });

  it("a stopped wall lands in the ONE-corner sub-minimum zone instead, which is still unfixed", () => {
    // The shape a stop CAN produce, recorded so it is not mistaken for
    // something this pass fixed. A stop of 55in on a 100in run leaves 45in
    // with a single corner: 25.5in of corner and a 19.5in standard panel,
    // under the shop minimum. A lone corner has no partner to absorb into,
    // and Tommy's decision was specifically about the two-corner rule.
    //
    // The app refuses this stop rather than shipping it — `page.tsx` runs the
    // same `findSubMinimumPanelWidths` check over the candidate result before
    // accepting a stop — so the user sees a message, not a bad cut list.
    const fp = buildRectangleFootprint(20, 16);
    const wall = fp.walls[0]!;
    const stops = { [wall.id]: { startStopIn: 0, endStopIn: wall.lengthFt * 12 - 45 } };
    const geometry = wallGeometryFor(fp, wall.id, allPrimary(fp), "A", THICKNESS_IN, stops)!;
    expect(geometry.hasCornerStart && geometry.hasCornerEnd).toBe(false);
    const slots = retile(
      fp,
      "A",
      allPrimary(fp),
      STANDARD_WIDTH_IN,
      REAL_CORNER_WIDTH_IN,
      THICKNESS_IN,
      undefined,
      stops);
    const sub = slots[wall.id]!.filter((s) => s.type !== "safety-gap" && s.widthIn < 24);
    expect(sub.length).toBeGreaterThan(0);
    // ...and the total is still exact. A broken wall, not a broken total.
    expect(slots[wall.id]!.reduce((s, slot) => s + Math.round(slot.widthIn * 8), 0)).toBe(
      Math.round(geometry.lengthIn * 8),
    );
  });

  /* ⚠ THE LARGE-BUILDING REGIME, reachable since 2026-10-05.
   *
   * Until the zoom fix the app could not DRAW a building bigger than about
   * 60ft x 40ft — roughly 60 panels — because every mouse reading went
   * through Konva's `getPointerPosition()` (screen px) instead of
   * `getRelativePointerPosition()` (plan px), so zooming out bought no
   * reach. Tommy's standing target is "300+ panels should be doable in this
   * app" (2026-10-02), and one drag at the 10% zoom floor now spans
   * 600ft x 400ft.
   *
   * None of the tiling changed — but nothing had ever exercised it at these
   * lengths either, and "the drawing tool could not reach it" is not a
   * property worth relying on. A 274ft wall carries ~80 standard panels and
   * accumulates eighths across every one of them, which is exactly where a
   * residual-distribution bug would show up and nowhere smaller would.
   *
   * The assertion is the same `fabricationViolations` the octagon tests
   * use: every fabricated panel within [24in, 48in], and every wall's slots
   * summing to its run EXACTLY in whole eighths. */
  it("tiles legally at the sizes the zoom floor now allows — up to 600ft x 400ft", () => {
    const violations: string[] = [];
    let widestWallIn = 0;
    let totalPanels = 0;
    for (const [widthFt, depthFt] of [
      [120, 80],
      [240, 160],
      [274 + 2 / 12, 178 + 10 / 12], // the shape actually drawn in the browser at 21% zoom
      [400, 260],
      [600, 400], // the 10% zoom floor, both axes at full canvas
      [599 + 7 / 8 / 12, 399 + 5 / 8 / 12], // and off the foot grid, so eighths have to settle
    ] as [number, number][]) {
      const fp = buildRectangleFootprint(widthFt, depthFt);
      const slots = retile(fp, "A", allPrimary(fp), STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
      for (const wall of fp.walls) {
        widestWallIn = Math.max(widestWallIn, wallGeometryFor(fp, wall.id, allPrimary(fp), "A", THICKNESS_IN)!.lengthIn);
        totalPanels += (slots[wall.id] ?? []).length;
      }
      violations.push(
        ...fabricationViolations(fp, slots, undefined, "A").map((v) => `${widthFt}x${depthFt}ft — ${v}`),
      );
    }
    expect(violations.slice(0, 10)).toEqual([]);
    // If either of these collapses, the sweep has stopped covering the
    // regime it was written for and the test above is passing on nothing.
    expect(widestWallIn).toBeGreaterThan(7000); // ~600ft in inches
    expect(totalPanels).toBeGreaterThan(1500);
  });
});

// ---------------------------------------------------------------------------
// Stage 3's run-stop opening memory — Tommy, 2026-09-29: **"Drop them, and
// remember"**. End to end on a real footprint, through the function page.tsx
// actually calls; the rule itself is tested in `runStopOpenings.test.ts`.
//
// The defect these exist for, in his words: *"whenever i stop wall over a
// certain amount, for one wall this boundary was 174", it says that the panel
// wall doesnt add up and will not let me edit the layout how i need to"*.
// ---------------------------------------------------------------------------
describe("retilePreservingOpeningsWithRunStopMemory", () => {
  const REAL_CORNER_WIDTH_IN = 25.5; // the catalog value, not this file's 24in fixture
  const WALL_ID = "AB";

  /**
   * A 30ft wall that OWNS both its corners (its two neighbours are the 20ft
   * sides, so the longer-wall rule of 2026-10-01 gives AB both — it was a
   * 30 x 35ft rectangle under the old shorter-wall rule), carrying two 61.5in
   * windows. `2 x 61.5 + 2 x 25.5 = 174in` of openings and corner panels on a
   * 360in run — the same openings-plus-corners relationship that produced the
   * 174in boundary Tommy reported.
   *
   * Measured layout, which every position below is read off:
   *
   *   corner   0      .. 25.5
   *   standard 25.5   .. 65.5
   *   window   65.5   .. 127        <- the first window
   *   standard 127    .. 167
   *   standard 167    .. 199.625
   *   window   199.625.. 261.125    <- the second window
   *   standard 261.125.. 293.75
   *   gap      293.75 .. 294.5
   *   standard 294.5  .. 334.5
   *   corner   334.5  .. 360
   *
   * The baseline goes back through this same function with NO stop, so it
   * carries `reconcileBracedPlacement`'s own output and a restore can be
   * compared to it slot for slot rather than approximately — and the fixture
   * asserts that round trip is a fixed point, so a later assertion cannot
   * quietly be measuring the re-tile instead of the stop.
   */
  function buildFixture() {
    const fp = buildRectangleFootprint(30, 20);
    const primary = allPrimary(fp);
    const openings: OpeningAnchor[] = [
      { beforeStandardCount: 1, type: "window", widthIn: 61.5, heightIn: 60, sillHeightIn: 36 },
      { beforeStandardCount: 3, type: "window", widthIn: 61.5, heightIn: 60, sillHeightIn: 36 },
    ];
    const geometry = wallGeometryFor(fp, WALL_ID, primary, "A", THICKNESS_IN)!;
    expect(geometry.hasCornerStart && geometry.hasCornerEnd).toBe(true);
    expect(geometry.lengthIn).toBe(360);
    const seeded = retileWithOpenings(
      geometry.lengthIn,
      STANDARD_WIDTH_IN,
      REAL_CORNER_WIDTH_IN,
      geometry.gapEnd,
      geometry.hasCornerStart,
      geometry.hasCornerEnd,
      openings,
      geometry.allowBorrow,
    ).slots;
    const base = retile(fp, "A", primary, STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
    const slots = run(fp, primary, { ...base, [WALL_ID]: seeded }, {}).slotsByWallId;
    expect(slots[WALL_ID]!.filter((s) => s.type === "window").length).toBe(2);
    expect(sumEighths(slots[WALL_ID]!)).toBe(360 * 8);
    expect(run(fp, primary, slots, {}).slotsByWallId).toEqual(slots);
    return { fp, primary, slots };
  }

  const run = (
    fp: Footprint,
    primary: Set<string>,
    oldSlots: Record<string, PanelSlot[] | undefined>,
    stops: Record<string, WallRunStop>,
    remembered?: Record<string, RunStopOpeningMemory>,
  ) =>
    retilePreservingOpeningsWithRunStopMemory(
      fp,
      "A",
      primary,
      STANDARD_WIDTH_IN,
      REAL_CORNER_WIDTH_IN,
      THICKNESS_IN,
      oldSlots,
      undefined,
      stops,
      true,
      remembered);

  const sumEighths = (slots: PanelSlot[]) => slots.reduce((s, slot) => s + Math.round(slot.widthIn * 8), 0);
  const runEighths = (fp: Footprint, primary: Set<string>, stops: Record<string, WallRunStop>) =>
    Math.round(wallGeometryFor(fp, WALL_ID, primary, "A", THICKNESS_IN, stops)!.lengthIn * 8);

  /** The run's shape, with the braced/standard distinction flattened out.
   *
   * ⚠ **Braced markers are deliberately NOT part of "restores it exactly".**
   * `reconcileBracedPlacement` re-derives them from slot POSITION on every
   * re-tile, and a stop genuinely moves positions — so a corner-adjacent
   * brace lands on a different panel while the wall is stopped and is
   * re-seeded when it comes back. That is Stage 3 behaviour that predates
   * this change and is not something an opening memory could undo. What the
   * memory promises, and what the next assertion checks separately, is that
   * the OPENINGS come back with every field they had. */
  const shape = (slots: PanelSlot[]) =>
    slots.map((s) => ({ type: s.type === "braced" ? "standard" : s.type, widthIn: s.widthIn }));

  /**
   * The unstopped-project byte-identity claim, pinned against something that
   * can actually disagree with it.
   *
   * ⚠ **This test used to compare `result.slotsByWallId` to
   * `retilePreservingOpenings(...)` with the same arguments, and that could
   * not fail:** `retilePreservingOpenings` is now DEFINED as
   * `retilePreservingOpeningsWithRunStopMemory(...).slotsByWallId`, so both
   * sides were the same call. The claim is worth keeping — every project ever
   * saved is unstopped, and this change must be invisible to all of them — so
   * it is pinned instead against a captured fixture for the wall with the
   * openings, and against `retile`'s own output for the walls without.
   */
  it("an unstopped project takes no new path at all — same slots, empty memory", () => {
    const { fp, primary, slots } = buildFixture();
    const result = run(fp, primary, slots, {});
    expect(result.unbuiltOpeningsByWallId).toEqual({});

    /* Captured, not computed: the ten slots this wall tiles to, in order.
       25.5 + 40 + 61.5 + 40 + 40 + 61.5 + 40 + 0.75 + 25.25 + 25.5 = 360.

       ⚠ **RE-CAPTURED 2026-12-03, and the shape is the point.** It used to
       read `… 40, 32.625, window, 32.625, gap, 40 …` — two odd panels buried
       in the middle of the run and a full-width one against the far corner.
       His one-grid rule inverts that: every module is full width from the
       grid's origin and the single leftover, 25¼in, sits beside the far
       corner. The wall still sums to exactly 360in, which is the invariant
       this fixture is really guarding. */
    expect(result.slotsByWallId[WALL_ID]!.map((s) => [s.type, s.widthIn])).toEqual([
      ["corner", 25.5],
      ["standard", 40],
      ["window", 61.5],
      ["standard", 40],
      ["standard", 40],
      ["window", 61.5],
      ["standard", 40],
      ["safety-gap", 0.75],
      ["standard", 25.25],
      ["corner", 25.5],
    ]);
    // And every wall that carries no openings is exactly what a plain
    // `retile` of this footprint produces — a second, independent function.
    const plain = retile(fp, "A", primary, STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
    for (const wall of fp.walls) {
      if (wall.id === WALL_ID) continue;
      expect(result.slotsByWallId[wall.id]).toEqual(plain[wall.id]);
    }
  });

  /**
   * **Third-review must-fix, at the level where it is provable.** A memory that
   * outlives its building does not sit inert: **no stop is needed to cash it
   * in.** `hasStop` is true whenever the memory holds anything, so the very
   * next re-tile — any wall-length edit, drag, bump-out or stop — merges the
   * remembered opening into the wall as a REAL one, and from there into the cut
   * list, the fabrication groups, the shop drawings and the price.
   *
   * **`pruneOpeningMemoryToLiveWalls` cannot catch it**, because it drops ids
   * the footprint LACKS and every rectangle this app builds reuses
   * "AB"/"BC"/"CD"/"DA". The only thing that can is clearing the memory when
   * the building is replaced, which is what `handleDraw` in page.tsx does
   * beside its `setWallRunStopsByWallId({})` — and did not, until this test
   * existed.
   */
  it("a leftover memory puts a window on a wall nobody drew one on, with no stop anywhere", () => {
    // A brand-new building, plain-tiled: no openings on this wall at all.
    const fp = buildRectangleFootprint(22, 18);
    const primary = allPrimary(fp);
    const fresh = retile(fp, "A", primary, STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
    expect(fresh[WALL_ID]!.filter((s) => s.type === "window").length).toBe(0);
    // The previous building's memory, keyed by the id this one reuses.
    const stale: Record<string, RunStopOpeningMemory> = {
      [WALL_ID]: {
        unbuilt: [{ beforeStandardCount: 2, type: "window", widthIn: 61.5, heightIn: 60, sillHeightIn: 36 }],
        preStop: [{ beforeStandardCount: 2, withheld: true, payload: { type: "window", widthIn: 61.5, heightIn: 60 } }],
      },
    };
    const next = run(fp, primary, fresh, {}, stale);
    expect(next.slotsByWallId[WALL_ID]!.filter((s) => s.type === "window").length).toBe(1);
    // And it is a real opening from here on: nothing is withheld any more, so
    // no later un-stop takes it away again.
    expect(next.unbuiltOpeningsByWallId).toEqual({});
    // The prune's blind spot, asserted rather than described: this id is LIVE.
    expect(fp.walls.some((w) => w.id === WALL_ID)).toBe(true);
  });

  it("a stop that swallows a window drops it from the run, remembers it, and keeps the sum exact", () => {
    const { fp, primary, slots } = buildFixture();
    expect(slots[WALL_ID]!.filter((s) => s.type === "window").length).toBe(2);

    const stops = { [WALL_ID]: { startStopIn: 0, endStopIn: 120 } };
    const result = run(fp, primary, slots, stops);
    const after = result.slotsByWallId[WALL_ID]!;

    // Gone from the built run — and so from the cut list, the fabrication
    // groups and the shop drawings, all of which read these slots.
    expect(after.filter((s) => s.type === "window").length).toBe(1);
    // Remembered, with its own height and sill intact.
    const withheld = result.unbuiltOpeningsByWallId[WALL_ID]!;
    expect(withheld.unbuilt.length).toBe(1);
    expect(withheld.unbuilt[0]).toMatchObject({ type: "window", widthIn: 61.5, heightIn: 60, sillHeightIn: 36 });
    // And the pre-stop order beside it, which is what makes the restore put it
    // back on the correct side of the window that survived.
    expect(withheld.preStop).toEqual([
      { beforeStandardCount: 1, withheld: false, payload: { type: "window", widthIn: 61.5, heightIn: 60 } },
      { beforeStandardCount: 3, withheld: true, payload: { type: "window", widthIn: 61.5, heightIn: 60 } },
    ]);
    // And the invariant whose failure produced Tommy's useless message.
    expect(sumEighths(after)).toBe(runEighths(fp, primary, stops));
  });

  it("un-stopping restores the dropped window exactly, slot for slot", () => {
    const { fp, primary, slots } = buildFixture();
    const stopped = run(fp, primary, slots, { [WALL_ID]: { startStopIn: 0, endStopIn: 120 } });
    expect(stopped.unbuiltOpeningsByWallId[WALL_ID]!.unbuilt.length).toBe(1);
    const restored = run(fp, primary, stopped.slotsByWallId, {}, stopped.unbuiltOpeningsByWallId);
    expect(shape(restored.slotsByWallId[WALL_ID]!)).toEqual(shape(slots[WALL_ID]!));
    // Every field the opening carried, back exactly — this is the promise.
    expect(getOpeningAnchors(restored.slotsByWallId[WALL_ID]!)).toEqual(getOpeningAnchors(slots[WALL_ID]!));
    expect(restored.unbuiltOpeningsByWallId).toEqual({});
  });

  it("both ends stopped at once withholds what either span covers, and restores both", () => {
    const { fp, primary, slots } = buildFixture();
    // [70, 250] of the 360in run is built: the start span swallows the first
    // window (65.5-127) and the far span the second (199.625-261.125).
    const stops = { [WALL_ID]: { startStopIn: 70, endStopIn: 110 } };
    const result = run(fp, primary, slots, stops);
    const geometry = wallGeometryFor(fp, WALL_ID, primary, "A", THICKNESS_IN, stops)!;
    // A stop at each end takes BOTH corner panels with it.
    expect(geometry.hasCornerStart).toBe(false);
    expect(geometry.hasCornerEnd).toBe(false);
    expect(sumEighths(result.slotsByWallId[WALL_ID]!)).toBe(runEighths(fp, primary, stops));
    expect(result.unbuiltOpeningsByWallId[WALL_ID]!.unbuilt.length).toBe(2);
    expect(result.slotsByWallId[WALL_ID]!.some((s) => s.type === "window")).toBe(false);
    const restored = run(fp, primary, result.slotsByWallId, {}, result.unbuiltOpeningsByWallId);
    expect(shape(restored.slotsByWallId[WALL_ID]!)).toEqual(shape(slots[WALL_ID]!));
    expect(getOpeningAnchors(restored.slotsByWallId[WALL_ID]!)).toEqual(getOpeningAnchors(slots[WALL_ID]!));
  });

  it("a fully-stopped wall builds nothing and remembers every opening on it", () => {
    const { fp, primary, slots } = buildFixture();
    const wall = fp.walls.find((w) => w.id === WALL_ID)!;
    const stops = { [WALL_ID]: { startStopIn: wall.lengthFt * 12, endStopIn: 0 } };
    const result = run(fp, primary, slots, stops);
    expect(result.slotsByWallId[WALL_ID]).toEqual([]);
    expect(result.unbuiltOpeningsByWallId[WALL_ID]!.unbuilt.length).toBe(2);
    // A wall the tiler built nothing on has no slots left to read anchors
    // from, so its windows can only come back out of the memory — which is
    // the case the memory exists for.
    const restored = run(fp, primary, result.slotsByWallId, {}, result.unbuiltOpeningsByWallId);
    expect(restored.slotsByWallId[WALL_ID]!.filter((s) => s.type === "window").length).toBe(2);
  });

  it("holds at EVERY eighth of stop on that wall: no window lost, and the sum is always exact", () => {
    const { fp, primary, slots } = buildFixture();
    const wall = fp.walls.find((w) => w.id === WALL_ID)!;
    const lost: string[] = [];
    const sumOff: number[] = [];
    const zeroWidth: number[] = [];
    for (let e = 0; e <= Math.round(wall.lengthFt * 12 * 8); e++) {
      const endStopIn = e / 8;
      const stops = { [WALL_ID]: { startStopIn: 0, endStopIn } };
      const result = run(fp, primary, slots, stops);
      const built = result.slotsByWallId[WALL_ID]!;
      const accounted =
        built.filter((s) => s.type === "window").length + (result.unbuiltOpeningsByWallId[WALL_ID]?.unbuilt.length ?? 0);
      if (accounted !== 2) lost.push(`${endStopIn}in: ${accounted} windows accounted for, expected 2`);
      if (sumEighths(built) !== runEighths(fp, primary, stops)) sumOff.push(endStopIn);
      if (built.some((s) => Math.round(s.widthIn * 8) === 0)) zeroWidth.push(endStopIn);
    }
    // The property this change owns: a window is either built or remembered,
    // at every single eighth of stop, and never simply gone.
    expect(lost.slice(0, 10)).toEqual([]);
    // ⚠ **THIS ASSERTION USED TO CARRY AN EXCEPTION, AND NO LONGER DOES.**
    // It used to read `sumOff.filter((s) => !combinedGap.includes(s))`, over a
    // list of stops this loop collected and no longer does —
    // every stop whose total was off had to be one where
    // `reconcileBracedPlacement`'s corner-brace combine had fired, because
    // that combine fixed a safety-gap slot at `standardWidthIn + buffer` and
    // shed the difference onto the nearest standard panel CLAMPED AT ZERO,
    // leaving the wall longer than itself whenever that neighbour was
    // narrower than the swing. With no stop anywhere,
    // `reconcileBracedPlacement(undefined, retileWithOpenings(240, 40, 25.5,
    // "end", true, true, [{0, 61.5}, {1, 61.5}]).slots)` turned
    // `safety-gap 0.75 | standard 32.625` into `safety-gap 40.75 | standard 0`
    // and summed 247.375in on a 240in wall.
    //
    // That combine was fixed on 2026-09-29 (`planCornerBraceCombine`), so the
    // characterisation is obsolete and the real invariant is asserted instead:
    // **nothing on this wall breaks the sum, at any stop, ever** — which is
    // the property Tommy's "panels don't add back up to that wall" refusal was
    // reporting in the first place.
    expect(sumOff).toEqual([]);
    // And the other half of that fix: no panel on this wall is ever paid for
    // with a 0in one.
    expect(zeroWidth).toEqual([]);
    // ⚠ **A third assertion stood here until 2026-11-02** — that the combine
    // really did fire somewhere in this sweep, so the two above were covering
    // the path they were written for. The combine is deleted, so the guard is
    // removed rather than softened. The two invariants are unconditional and
    // this sweep is the same size it was.
  });

  /**
   * **A start stop that drops one of two openings must not swap them.**
   *
   * The defect a review found in the first version of this change, and the
   * reason the memory now carries the pre-stop order as well as the withheld
   * anchors. Nothing was deleted by it — it was a silently wrong drawing, a
   * door where a window was, which on a shop drawing is worse than a refusal.
   *
   * Why it needs its OWN fixture rather than `buildFixture`'s: the two
   * openings have to be **different types**, or a swap is invisible. And why
   * it needs a START stop: an end stop drops the high-ordinal openings and
   * leaves the low-ordinal ones, so the survivors' re-derived ordinals stay
   * below the remembered ones and the old plain sort agreed by accident. A
   * start stop inverts that. Tommy's 174in wall is stopped from both ends and
   * carries two openings — this shape, exactly.
   *
   * The whole loop is `start stop -> clear`, through
   * `retilePreservingOpeningsWithRunStopMemory`, which is the function
   * page.tsx calls. On the unfixed code 116 of these 533 stops came back with
   * the window and the door in each other's places.
   */
  it("a start stop that drops one of two openings restores them in the right order, at every inch", () => {
    // 47ft, owning both corners (its neighbours are the 40ft sides, and the
    // longer wall runs through since 2026-10-01 — it was 47 x 55ft under the old
    // shorter-wall rule), with a
    // window and a door far enough apart that a start stop can take the window
    // and leave the door.
    const fp = buildRectangleFootprint(47, 40);
    const primary = allPrimary(fp);
    const geometry = wallGeometryFor(fp, WALL_ID, primary, "A", THICKNESS_IN)!;
    expect(geometry.lengthIn).toBe(564);
    const openings: OpeningAnchor[] = [
      { beforeStandardCount: 6, type: "window", widthIn: 61.5, heightIn: 60, sillHeightIn: 36 },
      { beforeStandardCount: 8, type: "door", widthIn: 38, heightIn: 80 },
    ];
    const seeded = retileWithOpenings(
      geometry.lengthIn,
      STANDARD_WIDTH_IN,
      REAL_CORNER_WIDTH_IN,
      geometry.gapEnd,
      geometry.hasCornerStart,
      geometry.hasCornerEnd,
      openings,
      geometry.allowBorrow,
    ).slots;
    const base = retile(fp, "A", primary, STANDARD_WIDTH_IN, REAL_CORNER_WIDTH_IN, THICKNESS_IN);
    const slots = run(fp, primary, { ...base, [WALL_ID]: seeded }, {}).slotsByWallId;
    const baseline = getOpeningAnchors(slots[WALL_ID]!);
    expect(baseline.map((a) => a.type)).toEqual(["window", "door"]);

    const wrongOrder: number[] = [];
    const lost: number[] = [];
    const notExactWithMemory: number[] = [];
    const notExactWithoutMemory: number[] = [];
    let withheldAtLeastOnce = 0;
    for (let startStopIn = 0; startStopIn <= 532; startStopIn++) {
      const stopped = run(fp, primary, slots, { [WALL_ID]: { startStopIn, endStopIn: 0 } });
      const withheld = stopped.unbuiltOpeningsByWallId[WALL_ID]?.unbuilt.length ?? 0;
      if (withheld > 0) withheldAtLeastOnce++;
      const restored = run(fp, primary, stopped.slotsByWallId, {}, stopped.unbuiltOpeningsByWallId);
      const got = getOpeningAnchors(restored.slotsByWallId[WALL_ID]!);
      const signature = (a: OpeningAnchor[]) => a.map((o) => `${o.type}:${o.widthIn}`).join("|");
      if (got.length !== baseline.length) lost.push(startStopIn);
      else if (signature(got) !== signature(baseline)) wrongOrder.push(startStopIn);
      if (JSON.stringify(got) !== JSON.stringify(baseline)) {
        (withheld > 0 ? notExactWithMemory : notExactWithoutMemory).push(startStopIn);
      }
    }
    // The sweep is only worth anything if it actually reaches the failing
    // shape — a stop deep enough to swallow the first opening but not the
    // second.
    expect(withheldAtLeastOnce).toBeGreaterThan(50);
    // Nothing lost — the property "drop them, and remember" promises.
    expect(lost.slice(0, 12)).toEqual([]);
    // Nothing SWAPPED — the property this test exists for.
    expect(wrongOrder.slice(0, 12)).toEqual([]);
    // And wherever the stop DID withhold something, the restore is byte-exact:
    // the remembered anchor and the survivor both come back on their own
    // pre-stop ordinals.
    expect(notExactWithMemory.slice(0, 12)).toEqual([]);

    // ⚠ **The other band is real, and it is NOT this feature's.** Where the
    // stop shortens the run but swallows no opening, there is no memory to
    // carry anything and the survivors' ordinals are simply re-derived against
    // the shorter run — on this wall the door drops from ordinal 8 to 7 from a
    // 151in start stop, and clearing the stop re-tiles it at 7. That is
    // `retilePreservingOpenings` behaviour that predates Stage 3 entirely
    // (`tileOneWallPreservingOpenings` has always read its anchors back out of
    // `oldSlots`), it moves an opening by one standard panel and never past
    // another opening, and an opening memory cannot fix it because there is
    // nothing withheld to remember. Asserted as a KNOWN band rather than
    // silently excluded, so that if it ever grows to include a stop that
    // withheld something, this test fails.
    expect(notExactWithoutMemory.every((s) => s >= 151)).toBe(true);
  });
});

describe("discardLockedWidths (REPANELIZE)", () => {
  /**
   * The real shape Repanelize was reported broken on: two openings (a
   * window and a door, so a swap would be visible) bracketing a pair of
   * plain standard panels the user hand-dragged — moving the shared
   * boundary between them, so the PAIR's combined width is unchanged but
   * the split is no longer what the tiler would ever compute on its own.
   * `reconcileBracedPlacement`'s own final step, `planLockedWidthReforce`,
   * re-forces a `lockedWidthIn` pin on every re-tile BY DESIGN (that is the
   * whole point of the field — see its own doc comment) — which is exactly
   * why Repanelize, which promises in its own confirmation copy that
   * "Hand-set panel widths... will be replaced", has to strip the pin
   * itself before the old slots ever reach `reconcileBracedPlacement`,
   * rather than relying on anything in this file to treat Repanelize's call
   * differently from an ordinary edit elsewhere on the wall.
   */
  function buildHandDraggedPair() {
    const anchors: OpeningAnchor[] = [
      { beforeStandardCount: 0, type: "window", widthIn: 40 },
      { beforeStandardCount: 2, type: "door", widthIn: 40 },
    ];
    const wallLengthIn = 160;
    const plain = retileWithOpenings(wallLengthIn, STANDARD_WIDTH_IN, 48, "end", false, false, anchors, true, true).slots;
    const standards = plain.filter((s) => s.type === "standard");
    expect(standards.length).toBe(2);
    const pairTotalIn = standards.reduce((sum, s) => sum + s.widthIn, 0);
    const draggedFirstIn = 56; // user drags the shared boundary between the pair
    const draggedSecondIn = pairTotalIn - draggedFirstIn; // same combined width, new split
    let seen = 0;
    const oldSlots: PanelSlot[] = plain.map((s) => {
      if (s.type !== "standard") return { ...s };
      seen++;
      const widthIn = seen === 1 ? draggedFirstIn : draggedSecondIn;
      return { ...s, widthIn, lockedWidthIn: widthIn };
    });
    return { anchors, oldSlots };
  }

  it("without stripping: Repanelize's own retile re-forces the hand-dragged widths right back", () => {
    const { oldSlots } = buildHandDraggedPair();
    const wallLengthIn = oldSlots.reduce((sum, s) => sum + s.widthIn, 0);
    const retiled = retileWithOpenings(wallLengthIn, STANDARD_WIDTH_IN, 48, "end", false, false, getOpeningAnchors(oldSlots), true, true).slots;
    const reconciled = reconcileBracedPlacement(oldSlots, retiled);
    // Both hand-dragged widths survived — the bug: Repanelize's confirmation
    // said these would be replaced, and they were not.
    expect(reconciled.filter((s) => s.lockedWidthIn !== undefined).map((s) => s.widthIn)).toEqual([56, 23.25]);
  });

  it("with discardLockedWidths applied to oldSlots first: no lock survives, and the widths land where a NEVER-edited wall of this same opening arrangement would", () => {
    const { oldSlots } = buildHandDraggedPair();
    const wallLengthIn = oldSlots.reduce((sum, s) => sum + s.widthIn, 0);
    const strippedOldSlots = discardLockedWidths(oldSlots);
    expect(strippedOldSlots.some((s) => s.lockedWidthIn !== undefined)).toBe(false);
    // Every other field survived the strip untouched — only the pin (and the
    // width it was protecting, which the tiler recomputes regardless) moved.
    expect(strippedOldSlots.map((s) => s.type)).toEqual(oldSlots.map((s) => s.type));

    const anchors = getOpeningAnchors(strippedOldSlots);
    const retiled = retileWithOpenings(wallLengthIn, STANDARD_WIDTH_IN, 48, "end", false, false, anchors, true, true).slots;
    const reconciled = reconcileBracedPlacement(strippedOldSlots, retiled);
    expect(reconciled.some((s) => s.lockedWidthIn !== undefined)).toBe(false);

    // ⚠ Not simply the plain tiler's own output (`retiled`, above) — the
    // corner-brace combine `reconcileBracedPlacement` runs afterwards
    // (`planCornerBraceCombine`) was blocked from touching the hand-dragged
    // pair ONLY because they were locked. Once unlocked they land exactly
    // where this wall's own tiling puts them, same as if it had never been
    // hand-edited at all. That is confirmed, not assumed, by comparing
    // against a wall that truly has no prior state (`oldSlots: undefined`).
    //
    // ⚠ Until 2026-11-02 this was a sharper claim than it now is: the
    // un-locking let the corner-brace COMBINE fire, swallowing the first
    // standard panel, and the test asserted that it had. With the combine
    // deleted there is no longer any way for `discardLockedWidths` to change
    // the run's composition, so what is left is the weaker — and now
    // sufficient — statement that the widths match a never-edited wall.
    const neverEdited = reconcileBracedPlacement(undefined, retiled);
    expect(reconciled.map((s) => [s.type === "braced" ? "standard" : s.type, s.widthIn, s.secondaryType])).toEqual(
      neverEdited.map((s) => [s.type === "braced" ? "standard" : s.type, s.widthIn, s.secondaryType]),
    );
  });
});

// ---------------------------------------------------------------------------
// A RESIZE IS NOT A STOP — the no-stop half of Tommy's 174in, 2026-12-04
// ---------------------------------------------------------------------------
/**
 * `partitionOpeningsByRunStop` fixed the STOPPED wall on 2026-09-29. Nothing
 * ever checked the unstopped one, so every drag, typed wall length, bump-out
 * and width-dial turn handed a shortened run every opening it used to have, at
 * full width — and the tiler's `Math.max(0, plainBudgetIn)` clamp returned the
 * openings ALONE.
 *
 * See `partitionOpeningsByRunLength` for the measurement this sweep made and
 * the rule that replaced it.
 */
describe("a resize that shrinks a wall under its own openings", () => {
  const RESIZE_STANDARD_IN = 48;
  const RESIZE_CORNER_IN = 15.5; // his 2026-11-01 corner panel, not this file's 24in fixture
  const sumEighths = (slots: PanelSlot[]) => slots.reduce((total, s) => total + Math.round(s.widthIn * 8), 0);

  /** A 25ft x 20ft rectangle's long wall, carrying Tommy's own two 61.5in
   *  windows — the exact fixture the 174in boundary was measured on. */
  function longWallWithTwoWindows(): PanelSlot[] {
    const fp = buildRectangleFootprint(25, 20);
    const wall = fp.walls.find((w) => w.id === "AB")!;
    const geometry = wallGeometryFor(fp, "AB", allPrimary(fp), "A", THICKNESS_IN)!;
    const slots = retileWithOpenings(
      geometry.lengthIn,
      RESIZE_STANDARD_IN,
      RESIZE_CORNER_IN,
      gapEndFor(fp, wall, "A"),
      geometry.hasCornerStart,
      geometry.hasCornerEnd,
      [
        { beforeStandardCount: 1, type: "window", widthIn: 61.5 },
        { beforeStandardCount: 3, type: "window", widthIn: 61.5 },
      ] satisfies OpeningAnchor[],
    ).slots;
    // The fixture is only interesting if it really carries both windows and
    // really sums before anything is shrunk.
    expect(slots.filter((s) => s.type === "window").length).toBe(2);
    expect(sumEighths(slots)).toBe(Math.round(geometry.lengthIn * 8));
    return slots;
  }

  it("keeps the sum invariant at EVERY eighth of shrink, where 464 lengths used to break it", () => {
    const oldAB = longWallWithTwoWindows();
    const broken: string[] = [];
    const seen = new Set<number>();
    let shrinksThatDroppedAWindow = 0;
    for (let e = Math.round(3 * 12 * 8); e <= Math.round(25 * 12 * 8); e++) {
      const fp = buildRectangleFootprint(e / 8 / 12, 20);
      const primary = allPrimary(fp);
      const geometry = wallGeometryFor(fp, "AB", primary, "A", THICKNESS_IN)!;
      const runEighths = Math.round(geometry.lengthIn * 8);
      // One sample per distinct RUN length; several footprint widths share one.
      if (seen.has(runEighths)) continue;
      seen.add(runEighths);
      const slots = retilePreservingOpenings(
        fp,
        "A",
        primary,
        RESIZE_STANDARD_IN,
        RESIZE_CORNER_IN,
        THICKNESS_IN,
        { AB: oldAB },
      )["AB"]!;
      if (sumEighths(slots) !== runEighths) broken.push(`${geometry.lengthIn}in -> ${sumEighths(slots) / 8}in`);
      if (slots.filter((s) => s.type === "window").length < 2) shrinksThatDroppedAWindow++;
    }
    // ⚠ **The measurement, before the fix:** 464 of these came back as
    // `window:61.5, window:61.5` and nothing else — no corner panels and no
    // wall panels at all, 123in of slots on a run as short as 65in, in one
    // contiguous band from 65in to 122.875in. Zero now.
    expect(broken.slice(0, 10)).toEqual([]);
    expect(broken.length).toBe(0);
    // Non-vacuous on both counts: the sweep really did look at a lot of run
    // lengths, and a good many of them really were too short for both windows
    // — so the zero above is the fix working, not the fixture never shrinking.
    expect(seen.size).toBeGreaterThan(1500);
    expect(shrinksThatDroppedAWindow).toBeGreaterThan(400);
  });

  it("remembers the window it dropped, and a re-widen puts it straight back", () => {
    const oldAB = longWallWithTwoWindows();
    // 9ft wide: the long wall's run lands deep inside the band that used to
    // build 123in of windows on it.
    const small = buildRectangleFootprint(9, 20);
    const shrunk = retilePreservingOpeningsWithRunStopMemory(
      small,
      "A",
      allPrimary(small),
      RESIZE_STANDARD_IN,
      RESIZE_CORNER_IN,
      THICKNESS_IN,
      { AB: oldAB },
    );
    const shrunkSlots = shrunk.slotsByWallId["AB"]!;
    const smallRunIn = wallGeometryFor(small, "AB", allPrimary(small), "A", THICKNESS_IN)!.lengthIn;
    expect(sumEighths(shrunkSlots)).toBe(Math.round(smallRunIn * 8));
    // Withheld rather than deleted — and it is the FAR one that went, which is
    // `partitionOpeningsByRunLength`'s documented choice, not a derivation.
    const memory = shrunk.unbuiltOpeningsByWallId["AB"]!;
    expect(memory.unbuilt.length).toBe(1);
    expect(memory.unbuilt[0]!.widthIn).toBe(61.5);
    expect(memory.unbuilt[0]!.beforeStandardCount).toBe(3);
    expect(memory.preStop.filter((p) => p.withheld).length).toBe(memory.unbuilt.length);

    // Drag it back out. The memory is handed back exactly as a stop's is —
    // same field, same merge, nothing new persisted.
    const big = buildRectangleFootprint(25, 20);
    const restored = retilePreservingOpeningsWithRunStopMemory(
      big,
      "A",
      allPrimary(big),
      RESIZE_STANDARD_IN,
      RESIZE_CORNER_IN,
      THICKNESS_IN,
      { AB: shrunkSlots },
      undefined,
      undefined,
      true,
      { AB: memory },
    );
    const restoredSlots = restored.slotsByWallId["AB"]!;
    expect(restoredSlots.filter((s) => s.type === "window").length).toBe(2);
    expect(restoredSlots.filter((s) => s.type === "window").map((s) => s.widthIn)).toEqual([61.5, 61.5]);
    // And the memory is spent, not left behind to restore a third window.
    expect(restored.unbuiltOpeningsByWallId["AB"]).toBeUndefined();
    const bigRunIn = wallGeometryFor(big, "AB", allPrimary(big), "A", THICKNESS_IN)!.lengthIn;
    expect(sumEighths(restoredSlots)).toBe(Math.round(bigRunIn * 8));
  });
});
