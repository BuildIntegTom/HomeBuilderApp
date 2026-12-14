# Coventry — can we draw it, and what it took

2026-12-09. He handed over the full-resolution Coventry schematic-design set
and asked:

> *"Is it possible to draw this straw panel request in the app? There are a
> bunch of parrelel walls. We are debating weather it should be balloon framed
> with a short loft and ledgers or a perimeter ring beam. I think the solid
> answer is ring beam. I believe this would mean it is an lvl inside wythe and
> an lvl outside wythe with 3/4" plywood skins on top and bottom. We won't make
> any 5 sided panels or notched panels, that is simply a height change between
> two panels. There are structural needs in this design that we can at this
> time only infer from the drawings and suggest for engineers to look at such
> as how the beam is carried or passes through a panel. I want to be able to
> draw this in the app by Friday"*

## What the set actually shows

Eight sheets. The **16" wide Strawbale panel** of the legend is a line of
**parallel cross-walls running north–south**, 8–16 ft deep, with the long
north and south faces almost entirely glass and light framing. Datums:
subfloor **100'-0"**, loft subfloor **109'-5/8"** (9'-0⅝" floor to floor),
and **120'-3/4" "TO BEAM"**. The roof is the asymmetric gable, **12:12 one
slope and 7.5:12 the other**. Sheet 8 is the panelization EXTENTS, not a
panel schedule — [[coventry-prospective-project]] records that correction.

The notched shapes on sheet 8 (7'-6" tall with a 1'-6" bite, which adds to
the 9'-0⅝" floor-to-floor) are the **ledger** scheme: a pocket wherever a
floor beam lands. His ring beam call deletes them, and that matters more than
it looks — see below.

## ✅ HIS ANSWERS, 2026-12-09

| asked | answered |
| --- | --- |
| 16in thickness, which the app does not offer | **15.5in is fine, the architect will be OK with that.** No new thickness option. |
| What resists east–west | **A hybrid: 2x6 walls run the other way, and they are out of our scope.** *"This client has other engineers to check the entire enclosure."* |
| What transfers what at a beam | **"Whatever makes more sense structurally"** — mine to decide, recorded below. |
| Hold-down pre-specs | **"Hold down pre-specs sounds great."** Built, stride 3. |
| Friday's deliverable | **The main two-storey bar, drawn and priced.** Not the garage, basement or pergola. |
| Ring beam level | **Both** — one at the loft floor replacing ledgers, and the usual bearing member at the top. |

## ⚠ THE RING BEAM WAS ALREADY BUILT, VERBATIM

`boxBeamMembers.ts`, from his own earlier words:

> *"if the building is two stories, it gets a box beam that is made of two 9in
> x 2in LVL's with 3/4in plywood for top and bottom caps"*

One LVL web on edge in each wythe, ¾" plywood capping top and bottom across
the full depth, hollow between and dense-packed. That is his Coventry
description to the letter. It exists in two places: as a roof-bearing **Box
Beam** on a wall, and as a **Mid-Wall Bond Beam** parked at any height inside
a wall, which is a floor-level ring beam. Web options: 9x2 LVL, 11¼x2 LVL,
2x8 / 2x10 / 2x12.

## ⚠ AND THE RING BEAM IS WHY IT CAN BE DRAWN AT ALL

The one capability the app genuinely lacks is **more than one panel height in
a storey** — `wallHeightFt` is one number per storey. The ledger scheme needs
exactly that, because every beam pocket is a shorter panel beside a taller
one. **Choosing the ring beam makes every panel in a storey the same height**,
and the gap stops mattering. His structural call and the drawability are the
same call.

---

## ✅ STRIDE 1 — AN INTERIOR WALL CAN BE PLACED BY HAND

`Footprint.interiorWalls` has existed since B34 and everything downstream
already worked: tiled, priced, numbered after the outline, own shop sheets,
own Elevation tab, drawn in 2D and 3D, in every export. **The only thing that
could ever MAKE one was `buildMultiplexFootprint`.**

`packages/geometry/src/interiorWallEdit.ts` is the general maker, and
Settings → Panelizer → **Interior walls** is the control: a direction, a
distance from the west or north side, and an optional "stops partway".

- ⚠ **A wall is CLIPPED to the building, never assumed to cross it.** The
  obvious implementation is right for the Multiplex's square and wrong for
  anything with a notch, and Coventry's main bar is an L. A line across a U
  comes back as **two walls**, because that is what a builder would build —
  and the app says so out loud rather than letting three panels' worth of
  parts appear unexplained.
- ⚠ **It clips to the INSIDE faces**, which is his *"butts, square"*: the
  general form of the Multiplex's "one thickness in from each end" on a shape
  that is not a rectangle is the footprint offset inward by one thickness. A
  test pins the hand-placed wall equal to the template's own centre wall to
  the bit, so the two cannot drift apart.
- ⚠ **It goes through `applyShapeChange`** like every other footprint edit, so
  the roof follows: a wall landing under the ridge becomes the ridge-bearing
  wall and takes the ridge beam away, by the app's own rule rather than a
  second rule in the handler. `footprintChangeSeam.test.ts` caught both new
  sites the moment they existed — exactly the guard it was built to be.

Measured on a 24x48 Tiny House: two walls at 13'-5" each, `Elevation: C` and
`Elevation: CB` in the Edit menu, drawn on the plan with install numbers,
price $51,460.52 → $52,172.22.

## ✅ STRIDE 2 — A BOND BEAM CROSSES AN INTERIOR WALL

⚠ **And it did not.** `allPanelInstances` read `[]` for an interior wall's
beams, and the two page.tsx memos that fabricate and measure a bond beam both
walked `footprint.walls` alone. So a Mid-Wall Bond Beam placed on an interior
wall — a control that wall's Elevation view has offered **since B34** — was
**drawn and nothing else**: no joint under it, no second panel, no weight, no
price. The 3D view was the only reader that had it right.

A perimeter ring beam that stops at the first cross-wall is not a ring, so
this is the stride Coventry actually needs.

Measured, Tiny House with two interior walls, one box beam on one of them:

| | before | after |
| --- | --- | --- |
| price | $52,172.22 | **$52,883.92** |
| wall panels | 25 | **29** |
| safety gaps | 8 | **9** |
| weight | 24,584.2 lb | **24,794.1 lb** |

⚠ **An unbeamed interior wall is byte-identical to before** — it does not go
through the splitter at all. Routing it through would set `heightOverrideIn`
on every panel of every Multiplex: the same number by a different road, and a
different road is how a float drifts.

## ✅ STRIDE 3 — HOLD-DOWN PRE-SPECS

`packages/calc-engine/src/holdDownPreSpec.ts`.

⚠ **It quotes a COEFFICIENT, never a force**, and that is the whole point.
This app models no lateral load — no wind speed, no seismic coefficient, no
site — by his own standing instruction to *"prime an engineer to look at"*
rather than *"prescribe an engineer seismic zone thing"*. So the output is
uplift **per 1,000 lb of in-plane shear delivered to the panel**, which is
pure geometry and needs no demand. The engineer multiplies by their own V.

Rigid-body overturning about the compression toe, dead load at mid-width:

```
  T · b  =  V · h  −  0.6 · D · (b / 2)
  T      =  V · (h / b)  −  0.3 · D
```

- `0.6 D` is the ASD combination's dead-load factor — a code constant.
- **Only the panel's own modelled weight counts.** The ring beam, the floor
  and the roof above it all help in the real building and none is counted,
  because this app knows no tributary area. **It errs toward MORE uplift.**
- Larry's limits (**h/b ≤ 2.5 standard, 3.0 maximum**, 2026-12-04) are
  `pending-BI-confirmation` — his, not BI's.
- ⚠ **The height is the PANEL's**, not the storey's: a band under a bond beam
  is a shorter panel and a better ratio, and reading the wall height would
  have overstated every banded panel in the building.
- It is NOT a device selection. No anchor, no embedment, no bolt.

### ⚠ Which panels it applies to, and one bug in my own filter

**Standard, Braced, Column and Corner** — the panels that STAND ON A
FOUNDATION. A **Big Header**, a header and a sill all SPAN AN OPENING rather
than reach the ground, so there is no toe to overturn about and no hold-down
to spec; a gable cap stands on the panel below it; a safety gap
[[safety-gap-not-a-panel]] carries no engineering value on purpose.

⚠ The first version read the type off `uniqueKey.split("-")[0]`, and a type
id can itself contain a hyphen — `big-header`, `inclined-gable`. That read
`big-header-...` as `big`: **it answered the wrong question silently rather
than failing**. It is a prefix match now.

### ⚠ IT FOUND SOMETHING ON THE FIRST BUILDING IT SAW

A plain **Tiny House** — no Coventry, no interior walls:

> 8 of 17 wall panels are narrower than their height allows for: **5 past the
> 3:1 maximum**, 3 between 2.5:1 and 3:1. N1: aspect ratio **7.74:1**. Per
> 1,000 lb of in-plane shear, end uplift is 7,742 lb before dead load and
> 7,665 lb after 0.6 × the panel's own 256 lb.

Those are the 15.5in corner panels, which [[panel-minimum-is-panel-depth]]
lets out of the shop and which the shear totals have always counted at full
value. This is the gap [[k-panel-larry-discussion]] measured and ranked
first, now visible on every building rather than in a document.

---

## ⚠ WHAT TRANSFERS WHAT — decided 2026-12-09 on his *"whatever makes more sense structurally"*

1. **The ring beam BEARS. It transfers no moment.** Its bottom ¾" cap sits on
   the panel's top plate and the load path is compression **perpendicular to
   grain** into that plate — the same landing every other bearing member in
   this app already makes, and the only transfer a dense-packed straw panel
   can be relied on for.
2. **A height change between two panels is a bearing joint, not a moment
   joint.** Nothing cantilevers across it. Where the ring beam steps, it steps
   at a panel joint and each side bears on its own panel.
3. **The ring beam is continuous over the piers and spans the glass.** It is a
   beam over supports carrying bay load to the pier tops, not a tie.
4. **Uplift goes to a hold-down at the panel's own end, not through the ring
   beam.** The beam-to-pier connection is bearing and shear transfer, not a
   tension anchor.
5. ⚠ **NOT decided here, and it is the engineer's:** whether the ring beam is
   also a collector / drag strut delivering diaphragm shear into the piers.
   This app models no diaphragm, and guessing would be inventing a load path.

⚠ **Fc⊥ still does not exist anywhere in this repo.** `panelStructuralEstimates`
computes compression PARALLEL to grain (SPF Fc 1150 psi) where this detail is
governed by PERPENDICULAR (425 psi SPF) — 2.7x weaker, on the exact detail
decision 1 above names. That is gap 2 of three in
[[k-panel-larry-discussion]] and it is now load-bearing on a real project.

## How to draw Coventry in the app

1. Draw the main bar's outline as a rectangle at **15.5in** thickness.
2. Settings → Panelizer → **Interior walls**: add one north–south wall per
   cross-wall, at its measured distance from the west side, using "stops
   partway" for the ones that do not cross.
3. The **north and south faces are not ours** — they are the 2x6 hybrid. Tile
   them and set each glazing bay to **no panel** (the right-click menu's
   delete), which leaves a framed `open` slot: it owns real wall length, it
   fabricates nothing, and **a beam can still span it**. Do NOT use Stop Wall
   here — a stopped wall has no slots, so it has nothing for the ring beam to
   be measured against.
4. **Loft-level ring beam:** a Mid-Wall Bond Beam at the loft floor, on every
   wall including the cross-walls, which stride 2 is what makes real.
5. **Top ring beam:** the roof-bearing Box Beam, Ring buttons.
6. Read the **Review Log** for the hold-down pre-specs and hand them over.

## ✅ DRAWN — 2026-12-09, the Friday deliverable

The main bar is in the app, panelized and priced. Taken off the SD set's own
**1/8" = 1'-0"** (the sheet states it), rendered at 600dpi = 75 px/ft, and the
16in panels measure 16–20in in the raster, which is the calibration check.

| | |
| --- | --- |
| footprint | **68'-0" x 16'-6"** |
| thickness | **15.5in** (his call; the app's own default) |
| storey height | **9'-0⅝"** — the drawing's 100'-0" to 109'-0⅝" |
| cross-walls | **13'-4"** and **26'-8"** from the west, series `C` and `CB`, each **13'-11"** |
| price | **$106,253.18** — 4,172 sq ft x $25 + $1,953.18 of shop items |
| panels | **141** — 51 wall + 14 gable + 35 floor + 33 roof + 3 window pairs + 2 door headers, plus 10 wall safety gaps and 6 deck strips |
| weight | **54,273.7 lb** |
| carbon | 12,541.3 lb sequestered = 45,984.8 lb CO2e |

⚠ **13'-11" is the check that the tool is right**: 16'-6" less two 15.5in
wythes is 13'-11", so the wall really is cut to the inside faces rather than
drawn corner to corner.

### The bay chain, measured

**13'-4" / 13'-4" / 7'-5" / 24'-3" / 9'-8" = 68'-0"** between straw wall
centres. ⚠ **The 41'-4" between the third wall and the east end has NO straw
cross-wall** — that stretch is bedroom/bath/bedroom in the 2x6 hybrid, which
is his *"out of our scope."* Only the west third is on a regular module.

### What the pre-spec says about Coventry itself

> **13 of 51 wall panels** are narrower than their height allows for: **12
> past the 3:1 maximum**, 1 between 2.5:1 and 3:1. N1: **7.01:1**. Per 1,000
> lb of in-plane shear, end uplift is 7,008 lb before dead load and 6,938 lb
> after 0.6 x the panel's own 233 lb.

That is the engineer hand-off he asked for, generated from the real project
rather than from a worked example.

⚠ **Estimated total shear capacity: ~0 lb.** Square Bale Panels places no
braced slot, so the model claims no racking resistance at all. On Coventry
that is CORRECT and matches his hybrid — the 2x6 walls do the lateral work —
but it is worth saying out loud, because the same zero on a building without
a hybrid would mean something very different.

### ⚠ NOT DONE, and these are real gaps in the drawn model

- [ ] **The ring beams are not placed yet** — neither the loft-level Mid-Wall
      Bond Beam nor the top Box Beam. The mechanism is built and tested
      (stride 2); placing them is per-wall UI work.
- [ ] **No second storey.** The bar is drawn as one 9'-0⅝" storey.
- [ ] **The roof is the app's default**, a 4:12, NOT Coventry's asymmetric
      **12:12 / 7.5:12**. The 33 roof panels and 35 floor panels in the price
      above are therefore the app's defaults, not his design — and
      [[what-bi-actually-sells]] says BI usually does not sell the roof
      anyway.
- [ ] **The north and south faces are tiled as solid wall**, not as `open`
      glazing bays. Doing that is the right-click → "Delete — no panel" pass
      described in the recipe above, one slot at a time.

## ⚠ Still missing for a faithful Coventry

- [ ] **A second storey covering only part of the footprint.** A storey shares
      the ground floor's shape, so the east bedroom wing cannot be single
      storey while the west is two. The biggest remaining gap and well past a
      two-day job.
- [ ] **More than one panel height in a storey.** Not needed with the ring
      beam, and the per-panel mechanism already exists (`heightOverrideIn`) —
      what is missing is a way for a user to ask for one.
- [ ] **The asymmetric gable** (12:12 / 7.5:12) is likely expressible as an
      off-centre peak. Still unverified.
- [ ] **Stop Wall does not reach an interior wall** — `tileInteriorWalls`
      never reads run stops. Pre-existing, B34 said so, not hit yet.
