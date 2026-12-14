# D1 — the three scope toggles. BUILT 2026-12-10.

> *"We can quote floors and roofs, just when they are toggled off, they
> should not be included in any count nor shown in the model nor shop
> drawings etc."* — Tommy, 2026-12-10

---

## The finding that changed the job

**Two of the three switches already existed.** `floorsEnabled` and
`roofEnabled` have been Panelizer's scope-of-work checkboxes since the
keyhole shipped. They are saved in the project file, they are undoable, and
they already gated the editor tabs, the 3D decks and the floor documents.

**What they never reached was the takeoff.** `deckPanelTakeoffInput` read
neither of them — so unchecking **Roof** took the roof out of the picture and
the tab bar, and left **every roof panel in the price**. Measured on a Tiny
House before the fix: *361.2 sq ft of roof coverage still billed with the
roof switched off.*

So his *"when they are toggled off"* was not a request for new toggles. It
was a report that the ones he has don't reach the money. Only **openings** is
new state.

---

## What was built

| switch | how it works | why that way |
|---|---|---|
| **Floors** | `includeFloorPanels` on `computeDeckPanelTakeoff` | one chokepoint, ~20 readers |
| **Roof** | `includeRoofPanels` on **both** `computeDeckPanelTakeoff` **and** `computeRingRoofTakeoff` | a courtyard ring's roof is a second takeoff |
| **Openings** | rewrites the slots; each window becomes a `standard` panel carrying its original self in `PanelSlot.suppressedOpening` | **69 readers, no chokepoint** |

### Why openings had to be done differently

Measured before writing anything: `"window"` and `"door"` are read in **69
places** — 55 in `apps/web` across 8 files, plus 14 files in
`packages/geometry` and `packages/panel-catalog`. A flag threaded to the
readers would be 69 edits that `tsc` cannot check for completeness, and the
first one missed would price a window nobody is selling. That is the
`3d-member-layer-switches` failure — *"thirteen call sites is the failure that
hides"* — at five times the size.

So the **model** changes instead. All 69 readers are then right for free,
because the building genuinely has no opening in it.

⚠ **The capsule is the whole slot, not a list of its fields.** `PanelSlot`
has fifteen optional fields and openings use at least five. A hand-written
subset would silently drop a field added next year; storing the slot itself
cannot drift.

⚠ **The seeder is gated too.** Parking existing openings is not enough: the
seeder puts a fresh window and door on every newly tiled wall, so a resize or
redraw would hand the glazing back. *A resize is not a stop.*

---

## Measured, on a Tiny House 16 × 24

| scope | price | coverage | panels | weight |
|---|---:|---:|---|---:|
| all on | **$45,407.47** | 1,780 sq ft | 17 wall + 12 gable + 6 tilted + **13 floor + 11 roof** + 4 window + 3 door | 21,174.8 lb |
| roof off | **$36,311.52** | 1,419 | …roof row **gone** | 16,341.1 lb |
| floor + roof off | **$26,644.20** | 1,035 | both deck rows **gone** | 10,790.5 lb |
| openings off | $36,311.52 | 1,419 | **24 wall**, 0 windows, 0 doors | 18,499.4 lb |

**The decks were 41% of a Tiny House quote** — the same shape as Coventry's
51%, on a building a twentieth the size.

### Two numbers worth his eye

1. **Openings off does not lower the price.** $36,311.52 either way. An
   opening panel and a solid one are charged at the same rate per square
   foot, so only a spanning header over a *wide* opening leaves the total —
   and a Tiny House has none. Meanwhile the straw goes **up**, 5,681.8 →
   7,670.9 lb, because a solid panel holds more straw than one with a hole in
   it. **So "no window packages" currently means more material for the same
   money. That is his call to make, not mine.**

2. **Floor-off changes the walls, slightly.** 14 deck seam stations become
   **12**, and 8 opening girts become **0**. Only two seams are lost, not all
   fourteen, because the roof deck lays its module on the floor's own
   stations — twelve survive on the roof's account. Both are honest: a seam
   stud goes where two floor panels meet, and with no floor there is no seam.
   Worth an engineer's eye if the client's own floor lands its seams
   elsewhere.

---

## Where the exclusion is printed

**On the quote, not in the Review Log** — and that was a correction. The
first version pushed these as Review Log entries and they never appeared:
`toReviewLog` keeps only `pending-BI-confirmation`, because that log *is* the
provisional-value inventory. The only way to make them show would have been
to mark a decision the user made as awaiting BI's confirmation, diluting the
one flag that exists for real unknowns.

A scope exclusion is not an unconfirmed value. It is a term of the quote, and
it now prints beside the money it explains, on **both** renderings of the
price (the Price pane and the printed Project Summary).

The old Panelizer note said unchecking *"never deletes anything"*. That
stopped being true the moment these boxes reached the takeoffs, so it was
rewritten rather than left to mislead.

---

## Gates

- **301 test files / 6,039 tests pass** (+36 new).
- `tsc --noEmit` clean in `packages/geometry`, `packages/calc-engine`,
  `packages/panel-catalog`, `apps/web`.
- Every diff surgical; `lineEndings.test.ts` green.
- **The guard found a real leak on its first run**: `openingGirtStations` is
  computed *above* the floor block, so gating the floor block alone left the
  takeoff reporting 3 opening girts on a building with no floor panels. Its
  sibling `seamStationsIn` is filled from *inside* the block and was already
  correct — which is exactly why one of the two was missed.

---

## Still open

- **D2 — the beam pocket and its note.** Bearing form first (studs under each
  LVL + zigzag); it needs no cut. The deliverable is the **dimensioned note**.
- **D3 — the living-room block.** Try `Add Bump-out` first.
- **D4 — the corner-panel aspect ratio.** Every 15½" corner on every building
  is past 3:1. His call.
- **Openings-off pricing** (above): more straw for the same money.
