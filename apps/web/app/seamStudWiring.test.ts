import { describe, expect, it } from "vitest";
import {
  retile,
  wallGeometryFor,
  buildRectangleFootprint,
  buildOctagonFootprint,
  type Footprint,
  type PanelSlot,
} from "@building-integrity/geometry";
import { overlappingMemberPairs, planSeamStuds } from "@building-integrity/panel-catalog";
import { computeDeckPanelTakeoff } from "./deckPanelTakeoff";
import { seamStudXsForWallSlots } from "./panelStacking";
import { standardPanelMembersFor } from "./standardPanelMembers";
import { applyDrawTimeBracing } from "./drawTimeBracing";
import { computeCrossTiltTakeoff, crossTiltWallIdsFor } from "./crossTiltTakeoff";

/**
 * ⚠⚠ **ABSORPTION: A STUD ON EVERY DECK SEAM THE WALL CROSSES — his
 * 2026-12-03 ask, measured through the REAL takeoff.**
 *
 * > *"Is there a way to make absorption happen to get everything back on
 * > track to the pattern, while placing vertical studs or cripples or
 * > something like that? Connect the seam? ... it's so clever how you can
 * > just embed pieces of wood into panels via panel surgery to do a lot of
 * > work structurally."*
 *
 * ⚠ **These build the building with the REAL tiler and read the REAL
 * takeoff, on purpose.** `seamStudMembers.test.ts` in the catalog already
 * pins the placement rules against hand-built member lists; what it cannot
 * see is the wiring — whether a deck's seams actually reach a wall panel.
 * That is the lesson `AGENTS.md` records from the mutation run which deleted
 * the roof-brace hand-off and left every test green: **when a feature's
 * value is "X now reaches Y", assert it on the object Y receives.**
 */
describe("⚠⚠ absorption: deck seams reach the wall panels that cross them", () => {
  const THICK_IN = 15.5;
  const STANDARD_IN = 48;

  /** The Tiny House, tiled by the real tiler, with every seeded opening at
   *  `openingIn` wide. 48in is the default and is exactly two deck panels;
   *  40in is his door, which is not a module figure at all. */
  const build = (openingIn: number) => {
    const footprint = buildRectangleFootprint(24, 16);
    const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
    const leastAccessibleCorner = footprint.corners[0]!.id;
    const slots = retile(footprint, leastAccessibleCorner, primaryCornerIds, STANDARD_IN, THICK_IN, THICK_IN, {
      /* Fixed: the opening seeder is random by design and a moving building
         cannot be asserted against. */
      randomFn: () => 0.5,
      windowWidthsIn: { southIn: openingIn, elsewhereIn: openingIn },
    });
    const takeoff = computeDeckPanelTakeoff({
      footprint,
      depthIn: THICK_IN,
      fieldPanelWidthIn: 24,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: THICK_IN,
      wallSlotsByWallId: slots,
      primaryCornerIds,
      leastAccessibleCorner,
    });
    return { footprint, primaryCornerIds, leastAccessibleCorner, slots, takeoff };
  };

  /** Every wall's per-slot seam stations, taken through the SAME function
   *  `page.tsx`'s `wallSeamStudXs` memo uses, off the SAME takeoff. */
  const seamXsByWall = (openingIn: number) => {
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots, takeoff } = build(openingIn);
    const out: Record<string, number[][]> = {};
    for (const wall of footprint.walls) {
      const wallSlots = slots[wall.id] ?? [];
      if (wallSlots.length === 0) continue;
      const geo = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
      const start = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
      const end = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
      out[wall.id] = seamStudXsForWallSlots({
        startPointIn: { x: start.x * 12, y: start.y * 12 },
        endPointIn: { x: end.x * 12, y: end.y * 12 },
        runStartOffsetIn: geo.runStartOffsetIn,
        slots: wallSlots,
        seamStationsIn: takeoff.seamStationsIn,
      });
    }
    return { out, slots, takeoff };
  };

  it("⚠ the takeoff really publishes the deck's seams, on both decks", () => {
    const { takeoff } = build(48);
    /* Non-vacuity for everything below: an empty station list would make
       every assertion in this file pass without the feature existing. */
    const all = [...takeoff.seamStationsIn.x, ...takeoff.seamStationsIn.y];
    expect(all.length).toBeGreaterThan(0);
    /* Every edge of every panel, so a panel's two edges are both in here and
       the run's own ends are too. */
    expect(takeoff.instances.length).toBeGreaterThan(0);
    /* Sorted and deduped, which is what the consumer is allowed to assume. */
    for (const axis of ["x", "y"] as const) {
      const xs = takeoff.seamStationsIn[axis];
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
      expect(new Set(xs.map((v) => v.toFixed(4))).size).toEqual(xs.length);
    }
  });

  it("⚠⚠ a PLAIN panel at the default 48in opening is already met — the one grid holds", () => {
    /* A 48in header is exactly two deck panels, so the run never leaves the
       module and every wall joint is already a seam (see the ONE GRID note in
       AGENTS.md). The stations that fall strictly INSIDE a panel are the
       panel's own midpoint, where the centre nailer already stands.
       ⚠ **PLAIN panels only, and the row below is why that distinction is
       the whole point.** These slots have not been through
       `applyDrawTimeBracing`, so they still have their centre nailers. */
    const { out, slots } = seamXsByWall(48);
    let examined = 0;
    for (const [wallId, perSlot] of Object.entries(out)) {
      perSlot.forEach((seamXs, slotIndex) => {
        const slot = (slots[wallId] ?? [])[slotIndex];
        if (!slot || slot.type !== "standard" || seamXs.length === 0) return;
        examined += 1;
        const plan = planSeamStuds({
          members: standardPanelMembersFor(slot, slot.widthIn, THICK_IN, 120, false, "blocking"),
          widthIn: slot.widthIn,
          depthIn: THICK_IN,
          heightIn: 120,
          seamXsIn: seamXs,
        });
        expect(plan.addedCount, `${wallId} slot ${slotIndex} (${slot.widthIn}in)`).toEqual(0);
        for (const p of plan.placements) expect(p.outcome).toEqual("met");
      });
    }
    expect(examined, "no standard panel crossed a seam at all — fixture is vacuous").toBeGreaterThan(0);
  });

  it("⚠⚠ at a 40in opening the run leaves the module and studs ARE added", () => {
    const { out, slots } = seamXsByWall(40);
    let added = 0;
    let unmetBefore = 0;
    const outcomes: string[] = [];
    for (const [wallId, perSlot] of Object.entries(out)) {
      perSlot.forEach((seamXs, slotIndex) => {
        const slot = (slots[wallId] ?? [])[slotIndex];
        if (!slot || slot.type !== "standard" || seamXs.length === 0) return;
        const base = standardPanelMembersFor(slot, slot.widthIn, THICK_IN, 120, false, "blocking");
        const plan = planSeamStuds({
          members: base,
          widthIn: slot.widthIn,
          depthIn: THICK_IN,
          heightIn: 120,
          seamXsIn: seamXs,
        });
        for (const p of plan.placements) {
          outcomes.push(p.outcome);
          if (p.outcome !== "met") unmetBefore += 1;
        }
        added += plan.addedCount;
        /* ⚠ The feature's whole claim, asserted where it is made: every seam
           that was NOT met is met once the studs are in. Re-planning the
           seamed list is also the idempotence check — a second pass must add
           nothing, or a re-render would stack studs. */
        const seamed = standardPanelMembersFor(
          { ...slot, seamStudXsIn: seamXs },
          slot.widthIn,
          THICK_IN,
          120,
          false,
          "blocking",
        );
        expect(seamed.length).toEqual(base.length + plan.addedCount);
        const second = planSeamStuds({
          members: seamed,
          widthIn: slot.widthIn,
          depthIn: THICK_IN,
          heightIn: 120,
          seamXsIn: seamXs,
        });
        expect(second.addedCount, `${wallId} slot ${slotIndex}: second pass must add nothing`).toEqual(0);
        /* ⚠ His standing rule, on the panel the app will actually build. */
        expect(overlappingMemberPairs(seamed), `${wallId} slot ${slotIndex}`).toEqual([]);
      });
    }
    /* Non-vacuity, and the measurement his ask is about: an off-module
       opening really does leave seams with nothing on them. */
    expect(unmetBefore, "a 40in opening left no seam unmet — fixture is vacuous").toBeGreaterThan(0);
    expect(added).toBeGreaterThan(0);
    expect(outcomes).toContain("pair");
  });

  it("⚠⚠ a PATTERNED panel is NOT met, and that is the case the whole feature is for", () => {
    /* ⚠⚠ **THE MEASUREMENT THAT CHANGED WHAT THIS FEATURE IS.** The row
       above is true of a plain panel and the templates do not ship plain
       panels: `applyDrawTimeBracing` gives nearly every standard panel on a
       wall a carrot, and **a patterned panel has no centre nailer at all** —
       his 2026-11-02 *"Nailers can be replaced by diagonals. That's not a
       problem."* So the deck seam at a braced panel's midpoint had a DIAGONAL
       across it rather than a stud on it, on every default template, since
       draw-time bracing shipped. This is not the off-module case; it is every
       braced wall panel on the grid.

       Measured on the Tiny House: 8 panels on AB and CD, every one `single`
       — one full-height board on the wythe the carrot leaves clear, and
       nothing on the wythe it does not, because one board does the job. */
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots: plain, takeoff } = build(48);
    const slots = applyDrawTimeBracing(footprint, plain, leastAccessibleCorner, undefined, 120);
    const tally: Record<string, number> = {};
    let pieces = 0;
    for (const wall of footprint.walls) {
      const wallSlots = slots[wall.id] ?? [];
      if (wallSlots.length === 0) continue;
      const geo = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
      const start = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
      const end = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
      const perSlot = seamStudXsForWallSlots({
        startPointIn: { x: start.x * 12, y: start.y * 12 },
        endPointIn: { x: end.x * 12, y: end.y * 12 },
        runStartOffsetIn: geo.runStartOffsetIn,
        slots: wallSlots,
        seamStationsIn: takeoff.seamStationsIn,
      });
      perSlot.forEach((seamXs, slotIndex) => {
        const slot = wallSlots[slotIndex];
        if (!slot || slot.type !== "standard" || seamXs.length === 0) return;
        /* Non-vacuity for the claim in the comment: these ARE patterned. */
        expect(slot.bracePairPattern, `${wall.id} slot ${slotIndex}`).toBeDefined();
        const base = standardPanelMembersFor(slot, slot.widthIn, THICK_IN, 120, false, "blocking");
        /* A pattern removes the centre nailer studs, which is the premise. */
        expect(base.some((m) => m.memberId.startsWith("stud_centre"))).toBe(false);
        const plan = planSeamStuds({
          members: base,
          widthIn: slot.widthIn,
          depthIn: THICK_IN,
          heightIn: 120,
          seamXsIn: seamXs,
        });
        pieces += plan.addedCount;
        for (const p of plan.placements) tally[p.outcome] = (tally[p.outcome] ?? 0) + 1;
        expect(overlappingMemberPairs(plan.members), `${wall.id} slot ${slotIndex}`).toEqual([]);
      });
    }
    /* ⚠ Not a literal 8: the assertion is that NOTHING was met and that
       every seam got exactly one board, which is what the rule says to do
       and is independent of how many panels this fixture happens to tile. */
    expect(tally.met ?? 0).toEqual(0);
    expect(tally.cripples ?? 0).toEqual(0);
    expect(tally.refused ?? 0).toEqual(0);
    expect(tally.single ?? 0).toBeGreaterThan(0);
    expect(pieces).toEqual(tally.single);
  });

  it("a wall only crosses the seams on its OWN axis", () => {
    /* A deck's panels are laid side by side across ONE axis, so a wall
       running the other way crosses a panel at its END — where the toe-up
       pair already is — and has no seam along it to meet. Reading both axes
       would put studs at stations that are nowhere near this wall. */
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots } = build(40);
    const wall = footprint.walls[0]!;
    const geo = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
    const start = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
    const end = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
    const args = {
      startPointIn: { x: start.x * 12, y: start.y * 12 },
      endPointIn: { x: end.x * 12, y: end.y * 12 },
      runStartOffsetIn: geo.runStartOffsetIn,
      slots: slots[wall.id] ?? [],
    };
    const alongX = Math.abs(end.x - start.x) >= Math.abs(end.y - start.y);
    const ownAxis = seamStudXsForWallSlots({ ...args, seamStationsIn: { x: alongX ? [12, 36, 60] : [], y: alongX ? [] : [12, 36, 60] } });
    const otherAxis = seamStudXsForWallSlots({ ...args, seamStationsIn: { x: alongX ? [] : [12, 36, 60], y: alongX ? [12, 36, 60] : [] } });
    expect(ownAxis.flat().length).toBeGreaterThan(0);
    expect(otherAxis.flat()).toEqual([]);
  });

  it("with no stations at all, every slot is byte-identical to the panel built before 2026-12-03", () => {
    const { footprint, primaryCornerIds, leastAccessibleCorner, slots } = build(40);
    for (const wall of footprint.walls) {
      const wallSlots: PanelSlot[] = slots[wall.id] ?? [];
      if (wallSlots.length === 0) continue;
      const geo = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
      const start = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
      const end = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
      const perSlot = seamStudXsForWallSlots({
        startPointIn: { x: start.x * 12, y: start.y * 12 },
        endPointIn: { x: end.x * 12, y: end.y * 12 },
        runStartOffsetIn: geo.runStartOffsetIn,
        slots: wallSlots,
        seamStationsIn: { x: [], y: [] },
      });
      expect(perSlot.flat()).toEqual([]);
      for (const slot of wallSlots) {
        if (slot.type !== "standard") continue;
        const plain = standardPanelMembersFor(slot, slot.widthIn, THICK_IN, 120, false, "blocking");
        const asked = standardPanelMembersFor({ ...slot, seamStudXsIn: [] }, slot.widthIn, THICK_IN, 120, false, "blocking");
        expect(asked).toEqual(plain);
      }
    }
  });

  it("⚠⚠ the ROOF's seams are the FLOOR's seams — one grid, which it was not", () => {
    /* His ask in full: *"the center line between joists/seam of panels of the
       floor to be vertically lined up with the studs/seam of wall panels ...
       And for those to be lined up with the [seam] between two joists/ roof
       panels."* The third clause was the one still broken: a roof plane's run
       direction comes from its own winding, so the floor laid the 24in module
       UP from x=0 and the roof laid it DOWN from the far gable wall. Both
       obeyed `runStartInsetIn`; their LEFTOVERS landed at opposite ends.
       Before `leftoverAtRunStart` the Tiny House had 24 stations in two
       interleaved families 17in apart and shared only its two run ends. */
    const { takeoff } = build(48);
    const edgesOf = (kind: "floor" | "roof") => {
      const out = new Set<string>();
      for (const i of takeoff.instances.filter((x) => x.kind === kind)) {
        const x0 = i.world.anchorX * 12;
        const x1 = x0 + (i.world.rotationRad < -Math.PI / 2 || i.world.rotationRad > Math.PI / 2 ? -i.widthIn : i.widthIn);
        out.add(Math.min(x0, x1).toFixed(4));
        out.add(Math.max(x0, x1).toFixed(4));
      }
      return out;
    };
    /**
     * ⚠⚠ **A PANEL EDGE AND A MODULE STATION STOPPED BEING THE SAME THING on
     * 2026-12-04, when the decks got safety gaps.**
     *
     * A gap is absorbed from its neighbour, so the gap and its donor together
     * still span one module — but the donor is now 23.25in and its inboard
     * edge is 3/4in off the grid. That edge is a real boundary between two
     * pieces of deck and it is NOT a module station, because a gap is a
     * spacer: nothing bears across it, and a stud 3/4in from the doubled stud
     * at a panel joint would be an overlapping member. The takeoff therefore
     * publishes the module grid and withholds that one edge per gap — see
     * `deckGapStationMask`.
     *
     * So this asks its question of the PUBLISHED stations, which is what
     * `seamStudXsForWallSlots` actually reads. ⚠ The count below is what stops
     * the filter hiding a regression: exactly one edge per gap may be dropped,
     * and if the suppression ever over-reached, that number would move.
     */
    const published = new Set(takeoff.seamStationsIn.x.map((v) => v.toFixed(4)));
    const rawFloor = edgesOf("floor");
    const rawRoof = edgesOf("roof");
    const onGrid = (raw: Set<string>) => new Set([...raw].filter((v) => published.has(v)));
    const floor = onGrid(rawFloor);
    const roof = onGrid(rawRoof);
    expect(takeoff.safetyGaps.length).toBeGreaterThan(0);
    expect(rawFloor.size - floor.size + (rawRoof.size - roof.size)).toEqual(takeoff.safetyGaps.length);

    expect(roof.size).toBeGreaterThan(2);
    /* EVERY roof seam is a floor seam. Not a count comparison — the roof is
       inset a wall thickness at each end, so it legitimately has fewer. */
    for (const station of roof) expect([...floor], `roof seam at ${station}in`).toContain(station);
    /* Non-vacuity, and the number that moved: the two interleaved families
       are gone, so the union is the floor's own list. */
    expect(takeoff.seamStationsIn.x.length).toEqual(floor.size);
  });

  it("⚠⚠ a DIAGONAL wall's stud sits ON the seam, not at 71% of the way to it", () => {
    /* ⚠ **The octagon is here because the rectangle could not see this.**
       `seamStudXsForWallSlots` picks a dominant plan axis and used to treat
       that axis's delta AS the along-wall distance. On every axis-aligned
       wall those are the same number, so eight rectangle tests passed. On
       the octagon's four chamfer walls the ratio is 1.414 and every one of
       the eighteen studs there was placed short.

       The assertion is deliberately NOT a recomputation of the formula —
       it round-trips each stud back out to world coordinates through the
       wall's TRUE unit vector and demands it land on a published seam.
       That is the property the stud exists for, and it is false for any
       wrong projection, not just the one that was there. */
    const THICK_IN = 15.5;
    const footprint = buildOctagonFootprint(24, 16);
    const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
    const leastAccessibleCorner = footprint.corners[0]!.id;
    const slots = retile(footprint, leastAccessibleCorner, primaryCornerIds, STANDARD_IN, THICK_IN, THICK_IN, {
      randomFn: () => 0.5,
      windowWidthsIn: { southIn: 48, elsewhereIn: 48 },
    });
    const takeoff = computeDeckPanelTakeoff({
      footprint,
      depthIn: THICK_IN,
      fieldPanelWidthIn: 24,
      roofForm: "shed",
      roofPitchIn12: 4,
      roofEaveHeightFt: 10,
      roofGableEndInsetIn: THICK_IN,
      wallSlotsByWallId: slots,
      primaryCornerIds,
      leastAccessibleCorner,
    });

    let diagonalWallsChecked = 0;
    let diagonalStudsChecked = 0;
    for (const wall of footprint.walls) {
      const wallSlots = slots[wall.id] ?? [];
      if (wallSlots.length === 0) continue;
      const geo = wallGeometryFor(footprint, wall.id, primaryCornerIds, leastAccessibleCorner, THICK_IN)!;
      const s0 = footprint.corners.find((c) => c.id === wall.startCorner)!.point;
      const e0 = footprint.corners.find((c) => c.id === wall.endCorner)!.point;
      const startIn = { x: s0.x * 12, y: s0.y * 12 };
      const endIn = { x: e0.x * 12, y: e0.y * 12 };
      const dx = endIn.x - startIn.x;
      const dy = endIn.y - startIn.y;
      const trueLenIn = Math.hypot(dx, dy);
      const ux = dx / trueLenIn;
      const uy = dy / trueLenIn;
      const isDiagonal = Math.abs(dx) > 1e-6 && Math.abs(dy) > 1e-6;

      const xsBySlot = seamStudXsForWallSlots({
        startPointIn: startIn,
        endPointIn: endIn,
        runStartOffsetIn: geo.runStartOffsetIn,
        slots: wallSlots,
        seamStationsIn: takeoff.seamStationsIn,
      });

      const axis: "x" | "y" = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      const published = new Set(takeoff.seamStationsIn[axis].map((v) => v.toFixed(3)));

      let slotStartIn = geo.runStartOffsetIn;
      for (const [i, localXs] of xsBySlot.entries()) {
        for (const localXIn of localXs) {
          /* Out to the world along the wall's REAL direction. */
          const alongIn = slotStartIn + localXIn;
          const worldX = startIn.x + ux * alongIn;
          const worldY = startIn.y + uy * alongIn;
          const got = (axis === "x" ? worldX : worldY).toFixed(3);
          expect(published, `${wall.id} slot ${i} stud at local ${localXIn}in landed at ${axis}=${got}in`).toContain(
            got,
          );
          if (isDiagonal) diagonalStudsChecked += 1;
        }
        /* Walk the cursor the same way the function under test walks it. */
        slotStartIn += wallSlots[i]!.widthIn;
      }
      if (isDiagonal && xsBySlot.some((a) => a.length > 0)) diagonalWallsChecked += 1;
    }

    /* ⚠ Non-vacuity, and the exact thing that was broken: the octagon really
       does put seam studs on its chamfer walls, so this test has teeth. */
    expect(diagonalWallsChecked).toBeGreaterThan(0);
    expect(diagonalStudsChecked).toBeGreaterThan(0);
  });

  it("⚠⚠ the SHED's tilted row needs no seam studs — it is already on the grid", () => {
    /* ⚠ **This test exists because the answer is counter-intuitive and the
       reason it holds is invisible.**

       His 2026-12-04 question: a gable/tilted row sits between the roof and
       the wall, so should it carry seam studs too? On a PEAKED roof the two
       gable walls cross no deck seam at all — both decks run their module
       the same way, so the seams are parallel to those walls (pinned by
       `seamStationsIn.y` being empty on a rectangle). On a SHED the tall
       wall IS crossed, and it is the one wall that carries a tilted row.

       Measured: every seam inside that row already has a stud centred
       exactly on it, so there is nothing to absorb. Two independent rules
       happen to agree:

         1. `CROSS_TILT_STUD_SPACING_IN` is 24in — the deck module.
         2. The row takes the WALL's own widths (his 2026-11-12 *"I really
            want these studs to line up."*), so the row's panel edges are
            the wall's panel edges, which are on the grid.

       And the schedule divides `widthIn - thickness` into equal bays from
       x=0, which puts an intermediate stud's CENTRE on the module rather
       than its edge — see `member_position_is_centre`. On a 48in panel the
       intermediate lands at xIn 23.25, centre 24.00, dead on the seam.

       ⚠ **Change either rule and this silently stops holding**, with no
       other test watching, which is the whole reason for this one. It reads
       the real members, not the schedule's arithmetic. */
    const THICK_IN = 15.5;
    const PITCH = 4;
    const EAVE_FT = 10;
    const footprint = buildRectangleFootprint(24, 16);
    const primaryCornerIds = new Set(footprint.corners.map((c) => c.id));
    const leastAccessibleCorner = footprint.corners[0]!.id;
    const slots = retile(footprint, leastAccessibleCorner, primaryCornerIds, STANDARD_IN, THICK_IN, THICK_IN, {
      randomFn: () => 0.5,
      windowWidthsIn: { southIn: 48, elsewhereIn: 48 },
    });
    const takeoff = computeDeckPanelTakeoff({
      footprint,
      depthIn: THICK_IN,
      fieldPanelWidthIn: 24,
      roofForm: "shed",
      roofPitchIn12: PITCH,
      roofEaveHeightFt: EAVE_FT,
      roofGableEndInsetIn: THICK_IN,
      wallSlotsByWallId: slots,
      primaryCornerIds,
      leastAccessibleCorner,
    });
    const crossTiltWallIds = crossTiltWallIdsFor(footprint, "shed", PITCH, EAVE_FT);
    /* Non-vacuity: a shed really does put a row on exactly one wall. */
    expect(crossTiltWallIds.size).toEqual(1);

    const tilt = computeCrossTiltTakeoff({
      footprint,
      crossTiltWallIds,
      depthIn: THICK_IN,
      roofGableEndInsetIn: THICK_IN,
      wallSlotsByWallId: slots,
      roofPitchIn12: PITCH,
      roofEaveHeightFt: EAVE_FT,
      wallHeightFt: EAVE_FT,
    });
    expect(tilt.refusal).toBeNull();
    expect(tilt.instances.length).toBeGreaterThan(0);

    /* ⚠ The wall carrying the row must be one that CROSSES seams, or this
       test proves nothing. */
    const tiltWallId = [...crossTiltWallIds][0]!;
    const tiltWall = footprint.walls.find((w) => w.id === tiltWallId)!;
    const a = footprint.corners.find((c) => c.id === tiltWall.startCorner)!.point;
    const b = footprint.corners.find((c) => c.id === tiltWall.endCorner)!.point;
    expect(Math.abs((b.y - a.y) * 12)).toBeLessThan(1e-6);

    let metCount = 0;
    for (const inst of tilt.instances) {
      const startXIn = inst.world.anchorX * 12;
      const group = tilt.groups.find((g) => g.key === inst.groupKey)!;
      /* Stud CENTRES in wall coordinates, read off the built members. */
      const centresIn = [...new Set(group.members.filter((m) => m.role === "stud").map((m) => m.position.xIn))]
        .map((xIn) => startXIn + xIn + 0.75)
        .sort((p, q) => p - q);
      const seamsInside = takeoff.seamStationsIn.x.filter(
        (v) => v > startXIn + 0.01 && v < startXIn + inst.widthIn - 0.01,
      );
      for (const seamIn of seamsInside) {
        const hit = centresIn.some((c) => Math.abs(c - seamIn) < 0.01);
        expect(hit, `${inst.name}: deck seam at ${seamIn.toFixed(2)}in has no stud centred on it`).toBe(true);
        metCount += 1;
      }
    }
    /* Non-vacuity, and the number that would move: five interior seams. */
    expect(metCount).toBeGreaterThan(0);
  });

  it("⚠ the footprint is the Tiny House both ways, so the two runs are comparable", () => {
    const wide = build(48);
    const narrow = build(40);
    const fp = (b: { footprint: Footprint }) => b.footprint.walls.length;
    expect(fp(wide)).toEqual(fp(narrow));
    /* The decks themselves do not move when an opening width changes — the
       grid is the building's, not the wall's. That is what makes a 40in
       opening a MISS rather than a different grid. */
    expect(narrow.takeoff.seamStationsIn).toEqual(wide.takeoff.seamStationsIn);
  });
});
