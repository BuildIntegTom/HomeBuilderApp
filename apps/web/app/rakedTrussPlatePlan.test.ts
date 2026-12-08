import { describe, expect, it } from "vitest";
import type { Footprint } from "@building-integrity/geometry";
import {
  isMiteredShape,
  simpleRoofPlanes,
  wallAxis,
  wallPlanMitreForPanelsIn,
  wallRoofCrossRiseIn,
  wallRoofTopsFor,
} from "@building-integrity/geometry";
import {
  NO_PANEL_PLAN_MITRE,
  PLATE_2X4_WIDTH_IN,
  buildGablePanelMembers,
  buildRakedTrussPlateMembers,
  gableTopDivesIntoBottom,
  hasPanelPlanMitre,
  memberLocalCornersIn,
  overlappingMemberPairs,
  rakedTrussPlatePlumbHeightForPitchIn,
  rakedTrussPlatePlumbHeightIn,
  slopedPlaneDipRad,
} from "@building-integrity/panel-catalog";
import { STARTER_TEMPLATES, footprintForPlan } from "./starterTemplates";
import {
  MIN_RAKED_TRUSS_PLATE_RUN_IN,
  planRakedTrussPlateRuns,
  rakedTrussPlateInstanceName,
  rakedTrussPlateMembersFor,
  rakedTrussPlateOptionsFor,
  rakedTrussPlateShapeName,
  type GableFacetRoofline,
} from "./rakedTrussPlatePlan";

const PITCH_IN12 = 4;
const EAVE_FT = 8;
const THICKNESS_IN = 15.5;
const GABLE_PANEL_MIN_HEIGHT_IN = 1.5;

const facet = (over: Partial<GableFacetRoofline> = {}): GableFacetRoofline => ({
  lengthIn: 79.5,
  startAboveEaveIn: 0,
  endAboveEaveIn: 18.75,
  ridge: null,
  crossRiseIn: 0,
  planMitre: NO_PANEL_PLAN_MITRE,
  ...over,
});

describe("planRakedTrussPlateRuns", () => {
  it("a facet the roof falls straight across is ONE run, corner to corner", () => {
    const runs = planRakedTrussPlateRuns(facet());
    expect(runs).toHaveLength(1);
    expect(runs[0]).toEqual({
      fromXIn: 0,
      toXIn: 79.5,
      leftTopIn: 0,
      rightTopIn: 18.75,
      crossRiseIn: 0,
      planMitre: NO_PANEL_PLAN_MITRE,
    });
  });

  it("⚠⚠ a RIDGE-CROSSING facet is TWO runs, or the plate runs dead level under a peak", () => {
    /* Measured on the peaked 16ft Octagon: both corners 18.75in above the
       eave, the ridge 32.00in over the middle. One run between the corners
       is level and dives 13.25in below the roof at the ridge. */
    const runs = planRakedTrussPlateRuns(
      facet({ startAboveEaveIn: 18.75, endAboveEaveIn: 18.75, ridge: { atIn: 39.75, aboveEaveIn: 32 } }),
    );
    expect(runs).toHaveLength(2);
    expect(runs[0]).toEqual({
      fromXIn: 0,
      toXIn: 39.75,
      leftTopIn: 18.75,
      rightTopIn: 32,
      crossRiseIn: 0,
      planMitre: NO_PANEL_PLAN_MITRE,
    });
    expect(runs[1]).toEqual({
      fromXIn: 39.75,
      toXIn: 79.5,
      leftTopIn: 32,
      rightTopIn: 18.75,
      crossRiseIn: 0,
      planMitre: NO_PANEL_PLAN_MITRE,
    });
    /* The defect this splits, stated as the number it would have been. */
    const oneRun = planRakedTrussPlateRuns(facet({ startAboveEaveIn: 18.75, endAboveEaveIn: 18.75, ridge: null }));
    expect(oneRun[0]!.leftTopIn).toBe(oneRun[0]!.rightTopIn);
    expect(32 - oneRun[0]!.leftTopIn).toBeCloseTo(13.25, 9);
  });

  it("the two runs meet exactly at the ridge, with no gap and no overlap", () => {
    const runs = planRakedTrussPlateRuns(
      facet({ startAboveEaveIn: 18.75, endAboveEaveIn: 18.75, ridge: { atIn: 39.75, aboveEaveIn: 32 } }),
    );
    expect(runs[0]!.toXIn).toBe(runs[1]!.fromXIn);
    expect(runs[0]!.rightTopIn).toBe(runs[1]!.leftTopIn);
  });

  it("a ridge AT a corner does not emit a sliver run", () => {
    /* No shape the draw tools make lands one here, so this is the guard
       holding rather than a case — but a zero-length run would put two plate
       ends inside each other, which the overlap audit would then report as a
       defect in the PLATE. */
    for (const atIn of [0, 0.5, 79.5, 79.1]) {
      const runs = planRakedTrussPlateRuns(facet({ ridge: { atIn, aboveEaveIn: 32 } }));
      for (const run of runs) expect(run.toXIn - run.fromXIn).toBeGreaterThanOrEqual(MIN_RAKED_TRUSS_PLATE_RUN_IN);
    }
  });

  it("refuses a facet with no length rather than dividing by it", () => {
    expect(planRakedTrussPlateRuns(facet({ lengthIn: 0 }))).toEqual([]);
  });

  it("the cross rise rides through untouched — it is the facet's, not the run's", () => {
    const runs = planRakedTrussPlateRuns(
      facet({ crossRiseIn: 3.653, startAboveEaveIn: 18.75, endAboveEaveIn: 18.75, ridge: { atIn: 39.75, aboveEaveIn: 32 } }),
    );
    expect(runs.map((r) => r.crossRiseIn)).toEqual([3.653, 3.653]);
  });
});

/** Every gable facet of both octagons, at both roof forms, through the app's
 *  own derivation — the same chain `page.tsx`'s `gableRoofTops` runs. */
function octagonFacets(widthFt: number, form: "peaked" | "shed"): GableFacetRoofline[] {
  return octagonFacetsWithFootprint(widthFt, form).facets;
}

/** The same derivation, keeping the footprint — the corner audit needs the
 *  wall axes to put two facets' plates in one frame. */
function octagonFacetsWithFootprint(
  widthFt: number,
  form: "peaked" | "shed",
): { footprint: Footprint; facets: (GableFacetRoofline & { wallId: string })[] } {
  const tmpl = STARTER_TEMPLATES.find((t) => t.id === "octagon")!;
  const opt = tmpl.options.find((o) => o.plan.widthFt === widthFt)!;
  const { footprint: fp } = footprintForPlan(opt.plan);
  expect(isMiteredShape(fp)).toBe(true);
  const roof = simpleRoofPlanes(fp, { form, pitchIn12: PITCH_IN12, eaveHeightFt: EAVE_FT });
  expect(roof.refusal).toBeNull();
  const out: (GableFacetRoofline & { wallId: string })[] = [];
  for (const top of wallRoofTopsFor(fp, roof, EAVE_FT)) {
    if (!(top.tallerAboveEaveIn > GABLE_PANEL_MIN_HEIGHT_IN)) continue;
    const wall = fp.walls.find((w) => w.id === top.wallId)!;
    const cross = wallRoofCrossRiseIn(fp, wall, roof, THICKNESS_IN);
    out.push({
      wallId: top.wallId,
      lengthIn: wall.lengthFt * 12,
      startAboveEaveIn: top.startAboveEaveIn,
      endAboveEaveIn: top.endAboveEaveIn,
      ridge: top.ridgeCrossing,
      crossRiseIn: cross && cross.planar ? (cross.startIn + cross.endIn) / 2 : 0,
      planMitre: wallPlanMitreForPanelsIn(fp, wall, THICKNESS_IN),
    });
  }
  return { footprint: fp, facets: out };
}

describe("⚠⚠ the plate costs the SAME plumb height on every facet, which is why the junction is flush", () => {
  for (const widthFt of [16, 32]) {
    for (const form of ["peaked", "shed"] as const) {
      it(`Octagon ${widthFt}ft, ${form} — every run's plane dip is the ROOF's 4:12`, () => {
        const facets = octagonFacets(widthFt, form);
        expect(facets.length).toBeGreaterThan(0);
        const fromPitchIn = rakedTrussPlatePlumbHeightForPitchIn(PITCH_IN12);
        expect(fromPitchIn).toBeCloseTo(2.3717, 4);
        for (const f of facets) {
          for (const run of planRakedTrussPlateRuns(f)) {
            const o = rakedTrussPlateOptionsFor(run, THICKNESS_IN);
            const rakeSlope = (o.rightTopIn - o.leftTopIn) / o.lengthIn;
            const dip = slopedPlaneDipRad(rakeSlope, o.crossRiseIn / o.depthIn);
            /* ⚠ THE POINT OF THIS TEST: a chamfer facet's rake (0.2357) and
               its 3.653in cross rise are two COMPONENTS of one plane, and
               recombining them gives the roof's own pitch back. Reading the
               rake alone would understate the plate on exactly those facets
               — which is the trap `rakedTrussPlatePlumbHeightIn`'s own doc
               comment warns about. */
            expect(rakedTrussPlatePlumbHeightIn(dip)).toBeCloseTo(fromPitchIn, 6);
          }
        }
      });
    }
  }

  it("⚠ a peaked octagon has exactly 2 facets that need splitting, and a shed has none", () => {
    for (const widthFt of [16, 32]) {
      const peaked = octagonFacets(widthFt, "peaked");
      expect(peaked.filter((f) => f.ridge !== null)).toHaveLength(2);
      expect(peaked.flatMap((f) => planRakedTrussPlateRuns(f))).toHaveLength(peaked.length + 2);
      const shed = octagonFacets(widthFt, "shed");
      expect(shed.filter((f) => f.ridge !== null)).toHaveLength(0);
      expect(shed.flatMap((f) => planRakedTrussPlateRuns(f))).toHaveLength(shed.length);
    }
  });

  it("⚠ every run builds three real boards and none of them is zero-length", () => {
    for (const widthFt of [16, 32]) {
      for (const form of ["peaked", "shed"] as const) {
        for (const f of octagonFacets(widthFt, form)) {
          for (const run of planRakedTrussPlateRuns(f)) {
            const members = buildRakedTrussPlateMembers(rakedTrussPlateOptionsFor(run, THICKNESS_IN));
            expect(members).toHaveLength(3);
            for (const m of members) expect(m.actualDimsIn.lengthIn).toBeGreaterThan(0);
          }
        }
      }
    }
  });
});

/* ──────────────────────────────────────────────────────────────────────────
   ⚠⚠ THE CORNER AUDIT — two facets' plates, in ONE frame.

   `overlappingMemberPairs` asks whether two members of ONE panel share a
   volume; it has never been able to ask it of two PANELS, which is exactly
   the note `panelPlanMitre`'s own doc comment leaves behind about the row
   below this plate. The plate is the first part placed per FACET rather than
   per panel, and on a mitred shape two facets' plates reach the same corner
   point — measured 2026-12-07: consecutive wall axes meet with a gap of
   0.000in and every wall's run spans its full axis length.

   So the audit is done in PLAN, in building inches, by clipping one run's
   footprint against another's. Plan is enough because the two plates are at
   the same height over the eave at a shared corner by construction (both sit
   `rakedTrussPlatePlumbHeightForPitchIn` under the same roof plane), so a
   plan overlap is a solid overlap.

   ⚠ **The frame is validated by a KNOWN ANSWER before it is trusted.** Run
   the same measurement with the mitre suppressed and it must report
   `t² × tan(22.5°) = 99.51 in²` per corner — the exact figure
   `panelPlanMitre` recorded for the gable row. A transform with the inward
   normal flipped, or the depth face confused, would not land on that number.
   ────────────────────────────────────────────────────────────────────────── */

type PlanPt = { x: number; z: number };

/** Sutherland–Hodgman, convex against convex, both wound the same way. */
function clipPlanPolygon(subject: PlanPt[], clip: PlanPt[]): PlanPt[] {
  let out = subject;
  for (let i = 0; i < clip.length; i += 1) {
    const a = clip[i]!;
    const b = clip[(i + 1) % clip.length]!;
    const side = (p: PlanPt) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j += 1) {
      const cur = input[j]!;
      const nxt = input[(j + 1) % input.length]!;
      const sc = side(cur);
      const sn = side(nxt);
      if (sc >= 0) out.push(cur);
      if (sc >= 0 !== sn >= 0) {
        const t = sc / (sc - sn);
        out.push({ x: cur.x + (nxt.x - cur.x) * t, z: cur.z + (nxt.z - cur.z) * t });
      }
    }
    if (out.length === 0) return [];
  }
  return out;
}

function signedPlanArea(poly: PlanPt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i]!;
    const q = poly[(i + 1) % poly.length]!;
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
}

const planArea = (poly: PlanPt[]) => Math.abs(signedPlanArea(poly));
const asCcw = (poly: PlanPt[]) => (signedPlanArea(poly) < 0 ? [...poly].reverse() : poly);

/** Every plate run of a building, as a plan footprint in building inches. */
function platePlanFootprints(
  footprint: Footprint,
  facets: (GableFacetRoofline & { wallId: string })[],
  mitred: boolean,
): { id: string; poly: PlanPt[] }[] {
  const cx = (footprint.corners.reduce((s, c) => s + c.point.x, 0) / footprint.corners.length) * 12;
  const cz = (footprint.corners.reduce((s, c) => s + c.point.y, 0) / footprint.corners.length) * 12;
  const out: { id: string; poly: PlanPt[] }[] = [];
  for (const facet of facets) {
    const wall = footprint.walls.find((w) => w.id === facet.wallId)!;
    const ax = wallAxis(footprint, wall);
    const ox = ax.startXFt * 12;
    const oz = ax.startZFt * 12;
    /* The inward normal — the perpendicular that points at the centroid from
       the wall's own midpoint. Getting this backwards is what the known-answer
       check above exists to catch. */
    let nx = -ax.dirZ;
    let nz = ax.dirX;
    const midX = ox + ax.dirX * facet.lengthIn * 0.5;
    const midZ = oz + ax.dirZ * facet.lengthIn * 0.5;
    if ((cx - midX) * nx + (cz - midZ) * nz < 0) {
      nx = -nx;
      nz = -nz;
    }
    const at = (alongIn: number, depthIn: number): PlanPt => ({
      x: ox + ax.dirX * alongIn + nx * depthIn,
      z: oz + ax.dirZ * alongIn + nz * depthIn,
    });
    planRakedTrussPlateRuns(facet).forEach((run, runIndex) => {
      const m = mitred ? run.planMitre : NO_PANEL_PLAN_MITRE;
      out.push({
        id: `${facet.wallId}#${runIndex}`,
        poly: asCcw([
          at(run.fromXIn + m.startExtIn, 0),
          at(run.toXIn - m.endExtIn, 0),
          at(run.toXIn - m.endIntIn, THICKNESS_IN),
          at(run.fromXIn + m.startIntIn, THICKNESS_IN),
        ]),
      });
    });
  }
  return out;
}

function sharedPlanArea(quads: { id: string; poly: PlanPt[] }[]): { pairs: string[]; totalIn2: number } {
  const pairs: string[] = [];
  let totalIn2 = 0;
  for (let i = 0; i < quads.length; i += 1) {
    for (let j = i + 1; j < quads.length; j += 1) {
      const shared = planArea(clipPlanPolygon(quads[i]!.poly, quads[j]!.poly));
      if (shared > 1e-6) {
        totalIn2 += shared;
        pairs.push(`${quads[i]!.id} x ${quads[j]!.id} = ${shared.toFixed(2)}in²`);
      }
    }
  }
  return { pairs, totalIn2 };
}

describe("⚠⚠ no two facets' plates share plan area, which is what the mitre is for", () => {
  for (const widthFt of [16, 32]) {
    for (const form of ["peaked", "shed"] as const) {
      it(`${widthFt}ft Octagon, ${form}: every corner is cut, nothing is shared`, () => {
        const { footprint, facets } = octagonFacetsWithFootprint(widthFt, form);
        expect(facets.length).toBeGreaterThan(0);

        /* ⚠ THE KNOWN ANSWER FIRST — it validates the frame. Suppress the
           mitre and every corner where two plates meet must share exactly
           t² x tan(22.5deg), the figure measured for the row below. */
        const bare = sharedPlanArea(platePlanFootprints(footprint, facets, false));
        const oneCornerIn2 = THICKNESS_IN * THICKNESS_IN * Math.tan(Math.PI / 8);
        expect(oneCornerIn2).toBeCloseTo(99.51, 2);
        expect(bare.pairs.length).toBeGreaterThan(0);
        for (const pair of bare.pairs) {
          const shared = Number(pair.split("= ")[1]!.replace("in²", ""));
          expect(shared, pair).toBeCloseTo(oneCornerIn2, 1);
        }

        /* ...and with it, nothing at all. */
        const cut = sharedPlanArea(platePlanFootprints(footprint, facets, true));
        expect(cut.pairs, cut.pairs.join(" | ")).toEqual([]);
        expect(cut.totalIn2).toBeCloseTo(0, 9);
      });
    }
  }
});

describe("⚠ every member of a plate run takes the cut — nothing slides, nothing is refused", () => {
  for (const widthFt of [16, 32]) {
    for (const form of ["peaked", "shed"] as const) {
      it(`${widthFt}ft Octagon, ${form}: 3 members out, 0 refusals, 0 overlaps within a run`, () => {
        const { facets } = octagonFacetsWithFootprint(widthFt, form);
        let runs = 0;
        for (const facet of facets) {
          for (const run of planRakedTrussPlateRuns(facet)) {
            runs += 1;
            const bare = buildRakedTrussPlateMembers(rakedTrussPlateOptionsFor(run, THICKNESS_IN));
            const { members, refusals } = rakedTrussPlateMembersFor(run, THICKNESS_IN);
            /* ⚠ The count must not fall. A dropped member is how
               `mitrePanelMembersInPlan` reports "no room left", and on this
               family there is always room — every member is a skin or a
               plate, so every one is CLIPPED rather than slid. */
            expect(members, `${facet.wallId} run`).toHaveLength(bare.length);
            expect(refusals.map((r) => `${r.memberId}: ${r.reason}`)).toEqual([]);
            expect(overlappingMemberPairs(members)).toEqual([]);
            /* And a mitred run really is cut: its members' two depth faces
               must not span the same x, or the cut did nothing. */
            if (hasPanelPlanMitre(run.planMitre)) {
              const cutSomething = members.some(
                (m) =>
                  m.position.trapezoidFarCornersIn !== undefined &&
                  m.position.trapezoidCornersIn !== undefined &&
                  m.position.trapezoidFarCornersIn.some(
                    (c, i) => Math.abs(c.xIn - m.position.trapezoidCornersIn![i]!.xIn) > 1e-6,
                  ),
              );
              expect(cutSomething, `${facet.wallId} mitred run is not actually cut`).toBe(true);
            }
          }
        }
        expect(runs).toBeGreaterThan(0);
      });
    }
  }
});

describe("⚠ a BOX building's plate is untouched — the mitre is all zeros and nothing becomes oblique", () => {
  it("a square facet's run keeps three plain members", () => {
    const run = planRakedTrussPlateRuns(facet())[0]!;
    expect(hasPanelPlanMitre(run.planMitre)).toBe(false);
    const { members, refusals } = rakedTrussPlateMembersFor(run, THICKNESS_IN);
    expect(refusals).toEqual([]);
    expect(members).toHaveLength(3);
    for (const m of members) {
      expect(m.position.trapezoidFarCornersIn, m.memberId).toBeUndefined();
    }
  });
});

/**
 * ⚠⚠ **THE TWO THINGS A SHOP PACKET NEEDS THAT GEOMETRY TESTS CANNOT SEE: a
 * part's NAME and its IDENTITY.** Both were wrong when stride 4 was first
 * built, both were found by reading the rendered packet in a browser, and
 * neither moves a single number — which is why they are pinned here rather
 * than left to the next reader.
 */
describe("a raked plate's name and identity", () => {
  /**
   * ⚠ `panelKey` is `family|leaf`. The raked plate exports under
   * `panelType: "Roof bearing"` — the same family as the LEVEL truss plate —
   * and `roofBearingFabricationGroups` names its own instances exactly
   * `Wall 34 (SE)`. Measured 2026-12-07 on the 16ft Octagon: walls 34, 56 and
   * 70 carry both plates, and `0082`, `0084` and `0086` were each stamped on
   * two different boards.
   */
  it("never names an instance what the LEVEL truss plate names its own", () => {
    for (const [wallId, direction] of [
      ["34", "SE"],
      ["01", "N"],
      ["70", "NW"],
    ] as const) {
      /* The level plate's form, from `roofBearingFabricationGroups`. If that
         call site ever changes shape this literal is what has to be updated,
         and a reader meeting a failure here is being told to go look at it. */
      const levelPlateName = `Wall ${wallId} (${direction})`;
      expect(rakedTrussPlateInstanceName(wallId, direction, 0, 1)).not.toBe(levelPlateName);
      expect(rakedTrussPlateInstanceName(wallId, direction, 0, 2)).not.toBe(levelPlateName);
      expect(rakedTrussPlateInstanceName(wallId, direction, 1, 2)).not.toBe(levelPlateName);
    }
  });

  it("gives a split facet's two runs different names", () => {
    expect(rakedTrussPlateInstanceName("23", "E", 0, 2)).not.toBe(
      rakedTrussPlateInstanceName("23", "E", 1, 2),
    );
  });

  /**
   * ⚠⚠ **DISTINCT SHAPES MUST GET DISTINCT NAMES — `panelSheetIdentity`'s
   * own stated invariant, which this part broke six ways.** A sheet's name
   * has to read the fields its group key splits on; this one read the run
   * length alone, rounded to an eighth, and the 16ft Octagon's shed roof has
   * two runs of 79.50in and four of 79.55in.
   *
   * The sweep is over the group KEY the app builds, so it fails if a future
   * shape slips past the name rather than waiting to be noticed on paper.
   */
  for (const widthFt of [16, 32]) {
    for (const form of ["peaked", "shed"] as const) {
      it(`Octagon ${widthFt}ft, ${form} — one name per distinct plate shape`, () => {
        const nameByKey = new Map<string, string>();
        for (const facet of octagonFacets(widthFt, form)) {
          for (const run of planRakedTrussPlateRuns(facet)) {
            const shape = {
              lengthIn: run.toXIn - run.fromXIn,
              riseIn: run.rightTopIn - run.leftTopIn,
              crossRiseIn: run.crossRiseIn,
            };
            const m = run.planMitre;
            /* The same key `rakedTrussPlateFabricationGroups` splits sheets
               on — length, signed rise, cross rise and all four mitre
               pull-backs. */
            const key = [
              shape.lengthIn.toFixed(3),
              shape.riseIn.toFixed(3),
              shape.crossRiseIn.toFixed(3),
              m.startExtIn.toFixed(3),
              m.startIntIn.toFixed(3),
              m.endExtIn.toFixed(3),
              m.endIntIn.toFixed(3),
            ].join("|");
            nameByKey.set(key, rakedTrussPlateShapeName(shape, "imperial"));
          }
        }
        expect(nameByKey.size).toBeGreaterThan(0);
        const names = [...nameByKey.values()];
        /* ⚠ Asserted as the SET size against the KEY count, so the failure
           message names how many shapes are sharing a sheet name rather than
           just saying two strings matched. */
        expect(new Set(names).size, `shapes: ${nameByKey.size}, distinct names: ${new Set(names).size}\n${names.join("\n")}`).toBe(
          nameByKey.size,
        );
      });
    }
  }

  it("says which way the rake and the cross tilt go, in words", () => {
    const base = { lengthIn: 79.55, riseIn: 18.75, crossRiseIn: 3.653 };
    expect(rakedTrussPlateShapeName(base, "imperial")).toContain("rises");
    expect(rakedTrussPlateShapeName(base, "imperial")).toContain("interior");
    expect(rakedTrussPlateShapeName({ ...base, riseIn: -18.75 }, "imperial")).toContain("falls");
    /* ⚠ A POSITIVE cross rise climbs toward the interior because `yIn` is
       measured from the EXTERIOR face — see `rakedTrussPlateShapeName`. */
    expect(rakedTrussPlateShapeName({ ...base, crossRiseIn: -3.653 }, "imperial")).toContain("exterior");
    expect(rakedTrussPlateShapeName({ ...base, crossRiseIn: 0 }, "imperial")).not.toContain("tilts");
    expect(rakedTrussPlateShapeName({ ...base, riseIn: 0 }, "imperial")).toContain("level");
  });
});

/**
 * ⚠⚠ **STRIDE 5, 2026-12-07 — the two things the re-measurement settled.**
 *
 * The stride was written to ask whether the plate could carry the dual bevel
 * so the gable panel's own top would not have to, which would retire
 * `gableTopDivesIntoBottom`. **It cannot**, and the first test here is why,
 * made executable rather than argued: the plate has uniform thickness, so its
 * underside is the roof plane shifted down — it neither adds cross tilt nor
 * absorbs any. A square-topped tile under it leaves the plate's own upper
 * board hanging by the full cross rise.
 *
 * The second is what the measurement found instead: at a facet whose roofline
 * runs out to nothing, the plate reaches BELOW the row it bears on.
 */
describe("⚠ stride 5 — the plate cannot carry the bevel for the panel", () => {
  const DEPTH_IN = 15.5;
  const CROSS_IN = 3.653; // a 16ft Octagon diagonal facet at 4:12

  it("a square-topped tile leaves the plate's upper board hanging by the full cross rise", () => {
    /* The tile the dive gate refuses: short, tapering to the eave, built FLAT
       across its depth. Pinned as refused so this test cannot quietly become
       a statement about a tile that is bevelled after all. */
    const widthIn = 39.75;
    const leftIn = 7.009;
    const rightIn = -2.36 + 2.3717; // the drop's own low tile, lifted clear
    expect(gableTopDivesIntoBottom(widthIn, DEPTH_IN, leftIn, rightIn, CROSS_IN)).toBe(true);
    const tile = buildGablePanelMembers(widthIn, DEPTH_IN, leftIn, rightIn, false, undefined, CROSS_IN);
    const skin = tile.find((m) => m.memberId === "top_plate_skin")!;
    const topAt = (yIn: number) => {
      /* The tile's own top surface at a depth, read off its real skin. */
      let highest = -Infinity;
      for (const [, upIn, depthIn] of memberLocalCornersIn(skin)) {
        if (Math.abs(depthIn - yIn) < 1e-6) highest = Math.max(highest, upIn);
      }
      return highest;
    };
    /* ⚠ THE REFUSAL'S OWN CONSEQUENCE: both depth faces at one height. */
    expect(topAt(DEPTH_IN)).toBeCloseTo(topAt(0), 9);

    /* The plate above it carries the cross tilt its own way — uniformly
       thick, so its UNDERSIDE tilts by exactly as much as its top. */
    const plate = buildRakedTrussPlateMembers({
      lengthIn: widthIn,
      depthIn: DEPTH_IN,
      leftTopIn: 20,
      rightTopIn: 20,
      crossRiseIn: CROSS_IN,
    });
    const underside = (memberId: string) =>
      Math.min(...memberLocalCornersIn(plate.find((m) => m.memberId === memberId)!).map((c) => c[1]));
    const exteriorLow = underside("raked_truss_plate_2x4_exterior");
    const interiorLow = underside("raked_truss_plate_2x4_interior");
    /* ⚠ **The whole finding in one number.** Seat the exterior board on the
       flat tile and the interior board stands this far clear of it — the
       cross rise across the span between the two boards' centres, which is
       the depth less one board width. No amount of "no beveling or ripping"
       closes that: the gap is the plate's own geometry, not the tile's. */
    const hangingIn = interiorLow - exteriorLow;
    expect(hangingIn).toBeCloseTo((CROSS_IN / DEPTH_IN) * (DEPTH_IN - PLATE_2X4_WIDTH_IN), 6);
    expect(hangingIn).toBeGreaterThan(2.8);
  });

  it("⚠ a facet whose roofline runs to nothing puts the plate BELOW the row it bears on", () => {
    /* The 16ft Octagon's SW facet at 4:12, as the app composes it. */
    const run = {
      fromXIn: 0,
      toXIn: 79.5,
      leftTopIn: 0,
      rightTopIn: 18.738,
      crossRiseIn: CROSS_IN,
      planMitre: NO_PANEL_PLAN_MITRE,
    };
    const { members } = rakedTrussPlateMembersFor(run, DEPTH_IN);
    const lowestIn = Math.min(...members.flatMap((m) => memberLocalCornersIn(m).map((c) => c[1])));
    /* Exactly the plate's plumb thickness: its TOP is the roofline, and at
       this end the roofline is the eave itself. */
    expect(lowestIn).toBeCloseTo(-rakedTrussPlatePlumbHeightForPitchIn(4), 3);
    /* And it climbs clear at the run's own rake, so the overlapping stretch
       is one number and not a judgement. */
    const rakeSlope = (run.rightTopIn - run.leftTopIn) / (run.toXIn - run.fromXIn);
    expect(-lowestIn / rakeSlope).toBeCloseTo(10.06, 1);
  });

  it("a facet that starts clear of the plate's own thickness does not", () => {
    /* The guard against reading the test above as "the plate is always
       below": the E facet of the same building starts at 45.25in. */
    const { members } = rakedTrussPlateMembersFor(
      {
        fromXIn: 0,
        toXIn: 79.5,
        leftTopIn: 45.25,
        rightTopIn: 18.75,
        crossRiseIn: 0,
        planMitre: NO_PANEL_PLAN_MITRE,
      },
      DEPTH_IN,
    );
    const lowestIn = Math.min(...members.flatMap((m) => memberLocalCornersIn(m).map((c) => c[1])));
    expect(lowestIn).toBeGreaterThan(0);
  });
});
