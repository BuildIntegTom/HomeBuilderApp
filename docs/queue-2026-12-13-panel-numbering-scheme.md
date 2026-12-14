# The panel number, the type letter, and the bundle

His 2026-12-13 design conversation. Nothing built yet — this records the
arithmetic so it is not re-derived, and marks which parts are his call.

## Measured panel counts — the basis for every range below

| template | wall family | floor | roof | total |
|---|---|---|---|---|
| Tiny House 16 x 24 shed | 51 (67%) | 13 (17%) | 12 (16%) | 76 |
| The Tank 24 x 48 peak | 68 (48%) | 25 (18%) | 48 (34%) | 141 |
| The Cindy 55'-3" x 34'-10" | — | — | — | 169 |

Wall family = wall + gable + tilted gable + header/sill pairs + door headers.
Safety gaps are not panels and are not counted (6 on the Tiny House).
Source: `docs/queue-2026-11-26-template-readiness.md` lines 37 and 50.

**Walls are the largest family on every tile. Roof overtakes floor the moment
the roof is peaked rather than shed.** His proposed floor 1-199 / wall 200-499
/ roof 500-999 gives the roof the largest block and the walls the smallest,
which is backwards against both measurements.

## Proposed blocks, sized to the measurements

| block | phase | size | largest measured need |
|---|---|---|---|
| 001-199 | floor | 199 | 25 |
| 200-599 | wall (gables included) | 400 | 68 |
| 600-699 | roof bearing (truss plate, box beam, ring/bond beam) | 100 | — |
| 700-999 | roof | 300 | 48 |

The four blocks are the four entries of `INSTALL_PHASE_ORDER` in
`packages/panel-catalog/src/installSequence.ts`, already in this order.
A gable is a wall and belongs at the end of the wall block: the gable row is
handed `stories.length` as its rank, one past the top storey, so it already
sorts there.

Scaled from the Cindy's proportions, a 500-panel project needs about 250 wall,
170 roof, 90 floor. Every block holds. **Overflow is still possible and must
be reported, not silently absorbed** — a Review Log entry, never a renumber.

## Three digits, and what it costs

Three digits to save stencil paint means the whole space is 001-999 and the
leading digit carries the phase. There is no room for a fourth digit, so
`0043` becomes `043` on every drawing, chip and export. That is the trade and
it is consistent.

## Per-phase counters

Blocks mean `PanelNumberLedger` needs one `nextSeq` per phase rather than one
overall — a small additive schema change. "Retire and use the last in the
line" then means the last in *that phase's* line.

## ⚠ The bundle-aligned gap idea does not survive the arithmetic

His proposal: every bundle starts at the nearest 10 rounded up, so a bundle of
4 reads 160 P, 161 P, 162 H, 163 S.

- Bundles of **3** aligned to 10 use 3 numbers of every 10: **30% density**.
  The 400-number wall block then holds **120 wall panels**. The Cindy's wall
  share is roughly 85. A job 1.5x the Cindy overflows the block.
- Bundles of **8** give 80% density and are fine — but he prefers small
  bundles, so the two preferences are in direct conflict.

Deeper: gaps buy nothing the ledger does not already give. An inserted panel
already takes the next free number without renumbering anything. A gap only
helps if the inserted panel's number should still *sort into position* — which
is the position reading he already declined with "retire and use 0348".

**The gap idea is the position reading returning in another costume.**

His own contiguous example (152 P, 153 P, 154 H, 155 S) is the one he liked,
and he wrote "Ugh." at the spread-out version himself.

## Replacement: the bundle gets its own number

EcoCocon's Lorry-Pack field is a separate field for exactly this reason: lorry
sequence + pack number + row within the pack, never folded into the panel
number. Ours: `Bundle 07`, with panel count and phase on the strap tag.

Then numbers stay dense, bundles stay fully editable, and the shop-day read he
described (a contiguous run that is one bundle) is what actually prints.

## Braced is not a type — it is a treatment

He is right, and the code already found this: `panelType === "braced"` stopped
meaning "has bracing" once patterned panels counted for shear (see
`shear_counts_patterned_panels`). He also notes a header is basically braced.

Split **role** from **treatment**:

- **Role**, exactly one letter: what the panel is in the wall.
- **Treatment**, zero or more appended letters: what was done to it.

This keeps the bracing *pattern* a wall-level fact drawn across panels on the
elevation, which is what he wants an engineer to be able to read, instead of
encoding it one panel at a time.

## Proposed letter table — HIS TO EDIT

Role letters:

| | | | |
|---|---|---|---|
| **P** Standard | **C** Corner | **L** Load (the panel a beam or ridge lands on) | **H** Header |
| **S** Sill | **G** Gable | **D** Door | **F** Floor |
| **R** Roof | **T** Truss plate | **K** Box beam / ring beam | **Z** Safety gap (not a panel) |

Treatment letters, appended: **B** braced or patterned, **X** added plywood,
**W** window reveals. Safety gap takes **Z** so **X** stays free for a
treatment, which is what he reached for in "0043 XY".

So `153 PB` is a standard panel carrying bracing; `154 H` needs no B because a
header is braced by construction.

Decisions inside this table that are his:

- **L = Load**, his rename of the Column Panel. Every panel is load bearing,
  so the legend must define it as *the panel a beam or ridge lands on* or the
  shop will read it as "the structural one".
- **H not L for headers.** His call, US usage over EU "lintel". Zero cost: the
  legend prints beside the drawings either way.
- **C = Corner**, not Column, now that Column is Load.

## ⚠ A treatment letter can go stale

Re-running draw-time bracing can change `PB` to `P`. Same discipline as the
location subscript: the letter is derived and printed on the drawing, and only
reaches a stencil at issue, when the design is frozen anyway.

## What this reconciles

Freeze the one thing that gets painted on a physical object — the number.
Leave everything that groups, orders and describes fully editable: bundles,
letters, locations, bracing patterns, install order.

---

# BUILD PLAN — approved 2026-12-13

> *"Love the split it! That's perfect and very descriptively helpful for the
> shop. Bundle numbers ... I like it. Whatever you feel is best to include
> these ideas let's queue it up and get into it"* — Tommy, 2026-12-13

Three strides, in this order, because each one's blast radius is bigger than
the last.

## Stride 1 — the type letter ✅ BUILT

`apps/web/app/panelTypeLetter.ts`. Role letter from `PANEL_ROLE_LETTERS`,
treatments from `panelTreatmentLetters`, group code from
`panelGroupTypeCode`. `panelLabelParts` appends it to `primary`, so all four
drawing surfaces picked it up with no renderer change.

⚠ **The letter rides on `primary`, not `secondary`**, because `primary` is
what gets stencilled: `0043 P` is the panel, `N3` is where it goes.

⚠ **`B` is decided from the fields and the Nailer is the named exception** —
a Nailer pair sets `bracePairPattern` and braces nothing, so it prints `N`.
The shear total already learned this the expensive way and counts from
members; a label cannot afford that, so the exception is written down rather
than discovered.

## Stride 2 — the four number blocks ✅ BUILT

| | | |
|---|---|---|
| **001-199** | floor | |
| **200-599** | wall, gables included | |
| **600-699** | roof bearing | |
| **700-999** | roof | |

- `computeInstallPhaseByKey` in `installSequence.ts`, sorted with
  `compareInstallSequence` so "first wins" means the same thing it means in
  `computeInstallSequence`.
- `PanelNumberLedger` gains `nextSeqByPhase?`. ⚠ Optional and additive: absent
  means the single `nextSeq`, which is byte-identical to every project file
  already written. `codesByKey` is untouched for the same reason it is still
  called that.
- `formatPanelNumber` pads to **3**. ⚠ Already-stored numbers keep their four
  digits; a project issued before this change reads mixed. Acceptable only
  because nobody uses the app for real before 2026-02-01.
- The designing (un-issued) path must number from blocks too, or the drawing
  would change its own notation at the moment of issue.
- **Overflow spills into the next block and must be REPORTED.** BUILT as a
  Review Log line — ⚠ which still has to wear `pending-BI-confirmation`,
  because `toReviewLog` drops everything else. It sits beside the existing
  issued/awaiting/retired entry, which wears the same status for the same
  reason.
- ⚠ **A pre-block ledger can already OCCUPY a block.** A 250-panel project
  numbered before the blocks owns 200–250, so seeding the wall block at 200
  would stamp a number already painted on a panel. `nextSeqForPhase` seeds
  after the highest number inside the block and `stampPanelNumbers` steps over
  stragglers; numbers are compared as numbers, since `"0200"` and `"200"` are
  one number.

## Stride 3 — bundles

- A bundle is a first-class object with its own number, a phase, and 3 to 8
  panels. Default 3; *"I prefer to work in smaller bundles cuz I can always
  stack them on top of each other."*
- Stacked in install order, closest to the point of least accessibility on
  top — his 2026-11-04 rule, already recorded in `shipping_bundle_three_deep`.
- ⚠ **The bundle number is a separate field, never folded into the panel
  number.** That is what keeps panel numbers dense; the gap arithmetic above
  is why.
- Editing lives here: split, merge, resize, reorder, pin panels together,
  bundle-level scope. Reordering bundles changes install order and touches no
  panel number.
