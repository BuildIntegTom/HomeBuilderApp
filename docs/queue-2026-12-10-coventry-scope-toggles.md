# Coventry follow-ups — his 2026-12-10 answers
## What he decided, what it costs, and the order to build it

---

## A. Decisions he made (no longer open)

**A1. No floor or roof panels on this project.** *"I aim to offer floor and
roof at the end of next year. We can keep defaults for the app as they
are."* — so the **app default stays floor-on/roof-on**; this is a per-project
toggle, not a new default.

**A2. No window or door packages.** *"just walls and beam boxes for this
project."* Openings must toggle off too.

**A3. Off means off.** *"when they are toggled off, they should not be
included in any count nor shown in the model nor shop drawings etc."* —
price, panel count, weight, carbon, materials, shop packet, 3D, exports.
Not a filter at the Price page: a switch upstream of every reader.

**A4. We do not quote the other stud wall.** The 2×6 hybrid is someone
else's. The long faces are not BI's to draw *or* price.

**A5. How the ring beam passes through a panel — ANSWERED.** His call:

> *"we could make a standard panel, and then do panel surgery on it to
> install studs under each lvl and then throw some diagonal bracing zig zag
> to brace the studs. And also we can just cut out the area where the beam
> is supposed to go (and panel surgery the extra posts and diagonals in
> there). Easy to cut with chainsaw, as long as the area of the beam is
> clearly noted — its dimensions and placement."*

Two buildable forms, both starting from a **standard panel**:
- **(i) Bearing form** — studs under each LVL wythe, braced with a zigzag
  diagonal run between them. The panel stays whole.
- **(ii) Pocket form** — the beam's volume is cut out of the straw, with
  posts and diagonals surgered in around the opening.

⚠ **The deliverable is the note, not the geometry.** The beam pocket must
carry **its dimensions and its placement** on the shop drawing, because the
cut is made on site with a chainsaw. A pocket drawn but not dimensioned is
worse than no pocket.

This is the first thing on this project that is **ours to draw** rather than
the engineer's to specify. [[panel-editor-stores-members]] already stores
hand-edited members per panel, and [[roof-zigzag-bracing]] already builds a
zigzag — so both halves exist and want joining.

---

## B. What he asked

**B1. "Does this mean those short panels on the lvl beam cannot be drawn?"**

**No — they draw themselves, today.** Demonstrated on the north wall: with
the ring beam at 98⅛" its top is flush with the 108⅝" storey, so there is
nothing above it. Dropping the beam to 80" immediately produced the row
above — 15.5", 48", 24", 48", each 18⅛" tall — because
`computeWallVerticalBandsForSlot` returns the gaps *around* a beam and the
band above one is just another gap. Screenshot:
`docs/coventry/short-panels-above-beam.jpg`.

So the loft band is a **beam height**, not a second storey. A second storey
is only needed if the loft is a full floor with its own walls.

**B2. "Past the aspect ratio? Like wide vs tall?"**

**Height ÷ width** — `aspectRatio = input.heightIn / input.widthIn`. Past
the limit means **too tall for how narrow it is**, which racks easily.
Larry's limits: ≤ 2.5 standard, 3.0 absolute max.

**N1 is a 15½" corner panel.** 98⅛" tall ÷ 15.5" wide = **6.33:1**. Its
48"-wide neighbours are the same height and come to 2.04:1 — inside the
limit with room to spare. Screenshot: `docs/coventry/n1-aspect-ratio.jpg`.

⚠ **This is not a Coventry problem, it is a corner-panel problem.** Every
15½" corner on every building is past 3:1 at any normal wall height, and
[[corner-panel-is-15-5]] made them 15½" for joint alignment, not for
racking. A plain Tiny House reports 8 of 17. The shear totals have always
counted them at full value — see [[seismic-rating-backwards]].

---

## C. The floor plan — what it takes to draw Coventry properly

**Already done 2026-12-10.** The bay chain measured off the SD sheet is
**13'-4" / 13'-4" / 7'-5" / 24'-3" / 9'-8" = 68'-0"**, so **four**
cross-walls, not two. All four are now drawn — **C, CB, CC, CD** at 13'-4",
26'-8", 34'-1", 58'-4", each 13'-11", each with its own ring beam at 98⅛".

**Coverage 4,227 sq ft, $119,371.40 as drawn.** And the number he reached
for lands exactly:

| wall scope | sq ft | with beams + shop items |
|---|---:|---:|
| **straw walls only (2 ends + 4 cross-walls)** | **810** | **$33,952** |
| + half the hybrid interiors | 1,366 | $47,853 |
| + all of them | 1,922 | $61,754 |

*"should be like 33k or so, or more if ring beams are included"* →
**$33,952, beams included.**

### Still not drawable

1. **The living-room block.** `Add Bump-out` exists and should take it —
   untested on a bar this long. **Try before building anything.**
2. **The toggles (A1–A3).** This is the actual work. See D.
3. **The beam pocket (A5).** Ours to draw.

---

## D. Build order

**D1 — the three toggles.** One `projectScope` switch per family: floor
panels, roof panels, openings. Off must reach **every** reader, which is the
trap: [[export-seam]] says adding a pipeline is two edits and tsc checks
one, and [[3d-member-layer-switches]] is already a worked example of
"thirteen call sites is the failure that hides". Inventory the readers
**first**, with a test that fails when a new one appears.

⚠ Do **not** reuse the 3D layer switches. Those are *drawing only* —
"a hidden board is still fabricated, shipped and billed". This is the
opposite: off means **not built**. Two switches that look alike and mean
opposite things on one screen is a trap worth naming in the UI.

**D2 — the beam pocket and its note.** Form (i) first; it needs no cut.

**D3 — the living-room block**, once D1 means the bump-out is not dragging a
floor and roof behind it.

**D4 — the corner-panel aspect ratio.** Not Coventry-blocking, but it is
now reported on every building and will be asked about. His call, not ours.
