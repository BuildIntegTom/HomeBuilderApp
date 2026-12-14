/**
 * ⚠ **THE ONE KEY A PANEL IS LOOKED UP BY — `family|leaf` — B36 stride 2,
 * 2026-11-18.**
 *
 * It was two functions with byte-identical bodies, `panelCodeKey` in
 * `tip4urTimeCsv` and `installSequenceKey` in `installSequence`, pinned equal
 * by a test because neither module could import the other without closing a
 * cycle. That workaround is gone: this module imports nothing, so both can
 * import it, and the formula exists once.
 *
 * ⚠ **The family is half the key, and that is not decoration.** A stencilled
 * name is only unique WITHIN a pipeline — a wall panel and a deck panel can
 * both be the first of their run — so two families sharing a name would share
 * a number, and a crew would be paid once for two panels.
 *
 * ⚠ **A name is LETTERS then DIGITS and nothing else** (B36 stride 1): the
 * interior-wall series counts in letters (`C`, `CB`, `CC`) precisely so that
 * `C2` + `1` can no longer collide with `C` + `21` in this very string. Any
 * new series has to keep that property, because this key is where the
 * collision lands.
 *
 * ## ⚠⚠ THE STOREY IS PART OF THE KEY — 2026-12-12
 *
 * `allPanelInstances` counts its series PER STOREY, so a two-storey building
 * has a panel called `N3` on the ground **and another one upstairs**. Until
 * 2026-12-12 only the ground storey reached the export seam, so the two never
 * met; the moment an upper storey is exported they key the same string and
 * **one number covers two panels** — the exact failure this module's own note
 * above warns about, *"a crew would be paid once for two panels."*
 *
 * ⚠ **The ground storey's key is BYTE-IDENTICAL to what it always was**, and
 * that is load-bearing rather than tidy: `PanelNumberLedger.codesByKey` is
 * stored in every project file ever saved, and a key that stopped resolving
 * would make an older project reissue every number it has — the one failure
 * `panelNumber.ts` exists to prevent. So the storey segment appears only
 * above the ground, and no migration runs.
 *
 * ⚠ **`@S2` is an INTERNAL key, never a stencil.** His shop has no hyphen
 * stencil and no `@` stencil either; nothing paints this string. What a panel
 * wears is the four-digit number (`formatPanelNumber`), and the storey is its
 * own separate FIELD on every drawing — see `panelNumberLookupKey` and
 * `combinedPanelLabel`, which keep the number, the location and the storey as
 * three facts rather than one token. That is also why the letters-then-digits
 * property above is untouched: the NAME did not change.
 */
export function panelKey(
  family: string,
  instanceName: string,
  indexWithinGroup: number,
  /** 0 = the ground storey. ⚠ Defaulted, so every pre-2026-12-12 call site
   *  and every stored ledger key still resolve unchanged. */
  storyIndex = 0,
): string {
  /* An unnamed instance still needs a stable key, and its position within
     its own group is the only thing it has. */
  const leaf = instanceName.length > 0 ? instanceName : `#${indexWithinGroup}`;
  return storyIndex <= 0 ? `${family}|${leaf}` : `${family}|${leaf}@S${storyIndex + 1}`;
}

/**
 * ⚠ **One key per physical panel on an export assembly — the ONE formula, so
 * the numbering, the install order and the crew export cannot disagree about
 * which panel a key names.**
 *
 * `panelNumberKeys` and `tip4urTimePanels` each used to build this inline, and
 * both had to be taught the storey separately. They were byte-identical
 * before the storey existed, which is precisely how two copies of a formula
 * come to differ: one of them gets a new field and the other does not.
 *
 * ⚠ **`instanceStoryIndices` is parallel to `instanceNames` and may be
 * absent**, which reads as "every copy is on the ground" — true of every
 * pipeline except the wall panels, and true of the wall panels too until a
 * building has a second storey.
 */
export function assemblyPanelKeys(assembly: {
  panelType: string;
  instanceNames: readonly string[];
  instanceStoryIndices?: readonly number[];
}): string[] {
  return assembly.instanceNames.map((name, i) =>
    panelKey(assembly.panelType, name, i, assembly.instanceStoryIndices?.[i] ?? 0),
  );
}
