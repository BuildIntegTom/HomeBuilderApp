import { describe, expect, it } from "vitest";
import { PLATE_2X4_WIDTH_IN } from "./panelMemberHelpers";
import { roofBraceBoardCornersIn } from "./roofBraceMembers";
import {
  planRoofZigzag,
  ROOF_ZIGZAG_GIRT_THICKNESS_IN,
  ROOF_ZIGZAG_MAX_ANGLE_DEG,
  ROOF_ZIGZAG_MAX_BAY_IN,
  ROOF_ZIGZAG_MIN_ANGLE_DEG,
} from "./roofZigzagBracing";

/**
 * THE ZIGZAG'S OWN GEOMETRY, with no panel around it.
 *
 * ⚠ These are the properties the whole design rests on, and every one of them
 * is a claim that was wrong at least once while it was being built: that an
 * odd traverse count leaves the chain on the far joist, that the girts land on
 * the bay boundaries, and — the one that cost the most — that a board's
 * CORNERS stay off the girt, not just its centreline.
 */

const FIELD = { clearXFromIn: 1.5, clearXToIn: 22.5 };
const EDGE = { clearXFromIn: 1.5, clearXToIn: 14 };
const BAND = { regionFromIn: 5.87, regionToIn: 140.78 };

const plan = (over: Partial<Parameters<typeof planRoofZigzag>[0]> = {}) =>
  planRoofZigzag({ ...FIELD, ...BAND, ...over });

describe("one chain, bay by bay", () => {
  it("cuts every bay into the same ODD number of traverses", () => {
    const z = plan();
    expect(z.refusal).toBeNull();
    expect(z.traversesPerBay % 2).toBe(1);
    expect(z.pieces).toHaveLength(z.bayCount * z.traversesPerBay);
  });

  /* ⚠ **THE WHOLE TRICK.** Odd means a bay's chain leaves on the joist
     opposite the one it entered on, so the next bay carries straight on and
     no board ever has to die into a girt mid-span. */
  it("leaves each bay on the joist opposite the one it entered", () => {
    const z = plan();
    for (let bay = 0; bay < z.bayCount; bay++) {
      const inBay = z.pieces.filter((p) => p.bayIndex === bay);
      const first = inBay[0]!;
      const last = inBay[inBay.length - 1]!;
      expect(last.x2In, `bay ${bay}`).not.toBeCloseTo(first.x1In, 9);
    }
  });

  /* ⚠ **IT IS NOT A SHARED POINT — Tommy's rule, 2026-11-22.** *"if another
     diagonal is a node with it, the edge/tip of one should meet the edge/tip
     of the other - varying distances depending on angle."* Two boards whose
     CENTRELINES met would overlap in a rhombus, because each is 3 1/2in
     across. So consecutive traverses land on the same joist a full end face
     apart — `width / cos(angle)` — which puts their corners exactly in
     contact and their bodies nowhere near each other. */
  it("steps a full end face at each node, so corners touch and nothing laps", () => {
    const z = plan();
    const faceIn = PLATE_2X4_WIDTH_IN / Math.cos((z.angleDeg * Math.PI) / 180);
    expect(z.stepIn).toBeCloseTo(faceIn, 9);
    for (let i = 1; i < z.pieces.length; i++) {
      const prev = z.pieces[i - 1]!;
      const here = z.pieces[i]!;
      if (here.bayIndex !== prev.bayIndex) continue;
      /* Same joist, stepped along the span by exactly one end face. */
      expect(here.x1In).toBeCloseTo(prev.x2In, 9);
      expect(here.y1In - prev.y2In).toBeCloseTo(faceIn, 9);
    }
  });

  it("spans the full clear width every time, at one single angle", () => {
    const z = plan();
    const widthIn = FIELD.clearXToIn - FIELD.clearXFromIn;
    for (const p of z.pieces) {
      expect(Math.abs(p.x2In - p.x1In)).toBeCloseTo(widthIn, 9);
      const deg = (Math.atan(Math.abs(p.y2In - p.y1In) / widthIn) * 180) / Math.PI;
      expect(deg).toBeCloseTo(z.angleDeg, 9);
    }
  });
});

describe("the girts the chain is built around", () => {
  it("puts a girt on every bay boundary and nowhere else", () => {
    const z = plan();
    expect(z.girtStationsIn).toHaveLength(z.bayCount - 1);
    const pitchIn = z.bayHeightIn + ROOF_ZIGZAG_GIRT_THICKNESS_IN;
    z.girtStationsIn.forEach((station, j) => {
      expect(station).toBeCloseTo(BAND.regionFromIn + j * pitchIn + z.bayHeightIn, 9);
    });
  });

  it("keeps every bay equal and under his 5ft maximum", () => {
    for (const regionToIn of [60, 90, 140.78, 200, 260, 330]) {
      const z = plan({ regionToIn });
      if (z.refusal !== null) continue;
      expect(z.bayHeightIn, `${regionToIn}`).toBeLessThanOrEqual(ROOF_ZIGZAG_MAX_BAY_IN);
      /* Equal by construction: the bays plus the girts between them fill the
         band exactly, so a ragged tail bay cannot exist. */
      const filled = z.bayCount * z.bayHeightIn + (z.bayCount - 1) * ROOF_ZIGZAG_GIRT_THICKNESS_IN;
      expect(filled, `${regionToIn}`).toBeCloseTo(regionToIn - BAND.regionFromIn, 9);
    }
  });

  /**
   * ⚠ **A BOARD'S CORNERS, NOT ITS CENTRELINE — this is the one that was
   * wrong.** A piece is centred on its line and `PLATE_2X4_WIDTH_IN` across
   * it, so each end's corners run `(width/2)/cos(angle)` further along the
   * span than the endpoint does. Laying the chain flush to the bay's floor
   * and ceiling therefore drove a board that far into the girt: 24
   * brace-against-girt pairs per group on the Tank, every one of them
   * invisible to a centreline test.
   */
  it("holds the boards off the bay's ends by exactly a corner's reach", () => {
    for (const where of [FIELD, EDGE]) {
      const z = planRoofZigzag({ ...where, ...BAND });
      expect(z.refusal).toBeNull();
      const reachIn = PLATE_2X4_WIDTH_IN / 2 / Math.cos((z.angleDeg * Math.PI) / 180);
      expect(z.insetIn).toBeCloseTo(reachIn, 9);

      const pitchIn = z.bayHeightIn + ROOF_ZIGZAG_GIRT_THICKNESS_IN;
      for (let bay = 0; bay < z.bayCount; bay++) {
        const inBay = z.pieces.filter((p) => p.bayIndex === bay);
        const lowestIn = Math.min(...inBay.map((p) => Math.min(p.y1In, p.y2In)));
        const highestIn = Math.max(...inBay.map((p) => Math.max(p.y1In, p.y2In)));
        /* The corner reach either side lands exactly on the bay's own ends. */
        expect(lowestIn - reachIn).toBeCloseTo(bay * pitchIn, 9);
        expect(highestIn + reachIn).toBeCloseTo(bay * pitchIn + z.bayHeightIn, 9);
      }
    }
  });
});

describe("the angle his band asks for", () => {
  /* ⚠ **THE BAND IS A PREFERENCE AND A MISS IS REPORTED, NOT REFUSED** — his
     *"where possible"*. Once the corner-to-corner step existed, a 24in field
     panel's three traverses came out at 28.3deg rather than 36, and he chose
     that over doubling the girts to chase the band. So what this pins is that
     a miss is SMALL and HONEST: `bandMissDeg` says exactly how far out, and
     nothing drifts far. */
  it("stays near the band, and says exactly how far out when it is not", () => {
    let checked = 0;
    let inBand = 0;
    let worstMissDeg = 0;
    for (const clearXToIn of [14, 17.5, 22.5, 25.5]) {
      for (let bandIn = 40; bandIn <= 340; bandIn += 7.5) {
        const z = planRoofZigzag({
          clearXFromIn: 1.5,
          clearXToIn,
          regionFromIn: 5.87,
          regionToIn: 5.87 + bandIn,
        });
        if (z.refusal !== null) continue;
        const label = `clear ${clearXToIn - 1.5}in, band ${bandIn}in`;
        const miss =
          z.angleDeg > ROOF_ZIGZAG_MAX_ANGLE_DEG
            ? z.angleDeg - ROOF_ZIGZAG_MAX_ANGLE_DEG
            : Math.max(0, ROOF_ZIGZAG_MIN_ANGLE_DEG - z.angleDeg);
        expect(z.bandMissDeg, label).toBeCloseTo(miss, 9);
        if (miss === 0) inBand += 1;
        worstMissDeg = Math.max(worstMissDeg, miss);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
    /* ⚠ **THE WORST MISSES ARE ALL SHORT BANDS, AND NO ROOF HAS ONE.** The
       sweep runs down to a 40in band for coverage; the worst it finds is
       about 8.7deg, on bays around 34in where one traverse is too steep and
       three too shallow with the steps taken out. A 70in band is a 7ft
       rafter run — shorter than anything this app draws. */
    expect(worstMissDeg).toBeLessThan(9);
    expect(inBand / checked).toBeGreaterThan(0.5);
  });

  /* ⚠ **ON A BAND A REAL ROOF ACTUALLY HAS, THE MISS REACHES 5.5deg — more
     than the 1.7deg Tommy was shown when he chose this.** The shortest run
     the app draws is 10ft, a band near 117in; sweeping every 5in from there
     up, the worst any real band gives is just under 5.5deg. The nine Home
     templates happen to land better than that — their worst is 3.2deg, the
     Tank's 26.8deg — but a building between those sizes can hit 5.5. Stated
     here rather than rounded away, because it is a number he has not agreed
     to and the Review Log is what has to carry it to him. */
  it("stays within 5.5deg on every band a real roof run produces", () => {
    let worstMissDeg = 0;
    let checked = 0;
    for (const clearXToIn of [14, 22.5]) {
      for (let bandIn = 110; bandIn <= 340; bandIn += 5) {
        const z = planRoofZigzag({
          clearXFromIn: 1.5,
          clearXToIn,
          regionFromIn: 5.87,
          regionToIn: 5.87 + bandIn,
        });
        if (z.refusal !== null) continue;
        worstMissDeg = Math.max(worstMissDeg, z.bandMissDeg);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(80);
    expect(worstMissDeg).toBeLessThan(5.5);
  });

  /* ⚠ The SMALLEST odd count inside the band is taken, which is the
     shallowest angle on offer and so the fewest, longest boards. */
  it("takes the fewest traverses it can, not the first that fits", () => {
    const z = plan();
    const widthIn = FIELD.clearXToIn - FIELD.clearXFromIn;
    for (let n = 1; n < z.traversesPerBay; n += 2) {
      const usableIn = z.bayHeightIn - 2 * z.insetIn;
      const deg = (Math.atan(usableIn / (n * widthIn)) * 180) / Math.PI;
      expect(deg, `${n} traverses`).toBeGreaterThan(ROOF_ZIGZAG_MAX_ANGLE_DEG);
    }
  });
});

describe("it refuses in words rather than throwing", () => {
  it("says so when the joists leave no clear width", () => {
    const z = planRoofZigzag({ ...BAND, clearXFromIn: 12, clearXToIn: 12 });
    expect(z.refusal).toMatch(/no clear width/);
    expect(z.pieces).toEqual([]);
    expect(z.girtStationsIn).toEqual([]);
  });

  it("says so when the end lids leave no band", () => {
    const z = plan({ regionToIn: BAND.regionFromIn });
    expect(z.refusal).toMatch(/no clear band/);
    expect(z.pieces).toEqual([]);
  });

  /* A panel far wider than it is long cannot hold a diagonal in his band at
     any odd count, and says which two angles it was choosing between. */
  /* ⚠ A bay shorter than one board's end face has no rise left for a
     diagonal at all — the two half reaches alone fill it. That is the only
     thing the planner refuses on now, since the angle band stopped being a
     gate. */
  it("says so when a bay is too short to hold a board at all", () => {
    const z = planRoofZigzag({
      clearXFromIn: 1.5,
      clearXToIn: 22.5,
      regionFromIn: 0,
      regionToIn: 3,
    });
    expect(z.refusal).toMatch(/NOT braced/);
    expect(z.refusal).toMatch(/end faces alone fill the bay/);
    expect(z.pieces).toEqual([]);
  });
});

/**
 * ⚠⚠ **THE CHAIN ON A RAKED PANEL — a ring roof panel's joists SPLAY, and
 * every property above had to survive that.**
 *
 * The figure was rectangular-only until 2026-12-01, which is why a courtyard
 * roof carried no bracing at all. These are the claims the generalisation
 * rests on, and three of them were wrong first: that a rake of 0 leaves every
 * number untouched, that a board's corners still only TOUCH at a node (the
 * old `(w/2)/cos` inset put four overlapping pairs in a ring panel), and that
 * the chain may turn round at a bay boundary to stay in his angle band.
 */

/** The Square Courtyard's own ring panel, as `divideRingFacet` cuts it:
 *  19 1/4in at the courtyard, 48in at the eave, over a 151.79in rafter. */
const RING_LENGTH_IN = 151.79;
const RING_BAND = { regionFromIn: 9.1, regionToIn: 142.3 };
/** Isosceles — the panel at a facet's middle. Joist faces at +-5.4deg. */
const RING_MID = {
  clearXFromIn: 1.5,
  clearXToIn: 17.75,
  clearXFromSlopePerIn: -14.375 / RING_LENGTH_IN,
  clearXToSlopePerIn: 14.375 / RING_LENGTH_IN,
};
/** The panel at a facet's hip: BOTH faces lean the same way, hard. */
const RING_HIP = {
  clearXFromIn: 1.5,
  clearXToIn: 17.75,
  clearXFromSlopePerIn: -144 / RING_LENGTH_IN,
  clearXToSlopePerIn: (-144 + 48 - 19.25) / RING_LENGTH_IN,
};

const ringPlan = (over: Partial<Parameters<typeof planRoofZigzag>[0]> = {}) =>
  planRoofZigzag({ ...RING_MID, ...RING_BAND, ...over });

describe("⚠⚠ the chain on a RAKED panel", () => {
  /**
   * ⚠ **THE REDUCTION, PINNED AGAINST THE CLOSED FORM IT REPLACED.**
   *
   * The scalar solve this used to run was `rise = bayHeight / n - 2 x
   * halfReach` as a fixed point in `halfReach`. The walk now bisects for an
   * ANGLE instead, because on a raked panel the rise is not one number. With
   * both slopes 0 the two must agree to the last place a shop could read, or
   * every deck roof in the app has quietly moved.
   */
  it("⚠ with no rake it reproduces the closed form it replaced, to 1e-9", () => {
    const z = plan();
    expect(z.refusal).toBeNull();
    const clearWidthIn = FIELD.clearXToIn - FIELD.clearXFromIn;
    /* The old fixed point, recomputed here from nothing but the bay height. */
    let halfReachIn = 0;
    for (let k = 0; k < 200; k++) {
      const riseIn = z.bayHeightIn / z.traversesPerBay - 2 * halfReachIn;
      const deg = (Math.atan(riseIn / clearWidthIn) * 180) / Math.PI;
      halfReachIn = PLATE_2X4_WIDTH_IN / 2 / Math.cos((deg * Math.PI) / 180);
    }
    const riseIn = z.bayHeightIn / z.traversesPerBay - 2 * halfReachIn;
    expect(z.angleDeg).toBeCloseTo((Math.atan(riseIn / clearWidthIn) * 180) / Math.PI, 9);
    expect(z.insetIn).toBeCloseTo(halfReachIn, 9);
    expect(z.stepIn).toBeCloseTo(2 * halfReachIn, 9);
    /* And every bay is the same bay, so the scalars really do describe it. */
    for (const bay of z.bays) {
      expect(bay.traverses).toBe(z.traversesPerBay);
      expect(bay.angleDeg).toBeCloseTo(z.angleDeg, 9);
      expect(bay.minLengthIn).toBeCloseTo(bay.maxLengthIn, 9);
    }
    expect(z.minAngleDeg).toBeCloseTo(z.maxAngleDeg, 9);
  });

  it("lays a chain on a ring panel at all, which it could not before", () => {
    const z = ringPlan();
    expect(z.refusal).toBeNull();
    expect(z.pieces.length).toBeGreaterThan(0);
    expect(z.pieces).toHaveLength(z.bays.reduce((n, bay) => n + bay.traverses, 0));
    for (const bay of z.bays) expect(bay.traverses % 2).toBe(1);
  });

  /**
   * ⚠⚠ **EVERY ENDPOINT LANDS EXACTLY ON A JOIST'S INNER FACE, and that is
   * what makes a brace on a raked panel buildable at all.** A board whose end
   * misses the joist bears on nothing; the deck roof's own path refuses a
   * mitred run rather than risk it. Here the run is SOLVED from the two
   * faces, so there is nothing to clip.
   */
  it("⚠⚠ puts both ends of every traverse exactly on a joist's inner face", () => {
    for (const where of [RING_MID, RING_HIP]) {
      const z = planRoofZigzag({ ...where, ...RING_BAND });
      expect(z.refusal).toBeNull();
      const nearAt = (yIn: number) => where.clearXFromIn + where.clearXFromSlopePerIn * yIn;
      const farAt = (yIn: number) => where.clearXToIn + where.clearXToSlopePerIn * yIn;
      for (const piece of z.pieces) {
        const onAFace = (xIn: number, yIn: number) =>
          Math.abs(xIn - nearAt(yIn)) < 1e-9 || Math.abs(xIn - farAt(yIn)) < 1e-9;
        expect(onAFace(piece.x1In, piece.y1In)).toBe(true);
        expect(onAFace(piece.x2In, piece.y2In)).toBe(true);
        /* And it really crosses: one end on each face, never both on one. */
        const startsNear = Math.abs(piece.x1In - nearAt(piece.y1In)) < 1e-9;
        const endsNear = Math.abs(piece.x2In - nearAt(piece.y2In)) < 1e-9;
        expect(startsNear).not.toBe(endsNear);
      }
    }
  });

  /**
   * ⚠⚠ **A BOARD'S CORNERS ONLY TOUCH, ON A RAKED JOIST TOO — and the old
   * inset got this wrong.** `(w/2)/cos(angle)` is the span-reach of an end
   * face cut on a plane of CONSTANT X. A raked joist's face is tilted, so the
   * end face is tilted with it and reaches further. Laying the ring chain with
   * the old formula put four overlapping member pairs in one panel: two boards
   * burying their corners in each other at a node, and two more driven into a
   * girt at a bay boundary.
   */
  it("⚠⚠ holds every board's CORNERS off its neighbours and off both girts", () => {
    for (const where of [RING_MID, RING_HIP]) {
      const z = planRoofZigzag({ ...where, ...RING_BAND });
      expect(z.refusal).toBeNull();
      /* Each board's own span extent, corners included, from its real
         geometry rather than from the planner's own inset. */
      const extents = z.pieces.map((piece) => {
        const corners = roofBraceBoardCornersIn(
          piece.x1In,
          piece.y1In,
          piece.x2In,
          piece.y2In,
          PLATE_2X4_WIDTH_IN,
          piece.x2In > piece.x1In ? where.clearXFromSlopePerIn : where.clearXToSlopePerIn,
          piece.x2In > piece.x1In ? where.clearXToSlopePerIn : where.clearXFromSlopePerIn,
        );
        return {
          bayIndex: piece.bayIndex,
          fromIn: Math.min(...corners.map((c) => c.zIn)),
          toIn: Math.max(...corners.map((c) => c.zIn)),
        };
      });
      /* No two boards in a bay share any span at all. */
      for (let i = 1; i < extents.length; i++) {
        const previous = extents[i - 1]!;
        const current = extents[i]!;
        if (previous.bayIndex !== current.bayIndex) continue;
        expect(current.fromIn).toBeGreaterThanOrEqual(previous.toIn - 1e-9);
      }
      /* And no board reaches out of its own bay, so no board touches a girt. */
      for (const [index, bay] of z.bays.entries()) {
        const mine = extents.filter((e) => e.bayIndex === index);
        expect(Math.min(...mine.map((e) => e.fromIn))).toBeGreaterThanOrEqual(bay.fromIn - 1e-9);
        expect(Math.max(...mine.map((e) => e.toIn))).toBeLessThanOrEqual(bay.fromIn + bay.heightIn + 1e-9);
      }
    }
  });

  /**
   * ⚠ **THE TWO DIRECTIONS ARE NOT MIRRORS ON A RAKED PANEL.** A board that
   * runs WITH the splay has its run multiplied by `1 / (1 - slope x tan)`;
   * one that runs against it is divided. So a tapered panel's bay has two
   * part lengths where a rectangular one has exactly one.
   */
  it("⚠ gives a raked bay TWO traverse lengths where an unraked one gives one", () => {
    const z = planRoofZigzag({ ...RING_HIP, ...RING_BAND });
    expect(z.refusal).toBeNull();
    expect(z.maxTraverseLengthIn).toBeGreaterThan(z.minTraverseLengthIn + 1);
    /* Unraked, for contrast: one length everywhere. */
    const flat = plan();
    expect(flat.maxTraverseLengthIn).toBeCloseTo(flat.minTraverseLengthIn, 9);
  });

  /**
   * ⚠⚠ **A BAY MAY TURN THE CHAIN ROUND TO GET INSIDE THE BAND, and on a
   * tapered panel it is worth a great deal.** Inheriting the direction left
   * the Square Courtyard's hip panel bays at 15.3deg — 14.7deg under his
   * band — because the direction it inherited could not climb the bay at any
   * angle the joists allow. Turning round reaches 27-33deg.
   */
  it("⚠⚠ turns the chain round when that is what gets a bay into the band", () => {
    const z = planRoofZigzag({ ...RING_HIP, ...RING_BAND });
    expect(z.refusal).toBeNull();
    expect(z.bandMissDeg).toBeLessThan(6);
    for (const bay of z.bays) {
      expect(bay.angleDeg).toBeGreaterThan(ROOF_ZIGZAG_MIN_ANGLE_DEG - 6);
      expect(bay.angleDeg).toBeLessThan(ROOF_ZIGZAG_MAX_ANGLE_DEG + 6);
    }
    /* On a rectangular panel the two directions ARE mirrors, so the
       continuous one keeps winning the tie and nothing moves. */
    const flat = plan();
    const startsFar = flat.pieces.map((piece) => piece.x1In > piece.x2In);
    for (const [index, isFar] of startsFar.entries()) expect(isFar).toBe(index % 2 === 1);
  });

  it("keeps every girt gap inside his maximum on a raked panel too", () => {
    for (const where of [RING_MID, RING_HIP]) {
      const z = planRoofZigzag({ ...where, ...RING_BAND });
      const stations = [RING_BAND.regionFromIn, ...z.girtStationsIn, RING_BAND.regionToIn];
      for (let i = 1; i < stations.length; i++) {
        expect(stations[i]! - stations[i - 1]!).toBeLessThanOrEqual(ROOF_ZIGZAG_MAX_BAY_IN + 1e-9);
      }
      expect(z.girtStationsIn).toHaveLength(z.bayCount - 1);
    }
  });

  /**
   * ⚠ **REPORTED, NEVER THROWN.** A ring narrow enough that its joists meet
   * inside the braced band has nowhere to put a diagonal, and the panel says
   * so with its other members intact.
   */
  it("⚠ refuses in words when the joists converge to nothing inside the band", () => {
    const z = planRoofZigzag({
      clearXFromIn: 1.5,
      clearXToIn: 17.75,
      clearXFromSlopePerIn: 0.1,
      clearXToSlopePerIn: -0.1,
      ...RING_BAND,
    });
    expect(z.pieces).toHaveLength(0);
    expect(z.refusal).toMatch(/converge to nothing/);
  });
});
