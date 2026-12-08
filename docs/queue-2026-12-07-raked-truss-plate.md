# The raked truss plate over the gable row

**His decision, 2026-12-07:**

> *"a 2x4 above the outer wythe and a 2x4 above the interior wythe both laying
> flat with a 3/4-in piece of plywood on top. No beveling or ripping the 2x4s
> or plywood, they just simply are slanted lined up flush where they meet the
> panel and then run wild wherever they go. At the top of the 3/4 in member of
> the truss plate may lie the roof panels ... that truss plate I think is
> really handy structurally"*

> *"it sits on top of the dual bevel. The gable panels are just as they are in
> the screenshot I just sent you and then the truss plate goes right on that
> and then the roof is on top of that. I don't really care if the roof gets
> taller or the gable panels get shorter, whatever makes the most sense
> structurally."*

> *"Especially on tilted panel tops that in a 2 and 1/4 in is not necessarily
> plumb with the Earth height, but rather perpendicular off of the slant of
> the panel, correct? I would imagine there's a lot of complicated math and
> that would change the shape maybe of the roof panels."*

---

## His perpendicular point is right, and the app already has the function

`roofTopAboveRooflineIn(depthIn, pitchIn12) = depthIn * hypot(12, pitch) / 12`
— `floorRoofPanelMembers.ts:2587`. That IS `d / cos(theta)`, and its doc
records that getting it wrong cost three passes in 2026-10-30/31, each of
which looked plausible and broke no test. `gableMeetsRoof.test.ts` pins the
three conversions side by side so nobody re-derives the wrong one:

```
0.375        forgetting the rake entirely
0.375 * cos  measuring the board's own CORNER
0.375 / cos  measuring the PLANE its face lies in   <- this one
```

So a 2 1/4in plate measured perpendicular to the slope stands this far plumb:

| pitch | plumb height of a 2 1/4in plate | over 2 1/4in |
|---|---|---|
| 2:12 | 2.281in | +0.031 |
| 4:12 | **2.372in** | +0.122 |
| 6:12 | 2.516in | +0.266 |
| 8:12 | 2.704in | +0.454 |
| 12:12 | 3.182in | +0.932 |

## It does NOT change the shape of the roof panels

A plate of uniform perpendicular thickness translates the roof plane parallel
to itself, which is the same thing as lifting it plumb by `2.25 / cos`. Pitch,
every bevel angle, every plumb cut and the eave bird's mouth are all
invariant under that, and the plan cut comes from the footprint
(`deckSpanRangeFtAt`), not from the height. **One number moves; no panel
changes shape.** That is why the app can afford to express the whole
relationship as a single function.

---

## ⚠ THE FIND: his truss plate is already built, and it is the gable's own top plate

`buildGablePanelMembers` emits, at the top of every gable tile:

| member | what it is |
|---|---|
| `top_plate_2x4_ext` | flat 2x4 on the exterior wythe |
| `top_plate_2x4_int` | flat 2x4 on the interior wythe |
| `top_plate_skin` | 3/4in plywood on top |

That is his proposal member for member, and it is already dual-bevelled from
`gableCrossRiseInByWallId`. **Two differences, and the second is the whole
job:**

1. **It is RIPPED, which he said he does not want.** Its own shop note reads
   *"rip parallel to the top skin, at N deg ... Ends are plumb-cut
   (vertical), flush to each corner stud's face — not square to the rip"*.
   His spec is the simpler part: no rip, no bevel, lie flat on the slope and
   run wild.
2. **It is flush with the roof's TOP surface, not its underside.** The gable
   tile is lifted by `gableTileRoofTopLiftIn` — 16 3/8in at 4:12 on a 15 1/2in
   panel — so its top skin finishes level with the roof's top plywood. That
   was his own 2026-10-31 call (*"gable end panels top plate edge to be flush
   with the top of the roof panels"*) and
   `gableMeetsRoofOnOctagon.test.ts` asserts it end to end.

## ❌ STRIDE 0's HEADLINE FINDING WAS WRONG — corrected 2026-12-07 by measurement

Stride 0 reported *"`gableTileRoofTopLiftIn` IS THE THIRD READER OF
`gableEndsFullHeight`, and it is still unqualified"*, with a table of 67 of
102 gable members standing inside the roof panel's own thickness on the 16ft
Octagon. **That is not what the app does.** The claim came from reading the
function in isolation:

```ts
if (!gableEndsFullHeight) return 0;     // gableProfilePoints.ts
```

— but its **one production caller** is `Building3DView`, and `page.tsx`
passes `gableRowsCloseOverRoof` (= `gableEndsFullHeight && !isMiteredShape`)
into that prop. The parameter's NAME is what misleads; the value is already
qualified. It was fixed on **2026-11-15** and
`gableTemplateSweep.test.ts` has asserted it ever since: *"a mitered row
BEARS the roof — no roof-top lift, so the roof rests on it"*.

Re-measured, through the call the app actually makes:

| template | mitred | applied lift |
|---|---|---|
| Tiny House, Tank, Multiplex x2, Cindy | no | **16.338in** |
| Octagon 16ft, Octagon 32ft | yes | **0.000in** |

and on the 16ft Octagon, **0 of 21 tiles** are built above their own roofline.

⚠ **The lesson is this repo's own, in a new place: a parameter whose NAME
no longer matches what callers pass is a finding waiting to be misread.** The
prop is renamed `gableRowTopMode` in stride 2 so the next reader cannot make
the same mistake.

## ✅ BUT CHASING IT FOUND A REAL ONE: the FOURTH reader

`gablePeakRooflineBelowTopIn` (`page.tsx`) reads the **bare**
`gableEndsFullHeight`, and it is the value a Gable Peak Panel hangs its
ridge-beam box from:

```ts
const gablePeakRooflineBelowTopIn = gableEndsFullHeight
  ? thicknessIn * Math.hypot(1, (deckPanelTakeoffInput.roofPitchIn12 ?? 0) / 12)
  : 0;
```

On a mitred shape the row's top IS the roofline, so that value must be 0 —
it computes **16.338in**. **Reachable, and measured:** the **32ft Octagon** is
peaked AND mitred and carries **2 Gable Peak column tiles**, so each hangs its
box 16 3/8in below the roofline it is supposed to hang from. Same family as
the 2026-11-13 Tank defect that created this value.

## ✅ SO STRIDE 2 IS MUCH SMALLER THAN THIS DOC ASSUMED, and it is measured

A box's gable row is NOT bearing — the roof is inset by a panel depth at each
gable end and the row fills that strip, flush with the roof's top, which is
his own 2026-10-31 call. **Only a MITRED row bears**, so only a mitred row
drops under the plate: from the roofline to **-2.372in** at 4:12, not from
+16.338 to -2.372.

Measured across every starter template, through the app's own draw chain:

| template | mitred | tiles | demoted to fillers |
|---|---|---|---|
| Tiny House, Tank, Multiplex x2, Cindy | no | 101 | **0** |
| Octagon 16ft | yes | 21 | **2** |
| Octagon 32ft | yes | 38 | **4** |

**6 of 160.** Every one is a 15 1/2in corner tile whose roofline is ~3.65in,
going **3.65in -> 1.28in** against the 1.5in two-skin minimum — missing it by
**0.22in**. Nothing is lost on any box template, and no tile loses its height
entirely. The demotion itself needs no new code: `tooShortToBuild` in
`page.tsx` already reads the applied lift and turns such a tile into the same
plywood safety-gap filler a 3/4in gap gets.

⚠ **Two of the six are the small octagon panels he said he likes.** That is
worth telling him rather than burying: a 1.28in panel cannot hold its own two
skins, so the demotion is forced — but at those corners the roof lands on the
15 1/2in WALL rather than on a panel, which is a question for stride 3.

## ⚠ Which means `ec0cca9` put the roof into that assembly's space

Before `ec0cca9` the roof was held back 15 1/2in at each end of a mitred
building — the bug he reported. That holdback is exactly the strip the gable
row's top assembly occupies, flush with the roof's top. With the holdback
gone the roof reaches the exterior face, as he asked, and now covers the
wall's full depth — **the same space the gable's top plate assembly is flush
with the top of.** Stride 0 measures that rather than assuming it.

His truss plate decision resolves it, and resolves it the cheap way:

- the gable row stops at the **plate's underside**, not at the roof's top;
- the plate goes on the gable row;
- the roof goes on the plate, **and does not move at all**.

## ⚠ How far the gable panels move, by shape

| shape | row's top today | with the plate | change |
|---|---|---|---|
| box (Tiny House, Tank, Multiplex, Cindy) | roofline **+16.338in** (flush with the roof's TOP) | unchanged | **0** |
| mitred (both octagons) | roofline **+0** (it BEARS) | roofline **-2.372in** | **-2.372in** |

That is the honest size of his *"I don't really care if the roof gets taller
or the gable panels get shorter"*, and shortening is still the right half:
the roof plane is fixed by the eave and the pitch, so lifting it would unseat
it at every eave and move every roofline, template and stored rise.

⚠ **An earlier draft of this doc put the mitred figure at 18.71in**
(`16.338 + 2.372`) because it believed stride 0's claim that a mitred row was
being lifted. It is not. 2.372in is the number.

---

## ✅ AND STRIDE 2's BROWSER CHECK FOUND A SHEET TELLING THE SHOP THE WRONG THING

The 16ft Octagon's gable row drops **2 3/8in on every tile** — verified
against HEAD's own build in the same browser session, every sheet height
exactly `rakedTrussPlatePlumbHeightForPitchIn(4)` = 2.372in lower:

| HEAD | with the change |
|---|---|
| `3⅝" Gable End 15½"` | `1¼" Gable End Safety Gap 15½"` |
| `9¼" Gable End 23¾"` | `6⅞" Gable End 23¾"` |
| `1'3⅛" Gable End 23¾"` | `1'¾" Gable End 23¾"` |
| `5'4" Gable End 15½"` | `5'1⅝" Gable End 15½"` |

✅ **The demotion needed no code** — `tooShortToBuild` already reads the
applied lift, and the two 15½ in corner tiles' whole cut list is now
`A 1 3/4" Plywood Safety Gap Sheet 15½" x ~1⁵⁄₁₆"`.

❌ **But the SHEET still called it a Gable End Panel**, because the demotion
sets a FLAG and the instance keeps `panelType: "gable"`. Its title read
`1¼" Gable End 15½"` and its description — the catalogue's own Gable End
paragraph — told a fabricator about a *"trapezoidal, not rectangular"*
envelope, *"two distinct edge-stud heights"*, mitred top plates and a rip
angle, directly above a cut list holding one plywood rectangle.

⚠ **It is `isGablePeak`'s rule a second time**, and that field's own doc
comment already states it: a sheet *"must not read 'Column', or the shop is
handed a page whose name describes a different part from the one on it."*
`PanelSheetIdentity.isSafetyGapFiller` is the same answer, and the sheet now
takes the filler's label and description too.

⚠⚠ **SIX MORE ON THE SAME BUILDING WERE ALREADY WRONG AT HEAD** — the
½ in vertical gaps in the gable row have always been fillers and have always
been titled `9⅜" Gable End ½"`. The stride made 2 of these; it found 8.
That is the 2026-11-18 lesson in `AGENTS.md` holding again: **when a change
makes an existing shape COMMON, re-read everything that shape passes
through.**

❌ **ONE LEFT, AND IT IS A WRONG NUMBER RATHER THAN A WRONG INSTRUCTION.**
A demoted tile bills **Straw 1.2 lb / 1.3 lb** on a sheet whose cut list is
one plywood rectangle. Every other filler on the building reads **0.0** —
including the ½ in gable ones, which are zero only because a 0.5in-wide tile
has no volume, not because anything is checking the flag. So the straw
mechanism is blind to the demotion on every gable filler. **Filed as its own
task and left to stride 4**, which already owns price and weight: fixing it
means touching the weight pipeline, and that moves totals on every building
and wants its own measurement rather than riding along here.

## ✅ AND STRIDE 3's AUDIT FOUND THE CORNER — 99.51in² per corner, which is the row's own number

The plate is the first part this app places per **FACET** rather than per
panel, and on a mitred shape that is a new way to be wrong.
`overlappingMemberPairs` asks whether two members of ONE panel share a volume;
it has never been able to ask it of two PANELS. `panelPlanMitre`'s own doc
comment says so outright about the gable row and leaves the note behind.

**Measured on the peaked 16ft Octagon:** consecutive wall axes meet at a
shared corner point — `gap=0.000in`, turn 45° — and every wall's run spans its
full axis length. So a plate that runs to its own facet's end runs to the
point its neighbour's plate also runs to.

| | overlapping pairs | shared plan area |
|---|---|---|
| plate without the mitre | 4 | **398.06in²** (99.51 each) |
| plate with the mitre | **0** | **0.00in²** |

⚠ **99.51in² is not a new number — it is `t² × tan(22.5°)`, the figure
`panelPlanMitre` recorded for the gable row in 2026-11-16.** The plate is the
same shape one board higher, so it shares exactly the same area. That is also
what validates the measurement: the audit runs the known answer FIRST, with
the mitre suppressed, and a transform with the inward normal flipped or the
depth face confused would not land on it.

⚠ **His rule settled which pieces follow the angle, and the plate is the
cleanest case it has.** *"Sheets and plates follow it; the sticks stay square
and slide inboard until they clear."* `buildRakedTrussPlateMembers` emits one
`skin` and two `plate` and **nothing else** — no end posts — so all three take
the cut, nothing slides, and `mitrePanelMembersInPlan` returns zero refusals
on every facet of both octagons at both roof forms. The `plate` branch of that
pass was explicitly kept for a family like this one, after a gable panel's own
plates turned out not to reach their ends.

The figures match that doc comment to the digit: pull-back **6.4203in** at the
interior face, the exterior 2x4 (0–3½in deep) cut **0 → 1.450in**, the
interior one (12–15½in deep) cut **4.971 → 6.420in**.

⚠ **A ridge seam is NOT a corner and must stay square.** On the two
ridge-crossing facets the mitre lands only on each run's OUTER end; both runs
read `0.0000` at the ridge, because two runs on one facet butt in plane rather
than turning a corner. `panelPlanMitreForSpan` answers this — the same call
the gable tile below the plate makes, on the same wall mitre, which is what
stops the plate and the row disagreeing about one corner.

⚠ **One banned lint rise, and it was this stride's own doing.**
`exhaustive-deps` 0 → 1 on `Building3DView`: hoisting `gableEaveHeightIn` to
component scope left `roofBaseHeightIn`, `roofEnabled` and
`sharedRoofBearingHeightIn` in `gableRenderData`'s dep array with the body no
longer reading any of them. Dropped. **The rule caught a stale dep array, not
a missing one — the direction this gate usually fires in is the other one.**

## Strides

| # | what | why it is first |
|---|---|---|
| ~~**0**~~ | ✅ **DONE 2026-12-07 — measured, and it found a third reader of the flag.** 67 of 102 members at 4:12, on 7 of 8 walls, deepest exactly the lift. See the section above. | A plan built on an unmeasured claim is the fault this repo keeps recording. It paid for itself: the reading was right AND there was a live defect under it. |
| **1** | **The plate as a part.** `buildRakedTrussPlateMembers` in `panel-catalog` — two flat unripped 2x4s on the two wythes, 3/4in ply, Timber HP between, carrying the dual bevel from `gableCrossRiseInByWallId`. Tests: assembly is 2 1/4in PERPENDICULAR (`2.25 * hypot/12` plumb), overlap audit clean, long points and run-wild ends on the sheet. | A part with its own tests before any wiring. Mirrors `trussPlateMembers.ts`, which is the level version of the same assembly. |
| ~~**2**~~ | ✅ **DONE 2026-12-07.** **The gable row stops under the plate, on a MITRED shape.** One `GableRowTopMode` replaces a boolean that had grown a third case; the misleading `gableEndsFullHeight` prop is renamed; the FOURTH reader (`gablePeakRooflineBelowTopIn`) is fixed with it. ✅ **MEASURED FIRST: 6 tiles of 160, all octagon, 3.65in -> 1.28in against a 1.5in minimum.** The demotion needed no new code — `tooShortToBuild` already reads the applied lift. Chip 2's Review Log entry rode along in the same pass, so `page.tsx`'s 14-minute lint gate was paid once. | This is the behaviour change. Its blast radius got measured, not discovered — and the measurement overturned stride 0's headline. |
| ~~**3**~~ | ✅ **DONE 2026-12-07.** **The plate bears, and the roof bears on it.** Placed per FACET on the gable row, split at a ridge crossing, roof anchor untouched. ⚠ **The audit found a real one that nothing in this app could have reported: two facets' plates shared 99.51in² of plan area at every octagon corner** — the plate reaches its facet's end and so does its neighbour's. Fixed with the mitre the row below it already takes. | The join, which is where both of this repo's last two roof defects lived — and it was again. |
| ~~**4**~~ | ✅ **DONE 2026-12-07.** **Price, weight, sheets, install order, Review Log** — plus **four defects the browser found that no number moves.** See the section below. The original scope: New shop item and fabrication sheet, a price bucket, install position (after the gable row, before the roof), and a Review Log entry naming the tiles that stopped being panels. ⚠ **PLUS THE STRAW ON A DEMOTED TILE** — a gable filler bills straw by its tile volume and should bill none; measured at 1.2lb and 1.3lb on the 16ft Octagon, see the section above. | A part with no price bucket is the `big_header` defect again — and a filler that bills straw is a wrong number on a sheet a shop reads. |
| ~~**5**~~ | ✅ **DONE 2026-12-07 — and the answer is NO.** The plate cannot carry the bevel for the panel; the dive gate stays. See the section below. The re-measurement found two live defects instead: a Review Log note that is now false twice over, and **the plate reaching 2 3/8in below the row it bears on** at the eave end of two facets of the 16ft Octagon. ~~**Re-measure the 225 against the new geometry.**~~ If the PLATE carries the dual bevel, the gable panel's own top plate may not need it — which would retire the dive gate and give him the dual bevel back on the two small panels. | His *"I like this dual bevel with the addition of truss plate"* may be satisfiable rather than traded away. Worth checking, not worth assuming. |

## ✅ AND STRIDE 4's BROWSER CHECK FOUND FOUR THINGS, none of which moves a number

Every one was found by reading the rendered shop packet and Price page, and
not one of them fails `tsc`, `vitest` or lint. That is the ninth or tenth time
this repo has recorded that shape, and the two serious ones are both about
**identity**, which no geometry test can see.

### ⚠⚠ 1. Two different plates wore ONE panel number

`panelKey` is `family|leaf` and nothing else — the index it takes is only a
fallback for an unnamed instance. The raked plate exports under
`panelType: "Roof bearing"` on purpose, and `roofBearingFabricationGroups`
names its own instances exactly `Wall 34 (SE)`. So a wall carrying both a
LEVEL plate at the eave and a RAKED plate under the roof produced the same key
twice.

Measured off the rendered packet on the 16ft Octagon:

| wall | before | after |
|---|---|---|
| 12 (NE) | `0080` on BOTH | `0080` level, `0081` raked |
| 34 (SE) | `0084` on BOTH | `0084` level, `0085` raked |
| 56 (SW) | `0087` on BOTH | `0087` level, `0088` raked |
| 70 (NW) | `0091` on BOTH | `0091` level, `0092` raked |

`panelKey`'s own doc comment names the consequence — *"a crew would be paid
once for two panels"* — and `panelNumberKeys`' claim that *"the key count is
the panel count by construction"* was false by four. Fixed by
`rakedTrussPlateInstanceName`, which lives in `rakedTrussPlatePlan.ts` so the
two namings cannot drift apart, with a test pinning that it can never equal
the level plate's form.

### ⚠⚠ 2. Seven shapes, one sheet name

`panelSheetIdentity`'s own doc comment states the invariant: a sheet's name
reads *"exactly the fields `groupKeyFor` already splits sheets on, so two
sheets can never share a name."* This part's key splits on seven numbers and
its name read ONE of them, rounded to an eighth — so all six sheets of the
live 16ft Octagon were called `Raked Truss Plate 79.5in`.

**The run length alone cannot separate them, and that is measured.** The
octagon's shed roof has two runs of 79.50in and four of 79.55in — both print
`79½"` — and the four differ only in the SIGN of the rake and of the cross
tilt. So the name carries both signs as words, read off the builder rather
than invented (`yIn` is measured from the EXTERIOR face, so a positive cross
rise climbs toward the interior):

```
Raked Truss Plate 79½" run, falls 18¾", tilts 3⅝" exterior
Raked Truss Plate 79½" run, falls 18¾", tilts 3⅝" interior
Raked Truss Plate 79½" run, rises 18¾", tilts 3⅝" interior
Raked Truss Plate 79½" run, rises 18¾", tilts 3⅝" exterior
Raked Truss Plate 79½" run, falls 26½"
Raked Truss Plate 79½" run, rises 26½"
```

⚠ **The test sweeps the group KEY over both octagon widths and both roof
forms**, so a future shape the name cannot separate fails the gate instead of
shipping. Mutation-checked: reverting the name to length-only fails with
*"shapes: 7, distinct names: 1"* on a 16ft shed.

### ⚠ 3. The building's Timber HP was 44% short

`timberHpTotal` is `computeTimberHpVolume(trussPlateWallLengthTotalIn, …)` —
the LEVEL plate's cavity, derived from the walls the level plate covers. A
raked plate leaves the identical 8½in cavity one board higher, along the RAKE,
and nothing counted it. The Project Summary read **4.69 ft³** where the 16ft
Octagon actually holds **4.69 + 3.65 = 8.34 ft³** of a material somebody
orders.

Reported as its own line rather than folded in, which is how
`roofMaterialNote` already treats the box beam's dense-pack: a figure labelled
*"(truss plate)"* must not silently include another assembly's fill. It reads
the FABRICATION GROUPS, one copy per installed plate — a figure derived from a
wall length cannot know about a facet whose plate was never built.

### ⚠ 4. THREE more stale "2x6" references on the LEVEL plate — and a Review Log entry had been contradicting them since 2026-11-01

The truss plate's exterior member stopped being a 2x6 on 2026-11-01 and
`buildTrussPlateMembers` has emitted two `2x4`s ever since. The Review Log has
carried an entry titled *"Truss plate: the exterior wythe member is a 2x4, not
a 2x6 (Tommy, 2026-11-01)"* the whole time, while three other places went on
describing the old part:

| where | said |
|---|---|
| the weight breakdown on its own fabrication sheet | `Wood (2x4/2x6 + plywood cap)` |
| the Detail Guide's description | *"2x4 along the interior wythe, 2x6 along the exterior wythe (its own 5.5in width doubles as the Roof tab's truss plate inset)"* |
| the Timber HP sentence | *"between the 2x4 and 2x6"* |

⚠ **The parenthetical was the worst of them, because it justified a SETTING
with a member that does not exist.** `trussPlateInsetDefaultIn` is 5.5in
because Tommy said so — *"default 5.5in inset from flush with the wall's
exterior/floor-plan line. User-editable per project."* — not because anything
in the assembly is 5.5in wide. A reader following that reasoning would have
changed the inset when the member changed. The sheet now says so explicitly.

A fourth was fixed earlier in the same stride (the level plate's own
fabrication-sheet description). **When a supersession is recorded in the
Review Log, grep the prose for the superseded part** — the entry does not fix
the sentences.

### ⚠⚠ 5. AND THE LINT GATE CAUGHT ONE THE BROWSER NEVER WOULD — the first time in this whole queue

`exhaustive-deps` **11 → 12**, which this repo's gate forbids outright. The
finding:

```
React Hook useMemo has a missing dependency: 'rakedTrussPlateFabricationGroups'.
```

It is `exportableAssemblies` — **the app's single list of everything
fabricated.** The descriptor block was added to the memo's BODY and the
dependency was never added to its array, so the list would not rebuild when
the raked plates changed. `shopItemPrice`, the weight totals, the CSV, the
OBJ, `panelNumbers` and `installSequence` all read that memo, so a roof whose
pitch or form had moved would go on being priced, weighed, numbered and
exported **with the previous roof's plates**.

⚠ **No browser check could have found it**, because every reading taken this
stride was of a freshly drawn building, where a stale memo and a correct one
agree exactly. It needs a roof EDIT after the first render to diverge. That is
the precise case AGENTS.md says this gate exists for — *"a warning that cut
real parts wrong"* — and it is the first time in five strides that a gate beat
the browser rather than the other way round.

**The lesson is narrow and mechanical: adding a descriptor to
`toExportableAssemblies` is two edits, and `tsc` only checks one of them.**

### ⚠ And one thing that looked like a defect and was not

`planRakedTrussPlateRuns` on the test's **peaked** 16ft Octagon gives 8 runs in
4 shapes, with facets `23` and `67` split at the ridge. The live template gives
6 runs in 6 shapes and splits nothing. That read as a disagreement between the
app and the module for half an hour. **The template's roof is a SHED**, whose
seven roofed facets are all distinct and none of which the ridge crosses — and
the shed's seventh facet correctly gets no plate at all, because its rise above
the eave is 0 and it has no gable row to stand on. Re-running the probe with
`form: "shed"` matched the rendered packet facet for facet.

**Reproduce the building before concluding the code is wrong about it.**

## Order against the existing queue

✅ **ALL THREE CHIPS ARE DONE, 2026-12-07.**

| chip | outcome |
|---|---|
| the shed deck roof's tall-end wedge | **FIXED** (`b7eb39c`). The wedge is the EXACT complement of the inclined plate the tilted row already builds — 5.167in at 4:12, 15.500in at 12:12 — so it was a total interference, not an approximation. Needed a second field, because `bearingSeatDepthIn` also builds the eave's bird's mouth. |
| the ring roof joists on the inner wall's studs | **MEASURED AND REPORTED** (`16e3159`). They cannot align: 19.2in joists against a 48in stud grid, 36 of 44 missing on the Square Courtyard, and the outer edge forces the count. The wall's level truss plate is what spreads them, and that capacity is his. ⚠ **The Review Log entry was held back to stride 2's pass** (one lint gate instead of two) and shipped with it: per-facet figures, the forcing direction, the plate as what carries them, and the three alternatives — each a different building rather than a setting. |
| the shed-snap rise on a resized building | **FIXED, and his reported symptom did NOT reproduce.** The snap measured the WALL instead of the span: **2'-2" on the 16ft Octagon where the roof wants 5'-4"**, 5'-0" against 12'-0" on the Octagon Courtyard, and 10in high on every box with the heel on. Verified end to end in the browser. |

**The three open chips went first** — shed-snap rise on a resized building, the
shed deck roof tall-end wedge, the ring roof joists on the inner wall's studs.
They are small, and stride 2 moves panel counts, prices and sheets on every
template. Measuring three small fixes against a baseline that is not moving
is worth the day it costs; measuring them against a moved gable row is not.


---

## ✅ STRIDE 5: THE HYPOTHESIS IS FALSE, and measuring it found two live ones

The stride asked whether the plate could carry the dual bevel so the gable
panel's own top would not have to — which would retire `gableTopDivesIntoBottom`
and give him the bevel back on the small panels.

**It cannot, and the reason is one sentence of geometry.** The plate has
uniform thickness through its own plane, so its UNDERSIDE is the roof plane
translated down by 2.372in. It neither adds cross tilt nor absorbs any. Put a
square-topped tile under it and the wedge does not go away — it moves from
under the roof deck to under the plate. His own words already said so and the
measurement agrees with them: *"it sits on top of the dual bevel. The gable
panels are just as they are."*

⚠ **And the square top is now WORSE in kind than it was.** Before the plate,
the wedge left a gap under a roof DECK. It now leaves the plate's upper 2x4 —
a bearing board — with no bearing at all across the tile. Measured on the
16ft Octagon at 4:12: **3.241in** of air under that board, which is the cross
rise over the span between the two boards' centres. `rakedTrussPlatePlan.test.ts`
pins the figure against `(cross / depth) x (depth - 3.5)` so it cannot drift.

### ⚠⚠ FIND 1 — the plate reaches BELOW the row it bears on

A run's `leftTopIn`/`rightTopIn` are the plate's TOP face above the eave, and
the plate is 2 1/4in thick perpendicular to its plane. Wherever its own top
stands less than that plumb height above the eave, **its underside is below
the gable row's base**. On a mitred shape that is every facet with a corner at
the eave, because the roof's underside IS the wall's top there.

Measured through `rakedTrussPlateMembersFor` — the same call the 3D view makes
— on the live 16ft Octagon:

| facet | member | below the base | stretch of run |
|---|---|---|---|
| wall 34 (SE) | `raked_truss_plate_2x4_exterior` | **2.372in** | **10.06in** |
| wall 56 (SW) | `raked_truss_plate_2x4_exterior` | **2.372in** | **10.06in** |

(the plywood cap is 0.791in below over the first 3.35in; the interior 2x4 is
clear, because the cross tilt carries it up.)

What occupies that space is the wall's own top plate **and the LEVEL truss
plate that already carries the roof at the eave** — two bearing members in one
volume, against his standing rule.

⚠ **Nothing in the app could see it.** The overlap audit compares members
WITHIN one fabricated panel; this is a plate against the assemblies beneath
it. Stride 3's audit found the facet-to-facet plan overlap at the corners and
was blind to this one for exactly the same reason.

⚠ **No geometry was changed.** There are two honest resolutions and both are
his call, not a threshold to invent: the plate stops where the row it bears on
stops (the same *"no row, no plate"* rule `Building3DView` already applies per
FACET, applied per stretch of facet), or it runs wild as he asked and the
wall's top is notched — real carpentry this app models nowhere. Reported under
his 2026-11-06 condition, with a Review Log entry that says so.

### ⚠ FIND 2 — the bevel-refusal note was false twice over

It ended *"The roof above them is within an inch or two of the eave, so the gap
is small."* Both halves are wrong now:

- that figure is the tile's **HEIGHT**, not the gap. The gap is the full cross
  rise at the interior face — **3.653in** on the 16ft Octagon, not "an inch or
  two";
- **there is no roof above them.** The raked truss plate is.

Rewritten to read the gap off the tiles in hand (size, which face is flush,
and the sign, which is measured rather than assumed), and to say that what
lands on a flat-topped tile is a bearing board rather than a deck.

### ⚠ A harness that omits what the app inserts manufactures findings

A first sweep of every octagon the app can draw reported **11,112 tiles with a
member below the row's base** and **945 extra bevel refusals**. The live
building has **2** and **0**. The harness called `computeGableTiledRow` without
`wallSlotsIn`, so it never produced the **15 1/2in corner tile** that B3's
joint alignment puts at each octagon corner — and that tile is exactly the one
that absorbs the band where the drop would go negative. (It is the tile stride
2 already measured as demoted: 3.65in -> 1.28in.)

Same lesson as stride 4's, from the other direction: **reproduce the building
before concluding the code is wrong about it** — and a sweep is only evidence
if it composes the row the way `page.tsx` does.

---

## ✅ STRIDE 6 (his call, same day): THE PLATE STOPS WHERE THE ROW STOPS

> *"Plate stops where the row stops or whatever sounds better. I think I meant
> something else by the run Wild."* — Tommy, 2026-12-07

Find 1 above is fixed. `planRakedTrussPlateRuns` trims every run to the
station where the plate's own lowest corner reaches the base the gable row
stands on, and a run with no such station is dropped rather than drawn below
it.

### The threshold is derived twice and comes out the same

- **From the plate:** its top face is the roofline and its underside is that
  plane translated down by its own plumb thickness, so the lowest corner
  clears the base where `roofline(x) + min(0, crossRise) = plumbHeight`.
- **From the row:** in `under-truss-plate` mode `gableRowTopOffsetIn` drops
  every tile by *the same* plumb height, so the row's height reaches zero at
  exactly that `x`.

So *"where the row stops"* and *"where the plate clears the base"* are one
station, and nothing had to be invented to pick it. The plumb height is taken
from the plate's **true plane dip** (`slopedPlaneDipRad(rake, cross)`), which
is why `GableFacetRoofline` now carries `depthIn` — the cross *slope* needs
it, and reading the rake alone would understate the thickness on every
bevelled facet.

### What it costs, measured

| | |
|---|---|
| runs over every starter template, both roof forms | **115** |
| trimmed | **54** |
| dropped entirely | **0** |
| worst remaining corner below the base | **−2.8e−14in** |
| 16ft Octagon SW facet, 4:12 | trimmed **10.06in** |
| 24ft Tiny House gable, 4:12 | trimmed **7.115in** at each end — `2.372 × 12/4` |

It fires on **right-angled buildings too**: a box's peaked gable wall has both
corners at the eave, so both of its stretches are trimmed. What carries the
roof over that first stretch is the LEVEL truss plate at the eave, which was
always there.

### Three things fell out rather than being arranged

- **A trimmed end takes no plan mitre.** `panelPlanMitreForSpan` only gives a
  span the wall's mitre at an end it actually reaches, and a plate stopping
  10in short of a corner cannot share wood with its neighbour there — whose
  roofline runs out at the same shared point, so it is trimmed back too.
- **An untrimmed run is bit-for-bit what it was.** The push reads the
  station's own height when its end was not moved, rather than the rake line
  evaluated at it, so no existing number drifts by a float.
- **No fixed point.** A trim moves where the run starts, never the plane it
  lies on, so the plumb height is computed once per stretch. (This repo
  shipped an unconverged one in a header brace five weeks ago.)

### The Review Log entry is KEPT, and empty

It now reads as a guard: *"this should be impossible"*. Nothing else in the
app can see a plate against the assemblies below it — the overlap audit
compares members inside one fabricated panel — so a future roofline, pitch or
plate thickness that outran the trim would otherwise be silent.

### Find 2 is still his

The wedge under a square-topped gable tile is untouched: the plate's upper
2x4 stands **3.241in** clear of the two tiles the dive gate refuses. That is
packing or a different way of getting those two tiles their bevel, and it is a
build decision, not a threshold.
