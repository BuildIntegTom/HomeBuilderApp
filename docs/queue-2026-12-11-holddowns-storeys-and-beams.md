# 2026-12-11 — hold-downs that know about storeys, beams, and the foundation

> *"Can we adjust the engineering rules for hold Downs and uplift and all that
> stuff that you're talking about here to accommodate second story and beams and
> all this. It should all make sense and be exportable as far as engineering prep
> work exports. I would like to continue to work towards being able to build this
> project within the app as best we can."* — Tommy

## What he got

### 1. The sheet — the half of the ask that did not exist at all

`Hold-Downs & Uplift` is now a **formal document**, so **Export PDF carries it**
(a two-storey Four-plex went from 76 pages to 79). Before today the entire
hold-down feature reached exactly one reader: a Review Log entry. The Review
Log is not a formal document, so none of it was in any export — his
*"exportable as far as engineering prep work exports"* was pointing straight at
that.

The sheet carries:

- every tied wall segment on **every storey**: `b`, `h/b`, the base lever arm
  `H/b`, gross uplift, `0.3 D`, net, net counting load from above, and whether
  its chord reaches the foundation;
- the `Fc⊥` bearing allowable for a panel's top plate, with its full derivation
  rows and their provenance tags;
- what this app models arriving on each segment from the storey above, as a
  percentage of that allowable;
- the refusals, stated plainly — no lateral load is modelled, so every uplift
  figure is per 1,000 lb of shear; the decks hold nothing down; the aspect
  limits are nobody's yet.

### 2. Every storey, and what bears on each one

| | before | now |
|---|---|---|
| storeys checked | ground only | **all of them** |
| a two-storey building's dead-load relief | **zero everywhere** (a guard) | its own weight per storey |
| lever arm | stopped at the storey ceiling | **down to the foundation** |
| load from above | not modelled | a second, less conservative answer |
| a wall drawn but not supplied | still got a pre-spec | **excluded** |
| a beam over the segment | not mentioned | named in the note |

Two new things it can say that it could not before:

- **`baseAspectRatio`** — an upper-storey segment's lever arm to the foundation
  chord. Pure geometry; no vertical load distribution is invented.
- **`continuousToBase`** — whether **one** segment below carries the same
  stretch of wall. Two piers either side of an opening do **not** between them
  make a chord, and that case gets its own Review Log entry, because it is a
  load path this app cannot follow rather than a ratio somebody may accept.

⚠ Segments are compared across storeys **in inches** (`startIn`/`endIn`), never
by slot index — the two storeys tile independently, so `slots 2–5` is two
different stretches of wall.

### 3. `Fc⊥` — the gap that had been open since 2026-12-09

`packages/calc-engine/src/bearingPerpendicular.ts`. SPF `Fc⊥` is **425 psi**
against the **1150 psi** `Fc` the rest of the app's estimates use — 2.7x weaker,
and it is the stress a second storey introduces. `Cb` per NDS 3.10.4, and
**no `CD` at all**: NDS Table 4.3.1 excludes `Fc⊥` from load duration, so the
1.6 this project's fastener schedule runs at must not be carried here. That
trap is named in the note and in the rows.

A panel's top is **two 2x4s laid flat** = 7in of bearing, so **35,700 lb per
lineal foot**. A continuous run is never what governs; a point seat is. ⚠ **The
seat inventory is the open half** — the app does not yet list where a beam end
lands on a short stretch of plate.

## Two defects the browser found that no gate could

1. **A wall built taller than its storey was overturning at its storey's
   height.** A dividing wall carrying the roof is built up to it, so the
   Four-plex's second-storey `CTR` is a 20ft element standing on a 10ft storey.
   It read **h/b 1.25 where its geometry says 2.75** — every uplift on that row
   understated by half — while the dead load beside it was already right,
   because that comes from the instances. A row whose weight knew and whose
   height did not. Fixed: it reads `roofBearingModel`, the same source
   `strawWeight` uses.
2. **The `Cb` note explained the wrong clause.** A 12in bearing produces
   `Cb = 1.0` because it is long, not because it is near a member's end — and
   the note said the latter. Now branched on which rule actually applied, with
   all three branches pinned by a test.

Plus three JSX leading-space traps (`A segmentis`, `1150psi`,
`applied.NDS`) — the trap this repo has hit before, caught only by reading the
rendered text.

## ⚠⚠ Measured, and NOT fixed: a second storey has no shop drawings

Pressing **Add Second Story** on a 36x36 Duplex:

| | one storey | two storeys |
|---|---|---|
| panels | 220 | **292** (+61 wall) |
| price | $166,460 | **$227,068** |
| **Export CSV groups** | **75** | **66** |

Sixty-one panels and sixty thousand dollars, and the drawing count went **down**.
`shopDrawings` read the ground storey's instances only, and `panelSheets`,
`exportableAssemblies`, `panelNumbers` and `installSequence` all hang off it.

**Half fixed today**: `shopDrawingsByStory` is per storey (that is what gives
the hold-down its real per-storey dead load), with `shopDrawings` =
entry 0 so every existing reader is byte-identical.

**Not fixed**: the sheets still read entry 0. Pointing them at every storey
needs a decision that is **his**: today both storeys name panels `N1`, `N2`, …
from the same series, so a two-storey building already has two panels called
`N3`. No hyphen is available. Storey prefix (`2N3`), suffix letter, or a
separate series — a stencil question, not a code question.

## Gates

| gate | result |
|---|---|
| `tsc` — `apps/web` | clean |
| `tsc` — `packages/geometry` | clean |
| full vitest | **308 files, 6,145 tests passed** |
| lint (`page.tsx`) | **125 vs HEAD's 123 — the same 125 the per-wall-scope stride already recorded, so this stride is ZERO.** pmm 91→93, every correctness rule byte-identical |
| browser | verified on a two-storey Four-plex; the two defects above came out of it |

## Still open

- the **seat inventory** for `Fc⊥` — where a beam end actually lands on a plate;
- **shop drawings for every storey**, blocked on the panel-naming call;
- the one question for **Larry**: is the `h/b` limit per panel or per tied
  segment?
- Coventry's **120'-¾" TO BEAM** upper ring beam is still unplaced.
