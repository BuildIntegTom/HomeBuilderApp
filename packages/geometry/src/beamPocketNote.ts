import type { MidWallBeamGeometry } from "./wallVerticalBands";

/**
 * ⚠⚠ **WHERE A MID-WALL BEAM LANDS ON A PANEL, DIMENSIONED — his 2026-12-10
 * answer to the question this project could not answer before.**
 *
 * > *"we could make a standard panel, and then do panel surgery on it to
 * > install studs under each lvl and then throw some diagonal bracing zig zag
 * > to brace the studs. And also we can just cut out the area where the beam
 * > is supposed to go ... Easy to cut with chainsaw, as long as the area of
 * > the beam is clearly noted it's dimensions and placement."* — Tommy
 *
 * ⚠⚠ **THE NOTE IS THE DELIVERABLE, NOT THE GEOMETRY.** Asked how far the app
 * should go, he chose *note only, keep the bands*. The cut is made on site
 * with a chainsaw, so a pocket drawn but not dimensioned and located is worse
 * than no pocket at all — it would look settled while telling the crew
 * nothing. Everything here exists to put four numbers on a shop sheet: how
 * big the beam is, how far up its underside sits, how deep the pocket goes
 * through the wall, and how far along the panel it runs.
 *
 * ⚠⚠ **AND THE BEARING FORM NEEDED NO GEOMETRY EITHER — measured 2026-12-10,
 * after he chose it.** Asked where the studs under each LVL should land, he
 * chose *at the panel edges only*. Every panel this app builds already has
 * exactly that: `stud_corner_1`/`stud_corner_2` on the exterior wythe and
 * `stud_corner_3`/`stud_corner_4` on the interior, full height, one per wythe
 * at each edge, on braced and plain panels alike. So the bearing form is
 * **already built** and nothing is added — `planSeamStuds` had been saying as
 * much for a different reason all along, refusing a stud inside an end post
 * because *"the panel joint carries it"*.
 *
 * What was missing was never the wood. It was the sentence telling the shop
 * that those four studs are what carries the beam, and telling the crew on
 * site where to cut. See `formatBeamPocketNote`.
 */
export interface BeamPocketNote {
  /* ⚠ **THERE IS DELIBERATELY NO BEAM INDEX HERE.** The first draft carried
     one, taken from the order the beams were added to the wall — and a test
     comparing a wall built top-first against the same wall built bottom-first
     caught it immediately: the two walls are the same building and every
     dimension agreed, but the indices did not. An identifier that changes
     when nothing about the building changes is a trap on a shop sheet, and
     nothing needed it: a pocket is fully identified by the height of its
     underside. */
  /**
   * ⚠ **The underside of the beam, measured from THE STOREY FLOOR**, not from
   * the panel's own bottom. The two are the same number today, because a
   * panel below a beam starts at the floor — but a beam stacked above another
   * beam's band is not, and a note read with the wrong datum puts a chainsaw
   * through the wrong course of straw. Stated in the frame a tape measure on
   * site is actually in.
   */
  undersideAboveFloorIn: number;
  /** The top of the beam assembly above the storey floor. */
  topAboveFloorIn: number;
  /** How tall the pocket is: the beam assembly's own height. */
  pocketHeightIn: number;
  /**
   * How deep the pocket goes — the full wall thickness. A mid-wall beam is an
   * LVL in each wythe with the straw between them, so the pocket is the whole
   * depth of the panel rather than a notch in one face.
   */
  pocketDepthIn: number;
  /**
   * ⚠ **A beam covers WHOLE SLOTS**, by `startSlotIndex`/`endSlotIndex` — so
   * where it touches a panel at all it runs that panel's entire width, from
   * edge to edge. There is no partial case to dimension, which is why this is
   * the panel's own width rather than a start and an end.
   */
  runsPanelWidthIn: number;
}

/**
 * Every beam that lands on one slot, as a dimensioned note each.
 *
 * ⚠ Empty when no beam covers this slot, which is almost every panel on
 * almost every building — the note appears only where there is something to
 * cut.
 */
export function beamPocketNotesForSlot(
  slotIndex: number,
  slotWidthIn: number,
  depthIn: number,
  beams: readonly MidWallBeamGeometry[],
): BeamPocketNote[] {
  const notes: BeamPocketNote[] = [];
  beams.forEach((beam) => {
    if (slotIndex < beam.startSlotIndex || slotIndex >= beam.endSlotIndex) return;
    notes.push({
      undersideAboveFloorIn: beam.heightIn,
      topAboveFloorIn: beam.heightIn + beam.assemblyHeightIn,
      pocketHeightIn: beam.assemblyHeightIn,
      pocketDepthIn: depthIn,
      runsPanelWidthIn: slotWidthIn,
    });
  });
  return notes;
}

/**
 * ⚠⚠ **THE ONE BEAM THAT LANDS ON *THIS* PANEL'S TOP** — which is the
 * note a shop sheet actually wants, rather than every beam that happens to
 * cross the slot somewhere above.
 *
 * A slot covered by N beams is built as up to N+1 stacked panels, each its
 * own instance carrying `midWallBandIndex`. `computeWallVerticalBandsForSlot`
 * lays them out from the floor up, so **band `k` is the panel directly under
 * covering beam `k`** — band 0 under the lowest beam, band 1 between the
 * first and the second, and the last band (index === the covering count) has
 * nothing above it at all and gets no note.
 *
 * ⚠ **The beams must be read in height order**, not in the order the user
 * added them, or a wall with two beams added bottom-last would hand each
 * panel the other one's dimensions. The sort is here rather than being
 * assumed of the caller, because getting it wrong is silent: both notes are
 * plausible and only a tape measure on site would find it.
 *
 * ⚠ **It is the panel BELOW the beam that gets the note, not the one above
 * it.** That is the panel whose four corner studs carry the load, and it is
 * the one a crew is standing at when they cut. A panel sitting on top of the
 * beam bears on it rather than carrying it, and has nothing to cut.
 */
export function beamPocketNoteForBand(
  slotIndex: number,
  bandIndex: number,
  slotWidthIn: number,
  depthIn: number,
  beams: readonly MidWallBeamGeometry[],
): BeamPocketNote | null {
  const covering = beamPocketNotesForSlot(slotIndex, slotWidthIn, depthIn, beams).sort(
    (a, b) => a.undersideAboveFloorIn - b.undersideAboveFloorIn,
  );
  return covering[bandIndex] ?? null;
}

/** Inches as a shop would write them: whole numbers plain, eighths as a
 *  fraction. 98.125 reads `98-1/8in`, not `98.13in`. */
function shopInches(valueIn: number): string {
  const whole = Math.floor(valueIn + 1e-6);
  const eighths = Math.round((valueIn - whole) * 8);
  if (eighths === 0) return `${whole}in`;
  if (eighths === 8) return `${whole + 1}in`;
  const num = eighths;
  const den = 8;
  const g = (a: number, b: number): number => (b === 0 ? a : g(b, a % b));
  const d = g(num, den);
  const fraction = `${num / d}/${den / d}`;
  /* ⚠ A value under an inch is a bare fraction. The first version printed
     `0-3/4in` for a 3/4in safety gap, which is not how any tape measure or
     cut list writes it — found by reading a real shop sheet, not by a test. */
  return whole === 0 ? `${fraction}in` : `${whole}-${fraction}in`;
}

/**
 * The note as the shop sheet prints it, one line per fact.
 *
 * ⚠ **IT SAYS WHAT CARRIES THE BEAM, not only where the hole is.** The
 * bearing form he chose is the panel's own four corner studs, and a crew
 * reading "cut here" without being told what holds the load above the cut is
 * being handed half a drawing. The two halves are one note on purpose.
 */
export function formatBeamPocketNote(note: BeamPocketNote): string[] {
  return [
    `BEAM POCKET — CUT ON SITE`,
    `Pocket: ${shopInches(note.pocketDepthIn)} deep (full wall thickness) × ${shopInches(note.pocketHeightIn)} high`,
    `Underside: ${shopInches(note.undersideAboveFloorIn)} above this storey's floor`,
    `Top: ${shopInches(note.topAboveFloorIn)} above this storey's floor`,
    `Runs: the full ${shopInches(note.runsPanelWidthIn)} width of this panel, edge to edge`,
    `Bearing: this panel's own four corner studs — one per wythe at each edge. No extra studs are added.`,
    `⚠ Cut to the beam the engineer specifies, not to this opening: these are the dimensions the app reserved.`,
  ];
}
