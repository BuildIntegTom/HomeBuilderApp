import { assemblyEnvelopeDepthIn, type ExportableAssembly, type PanelMember } from "@building-integrity/panel-catalog";

/**
 * ⚠ **EVERY FABRICATED ASSEMBLY IN THE BUILDING, in one list, in one shape.**
 *
 * The app plans its parts through six separate pipelines, and each one's
 * groups look different: a wall panel group carries `instances` with slot
 * ids, a floor or roof panel group carries a run and a sheathing plan, a beam
 * group carries a covered length, the cross-tilted row carries a wall
 * direction. An export does not care about any of that — it wants the panel's
 * name, its size, how many the building needs, where they go, and its
 * members.
 *
 * ⚠ **This is the seam the other exports will come through too.** A CSV is
 * the first consumer; a DXF or a spreadsheet wants the same five things. The
 * cost of adding one is then a renderer, not another walk of six pipelines —
 * and, more to the point, a second walk is how two exports come to disagree
 * about what the building contains, which is the defect this codebase keeps
 * finding (see `deckPanelTakeoff`, `crossTiltTakeoff`).
 *
 * ⚠ **`copies` is the number INSTALLED, not the number of sheets.** A
 * fabrication group is one drawing covering N identical panels. A cut list
 * tells a shop how to build one; a purchase needs all N. Conflating them is
 * how a job comes up short, so the two travel separately all the way into
 * the file.
 */

/** The smallest thing each of the app's six group shapes has in common.
 *
 *  ⚠ `storyIndex` added 2026-12-12 and optional on purpose: only the WALL
 *  pipeline stacks, so only its instances carry one. A deck, a beam, a truss
 *  plate and a roof panel each belong to one level of the building by
 *  construction, and absent reads as the ground floor. */
interface GroupLike {
  members: PanelMember[];
  instances: readonly { name?: string; storyIndex?: number }[];
}

export interface AssemblyDescriptor<T extends GroupLike> {
  /** The family, for grouping and for the CSV's first column. */
  panelType: string;
  groups: readonly T[];
  /** The app's own descriptive name for this kind of panel, without its
   *  size — see `ExportableAssembly.typeName`. */
  typeName: (group: T) => string;
  label: (group: T) => string;
  widthIn: (group: T) => number;
  heightIn: (group: T) => number;
  /** Whether these pieces count toward the building's PANEL COUNT — see
   *  `ExportableAssembly.countsAsPanel`. Required, and a function rather
   *  than a flag, because a wall pipeline carries both answers: a Safety
   *  Gap slot and a gable row's filler tile sit in the same groups as real
   *  panels. A new pipeline has to decide rather than inherit. */
  countsAsPanel: (group: T) => boolean;
}

/**
 * ⚠ Where the copies go, as the sheets name them — and **capped**, because a
 * 40ft run's roof row puts 20 names in one cell and a spreadsheet column
 * becomes unreadable. The count is already its own column, so the names are
 * a locator rather than a tally.
 */
const USED_AT_MAX_NAMES = 12;

export function describeUsedAt(instances: readonly { name?: string }[]): string {
  const names = instances.map((i) => i.name).filter((n): n is string => typeof n === "string" && n.length > 0);
  if (names.length === 0) return "";
  if (names.length <= USED_AT_MAX_NAMES) return names.join(", ");
  return `${names.slice(0, USED_AT_MAX_NAMES).join(", ")} … (+${names.length - USED_AT_MAX_NAMES} more)`;
}

export function toExportableAssemblies<T extends GroupLike>(descriptor: AssemblyDescriptor<T>): ExportableAssembly[] {
  return descriptor.groups
    /* ⚠ A group with no installed copies is a drawing of nothing. It can
       happen — a run clamped to zero leaves a group whose instances were all
       dropped — and exporting its parts would put real stock on a purchase
       list for a panel the building does not have. */
    .filter((group) => group.instances.length > 0 && group.members.length > 0)
    .map((group) => ({
      panelType: descriptor.panelType,
      typeName: descriptor.typeName(group),
      label: descriptor.label(group),
      widthIn: descriptor.widthIn(group),
      heightIn: descriptor.heightIn(group),
      /* ⚠ **DERIVED FROM THE PIECES, not asked of the descriptor.** Six
         pipelines would each have had to supply a depth and one of them
         would have been wrong — a wall panel's is the wall thickness, a
         deck panel's is its own joist depth plus two lids, and none of them
         carries the number on the fabrication group. See
         `assemblyEnvelopeDepthIn`. */
      depthIn: assemblyEnvelopeDepthIn(group.members),
      copies: group.instances.length,
      usedAt: describeUsedAt(group.instances),
      /* ⚠ Uncapped on purpose — see `ExportableAssembly.instanceNames`. An
         instance with no name of its own still takes a slot here, so the
         list length always equals `copies` and a per-panel export cannot
         quietly come up short. */
      instanceNames: group.instances.map((i) => i.name ?? ""),
      /* ⚠⚠ **PARALLEL to `instanceNames`, and mapped off the SAME array so
         the two lengths cannot drift** — see
         `ExportableAssembly.instanceStoryIndices`. A panel's name is not
         unique across storeys (both floors have an `N3`), so this is what
         keeps `panelKey` from giving one number to two panels. */
      instanceStoryIndices: group.instances.map((i) => i.storyIndex ?? 0),
      countsAsPanel: descriptor.countsAsPanel(group),
      members: group.members,
    }));
}
