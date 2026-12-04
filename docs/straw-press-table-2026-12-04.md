# The straw press table — Larry's platen and drive design

**Arrived 2026-12-04** alongside the K-panel files, as
`Preliminary_Claude_Chat_Table_Design.odt`. ⚠ **The filename is misleading: it
is not a K-panel design table.** It is a preliminary mechanical design for
**BI's straw press** — the machine that fills the panels. Committed here as
`Straw_Press_Table_Design-2026-12-04.odt` (+ `.txt`).

This is the first manufacturing-equipment document in this repo. It is kept
because it is where three numbers the app depends on actually come from, and
because its open questions are Tommy's and Larry's, not the app's.

---

## What it is

The design replaces the fixed pneumatic pusher with a **chain-driven platen
sled**, to get the long stroke needed to compress straw about **3:1** into 12ft
panels. Design load **9,000 lb** at the platen; normal operation **6,000 lb**.
US standards (AISC, ANSI, OSHA, NFPA 79), imperial throughout.

Shape of the machine: two **W4×13 rails** about 25ft long serving as both sled
track and main longitudinal frame, on the existing 3×3×¼ tube cross-arm grid at
~3ft spacing; a **48in sled** on captured rollers; a single 1¼in plate neck
through a narrow table slot; one **#120 chain** on the centreline at roller
height; a 3 HP brake motor through ≈198:1 to ≈6,000 lb of chain pull, 9,000 lb at
the VFD's 150% current limit, with a torque limiter slipping at ≈10,000 lb.
Table length pusher-to-butt ≈ **25 ft** (4ft sled parking + 6ft compression +
12ft panel + 3ft butt mount).

The force story in one line: the straw force and the chain pull form a **couple
that tips the sled back**, so the front rollers see uplift and the rear rollers
bear down — 1,313 lb per roller station at design load, 2,625 lb in the
top-corner hang-up case, with 4,500 lb per side guide in that case. An earlier
layout (24in sled, chain 4in below the rollers) gave roughly **three times**
those forces, which is what drove the 48in sled with the chain at roller height.

---

## The four numbers that touch the app

1. ⚠⚠ **A 14in platen face — and it is probably NOT a conflict with the app's
   15.5in.** The face is *"14 in tall, removable, 12 to 48 in wide to match panel
   width"*, the same 14in the K-panel design gives as its panel thickness. The
   app's default thickness is 15.5in, and **its own note in `data.ts` defines that
   as `15.5" (14" + one 2x4)`** — so 14in is very likely the **straw cavity** the
   platen pushes into, with a 2×4 making up the rest of the wall, and all three
   documents are describing one dimension in different roles. 14in is *also* a
   selectable thickness in the app (`[14, 15.5, 15.75]`), which is what makes the
   ambiguity possible to miss.

   **The question to ask Larry is one sentence: is the 14in platen face the straw
   cavity or the finished panel thickness?** If it is the cavity, nothing moves.
   If it is the finished thickness, then 15.5in — the app's default and the width
   of every corner panel — is a panel this machine cannot fill, and that is a
   decision about the product, not about the app.
2. **Panel width 12 to 48in**, set by a removable platen face. The app's wall
   module is 48in and its minimum width is now the panel depth — **15.5in**,
   which is inside the machine's range. 12in is below the app's own floor.
3. **A 12ft panel, in four presses.** Each push compresses ~9ft of straw into
   3ft (6ft of travel), holds 2–3 min for the girts, and returns ~9ft. The app's
   `MAX_PANEL_LENGTH_IN` is **18 × 12 = 216in**, i.e. 18ft — *more* than this
   machine can press. Nothing in the app knows about a 12ft manufacturing limit.
   ⚠ Worth checking against the app's tallest panels and its roof panel lengths
   before it is treated as a constraint: the 12ft figure here is the **panel the
   table is being built for**, not a stated maximum.
4. **Production rate: ≈4 panels per day**, 3.6 today and 4.8 with practice, in a
   6-hour day — ~100 min per panel, of which **machine motion is under 3%**. So
   the 3 HP drive does not limit throughput and the gains are all in the manual
   steps. ⚠ This is the first throughput figure anywhere in this project, and the
   app's one-flat-rate pricing ($25/sq ft) carries no lead-time or capacity term
   at all. A 2,000 sq ft building at 4 panels/day is a schedule, and nobody has
   written it down.

⚠ **And the density matches the app exactly.** The K-panel design states straw at
**7 pcf**; the app's `targetDensityKgM3` is **112.13 kg/m³ = 7.00 lb/ft³**, marked
`confirmed` on Tommy's own word. What this document adds is **how**: the press
compresses **about 3:1** to reach it, over a 6ft stroke per push, holding 2–3 min
for the girts. That is the first statement in the project of the compression ratio
behind a density the app has been computing weights from for months.

---

## Safety, which is the part Larry flags hardest

> The current protocol relies on verbal acknowledgment between two operators,
> which can fail if one is not alert.

His proposal replaces it with physical interlocks that do not tie the second
operator to a station: a **safety-rated coded lid interlock**; a **hold-to-run
pendant** for the pushing operator (at 15 ft/min the platen stops within ~1in of
release); a **second-operator arming button** that arms a single cycle for ~30s,
with an E-stop on the opposite side; a 2-second beacon and horn before motion;
E-stops at both sides and both ends through a safety relay dropping the VFD's
power contactor, with the brake setting on power loss. Final safeguarding follows
a risk assessment per **ANSI B11.0 / B11.19**, and the chosen VFD (GS20) **has no
Safe Torque Off**.

⚠ **A chain-break backstop is called for**: a sled-mounted pawl on a frame
ratchet bar, lifted by a solenoid for the return, so compressed straw cannot
drive the sled back if the chain fails during the girt hold. The drive and idler
enclosures are sized to contain a chain break (~100 ft-lb stored).

Guarding is specified in detail (OSHA 1910.219 for sprockets and chain within
7ft of the floor, 12 ga solid enclosures, windows per ANSI B11.19), as is the
straw-exclusion strategy — brush-closed slot, open-bottom chain run so straw
falls out, dry-film lube, remote grease lines from all eight pillow blocks.

---

## Bill of materials — selected, with prices

| component | selection | about |
|---|---|---|
| VFD | AutomationDirect GS21-23P0, 3 hp on 230V single-phase | $327 |
| motor | WEG 00318ET3EBM182TC-S, 3 HP 182TC TEFC brake motor | $1,984 |
| gearbox | Worldwide Electric WINL87-80/1-182/4TC inline helical | $1,914 |
| main/idler sprockets ×2 | Martin 120BTB13H, 2517 taper-lock | $396 |
| torque limiter | Tsubaki TL14-15 carrying the 38T sprocket | — |
| main chain | #120 single-strand riveted, 5 × 10ft boxes | — |
| bearings | SealMaster MP-39 ×4 (2 7/16in), NP-32 ×2 (2in) | — |

⚠ **Prices and part numbers are Larry's, as of 2026-12-04, and are
`pending-BI-confirmation` like every other real-world figure in this project.**
The gearbox's own overhung-load rating (3,010 lb) is **exceeded** by the
reduction-chain pull at the current limit, which is why the design couples it to
a separate jackshaft on its own bearings — that is a deliberate choice, not an
oversight.

---

## What is still open, and whose it is

**Larry needs information from Tommy** (his own list): the drop from the 30in
panel bottom to the bearing line; the rail gauge; how to get 8in of clear depth
in the centre channel for the chain's return strand (dropped centre ties or rails
on risers); whether the lid is closed for the whole push and where the openings
are with it closed; the straw's spring-back force and travel from testing.

**Larry needs answers from vendors:** the WINL87-80's actual ratio (to set the
reduction sprocket tooth counts), whether it takes 3,500 rpm input, and the WEG
brake's torque rating (needs ≥15 lb-ft).

**Design work he has left:** neck-plate welds and the carriage frame; cam
followers and their track capacity on A992 rails; the yaw guides; the drive
cradle, idler take-up and butt mount; the control logic; side-arm and lid
hold-down loads from straw pressure; the risk assessment.

**Nothing here is an app task.** The only decisions that reach the app are the
four numbers in section 2, and of those, only **the 14in platen face against the
app's 15.5in default thickness** is a question that needs answering soon.
