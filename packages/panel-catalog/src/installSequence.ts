import { panelKey } from "./panelKey";

/**
 * ⚠ **EVERY PANEL'S POSITION IN THE INSTALL SEQUENCE — `0001`, `0002`, … —
 * B35, 2026-11-16.**
 *
 * > *"Could we consider renaming all of the panels to go from point of least
 * > accessability, clockwise, from out to in, from bottom to top by label of
 * > 0000, 0001, 0002, etc."* — Tommy, 2026-11-16
 *
 * ## ⚠ This is a POSITION, not an identity, and the distinction is the whole
 * design
 *
 * A number that counts along the install sequence **renumbers** the moment the
 * design changes: insert one window on the north wall and everything after it
 * shifts by one. That is not a defect to be fixed here, it is what a position
 * IS.
 *
 * ⚠ **And it is exactly the problem the Tip4urTime panel code already
 * solved** — that one is stamped at first export and STORED, specifically so
 * it can never renumber, and it is a join key rather than a name. The
 * stability he admired in that file comes from *storing* it.
 *
 * So the two travel together and mean different things:
 *
 * | | what it is | survives an edit? |
 * | --- | --- | --- |
 * | `P-0007` (the stored code) | **identity** — the join key a crew's pay hangs on | **yes**, by construction |
 * | `0007` (this) | **position** — what comes off the truck next | **no**, and it says so |
 *
 * ⚠ Which is why **nothing here is stored and no migration runs**: his rule
 * that panel identity is DERIVED (*"not from a memory file"*) is untouched,
 * because this is not an identity. Anything printing one of these has to say
 * which revision it is a position in.
 *
 * ## ⚠ The order is HIS, and most of it already existed
 *
 * *"From point of least accessability, clockwise, from out to in, from bottom
 * to top."* — his 2026-11-16 words, quoted as he said them.
 *
 * ⚠⚠ **TWO CLAUSES OF THAT QUOTE ARE SUPERSEDED, 2026-12-12.** He asked for
 * *"interior to exterior, first story to second story and beyond, then after
 * walls comes floor and then roof panels. Well I guess maybe would make more
 * sense for floor to be first"* — so the ring walk is **reversed** and the
 * FLOOR leads the phases. The quote above stays because it is what the
 * ordering was built from and three of its clauses still hold; read it against
 * the per-clause notes below, which are current.
 *
 * Taken one clause at a time:
 *
 * - **Point of least accessibility** is already a real, user-set, persisted
 *   field (`leastAccessibleCorner`) that already drives the truck load order —
 *   from his own earlier words, *"the stack order must correlate to the point
 *   of least accessability."* `computePanelLoadOrder` already rotates the wall
 *   ring to start there.
 * - **Clockwise** is already the walk direction. `wallCompassDirection` treats
 *   screen-up as North and a rectangle is built `A(0,0) → B(w,0) → C(w,d) →
 *   D(0,d)`, which on a y-down plan is clockwise as drawn.
 * - **In to out** is ring-major: ⚠⚠ **REVERSED 2026-12-12** on his
 *   *"interior to exterior"*, asked and confirmed. The interior dividing walls
 *   number first, then a courtyard's inner ring, then the building's own
 *   outline. It reads as the same rule as the clause beside it: you number
 *   first what you can reach last. ⚠ On a courtyard the inner ring **winds the
 *   other way**, which is the trap that made compass directions come out
 *   backwards on an inner ring in October — so the caller resolves "clockwise"
 *   in PLAN and hands over an index, and nothing here counts windings.
 * - **Bottom to top** is two nested things: the stories, and then the bands
 *   within a slot (a sill before the header above it, a mid-wall beam's lower
 *   piece before its upper). ⚠ The storey half measured NOTHING until
 *   2026-12-12 — every wall panel was handed `0` because only the ground
 *   storey reached the export seam at all.
 *
 * ⚠ **And the PHASE comes first, ahead of all of it** — because the sequence
 * is an install order, and his packet order (2026-11-04) is floor sheets,
 * walls, truss plate, roof last. A strict bottom-to-top reading of his words
 * gives the same answer: the deck is under the walls.
 *
 * ## ⚠ Positions are handed IN, never worked out here
 *
 * Every field below is a plain index the caller already has. This module
 * sorts; it does not know what a wall or a courtyard is. That is deliberate:
 * the ring order, the rotation to the least-accessible corner and the
 * clockwise question all have exactly one right answer each, already computed
 * elsewhere, and a second derivation here is how two orders come to disagree
 * about what the crew is holding.
 */

/**
 * The install phases, in order. ⚠ **His packet order, not a guess** —
 * *"floor sheets first, walls, truss plate, roof last"* (2026-11-04), and
 * confirmed again on 2026-12-12: *"would make more sense for floor to be
 * first if the project contains them."*
 */
export const INSTALL_PHASE_ORDER = ["floor", "wall", "roof-bearing", "roof"] as const;

export type InstallPhase = (typeof INSTALL_PHASE_ORDER)[number];

export interface InstallSequenceItem {
  /**
   * The pipeline family — the same string `ExportableAssembly.panelType`
   * carries. ⚠ **Part of the key, because a stencilled name is only unique
   * WITHIN a pipeline**: a wall panel and a deck panel can both be the first
   * of their run. That is the Tip4urTime ledger's own reasoning and the same
   * failure it guards (two families sharing a name, a crew paid once for two
   * panels).
   */
  family: string;
  /** The stencilled instance name — `N3`, `F12`. May be empty. */
  name: string;
  phase: InstallPhase;
  /**
   * ⚠ **Which families go first WITHIN a phase — and this one is the app's
   * own reading, not his instruction.**
   *
   * His clauses place a PANEL: least-accessible corner, clockwise, out to in,
   * bottom to top. They do not place the tie-and-tackle that goes in among
   * them — a spanning header over three panels, a Mid-Wall Bond Beam partway
   * up a wall. Those belong to a wall but the app does not know where in the
   * sequence a crew would hang one.
   *
   * So inside a phase: **everything with a real position comes first, in full
   * positional order (`groupRank` 0), and the rest follow in the app's own
   * pipeline order.** Stated rather than implied, because the alternative —
   * leaving them at the default and having a beam number 0001 ahead of every
   * panel on the building — is the bug this field exists to stop.
   *
   * ⚠ If a beam's own wall ever reaches here, give it that wall's indices and
   * drop it back to rank 0; it will slot in beside the panels it ties.
   */
  groupRank?: number;
  /**
   * ⚠⚠ **A SORT RANK, NOT THE PHYSICAL STOREY — and the distinction is why
   * there are two fields here (2026-12-12).**
   *
   * 0 = the ground storey, bottom to top. ⚠ But a **gable row is given
   * `stories.length`** by `page.tsx` so the whole row sorts above the top
   * storey's wall panels, which is also the order it is built in — and
   * `stories.length` is not a storey anybody stands on. Reusing this for
   * `panelKey` would give a gable tile a key naming a storey that does not
   * exist, which would then match nothing in the panel-number ledger and
   * leave every gable tile unnumbered.
   *
   * So: **`storyRank` sorts, `storyIndex` identifies.**
   */
  storyRank?: number;
  /**
   * ⚠ **The PHYSICAL storey, for `panelKey` — 0 is the ground floor.**
   *
   * A panel's name is not unique across storeys (both floors have an `N3`),
   * so this is what keeps `computeInstallSequence` from giving one install
   * step to two panels — and what makes the step this module returns findable
   * under the same key `panelNumberKeys` builds.
   */
  storyIndex?: number;
  /**
   * ⚠ 0 = the INTERIOR dividing walls; the outer ring is last. **Reversed
   * 2026-12-12** on his answer — see `installRingWallOrder`, which is the one
   * place that works this out.
   */
  ringIndex?: number;
  /** Position in the ring AFTER it has been rotated to start at the
   *  least-accessible corner, walking clockwise in plan. */
  wallIndex?: number;
  /** Position along that wall, in the wall's own run direction. */
  slotIndex?: number;
  /** Bottom to top WITHIN one slot — a window's sill is 0 and the header
   *  above it is 1; a Mid-Wall Bond Beam's lower piece comes before its
   *  upper. Slots that hold one panel leave it at 0. */
  bandIndex?: number;
  /**
   * ⚠ **The tie-breaker, and it is never a coin toss.** The order the app's
   * own pipeline produced this item. Two items identical on every field above
   * fall back to it, which keeps the sequence **total** — so the same
   * building always numbers the same way, and a renumber can only ever be
   * caused by a real change to the building.
   *
   * It carries the whole order for the families that have no wall position at
   * all (deck panels, beams), where the pipeline's own order is the only
   * answer there is and pretending otherwise would be inventing one.
   */
  pipelineIndex: number;
}

function phaseRank(phase: InstallPhase): number {
  return INSTALL_PHASE_ORDER.indexOf(phase);
}

/** The sort fields, outermost first. Every one is "lower installs earlier". */
function rankOf(item: InstallSequenceItem): number[] {
  return [
    phaseRank(item.phase),
    item.groupRank ?? 0,
    /* ⚠ The RANK, not the physical storey — see `storyRank`'s own note. */
    item.storyRank ?? 0,
    item.ringIndex ?? 0,
    item.wallIndex ?? 0,
    item.slotIndex ?? 0,
    item.bandIndex ?? 0,
    item.pipelineIndex,
  ];
}

export function compareInstallSequence(a: InstallSequenceItem, b: InstallSequenceItem): number {
  const ra = rankOf(a);
  const rb = rankOf(b);
  for (let i = 0; i < ra.length; i++) {
    const d = ra[i]! - rb[i]!;
    if (d !== 0) return d;
  }
  return 0;
}

/* ⚠ **THERE IS NO FORMATTER HERE ANY MORE, AND THAT IS THE POINT — B36
   stride 2, 2026-11-18.** This module used to export
   `formatInstallSequenceNumber`, which zero-padded a step to four digits and
   so made an ORDER look exactly like an IDENTITY: a panel could read install
   `0042` and crew code `P-0017` at once, and the two counted in different
   orders. A step is a plain integer now, printed as "step 42 of 134", and the
   four-digit token belongs to `formatPanelNumber` (`panelNumber.ts`) alone. */

/**
 * Every item's 1-based position, keyed by `panelKey`.
 *
 * ⚠ **A duplicate key keeps its FIRST position rather than overwriting.** Two
 * items that key the same are the same panel as far as every consumer is
 * concerned, and taking the later one would mean the number on the drawing and
 * the number on the sheet could differ for one panel.
 *
 * ⚠⚠ **It STOPPED being hypothetical on 2026-12-12 and the key had to grow.**
 * The note here used to say it could not happen because *"names are unique
 * within a family"*. They are not: `allPanelInstances` counts its series per
 * storey, so a two-storey building has an `N3` on each floor in the one
 * `"Wall panel"` family. The moment an upper storey reached the export seam,
 * sixty-odd upper panels would have silently taken the ground floor's steps
 * and been skipped by this map — numbered nowhere, drawn nowhere. `storyIndex`
 * is in the key for that reason, and this guard is back to being a guard
 * against a future pipeline rather than against the present.
 */
export function computeInstallSequence(items: readonly InstallSequenceItem[]): Map<string, number> {
  const ordered = [...items].sort(compareInstallSequence);
  const byKey = new Map<string, number>();
  let n = 1;
  for (const item of ordered) {
    const key = panelKey(item.family, item.name, item.pipelineIndex, item.storyIndex);
    if (byKey.has(key)) continue;
    byKey.set(key, n);
    n += 1;
  }
  return byKey;
}

/**
 * ⚠⚠ **EACH KEY'S INSTALL PHASE — the input the number BLOCKS need (2026-12-13).**
 *
 * > *"one idea is we could assign floor panels range to be 1-199, wall panels
 * > to be 200-499, and roof panels to be 500-999"* — Tommy, 2026-12-13
 *
 * `computeInstallSequence` throws the phase away: it returns step numbers, and
 * a step number cannot say which block a panel belongs in. Rather than widen
 * that return type and touch every caller, this walks the same items and
 * answers the one extra question.
 *
 * ⚠ **Sorted with `compareInstallSequence` first, so "first wins" on a
 * duplicate key means exactly what it means over there.** Two items sharing a
 * key but disagreeing about their phase would otherwise resolve differently in
 * the two functions, and a panel would be numbered out of the block its own
 * install step sits in.
 */
export function computeInstallPhaseByKey(
  items: readonly InstallSequenceItem[],
): Map<string, InstallPhase> {
  const ordered = [...items].sort(compareInstallSequence);
  const byKey = new Map<string, InstallPhase>();
  for (const item of ordered) {
    const key = panelKey(item.family, item.name, item.pipelineIndex, item.storyIndex);
    if (byKey.has(key)) continue;
    byKey.set(key, item.phase);
  }
  return byKey;
}

/**
 * The install STEPS one fabrication sheet covers — ⚠ **a TAG on a shared
 * sheet, never a group key.**
 *
 * A Shop Fabrication page covers every panel that is physically the same, and
 * that grouping is what keeps a Tiny House at roughly a dozen sheets instead
 * of 74. Keying a sheet on a unique number would un-group the entire packet
 * and retire B25's pusher-head order with it. So the sheet keeps saying what
 * to build, and adds the positions it covers.
 *
 * Sorted numerically, not in the group's own order, because the crew reads it
 * against a sequence.
 */
export function installStepsForSheet(
  instanceKeys: readonly string[],
  sequence: ReadonlyMap<string, number>,
): number[] {
  return instanceKeys
    .map((key) => sequence.get(key))
    .filter((n): n is number => n !== undefined)
    .sort((a, b) => a - b);
}
