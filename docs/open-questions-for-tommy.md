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

- [ ] **Shipping bundles: is a bundle three panels deep?** Your 2026-11-04
      interview item.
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

## The truck's install order is not the app's install order (2026-12-14)

Found while building the bundles. There are **two orders** in this app and they
do not agree:

| | `computeInstallSequence` | `computePanelLoadOrder` |
| --- | --- | --- |
| used by | numbering, fabrication sheets, bundles | the truck loading + 3D truck view |
| ring walk | interior → exterior (your 2026-12-12 answer) | exterior → interior (the old reading) |
| phases | floor, wall, roof bearing, roof | none — wall panels only |
| storeys | all of them | ground only |
| decks | yes | **not at all** |

So the shop is told one order and the trailer is packed in another, and the
trailer is packed without any floor or roof deck panels in it.

**Nothing was changed about it in this stride** — reconciling them means
deciding whether the trailer should simply be loaded in install order (which is
what the bundles already are), and that changes truck counts and therefore the
shipping figure. Your call.

### Two smaller ones from the same stride

- **Should a trailer stack round DOWN to a whole number of bundles**, so a
  strap is never split across two stacks? A 5-panel bundle in a 6-panel stack
  currently is. It costs trucks.
- **The bundle height does not persist** with a project (same as the truck bed
  and the miles). Reopening comes back at 3. Want it saved?

## Does a bundle want a panel-COUNT cap as well as a layer cap? (2026-12-14)

Measured on the Tiny House at your default of 3 layers: **20 bundles, holding
between 1 and 12 panels each.** The 12 is not a bug — every one of those parts
is genuinely small, and it is your own *"or more if multiple small panels take
the place of a full sized panel"* doing exactly what you asked. Bundle 13 holds:

| | |
| --- | --- |
| 1 | safety-gap strip (3/4in) |
| 7 | gable ends, 1'9½" to 4'11⅛" |
| 1 | sill, 2'8" |
| 1 | header, 3'4" |
| 2 | more gable ends |

That is one strap with twelve parts in it. It is all one phase and one storey,
so it is a real shop day — but it is twelve pieces, not three.

⚠ **And the honest limit of the rule:** a layer fills by *face area*, so four
gable ends of mixed widths pass the test without necessarily tessellating into
one 4x8 footprint. The app says so in the Shipping panel, in those words — it
is a capacity, not a packing plan.

**The question:** do you want a second cap — say "no more than N parts in a
strap regardless of area" — or is a twelve-part strap of short gable ends
exactly right? It is one line either way, and I did not guess.
