# Open questions — yours to answer

Started 2026-12-09, at his *"let's flag the still mine things for later."*

**What belongs here:** a decision that is a BUILDING decision, a money
decision, or a preference — something no amount of reading the code or the
drawings can settle. Not bugs, not my own cleanups, not anything I can
measure my way out of.

⚠ **This is a working list, not a complete audit.** It was seeded from the
last few weeks of queue work and from memory. Older queue documents
(`plan-2026-10-31-queue.md`, `queue-2026-11-05-status.md`,
`queue-2026-11-26-template-readiness.md`) still hold open items that have not
been pulled forward; each line below names its own source so the full context
is one hop away. When one is answered, strike it here AND in its source.

---

## A. Raised in the last two weeks

- [ ] **The wedge under a square-topped gable tile.** The raked truss plate's
      upper 2x4 stands **3.241in clear** of the two tiles the dive gate
      refuses. Either something packs that wedge, or those two tiles get their
      bevel some other way.
      → `docs/queue-2026-12-07-raked-truss-plate.md`, [[dive-gate-reads-depth-faces]]

- [ ] **One of two boards in the same slot gets dropped — 6 verticals or 5?**
      Your 2026-12-05 call resolved the optional nailer against the centre
      stud; the count itself is still open.
      → [[optional-nailer-yields-to-centre-stud]]

- [ ] **Should "with nailer" and "bare standard" stay distinct at 48in?**
      They are two shop items today for what may be one panel.
      → [[optional-nailer-yields-to-centre-stud]]

- [ ] **Which opening does a shrink drop?** A resize that shortens a wall past
      its openings has to pick one. The app no longer builds *only* the
      windows (fixed), but the choice of victim is still arbitrary.
      → [[resize-is-not-a-stop]]

- [ ] **Two small octagon panels become safety-gap fillers.** Acceptable, or
      should the tiler do something else with them?
      → [[safety-gap-not-a-panel]]

- [ ] **Does the level truss plate's pair of flat 2x4s carry a ring roof
      joist reaction at 19.2in centres?** Two 2x4s laid flat is a weak
      bending section and nothing has checked it.
      → [[truss-plate-two-2x4s]], [[ring-joists-cannot-align]]

- [ ] **The straw press: the 14in platen face.** The last open dimension on
      Larry's press/platen design.
      → `docs/straw-press-table-2026-12-04.md`, [[straw-press-table]]

## B. Older, still waiting

- [ ] **Lime binder: 15% of the lime volume, or 7.5%?** Your rule and your
      worked example disagree by a factor of two — 3 quarts per 5 gal, or 1.5.
      15% is what is encoded, `pending-BI-confirmation`. No real job should be
      priced off it until you say.
      → `docs/queue-2026-11-26-template-readiness.md`

- [ ] **Ring girts and diagonal braces collide.** Three ways out, none taken:
      anchor braces on the nearest ring / keep rings off the braced wythe /
      notch (which this app does nowhere else).
      → `docs/plan-2026-10-31-queue.md`

- [ ] **The wall-top gap over a jog** on a bump-in / bump-out roof.
      → [[bump-in-bump-out-roof]]

- [ ] **A ring roof panel is cut square at both ends** — no plumb cut, no
      level bearing seat, no eave cap. It bears on a line. The heights are
      right; the two cuts are missing.
      → `docs/queue-2026-11-26-template-readiness.md`

- [ ] **Nothing resists racking in the plane of a ring roof**, and a ring roof
      has no pitch control of its own (everything above is drawn at the
      catalog 4:12).
      → `docs/queue-2026-11-26-template-readiness.md`

- [ ] **The eave bird's mouth is cut on one plane where the true cut turns a
      corner** — five corners in section, drawn as a four-cornered quad. It
      errs short, never long, so nothing overlaps; widening that member type
      to an n-gon is its own build.
      → `docs/queue-2026-11-26-template-readiness.md`

- [ ] **Buck windows** — flagged with no spec behind it. What is one?
      → [[buck-window-design-option-flagged]]

- [x] ~~**Shipping bundles: is a bundle three panels deep?**~~ ANSWERED
      2026-12-13: 3 by default, 3–8 on a dial, same height for floors, walls
      and roof. Built 2026-12-13–14, and the trailer is loaded from them.
      → [[shipping-bundle-three-deep]]

- [ ] **Truck-bed dimensions are placeholders** and the packing rule is not
      yours yet.
      → [[shipping-feature-pending-bi-confirmation]]

- [ ] **Plaster Master's material and labour dollar defaults** are researched,
      not confirmed.
      → [[plaster-master-pending-bi-confirmation]]

- [ ] **Two panels still both read `N3` — one on each floor.** 2026-12-12's
      numbering makes the four-digit NUMBER the identity, so they have
      distinct numbers (0055 and 0187 on the Four-plex) and the shop sheet
      tags the upper one `N4 2F`. ⚠ But the PLAN and ELEVATION drawings label
      by location, so a second-storey plan shows the same `N3` as the ground
      one. Should those drawings carry the storey too, or is the view you are
      already in enough?
      → `docs/queue-2026-12-12-one-number-every-storey.md`

- [ ] **Does a panel number name a POSITION in the building, or a PART in the
      yard?** The number ledger is keyed on the panel's derived location name,
      so inserting a panel upstream on a wall hands an already-stencilled
      number to a different panel. Sizing the cheap fix (freeze the location
      name at issue) found it cannot work: one slot yields two or three panels
      when it holds a window or sits under a bond beam, gable tiles share the
      wall's name series and have no slot at all, and slot-backed wall panels
      are only about a third of a building. If a number names a **part**
      instead, the spec an assembly already carries IS the key — one
      mechanism for walls, gables, decks and roofs, no new field, old project
      files unaffected — and the price is that a number may move to a
      different bay of the same spec after a revision.
      → `docs/queue-2026-12-12-ledger-key-anchor.md`

## C. Noted in passing — probably mine, flagged so you can overrule

- [ ] The level truss plate **installs before** the gable row in the shop
      packet, though it physically sits under it. One `roof-bearing` phase
      covers both. → [[shop-packet-install-order]]

## ~~The truck's install order is not the app's install order~~ ANSWERED 2026-12-14

> *"I am not tied to how the app has previously bundled up/stacked panels —
> what we are doing now should change shipping arrangements because shipping is
> based on bundles and we just defined bundles."*

Built the same day. The trailer is loaded from the bundles, which come from
`computeInstallSequence`, so there is one order now. `computePanelLoadOrder`
and `partitionLongHeaders` are no longer called from the app.

⚠ **Your truck count went up, and it should have.** A Tiny House went from
2 trucks to 3 — because eleven of its twenty-one bundles are floor decks, roof
decks and beams that *were never on a truck at all before*. The old figure was
not a better price, it was a short load.

### Two smaller ones from the same stride

- [x] ~~**Should a trailer stack round DOWN to a whole number of bundles?**~~
      Moot: it now stacks whole bundles only, and a strap is never split.
- [ ] **The bundle height does not persist** with a project (same as the truck
      bed and the miles). Reopening comes back at 3. Want it saved?

## ~~Does a bundle want a panel-COUNT cap as well as a layer cap?~~ ANSWERED 2026-12-14

> *"No cap, as the kids say, for #1. I would like bundles to be as dense as
> reasonably doable."*

No cap. Nothing to build — the layer-area rule was already the only limit.
The Shipping panel now prints your sentence, so nobody adds one later by
accident.

⚠ The honest limit of the rule still stands and is still printed there: a
layer fills by *face area*, so four gable ends of mixed widths pass the test
without necessarily tessellating into one 4x8 footprint. It is a capacity, not
a packing plan, and the shop lays the layer out.

## Bundle height applies to every phase alike (2026-12-14) — no question left

> *"I like the options of 3-8 tall bundles because I am aware that the thickness
> can change. For now we can assume floors walls and roof should be treated
> equally as far as bundle height."*

That is what the dial already did: one height, every phase. Recorded here
because the *"for now"* is a real hinge — if a floor deck ever wants its own
height, it is a per-phase map in `computePanelBundles`, not a rewrite.
