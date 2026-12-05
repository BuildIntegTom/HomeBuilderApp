# All pre-designs presentable by January — the plan, in his tiers

**His words, 2026-11-26:**

> *"Big priority is having all the predesign templates be done by January,
> that's the first big goal before hardening the app. If we can build a tiny
> house walls roof and floor panels, same for the tank/a gable end example,
> Cindy for trusses and slab and bump in/out shape, and then octagons and
> courtyards would be top tier amazing to get those ducks in a row."*

And, answering the question the spec had held open since 2026-09-25:

> *"Inner walls of courtyard and basically an exterior load bearing wall,
> yes."*

> *"We can ship and build however makes sense."*

## ⚠ This reorders the queue, and the correction is the point

I had picked the courtyard roof (R5) first, on the argument that two of the
eight Home tiles are courtyards and a tile cannot be presentable while its
roof is a scope statement. **He put courtyards last.** *"Top tier amazing"* is
a stretch goal, not the opener. The tiers below are his, in his order.

The shipping order inside a tier is mine.

## The bar

**"Presentable" = a stranger's first thirty seconds.** A template is drawn,
not loaded, so every defect in the app shows up in one immediately. The test
is: draw the tile, open Price, open the shop drawings, and look.

## Tier 1 — Tiny House: walls, roof AND floor panels

The complete set on the simplest shape. 16 x 24 ft, shed roof.

Measured 2026-11-26: 76 panels — 19 wall + 14 gable + 7 tilted gable + 13
floor + 12 roof + 4 window header/sill pairs + 3 door headers, plus 6 safety
gaps. All three families are present and priced.

- [x] **The proposal's picture had no roof and no floor.** Fixed 2026-11-26 —
      see the spec entry. It affected every tile at once.
- [x] **Walk the shop drawings for CHECK rows and refusals.** Done
      2026-11-28 — and the CHECK rows were REAL. See Addendum 6.
- [x] **Walk the Review Log.** Done 2026-11-28 — two under-reports found and
      fixed, one open question for Tommy. See Addendum 6.

## Tier 2 — The Tank: a gable end example

24 x 48 ft, peaked at 4:12. Measured 2026-11-26: 141 panels — 38 wall + 19
gable + 25 floor + 48 roof + 4 window header/sill pairs + 3 door headers.

- [x] ~~The gable end is the thing on show here, so the gable row is what to
      read: joints, the ridge column, the peak, the window seeding.~~ → READ
      2026-11-29. See Addendum 12.

## Tier 3 — The Cindy: trusses, slab, and the bump in/out shape

55'-3" x 34'-10". Three distinct subjects in one tile, and the only tile that
exercises any of them:

- [x] ~~**Trusses**~~ — read 2026-11-29, see Addendum 14. The tile does
      produce a Roof: Truss Layout sheet.
- [x] ~~**Slab** — end to end into the takeoff.~~ → it does NOT go end to
      end, and that is the headline finding. Addendum 14.
- [x] ~~**Bump in / bump out** — the non-rectangular plan.~~
      → **THE CAPABILITY IS FIXED, 2026-11-29. The CINDY'S OWN SHAPE still
      needs his dimensions.** The bump-out tool existed and the plan it drew
      had no roof at all; see Addendum 19. The tile stays a rectangle until a
      wall-run list or a DXF arrives — his standing rule is that a wall length
      is exact, and a notch at invented lengths would be a false building.

## Tier 4 — Octagon and both courtyards ("top tier amazing")

### The courtyard roof, as measured on 2026-11-26

⚠ **The spec's Concentric Wall Ring section says R5 is "PLANNED, NOTHING
BUILT". That is stale.** What is actually there:

| Piece | State |
|---|---|
| `ringRoofPlanes` — facet pairing, spans | built; **1** production call site |
| `divideRingFacet` + `buildTaperedPanelMembers` | built; same single call site |
| `ringRoofSlopedPlanes`, `ringRoofSurfaceAreaSqFt` | built; **0** production call sites |

That one call site is `Building3DView.tsx`'s `ringRoofRenderData` memo. **The
whole courtyard roof lives inside a 3D rendering memo.** Nothing in
`deckPanelTakeoff.ts`, `projectExportAssemblies.ts`, the shop sheets, the
panel numbering, the weight or the price knows a ring roof exists — and
**no Review Log entry says so**, so the app draws a convincing roof that costs
nothing.

`ringRoofSurfaceAreaSqFt` is the only genuinely sloped roof area in the whole
app and nothing calls it; the 3D view re-derives the heights itself.

**So tier 4's real work is the takeoff seam, not the geometry.**

### What his answer unblocked, and what it did not

Form (a), the **ring gable** (a truss spanning inner-to-outer, two slopes all
the way round), was blocked on whether the inner ring bears on a foundation.
It does. Form (b), the **ring shed** (one plane falling outward), is the one
already half-built.

⚠ **The water question is NOT settled by it.** The slope decision of
2026-10-22 was *outward, high at the courtyard*, and the reasoning was
explicitly that courtyard-facing straw stays the driest part of the building.
Form (a) adds a second slope falling INTO the courtyard. **Ask before
building form (a).**

### Suggested order inside tier 4

1. ~~A Review Log entry saying the ring roof is drawn but not costed.~~
   → **Overtaken: item 2 was done instead, so the entry would have been false
   the same day.** Two entries went in for what is STILL wrong — see
   Addendum 17.
2. [x] ~~Form (b) through the takeoff seam.~~ → **DONE 2026-11-29**, and the
   problem was bigger than this line says. See Addendum 17.
3. Form (a) — dropped by Tommy on 2026-11-26 (see Addendum 2). Nothing to do.

## Standing questions for his next check-in

1. **Clay and lime plaster have no numeric perm rating**, so every template's
   proposal prints *"Assembly permeance: not computable"* and *"Vapor-openness
   rule: not computable"*. Does he have ratings for them, or should those rows
   be withheld rather than printed as "not computable"?
2. **The same template drawn twice gives a different price** — $45,268.21 and
   $45,269.16 on two draws of the Tiny House. The window seeder places one
   window per 12ft of wall at random. For a *pre-design* this may be wrong:
   should a template be deterministic?
3. **Form (a)'s water path**, above.

---

# Addendum — his answers, later the same day (2026-11-26)

## Two of the three standing questions are now closed

**1. Perm ratings — ANSWERED by research, not by him.** He said *"enter
research mode"*, and the numbers exist. Measured at 1.5 in: clay/earth
**10.7–21.9 US perms**, lime **7.8–14.0 US perms**, both far above the 3-perm
code floor. Full transcription of the primary tables, with sources, in
`docs/plaster-perm-and-shear-research-2026-11-26.md`. **The two "not
computable" rows should print a measured range plus a citation plus
`pending-BI-confirmation`.** Printing nothing currently reads as "this wall has
no vapour performance", which is the opposite of the truth.

**2. Determinism — CLOSED, he wants the randomness.** *"There's just something
kind of super actually fun about random seeding. If you click on that path, it
IS a random seed, a unique house to you."* Do not add a fixed seed. The path
for serious work is to save the design or send it off. Consequence to remember:
a browser A/B on a template is never a controlled comparison.

**3. Courtyard-side water path — still open, and still worth asking.** This was
my question and he asked me to restate it, which I have; it has not been
decided. Form (b) of the ring roof does not depend on it. Form (a) does.

## New items he added

- **Separate, explicitly non-structural shear indicators.** His framing:
  *"additional sheer value indicators that most certainly do not need to be
  used/somewhat separate calculation estimate."* The research supports exactly
  this shape — plaster shear stays OUT of the shear derivation sheet, and a
  labelled comparison figure sits beside it. See §4 of the research doc for why
  a pre-plastered panel cannot claim the code table's values as-is (the
  collision is the mesh lap requirement, not the plaster).
- **⚠ Type S lime is not a structural binder.** IRC Appendix S §104.4.6.2
  requires hydraulic or natural hydraulic lime. His 3-coat exterior spec uses
  Type S. Cheap to change at spec time, impossible after. **Flag before any
  wall gets plastered.**
- **Printable building-guide sections** — execution technique for DIYers and
  contractors, as their own print options. He will paste his current detail
  guide in to plan this. §5 of the research doc already lists ten citable,
  checkable instructions (mesh laps, mesh depth, staple gauge and spacing, felt
  placement, binder, bottom-edge support, mixed plasters, aspect ratio, wind
  uplift, coatings) that can seed it.
- **Floor and roof panel widths editable from the elevation view**, with
  visible snapping points, so floors, walls and roofs can be hand-aligned.
  ⚠ The gesture already exists for wall panels; floors and roofs are absent
  from the elevation drawing entirely. The alignment *indicator* is separable
  from the editing and is the higher-value half.
- **Tip4urTime proposal integration, February**, gated on January. Prerequisite
  is share/save/import being solid and safe, plus the security pass he asked
  for himself.

## Sequencing note

None of the above displaces the tiers. His stated first big goal is unchanged:
all pre-design templates presentable by January, Tiny House first.

---

# Addendum 2 — R5 settled, and three builds approved (2026-11-26)

## R5 is now ONE form, and the water question is closed

> *"R5 form a doesn't sound that cool, we can drop the trusses idea. I like the
> ring shed where the inner walls are taller and the outer walls are the lower
> slope of the shed roof. This building in a general sense should look like a
> cinder cone volcano."*

**Form (a) — the trussed ring gable — is dropped. Remove it from R5 rather
than leaving it listed as a stretch goal.** The courtyard roof is a ring shed:
tall inner ring (load-bearing), low outer ring, plane falling down and outward,
cinder-cone silhouette.

⚠ **This closes the courtyard-side water path question for good.** It only
existed because form (a) sent a second slope back into the courtyard. The
outward slope decided on 2026-10-22 stands, for the reason it was given then.
Tier 4's remaining work is the Review Log entry, then form (b) through the
takeoff seam — now the only courtyard roof path there is.

## Three things he approved for building

1. **The mismatch indicator** — *"I like the mismatch indicator!"* A visible
   mark in the elevation view where a floor seam, a wall joint and a roof seam
   do or do not stack. ⚠ Separable from, and higher value than, the drag
   editing; the drag gesture already exists for wall panels.
2. **Disclaimer on the printed page** — *"Disclaimer on the page is an absolute
   must."* There is already a four-role disclaimer system
   (`roleDisclaimers`, `footerDisclaimerFor`, admin/engineer/fabricator/public)
   with a test pinning each role's text verbatim. The work is getting it onto
   the printed/exported proposal, not inventing it.
3. **The plaster research into the app**, for engineers AND as a plastering
   how-to section of the building detail guide — *"It would be nice to have in
   the app calculations shown and source shown."*

## Done in this stride

Clay and lime now carry measured perm values with their citations in the
catalog note, replacing `permWinter: null` + *"No numeric perm rating given in
spec yet."* **These two are `DEFAULT_WALL_INTERIOR_LAYER_ID` and
`DEFAULT_WALL_EXTERIOR_LAYER_ID`, so every project in the app's history has
printed "not computable" on this row by default.**

⚠ **A finding that needs his call, surfaced by filling the numbers in:** lime
measures *less* vapour-open than clay in both independent sources (445 vs 612
ng in Minke; 804 vs 1,073–1,259 in Straube/EBNet's own tests). So the default
clay-inside/lime-outside wall has a tighter exterior than interior, and
`validateVaporOpenness` — which asks only *"is exterior > interior?"* — returns
**false** for it. Both layers are 7.8 and 10.7 perms, an order of magnitude
above vapour-retarder territory, so this is not the failure that rule was
written to catch. **The rule needs a third outcome ("both sides far above
retarder territory, direction immaterial") before this result is shown to
anyone.** Pinned in `permeability.test.ts` so nobody quietly reorders the
layers or nudges a measured number to make it green.

---

# Addendum 3 — four decisions, two builds (2026-11-26, later)

## Decided

1. **Vapour-open threshold = 5 perms, CONFIRMED.** *"Five is great. I like it
   keep it."* Status moves `pending-BI-confirmation` → `confirmed`, and the
   note still records that Claude proposed it and that no code clause states
   it as a threshold — a confirmed value whose provenance gets smoothed over
   is worse than a pending one, because nobody re-examines it.
2. **Lime binder = NHL, CONFIRMED.** *"Yeah I guess we have to go with NHL."*
   NHL 3.5 or 5; sand:lime ratios unchanged at 3:1 / 2.5:1 / 2:1.
   ⛔ **REVERSED 2026-11-28 — the binder is Type S hydrated lime again**
   (*"2ft no longer"*-style supersession of his own call, two days later):
   *"The shear value should be within the wooden frame, I don't think it
   really matters if the lime is a little bit less structural because it's
   just a finish coat."* §104.4.6.2 gates only the C1/C2 shear rows, which
   this app has never claimed, and Type S is 2–6× cheaper per pound of
   binder. The ratios were never affected either way. See addendum 8 and
   §2.2a of the research doc. ⚠ **The durability question is open**, not
   answered: Type S carbonates rather than setting hydraulically, and no
   wet-climate call has been made.
3. **The four untracked .docx files stay untracked.** *"You can leave them if
   you do not think they're useful."* They are superseded Claude outputs; the
   live guide is the PDF he supplied. Not committed, not gitignored, not
   raised again.
4. **R5 form (a) dropped** (addendum 2).

## Built this stride

**The plaster shear comparison.** Table 106.16 in the catalog, the calc in
calc-engine, and a row in the **engineer-only** Assembly Performance note.
⚠ `applicable` is the literal `false` on every call and five inapplicability
reasons ship *with* the number. Nothing structural reads it. Verified on the
Tiny House: 80ft × row C2 = 36,000 lb, caveats printed beneath.

## Queued, specced, not built

**The mismatch indicator** — full build spec in
`docs/queue-mismatch-indicator.md`. ⚠ Split deliberately: draw the floor and
roof seam bands and mark alignment **read-only** first (job A); wire the
existing drag to them only after (job B), if he still wants it once the
picture exists. The drag gesture already exists for wall panels; floors and
roofs are simply absent from the elevation view.

## ⚠ New finding from his install guide — needs his call

He supplied the official 28-page install guide. **It has no exterior plaster
section at all.** The primary BI exterior in his own guide is Intello +
Mento/Adhero + wood-fibre board + rainscreen — the Pro Clima path, both
layers already `confirmed` in the catalog.

**But the app defaults to `clay-plaster` interior and `lime-plaster`
exterior.** The default disagrees with his own published system, and it
changes the price and the printed assembly on every new project. **Which
should be the default?** Not switching it unilaterally.

Good news in the same finding: the guide's membrane-over-straw build is NOT
condemned by the research's "no membrane between straw and plaster" rule.
That rule protects the structural bond on a plastered bale wall, and BI
panels never claim plaster shear.

---

# Addendum 4 — the envelope default, answered (2026-11-28)

The one blocking question from Addendum 3 — *"the app defaults to clay inside
and lime outside, but your own install guide's exterior is Mento over
wood-fibre board behind a rainscreen; which should the default be?"* — has his
answer, and it is neither:

> *"We default with the finishes off, just doing naked panels. Once finishes
> are turned on, the default should be clay plaster on the inside walls,
> intello on the inside ceiling, Mento on the exterior roof and Mento on the
> exterior walls with a rain screen."*
>
> *"I'm most certainly want lime plaster to be an option for the exterior
> walls."*

⚠ **Two stale claims above are now corrected, both in the "Done in this
stride" section.**

1. It says the two plasters are `DEFAULT_WALL_INTERIOR_LAYER_ID` and
   `DEFAULT_WALL_EXTERIOR_LAYER_ID`. **Those constants no longer exist.** They
   are `defaultFinishLayerIds` in `packages/panel-catalog/src/data.ts`, the
   wall exterior is `mento`, and — the part that matters — **a new project has
   no finish checked at all**, so none of the four is applied until somebody
   turns the Finishes switch on.
2. It says *"every project in the app's history has printed 'not computable'
   on this row by default."* True up to 2026-11-26. From 2026-11-28 a default
   project prints **"not checked — this building has no finishes, so there is
   no vapour profile to check"**, which is a third not-a-verdict outcome
   distinct from both "not computable" and "open both ways". Switch the
   finishes on and the default pairing is clay (10.7) inside / Mento (38)
   outside, which still prints **"open both ways"** — both sides clear the
   5-perm floor, so `bothSidesOpen` is reached before `passes` and no
   directional verdict is shown. ⚠ That is deliberate and the row's wording
   is unchanged from 2026-11-26; what DID change is underneath it. The old
   clay/lime default had `passes === false` (lime is tighter than clay) and
   was saved from a red FAIL only by the open-both-ways branch. The new
   default has `passes === true`. Same label, opposite standing. Both halves
   are now pinned in `permeability.test.ts`.

**Item 3 of the remaining list is partly done.** His own lime-plaster how-to
is on film — *"E15: Lime Plaster"*, <https://youtu.be/meYTVdRf-cU> — and is now
cited as §6 of `docs/plaster-perm-and-shear-research-2026-11-26.md`. ⚠ **It is
cited, not transcribed.** Nobody has watched it. The how-to section should be
drafted from the video and checked against §5's code minimums, not assembled
out of §5 alone. ✅ **The timing caveat that used to sit here is gone** — it
said the video predates the NHL decision and so shows Type S timing. The
binder is Type S again as of 2026-11-28, so the film can be transcribed as
filmed.

---

# Addendum 5 — the three-coat schedule, bookmarked (2026-11-28)

> *"Techniques and ratios are valid... Although having a 3:1 base 2.5:1 coat
> and 2.0:1 finish would be great."*
>
> *"Continue down the queue. We can save plastering guide for another time.
> That's not super important right now. Let's bookmark all that."*

**Bookmarked, not built**, on his instruction. Full detail in the
`plaster-three-coat-schedule` memory. The short version, because the middle
item is a live defect rather than a missing feature:

| | his spec | the app today |
|---|---|---|
| Base | 3:1 sand:lime | ⚠ **Sand 3.5 : Clay 1 : Lime 0.25 : Straw 1** — a CLAY base, used on the lime exterior too |
| Float | 2.5:1 | **does not exist** — the Plaster Master has only `base` and `finish` |
| Finish | 2:1 | **3:1** (`finishCoatLime`, `confirmed`, from his own spreadsheet's "Key" sheet) |

⚠ **Two things to settle before building it, not during.**

1. **His spreadsheet and his video disagree about the finish coat** — 3:1 in
   the spreadsheet, 2:1 in what he just said. The spreadsheet value is
   `confirmed` and sourced. Which governs? Do not overwrite a confirmed value
   from a sentence.
2. **The three ratios are for the EXTERIOR LIME render.** There is no clay
   float value from him. A third coat added to the clay interior or the
   floor-bottom skin would be an invented number.

The base-coat defect is the one worth doing regardless of the rest: a lime
render's base is sand and lime, and the app currently proposes clay and
chopped straw for it.

---

# Addendum 6 — Tier 1 walked (2026-11-28)

Both Tier 1 boxes are ticked. Neither walk was a formality: between them they
found one geometry defect across a whole panel family and two Review Log
under-reports.

## The shop drawings: 3 CHECK rows, and they were TRUE

47 occurrences of "CHECK" on the Tiny House's sheets. 42 are the **WEIGHT
CHECKER** heading and 2 are prose about the truss screw; **3 were real jig
CHECK rows**, all on 2x4 header web braces.

⚠ **They were correct, and the model was wrong.** Measured perpendicular width
against 3½in stock:

| assembly | was | now |
|---|---|---|
| 24in window header web | 3.6285 | 3.5000 |
| 32⅛in window header web | 3.7097 | 3.5000 |
| 48in window header web | 3.7563 | 3.5000 |
| 36in door header web | 3.6990 | 3.5000 |
| **Big Header Beam web** | **4.1890** | 3.5000 |
| braced WALL panel diagonal | 3.5000 | 3.5000 |

The cause is one unconverged fixed point in
`computeHeaderBraceTrapezoidCornersIn`: a level end carrying `boundaryXIn`
shifts its own centreline inward by `halfWidth / |uz|`, that shift moves the
end and therefore changes the direction, and the shift was sized from the
direction *before* it moved. Now iterated to 1e-12.

⚠ **Two things worth keeping from how this hid.** First, the app had been
reporting it correctly all along and it was being read as leftover noise from
the 2026-11-25 jig work — because the one member that warning was calibrated
against, a braced wall panel's diagonal, measures 3.5000 exactly and always
did. Second, **the worst case is on a template this walk never drew**: the
Tiny House has no Big Header Beam, so the 0.689in case — 20% of the board —
was not among the three rows. A walk of one building is not a walk of the
catalogue.

The printed jig block was always right, so only the modelled solid and the
cut length derived from it were wrong. Pinned by
`packages/panel-catalog/src/headerBraceTrueWidth.test.ts`, which measures each
brace's own 8-corner solid rather than asserting the warning went quiet.

## The Review Log: 25 entries, two of them lying about their own count

⚠ **The log dedupes on NOTE text alone** (deliberately — it collapses the 21
panel structural-pending values that share one note). The documented cost is
that any entry whose identifying facts live in the **label** vanishes as soon
as a second instance produces the same note. Both bugs are that cost:

1. **Sub-minimum panels under-reported 4 to 1.** The Tiny House has **four**
   15½in corner panels — walls AB and CD, slots 0 and 8 of each, confirmed
   against the app's own slot record and its "10' Corner 15½" (4)"
   fabrication sheet. The log printed **one**, reading *"wall AB, slot 0"*.
   Now one aggregated entry naming all four, the pattern the gable-window
   entry already uses.
2. **The interior/exterior finish pair collapsed to one.** Both carried the
   unrated sentinel's identical *"No rated product checked on this side."*, so
   the log said "Interior finish: (none checked)" and never mentioned the
   exterior. Exposed by Addendum 4's bare-panel default: before it, a finish
   was always ticked and the sentinel never reached the log. Now not filed at
   all when a side has nothing checked — there is nothing pending about a
   building with no finishes — and it returns intact when finishes are on.

⚠ **`absorbedCornerWalls` still has the same defect**, flagged in the code and
not fixed: its note is a function of the corner widths and the absorbed
length, so two identically-short walls collapse. The Tiny House does not reach
it.

## ⚠ One open question for Tommy

Fixing the under-report means **every building with corners now reports 4
panels under the 24in fabrication minimum**, because `cornerPanelWidthIn` is
15½in by his own 2026-11-01 decision (so wall joints line up).

A corner panel is also ONE unit with two faces, developed width about 31in.
**Does "I can't make any panels that are left to right elevation view shorter
than 2'" measure one face of a corner unit, or the whole thing?**

- If one face: the entry is right and every building genuinely has four
  unfabricable panels, which is a bigger problem than a log entry.
- If the whole unit: `corner` should come out of `REPORTED_TYPES` in
  `findSubMinimumPanelWidths` and the count drops to zero.

The entry currently reports the stored face width and says in as many words
that this is unsettled, rather than exempting corners quietly in either
direction. **Not deciding this unilaterally — it is a shop fact, not a code
preference.**

---

## Addendum 7 — the open question above is ANSWERED, and it moved the rule (2026-11-28)

Tommy, asked nothing — he volunteered it:

> *"Shortest width of a panel should actually be 15.5" or whatever the panel
> depth is. We should be able to make box columns that are a rectangular
> column. 2ft no longer the min, panel depth is"*

So the question "does 2ft measure one face of a corner unit or the whole
thing?" is answered by **neither**: the 2ft figure is gone. The minimum is the
panel's own DEPTH, because a panel as wide as it is deep is a box column and
the shop can build one. A corner panel is built to the wall thickness, so it
now comes out exactly AT the floor instead of 8.5in under it, and the
sub-minimum entry no longer fires on any building that merely has corners.

`fabricationMinPanelWidthIn` 24 -> 15.5, `sillMinWidthIn` with it (derived: a
sill is a short Standard Panel, his own reason for sills taking the old rule),
`TILER_MIN_PANEL_WIDTH_IN` 24 -> 15.5.

### The trap in the change, which is the part worth keeping

`computePlainSizing`'s absorb/split threshold read `leftover >= 2 * min`. His
ACTUAL rule, from 2026-10-01, is *"divide by 2 if it wants to build a 4ft+
absorbion"* - 4ft measured on the absorbed panel. At a 24in floor `2 * min`
was exactly 48in, so the two readings agreed and the code could be written
either way. At 15.5in they come apart: `2 * min` is 31in, so lowering the
floor would silently have turned his 4ft rule into a 31in rule - splitting a
47-1/8in panel into two and adding a fourth fabricated part to walls he has
already approved, and at a 40in standard width killing absorb entirely.

Now written as `leftover >= TILER_MAX_PANEL_WIDTH_IN`. **No wall re-tiles from
that branch**, and both branches become unconditionally legal rather than
meeting at a single coincidental point.

**A constant that EQUALS another constant is not the same as one that MEANS
it.** Worth a sweep of the codebase for the same shape.

### What moved, all measured

| | before | after |
|---|---|---|
| corner-absorb band (25.5in corner) | 51.125-75.375in | 51.25-66.875in |
| Square Bale lengths with NO legal tiling (78-110in) | 51 | **0** |
| sub-minimum run bands | 191 eighth-steps each | 123 each |
| locked-width pins refused (3,228-case sweep) | 750 | 656 |
| `runStopOpenings` sum-invariant breaks | 789 | **857** |
| out-of-band tiling, standard widths 39/40/48 | \- | **byte-identical** |

Three of those deserve a sentence each.

**Square Bale.** 96.125in-101.875in had no legal tiling at all: the absorbed
bale pair would exceed the 48in ceiling, and the nominal pair left a middle
under the floor. An 8ft Square Bale wall - MIN_DIMENSION_FT, the most ordinary
wall the tool will draw - was refused outright. Every one of those lengths
tiles legally now. The refusal code is kept: it is still the honest answer for
a wall that has no legal tiling, and what changed is that these are no longer
among them.

**A latent defect fixed in passing.** A wall 30ft or longer tiled at a 24in
standard width was SKIPPING its second safety gap. Placing one costs a
neighbouring panel 3/4in, and at a 24in standard width every panel sat exactly
on the old 24in floor, so `applySafetyGapSpacing` refused to shave one and the
gap vanished with no report. 22,176 configurations - and they are the ONLY
out-of-band tiling change, which is pinned by a digest measured identical at
both floors across standard widths 39, 40 and 48.

**One thing got worse.** `runStopOpenings`' known sum-invariant break now
reaches 68 more wall lengths, because those lengths left the corner-absorb
band, where the sum happened to close. The 174in boundary Tommy hit is
unchanged. Not caused by this change and not fixed by it; recorded rather than
smoothed over.

### Still open

- [ ] **The floor does not follow the thickness dial.** A 14in or 15.75in
      project still gets a 15.5in floor - 1.5in stricter than his rule at
      14in (conservative) and 0.25in looser at 15.75in. Making it per-project
      means threading a minimum through the tiler, which takes it as a module
      constant in six places, AND moving `cornerPanelWidthIn`, which is what
      locks the wall and deck joint pitch together. The two move together or
      not at all.
- [ ] `absorbedCornerWalls`' note-dedupe defect, unchanged from Addendum 6.

---

## Addendum 8 — the lime binder goes back to Type S, two days after it left (2026-11-28)

> **Tommy:** *"I would like to also default to switching back to type S Western
> lime recipe and structural values. The shear value should be within the wooden
> frame, I don't think it really matters if the lime is a little bit less
> structural because it's just a finish coat. Perhaps do a little bit of
> research into this if you think it's a good idea to default a type S because
> I think that would be much much cheaper for the client."*

**He asked to be checked, so: he is right, and §104.4.6.2 is narrower than
decision 2 made it sound.** It is the condition for citing rows C1 (330 plf)
and C2 (450 plf) of Table 106.16 — lime plaster as the *structural* skin of a
strawbale wall. §104.4.6.1 permits Type N/S hydrated lime as lime plaster with
no such condition. This app has never claimed C1 or C2: `plasterShearIndicator`
has returned `applicable: false` on every call since it was built, and the B18
derivation sheet counts bracing, screws and plywood. **The forfeit is of a
number nothing reads.**

### Built

- `limePlasterBinder` — **a new catalog value**, `"type-s-hydrated"`,
  `confirmed`, carrying his quote, the superseded NHL decision, the supplier,
  the cost research and the durability caveat.
- `plasterShearIndicator` takes a `limeBinder` and returns
  `rowForfeitedByBinder`, adding a **sixth** inapplicability reason for a Type S
  lime render. ⚠ **It changes the reasons and not the number** — 450 plf either
  way. This module's job is to print what the table says and why it is not your
  wall; blanking the figure would delete the comparison rather than qualify it.
  The default is `"type-s-hydrated"`, deliberately the stricter one, so a caller
  that forgets gets the caveat.
- The engineer's Assembly Performance row now says the row is not claimable
  with this binder, inline, not only inside the wall of reasons.
- A superseded-value Review Log entry, the Plaster Master's own note, the
  `lime-plaster` layer note, and §2.2a of the research doc.

### ⚠ The defect the first move shipped, and the lesson

`limePricePerBag` **was never changed off its Type S figure.** The 2026-11-26
NHL decision moved the spec prose, the research doc and the perm note, and left
$10 a bag in the catalog — so for two days any project with a lime exterior was
quoted **Type S lime for an NHL render**, roughly 5× under on that line. US
retail NHL 3.5 is ~$65/55lb bag against $8–20 for a 50lb bag of Type S.

**A material decision that lives only in prose does not reach the price.** The
binder is a catalog value now, and `data.test.ts` fails if the two disagree in
either direction.

### The cost answer, measured rather than asserted

| | Type S | US-retail NHL 3.5 |
|---|---|---|
| per bag | $8–20 / 50lb | ~$65 / 55lb (Otterbein); ~$42 / 50lb-equiv (LimeWorks PHL) |
| lime per 1,000 sq ft of exterior wall | **~$63** | **~$410** |

So 2–6× per pound of binder, and most of the US premium is import and
distribution (Saint-Astier NHL 3.5 is ~£15.91/25kg in the UK). ⚠ Worth having,
but the honest size of it is **a few hundred dollars on a house, not
thousands**: lime is a quarter of the finish coat by volume and a twenty-third
of the base coat.

### An unexpected improvement

**The §1 perm figures are now measurements of the right material.** Every
source behind them tested a non-hydraulic lime:sand mix, which is exactly what
Type S is — so the "best available proxy for an NHL render" caveat is void and
14.0 is what the 1:3 mix actually measured. The catalog keeps 7.8 anyway, on
purpose: a vapor-openness check should not get looser because a binder changed.

### Still open

- [ ] **The durability question, which is the real argument against Type S and
      is not a structural one.** Type S sets only by carbonation, slowly, and
      wants long moist curing; NHL also sets hydraulically. strawbale.com says
      it rarely recommends hydrated lime for exterior use *"especially in humid
      climates"*; The Last Straw says hydraulic performs better and that cost
      and availability drive the substitution. ASTM C207 notes Type N/S carry no
      air-entraining additive and that air entrainment helps freeze–thaw, while
      air-entrained lime must **not** be used as a finishing lime — so there is
      no Type SA way out for a finish coat. Mitigating: BI's published exterior
      is membrane + wood-fibre board + rainscreen and is not plaster at all,
      finishes default OFF, and where lime *is* chosen it goes over paper and
      lath rather than bonded to straw. **No wet-climate call has been made.**
- [ ] **Confirm the current Western Lime spec.** The Miracle Lime sheet found is
      dated May 2003 and claims ASTM C206 + C207 Type S; C207 is now at its 2024
      edition. Needed before it goes in a submittal, not before it goes in a
      quote.
- [ ] **The 3:1 / 2.5:1 / 2:1 three-coat schedule is still not built** — the app
      has two coats and a clay base on both sides. Unchanged by this addendum
      and unaffected by either binder decision.

---

## Addendum 9 — the binder becomes a dropdown (2026-11-29)

> *"It should be easy to switch, perhaps with a toggle to NHL. We can default
> type S if the structural values of the wall are coming from the braces.
> Good work, continue"* — Tommy, 2026-11-29

Two sentences, and the second one is a **condition on the default that was
already met**: the wall's lateral capacity comes from bracing, screws and
plywood, and `plasterShearIndicator` has returned `applicable: false` on every
call since the day it was built. So nothing had to be made true — but it is
worth saying that it is not a thing to maintain either. If a future stride ever
did start reading plaster into the shear total, THAT is when the Type S default
would need revisiting, and this is the note that says so.

### Built

- **A `Which lime` dropdown in the Plaster Master**, Type S hydrated (default)
  or NHL — natural hydraulic lime, with a per-binder note under it saying
  what the choice buys.
- **`limePricePerBagByBinder`**, a `Record` over the binder union. This is the
  2026-11-26 defect turned into a shape rather than a number: adding a third
  lime is a type error until somebody prices it, and the Type S entry *is*
  `plasterPriceDefaults.limePricePerBag` rather than a copy of it, so there is
  still one figure and one place to change it.
- **The toggle moves the price, unless he has typed his own in.** Replacing a
  real supplier quote with a researched placeholder would be the same defect
  pointed the other way, so the first hand edit of the Lime price field ends
  the coupling and the row says so in words.
- **The engineer's shear row now speaks on both settings.** On Type S it says
  the Table 106.16 row is not claimable with this binder; on NHL it says the
  binder *does* satisfy §104.4.6.2 and the figure is still not designable,
  for all the other reasons. Silence on NHL would have left no way to tell the
  toggle had done anything.
- The Plaster Master's binder note, `limePlasterBinder`'s own note and the
  superseded-value Review Log entry all follow the setting or record it.

### The NHL price is a placeholder, and a soft one

$50 per 50lb-equivalent bag, `pending-BI-confirmation`, sitting between
Otterbein NHL 3.5 (~$59/50lb) and LimeWorks Ecologic PHL 3.5 (~$42/50lb).
⚠ **Most of the US premium is import and distribution, not grade** —
Saint-Astier NHL 3.5 is ~£16/25kg in the UK — so a project near a real
supplier could land well under it and a pallet on freight well over it. Ask
before quoting an NHL job off this number.

### What did NOT change

The **sand:lime ratios** (3:1 base, 2.5:1 float, 2:1 finish) are the same on
either binder, as they were through both earlier decisions. The **perm figure**
stays at 7.8 deliberately on either binder, for the reason in Addendum 8: a
vapour-openness check should not get looser because a binder changed.

### Still open, and now cheaper to answer

- [x] ~~**Which climates should pick which.**~~ → largely dissolved by
      Addendum 10 below: BI's binder already sets hydraulically.

---

## Addendum 10 — the pozzolan, which was always there (2026-11-29)

> *"I mix pozzalon into type S so I believe that it in a way is supposed to set
> hydraulically. All the mixes are outlined in my lime blaster episode on
> YouTube."* — Tommy, 2026-11-29

Not a fourth change of mind. **A fact about the binder that the app had never
recorded**, and three strides of notes had been reasoning from its absence.

He is right, and it has a standard: **ASTM C1707, Pozzolanic Hydraulic Lime for
Structural Purposes** — one or more pozzolans blended with ASTM C207 Type S
hydrated lime, minimum 25% Type S by binder weight, set limits 24 and 48 hours.
The pozzolanic reaction consumes calcium hydroxide in water and without CO₂,
so the set is hydraulic in fact.

### Built

- `LimePlasterBinder` gains **`"type-s-with-pozzolan"`**, and it is the
  **default** — it is what BI mixes. Three options on the Plaster Master
  dropdown now: the blend, neat Type S, NHL.
- **`limePricePerBagByBinder` forced the price question on its first day.**
  The union gained a member and nothing compiled until the member was priced.
  The answer is the *same* Type S bag — he still buys Type S by the 50lb
  bag and the pozzolan is a separate material — and that is asserted by a
  test rather than left to a comment.
- **The shear indicator no longer asserts the §104.4.6.2 forfeit for BI's
  binder.** It reports `binderGateUnresolved` and says, in its own sentence,
  that C1707 calls the blend a hydraulic lime so the gate may well be met and
  an engineer should read it. ⚠ It is deliberately NOT a sixth *reason*:
  an uncertain item listed beside five certain ones reads as softening all six.
  The module's own default stays neat Type S, the strictest answer.
- Every place that said *"Type S sets by carbonation alone"* corrected, in the
  catalog, the Plaster Master, the Review Log, the research doc and here.

### ⚠ The perm figures went back to being a proxy

Addendum 8 recorded them as direct measurements, because every source tested a
non-hydraulic lime:sand mix and that is exactly what neat Type S is. **That is
void.** A Chalmers study finds vapour permeability falls as hydraulic binder
content rises in lime plasters, even in small amounts, so the sources stand in
again and probably optimistically. **7.8 was kept on principle both times, and
the principle is what saved it** — a vapour-openness check should not get
looser because a binder changed.

### ⚠ Still open, and now the only real one

- [ ] **WHICH POZZOLAN, AND HOW MUCH PER COAT.** The mix model has four
      components — sand, clay, lime, chopped straw — and pozzolan is not
      one of them, so it is in no quote, no materials list and no cut list.
      Same shape as the 2026-11-26 lime-price defect: a material he really uses
      that the price never sees. Metakaolin, fly ash, brick dust and volcanic
      ash differ in price by an order of magnitude, so a placeholder would be
      worse than the gap. C1707 bounds it from one side (≥25% Type S by
      binder weight) but that is the standard's limit, not his recipe. **The
      ratios are in his own E15 film and are not written down.** Logged as a
      Review Log entry, not guessed at.
- [ ] **Confirm the current Western Lime spec** (carried from Addendum 8 —
      the Miracle Lime sheet found is dated May 2003).
- [ ] **The three-coat schedule is still not built.** It and the pozzolan
      ratios come from the same source and should be one stride.

---

## Addendum 11 — the pozzolan ratio, answered; the build, QUEUED (2026-11-29)

> *"For any amount of lime that is in the plaster mix, There is a 15% of binder
> volume addition of pozzolon. This is primarily metakaolin. So 2.5:1 sand/lime
> where we are mixing 5 gal of lime with 12.5 gal of sand there's something in
> the range of like ... 1.5 quarts of pozzolon."*
>
> *"Let's finish the tank and put these other items and questions in the queue
> list"* — Tommy, 2026-11-29

Recorded now, built later, on his instruction. `plasterPozzolanFractionOfBinderVolume`
(0.15) and `plasterPozzolanMaterial` ("metakaolin") are in the catalog so the
figures sit where a price can reach them rather than in prose — the explicit
lesson of the 2026-11-26 lime-price defect. **Nothing consumes them yet.**

### ⚠ THE OPEN QUESTION, AND IT IS A FACTOR OF TWO

**His rule and his worked example disagree.** 15% of a 5 gal binder is 0.75
gal = **3 quarts**. He estimated **1.5 quarts**, which is **7.5%**.

The rule is stated flatly; the quarts are hedged (*"something in the range of
like ..."*), so **15% is what is encoded** and the status is
`pending-BI-confirmation`. A factor of two on a binder addition is not a
rounding, and no real job should be priced off it until he says which is right.

- [ ] **Confirm: 15% of lime volume, or 7.5%?** One sentence from Tommy closes
      it. 3 quarts per 5 gal of lime, or 1.5?

### What is settled and should not be re-litigated

- **The denominator is the LIME ALONE** — *"for any amount of lime that is
  in the plaster mix."* Sand is aggregate, chopped straw is fibre. On the 2.5:1
  exterior finish, 15% of lime is ~4.3% of the wet mix; reading it against
  total batch volume would be ~3.5x too much pozzolan.
- **Metakaolin**, and ⚠ *primarily* is his word — kept, because it
  leaves room for another pozzolan on some mixes and they differ in price by an
  order of magnitude.

### The build, when it comes up

- [ ] **Pozzolan as a real mix component.** `PlasterCoatInputs.parts` has
      sand / clay / lime / straw; add pozzolan, derived from the lime part at
      the confirmed fraction rather than typed in free-hand (it is a *rule*,
      not an independent ratio — typing it separately would let the two
      drift, which is the defect family this whole thread keeps hitting).
      Then a $/unit price, a Plaster Master row, and the cu-ft/bag conversion.
- [ ] **A metakaolin price.** None researched yet.
- [ ] **The 3:1 / 2.5:1 / 2:1 three-coat schedule**, still unbuilt — same
      source, same stride.

---

## Addendum 12 — The Tank read, two overlaps fixed (2026-11-29)

> *"Let's finish the tank"* — Tommy, 2026-11-29

### The gable row itself is CORRECT

Read on the 24ft gable end at 4:12 over 10ft walls, against the four things
he named:

- **Joints line up.** Every gable tile sits on the wall panel beneath it:
  45.875in wall → 48in rake, 33.5 → 35, 48 → 51. ⚠ **The gable row
  is labelled in RAKE LENGTH and the wall row in horizontal width**, which
  reads at a glance like a mismatch and is not: 48 / cos 18.43° = 50.6.
  Worth knowing before filing the next bug against it — a 51in label is not
  a panel over the 48in `panelWidthInRange.maxIn`.
- **The peak is centred** and the halves balance: 132in of gable each side of
  a 24in ridge station = 288in = 24ft exactly.
- **The ridge column** stands under the peak at 25.5in, with a 0.75in safety
  gap beside it taking up the rounding.
- **No gable windows seeded**, which is what `gableWindowSeed.test.ts`
  already asserts for this template at this pitch and wall height.

### ⚠ Two real overlaps, both fixed, and NEITHER was a gable bug

**1. `girt bar x blocking`, in every column-style panel.** A Column Panel runs
two independent ladders of cross-members — girt rows at even fractions of
the stud span, 2x4 blocking at a fixed 16in pitch, *"in addition to girts"*
— and nothing coordinated them, so a girt bar sat 1/4in inside a blocking
row wherever they met. The Tank's `5'4⅜" Gable Peak 25½"` was one case;
the Gable Peak Panel inherited it from its column body rather than causing it.

Swept 24in–144in at 1/8in steps: **421 of 961 heights, 43.8%**, in six bands.
Now 0. The blocking yields and the girt never does — a girt's height is
shared with the whole building (ring girts rail the face, a brace's low point
rides the bar's top) while a blocking row is per-panel restraint nothing
measures off. The slide is written on the member's own note.

⚠ **This pin used to say the choice was Tommy's to make.** It is fixed
without overruling either of his numbers: the girts keep their fractions, the
blocking keeps its 16in pitch, and only a row with a girt in its way moves, by
at most 3 1/2in. Same resolution this code already used for the nailer against
the same girt. **Say so if you disagree and it can be reversed.**

**2. `structural-girt-column_0 x structural-girt-column_1` in floor panel F7.**
The clamp that stops *a column near an end pushing a girt out through the lid*
put two columns on the same girt station, and the girt was then built twice in
the same place — web, left 2x4 and right 2x4 all doubled. Two girts in one
place is one girt, and the column that lost its own still bears on the one
standing there, so the duplicate is dropped rather than nudged.

### Still open on this template

- [x] ~~⚠ **A Gable Peak Panel 15.5in wide still overlaps itself.**~~
      → DONE 2026-11-29, see Addendum 15. ⚠ My guess that it "probably
      wants a refusal" was wrong and the codebase said so: the house pattern
      for an unbuildable-but-drawn panel is **report, never refuse**.
- [ ] The three task chips spawned from earlier Tank work are still pending.

---

## Addendum 13 — E15 read at last, and it reverses (2026-11-29)

> *"You can pull up my lime video in claude Chrome and watch it too. Get the
> full download of one of two lime recipe strategies. I think I in some ways
> want to reverse what I've done in my video and go from 3 to 1, to 2.5 to 1,
> to two to one sand/lime for the three coats with a mesh in the float layer.
> Nonetheless, the recipe is are all the same. This can either be added to the
> Q or done when convenient."* — Tommy, 2026-11-29

⚠ **I cannot watch video.** What follows is from the YouTube TRANSCRIPT of
*E15: Lime Plaster* (16:25, 2026-09-14, https://youtu.be/meYTVdRf-cU) and from
his own two comments under it. Timestamps are the transcript's. Nothing here
is inferred from pictures.

### ⭐ THE REVERSAL IS REAL, AND THE TRANSCRIPT SAYS SO IN ONE LINE

> **13:22** — *"I pretty much followed my own recipe. **I'm starting limey,
> real fat, and I'm getting leaner as I come out.**"*

The film is **FAT inside → LEAN outside**. What he now wants is
**3:1 → 2.5:1 → 2:1 sand:lime**, which is **LEAN inside → FAT outside** —
the exact reverse, and it matches the 3:1 / 2.5:1 / 2:1 schedule already
bookmarked in the catalog. **So the app's existing ratios are the NEW
intention, not the filmed one.** That is the opposite of what
`lime_plaster_how_to_video` assumed when it said the film and the spec agree.

### The two strategies he meant, in his own comment

> *"I really want to experiment with different fat/lean mixes for the final
> coat. My understanding is that **a lean mix of 3:1 makes a brick like rough
> texture, while a fat mix makes a buttery smooth finish**. I'll most likely
> try both for the final coats."*

So the choice is a FINISH-COAT choice and it is about TEXTURE, not strength.

### Mesh: planned, not done, and it moved coats

> *"One thing I was planning on doing and did not here just because of material
> acquisition timing: **embed a thin alkaline resistant fiber mesh into the
> float coat**. I used a lot of **chopped straw instead for fiber** because I
> had that on hand. **I would like to embed a fiber mesh in the spring into the
> first part of the finishing coat.**"*

⚠ His 2026-11-29 message says *"a mesh in the float layer"*, which is the
original plan. The comment says the mesh has since moved to **the first part
of the finishing coat**. **Ask which one before building it.**

### ✅ THE POZZOLAN, CONFIRMED FROM HIS OWN MOUTH

> **1:08** *"are you mixing pylon into it?"* — and **1:59** *"I would like to
> use some pylon, which is basically **a heat treated clay**"*

*Pylon / palon* is the transcript mangling **pozzolan**, and **heat-treated
clay is metakaolin** (calcined kaolin). This independently confirms his
2026-11-29 answer. It does NOT give a proportion — the 15%-of-binder-volume
figure and its factor-of-two conflict (Addendum 11) are still open.

### ⭐ WHAT THE POZZOLAN BUYS: the recoat interval, and it is dramatic

> **1:29** *"because lime reacts with carbon dioxide in the air, you're not
> going to be able to put a second coat on for, I think, **several weeks**"*
>
> **2:21** *"that makes it possible to put **coat one on day one. And then on
> day three**, after that sits for about one or two days, you can put the
> second coat on, because mixing in that pozzolan has created enough structure
> in that first coat to be able to receive the second coat **without it
> slumping off**"*

**Several weeks → one to two days.** That is a scheduling fact with real
money in it and the app models none of it.

### Substrate, and it corrects something the app had shipped

> **3:01** *"putting **tar paper and fibre lath** and tape around the plaster
> stops and penetrations"*
>
> **3:19** *"I'm basically using **the panelized straw bales that I have as the
> key** for the majority of where the plaster is going to go. But **over the
> studs, I'll have tar paper and fibre lath with stainless steel staples**."*

⚠ **FIXED IN CODE 2026-11-29.** Four places said *"BI plaster goes over
paper and lath"* flatly, and the plaster shear indicator used that as the
reason IRC Table 106.16's mechanism is absent. It is the wrong reason: the
plaster keys DIRECTLY into the straw over most of the face. **The framing is
what rules the table out** — a BI panel is stud-framed and has no monolithic
bale core — and the reason now says that instead.

### Curing and mixing, all citable

- **13:31** *"I **pre-soaked all of my lime putty for three or four days**,
  except for this last batch — I ran out, so I just bought some and mixed it
  up the same day."*
- **11:34** *"Misting the walls. **Got to keep it damp so it won't crack.**"*
- **12:30** *"… about seven days ago. I want to keep them damp, keep it
  moist, **not too wet, not too saturated** so that pozzolanic set has time to
  cure."*
- **15:03** *"strategy here is to **mist it for probably another 3 to 7 days**,
  just kind of taper off the water."*
- **1:44** *"that lime cures and turns back into limestone by reacting with the
  CO2. And so over time **it self-heals. It becomes stronger.**"*

### The coats as actually built

> **13:54** *"It's got **two coats** on it. I'm going to put **another third
> coat kind of in two parts** on in the spring… we're just going to let these
> first two coats cure over winter."*

⚠ **The third coat is itself TWO PASSES**, which is where the mesh goes.
A three-coat model with a single finish pass will not describe this.

### Safety — belongs in any install guide section

> **14:18** *"I knew lime was caustic, but found out what caustic means… it's
> got a **pH level 12.5**. This will dry your hands out and melt them off. This
> is not something to just play around in."*

### His own honest verdict on the method

> **15:35** *"Is it the cheapest option, the most labor friendly, the most
> affordable route, the easiest thing to do? **Definitely not.**"*
>
> **15:48** *"mixing it in that tiny concrete mixer and literally just throwing
> it on the wall. **I would not recommend my laborious strategy.** There's
> definitely better equipment to do it."*

He also names a referral for crews who are not BI: **Jim, Tallgrass Hearth and
Home**, www.tallgrasshearthandhome.com.

### ⚠ Queued, not built

- [ ] **The three-coat schedule, in the new order:** 3:1 base → 2.5:1 float
      → 2:1 finish, lean to fat. The app has TWO coats and a clay base on
      both sides.
- [ ] **Which coat gets the mesh** — his message says the float coat, his
      comment says the first part of the finish coat. One sentence from him.
- [ ] **The finish coat is two passes**, not one.
- [ ] **Model the recoat interval**: 1 day / 2 days with pozzolan against
      several weeks without. Nothing in the app knows a plaster schedule.
- [ ] ⚠ **His spreadsheet's `finishCoatLime` is 3:1 and `confirmed`**; the
      film and both messages say the finish is the FAT end. Do not overwrite a
      confirmed value from a sentence — get his word on the spreadsheet.

---

## Addendum 14 — The Cindy read (2026-11-29)

> *"Let's continue with the Cindy"* — Tommy, 2026-11-29

55'-3" x 34'-10", 169 panels, $151,970. **No member overlaps at all**, which
is the blocking-dodge fix of Addendum 12 holding at a third size.

⚠ **First read said "0 panels, $0.00" and that was MY error, not the
app's** — a click that landed before the page had hydrated. Re-drawn, it
builds fine. Worth recording because "the Tier 3 template builds nothing"
would have been a dramatic and completely wrong bug report.

### ✅ Two things that look like faults and are not

Both are reported correctly by the app, in its own words, with remedies:

- **4 gable windows shorter than asked for, up to 22⅜ in.** His own
  2026-11-19 rule: the gable panel over a window keeps 16in at its short edge
  and the opening is whatever is left. The entry says *"This is reported, not
  wrong"* and offers three ways out.
- **Roof panels would have to be 18.4ft** against the 18ft maximum. Detected,
  explained, three remedies offered, and honest that the 18ft limit is his own
  estimate rather than an engineered one. ⚠ It draws, counts and prices the
  roof anyway — consistent with "reported, never refused" elsewhere.

### ⚠ FIXED 1: a solid gable sliver was carrying straw it has no room for

Where a wall run has a ¾ in safety gap, the gable row above aligns its joints
to the wall and tiles a **¾ in Gable End panel** over it. That panel is one
piece of ¾ in plywood — the board IS the panel, there is no cavity. The
flat `width x thickness x height` straw estimate cannot see that, so each of
The Cindy's three `Gable End ¾"` sheets claimed **1.8 lb of straw in a solid
board** (total weight 11.3 lb, of which 1.8 was invented).

Straw feeds the weight checker **and the building's carbon-sequestered
figure**, so it was an invented credit as well as an invented weight.

The fix is narrow on purpose. The flat estimate stays for every gable that
really has a cavity — swapping the whole type to member-aware volume would
move every gable panel's weight and the project carbon total, which is a
bigger decision than this one. Only the demonstrably-no-cavity case is
overridden, to 0. Same rule `shopDrawings` already applies to a Safety/Gap.
Verified: sliver 1.8 → 0.0 lb; ordinary gables unchanged at 21.0 and 51.4 lb.

### ⚠ FIXED 2: the carbon line said "none for this foundation type" under a SLAB

Selecting **Thermally broken slab** left the project totals reading
*"Concrete embodied: −0.0 kg CO2e (none for this foundation type)"*. For a
helical pile that is true. For a slab it is false, and it flatters the
building: the net figure is straw sequestered **minus** concrete emitted, so a
missing debit makes the number look better than the building is.

`computeConcretePierVolume` only knows cylindrical piers, so **five of the
nine foundation types are substantially concrete or masonry and all report
zero**: cinderblock pier, rubble trench w/ beam, concrete block stem wall,
slab, unvented basement.

The fix does not invent a volume. It makes the omission say so, which is the
convention `PanelWeightComponent.weightKg` already uses (null = applicable but
not modelled, never silently 0).

⚠ **A trap worth remembering: the same figure is rendered TWICE** — once
as a `netCO2eNote` prop into `ProjectSummaryPage` (the Price pane and the
printed summary) and once as JSX in the engineer-facing totals table. I fixed
the JSX first, re-checked in the browser, and the caveat was not there. Both
now carry it and both carry a comment saying to change them together.

### ⚠ STILL OPEN, and this is the real Tier 3 item

- [x] ~~**Compute the slab's concrete volume.**~~ → DONE 2026-11-29, see Addendum 15. The estimate below was right to within 1%. Every dimension already exists
      and most are confirmed (`slabFoundationDimensions`: 9in x 36in footer,
      10in stem wall, 6in slab, 2in EPS). Only the arithmetic and the wiring
      are missing. On The Cindy, from those dimensions:

      | part | volume |
      |---|---|
      | 6in slab over the 1,924 sq ft footprint | ~962 ft³ |
      | 9in x 36in footer, 180ft perimeter | ~405 ft³ |
      | 10in x 24in stem wall, 180ft perimeter | ~300 ft³ |
      | **total** | **~1,670 ft³ (62 yd³)** |

      At this app's own `concreteEmbodiedCarbonKgPerFt3` that is roughly
      **19 tonnes of CO₂e**. The project currently reports **+29.0 tonnes
      sequestered**, so counting the slab would cut the claimed net benefit by
      about **two thirds**. ⚠ This is a number that goes in proposals.

- [x] ~~**Decide whether the foundation belongs in the PRICE at all.**~~
      → **ANSWERED 2026-11-29 by Tommy: it does not.** *"For anything that
      has a slab we will not be pouring it so we can derive some specs for it,
      but no need to price it at all."* Carbon and money do go different ways,
      as expected. See Addendum 16.

- [x] ~~**Bump in / bump out**, still not started.~~ → the CAPABILITY is
      done (Addendum 19). The Cindy's own notch and step still need his
      wall-run list or a DXF.

---

## Addendum 15 — both Cindy follow-ups, done (2026-11-29)

> *"Do this task here"* — Tommy, 2026-11-29, on both chips.

### ✅ The slab's concrete reaches the carbon total

`computeSlabFoundationConcreteVolume` measures the slab, the footer and the
stem wall from the **drawn footprint** (area and perimeter, not a bounding
box, so an octagon or a courtyard measures as drawn). Measured on The Cindy:

| part | volume |
|---|---|
| slab, 6in over the footprint | 962.3 ft³ |
| footer, 9in x 36in on a 180ft perimeter | 405.4 ft³ |
| stem wall, 10in x 24in | 300.3 ft³ |
| **total** | **1,667.9 ft³** |

**Concrete embodied went −0.0 → −18,892.1 kg CO₂e, and the net figure
+28,976 → +10,059 kg CO₂e.** The building is still net-positive, now
honestly. The Addendum 14 estimate (~1,670 ft³, ~19 tonnes) was right to
within 1%, which is the check that the wiring is reading what it should.

⚠ **THE PRICE DID NOT MOVE** and that was deliberate — whether the
foundation belongs in Building Integrity's quote at all is still the open
question from Addendum 14, and carbon and money can reasonably go different
ways. Carbon is an honesty question; price is a scope question.

Three approximations, all documented on the function and in the Material
Totals note rather than buried: the slab is taken over the whole footprint
(it really stops on the lip shelf, so this is over by roughly 5%), the footer
and stem wall run the full perimeter with no corner deduction, and there are
no interior footings, no reinforcement and no waste factor. Two of the
dimensions it reads are themselves flagged placeholders.

`"slab"` has left `foundationTypesWithUnmodelledConcrete` — the only way an
id should ever leave that list. **The other four are still unmeasured** and
still carry the caveat: cinderblock pier, rubble trench w/ beam, concrete
block stem wall, unvented basement.

### ✅ The 18in gable peak minimum, measured and reported

`GABLE_PEAK_PANEL_MIN_WIDTH_IN` = **18.0in**, derived rather than chosen: the
6.5in beam box, centred, plus the 5.75in of corner framing it must clear at
each end (side ply 0.75 + plate end clearance 1.5 + girt bar 3.5).

**The derivation and the overlap detector agree to the eighth of an inch.**
Swept 15.5in–20.5in in 1/8in steps at four wall thicknesses: every width
below 18in interferes, every width from 18in up is clean, and the step is
exactly at the derived number. Under 17in the corner stud joins in, which is
why the fault count jumps again. That sweep is now a test.

⚠ **It REPORTS, it does not refuse**, and that is a correction to my own
chip. I had guessed a refusal; the codebase disagrees and it is consistent
about it — a sub-minimum panel width and a roof panel past its span limit
are both drawn, counted, priced and reported. A new Review Log entry names
every offending ridge column, its width and its shortfall, and says the two
ways out.

Not reachable by default (the ridge column is 25.5in). It became reachable on
2026-11-28 when the panel minimum dropped from 2ft to the panel depth.

---

## Addendum 16 — the foundation is a spec, not a line item (2026-11-29)

> *"For anything that has a slab we will not be pouring it so we can derive
> some specs for it, but no need to price it at all."* — Tommy, 2026-11-29

This closes the last open question from Addendum 14, and it closes it the way
the code already behaved — so **nothing about `price.total` changed**. What
changed is that the behaviour is now a decision with his words attached
(`foundationConcreteInPrice` in the catalog) instead of an omission nobody had
ruled on.

The two halves point opposite ways, on purpose:

| | counts the concrete? |
|---|---|
| **Carbon** | **yes** — the building causes the pour whoever pays for it |
| **Price** | **no** — Building Integrity sells panels; somebody else pours |

### What the sheets say now

Both the Material Totals row and the slab's Detail Guide end with *"Spec only
— not in the price; Building Integrity does not pour the foundation."* That
sentence is derived from `foundationConcreteInPrice.value`, not typed, so it
cannot outlive the decision. A volume printed in a materials table otherwise
reads like something somebody is charging for.

### The spec he asked to derive

The slab Detail Guide now carries the volumes rather than only the detail
dimensions — total, slab, footer and stem wall, **plus cubic yards to order**,
which is the unit the person pouring it actually buys in. On The Cindy that is
1,667.9 ft³ = **61.8 cubic yards**. It is built from the same
`slabBreakdownFt3` the carbon debit uses, so the guide and the totals cannot
drift apart.

⚠ His sentence was about the slab; it is recorded as the rule for **every**
foundation type, because no other type is priced either and a reader comparing
two foundations should not have to wonder whether one of them is quietly in the
number. The other four concrete foundations still have no volume at all — that
is Addendum 15's open item, unchanged.

---

## Addendum 17 — tier 4: a ring had TWO roofs (2026-11-29)

> *"head on into tier 4"* — Tommy, 2026-11-29

### ⚠ What the measurement actually found

Addendum's own framing was *"the ring roof is drawn but not costed"*. That was
half of it. The other half is worse: **a courtyard WAS being charged for a
roof — the wrong one.**

`simpleRoofPlanes` lays its planes over the BOUNDING BOX, so `deckPanelTakeoff`
built a full gable deck roof across the whole square: over a courtyard that is
open to the sky, on a building with no pair of opposite walls for a
roof-catcher beam to span between. **That** roof was counted, weighed and
priced. The tapered ring panels the 3D view drew were free.

| Square Courtyard tile | the picture | the paperwork |
|---|---|---|
| panels | 40 tapered ring panels | 40 rectangular deck panels |
| area | 1,416.7 sq ft up the slope | 1,577.6 sq ft |
| price | nothing | about $39,400 |

⚠ **The counts matching at 40 is a coincidence and it is the kind that hides
a fault for a year.** The Octagon Courtyard drew **32** and charged for **44**.

### ✅ What was built

`apps/web/app/ringRoofTakeoff.ts` — the same one-takeoff shape
`crossTiltTakeoff.ts` uses, called once by `page.tsx` and once by
`Building3DView`, so the picture and the paperwork cannot be handed different
numbers. The ring roof now reaches: the panel count, the straw weight, the
total weight, the plywood sheet count, the board feet, the PRICE (the
`roof-panel` coverage bucket), the export seam, the install numbering (roof
phase, so `0124`–`0157` of 157 on the square tile), the section picker and its
own Shop Fabrication sheets. `deckPanelTakeoff` refuses the roof on a ring, in
words, pointing at the takeoff that does build it.

**Measured after:** 40 ring roof panels in the count, 1,417 sq ft of coverage,
**two** fabrication drawings for the whole ring (19¼″→48″ × 24 and
19⅛″→48″ × 16) — Scheme B's promise of one jig per facet, kept.

### ⚠ A length defect the takeoff exposed

The 3D memo passed the **horizontal span** as the panel's length and then
tilted the panel, so every panel reached only `span × cos(theta)` across the
building: **7.4in short of the outer wall, all the way round**, at the default
4/12. A panel's length is its own in-plane dimension — the RAFTER length —
and `divideRingFacet`'s rake angles are in that same plane. Both get it now,
and a test pins it.

### ⚠ `computeFootprintAreaSqFt` is meaningless on a ring, and three live
### call sites were reading it

Its own doc comment says so — it shoelaces the interleaved corner array and
traces a shape nobody drew, reading **1,712 sq ft** for a building whose floor
is **1,344**. The three: the slab's concrete volume (added the day before,
under a comment claiming it measured a courtyard as drawn), the roof membrane
area fallback, and the floor underside's plaster. All three now use
`footprintAreaWithHolesSqFt`.

⚠ **And the first version of the new Review Log entry got it wrong in
public.** It computed the court as `computeFootprintAreaSqFt -
footprintAreaWithHolesSqFt` and printed **368 sq ft** for a 256 sq ft court.
One good number minus one meaningless one is not a convention difference.
Caught by reading the rendered sentence against a hand check (40ft square,
12ft ring → 16 × 16). `footprintHoleAreaSqFt` now measures the hole directly
and a test pins both numbers.

### Still open on a courtyard, and now SAID in the Review Log

- [x] ~~**The FLOOR deck is laid across the courtyard.**~~
      → **DONE 2026-11-29**, the same day it was written, on his *"can we fix
      the floor on courtyards"*. See Addendum 18.
- [ ] ⚠ **A ring roof has no pitch control of its own.** Every facet is at
      the catalog default 4/12 because there are no gable walls to read a rise
      off. That default decides the panel length, the roof area and the price.

### Found in passing, flagged rather than done

- [ ] ⚠⚠ **`page.tsx` HAS GROWN PAST WHAT THE LINT GATE CAN ANALYSE, and
      this stride is where it tipped.** The file is **22,400 lines / 1.26MB**.
      On 2026-11-29 the edited copy bailed out of the React Compiler rules
      **four times running** (three at a 12GB heap cap, once at 24GB) while
      **HEAD's copy returned the full family on the first try at the same
      cap** — a difference of 22,476 bytes, 1.8%. Raising the cap is
      exhausted: 6GB, 12GB, 20GB and 24GB have all bailed on a file this size,
      and 24GB is three times the machine's physical memory.

      ⚠ **This is not a tooling annoyance, it is the correctness half of the
      gate going dark.** All 83 `preserve-manual-memoization` findings and all
      of `refs` / `purity` / `immutability` live in this one file. Every
      future stride that touches it inherits the problem.

      The fix is to split `page.tsx`. That is a large piece of work and it is
      Tommy's call when it happens — but it now has a cost attached rather
      than being tidiness. (The 16GB RAM arriving 8-10 December may or may not
      help: the 24GB cap already exceeds physical memory, so more RAM makes
      paging cheaper rather than raising the ceiling. **Re-measure before
      assuming it fixed anything.**)

- [ ] ⚠ **A THREE-loop footprint would get no roof at all and say nothing.**
      The deck roof refuses whenever `footprintLoops` finds two or more loops,
      and `ringRoofPlanes` builds only for exactly two — so a plan with two
      courtyards would lose both roofs silently, and the deck's refusal
      sentence would promise a ring takeoff that returned nothing. **Judged
      unreachable today**: `addCourtyard` refuses a second courtyard outright
      and nothing else makes a second loop (a Multiplex's interior walls do
      not). Left unguarded on purpose rather than unnoticed; if a second court
      is ever allowed, this is the first thing it breaks.

- [ ] ⚠ **The project FASTENERS table is short by every roof panel's
      screws.** They are in each panel's weight and on its Shop Fabrication
      sheet, but the table's loop only adds the cross-tilted row — under a
      comment claiming no other extra has a nailing schedule, which went stale
      the day Tommy gave the roof one (2026-11-20). The comment is corrected;
      the table is not, because fixing it moves a printed total on every
      roofed building and that should not arrive by surprise.

---

## Addendum 18 — there is no floor in the courtyard (2026-11-29)

> *"Can we fix the floor on courtyards to make it so that there is no floor in
> the courtyard?"* — Tommy, 2026-11-29

Addendum 17 had called this *"a change to the cut model, not a clamp on it"*
and left it open. It was, and the change is one function.

### The cut model now answers with every stretch, not one bite

`deckSpanRangeFtAt` reports the OUTER extent at a station, min to max, so a
line through a ring reads outer wall to outer wall and the court in the middle
disappears into it. `deckSpanIntervalsFtAt` is the new one: an even-odd
scanline that returns every stretch of building the span crosses, which is
correct for any set of nested loops whichever way they wind — and a
footprint's inner loop deliberately winds the other way from its outer one.

`DeckPanelCut` carries `segments` now. **One entry on every solid building,
holding exactly the four numbers the old model held**, so a rectangle, an
octagon and a bump-out are byte-identical; more than one means a hole passes
through the panel and the station builds that many separate parts.

| Square Courtyard | before | after |
|---|---|---|
| floor panels | 22 | **30** |
| floor coverage | 1,600 sq ft | **1,344 sq ft** (= 40×40 − 16×16) |
| priced coverage | 5,352 sq ft | **5,096 sq ft** |
| at $25/sq ft | $133,800 | **$127,400** |
| floor drawings | 5 | **3** — one covers all 16 court panels |

A split panel's two parts are **the same part**: equal width, equal 12ft
length, square at both ends, so one drawing covers both. And both ends of each
really do have a wall over them — the outer wall at one, the court's own wall
at the other — so the pair of structural girts at each end is right rather
than incidental. That is the whole reason the court had to be CUT OUT rather
than merely subtracted from the area.

### ⚠ Two boundaries, one sliver, and which one you give up

A deck run has to land a joint on every corner or a panel's end goes
five-sided. Where two corners are closer together than the minimum panel
width, one of those joints has to be sacrificed — and it was always the one on
the LEFT. On the Octagon Courtyard that is the court's own edge: the court
opens 6.5in before the outer octagon's facet ends, so **one floor panel
bridged the open court**, about 3.8 sq ft with two joist ends bearing on
nothing.

`planDeckRunWidths` now takes `keepSplitAtIn` (fed by the new
`deckHoleRunSplitPointsIn`) and folds the sliver the other way. The sacrifice
lands on the outer octagon's corner instead, where the wrong end cuts INSIDE
the wall by about a square foot in total — **short rather than hanging over a
hole, which is the right way round for a floor.** Measured: octagon courtyard
floor 860.6 sq ft against the ideal annulus's 861.3.

⚠ **The case that remains is REPORTED, not refused.** If a court edge still
lands inside a panel's width, `DeckPanelCut.straddlesHoleEdge` says so, the
panel is built as the single bridging bite it always was, and the Review Log
prints which panel and why. Neither courtyard template hits it as drawn.

### ⚠ A sampling trap worth knowing about

A panel edge lands exactly on a court corner BY CONSTRUCTION, and exactly
there the court is a zero-width slit whose two walls lie along the span. Read
at the edge itself, the panel before the court sees two stretches while its
own middle sees one, and nothing can be built from a pair that disagrees. So
the clipper samples a hair INSIDE each edge and projects back out. That is
exact, not approximate, because the hole's boundaries move linearly with the
station between corners — the same fact the whole trapezoid model rests on —
and the projection is clamped to the exact edge reading where a sacrificed
corner leaves a kink inside the panel.

### ⚠ Found in passing: a ring's floor was reinforced for a beam it never gets

`roofNeedsRidgeBeam` says true on a ring (it has no gable walls) and
`simpleRoofPlanes` lays a peak over the BOUNDING BOX — a ridge straight across
the open court. The deck roof under it has been refused since Addendum 17, but
`computeDeckPanelTakeoff` went on laying the extra structural girts that
carry that beam's columns into the FLOOR panels underneath. Measured on the
Square Courtyard: **six floor panels carrying an extra girt each**, in the
weight, in the board feet, and splitting two shop drawings into four.

Fixed with the gate the roof already uses, so the two cannot drift apart. It
is exactly the fault B34 stride 3c fixed for a wall under the ridge, reaching
a shape that did not exist then.

### Gates

281 files / 5,567 tests (up 18). tsc clean in all four packages.

---

## Addendum 19 — tier 3: a bump-out had no roof (2026-11-29)

> *"Move on to tier 3's bump in bump out"* — Tommy, 2026-11-29

The tile is a rectangle, so the obvious reading was *build the Cindy's real
shape*. That is blocked on his dimensions. The subject underneath it is not:
**the app can already draw a bump in and a bump out, and what it did with one
was wrong three ways.**

### ⚠⚠ 1. The building lost its whole roof, in silence

A gable end is where the ridge STOPS. `gableEndWallIdsFor` called every wall
facing along the ridge one — so a 12ft jog's two short returns made **four**,
the app's *"exactly two, and opposite"* rule failed, no pitch resolved, and
with no pitch there are no roof planes.

Measured in the browser on a Tiny House with one bump-out:

| | before | after |
|---|---|---|
| roof panels | **0** | **26** |
| gable panels | 22 | 14 |
| priced coverage | 1,530 sq ft | **1,904 sq ft** |
| at $25/sq ft | $38,250 | **$47,600** |

⚠ **The only thing in the whole app that said so was a tooltip in the 3D
Layers panel.** The count, the weight, the carbon, the price and the Review
Log all simply omitted the roof, so every total read LOW and nothing was
marked.

The pair is now the OUTERMOST pair along the ridge: anything facing the same
way in between is a return, not an end. Swept across every starter template —
each already had exactly two, so nothing else moved. A bump on a gable END
wall can still leave the ridge landing on several walls, and that case is
**reported** rather than guessed at.

### ⚠⚠ 2. Both decks claimed the bounding box at two stations

`deckSpanRangeFtAt` counts an edge lying exactly ALONG the span, and a jog's
side wall is one. At the single station where that wall stands, the reading
jumps to the far side of the jog, so the panel ENDING there is cut as though
the jog were already under it. On a 40x24 with a 12ft jog 8ft deep:

| | floor | roof (plan) |
|---|---|---|
| bump out, before | 1,070.4 sq ft | 1,009.1 sq ft |
| bump out, after | **1,056.0** (= the building) | **994.0** (= less the gable insets) |
| bump in, before | 880.0 sq ft | 818.0 sq ft |
| bump in, after | **864.0** | **802.0** |

Fixed by the same sampling the courtyard needed that morning (Addendum 18):
read a hair INSIDE each panel edge and project back out, which has no station
to jump at. The courtyard's clipper had kept the exact edge readings for
solid buildings so that nothing without a hole could move — **that
byte-identical guarantee was protecting this fault**, and it is gone.
`clipRoofBandPanels` got the same treatment.

### ⚠ 3. The roof passes over the jogged wall's top plate, and that is REPORTED

A roof plane is laid on the bounding box, so a wall set back from it has the
roof going by overhead at `setback x pitch / 12`. On the Tiny House bump-out
the Review Log now reads, live:

> *The roof passes 64" over the top of wall 12, and nothing is built in
> between — 4 walls here (12 by 64", 23 by 41 7/8", 45 by 10 1/2", 56 by
> 10 1/2"), 362 3/4" of wall in total.*

⚠ **AN OCTAGON HAS THE SAME SETBACK AND IT IS NOT A FAULT**, which is the
distinction that took the longest to get right. Its chamfer facets stand
4.69ft back from the eave on a 16ft tile — but a MITERED shape gives every
wall with roof above it its own gable row (`wallRoofTopsFor`), which is his
*"some very unique gable panels"* of 2026-11-15. A plan of right angles gets a
row only at the two ends of the ridge. So `wallTopsOpenToRoof` takes the
CLOSED set from the caller, and the app passes its live gable set plus the
cross-tilt walls: the octagon arrives fully closed and says nothing,
verified in the browser.

⚠ **What roof belongs over a jog is NOT decided here.** A raised wall top, a
return gable, a valley, a separate roof over the bump — each has a water path
attached, and that is Tommy's call. **This is a question for him.**

### Gates

282 files / 5,582 tests (up 15). tsc clean in all four packages.
`deckPanelTakeoff.ts` and its test lint at zero; `page.tsx`'s four
non-compiler rules are byte-identical to the baseline measured the same day
(15 / 11 / 4 / 3), with the React Compiler family UNMEASURED as it has been
at this file size.

⚠ **A process note worth keeping: the dev server served a STALE BUILD for
half an hour.** A module was renamed mid-stride, Next cached the compile
error, and every browser check after it was reading the last good build — so
a change that was correct looked like it had not fired. `preview_logs` with
`level: "error"` said so immediately once asked. **Ask it before doubting the
code.**

---

## Addendum 20 — the hard look at both courtyard roofs (2026-11-29)

> *"I was aware that there was two roofs spawning on the courtyards. We need
> to do a big hard look at both courtyard roofs and get those nice and
> tidied up."* — Tommy, 2026-11-29

The second roof was gone (Addendum 17). What the hard look found is that the
roof that remained was in the **wrong place**, and that the paperwork had been
right about it the whole time — the inverse of the usual fault here.

### ⚠⚠ 1. The panels overlapped each other and left the ring open

`divideRingFacet` returns each panel's position along BOTH edges. The takeoff
read only the inner one, and `buildTaperedPanelMembers` built every panel as a
SYMMETRIC trapezoid. A facet that tapers cannot be tiled by symmetric panels:
anchored at their inner offsets, the ten panels of the Square Courtyard's
480in facet overlapped each other by **28 3/4in apiece** and their outer ends
spanned **220.8in of 480in**. Measured and seen: the roof was a narrow band
hugging the courtyard with the ring's four corners open to the sky.

⚠ **And the price was right the whole time.** Coverage sums each panel's own
trapezoid and never asks where it sits, so 1,416.7 sq ft and $127,400 were
correct while a third of the building had no roof. A number agreeing is not a
roof being there.

Fixed: `TaperedRingPanel` carries `outerOffsetIn`, `buildTaperedPanelMembers`
takes it, and the takeoff measures it off the plane rather than assuming.
Panels tile both edges exactly, on both templates, with tests to say so.

### ⚠⚠ 2. The rakes were shifted by half the taper, and nothing read them

`startRakeDeg`/`endRakeDeg` measured both edges from offset zero, so a facet's
fan ran 0{DEG} at one hip to 62{DEG} at the other instead of ±43.5{DEG} — the true
hip angle landing in the MIDDLE of the facet, where the panel is square. The
test covering it was titled *"the end panels carry the hip rake"* and asserted
the opposite; its description was right and its numbers were the bug.

### ⚠ 3. "One jig covers the ring" was not true

A facet that tapers cannot be tiled by congruent panels at all: the widths
match while the SKEW runs from the hip angle to square. The Square Courtyard's
40 panels are **10 parts**, not 2 — one per position, shared across its four
identical facets. The 3D view, the group keys, the sheet count and the note on
screen all say 10 now, and each sheet's title carries its own two lean angles
because ten sheets reading *"Ring Roof Panel (19 1/4in to 48in)"* told a
fabricator nothing.

### ⚠⚠ 4. The roof hung a panel depth below both walls

The anchor is the panel's TOP, so it has to clear the roofline by the panel's
PLUMB thickness for the underside to land on it — **16 3/8in** on a 15 1/2in
panel at 4:12. The deck roof has read `roofTopAboveRooflineIn` for that since
2026-10-29; the ring roof did not. Its underside buried into the inner wall at
one end and the outer wall at the other instead of bearing on either.

### ⚠⚠ 5. The courtyard walls stopped 4ft short of their own roof

> *"I like the ring shed where the inner walls are taller and the outer walls
> are the lower slope of the shed roof. This building in a general sense
> should look like a cinder cone volcano."* — Tommy, 2026-11-26

The inner ring is the TALL wall of a ring shed and it was built at the same
10ft as the outer one, so a **4ft band of open air** ran above 64ft of
courtyard wall. It gets the cross-tilted row now, the same part a shed's tall
wall gets, and the building reads as the cinder cone he described.

Two things had to be taught to that row:

- **The rise is across the RING, not the building.** `crossTiltRowHeightsIn`
  reads a shed plane and `simpleRoofPlanes` lays one over the BOUNDING BOX —
  40ft against the ring's real 12ft, more than three times too tall. The
  caller hands the rise over now.
- **A REFLEX corner makes a wall LONGER, not shorter.** The row took the
  wall's geometric length less an inset, which is exactly right on a box: the
  inset IS the wall thickness and the neighbour's corner panel is the same
  15.5in. At a courtyard's inner corners the wall GAINS the corner square, so
  a 192in court wall tiles **207.5in** and starts 15.5in before its own
  corner. The row refused on three of four walls, in words, and built a
  lopsided row on the fourth. It takes `wallGeometryFor`'s own
  `runStartOffsetIn` and `lengthIn` now.

| Square Courtyard | before | after |
|---|---|---|
| ring roof drawings | 2 (wrong) | **10** |
| outer edge covered | 220.8in of 480in | **480.00 of 480.00** |
| tilted gable panels | 0 | **27** |
| priced coverage | 5,096 sq ft | **5,358 sq ft** |
| at $25/sq ft | $127,400 | **$133,950** |

Octagon Courtyard: 32 ring panels in **9** drawings, **32** tilted gable
panels, 4,062 sq ft / $101,550, no refusals.

### ⚠ STILL OPEN on a ring roof, and now SAID in the Review Log

- [ ] **A ring roof panel is cut SQUARE at both ends.** A deck roof panel has
      carried three parts for this since 2026-10-29 — a plumb cut at the tall
      end, a level bearing seat at the eave, and the L-shaped eave cap that
      fills the void the seat leaves. A ring roof panel has none of the three,
      so it bears on a line rather than across the wall. The HEIGHTS are right;
      it is the shape of the two cuts that is missing.
- [ ] **A ring roof panel carries no bracing at all.** A deck roof plane gets
      the zigzag figure (2026-11-22) and the girt dodge that goes with it.
      Nothing resists racking in the plane of a ring roof.
- [ ] **A ring roof still has no pitch control of its own** (Addendum 17),
      so all of the above is drawn at the catalog default 4/12.

### Gates

282 files / 5,599 tests (up 17). tsc clean in all four packages.
`ringRoofTakeoff.ts`, `crossTiltTakeoff.ts` and both their tests lint at zero.
`page.tsx`'s four non-compiler rules are back at the baseline 15 / 11 / 4 / 3
— the new memo raised `exhaustive-deps` to 12 by reading a closure, and reads
the values directly now.

---

## Addendum 21 — a ring roof panel's END CUTS (2026-12-01)

> *"End cuts sound like a great best step for this current series of
> adjustments"* — Tommy, 2026-12-01, picking the first of the three things
> Addendum 20 left open on a ring roof.

Until this stride every one of a courtyard ring's roof panels ended **square
to its own slope** at both ends: the end face stood 71.6° off plumb at 4/12
and the panel bore on a line rather than across the wall under it. A deck roof
panel has been plumb cut since 2026-10-29.

### What it has now

| | before | after |
|---|---|---|
| Square Courtyard, members drawn | 1,280 | **1,920** |
| Octagon Courtyard, members drawn | 992 | **1,376** |
| Square Courtyard, wood | 6,678.8 lb | 7,106.2 lb |
| Octagon Courtyard, wood | 4,566.2 lb | **4,381.2 lb** |
| overlapping member pairs | 8 at the middle of a facet, 12 at a hip | **0** |

The octagon's wood going DOWN while the square's goes up is the rake: a hip
panel's joists are cut LONGER than its side edge once the eave's underside
runs past the span, and a near-square panel's are cut shorter by the two lids.
Coverage, price and panel count do not move — an end cut is a shape, not an
area.

### ⚠⚠ The one real decision: the tall end gets NO wedge

A deck panel's single `bearingSeatDepthIn` builds **two** parts: the bird's
mouth at its eave AND a triangular bearing wedge under its tall end. The wedge
is there because a deck roof's tall end is a ridge beam or a gable peak, and
those bear LEVEL.

A ring roof's tall end is the **courtyard wall**, and that wall carries the
cross-tilted row, whose *"inclined top plate sloped to receive the roof
panels"* IS the roof plane — `crossTiltRowHeightsIn` falls its top through
`depth x pitch/12` across the wall for exactly this reason. Bearing there is
already flush across the full wall depth, so a wedge would stand the panel OFF
its own bearing by the wedge's own rise. So the tapered builder calls
`plumbEndCut` **without** a seat and `eaveCut` **with** one.

⚠ **That raises a question about the DECK roof, not answered here.** A SHED
deck roof's tall end is also a cross-tilted row, and it gets a wedge. Filed as
its own task.

### How it is built

`buildTaperedPanelMembers` borrows `plumbEndCut` and `eaveCut` outright and
maps every answer through **`z -> lengthIn - z`**, because this panel's span
runs the other way from the rectangular one's: its `z = 0` is the TALL end and
`z = lengthIn` is the EAVE. That one substitution is the whole mirror, and it
is asserted against the rectangular panel's own cut rather than re-derived.

- **The two end plates** stand plumb as `sectionCornersIn` slabs, each cut to
  its own height — 16 3/8in at the tall end (`depth / cos`) and 11 3/16in at
  the eave (the depth less the seat's bite).
- **The four joists** become OBLIQUE TRAPEZOID PRISMS: `trapezoidCornersIn`
  plus `trapezoidFarCornersIn`, one quad per depth face, which is the only
  mechanism here that composes a PLAN shape with an END cut.
- **The eave cap** is `buildRoofPanelCapMembers`' own L, mirrored to the eave
  and slid by `outerOffsetIn`. It is its own field, as it is on a deck panel.

### ⚠⚠ STILL OPEN, and now SAID on the sheet and in the Review Log

- [ ] **The eave's bird's mouth is cut on ONE plane where it should be two.**
      The true cut turns a corner — level along the seat for the wall's
      depth, then up the fascia plate's inner face for the last 1 5/16in —
      which is FIVE corners in section. A plan-raked board is drawn as a pair
      of FOUR-cornered quads, because that quad type is the diagonal brace's
      own and is a 4-tuple everywhere in the catalogue. So the chord nearest
      the underside stands up to **3 1/4in clear of the plate at 11 3/8in into
      the depth** and bears on its outer corner. It **errs short, never long**:
      zero overlapping members on both templates. The fix is widening that
      type to an n-gon, which is its own build.
- [ ] **No bracing at all** in the plane of a ring roof (Addendum 20).
- [ ] **No pitch control of its own** (Addendum 17), so all of the above is
      drawn at the catalog default 4/12.

### Gates

282 files / 5,623 tests (up 24). tsc clean in all four packages.
`ringRoofTakeoff.ts` and its test lint at zero; `Building3DView.tsx` is
byte-identical to HEAD (2 pre-existing `set-state-in-effect`).

⚠ `page.tsx` is **1,281,779 bytes** and both it and HEAD's own copy
(1,275,654) bailed the React Compiler family in the same minutes —
`preserve-manual-memoization` **0** on BOTH sides. The four rules that do
report are byte-identical: `no-unescaped-entities` 15, `exhaustive-deps`
11, `no-unused-vars` 4, `set-state-in-effect` 3, **33 and 33**. The
compiler family is UNMEASURED, not clean.

## Addendum 22 — a ring roof panel's BRACING (2026-12-01)

> *"bracing sounds great let's do that and pitch dial soon after"* — Tommy,
> 2026-12-01

Second of the three things the courtyard-roof audit left open. A ring roof
panel had its joists, its two structural lids, its anti-twist girts and (from
the same morning) its two end cuts, and **nothing diagonal at all** — nothing
in it resisted racking in the plane of the roof, while every deck roof plane
has carried the zigzag since 2026-11-22.

### Before and after, measured on both courtyard tiles

| | before | after |
|---|---|---|
| Square Courtyard, members drawn | 1,920 | **2,056** (+136 diagonals) |
| Square Courtyard, wood | 7,106.3 lb | **7,622.3 lb** |
| Octagon Courtyard, members | 1,376 | **1,504** (+128 diagonals) |
| Octagon Courtyard, wood | 4,381.2 lb | **4,776.7 lb** |
| overlapping member pairs | 0 | **0** |
| anti-twist girts | 80 / 32 | 80 / 32 (unchanged count, moved) |

Coverage, price and panel count do not move. Bracing is boards inside a
panel, not more panel.

### Why the ring can be braced when an octagon DECK roof still cannot

`planRoofRunBracing` refuses a mitred run outright
(`ROOF_BRACE_MITRE_REFUSAL`), because it lays ONE figure on a run's full
rectangle and a panel pulled back from that rectangle gets boards hanging past
the building.

**A ring panel is not pulled back from anything — its two joists ARE its
shape.** The zigzag has been per PANEL since 2026-11-22, so once the planner
knows the joists' rake it lays the chain inside the real quadrilateral and
every board lands on a joist by construction. Nothing is clipped, so there is
nothing to clip wrong.

### What the generalisation cost, mechanism by mechanism

1. **`planRoofZigzag` takes two slopes.** `clearXFromSlopePerIn` and
   `clearXToSlopePerIn`, dx per inch of span, both defaulting to 0. A
   traverse's RUN is no longer the perpendicular width: running toward the far
   joist it is `(width + widthSlope x y) / (1 - qSlope x tan)`, running back
   it is `/ (1 + pSlope x tan)`. A board running WITH the splay reaches
   further than one running against it — which is why a raked bay has TWO
   traverse lengths where a rectangular one has exactly one.

2. **The bay is solved for its ANGLE, not its rise.** One angle per bay keeps
   a tapered bay to one bevel per end; only the lengths alternate. The walk's
   bay height rises strictly with the trial angle, so the closing angle is
   found by bisection. With both slopes 0 the walk reduces to
   `rise = bayHeight / n - 2 x halfReach`, the fixed point it used to solve
   directly — and a test recomputes that closed form from nothing and pins the
   two to 1e-9. Every deck roof number is unchanged.

3. ⚠⚠ **The inset was WRONG and it took four overlapping pairs to see it.**
   `(w/2)/cos(angle)` is the span-reach of an end face cut on a plane of
   CONSTANT X. A raked joist's face is tilted, so the end face tilts with it
   and reaches further: `(w/2) x sec(angle) / |s - slope x tan(angle)|`, where
   `s` is +1 toward the far joist and -1 back. **And the two ends of ONE board
   do not share it**, because they are cut on two different joists. The first
   run put two boards' corners inside each other at a node and drove two more
   into a girt at a bay boundary.

4. ⚠⚠ **A bay may turn the chain round, and on a tapered panel it is worth a
   great deal.** Inheriting the direction left Square Courtyard hip bays at
   **15.3deg** — the direction they inherited could not climb the bay at any
   angle the joists allow, because the board would be parallel to the joist it
   was reaching for. Letting each bay try both and keeping the better took the
   tile's worst band miss from **14.8deg to 5.9deg**, and the octagon's from
   9.2 to 3.6. On a rectangular panel the two directions ARE mirrors, so the
   continuous one wins the tie and nothing moves.

5. **Per-bay traverse counts.** A ring panel's clear width grows 19 1/4in to
   48in down the span, so the narrow bay wants more, steeper traverses and the
   wide bay fewer. Each bay solves its own; on a rectangular panel they all
   come out the same, which is why `traversesPerBay` still reads as a scalar
   there.

6. **The ends are cut on the joist's own LINE.** `roofBraceBoardCornersIn`
   takes a cut slope per end; `trimToClearJoists` intersects with each joist's
   line instead of clamping x to a constant. Both reduce exactly at slope 0.

7. **The girts move onto the figure.** Planned first, girts second — a girt
   off a bay boundary is a girt a diagonal runs into.

### Three things a fabricator is told rather than left to find

- ⚠ **TWO jig settings and a LONG POINT.** Both ends are cut flush on a joist
  and these joists are not parallel to each other, so the two cuts diverge and
  the board's two long edges are different lengths. A cut list printing the
  centreline would under-cut it. `roofBraceLongPointIn` is what it prints.
- ⚠ **Those cuts are STEEP: up to 76.6deg off square** on the Square
  Courtyard, where a deck roof panel's run 30-45deg. A diagonal near a hip
  runs nearly ALONG the joist it bears on, so each end comes off as a long
  feather rather than a short wedge, and each end needs its own jig block.
  Both bevels and both waste triangles are on every brace row.
- ⚠ **The band miss.** Angles run 24.1-46.7deg on the Square Courtyard and the
  worst bay is 5.9deg outside his 30-45. It cannot be chased here: a bay's
  angle is set by its height and the clear width across it, that width is not
  one number on a tapered panel, and the traverse count only moves in ODD
  steps. Narrower bays make the WIDE end worse, not better. His band is a
  preference — he took a 1.7deg miss on a 24in deck panel over doubling its
  girts (2026-11-22) — so this is reported and left to him.

### Still open on a ring roof

- ⚠ **No pitch control of its own** — everything at the catalog default 4/12.
  HIS NEXT ITEM, with a ceiling *"maybe 9/12"* to be set on shop buildability.
- ⚠ **The eave bird's mouth's fifth corner** — needs `trapezoidCornersIn` /
  `trapezoidFarCornersIn` widened from a 4-tuple to an n-gon.
- ⚠ **Whether a 5.9deg band miss is acceptable on a ring**, or a tapered panel
  should get a different figure altogether.

### Gates

282 files / **5,652 tests** (up 29 — 8 on the zigzag, 8 on the panel, 13 on
the takeoff). `tsc --noEmit` clean in all four packages. `ringRoofTakeoff.ts`
and its test lint at 0/0. `page.tsx` is 1.29MB: its four reporting rules are
byte-identical to HEAD at **15 / 11 / 4 / 3 = 33 and 33**, and the React
Compiler family is UNMEASURED on both sides, as it has been since the file
passed the analyser's size limit.


## Addendum 23 — the ring roof's PITCH DIAL (2026-12-02)

> *"bracing sounds great let's do that and pitch dial soon after. Pitch dial
> probably should be fairly limited to not go over... Maybe 9/12? Depends on
> what think think would be a good line to draw for shop build ability."*
> — Tommy, 2026-12-01

Last of the three things the courtyard-roof audit left open, and the first
half of his question was easy: a ring roof had **no pitch control of any
kind**, so every courtyard the app has ever drawn was at the catalog default
of 4/12 — a number nobody chose, deciding the panel length, the roof area,
the price and how far the inner ring stands above the outer one.

### The dial

One value, `ringRoofPitchIn12`, standing exactly where `DEFAULT_ROOF_PITCH_IN12`
used to inside `deckPanelTakeoffInput`. That is the whole wiring, and it is
deliberate: ONE substitution reaches the ring roof's panels, the cross-tilted
row that carries them, the 3D view, the price and every sheet, because they
all read that one input. A second path for any of them would be a building
whose picture and paperwork are at different pitches.

Measured on the Square Courtyard, 4/12 → 9/12:

| | 4/12 | 9/12 |
|---|---|---|
| panel length | 151.8in | **180.0in** |
| roof coverage | 1,440 sq ft | **1,680 sq ft** |
| inner ring top | 14.2ft | **19.2ft** |
| tilted row rise | 48in | **108in** |
| eave cap leg | 5¼ in | **11⅝ in** |
| brace end bevels | up to 76.6° | 31.2–37.7° on the mid panel |

### ⚠⚠ The answer to his question: the ceiling is a CURVE, not a number

His 9/12 is in. It is a **preference**, and it is not what binds on most
rings. A ring roof panel reaches from the inner wall to the outer wall —
Scheme B's rule, because a panel that stops short of either wall leaves its
joist hanging — so **a ring roof cannot be split at a ridge the way a wide
gable roof is**. The panel IS the ring's width over the cosine of the pitch,
against his own 18ft maximum:

| ring width | steepest pitch an 18ft panel reaches |
|---|---|
| 8ft | 24:12 |
| 10ft | 17:12 |
| 12ft | 13:12 |
| **14ft** | **9:12** |
| 16ft | 6:12 |
| 18ft | none — an 18ft ring needs an 18ft panel at a DEAD FLAT roof |

So **his 9/12 is exactly a 14ft ring's own ceiling**, generous on a 12ft one
(the courtyard default) and far too generous on anything wider. The dial
offers the LOWER of the two and says which one is binding.

### ⚠⚠ And nothing was checking the panel length at all

`MAX_PANEL_LENGTH_IN` is declared in `ringFacetPanels.ts` and was used only
by `roofPanelSpanLimit.ts`. `divideRingFacet` checked the panel's WIDTH from
the start — both ends of his *"tentitive maximum ... 4' x 18'"* — and never
its LENGTH. Measured before the fix: a 12ft ring at 14:12 drew forty 221.3in
panels, weighed them, priced them and printed their sheets without a word.
The courtyard width is typed freely, so an 18ft ring was already past the
limit at a flat roof. It refuses now, in words naming the only two levers.

### ⚠ The browser found the one that mattered, for the thirteenth time

A 16ft ring at 9/12 takes the roof from 40 panels to **ZERO**, and the Review
Log went on describing four facets as though they were built — the only
report was one paragraph in the roof editor, a page a reader of the Review
Log has no reason to be on. Every gate passed. It now gets its own entry
("This ring has NO ROOF at the pitch it is set to"), which also covers the
PRE-EXISTING taper refusal that was silent the same way.

⚠ **Reported, not clamped.** The app will not quietly pick a different roof
from the one that was set; a pitch nobody asked for is the fault the dial was
built to end.

### Also fixed in passing

`27panels` on the cross-tilt paragraph — the JSX leading-space trap again,
found by reading the rendered sheet.

### Still open on a ring roof

- ⚠ **Whether 9/12 is the line he wants** where the panel would allow more.
  A steeper ring means a taller tilted row on the inner wall, a deeper eave
  cap, and a longer panel to lift. In the Review Log, his call.
- ⚠ The eave bird's mouth's fifth corner — needs `trapezoidCornersIn` /
  `trapezoidFarCornersIn` widened from a 4-tuple to an n-gon.
- ⚠ Whether a 5.9° brace band miss is acceptable on a ring.
- ⚠ Ring roof joists do not land on the tilted row's studs (`task_956eee06`).

### Gates

282 files / **5,669 tests** (up 17). `tsc --noEmit` clean in all four
packages. The five non-`page.tsx` app files lint at **0**. `page.tsx` is
1.30MB: its four reporting rules are byte-identical to HEAD at
**4 / 11 / 3 / 15 = 33 and 33**, and the React Compiler family is UNMEASURED
on both sides, as it has been since the file passed the analyser's size
limit.


## Addendum 24 — the cap moved to 13, and a THIRD ceiling turned up (2026-12-02)

> *"You could move it the cap to 13 for those circumstances."* — Tommy,
> shown Addendum 23's curve

Done: `RING_ROOF_MAX_PITCH_IN12` is 13, which is what a 12ft ring reaches
before its panels pass 18ft. The point of 13 rather than 9 is that it hands
the decision to the PANEL — from 12ft up the ring's own width is lower than
the cap at every width, so the cap only binds on rings narrower than the
courtyard default, where it is the only thing between the dial and a 17:12 or
24:12 roof. `ROOF_PITCH_OPTIONS_IN12` stops at 12, so the ring builds its own
option list.

### ⚠⚠ And raising it immediately exposed a third ceiling, lower than both

**The tilted row's TOP PLATE runs out at 12:12, so the real line is 11.**

Found in the browser within the hour, by reading the panel count after
setting a 12ft ring to 13/12:

| | at 11/12 | at 13/12 |
|---|---|---|
| ring roof panels | 40 | **40** |
| tilted gable panels | 27 | **0** |

**All forty roof panels, and none of the wall they bear on.** The row's top
plate lies flat with the roof's slope ripped into its top face; the rip takes
`3.5in x pitch/12`, so at 12:12 it takes the whole 3.5in of a 4x4 and
`buildCrossTiltPanelMembers` refuses. The roof's own limit is the 18ft panel
and does not bite until 14:12, so nothing was going to catch this — and
`crossTiltPanelMembers.ts` has carried the sentence *"Past 12:12 this detail
needs a different plate, and which one is a decision nobody has made"* since
the 4x4 was added. Nobody was reading it.

| pitch | rip removes | plate | thin edge |
|---|---|---|---|
| 5:12 | 1.458in | 2x4 | 0.042in |
| 6:12 | 1.750in | 4x4 | 1.750in |
| **11:12** | 3.208in | 4x4 | **0.292in** |
| 12:12 | 3.500in | 4x4 | **0 — refuses** |

`maxCrossTiltRowPitchIn12` is the new helper, computed from the plate stock
rather than written as 11, and `ringRoofPitchLimit` now takes the lowest of
the three. The disabled options say WHICH ceiling stopped them — they read
"panel too long" on everything for one build, which is wrong on a 12ft ring.

### ⚠ The same hole is still open on a plain shed

`ROOF_PITCH_OPTIONS_IN12` runs to 12, and a shed's tall wall gets a
cross-tilted row at whatever pitch its roofline resolves. So a non-ring shed
at 12/12 should lose its whole row the same way. Filed as `task_82e27649`
rather than widened into this stride — narrowing the gable dial would change
existing projects drawn at 12.

### So the answer to his question, finally

Three ceilings, and the one that binds on every ring 12ft and under is **not
the one he or I was reasoning about**:

| | binds at | fixed by |
|---|---|---|
| his cap | 13:12 | a preference, 2026-12-02 |
| the ring's panel | 13:12 at 12ft, 9:12 at 14ft, 6:12 at 16ft | the 18ft shop maximum |
| **the row's top plate** | **11:12, every ring** | **a detail nobody has decided** |

**The next thing wanted from him on this dial is which plate carries a rip
past 11:12** — that, not the panel, is what a steeper ring is waiting on.

*— answered the same hour, in Addendum 25: nothing is waiting on it,
because he does not want a steeper ring.*

### Gates

282 files / **5,675 tests** (up 6 more). `tsc --noEmit` clean in all four
packages. `ringRoofTakeoff.test.ts` lints at 0.


## Addendum 25 — the cap is 11, and it is the LAST pitch the wall can be built at (2026-12-02)

> *"I don't think we need to build anything steeper than 11/12."* — Tommy,
> shown Addendum 24

Done: `RING_ROOF_MAX_PITCH_IN12` is **11**. The dial runs 2 to 11, and on a
ring 12ft or narrower nothing in the list is greyed out at all, because the
list now ends at the ceiling instead of past it.

### ⚠⚠ 11 is not a compromise between 9 and 13

It is exactly where the 4x4 top plate runs out. Three numbers in one day, and
the third one lands on the geometry:

| | his number | why it was wrong, or right |
|---|---|---|
| 9:12 | 2026-12-01, a guess | made before anything was measured |
| 13:12 | 2026-12-02, shown the panel curve | the pitch a 12ft ring's PANELS reach — and 2 past the wall under them |
| **11:12** | 2026-12-02, shown what 13 did | `maxCrossTiltRowPitchIn12()` returns **11** |

So the preference and the geometry now say the same thing, and the question
Addendum 24 ended on — which plate carries a rip past 11:12 — is **closed
by not needing an answer**. A 6x6 would have reached about 20:12; nobody
wants to go there.

### ⚠⚠ Which leaves the cap with NO margin, deliberately

Before today the cap sat 2 above its lowest geometric ceiling, so a reader
could move it a little and only meet a refusal. Now one more offers a pitch
at which the roof builds and the wall it bears on does not — the exact
state Addendum 24 was written about.

That is worth a gate rather than a comment, since a comment is what failed
last time (`crossTiltPanelMembers.ts` had carried its own refusal in prose
for a year). `ringRoofTakeoff.test.ts` now holds the invariant:

```
⚠⚠ HIS CAP MAY NOT EXCEED THE PLATE'S — the invariant that makes 11 safe to keep
```

It asserts `DIAL_CAP <= maxCrossTiltRowPitchIn12()`, and its failure message
is the decision rather than the number: *going steeper is a decision about
which plate carries a deeper rip, not an edit to the cap.* It also asserts
the cap is still doing work — an 8ft ring's own panel would allow 24:12 —
so nobody deletes it as redundant with the plate.

### What the dial reads now

| ring | dial ceiling | what says so |
|---|---|---|
| 8ft | 11:12 | the cap, and the plate at the same pitch |
| 12ft | 11:12 | the cap, and the plate at the same pitch |
| 14ft | 9:12 | the ring's own 18ft panel |
| 16ft | 6:12 | the ring's own 18ft panel |
| 18ft | none | too wide to roof at any pitch |

`capAndPlateAgree` on `ringRoofPitchLimit` is read rather than assumed, so
the prose keeps telling the truth if either number moves.

### ⚠ The gable dial, measured rather than assumed — see Addendum 26

`ROOF_PITCH_OPTIONS_IN12` runs to 12, and a shed's tall wall gets the same
cross-tilted row. Measured the same hour: it is a live defect, two clicks
from a starter template. Fixed in Addendum 26.


## Addendum 26 — the SAME plate was holding a second dial, and that one was shipped (2026-12-02)

His *"I don't think we need to build anything steeper than 11/12"* is about
what the shop builds, which reads app-wide. Addendum 25 filed the shed case
rather than assuming it behaved like the ring. **Measured, it was worse than
the ring's**, because the ring's 13 had existed for one hour and this had
shipped.

### What a shed at 12/12 does

The Tiny House, a shipped starter template. The **Shed** pitch picker offered
12/12. Picking it:

| | at 11/12 | at 12/12 |
|---|---|---|
| roof panels | 12 | **12** |
| tilted gable panels | 7 | **0** |

Same shape as the ring: the roof builds, the wall it bears on does not. The
cause is the same plate — `crossTiltWallIdsFor` gives a shed's tall wall
the identical cross-tilted row a ring's inner wall gets, so it has the
identical 4x4 top plate and the identical 11:12 ceiling.

⚠ **And the Review Log went on calling that row *"counted, weighed,
priced, fastened and given its own Shop Fabrication sheet"*.** The refusal
existed and was correct; the only place it appeared was one paragraph inside
the roof editor, a page a reader of the log has no reason to be on. That is
the same complaint that produced the ring's own refusal entry in Addendum 23.

### ⚠⚠ Capping the picker is only HALF the fix

`shedPitchOptionsIn12()` filters `ROOF_PITCH_OPTIONS_IN12` by
`maxCrossTiltRowPitchIn12()`, so the Shed picker now ends at 11/12 — read
from the plate stock, not written as 11.

**But the pitch is not only set by that picker.** A roofline point's height
is draggable, and the Roof tab's *Ridge rise above eave* is typeable; that
input's own title says *"advisory, nothing clamps this"*. Verified: typing a
16ft rise over a 16ft run gives 12.00/12 and loses the row exactly as the
dial did. So the other half is a Review Log entry,
`crossTiltRefusedReviewEntries`, which fires on `crossTiltTakeoff.refusal`,
names the resolved pitch to two decimals, says which of the two causes it is
(the slope, or the run), and tells the reader that the other cross-tilt
entries in the log describe a row this building does not have.

Report, never clamp — the same rule the ring dial follows.

### ⚠ The CENTERED PEAK picker keeps its 12, deliberately

`crossTiltWallIdsFor` returns an empty set unless the roof form is a shed or
the building is a ring, so a peaked roof has no such row and nothing for
12/12 to break. Narrowing that picker as well would have changed peaked
buildings for no reason — which was the whole reason Addendum 25 declined
to narrow `ROOF_PITCH_OPTIONS_IN12` wholesale.

| picker | ends at | why |
|---|---|---|
| Ring roof pitch | 11/12 | the row's plate (= his cap) |
| **Shed** | **11/12** | the row's plate |
| Centered Peak | 12/12 | a peaked roof has no row |

### Verified end to end

Tiny House, after: Shed picker offers 2–11 and Centered Peak still offers
2–12; at 11/12 the count reads `19 wall + 14 gable + 7 tilted gable + 13
floor + 12 roof` and the new log entry is absent; typed to 12.00/12 the row
is gone and the entry appears, naming the pitch and the plate; back at 11/12
both revert. Zero app console errors, zero server errors.

`task_82e27649` is done.


## Addendum 27 — three reports on the Tiny House: the gable window, the floor, and one grid (2026-12-02)

> *"Gable window panels on the tiny house shed roof east and west sides are
> still not spotted correctly in the 3D viewer."*
>
> *"At some point the floor started looking differently in the 3D framed view.
> I don't see any of the studs. The floors used to look really awesome and now
> they are not spawning correctly."*
>
> *"East and West sides of the tiny house are looking great as far as studs
> being vertically aligned, but they are not lined up on the North or South
> sides. I want the center line between joists/seam of panels of the floor to
> be vertically lined up with the studs/seam of wall panels to be lined up with
> the Gable end panels seam, And for those to be lined up with the [seam]
> between two joists/ roof panels. Floor panels 2 ft wide, wall and Gable end
> panels are 4 ft wide, roof panels are 2 ft wide. The middles of all of the
> wall panels unsupporting and unsupported, and that's what the little carrot
> diagonal 2x4 bracing is for."* — Tommy, 2026-12-02

### ✅ 1. The gable window cap was TORN IN HALF, and `position.zIn` is why — FIXED

A gable window's cap is an ordinary Gable End Panel built at z = 0 and raised
onto the rough opening's head. `Building3DView` raised it with
`{ ...m.position, zIn: m.position.zIn + roTopZIn }` — **which moves a plain
box and does nothing whatever to a member whose real geometry is a corner
ring.** A gable panel's corner studs and centre nailer carry their raked tops
in `trapezoidCornersIn`; its top plate carries its bevel in the same field.

Measured from the OBJ export, Tiny House **west gable, tile BC_1**, head
33.46in above the row's base:

| member | mechanism | before | after |
|---|---|---|---|
| jack studs | box | 122.25–155.71 | 122.25–155.71 |
| `bottom_plate_skin` | box | 155.71–156.46 | 155.71–156.46 |
| `stud_corner_1` | trapezoid | **123.00**–163.17 | **156.46**–196.63 |
| `stud_centre_1` | trapezoid | **124.50**–157.49 | **157.96**–190.95 |
| `top_plate_2x4_ext` | trapezoid | **152.72**–162.67 | **186.18**–196.13 |
| `girt_1_bar_left` | box | 183.18–184.68 | 183.18–184.68 |

So the girt hung **19in above the top plate it belongs under** and the studs
stood down inside the window opening. Afterwards the cap's top skin reaches
197.42in at its left edge, which is exactly its neighbour BC_0's 202.59in less
15.5in of run at 4:12 — **flush with the roofline and with both neighbours.**

**The fix is one function, `shiftMembersZIn`**, which moves `zIn`,
`trapezoidCornersIn`, `trapezoidFarCornersIn`, `sectionCornersIn` and
`sectionFarCornersIn` together, and leaves `planPolygonCornersIn` alone
because that ring is extruded upward FROM `zIn`.

⚠ **This is the SECOND time in this shape.** `openingAssemblyMembers`'
`shiftAndPrefix` carries the first in its own comment — a header's diagonal
braces left at their near-floor Z, *"bracing spawns awkwardly on the
ground"*. It fixed the trapezoid pair and nobody swept for the rest, because
the section mechanism did not exist yet. All four naive call sites use the
one function now, and `shiftAndPrefix` gained the section pair.

### ❓ 2. The floor — NOT REPRODUCED as a missing part, and here is exactly what was checked

Every number came out right, so this needs his eye on what is wrong rather
than another measurement:

- **13 floor panels planned**, in 3 groups (15.5in × 2, 24in × 10, 17in × 1),
  summing to 288.00in exactly.
- **49 members on a field panel** — 4 joist chords, both end lids (skin + 7
  2x4 faces each), 4 structural girts, 3 anti-twist girts, 4 blocking pairs.
  Nothing is missing from the data.
- **All 49 are drawn.** `PanelMembersGroup` renders every member it is given
  and the decks go through it like every other panel.
- **`strawFillBoxIn` returns a real box** for a floor panel, 24 × 190.5 ×
  15.5in, and with *Straw infill* ticked the deck fills in.

⚠ **What it LOOKS like, and this may be the whole report:** a floor panel
carries no sheathing on its wide faces — only lids at the two ends — so
with straw off you look straight through the deck to the ground. It reads as
an open lattice, not as a floor. That is what the model says a floor panel is;
whether it is what he wants to see is his call.

### ⚠⚠ 3. ONE GRID — measured, and the roof is not even close

Tiny House, 24 × 16ft shed. The 24ft walls are N and S; the floor and the
roof both run ACROSS them, so this is the only place the three systems meet,
which is exactly why E and W look right to him and N and S do not.

Stations along the N wall, in inches from the west corner (wall joints read
off the OBJ export, deck seams off `computeDeckPanelTakeoff`):

| | floor | N wall | roof |
|---|---|---|---|
| 15.5 | ✓ | ✓ | ✓ (run start) |
| 31 | | | ✓ |
| 39.5 | ✓ | *(mid of N2 — his little carrot)* | |
| 55 | | | ✓ |
| 63.5 | ✓ | ✓ | |
| 79 | | | ✓ |
| 87.5 | ✓ | *(mid of N3)* | |
| 103 | | | ✓ |
| 111.5 | ✓ | ✓ | |
| 127 | | | ✓ |
| 135.5 | ✓ | | |
| 151 | | | ✓ |
| 155.625 | | ✓ | |
| 159.5 | ✓ | | |
| 175 | | | ✓ |
| 183.5 | ✓ | | |
| 199 | | | ✓ |
| 199.75 | | ✓ | |
| 207.5 | ✓ | | |
| 223 | | | ✓ |
| 223.75 | | ✓ (safety gap) | |
| 224.5 | | ✓ | |
| 231.5 | ✓ | | |
| 240 | | | ✓ |
| 255.5 | ✓ | | |
| 257 | | | ✓ |
| 272.5 | ✓ | ✓ | ✓ |

**The roof shares exactly TWO stations with the floor, and both are corners.**

#### Cause A — the roof run is a whole wall thickness out of phase

`roofGableEndInsetIn` pulls the roof run in 15.5in at each gable end, and then
`planFloorRoofPanelRun` starts its OWN 15.5in edge panel from there. The floor
starts its 15.5in edge panel at 0. Everything after is 15.5in apart.

⚠ The arithmetic says the fix is free: the roof run is **257in**, and
257 = 24 × 10 + 17 **exactly**. Divide it on the building's own grid and
every roof seam lands on a floor seam, with no edge panels. The question that
needs his answer is whether a roof run should have edge panels at all — a
floor's 15.5in edges exist because the WALL stands on them, and a roof run is
already clear of the gable walls, so those two panels bear on nothing special.

#### Cause B — the 3/4in safety gap makes exact alignment ARITHMETICALLY impossible

A 24ft wall's middle is 257in. The gap takes 3/4in of it as extra width, so
the panels have **256.25in** to divide, which can never be a whole number of
24s. Every joint after the gap is off the grid by 3/4in, forever.

⚠ **If the gap came out of its neighbour's width instead of adding to it**,
the middle divides as 48 × 5 + 17, giving joints at

`15.5, 63.5, 111.5, 159.5, 207.5, 255.5, 272.5`

— **every single one a floor seam**, with the floor's in-between seams
(39.5, 87.5, 135.5, 183.5, 231.5) landing on the wall panels' exact middles,
which is where his little carrot's point already is. That is his rule holding
on the nose.

#### Cause C — the leftover is SPREAD, and the 48in ceiling is why

`buildMiddle` does not put the remainder in one closer; on this wall it made
two 32.125in panels. It cannot simply stop doing that — 48in is the shop
ceiling, so a run that is not a multiple has to break somewhere. With the gap
absorbed (Cause B) the remainder is a single 17in closer at the end, which
is both legal and on the grid.

#### Cause D — openings are not placed on the grid

The N wall's window sits at 199.75–223.75. Nothing asks an opening to start
on a 24in station, so even with A–C fixed a window can knock the run off.

### His answer to an open question, recorded

> *"The middles of all of the wall panels unsupporting and unsupported, and
> that's what the little carrot diagonal 2x4 bracing is for."*

That **closes the 2026-11-06 centre-nailer question** ([[super-carrot-has-no-centre-nailer]]):
a braced 4ft panel loses its centre nailer and the three options on the table
were an interior-only stud, moving the carrot legs, or accepting the plate in
bending. He has taken the third: the middle is not a bearing line, the little
carrot carries it, and no nailer goes back in. Confirmed against the OBJ —
panel N2's only verticals are its four corner studs, and
`little_carrot_exterior_left_top` starts at x = 39.5in, the panel's exact
middle and a floor seam.


## Addendum 28 — the roof is on the grid; the wall needs ONE ORIGIN, not just the gap (2026-12-03)

✅ **ROOF DONE** (`ed1f58d`). `runStartInsetIn` drops the edge panel a roof
run had nothing to sit under, and its field lands on the floor's own seams.
Tiny House 12 roof panels → 11, price identical at $45,269.16.

### ⚠⚠ The general result, which is better than the arithmetic I quoted him

I told him a 24ft wall divides `48 × 5 + 17` and every joint lands on a
floor seam, which is true of THAT wall. The general statement is stronger and
has no arithmetic in it at all:

> **A wall panel is exactly two deck panels. So if both runs start at the
> same point and put their leftover at the same end, EVERY wall joint is a
> deck seam — on any building length.**

`corner + 2f·k` is `corner + f·(2k)`. There is no condition to check. The
only two things that can break it are a different origin and a leftover at a
different end.

### ⚠ And that is exactly what breaks today — measured on BOTH long walls

The tiler grows full-width panels inward from BOTH corners and leaves the odd
stretch in the MIDDLE. The deck grows from the START and leaves its closer at
the END. Tiny House, building X:

| | stations |
|---|---|
| N wall | 15.5, 63.5, 111.5, *(middle: 155.625 / 199.75 / gap)*, 224.5, 272.5 |
| S wall | 15.5, 63.5, 111.5, *(middle: 143.625 / 175.75 / gap)*, 224.5, 272.5 |
| floor | 15.5, 39.5, 63.5, 87.5, 111.5, 135.5, 159.5, 183.5, 207.5, 231.5, 255.5, 272.5 |

⚠ **The two walls AGREE WITH EACH OTHER** at 15.5, 63.5, 111.5, 224.5 and
272.5 — they are the same length and both grow inward from both corners, so
they are already one grid with each other. **What neither shares with the
floor is 224.5**, because that joint is measured from the FAR corner and the
floor's is measured from the near one: `272.5 - 48k` and `15.5 + 24m` only
coincide when the run is a multiple of 24, and 257 is not.

So absorbing the safety gap is necessary and **not sufficient**. The leftover
has to move too.

### The decision this needs, and why it is his

Putting the leftover at one end of the building AXIS (not of each wall) makes
all four runs agree. It also changes what the shop builds: today a wall's two
end panels are both full 48s with the odd pair buried in the middle;
afterwards one end carries a full panel and the other a ~17in closer beside
the corner. That is a visible fabrication change, so it is his.

⚠ **`gapEnd: WallEnd` already exists on `tileWall`**, so "which end the
leftover goes to" can be a per-wall argument driven by the wall's direction
against the building axis — the slot list stays in wall-local order and
nothing downstream has to be reversed. That is the cheap route; reversing
slot order would reach numbering, openings and bracing.

### ⚠ His follow-up question, and half of it is already true

> *"It's kind of occurring to me though that safety gaps in the floor and the
> roof and the gable ends would be awesome as well."*

**Gable ends already have them** — measured in the OBJ, `gable_BC_5` and
`gable_DA_3` are both `safety_gap_sheet`, because a gable row is tiled by the
same tiler as the wall under it. Floors and roofs do not.

⚠ **And under his OWN chosen rule a deck gap would be free of the grid.**
Once a gap is paid for by its neighbour rather than added to the run, it
occupies no module at all — so adding one to a floor or roof run cannot
knock the seams off. That is the argument FOR doing it, and it only became
true when he picked absorption.


## Addendum 29 — the wall is on the grid, and what it cost (2026-12-03)

✅ **BUILT**, both halves of his 2026-12-02 answer.

### The two rules

1. **The safety gap is paid for by the panel beside it** — *"I love the
   number one recommended option here."* The gap and its neighbour together
   measure one whole module, so the gap occupies no module at all.
2. **The leftover stands as ONE closer at the end of the building AXIS** —
   *"Move it to the end of the axis."* It used to be merged into the last
   module and split in half in the MIDDLE of the run.

⚠ **`gridOriginEndFor` is what makes it hold on BOTH walls of a pair.** A
wall is tiled from its own start corner, and two opposite walls' start
corners are opposite ends of one building axis — so "the leftover at the
end of the run" put it at opposite ends of the building and only one of the
pair could agree with the deck. It rides on `wallGeometryFor` beside
`gapEnd`, which is the one place the app asks "everything needed to re-tile
this wall", so a seventh call site cannot answer it differently.

### Measured, Tiny House, both long walls in building X

| | before | after |
|---|---|---|
| wall joints that land on a floor seam | **4 of 8** | **7 of 8** |
| worst miss | 8.50in | **0.75in** |

The one miss left is the safety gap's own far edge. A gap is a spacer, not a
panel, so the deck below has no reason to have a seam there. Asserted as
exactly 3/4in rather than as a tolerance.

### ⚠⚠ WHAT IT COST, and he should see this

| Tiny House | before | after |
|---|---|---|
| wall panels | 19 | **17** |
| gable panels | 14 | **12** |
| floor / roof | 13 / 11 | 13 / 11 |
| coverage | 1,780 sq ft | 1,780 sq ft |
| price | $45,269.16 | **$45,274.81** |
| bearing capacity | ~294,799 lb | **~282,238 lb** (−4.3%) |
| shear capacity | ~66,951 lb | **~58,172 lb** (−13.1%) |

**Consolidating the leftover removes one panel JOINT per wall, and a joint
is a doubled stud.** Two 32⅛in panels become one 48in and one 16¼in, so
the wall loses a pair of studs and the bracing that went with them. That is
arithmetic, not a defect — but it is a real structural consequence of a
decision taken for alignment, and it is his to weigh.

⚠ The price moved **+$2.57**, all of it shop items: panel coverage is
identical, and a gable row's safety-gap sliver moved along the rake to a
taller station, so its plywood costs marginally more.

### Gates and what moved

283 files / **5,687 tests** (up 2), tsc clean in all four packages. **31
tests failed on the first run and every one was read rather than
re-baselined:**

- ⚠ **One was a real defect this change introduced** — a run whose whole
  budget is exactly the gap's width emitted a **0in slot**, a phantom part on
  a cut list. Found by `lockedWidthReforce`'s pinned sweep on a 112⅝in wall
  with a 61½in window against the corner; no digest could have named it.
- Two `panelTypeTransition` rows anchored a fixture at **array index 5** and
  broke because slot 5 stopped being a standard. Re-anchored by ROLE, and one
  assertion moved from the array index to the **standard-family ordinal**,
  which is the contract `reconcileBracedPlacement` actually offers.
- `lockedWidthReforce`'s pin-pair sweep went **71,237 → 49,912 cases, 0
  violations**: the last standard-family slot is now often the narrow closer,
  so `pinLast - offset` falls under the shop's floor and the guard skips it.
  The cases that went away are pins on panels that no longer exist.
- The 80ft wall's four safety gaps now space **280/280/280** where they were
  280/280/271¼ — the rule is unchanged, the joints it hangs on moved.
- The multiplex interior-vs-outline gap divergence narrowed from **31
  lengths to 3**.
- Three digests re-baselined, justified the way this file's own head note
  demands: every sweep that encodes a FABRICATION RULE rather than a
  fingerprint stayed green — the 1/8in grid invariant and "no
  tiler-generated panel the shop cannot build", over every eighth from 51in
  to 720in, for both `tileWall` and `retileWithOpenings`.

⚠ **One digest's CLAIM expired rather than moving.** The row titled *"at
39in, 40in and 48in standard widths NOTHING moved — byte-identical"* held a
value measured at BOTH the 24in and 15.5in floors, which is what proved the
2026-11-28 floor drop re-tiled nothing outside the band. A one-grid change
re-tiles at every standard width by design, so that row was retitled and its
old value recorded rather than quietly overwritten.

### Still not aligned, and it is openings

A window is placed by ordinal and takes its own width out of the run, so the
modules after it start from wherever its far edge lands. The N wall's window
sits at 199.75in. Nothing asks an opening to begin on a module station, and
nothing here changed that — it is the fourth cause from Addendum 27 and the
only one left.


## Addendum 30 — a girt under every rough opening the grid cannot reach (2026-12-03)

> *"i like what you are getting at with the panelstacking. lets set that up to
> use that info to be useful in keping everything lined up. we should be
> having rough openings be landing properly. i think an actual trick part here
> is while it is easy enough to make window ROs fit the parameters of the
> panel stacking, kind of difficult with a 40 inch door header... either
> absorbiton needs to happen or simply make sure theres a structural girt in
> the floor panel there or something."* — Tommy

### ✅ First, the good news the grid change already bought

**Every rough opening on the walls that HAVE deck seams already lands on
one.** Measured on the Tiny House after Addendum 29, in building X:

| wall | opening | edges |
|---|---|---|
| AB | window | 159.5, 207.5 |
| CD | window | 207.5, 159.5 |
| CD | door | 111.5, 63.5 |

Every one of those six is a floor seam. Not luck: the default header is 48in,
which is exactly two deck panels, and the modules now run true from the grid's
origin. **So on those walls his "absorbtion" is not needed at the default
widths** — a 40in header would still knock the run off, and that is the case
still open.

### ⚠⚠ The case that can NEVER be solved by landing on the grid

A deck has seams along ONE axis. Its panels are laid side by side across the
run and each spans the other way, so:

- a wall running **ACROSS** the panels crosses every one at its **END**, and a
  panel end already carries his B23 pair, one girt under each toe-up board.
  An opening there bears on a girt wherever it falls;
- a wall running **ALONG** a panel lies on one panel for its whole length,
  and that panel's girts are at its two far-away ends. **There is no seam
  anywhere along that wall to land on.**

On the Tiny House those are BC and DA, and **their four openings had nothing
under their eight jack studs at all.** Measured: every floor group came back
`extraStructuralGirtsAtIn: []`, where a ridge COLUMN has had girts under it
since 2026-10-23.

### What was built

`openingGirtStationsForDeck` in `deckPanelTakeoff.ts`, feeding the same
`extraStructuralGirtsAtIn` the ridge column uses. **His own rule, borrowed
from the other part**: 2026-10-23, of a column landing on a floor box,
*"more structural girts, one under each side of the panel resting above
it."* A header's two jack stud packs are the two sides, so
`columnBearingGirtPositionsIn` is reused rather than a second rule written
about the same geometry.

Measured on the Tiny House — the two 15.5in edge panels, in their own span Z:

| panel | girts placed |
|---|---|
| under DA | 15.5, 63.5, 112.25, 160.25 |
| under BC | 63.5, 111.5, 128.5, 176.5 |

...against BC's window at 63.5–111.5 and door at 128.5–176.5. Exact.

⚠ **One of the eight was DROPPED and that is the builder being right.** BC's
door's far jack stud sits at 176.5in, which is exactly where
`structural-girt-end_inner` already is — and `buildFloorRoofPanelMembers`
drops a station that lands on a girt already there (*"two girts in one place
is one girt"*, 2026-11-29). Seven girts built for eight jack studs. The
Review Log says so, because a reader counting parts would otherwise read it
as one missing.

### Where it is derived, and why that matters

⚠ **Inside `computeDeckPanelTakeoff`, from `wallSlotsByWallId`** — not by
the callers. `page.tsx` and `Building3DView` each pass the slots and read one
takeoff, which is the whole reason that module exists: two consumers working
out their own girt stations is precisely the shape of the bug it was created
to end (a sheet and a drawing describing different panels).

⚠ **Opt-in.** Without the slots nothing is placed, so every existing caller
and every existing test is byte-identical — which is why 283 files passed
unchanged before the new tests were written.

### ⚠ The trap in the span coordinate

`placeDeckSegment` is told `spanRunsBackwards = axis === "x"`, so a deck whose
span runs along X is measured from the FAR end. Getting that backwards puts
every girt at `span - z`, which on a symmetric building looks almost right
and is wrong at every opening.

### Measured end to end

Tiny House: panel counts and price **unchanged** (71 panels, 13 floor,
$45,274.81 on 1,780 sq ft) — a girt is a member inside a panel, not a panel.
Weight +58.9 lb, which is the seven girts' wood. Review Log reads *"8
rough-opening jack studs have a structural girt in the floor panel
beneath... on walls BC, DA"*. Zero app console errors.

Gates: 283 files / **5,691 tests** (up 4), tsc clean in all four packages.

### ⚠ Still open: ABSORPTION

His first option is not built. A 40in door header still shifts everything
after it by 16in on a wall that HAS seams. The girt is the fallback and it is
unconditional; making the opening itself land on the module is the
optimisation, and it is the last of the four causes in Addendum 27.


## Addendum 31 — absorption: a stud at the deck seam, and the two things that found (2026-12-03)

> *"Is there a way to make absorption happen to get everything back on track
> to the pattern, while placing vertical studs or cripples or something like
> that? Connect the seam? Depending on placement maybe diagonal? Ive looked
> at a lot of European projects and it's so clever how you can just embed
> pieces of wood into panels via panel surgery to do a lot of work
> structurally."* — Tommy

This is the other half of Addendum 30, and he specified HOW: embedded wood,
not a re-tile.

### ✅ The rule was already written here. It was half built.

`MAX_STUD_SPACING_IN`'s own doc comment:

> *"Equal to the floor/roof panel module on purpose ... a stud under every
> one of those seams is what makes the load path run straight down instead of
> through a top plate in bending."*

`buildCentreNailerStuds` puts that stud at the panel's **midpoint**, which is
the seam only while the panel's edges sit on the grid. Nothing ever compared
the two.

### What was built

`planSeamStuds` (`packages/panel-catalog/src/seamStudMembers.ts`), applied to
the **finished** member list through `withSeamStuds` rather than threaded
through the three builders — because a patterned panel has no centre nailer
at all, so a builder parameter would have reached the plain panels and missed
every braced one. **No panel changed width, no panel count changed, no new
part was invented.** A flat 2x4, 1 1/2in into the panel, 3 1/2in face out:
the same board a centre nailer is, at a station the centre nailer cannot
reach.

| outcome | meaning |
|---|---|
| `met` | a vertical already stands there; nothing added |
| `pair` | both wythes clear — a board on each, which is what a centre nailer is |
| `single` | one wythe clear — **one** full-height board, and nothing on the blocked wythe |
| `cripples` | neither wythe clear — the better one filled in pieces |
| `refused` | no clear stretch on either wythe reaches 7in |

⚠ **A DIAGONAL IS NOT COUNTED AS MEETING A SEAM**, deliberately: it crosses
every station at some height, so counting it would make the whole feature a
no-op on a braced wall, and it carries that seam's load to a corner rather
than straight down.

⚠ **One full stud beats a pile of cripples.** The first version filled every
clear stretch on both faces and produced **five pieces at one seam on a Super
Carrot** — 12in, 18in, 12in, 18in, 12in up the exterior face — beside a
clean full-height board on the interior. Five parts for a job one part was
already doing.

⚠ **A bounding box is the wrong blocking test for a diagonal.** A carrot
leg's aabb spans most of the panel in both x and z, so it would have refused
every patterned panel. `memberPrism` returns a brace as `axis: "y"` with its
polygon in (x, z), so clipping that polygon to the seam's x-slab gives the
exact blocked z range.

### ⚠⚠ FINDING 1: it is not really about the 40in door

He asked about an off-module opening. That case is real and is covered. **It
is the smaller half.** `applyDrawTimeBracing` gives nearly every standard
wall panel a carrot, and a patterned panel has no centre nailer — his own
2026-11-02 call, *"Nailers can be replaced by diagonals. That's not a
problem."* So on a panel sitting **squarely on the grid**, the deck seam at
its midpoint has had a diagonal across it and no stud on it, on every
building this app has drawn since draw-time bracing shipped.

Measured on the Tiny House, whose every opening IS a module width:

| | |
|---|---|
| panels crossing a deck seam | **8**, on walls AB and CD |
| already met | **0** |
| `single` (one board, clear wythe) | **8** |
| `pair` / `cripples` / `refused` | 0 / 0 / 0 |
| wood added | **+84.2 lb** (wall-panel wood 679.04 → 717.24 kg) |

Panel counts, coverage and price unmoved — a stud is a member inside a
panel. **The 2026-11-02 decision is not reversed: the diagonal stays and the
stud goes beside it**, on the wythe the diagonal leaves clear.

### ⚠⚠ FINDING 2: the roof's seams were never on the floor's grid

Building the station list is what made the two decks comparable for the first
time, and printing it on the Tiny House showed **24 stations where 14 were
expected** — two interleaved families 17in apart:

| | stations in building X |
|---|---|
| floor | 0, 15.5, 39.5, 63.5 … 255.5, 272.5, 288 |
| roof, as built | 15.5, **32.5, 56.5, 80.5** … 272.5 |

`gridOriginEndFor` states the rule in two clauses — same start, same
leftover end. `runStartInsetIn` (Addendum of 2026-12-02) answered the first
for the roof and its own comment claims the field *"lands on the floor's own
seams by construction rather than by luck"*. **A roof plane's run DIRECTION
comes from that plane's winding**, so the floor laid the 24in module up from
x=0 while the roof laid it down from the far gable wall. Both obeyed the
inset; their leftovers landed at opposite ends.

`leftoverAtRunStart` on `planFloorRoofPanelRun` reverses the width list when
the run opposes the grid — same origin, same direction, same total, same
widths. 24 stations → **14**, every roof seam on a floor seam. Coverage,
price and weight do not move; what moves is which panel is the odd one (R1 is
now the 17in remainder), the plywood sheet layout along the run, and the
roof's install numbering.

⚠ **And the test that was supposed to catch it passed on the broken code.**
*"every ROOF seam lands on a FLOOR seam, **in building space**"* walked each
run's planned widths forward from the inset — which is the RUN's coordinate.
It now reads `world.anchorX` and the rotation, and a second test asserts both
decks put their odd panel in the same half of the building.

### ⚠ A third thing, filed rather than fixed

`includeNailer: true` puts the optional vertical nailer at exactly the
position `buildCentreNailerStuds` gives `stud_centre_1_exterior`. Every
standard width returns `["stud_centre_1_exterior x nailer"]`; every width
returns `[]` with the toggle off, which is the default. No test swept that
toggle. It is one switch from a part buried inside another, and what should
happen — replace the stud, slide the nailer, or retire the toggle — is
Tommy's call.

### Where it is wired

Every seam a wall panel's members are built at: the weight sum, `allInstances`,
the Shop Fabrication sheets (the stations are in `groupKeyFor`, so two 48in
panels with different seams cannot share one sheet), the 3D view, the printed
summary image, and the Panel Editor. **NOT** `FootprintCanvas`'s hover map or
`shearMembers` — both build members only to ask for a capacity, and neither
bearing nor shear reads a stud; both say so in a comment.

⚠ **Ground story only**, which is where the stations are derived; and Square
Bale panelization has its own builder and is not wired for seams.

### Measured end to end

Tiny House: 17 wall + 12 gable + 7 tilted gable + 13 floor + 11 roof + 4
window header/sill pairs + 3 door headers, 6 safety gaps. $45,269.20. Bearing
~282,238 lb and shear ~58,172 lb, both unmoved (a seam stud is role `stud`
and neither capacity counts one). Review Log reads *"8 deck seams inside a
wall panel have a stud on them"*. Zero console errors.

Gates: 285 files / **5,710 tests** (up 2 files and 19 tests), tsc clean in all
four packages.

### ⚠ Still open

The deck **safety gaps** in floor and roof runs (he answered *"Yes, floor and
roof both"*; not built). The second story is out of scope for seam studs —
its walls stand on the deck of the story below, whose seams nothing surveys.
Whether a gable tile wants a seam stud is not answered.

---

## Addendum 32 — the deck safety gaps, both strides (2026-12-03/04)

Addendum 31's own *"Still open"* list opened with the deck **safety gaps** in
floor and roof runs. They are built, in two strides.

### Stride 1 — the gap is a width in the run, never a panel in the row

> *"Yes, floor and roof both."* — Tommy

Every floor and roof run reserves its erection gaps the way a wall run does:
0.75in wide, the first beside the end panel at the end his
least-accessible-corner rule picks, then one more at the joint nearest 24ft
from it. **Every figure is the WALL's, mirrored**, so a deck gap and a wall gap
on the same building cannot measure differently.

⚠ **Each gap is paid for by the panel beside it** — his 2026-12-02 choice — so
the run's total never moves and no deck seam after a gap leaves the module.
That is the only reason a deck can have gaps at all: added rather than
absorbed, one gap knocks every seam after it off the one vertical grid of
Addendum 28.

### Stride 2 — the strip is a part, and it carries NO engineering value

> *"When assembled the safety gap should have studs from other panels on either
> side of it. The safety gap is not necessarily for engineering because during
> install it may change to 1/2" or even 1/4" or no plywood depending on how
> tight the installers can be. No engineering values for safety gaps and with a
> note that says why please."* — Tommy, 2026-12-04

- **A deck panel's local frame IS a wall panel's**, so his *"the dimensions are
  a little different"* was literally only different arguments.
  `buildDeckSafetyGapMembers` exists as its own function for ONE reason: it has
  no defaultable thickness, and that default was yesterday's 3D defect.
- **Coverage restoration**: a gap claims the same trapezoid its neighbour does,
  so the floor and roof areas return to their pre-gap figures. Exact on 8 Home
  tiles; **+0.0638 sq ft on the Octagon Courtyard**, where both boundaries at
  the gap's station are diagonal. Run to ground by hand, then bounded.
- **A courtyard splits a gap into two strips.** Forcing one envelope survived
  every first-draft assertion — two identical 40ft sheets across a 16ft hole
  with every count and name still right. **Assert the envelope and the
  placement, not the sheet count.**
- `SAFETY_GAP_NO_ENGINEERING_NOTE` lives in its own **import-free module**,
  because `data.ts` reads it at module scope and
  `safetyGapMembers → panelMemberHelpers → data.ts` would close the cycle.
- The wall gap's catalog entry is now the catalog's **only `confirmed`
  structural entry**, and what is confirmed is the ABSENCE of a figure. It was
  `pending-BI-confirmation`, i.e. promising a capacity that is never coming.

⚠⚠ **Four defects, every one found by reading the packet in a browser after
tsc, 5,771 tests and the lint gate passed:**

1. **The sheets rendered and nothing could reach them** — a `StickyNote`
   returns `null` unless its page claims it, and a page claims only the
   sections in `relevantDetailPages`. Item 6 of that list already records the
   same failure for the cross-tilt row.
2. **Priced and weighed but absent from `fabricatedExtraMembers`**, which feeds
   the plywood SHEET COUNT — charged for, uncovered. 30 sheets against 29.
3. **Every gap sheet in the app printed as "Side Ply"**, the wall gap's too.
4. **The no-engineering note printed three times on one sheet.**

---

## Addendum 33 — every roof panel's screws, which no total and no sheet had (2026-12-04)

Addendum 17's own last open box:

> *"The project FASTENERS table is short by every roof panel's screws ... the
> table is not [fixed], because fixing it moves a printed total on every roofed
> building and that should not arrive by surprise."*

It is fixed, and the measurement says the gap was **wider than that box
claimed**. It said the screws were *"in each panel's weight and on its Shop
Fabrication sheet"*. They were in the weight and **nowhere else** — no sheet
printed a count, deck roof or ring roof. His schedule of 2026-11-20 —
*"grk's 18in on all the seams as well as a truss screw at each seam, so
basically 4 per panel"* — reached exactly one reader for two weeks:
`computePanelWeightBreakdown`'s `fastenerWeightKg`. A roof panel's screws
existed as a number of POUNDS and as nothing a buyer or a fitter could read.

### What was built

| | |
|---|---|
| `deckRoofFastenersByGroupKey` | ONE call site for the deck roof's schedule, keyed by group, read by the panel's weight, its sheet and the project table |
| the totals memo | two more loops, one copy per installed panel, for the deck roof and the ring roof |
| both roof sheets | the per-panel count, the per-drawing multiple, and the truss screw's missing weight said out loud |
| the deck sheet's two stale sentences | now conditioned on the panel's kind |
| the not-modeled line | names *Floor panel* and *Deck safety gap strip* rather than omitting them |

⚠ **A map rather than a field on the fabrication group, and the reason is
DECLARATION ORDER.** `fastenerItemTotals` is read by `referencePointsSheet`, a
render-time const that sits ABOVE `floorRoofPanelFabricationGroups` — so the
totals memo cannot reach the fabrication groups without moving two unrelated
blocks. Both read the map instead. The alternative, calling
`computeRoofPanelSeamFastenerWeight` twice with the same arguments, is exactly
the drift this repo keeps finding.

⚠ **TWO call sites is the right number, not one**, and the first draft of the
test asserted one and failed. A RING roof panel is a different part asked a
different question — `meanWidthIn` and `lengthIn`, because neither end's width
is that panel's width. What must never appear is a third.

### ⚠⚠ The sheet and the table contradicted each other, inches apart

One sheet serves floor AND roof panels, and its closing paragraph said *"no
fastener schedule exists for these panels, so the weight checker shows
fasteners as not modeled rather than zero"* — while the Weight checker a few
inches above it printed a real fastener weight on every roof panel. The shear
note gave the same stale reason: *"no nailing schedule has been given"*. On a
roof panel one has been; what is missing is the engineering that turns a screw
pattern into a pounds-per-foot figure, which is a different gap and wants
saying differently. `apps/web/AGENTS.md` records the family — **when a comment
and an assertion disagree, the COMMENT is the spec** — and here, for once, the
assertion was the right one.

### Measured

| | Tiny House | Square Courtyard |
|---|---|---|
| roof panels | 11 (deck) | 40 (ring, 10 drawings) |
| 4in GRK, project table | **264** | **800** |
| truss screws, project table | **44** | **160** |
| the sheets' own counts | 24 + 24 + 216 = 264 | 10 × 20 × 4 = 800 |

Each table figure is the sum of the sheets' own, to the screw, and the truss
count is 4 × the panel count on both — which is the cheapest check there is on
whether the loop saw every group and every copy of it.

⚠ **Still not listed in the not-modeled line:** the beams, the spanning headers
and the plywood columns, which have no schedule either. They are assembled into
`fabricatedExtraMembers` well below that memo, so naming them means moving
unrelated blocks. Filed rather than smoothed over.

---

## Addendum 34 — the truss screw has a name now (2026-12-04)

Asked, on the strength of Addendum 33's closing finding, what the truss screw
is. His answer:

> *"truss screws are the 6" orange like t45 simpson orange ones."*

So the part is identified by **length (6in)**, **maker (Simpson Strong-Tie)**,
**colour (orange)** and **drive (a T45-style star bit)**. The count was never
in doubt — it has been four per panel since his 2026-11-20 schedule, and since
`0a22c01` it prints on both roof sheets and in the project Fasteners table.
What his sentence closes is the half that was never a modelling question:
`TRUSS_SCREW_WEIGHT_LB = 0` sits behind a comment reading *"the truss screw's
type, diameter and length have not been specified, so there is no cylinder to
weigh"*, and that is now out of date.

**Still open, and it is a weight rather than a spec.** Find the published
per-piece or per-box weight for the screw he means, put it in
`TRUSS_SCREW_WEIGHT_LB`, then delete the `WEIGHT NOT MODELLED` clause from the
line-item label and the *"LOW by four screws"* sentence from the deck roof
sheet, the ring roof sheet and this queue's Addendum 33. It is a real-world
value, so it ships `pending-BI-confirmation` until he confirms the exact
product.

⚠ **Do not guess the catalogue number.** The likely candidate is Simpson's
Strong-Drive **SDWC TRUSS** screw, which is made in 6in — but that is an
inference from *"truss screw"* + *"6in"* + Simpson, **not** something he said,
and the SDWS Timber and SDWH Timber-Hex lines also reach 6in. Confirm against a
datasheet or a photo of what is on his shelf. A plausible SKU whose product
photo happens to look orange is exactly the kind of value this repo's flags
check exists to catch.

⚠ **The GRK half needs nothing.** It is 0.05576 lb a screw, and 264 × that is
14.72 lb against the 14.7 printed on the Tiny House. Only the Simpson is zero,
and only on the roof.

---

## Addendum 35 — the truss screw is weighed (2026-12-04)

Addendum 34 identified the screw from his words and left the weight open. It is
closed now, and the identification firmed up on four independent attributes.

**The product.** Simpson Strong-Tie's **Strong-Drive SDWC TRUSS screw in 6in**,
`SDWC15600`. It is the only 6in screw Simpson sells that is both *called* a
truss screw and finished **orange** — and the orange topcoat exists precisely so
an inspector can see it went in, which is why Simpson's own literature leads
with the colour. Name, length, colour and maker all match his sentence.

⚠ **One attribute does NOT match, and it is recorded rather than smoothed
over.** He said *"like t45"*; Simpson lists the SDWC as a **T30** 6-lobe. Read as
a description of a big star bit rather than a part number, that is consistent —
but the fork worth knowing is the **SDWS TIMBER** screw, which *is* made in 6in
with a T40 drive and is **0.220in** against the SDWC's 0.152in. That one weighs
about half again as much. So if his shelf turns out to hold SDWS, the figure
below is **low, not high**. The row stays `pending-BI-confirmation` and the
line-item label a buyer reads says so.

**The weight: 19.7 / 500 = 0.0394 lb a screw.** Simpson publishes no per-screw
weight, so this is the published weight of the largest pack over its count — the
500-count box (`SDWC15600B-KT`) at 19.7 lb. That **includes the container**, so
it errs HIGH, which is the conservative direction for a weight.

| route | lb per screw | why it is not the headline |
|---|---|---|
| 500-count box, 19.7 lb | **0.0394** | taken; least packaging per screw |
| 50-count kit, 2.1 lb | 0.0420 | more packaging per screw, plus a driver bit |
| difference of the two packs | 0.0391 | cancels a fixed packaging weight; agrees |
| cylinder on the 0.152in shank | 0.0309 | a FLOOR, not an estimate — see below |

⚠ **The cylinder model does not reproduce it, and that is explained rather than
averaged away.** This file's convention — `cylinderWeightLb` over the published
shank — comes in 20% under. The reason is real: 0.152in is the SDWC's **shank**
and its threads stand **proud** of it, where every GRK figure in that module
*reduces* a nominal thread diameter to an "effective solid" one. A measured pack
weight is better evidence; the cylinder is the floor. **Both bounds are
asserted** in `fastenerWeight.test.ts` rather than left in prose, so a value
outside 0.031–0.042 means the pack weight or the identification is wrong.

### Five places said the screw was unknown, and all five were stale

The weight was the easy half. The identification falsified live prose in five
modules, which is the *"when a comment and an assertion disagree"* family again
— here the comments were right when written and the world moved.

| file | what it claimed |
|---|---|
| `fastenerWeight.ts` | "no cylinder to weigh"; label `WEIGHT NOT MODELLED` |
| `page.tsx` x2 | both roof sheets: "LOW by four screws" |
| `referencePoints.ts` | "WHAT IS MISSING IS THE SCREW: no type, diameter or length" |
| `scheduleCapacity.ts` | "`withdrawalPerInchLb`, which still has no diameter to multiply" |
| `data.ts` | the row's own **displayed** name: "type and length not yet specified" |

⚠ **`scheduleCapacity.ts` is the one worth noting.** Its refusal is still
correct and for the right reason — that joint is loaded in **withdrawal**, not
shear, and a test exists called *"refuses the ridge truss screw on the AXIS, not
merely on the missing spec"*. But the sentence an engineer reads blamed the
missing diameter, which now exists. **The refusal survives; its stated reason
did not.** It now says what actually blocks a number: nobody has decided to
compute a withdrawal, and the app models no uplift DEMAND for it to sit beside.

⚠ **A test assertion had gone stale too, one level up.**
`fastenerScheduleStatus.test.ts` pinned the table note's phrase *"the COUNT does
not"* — the claim that a roof panel's screws were scheduled but never counted.
That stopped being true at `0a22c01` and nothing caught it, because the test and
the note agreed with each other while both disagreed with the app. It is
re-pinned on the live claim, and the stale phrase is now asserted **absent**: a
test that only checks for new text lets the old claim sit beside it.

**Still open:** a withdrawal capacity for this joint (needs his go-ahead and an
uplift demand to compare against), and the adhesive on the ridge cap, which is
counted in no material total or price and so still reads as free.

---

## Addendum 36 — the lint gate is fixed, and splitting `page.tsx` is no longer the only route (2026-12-04)

The 16GB stick went in today, and the first thing it bought was the retirement
of a theory. `apps/web/AGENTS.md` carried **eight** entries on the React
Compiler silently bailing out of `page.tsx`, every one of them reasoning about
memory: free RAM, heap caps from 6144 to 24576, and finally the file's own size.
All of it was measured honestly and all of it was looking at the wrong resource.

**It is the stack.** `--max-old-space-size` sets the heap; the React Compiler
recurses over the component's control-flow graph, which spends **stack**, and
V8 caps that near **1MB no matter how much memory the machine has**. Overflow
throws `RangeError`, the ESLint plugin catches it per function and carries on,
and you get a complete well-formed JSON with a quarter of the gate missing.

| `--stack-size` on `5eba848`'s `page.tsx` | result |
|---|---|
| default (~1MB) | 43 problems, `preserve-manual-memoization` **0** |
| 2000 / 8000 / 30000 | **130 problems, pmm 83** |

Those are exactly the numbers AGENTS.md recorded for that file on 2026-11-29 —
and that same file bailed at the default stack an hour earlier on a machine with
18.46GB free. **`npm run lint` now passes `--stack-size=8000`**, so the gate
works by default.

⚠ **Two consequences for this queue.** First, the four CORRECTNESS rules
(`refs`, `purity`, `immutability`, `preserve-manual-memoization`) have measured
**nothing** since 2026-11-29, so every "zero delta" recorded in that window
covered four rules rather than eight — worth knowing when reading those commit
messages, though none of them could reach a component body. Second, **splitting
`page.tsx` is no longer load-bearing for the gate.** It is still queued and
still worth doing — a 6-minute single-file lint is its own cost — but the
January scope listed it as the fix for the compiler family, and that is no
longer true.

⚠ **THE OUTAGE HAD A PRICE, and it is 8 findings.** With the flag, today's
`page.tsx` reports `preserve-manual-memoization` **91** against the **83**
recorded when the gate last worked on 2026-11-29 — and the gate run for this
very change was a true eight-rule zero delta, 128 problems on both sides, at
1,369,240 bytes (100KB past the "wall"). So **eight findings accumulated over
that week with nothing measuring them.** Re-baselining to 91 in silence would
bury whatever is in there; it belongs on this queue as its own look.

⚠ **The transferable lesson is not about node flags.** The bailout was diagnosed
by asking whether the rule family worked AT ALL before theorising about this
file: a 20-line synthetic component with a ref read during render made
`react-hooks/refs` fire in seconds, which proved the compiler was running and
turned the question from *"why does this file fail"* into *"what resource does
this file exhaust that a trivial one does not"*. **Before investigating why a
tool fails on your input, prove it succeeds on a trivial input.** A week of
measurement went into the wrong question.
