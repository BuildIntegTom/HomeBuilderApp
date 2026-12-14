import type { NamedPanelType, PanelInstance } from "./panelInstances";

/**
 * ⚠⚠ **THE TYPE LETTER — his 2026-12-13 decision, and the ROLE/TREATMENT
 * split that came out of it.**
 *
 * > *"I really like the idea of in the shop being able to read a number and
 * > letter for instance 0002 P and have a pretty good guess at what it could
 * > be."* — Tommy, 2026-12-13
 *
 * > *"braced is almost a subtype... Also, the way I want to build headers is
 * > basically braced."* — Tommy, 2026-12-13
 *
 * He is right, and the code had already found it: `panelType === "braced"`
 * stopped meaning "has bracing" the moment patterned panels began counting for
 * shear. "Braced" was sitting in a list of mutually exclusive types while
 * behaving like something that can be applied to any of them.
 *
 * So a panel's code is **one ROLE letter plus zero or more TREATMENT
 * letters**:
 *
 * - **Role** — what the panel IS in the wall. Exactly one letter.
 * - **Treatment** — what was DONE to it. Appended, zero or more.
 *
 * `PB` is a standard panel carrying bracing. `H` needs no `B` because a
 * header is braced by construction. This is also how EcoCocon writes `IB` for
 * an inclined braced panel: composable, not exclusive.
 *
 * ⚠ **The pattern stays a WALL-level fact.** A Carrot spanning five panels
 * reads as a pattern drawn across them on the elevation. Encoding bracing in
 * the role letter would atomise one pattern into five unrelated claims an
 * engineer then has to reassemble — the opposite of what he asked for.
 *
 * ⚠ **A treatment letter can go stale.** Re-running draw-time bracing turns
 * `PB` back into `P`. Same discipline as the location subscript: derived,
 * printed on the drawing, and only reaching a stencil at issue, when the
 * design is frozen anyway. The NUMBER is the only frozen token.
 */

/**
 * ⚠ **The role letter for every `NamedPanelType`.**
 *
 * Two deliberate collapses, both his to overturn:
 *
 * 1. **`braced` → `P`.** The whole point of the split. A braced panel is a
 *    standard panel with bracing, so it takes `P` for its role and picks `B`
 *    up as a treatment from `panelTreatmentLetters`.
 * 2. **`big-header` → `H` and `safety-oct-corner` → `C`.** A Big Header is a
 *    header and an octagon corner is a corner; the shop sheet's own title
 *    carries the distinction. Keeping the letter set small is what makes it
 *    readable at a glance, which is the only reason the letter exists.
 *
 * `L` is **Load**, his rename of the Column Panel. ⚠ Every panel in a straw
 * wall is load bearing, so the legend must define `L` as *the panel a beam or
 * ridge lands on* or a shop will read it as "the structural one".
 *
 * `Z`, not `X`, for the safety gap — `X` stays free for a treatment, which is
 * what he reached for in *"0043 XY"*. A safety gap is not a panel at all (see
 * `safety_gap_not_a_panel`); it carries a letter because it is still a shop
 * item someone has to build and find.
 */
export const PANEL_ROLE_LETTERS: Record<NamedPanelType, string> = {
  standard: "P",
  braced: "P",
  corner: "C",
  "safety-oct-corner": "C",
  column: "L",
  header: "H",
  "big-header": "H",
  sill: "S",
  gable: "G",
  "jack-stud": "J",
  "safety-gap": "Z",
};

/**
 * ⚠ **The letters no `PanelInstance` can produce, kept here so the set lives
 * in ONE place.**
 *
 * A deck panel is not a `PanelInstance` — floor and roof panels come from
 * `planFloorRoofPanelRun` in `deckPanelTakeoff.ts` and have no slot and no
 * instance. They still need letters for the shop, and splitting the table
 * across two files is how two halves of one convention drift apart.
 *
 * `D` is the door OPENING, which produces only a header instance
 * (`sourceSlotType === "door"`), never a panel of its own.
 */
export const DECK_AND_SLOT_ROLE_LETTERS = {
  floor: "F",
  roof: "R",
  "truss-plate": "T",
  "box-beam": "K",
  door: "D",
} as const;

/** Every role letter with the words to print in a drawing legend. */
export const PANEL_ROLE_LETTER_LEGEND: ReadonlyArray<readonly [string, string]> = [
  ["P", "Standard panel"],
  ["C", "Corner panel"],
  ["L", "Load panel — the panel a beam or ridge lands on"],
  ["H", "Header"],
  ["S", "Sill"],
  ["G", "Gable panel"],
  ["J", "Jack stud assembly"],
  ["F", "Floor panel"],
  ["R", "Roof panel"],
  ["T", "Truss plate"],
  ["K", "Box beam / ring beam"],
  ["D", "Door opening"],
  ["Z", "Safety gap"],
];

/** Every treatment letter with the words to print in a drawing legend. */
export const PANEL_TREATMENT_LETTER_LEGEND: ReadonlyArray<readonly [string, string]> = [
  ["B", "Braced or patterned"],
  ["N", "Nailer added, no diagonal"],
];

/**
 * ⚠⚠ **`B` is decided from the FIELDS, and the Nailer is the reason that is
 * not simply `bracePairPattern !== undefined`.**
 *
 * A Nailer pair sets `bracePairPattern` and adds no diagonal at all — Tommy:
 * *"It is indeed the same as a standard panel with nailer added"*. The shear
 * total in `page.tsx` learned this the expensive way and now counts from each
 * panel's own MEMBERS instead of from the field.
 *
 * ⚠ A label cannot afford that. It renders on four surfaces every frame and
 * the member builder needs a whole context. So the exception is named here
 * rather than discovered: `"nailer"` yields `N`, and only `"superbrace"` and
 * `"braced"` yield `B`. A pattern added later must be added to this list or
 * it will silently print a bare `P`.
 *
 * A `braced` band that degraded to `standard` for being too short to anchor a
 * brace carries no pattern fields, so it correctly prints `P` — the letter
 * describes the panel that gets built, not the one that was asked for.
 */
export function panelTreatmentLetters(inst: PanelInstance): string {
  if (inst.bracePairPattern === "nailer") return "N";
  const braced =
    inst.panelType === "braced" ||
    inst.bracePairPattern === "superbrace" ||
    inst.bracePairPattern === "braced" ||
    inst.braceFigure !== undefined;
  return braced ? "B" : "";
}

/** One panel's full code — role letter, then treatments. `"PB"`, `"H"`. */
export function panelTypeCode(inst: PanelInstance): string {
  return PANEL_ROLE_LETTERS[inst.panelType] + panelTreatmentLetters(inst);
}

/**
 * ⚠ **A GROUP's code — deduped, order preserved, joined with `+` to match the
 * numbers above it.**
 *
 * A window slot is one tile and several panels: a header and however many
 * sills share the run. Its label already prints `0018+0019` and `N4+5`, so
 * its code prints `H+S`. The dedupe is what keeps a three-sill run from
 * printing `H+S+S+S` — the reader needs to know a sill is in there, not how
 * many times to say so.
 */
export function panelGroupTypeCode(instances: readonly PanelInstance[]): string {
  const seen: string[] = [];
  for (const inst of instances) {
    const code = panelTypeCode(inst);
    if (!seen.includes(code)) seen.push(code);
  }
  return seen.join("+");
}
