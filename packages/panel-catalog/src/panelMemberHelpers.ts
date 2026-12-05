import { standardPanelBom, standardPanelHeightIn } from "./data";
import type { PanelMember, PanelSpacePoint2D, PlanSpacePoint2D, SectionSpacePoint2D } from "./componentSchema";

/**
 * Shared cross-section constants + member builders behind both
 * `buildStandardPanelMembers` and `buildBracedPanelMembers` — a braced
 * panel is a standard panel's skins/plates/studs/nailer with a different
 * number of girt rows plus a diagonal brace, so those 4 pieces live here
 * once instead of being duplicated per panel type.
 */

/**
 * Translates a true beveled brace's 4 absolute panel-space corners by
 * (deltaXIn, deltaZIn) — for callers that reposition an already-built
 * member array (e.g. openingAssemblyMembers.ts's `shiftAndPrefix`,
 * columnPanelMembers.ts's `shiftMembersX`). A brace's actual rendered
 * geometry comes from these corners directly (see `memberLocalCornersIn`),
 * NOT from `position.xIn`/`zIn` — a caller that only shifts the latter
 * silently leaves the real geometry behind. Preserves the 4-tuple type
 * (a plain `.map()` degrades it to a general array).
 */
export function shiftTrapezoidCorners(
  corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] | undefined,
  deltaXIn: number,
  deltaZIn: number,
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] | undefined {
  if (!corners) return undefined;
  return corners.map((c) => ({ xIn: c.xIn + deltaXIn, zIn: c.zIn + deltaZIn })) as [
    PanelSpacePoint2D,
    PanelSpacePoint2D,
    PanelSpacePoint2D,
    PanelSpacePoint2D,
  ];
}

/**
 * The SECTION mechanism's half of `shiftTrapezoidCorners` — a Y-Z ring moved
 * in Z. Y is depth through the panel and never moves when a member is raised,
 * so only `zIn` changes.
 */
export function shiftSectionCornersZ(
  corners: SectionSpacePoint2D[] | undefined,
  deltaZIn: number,
): SectionSpacePoint2D[] | undefined {
  if (!corners) return undefined;
  return corners.map((c) => ({ yIn: c.yIn, zIn: c.zIn + deltaZIn }));
}

/**
 * **Raise an already-built member array by `deltaZIn`, moving EVERY geometry
 * mechanism with it.**
 *
 * ⚠ **`position.zIn` IS NOT WHERE A MEMBER IS.** It is where a member is only
 * when the member is a plain box. There are five other fields that carry real
 * geometry and three of them have a Z in them, so a caller that writes
 * `{ ...m.position, zIn: m.position.zIn + delta }` moves the boxes and leaves
 * the shaped members behind — and the two halves of one panel then stand feet
 * apart with nothing failing.
 *
 * | field | plane | moved how |
 * |---|---|---|
 * | `zIn` | — | `+ deltaZIn` |
 * | `trapezoidCornersIn` / `trapezoidFarCornersIn` | X-Z | every corner's `zIn` |
 * | `sectionCornersIn` / `sectionFarCornersIn` | Y-Z | every corner's `zIn` |
 * | `planPolygonCornersIn` | X-Y | **nothing** — it is extruded upward FROM `zIn`, which already moved |
 *
 * ⚠ **This has been found twice, in the same shape, three weeks apart.**
 * `openingAssemblyMembers`' own `shiftAndPrefix` carries the first: a header's
 * diagonal braces stayed at their near-floor local Z while the rest of the
 * assembly rose (*"bracing spawns awkwardly on the ground"*). It fixed the
 * trapezoid pair and nobody went looking for the section pair, because the
 * section mechanism did not exist yet. The second was the GABLE WINDOW cap in
 * `Building3DView`, measured 2026-12-02 on the Tiny House's west gable: the
 * cap's raised bottom plate and its girts moved to the rough-opening head
 * while its corner studs, centre nailer and raked top plate stayed down at the
 * row's own base — *"gable window panels ... are still not spotted correctly
 * in the 3D viewer."*
 *
 * **So there is one function now, and a caller that wants a member array
 * somewhere else uses it rather than reaching into `position`.**
 */
export function shiftMembersZIn(members: PanelMember[], deltaZIn: number): PanelMember[] {
  if (deltaZIn === 0) return members;
  return members.map((m) => ({
    ...m,
    position: {
      ...m.position,
      zIn: m.position.zIn + deltaZIn,
      trapezoidCornersIn: shiftTrapezoidCorners(m.position.trapezoidCornersIn, 0, deltaZIn),
      trapezoidFarCornersIn: shiftTrapezoidCorners(m.position.trapezoidFarCornersIn, 0, deltaZIn),
      sectionCornersIn: shiftSectionCornersZ(m.position.sectionCornersIn, deltaZIn),
      sectionFarCornersIn: shiftSectionCornersZ(m.position.sectionFarCornersIn, deltaZIn),
    },
  }));
}

export const SKIN_THICKNESS_IN = standardPanelBom.bottomPlateSkin.thicknessIn; // 0.75
export const SKIN_PLY_SPEC = "3/4in_5ply_CDX";
export const PLATE_2X4_THICKNESS_IN = 1.5; // standard nominal 2x4 actual thickness
export const PLATE_2X4_WIDTH_IN = 3.5; // standard nominal 2x4 actual width
export const LUMBER_SPECIES_GRADE = "No. 2 Pine";
export const GIRT_WEB_THICKNESS_IN = standardPanelBom.girts.web.thicknessIn; // 0.5
export const GIRT_WEB_HEIGHT_IN = standardPanelBom.girts.web.widthIn; // 8.75
export const GIRT_WEB_PLY_SPEC = "1/2in_3ply_CDX";
/**
 * ⚠ **The 3/4in web, which settles a conflict rather than adding a whim.**
 *
 * His 2026-11-03 description of Web Girts said *"a piece of 3/4" plywood and
 * two 2x4s"*, and the BOM this app builds from says **1/2in** — so the one
 * "Web Girts" button has been building a sheet he did not describe since the
 * style existed. Asked which, he answered on 2026-11-20 with BOTH:
 * *"3/4 in and 1/2 in should be options to replace the 2x6."*
 *
 * ⚠ **`web` keeps meaning 1/2in**, so every stored project and every panel
 * this app has already drawn, cut and priced is byte-identical. The 3/4in
 * sheet is the NEW id.
 *
 * ⚠ **A 3/4in girt web lands in the same material row as the panel SKINS**,
 * which are also 3/4in. The Material Totals page orders sheets by thickness,
 * so choosing this style does not add a line — it moves 5.37 sqft a panel out
 * of the 1/2in line and into the 3/4in one.
 */
export const GIRT_WEB_THICK_THICKNESS_IN = 0.75;
export const GIRT_WEB_THICK_PLY_SPEC = "3/4in_5ply_CDX";
export const NAILER_THICKNESS_IN = standardPanelBom.nailer.thicknessIn; // 1.5
export const NAILER_WIDTH_IN = standardPanelBom.nailer.widthIn; // 3.5
/** A nominal 2x6's actual width. One constant, so the floor deck's joists and
 * a Blocking girt's 2x6 cannot disagree about how wide a 2x6 is. */
export const LUMBER_2X6_WIDTH_IN = 5.5;

/**
 * How a girt row is made up — a project-wide choice, like the nailer.
 *
 * > *"Girts should have a couple options in the panel settings just like the
 * > bracing/nailer styles — Ring Girts (as seen in the square bale
 * > panelizer), Web Girts (a piece of 3/4" plywood and two 2x4s), and
 * > Blocking (instead of plywood, it's a 2x6 — I would like this to be the
 * > default setting actually, it's what I'm currently doing in the shop. The
 * > 2x6 is centered in the panel depth with two 2x4s."* — Tommy, 2026-11-03
 *
 * ⚠ **He confirmed the default and split the plywood in two**, 2026-11-20:
 * *"Default girts should be made out of 2x4s with a 2x6 spanning the width of
 * the panel. No plywood in the default girt. 3/4 in and 1/2 in should be
 * options to replace the 2x6."* The first two sentences describe `blocking`,
 * which is already the default and already has no plywood in it — so nothing
 * moved there, and that is worth knowing rather than assuming a change was
 * needed. The third sentence is the real instruction: the single "Web Girts"
 * option becomes TWO, one per sheet thickness.
 *
 * `web`, `web34` and `blocking` share the bar pair and differ only in what
 * bridges them. `ring` is a different assembly altogether (a closed 2x4
 * rectangle, every member standing on edge) — see `buildGirtRows`'s own note.
 */
export type GirtStyle = "ring" | "web" | "web34" | "blocking";

/**
 * ⚠ **Blocking, by his own instruction**, because it is what the shop is
 * doing today: *"I would like this to be the default setting actually, it's
 * what I'm currently doing in the shop."* Web girts were the only thing this
 * app could build until 2026-11-03, so every panel it has ever drawn, cut or
 * priced was drawn with a plywood web.
 */
export const DEFAULT_GIRT_STYLE: GirtStyle = "blocking";

/**
 * ⚠ **The girt style a builder falls back to when nobody passes one: `web`,
 * NOT the default above.**
 *
 * These two being different is deliberate. A call site that has not been
 * taught about girt styles yet keeps producing exactly the panel it produced
 * before, which is a stale picture; falling back to the project default
 * instead would produce a panel nobody chose for that call site, which is a
 * WRONG picture. The app's own seams all pass the project's style explicitly
 * — the shop sheets learned that lesson from `braceFigure`, where a
 * two-field `Pick` silently built every standard panel at the default figure.
 */
export const LEGACY_GIRT_STYLE: GirtStyle = "web";

/**
 * A `plySpec` as a human reads it: `"3/4in_5ply_CDX"` -> `"3/4in 5-ply CDX"`.
 *
 * Exists so the Material Totals and Project Summary rows can SAY the real
 * spec — thickness, ply count and grade — instead of carrying their own prose
 * copy of it. Tommy asked for the grade by name (*"1/2\" CDX plywood should be
 * a material that we calculate with all the totals and summary pages next to
 * 3/4\" stats."*), and the two rows said neither "CDX" nor a ply count while
 * this package had both all along. **The ply count is the part a reader would
 * not guess: the 3/4in sheet is 5-ply and the 1/2in sheet is 3-ply**, which
 * matters to whoever orders sheets.
 *
 * Deliberately a dumb token formatter, not a parser: an unrecognised spec
 * comes back with its underscores turned to spaces rather than throwing or
 * being silently dropped, because a label is never worth a crash.
 */
export function formatPlySpecLabel(plySpec: string): string {
  return plySpec
    .split("_")
    .map((token) => (/^\d+ply$/.test(token) ? `${token.replace("ply", "")}-ply` : token))
    .join(" ");
}

// Tommy: bottom/top plate 2x4s sit "centered on Nin width, 1.5in clear
// each end" — a fixed clearance rule, independent of the selected width.
export const PLATE_END_CLEARANCE_IN = 1.5;

// Tommy: the web plywood is 0.5in longer than the clear span between the
// two stud doubles (split evenly, 0.25in overlap onto each girt bar's
// span) — extra bearing surface for where it rests on the bars, not a
// literal edge-to-edge fit.
export const WEB_OVERHANG_TOTAL_IN = 0.5;

// Derived from the confirmed 120in-tall reference BOM's nailer length
// (115.5in — a 4.5in total deficit vs. the full panel height); applied at
// whatever height is actually selected.
export const NAILER_LENGTH_DEFICIT_IN = standardPanelHeightIn.value - standardPanelBom.nailer.lengthIn;

/**
 * The X/Y/Z box size (inches) a renderer/exporter should draw for this
 * member, derived from its `actualDimsIn` per (orientation, rotationDeg):
 * - "flat", 0deg (skins, plate 2x4s, girt web): lying flat on the XY plane — X=length, Y=width, Z=thickness.
 * - "vertical", 0deg (studs): standing upright ON EDGE — X=thickness, Y=width, Z=length. The wide
 *   face runs through the panel's depth, which is what a frame stud wants: it stiffens the wythe.
 * - "vertical", 90deg (nailers, every editor-added vertical — Tommy, 2026-11-05: *"A full height
 *   vertical should be 90 degrees plan view rotated - and should only protrude into the panel it's
 *   1.5in depth"*): standing upright LAID FLAT against the face — X=width, Y=thickness, Z=length.
 *   The wide face points out of the wall, which is what a nailer is for, and the board reaches only
 *   1.5in into the straw whatever size it is — so a 2x6 nailer costs no extra depth at all.
 * - "diagonal", 0deg: tilted brace, wide face spanning Y — X=thickness, Y=width, Z=length (unused today).
 * - "diagonal", 90deg (braced panel's diagonal braces, header/gable/truss web braces): rotated so the
 *   wide face spans X instead — X=width, Y=thickness, Z=length — keeps the brace confined to a thin
 *   Y-slice (e.g. the exterior wythe) instead of centered across the panel's full depth.
 * - "horizontal", 90deg: standing on its 1.5in edge, spanning Y — X=thickness, Y=length, Z=width
 *   (unused today, kept for a future member that genuinely stands tall on its narrow edge).
 * - "horizontal", 180deg (girt bars, Tommy: "rotate girt bars 90 degrees hotdog style" — rolled about
 *   its own long/Y axis from the 90deg case above): laid onto its wide 3.5in face instead, spanning Y —
 *   X=width, Y=length, Z=thickness — a real bearing ledge (3.5in) for the girt web to rest on, with
 *   only a thin (1.5in) vertical footprint.
 * - "horizontal", 0deg: on edge, spanning X — X=length, Y=thickness, Z=width (unused today, kept for a
 *   future member that genuinely stands on edge rather than lying flat).
 * Shared here (not duplicated per-consumer) since the 3D renderer and any
 * future SketchUp exporter both need to agree on it exactly.
 */
export function memberBoxSizeIn(member: PanelMember): { xIn: number; yIn: number; zIn: number } {
  const { thicknessIn: t, widthIn: w, lengthIn: l } = member.actualDimsIn;
  if (member.orientation === "diagonal" && member.position.rotationDeg === 90) return { xIn: w, yIn: t, zIn: l };
  if (member.orientation === "vertical" && member.position.rotationDeg === 90) return { xIn: w, yIn: t, zIn: l };
  if (member.orientation === "vertical" || member.orientation === "diagonal") return { xIn: t, yIn: w, zIn: l };
  if (member.orientation === "horizontal" && member.position.rotationDeg === 90) return { xIn: t, yIn: l, zIn: w };
  if (member.orientation === "horizontal" && member.position.rotationDeg === 180) return { xIn: w, yIn: l, zIn: t };
  if (member.orientation === "horizontal") return { xIn: l, yIn: t, zIn: w };
  return { xIn: l, yIn: w, zIn: t }; // "flat"
}

/**
 * ⚠ **WHICH `actualDimsIn` FIELD IS THIS MEMBER'S X EXTENT** — the inverse of
 * `memberBoxSizeIn`'s X case, and the only honest way to SHORTEN a member
 * across the panel's width.
 *
 * It is three different fields depending on orientation and rotation: a flat
 * sheet's X is its `lengthIn`, a lid face board's (horizontal at 180deg) is
 * its `widthIn`, and a joist's (vertical) is its `thicknessIn`. A caller that
 * reached for `lengthIn` would resize a lid face board through its DEPTH and
 * leave its width across the panel untouched — the piece would change size on
 * the cut list in the wrong direction and not move at all in the model.
 *
 * Kept beside `memberBoxSizeIn` so the two cannot drift; `boxXExtentIsLength`
 * is here so a caller that ALSO rewrites `lengthIn` can see the collision
 * rather than silently lose one of the two numbers.
 */
export function boxXExtentFieldOf(member: PanelMember): "thicknessIn" | "widthIn" | "lengthIn" {
  const rotationDeg = member.position.rotationDeg;
  const { orientation } = member;
  if ((orientation === "diagonal" || orientation === "vertical") && rotationDeg === 90) return "widthIn";
  if (orientation === "vertical" || orientation === "diagonal") return "thicknessIn";
  if (orientation === "horizontal" && rotationDeg === 90) return "thicknessIn";
  if (orientation === "horizontal" && rotationDeg === 180) return "widthIn";
  if (orientation === "horizontal") return "lengthIn";
  return "lengthIn"; // "flat"
}

/** Every box/trapezoid-prism member's 6 quad faces, as 1-indexed corner
 * references into the 8-corner array `memberLocalCornersIn` returns — this
 * table is purely topological (which corner-index belongs to which face)
 * and works identically for a true box OR a trapezoid prism, since both
 * shapes share the same "2 sets of 4 corners, one at each depth extreme"
 * structure. Shared by the OBJ exporter (`buildPanelObj`/`buildBuildingObj`
 * in panelObjExport.ts) and the 3D renderer (`PanelMembersGroup.tsx`, which
 * builds a matching `THREE.BufferGeometry` from the same 8 corners for any
 * member carrying `position.trapezoidCornersIn`). */
export const BOX_FACES: [number, number, number, number][] = [
  [1, 2, 6, 5], // -Y face
  [2, 3, 7, 6], // +X face
  [3, 4, 8, 7], // +Y face
  [1, 4, 8, 5], // -X face
  [4, 3, 2, 1], // -Z face
  [5, 6, 7, 8], // +Z face
];

/** Coincidence/degeneracy tolerance for a plan-polygon ring, in inches —
 * same order as `SQUARE_TOLERANCE_IN` below, and used the same way: ring
 * points come from exact arithmetic (a clip against a straight band
 * boundary), so floating-point noise never approaches this, and a real
 * geometric feature is never this small. Purely numerical; not a
 * real-world building value. */
const POLYGON_TOLERANCE_IN = 1e-6;

/** Twice the signed area of a plan ring (the shoelace sum) — positive is
 * counter-clockwise in member-space plan coordinates. */
function planRingSignedArea2X(ring: PlanSpacePoint2D[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    sum += a.xIn * b.yIn - b.xIn * a.yIn;
  }
  return sum;
}

function triangleCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

/**
 * Inside-OR-ON test for a CCW triangle. Inclusive deliberately: an L-shaped
 * ring's reflex vertex can land exactly on a candidate ear's own edge (an L
 * whose notch corner sits on the chord between two other corners does this
 * on the very first clip), and treating that as "not inside" lets an ear be
 * clipped straight across the notch — a cap that covers the bounding shape
 * instead of the real one, silently. Matches how every production ear
 * clipper (earcut and friends) writes this test.
 */
function pointInOrOnTriangle(px: number, py: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): boolean {
  const d1 = triangleCross(ax, ay, bx, by, px, py);
  const d2 = triangleCross(bx, by, cx, cy, px, py);
  const d3 = triangleCross(cx, cy, ax, ay, px, py);
  return d1 >= -POLYGON_TOLERANCE_IN && d2 >= -POLYGON_TOLERANCE_IN && d3 >= -POLYGON_TOLERANCE_IN;
}

/**
 * Ear-clipping triangulation of a simple (non-self-intersecting) plan ring,
 * CONCAVE OR CONVEX — returns triangles as index triples into the ring
 * array, each wound counter-clockwise in plan space regardless of which way
 * the input ring itself is wound (self-normalizing, the same way
 * `computeBraceTrapezoidCornersIn` normalizes its own winding).
 *
 * Private to this file and hand-rolled rather than pulled in: this package
 * deliberately has no dependency on `packages/geometry` (the same reason
 * `BracePattern` in that package's `types.ts` is duplicated rather than
 * imported — see its own note), neither package has a triangulator
 * today, and both are dependency-free — so nothing is being duplicated and
 * no npm package is being added for ~40 lines.
 *
 * Duplicate and collinear vertices are dropped first (within
 * `POLYGON_TOLERANCE_IN`), so a band boundary landing exactly on a footprint
 * vertex doesn't produce zero-area triangles. Dropped vertices still EXIST
 * in the member's corner array — they simply sit on an edge of the
 * triangulated cap, which covers the same region either way.
 *
 * If no ear can be found, it falls back to a fan over the remaining vertices
 * rather than looping forever. Do NOT read that as unreachable: callers CAN
 * hand this a non-simple ring — `clipRingToHalfPlane` produces one when a
 * footprint edge lies exactly on a band boundary (see the Open Item). What
 * saves those cases in practice is the collinear/duplicate removal above,
 * which resolves the back-tracking before clipping starts; 12k fuzzed rings
 * found no cap the fan got wrong. Note the fallback's failure mode is a
 * SILENTLY wrong cap on a translucent member, not a visible one — so if a
 * ring ever does reach it, fix the ring upstream rather than the fan.
 */
function earClipRingTriangles(ring: PlanSpacePoint2D[]): [number, number, number][] {
  // Working list of ORIGINAL indices, with duplicates and collinear points removed.
  const kept: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i]!;
    const prev = kept.length > 0 ? ring[kept[kept.length - 1]!]! : undefined;
    if (prev && Math.hypot(p.xIn - prev.xIn, p.yIn - prev.yIn) <= POLYGON_TOLERANCE_IN) continue;
    kept.push(i);
  }
  while (kept.length > 2) {
    const first = ring[kept[0]!]!;
    const last = ring[kept[kept.length - 1]!]!;
    if (Math.hypot(first.xIn - last.xIn, first.yIn - last.yIn) <= POLYGON_TOLERANCE_IN) kept.pop();
    else break;
  }
  // Collinear pass — a vertex whose two neighbours' cross product vanishes
  // adds no shape, and would otherwise be clipped as a zero-area ear.
  for (let pass = 0; pass < kept.length && kept.length > 3; pass++) {
    let removedAny = false;
    for (let i = 0; i < kept.length && kept.length > 3; i++) {
      const a = ring[kept[(i - 1 + kept.length) % kept.length]!]!;
      const b = ring[kept[i]!]!;
      const c = ring[kept[(i + 1) % kept.length]!]!;
      if (Math.abs(triangleCross(a.xIn, a.yIn, b.xIn, b.yIn, c.xIn, c.yIn)) <= POLYGON_TOLERANCE_IN) {
        kept.splice(i, 1);
        i--;
        removedAny = true;
      }
    }
    if (!removedAny) break;
  }
  if (kept.length < 3) return [];

  // Ear clipping assumes one known orientation; normalize to CCW, then emit
  // every triangle CCW so callers get one predictable sense.
  const workRing = kept.map((i) => ring[i]!);
  const isCcw = planRingSignedArea2X(workRing) > 0;
  const work = isCcw ? [...kept] : [...kept].reverse();

  const triangles: [number, number, number][] = [];
  let guard = work.length * work.length + 8;
  while (work.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let i = 0; i < work.length; i++) {
      const ai = work[(i - 1 + work.length) % work.length]!;
      const bi = work[i]!;
      const ci = work[(i + 1) % work.length]!;
      const a = ring[ai]!;
      const b = ring[bi]!;
      const c = ring[ci]!;
      if (triangleCross(a.xIn, a.yIn, b.xIn, b.yIn, c.xIn, c.yIn) <= POLYGON_TOLERANCE_IN) continue; // reflex or degenerate
      let blocked = false;
      for (const oi of work) {
        if (oi === ai || oi === bi || oi === ci) continue;
        const o = ring[oi]!;
        if (pointInOrOnTriangle(o.xIn, o.yIn, a.xIn, a.yIn, b.xIn, b.yIn, c.xIn, c.yIn)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      triangles.push([ai, bi, ci]);
      work.splice(i, 1);
      clipped = true;
      break;
    }
    if (!clipped) break; // no ear found — fall through to the fan below
  }
  if (work.length === 3) {
    triangles.push([work[0]!, work[1]!, work[2]!]);
  } else if (work.length > 3) {
    for (let i = 1; i < work.length - 1; i++) triangles.push([work[0]!, work[i]!, work[i + 1]!]);
  }
  return triangles;
}

/**
 * One member's face topology, as 1-indexed references into the corner array
 * `memberLocalCornersIn` returns for that SAME member — the companion to
 * `BOX_FACES`, which it returns verbatim for every member without
 * `position.planPolygonCornersIn` (i.e. every plain box and every trapezoid
 * prism: both are "2 rings of 4 corners", which that fixed table already
 * describes exactly).
 *
 * For an n-gon prism (`planPolygonCornersIn` — the floor bottom skin's
 * footprint-shaped opacity bands) the corner array is 2n long, so a fixed
 * table can't describe it: this returns n side quads plus ear-clipped
 * triangle caps. Winding is normalized off the ring's own shoelace sign so
 * faces point outward either way, and NO face ever has more than 4 vertices
 * — the same tris-and-quads-only guarantee today's `.obj` already makes.
 *
 * Both consumers (`panelObjExport.ts` and `PanelMembersGroup.tsx`) call this
 * instead of reaching for `BOX_FACES` directly, which EXTENDS the "the
 * downloadable file can never visually disagree with what's on screen"
 * invariant `memberLocalCornersIn` established: corners and topology now
 * both come from one shared place, instead of corners shared and topology
 * assumed identically in two files.
 */
export function memberFaceIndices(member: PanelMember): number[][] {
  /* ⚠ A SECTION prism goes down the same n-gon path a plan prism does, and
     has to: its ring can be a TRIANGLE (the tall end's bearing wedge), which
     `BOX_FACES`' fixed 4-and-4 table cannot describe. The plane differs but
     the topology does not — both are two matching rings joined by side
     quads — so the section ring is relabelled into the same {xIn,yIn} shape
     purely to reuse that code. Winding may come out reversed for a section
     prism, the same caveat `memberLocalCornersIn` already carries. */
  const ring = member.position.trapezoidCornersIn
    ? undefined
    : (member.position.planPolygonCornersIn ?? member.position.sectionCornersIn?.map((c) => ({ xIn: c.zIn, yIn: c.yIn })));
  if (!ring) return BOX_FACES;
  const n = ring.length;
  if (n < 3) return [];

  const faces: number[][] = [];
  // Side quads: bottom-ring edge i->i+1, then up to the top ring and back.
  // This order faces outward for a CLOCKWISE plan ring, so a counter-
  // clockwise one is reversed. The CAPS need no such correction — their
  // winding comes from the ear clipper, which normalizes independently of
  // how the ring itself was handed in.
  const ringIsCcw = planRingSignedArea2X(ring) > 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const quad = [i + 1, j + 1, j + 1 + n, i + 1 + n];
    faces.push(ringIsCcw ? quad.reverse() : quad);
  }
  // `earClipRingTriangles` always returns CCW-in-plan triangles: on the
  // BOTTOM ring that already points down (-Y in view space), and the top cap
  // is the same triangle reversed so it points up. Same "one ring forward,
  // the other reversed" convention as `BOX_FACES`' own [4,3,2,1] / [5,6,7,8].
  const triangles = earClipRingTriangles(ring);
  for (const [a, b, c] of triangles) faces.push([a + 1, b + 1, c + 1]);
  for (const [a, b, c] of triangles) faces.push([c + 1 + n, b + 1 + n, a + 1 + n]);

  return faces;
}

/**
 * One member's 8 corners in VIEW SPACE (Y-up: X=width, Y=height up,
 * Z=depth) — the space the 3D renderer and the .obj file use, NOT the
 * member space its `position` fields are authored in (see `MemberPosition`
 * in componentSchema.ts, where Y=depth and Z=height up). This function is
 * where that swap happens (`position.zIn` -> Y, `position.yIn` -> Z); no
 * builder should be writing view-space coordinates itself.
 *
 * For a true beveled brace (`position.trapezoidCornersIn` present — see `computeBraceTrapezoidCornersIn`), the
 * 4 already-absolute panel-space (X,Z) corners are used directly as both
 * depth faces (`Y = position.yIn +- thicknessIn/2`, the same depth span
 * every diagonal brace already occupies) — no rotation math needed, since
 * they're already the real cut shape. Every other member: min-corner at
 * (0,0,0) for every orientation except "diagonal" (center-anchored,
 * rotated by `tiltDeg` around view-space Z — the same rotation `tiltDeg`
 * describes as member-space Y, matching the 3D renderer's `rotation.z`). Shared by `buildPanelObj`/`buildBuildingObj`
 * (panelObjExport.ts, one panel at a time / placed in world space) and
 * `PanelMembersGroup.tsx` (the on-screen 3D renderer) — one function, so
 * the downloadable .obj can never visually disagree with what's on screen.
 */
export function memberLocalCornersIn(member: PanelMember): [number, number, number][] {
  const { trapezoidCornersIn, planPolygonCornersIn, sectionCornersIn } = member.position;
  if (trapezoidCornersIn) {
    /* ⚠ `trapezoidDepthIn` when the prism does not lie flat — see its own
       doc comment. A brace's depth IS its thickness; a sloped plate's is its
       3 1/2in width. */
    const halfThicknessIn = (member.position.trapezoidDepthIn ?? member.actualDimsIn.thicknessIn) / 2;
    const centerDepthIn = member.position.yIn;
    /* ⚠ **A COMPOUND BEVEL gives the two depth faces DIFFERENT corners** —
       see `trapezoidFarCornersIn`. Absent, both faces read the same quad,
       which is byte-identical to every trapezoid written before 2026-11-16.
       The same two quads are read again by `memberPrism`, because the overlap
       audit builds its own solid, and the two must not be allowed to
       disagree about the shape of one board. */
    const farCornersIn = member.position.trapezoidFarCornersIn ?? trapezoidCornersIn;
    const near: [number, number, number][] = trapezoidCornersIn.map((c) => [
      c.xIn,
      c.zIn,
      centerDepthIn - halfThicknessIn,
    ]);
    const far: [number, number, number][] = farCornersIn.map((c) => [c.xIn, c.zIn, centerDepthIn + halfThicknessIn]);
    return [...near, ...far];
  }

  // An n-gon PRISM (the floor bottom skin's footprint-shaped bands): the
  // ring is a member-space PLAN (X-Y) polygon, so member-Y is DEPTH and
  // becomes view-space Z, while `position.zIn` is HEIGHT and becomes
  // view-space Y — the same one swap this function performs for every other
  // member. 2n corners: the whole bottom ring, then the whole top ring one
  // thickness above it, so `memberFaceIndices`' `i <-> i + n` pairing holds.
  if (planPolygonCornersIn) {
    const bottomYIn = member.position.zIn;
    const topYIn = bottomYIn + member.actualDimsIn.thicknessIn;
    const bottom: [number, number, number][] = planPolygonCornersIn.map((c) => [c.xIn, bottomYIn, c.yIn]);
    const top: [number, number, number][] = planPolygonCornersIn.map((c) => [c.xIn, topYIn, c.yIn]);
    return [...bottom, ...top];
  }

  /* A beveled SECTION prism — the roof panel's plumb end cut. The 4 corners
     are already-absolute member-space (Y,Z), so they drop straight into view
     space as (Y -> view Z, Z -> view Y), the same one swap every branch here
     performs; the extrusion runs along X, which is the member's own box
     X-extent. Two rings of 4 in matching perimeter order, so `BOX_FACES`
     describes the topology exactly as it does for a trapezoid prism.

     ⚠ The rings differ in X here, where a box's and a trapezoid's differ in
     Z, so some of `BOX_FACES`' quads come out wound the other way. Both
     consumers already guard that: the renderer draws `DoubleSide` and the
     .obj's own importers treat winding as advisory. Normals are recomputed
     from the geometry on screen either way. */
  if (sectionCornersIn) {
    const nearXIn = member.position.xIn;
    const farXIn = nearXIn + memberBoxSizeIn(member).xIn;
    /* ⚠ **A PLAN MITRE gives the two X faces DIFFERENT sections** — see
       `sectionFarCornersIn`. Absent, both faces read the same ring, which is
       byte-identical to every section prism written before 2026-11-18. The
       same two rings are read again by `memberPrism`, because the overlap
       audit builds its own solid and the two must not be allowed to disagree
       about the shape of one board. */
    const farRing = member.position.sectionFarCornersIn ?? sectionCornersIn;
    const near: [number, number, number][] = sectionCornersIn.map((c) => [nearXIn, c.zIn, c.yIn]);
    const far: [number, number, number][] = farRing.map((c) => [farXIn, c.zIn, c.yIn]);
    return [...near, ...far];
  }

  const sizeIn = memberBoxSizeIn(member);
  const hx = sizeIn.xIn / 2;
  const hy = sizeIn.zIn / 2;
  const hz = sizeIn.yIn / 2;
  const { tiltDeg } = member.position;
  const isTilted = tiltDeg !== undefined;

  const centerX = isTilted ? member.position.xIn : member.position.xIn + hx;
  const centerY = isTilted ? member.position.zIn : member.position.zIn + hy;
  const centerZ = isTilted ? member.position.yIn : member.position.yIn + hz;
  const tiltRad = isTilted ? ((tiltDeg as number) * Math.PI) / 180 : 0;
  const cos = Math.cos(tiltRad);
  const sin = Math.sin(tiltRad);

  const localCorners: [number, number, number][] = [
    [-hx, -hy, -hz],
    [hx, -hy, -hz],
    [hx, hy, -hz],
    [-hx, hy, -hz],
    [-hx, -hy, hz],
    [hx, -hy, hz],
    [hx, hy, hz],
    [-hx, hy, hz],
  ];

  return localCorners.map(([x, y, z]) => {
    const rx = x * cos - y * sin;
    const ry = x * sin + y * cos;
    return [centerX + rx, centerY + ry, centerZ + z];
  });
}

/** Bottom + top plywood skins, spanning the full widthIn x depthIn footprint. */
export function buildSkins(widthIn: number, depthIn: number, heightIn: number): PanelMember[] {
  return [
    {
      memberId: "bottom_plate_skin",
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: depthIn, lengthIn: widthIn },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0 },
      role: "skin",
      qty: 1,
    },
    {
      memberId: "top_plate_skin",
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: depthIn, lengthIn: widthIn },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: heightIn - SKIN_THICKNESS_IN, rotationDeg: 0 },
      role: "skin",
      qty: 1,
    },
  ];
}

/** Bottom + top plate 2x4s (ext + int wythe edges), 1.5in clear at each end. */
export function buildPlates(
  widthIn: number,
  depthIn: number,
  heightIn: number,
  /**
   * ⚠ **The run this wythe's plates occupy, when it is not the whole
   * panel** — the inner faces of its own two end posts.
   *
   * These plates are edge rails running BETWEEN the posts in the SAME height
   * band, not sole plates under them. So on a mitred panel a plate cannot
   * follow the cut out to the mitre face: it would occupy exactly the wood
   * its own end post stands in. It ends at the post instead, as it does at a
   * square end — and because the two wythes' posts have slid by different
   * amounts, the two wythes' plates come out different lengths.
   *
   * ⚠ Per WYTHE and not per panel, which is why this is two numbers rather
   * than a mitre: the caller works out each wythe's own run from
   * `mitredPostsForBand` and calls this twice. Absent, both wythes get the
   * familiar `PLATE_END_CLEARANCE_IN` inset and the panel is byte-identical.
   */
  runFromXIn: number = PLATE_END_CLEARANCE_IN,
  runToXIn: number = widthIn - PLATE_END_CLEARANCE_IN,
): PanelMember[] {
  const plateLengthIn = Math.max(0, runToXIn - runFromXIn);
  const members: PanelMember[] = [];
  for (const [prefix, zIn] of [
    ["bottom", SKIN_THICKNESS_IN],
    ["top", heightIn - SKIN_THICKNESS_IN - PLATE_2X4_THICKNESS_IN],
  ] as const) {
    members.push(
      {
        memberId: `${prefix}_plate_2x4_ext`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: plateLengthIn },
        orientation: "flat",
        position: { xIn: runFromXIn, yIn: 0, zIn, rotationDeg: 0 },
        role: "plate",
        qty: 1,
        notes: "exterior-wythe edge",
      },
      {
        memberId: `${prefix}_plate_2x4_int`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: plateLengthIn },
        orientation: "flat",
        position: { xIn: runFromXIn, yIn: depthIn - PLATE_2X4_WIDTH_IN, zIn, rotationDeg: 0 },
        role: "plate",
        qty: 1,
        notes: "interior-wythe edge",
      },
    );
  }
  return members;
}

/**
 * The spacing a wall panel's studs may never exceed.
 *
 * Equal to the floor/roof panel module on purpose. A floor or roof panel
 * carries its joists on its two side edges, so a seam lands every 24in; a
 * stud under every one of those seams is what makes the load path run
 * straight down instead of through a top plate in bending.
 *
 * > *"I like the idea of 4' panels potentially getting a nailer stud of
 * > different type of braced piece, allowing them to work with the floor and
 * > roof panels and be 4'."* — Tommy, 2026-10-23
 */
export const MAX_STUD_SPACING_IN = 24;

/**
 * The centre nailers a panel needs so no stud bay is wider than
 * `MAX_STUD_SPACING_IN`.
 *
 * A 48in panel gets one pair at mid-width; a 24in panel gets none. They are
 * built exactly like corner studs — one on each wythe, full stud span
 * between the skins — because that is what the floor seam above and below
 * needs to land on.
 */
/**
 * Where a panel's centre nailer studs sit across its width, as [start, end]
 * pairs. Exported so anything laying a member across the panel can break
 * around them instead of running through them.
 */
export function centreNailerStudSpansIn(widthIn: number): [number, number][] {
  const bays = Math.max(1, Math.ceil(widthIn / MAX_STUD_SPACING_IN - 1e-9));
  const spans: [number, number][] = [];
  for (let bay = 1; bay < bays; bay++) {
    const xIn = (widthIn * bay) / bays - PLATE_2X4_WIDTH_IN / 2;
    spans.push([xIn, xIn + PLATE_2X4_WIDTH_IN]);
  }
  return spans;
}


/**
 * ⚠⚠ **IS THE OPTIONAL NAILER'S SLOT ALREADY FILLED BY A CENTRE NAILER
 * STUD? On a 48in panel — the default — it is, and the app built the board
 * TWICE.**
 *
 * `buildNailer` centres the optional nailer at `widthIn / 2`.
 * `centreNailerStudSpansIn` puts a stud at `widthIn * bay / bays` for every
 * interior bay boundary. When `bays` is EVEN, the middle boundary is
 * `widthIn / 2` — the same x, to the thousandth — and both boards lie flat on
 * the exterior wythe between the same two plate faces. `overlappingMemberPairs`
 * reported it as `stud_centre_1_exterior x nailer`.
 *
 * Measured over every integer width from 12in to 144in with the toggle on:
 * **46 of them collided, and every collision was an even bay count (2, 4, 6).**
 * Odd counts (1, 3, 5) are clean, because there the middle of the panel falls
 * in a bay rather than on a boundary, and the optional nailer is a genuine
 * extra vertical.
 *
 * ### It is ONE board in the confirmed BOM, not two
 *
 * `standardPanelBom` is Panel Set 1, 48in x 120in x 15.5in, status
 * `confirmed`, and it says `studs: qty 4` — the four corner studs, no fifth —
 * and `nailer: qty 1, optional: true, lengthIn: 115.5`. Both builders cut
 * exactly 115.5in: `buildCentreNailerStuds` from `heightIn - 2 * plateFace`,
 * and `buildNailer` from the deficit its own comment derives from *"his
 * confirmed 120in reference BOM cuts this board at 115.5in"*. **Same length,
 * same position, same wythe, same two plate faces.** So this is not two boards
 * that happen to touch; it is one board built twice, and the panel's wood
 * weight carried the duplicate.
 *
 * `nailerOverlaySpacingIn`'s own note already describes the single board from
 * the other side: *"A 48in panel's own verticals sit at 23.25in on centre."*
 * Corner-stud centre 0.75in to centre-nailer centre 24in is 23.25in exactly —
 * that figure is quoted against a panel with ONE vertical in the middle.
 *
 * ⚠ **A consequence worth seeing rather than hiding, and it is Tommy's to
 * rule on:** once the duplicate is gone, "with nailer" and "bare standard" are
 * the SAME panel at 48in, because `buildCentreNailerStuds` already gives every
 * 2-bay panel a centre vertical whether the toggle is on or not. The BOM calls
 * the nailer `optional`, so a bare standard arguably should not have one at
 * all. That question is older than this fix and is not settled here — all this
 * does is stop the app answering it by building two boards in one place.
 */
export function centreNailerStudOccupiesNailerSpanIn(widthIn: number, offsetIn = 0): boolean {
  const leftXIn = widthIn / 2 - NAILER_WIDTH_IN / 2 + offsetIn;
  const rightXIn = leftXIn + NAILER_WIDTH_IN;
  return centreNailerStudSpansIn(widthIn).some(([fromIn, toIn]) => rightXIn > fromIn + 1e-9 && leftXIn < toIn - 1e-9);
}

export function buildCentreNailerStuds(widthIn: number, depthIn: number, heightIn: number): PanelMember[] {
  const bays = Math.max(1, Math.ceil(widthIn / MAX_STUD_SPACING_IN - 1e-9));
  if (bays < 2) return [];
  /* ⚠ A centre nailer is a real stud: it sits ON the bottom plate and the
     top plate sits on IT. The corner posts run the full height instead,
     because they stand outside the plates' span in x and nothing is in their
     way. A centre nailer is not — it lands mid-plate, so it stops at the
     plate faces. Measured before this: four interferences, one per plate. */
  const plateFaceIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const studSpanIn = heightIn - 2 * plateFaceIn;
  const members: PanelMember[] = [];
  /* ⚠ **A CENTRE NAILER LIES FLAT — B31, 2026-11-06.** It is a nailer, which
     its own note below has always said, and B30's rule is that a full-height
     vertical is turned 90 degrees in plan and reaches only 1.5in into the
     panel. Tommy confirmed it against his own SketchUp sketch of a ring-girted
     wall, where both centre verticals are drawn flat.

     Two things follow, and the second is what made it urgent:

     1. **A floor or roof seam landing here gets a 3.5in face to bear on**
        rather than a 1.5in one. That is the whole reason this stud exists —
        *"walls 48in with a centre nailer, so load bears straight down"* — and
        a wider face is a better landing, not a worse one.
     2. **It reaches 1.5in into the panel instead of 3.5in**, which is exactly
        the depth a RING GIRT's outer rail occupies. The ring is cut either
        side of it and tied back together by a 42in piece at 1.5-3in; that tie
        only clears if the nailer stops at 1.5in. On edge, it would not, and
        the tie would have to be notched into a bearing stud. */
  for (let bay = 1; bay < bays; bay++) {
    const centreXIn = (widthIn * bay) / bays - PLATE_2X4_WIDTH_IN / 2;
    for (const [face, yIn] of [
      ["exterior", 0],
      ["interior", depthIn - PLATE_2X4_THICKNESS_IN],
    ] as [string, number][]) {
      members.push({
        memberId: `stud_centre_${bay}_${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: studSpanIn },
        orientation: "vertical",
        position: { xIn: centreXIn, yIn, zIn: plateFaceIn, rotationDeg: 90 },
        role: "stud",
        qty: 1,
        notes:
          bay === 1 && face === "exterior"
            ? `centre nailer — keeps every stud bay at or under ${MAX_STUD_SPACING_IN}in so a floor or roof seam always lands on a stud`
            : undefined,
      });
    }
  }
  return members;
}

/** All 4 corner studs, spanning the full stud height between the 2 skins. */
export function buildCornerStuds(
  widthIn: number,
  depthIn: number,
  heightIn: number,
  /**
   * ⚠ **Where each wythe's two posts stand, when a mitre has moved them** —
   * `[exterior, interior]`, in the same order this function walks its depth
   * bands. Absent, they stand at the panel's own two ends, which is every
   * right-angled building.
   *
   * > *"Sheets and plates follow it; the sticks stay square and slide inboard
   * > until they clear."* — Tommy, 2026-11-16. Measured before that answer: a
   * post CUT to a 22½° mitre keeps **0.051in of itself at its deep face**,
   * which is a knife edge and not a part. So it slides — and the two wythes'
   * posts stop lining up, which is what a mitre means.
   *
   * ⚠ **Numbers, not a mitre, and that is deliberate.** This module is
   * imported by almost everything in the catalogue, and the module that works
   * those numbers out (`panelPlanMitre`) imports THIS one for its constants.
   * Taking a `PanelPlanMitre` here closed that loop, and the failure is
   * nasty: `tsc`, `vitest` and lint all pass while the dev server answers 500
   * with *"Cannot access 'PLATE_2X4_THICKNESS_IN' before initialization"*.
   * The caller already has the answer; it hands it over.
   */
  postsByBand?: readonly { leftXIn: number; rightXIn: number }[],
): PanelMember[] {
  const studSpanIn = heightIn - 2 * SKIN_THICKNESS_IN;
  const cornerYs = [0, depthIn - PLATE_2X4_WIDTH_IN];
  const members: PanelMember[] = [];
  let cornerIdx = 0;
  for (const [bandIndex, yIn] of cornerYs.entries()) {
    const posts = postsByBand?.[bandIndex] ?? { leftXIn: 0, rightXIn: widthIn - PLATE_2X4_THICKNESS_IN };
    for (const xIn of [posts.leftXIn, posts.rightXIn]) {
      cornerIdx++;
      members.push({
        memberId: `stud_corner_${cornerIdx}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: studSpanIn },
        orientation: "vertical",
        position: { xIn, yIn, zIn: SKIN_THICKNESS_IN, rotationDeg: 0 },
        role: "stud",
        qty: 1,
        notes: cornerIdx === 1 ? "one per corner, 4 total" : undefined,
      });
    }
  }
  return members;
}

/** Optional vertical nailer, centered along the width on the exterior wythe. */
/**
 * `offsetIn` slides the nailer along the exterior wythe from its default
 * centered position (Tommy: "nailer studs should be able to slide on the
 * wyth they are on" — square-bale panels lean on this heavily). This is a
 * numeric position control, not a literal drag gesture in the 3D/2D view
 * yet — flagged as a simplification of "slide."
 */
export function buildNailer(
  widthIn: number,
  heightIn: number,
  offsetIn = 0,
  /** Why it was slid, for the part itself — a shop reads *"held against the
   *  girt bar"* and needs no tape; it reads *"slid 1.232in"* and needs one. */
  slideReason?: string,
): PanelMember {
  const nailerLengthIn = heightIn - NAILER_LENGTH_DEFICIT_IN;
  return {
    memberId: "nailer",
    material: "dimensional_lumber",
    speciesGrade: LUMBER_SPECIES_GRADE,
    plySpec: null,
    nominalSize: "2x4",
    actualDimsIn: { thicknessIn: NAILER_THICKNESS_IN, widthIn: NAILER_WIDTH_IN, lengthIn: nailerLengthIn },
    orientation: "vertical",
    /* ⚠ **rotationDeg 90 — LAID FLAT, 2026-11-05.** The note below has said
       since the first version that the 3.5in face points outward, and the
       geometry did the opposite: `vertical` at 0deg stands a board on edge, so
       this nailer showed a 1.5in face to the plasterer and buried 3.5in of
       itself in the straw. Tommy, 2026-11-05: *"A full height vertical should
       be 90 degrees plan view rotated - and should only protrude into the
       panel it's 1.5in depth."* The note was right and the box was wrong. */
    /* ⚠ **It sits on the PLATE, not on the skin — found 2026-11-06.** It
       started at the skin's top face and ran straight through the bottom plate
       2x4 above it, which `overlappingMemberPairs` reports as
       `bottom_plate_2x4_ext x nailer`. The defect was in the POSITION, not the
       length: his confirmed 120in reference BOM cuts this board at 115.5in,
       and plate face to plate face on a 120in panel is exactly 115.5in. So the
       BOM has always described a nailer standing between the plates; this
       finally puts it there. Same reasoning `buildCentreNailerStuds` already
       carries for the same two plates. */
    position: { xIn: widthIn / 2 - NAILER_WIDTH_IN / 2 + offsetIn, yIn: 0, zIn: SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN, rotationDeg: 90 },
    role: "nailer",
    qty: 1,
    notes:
      "OPTIONAL — \"with nailer\" vs \"bare standard\". 3.5in face oriented outward as exterior surface, 1.5in into the straw." +
      (offsetIn !== 0
        ? ` Slid ${offsetIn > 0 ? "+" : ""}${parseFloat(offsetIn.toFixed(3))}in from center along the exterior wythe${slideReason ? ` — ${slideReason}` : ""}.`
        : " Centered on exterior wythe."),
  };
}

/**
 * ⚠ **How far a centre nailer has to SLIDE along its wythe to clear the two
 * end members of its girt rows — and it is **0 on every square panel this app
 * has ever built**, which is what keeps those byte-identical.
 *
 * > *"Nailer studs should be able to slide on the wyth they are on."*
 * > — Tommy, which is why `buildNailer` has an `offsetIn` at all.
 *
 * ⚠ **It exists for the 22½° MITRED corner panel.** A girt bar runs the full
 * depth of the wall, so a mitre drives it inboard by the whole pull-back —
 * 6.420in on a 15½ in wall — and on a 24in core that lands it **1.232in into
 * the centre nailer**, measured. Two solids cannot share a volume.
 *
 * ⚠ **The nailer is the piece that yields, not the girt**, and that ordering is
 * the whole decision. A girt bar carries the row's blocking or web and is fixed
 * by the cut: the only x at which a full-depth board clears a 22½° face is the
 * one its deepest face allows. A nailer is a nailing surface whose job is a
 * 1.5in face to the plasterer and a stud bay no wider than
 * `MAX_STUD_SPACING_IN`; a few inches along the wythe costs it nothing. On the
 * mitred corner panel the two bays either side come out **8½ in and 7½ in**,
 * against the 24in the rule names.
 *
 * ⚠ **It BUTTS against the bar — a minimal slide, not a re-centring, and no
 * measurement.** Three reasons, and the first is the one that matters:
 *
 * - **A butt joint is how this gets built.** *Hold the nailer against the girt
 *   bar and nail it* needs no tape, and it is the instruction the part carries.
 *   Snapping to the nearest 1/16in instead was tried and measured: it clears by
 *   **0.018in**, which is a number a shop would read as touching anyway, with a
 *   measurement to get wrong on top.
 * - **A panel that already clears does not move at all**, so nothing this app
 *   builds today changes — the square corner panel is byte-identical.
 * - **It balances the bays better than centring in the clear span would.**
 *   Butted: **8½ in and 7½ in** either side. Centred in what the bars leave:
 *   10½ in and 5½ in. Neither is near the 24in limit, but the nailer is a
 *   nailing line and an even one is worth more than an arbitrary one.
 *
 * ⚠ **The end member is a different width per style, and `ring` is why.** A
 * blocking/web row ends in a girt BAR, 3½ in across x. A ring ends in a 1½ in
 * short piece — its RAILS do span the nailer, and they are not asked about
 * here, because Tommy already answered that case: a rail is cut around
 * anything perfectly vertical and a tie closes it behind
 * (`cutRingGirtsAroundVerticals`). Only the members that are NOT cut around
 * the nailer can push it.
 *
 * ⚠ **Returns `null` when the bay between those end members cannot hold a
 * nailer at all — and the caller's answer to that is to drop the girt ROW, not
 * the nailer.** It is reachable: two bars fit in a 10in window and the nailer
 * needs 13½ in, so a window between those two numbers satisfies the row and
 * starves the nailer. In that band the clear span between the bars is 0 to
 * 3½ in, so the row is bracing nothing — see `buildColumnStyleMembers`, which
 * also explains why a silently missing nailer is the one outcome not allowed.
 */
export function nailerSlideClearOfGirtRowIn(
  style: GirtStyle,
  widthIn: number,
  spanFromXIn: number,
  spanToXIn: number,
): number | null {
  const endFootprintIn = style === "ring" ? PLATE_2X4_THICKNESS_IN : PLATE_2X4_WIDTH_IN;
  const clearFromIn = spanFromXIn + PLATE_2X4_THICKNESS_IN + endFootprintIn;
  const clearToIn = spanToXIn - PLATE_2X4_THICKNESS_IN - endFootprintIn;
  if (clearToIn - clearFromIn < NAILER_WIDTH_IN - 1e-9) return null;

  const homeFromIn = widthIn / 2 - NAILER_WIDTH_IN / 2;
  if (homeFromIn > clearFromIn - 1e-9 && homeFromIn + NAILER_WIDTH_IN < clearToIn + 1e-9) return 0;

  /* Exactly flush with the face it is held against — both sides of this
     subtraction come from the same girt window, so the audit's own
     touching-is-not-overlapping test is met by derivation and not by a
     tolerance that could be tuned away. */
  return homeFromIn < clearFromIn ? clearFromIn - homeFromIn : clearToIn - NAILER_WIDTH_IN - homeFromIn;
}

/**
 * Minimum brace angle (Tommy: "the math with the triangle parts of the
 * headers cannot go outside the range of 30-45 degrees") — used by
 * `computeTrussWebPeakCount` to decide how many repeating peaks a truss
 * web needs so no single web segment ends up too shallow. There's no
 * matching MAX constant because the upper bound only ever gets tighter as
 * peak count grows (more, narrower segments only get steeper), so nothing
 * needs to clamp against exceeding 45deg from this side — see that
 * function's own doc comment.
 */
export const TRUSS_WEB_MIN_ANGLE_DEG = 30;

/**
 * How many repeating peaks a "W-truss" web (see `buildTrussWebBraces`)
 * needs so every individual web segment's rise angle is at least
 * `TRUSS_WEB_MIN_ANGLE_DEG` — Tommy: "door headers just have one upside
 * down V" (1 peak) but a wider "long header" or a gable's full width
 * needs more, narrower peaks to stay in a sane bracing angle instead of
 * one shallow, wide one. `riseIn` is the (possibly conservative/shortest)
 * vertical rise available to a peak; `widthIn` is the full span being
 * webbed. Returns at least 1 whenever a web can be built at all (an isolated
 * call site — e.g. a door header — can force exactly 1 regardless of this),
 * and **0 when it cannot** — see the guard below.
 *
 * ⚠ **`riseIn` DIVIDES, so a rise of zero returned `Infinity` PEAKS and hung
 * the browser tab.** Found 2026-11-14 by sweeping panel heights instead of
 * sampling one.
 *
 * Every caller derives `riseIn` by subtracting the two chords and the two
 * skins from the assembly's height, so each has a height at which the rise is
 * exactly 0:
 *
 * | builder | rise | singular at |
 * |---|---|---|
 * | `headerWebRiseIn` (door/window) | `h − 2(1.5) − 2(0.75)` | **h = 4.5in** |
 * | `bigHeaderBeamWebRiseIn` | `h − 2(1.5) − 2(0.75)` | **h = 4.5in** |
 * | `bigHeaderWebRiseIn` (rotated chords) | `h − 2(3.5) − 2(0.75)` | **h = 8.5in** |
 *
 * At the singular height `ceil(w·tan30 / 0)` is `Infinity`, `Math.max(1, …)`
 * passed it straight through, and `buildHeaderTrussWebBraces` looped on it
 * until the heap died — about 20 seconds to a hard OOM, no error the app
 * could catch.
 *
 * ⚠ **It is reachable, and not through a field anyone types.** A Big Header's
 * height is clamped to `bigHeaderHeightInRange` (24–48in), but a door or
 * window header's is DERIVED:
 * `computeHeaderHeightIn = Math.max(0, wallHeightIn − roTopZIn)`, clamped at
 * the top end only. A 55 1/2in window on a 36in sill in a 96in wall leaves
 * exactly 4.5in of header. Below the singular height the rise goes NEGATIVE
 * and the old `Math.max(1, n)` accepted that too — one peak built upside
 * down, which is where a 4in header's 20 reported overlaps came from.
 *
 * The guard is HERE, in the one helper all three builders route through,
 * rather than at the call sites — the gable-window crash (2026-10-31) was
 * fixed at its call site and the builder's own fix therefore never covered
 * the path that actually crashed.
 *
 * **The threshold is the brace board itself, not a chosen number.** A web
 * member is `PLATE_2X4_THICKNESS_IN` thick, so a gap thinner than that
 * cannot contain a diagonal in any orientation: there is no web, and the
 * honest answer is no members rather than a dense fan of slivers. That also
 * removes the near-zero blow-up without a magic cap — at a 1/2in rise the
 * old formula wanted 24 peaks in a 40in header.
 *
 * No real header loses a web to this: it bites only below h = 6in for a
 * door/window header and h = 10in for a Big Header, and the Big Header's own
 * range starts at 24in.
 *
 * ⚠ **This guard is NOT the whole answer, and on its own it left a worse
 * problem than the hang.** For about 4in above the threshold the web it still
 * admits cannot be built — the braces lap each other and the end studs. See
 * `trussWebFitsIn` and `planHeaderWeb`, which is what every header-like
 * builder actually calls; this function answers "how many peaks would hold
 * 30deg", which turns out to be a different question from "does a web fit".
 *
 * ⚠ A header that ends up with no web is reported in two places now
 * (2026-11-14, *"4a sounds good"*): on its own fabrication sheet via
 * `angleNote`, and building-wide by `headerWithoutWebReviewEntries` in
 * `page.tsx` — which exists because an ABSENCE has no overlapping pairs and
 * so is invisible to the Review Log's overlap entry.
 */
export function computeTrussWebPeakCount(widthIn: number, riseIn: number): number {
  /* Written as `!(… >= …)` so NaN is refused too, rather than falling
     through to `ceil(NaN)` and a count nothing can loop over. */
  if (!(riseIn >= PLATE_2X4_THICKNESS_IN)) return 0;
  const minAngleRad = (TRUSS_WEB_MIN_ANGLE_DEG * Math.PI) / 180;
  const n = Math.ceil((widthIn * Math.tan(minAngleRad)) / (2 * riseIn));
  return Math.max(1, n);
}

/** The rise angle (degrees, from horizontal) one truss-web peak makes,
 * given how many peaks share `widthIn` and how much vertical `riseIn` each
 * has — the inverse of what `computeTrussWebPeakCount` solves for, used to
 * report/flag the actual resulting angle (e.g. a door header's forced
 * single peak might land outside the 30-45deg range for an unusually
 * wide/short opening; this is how a caller would notice and flag it). */
export function computeTrussWebAngleDeg(widthIn: number, riseIn: number, peakCount: number): number {
  const halfSegmentIn = widthIn / (2 * peakCount);
  return (Math.atan2(riseIn, halfSegmentIn) * 180) / Math.PI;
}

/**
 * ⚠ **Whether the web `computeTrussWebPeakCount` just asked for can actually
 * be BUILT — a different question from whether it holds 30deg, and the one
 * nothing was asking.**
 *
 * Found 2026-11-14 by the height sweep: for about 4in above the point where
 * `computeTrussWebPeakCount`'s guard first admits a web, the braces collide
 * with each other, with the end studs, and (on a Big Header) with its own
 * jack studs. The guard stopped the hang; it did not stop a web too dense to
 * build. Tommy's call on it, 2026-11-14, was **solid blocking instead** —
 * *"3a sounds good"* — because a truss needs depth to be a truss and a short
 * header is a solid beam in the shop.
 *
 * The arithmetic, and it is all forced rather than chosen:
 *
 * - A web board is `boardWidthIn` wide measured PERPENDICULAR to its own
 *   length, and both its ends are LEVEL cuts (see
 *   `buildHeaderTrussWebBraces` — *"there are no plum[b] cuts on headers"*).
 *   A level cut turns that perpendicular width into a HORIZONTAL footprint of
 *   `boardWidthIn / sin α`, which at 30deg is exactly twice the board's width.
 * - Each half-bay has `widthIn / (2 · peakCount)` of horizontal run.
 * - The two OUTERMOST half-bays lose `endInsetIn` of that run to whatever
 *   closes the panel's end, so they are the ones that fail first — which is
 *   why the sweep's first collision is always `end_stud x brace`.
 *
 * So the web fits iff `halfRun − endInset ≥ boardWidth / sin α`, with
 * `sin α = rise / hypot(rise, halfRun)`. No solution exists at all below
 * `rise = boardWidth`, since the footprint is infinite at a plumb web.
 *
 * ⚠ **It is NOT a height threshold, and writing one down would have been
 * wrong.** Measured door/window heights where the web first fits: 11.5in at
 * 24in wide, 9.75in at 32in, 10.5in at 40in, 9.75in at 48in and 72in, 9.5in
 * at 120in and up. The band is not monotonic in width, because `peakCount` is
 * an integer and each step of it moves the available run discontinuously.
 * `headerMembers.test.ts` pins that list.
 */
export function trussWebFitsIn(
  widthIn: number,
  riseIn: number,
  peakCount: number,
  endInsetIn: number,
  boardWidthIn: number = PLATE_2X4_WIDTH_IN,
): boolean {
  if (!(peakCount >= 1) || !(riseIn > boardWidthIn) || !(widthIn > 0)) return false;
  const halfRunIn = widthIn / (2 * peakCount);
  const sinAlpha = riseIn / Math.hypot(riseIn, halfRunIn);
  return halfRunIn - endInsetIn >= boardWidthIn / sinAlpha;
}

/**
 * What goes between a header's two chords: a W-truss web, or solid blocking
 * because no web fits. **The single place that decides it**, so the members,
 * the fabrication note and the Review Log entry can never describe three
 * different headers — the same reason `headerPeakCount` exists.
 *
 * Two distinct reasons end up at the same answer, and they are kept apart
 * because the drawing should say which one happened:
 *
 * - `no_rise` — the gap between the chords is thinner than a brace board, so
 *   no diagonal fits in any orientation. This is `computeTrussWebPeakCount`'s
 *   own guard, and below it the rise goes negative.
 * - `too_dense` — a diagonal fits, but not at `TRUSS_WEB_MIN_ANGLE_DEG` with
 *   its own level-cut footprint inside one half-bay. See `trussWebFitsIn`.
 */
export type HeaderWebPlan =
  | { kind: "web"; peakCount: number }
  | { kind: "blocking"; peakCount: 0; reason: "no_rise" | "too_dense" };

export function planHeaderWeb(widthIn: number, riseIn: number, endInsetIn: number): HeaderWebPlan {
  const peakCount = computeTrussWebPeakCount(widthIn, riseIn);
  if (peakCount < 1) return { kind: "blocking", peakCount: 0, reason: "no_rise" };
  if (!trussWebFitsIn(widthIn, riseIn, peakCount, endInsetIn)) {
    return { kind: "blocking", peakCount: 0, reason: "too_dense" };
  }
  return { kind: "web", peakCount };
}

/**
 * ⚠ **His own number, not a new one.** The 24in module the floor and roof
 * panels are already built on — *"so that load bears straight down"* — and
 * the same 24in the vertical-nailer overlay (B21) guarantees across a wall. A
 * header's blocking inherits it rather than inventing a spacing.
 */
export const HEADER_BLOCKING_MAX_SPACING_IN = 24;

/**
 * ⚠ **The thinnest a Door/Window Header can be and still be made of its own
 * parts**: two flat 2x4 chords and the two plywood caps over them. Below it
 * the two chords are drawn through each other — the assembly is thinner than
 * the boards it is built from, which the height sweep found on 2026-11-14 at
 * exactly 4in.
 *
 * Tommy's call was to FLOOR the derived height here rather than refuse the
 * opening (*"let's go with option a"*): a header's height is derived from the
 * wall and the opening, and throwing on a derived value inside a render is
 * how the gable-window crash took the viewport down on 2026-10-31. The
 * opening gives way instead — see `computeHeaderHeightIn` and
 * `computeOpeningGeometry`.
 *
 * ⚠ **A Big Header's own minimum is larger** (8.5in — its chords are rotated
 * to show a 3.5in face) and needs no floor: its height is clamped to
 * `bigHeaderHeightInRange`, which starts at 24in.
 */
export const HEADER_MIN_HEIGHT_IN = 2 * PLATE_2X4_THICKNESS_IN + 2 * SKIN_THICKNESS_IN;

/**
 * Solid blocking between a header's chords, for the heights where no
 * buildable web exists — Tommy, 2026-11-14, choosing it over relaxing the
 * 30deg floor or refusing the header outright.
 *
 * Each block is the SAME member an end stud is (`buildHeaderEndStuds`): a 2x4
 * standing between the two chords, its 3.5in face into the panel's depth so
 * it bears on the chord's full width, one per wythe. That is deliberate — a
 * block and an end stud do the same job at different X, and giving them
 * different cross-sections would put two stocks on the cut list for one part.
 *
 * ⚠ **The count can be 0, and that is a real answer rather than a failure.**
 * Blocks go in the clear span BETWEEN the two end studs, spaced so no gap
 * exceeds `HEADER_BLOCKING_MAX_SPACING_IN`; a header narrow enough that its
 * clear span already meets that needs none, and is then chords and end studs
 * alone — a solid built-up beam over a short span, which is what it is.
 */
export function buildHeaderSolidBlocking(
  widthIn: number,
  depthIn: number,
  bottomZIn: number,
  topZIn: number,
  endInsetIn: number,
): PanelMember[] {
  const lengthIn = topZIn - bottomZIn;
  const clearLeftXIn = endInsetIn + PLATE_2X4_THICKNESS_IN;
  const clearRightXIn = widthIn - endInsetIn - PLATE_2X4_THICKNESS_IN;
  const clearSpanIn = clearRightXIn - clearLeftXIn;
  if (!(lengthIn > 0) || !(clearSpanIn > 0)) return [];
  const count = Math.max(0, Math.ceil(clearSpanIn / HEADER_BLOCKING_MAX_SPACING_IN) - 1);
  const members: PanelMember[] = [];
  for (let i = 0; i < count; i++) {
    const centreXIn = clearLeftXIn + (clearSpanIn * (i + 1)) / (count + 1);
    for (const [wythe, yIn] of [
      ["ext", 0],
      ["int", depthIn - PLATE_2X4_WIDTH_IN],
    ] as const) {
      members.push({
        memberId: `web_block_${i + 1}_${wythe}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
        orientation: "vertical",
        position: { xIn: centreXIn - PLATE_2X4_THICKNESS_IN / 2, yIn, zIn: bottomZIn, rotationDeg: 0 },
        role: "blocking",
        qty: 1,
        notes:
          `block ${i + 1} of ${count}, ${wythe} wythe — square cut both ends, standing between the two chords ` +
          `exactly as an end stud does. This header is too shallow for a buildable truss web, so it is a solid ` +
          `beam: blocks at ${HEADER_BLOCKING_MAX_SPACING_IN}in on centre or less instead of diagonals.`,
      });
    }
  }
  return members;
}

/**
 * The real end-cut bevel angle (degrees off a plain square crosscut) a
 * fabricator needs to cut a diagonal brace's end so it sits FLUSH — full
 * face contact, not just touching at one edge — against the flat,
 * horizontal surface it lands on (a chord, plate, or girt bar's own
 * top/bottom face) — Tommy: "lets come up with a way to really hone in on
 * the math involved with cutting the angles of braced panels."
 *
 * The derivation: every brace in this app tilts ONLY within the wall's own
 * elevation plane (X = along-wall, Z = height) — its depth-wise (Y)
 * dimension never rotates (see the "diagonal"+rotationDeg=90 case in
 * `memberBoxSizeIn`, which keeps the board's thin 1.5in face square to Y).
 * That means a single bevel (one miter-saw blade-tilt setting, around an
 * axis parallel to the board's own depth) is enough to produce a flat end
 * face flush against a horizontal surface — no compound/2-axis miter
 * needed, unlike e.g. a hip-roof rafter's cut.
 *
 * `tiltDeg` (`makeBrace`/`makeWebBrace`'s own `atan2(-(x1-centerX),
 * z1-centerZ)`) is a real rotation angle for drawing the box — perfectly
 * fine for that, since a box rotated 180deg from "true" occupies the exact
 * same visual space — but it's NOT normalized to a small "deviation from
 * plumb": swapping which endpoint a caller labels (x1,z1) vs (x2,z2) shifts
 * the raw value by a full 180deg, and it can come out anywhere in
 * (-180,180]. The real, physical tilt-off-plumb only ever needs a value in
 * [0,90] (a board can't lean past horizontal), so this first folds the raw
 * angle into (-90,90] — treating 180deg swings as the same physical board
 * — before taking the magnitude: a perfectly vertical board (folded value
 * 0) already meets a level surface at square (0deg off); a perfectly flat
 * one (folded value +-90) would need the cut plane running parallel to its
 * own length (90deg off square, the other limit). The board's own
 * centerline length (endpoint-to-endpoint, already how every brace's
 * `actualDimsIn.lengthIn` is computed) doesn't change — a bevel cut only
 * re-angles the end face around that same centerline endpoint, it doesn't
 * add or remove length.
 */
export function computeBraceEndCutAngleDeg(tiltDeg: number): number {
  const foldedDeg = (((tiltDeg + 90) % 180) + 180) % 180 - 90;
  return Math.abs(foldedDeg);
}

/**
 * The 4 absolute panel-space corners of a diagonal brace's true beveled
 * shape (Tommy: "trapezoid cuts... derived from the angle that the
 * trapezoid has been rotated"). A brace has 2 different end cuts, not one
 * angle at both ends: a LEVEL (horizontal) cut at the plate end, flush
 * against the plate's/girt's own flat face (`levelZIn`) — the existing
 * `computeBraceEndCutAngleDeg` angle — and a PLUMB (vertical) cut at the
 * stud end, flush against the stud's own face (`plumbXIn`) — the
 * complementary `90 - computeBraceEndCutAngleDeg(...)` angle. These 2 cuts
 * are never parallel to each other (except at exactly 45deg), so the
 * brace is a genuine trapezoid, not a parallelogram: one pair of parallel
 * sides (the 2 long edges, both parallel to the centerline `A->B`) and
 * one non-parallel pair (the 2 end cuts).
 *
 * Computed by intersecting the board's own 2 long edges — each offset
 * +-boardWidthIn/2 from the centerline along the width direction
 * perpendicular to it — against the 2 known target planes directly, more
 * robust than an abstract shear-angle formula (and verified to exactly
 * reproduce what `PanelMembersGroup.tsx`'s own `tiltDeg` rotation draws
 * for the untrimmed reference case).
 *
 * Self-normalizes winding (via the shoelace signed area) so every caller
 * — chevron and both hatch styles, which mirror which end is plumb vs.
 * level — always gets the same rotational sense `memberLocalCornersIn`'s
 * plain-box corners already use, keeping `BOX_FACES`' fixed face-index
 * topology valid for either shape. Because that normalization can swap
 * which array positions hold the long vs. short edges, `braceLongestEdgeIn`
 * below never assumes a fixed index pairing — see its own doc comment.
 */
export function computeBraceTrapezoidCornersIn(
  xA: number,
  zA: number,
  xB: number,
  zB: number,
  boardWidthIn: number,
  plumbXIn: number,
  levelZIn: number,
  /** When given, rigidly shifts the level end's own 2 corners (together,
   * never distorting the board's true width) so that whichever one sits
   * farther from the plumb end — the "long point" (Tommy: "i want the 2x4
   * trapezoid to end on the top plate with the long point ending where the
   * vertical stud and the plate 2x4 runner intersect") — lands exactly on
   * this X. A hard target, not a clamp that only engages when the raw
   * (unconstrained) computation would overshoot past it — it applies every
   * time it's given, even pulling the long point IN to reach the target if
   * the raw computation would otherwise have fallen short. A caller must
   * NOT instead clamp an overshooting corner's own `xIn` after the fact
   * (`buildDiagonalBraces`'s own prior approach) — that only moves the ONE
   * overshooting corner, shrinking the board's apparent cut width instead
   * of preserving it; shifting BOTH corners together (this parameter)
   * keeps the true `boardWidthIn` projection intact, exactly the fix
   * already proven for `computeHeaderBraceTrapezoidCornersIn`'s own
   * `boundaryXIn` (see `HeaderBraceLevelTarget`'s doc comment) — same
   * concept, adapted to this function's single implicit level end instead
   * of a per-end target list. */
  boundaryXIn?: number,
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] {
  const dx = xB - xA;
  const dz = zB - zA;
  const lengthIn = Math.hypot(dx, dz);
  const ux = dx / lengthIn;
  const uz = dz / lengthIn;
  const wx = uz;
  const wz = -ux;
  const halfWidthIn = boardWidthIn / 2;

  function edgeCorners(sign: 1 | -1): [PanelSpacePoint2D, PanelSpacePoint2D] {
    const px = xA + sign * halfWidthIn * wx;
    const pz = zA + sign * halfWidthIn * wz;
    const tPlumb = (plumbXIn - px) / ux;
    const tLevel = (levelZIn - pz) / uz;
    return [
      { xIn: plumbXIn, zIn: pz + tPlumb * uz },
      { xIn: px + tLevel * ux, zIn: levelZIn },
    ];
  }

  const [plumbPlus, levelPlus] = edgeCorners(1);
  const [plumbMinus, levelMinus] = edgeCorners(-1);

  let finalLevelPlus = levelPlus;
  let finalLevelMinus = levelMinus;
  if (boundaryXIn !== undefined) {
    const outerIsPlus = Math.abs(levelPlus.xIn - xA) > Math.abs(levelMinus.xIn - xA);
    const shiftIn = boundaryXIn - (outerIsPlus ? levelPlus.xIn : levelMinus.xIn);
    finalLevelPlus = { ...levelPlus, xIn: levelPlus.xIn + shiftIn };
    finalLevelMinus = { ...levelMinus, xIn: levelMinus.xIn + shiftIn };
  }

  const corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] = [
    plumbPlus,
    finalLevelPlus,
    finalLevelMinus,
    plumbMinus,
  ];

  return normalizeQuadWindingIn(corners);
}

/** This end meets ANOTHER brace at a shared peak/foot point, rather than a
 * stationary plate/stud/chord face — Tommy: "insides of their long points
 * meet." `otherDirXIn`/`otherDirZIn` is the OTHER brace's own centerline
 * direction, pointing AWAY from this shared point into that other board's
 * own body (need not be normalized). */
export interface HeaderBraceMiterTarget {
  kind: "miter";
  otherDirXIn: number;
  otherDirZIn: number;
}

/** This end meets a stationary chord face (`levelZIn`) head-on, with NO
 * plumb constraint — Tommy, correcting an earlier spec: "notice that there
 * are no plum[b] cuts on headers — unlike full height braced panels — the
 * trapezoid has parallel cuts that meet the top and bottom chords... headers
 * for window openings and doors are made sideways in the shop." A header has
 * no internal vertical member for a brace to plumb-cut against (a braced
 * panel's corner/jack studs sit OUTSIDE a header's own truss, not inside
 * it) — every end, including the 2 outermost feet touching the bottom
 * chord, is a plain level cut, the same as an ordinary roof/floor truss's
 * web-to-chord joint. */
export interface HeaderBraceLevelTarget {
  kind: "level";
  levelZIn: number;
  /** Set only on the header's own 2 genuinely outermost feet (the first
   * rise brace's left foot at X=0, the last fall brace's right foot at
   * X=widthIn) — the true panel-edge X this end's OUTER edge (not its
   * centerline) must land flush against. A board has real width, so
   * offsetting a centerline point that sits exactly ON the boundary by
   * +-halfWidth always pushes one edge past it; `levelCorner` uses this to
   * shift the centerline reference inward by exactly enough that the outer
   * edge — not the centerline — ends up flush with `boundaryXIn`, keeping
   * the board's true, undistorted, constant cross-section width instead of
   * the previous "clamp whichever corner overshot" approach, which cut the
   * outer cap's apparent width in half instead of shifting the whole board. */
  boundaryXIn?: number;
}

export type HeaderBraceEndTarget = HeaderBraceMiterTarget | HeaderBraceLevelTarget;

/**
 * The 4 absolute panel-space corners of a header truss-web brace's true
 * beveled trapezoid shape, where EACH of its 2 ends can independently be
 * either a MITER (this brace meets another brace at a shared peak/foot) or
 * a LEVEL cut (this brace meets the header's own top/bottom chord directly,
 * no plumb component) — see `HeaderBraceMiterTarget`/`HeaderBraceLevelTarget`.
 *
 * Generalizes `computeBraceTrapezoidCornersIn`'s "2 well-separated
 * stationary targets" case (kept completely untouched — this is a new,
 * separate function, not a modification of it) to a header's own 2
 * different joint types, which that function can't produce correctly:
 *
 * - A brace-to-brace MITER is standard picture-frame-corner geometry — for
 *   2 board centerlines converging at a shared point, both directions
 *   pointing away from it, the cut plane bisects the angle between them
 *   (`normalize(dirA + dirB)`, cut line = its own perpendicular). This
 *   isn't generally axis-aligned, so it needs real line-line intersection,
 *   not `computeBraceTrapezoidCornersIn`'s axis-aligned parametric
 *   shortcut.
 * - A LEVEL end just intersects the board's 2 long edges with the single
 *   `levelZIn` plane — simpler than `computeBraceTrapezoidCornersIn`'s own
 *   2-target case (which needs a plumb target too), so it's handled
 *   directly here rather than by delegating to that function.
 */
export function computeHeaderBraceTrapezoidCornersIn(
  xA: number,
  zA: number,
  xB: number,
  zB: number,
  boardWidthIn: number,
  endA: HeaderBraceEndTarget,
  endB: HeaderBraceEndTarget,
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] {
  const halfWidthIn = boardWidthIn / 2;

  /**
   * ⚠ **THE CENTRELINE IS A FIXED POINT, AND READING IT OFF THE UNSHIFTED
   * LINE DREW BOARDS THAT ARE NOT 2x4s** (found 2026-11-28).
   *
   * A level end carrying `boundaryXIn` shifts its own centreline reference
   * inward by `halfWidth / |uz|`. That shift **moves the end**, so it changes
   * the board's direction, which changes `uz`, which changes the shift. This
   * used to compute the shift once from the direction of the line BEFORE any
   * shifting — so the emitted level end edge was sized for a board running at
   * an angle the board does not actually run at, and the two long edges came
   * out further apart than the stock they are cut from.
   *
   * Measured on the real assemblies, perpendicular width against 3½in stock:
   *
   * | assembly | was | now |
   * |---|---|---|
   * | 24in window header web | 3.6285 | 3.5000 |
   * | 48in window header web | 3.7563 | 3.5000 |
   * | 36in door header web | 3.6990 | 3.5000 |
   * | **Big Header Beam web** | **4.1890** | 3.5000 |
   *
   * The Big Header Beam was **0.689in over a 3.5in board — 20%**. The app's
   * own shop-sheet jig CHECK had been reporting all of it correctly and was
   * being read as a false positive, because wall braces (which shift only one
   * end, and were the member this warning was first calibrated against) come
   * out at exactly 3.5000 and always did.
   *
   * ⚠ **Both specs hold at once, and they never conflicted.** The outer
   * corner still lands EXACTLY on `boundaryXIn` — that is Tommy's *"long
   * point ending where the vertical stud and the plate 2x4 runner
   * intersect"* — and the board now also keeps its true undistorted width,
   * which is what `HeaderBraceLevelTarget`'s own doc comment already claimed
   * it did. Only the direction the shift was measured against was stale.
   *
   * ⚠ **The map is a strong contraction**, so this converges rather than
   * oscillating: ds/ds = boardWidth·dx / (dz·len), about 0.05 for a real
   * header web. It is iterated to a tolerance, not a fixed count — see
   * AGENTS.md on the roof zigzag, where iterating a fixed number of times
   * left a residual that read as a collision.
   */
  const dirSignFor = (target: HeaderBraceLevelTarget, otherEndXIn: number): number =>
    Math.sign(otherEndXIn - (target.boundaryXIn ?? 0)) || 1;
  /* ⚠ `dirSign` is taken from the ORIGINAL other end deliberately and is NOT
     iterated. It only answers "which way is inward", a question the shift
     cannot change without the brace having inverted; letting it move with the
     iteration would be a second degree of freedom that could flip-flop. */
  const dirSignA = endA.kind === "level" ? dirSignFor(endA, xB) : 1;
  const dirSignB = endB.kind === "level" ? dirSignFor(endB, xA) : 1;

  let effXA = xA;
  let effXB = xB;
  let ux = 0;
  let uz = 0;
  for (let iter = 0; iter < 64; iter++) {
    const lengthIn = Math.hypot(effXB - effXA, zB - zA);
    if (!(lengthIn > 0)) break;
    ux = (effXB - effXA) / lengthIn;
    uz = (zB - zA) / lengthIn;
    /* A level end with no boundary, and a miter end, keep their own centre
       point — nothing shifts, so for those callers this loop settles on the
       first pass and the geometry is bit-for-bit what it always was. */
    const halfSpanIn = uz === 0 ? 0 : Math.abs(halfWidthIn / uz);
    const nextXA =
      endA.kind === "level" && endA.boundaryXIn !== undefined
        ? endA.boundaryXIn + dirSignA * halfSpanIn
        : xA;
    const nextXB =
      endB.kind === "level" && endB.boundaryXIn !== undefined
        ? endB.boundaryXIn + dirSignB * halfSpanIn
        : xB;
    const moved = Math.abs(nextXA - effXA) + Math.abs(nextXB - effXB);
    effXA = nextXA;
    effXB = nextXB;
    if (moved < 1e-12) break;
  }
  const lengthIn = Math.hypot(effXB - effXA, zB - zA);
  if (lengthIn > 0) {
    ux = (effXB - effXA) / lengthIn;
    uz = (zB - zA) / lengthIn;
  }
  const wx = uz;
  const wz = -ux;

  function levelCorner(
    sign: 1 | -1,
    end: "A" | "B",
    nearXIn: number,
    nearZIn: number,
    target: HeaderBraceLevelTarget,
  ): PanelSpacePoint2D {
    /* The converged centre for this end — see the fixed-point note above.
       ⚠ Keyed on which END this is, never on `nearXIn === xA`: a plumb brace
       has xA === xB and both ends would have resolved to end A's centre. */
    const effectiveNearXIn =
      target.boundaryXIn === undefined ? nearXIn : end === "A" ? effXA : effXB;
    const px = effectiveNearXIn + sign * halfWidthIn * wx;
    const pz = nearZIn + sign * halfWidthIn * wz;
    const tLevel = (target.levelZIn - pz) / uz;
    return { xIn: px + tLevel * ux, zIn: target.levelZIn };
  }

  function miterCorner(
    sign: 1 | -1,
    nearXIn: number,
    nearZIn: number,
    ownDirXIn: number,
    ownDirZIn: number,
    target: HeaderBraceMiterTarget,
  ): PanelSpacePoint2D {
    const ex = nearXIn + sign * halfWidthIn * wx;
    const ez = nearZIn + sign * halfWidthIn * wz;
    const ownLenIn = Math.hypot(ownDirXIn, ownDirZIn);
    const oax = ownDirXIn / ownLenIn;
    const oaz = ownDirZIn / ownLenIn;
    const otherLenIn = Math.hypot(target.otherDirXIn, target.otherDirZIn);
    const obx = target.otherDirXIn / otherLenIn;
    const obz = target.otherDirZIn / otherLenIn;
    let bx = oax + obx;
    let bz = oaz + obz;
    const bLenIn = Math.hypot(bx, bz);
    if (bLenIn < 1e-9) {
      // The 2 braces run exactly opposite (a straight 180deg run) — any
      // perpendicular works as the bisector's own perpendicular.
      bx = -oaz;
      bz = oax;
    } else {
      bx /= bLenIn;
      bz /= bLenIn;
    }
    const cx = -bz; // cut line direction = perp(bisector), through the shared point
    const cz = bx;
    const denom = ux * cz - uz * cx;
    const t = ((nearXIn - ex) * cz - (nearZIn - ez) * cx) / denom;
    return { xIn: ex + t * ux, zIn: ez + t * uz };
  }

  function endCorner(sign: 1 | -1, end: "A" | "B"): PanelSpacePoint2D {
    const target = end === "A" ? endA : endB;
    const nearXIn = end === "A" ? xA : xB;
    const nearZIn = end === "A" ? zA : zB;
    const ownDirXIn = end === "A" ? ux : -ux;
    const ownDirZIn = end === "A" ? uz : -uz;
    return target.kind === "level"
      ? levelCorner(sign, end, nearXIn, nearZIn, target)
      : miterCorner(sign, nearXIn, nearZIn, ownDirXIn, ownDirZIn, target);
  }

  const corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] = [
    endCorner(1, "A"),
    endCorner(1, "B"),
    endCorner(-1, "B"),
    endCorner(-1, "A"),
  ];

  return normalizeQuadWindingIn(corners);
}

/**
 * One winding for every four-cornered cut this file produces, in the panel's
 * width/height plane.
 *
 * ⚠ Not a tidy-up: `memberLocalCornersIn` pairs corner `i` with corner
 * `i + 4` to build a prism's side faces, and `BOX_FACES` names those quads in
 * a fixed order. A quad handed over wound the other way still describes the
 * same board to the overlap audit — `polygonsOverlap` does not care — but it
 * hands the renderer and the .obj exporter their side faces inside out. Every
 * producer here therefore normalises before returning, and this is the one
 * copy of that rule rather than the four it was written as.
 */
export function normalizeQuadWindingIn(
  corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D],
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] {
  let signedArea2x = 0;
  for (let i = 0; i < 4; i++) {
    const c = corners[i]!;
    const next = corners[(i + 1) % 4]!;
    signedArea2x += c.xIn * next.zIn - next.xIn * c.zIn;
  }
  return signedArea2x < 0 ? [corners[0]!, corners[3]!, corners[2]!, corners[1]!] : corners;
}

/**
 * The longer of a trapezoid brace's 2 long (centerline-parallel) edges —
 * Tommy: "board feet numbers... calculated with these trapezoid pieces
 * from longest point to longest point" — written into `actualDimsIn.
 * lengthIn` in place of the plain centerline length, since
 * `computeBoardFeetByNominalSize` reads that field verbatim with no other
 * override mechanism.
 *
 * Never assumes which array positions hold the long vs. short edges —
 * `computeBraceTrapezoidCornersIn`'s winding self-normalization can swap
 * them. Instead this compares both possible opposite-edge pairings and
 * picks whichever pair has the greater total length: since a board's own
 * width (a few inches) is always tiny next to its real length (feet), the
 * true long pair's total is always far greater than the short pair's,
 * regardless of winding.
 */
export function braceLongestEdgeIn(corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D]): number {
  function dist(a: PanelSpacePoint2D, b: PanelSpacePoint2D): number {
    return Math.hypot(b.xIn - a.xIn, b.zIn - a.zIn);
  }
  const e01 = dist(corners[0], corners[1]);
  const e12 = dist(corners[1], corners[2]);
  const e23 = dist(corners[2], corners[3]);
  const e30 = dist(corners[3], corners[0]);
  return e01 + e23 > e12 + e30 ? Math.max(e01, e23) : Math.max(e12, e30);
}

/**
 * The far face of a member whose solid is its near face swept through the
 * panel's depth — the second half of the geometry a cut note needs.
 */
export interface OutOfPlaneFace {
  /** The same corners at the other depth extreme, in the same order. */
  farCornersIn: readonly PanelSpacePoint2D[];
  /** How far through the panel's depth the sweep runs, inches. */
  depthIn: number;
}

/**
 * ⚠ **HOW FAR THE SOLID LEANS ACROSS ITS OWN LENGTH over the panel's depth** —
 * the one number that turns a near-face drawing back into a board.
 *
 * ## The derivation, because the obvious guess is wrong
 *
 * A member's near face is a quad in the elevation plane; the solid is that quad
 * swept through the depth `D`, **sheared** by `(dx, dz)` — `dz` is the compound
 * bevel (`compoundBevelFor`), `dx` the plan mitre (`planMitreFor`). With the
 * drawn length's unit direction `u = (ux, uz)`, the across direction in the
 * plane `(-uz, ux)`, and `P` the face's across-extent, the board's two long
 * faces are spanned by `a = (L*ux, 0, L*uz)` and `d = (dx, D, dz)`, so
 *
 * ```
 * n = a x d = ( -L*uz*D , L*(uz*dx - ux*dz) , L*ux*D )
 * offset . n = P*L*D*(uz^2 + ux^2) = P*L*D
 * |n|        = L*sqrt(D^2 + (uz*dx - ux*dz)^2)
 * ```
 *
 * and the true separation of those faces — the board's own dimension — is
 *
 * ```
 * trueAcross = P / sqrt(1 + ((uz*dx - ux*dz) / D)^2)
 * ```
 *
 * ⚠ **It is NOT `cos(mitre) * cos(bevel)`.** `uz*dx - ux*dz` is the 2D cross
 * product of the board's own length with the shear, so **only the shear
 * component PERPENDICULAR to the length counts** — a shear along a board's
 * length slides it, it does not thicken it. A board raked square to the fall is
 * untouched by a bevel however steep. That is also why the bevel and the plan
 * mitre collapse into one term instead of two factors: they are two components
 * of a single lean, and a member can carry both at once.
 *
 * Returns that cross product (inches of lean over `depthIn`). Zero when the
 * solid is a true prism, which is every member of every box building.
 */
export function faceShearAcrossIn(
  corners: readonly PanelSpacePoint2D[],
  outOfPlane: OutOfPlaneFace,
  lengthDir: readonly [number, number],
): number {
  const { farCornersIn, depthIn } = outOfPlane;
  if (!(depthIn > 0) || farCornersIn.length !== corners.length) return 0;
  /* The biggest movement between the two faces on each axis, read the same way
     `compoundBevelFor` and `planMitreFor` read them so the three cannot
     disagree about which lean a member has. */
  let dx = 0;
  let dz = 0;
  for (let i = 0; i < corners.length; i++) {
    const near = corners[i]!;
    const far = farCornersIn[i]!;
    const ax = far.xIn - near.xIn;
    const az = far.zIn - near.zIn;
    if (Math.abs(ax) > Math.abs(dx)) dx = ax;
    if (Math.abs(az) > Math.abs(dz)) dz = az;
  }
  const [ux, uz] = lengthDir;
  return uz * dx - ux * dz;
}

/**
 * ⚠ **WHICH `actualDimsIn` FIELD RUNS ACROSS THE MEMBER'S DRAWN FACE** — the
 * inverse of `memberBoxSizeIn`'s **Y** case, and the stock dimension a cut note
 * must be built from.
 *
 * A cut list reads a member's end cuts off its ELEVATION, so the face it draws
 * spans the member's X and Z extents and the panel's depth (Y) points out of
 * the page. The board's length is one of the two in-plane extents; **whichever
 * of thickness and width is not the Y one is the other**, and that is the stock
 * the saw crosses and the jig block is cut from.
 *
 * ⚠ **Reaching for `widthIn` instead was wrong on almost every member this app
 * builds, and the sheet said so 60 times.** A stud stands on edge
 * (`memberBoxSizeIn`: X=thickness, Y=width), a plate and a skin lie flat
 * (Y=width) — all three are drawn on their 1½in or ¾in face while their width
 * runs through the wall. Only a braced panel's diagonal brace at 90deg (Y=thickness)
 * is really drawn on its wide face, which is the member this file's jig note
 * was first measured against. Measured on the 16ft Octagon's gable row: 60 of
 * the 76 rows carrying an angled end printed a waste triangle 3½in or 15½in
 * across where the cut crosses 1½in or ¾in, each one carrying the CHECK that
 * correctly reported the sheet disagreeing with the model.
 *
 * Returns null for the two `horizontal` cases whose Y extent is the LENGTH: the
 * drawn face does not show the board's length at all, so there is no honest
 * reading to give. No current builder emits one — and a caller that meets one
 * should keep the CHECK loud rather than pick a field.
 */
export function faceAcrossFieldOf(member: PanelMember): "thicknessIn" | "widthIn" | null {
  const rotationDeg = member.position.rotationDeg;
  const { orientation } = member;
  if ((orientation === "diagonal" || orientation === "vertical") && rotationDeg === 90) return "widthIn";
  if (orientation === "vertical" || orientation === "diagonal") return "thicknessIn";
  if (orientation === "horizontal" && rotationDeg === 90) return null;
  if (orientation === "horizontal" && rotationDeg === 180) return null;
  if (orientation === "horizontal") return "widthIn";
  return "thicknessIn"; // "flat"
}

export interface BraceEndCut {
  kind: "plumb" | "level" | "angled";
  /** Bevel angle off a square crosscut (perpendicular to the board's own
   * length), degrees, always in [0,90]. */
  angleDeg: number;
  /**
   * ⚠ **The modelled board's TRUE across-the-cut dimension at this end** —
   * what `missingTriangleFor` weighs the stock against, and the only figure in
   * this interface that knows the board is a solid rather than a drawing.
   *
   * `cutEdgeLengthIn * cos(angleDeg)` is the across-extent of the NEAR FACE,
   * which equals the board's own dimension only while the board lies flat in
   * the elevation plane. Give `describeBraceEndCuts` the far face and the depth
   * and this carries the sheared reading instead — see `faceShearAcrossIn`.
   *
   * Absent when nobody supplied the far face, in which case
   * `missingTriangleFor` falls back to the single-plane identity.
   */
  modelAcrossIn?: number;
  /**
   * The cut edge's own length — the distance the saw actually travels across
   * the face.
   *
   * ⚠ Reported because it is the HYPOTENUSE of the triangle the cut removes,
   * and that triangle is what the shop builds a jig from. Tommy, 2026-10-11:
   * *"we will have to build a reversed triangle block for it - knowing the
   * missing rise and run dimensions would actually be critically helpful in
   * creating accurate jig blocks."* With this and `angleDeg`, both legs follow
   * exactly — `cutEdgeLengthIn * cos(angle)` across the face and
   * `* sin(angle)` along the length — with no need to re-derive the board's
   * width from somewhere else and no chance of disagreeing with the angle
   * printed beside it. See `missingTriangleFor` in `shopCutNotes.ts`.
   */
  cutEdgeLengthIn: number;
}

// Real cuts here are always constructed from exact arithmetic (a literal
// plumbXIn/levelZIn assignment, no trig involved) — floating-point noise
// from unrelated normalize/atan2 calls elsewhere never approaches this,
// so a tight tolerance is safe and won't misclassify a genuine miter as
// plumb/level or vice versa.
const SQUARE_TOLERANCE_IN = 1e-6;

/**
 * Classifies and measures BOTH of a trapezoid brace's own end cuts,
 * directly from its already-computed corners — general enough for ANY
 * trapezoid brace regardless of which function produced it (a Braced
 * Panel's plumb+level brace via `computeBraceTrapezoidCornersIn`, or a
 * header's mix of level and mitered ends via
 * `computeHeaderBraceTrapezoidCornersIn`), rather than assuming a fixed
 * "one plumb end, one complementary level end" shape the way deriving
 * everything from `tiltDeg` alone would. Each end's own cut edge (one of
 * the trapezoid's 2 SHORT edges — the pair NOT selected by
 * `braceLongestEdgeIn`'s own robust length-based long/short split, which
 * this reuses since winding-normalization can swap which array positions
 * hold which pair) is compared against the board's own square-crosscut
 * reference direction (perpendicular to the 2 LONG, centerline-parallel
 * edges) — the angle between them is the real bevel a fabricator needs to
 * cut. A cut edge with constant X is "plumb" (vertical); constant Z is
 * "level" (horizontal). "angled" means neither — a header brace never
 * produces this today (every end, including internal peaks/feet, is a
 * plain `HeaderBraceLevelTarget` — see `buildHeaderTrussWebBraces`'s own
 * doc comment); it only shows up for a genuinely non-axis-aligned miter,
 * which no current caller builds.
 */
export function describeBraceEndCuts(
  corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D],
  outOfPlane?: OutOfPlaneFace,
): [BraceEndCut, BraceEndCut] {
  function edgeVec(a: PanelSpacePoint2D, b: PanelSpacePoint2D): [number, number] {
    return [b.xIn - a.xIn, b.zIn - a.zIn];
  }
  const e01 = edgeVec(corners[0], corners[1]);
  const e12 = edgeVec(corners[1], corners[2]);
  const e23 = edgeVec(corners[2], corners[3]);
  const e30 = edgeVec(corners[3], corners[0]);
  const len = (v: [number, number]) => Math.hypot(v[0], v[1]);
  const longIs0123 = len(e01) + len(e23) > len(e12) + len(e30);
  // The 2 LONG edges (parallel to the centerline) share one direction —
  // either one gives the board's own square-crosscut reference.
  const [longEdge, shortEdgeA, shortEdgeB] = longIs0123 ? [e01, e30, e12] : [e12, e01, e23];
  const squareLen = len(longEdge);
  const sqx = longEdge[1] / squareLen;
  const sqz = -longEdge[0] / squareLen;

  /* How much of the out-of-plane shear lands ACROSS this board rather than
     along it, and so how much the near face's across-extent is inflated. ONE
     factor for both ends: it is the board's own slant, not the end's.
     ⚠ `undefined`, not 1, when there is no solid to measure — a caller with
     one face in hand gets the single-plane identity rather than a reading that
     pretends to know, and a depth of zero can never reach a division. */
  const shearFactor =
    outOfPlane && outOfPlane.depthIn > 0
      ? Math.hypot(
          1,
          faceShearAcrossIn(corners, outOfPlane, [longEdge[0] / squareLen, longEdge[1] / squareLen]) /
            outOfPlane.depthIn,
        )
      : undefined;

  function describe(edge: [number, number]): BraceEndCut {
    const edgeLen = len(edge);
    const isPlumb = Math.abs(edge[0]) < SQUARE_TOLERANCE_IN;
    const isLevel = Math.abs(edge[1]) < SQUARE_TOLERANCE_IN;
    const kind = isPlumb ? "plumb" : isLevel ? "level" : "angled";
    /* ⚠ **A ZERO-LENGTH CUT EDGE IS NOT AN ANGLE OF ZERO, AND IT IS NOT NaN.**
       Two coincident corners mean the board has run out to a point at this end
       — measured on the 16ft Octagon's SW gable sliver plate, whose shop sheet
       read *"~NaN° off square ... waste triangle 3½" x ~NaN""*. Dividing by it
       put that NaN on a cut list. The end is reported square (there is no edge
       to rake) with an across of zero, which is what makes the CHECK fire on
       the real fault: a board modelled with no width at all. */
    if (edgeLen < SQUARE_TOLERANCE_IN) {
      return { kind, angleDeg: 0, cutEdgeLengthIn: 0, modelAcrossIn: 0 };
    }
    const ex = edge[0] / edgeLen;
    const ez = edge[1] / edgeLen;
    const dot = ex * sqx + ez * sqz;
    const cross = ex * sqz - ez * sqx;
    let angleDeg = Math.abs((Math.atan2(cross, dot) * 180) / Math.PI);
    if (angleDeg > 90) angleDeg = 180 - angleDeg;
    /* The near face's own across-extent, then de-sheared back to the solid. */
    const inPlaneAcrossIn = edgeLen * Math.cos((angleDeg * Math.PI) / 180);
    const modelAcrossIn = shearFactor === undefined ? undefined : inPlaneAcrossIn / shearFactor;
    return { kind, angleDeg, cutEdgeLengthIn: edgeLen, modelAcrossIn };
  }

  return [describe(shortEdgeA), describe(shortEdgeB)];
}

/**
 * Two diagonal 2x4s can't literally converge to one shared atom-point
 * (Tommy: "the ends of the diagonal pieces of header brace should be
 * angled like the bracing panels" — the same "flank instead of pinch"
 * principle as a Braced Panel's chevron braces around its girt bar) — every
 * PEAK (a triangle's own rise meeting its own fall) and every INTERNAL foot
 * (one triangle's fall meeting the next triangle's rise) stops each piece
 * `PEAK_GAP_IN / 2` short of the shared point instead, flanking a small gap
 * the width of one 2x4. The very first/last foot (touching the continuous
 * bottom chord, not another diagonal piece) is unaffected.
 */
export const PEAK_GAP_IN = PLATE_2X4_THICKNESS_IN;

/** A point `distIn` inches from (fromX,fromZ) along the line toward (towardX,towardZ). */
function retreatPoint(fromXIn: number, fromZIn: number, towardXIn: number, towardZIn: number, distIn: number): [number, number] {
  const dx = towardXIn - fromXIn;
  const dz = towardZIn - fromZIn;
  const lenIn = Math.hypot(dx, dz);
  if (lenIn === 0) return [fromXIn, fromZIn];
  const t = distIn / lenIn;
  return [fromXIn + dx * t, fromZIn + dz * t];
}

/**
 * A tilted member running from (x1,z1) to (x2,z2) in a panel's own
 * width-height plane — "diagonal" orientation, center-anchored, rotated by
 * `tiltDeg` around world Z (see `memberBoxSizeIn`/`memberLocalCornersIn`'s
 * own "diagonal" handling). Originally the Gable End Panel's own private
 * helper for its sloped top plate/skin (reusing the exact same convention
 * the Braced Panel's brace already used); moved here so
 * `buildVerticalGapFillerMembers` (a capped gable tile's own sloped filler,
 * flush with the flat panel top below it) can build the same shape without
 * duplicating this trig.
 */
export function tiltedMember(
  memberId: string,
  material: PanelMember["material"],
  plySpec: string | null,
  nominalSize: string | null,
  thicknessIn: number,
  crossWidthIn: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  yIn: number,
  role: PanelMember["role"],
  notes: string,
): PanelMember {
  const centerX = (x1 + x2) / 2;
  const centerZ = (z1 + z2) / 2;
  const lengthIn = Math.hypot(x2 - x1, z2 - z1);
  const tiltDeg = (Math.atan2(-(x1 - centerX), z1 - centerZ) * 180) / Math.PI;
  return {
    memberId,
    material,
    speciesGrade: material === "dimensional_lumber" ? LUMBER_SPECIES_GRADE : null,
    plySpec,
    nominalSize,
    actualDimsIn: { thicknessIn, widthIn: crossWidthIn, lengthIn },
    orientation: "diagonal",
    position: { xIn: centerX, yIn, zIn: centerZ, rotationDeg: 0, tiltDeg },
    role,
    qty: 1,
    notes,
  };
}

/**
 * A continuous "W-truss" zigzag of `peakCount` triangular webs between a
 * flat bottom chord and a (possibly sloped) top chord — Tommy, from
 * reference photos of real straw-bale wall/gable bracing: repeating
 * "upside-down V" triangles sharing their feet/peaks continuously
 * (foot0-peak0-foot1-peak1-...-footN) rather than isolated, gapped
 * triangles, the same way a real truss's web members connect — except each
 * internal peak/foot flanks a small gap instead of sharing one exact point
 * (see `PEAK_GAP_IN`/`retreatPoint`). `topZAt(x)` lets the top chord follow
 * a slope (a Gable End Panel's rip) or stay flat (headers — pass a constant
 * function). Every brace is a 2x4, rotated 90deg so it's confined to a thin
 * (1.5in) Y-slice — pass `yIn` to place that slice on whichever wythe (see
 * the "diagonal" + rotationDeg=90 case in `memberBoxSizeIn`).
 */
export function buildTrussWebBraces(
  peakCount: number,
  widthIn: number,
  bottomZIn: number,
  topZAt: (xIn: number) => number,
  yIn: number,
  idPrefix: string,
): PanelMember[] {
  const members: PanelMember[] = [];
  const segWidthIn = widthIn / peakCount;

  function makeWebBrace(memberId: string, x1: number, z1: number, x2: number, z2: number, notes: string): PanelMember {
    const centerX = (x1 + x2) / 2;
    const centerZ = (z1 + z2) / 2;
    const lengthIn = Math.hypot(x2 - x1, z2 - z1);
    const tiltDeg = (Math.atan2(-(x1 - centerX), z1 - centerZ) * 180) / Math.PI;
    return {
      memberId,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
      orientation: "diagonal",
      position: { xIn: centerX, yIn, zIn: centerZ, rotationDeg: 90, tiltDeg },
      role: "brace",
      qty: 1,
      notes,
    };
  }

  for (let i = 0; i < peakCount; i++) {
    const footLeftXIn = i * segWidthIn;
    const footRightXIn = (i + 1) * segWidthIn;
    const peakXIn = footLeftXIn + segWidthIn / 2;
    const peakZIn = topZAt(peakXIn);
    const halfGapIn = PEAK_GAP_IN / 2;

    const [riseFootXIn, riseFootZIn] =
      i === 0 ? [footLeftXIn, bottomZIn] : retreatPoint(footLeftXIn, bottomZIn, peakXIn, peakZIn, halfGapIn);
    const [risePeakXIn, risePeakZIn] = retreatPoint(peakXIn, peakZIn, footLeftXIn, bottomZIn, halfGapIn);
    const [fallPeakXIn, fallPeakZIn] = retreatPoint(peakXIn, peakZIn, footRightXIn, bottomZIn, halfGapIn);
    const [fallFootXIn, fallFootZIn] =
      i === peakCount - 1 ? [footRightXIn, bottomZIn] : retreatPoint(footRightXIn, bottomZIn, peakXIn, peakZIn, halfGapIn);

    members.push(
      makeWebBrace(
        `${idPrefix}_${i + 1}_rise`,
        riseFootXIn,
        riseFootZIn,
        risePeakXIn,
        risePeakZIn,
        `web ${i + 1} of ${peakCount}, rising from the bottom chord to the peak — stops short of the peak/foot on either end, flanking a small gap rather than pinching to a shared point with the adjacent piece.`,
      ),
      makeWebBrace(
        `${idPrefix}_${i + 1}_fall`,
        fallPeakXIn,
        fallPeakZIn,
        fallFootXIn,
        fallFootZIn,
        `web ${i + 1} of ${peakCount}, falling from the peak back to the bottom chord — stops short of the peak/foot on either end, flanking a small gap rather than pinching to a shared point with the adjacent piece.`,
      ),
    );
  }
  return members;
}

/**
 * A header-only sibling to `buildTrussWebBraces` — same continuous W-truss
 * zigzag of `peakCount` triangular webs between a flat bottom chord and a
 * flat top chord (a header's top chord never slopes, unlike a gable's
 * `topZAt`), but with TRUE beveled trapezoid ends instead of a plain
 * tilted box, and no `PEAK_GAP_IN` gap-flanking — Tommy: "Header panels on
 * windows and doors braces need to be trapeziod, have the insides of their
 * long points meet." No end is ever plumb-cut (Tommy, correcting an
 * earlier spec that gave the 2 outermost feet a plumb cut against the jack
 * stud: "there are no plum[b] cuts on headers — unlike full height braced
 * panels — the trapezoid has parallel cuts that meet the top and bottom
 * chords") — a header has no internal vertical member to plumb against; the
 * jack studs sit OUTSIDE the header's own truss, in the wall panel it's
 * installed into, not part of this assembly. `buildTrussWebBraces` itself
 * stays completely untouched (still plain-tilted-box, still gap-flanked) —
 * gable and classic-truss webs keep today's behavior; this is a
 * header-only addition, not a generalization of the shared function.
 *
 * Every internal peak (a triangle's own rise meeting its own fall) and
 * every internal foot (one triangle's fall meeting the next triangle's
 * rise) is, like the header's own 2 outermost feet, a plain LEVEL cut
 * against the flat chord it sits on — NOT a brace-to-brace MITER. Tommy,
 * live in the app: "the centerlines of those lumber pieces converge in the
 * center on the bottom edge of the 2x4 on the top plate... each tip of the
 * dimensional lumber edge of the braces should move away from the center
 * until their tips meet... they need to meet in the center with no space."
 * An earlier version DID use a brace-to-brace miter here — mathematically
 * plausible (2 boards meeting a shared point) but wrong for this specific
 * shape: a miter bisects the angle BETWEEN 2 boards, which only avoids
 * overlap when the 2 boards sit on genuinely different planes converging
 * at that angle (a true picture-frame corner). Here, both boards are
 * level-cut against the SAME flat chord — the miter math still produced a
 * cut line, but BOTH boards ended up claiming that entire cut line as
 * their own edge, so their solid bodies overlapped in a wedge right at the
 * joint instead of meeting flush. Since this is really "2 independent
 * level cuts sharing one target X," each side just needs its own
 * `boundaryXIn` (peakXIn for a peak, footLeftXIn/footRightXIn for an
 * internal foot) — the exact same mechanism the 2 outermost feet already
 * use to land their own outer edge flush with the end-cap plywood, reused
 * here with the shared joint's own X as the target instead of the panel's
 * true edge. See `computeHeaderBraceTrapezoidCornersIn`'s `boundaryXIn`
 * (on `HeaderBraceLevelTarget`) for the underlying trig — no changes were
 * needed there; only which target TYPE gets constructed for each end,
 * below, changed.
 */
/**
 * ⚠ **THE 2x4 STUDS THAT CLOSE A HEADER'S TWO ENDS**, shared by every
 * header-like assembly in this app.
 *
 * > *"The 3/4" plywood skins on the side I don't think are necessary, and
 * > should be replaced with regular 2x4 studs vertically like a standard
 * > panel."* ... *"Doors and headers and big headers should all follow
 * > suit."* — Tommy, 2026-11-01
 *
 * Each end was a full-depth x full-height plywood sheet, and because both
 * chord caps are full-span sheets meeting it at 90deg, every end cap crossed
 * all four of them at the corners. That was 12 interferences on a Door or
 * Window Header, 12 on a Big Header Beam, and 14 of a Big Header's 26.
 *
 * A stud in each wythe instead, standing BETWEEN the chords exactly as a
 * standard panel's edge stud stands between its plates — so nothing crosses
 * anything, and the truss web's outermost feet stop against a 1 1/2in face
 * rather than a 3/4in one.
 *
 * `insetIn` is how far in from the assembly's own ends they sit: zero for a
 * Door, Window or Beam header, and a jack stud's thickness for a Big Header,
 * which carries its two jacks at those very x positions.
 */
export function buildHeaderEndStuds(
  widthIn: number,
  depthIn: number,
  bottomZIn: number,
  lengthIn: number,
  insetIn = 0,
): PanelMember[] {
  if (!(lengthIn > 0)) return [];
  const members: PanelMember[] = [];
  for (const [side, xIn] of [
    ["left", insetIn],
    ["right", widthIn - insetIn - PLATE_2X4_THICKNESS_IN],
  ] as const) {
    for (const [wythe, yIn] of [
      ["ext", 0],
      ["int", depthIn - PLATE_2X4_WIDTH_IN],
    ] as const) {
      members.push({
        memberId: `${side}_end_stud_${wythe}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
        orientation: "vertical",
        position: { xIn, yIn, zIn: bottomZIn, rotationDeg: 0 },
        role: "stud",
        qty: 1,
        notes: `${side} end, ${wythe} wythe — square cut both ends, standing between the two chords exactly as a standard panel's edge stud stands between its plates.`,
      });
    }
  }
  return members;
}

export function buildHeaderTrussWebBraces(
  peakCount: number,
  widthIn: number,
  bottomZIn: number,
  topZIn: number,
  yIn: number,
  idPrefix: string,
  /**
   * ⚠ **How far in from each end the two outermost feet stop**, which is
   * whatever member closes the panel's end.
   *
   * It was always the 3/4in end-cap plywood, so that is still the default and
   * the Big Header and Big Header Beam are untouched. A Door/Window Header's
   * ends are **2x4 studs** now (Tommy, 2026-11-01: *"The 3/4\" plywood skins
   * on the side I don't think are necessary, and should be replaced with
   * regular 2x4 studs vertically like a standard panel"*), so it passes
   * 1 1/2in — which is what moves the diagonal's foot inboard, exactly as he
   * predicted: *"This may bring that tip and angle of the diagonal towards
   * the center of the header panel a little bit."*
   */
  endInsetIn: number = SKIN_THICKNESS_IN,
): PanelMember[] {
  const members: PanelMember[] = [];
  const segWidthIn = widthIn / peakCount;
  const peakXAt = (idx: number) => idx * segWidthIn + segWidthIn / 2;

  function makeWebBrace(
    memberId: string,
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    end1: HeaderBraceEndTarget,
    end2: HeaderBraceEndTarget,
    notes: string,
  ): PanelMember {
    const centerX = (x1 + x2) / 2;
    const centerZ = (z1 + z2) / 2;
    const tiltDeg = (Math.atan2(-(x1 - centerX), z1 - centerZ) * 180) / Math.PI;
    // The header's 2 genuinely outermost feet (end1/end2's own `level`
    // targets, when they carry `boundaryXIn`) already come out correctly
    // bounded at the source — see HeaderBraceLevelTarget's own doc comment
    // — so no post-hoc clamp is needed (an earlier version clamped
    // whichever corner overshot X=0/widthIn here instead, which cut that
    // outer cap's apparent width in half rather than shifting the whole
    // board; see panelMemberHelpers.test.ts's own regression test).
    const trapezoidCornersIn = computeHeaderBraceTrapezoidCornersIn(x1, z1, x2, z2, PLATE_2X4_WIDTH_IN, end1, end2);
    const lengthIn = braceLongestEdgeIn(trapezoidCornersIn);
    return {
      memberId,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
      orientation: "diagonal",
      position: { xIn: centerX, yIn, zIn: centerZ, rotationDeg: 90, tiltDeg, trapezoidCornersIn },
      role: "brace",
      qty: 1,
      notes,
    };
  }

  for (let i = 0; i < peakCount; i++) {
    const footLeftXIn = i * segWidthIn;
    const footRightXIn = (i + 1) * segWidthIn;
    const peakXIn = peakXAt(i);
    const peakZIn = topZIn;

    // The header's own 2 genuinely outermost feet must clear whatever closes
    // the panel's end (`endInsetIn` — a Door/Window Header's 2x4 end stud, or
    // the end-cap plywood every other caller still has — a full-height sheet SKIN_THICKNESS_IN
    // wide at each of the header's true X=0/X=widthIn extremes), not land
    // flush with the bare panel edge itself, or the brace's own outer edge
    // cuts straight through that sheet (Tommy: "the points of the trapezoid
    // braced piece should be 3/4in plywood depth on the x axis towards the
    // center of the panel"). `boundaryXIn` already shifts the CENTERLINE
    // reference (not a raw corner) inward by exactly enough that the outer
    // EDGE — not the centerline — lands on this target, so the board keeps
    // its true undistorted width at whatever angle this brace happens to
    // tilt at (see HeaderBraceLevelTarget's own doc comment) — no separate
    // angle-specific adjustment needed here.
    // Every internal joint (a peak, or — for a multi-peak window header —
    // an internal foot between 2 adjacent triangles) is a LEVEL cut too,
    // targeting the shared joint's own X as `boundaryXIn` — same mechanism
    // as the outer feet above, just aimed at an internal point instead of
    // the panel's true edge. See this function's own doc comment for why a
    // brace-to-brace MITER (the previous approach) was wrong here.
    const riseFootEnd: HeaderBraceEndTarget =
      i === 0
        ? { kind: "level", levelZIn: bottomZIn, boundaryXIn: endInsetIn }
        : { kind: "level", levelZIn: bottomZIn, boundaryXIn: footLeftXIn };
    const risePeakEnd: HeaderBraceEndTarget = { kind: "level", levelZIn: topZIn, boundaryXIn: peakXIn };
    const fallPeakEnd: HeaderBraceEndTarget = { kind: "level", levelZIn: topZIn, boundaryXIn: peakXIn };
    const fallFootEnd: HeaderBraceEndTarget =
      i === peakCount - 1
        ? { kind: "level", levelZIn: bottomZIn, boundaryXIn: widthIn - endInsetIn }
        : { kind: "level", levelZIn: bottomZIn, boundaryXIn: footRightXIn };

    members.push(
      makeWebBrace(
        `${idPrefix}_${i + 1}_rise`,
        footLeftXIn,
        bottomZIn,
        peakXIn,
        peakZIn,
        riseFootEnd,
        risePeakEnd,
        `web ${i + 1} of ${peakCount}, rising from the bottom chord to the peak — true beveled trapezoid, long points meeting the adjacent brace(s) with no gap.`,
      ),
      makeWebBrace(
        `${idPrefix}_${i + 1}_fall`,
        peakXIn,
        peakZIn,
        footRightXIn,
        bottomZIn,
        fallPeakEnd,
        fallFootEnd,
        `web ${i + 1} of ${peakCount}, falling from the peak back to the bottom chord — true beveled trapezoid, long points meeting the adjacent brace(s) with no gap.`,
      ),
    );
  }
  return members;
}

/**
 * `rowCount` girt rows, evenly spaced across the stud span (Tommy: the
 * Standard Panel always uses 2; the Braced Panel uses 3+, see
 * `computeBracedGirtRowCount`). Each row is 2 short 2x4 bars (one per
 * stud double) plus 1 plywood web that rests flat on top of both bars,
 * spanning between them with a little extra bearing overhang past each
 * bar (`WEB_OVERHANG_TOTAL_IN`) — modeling how the web physically slides
 * down the stud channels into place during fabrication. Each bar's OUTER
 * edge sits flush to its stud pair's INSIDE face and extends inward
 * (toward the panel's center) by its own 3.5in face — rolled 90deg
 * "hotdog style" from a standing-on-edge orientation (Tommy: "rotate girt
 * bars 90 degrees hotdog style") so that wide face lies horizontal,
 * giving the web a real 3.5in-deep bearing ledge instead of a thin 1.5in
 * one; the bar's own vertical footprint shrinks to its 1.5in thickness.
 * Each row's own CENTER Z is a fixed fraction of the total stud span
 * (Tommy: "the center of the girt bar... should be [determined] based on
 * total height of the panel") — the reference other members (the web
 * above, and a Braced Panel's diagonal braces) align to, not the bar's
 * own top/bottom face. This in-plane placement is an interpretation of
 * the confirmed girt qty/cross-section sizes (exact position wasn't
 * independently specified elsewhere).
 */
/**
 * Where each girt row's CENTRE sits: evenly spread across the stud span.
 *
 * ⚠ Extracted from `buildGirtRows` on 2026-11-02 because a second caller
 * appeared — the Little Carrot's short diagonal lands ON a girt when one is
 * within a couple of inches of its target height, so it has to ask where the
 * girts are. Two copies of this arithmetic would mean a brace that thinks it
 * is touching a girt and measurably is not.
 */
export function girtRowCentreZsIn(rowCount: number, studSpanIn: number): number[] {
  return Array.from({ length: rowCount }, (_, i) => SKIN_THICKNESS_IN + (studSpanIn * (i + 1)) / (rowCount + 1));
}

/**
 * ⚠ **How far the TALLEST member of a girt row stands above that row's own
 * centre — and it is a different number for each style.**
 *
 * Every style shares the two bars, and every style's bars sit with their top
 * `PLATE_2X4_THICKNESS_IN / 2` above the centre. What differs is what bridges
 * them: a 1/2in plywood web resting on the bars, a 1 1/2in 2x6 laid flat
 * resting on the bars, or a ring whose own rails stand on edge straddling the
 * centre.
 *
 * ⚠ **This exists because a gable's single girt is placed against a FEATURE
 * rather than at a fraction** (*"it's top height flush with the lower butt
 * corner of that shorter stud"*), and that placement was solved as though the
 * infill were always the 1/2in plywood web. With the project default
 * (`blocking`) the row's real top therefore stood 1in higher than the line he
 * named — invisible on a rectangular panel, where rows are evenly spread and
 * nothing is measured off their tops, and the reason the sloped top plate ran
 * through the row at every style, not just the one the sweep happened to
 * build. See `gableGirtPlan`.
 */
export function girtRowTopAboveCentreIn(style: GirtStyle): number {
  switch (style) {
    /* On edge, straddling the centre — `buildRingGirtRow` places every member
       of the ring at `centre − 3.5/2`. */
    case "ring":
      return PLATE_2X4_WIDTH_IN / 2;
    /* A 2x6 laid flat ON TOP of the bars, so the bar's half-thickness plus
       the 2x6's own 1 1/2in. */
    case "blocking":
      return PLATE_2X4_THICKNESS_IN / 2 + PLATE_2X4_THICKNESS_IN;
    /* The plywood web, also resting on the bars. ⚠ The two thicknesses give
       the ROW two different overall tops, which `gableGirtPlan` reads when it
       decides whether a row fits under a sloped plate.

       ⚠ **It does NOT move a brace, and the first version of this comment
       said it did.** A diagonal's low point rides the girt BAR's top face
       (his 2026-10-13 rule), and the bar is the same 1 1/2in board under all
       three bar-pair styles — the web sits above it. `girtHalfHeightIn` is
       the thickness-blind helper the braces read, and that is why a ring
       moves a diagonal (its members stand on edge) while a thicker sheet
       does not. Caught by `girtStyles.test.ts`, which was written asserting
       the wrong thing. */
    case "web":
      return PLATE_2X4_THICKNESS_IN / 2 + GIRT_WEB_THICKNESS_IN;
    case "web34":
      return PLATE_2X4_THICKNESS_IN / 2 + GIRT_WEB_THICK_THICKNESS_IN;
  }
}

/** The sheet a web-girt style bridges its bars with, and how thick it is.
 * `null` for the styles that use no plywood at all. */
export function girtWebPlyIn(style: GirtStyle): { thicknessIn: number; plySpec: string } | null {
  if (style === "web") return { thicknessIn: GIRT_WEB_THICKNESS_IN, plySpec: GIRT_WEB_PLY_SPEC };
  if (style === "web34") {
    return { thicknessIn: GIRT_WEB_THICK_THICKNESS_IN, plySpec: GIRT_WEB_THICK_PLY_SPEC };
  }
  return null;
}

export function buildGirtRows(
  rowCount: number,
  widthIn: number,
  depthIn: number,
  studSpanIn: number,
  /**
   * ⚠ Explicit row CENTRES, overriding the even spread above.
   *
   * The even fractions are right for a rectangular panel, where every stud
   * is the same length and the only question is how many rows. A GABLE panel
   * has two different stud lengths and Tommy placed its single row against a
   * real feature rather than a fraction: *"one girt should be placed, it's
   * top height flush with the lower butt corner of that shorter stud."* A
   * fraction cannot express that, so the caller works out the centre and
   * hands it over — see `gableGirtPlan`.
   *
   * When given, `rowCount` is ignored and this array's length is the count.
   */
  centerZsIn?: readonly number[],
  /**
   * ⚠ **Defaults to `LEGACY_GIRT_STYLE` (`web`), not to the project
   * default.** An un-taught call site keeps drawing the panel it has always
   * drawn rather than one nobody chose — see that constant's own note.
   */
  style: GirtStyle = LEGACY_GIRT_STYLE,
  /**
   * ⚠ **The x window this row is framed INSIDE, when it is not the whole
   * panel** — `[spanFromXIn, spanToXIn]`, defaulting to the whole width,
   * which is byte-identical to every girt row this app has ever built.
   *
   * It exists for the MITRED END of a panel at an octagon corner. Tommy's
   * 2026-11-16 decision is that *sheets and plates follow the 22½° and the
   * sticks stay square and slide inboard until they clear*. A girt bar runs
   * the FULL depth of the wall, so the only x at which it clears a mitre is
   * the one its deepest face allows — 6.420in in, on a 15½ in wall.
   *
   * ⚠ **Given that window, every one of this row's own offsets then falls
   * out unchanged.** The bar still stands `PLATE_2X4_THICKNESS_IN` inside the
   * window, which at a mitred end puts it exactly against the inner face of
   * the end post that slid in by the same amount — the same relationship it
   * has at a square end, not a second rule. That is why the row takes a
   * WINDOW rather than a shift: a shift would push its far bar out through the
   * panel's other end, which on an octagon facet is square.
   */
  spanFromXIn = 0,
  spanToXIn = widthIn,
): PanelMember[] {
  if (style === "ring") {
    const rows = centerZsIn ?? girtRowCentreZsIn(rowCount, studSpanIn);
    /* ⚠ Rails come out WHOLE here, even on a panel with a centre nailer
       standing in one. Cutting them is a separate pass over the finished
       panel — see `cutRingGirtsAroundVerticals`, and the note on
       `buildRingGirtRow` for why it cannot be done here. */
    return rows.flatMap((centerZIn, i) =>
      buildRingGirtRow(i + 1, rows.length, centerZIn, widthIn, depthIn, spanFromXIn, spanToXIn),
    );
  }
  const members: PanelMember[] = [];
  const leftStudInnerFaceXIn = spanFromXIn + PLATE_2X4_THICKNESS_IN;
  const rightStudInnerFaceXIn = spanToXIn - PLATE_2X4_THICKNESS_IN;
  const barLeftXIn = leftStudInnerFaceXIn;
  const barRightXIn = rightStudInnerFaceXIn - PLATE_2X4_WIDTH_IN;
  const studFaceSpanIn = spanToXIn - spanFromXIn - 2 * PLATE_2X4_THICKNESS_IN;
  /* ⚠ The web is RIPPED to the clear space between the studs it runs past.
     The BOM calls it 8 3/4in, but a 15.5in panel leaves only 8 1/2in between
     the studs' inner faces, so the nominal web measurably stood 1/8in into
     every stud it crossed — 8 interferences per panel, and 4 more for every
     centre nailer a 4ft panel now carries. Two solids cannot share a volume:
     *"It doesn't make sense to allow any overlapping because these need to
     possible to build."* A 1/4in rip at the shop is what that costs. */
  const webHeightIn = Math.min(GIRT_WEB_HEIGHT_IN, depthIn - 2 * PLATE_2X4_WIDTH_IN);

  const rows = centerZsIn ?? girtRowCentreZsIn(rowCount, studSpanIn);
  for (const [rowIndex, centerZIn] of rows.entries()) {
    const row = rowIndex + 1;
    const rowCountForNotes = rows.length;
    const barTopZIn = centerZIn + PLATE_2X4_THICKNESS_IN / 2;

    for (const [side, barXIn] of [
      ["left", barLeftXIn],
      ["right", barRightXIn],
    ] as const) {
      members.push({
        memberId: `girt_${row}_bar_${side}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x4",
        actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: depthIn },
        orientation: "horizontal",
        position: { xIn: barXIn, yIn: 0, zIn: centerZIn - PLATE_2X4_THICKNESS_IN / 2, rotationDeg: 180 },
        role: "girt",
        qty: 1,
        notes: `girt ${row} of ${rowCountForNotes}, ${side} bar — flush to the inside face of the ${side} stud double, rolled onto its 3.5in face so the web has a real bearing ledge to rest on; centered at a fixed fraction of the total panel height.`,
      });
    }

    /* ⚠ **The three bar-pair styles differ in exactly one member: what
       bridges the bars.** Everything else about the row — both bars, their X
       positions, the row centre, the bearing ledge — is shared, which is why
       they can swap without moving anything a brace or a sheet is measured
       from. A 2x6, a 1/2in sheet or a 3/4in sheet, and nothing else moves.

       The 2x6 is *"centered in the panel depth"*, his words, so its 5.5in runs
       THROUGH the depth and its 1.5in stands up, the same way the plywood web
       lies. On a 15.5in panel that puts it at y 5.0-10.5, clear of both centre
       nailer studs (y 0-3.5 and 12-15.5) and both corner stud pairs, so it
       needs no rip where the web does.

       It inherits the web's bearing overhang rather than being given one of
       its own — the overhang models the piece sliding down the stud channels
       into place, which is the same fabrication move either way. Flagged as
       inherited, not independently specified. */
    /* ⚠ The sheet comes from `girtWebPlyIn`, not from a second `=== "web"`
       here — two thicknesses with their two ply specs is exactly the kind of
       pair that drifts when each consumer writes its own branch. */
    const webPly = girtWebPlyIn(style);
    const isBlocking = webPly === null;
    const infillDepthIn = isBlocking ? LUMBER_2X6_WIDTH_IN : webHeightIn;
    members.push({
      memberId: isBlocking ? `girt_${row}_blocking` : `girt_${row}_web`,
      material: isBlocking ? "dimensional_lumber" : "plywood",
      speciesGrade: isBlocking ? LUMBER_SPECIES_GRADE : null,
      plySpec: webPly?.plySpec ?? null,
      nominalSize: isBlocking ? "2x6" : null,
      actualDimsIn: {
        thicknessIn: webPly?.thicknessIn ?? PLATE_2X4_THICKNESS_IN,
        widthIn: infillDepthIn,
        lengthIn: studFaceSpanIn + WEB_OVERHANG_TOTAL_IN,
      },
      orientation: "flat",
      position: {
        xIn: barLeftXIn - WEB_OVERHANG_TOTAL_IN / 2,
        yIn: depthIn / 2 - infillDepthIn / 2,
        zIn: barTopZIn,
        rotationDeg: 0,
      },
      role: "girt_web",
      qty: 1,
      notes: isBlocking
        ? `girt ${row} blocking — a 2x6 laid flat, centred in the panel depth, resting on top of both girt_${row}_bar_left/right`
        : `girt ${row} web, rests on top of both girt_${row}_bar_left/right`,
    });
  }

  return members;
}

/** Standard 4ft x 8ft sheet, the unit plywood is actually purchased in. */
export const PLYWOOD_SHEET_AREA_SQFT = 32;

/**
 * Total real sheet area (sqft) of every plywood member at a given
 * thickness — `actualDimsIn.widthIn x actualDimsIn.lengthIn` is always the
 * member's true physical size regardless of its 3D orientation/tilt (a
 * rip-cut gable skin's `lengthIn` is already its full rip length), so this
 * works uniformly across every panel type's member list. Used for the
 * Material Totals page (Tommy: "take note of this for 3/4in plywood
 * material totals").
 */
export function computePlywoodAreaSqFt(members: PanelMember[], thicknessIn: number, toleranceIn = 0.05): number {
  return members
    .filter((m) => m.material === "plywood" && Math.abs(m.actualDimsIn.thicknessIn - thicknessIn) < toleranceIn)
    .reduce((sum, m) => sum + (m.actualDimsIn.widthIn * m.actualDimsIn.lengthIn) / 144, 0);
}

/**
 * A chevron brace as a TRUE RIGID BOARD, placed by two anchor points that both
 * lie on ONE of its long edges.
 *
 * ⚠ **This replaces `computeBraceTrapezoidCornersIn`'s boundary-shift for
 * chevron braces, on Tommy's ruling of 2026-10-13:** *"the point should meet
 * the top of the Girt bar"*, and — asked whether the far end must still come
 * flush to the panel edge — *"Flush, and let the angle shift instead."*
 *
 * **Why the old construction could not be right.** It ran the brace's
 * CENTRELINE from the girt bar to the plate, which pinned the plumb end
 * centred on the bar. That, plus landing level on the plate, plus bringing the
 * long point flush to the panel edge, is four constraints on a rigid board's
 * two degrees of freedom. The code satisfied all four by shifting only the two
 * level corners — which looks width-preserving but is not, because the two long
 * edges start parallel with DIFFERENT lengths and adding one vector to both
 * leaves them non-parallel. The modelled board measured 3.4628" across at one
 * end and 3.5156" at the other on a 2x4: nearly 1/16" of disagreement in the
 * dimension a shop builds a cutting jig from, found by the shop-drawing work
 * rather than by review.
 *
 * **What makes this well-posed.** Both anchors sit on the same long edge, so
 * two points fix that edge — direction and position together. The stock width
 * places the other edge. The end cuts are then just lines the board is crossed
 * by (plumb at the stud face, level at the plate), not extra constraints. Zero
 * degrees of freedom left, nothing over-determined, and the board stays a
 * board. **The brace's angle is an OUTPUT of the anchors**, not the nominal
 * stud-corner-to-plate-corner line it used to be.
 *
 * @param pointXIn/@param pointZIn  The LOW POINT: on the girt bar's own face,
 *   at the stud face's X. This is the corner Tommy means by "the point".
 * @param longPointXIn/@param longPointZIn  The FAR LONG POINT: flush with the
 *   panel edge, on the plate's Z.
 */
export function computeBraceBoardCornersIn(
  pointXIn: number,
  pointZIn: number,
  longPointXIn: number,
  longPointZIn: number,
  boardWidthIn: number,
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] {
  const dx = longPointXIn - pointXIn;
  const dz = longPointZIn - pointZIn;
  const lengthIn = Math.hypot(dx, dz);
  const ux = dx / lengthIn;
  const uz = dz / lengthIn;

  /* The board sits on the PLATE side of its reference edge: an upper brace's
     body is above the edge because the top plate is above, a lower brace's is
     below. Derived from the anchors rather than passed in as a flag, so a
     caller cannot hand in a brace that builds itself inside the girt bar. */
  let nx = -uz;
  let nz = ux;
  if (nz * dz < 0) {
    nx = -nx;
    nz = -nz;
  }

  /* The two cuts, as lines crossing a strip of width `boardWidthIn`.

     The far edge's corners are NOT `anchor + width * n` — that lands beside the
     anchor, not on the cut line. Sliding along the strip to reach the cut gives
     the exact offsets below: `width / ux` along Z at the plumb cut, and
     `width / uz` along X at the level cut. (Both fall out of the same algebra:
     move by `t` along `u` until the moved point meets the cut, then simplify
     with `ux² + uz² = 1`.) Degenerate only for a perfectly vertical or
     perfectly horizontal brace, neither of which is a diagonal brace. */
  const plumbFar: PanelSpacePoint2D = { xIn: pointXIn, zIn: pointZIn + (boardWidthIn * Math.sign(nz)) / Math.abs(ux) };
  const levelFar: PanelSpacePoint2D = {
    xIn: longPointXIn - (boardWidthIn * Math.sign(nx === 0 ? 1 : -nx)) / Math.abs(uz),
    zIn: longPointZIn,
  };

  const corners: [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] = [
    { xIn: pointXIn, zIn: pointZIn },
    { xIn: longPointXIn, zIn: longPointZIn },
    levelFar,
    plumbFar,
  ];

  // Same winding normalization every other corner producer here uses, so the
  // face table and the OBJ exporter see a consistent orientation.
  return normalizeQuadWindingIn(corners);
}

/**
 * ⚠ **A sloped board with PLUMB ends** — the four corners of a board that
 * runs up a rake and is cut vertically at each end, rather than square to
 * its own length.
 *
 * > *"The corners of the gable end panels are not plumb cut... This applies
 * > to any gable or inclined panel, may be some tricky geometry involved to
 * > keep it all dynamically proportional/parametrically accurate."* — Tommy,
 * > 2026-11-01
 *
 * `tiltedMember` draws a rectangle rotated about its centre, so its ends are
 * perpendicular to the rip. The gable's top plates and top skin have carried
 * a cut-list NOTE saying their ends are *"plumb-cut (vertical), flush to each
 * corner stud's face — not square to the rip"* since long before the
 * geometry did any such thing: the note described the cut and the drawing
 * showed a square end. This is the shape the note was always describing.
 *
 * A board sloped at angle θ and cut plumb is a PARALLELOGRAM: both long
 * edges follow the rake, both ends are vertical, and its vertical height is
 * the board's perpendicular thickness divided by cos θ — which is why
 * `verticalThicknessIn` is a separate argument rather than the thickness
 * itself. Getting that one division wrong is what left a gable's top plate
 * running into the skin above it, twice.
 *
 * Corners come back in perimeter order starting at the top of the low end,
 * which is the order `describeBraceEndCuts` reads to report both end cuts —
 * so a board built this way describes itself as *plumb* on the cut list
 * without anybody writing the word.
 */
export function plumbEndedSlopedBoardCornersIn(
  lowXIn: number,
  lowTopZIn: number,
  highXIn: number,
  highTopZIn: number,
  verticalThicknessIn: number,
): [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D] {
  return [
    { xIn: lowXIn, zIn: lowTopZIn },
    { xIn: highXIn, zIn: highTopZIn },
    { xIn: highXIn, zIn: highTopZIn - verticalThicknessIn },
    { xIn: lowXIn, zIn: lowTopZIn - verticalThicknessIn },
  ];
}

/* ──────────────────────────────────────────────────────────────────────────
   RING GIRTS — B31, 2026-11-06.

   > *"Might be a misunderstanding as to what a ring Girt is - instead of two
   > 2x4s with a 2x6 between them (wall blocking girt), there is a rectangle of
   > 2x4s that make a "ring" that holds the straw in place. The four 2x4s that
   > make the ring are on edge (when looking at an installed wall). For a 4'
   > panel, ring girts have 4 2x4s; two 45" pieces and two 12.5" pieces"*
   > — Tommy, 2026-11-05, correcting a model of mine that had it as a curved
   > member. It is a rectangle, not an arc.

   His two numbers are the whole geometry, and they check out on a 48 x 15.5
   panel without being told to:

   - **45in** is the clear span between the two stud doubles' inner faces,
     48 - 2 x 1.5.
   - **12.5in** is the panel depth less the two long rails those short pieces
     fit BETWEEN, 15.5 - 2 x 1.5.

   So the ring's outer rectangle is 45 x 15.5 in plan, every piece 1.5in
   through its own plane and 3.5in tall — *"on edge (when looking at an
   installed wall)"*.

   ⚠ **A ring has NO web and NO blocking.** It IS the infill: it is what holds
   the straw. A bar-and-something row has a bearing ledge because something
   rests on it; nothing rests on a ring.
   ────────────────────────────────────────────────────────────────────────── */

/**
 * Half a girt row's own height, which is what a brace's low point rides.
 *
 * ⚠ **A ring's top face is 1in higher than a bar's**, and that is the single
 * number that would be wrong everywhere if this were duplicated. A bar is
 * rolled hotdog — 1.5in tall, so its top face is 0.75in above the row centre.
 * A ring member stands on edge — 3.5in tall, so its top face is 1.75in above
 * the same centre. His 2026-10-13 rule is that *"the brace low point rides the
 * girt bar TOP face"*, so every diagonal in a ring-girted panel sits 1in
 * higher than the same diagonal in a bar-girted one, and the angle follows.
 */
export function girtHalfHeightIn(style: GirtStyle): number {
  return style === "ring" ? PLATE_2X4_WIDTH_IN / 2 : PLATE_2X4_THICKNESS_IN / 2;
}

/** Every ring-girt member's id starts with this. Read by the fastener model,
 * which counts his 3.5in #10s per RING rather than per board — see
 * `RING_GIRT_SCREWS_PER_RING`. */
export const RING_GIRT_ID_PREFIX = "ring_girt_";

/**
 * ⚠ **His count, and it is per RING, not per board.**
 *
 * > *"4 3.5" #10 screws hold each corner of the 4 pieces of the ring Girt.
 * > Each of the 4 places where the girt touches flush against the frame each
 * > get 3 of the same screws."*
 *
 * 4 corners x 4 + 4 frame contacts x 3 = 28. The four frame contacts are the
 * four ENDS of the two long rails, landing on the two stud doubles.
 */
export const RING_GIRT_CORNER_SCREWS = 4;
export const RING_GIRT_FRAME_SCREWS = 3;
export const RING_GIRT_SCREWS_PER_RING = RING_GIRT_CORNER_SCREWS * 4 + RING_GIRT_FRAME_SCREWS * 4;

/** Split `[fromIn, toIn]` by the spans something else already occupies,
 * dropping any remainder too short to be a board. */
export function clearRunsIn(fromIn: number, toIn: number, occupied: readonly [number, number][]): [number, number][] {
  const runs: [number, number][] = [];
  let cursor = fromIn;
  for (const [start, end] of [...occupied].sort((a, b) => a[0] - b[0])) {
    if (start > cursor + 1e-9) runs.push([cursor, Math.min(start, toIn)]);
    cursor = Math.max(cursor, end);
    if (cursor >= toIn) break;
  }
  if (cursor < toIn - 1e-9) runs.push([cursor, toIn]);
  return runs.filter(([a, b]) => b - a > 1e-9);
}

/** One board of a ring lying on edge and spanning the panel's width. */
function ringBoardAlongX(
  memberId: string,
  fromXIn: number,
  toXIn: number,
  yIn: number,
  zIn: number,
  notes: string,
): PanelMember {
  return {
    memberId,
    material: "dimensional_lumber",
    speciesGrade: LUMBER_SPECIES_GRADE,
    plySpec: null,
    nominalSize: "2x4",
    actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: toXIn - fromXIn },
    /* "horizontal" at 0deg is the one case `memberBoxSizeIn` documents as
       "on edge, spanning X", and it had no user until ring girts. */
    orientation: "horizontal",
    position: { xIn: fromXIn, yIn, zIn, rotationDeg: 0 },
    role: "girt",
    qty: 1,
    notes,
  };
}

/** The two faces a ring's rails lie on, and where the tie behind each one
 * sits. Named once because the cut pass has to find a rail it did not place. */
function ringFaces(depthIn: number): readonly { face: "ext" | "int"; railYIn: number; tieYIn: number }[] {
  return [
    { face: "ext", railYIn: 0, tieYIn: PLATE_2X4_THICKNESS_IN },
    { face: "int", railYIn: depthIn - PLATE_2X4_THICKNESS_IN, tieYIn: depthIn - 2 * PLATE_2X4_THICKNESS_IN },
  ];
}

function faceLabelFor(face: "ext" | "int"): string {
  return face === "ext" ? "exterior" : "interior";
}

/**
 * One ring girt: four 2x4s on edge making a rectangle.
 *
 * ⚠ **The rails come out WHOLE, even when something stands in one.** Cutting
 * them is `cutRingGirtsAroundVerticals`, run over the finished panel, and it
 * cannot be done here: his rule is about *"anything perfectly vertical that
 * overlaps each girt"*, and half of those verticals do not exist yet when the
 * girts are built. A panel's own centre nailers do, but the Vertical Nailer
 * overlay, a brace pattern's additions and anything a user stands up in the
 * panel editor are all added AFTER the base panel. A list of spans handed in
 * here could only ever cover the ones this file knows about — which is how the
 * optional nailer came to be threaded through two builders by hand in B31, and
 * how the next one would have been missed again.
 */
export function buildRingGirtRow(
  row: number,
  rowCount: number,
  centerZIn: number,
  widthIn: number,
  depthIn: number,
  /** The x window the ring is framed inside — see `buildGirtRows`. A ring is
   *  a RECTANGLE, so one window is the only thing it can take: it cannot give
   *  its exterior rail a different x from its interior one the way two
   *  separate wythe posts can. */
  spanFromXIn = 0,
  spanToXIn = widthIn,
): PanelMember[] {
  const members: PanelMember[] = [];
  const zIn = centerZIn - PLATE_2X4_WIDTH_IN / 2;
  const innerLeftXIn = spanFromXIn + PLATE_2X4_THICKNESS_IN;
  const innerRightXIn = spanToXIn - PLATE_2X4_THICKNESS_IN;
  const railLengthIn = innerRightXIn - innerLeftXIn;
  const shortLengthIn = depthIn - 2 * PLATE_2X4_THICKNESS_IN;
  if (railLengthIn <= 0 || shortLengthIn <= 0) return members;

  for (const { face, railYIn } of ringFaces(depthIn)) {
    members.push(
      ringBoardAlongX(
        `${RING_GIRT_ID_PREFIX}${row}_${face}_rail`,
        innerLeftXIn,
        innerRightXIn,
        railYIn,
        zIn,
        `ring girt ${row} of ${rowCount}, ${faceLabelFor(face)} rail — on edge, stud face to stud face`,
      ),
    );
  }

  for (const [side, xIn] of [
    ["left", innerLeftXIn],
    ["right", innerRightXIn - PLATE_2X4_THICKNESS_IN],
  ] as const) {
    members.push({
      memberId: `${RING_GIRT_ID_PREFIX}${row}_${side}_end`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: shortLengthIn },
      /* "horizontal" at 90deg: on edge, spanning Y — the same case the square
         bale panel's own blocking girts already use. */
      orientation: "horizontal",
      position: { xIn, yIn: PLATE_2X4_THICKNESS_IN, zIn, rotationDeg: 90 },
      role: "girt",
      qty: 1,
      notes: `ring girt ${row} of ${rowCount}, ${side} end — on edge, fitted between the two rails against the ${side} stud double`,
    });
  }

  return members;
}

/** An axis-aligned box in panel space, for the one question the cut pass asks. */
interface MemberBoxIn {
  xFromIn: number;
  xToIn: number;
  yFromIn: number;
  yToIn: number;
  zFromIn: number;
  zToIn: number;
}

export function memberBoxIn(member: PanelMember): MemberBoxIn {
  const box = memberBoxSizeIn(member);
  const { xIn, yIn, zIn } = member.position;
  return {
    xFromIn: xIn,
    xToIn: xIn + box.xIn,
    yFromIn: yIn,
    yToIn: yIn + box.yIn,
    zFromIn: zIn,
    zToIn: zIn + box.zIn,
  };
}

/** Whether `runs` fall short of covering `[fromIn, toIn]` whole — i.e.
 * whether something was actually in the way. ⚠ NOT `blocking.length > 0`: a
 * corner stud shares a rail's depth band at every girt row and never touches
 * the rail's run, so counting candidates instead of cuts named every tie
 * `_tie_1` on a panel where nothing had been cut at all. */
function runsAreCut(runs: readonly [number, number][], fromIn: number, toIn: number): boolean {
  return runs.length !== 1 || runs[0]![0] > fromIn + 1e-9 || runs[0]![1] < toIn - 1e-9;
}

/** Does this box share real volume with the slab `[yFrom, yTo] x [zFrom, zTo]`
 * at any x? Touching faces are not an overlap. */
function boxCrossesSlab(box: MemberBoxIn, yFromIn: number, yToIn: number, zFromIn: number, zToIn: number): boolean {
  const overlaps = (aFrom: number, aTo: number, bFrom: number, bTo: number) =>
    Math.min(aTo, bTo) - Math.max(aFrom, bFrom) > 1e-9;
  return overlaps(box.yFromIn, box.yToIn, yFromIn, yToIn) && overlaps(box.zFromIn, box.zToIn, zFromIn, zToIn);
}

/**
 * His cut-and-tie, applied to a finished panel: every ring rail is cut around
 * anything perfectly vertical standing in it, and a separate piece behind it
 * closes the ring again.
 *
 * > *"When there is an overlap that ringer needs that overlap to be cut out
 * > and another piece added behind it. This applies to only anything perfectly
 * > vertical that overlaps each girt."* — Tommy, 2026-11-06, generalising the
 * > two-nailer case he had sketched the day before: *"The Gert is made with
 * > the part that would overlap the vertical nailer cut out and a different
 * > 42" 2x4 is inside now. Two pretty loose pieces and seals them together."*
 *
 * ⚠ **"Perfectly vertical" is the whole test, and it is `orientation ===
 * "vertical"`.** A diagonal is not perfectly vertical, so a brace crossing a
 * ring is NOT cut around — it is left to be reported as an overlap, which is
 * what he asked for while that collision is undecided: *"As long as the review
 * log says when things are overlapping, I think it's fine for now."* Plates,
 * bars, webs and a ring's own boards are not vertical either.
 *
 * ⚠ **42in is not a magic number: it is the span between the INSIDE faces of
 * the ring's own two short pieces** (3 to widthIn − 3 on a 48in panel). The
 * tie butts against them at both ends, so the ring closes on itself again.
 * ONE tie closes a face however many pieces the rail was cut into — which is
 * what his sketch of two nailers shows.
 *
 * ⚠ **It only clears because a vertical LIES FLAT** (B30). The tie sits at
 * 1.5–3in of depth, directly behind the rail it repairs, so screws pass
 * straight through it and it seals the straw. A board stood on edge reaches
 * 3.5in and would run through the tie as well; that case is cut rather than
 * overlapped, and says so on the part, because nobody has specified how a ring
 * closes around one.
 *
 * ⚠ **Idempotent on purpose.** It rebuilds each face's rail from the ring's own
 * two END pieces rather than trusting whatever rail it finds, so running it
 * twice — which `buildPanelFromRecipe` does, over a base panel that has already
 * been through it — cuts the same panel the same way.
 *
 * ⚠ **What is NOT specified, and is therefore not invented: how the tie is
 * fastened.** His screw count covers the ring's own 4 corners and its 4
 * landings on the frame. A tie adds lap joints nobody has given a number for,
 * so they are carried at zero and called out rather than guessed at — see
 * `RING_GIRT_SCREWS_PER_RING`.
 */
export function cutRingGirtsAroundVerticals(members: readonly PanelMember[], depthIn: number): PanelMember[] {
  const isRingEnd = (memberId: string) => memberId.startsWith(RING_GIRT_ID_PREFIX) && /_(left|right)_end$/.test(memberId);
  const ends = members.filter((m) => isRingEnd(m.memberId));
  if (ends.length === 0) return [...members];

  const verticalBoxes = members.filter((m) => m.orientation === "vertical").map(memberBoxIn);

  /* Every ring row, found by its two END pieces: their x positions give the
     rail's run and their z gives the row's height. Nothing is read off the
     rails themselves, which is what makes a second pass harmless. */
  const rows = new Map<number, { leftXIn?: number; rightXIn?: number; zIn: number }>();
  for (const end of ends) {
    const match = /(\d+)_(left|right)_end$/.exec(end.memberId);
    if (!match) continue;
    const row = Number(match[1]);
    const entry = rows.get(row) ?? { zIn: end.position.zIn };
    if (match[2] === "left") entry.leftXIn = end.position.xIn;
    else entry.rightXIn = end.position.xIn + PLATE_2X4_THICKNESS_IN;
    rows.set(row, entry);
  }

  const out = members.filter((m) => !m.memberId.startsWith(RING_GIRT_ID_PREFIX) || isRingEnd(m.memberId));
  const rowCount = rows.size;

  for (const [row, { leftXIn, rightXIn, zIn }] of [...rows.entries()].sort((a, b) => a[0] - b[0])) {
    if (leftXIn === undefined || rightXIn === undefined || rightXIn - leftXIn <= 1e-9) continue;
    const railTopZIn = zIn + PLATE_2X4_WIDTH_IN;
    for (const { face, railYIn, tieYIn } of ringFaces(depthIn)) {
      const label = faceLabelFor(face);
      const blockingRail = verticalBoxes
        .filter((b) => boxCrossesSlab(b, railYIn, railYIn + PLATE_2X4_THICKNESS_IN, zIn, railTopZIn))
        .map((b) => [b.xFromIn, b.xToIn] as [number, number]);
      const runs = clearRunsIn(leftXIn, rightXIn, blockingRail);
      const cut = runsAreCut(runs, leftXIn, rightXIn);
      runs.forEach(([fromXIn, toXIn], i) => {
        out.push(
          ringBoardAlongX(
            `${RING_GIRT_ID_PREFIX}${row}_${face}_rail${cut ? `_${i + 1}` : ""}`,
            fromXIn,
            toXIn,
            railYIn,
            zIn,
            cut
              ? `ring girt ${row} of ${rowCount}, ${label} rail piece ${i + 1} of ${runs.length} — cut around the vertical standing in it; the tie behind it closes the ring`
              : `ring girt ${row} of ${rowCount}, ${label} rail — on edge, stud face to stud face`,
          ),
        );
      });
      if (!cut) continue;
      const tieFromIn = leftXIn + PLATE_2X4_THICKNESS_IN;
      const tieToIn = rightXIn - PLATE_2X4_THICKNESS_IN;
      if (tieToIn - tieFromIn <= 1e-9) continue;
      /* A flat vertical stops at 1.5in and leaves the tie's band clear, which
         is the only case his spec covers. One stood ON EDGE reaches 3.5in and
         runs through the tie too: that gets cut rather than overlapped, and
         the note says the ring is not closed there, because how it would close
         is not mine to decide. */
      const blockingTie = verticalBoxes
        .filter((b) => boxCrossesSlab(b, tieYIn, tieYIn + PLATE_2X4_THICKNESS_IN, zIn, railTopZIn))
        .map((b) => [b.xFromIn, b.xToIn] as [number, number]);
      const tieRuns = clearRunsIn(tieFromIn, tieToIn, blockingTie);
      const tieCut = runsAreCut(tieRuns, tieFromIn, tieToIn);
      tieRuns.forEach(([fromXIn, toXIn], i) => {
        out.push(
          ringBoardAlongX(
            `${RING_GIRT_ID_PREFIX}${row}_${face}_tie${tieCut ? `_${i + 1}` : ""}`,
            fromXIn,
            toXIn,
            tieYIn,
            zIn,
            tieCut
              ? `ring girt ${row} of ${rowCount}, ${label} tie piece ${i + 1} of ${tieRuns.length} — a board standing on edge reaches past the rail into the tie's own band, so the tie is broken there and the ring is NOT closed at that board; no spec covers closing it`
              : `ring girt ${row} of ${rowCount}, ${label} tie — a separate piece lapped behind the cut rail, butting the ring's two short pieces, tying the loose rail pieces together and sealing the straw`,
          ),
        );
      });
    }
  }

  return out;
}
