# Editing floor and roof panels: voids and bracing patterns

Queued on his 2026-12-13 request: "It would be nice to edit roof and floors
though for adding void spaces and articulating bracing patterns."

## Why this is not the same as wall editing

Floor and roof panels have **no slots**. `planFloorRoofPanelRun` in
`apps/web/app/deckPanelTakeoff.ts` produces an ordered run along the deck and
names each entry in `nameFor`; nothing per-panel is persisted, which is why a
redraw re-derives the whole deck. Wall panels have `PanelSlot`, the only
per-panel record in a project file, and that is what the right-click menu,
retyping, bracing decisions and openings all act on.

So this request is really: **give decks the per-panel record that walls
already have**, without making a deck behave like a wall run.

## The two asks

1. **Void spaces.** A hole in a deck — a stair opening, a chase, a skylight
   well, a chimney. Today a deck is cut only to the footprint
   (`deck_cut_to_footprint`); nothing can punch a hole inside it. Needs:
   a void region, the panels it intersects re-planned around it, trimmer and
   header framing at its edge, and the void excluded from square footage and
   price.
2. **Articulating bracing patterns.** Roof zigzag bracing is automatic
   (`roof_zigzag_bracing`, built 2026-11-22). This asks for it to be editable
   per panel or per run, the way wall bracing became editable at B15/B19.

## Known dependencies

- A deck panel has no stored identity, so any per-panel edit needs the same
  anchor question as the panel number — see
  `docs/queue-2026-12-12-ledger-key-anchor.md`.
- Deck safety gaps, opening girts under jack studs, and girt-dodges-the-brace
  all already move deck framing; a void must compose with those, not replace
  them.
- `no_overlapping_members` applies: a void's trimmers must not collide with
  the girts and blocking already placed.

## Not started. No design decisions taken.
