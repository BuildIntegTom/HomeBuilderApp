import type { PanelMember } from "./componentSchema";
import { memberAabbIn, memberPrism } from "./memberPrism";
import { PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN, SKIN_THICKNESS_IN, LUMBER_SPECIES_GRADE } from "./panelMemberHelpers";

/* ────────────────────────────────────────────────────────────────────────
   ⚠⚠ **ABSORPTION BY PANEL SURGERY — a stud AT the deck seam rather than
   at the panel's midpoint. His 2026-12-03 ask.**

   > *"Is there a way to make absorption happen to get everything back on
   > track to the pattern, while placing vertical studs or cripples or
   > something like that? Connect the seam? Depending on placement maybe
   > diagonal? Ive looked at a lot of European projects and it's so clever
   > how you can just embed pieces of wood into panels via panel surgery to
   > do a lot of work structurally."*

   ⚠ **THE RULE IS ALREADY WRITTEN IN THIS PACKAGE, and it was only ever
   half-implemented.** `MAX_STUD_SPACING_IN`'s own doc comment says it:

   > *"Equal to the floor/roof panel module on purpose. A floor or roof panel
   > carries its joists on its two side edges, so a seam lands every 24in; a
   > stud under every one of those seams is what makes the load path run
   > straight down instead of through a top plate in bending."*

   `buildCentreNailerStuds` puts that stud at the panel's **midpoint**, which
   IS the seam for as long as the panel's own edges sit on the grid. The
   moment anything knocks the wall run off the module — his 40in door header
   being the case he named — the midpoint and the seam part company, and the
   nailer stands where no joist lands while the joist lands on straw.

   ⚠ **So this does not re-tile the wall.** It takes the seams the deck
   below (and the roof above) actually has and puts wood at each of them, in
   whatever space the panel has left. That is his *"studs/seam"* — he asked
   for a floor seam to line up with **a stud OR a panel joint**, not for a
   joint specifically, and a 3.5in nailer face is the better landing of the
   two (see `buildCentreNailerStuds`' own note: *"a floor or roof seam
   landing here gets a 3.5in face to bear on rather than a 1.5in one"*).

   ⚠ **AND IT IS APPLIED TO A FINISHED PANEL, not threaded through the three
   builders.** A patterned panel has NO centre nailer at all — a diagonal and
   a centre stud occupy the same place, which was his 2026-11-02 call
   (*"Nailers can be replaced by diagonals. That's not a problem."*) — so a
   parameter on `buildStandardPanelMembers` would have reached the plain
   panels and missed every braced one. Taking the built member list instead
   means the diagonals are visible, and a stud can be placed where they are
   not: full height where the face is clear, **CRIPPLES** between them where
   it is not. His own word.

   ⚠⚠ **AND MEASURING IT SHOWED THAT IS THE DOMINANT CASE, NOT THE
   OFF-MODULE OPENING HE ASKED ABOUT.** `applyDrawTimeBracing` gives nearly
   every standard wall panel a carrot, so on the Tiny House — a building
   whose every opening IS a module width and whose every panel edge IS a deck
   seam — **8 of 8 surveyed panels had a diagonal across their midpoint seam
   and no stud on it**, on both walls that cross seams. A plain panel's centre
   nailer meets its seam; the templates do not ship plain panels. The 40in
   door is the case he named and it is covered; this is the case that was
   live on every building the app has ever drawn.

   ⚠ **A DIAGONAL IS NOT COUNTED AS MEETING A SEAM.** It crosses every x in
   the panel at some z, so counting it would make this a no-op on a braced
   wall. What it does NOT do is carry that seam's load straight down — it
   carries it to a corner. The seam is reported as crossed-by-a-brace and
   gets whatever cripples fit.
   ──────────────────────────────────────────────────────────────────────── */

/** A shared face is contact, not overlap — the same figure `memberPrism`
 *  uses, for the same reason. */
const EPS = 1e-6;

/**
 * The shortest piece worth calling a stud.
 *
 * ⚠ **A JUDGEMENT, NOT A CONFIRMED VALUE.** Two plate widths. Below it a
 * cripple is a block with two end nails and nothing to nail into, and it
 * would read on a cut list as a part a shop has to find a place for. It is
 * reported as `pending-BI-confirmation` wherever this plan is described,
 * rather than presented as a rule somebody gave.
 */
export const MIN_SEAM_CRIPPLE_IN = 2 * PLATE_2X4_WIDTH_IN;

/** Where a seam stud stands, and what happened to it. */
export interface SeamStudPlacement {
  /** The seam, in panel-local x. */
  seamXIn: number;
  /**
   * - `met` — a vertical already stands on it; nothing added.
   * - `pair` — a full-height stud on BOTH wythes, which is what a centre
   *   nailer is and therefore what an unobstructed seam gets.
   * - `single` — one wythe was clear and the other carries a diagonal. **One
   *   continuous stud is the load path**; the brace is already doing work on
   *   the other face, and cripples beside it would be parts for nothing.
   * - `cripples` — NEITHER wythe is clear, so the better of the two is filled
   *   in pieces. His own word for them.
   * - `refused` — no room at all.
   */
  outcome: "met" | "pair" | "single" | "cripples" | "refused";
  /** Why, when the outcome is `met` or `refused`. */
  reason?: string;
  /** How many pieces were added for this seam, both wythes together. */
  pieceCount: number;
}

export interface SeamStudPlan {
  /** The panel's members with the seam studs added. */
  members: PanelMember[];
  placements: SeamStudPlacement[];
  /** Added pieces, both wythes, every seam. */
  addedCount: number;
}

/** One wythe's face band in y — a seam stud lies FLAT, 1.5in into the
 *  panel, exactly as a centre nailer does since B30. */
function faceBands(depthIn: number): { name: "exterior" | "interior"; y0: number; y1: number }[] {
  return [
    { name: "exterior", y0: 0, y1: PLATE_2X4_THICKNESS_IN },
    { name: "interior", y0: depthIn - PLATE_2X4_THICKNESS_IN, y1: depthIn },
  ];
}

/** Clip a convex polygon to the slab `u ∈ [u0, u1]` (Sutherland–Hodgman). */
function clipToUSlab(polygon: { u: number; v: number }[], u0: number, u1: number): { u: number; v: number }[] {
  let poly = polygon;
  for (const [sign, bound] of [
    [1, u0],
    [-1, u1],
  ] as [number, number][]) {
    const out: { u: number; v: number }[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      const da = sign * (a.u - bound);
      const db = sign * (b.u - bound);
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) {
        const t = da / (da - db);
        out.push({ u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t });
      }
    }
    poly = out;
    if (poly.length === 0) return [];
  }
  return poly;
}

/**
 * The z range a member occupies inside the x slab `[x0, x1]` and the y band
 * `[y0, y1]`, or null when it is not in the way.
 *
 * ⚠ **A bounding box is the WRONG test for a diagonal**, and it is the whole
 * reason this is not three lines of `memberAabbIn`. A carrot leg's box spans
 * most of the panel's width and most of its height, so every patterned panel
 * would refuse every seam. `memberPrism` hands a brace back as a real quad in
 * x–z, so clipping that quad to the slab gives the z range it actually
 * occupies there — exact, and the same mechanism the renderer draws it from.
 *
 * ⚠ Members on the other two prism axes fall back to the box, which
 * over-blocks rather than under-blocks: the failure mode is a cripple where a
 * full stud would have fit, never a stud inside another member.
 */
function blockedZRange(
  member: PanelMember,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): [number, number] | null {
  const prism = memberPrism(member);
  if (prism.axis === "y") {
    /* polygon is (x, z), lo/hi is y — a plain box AND a brace both land here. */
    if (prism.hi <= y0 + EPS || prism.lo >= y1 - EPS) return null;
    const clipped = clipToUSlab(prism.polygon, x0, x1);
    if (clipped.length === 0) return null;
    const vs = clipped.map((p) => p.v);
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    return hi - lo <= EPS ? null : [lo, hi];
  }
  const box = memberAabbIn(member);
  if (box.x1 <= x0 + EPS || box.x0 >= x1 - EPS) return null;
  if (box.y1 <= y0 + EPS || box.y0 >= y1 - EPS) return null;
  return box.z1 - box.z0 <= EPS ? null : [box.z0, box.z1];
}

/** The clear stretches of `[from, to]` once every blocking interval is cut
 *  out of it. */
function clearSegments(fromZIn: number, toZIn: number, blocks: [number, number][]): [number, number][] {
  const sorted = blocks.slice().sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let cursor = fromZIn;
  for (const [b0, b1] of sorted) {
    if (b1 <= cursor + EPS) continue;
    if (b0 > cursor + EPS) out.push([cursor, Math.min(b0, toZIn)]);
    cursor = Math.max(cursor, b1);
    if (cursor >= toZIn - EPS) break;
  }
  if (cursor < toZIn - EPS) out.push([cursor, toZIn]);
  return out.filter(([a, b]) => b - a > EPS);
}

/**
 * Does a vertical already stand on this seam? Then the load path is already
 * straight down and nothing is added.
 *
 * ⚠ **`orientation === "vertical"` only.** A plate, a girt bar and a girt web
 * all cross the seam and none of them carries anything down it. A diagonal is
 * excluded deliberately — see the header note.
 */
function seamMetBy(members: readonly PanelMember[], seamXIn: number): PanelMember | undefined {
  return members.find((m) => {
    if (m.orientation !== "vertical") return false;
    const box = memberAabbIn(m);
    return seamXIn >= box.x0 - EPS && seamXIn <= box.x1 + EPS;
  });
}

function seamStudMember(
  id: string,
  depthFaceYIn: number,
  xIn: number,
  z0In: number,
  z1In: number,
  isCripple: boolean,
  seamXIn: number,
): PanelMember {
  return {
    memberId: id,
    material: "dimensional_lumber",
    speciesGrade: LUMBER_SPECIES_GRADE,
    plySpec: null,
    nominalSize: "2x4",
    actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: z1In - z0In },
    orientation: "vertical",
    /* ⚠ Flat, 1.5in into the panel, rotated 90deg in plan — the same build as
       a centre nailer (B30), because it is doing the centre nailer's job at a
       station the centre nailer cannot reach. */
    position: { xIn, yIn: depthFaceYIn, zIn: z0In, rotationDeg: 90 },
    role: "stud",
    qty: 1,
    notes: `${isCripple ? "cripple" : "seam stud"} under the deck seam at ${seamXIn.toFixed(3)}in across this panel`,
  };
}

/**
 * Put a stud under every deck seam that falls inside this panel and has
 * nothing standing on it.
 *
 * `seamXsIn` are panel-local x, from the caller — the deck seams the floor
 * below and the roof above actually have, NOT a fraction of the panel's own
 * width. A panel whose edges sit on the grid gets seams at the same stations
 * its centre nailers already occupy, so it comes back unchanged.
 */
export function planSeamStuds(input: {
  members: readonly PanelMember[];
  widthIn: number;
  depthIn: number;
  heightIn: number;
  seamXsIn: readonly number[];
}): SeamStudPlan {
  const { members, widthIn, depthIn, heightIn } = input;
  const plateFaceIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const spanFromZIn = plateFaceIn;
  const spanToZIn = heightIn - plateFaceIn;
  const placements: SeamStudPlacement[] = [];
  const added: PanelMember[] = [];

  /* Dedupe and order, so two runs agreeing on a station cost one stud. */
  const seams = Array.from(new Set(input.seamXsIn.map((x) => Number(x.toFixed(4))))).sort((a, b) => a - b);

  let seamIndex = 0;
  for (const seamXIn of seams) {
    if (seamXIn <= EPS || seamXIn >= widthIn - EPS) continue;
    seamIndex++;
    if (spanToZIn - spanFromZIn <= MIN_SEAM_CRIPPLE_IN) {
      placements.push({
        seamXIn,
        outcome: "refused",
        reason: "the panel is not tall enough between its plates to hold a stud",
        pieceCount: 0,
      });
      continue;
    }

    const met = seamMetBy(members, seamXIn);
    if (met) {
      placements.push({ seamXIn, outcome: "met", reason: `already stands on ${met.memberId}`, pieceCount: 0 });
      continue;
    }

    /* The stud's own 3.5in face, centred on the seam and then slid inboard
       until it clears the two end posts — the same *"sticks stay square and
       slide inboard until they clear"* rule the mitred corner post follows.
       ⚠ If sliding it takes the seam off the face, the seam is inside an end
       post's own 1.5in and the panel joint is what carries it. */
    const slabWidthIn = widthIn - 2 * PLATE_2X4_THICKNESS_IN;
    if (slabWidthIn < PLATE_2X4_WIDTH_IN) {
      placements.push({
        seamXIn,
        outcome: "refused",
        reason: "the panel is narrower than one stud between its end posts",
        pieceCount: 0,
      });
      continue;
    }
    const x0 = Math.min(
      Math.max(seamXIn - PLATE_2X4_WIDTH_IN / 2, PLATE_2X4_THICKNESS_IN),
      widthIn - PLATE_2X4_THICKNESS_IN - PLATE_2X4_WIDTH_IN,
    );
    const x1 = x0 + PLATE_2X4_WIDTH_IN;
    if (seamXIn < x0 - EPS || seamXIn > x1 + EPS) {
      placements.push({
        seamXIn,
        outcome: "met",
        reason: "the seam falls inside an end post, so the panel joint carries it",
        pieceCount: 0,
      });
      continue;
    }

    /* Each wythe's own clear stretches, worked out independently — the two
       faces of a panel are not the same place and a carrot lives on one of
       them. */
    const perBand = faceBands(depthIn).map((band) => {
      const blocks: [number, number][] = [];
      for (const m of members) {
        const range = blockedZRange(m, x0, x1, band.y0, band.y1);
        if (range) blocks.push(range);
      }
      const keep = clearSegments(spanFromZIn, spanToZIn, blocks).filter(([a, b]) => b - a >= MIN_SEAM_CRIPPLE_IN - EPS);
      const isFull = keep.length === 1 && keep[0]![0] <= spanFromZIn + EPS && keep[0]![1] >= spanToZIn - EPS;
      return { band, keep, isFull, totalIn: keep.reduce((sum, [a, b]) => sum + (b - a), 0) };
    });

    /* ⚠⚠ **A FULL STUD BEATS A PILE OF CRIPPLES, and this is where that is
       decided.** The first version filled every clear stretch on both faces,
       and measured on a Super Carrot that is **five pieces at one seam** —
       12in, 18in, 12in, 18in, 12in up the exterior face, beside a clean
       full-height board on the interior. Five parts for a job one part was
       already doing. So: whichever faces are CLEAR get a full board and the
       blocked face gets nothing; only when NEITHER face is clear does the
       better of the two get cripples. */
    const clear = perBand.filter((b) => b.isFull);
    const chosen =
      clear.length > 0
        ? clear.map((b) => ({ band: b.band, keep: [[spanFromZIn, spanToZIn]] as [number, number][], isFull: true }))
        : perBand.length === 0 || perBand.every((b) => b.keep.length === 0)
          ? []
          : [
              (() => {
                const best = perBand.reduce((a, b) =>
                  b.keep.length === 0 ? a : a.keep.length === 0 || b.totalIn > a.totalIn ? b : a,
                );
                return { band: best.band, keep: best.keep, isFull: false };
              })(),
            ];

    let pieceCount = 0;
    for (const pick of chosen) {
      for (const [index, [z0, z1]] of pick.keep.entries()) {
        const id = pick.isFull
          ? `stud_seam_${seamIndex}_${pick.band.name}`
          : `stud_seam_${seamIndex}_${pick.band.name}_c${index + 1}`;
        added.push(seamStudMember(id, pick.band.y0, x0, z0, z1, !pick.isFull, seamXIn));
        pieceCount++;
      }
    }

    placements.push({
      seamXIn,
      outcome:
        pieceCount === 0
          ? "refused"
          : clear.length === perBand.length
            ? "pair"
            : clear.length > 0
              ? "single"
              : "cripples",
      ...(pieceCount === 0
        ? { reason: "every clear stretch on both wythes is shorter than one cripple" }
        : {}),
      pieceCount,
    });
  }

  return { members: [...members, ...added], placements, addedCount: added.length };
}
