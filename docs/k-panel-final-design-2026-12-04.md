# Larry's K panel — the final design, and what it changes here

**Arrived 2026-12-04**, four files from Larry (engineer of record, licensed PE),
covering the 2026-11-23/24 continuation of the conversation whose first half is
already in this repo. This is the **reading**; the files themselves are the
source of record.

| file in `docs/` | what it is |
|---|---|
| `K_Panel_Design_Conversation_Record-2026-12-04.docx` (+ `.txt`) | Larry's own chronological record of the whole conversation, 10 sections |
| `K_Panel_Design_Summary-2026-12-04.xlsx` (+ `.txt`) | the live design table — Capacity, Panels required, Hold-downs, Design notes |
| `K_Panel_Drawings-2026-12-04.pdf` | 13 sheets: K8/K9/K10 elevations, plates in place, flat patterns, construction notes |
| `Straw_Press_Table_Design-2026-12-04.odt` (+ `.txt`) | **not a K panel document** — the straw press platen and drive. See `straw-press-table-2026-12-04.md` |

Read with: `k-panel-implications-2026-11-23.md` (the first reading, still
mostly current) and `screw-connection-2026-11-24.md` (the running note, where
the screw half of this went).

⚠ The `.docx`, `.xlsx` and `.odt` have `.txt` companions so they are greppable.
**The drawings PDF has none** — it is a browser print with subset fonts, and the
text comes out of it corrupted (`n`→`¼`, `1`→`•`). Everything quoted from it
below was read by eye and cross-checked against the spreadsheet. The flat-pattern
hole coordinates on sheets 4, 8 and 13 did not extract at all; they live in the
six DXF files, which **have not been sent to this repo**.

---

## What this supersedes in the existing record

Larry says so himself, in his own Deliverables table:

| superseded | by |
|---|---|
| the **K-Panel Design Table** doc (47½in panels at every height, chords 3½in **in plane**, SPF plates) | the three-type K8/K9/K10 design below |
| the **P1 / P2 plate DXFs** (P1 was short of chord and plate nails) | K8-C/M, K9-C/M, K10-C/M — six parts |

And two things in **our own** notes are now resolved or wrong:

- ⚠ **`k-panel-larry-discussion` memory and the first digest both record the
  plate count as ambiguous** — *"he says the 16 ga plates go on the INSIDE as
  well as the outside (6 plates/panel or 12 — ambiguous, ask him)"*. **Answered:
  6 per panel.** Four corner plates and two mid-height plates, on the **outer
  face of each frame** (there are two frames, one near each face of the panel,
  so "outer face of each frame" means the two faces that look out of the straw,
  not the two faces of the wall). The corner plate goes face-up at the top
  corner and **the same part flipped over** at the bottom corner.
- ⚠⚠ **The first digest frames `47.5in × 14in` as a conflict with the app's
  `48 × 15.5`. That should stop being repeated, and for a better reason than I
  first wrote.** `looseDensePackThicknessOptionsIn` is `[14, 15.5, 15.75]`, so 14in
  is already one of the app's three options — but the sharper point is in the
  default's own note: **`15.5" (14" + one 2x4) is the temp. standard`.** The app's
  15.5 *is* 14 plus a 2×4. So Larry's 14in may be the same 14in this app is built
  around, in a different role — his panel's overall thickness against the app's
  straw cavity — rather than a different number. **That is a question for him, not
  a discrepancy to reconcile**, and the press-table document asks it from the other
  end: its platen face is also 14in. Only the **width** is a difference this
  reading can settle, and section 5 below is about that.

Larry also repeats twice in the earlier material that he was *"still not happy
with the results."* He does not say that here. This design is handed over as
**Preliminary, for prototype and testing** (the drawings' own status block).

---

## 1. The design, in one table

Three panel types, one per wall height. Two 2×4 SPF No. 2 frames per panel, one
near each face, each carrying half the shear.

| | **K8** | **K9** | **K10** |
|---|---|---|---|
| wall height | 8 ft | 9 ft | 10 ft |
| panel width | 36 in | 36 in | 47½ in |
| diagonals braced? | no | no | **yes, at the spreaders** |
| allowable shear, end / side | 1,730 / 1,730 lb | 1,360 / 1,360 lb | 2,130 / 1,870 lb |
| per foot of wall | 577 / 577 plf | 453 / 453 plf | 538 / 472 plf |
| **governs** | diagonal buckling | diagonal buckling | **chord bearing on the SP plate** |
| aspect ratio h/b | 2.67 | **3.00** | 2.53 |
| frame height below the LVL | 94¾ in | 106¾ in | 118¾ in |
| diagonal angle, node to node | 53.3°, 57.7 in | 56.6°, 62.6 in | 51.7°, 74.2 in |
| stiffness, panel only | 6,400 lb/in | 4,640 lb/in | 6,690 lb/in |
| drift at allowable (incl. ⅛in hold-down slip) | 0.62 in | 0.68 in | 0.64 in |
| corner plate, ×4 | K8-C 10½ × 9 9/16 in, 22 holes | K9-C 9 × 8 15/16 in, 18 holes | K10-C 12 1/16 × 10 7/16 in, 25 holes |
| mid-height plate, ×2 | K8-M 8 5/8 × 19 5/16 in, 32 holes | K9-M 7½ × 18 1/8 in, 26 holes | K10-M 9 1/16 × 19 15/16 in, 36 holes |
| corner nails per frame: diagonal / chord / plate | 9 / 7 / 6 | 7 / 6 / 5 | 10 / 8 / 7 |
| mid nails per frame: each diagonal / chord | 9 / 14 | 7 / 12 | 10 / 16 |
| LVL screws per panel (5/16 × 4in GRK RSS) | 6 | 5 | 8 |

**Members.** Chords 2×4 SPF No. 2, **1½in on the panel face**, 3½in through the
wall. Diagonals 2×4 SPF No. 2, **3½in in the plane of the wall**, K layout from
both left corners to mid-height of the right chord, ends cut to bear tightly
(1/32in max gap). Spreaders 2×6 at 36, 72 and 108in, 5½in through the wall.
Top and bottom: **flat 2×4 Southern pine No. 2 plus a ¾in plywood skin, 2¼in
total.** LVL top plate installed in the field. One hold-down at each chord,
mounted above the bottom corner plate or on the chord's cavity face.

**Plates and fasteners.** 16 ga (0.0598in base) ASTM A653 SS Grade 33 minimum,
G185. Laser or punch from the DXF; 11/64in holes; deburr. Fasteners
**0.148 × 1½in galvanized connector nails in every hole**, or **#10 × 1½in
connector screws one-for-one** (184 lb vs 178 lb into SPF — Larry's own
comparison). Chord groups two staggered rows ½in from each edge at 1½in per row;
plate groups one centred row; diagonal groups two rows. Predrill 7/64in in the
1½in faces.

---

## 2. The demand half — now a table instead of one number

The repo currently records **one** demand figure, `3,610 lb ASD` on a 9ft end
wall. That is still here and still right; it is now one row of three.

Same envelope as before: 115 mph, Exposure C, K_zt 1.0, IBC 2024 / ASCE 7-22,
ASD, Risk II, Site D, **SDC A–B only, seismic not checked**, one story, 40 × 60 ft.
`q_h` 28.8 psf, or 24.5 psf with `K_d = 0.85` folded into the pressure equations
as 7-22 does it; Chapter 28 envelope method. Roof dead load 15 psf, walls 27 psf,
30 psf ground snow (does not govern).

| wall height | end wall shear | side wall shear | panels per end wall | per side wall | **total for the building** |
|---|---|---|---|---|---|
| 8 ft (K8) | 3,390 lb | 1,950 lb | 3 | 2 | **10** |
| 9 ft (K9) | **3,610 lb** | 2,060 lb | 4 | 2 | **12** |
| 10 ft (K10) | 3,840 lb | 2,170 lb | 3 | 2 | **10** |

Counts are at **80% of allowable** — Larry's own cap, and the spreadsheet's
cell `B1` is the dial, so another limit can be tried without redoing anything.

**The 9ft wall is the worst of the three** and it is the height BI builds. Four
panels per end wall, against three at both 8ft and 10ft. Larry's first open item
is to fix exactly that by bracing the K9 diagonals at the spreaders, which he
expects takes it to three.

---

## 3. Hold-downs — the repo's biggest hole, now with numbers

The first reading called this *"the clearest missing part in the whole app"*.
It still is: **`grep -ri "hold-?down" packages/ apps/web/app` returns nothing.**
No member, no shop item, no price, no install step, no 3D box.

Larry now gives the capacity to buy, per chord, ASD, net of 0.6 × half the panel
weight at 27 psf, with side walls adding net roof wind uplift:

| | at demand (end / side) | at full allowable (end / side) |
|---|---|---|
| K8 | 2,950 / 2,647 lb | 4,620 / 4,748 lb |
| K9 | 2,607 / **3,134** lb | 4,039 / 4,168 lb |
| K10 | 3,019 / 2,680 lb | **5,236** / 4,728 lb |

→ **≥ 3,200 lb per chord for this building**, and **≈ 5,300 lb for a standard
panel used in any layout.** Overturning is `shear × wall height / chord spacing`,
with the chord spacing taken as `width − 1.5in`.

Three things that fall out of it, all of which the app would have to carry:

- **Dead load relieves only 5–10% of overturning.** Not a saving worth modelling.
- **On side walls, roof wind uplift (~12.8 psf ASD) exceeds 0.6D**, adding
  ~170 lb per 48in of panel *if the K panel carries roof uplift* — which is
  Larry's own open item 7, undecided.
- **Snow is not counted against uplift**, but dead load cuts side-wall capacity
  17–25% and end-wall capacity ~10%.

---

## 4. Where the app and Larry independently agree

Worth recording, because these were arrived at from opposite ends.

- ⚠⚠ **36in.** Larry's spreaders are at **36, 72 and 108in**, and the first
  reading established why: a chord 3½in in-plane buckles about its 1½in
  dimension over the full height, `l_e/d = 72` against NDS's limit of 50, and
  36in bracing drops it to 24. **The app already caps every girt bay at 36in**
  — `MAX_GIRT_BAY_IN = 36` in `bracedPanelMembers.ts`,
  `GABLE_GIRT_MAX_UNBRACED_SPAN_IN = 36` in `gablePanelMembers.ts`, and the
  Standard Panel's own comment (*"a girt every 36in, starting past 36in"*).
  Three separate builders, one number, from Tommy's rule rather than from NDS.
  It now has a structural reason as well as a reason.
- **Flat plates.** Larry's top and bottom are *flat* 2×4s. So are the app's —
  `panelMemberHelpers.ts`: *"'flat', 0deg (skins, plate 2x4s, girt web)"*.
- **The K figure itself.** Larry's diagonals run from both left corners to
  mid-height of the right chord. The app's chevron runs from the middle girt row
  out to the top and bottom plates on the opposite side — **the same figure,
  mirrored**, and the app likewise anchors the inner end *"flush to the stud,
  not the girt"* (Tommy, quoted in `bracedPanelMembers.ts`), which is Larry's
  seat-block joint. The first digest said the ">" K *"is none of the three
  current ones"*; that is true of the **plane** the diagonal lies in (section 5)
  and not of the topology.
- ⚠ **Straw density, exactly.** Larry's panel is **straw at 7 pcf**. The app's
  `targetDensityKgM3` is **112.13 kg/m³, which is 7.00 lb/ft³ to the decimal** —
  and it is one of the few figures in `data.ts` marked `confirmed`, on Tommy's own
  word, superseding a literature-derived 75 kg/m³. Two people reached the same
  number from different directions. (The press compresses about **3:1** to get
  there, which is the first statement anywhere of how.)
- **Connections govern, members never did.** Larry tried three connection schemes
  before one survived; the Shear Derivation sheet derives the same conclusion.

---

## 5. Where they genuinely differ, and who decides

**(a) Panel width — 36in vs the app's 48in module.** Larry's own analysis
settles this in the app's favour and it is the single most useful thing in the
new material: *"Does making panels less than 48in wide reduce capacity? Per panel
yes, per foot of wall no."* With braced diagonals and bearing governing, capacity
stays **≈ 720 plf at any width**, and the hold-down force at capacity stays
constant. **Narrow panels cost more in aspect ratio, drift and hold-downs.**
He went to 36in only because K8 and K9 are *unbraced*, where buckling governs and
a shorter diagonal is a stronger one. At 10ft, where he braced the diagonal, he
went **back to 47½in**. So the app's 48in module is not a problem to solve — but
`panel_minimum_is_panel_depth` now lets the app emit a panel as narrow as
**15.5in**, and at a 9ft wall that is `h/b = 6.97`.

**(b) ⚠⚠ Aspect ratio — Larry has a limit and the app's brace path has none.**
`h/b ≤ 2.5` for standard use, `3.0` maximum. His K9 sits **exactly on 3.00**.
The app's only aspect-ratio concept lives in `plasterShearIndicator.ts`, from the
plaster research, with a 2:1 cut-off that returns **no value at all** beyond it —
the right shape of answer, in the wrong system. Nothing in the wood brace path
asks the question, so a 15.5in-wide braced panel is counted at full value.

**(c) ⚠⚠ Bearing — the app checks the wrong grain direction, and this is what
governs Larry's best panel.** `panelStructuralEstimates.ts` computes compression
**parallel** to grain in the studs: `SPF_NO2_FC_PSI = 1150`, through NDS 3.7.1's
`CP`. Larry's K10 is governed by compression **perpendicular** to grain — the
chord crushing into the flat bottom plate, **425 psi** in SPF. There is **no
`Fc⊥` anywhere in this repo** (`grep` for it returns nothing in `calc-engine` or
`panel-catalog`). It is a 2.7× weaker limit than the one being checked, on a
detail the app already builds (flat plate under a stud), and it bounds **gravity**
load as much as overturning.

His flat-bearing table, which is the lever:

| plate stock | Fc⊥ flat |
|---|---|
| SPF No. 2 | 425 psi |
| LP LVL | 550 psi |
| **Southern pine No. 2** | **565 psi** |
| Douglas fir No. 2 | 625 psi |
| Microllam LVL | 680 psi |
| LP LSL 1.35E | 685 psi |

≈ 625 psi is where it stops governing and the braced diagonal (≈ 2,890 lb) takes
over again. **Southern pine plates alone take his 9ft panel from ~1,960 to
~2,610 lb.**

**(d) ⚠ One species string cannot express this design.** The app has
`LUMBER_SPECIES_GRADE = "No. 2 Pine"` for every stick, and computes with SPF
values. Larry needs **two**: SPF No. 2 for frames, chords and diagonals, and
**Southern pine No. 2 for the top and bottom plates specifically**, chosen for
the 565-vs-425 psi bearing. He also notes SP diagonals buy nothing structurally
(same `E_min`), only better nail values (223 vs 178 lb) — so the species split is
real and it is narrow.

**(e) The brace end: plates vs screws.** Larry's final design uses 16 ga face
plates and connector nails. Tommy's 2026-11-24 call was that **screws are fine**,
and that still stands, because the two are not the same joint — Larry's diagonal
is **coplanar** with the chords (no face to screw through, hence the plate); the
app laps the brace **on the stud face** and drives a screw level through the stud
into the brace's cut end, perpendicular to the side member and therefore inside
ESR-2442's scope. The new numbers quantify what that geometry avoids rather than
overturning it. **All of that went into
`screw-connection-2026-11-24.md`** — don't restate it here.

**(f) The diagonal restraint, which is still the largest number in play.**
Fastening the diagonal where it crosses a spreader took his 10ft panel from
**1,320 to 1,960 lb, +48%**, after which bearing governed; the diagonal's own
buckling limit then sits at ≈ 2,890 lb. A block at the centre adds nothing while
bearing governs. The screw note already records this uncertainty as *"the largest
uncertainty is not the connection"* — a 980→4,700 lb swing if straw is credited
with restraining the diagonal. **Larry's +48% is the first measured value anywhere
in that range**, and it is for a mechanical fastening rather than for straw.

⚠ Note the tension with the app's own geometry: `girt_dodges_the_brace` moves a
girt *back* to clear a brace, and `no_overlapping_members` is a standing rule. On
a wall panel the two never collide (the brace is on the face, the girts are
inside), so nothing is broken — but the app has no mechanism that *fastens* a
brace to a girt, and that is where Larry's 48% comes from.

---

## 6. What is actionable here, ranked

Nothing below is built. No code changed for this document.

1. **An aspect-ratio gate on the brace shear path** (5b). Cheapest real win, and
   it is a refusal rather than a number — the same shape as
   `plasterShearIndicator`'s, which already returns nothing past its limit.
   Larry's 2.5 / 3.0 would be `pending-BI-confirmation`.
2. **An `Fc⊥` bearing check at the plate** (5c), and the species split that goes
   with it (5d). This one changes a figure the app already prints.
3. **Hold-downs as a part** (section 3) — the app's largest missing system, and
   now fully specified except for the catalogue selection, which is Larry's own
   open item.
4. **A plf cross-check.** Larry's panels are **453–577 plf**. I have *not*
   compared that against what `shearMembers` reports per foot for the app's own
   figures, and it should be done deliberately rather than guessed at: his panel
   has one diagonal per frame and no plywood skin, the app's Super Carrot has
   four boards and two skins, so a large difference is expected and its *size* is
   the thing worth knowing.
5. **The K9 bracing answer** (Larry's open item 1) is worth waiting for before
   anything else — it is the 9ft wall, it is the height BI builds, and it moves
   the panel count from 4 to 3 per end wall.

---

## 7. Provenance — read this before quoting any number above

Same two classes as the first document, and the same rule.

**`confirmed`:** what Larry states about what BI builds, and his own engineering
decisions — the three panel types, the member layout, the plate parts, the
fastener schedule, the 36in spreaders, the species split, the 80% use cap, the
aspect-ratio limits as *his* limits.

**`pending-BI-confirmation`: every number.** Each capacity, shear, plf,
stiffness, drift, hold-down force and bearing value above was computed inside a
Claude conversation, including several Larry flags himself. His own list:

- the nail value (111 lb Mode IIIs; Z′ 178 lb SPF, 223 lb SP, `C_D = 1.6`) needs
  checking against **NDS Table 12P**;
- several RSS values were NDS yield-equation estimates that **run lower than the
  published tables** (168 vs 236 lb) and need checking against ESR-2442 itself;
- the hold-down **⅛in slip is assumed**, pending a real product's published slip;
- **¾in plywood bearing under the bottom plate is unchecked**;
- the **0.30 end-grain withdrawal factor was borrowed**, not derived.

And the scope limits, which matter more than any single figure: **one
rectangular 40 × 60 ft one-storey building, SDC A–B, wind governing, seismic not
checked.** Generalising it to the app's octagons, courtyards, multiplexes or
second storeys is a decision, not a transcription — the same caution the first
reading carries.

---

## 8. Larry's own open items, verbatim in substance

- ☐ Brace the K9 diagonals at the spreaders to bring 9ft end walls from 4 panels to ~3.
- ☐ Confirm the nail value against NDS Table 12P.
- ☐ Check the RSS values taken from ESR-2442 against the original tables.
- ☐ Select hold-downs and use their published slip in place of the assumed ⅛in.
- ☐ Check ¾in plywood bearing under the bottom plate.
- ☐ Mock up joints in SPF and SP to check splitting with the staggered nail pattern.
- ☐ Decide whether roof uplift goes through the K-panel hold-downs or a separate path.
- ☐ Check seismic separately; the design applies only where wind governs.
- ☐ Confirm capacity and drift by racking tests per the testing plan.

**The testing plan itself has not been sent** — the Deliverables table lists a
*K-Panel Preliminary Testing Plan* (in-house ASTM D1761-style joint tests and
ASTM E564-style racking tests) as current, and it is not among the four files.
Nor are the **six DXF plate files** (K8-C/M, K9-C/M, K10-C/M), which are where
the hole coordinates live. Both are worth asking for.
