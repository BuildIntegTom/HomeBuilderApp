# D2 — the beam pocket, built (2026-12-10)

> *"we could make a standard panel, and then do panel surgery on it to install
> studs under each lvl and then throw some diagonal bracing zig zag to brace
> the studs. And also we can just cut out the area where the beam is supposed
> to go ... Easy to cut with chainsaw, as long as the area of the beam is
> clearly noted — its dimensions and placement."*

## Both of your answers turned out to need no new wood

**Bearing studs — you chose "at the panel edges only."** Measured straight
after: every panel this app builds already has four full-height corner studs —
`stud_corner_1`/`_2` on the exterior wythe, `_3`/`_4` on the interior — one per
wythe at each edge, on braced and plain panels alike. That *is* the form you
picked, already built. **Nothing was added.**

`planSeamStuds` had been saying the same thing for a different reason since it
was written: it refuses a stud inside an end post because *"the panel joint
carries it."*

**Pocket — you chose "note only, keep the bands."** No new geometry there
either.

So D2 came down to one sentence landing on the right sheets, which is the
thing you actually named as the deliverable.

## What a sheet now says

A Box Beam at 60in on a Tiny House south wall, read off the live shop drawing:

```
S13: BEAM POCKET — CUT ON SITE
     Pocket:    15-1/2in deep (full wall thickness) × 10-1/2in high
     Underside: 60in above this storey's floor
     Top:       70-1/2in above this storey's floor
     Runs:      the full 48in width of this panel, edge to edge
     Bearing:   this panel's own four corner studs — one per wythe at each
                edge. No extra studs are added.
     ⚠ Cut to the beam the engineer specifies, not to this opening: these are
       the dimensions the app reserved.
```

Nine panels on that wall carry it, each with its own width — 48in, 46-1/2in,
16-1/4in, 15-1/2in.

## Decisions inside it worth knowing about

- **The note says what CARRIES the beam, not only where the hole is.** A crew
  told to cut but not told what holds the load above the cut has half a
  drawing.
- **Keyed by panel NAME, not by sheet.** A sheet covers every physically
  identical panel, so a per-sheet note would be wrong the moment two copies of
  one panel sat under beams at different heights.
- **It goes on the panel BELOW the beam.** That is the one whose corner studs
  carry it and the one a crew is standing at. A panel sitting on top of a beam
  bears on it and has nothing to cut.
- **Beams are read in height order, not the order you added them.** A wall
  built top-first would otherwise hand each panel the other's dimensions — and
  both notes would look perfectly plausible on paper.
- **No beam index on the note.** The first draft carried one, taken from the
  order beams were added; a test comparing a wall built top-first against the
  same wall built bottom-first caught it. Same building, same dimensions,
  different numbers. A pocket is identified by the height of its underside.

## Two defects the browser caught that 24 unit tests could not

Both found by reading the real sheet, and in both the note itself was correct:

1. **It went onto a safety gap.** `S5` was told to cut a beam pocket "the full
   3/4in width of this panel" — a 3/4in spacer with no corner studs to bear
   anything, and nobody chainsaws three quarters of an inch. Your 2026-11-14
   rule (*"simply doesn't count as a panel"*) now gates it.
2. **`0.75` printed as `0-3/4in`.** No tape measure or cut list writes that.

Neither was expressible as a wrong number, which is why the tests passed.

## Gates

- 302 test files / 6,065 tests pass (+24 new).
- `tsc --noEmit` clean in `packages/geometry` and `apps/web`.
- Lint on `page.tsx`: HEAD baseline 123. [running at time of writing]

## Still yours

- **D4 — corner-panel aspect ratio.** Every 15.5in corner panel is past the
  3:1 limit from Larry's K-panel work. Untouched.
- **D3 — the living-room block.** Measured as viable (`Add Bump-out` keeps all
  four interior walls at exact stations); the actual Coventry drawing is not
  done.
