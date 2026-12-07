import type { PanelComponentSchema, PanelMember, PanelSpacePoint2D, SectionSpacePoint2D } from "./componentSchema";
import { LUMBER_SPECIES_GRADE, PLATE_2X4_THICKNESS_IN, PLATE_2X4_WIDTH_IN, SKIN_PLY_SPEC, SKIN_THICKNESS_IN } from "./panelMemberHelpers";

/**
 * FLOOR AND ROOF PANELS — Tommy's spec, given in interview on 2026-10-22.
 *
 * > *"Although I do want trusses modeled, I am talking about straw stuffed roof
 * > panels… Floors and roof panels are actually quite similar, just inclined or
 * > not. Imagine a standard panel, except instead of 2x4 studs, they are
 * > 2x6s."*
 *
 * Every number here is HIS, first-hand, the same standing
 * `fabricationMinPanelWidthIn` has — not researched, not industry-typical.
 * The full write-up with his quotations is in
 * `Claude outputs/floor-roof-panel-spec-2026-10-22.md`.
 *
 * ## The frame
 *
 * Built in the panel's own fabrication frame, which is the wall panel's frame
 * turned on its side — *"just like a standard panel except on its side"*:
 *
 *   X = across the panel's WIDTH   (19 3/16in, the 5-to-the-8ft module)
 *   Y = through the panel's DEPTH  (15.5in, same as a wall)
 *   Z = along the panel's LENGTH   (the span — a wall panel's height)
 *
 * Installed, Z lies flat for a floor and runs up the slope for a roof. Keeping
 * the fabrication frame means the compressor table, the shop drawing and the
 * cut list all describe the panel the way it is actually built, and only the
 * install drawing has to rotate it.
 *
 * ## ⚠ A joist is a PAIR, and the seams double it
 *
 * > *"Top and bottom pair makes one joist… So when the roof or floor panels
 * > are installed, the overall structure is a bunch of double double 2x6s (two
 * > joists together make a double and there's two 2x6s per joist)."*
 *
 * So one panel carries TWO joists — one at each edge — and each joist is two
 * 2x6s, top and bottom: **four 2x6s per panel**. Butt two panels together and
 * the shared seam has four, which is the "double double". This is the single
 * easiest number here to get wrong by a factor of two, and it is what the
 * material list is built on.
 */

/** 2x6 actual dimensions. */
export const JOIST_2X6_THICKNESS_IN = 1.5;
export const JOIST_2X6_WIDTH_IN = 5.5;

/**
 * The field panel: **19 1/4in**, his decision of 2026-10-22.
 *
 * ⚠ **The module exists because of the black diamonds on the plywood.**
 *
 * > *"the goal I had in mind was making 3/4" tounge and groove plywood super
 * > easy to install using the black diamonds on the plywood. Best to sheath
 * > the floor on site to really tie all the panels together."*
 *
 * Sheathing is marked at 19.2in — five to the 8ft — so a seam under a diamond
 * is a seam the crew can nail without measuring. 19.2in is not a fraction
 * anyone cuts, so the question was which side to round to, and both answers
 * cost something. Measured:
 *
 * | width | worst drift from a diamond | closes 8ft | on the 1/8in grid |
 * |-------|---------------------------|------------|-------------------|
 * | 19 3/16 | 1/16in | 1/16in short | no |
 * | **19 1/4** | 1/4in | 1/4in over | **yes** |
 *
 * He chose 19 1/4: *"I'd rather cut small like 19 1/4 and 5 panels later it's
 * a little bigger to absorb that 1/4"."*
 *
 * ⚠ **A quarter inch of drift does not matter here, and that is why the
 * cheaper cut wins.** Every seam between panels is a DOUBLE JOIST — two 2x6s
 * side by side, 3in of nailing surface — so a diamond 1/4in off its seam is
 * still well inside the target. The diamond is a guide, not a tolerance. And
 * 19 1/4 is on the 1/8in grid the whole app works in, which 19 3/16 is not.
 */
export const FLOOR_ROOF_PANEL_WIDTH_IN = 24;

/**
 * ⚠ There is no longer a closer panel, and this is kept at 0 to say so.
 *
 * It existed because four 19 1/4in field panels came to 77in and a fifth had
 * to be 19in to land the run back on 96. At 24in the module divides 8ft
 * exactly — four panels, no drift, nothing to reset — so the closer has
 * nothing left to do.
 */
export const FLOOR_ROOF_RUN_CLOSER_WIDTH_IN = 0;

/**
 * The first and last panel in a run: **as wide as the wall is thick**.
 *
 * > *"The edge panels for floors and roofs still have to be 15.5" because
 * > thata the wall thickness."* — Tommy, 2026-10-23
 *
 * ⚠ This replaces 13.25in (15.5 less a 2.25in structural girt). That
 * subtraction assumed a girt running along the edge panel's length, under a
 * wall parallel to the panels — and he settled that there is no such girt:
 * *"The walls that sit overtop one span of a panel do not need more than the
 * one structural girt at the end."* With the girt gone the reason to narrow
 * the panel went with it, and the edge panel simply carries the wall's full
 * thickness itself.
 *
 * It is a DEFAULT, not a constant of the universe: a building with a
 * different wall depth wants its own number, which is why
 * `planFloorRoofPanelWidthsIn` takes it as an argument.
 */
export const FLOOR_ROOF_EDGE_PANEL_WIDTH_IN = 15.5;

/** Structural girt: 3/4in CDX with a 2x4 at each edge — 2.25in overall. */
export const STRUCTURAL_GIRT_PLY_THICKNESS_IN = 0.75;
export const STRUCTURAL_GIRT_TOTAL_THICKNESS_IN = STRUCTURAL_GIRT_PLY_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
export const STRUCTURAL_GIRT_PLY_SPEC = "3/4in_5ply_CDX";

/** Anti-twist girt: 5/8in OSB web. */
export const ANTI_TWIST_WEB_THICKNESS_IN = 0.625;
export const ANTI_TWIST_WEB_PLY_SPEC = "5/8in_OSB";

/** *"starting every 3' from the structural girt"* — floors only. */
export const BLOCKING_SPACING_IN = 36;
/** *"there are also anti twist osb girts every 5'"* — both. */
export const ANTI_TWIST_SPACING_IN = 60;

export interface FloorRoofPanelOptions {
  kind: "floor" | "roof";
  widthIn: number;
  depthIn: number;
  /** The span, along Z. */
  lengthIn: number;
  /**
   * Which ends carry a structural girt.
   *
   * > *"only on exterior ends where panel walls are above."*
   *
   * So this is NOT automatic at both ends — a floor panel gets one only where
   * a wall actually lands on it, and a roof panel never gets one at all
   * (*"the roof panels do not need a structural girt, their weight should be
   * on both the inner and outer wyth of the wall panel"*).
   *
   * ⚠ Each listed end carries a **PAIR** of girts since B23 — one under each
   * toe-up board — not one. See `wallBearingGirtStationsIn`.
   */
  structuralGirtEnds?: ("start" | "end")[];
  /**
   * ⚠ Extra structural girts at arbitrary positions along the span, for
   * where a COLUMN lands on this panel.
   *
   * > *"When a column panel is resting on a floor box, that floor box also
   * > needs a couple extra structural pieces such as more structural girts,
   * > one under each side of the panel resting above it."* — Tommy,
   * > 2026-10-23
   *
   * Each number is the distance along the span to a girt's near face. The
   * caller works out where a column's two sides fall — see
   * `columnBearingGirtPositionsIn` — because only the caller knows where the
   * columns are.
   */
  extraStructuralGirtsAtIn?: number[];
  /**
   * ⚠ The roof's pitch, which PLUMB-CUTS THE PANEL'S TALL END.
   *
   * > *"The tall end of a roof panel should be plumb cut with a vertical
   * > structural top plate, and the bottom of it should meet flush with the
   * > entire wall depth and the rest should go plumb cut vertically. This
   * > makes for easy membrane application when it looks like a monopoly
   * > house — meets the interior wall and exterior wall continues up and
   * > cover."* — Tommy, 2026-10-29
   *
   * Omitted (or 0) the panel is cut square at both ends, which is what a
   * FLOOR wants and what a roof panel got before this existed. A floor
   * ignores it outright.
   */
  pitchIn12?: number;
  /**
   * ⚠ How much LEVEL BEARING the tall end needs — the wall depth.
   *
   * > *"I want the 3.5in edge in the pic be equal to the wall depth, 15.5in"*
   * > — Tommy, 2026-10-29, of the horizontal bottom plate on his older
   * > SketchUp panel.
   *
   * The panel's underside runs at the roof's pitch and a wall's top plate is
   * level, so the two cannot meet across 15 1/2in without something giving.
   * This asks for the WEDGE: a triangular bearing boot under the tall end,
   * level on the bottom, plumb on the outside, closed above by the panel's
   * own sloped underside. Nothing is cut.
   *
   * ⚠ **The alternative was to NOTCH the seat up into the panel, and it
   * was rejected on the numbers.** At 4:12 a 15 1/2in level seat is 4.90in
   * measured perpendicular — 31.6% of the panel's depth, past the NDS d/4
   * end-notch limit, and it leaves 0.60in of the bottom 2x6 chord. The wedge
   * costs only height: the plumb face grows from `depth/cos` to
   * `depth/cos + seat x tan`, 16 3/8in to 21 1/2in at 4:12. *"Let's go with
   * wedge. Make the roof taller."*
   *
   * 0 or omitted builds no wedge, which is what a tall end with no wall or
   * beam under it wants.
   */
  bearingSeatDepthIn?: number;
  /**
   * ⚠⚠ **WHAT THE TALL END ACTUALLY BEARS ON — and the wedge above is
   * only right for one of the two answers.**
   *
   * `"level"` (the default, and today's behaviour everywhere) is a ridge beam
   * or a gable peak: a level bearing under a sloped underside, so something
   * has to give and `bearingSeatDepthIn` builds the wedge that gives it.
   *
   * `"sloped"` is a wall carrying a CROSS-TILTED ROW, whose top plate is
   * already inclined at the roof's own pitch to receive the panel —
   * *"an inclined top plate sloped to receive the roof panels"*. Bearing is
   * flush across the full wall depth by construction, so a wedge there does
   * not help: it replaces a flush face with a level one and stands the panel
   * OFF its own bearing.
   *
   * ⚠ **The ring roof got this right by not asking for a seat at all**
   * (`buildTaperedPanelMembers` calls `plumbEndCut` without one), and a SHED
   * deck roof got it wrong for as long as it has existed — filed as its own
   * task on 2026-12-01 and measured on 2026-12-07:
   *
   * ⚠⚠ **AND IT IS NOT AN APPROXIMATE CLASH, IT IS AN EXACT ONE.** The
   * wedge is precisely the triangle between the panel's sloped underside and
   * a level plane across the wall depth: it hangs `seat x tan` below the
   * underside at the exterior face and feathers to nothing at the interior
   * one. The inclined top plate falls `depth x tan` over the same depth —
   * and `bearingSeatDepthIn` IS the wall depth, so those two are the SAME
   * NUMBER:
   *
   * | pitch | the wedge's drop at the exterior face | the plate's own fall |
   * |---|---|---|
   * | 2:12 | 2.583in | 2.583in |
   * | 4:12 | **5.167in** | **5.167in** |
   * | 8:12 | 10.333in | 10.333in |
   * | 12:12 | 15.500in | 15.500in |
   *
   * So the wedge occupies **exactly** the volume the inclined plate occupies.
   * That is what makes it right at a ridge (where the bearing really is
   * level, and the wedge is the only thing that can meet it) and a total
   * interference on a shed — 15 1/2in deep at 12:12, the whole wall.
   *
   * ⚠ **This had to be a SECOND field rather than setting the seat to 0**,
   * because `bearingSeatDepthIn` builds BOTH the tall end's wedge and the
   * EAVE's bird's mouth (`eaveCut` reads the same number). Zeroing it to drop
   * the wedge would have taken the eave seat with it, which every roof wants.
   */
  tallEndBearing?: "level" | "sloped";
  /**
   * ⚠ **BANDS ALONG THE SPAN THAT A GIRT MUST NOT LAND IN — the roof
   * bracing's boards.**
   *
   * > *"can we continue to keep the hard rule of girts must be placed every
   * > 3 ft or less, but also place them in away where they do not interfere
   * > with the braces"* — Tommy, 2026-11-21
   *
   * Each pair is `[fromIn, toIn]` along Z. A girt runs the panel's whole
   * depth and width, so it crosses a diagonal brace wherever its own z-band
   * overlaps the brace's — which makes the brace's bounding band in Z
   * exactly the thing to dodge. `roofBraceGirtAvoidBandsIn` builds the list
   * from the BOARDS rather than from the figure, so it cannot drift from what
   * is really in the panel.
   *
   * ⚠ **Left out or empty, nothing moves**: every station lands on
   * `datum + k * spacing` exactly as it did before this existed, which is what
   * every FLOOR panel and every unbraced roof panel in the app still gets.
   * See `planFloorRoofGirtStationsIn`.
   */
  avoidGirtZBandsIn?: readonly (readonly [number, number])[];
  /**
   * ⚠ **EXPLICIT ANTI-TWIST GIRT STATIONS, which REPLACE the spacing rule
   * for this panel** — each number is a girt's NEAR face along the span.
   *
   * > *"Can we do both the zig zag and OSB girts every 5' or less?"* ...
   * > *"Equal bays sounds great"* — Tommy, 2026-11-22
   *
   * The roof zigzag needs its girts ON its bay boundaries, so the bracing
   * works out where they go and hands them here rather than the panel
   * striding them from a datum and the figure dodging whatever it finds.
   * `planRoofZigzag` is what produces them, and it divides the clear band
   * into EQUAL bays under his 5ft maximum.
   *
   * ⚠ **Given, the dodge does not run at all**: there is nothing to dodge,
   * because an odd traverse count already keeps every diagonal off every
   * girt. `shiftedCount` and `crossesBraceCount` both come out 0, which is a
   * true report rather than a suppressed one.
   *
   * ⚠ **Left out, nothing changes**: every floor panel, and any roof panel
   * whose run refuses to be braced, still strides from the datum exactly as
   * before. A station outside the lid is dropped here the same way the
   * stride's would be, so a caller cannot push a girt into an end lid.
   */
  girtStationsIn?: readonly number[];
  /**
   * ⚠ **A MITRED SPAN END — the panel cut on an angle IN PLAN, so the deck
   * stops at the building instead of at its bounding box.**
   *
   * > *"can we have the roof be basically cut to fit the raised octagon gable
   * > perimeter?"* — Tommy, 2026-11-15, choosing mitred ends over a stepped
   * > edge or a volunteer overhang, and asking for the floor to match.
   *
   * Each number is how far this panel is **pulled back** from its full
   * `lengthIn` rectangle at one corner, measured along Z. `near` is the
   * panel's `x = 0` edge and `far` its `x = widthIn` edge, so a pair that
   * differs is a sloped cut and a pair that matches is a square one set back.
   * All four zero — or the whole field absent — is the rectangle every deck
   * panel was before this existed, which is what a BOX building still gets.
   *
   * ⚠ **`lengthIn` stays the panel's full ENVELOPE along Z**, the same
   * convention the plumb end cut already follows: the 3D placement, the
   * sheathing module and the run arithmetic all measure the envelope, and
   * only the parts inside it move. What the shop cuts to is
   * `floorRoofPanelCutLengthIn`, the long point.
   *
   * ⚠ **HOW THE END IS MADE — his answers of 2026-11-15, both of them
   * decisions I refused to guess at:**
   *
   * > *joist bevelled to meet the rim flush* — so each of the two joists is
   * > cut to its OWN length at the plan angle, and they differ by the width
   * > of the panel times the cut's slope. No notching, no square joist with
   * > a scribed rim.
   *
   * > *one bevelled board* for the end lid — so a mitred lid's 2x4 face
   * > turns to run ALONG the cut line instead of stepping across the width
   * > in 3 1/2in jumps. On a 48in panel over a 45° facet that is five long
   * > boards rather than fourteen short ones, which is the "fewest parts,
   * > one angled rip" he picked.
   *
   * ⚠ **A MITRE AND A ROOF'S OWN END CUTS CANNOT BOTH BE DRAWN YET, and
   * that is refused rather than approximated.** The plumb tall end and the
   * eave are cuts in the Y-Z plane (`sectionCornersIn`); a mitre is a cut in
   * the X-Z plane (`trapezoidCornersIn`); `MemberPosition` says in its own
   * doc comment that those two are mutually exclusive, because a member
   * carrying both renders as whichever is checked first. Composing them
   * needs a general polyhedron, so `buildFloorRoofPanelMembers` refuses the
   * combination out loud. The FLOOR, whose ends are plain lids, is built.
   */
  mitreIn?: FloorRoofPanelMitre;
}

/* ⚠ `FloorRoofPanelMitre` and `NO_FLOOR_ROOF_MITRE` MOVED to their own leaf
   module on 2026-11-18 and are re-exported here, so no caller has to know.
   `roofPlanMitre.ts` needs both and this module imports IT — see that file's
   own note, and `AGENTS.md` on the import cycle that took the dev server down
   while all three gates passed. */
import { NO_FLOOR_ROOF_MITRE, type FloorRoofPanelMitre } from "./floorRoofPanelMitreTypes";
import { applyRoofPlanMitre } from "./roofPlanMitre";
import { planRoofMitreEndPlates } from "./roofMitreEndPlate";
export { NO_FLOOR_ROOF_MITRE, type FloorRoofPanelMitre };

/**
 * True when this panel really is cut on an angle somewhere.
 *
 * ⚠ **A mitre of all zeros is NOT a mitre**, and that matters beyond tidiness:
 * every rectangle building would otherwise take the mitred code path, change
 * its group key, and rebuild parts that are supposed to be byte-identical.
 */
export function hasFloorRoofMitre(o: FloorRoofPanelOptions): boolean {
  const m = o.mitreIn;
  if (!m) return false;
  return (
    Math.abs(m.startNearIn) > 1e-9 ||
    Math.abs(m.startFarIn) > 1e-9 ||
    Math.abs(m.endNearIn) > 1e-9 ||
    Math.abs(m.endFarIn) > 1e-9
  );
}

/**
 * Where the panel's material starts and ends along Z, at one position across
 * its width.
 *
 * ⚠ **Linear across the width, and that is only honest because the deck run
 * has been split at every corner of the building** — see
 * `deckRunSplitPointsIn` in the geometry package. Between two corners the
 * outline is a straight line; a panel straddling a corner would need a
 * five-sided end, and this function would quietly describe a trapezoid
 * instead, cutting inside the wall at that corner.
 */
export function floorRoofMitreZRangeIn(o: FloorRoofPanelOptions, xIn: number): { startIn: number; endIn: number } {
  const m = o.mitreIn;
  if (!m) return { startIn: 0, endIn: o.lengthIn };
  /* Clamped so a member reaching a hair past an edge reads that edge's own
     cut rather than extrapolating the line beyond the panel. */
  const t = o.widthIn > 0 ? Math.min(Math.max(xIn / o.widthIn, 0), 1) : 0;
  return {
    startIn: m.startNearIn + t * (m.startFarIn - m.startNearIn),
    endIn: o.lengthIn - (m.endNearIn + t * (m.endFarIn - m.endNearIn)),
  };
}

/**
 * The longest this panel is along Z — its **long point**, which is the number
 * the shop measures to before swinging the saw over, exactly as a plumb-cut
 * joist's `actualDimsIn.lengthIn` already is.
 */
export function floorRoofPanelCutLengthIn(o: FloorRoofPanelOptions): number {
  const near = floorRoofMitreZRangeIn(o, 0);
  const far = floorRoofMitreZRangeIn(o, o.widthIn);
  return Math.max(near.endIn - near.startIn, far.endIn - far.startIn);
}

/**
 * The plan angle of one mitred end, in degrees off square — the number that
 * goes on the shop sheet and that the saw is set to. 0 is a square cut.
 */
export function floorRoofMitreAngleDeg(o: FloorRoofPanelOptions, atEnd: "start" | "end"): number {
  const m = o.mitreIn;
  if (!m || !(o.widthIn > 0)) return 0;
  const riseIn = atEnd === "start" ? m.startFarIn - m.startNearIn : m.endFarIn - m.endNearIn;
  return (Math.atan2(Math.abs(riseIn), o.widthIn) * 180) / Math.PI;
}

/**
 * The tall end's plumb cut, or null when there is nothing to cut.
 *
 * ⚠ **The TOP face is the long point, and the underside is the short one.**
 * That is the same cut a rafter gets at a ridge, and it follows from the
 * panel leaning uphill: travelling up the panel gains height, so the top
 * edge reaches a given vertical plane only after running further along the
 * panel than the bottom edge did.
 *
 * ⚠ **`lengthIn` stays the TOP face's span**, so the roof's outer surface
 * still runs exactly eave-to-ridge and two planes of a gable still meet on
 * the ridge with neither a gap nor an overlap. It is the underside that
 * pulls back, which is where the wall or the ridge beam is — and because the
 * cut is plumb, that underside still bears across the whole wall depth and
 * terminates on the wall's exterior face, which is his *"meet flush with the
 * entire wall depth"*.
 *
 * ⚠ **Member Y runs DOWNWARD once the panel is installed** — y=0 is the
 * panel's TOP face and y=depthIn its underside. That is not a choice made
 * here: `Building3DView` tips the panel with `rotation={[PI/2 - tilt, 0, 0]}`,
 * which sends member-Y to world (0, -cos tilt, sin tilt). Getting this
 * backwards would cut the bevel the wrong way and still look plausible.
 */
export interface PlumbEndCut {
  tan: number;
  sin: number;
  cos: number;
  /** How much further the top face runs than the underside. */
  bevelIn: number;
  /** The plumb face's real cut height — the panel AND its bearing wedge. */
  plumbHeightIn: number;
  tiltDeg: number;
  /** The level bearing the wedge provides; 0 when there is no wedge. */
  seatIn: number;
  /** How far through the depth the wedge reaches, at the plumb face. */
  wedgeBottomYIn: number;
  /**
   * ⚠ Where the assembly's LEVEL bottom crosses a plane set back by
   * `perpendicularIn`, as a depth.
   *
   * A line at constant depth is parallel to the PANEL, not to the ground, so
   * cutting the plate's bottom at one depth would leave it riding the pitch
   * instead of sitting on the plate. Each plane through the assembly meets
   * the level bottom a little higher up than the one outside it, by
   * `perpendicular x sin`.
   */
  levelBottomYIn: (perpendicularIn: number) => number;
  /** A plumb edge's real cut length, at a given set-back. */
  plumbEdgeHeightIn: (perpendicularIn: number) => number;
  atEnd: "start" | "end";
  /** +1 at the tall end, -1 at the eave: which way "further into the panel"
   * runs along the span. Every set-back and every wedge corner needs it. */
  dir: number;
  /** Where the panel's outer end face sits, at a given depth. */
  outerAtYIn: (yIn: number) => number;
  /** A plane parallel to it, set back by a perpendicular thickness. */
  setBackAtYIn: (yIn: number, perpendicularIn: number) => number;
}

export function plumbEndCut(o: FloorRoofPanelOptions, atEnd: "start" | "end" = "end"): PlumbEndCut | null {
  const pitchIn12 = o.pitchIn12;
  if (o.kind !== "roof" || pitchIn12 === undefined || !(pitchIn12 > 0)) return null;
  const tan = pitchIn12 / 12;
  const hyp = Math.hypot(12, pitchIn12);
  const cos = 12 / hyp;
  const sin = pitchIn12 / hyp;
  /**
   * ⚠ **BOTH ENDS ARE PLUMB, AND THEY LEAN OPPOSITE WAYS.**
   *
   * > *"The roof panel bottom edges still are just squared off and not
   * > correct."* — Tommy, 2026-10-30
   *
   * At the TALL end the long point is the TOP: travelling up the panel gains
   * height, so the top edge reaches a given vertical plane only after
   * running further along the panel than the bottom edge did. At the EAVE
   * the same fact runs the other way and the long point is the UNDERSIDE —
   * which is exactly the fascia cut on a rafter tail. A single formula for
   * both would have one of them backwards, and it would still look
   * plausible.
   *
   * The eave's plumb plane is placed so the UNDERSIDE reaches z = 0: the
   * underside is what bears, and letting the top keep z = 0 instead would
   * push the underside to a negative span.
   */
  const dir = atEnd === "end" ? 1 : -1;
  const baseZIn = atEnd === "end" ? o.lengthIn : o.depthIn * tan;
  const outerAtYIn = (yIn: number) => baseZIn - yIn * tan;
  /* ⚠ **THE BEARING SEAT IS THE TALL END'S ALONE**, and trying to mirror it
     is what forced this comment.

     The two voids are not mirror images. At the tall end the underside
     rises AWAY from the wall going outward, so the void over the plate is
     thickest at the exterior face and the plate reaches down over it. At the
     eave the underside rises INWARD, so the void grows away from the plate
     and the thick end is 15 1/2in inside the building — a different shape
     with its vertical face on the other side. His seat spec was the tall
     end's: *"the bottom of it should meet flush with the entire wall depth"*
     (2026-10-29), and the eave already has his earlier L-plate cap, whose
     seat is *"cut off square"* by exactly the pitch.

     So the eave gets the PLUMB CUT he asked for on 2026-10-30 — *"the roof
     panel bottom edges still are just squared off and not correct"* — and
     its plate stops at the panel's underside rather than hanging below it. */
  /* ⚠ The wedge belongs to a LEVEL tall-end bearing only — see
     `tallEndBearing`. On a sloped bearing (a wall carrying a cross-tilted row,
     whose top plate is already inclined at the pitch) it would stand the panel
     off a face it already meets flush. */
  const tallEndIsLevel = (o.tallEndBearing ?? "level") === "level";
  const seatIn =
    atEnd === "end" && tallEndIsLevel ? Math.max(0, o.bearingSeatDepthIn ?? 0) : 0;
  return {
    tan,
    sin,
    cos,
    bevelIn: o.depthIn * tan,
    /* ⚠ Panel PLUS wedge. Cutting this to the panel alone would leave the
       wedge's outer face bare, which is the one face the exterior wall laps
       over. */
    plumbHeightIn: o.depthIn / cos + seatIn * tan,
    tiltDeg: (Math.atan2(pitchIn12, 12) * 180) / Math.PI,
    seatIn,
    /* ⚠ Stepping DOWN the plumb face by a vertical `seat x tan` moves
       `seat x sin` through the panel's depth, not `seat x tan`: the plumb
       face leans against the depth axis, so a vertical drop is not a depth
       of the same size. */
    wedgeBottomYIn: o.depthIn + seatIn * sin,
    /* No wedge means no level bottom to find: the plate simply stops flush
       with the panel's underside, parallel to it, as it always did. */
    /* ⚠ The per-plane step MIRRORS with the end. Each plane further into
       the panel meets the level bottom at a different depth, and which way
       depends on which way "into the panel" leans — away from the plumb
       face at the tall end, toward it at the eave. Holding it at one sign
       left the eave plate's bottom 1/2in out of level, which is a plate
       bearing on a line instead of a face. */
    levelBottomYIn: (perpendicularIn: number) =>
      seatIn > 0 ? o.depthIn + seatIn * sin - dir * perpendicularIn * sin : o.depthIn,
    plumbEdgeHeightIn: (perpendicularIn: number) =>
      (seatIn > 0 ? o.depthIn + seatIn * sin - dir * perpendicularIn * sin : o.depthIn) / cos,
    outerAtYIn,
    /* ⚠ A thickness measured PERPENDICULAR to a plumb face is longer than
       that along the span, by 1/cos — the same reason the plate itself is
       taller than the panel is deep. Subtracting the raw thickness would
       leave the parts not quite meeting. */
    atEnd,
    dir,
    setBackAtYIn: (yIn: number, perpendicularIn: number) => outerAtYIn(yIn) - dir * (perpendicularIn / cos),
  };
}

/**
 * ⚠ **THE PANEL'S SILHOUETTE, so the box views draw the SAME SHAPE the
 * framed view does.**
 *
 * > *"on these box and membrane views, the roof panel is not the same shape
 * > as the 3d frames, it doesn't land right and is squared off wrong"* —
 * > Tommy, 2026-10-31
 *
 * The simplified views drew a plain box from the panel's three outside
 * dimensions. That was true while a roof panel WAS a box; it stopped being
 * one when the ends became plumb cuts, the tall end grew a bearing wedge and
 * the eave gained a seat. A box of the same extents sticks up past the
 * plumb faces at the corners the cuts removed — the *"weird inclined toe
 * up"* — and buries itself in the wall at the other.
 *
 * Six corners, walked as one closed loop in the panel's own (depth, span):
 *
 *   (0, 0)            the top face at the eave
 *   (0, length)       the top face at the tall end
 *   (yA, ...)         down the tall plumb face, past the wedge
 *   (depth, zB)       the wedge's tip, back on the underside
 *   (depth, ...)      along the underside to the eave's heel
 *   (seatY, ...)      along the level seat, out to the fascia's foot
 *
 * A FLOOR, or a roof with no pitch, has none of those features and this
 * returns its plain rectangle — so one code path serves both and the box
 * view cannot drift from the framed one again.
 */
export function floorRoofPanelOutlineSection(options: FloorRoofPanelOptions): SectionSpacePoint2D[] {
  const o = options;
  const plumb = plumbEndCut(o, "end");
  const eave = eaveCut(o);
  if (!plumb) {
    return [
      { yIn: 0, zIn: 0 },
      { yIn: 0, zIn: o.lengthIn },
      { yIn: o.depthIn, zIn: o.lengthIn },
      { yIn: o.depthIn, zIn: 0 },
    ];
  }

  const yA = plumb.wedgeBottomYIn;
  const zA = plumb.outerAtYIn(yA);
  const zB = zA - plumb.seatIn * plumb.cos;
  /* With no wedge the tall end is one plumb face and these two collapse onto
     the panel's own bottom-outer corner, which is correct and leaves a
     four- or five-sided outline rather than a degenerate six. */
  const tallEnd: SectionSpacePoint2D[] =
    plumb.seatIn > 0
      ? [
          { yIn: yA, zIn: zA },
          { yIn: o.depthIn, zIn: zB },
        ]
      : [{ yIn: o.depthIn, zIn: plumb.outerAtYIn(o.depthIn) }];

  const eaveEnd: SectionSpacePoint2D[] = eave
    ? [
        { yIn: o.depthIn, zIn: eave.innerAtYIn(o.depthIn) },
        { yIn: eave.seatYIn, zIn: eave.fasciaAtYIn(eave.seatYIn) },
      ]
    : [{ yIn: o.depthIn, zIn: 0 }];

  return [{ yIn: 0, zIn: eave ? eave.fasciaAtYIn(0) : 0 }, { yIn: 0, zIn: o.lengthIn }, ...tallEnd, ...eaveEnd];
}

/** How far a roof panel's end webs run back along the span. */
export const ROOF_PANEL_END_WEB_LENGTH_IN = 12;

/**
 * ⚠ **THE TWO END WEBS**, one on each joist line, at each end of a roof
 * panel.
 *
 * > *"I would like 2 small 2x4 pieces acting as webbing/extra strength for
 * > the ends of the roof panels."* — Tommy, 2026-10-31
 *
 * They stand between the two chords, in line with the joists, where the
 * panel's reaction is delivered — two per end, because the panel has two
 * joist lines and a web on only one of them would strengthen half the
 * bearing. ⚠ Read as two PER END, not two per panel; a panel delivers its
 * load at both.
 *
 * ⚠ They sit in the clear depth BETWEEN the chords and in the panel's two
 * EDGE strips, so they miss the girts (which are cut to the clear width
 * between joists) without either having to know about the other.
 */
function buildEndWebs(
  o: FloorRoofPanelOptions,
  plumb: PlumbEndCut | null,
  eave: EaveCut | null,
  lidThicknessIn: number,
): PanelMember[] {
  if (!plumb && !eave) return [];
  const gapStartIn = JOIST_2X6_WIDTH_IN;
  const gapEndIn = o.depthIn - JOIST_2X6_WIDTH_IN;
  const clearIn = gapEndIn - gapStartIn;
  if (clearIn < PLATE_2X4_WIDTH_IN) return [];
  const y0In = gapStartIn + (clearIn - PLATE_2X4_WIDTH_IN) / 2;
  const y1In = y0In + PLATE_2X4_WIDTH_IN;

  const out: PanelMember[] = [];
  for (const [atEnd, zStartIn] of [
    /* ⚠ Taken at the depth where each end reaches FURTHEST INTO the panel,
       so the web butts the plate rather than passing through it — the deep
       edge at the tall end, the shallow one at the eave, because the two
       lean opposite ways. */
    ["end", plumb ? plumb.setBackAtYIn(y1In, lidThicknessIn) - ROOF_PANEL_END_WEB_LENGTH_IN : null],
    ["start", eave ? eave.fasciaAtYIn(y0In) + lidThicknessIn / eave.cos : lidThicknessIn],
  ] as [string, number | null][]) {
    if (zStartIn === null) continue;
    const lengthIn = Math.min(ROOF_PANEL_END_WEB_LENGTH_IN, o.lengthIn / 4);
    if (!(lengthIn > 0)) continue;
    for (const [side, xIn] of [
      ["left", 0],
      ["right", o.widthIn - JOIST_2X6_THICKNESS_IN],
    ] as [string, number][]) {
      out.push(
        lumber(
          `web-${atEnd}-${side}`,
          "blocking",
          "2x4",
          { thicknessIn: JOIST_2X6_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn },
          "vertical",
          0,
          { xIn, yIn: y0In, zIn: zStartIn },
          side === "left" && atEnd === "end"
            ? `end web — ties the two chords where the panel bears, in line with the ${side} joist`
            : undefined,
        ),
      );
    }
  }
  return out;
}

/**
 * ⚠ **THE EAVE END IS A BIRD'S MOUTH WITH A PLUMB FASCIA, and it is NOT
 * the tall end mirrored.**
 *
 * > *"The bottom of roof panels, where they meet the wall, should be
 * > starting from the inside of the wall with the bottom cord, and then the
 * > top edge goes towards the exterior and then plumb cuts down."* — Tommy,
 * > 2026-10-31
 *
 * Three surfaces, and each member meets whichever one its own depth puts it
 * against:
 *
 *  - the **fascia**, a plumb plane at the wall's EXTERIOR face, which the
 *    panel's top chord runs out to;
 *  - the **seat**, level, bearing on the top plate across the whole wall
 *    depth;
 *  - the **inner face**, a plumb plane at the wall's INTERIOR face, where
 *    the bottom chord stops.
 *
 * ⚠ **Why not the tall end mirrored:** at the tall end the underside rises
 * AWAY from the wall going outward, so the void over the plate is thickest
 * at the exterior and gets filled by an added wedge. Here the underside
 * rises INWARD, so the panel's own section would dip below the plate going
 * outward — nothing can be added to fix that, material has to come OUT.
 * The bottom chord ending at the inside of the wall IS that cut, and it is
 * an ordinary rafter seat, taken at the end of the span where the bending
 * moment is nil rather than anywhere it would matter.
 *
 * ⚠ `seatYIn = depthIn - seat x sin` is the depth at which the level seat
 * meets the fascia, and it is what decides which plane a member ends on. A
 * 15 1/2in panel on a 15 1/2in wall at 4:12 splits at 10.60in: the top
 * chord (0 to 5 1/2in) runs to the fascia, the bottom chord (10 to
 * 15 1/2in) stops at the inside face.
 */
export interface EaveCut {
  tan: number;
  sin: number;
  cos: number;
  seatIn: number;
  /** The depth at which the level seat meets the fascia. */
  seatYIn: number;
  /** The plumb plane at the wall's EXTERIOR face. */
  fasciaAtYIn: (yIn: number) => number;
  /** The plumb plane at the wall's INTERIOR face. */
  innerAtYIn: (yIn: number) => number;
  /** The fascia's real cut height, standing vertical. */
  fasciaHeightIn: number;
  /** How far through the depth a plane set back from the fascia meets the
   * level seat — the mirror of the tall end's own `levelBottomYIn`. */
  seatBottomYIn: (perpendicularIn: number) => number;
  /**
   * ⚠ The SEAT itself, as a span position at a given depth — what the
   * bottom chord is cut along so it tapers out to nothing.
   *
   * > *"...and for the 2x4 bottom cord to triangle [out] until it's 0."* —
   * > Tommy, 2026-10-31
   *
   * Cut square at the wall's inside face the chord ends blunt, bearing on
   * its last inch. Cut along the seat it lies ON the seat for the whole wall
   * depth and feathers to nothing where the seat meets the fascia — the
   * same shape read from the other side, and the reason both of his
   * sentences about this end are true at once.
   */
  seatAtYIn: (yIn: number) => number;
  /** Where the seat runs out at the fascia plate — the taper's own point. */
  taperKinkYIn: number;
}

export function eaveCut(o: FloorRoofPanelOptions): EaveCut | null {
  const pitchIn12 = o.pitchIn12;
  if (o.kind !== "roof" || pitchIn12 === undefined || !(pitchIn12 > 0)) return null;
  const seatIn = Math.max(0, o.bearingSeatDepthIn ?? 0);
  if (!(seatIn > 0)) return null;
  const tan = pitchIn12 / 12;
  const hyp = Math.hypot(12, pitchIn12);
  const cos = 12 / hyp;
  const sin = pitchIn12 / hyp;
  const seatYIn = o.depthIn - seatIn * sin;
  if (!(seatYIn > 0)) return null;
  return {
    tan,
    sin,
    cos,
    seatIn,
    seatYIn,
    fasciaAtYIn: (yIn: number) => -yIn * tan,
    innerAtYIn: (yIn: number) => (seatIn - yIn * sin) / cos,
    fasciaHeightIn: seatYIn / cos,
    seatBottomYIn: (perpendicularIn: number) => seatYIn + perpendicularIn * sin,
    /* The level plane through the seat, solved for the span at a depth. */
    seatAtYIn: (yIn: number) => (yIn * cos - seatYIn / cos) / sin,
    taperKinkYIn: seatYIn + (SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN) * sin,
  };
}

/**
 * The eave's fascia plate and the level seat it stands on.
 *
 * ⚠ The fascia stops at the SEAT, not at the panel's underside. Running it
 * the full depth would put it below the wall's top plate — the panel's own
 * section does not reach that far out, which is the whole point of the seat.
 */
function buildEaveEnd(o: FloorRoofPanelOptions, eave: EaveCut): PanelMember[] {
  const out: PanelMember[] = [];

  /* The plumb fascia: skin plus its 2x4 faces, the same lid the other end
     gets, cut to the fascia's own height instead of the panel's depth. */
  const slab = (perpendicularStartIn: number, perpendicularEndIn: number): SectionSpacePoint2D[] => {
    const outerBottomYIn = eave.seatBottomYIn(perpendicularStartIn);
    const innerBottomYIn = eave.seatBottomYIn(perpendicularEndIn);
    return [
      { yIn: 0, zIn: eave.fasciaAtYIn(0) + perpendicularEndIn / eave.cos },
      { yIn: 0, zIn: eave.fasciaAtYIn(0) + perpendicularStartIn / eave.cos },
      { yIn: outerBottomYIn, zIn: eave.fasciaAtYIn(outerBottomYIn) + perpendicularStartIn / eave.cos },
      { yIn: innerBottomYIn, zIn: eave.fasciaAtYIn(innerBottomYIn) + perpendicularEndIn / eave.cos },
    ];
  };
  const edgeHeightIn = (perpendicularIn: number) => eave.seatBottomYIn(perpendicularIn) / eave.cos;

  out.push({
    memberId: "lid-start-skin",
    material: "plywood",
    speciesGrade: null,
    plySpec: SKIN_PLY_SPEC,
    nominalSize: null,
    actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: edgeHeightIn(0), lengthIn: o.widthIn },
    orientation: "flat",
    position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0, sectionCornersIn: slab(0, SKIN_THICKNESS_IN) },
    role: "skin",
    qty: 1,
    notes:
      `eave fascia, standing PLUMB — cut ${edgeHeightIn(0).toFixed(3)}in, which is the panel's depth less the seat's ` +
      `own bite, not the ${o.depthIn}in depth`,
  });

  let xIn = 0;
  let index = 0;
  while (xIn < o.widthIn - 1e-9) {
    const widthIn = Math.min(PLATE_2X4_WIDTH_IN, o.widthIn - xIn);
    const ripped = widthIn < PLATE_2X4_WIDTH_IN - 1e-9;
    out.push({
      memberId: `lid-start-face-${index}`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn, lengthIn: edgeHeightIn(SKIN_THICKNESS_IN) },
      orientation: "horizontal",
      position: {
        xIn,
        yIn: 0,
        zIn: 0,
        rotationDeg: 180,
        sectionCornersIn: slab(SKIN_THICKNESS_IN, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN),
      },
      role: "stud",
      qty: 1,
      notes: ripped ? `ripped to ${widthIn}in wide — the last one on the eave fascia` : "stands plumb against the eave",
    });
    xIn += PLATE_2X4_WIDTH_IN;
    index += 1;
  }

  /* ⚠ **NO SEPARATE SEAT SKIN**, and there was one until the bottom chord
     started tapering. A skin laid on the seat lifts the chord 3/4in, and a
     level plane lifted 3/4in moves 2 1/4in HORIZONTALLY on a 4:12 — which
     put the chord's full depth 2 1/4in past the wall's inside face instead
     of on it, against his own description of this end. The chord bears on
     the seat directly now, the same arrangement the tall end has: the plate
     carries the outer 2 1/4in across the full width and each chord carries
     its own joist line. */

  return out;
}

/**
 * The bearing wedge under the tall end: level on the bottom, plumb on the
 * outside, closed above by the panel's own sloped underside.
 *
 * ⚠ **A true triangle, and the only part of a roof panel whose bottom is
 * LEVEL rather than parallel to the panel.** Everything else here is square
 * to the panel, because the panel is what it is built against; this one is
 * square to the world, because a top plate is. Its three corners, in the
 * panel's own (depth, span):
 *
 *   tip     (depthIn, zB)  where the level bottom runs out at the underside
 *   corner  (depthIn, zU)  the panel's own bottom-outer corner
 *   foot    (yA,      zA)  the bottom of the plumb face
 *
 * A cheek sits under each joist, so the reaction goes down the same two
 * lines that carried it along the panel, and a level skin closes the bottom
 * into one bearing surface.
 */
function buildTallEndWedge(o: FloorRoofPanelOptions, plumb: PlumbEndCut): PanelMember[] {
  if (!(plumb.seatIn > 0)) return [];
  const yA = plumb.wedgeBottomYIn;
  /* Where the level bottom runs out at the panel's own underside, which is
     the wedge's inner tip. */
  /* ⚠ MINUS dir, not plus. The tip runs INTO the panel — down-slope from
     the tall end, up-slope from the eave — and `dir` points the other way,
     outward. Getting it backwards put the tall end's cheek 8in past the end
     of the panel it belongs to, which the overlap check caught. */
  const zB = plumb.outerAtYIn(yA) - plumb.dir * plumb.seatIn * plumb.cos;
  const riseIn = plumb.seatIn * plumb.tan;

  /* ⚠ The cheeks stop at the PLATE'S INNER FACE, the same place the joists
     stop. Running them out to the plumb face instead put 14 member pairs in
     the same space as the plate — the overlap check caught it. The plate's
     own 2 1/4in of full-width solid is the outermost bearing; the cheeks
     carry the remaining 13 1/4in under the joist lines. */
  const lidThicknessIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const footYIn = plumb.levelBottomYIn(lidThicknessIn);

  const out: PanelMember[] = [];
  for (const [side, xIn] of [
    ["left", 0],
    ["right", o.widthIn - JOIST_2X6_THICKNESS_IN],
  ] as [string, number][]) {
    out.push({
      memberId: `wedge-${plumb.atEnd}-cheek-${side}`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x6",
      /* The board it is cut FROM: the sloped face against the panel is the
         longest edge and the one the shop lays out along. */
      actualDimsIn: {
        thicknessIn: JOIST_2X6_THICKNESS_IN,
        widthIn: riseIn,
        lengthIn: plumb.seatIn / plumb.cos,
      },
      orientation: "vertical",
      position: {
        xIn,
        yIn: o.depthIn,
        zIn: zB,
        rotationDeg: 0,
        sectionCornersIn: [
          { yIn: o.depthIn, zIn: zB },
          { yIn: o.depthIn, zIn: plumb.setBackAtYIn(o.depthIn, lidThicknessIn) },
          { yIn: footYIn, zIn: plumb.setBackAtYIn(footYIn, lidThicknessIn) },
        ],
      },
      role: "blocking",
      qty: 1,
      notes:
        side === "left"
          ? `${plumb.atEnd === "end" ? "tall-end" : "eave"} bearing wedge — ${plumb.seatIn}in of level bottom, ${riseIn.toFixed(3)}in tall at the plumb face, ` +
            `tapering to nothing. ADDED, not notched: the same seat cut INTO the panel would take ` +
            `${(plumb.seatIn * plumb.sin).toFixed(2)}in of its ${o.depthIn}in depth and all but 0.6in of the bottom chord.`
          : undefined,
    });
  }

  return out;
}

/**
 * ⚠ `actualDimsIn` IS THE PIECE AS THE SHOP CUTS IT — thickness x width x
 * LENGTH — and `orientation` is what maps that onto the panel's box. The first
 * version of this file passed a bounding box instead, and the cut list came
 * back telling the shop to cut 2x4s "1 1/2in" long, because the box's Z extent
 * happened to be the board's thickness. Found by running `computePanelCutList`
 * on a real panel rather than assuming it would work.
 *
 * The mapping, from `memberBoxSizeIn`:
 *   vertical            -> box (t, w, l)   length runs along Z
 *   horizontal          -> box (l, t, w)   length along X
 *   horizontal, rot 90  -> box (t, l, w)   length along Y
 *   horizontal, rot 180 -> box (w, l, t)   length along Y, width along X
 *   flat                -> box (l, w, t)   length along X, width along Y
 */
const lumber = (
  memberId: string,
  role: PanelMember["role"],
  nominalSize: "2x4" | "2x6",
  dims: { thicknessIn: number; widthIn: number; lengthIn: number },
  orientation: PanelMember["orientation"],
  rotationDeg: number,
  position: { xIn: number; yIn: number; zIn: number },
  notes?: string,
): PanelMember => ({
  memberId,
  material: "dimensional_lumber",
  speciesGrade: LUMBER_SPECIES_GRADE,
  plySpec: null,
  nominalSize,
  actualDimsIn: dims,
  orientation,
  position: { ...position, rotationDeg },
  role,
  qty: 1,
  ...(notes ? { notes } : {}),
});

/** A sheet lying in the panel's X-Y plane: length along X, width along Y,
 * thickness along Z. That is exactly `orientation: "flat"`. */
const sheet = (
  memberId: string,
  role: PanelMember["role"],
  plySpec: string,
  dims: { thicknessIn: number; widthIn: number; lengthIn: number },
  position: { xIn: number; yIn: number; zIn: number },
  notes?: string,
): PanelMember => ({
  memberId,
  material: "plywood",
  speciesGrade: null,
  plySpec,
  nominalSize: null,
  actualDimsIn: dims,
  orientation: "flat",
  position: { ...position, rotationDeg: 0 },
  role,
  qty: 1,
  ...(notes ? { notes } : {}),
});

/**
 * The two joists — one at each edge of the panel, each a top-and-bottom pair
 * of 2x6s.
 *
 * ⚠ Four 2x6s per panel. See the module comment: butting two panels together
 * makes the "double double" at the seam, which is where the installed
 * structure gets its depth.
 */
/**
 * ⚠ **THE TWO MITRED ENDS OF A PANEL, AS BANDS RATHER THAN AS PLANES.**
 *
 * A square end is a plane at constant Z, so a lid 2 1/4in thick occupies
 * 2 1/4in of the panel's span and every part measures off that. A MITRED end
 * is a plane at an angle in plan, and a lid built against it occupies
 * `thickness / cos(angle)` of the span — 3 3/16in at 45° for the same
 * 2 1/4in lid. Measuring the band along Z instead would make the lid too thin
 * and leave the joists running out past it.
 *
 * ⚠ **Both ends are handled even when only one is cut.** An octagon's first
 * deck panel is cut at BOTH ends (the two corner facets nearest the run's
 * start), its middle panels at neither, and the panels between at one. A
 * helper that assumed one cut end would be right for a third of them.
 */
interface MitredEnds {
  /** The span available to a joist at one position across the width: inboard
   *  of whichever lid each end carries. */
  clearRangeIn: (xIn: number) => { startIn: number; endIn: number };
  /** The plan ring of one end's lid layer, from `perpStartIn` to
   *  `perpEndIn` measured PERPENDICULAR to the cut — 0 being the cut face
   *  itself, so the plywood skin is the layer nearest it. */
  bandPolygon: (
    atEnd: "start" | "end",
    perpStartIn: number,
    perpEndIn: number,
  ) => [PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D, PanelSpacePoint2D];
  /** How long a board running ALONG one end's cut has to be. */
  cutLineLengthIn: (atEnd: "start" | "end") => number;
  angleDeg: (atEnd: "start" | "end") => number;
  isMitred: (atEnd: "start" | "end") => boolean;
  describeEnds: () => string;
}

function mitredEndBands(o: FloorRoofPanelOptions, lidThicknessIn: number): MitredEnds {
  const m = o.mitreIn ?? NO_FLOOR_ROOF_MITRE;
  const widthIn = o.widthIn;
  const riseIn = (atEnd: "start" | "end") =>
    atEnd === "start" ? m.startFarIn - m.startNearIn : m.endFarIn - m.endNearIn;
  /* The cut line's own length over the panel's width, and the factor that
     turns a perpendicular thickness into a distance along Z. They are the
     same ratio, which is why one `hypot` serves both. */
  const hyp = (atEnd: "start" | "end") => Math.hypot(widthIn, riseIn(atEnd));
  const alongZPerPerp = (atEnd: "start" | "end") => (widthIn > 0 ? hyp(atEnd) / widthIn : 1);
  /* Where the cut face itself sits, at one x. Measured from the panel's own
     ends so a square end reads exactly 0 and `lengthIn`, unchanged. */
  const cutAtIn = (atEnd: "start" | "end", xIn: number) => {
    const t = widthIn > 0 ? Math.min(Math.max(xIn / widthIn, 0), 1) : 0;
    return atEnd === "start"
      ? m.startNearIn + t * (m.startFarIn - m.startNearIn)
      : o.lengthIn - (m.endNearIn + t * (m.endFarIn - m.endNearIn));
  };
  const bandAlongZ = (atEnd: "start" | "end", perpIn: number) => perpIn * alongZPerPerp(atEnd);

  return {
    clearRangeIn: (xIn: number) => ({
      startIn: cutAtIn("start", xIn) + bandAlongZ("start", lidThicknessIn),
      endIn: cutAtIn("end", xIn) - bandAlongZ("end", lidThicknessIn),
    }),
    bandPolygon: (atEnd, perpStartIn, perpEndIn) => {
      /* Inboard is +Z at the start end and −Z at the far end. */
      const dir = atEnd === "start" ? 1 : -1;
      const nearCut = cutAtIn(atEnd, 0);
      const farCut = cutAtIn(atEnd, widthIn);
      const a = dir * bandAlongZ(atEnd, perpStartIn);
      const b = dir * bandAlongZ(atEnd, perpEndIn);
      return [
        { xIn: 0, zIn: nearCut + a },
        { xIn: widthIn, zIn: farCut + a },
        { xIn: widthIn, zIn: farCut + b },
        { xIn: 0, zIn: nearCut + b },
      ];
    },
    cutLineLengthIn: (atEnd) => hyp(atEnd),
    angleDeg: (atEnd) => (Math.atan2(Math.abs(riseIn(atEnd)), widthIn) * 180) / Math.PI,
    isMitred: (atEnd) => Math.abs(riseIn(atEnd)) > 1e-9,
    describeEnds: () => {
      const parts: string[] = [];
      for (const atEnd of ["start", "end"] as const) {
        const deg = (Math.atan2(Math.abs(riseIn(atEnd)), widthIn) * 180) / Math.PI;
        parts.push(
          Math.abs(riseIn(atEnd)) > 1e-9
            ? `${atEnd} end mitred ${deg.toFixed(2)}deg off square in plan`
            : `${atEnd} end square`,
        );
      }
      return parts.join(", ");
    },
  };
}

function buildJoists(o: FloorRoofPanelOptions): PanelMember[] {
  const out: PanelMember[] = [];
  /* ⚠ The joists run BETWEEN the two lids, not past them.
   *
   * A standard panel does the same thing — `studSpanIn = heightIn - 2 *
   * SKIN_THICKNESS_IN` — and this panel is *"just like a standard panel
   * except on its side"*. The lid is a skin plus 2x4s laid face to face,
   * 2.25in of it, and those 2x4s run in line with the joists rather than
   * beside them the way a standard panel's plate 2x4s do, so the joists give
   * up the full 2.25 at each end, not just the skin.
   *
   * Measured before this: 16 pairs of members occupying the same space, every
   * one a joist against a lid. On a 25ft span the joists are cut 295.5in, not
   * 300in. */
  const lidThicknessIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const joistLengthIn = o.lengthIn - 2 * lidThicknessIn;
  const plumb = plumbEndCut(o, "end");
  const eave = eaveCut(o);
  const mitre = hasFloorRoofMitre(o) ? mitredEndBands(o, lidThicknessIn) : null;
  const edges: [string, number][] = [
    ["left", 0],
    ["right", o.widthIn - JOIST_2X6_THICKNESS_IN],
  ];
  for (const [side, xIn] of edges) {
    for (const [face, yIn] of [
      ["bottom", 0],
      ["top", o.depthIn - JOIST_2X6_WIDTH_IN],
    ] as [string, number][]) {
      if (mitre) {
        /* ⚠ **A MITRED JOIST IS BEVELLED, AND THE TWO JOISTS OF A PANEL ARE
           DIFFERENT LENGTHS.** His 2026-11-15 answer: *joist bevelled to meet
           the rim flush*. The cut line sweeps across the panel's width, so the
           left joist and the right joist meet it at different distances — on a
           48in panel over a 45° facet, 48in apart. One length for both would
           be right for neither, which is the same failure the plumb end cut
           already documents one chord at a time.

           The bevel is in the X-Z plane, so these corners are
           `trapezoidCornersIn` rather than `sectionCornersIn` — see
           `MemberPosition`, where the three extrusion axes are spelled out.

           ⚠ **`yIn` IS THE CENTRE for a trapezoid, not the min corner.**
           `memberPrism` reads `yIn ± trapezoidDepthIn / 2`; every box in this
           file anchors on its min corner instead. Keeping the box's `yIn`
           here would push the joist half its own 5 1/2in out of the panel,
           which the overlap audit would report and the picture would hide. */
        const nearXIn = xIn;
        const farXIn = xIn + JOIST_2X6_THICKNESS_IN;
        const nearZ = mitre.clearRangeIn(nearXIn);
        const farZ = mitre.clearRangeIn(farXIn);
        const longPointIn = Math.max(nearZ.endIn - nearZ.startIn, farZ.endIn - farZ.startIn);
        const shortPointIn = Math.min(nearZ.endIn - nearZ.startIn, farZ.endIn - farZ.startIn);
        out.push({
          memberId: `joist-${side}-${face}`,
          material: "dimensional_lumber",
          speciesGrade: LUMBER_SPECIES_GRADE,
          plySpec: null,
          nominalSize: "2x6",
          /* The piece AS CUT: its long point. */
          actualDimsIn: {
            thicknessIn: JOIST_2X6_THICKNESS_IN,
            widthIn: JOIST_2X6_WIDTH_IN,
            lengthIn: longPointIn,
          },
          orientation: "vertical",
          position: {
            xIn,
            yIn: yIn + JOIST_2X6_WIDTH_IN / 2,
            zIn: Math.min(nearZ.startIn, farZ.startIn),
            rotationDeg: 0,
            trapezoidDepthIn: JOIST_2X6_WIDTH_IN,
            trapezoidCornersIn: [
              { xIn: nearXIn, zIn: nearZ.startIn },
              { xIn: farXIn, zIn: farZ.startIn },
              { xIn: farXIn, zIn: farZ.endIn },
              { xIn: nearXIn, zIn: nearZ.endIn },
            ],
          },
          role: "stud",
          qty: 1,
          notes:
            `${side} joist, ${face} member of the pair — ` +
            `${mitre.describeEnds()}. Long point ${longPointIn.toFixed(3)}in, short point ` +
            `${shortPointIn.toFixed(3)}in`,
        });
        continue;
      }
      if (!plumb) {
        out.push(
          lumber(
            `joist-${side}-${face}`,
            "stud",
            "2x6",
            { thicknessIn: JOIST_2X6_THICKNESS_IN, widthIn: JOIST_2X6_WIDTH_IN, lengthIn: joistLengthIn },
            "vertical",
            0,
            { xIn, yIn, zIn: lidThicknessIn },
            `${side} joist, ${face} member of the pair`,
          ),
        );
        continue;
      }
      /* ⚠ A PLUMB-CUT JOIST IS NOT A BOARD CUT SQUARE. Its far end is
         beveled through its own 5 1/2in, so the two joists of a pair are
         DIFFERENT LENGTHS — the one nearer the panel's top face is the
         longer, by (its depth offset) x the pitch. A single length for both
         would be right for neither, and at 4:12 across a 15 1/2in panel the
         two ends are 5 3/16in apart. */
      const nearYIn = yIn;
      const farYIn = yIn + JOIST_2X6_WIDTH_IN;
      const nearEndIn = plumb.setBackAtYIn(nearYIn, lidThicknessIn);
      const farEndIn = plumb.setBackAtYIn(farYIn, lidThicknessIn);
      /* ⚠ **THE TWO CHORDS DO NOT END IN THE SAME PLACE AT THE EAVE**, and
         that is his whole point: *"starting from the inside of the wall with
         the bottom cord, and then the top edge goes towards the exterior and
         then plumb cuts down."*

         Which plane a chord meets is decided by its own depth against the
         seat, taken at its midpoint so a chord is never cut on two planes at
         once. The top chord runs out to the fascia at the wall's EXTERIOR
         face; the bottom chord stops plumb at the INTERIOR face, which is
         the seat cut. Without a seat there is nothing to decide and both
         ends sit at the plate, as a floor's do. */
      const eaveBelowSeat = eave !== null && (nearYIn + farYIn) / 2 >= eave.seatYIn;
      /* ⚠ The BOTTOM chord is cut along the SEAT, so it tapers out to
         nothing instead of stopping blunt — but never past the fascia
         plate, which is what the max() clips it to. The kink between those
         two boundaries is at `seatBottomYIn(lid)`, the seat's own foot on
         the plate's inner face, so the two meet exactly there. */
      const eavePlaneAtYIn = (atYIn: number) =>
        eave === null
          ? lidThicknessIn
          : eaveBelowSeat
            ? Math.max(eave.seatAtYIn(atYIn), eave.fasciaAtYIn(atYIn) + lidThicknessIn / eave.cos)
            : eave.fasciaAtYIn(atYIn) + lidThicknessIn / eave.cos;
      const nearStartIn = eavePlaneAtYIn(nearYIn);
      const farStartIn = eavePlaneAtYIn(farYIn);
      /* Where the seat runs out at the plate: the taper's own point, and the
         only corner that is on neither of the two boundaries alone. */
      const taperKinkYIn = eave !== null && eaveBelowSeat ? eave.taperKinkYIn : null;
      /* ⚠ Appended LAST so corners 0..3 stay the four they have always been
         — eave@near, tall@near, tall@far, eave@far. Several tests and every
         reader index them that way; the taper adds a fifth corner rather
         than renumbering the other four. */
      const taperCorners: SectionSpacePoint2D[] =
        taperKinkYIn !== null && taperKinkYIn > nearYIn && taperKinkYIn < farYIn
          ? [{ yIn: taperKinkYIn, zIn: eavePlaneAtYIn(taperKinkYIn) }]
          : [];
      out.push({
        memberId: `joist-${side}-${face}`,
        material: "dimensional_lumber",
        speciesGrade: LUMBER_SPECIES_GRADE,
        plySpec: null,
        nominalSize: "2x6",
        /* The piece AS CUT: its LONG point, which is the number the shop
           measures to before swinging the saw over. */
        actualDimsIn: {
          thicknessIn: JOIST_2X6_THICKNESS_IN,
          widthIn: JOIST_2X6_WIDTH_IN,
          /* The piece AS CUT is its longest edge, whichever depth that falls
             at once both bevels are taken. */
          lengthIn: Math.max(nearEndIn - nearStartIn, farEndIn - farStartIn),
        },
        orientation: "vertical",
        position: {
          xIn,
          yIn,
          zIn: Math.min(nearStartIn, farStartIn),
          rotationDeg: 0,
          sectionCornersIn: [
            { yIn: nearYIn, zIn: nearStartIn },
            { yIn: nearYIn, zIn: nearEndIn },
            { yIn: farYIn, zIn: farEndIn },
            { yIn: farYIn, zIn: farStartIn },
            ...taperCorners,
          ],
        },
        role: "stud",
        qty: 1,
        notes:
          `${side} joist, ${face} member of the pair — both ends cut ` +
          `${plumb.tiltDeg.toFixed(2)}deg off square so each stands plumb. At the eave this one ` +
          `${eaveBelowSeat ? "STOPS AT THE WALL'S INSIDE FACE (it is the bottom chord, and the seat is cut from under it)" : "runs out to the fascia at the wall's outside face"}. ` +
          `Long point ${Math.max(nearEndIn - nearStartIn, farEndIn - farStartIn).toFixed(3)}in, short point ` +
          `${Math.min(nearEndIn - nearStartIn, farEndIn - farStartIn).toFixed(3)}in`,
      });
    }
  }
  return out;
}

/**
 * The clear space between the two joists, which is what every girt is cut to.
 *
 * > *"Girts should all be dynamic components kind of thing to the size of the
 * > space in-between the joists."* — Tommy, 2026-10-23
 *
 * ⚠ Before this, every girt was cut to the panel's FULL width and ran
 * straight THROUGH both joists. Measured on a 19 1/4in floor panel: 50
 * overlapping member pairs, every girt against every joist. The joists own the
 * outer 1.5in of each side for the panel's whole length, so a girt starts
 * where they end.
 */
function girtSpanIn(o: FloorRoofPanelOptions): { lengthIn: number; xIn: number } {
  return { lengthIn: o.widthIn - 2 * JOIST_2X6_THICKNESS_IN, xIn: JOIST_2X6_THICKNESS_IN };
}

/**
 * ⚠ **A GIRT IN A MITRED PANEL IS SHORTER, OR IS NOT THERE AT ALL.**
 *
 * A girt runs across the panel's width at one station along the span. In a
 * rectangle the panel exists across that whole width, so the girt is cut to
 * the clear space between the joists and that is the end of it. In a mitred
 * panel the span available varies with x, so a station near a cut end runs
 * out of panel partway across — and a station outside the cut altogether has
 * no panel to sit in.
 *
 * Returns the girt's clipped x range, or **null when there is not enough left
 * to build one**. The floor is the case that matters: measured on the 16ft
 * Octagon, the leading deck panel's blocking stations fall partly outside the
 * cut, and a girt emitted at its full width would hang out past the building
 * exactly the way the uncut deck did.
 *
 * ⚠ **Clipped against the girt ASSEMBLY'S whole Z extent, not each layer's**,
 * so a web and its two 2x4 edges can never be cut to three different widths.
 * They are one part.
 *
 * ⚠ **The minimum is the part's own, not a tidiness rule.** A structural girt
 * carries a 2x4 at each edge, so below `2 * PLATE_2X4_WIDTH_IN` there is no
 * girt to make — only two boards touching. Returning a sliver would put an
 * unbuildable part on a shop sheet.
 */
function mitredGirtXRangeIn(
  o: FloorRoofPanelOptions,
  zStartIn: number,
  zEndIn: number,
  minLengthIn: number,
): { xIn: number; lengthIn: number } | null {
  const span = girtSpanIn(o);
  if (!hasFloorRoofMitre(o)) return span;
  const lidThicknessIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const bands = mitredEndBands(o, lidThicknessIn);
  /* Both bounds are linear in x, so the x values that satisfy them form an
     interval — found by solving each bound at the panel's two edges rather
     than by sampling, which would miss a narrow window. */
  let loIn = span.xIn;
  let hiIn = span.xIn + span.lengthIn;
  for (const [atX0, atX1, needed, wantAtMost] of [
    [bands.clearRangeIn(0).startIn, bands.clearRangeIn(o.widthIn).startIn, zStartIn, true],
    [bands.clearRangeIn(0).endIn, bands.clearRangeIn(o.widthIn).endIn, zEndIn, false],
  ] as [number, number, number, boolean][]) {
    /* `wantAtMost` — the start of the clear span must be at or before the
       girt's near face; the end of it at or after the girt's far face. */
    const slope = o.widthIn > 0 ? (atX1 - atX0) / o.widthIn : 0;
    const ok = (xIn: number) => (wantAtMost ? atX0 + slope * xIn <= needed + 1e-9 : atX0 + slope * xIn >= needed - 1e-9);
    if (Math.abs(slope) < 1e-12) {
      if (!ok(0)) return null;
      continue;
    }
    /* The crossing point, and which side of it is the good side. */
    const crossIn = (needed - atX0) / slope;
    if (ok(loIn) && ok(hiIn)) continue;
    if (ok(loIn)) hiIn = Math.min(hiIn, crossIn);
    else if (ok(hiIn)) loIn = Math.max(loIn, crossIn);
    else return null;
  }
  const lengthIn = hiIn - loIn;
  if (!(lengthIn >= minLengthIn)) return null;
  return { xIn: loIn, lengthIn };
}

/**
 * A structural girt: 3/4in CDX across the panel's section, with a 2x4 at each
 * of its left and right edges.
 *
 * > *"the 2x4s are on the left and right side, the cut edges exposed to the
 * > inside and outside of the panel"* — so the 2x4s run through the DEPTH, and
 * > *"The structural girts are vertical"*, which is that same direction once
 * > the panel is installed.
 */
function buildStructuralGirt(
  o: FloorRoofPanelOptions,
  zIn: number,
  label: string,
  webNote = "structural girt web — carries the wall above, cut to the space between the joists",
): PanelMember[] {
  const span = mitredGirtXRangeIn(o, zIn, zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN, 2 * PLATE_2X4_WIDTH_IN);
  /* ⚠ No girt rather than a girt hanging out of the building. See
     `mitredGirtXRangeIn` — in a rectangle this is never null. */
  if (!span) return [];
  return [
    sheet(
      `structural-girt-${label}-web`,
      "girt_web",
      STRUCTURAL_GIRT_PLY_SPEC,
      { thicknessIn: STRUCTURAL_GIRT_PLY_THICKNESS_IN, widthIn: o.depthIn, lengthIn: span.lengthIn },
      { xIn: span.xIn, yIn: 0, zIn },
      webNote,
    ),
    ...([
      ["left", span.xIn],
      ["right", span.xIn + span.lengthIn - PLATE_2X4_WIDTH_IN],
    ] as [string, number][]).map(([side, xIn]) =>
      lumber(
        `structural-girt-${label}-${side}`,
        "blocking",
        "2x4",
        { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: o.depthIn },
        "horizontal",
        180,
        { xIn, yIn: 0, zIn: zIn + STRUCTURAL_GIRT_PLY_THICKNESS_IN },
        "cut ends exposed at the panel's inside and outside faces",
      ),
    ),
  ];
}

/** A structural girt station: where one goes, and which face of the wall
 * above it stands under. */
export interface WallBearingGirtStation {
  /** Goes into the member ids, so a shop sheet can tell the pair apart. */
  label: string;
  zIn: number;
  face: "exterior" | "interior";
}

/**
 * ⚠ **A WALL-BEARING END CARRIES A PAIR OF GIRTS — ONE UNDER EACH TOE-UP
 * BOARD. B23, his spec of 2026-11-02.**
 *
 * > *"there should be a girt wall depth (15.5") in from the exterior edges of
 * > the long channels of the floor panels to help carry the entire toe up
 * > load to the foundation."*
 *
 * **What was wrong, measured.** A floor panel's end carries a wall, and the
 * toe-up under that wall is a PAIR of 2x4s laid flat — one flush with the
 * wall's exterior face, one flush with its interior face, with fiberboard
 * between them for the thermal break. Before this the panel had one girt, at
 * the lid: on a 15.5in wall the exterior toe-up board (z 0–3.5in) bore on the
 * lid and that girt (0–4.5in), and the **interior** board (z 12–15.5in) bore
 * on nothing but the two joist tops at the panel's own edges — 1.5in of
 * bearing each, with a 21in unsupported span of subfloor between them on a
 * 24in field panel. Half the wall's weight was being carried by the sheathing.
 * That is his *"entire toe up load"*, and the second girt is what gives the
 * inner board framing to stand on all the way down to the foundation.
 *
 * ⚠ **The interior girt is flush with the wall's INTERIOR FACE, not set in by
 * a wall depth from the first girt.** His *"wall depth in from the exterior
 * edge"* puts the girt's far face at the wall depth, so near face at
 * `depth − 2.25`: 13.25–15.5in on a 15.5in wall, directly under the inner
 * toe-up board. Measuring the inset to the NEAR face instead would put the
 * girt at 15.5–17.75in — past the wall entirely, under nothing.
 *
 * ⚠ **The wall depth is read live, never written as 15.5.** `o.depthIn` IS
 * the wall's thickness: `DeckPanelTakeoffInput.depthIn` is documented as *"the
 * wall/panel depth"* and the app passes the live `thicknessIn` into it, which
 * is also what makes the two edge panels of every run exactly as wide as the
 * wall. `cornerPanelWidthIn` is 15.5in as well and is a different number that
 * happens to agree — see `corner_panel_is_15_5`.
 *
 * ⚠ **A wall PARALLEL to the panels still gets nothing, and that is his own
 * earlier decision, not an omission here** — *"The walls that sit overtop one
 * span of a panel do not need more than the one structural girt at the end."*
 * It needs nothing: such a wall lands square on a 15.5in edge panel whose two
 * joists run its whole length directly under both toe-up boards, so the
 * entire load is already on framing. The gap this fixes exists only where the
 * wall crosses the joists instead of following them.
 *
 * Returned sorted along the panel, which is both the order a shop reads and —
 * on a panel with no interior girt — exactly the order the two end girts came
 * out in before this existed.
 */
export function wallBearingGirtStationsIn(o: FloorRoofPanelOptions): WallBearingGirtStation[] {
  /* *"the roof panels do not need a structural girt"* — refused here as well
     as at the member builder, so neither path can produce one. */
  const ends = o.kind === "roof" ? [] : (o.structuralGirtEnds ?? []);
  const lidFaceIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const wallDepthIn = o.depthIn;

  /* An inset is measured from an end's own exterior plane to the girt's NEAR
     face. At `start` that inset is the z; at `end` the panel runs the other
     way, so it is the girt's far face that lies nearer the lid. */
  const zAtInset = (end: "start" | "end", insetIn: number) =>
    end === "start" ? insetIn : o.lengthIn - insetIn - STRUCTURAL_GIRT_TOTAL_THICKNESS_IN;

  /* Every exterior girt first, at exactly the station it has always had, so
     nothing added below can displace a girt that already carries a wall. */
  const out: WallBearingGirtStation[] = ends.map((end) => ({
    label: end,
    zIn: zAtInset(end, lidFaceIn),
    face: "exterior" as const,
  }));

  const interiorInsetIn = wallDepthIn - STRUCTURAL_GIRT_TOTAL_THICKNESS_IN;
  for (const end of ends) {
    const zIn = zAtInset(end, interiorInsetIn);
    /* ⚠ Four ways a thin wall or a short panel would place this badly, and
       every one of them drops the girt rather than build it — `no_overlapping
       _members` is a standing rule, and a wall shallower than 6.75in is
       already carried end to end by the exterior girt alone. */
    const insideThePanel = zIn >= lidFaceIn - 1e-9 && zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN <= o.lengthIn - lidFaceIn + 1e-9;
    const clearOfItsOwnEnd = interiorInsetIn >= lidFaceIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN - 1e-9;
    /* ⚠ And it has to stay on its OWN end's side of the panel. A span shorter
       than its two walls put together passes the overlap check and still
       crosses them over — measured on a 20in panel, where `end_inner` landed
       4.5in from the START. No overlap, and no relation to the wall it is
       meant to be under. */
    const withinItsOwnEnd = wallDepthIn <= o.lengthIn - (ends.length > 1 ? wallDepthIn : lidFaceIn) + 1e-9;
    const clearOfTheRest = out.every(
      (s) =>
        zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN <= s.zIn + 1e-9 ||
        zIn >= s.zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN - 1e-9,
    );
    if (insideThePanel && clearOfItsOwnEnd && withinItsOwnEnd && clearOfTheRest) {
      out.push({ label: `${end}_inner`, zIn, face: "interior" });
    }
  }

  return out.sort((a, b) => a.zIn - b.zIn);
}

/**
 * An anti-twist girt: 5/8in OSB web with its two 2x4s HORIZONTAL.
 *
 * > *"The structural girts are vertical, all the OSB girts are horizontal
 * > 2x4s."*
 *
 * ⚠ The orientation follows the GIRT TYPE, not the panel type. I had asked
 * whether a roof's differed from a floor's, since an inclined panel has no
 * top and bottom in the same sense; his answer makes it one rule for both,
 * which is simpler than the question assumed.
 */
function buildAntiTwistGirt(o: FloorRoofPanelOptions, zIn: number, index: number): PanelMember[] {
  const span = mitredGirtXRangeIn(
    o,
    zIn,
    zIn + ANTI_TWIST_WEB_THICKNESS_IN + PLATE_2X4_THICKNESS_IN,
    /* An anti-twist girt's own part is a web with a 2x4 at the top and the
       bottom of the DEPTH, not at its ends, so its minimum is the web's —
       one 2x4's width of something to nail to. */
    PLATE_2X4_WIDTH_IN,
  );
  if (!span) return [];
  return [
    sheet(
      `anti-twist-${index}-web`,
      "girt_web",
      ANTI_TWIST_WEB_PLY_SPEC,
      { thicknessIn: ANTI_TWIST_WEB_THICKNESS_IN, widthIn: o.depthIn, lengthIn: span.lengthIn },
      { xIn: span.xIn, yIn: 0, zIn },
      "anti-twist girt web, cut to the space between the joists",
    ),
    ...([
      ["bottom", 0],
      ["top", o.depthIn - PLATE_2X4_WIDTH_IN],
    ] as [string, number][]).map(([face, yIn]) =>
      lumber(
        `anti-twist-${index}-${face}`,
        "blocking",
        "2x4",
        { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: span.lengthIn },
        "flat",
        0,
        { xIn: span.xIn, yIn, zIn: zIn + ANTI_TWIST_WEB_THICKNESS_IN },
        `ties the ${face} chords laterally`,
      ),
    ),
  ];
}

/**
 * 2x4 blocking, cut to fit between the two 2x6s of each joist.
 *
 * > *"small piece of 2x4 cut to fit the height inbetween the 2x6s starting
 * > every 3' from the structural girt."*
 *
 * ⚠ Floors only — *"I guess we dont need blocking between the girts on the
 * roofs."* And a DIFFERENT member from the anti-twist girts, at a different
 * spacing; the first reading of this spec collapsed the two into one.
 */
function buildBlocking(o: FloorRoofPanelOptions, zIn: number, index: number): PanelMember[] {
  const fitIn = o.depthIn - 2 * JOIST_2X6_WIDTH_IN;
  if (fitIn <= 0) return [];
  /* ⚠ Blocking sits INSIDE each joist, so each side is tested on its own
     joist's span rather than on the panel's. On a mitred panel the two
     joists end in different places, so a station can be inside one and
     outside the other — and a single test would then either drop a real
     block or place one in thin air. */
  const mitre = hasFloorRoofMitre(o)
    ? mitredEndBands(o, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN)
    : null;
  return ([
    ["left", 0],
    ["right", o.widthIn - JOIST_2X6_THICKNESS_IN],
  ] as [string, number][])
    .filter(([, xIn]) => {
      if (!mitre) return true;
      /* Taken at the joist's two faces and required at BOTH, so a block
         never pokes out of the bevelled end it sits against. */
      for (const atXIn of [xIn, xIn + JOIST_2X6_THICKNESS_IN]) {
        const clear = mitre.clearRangeIn(atXIn);
        if (zIn < clear.startIn - 1e-9) return false;
        /* ⚠ `PLATE_2X4_WIDTH_IN`, the block's real extent ALONG the span — it
           is built `horizontal` at 90deg, so its 3 1/2in face lies that way.
           Reading the 1 1/2in thickness here left the block 2in into the
           mitred end lid, on the same periodic bands the square panel showed
           before its own bound was fixed. */
        if (zIn + PLATE_2X4_WIDTH_IN > clear.endIn + 1e-9) return false;
      }
      return true;
    })
    .map(([side, xIn]) =>
    lumber(
      `blocking-${index}-${side}`,
      "blocking",
      "2x4",
      { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: PLATE_2X4_WIDTH_IN, lengthIn: fitIn },
      "horizontal",
      90,
      { xIn, yIn: JOIST_2X6_WIDTH_IN, zIn },
      `cut to fit the ${fitIn}in between the 2x6s`,
    ),
  );
}

/**
 * A structural lid: the skin, its two 2x4 plates, and 2x4s laid face to face
 * across the whole lid.
 *
 * > *"Lets also make the interior lid structural. As many 2x4s (vertically
 * > when installed) to the face of the lid to entirely cover it - the last may
 * > need to be ripped."*
 *
 * ⚠ BOTH lids, inside and out — he was asked whether the inner one stayed
 * plain and said to make it structural too. On a 19 3/16in panel that is five
 * full 2x4s and a sixth ripped, which the builder emits at its real ripped
 * width rather than rounding the count.
 */
/**
 * ⚠ **A MITRED END LID: ONE BEVELLED BOARD PER LAYER, RUN ALONG THE CUT.**
 *
 * His choice of 2026-11-15, over stepped blocking:
 *
 * > *one bevelled board* — *"A single board ripped to the facet angle runs
 * > the length of the cut. Fewest parts, one angled rip per panel."*
 *
 * ⚠ **So the 2x4 face TURNS.** A square lid's face is boards laid across the
 * width, each running through the depth — fourteen of them on a 48in panel.
 * Keeping that orientation at a mitre would step the closure in 3 1/2in
 * jumps, which is precisely the option he rejected. Run along the cut
 * instead, the same face is five long boards tiled through the DEPTH, each
 * bevel-cut at both ends to the one saw setting. Fewer parts and a
 * continuous plane, which is what he asked for and what the membrane needs.
 *
 * ⚠ **The last board is RIPPED, not dropped**, exactly as the square lid's
 * last one is: *"the last may need to be ripped"*. A 15 1/2in depth takes
 * four 3 1/2in boards and a fifth at 1 1/2in.
 *
 * ⚠ **Plywood outermost**, his rule of 2026-11-05 — which here means nearest
 * the CUT FACE, measured perpendicular to it rather than along Z. That is
 * the whole reason these layers are placed by perpendicular depth: at 45° a
 * 3/4in skin occupies 1 1/16in of span, and placing it by its own 3/4in
 * would leave a wedge of air outside the plywood.
 */
function buildMitredLid(
  o: FloorRoofPanelOptions,
  atEnd: "start" | "end",
  bands: MitredEnds,
): PanelMember[] {
  const cutLengthIn = bands.cutLineLengthIn(atEnd);
  const angleDeg = bands.angleDeg(atEnd);
  const bevel = `both ends bevelled ${angleDeg.toFixed(2)}deg off square — the panel's ${atEnd} end is mitred in plan`;

  const out: PanelMember[] = [
    {
      memberId: `lid-${atEnd}-skin`,
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      /* The sheet AS CUT: a parallelogram `cutLengthIn` along the cut by the
         panel's full depth. Its own 3/4in is the thickness. */
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: o.depthIn, lengthIn: cutLengthIn },
      orientation: "flat",
      position: {
        xIn: 0,
        /* ⚠ CENTRE through the depth, not the min corner — `memberPrism`
           reads a trapezoid as `yIn ± trapezoidDepthIn / 2`. */
        yIn: o.depthIn / 2,
        zIn: Math.min(...bands.bandPolygon(atEnd, 0, SKIN_THICKNESS_IN).map((c) => c.zIn)),
        rotationDeg: 0,
        trapezoidDepthIn: o.depthIn,
        trapezoidCornersIn: bands.bandPolygon(atEnd, 0, SKIN_THICKNESS_IN),
      },
      role: "skin",
      qty: 1,
      notes: `${atEnd} lid skin — the OUTER layer, plywood facing out; ${bevel}`,
    },
  ];

  /* The face of 2x4s, now laid ALONG the cut and tiled through the depth. */
  let yIn = 0;
  let index = 0;
  while (yIn < o.depthIn - 1e-9) {
    const boardWidthIn = Math.min(PLATE_2X4_WIDTH_IN, o.depthIn - yIn);
    const ripped = boardWidthIn < PLATE_2X4_WIDTH_IN - 1e-9;
    const corners = bands.bandPolygon(atEnd, SKIN_THICKNESS_IN, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN);
    out.push({
      memberId: `lid-${atEnd}-face-${index}`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn: boardWidthIn, lengthIn: cutLengthIn },
      orientation: "flat",
      position: {
        xIn: 0,
        yIn: yIn + boardWidthIn / 2,
        zIn: Math.min(...corners.map((c) => c.zIn)),
        rotationDeg: 0,
        trapezoidDepthIn: boardWidthIn,
        trapezoidCornersIn: corners,
      },
      role: "stud",
      qty: 1,
      notes: ripped ? `ripped to ${boardWidthIn}in wide — the last one on the lid; ${bevel}` : bevel,
    });
    yIn += PLATE_2X4_WIDTH_IN;
    index += 1;
  }
  return out;
}

function buildStructuralLid(o: FloorRoofPanelOptions, atEnd: "start" | "end"): PanelMember[] {
  /* ⚠ The TALL end's lid stands PLUMB, and is the *"vertical structural top
     plate"* of his 2026-10-29 note — the same skin-plus-2x4-faces lid every
     other end gets, just stood vertical instead of square to the panel. It
     is what the membrane runs onto and what the exterior wall laps over. The
     eave end (`start`) is untouched. */
  if (atEnd === "start") {
    const eave = eaveCut(o);
    if (eave) return buildEaveEnd(o, eave);
  }
  const plumb = atEnd === "end" ? plumbEndCut(o, atEnd) : null;
  if (plumb) return buildPlumbEndPlate(o, plumb);

  /* ⚠ **PLYWOOD OUTERMOST AT BOTH ENDS — his rule, 2026-11-05:** *"Plywood
     should always be on the exterior side for lids/plates."*

     It was not. Both lids were laid skin-then-faces from one `zBase`, which
     puts the plywood outboard at the START and INBOARD at the END: measured on
     a 144in floor panel, the start lid read skin 0–0.75 with its 2x4 face
     0.75–2.25, and the end lid read skin 141.75–142.5 with its face
     142.5–144. One lid presented plywood to the next panel and the other
     presented board ends — two different parts on one shop sheet.

     Each layer is now placed from the end it faces. Nothing else moves: the
     lid is still 2.25in thick, the joists still span 2.25 to lengthIn–2.25,
     and B23's girt stations still measure off `lidFaceIn`. The eave fascia and
     the plumb tall-end plate were already built this way (skin at perpendicular
     0, outermost) — only this plain lid disagreed with them. */
  const lidThicknessIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  if (hasFloorRoofMitre(o)) {
    const bands = mitredEndBands(o, lidThicknessIn);
    if (bands.isMitred(atEnd)) return buildMitredLid(o, atEnd, bands);
    /* A square end on an otherwise mitred panel falls through to the plain
       lid below — which is the common case on an octagon, where a panel is
       cut at one end and square at the other. */
  }

  const isStart = atEnd === "start";
  const skinZIn = isStart ? 0 : o.lengthIn - SKIN_THICKNESS_IN;
  const faceZIn = isStart ? SKIN_THICKNESS_IN : o.lengthIn - SKIN_THICKNESS_IN - PLATE_2X4_THICKNESS_IN;
  const out: PanelMember[] = [
    sheet(
      `lid-${atEnd}-skin`,
      "skin",
      SKIN_PLY_SPEC,
      { thicknessIn: SKIN_THICKNESS_IN, widthIn: o.depthIn, lengthIn: o.widthIn },
      { xIn: 0, yIn: 0, zIn: skinZIn },
      `${atEnd} lid skin — the OUTER layer of the lid, plywood facing out`,
    ),
  ];
  // The face of 2x4s, laid across the width, each running through the depth.
  let xIn = 0;
  let index = 0;
  while (xIn < o.widthIn - 1e-9) {
    const widthIn = Math.min(PLATE_2X4_WIDTH_IN, o.widthIn - xIn);
    const ripped = widthIn < PLATE_2X4_WIDTH_IN - 1e-9;
    out.push(
      lumber(
        `lid-${atEnd}-face-${index}`,
        "stud",
        "2x4",
        { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn, lengthIn: o.depthIn },
        "horizontal",
        180,
        { xIn, yIn: 0, zIn: faceZIn },
        ripped ? `ripped to ${widthIn}in wide — the last one on the lid` : undefined,
      ),
    );
    xIn += PLATE_2X4_WIDTH_IN;
    index += 1;
  }
  return out;
}

/**
 * The tall end's vertical structural top plate: the same lid, stood plumb.
 *
 * ⚠ **Every piece here is cut LONGER than the panel is deep.** A plate
 * standing vertical against a panel leaning at the roof's pitch has to span
 * `depth / cos(pitch)` to cover it — 15 1/2in of panel needs 16 3/8in of
 * plate at 4:12. Cutting these to the panel's depth would leave the underside
 * corner open, which is the exact corner the membrane has to turn.
 */
function buildPlumbEndPlate(o: FloorRoofPanelOptions, plumb: PlumbEndCut): PanelMember[] {
  /* ⚠ Down to the WEDGE's bottom, not the panel's — the plate is the face
     the exterior wall laps over, and the wedge is part of that face — and
     cut LEVEL there, because it lands on a top plate. Each of the slab's two
     plumb edges meets that level bottom at its own depth. */
  const slab = (perpendicularStartIn: number, perpendicularEndIn: number): SectionSpacePoint2D[] => {
    const outerBottomYIn = plumb.levelBottomYIn(perpendicularStartIn);
    const innerBottomYIn = plumb.levelBottomYIn(perpendicularEndIn);
    return [
      { yIn: 0, zIn: plumb.setBackAtYIn(0, perpendicularEndIn) },
      { yIn: 0, zIn: plumb.setBackAtYIn(0, perpendicularStartIn) },
      { yIn: outerBottomYIn, zIn: plumb.setBackAtYIn(outerBottomYIn, perpendicularStartIn) },
      { yIn: innerBottomYIn, zIn: plumb.setBackAtYIn(innerBottomYIn, perpendicularEndIn) },
    ];
  };

  const out: PanelMember[] = [
    {
      memberId: `lid-${plumb.atEnd}-skin`,
      material: "plywood",
      speciesGrade: null,
      plySpec: SKIN_PLY_SPEC,
      nominalSize: null,
      actualDimsIn: { thicknessIn: SKIN_THICKNESS_IN, widthIn: plumb.plumbEdgeHeightIn(0), lengthIn: o.widthIn },
      orientation: "flat",
      position: { xIn: 0, yIn: 0, zIn: 0, rotationDeg: 0, sectionCornersIn: slab(0, SKIN_THICKNESS_IN) },
      role: "skin",
      qty: 1,
      notes: `${plumb.atEnd === "end" ? "tall-end" : "eave"} skin, standing PLUMB — cut ${plumb.plumbEdgeHeightIn(0).toFixed(3)}in, not the panel's ${o.depthIn}in depth`,
    },
  ];

  let xIn = 0;
  let index = 0;
  while (xIn < o.widthIn - 1e-9) {
    const widthIn = Math.min(PLATE_2X4_WIDTH_IN, o.widthIn - xIn);
    const ripped = widthIn < PLATE_2X4_WIDTH_IN - 1e-9;
    out.push({
      memberId: `lid-${plumb.atEnd}-face-${index}`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      /* ⚠ Its own edge, not the skin's. A 2x4 face sits 3/4in further in,
         and a level bottom means every plane further in is cut shorter. */
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn, lengthIn: plumb.plumbEdgeHeightIn(SKIN_THICKNESS_IN) },
      orientation: "horizontal",
      position: {
        xIn,
        yIn: 0,
        zIn: 0,
        rotationDeg: 180,
        sectionCornersIn: slab(SKIN_THICKNESS_IN, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN),
      },
      role: "stud",
      qty: 1,
      notes: ripped
        ? `ripped to ${widthIn}in wide — the last one on the plumb ${plumb.atEnd === "end" ? "tall-end" : "eave"} plate`
        : `stands plumb against the ${plumb.atEnd === "end" ? "tall end" : "eave"}`,
    });
    xIn += PLATE_2X4_WIDTH_IN;
    index += 1;
  }
  return out;
}

/**
 * Every physical member of a floor or roof panel.
 *
 * ⚠ What this does NOT yet include, stated so nobody reads its absence as a
 * claim: the roof panel's EAVE and RIDGE CAPS. Tommy, 2026-10-22: *"the L
 * plate sits flat on the top plate and wraps up plum and has structural small
 * vertical 2x4s"*, and the ridge cap is the same part with a plumb end cut.
 * Those are an L in a vertical plane meeting an inclined panel, which needs
 * the roof's own pitch — a parameter this builder does not take yet. Built
 * next, not forgotten.
 */
/**
 * Every physical member of a floor or roof panel.
 *
 * ⚠ **A ROOF'S MITRE IS APPLIED AFTERWARDS, NOT DURING THE BUILD — 2026-11-18,
 * and the order is the whole design.**
 *
 * The builders below carry a FLOOR's mitre inline: its ends are plain lids and
 * the cut reshapes them, so each one has to know. A ROOF panel is built square
 * and then cut by a PLUMB PLANE — his own answer, *"i imagined roof panels to
 * be cut plumb vertically when plan view looking down on the building"* — which
 * leaves every end cut it already carries intact and means not one roof builder
 * has to learn about mitres. See `roofPlanMitre.ts`.
 *
 * ⚠ `floorRoofMitreUnsupportedReason` LIVED HERE and is deleted with the
 * refusal it carried. The one refusal left is measured on real members rather
 * than guessed from options: `applyRoofPlanMitre` reports `uncutMemberIds` for
 * any member whose shape runs through an axis a plumb cut cannot touch.
 */
/** One girt's station along the span, and what it took to put it there. */
export interface FloorRoofGirtStation {
  /** Where the girt's near face really goes. */
  zIn: number;
  /** Where the spacing rule on its own would have put it. */
  targetIn: number;
  /** How far back from `targetIn` it moved to clear a brace. 0 normally. */
  shiftedIn: number;
  /**
   * ⚠ True when there was NO clear position left inside the spacing rule's
   * reach, so the girt sits across a brace anyway. **The rule wins and the
   * crossing is reported** rather than the girt being dropped or the spacing
   * stretched — his own standing condition for leaving a crossing alone is
   * that the Review Log says it is there.
   */
  crossesBrace: boolean;
}

export interface FloorRoofGirtStationPlan {
  stations: FloorRoofGirtStation[];
  /** Stations the lid or a structural girt took out of the run entirely. */
  droppedCount: number;
}

export interface FloorRoofGirtStationContext {
  /** The exterior structural girt's far face, or the panel's own first lid. */
  datumIn: number;
  /** Where the far end's lid begins — see `lidStartsAtIn` at the call site. */
  lidStartsAtIn: number;
  /**
   * Bands a station is **DROPPED** for: the structural girts. Dropping is
   * right there, and for the reason it always was — a structural girt IS
   * blocking at that station, and it is carrying a wall besides.
   */
  dropBandsIn: readonly (readonly [number, number])[];
  /**
   * Bands a station **SHIFTS** off: the roof bracing's boards. Shifting is
   * right there because nothing else is doing the girt's job at that station,
   * so dropping it would open a gap his rule does not allow.
   */
  shiftBandsIn: readonly (readonly [number, number])[];
}

/**
 * Where one family of girts goes along a floor or roof panel's span.
 *
 * ⚠ **HIS 3FT RULE IS A MAXIMUM, AND THAT IS THE WHOLE REASON THE DODGE IS
 * SAFE.** A girt that moves EARLIER than its target cannot break the rule: the
 * interval behind it only shortens, and the next target is measured from where
 * this one really landed, so the interval ahead of it is a full spacing again.
 * A girt that moved LATER would break it. **So this only ever pulls back**,
 * and the spacing is never stretched to buy clearance.
 *
 * ⚠ **WITH NO BANDS TO SHIFT OFF IT IS THE FIXED-STRIDE LOOP IT REPLACES,
 * STATION FOR STATION.** Nothing moves, so the datum never moves, so every
 * station is `datum + k * spacing` exactly as before. Every floor panel and
 * every unbraced roof panel in the app depends on that, so it is asserted
 * rather than assumed.
 *
 * ⚠ **A DROPPED STATION DOES NOT RE-DATUM.** The stride carries on from
 * where the rule put it, not from the last girt actually built — the
 * behaviour the lid and structural-girt drops already had, kept so that
 * dropping one station cannot cascade into moving every station after it.
 *
 * ⚠ A shifted station is floored onto the **1/8in grid**. The band it is
 * dodging is a diagonal board's bounding box, which lands on no grid at all,
 * and flooring moves the girt further from the brace rather than into it.
 */
export function planFloorRoofGirtStationsIn(
  spacingIn: number,
  ownThicknessIn: number,
  ctx: FloorRoofGirtStationContext,
): FloorRoofGirtStationPlan {
  const tolerance = 1e-9;
  const clearsLid = (zIn: number) => zIn + ownThicknessIn <= ctx.lidStartsAtIn + tolerance;
  const clears = (zIn: number, bands: readonly (readonly [number, number])[]) =>
    bands.every(([aIn, bIn]) => zIn + ownThicknessIn <= aIn + tolerance || zIn >= bIn - tolerance);
  /* The band in the way whose start is LATEST, so each pull-back is the
     smallest one that clears anything and the walk converges downwards. */
  const blockerOf = (zIn: number) =>
    [...ctx.shiftBandsIn, ...ctx.dropBandsIn]
      .filter(([aIn, bIn]) => zIn + ownThicknessIn > aIn + tolerance && zIn < bIn - tolerance)
      .sort((a, b) => b[0] - a[0])[0];

  const stations: FloorRoofGirtStation[] = [];
  let droppedCount = 0;
  let fromIn = ctx.datumIn;

  for (let guard = 0; guard < 4096; guard++) {
    const targetIn = fromIn + spacingIn;
    if (!clearsLid(targetIn)) break;
    /* The stride advances from the RULE's station whatever happens below. */
    fromIn = targetIn;

    if (!clears(targetIn, ctx.dropBandsIn)) {
      droppedCount += 1;
      continue;
    }
    if (clears(targetIn, ctx.shiftBandsIn)) {
      stations.push({ zIn: targetIn, targetIn, shiftedIn: 0, crossesBrace: false });
      continue;
    }

    const lowerBoundIn = stations[stations.length - 1]?.zIn ?? ctx.datumIn;
    let zIn: number | null = targetIn;
    for (let step = 0; step < 64 && zIn !== null; step++) {
      const blocker = blockerOf(zIn);
      if (!blocker) break;
      zIn = Math.floor((blocker[0] - ownThicknessIn) * 8) / 8;
      if (zIn <= lowerBoundIn + tolerance) zIn = null;
    }
    if (zIn === null || blockerOf(zIn) !== undefined) {
      stations.push({ zIn: targetIn, targetIn, shiftedIn: 0, crossesBrace: true });
      continue;
    }
    stations.push({ zIn, targetIn, shiftedIn: targetIn - zIn, crossesBrace: false });
    fromIn = zIn;
  }

  return { stations, droppedCount };
}

/**
 * Where every girt goes in ONE floor or roof panel: the datum, the far lid's
 * bound, the structural girts to drop a station for, the braces to dodge, and
 * both families' stations.
 *
 * ⚠ **EXPORTED BECAUSE A SHOP SHEET HAS TO SAY WHAT THE DODGE SPENT.** The
 * alternative was for `deckPanelTakeoff` to work the datum and the lid bound
 * out again beside the builder, which would have been two recipes that agree
 * today. `buildFloorRoofPanelMembers` calls this one, so a girt the sheet
 * describes is the girt the 3D view draws.
 *
 * ⚠ It strips a roof's plan mitre the same way the builder does, so it does
 * not matter whether a caller hands it the raw options or the stripped ones.
 */
/**
 * ⚠ **The stations a caller GAVE, filtered rather than strided** — see
 * `FloorRoofPanelOptions.girtStationsIn`.
 *
 * A given station is dropped, never moved, when it would run into an end lid
 * or into a structural girt: the caller that produced it (the roof zigzag)
 * owns where its bays are, and silently nudging one would put a girt off the
 * bay boundary its diagonals terminate at, which is exactly the disagreement
 * `girtStationsIn` exists to prevent. Nothing is ever SHIFTED here, so
 * `shiftedIn` is 0 on every station and `crossesBrace` is always false.
 */
export function givenFloorRoofGirtStationsIn(
  stationsIn: readonly number[],
  ownThicknessIn: number,
  ctx: FloorRoofGirtStationContext,
): FloorRoofGirtStationPlan {
  const tolerance = 1e-9;
  const stations: FloorRoofGirtStation[] = [];
  let droppedCount = 0;

  for (const zIn of [...stationsIn].sort((a, b) => a - b)) {
    /* The same two bounds the stride answers to: clear of the start lid (and
       of a structural girt there, which the datum already allows for) and
       clear of the far lid. */
    const clearsLid =
      zIn >= ctx.datumIn - tolerance && zIn + ownThicknessIn <= ctx.lidStartsAtIn + tolerance;
    const clearsGirts = ctx.dropBandsIn.every(
      ([aIn, bIn]) => zIn + ownThicknessIn <= aIn + tolerance || zIn >= bIn - tolerance,
    );
    if (!clearsLid || !clearsGirts) {
      droppedCount += 1;
      continue;
    }
    stations.push({ zIn, targetIn: zIn, shiftedIn: 0, crossesBrace: false });
  }

  return { stations, droppedCount };
}

export function floorRoofGirtStationPlans(options: FloorRoofPanelOptions): {
  antiTwist: FloorRoofGirtStationPlan;
  /** Floors only — *"I guess we dont need blocking between the girts on the roofs."* */
  blocking: FloorRoofGirtStationPlan | null;
  context: FloorRoofGirtStationContext;
} {
  const o: FloorRoofPanelOptions =
    options.kind === "roof" && hasFloorRoofMitre(options) ? { ...options, mitreIn: undefined } : options;
  const plumb = plumbEndCut(o, "end");
  const girtEnds = o.kind === "roof" ? [] : (o.structuralGirtEnds ?? []);

  /* Both spacings are measured from the structural girt on a floor and from
     the ridge on a roof — "Girts start from the ridge every 5'". The ridge is
     the panel's own start in this frame, so both cases measure from a datum at
     one end and the loop is the same.

     ⚠ The datum stays the EXTERIOR girt now that B23 puts a second one
     further in, and that is deliberate rather than overlooked: *"starting
     every 3' from the structural girt"* was said when there was one, and
     re-datuming to the interior girt would shift every piece of blocking and
     every anti-twist girt in every floor panel in the app by 11in — a change
     to parts he has already approved, to answer a question he has not been
     asked. First blocking station is unmoved at 40.5in, which clears the
     interior girt's far face by 25in. */
  const datumIn = girtEnds.includes("start") ? SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN : SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;

  /* ⚠ A PLUMB TALL END MOVES THE LAST USABLE STATION BACK, and not by the
     plate's thickness. A girt runs the panel's full depth, so the first
     thing it would hit is the plate's SHORT corner — at the underside,
     where the plumb cut has already pulled back by the full bevel. Bounding
     the loop at the panel's nominal length instead would drive the last
     girt straight through the new plate on every 4:12 roof. */
  /**
   * ⚠ **WHERE THE FAR END'S LID REALLY STARTS — and it is 2 1/4in, not
   * 1 1/2in.**
   *
   * A lid is a plywood skin faced with 2x4s, `SKIN_THICKNESS_IN +
   * PLATE_2X4_THICKNESS_IN` of it, exactly as `buildJoists` already reads
   * when it cuts the joists to run BETWEEN the lids. This bound read only the
   * 2x4 and so admitted a station 3/4in inside the sheet.
   *
   * ⚠ **And a station is not a point — the member standing on it has its own
   * thickness**, which this never allowed for either. Both omissions together
   * are why the two loops below now ask whether the WHOLE member clears the
   * lid rather than whether its near face does.
   *
   * Found 2026-11-16 by sweeping the panel along its LENGTH (the sweep's own
   * note had said floor and roof panels were still unswept). The interference
   * is periodic and narrow, which is why no fixed-size test had ever met it:
   * an anti-twist girt runs into the lid on a span of 66.5-68.5in and every
   * 60in after that, blocking on 42.5-46in and every 36in after. **The 300in
   * span this file pins, and the 192in and 96in runs the app actually lays
   * out, all fall in the clear** — the same way 96in missed the column
   * blocking bug this sweep found in November.
   *
   * ⚠ Dropping the station is the whole fix, and it cannot open a gap wider
   * than the spacing rule allows: the previous station is one spacing back,
   * so the interval left to the lid stays under the 60in or 36in it was
   * placed at. A framer leaves the last short interval to the lid, which is
   * the backing there anyway — the same reasoning the column's own row count
   * carries.
   */
  const lidStartsAtIn = plumb
    ? plumb.setBackAtYIn(o.depthIn, SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN)
    : o.lengthIn - (SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN);

  /**
   * ⚠ **A STATION THAT LANDS ON A STRUCTURAL GIRT IS DROPPED, not shifted.**
   *
   * B23 puts a PAIR of structural girts at every wall-bearing end, and the
   * datum allows for the one at the START — nothing allowed for the pair at
   * the FAR end, which sits inboard of the lid. Found by the same length
   * sweep, and only AFTER the lid fix above: the blocking interference was
   * masking it, which is the ordinary way of these things.
   *
   * Dropping is right rather than nudging: a structural girt IS blocking at
   * that station, and it is carrying a wall besides. Shifting the station
   * would move a piece his spacing rule places from a datum.
   *
   * ⚠ A per-station test rather than a tighter bound, because a girt can sit
   * anywhere along the span — truncating the run at the first one would drop
   * every station past it, including ones with nothing in their way.
   */
  const girtBandsIn = wallBearingGirtStationsIn(o).map(
    (s) => [s.zIn, s.zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN] as const,
  );
  /* ⚠ **THE STATIONS ARE PLANNED, NOT STRIDDEN**, now that the roof
     bracing gives a girt something to dodge — see
     `planFloorRoofGirtStationsIn` for why pulling a station BACK keeps his
     3ft rule and pushing it forward would not. With no bracing the plan is
     the old fixed stride, station for station. */
  const girtStationCtx: FloorRoofGirtStationContext = {
    datumIn,
    lidStartsAtIn,
    dropBandsIn: girtBandsIn,
    shiftBandsIn: o.avoidGirtZBandsIn ?? [],
  };

  const antiTwistThicknessIn = ANTI_TWIST_WEB_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;

  /* ⚠ **GIVEN STATIONS REPLACE THE STRIDE ENTIRELY** — see
     `girtStationsIn`. They are still filtered against the lid and against the
     structural girts, so this is a different PLACEMENT rule rather than an
     escape from the panel's own geometry. */
  const antiTwist: FloorRoofGirtStationPlan =
    o.girtStationsIn === undefined
      ? planFloorRoofGirtStationsIn(ANTI_TWIST_SPACING_IN, antiTwistThicknessIn, girtStationCtx)
      : givenFloorRoofGirtStationsIn(o.girtStationsIn, antiTwistThicknessIn, girtStationCtx);

  return {
    antiTwist,
    blocking:
      o.kind === "floor"
        ? planFloorRoofGirtStationsIn(BLOCKING_SPACING_IN, PLATE_2X4_WIDTH_IN, girtStationCtx)
        : null,
    context: girtStationCtx,
  };
}

/** What the brace dodge cost one panel, in the terms a sheet can print. */
export interface FloorRoofGirtDodgeSummary {
  antiTwistCount: number;
  blockingCount: number;
  /** Girts that moved back off a brace. */
  shiftedCount: number;
  /** The furthest any one of them moved. */
  maxShiftIn: number;
  /**
   * ⚠ Girts with nowhere clear to go, sitting across a brace. A panel at
   * a bay's centre carries all four pieces of the figure, and they can tile
   * its whole span with no gap — so the spacing rule wins and this is the
   * number that says where it did.
   */
  crossesBraceCount: number;
}

export function floorRoofGirtDodgeSummary(options: FloorRoofPanelOptions): FloorRoofGirtDodgeSummary {
  const plans = floorRoofGirtStationPlans(options);
  const all = [...plans.antiTwist.stations, ...(plans.blocking?.stations ?? [])];
  return {
    antiTwistCount: plans.antiTwist.stations.length,
    blockingCount: plans.blocking?.stations.length ?? 0,
    shiftedCount: all.filter((s) => s.shiftedIn > 1e-9).length,
    maxShiftIn: all.reduce((worst, s) => Math.max(worst, s.shiftedIn), 0),
    crossesBraceCount: all.filter((s) => s.crossesBrace).length,
  };
}

export function buildFloorRoofPanelMembers(options: FloorRoofPanelOptions): PanelMember[] {
  const roofMitre = options.kind === "roof" && hasFloorRoofMitre(options) ? options.mitreIn : undefined;
  const o: FloorRoofPanelOptions = roofMitre ? { ...options, mitreIn: undefined } : options;
  const plumb = plumbEndCut(o, "end");
  const members: PanelMember[] = [...buildJoists(o), ...buildStructuralLid(o, "start"), ...buildStructuralLid(o, "end")];
  if (plumb) members.push(...buildTallEndWedge(o, plumb));
  members.push(...buildEndWebs(o, plumb, eaveCut(o), SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN));

  const girtEnds = o.kind === "roof" ? [] : (o.structuralGirtEnds ?? []);
  /* ⚠ A PAIR per wall-bearing end since B23 — one girt under each toe-up
     board. `wallBearingGirtStationsIn` owns where they go and why. */
  /* ⚠ Every structural girt already standing, as z bands. A column girt
     that lands in one of these is the same board asked for twice — see the
     dedupe below. */
  const girtBandsIn: { fromZIn: number; toZIn: number }[] = [];
  for (const station of wallBearingGirtStationsIn(o)) {
    girtBandsIn.push({ fromZIn: station.zIn, toZIn: station.zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN });
    members.push(
      ...buildStructuralGirt(
        o,
        station.zIn,
        station.label,
        station.face === "exterior"
          ? "structural girt web — carries the wall above, cut to the space between the joists"
          : `structural girt web — set in flush with the wall's INTERIOR face (${o.depthIn}in from this end), ` +
            "so the inner toe-up board bears on framing rather than spanning the subfloor between the joists",
      ),
    );
  }

  /* ⚠ The extra girts under a column, built from exactly the same part as
     the end ones — *"more structural girts"*, his words, not a new member.
     Clamped inside the panel so a column near an end cannot push a girt out
     through the lid. */
  const firstFaceIn = SKIN_THICKNESS_IN + PLATE_2X4_THICKNESS_IN;
  const lastFaceIn = o.lengthIn - SKIN_THICKNESS_IN - PLATE_2X4_THICKNESS_IN - STRUCTURAL_GIRT_TOTAL_THICKNESS_IN;
  /* ⚠ **THE CLAMP ABOVE CAN PUT TWO COLUMNS ON ONE GIRT, and until
     2026-11-29 it built the girt twice in the same place.** The clamp exists
     so *a column near an end cannot push a girt out through the lid* — but
     two columns that both want a girt outside the legal band both land on
     `firstFaceIn` (or both on `lastFaceIn`), and two columns closer together
     than a girt is thick collide without any clamping at all. The Tank's F7
     floor panel reported all three members doubled:
     `structural-girt-column_0-web x structural-girt-column_1-web`, and the
     same for the left and right 2x4s.

     Two girts in one place is ONE girt, and the column that lost its own
     still bears on the one that is there — so the duplicate is dropped
     rather than nudged. Nudging would move a girt off the column it was
     requested for, which is the opposite of what it is for.

     ⚠ The index counts girts REALLY BUILT, so the ids a shop reads stay
     contiguous instead of carrying a hole — the same rule the anti-twist
     girts below already follow. */
  let columnGirtIndex = 0;
  for (const atIn of o.extraStructuralGirtsAtIn ?? []) {
    if (lastFaceIn < firstFaceIn) break;
    const zIn = Math.min(Math.max(atIn, firstFaceIn), lastFaceIn);
    const toZIn = zIn + STRUCTURAL_GIRT_TOTAL_THICKNESS_IN;
    if (girtBandsIn.some((b) => zIn < b.toZIn - 1e-9 && b.fromZIn < toZIn - 1e-9)) continue;
    girtBandsIn.push({ fromZIn: zIn, toZIn });
    members.push(...buildStructuralGirt(o, zIn, `column_${columnGirtIndex}`));
    columnGirtIndex += 1;
  }

  const girtPlans = floorRoofGirtStationPlans(o);

  girtPlans.antiTwist.stations.forEach(
    /* ⚠ The index is a girt's place among the girts REALLY BUILT, so the
       ids a shop reads stay contiguous rather than carrying a hole where a
       station was dropped. */
    (station, index) => members.push(...buildAntiTwistGirt(o, station.zIn, index)),
  );

  if (o.kind === "floor") {
    /* ⚠ **`PLATE_2X4_WIDTH_IN`, not its thickness.** Blocking is built
       `horizontal` at 90deg, which `memberBoxSizeIn` maps to
       `{ xIn: thickness, yIn: length, zIn: WIDTH }` — so the 3 1/2in face is
       the one lying along the span. Reading the 1 1/2in here left exactly 2in
       of the interference still in place, which is how this was caught: the
       band narrowed from 42.5-46in to 44.5-46in instead of closing. */
    (girtPlans.blocking?.stations ?? []).forEach((station, blockIndex) =>
      members.push(...buildBlocking(o, station.zIn, blockIndex)),
    );
  }

  if (roofMitre) {
    /* ⚠ **The PITCH, because the cut is plumb and the panel is tilted.**
       Without it the mitre is the one cut in this panel that is square to the
       roof surface instead of vertical — see `plumbSpanSlopeOf`. */
    /* ⚠ **A MITRED END IS CLOSED BY ITS OWN PLATE — his answer, 2026-11-25.**
       The cut saws the end lid off, and what replaces it is one dual-bevelled
       plate on the cut face rather than whatever sliver of the old lid the saw
       happened to leave. So the surviving pieces of that end's lid come out
       and the plate goes in. Only the LID goes — the bearing wedge and the
       webs are structure, not closure, and they stay cut.

       ⚠ **And the STRUCTURE is cut to a deeper plane than the plate's face**,
       so the plate has its 2 1/4in to sit in, exactly as a square panel's lid
       does. See `roofMitreEndPlate.ts`, which has the measurement that forced
       it and the assumption to revisit if he wants the surviving sliver kept
       instead. */
    const plate = planRoofMitreEndPlates(
      {
        widthIn: o.widthIn,
        lengthIn: o.lengthIn,
        depthIn: o.depthIn,
        pitchIn12: o.pitchIn12,
        joistThicknessIn: JOIST_2X6_THICKNESS_IN,
      },
      roofMitre,
    );

    const cut = applyRoofPlanMitre(members, {
      widthIn: o.widthIn,
      lengthIn: o.lengthIn,
      mitreIn: plate.structuralMitre,
      pitchIn12: o.pitchIn12,
    });

    const kept = cut.members.filter(
      (member) => !plate.replacedEnds.some((atEnd) => member.memberId.startsWith(`lid-${atEnd}-`)),
    );
    return [...kept, ...plate.plates];
  }
  return members;
}

/**
 * Lay out one run of floor or roof panels across a building.
 *
 * The first and last panels are the narrow ones that sit under the walls; the
 * rest are field panels, with a closer at every 8ft so the plywood above keeps
 * landing on sheet edges.
 *
 * ⚠ **The 8ft datum is the first FIELD panel, not the building edge**, and
 * that is an interpretation rather than something he said. The edge panel is
 * 13.25in and carries the wall, so counting it into the sheet module would put
 * every seam at a number no diamond is near. Starting the count after it keeps
 * the field — where the diamonds actually help — on the module. Worth one
 * sentence of confirmation before this reaches a cut list.
 *
 * ⚠ **A tail narrower than the minimum is REDISTRIBUTED, not left as a
 * sliver.** Tommy, 2026-10-23: *"Real minimum is 12in for width, though it
 * should Redistribute if not possible"*. Without this a 20ft run closed with a
 * 2.25in panel, which cannot even hold its own two joists. The sliver is
 * pooled backwards into the field panels before it until the pool can be cut
 * into whole panels between the minimum and the module width, and the pool is
 * then divided as evenly as the 1/8in grid allows.
 *
 * ⚠ The redistributed tail no longer lands on the 8ft sheet module — that is
 * unavoidable, and it is why the pool grows backwards from the end rather than
 * spreading the difference over the whole run, which would move every seam.
 *
 * Returns the widths in order, or null when the run cannot be panelised: too
 * short for its two edge panels, or left with a field too small to be a panel
 * and nothing to redistribute it into.
 */
export function planFloorRoofPanelWidthsIn(
  runLengthIn: number,
  /**
   * The LEADING edge panel. ⚠ **0 is legal and means there is no leading edge
   * panel at all** — a run that already begins one wall thickness inside the
   * building has nothing for one to sit under. See `trailingEdgePanelWidthIn`
   * and `planFloorRoofPanelRun`'s `runEndInsetIn`. A zero-width panel is
   * never emitted; the field simply starts at the run's own start.
   */
  edgePanelWidthIn = FLOOR_ROOF_EDGE_PANEL_WIDTH_IN,
  /**
   * ⚠ **THE FIELD MODULE IS AN ARGUMENT NOW — Tommy, 2026-11-19.** It was
   * the `FLOOR_ROOF_PANEL_WIDTH_IN` constant, so the editor's Standard width
   * dial moved the WALLS and left the decks at 24in, silently breaking his own
   * 2026-10-23 stacking rule at every setting but 48. A deck field panel is
   * half a wall panel — `deckFieldWidthForStandardWidthIn` — and the caller
   * passes it. The default keeps every existing call byte-identical.
   */
  fieldPanelWidthIn = FLOOR_ROOF_PANEL_WIDTH_IN,
  /**
   * The TRAILING edge panel, when it differs from the leading one. Defaults
   * to `edgePanelWidthIn`, so every call written before 2026-12-02 is
   * byte-identical.
   */
  trailingEdgePanelWidthIn = edgePanelWidthIn,
): number[] | null {
  const leadIn = Math.max(0, edgePanelWidthIn);
  const trailIn = Math.max(0, trailingEdgePanelWidthIn);
  const edges = (field: number[]) => [...(leadIn > 0 ? [leadIn] : []), ...field, ...(trailIn > 0 ? [trailIn] : [])];
  const fieldIn = runLengthIn - leadIn - trailIn;
  if (fieldIn < 0) return null;
  if (fieldIn === 0) {
    const ends = edges([]);
    return ends.length > 0 ? ends : null;
  }

  /* ⚠ No closer panel any more. The whole field is one width until the run
     runs out.

     ⚠ **THIS NO LONGER PROMISES THE 8FT SHEET MODULE, because the module is
     no longer always 24in.** It used to read "four 24in panels are exactly
     8ft, so the module never drifts off the sheet" — true at the 48in
     standard width and false at two of the five he snapped the dial to on
     2026-11-19. A field of 24, 16 or 12 (from 48, 32, 24) divides 96; 19.5
     and 18 (from 39 and 36) do not, and there their sheathing seams drift off
     the panel joints. The PANELS still stack under the walls at every
     setting, which is the part he asked for; the sheets are the part that
     pays, and the picker says so on the option itself. */
  const widths: number[] = [];
  let placedIn = 0;
  while (placedIn < fieldIn - 1e-9) {
    const widthIn = Math.min(fieldPanelWidthIn, fieldIn - placedIn);
    widths.push(widthIn);
    placedIn += widthIn;
  }

  const field = redistributeNarrowTail(widths, fieldPanelWidthIn);
  if (field === null) return null;
  return edges(field);
}

/** His minimum, given 2026-10-23: *"Real minimum is 12in for width"*. Unlike
 * `floorRoofPanelMinimumWidthIn` — which is measured off the members and says
 * what is geometrically possible — this is a decision about what is worth
 * fabricating, and it is the wider of the two. */
export const FLOOR_ROOF_MIN_PANEL_WIDTH_IN = 12;

/**
 * Divide `totalIn` into `count` panels on the 1/8in grid, summing to exactly
 * `totalIn`.
 *
 * ⚠ Equal division almost never lands on an eighth — 40.75 over 3 is
 * 13.5833 — so the extra eighths are handed out one panel at a time and the
 * last panel absorbs any float residue by subtraction. That keeps his standing
 * rule (the parts sum to the whole, exactly) without pretending the division
 * was even.
 */
export function divideOnEighthGrid(totalIn: number, count: number): number[] {
  const eighths = Math.floor((totalIn / count) * 8) / 8;
  const parts = Array.from({ length: count }, () => eighths);
  let placed = eighths * count;
  for (let i = 0; i < count && totalIn - placed > 0.125 - 1e-9; i++) {
    parts[i] = parts[i]! + 0.125;
    placed += 0.125;
  }
  parts[count - 1] = totalIn - parts.slice(0, count - 1).reduce((a, b) => a + b, 0);
  return parts;
}

/**
 * Pool a too-narrow last panel backwards into the field until what is pooled
 * can be cut into whole panels of a legal width, then re-divide it.
 *
 * Returns the field widths, or null when there is nothing left to pool into
 * and the remainder still cannot be a panel.
 */
function redistributeNarrowTail(
  field: readonly number[],
  fieldPanelWidthIn = FLOOR_ROOF_PANEL_WIDTH_IN,
): number[] | null {
  const last = field[field.length - 1];
  if (last === undefined || last >= FLOOR_ROOF_MIN_PANEL_WIDTH_IN - 1e-9) return [...field];

  for (let pooled = 1; pooled <= field.length; pooled++) {
    const keep = field.slice(0, field.length - pooled);
    const totalIn = field.slice(field.length - pooled).reduce((a, b) => a + b, 0);
    /* Try the most panels the module allows first and work down, so the tail
       stays as close to 19 1/4 as it can.

       ⚠ The search has to be allowed to reach a panel WIDER than the module.
       Capping it there instead refused a 20in field outright — two panels
       would be 10in each, under his minimum, and one 20in panel was ruled out
       by a maximum he never set. Measured: it refused every run from 45 7/8
       to 50 3/8 before this. Redistribution bottoms out just under 24in,
       because above that two panels are both over the minimum and win. */
    for (let count = Math.max(1, Math.ceil(totalIn / fieldPanelWidthIn - 1e-9)); count >= 1; count--) {
      if (totalIn / count < FLOOR_ROOF_MIN_PANEL_WIDTH_IN - 1e-9) continue;
      return [...keep, ...divideOnEighthGrid(totalIn, count)];
    }
  }
  return null;
}

/**
 * How wide to cut the FIRST sheet of plywood so every sheet after it lands on
 * a panel seam.
 *
 * > *"The installers will most likely cut the first piece of plywood to fit,
 * > so however that could work out with being on the grid."* — Tommy,
 * > 2026-10-22, settling where the 8ft module starts.
 *
 * That answer makes the datum question go away. The edge panel is 13.25in and
 * does not belong to the sheet module, so the first sheet is simply trimmed to
 * the last seam it can reach. Measured on a 40ft run: **90 1/4in**, which is
 * on the 1/8in grid, and every full sheet after it lands exactly on a seam —
 * 186.25, 282.25, 378.25, 474.25. The closer does the rest.
 *
 * Returns null when no seam falls within one sheet, which cannot happen on a
 * real building but is not worth asserting away.
 */
export function firstPlywoodSheetWidthIn(panelWidthsIn: readonly number[], sheetLengthIn = 96): number | null {
  let at = 0;
  let best: number | null = null;
  for (const widthIn of panelWidthsIn) {
    at += widthIn;
    if (at <= sheetLengthIn + 1e-9) best = at;
    else break;
  }
  return best;
}

/**
 * How far down the run the plywood keeps landing on a panel seam.
 *
 * ⚠ **Redistribution costs at most one sheet boundary, and this is what
 * reports it.** Pooling a too-narrow tail backwards eats into the last
 * complete 8ft group, so the seam that group would have closed on is gone.
 * Measured across 20–60ft runs: the panels past the last true seam come to at
 * most 105.5in, a sheet and a bit. Before redistribution the tail was a
 * sliver instead, which did not land either — so this is not a cost of
 * redistribution so much as where the run simply stops dividing by 8ft.
 *
 * Returns the distance from the start of the run, or null when not even the
 * first sheet lands on a seam.
 */
export function lastTrueSheetSeamIn(panelWidthsIn: readonly number[], sheetLengthIn = 96): number | null {
  const firstIn = firstPlywoodSheetWidthIn(panelWidthsIn, sheetLengthIn);
  if (firstIn === null) return null;

  const seams = new Set<number>();
  let at = 0;
  for (const widthIn of panelWidthsIn) {
    at += widthIn;
    seams.add(Number(at.toFixed(6)));
  }

  let last = firstIn;
  for (let next = firstIn + sheetLengthIn; seams.has(Number(next.toFixed(6))); next += sheetLengthIn) {
    last = next;
  }
  return last;
}

/* ──────────────────────────────────────────────────────────────────────────
   THE CAPS — the roof panel's two ends.

   > *"We need to put a fancy cap on the exterior/bottom side of the roof
   > panels. Something like a structural girt except perhaps it's odd angle L
   > shaped. That structural cap. The ridge cap is the same thing except to end
   > plumbing cut."*

   and, asked which leg is which:

   > *"on an installed panel roof, the L plate sits flat on the top plate and
   > wraps up plum and has structural small vertical 2x4s."*

   So the L lives in a VERTICAL plane: one leg flat on the wall's top plate,
   the other turning up plumb, stiffened by small vertical 2x4s the way a
   structural lid is. ⚠ The *"odd angle"* is not between the legs — those are
   square to each other. It is where the INCLINED PANEL meets the L, and it is
   the roof's own pitch.
   ────────────────────────────────────────────────────────────────────────── */

/**
 * The flat leg's bearing width — **the whole truss plate, confirmed.**
 *
 * > *"The plate width is now basically the entire truss plate width = 15.5"
 * > usually. This is for the truss plate (2 2x4s and timber hp) and where the
 * > bottom of the roof panels land."* — Tommy, 2026-11-01
 *
 * It stood as *"a reading of his sentence, not a number he gave"* from the
 * 2026-10-22 interview until that line. It is his now, and it is what let the
 * cap finally be PLACED rather than stacked — see
 * `buildRoofPanelCapMembers`.
 */
/**
 * ⚠ **HOW FAR THE ROOF'S TOP SURFACE SITS ABOVE THE PLANE ITS HEIGHTS ARE
 * QUOTED ON — and the ONE place that number may come from.**
 *
 * It is the panel's PLUMB thickness, `depth / cos(pitch)`: 16 3/8in for a
 * 15 1/2in panel at 4:12, not 15 1/2in. A roof panel leans, so the vertical
 * distance through it is longer than it is deep.
 *
 * Two callers need it and they have to agree exactly, which is why this
 * exists rather than each doing its own trigonometry:
 *
 *  - the 3D view's roof ANCHOR, which must clear the plane by this much for
 *    the panel's underside to land on it (the anchor is the panel's TOP,
 *    because member Y runs downward once the panel is tipped);
 *  - the GABLE END's lift, which must rise by this much for its top plate to
 *    finish flush with the roof's top surface.
 *
 * They were computed separately once — one from the depth, one from the
 * plumb thickness — and the roof hung 0.84in below its own plane while the
 * gable rose the full amount. *"Gable end panels should be installed as the
 * top of the roof panels, it looks like they want to go up halfway into the
 * roof panel."* — Tommy, 2026-10-30. Flush is true by construction now:
 * both read this.
 */
export function roofTopAboveRooflineIn(panelDepthIn: number, pitchIn12: number): number {
  return (panelDepthIn * Math.hypot(12, pitchIn12)) / 12;
}

export const ROOF_CAP_SEAT_WIDTH_IN = 15.5;

export interface RoofCapGeometry {
  /** The roof's pitch, rise per 12 of run. */
  pitchIn12: number;
  /** Degrees off square that the panel meets the cap — the "odd angle". */
  panelAngleDeg: number;
  /** The flat leg, bearing on the top plate. */
  seatWidthIn: number;
  /**
   * The plumb leg's height. An inclined panel's end face stands taller than
   * the panel is deep, by exactly `1 / cos(pitch)` — the same reason a rafter
   * is longer than its run.
   */
  plumbHeightIn: number;
  /** How many small 2x4s stiffen the plumb leg, and how wide the last is cut. */
  stiffenerCount: number;
  lastStiffenerWidthIn: number;
}

/**
 * The cap's geometry for a given pitch and panel depth.
 *
 * ⚠ The EAVE and RIDGE caps are the same part — *"The ridge cap is the same
 * thing except to end plumbing cut"* — so this returns one geometry and the
 * caller says which end it is building. What differs is the end cut, not the
 * shape.
 */
export function roofCapGeometry(pitchIn12: number, panelDepthIn: number, panelWidthIn: number, seatWidthIn = ROOF_CAP_SEAT_WIDTH_IN): RoofCapGeometry {
  const panelAngleRad = Math.atan2(pitchIn12, 12);
  const full = Math.floor(panelWidthIn / PLATE_2X4_WIDTH_IN);
  const remainder = panelWidthIn - full * PLATE_2X4_WIDTH_IN;
  return {
    pitchIn12,
    panelAngleDeg: (panelAngleRad * 180) / Math.PI,
    seatWidthIn,
    plumbHeightIn: panelDepthIn / Math.cos(panelAngleRad),
    stiffenerCount: remainder > 1e-9 ? full + 1 : full,
    lastStiffenerWidthIn: remainder > 1e-9 ? remainder : PLATE_2X4_WIDTH_IN,
  };
}

/**
 * The cap's members: the plywood web, its flat seat, and the small 2x4s —
 * **placed as a real L now, in the void they actually fill.**
 *
 * > *"The plate width is now basically the entire truss plate width = 15.5"
 * > usually. This is for the truss plate (2 2x4s and timber hp) and where the
 * > bottom of the roof panels land. The excess height of the roof panels goes
 * > up the vertical plumb flush with the face of the wall."* — Tommy,
 * > 2026-11-01
 *
 * ⚠ **Every piece of this used to sit at `{x:0, y:0, z:0}`** — web, seat
 * and all the stiffeners stacked in one plane at the panel's end, running back
 * into the lid. It was a stack, not an L, which is why the 3D view left the
 * cap out entirely and why a drawn building showed a **15 1/2in x
 * `depth x pitch/12` void** under every roof panel, along the whole wall:
 * *"there is a several inch gap under where the roof panels bear."* On a
 * 15 1/2in wall at 4:12 that gap is 5 1/6in tall.
 *
 * It was left stacked because the seat's bearing width was *"one of the
 * readings of his sentence awaiting a word from him"*. The word above is
 * that: the seat bears the **whole** truss plate, and the plumb leg stands
 * flush with the wall's exterior face.
 *
 * ⚠ **THE VOID IS A RECTANGLE, NOT A WEDGE**, and that is the thing to hold
 * on to. The panel already carries its own plumb fascia on its own LEVEL seat
 * (see `eaveCut`), so what is left under it is bounded by the level seat
 * above, the truss plate below, the wall's exterior face outside and the
 * wall's interior face inside. Its height is `bearingSeat x pitch/12` — the
 * same rise the seat was cut back through.
 *
 * ⚠ **Built in the PANEL's frame, from world measurements.** The cap is the
 * one part of this panel whose shape is defined by level and plumb rather
 * than by the panel's own axes, so it is laid out in (outward-from-the-wall,
 * up) and rotated in — see `capPointIn`. Writing it directly in panel
 * coordinates is how it came to be stacked in the first place.
 */
/**
 * ⚠ **THE EAVE CAP'S OWN SILHOUETTE**, for the box and membrane views.
 *
 * > *"the box and membrane views still have the roof panels' bottoms raised
 * > up"* — Tommy, 2026-11-01
 *
 * Those views draw one prism from `floorRoofPanelOutlineSection`, which is
 * the PANEL. The panel really is raised: it is cut back to a level seat so it
 * can bear on a level plate, and what fills the space underneath is the cap —
 * a separate part, and so missing from a silhouette of the panel alone. The
 * framed view has drawn it since the cap was placed properly; these two had
 * nothing to draw.
 *
 * Returned as the void's full rectangle rather than the L's true outline: a
 * box view says "solid part here", and the rectangle IS the space the cap
 * occupies between the plate and the panel.
 */
export function roofPanelCapOutlineSection(
  options: FloorRoofPanelOptions,
  pitchIn12: number,
): SectionSpacePoint2D[] {
  const eave = eaveCut({ ...options, pitchIn12 });
  if (!eave) return [];
  const hyp = Math.hypot(12, pitchIn12);
  const cos = 12 / hyp;
  const sin = pitchIn12 / hyp;
  const anchorAbovePlateIn = roofTopAboveRooflineIn(options.depthIn, pitchIn12);
  const voidHeightIn = eave.seatIn * (pitchIn12 / 12);
  const seatWidthIn = Math.min(ROOF_CAP_SEAT_WIDTH_IN, options.depthIn);
  if (!(voidHeightIn > 0) || !(seatWidthIn > 0)) return [];
  const point = (uIn: number, vIn: number): SectionSpacePoint2D => {
    const wIn = anchorAbovePlateIn - vIn;
    return { yIn: uIn * sin + wIn * cos, zIn: uIn * cos - wIn * sin };
  };
  return [point(0, 0), point(seatWidthIn, 0), point(seatWidthIn, voidHeightIn), point(0, voidHeightIn)];
}

export function buildRoofPanelCapMembers(
  options: FloorRoofPanelOptions,
  atEnd: "eave",
  pitchIn12: number,
): PanelMember[] {
  const o = options;
  const geom = roofCapGeometry(pitchIn12, o.depthIn, o.widthIn);
  const eave = eaveCut({ ...o, pitchIn12 });
  /* ⚠ No level seat, no cap. Without `bearingSeatDepthIn` the panel's
     underside runs straight to its own corner and there is no rectangular
     void for an L to fill — the shape would be a triangle, which is a
     different part. Returning nothing is honest; guessing a shape is not.
     Every panel the building actually places carries a seat. */
  if (!eave) return [];

  const hyp = Math.hypot(12, pitchIn12);
  const cos = 12 / hyp;
  const sin = pitchIn12 / hyp;
  const tan = pitchIn12 / 12;
  /** The void's own height: the rise the panel's seat was cut back through. */
  const voidHeightIn = eave.seatIn * tan;
  /** How far the panel's top corner at the wall face stands above the truss
   * plate — the same number the 3D anchor clears the roof plane by. */
  const anchorAbovePlateIn = roofTopAboveRooflineIn(o.depthIn, pitchIn12);

  /**
   * (outward-from-the-wall-face, up-from-the-plate) → the panel's own
   * (depth, span). A plain rotation by the pitch about the panel's top corner
   * at the wall face, which is where the anchor puts it.
   */
  const capPointIn = (uIn: number, vIn: number): SectionSpacePoint2D => {
    const wIn = anchorAbovePlateIn - vIn;
    return { yIn: uIn * sin + wIn * cos, zIn: uIn * cos - wIn * sin };
  };
  const box = (u0: number, u1: number, v0: number, v1: number): SectionSpacePoint2D[] => [
    capPointIn(u0, v0),
    capPointIn(u1, v0),
    capPointIn(u1, v1),
    capPointIn(u0, v1),
  ];

  const plyIn = STRUCTURAL_GIRT_PLY_THICKNESS_IN;
  const seatWidthIn = Math.min(geom.seatWidthIn, o.depthIn);
  const webHeightIn = Math.max(0, voidHeightIn - plyIn);

  const members: PanelMember[] = [
    /* ⚠ The SEAT first and FULL WIDTH — his *"the entire truss plate
       width"*. It lies flat on the plate and the plumb leg stands on it, so
       the whole 15 1/2in bears rather than 15in with the web stealing the
       rest. */
    sheet(
      "cap-eave-seat",
      "plate",
      STRUCTURAL_GIRT_PLY_SPEC,
      { thicknessIn: plyIn, widthIn: seatWidthIn, lengthIn: o.widthIn },
      { xIn: 0, yIn: 0, zIn: 0 },
      `flat leg — bears on the whole ${seatWidthIn}in of the truss plate, flush with both wall faces`,
    ),
  ];
  members[0]!.position.sectionCornersIn = box(0, seatWidthIn, 0, plyIn);
  /* A void shorter than the seat's own plywood is no void at all — a flat
     roof, or a pitch so shallow the seat was barely cut back. The seat alone
     is then the whole cap. */
  if (!(webHeightIn > 0)) return members;

  const web = sheet(
    "cap-eave-web",
    "girt_web",
    STRUCTURAL_GIRT_PLY_SPEC,
    { thicknessIn: plyIn, widthIn: webHeightIn, lengthIn: o.widthIn },
    { xIn: 0, yIn: 0, zIn: 0 },
    `plumb leg — stands on the seat, flush with the wall's exterior face; the panel's own fascia meets it ${geom.panelAngleDeg.toFixed(2)}deg off square`,
  );
  web.position.sectionCornersIn = box(0, plyIn, plyIn, voidHeightIn);
  members.push(web);

  /* The small vertical 2x4s behind the plumb leg, edge to edge across the
     panel's width — the same structural-lid construction every other lid in
     this panel uses. ⚠ On a shallow pitch the void is short and these come
     out as blocks rather than studs: at 2:12 a 15 1/2in panel leaves 2 1/16in
     of web. Short is correct here; it is the void's own height. */
  let xIn = 0;
  for (let i = 0; i < geom.stiffenerCount; i++) {
    const widthIn = Math.min(PLATE_2X4_WIDTH_IN, o.widthIn - xIn);
    if (!(widthIn > 0)) break;
    members.push({
      memberId: `cap-eave-stiffener-${i}`,
      material: "dimensional_lumber",
      speciesGrade: LUMBER_SPECIES_GRADE,
      plySpec: null,
      nominalSize: "2x4",
      actualDimsIn: { thicknessIn: PLATE_2X4_THICKNESS_IN, widthIn, lengthIn: webHeightIn },
      /* ⚠ `horizontal` + 180 is the orientation whose X extent is the
         member's WIDTH — see `memberBoxSizeIn`. These run edge to edge
         across the panel, so each must occupy its own 3 1/2in of it; read as
         `vertical` they came out 1 1/2in wide with a 2in gap between every
         pair. */
      orientation: "horizontal",
      position: {
        xIn,
        yIn: 0,
        zIn: 0,
        rotationDeg: 180,
        sectionCornersIn: box(plyIn, plyIn + PLATE_2X4_THICKNESS_IN, plyIn, voidHeightIn),
      },
      role: "stud",
      qty: 1,
      notes: widthIn < PLATE_2X4_WIDTH_IN - 1e-9 ? `ripped to ${widthIn}in wide` : undefined,
    });
    xIn += PLATE_2X4_WIDTH_IN;
  }
  return members;
}

/**
 * The full component schema for a floor or roof panel — the shape a SketchUp
 * exporter would read `members` from, the same wrapper
 * `buildStandardPanelSchema` produces for a wall.
 *
 * ⚠ **`status: "draft"`, deliberately, and it is not pessimism.** Everything
 * here came from one verbal interview on 2026-10-22 and has not been through a
 * fabrication round. Two readings of mine are still awaiting a sentence from
 * him — the cap seat's bearing width and the direction of the 8ft closer — and
 * both are carried as notes on the schema rather than left in a comment
 * nobody exports. A panel that said "locked" while those were open would be
 * claiming a confidence nobody has.
 *
 * ⚠ **`overallDimensions` is the panel AS FABRICATED**, lying in the
 * compressor table: height is its span, depth is the 15.5in through-thickness,
 * width is the module. A roof panel is installed inclined and a floor flat,
 * but neither is built that way, and the shop drawing has to match the table.
 */
export function buildFloorRoofPanelSchema(options: FloorRoofPanelOptions, pitchIn12?: number): PanelComponentSchema {
  const isRoof = options.kind === "roof";
  /* ⚠ The pitch now reaches the MEMBERS, not just the caps: it is what
     plumb-cuts the tall end. Passing it only to the caps, as this did
     before, left the panel itself square and the cap standing against a
     corner that was not there. */
  const members = [...buildFloorRoofPanelMembers(isRoof && pitchIn12 !== undefined ? { ...options, pitchIn12 } : options)];
  if (isRoof && pitchIn12 !== undefined) {
    /* ⚠ ONLY THE EAVE CAP. *"The ridge cap is the same thing except to end
       plumbing cut"* — and the panel's own tall-end lid now IS that plumb
       cut, built as the *"vertical structural top plate"* of his 2026-10-29
       note. Adding a separate ridge cap on top of it would put two plates in
       one place, which is the overlap rule broken by duplication rather than
       by arithmetic. */
    /* ⚠ The seat defaults to the wall's depth here, which is what the
       building itself always passes (`deckPanelTakeoff`) and what his *"the
       entire truss plate width"* describes. Without it the panel has no level
       seat, and the cap — which stands UNDER that seat — would have nothing
       to fill, so a schema asked for without one would quietly come back
       capless. */
    members.push(
      ...buildRoofPanelCapMembers(
        { ...options, pitchIn12, bearingSeatDepthIn: options.bearingSeatDepthIn ?? options.depthIn },
        "eave",
        pitchIn12,
      ),
    );
  }

  const notes: PanelComponentSchema["notes"] = [
    {
      type: "deviation",
      text:
        "The cap's flat leg bears the full wall depth (15.5in) — Tommy, 2026-11-01: \"The plate width is now basically " +
        "the entire truss plate width = 15.5\" usually... and where the bottom of the roof panels land. The excess height " +
        "of the roof panels goes up the vertical plumb flush with the face of the wall.\" That settled the one reading " +
        "this part had been waiting on, and the cap is now placed in the void it fills rather than stacked at the " +
        "panel's end. What is still unconfirmed is its MAKE-UP: 1/2in structural ply for the seat and web with 2x4 " +
        "stiffeners edge to edge, which is this app's reading of \"structural small vertical 2x4s\".",
    },
    {
      type: "deviation",
      text:
        `Field panels are half the project's standard wall width (${FLOOR_ROOF_PANEL_WIDTH_IN}in at the ${2 * FLOOR_ROOF_PANEL_WIDTH_IN}in default) and the edge ones are as wide as the wall is thick. ` +
        "Half, so a deck seam lands under either a wall panel's edge or its centre nailer and the load runs straight down — Tommy, 2026-10-23. " +
        "⚠ At the default, four field panels make exactly 8ft and the sheathing lands on a panel seam every sheet with no drift; that holds wherever the field width divides 96in (24, 16, 12) and NOT at 19 1/2 or 18, which the 39in and 36in standard widths give. " +
        "This replaced a 19 3/16in module whose fifth panel had to be trimmed to 19in to get back onto 96in.",
    },
  ];
  if (isRoof && pitchIn12 === undefined) {
    notes.push({
      type: "deviation",
      text: "No pitch given, so this roof panel carries NO eave or ridge cap. Their geometry depends on the pitch and cannot be guessed.",
    });
  }

  return {
    schemaVersion: "0.1",
    componentType: "panel",
    id: isRoof ? "roof_panel" : "floor_panel",
    displayName: isRoof ? "Roof Panel" : "Floor Panel",
    status: "draft",
    derivedFrom: "standard_panel",
    overallDimensions: { heightIn: options.lengthIn, widthIn: options.widthIn, depthIn: options.depthIn },
    members,
    fasteners: [],
    notes,
    disclaimer: "Reference only — not engineered, not for construction.",
  };
}
