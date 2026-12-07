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

## ✅ STRIDE 0 IS DONE, AND IT IS WORSE THAN AN INTERFERENCE: a THIRD reader

Measured 2026-12-07 on the 16ft Octagon, shed, eave 10ft, over pitch:

| pitch | walls with a gable row | gable members standing above the roof's UNDERSIDE | deepest | the lift |
|---|---|---|---|---|
| 2:12 | 7 of 8 | **73 of 99** | 15.714in | 15.714in |
| 4:12 | 7 of 8 | **67 of 102** | 16.338in | 16.338in |
| 6:12 | 7 of 8 | **63 of 111** | 17.330in | 17.330in |
| 12:12 | 7 of 8 | **63 of 123** | 21.920in | 21.920in |

**The deepest penetration equals the lift exactly, at every pitch** — which is
the signature of the cause rather than a coincidence. The majority of every
gable tile's members stand inside the roof panel's own thickness.

⚠⚠ **`gableTileRoofTopLiftIn` IS THE THIRD READER OF `gableEndsFullHeight`,
and it is still unqualified.** `gableProfilePoints.ts:255` is
`if (!gableEndsFullHeight) return 0;` — it never asks whether the shape is
mitred. The family now reads:

| reader | gates on | state |
|---|---|---|
| `gableRowsCloseOverRoof` | `gableEndsFullHeight && !isMiteredShape` | qualified 2026-11-15 |
| `roofGableEndInsetIn` | the bare flag | **fixed `ec0cca9`**, 2026-12-06 |
| `gableTileRoofTopLiftIn` | the bare flag | **still wrong** |

⚠ **`ec0cca9` did not introduce this; it made it reachable, and it was still
right.** While the roof was held back 15 1/2in on a mitred shape the lift was
harmless — the gable row filled the held-back strip, flush to the roof's top,
which is the coherent BOX detail. Removing the holdback was what he asked for
(*"they should be on the exterior"*) and it built roof that was not being
built. What it exposed is that the lift is the box rule applied to a shape
where the gable rows are BEARING.

⚠ **And his two instructions agree on the fix.** *"The roof panels ... should
be on the exterior"* and *"the truss plate goes right on that and then the
roof is on top of that"* both require the gable row to stop BELOW the roof.
The lift has to become `-platePlumbIn` on a mitered shape, which is stride 2.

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

## ⚠ So the gable panels get shorter — by 18.71in at 4:12, not by 2 1/4in

`roofTopAboveRooflineIn(15.5, 4) + 2.25 * hypot(12,4)/12 = 16.338 + 2.372 =
18.710in`. That is the honest size of his *"I don't really care if the roof
gets taller or the gable panels get shorter"*, and shortening is the right
half: the roof plane is fixed by the eave and the pitch, so lifting it would
unseat it at every eave and move every roofline, template and stored rise.

⚠ **And the lift is the only thing keeping the short tiles alive.**
`page.tsx`'s own comment at the cap says so outright:

> *"With the gable closing to the roof's top surface the lift alone is 16 3/8in
> and no tile is ever that short"*

— the guard below it turns any tile shorter than its own two skins into a
safety-gap filler instead of a panel. Take the lift away and a band of
low-edge tiles near each eave corner stops being panels. **That band is
measured in stride 2 before anything is built**, because it is visible, it
moves panel counts and prices on every template, and it includes the two
small octagon panels he just said he likes.

---

## Strides

| # | what | why it is first |
|---|---|---|
| ~~**0**~~ | ✅ **DONE 2026-12-07 — measured, and it found a third reader of the flag.** 67 of 102 members at 4:12, on 7 of 8 walls, deepest exactly the lift. See the section above. | A plan built on an unmeasured claim is the fault this repo keeps recording. It paid for itself: the reading was right AND there was a live defect under it. |
| **1** | **The plate as a part.** `buildRakedTrussPlateMembers` in `panel-catalog` — two flat unripped 2x4s on the two wythes, 3/4in ply, Timber HP between, carrying the dual bevel from `gableCrossRiseInByWallId`. Tests: assembly is 2 1/4in PERPENDICULAR (`2.25 * hypot/12` plumb), overlap audit clean, long points and run-wild ends on the sheet. | A part with its own tests before any wiring. Mirrors `trussPlateMembers.ts`, which is the level version of the same assembly. |
| **2** | **The gable row stops under the plate.** Change the lift's target from the roof's top surface to the plate's underside. Measure which tiles fall under the two-skin minimum and become fillers, per template, before committing. | This is the behaviour change. It moves counts and prices everywhere, so its blast radius gets measured, not discovered. |
| **3** | **The plate bears, and the roof bears on it.** Place the plate on the gable row; roof anchor untouched. Full-building overlap audit. | The join, which is where both of this repo's last two roof defects lived. |
| **4** | **Price, weight, sheets, install order, Review Log.** New shop item and fabrication sheet, a price bucket, install position (after the gable row, before the roof), and a Review Log entry naming the tiles that stopped being panels. | A part with no price bucket is the `big_header` defect again. |
| **5** | **Re-measure the 225 against the new geometry.** If the PLATE carries the dual bevel, the gable panel's own top plate may not need it — which would retire the dive gate and give him the dual bevel back on the two small panels. | His *"I like this dual bevel with the addition of truss plate"* may be satisfiable rather than traded away. Worth checking, not worth assuming. |

## Order against the existing queue

✅ **ALL THREE CHIPS ARE DONE, 2026-12-07.**

| chip | outcome |
|---|---|
| the shed deck roof's tall-end wedge | **FIXED** (`b7eb39c`). The wedge is the EXACT complement of the inclined plate the tilted row already builds — 5.167in at 4:12, 15.500in at 12:12 — so it was a total interference, not an approximation. Needed a second field, because `bearingSeatDepthIn` also builds the eave's bird's mouth. |
| the ring roof joists on the inner wall's studs | **MEASURED AND REPORTED** (`16e3159`). They cannot align: 19.2in joists against a 48in stud grid, 36 of 44 missing on the Square Courtyard, and the outer edge forces the count. The wall's level truss plate is what spreads them, and that capacity is his. |
| the shed-snap rise on a resized building | **FIXED, and his reported symptom did NOT reproduce.** The snap measured the WALL instead of the span: **2'-2" on the 16ft Octagon where the roof wants 5'-4"**, 5'-0" against 12'-0" on the Octagon Courtyard, and 10in high on every box with the heel on. Verified end to end in the browser. |

**The three open chips went first** — shed-snap rise on a resized building, the
shed deck roof tall-end wedge, the ring roof joists on the inner wall's studs.
They are small, and stride 2 moves panel counts, prices and sheets on every
template. Measuring three small fixes against a baseline that is not moving
is worth the day it costs; measuring them against a moved gable row is not.
