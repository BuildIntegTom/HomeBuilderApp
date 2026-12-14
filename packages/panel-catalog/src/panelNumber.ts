import { assemblyPanelKeys } from "./panelKey";
import { INSTALL_PHASE_ORDER, type InstallPhase } from "./installSequence";

/**
 * ⚠ **ONE NUMBER PER PANEL — `0001`, `0002`, … — B36 stride 2, 2026-11-18.**
 *
 * > *"gosh i do like the 0001 naming convention though... true true confusing
 * > if panels move around and such but like... who cares if at the begining of
 * > the design the panels jump around drastically. if there was some fool
 * > proof way to make 0001 naming scheme work id be open to it."*
 * > — Tommy, 2026-11-17
 *
 * He can have it, and this module is the foolproof part.
 *
 * ## ⚠ There used to be THREE numbers on one panel, and two of them were four
 * digits long
 *
 * | | what it was | frozen? |
 * | --- | --- | --- |
 * | `N3` | which wall, which position along it | derived |
 * | `0042` (B35's install number) | position in the install sequence | derived |
 * | `P-0017` (the crew code) | the join key a crew's pay hangs on | stored at first export |
 *
 * ⚠ **A panel could be install number `0042` and code `P-0017` at the same
 * time**, and both were shown to crews. Worse, the two counted in DIFFERENT
 * ORDERS: codes were stamped in the export pipeline's order (walls, roof
 * bearing, beams, decks) while install numbers counted in his own install
 * order, so the two never agreed about which panel `0028` was, from the very
 * first export. That is the question this stride answers.
 *
 * ## ⚠ A NUMBER is an identity. An ORDER is an order.
 *
 * - **The number identifies the panel.** It must never change once anybody
 *   has acted on it — and before that, nobody cares what it is.
 * - **The install order is a separate fact** — *"step 42 of 134"* — recomputed
 *   freely forever, because it describes the build, not the part. It is a
 *   plain integer now, deliberately **not** zero-padded, so a column of steps
 *   can never be misread as a column of panel numbers. That padding was the
 *   whole mechanism of the hazard above.
 *
 * ## The rule, in three lines
 *
 * 1. **While designing**: nothing is stored. A panel's number is its install
 *    position, so it reads `0001`… from the first drawn wall and it JUMPS as
 *    the design changes. That is his *"who cares"*, and it is why a
 *    provisional number says so wherever it is printed.
 * 2. **At issue** — the project going to a shop or a crew — every panel takes
 *    the next unused number **in install order**, and the ledger is stored
 *    with the project. ⚠ Numbering in install order is what makes a fresh
 *    project's numbers CONTINUOUS across that moment: the provisional `0042`
 *    is stamped as `0042`, so nothing a person has already read moves.
 * 3. **After that**: a stamped panel keeps its number forever. A panel added
 *    later takes the next unused number at the NEXT issue, and reads as
 *    awaiting one until then — never as a provisional number, which could
 *    collide with a number already issued to a different panel. ⚠ **A deleted
 *    panel's number is retired, never reissued**, because `nextSeq` only ever
 *    goes forward.
 *
 * ⚠ **His rule that panel identity is DERIVED — *"not from a memory file"* —
 * is the one thing this crosses, and deliberately.** It was written against a
 * CATEGORY field that a drawing would contradict, and the derived thing it
 * protects (which wall, which position) is untouched and is now carried as its
 * own separate field. What is stored here is the opposite case: a number whose
 * entire job is to survive a redraw, which no derivation can do. A panel's
 * location is still derived; its NUMBER is remembered.
 */
export interface PanelNumberLedger {
  /**
   * Key (see `panelKey`) to the number it was stamped with — `"0042"`.
   *
   * ⚠ **The field is called `codesByKey` for a reason worth stating: it is the
   * name in every project file already written.** Renaming it would make an
   * older build read `undefined` and reissue every number in the project,
   * which is the one failure this whole module exists to prevent. The name is
   * historical; the thing is a panel number.
   */
  codesByKey: Record<string, string>;
  /** The next number to issue. ⚠ Monotonic — see the doc comment above.
   *
   * ⚠ **Only used when no phase map is supplied.** Since 2026-12-13 the live
   * path counts per phase (`nextSeqByPhase`); this stays the counter for a
   * caller that has no phases, and for every project file written before the
   * blocks existed. */
  nextSeq: number;
  /**
   * ⚠⚠ **ONE COUNTER PER INSTALL PHASE — the number BLOCKS, 2026-12-13.**
   *
   * > *"one idea is we could assign floor panels range to be 1-199, wall
   * > panels to be 200-499, and roof panels to be 500-999"* — Tommy
   *
   * ⚠ **Optional, and absent means the legacy single counter**, which is
   * byte-identical to every project file already written. The same reasoning
   * that keeps `codesByKey` under its old name: a field an older build does
   * not know about must not change what that build reads.
   *
   * ⚠ **`projectFile.ts` must carry it.** The ledger is normalised there
   * field by field, so a field this type gains and that normaliser does not
   * is silently dropped on load — and a dropped counter restarts every block
   * at its start and collides with numbers already issued.
   */
  nextSeqByPhase?: Partial<Record<InstallPhase, number>>;
}

/**
 * ⚠⚠ **THE FOUR BLOCKS — his 2026-12-13 idea, sized to the measurements.**
 *
 * | | | largest measured need |
 * | --- | --- | --- |
 * | 001-199 | floor | 25 (The Tank) |
 * | 200-599 | wall, gables included | 68 (The Tank) |
 * | 600-699 | roof bearing | — |
 * | 700-999 | roof | 48 (The Tank) |
 *
 * ⚠ **His own proposal gave the roof the largest block and the walls the
 * smallest, and the measurements say that is backwards.** Walls are the
 * largest family on every template; the roof overtakes the floor only once
 * the roof is peaked rather than shed. See
 * `docs/queue-2026-12-13-panel-numbering-scheme.md` for the counts.
 *
 * ⚠ **A block can overflow, and the overflow is REPORTED, never absorbed.**
 * Numbering simply continues past the end — spilling into the next block's
 * range — because refusing to number a real panel is worse. `panelNumbering`
 * returns the phases it happened to.
 */
export const PANEL_NUMBER_BLOCKS: Record<InstallPhase, { start: number; end: number }> = {
  floor: { start: 1, end: 199 },
  wall: { start: 200, end: 599 },
  "roof-bearing": { start: 600, end: 699 },
  roof: { start: 700, end: 999 },
};

/**
 * ⚠ **The phase a key takes when the install sequence never placed it.**
 *
 * `installOrder` already has this case and answers it with `Infinity` — sort
 * it last rather than drop it. A number needs a block, not a sort position,
 * so the answer here is the wall block: it is the largest, and walls are the
 * overwhelming majority of what this app builds. Numbering a stray panel into
 * the commonest block is recoverable; leaving it unnumbered is not.
 */
const FALLBACK_PHASE: InstallPhase = "wall";

/** Every number already handed out, as numbers. ⚠ Parsed rather than compared
 *  as strings, because a ledger written before 2026-12-13 pads to four and one
 *  written after pads to three — `"0042"` and `"042"` are the same number and
 *  reusing it would be the same failure either way. */
function usedNumbers(ledger: PanelNumberLedger): Set<number> {
  const used = new Set<number>();
  for (const code of Object.values(ledger.codesByKey)) {
    const n = Number(code);
    if (Number.isFinite(n)) used.add(n);
  }
  return used;
}

/**
 * ⚠⚠ **A LEDGER WRITTEN BEFORE THE BLOCKS CAN ALREADY OCCUPY ONE.**
 *
 * The obvious seed — "start this phase at its block start" — collides the
 * moment a pre-block project ran past 199: its numbers are a single run from
 * 1, so a 250-panel project already owns 200–250, and the first new wall panel
 * would have been stamped `200` on top of one. That is the single failure this
 * whole module exists to prevent, arriving by the back door of the thing meant
 * to organise it.
 *
 * So a phase with no counter yet starts **after the highest number already
 * sitting inside its block**, and `stampPanelNumbers` then steps over any
 * stragglers one at a time. Both halves are needed: the seed handles the
 * contiguous legacy run, the step handles a ledger with holes in it.
 */
function nextSeqForPhase(ledger: PanelNumberLedger, phase: InstallPhase): number {
  const stored = ledger.nextSeqByPhase?.[phase];
  if (stored !== undefined) return stored;
  const block = PANEL_NUMBER_BLOCKS[phase];
  let start = block.start;
  for (const n of usedNumbers(ledger)) {
    if (n >= block.start && n <= block.end && n >= start) start = n + 1;
  }
  return start;
}

export const EMPTY_PANEL_NUMBER_LEDGER: PanelNumberLedger = { codesByKey: {}, nextSeq: 1 };

/**
 * ⚠ **THREE digits since 2026-12-13, four before it.** *"I think we could
 * perhaps default to using 3 digits just to save on stencil paint."* — Tommy.
 *
 * Three is exactly the space the blocks need: `PANEL_NUMBER_BLOCKS` spends the
 * leading digit on the phase, so `001`-`999` is the whole range and a fourth
 * digit would have nothing to say.
 *
 * ⚠ **A number already stored keeps the width it was written with.** This
 * formats; it does not rewrite `codesByKey`. A project issued before this
 * change reads `0042` beside a newly issued `243`, and that mix is the honest
 * state of that project rather than a silent renumber.
 *
 * ⚠ 1-based. He wrote both `0000` and `0001`; it starts at **1**, because a
 * leading `0` reads as "unset" wherever it turns up and a crew should never
 * see a panel that looks unassigned.
 *
 * Zero-padded so the numbers sort lexically and line up in a column on a
 * printed sheet. ⚠ A number past 999 simply gets a fourth digit rather than
 * wrapping or truncating — the padding is for reading, and silently reusing a
 * number is the one thing that must not happen.
 *
 * ⚠ **No prefix.** It carried `P-` while it was a crew-app join key nobody
 * saw; it is now the token stencilled on the panel, and his shop has no hyphen
 * stencil (*"there is no huphen stencil. So let's drop the hyphen"*,
 * 2026-09-24). A file written before this strips the prefix on load.
 */
export function formatPanelNumber(n: number): string {
  return String(n).padStart(3, "0");
}

/** Whether this project's numbers have been issued, i.e. frozen. */
export function panelNumbersIssued(ledger: PanelNumberLedger): boolean {
  return Object.keys(ledger.codesByKey).length > 0;
}

/**
 * Every key with no number yet takes the next one, **in install order**.
 * Existing keys are never touched — which is the whole point, and is what his
 * acceptance check tests: issue, make an unrelated edit, re-issue, every
 * existing panel kept its number and only new panels are new.
 *
 * ⚠ **The install order is what makes the numbers continuous across the moment
 * of issue** (see this module's own doc comment). A key the sequence has never
 * heard of still gets a number — it sorts last, in the caller's own order,
 * because leaving a real panel unnumbered is worse than numbering it late.
 */
/**
 * ⚠ **ONE ordering, used by both paths**, because the whole continuity
 * property depends on the designing numbers and the issued numbers landing in
 * the same order. Two copies of this sort is how they would stop agreeing.
 *
 * `Infinity` rather than 0: an unplaced item sorts AFTER every placed one
 * instead of ahead of the whole building.
 */
function keysInInstallOrder(
  keys: readonly string[],
  installOrder: ReadonlyMap<string, number>,
): string[] {
  const callerOrder = new Map(keys.map((key, i) => [key, i] as const));
  return [...new Set(keys)].sort((a, b) => {
    const sa = installOrder.get(a) ?? Infinity;
    const sb = installOrder.get(b) ?? Infinity;
    if (sa !== sb) return sa - sb;
    return (callerOrder.get(a) ?? 0) - (callerOrder.get(b) ?? 0);
  });
}

/**
 * ⚠⚠ **The numbers a project shows BEFORE it is issued, in blocks.**
 *
 * Until 2026-12-13 this was simply the install step, which is why the drawing
 * read `0001` for the first floor panel. With blocks it has to be the block's
 * own count, or the drawing would change its own notation at the moment of
 * issue — `001` becoming `243` under a crew's hands.
 *
 * ⚠ **This and `stampPanelNumbers` must produce the same numbers for a project
 * that has never been issued.** Both walk `keysInInstallOrder` and both start
 * each phase at its block start, so they do; `panelNumber.test.ts` pins it.
 */
export function panelBlockNumberByKey(
  keys: readonly string[],
  installOrder: ReadonlyMap<string, number>,
  phaseByKey: ReadonlyMap<string, InstallPhase>,
): Map<string, number> {
  const next: Partial<Record<InstallPhase, number>> = {};
  const out = new Map<string, number>();
  for (const key of keysInInstallOrder(keys, installOrder)) {
    const phase = phaseByKey.get(key) ?? FALLBACK_PHASE;
    const n = next[phase] ?? PANEL_NUMBER_BLOCKS[phase].start;
    out.set(key, n);
    next[phase] = n + 1;
  }
  return out;
}

export function stampPanelNumbers(
  keys: readonly string[],
  ledger: PanelNumberLedger,
  installOrder: ReadonlyMap<string, number>,
  /** ⚠ Omit for the pre-2026-12-13 single-counter behaviour, which is what
   *  every test written before the blocks still exercises. */
  phaseByKey?: ReadonlyMap<string, InstallPhase>,
): PanelNumberLedger {
  const unnumbered = keys.filter((key) => ledger.codesByKey[key] === undefined);
  if (unnumbered.length === 0) return ledger;
  const ordered = keysInInstallOrder(unnumbered, installOrder);
  const codesByKey = { ...ledger.codesByKey };
  if (phaseByKey === undefined) {
    let nextSeq = ledger.nextSeq;
    for (const key of ordered) {
      codesByKey[key] = formatPanelNumber(nextSeq);
      nextSeq += 1;
    }
    return { ...ledger, codesByKey, nextSeq };
  }
  /* ⚠ Seeded from the LEDGER, not from the live keys: a phase's counter only
     ever goes forward, so a deleted panel's number stays retired inside its
     own block exactly as it did when there was one counter. */
  const nextSeqByPhase: Partial<Record<InstallPhase, number>> = { ...ledger.nextSeqByPhase };
  /* ⚠ Grows as we go, so two panels in one pass cannot take one number either. */
  const taken = usedNumbers(ledger);
  let nextSeq = ledger.nextSeq;
  for (const key of ordered) {
    const phase = phaseByKey.get(key) ?? FALLBACK_PHASE;
    let n = nextSeqByPhase[phase] ?? nextSeqForPhase(ledger, phase);
    /* ⚠ Steps over a number a legacy ledger already owns. See
       `nextSeqForPhase` for the case this exists for. */
    while (taken.has(n)) n += 1;
    codesByKey[key] = formatPanelNumber(n);
    taken.add(n);
    nextSeqByPhase[phase] = n + 1;
    nextSeq += 1;
  }
  /* ⚠ Spread, for the same reason `projectFile.ts`'s normaliser does: a
     field this type gains later must not be dropped by a function that
     rebuilds the ledger from a list of names. */
  return { ...ledger, codesByKey, nextSeq, nextSeqByPhase };
}

export interface PanelNumbering {
  /** The number to show, paint and export, by `panelKey`. */
  numberByKey: ReadonlyMap<string, string>;
  /**
   * ⚠ **True once anything is stored**, which is the line between "a number
   * that jumps" and "a number somebody has acted on". Everything printed has
   * to say which side of it the number came from.
   */
  issued: boolean;
  /**
   * ⚠ Live keys with no number — only possible after issue, and only for
   * panels added since. They read as awaiting a number, never as a provisional
   * one: a provisional number could collide with one already issued to a
   * different panel.
   */
  awaiting: string[];
  /**
   * ⚠ Numbers in the ledger whose panel is gone. **Retired, never reissued** —
   * the failure a crew would feel in their pay.
   */
  retired: string[];
  /**
   * ⚠⚠ **Phases whose number block has been exceeded — 2026-12-13.**
   *
   * A block that fills does not wrap, truncate or renumber: it keeps counting
   * and spills into the range above it, because refusing to number a real
   * panel is the worse failure. But a spill makes the leading digit stop
   * meaning what the legend says it means, so it has to be said out loud.
   *
   * ⚠ **Not a Review Log entry.** `toReviewLog` keeps only
   * `pending-BI-confirmation` rows and drops everything else, and an overflow
   * is an app fault, not a value awaiting Building Integrity's word. It is
   * surfaced beside the issued/awaiting line instead.
   *
   * Empty whenever no phase map was supplied — the legacy single counter has
   * no blocks to overflow.
   */
  overflowPhases: InstallPhase[];
}

/**
 * What every consumer wants: one number per live panel, and the honest story
 * about where it came from.
 *
 * ⚠ **Before issue the number IS the install position** — formatted the same
 * way, because it is the same number, one frozen and one not. That continuity
 * is deliberate: see `stampPanelNumbers`.
 */
export function panelNumbering(
  liveKeys: readonly string[],
  ledger: PanelNumberLedger,
  installOrder: ReadonlyMap<string, number>,
  /** ⚠ Omit for the pre-2026-12-13 behaviour: one run of numbers from 1, and
   *  no blocks to report an overflow against. */
  phaseByKey?: ReadonlyMap<string, InstallPhase>,
): PanelNumbering {
  const issued = panelNumbersIssued(ledger);
  const numberByKey = new Map<string, string>();
  const awaiting: string[] = [];
  const designing =
    issued || phaseByKey === undefined ? undefined : panelBlockNumberByKey(liveKeys, installOrder, phaseByKey);
  for (const key of liveKeys) {
    if (issued) {
      const stored = ledger.codesByKey[key];
      if (stored === undefined) awaiting.push(key);
      else numberByKey.set(key, stored);
      continue;
    }
    const n = designing === undefined ? installOrder.get(key) : designing.get(key);
    if (n !== undefined) numberByKey.set(key, formatPanelNumber(n));
  }
  const live = new Set(liveKeys);
  const retired = Object.entries(ledger.codesByKey)
    .filter(([key]) => !live.has(key))
    .map(([, number]) => number)
    .sort();
  /* ⚠ Read off the numbers actually handed out, not off the ledger's
     counters, so it covers the designing path too — a project can overrun a
     block long before anybody presses Issue. */
  const overflow = new Set<InstallPhase>();
  if (phaseByKey !== undefined) {
    for (const [key, number] of numberByKey) {
      const phase = phaseByKey.get(key) ?? FALLBACK_PHASE;
      if (Number(number) > PANEL_NUMBER_BLOCKS[phase].end) overflow.add(phase);
    }
  }
  const overflowPhases = INSTALL_PHASE_ORDER.filter((phase) => overflow.has(phase));
  return { numberByKey, issued, awaiting, retired, overflowPhases };
}

/**
 * One key per physical panel, in the order the building's own pipelines
 * produce them — walls, then roof bearing, then beams, then decks.
 *
 * ⚠ It reads `instanceNames`, whose length always equals `copies`, so the key
 * count is the panel count by construction rather than by agreement.
 *
 * ⚠ **This order is the PIPELINE's, not the install order**, and that is why
 * `stampPanelNumbers` takes the install sequence separately rather than
 * numbering this list as it stands. Numbering it as it stands is exactly what
 * made a crew code and an install number disagree about which panel `0028`
 * was.
 *
 * ⚠ **The key carries the STOREY as of 2026-12-12** — see `assemblyPanelKeys`,
 * which is the one formula this and the crew export now share. Without it a
 * two-storey building's `N3` upstairs and `N3` downstairs take one number.
 */
export function panelNumberKeys(
  assemblies: readonly {
    panelType: string;
    instanceNames: readonly string[];
    instanceStoryIndices?: readonly number[];
  }[],
): string[] {
  return assemblies.flatMap((assembly) => assemblyPanelKeys(assembly));
}
