# Coventry — main bar
## Building Integrity proposal, drawn 2026-12-10

**Status: Fabricator proposal — Building Integrity. Not yet engineer-stamped;
do not construct from this document alone.**

---

## 1. What is drawn

| | |
|---|---|
| Footprint | **68'-0" × 16'-6"** (the main bar) |
| Panel thickness | **15½"** — your call, architect agreed |
| Wall height | **9'-0⅝"** |
| Straw cross-walls | **C** at 13'-4", **CB** at 26'-8" from the west — 13'-11" each |
| Ring beam | **Box Beam** — two 9×2 LVLs with ¾" plywood top and bottom caps, **10½"** assembly, bottom at **98⅛"** so its top is flush with the loft floor |
| Roof | shed, 4:12 (the app's form, **not** Coventry's asymmetric 12:12 / 7.5:12) |
| Panels | 141 — 51 wall, 14 gable, 35 floor, 33 roof, 3 window header/sill pairs, 2 door headers |
| Ring beams | **all six walls** — N, E, S, W and both cross-walls — bottom at 98⅛" |
| Coverage as drawn | **4,000 sq ft** |

The ring beam is what makes this drawable at all. Balloon-framing with a
short loft and ledgers has no representation in the app; a perimeter ring
beam is the Box Beam the app already builds, so choosing it turned the
question from "can we draw this" into "where does the beam sit".

---

## 2. Why the app said six figures — and why that is not the quote

**As drawn, with all six ring beams: $112,143.50.**

The app prices **everything it draws** at the flat $25/sq ft. On this
building that includes a floor deck and a roof deck that Building Integrity
is not supplying.

Derived from the app's own rule — *"floor and roof panels by what they
cover, a roof up its real slope"* — against an exact 68 × 16.5 footprint and
a 4:12 shed:

| bucket | sq ft | at $25 |
|---|---:|---:|
| floor deck (= the footprint) | 1,122.0 | **$28,050** |
| roof deck (footprint × 1.05409) | 1,182.7 | **$29,567** |
| walls + gable + openings | 1,695.3 | $42,383 |
| **coverage total** | **4,000.0** | **$100,000** |
| shop items, ring beams included | — | $12,143.50 |

**The floor and roof decks are $57,617 — 51% of the price.** They are the
whole of the gap between the app's number and yours.

## 3. The scope that matches what BI sells

Of the 1,695 sq ft of wall, the two **long faces are 1,112 sq ft** — and on
the real drawing those are glazing in the 2×6 hybrid, not straw. What is
unambiguously BI's is the two end walls plus the two straw cross-walls:
**583 sq ft**.

Your own reading — *"like 1200 sq ft of wall coverage… should be like 33k or
so, or more if ring beams are included"* — sits between those two, and it
lands almost exactly on **half the hybrid-wall interiors being filled with
straw**, which is the *"some or most of the interior areas of the wall
(insideeeee the hybrid 2×6 wall)"* you raised:

| wall scope | sq ft | walls | **with ring beams + shop items** |
|---|---:|---:|---:|
| straw walls only (ends + cross-walls) | 583 | $14,581 | **$26,724** |
| **+ half the hybrid interiors** | **1,139** | **$28,482** | **$40,625** |
| + all the hybrid interiors | 1,695 | $42,383 | $54,526 |

Your 1,200 sq ft → the middle row's 1,139. Your $33k → its $28,482. Your
"or more if ring beams are included" → **$40,625**.

**You were right and the app agrees.** The six-figure number was floor and
roof. What is still missing from the middle row is the cross-walls at 34'-1"
and 58'-4" and the living-room block — draw those and it climbs toward your
$33k of wall on its own.

### The ring beams

**$10,190.32** for 196.83 ft of wall at a 10½" box-beam assembly — **172.2
sq ft of beam face, $59.17 per sq ft, 2.37× the panel rate.** Beams are shop
items priced off their own stock at material × 2.2, not by area, so the LVL
is paid for as LVL. That answers *"hopefully they are more than 28/sq ft"* —
they are, by more than double.

---

## 4. A pricing defect found and fixed in the course of this

Wall coverage was charged at the **storey** height for every slot, and the
beam was then charged **again** as a shop item — so a ring beam's own 10½"
band was paid for twice. On this building, **measured**: the identical model priced **$116,443.50**
before the fix and **$112,143.50** after — **$4,300.00**, 172 sq ft of beam
face that was being paid for twice.

The symptom in one line: adding six ring beams used to move the panel weight
(7,520.1 lb → 7,412.1 lb — the panels really did get shorter) and leave the
billed area at 4,172 sq ft, unmoved. It now falls to 4,000 sq ft, and the
first beam alone took 62 sq ft out — which is the 68ft north wall *plus both
corner return legs* at a 10½" band, so the corner's own copy of the bug went
with it.

Fixed. `builtPanelHeightInForSlot` now gives the price each slot's **built**
height, taken from the joined beam-and-header band geometry (a spanning
header shortens panels exactly as a beam does, and is billed separately too).
A wall with no beam and no header returns the storey height by the same
arithmetic, so no existing quote drifts. Eight tests.

---

## 5. What is NOT in this drawing — read before sending

1. **No second storey.** The main bar is drawn as one storey. The upper ring
   beam at 120'-¾" TO BEAM is not placed.
2. **The roof is the app's shed, not Coventry's.** The real roof is
   asymmetric 12:12 / 7.5:12.
3. **The long faces are tiled as solid straw.** They are glazing plus 2×6
   hybrid on the real plan. The quote above removes them; the *drawing* does
   not.
4. **Only two cross-walls.** The real plan also has them at 34'-1" and
   58'-4", and the living-room block is not drawn. Adding those raises the
   number.
5. **The floor and roof decks remain in the model.** The floor control is a
   type picker with no "none", so they are quoted as separable options above
   rather than deleted from the drawing. If BI is never to quote them, that
   picker needs an off.
6. **How the beam is carried through a panel is inferred, not engineered.**
   Where the ring beam passes a panel, and what carries it there, is for the
   client's engineers. Flagged, not answered.
7. **Hold-down pre-spec is Larry's limits, not BI's.** On this building **13
   of 51 wall panels** are past the aspect-ratio limit — 12 past the 3:1
   maximum. Worst is N1 at **7.01:1**, end uplift **7,008 lb** before dead
   load, **6,938 lb** after 0.6 × the panel's own 233 lb. Those are
   coefficients to hand an engineer, not a specified device.

---

## 6. Making it a cloud proposal

The app's Proposals folder is a **cloud** folder under Building Integrity,
and saving there needs your sign-in. The editor is set to the Fabricator
role, which stamps the document as above. **Signing in and saving to
Proposals is yours to do** — I don't connect to the live project.
