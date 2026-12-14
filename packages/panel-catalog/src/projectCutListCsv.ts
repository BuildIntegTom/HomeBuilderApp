import type { PanelMember } from "./componentSchema";
import { buildCsv, type CsvCell } from "./csv";
import { computePanelCutList } from "./panelCutList";

/**
 * ⚠ **ONE FABRICATED ASSEMBLY, flattened to what an export needs.**
 *
 * Every fabrication group in this app is a different shape — a wall panel
 * group carries instances with slot ids, a floor panel group carries a run
 * and a plan, a beam group carries a covered length. What an export wants
 * from all of them is the same five things, so the caller reduces its own
 * groups to this and the exporters stop caring which pipeline produced what.
 *
 * ⚠ **This is deliberately the shape a DXF or a spreadsheet export would
 * want too**, not a CSV-specific one. The next export reads the same list.
 */
export interface ExportableAssembly {
  /** "Standard", "Floor Panel", "Truss Plate" — the family, for grouping. */
  panelType: string;
  /**
   * ⚠ **The app's own descriptive name for this KIND of panel** — "Standard
   * Panel", "Corner Panel", "Window Header", "Box Beam", "Floor
   * Panel" — as distinct from `panelType`, which is the coarse family the cut
   * list groups by, and from `label`, which also carries the size.
   *
   * Added 2026-11-14 for the Tip4urTime export, whose own type column Tommy
   * asked to carry these rather than four buckets: *"I really like where
   * we're headed with the current naming scheme with the apps dozen
   * descriptive names."*
   */
  typeName: string;
  /** What its own Shop Fabrication sheet is titled. */
  label: string;
  widthIn: number;
  heightIn: number;
  /**
   * ⚠ **How deep the assembled thing is — the THIRD dimension, added
   * 2026-11-15 so a shop item can be measured by its largest face.**
   *
   * A Safety Gap is 3/4in wide and 10ft tall, and those two numbers describe
   * a sliver. Its real face is the 15.5in through the wall by the 10ft, and
   * without a depth on this row that face cannot be computed at all — which
   * is why the export used to report 0.63 sq ft for a piece a crew carries as
   * a 12.9 sq ft sheet.
   *
   * Derived from the members by `assemblyEnvelopeDepthIn`, not stated by the
   * pipeline — see that function for why.
   */
  depthIn: number;
  /** How many identical copies the building needs. */
  copies: number;
  /** Where they go, as the sheet names them: "N1, N3, E2". */
  usedAt: string;
  /**
   * ⚠ **Every copy's own stencilled name, UNCAPPED** — the same names
   * `usedAt` summarises, before it truncates them for a readable spreadsheet
   * cell.
   *
   * `usedAt` is a locator for a person; this is the list. An export that
   * needs a row PER PHYSICAL PANEL rather than per drawing reads this, and
   * truncating it would silently drop panels from a crew's pay.
   */
  instanceNames: readonly string[];
  /**
   * ⚠⚠ **Which STOREY each copy is on, parallel to `instanceNames` — 0 is the
   * ground floor. Added 2026-12-12.**
   *
   * ⚠ **Optional, and absent reads as "all of them are on the ground"**,
   * which is true of every pipeline but the wall panels: a deck, a beam, a
   * truss plate and a roof panel each belong to one level of the building by
   * construction. Only the walls stack, and only they supply this.
   *
   * ⚠ **It exists because a panel's NAME is not unique across storeys.**
   * `allPanelInstances` counts its series per storey, so a two-storey
   * building has an `N3` on each floor. `panelKey` needs the storey or the two
   * take one number — *"a crew would be paid once for two panels."* See
   * `assemblyPanelKeys`, the one formula that reads this.
   *
   * ⚠ The length is the same as `instanceNames`' by construction in
   * `toExportableAssemblies`, which maps both off the same `instances` array.
   * A reader indexes it rather than zipping, so a short one would read
   * `undefined` and fall back to the ground rather than throwing — the safe
   * direction, but not a licence to build one by hand.
   */
  instanceStoryIndices?: readonly number[];
  /**
   * ⚠ **Whether these pieces count toward the building's PANEL COUNT** — not
   * whether they are fabricated, shipped, claimable or paid for, all of which
   * are true for every assembly in this list.
   *
   * > *"Safety gaps should also populate in the things to make in the shop as
   * > well as beams and stuff like that. Those simply don't count as panels.
   * > But maybe they count as surface area! It should show that they have done
   * > it and claimed it, it just doesn't count for panel count."* — Tommy,
   * > 2026-11-14
   *
   * So it is false for a Safety Gap (a plywood filler sheet) and for every
   * beam — Box Beam, Truss Plate, Mid-Wall Beam, Spanning Header — which is
   * exactly the set the Project Summary's own `panelCounts` leaves out. The
   * two are derived from one place on purpose: a crew's panel count and the
   * number on the Summary have to be the same number.
   */
  countsAsPanel: boolean;
  members: PanelMember[];
}

export interface ProjectCutListCsvInput {
  projectName: string;
  siteName: string;
  /** ISO date, for the file's own header row. */
  dateIso: string;
  assemblies: readonly ExportableAssembly[];
}

/**
 * ⚠ **THE PROJECT'S WHOLE CUT LIST, as one flat table.**
 *
 * Every Shop Fabrication sheet already computes its own cut list; this is
 * the same rows, from the same `computePanelCutList`, for every assembly at
 * once. A shop opens one file and sorts it however they are actually
 * working — by material to pull stock, by length to gang-cut, by panel to
 * build.
 *
 * ⚠ **Two quantity columns, and the difference matters.** `Qty per panel` is
 * what the sheet shows; `Qty total` multiplies it by how many copies the
 * building needs. A sheet is an instruction for building ONE; a purchase is
 * for all of them, and conflating the two is how a job comes up short.
 *
 * ⚠ **Two length columns too.** `Length` is what the sheet prints and a saw
 * is set to (`47½"`, or a long point on a bevel); `Length (in)` is the same
 * figure as a plain decimal, because a spreadsheet cannot sum `47½"`. They
 * come from the same member, so they cannot disagree.
 */
export function buildProjectCutListCsv(input: ProjectCutListCsvInput): string {
  const headers = [
    "Panel type",
    "Panel",
    "Width (in)",
    "Height (in)",
    "Copies",
    "Used at",
    "Letter",
    "Part",
    "Material",
    "Qty per panel",
    "Qty total",
    "Length",
    "Length (in)",
    "Angle",
    "How to cut it",
  ];

  const rows: CsvCell[][] = [];
  for (const assembly of input.assemblies) {
    for (const row of computePanelCutList(assembly.members)) {
      /* The decimal beside the printed label. Taken from the first member
         sharing this letter, which is the one the label was formatted from —
         a letter exists precisely because its members are identical. */
      const lengthIn = row.members[0]?.actualDimsIn.lengthIn;
      rows.push([
        assembly.panelType,
        assembly.label,
        round(assembly.widthIn),
        round(assembly.heightIn),
        assembly.copies,
        assembly.usedAt,
        row.letter,
        row.partLabel,
        row.materialLabel,
        row.qty,
        row.qty * assembly.copies,
        row.lengthLabel,
        lengthIn === undefined ? "" : round(lengthIn),
        row.angleLabel,
        row.cutNote,
      ]);
    }
  }

  return buildCsv(headers, rows, {
    preamble: [
      ["Building Integrity — project cut list"],
      ["Project", input.projectName],
      ["Site", input.siteName],
      ["Exported", input.dateIso],
      [
        "Note",
        "Fabricator document, not engineer-stamped. Every length is the piece AS CUT — a bevelled piece is given at its LONG POINT, with the angle in its own column.",
      ],
      [],
    ],
  });
}

/** Inches to 1/1000, which is finer than anything this app cuts to and keeps
 * a spreadsheet from showing 47.624999999999996. */
function round(valueIn: number): number {
  return Math.round(valueIn * 1000) / 1000;
}
