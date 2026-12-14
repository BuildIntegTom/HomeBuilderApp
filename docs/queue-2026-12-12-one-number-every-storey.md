# 2026-12-12 — One number, every storey

> *"I mean this is kind of why I wanted to name every panel in a project with
> just a number like 0001. And count up from clockwise starting at point of
> least accessability walls, interior to exterior, first story to second story
> and beyond, then after walls comes floor and then roof panels. Well I guess
> maybe would make more sense for floor to be first if the project contains
> them. I know we've talked about this naming scheme before, perhaps we
> implement it?"* — Tommy, 2026-12-12

This closes the gap `second_storey_no_shop_drawings` recorded. That gap was
blocked on one question — **what is a second storey's panel called?** — and
both storeys name their panels `N1`, `N2`, … from the same series, with no
hyphen available for a prefix. His answer removes the question: **don't invent
a name series. The four-digit NUMBER is the name, and the counting order
carries the storey.**

## The order, as built

**Floor → walls → roof.** Within the walls: from the point of least
accessibility, clockwise, **interior to exterior**, first storey upward.

Measured on the two-storey Four-plex (36 × 36, 347 numbered parts):

| numbers | what |
|---|---|
| 0001–0019 | floor deck, `F1 … F21` |
| 0020–0030 | `C1 … C11` — an interior dividing wall, ground |
| 0031–0040 | `CB1 … CB10` — the second dividing wall, ground |
| … | the rest of the ground storey, outline walls last (`W13` at 0107) |
| 0108+ | `C1 2F …` — the second storey, its own interiors first again |
| … 0347 | the roof |

## ⚠⚠ The walk was REVERSED, on his word

`installRingWallOrder` shipped **out to in** on 2026-11-16, from *"from out to
in"*. Today's words are *"interior to exterior"* — the opposite. He was asked
which stood and chose **interior first**, so the dividing walls now claim
`ringIndex 0` and the building's own outline numbers last.

⚠ **`ringIndex` 0 for an interior wall is WRITTEN, not left to the default.**
The number now equals the fallback, so a wall that fell through would be
indistinguishable from one placed — and would land among the dividing walls
instead of the outline's.

⚠ **The truck load order was NOT reversed with it.** `computePanelLoadOrder`
is its own walk and is about what comes off a trailer first, which is a
different question. `installRingWallOrder` has exactly one non-test reader —
`installSequence` in `page.tsx` — so the reversal is contained.

## Where the storey lives: a FIELD, never a name

Rejected: a storey prefix or suffix in the panel NAME. It breaks `panelKey`'s
documented letters-then-digits parse and risks the no-hyphen stencil rule.

Chosen: the storey is its own field, which is B36 stride 3's own principle
(*never concatenate, add a field*). It travels three ways:

- `PanelInstance.storyIndex` — for the drawings.
- `ExportableAssembly.instanceStoryIndices` — parallel to `instanceNames`,
  mapped off the SAME array so the lengths cannot drift.
- a **defaulted 4th argument** to `panelKey`.

⚠⚠ **The ground storey's key is BYTE-IDENTICAL** (`Family|N3`), so no stored
`PanelNumberLedger` reissues and no migration runs. Only an upper storey gets
`@S2`, and that is an internal key — never a stencil.

## ⚠⚠ `storyRank` SORTS, `storyIndex` IDENTIFIES — two fields, found by reasoning

`InstallSequenceItem.storyIndex` was the SORT field, and `page.tsx` hands a
gable row `stories.length` so the row sorts above the top storey's panels.
That is one past the top floor and **is not a storey anybody stands on.**
Feeding it to `panelKey` would have named a floor that does not exist and left
**every gable tile unnumbered**, matching nothing `panelNumberKeys` built.

No test would have caught it; it was found by reading the two uses of one
field. Two tests pin it now, including one asserting that a gable row's
inflated rank does NOT reach the key.

## The defect I would have introduced: a storey height is not a wall height

`panelFabricationGroups` read `wallHeightFt * 12` — the GROUND storey's
height. Widening it without `storyWallHeightInFor` would have sheeted AND
GROUPED a second-storey standard panel at the ground's height, so one sheet
would claim to cover two different parts and a shop would cut the wrong one.
`heightOverrideIn` does not cover it — it is set only where a Mid-Wall Bond
Beam has banded the wall. Same family as the 2026-12-11 hold-down defect.

## ⚠ MERGED per type, not concatenated per storey

Mapping `shopDrawingsByStory` per storey would have built a separate group map
each and emitted two *"Standard Panel 48in"* sheets for one part. Grouping on
physical identity is what keeps a Tiny House at a dozen sheets instead of 74.
The storeys are merged per type BEFORE grouping, zipped by index off the one
`SHOP_DRAWING_PANEL_TYPES` array so a mismatch throws rather than dropping a
type.

## What the seam being widened is worth

| | one storey | two storeys, before | two storeys, after |
|---|---|---|---|
| panels | 220 | 292 | 292 |
| price | $166,460 | $227,068 | $227,895 |
| Export PDF | — | 79 | **96** |
| Export CSV | — | **68** | **85** |
| Export DXF | — | **68** | **85** |

⚠ The export count used to go **DOWN** when a storey was added. It now goes up
by 17 assemblies.

⚠ **The +$827 is a genuine undercharge being corrected, not a double-count.**
`price.total = computeCoveragePrice(priceable, rate) + shopItemPrice.total`;
`priceable` already summed per storey, and `shopItemPrice` charges a wall panel
only its PLYWOOD JACK STUDS. So widening the seam adds exactly the second
storey's plywood jack studs.

## ⚠⚠ Two PRE-EXISTING defects the new scheme surfaced

Both were invisible until every part had to own a number.

**1. The deck safety-gap sheets looked their numbers up under the wrong
family.** The export descriptor says `panelType: "Deck safety gap"`; the sheet
passed `"Floor safety gap"` / `"Roof safety gap"`. The family string is half of
`panelKey`, so the ledger issued **0263–0268** to six strips and **no sheet in
the whole packet showed one of those numbers** — the numbers were issued, the
sheets fell back to plain names, and both halves were silently self-consistent.

⚠ The same call site also passed `location:`, a key
`PanelFabricationInstanceRef` does not have. `withPanelTags`' generic passes an
unknown key straight through, so the run number was dropped with no type error
on the way to a sheet that renders `note`.

**2. A roof gap strip's name was not unique across roof planes.**
`planFloorRoofPanelRun` numbers `R1, R2, R3 …` across a plane's panels AND its
gap slots from one index, and that series restarts on every plane and every
slope band. The PANEL branch has carried the facing suffix since bands were
added — its own comment warns about exactly this failure — and the GAP branch,
a hundred lines earlier in the same loop, never did.

Measured on the Four-plex: two sheets, cut lengths 134 7/16in and 125 1/8in,
each listing `R2`, `R5`, `R15`, `R18`, with four numbers shared between eight
strips. Both branches read one `nameFor` now, and the part count went 343 → 347.

⚠ **A gap is only planned when `leastAccessibleCorner` is given** —
`deckGapEndForAxis` returns undefined without it and `safetyGapEnd` is omitted
entirely. `deckPanelTakeoff.test.ts`'s shared `input()` does not pass one, so
the first draft of the new test measured a building with no gap strips in it
and passed on nothing. The guard assertion is what caught that.

## The browser found both, as usual

`tsc` (four projects), the full vitest suite and the lint gate all passed on a
packet with six numbered-but-unnumbered strips and four shared numbers. Both
were found by scraping every numbered chip off the Print page and asking two
questions a person would ask: **is every number on a sheet, and does any number
appear twice?**

Final reading: **347 chips, numbers 1–347, zero duplicates, zero gaps, zero
sheets without numbers**, and 9 sheets covering both storeys with the same
location on two floors wearing two numbers (`N4` 0055, `N4 2F` 0187).

## Still open

- **The panel-name collision across storeys is handled by the KEY, not by the
  name.** Two panels still both read `N3`; the sheet distinguishes them with a
  `2F` tag beside the location and the number does the real work. If he wants
  the elevation and plan drawings to carry the storey too, that is a separate
  pass.
- A third storey needs its own tag at its own call site —
  `secondStoryAllInstances` is the ONE place a storey is stamped onto an
  instance, by design, rather than `allPanelInstances` growing a thirteenth
  positional argument.
- Tip4urTime's importer should learn the appended `Storey` column.
