# The ledger key's anchor — option D does not stand up, and why

Raised 2026-12-12, after he chose **D now, C queued**. This document records
what sizing D found, because the finding changes the choice.

---

## The defect, restated

`PanelNumberLedger.codesByKey` maps `family|leaf` to a number, where `leaf` is
the panel's LOCATION name (`N3`) — and that name is **derived every render**
from a per-direction counter in `allPanelInstances`' `pushInstance`. Insert a
panel upstream on the same wall and the series shifts, so the key `…|N3` now
names a different physical panel and hands it a number already stencilled on
another one.

Measured earlier with a throwaway vitest probe: issue `N1..N5` as
`0001..0005`, insert at slot 2, re-stamp — every key still resolves, and the
panel that was `N2` now wears `0003`.

---

## Option D was "freeze the location name at issue". It cannot be one field.

D's whole cheapness was *one optional field on `PanelSlot`, written once at
issue*. That shape is wrong, for three measured reasons.

### 1. ⚠ A SLOT IS NOT A PANEL — one slot yields one, two or three of them

| slot | panels it pushes | names |
|---|---|---|
| `window` / `door` | header **and** sill | 2 (`N4`, `N5` — the plan prints `0018+0019`) |
| any slot under a **Mid-Wall Bond Beam** | one per band | 2–3 |
| a slot on a tall roof-bearing wall | one per course band | 2+ |

A single `issuedName` on the slot has nowhere to put the second and third.
A list would have to be read back in push order, which is the very thing the
banding code is free to change.

### 2. ⚠ GABLE TILES SHARE THE WALL'S NAME SERIES AND HAVE NO SLOT

`pushInstance(direction, wall.id, "gable", …)` uses the **same `direction`**,
so a gable tile takes the next number in that wall's `N` series. But a gable
tile comes from `gableTilesByWallId`, recomputed every render from
`computeGableTiledRow`, and its `slotIndexInWall` is **its index in the gable
row, not in the wall's slot array** — this file's own comments already warn
about that confusion.

So freezing names on wall slots while gable tiles keep deriving theirs makes
the two halves of one series collide: the frozen set holds `N1..N5`, the
gable row derives `N6..N9`, and a newly inserted wall panel asking the counter
for a name gets `N6` — a name a gable tile is already wearing.

### 3. ⚠ IT REACHES ONLY THE WALL PANELS, WHICH ARE A MINORITY

`PanelSlot` is the only per-panel record this app persists. Deck and roof
panel names are built in `deckPanelTakeoff.ts`'s `nameFor` from the planned
run — pure derivation from the footprint, no stored object anywhere. On the
counts this repo records, slot-backed wall panels are roughly a third of a
building (`51 wall + 30 floor + 40 ring roof + …`; the Tiny House's 19 wall
against 14 gable + 12 roof + its floor).

A fix that stops wall numbers migrating and leaves deck, roof and gable
numbers migrating is **better than today and not a fix** — and it is the kind
of partial coverage nobody remembers a year later.

⚠ Option **A** (an opaque `panelUid` minted at slot birth) has reasons 2 and 3
in full, and dodges only reason 1 — a uid plus the index within the slot is a
stable sub-key. It is better than D on the mechanism and it is still a wall-
panels-only fix.

---

## What sizing it turned up instead: the question underneath

Both A and D assume **a number belongs to a POSITION**: `0003` is the third
panel along the north wall, and the job of the ledger is to remember which
position that is.

The alternative is that **a number belongs to a PART**: `0003` is a specific
physical panel of a specific spec, sitting in the yard, and which *slot* it
ends up in is the install sequence's business.

That second reading makes the whole problem much smaller, because
`ExportableAssembly` already carries everything needed to say what a part IS —
`panelType`, `typeName`, `widthIn`, `heightIn`, `depthIn`, and (since
2026-12-12) `instanceStoryIndices`. An assembly is by definition a group of
**identical** copies.

So under the part reading:

- A number is issued against an assembly's spec, not against a name.
- Copies within one spec group are interchangeable by construction, so an
  insertion upstream reshuffles which *position* each number sits at — and
  that is harmless, because the positions want the same part.
- The only events that need reporting are **a spec group gaining a copy** (the
  new copy awaits a number) and **losing one** (a number retires) — which is
  exactly the `awaiting` / `retired` pair `panelNumbering` already returns.
- It needs **no new per-panel identity at all**, so it covers walls, gable
  tiles, decks, roofs and beams with one mechanism.
- It is purely additive to the ledger, so every project file already written
  keeps resolving.

⚠ **What it costs:** the number→position mapping is allowed to move between
issues. A crew that wrote "0003 goes at the north wall's third bay" on a
clipboard would be wrong after a revision; a crew reading the current drawing
would not. And the install STEP moves, which it always did.

⚠ **This is not option C, it is cheaper than C.** C was "freeze a full
geometric snapshot and reconcile it" — a real matcher on positions. The part
reading needs no matcher: the spec IS the key.

---

## Open, and it is his

**Does a panel number name a position in the building, or a part in the yard?**

- *A position* → the fix is per-slot identity (A, not D), it only reaches wall
  panels, and deck/roof/gable numbers need a second mechanism later.
- *A part* → one mechanism covers everything, no new field, old files
  unaffected, and the price is that a number may move to a different bay of
  the same spec after a revision.

Recorded in `docs/open-questions-for-tommy.md`.
