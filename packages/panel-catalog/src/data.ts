import { SAFETY_GAP_NO_ENGINEERING_NOTE } from "./safetyGapNoEngineering";
import type {
  CatalogRange,
  CatalogStatus,
  CatalogValue,
  FastenerSpacingRow,
  FoundationLoadPathStep,
  LimePlasterBinder,
  PanelTypeDef,
  WallAssemblyLayer,
} from "./types";

// --- Panel geometry --------------------------------------------------------

export const squareBalePanel = {
  widthIn: 39,
  thicknessIn: 14,
  status: "confirmed" as const,
  note: "Two 18\" bales + two 1.5\" studs, width/thickness locked together — a fully supported panelization type, fabricated the same as any other panel.",
};

export const looseDensePackWidthIn: CatalogValue<number> = {
  value: 48,
  status: "confirmed",
  note: "48\" (Tommy, 2026-10-23): \"floors default to 15.5\" edge panels, 2' wide panels everywhere else with 4' wall panels with a center nailer, as default\". Chosen so the load path runs straight down: a 4ft wall panel is exactly two 2ft floor/roof panels, so every floor seam lands under either a wall panel edge or its centre nailer, and every roof joist lands on a stud. Was 40\". NOTE: this also retires a Review Log item — Panel Set 1's wood BOM was always dimensioned for the 48\" panel, so computeStandardPanelWoodWeight() is accurate again at this default rather than approximate.",
};

/**
 * ⚠ **THE STANDARD WIDTH IS A PICKER NOW, NOT A FREE NUMBER — Tommy,
 * 2026-11-19: *"snap the dial to 48, 39, 36, 32, 24"*.**
 *
 * It used to be any value between the fabrication minimum and the catalog
 * maximum, which let the dial land somewhere that quietly breaks the stacking
 * rule he set on 2026-10-23 — *"2' wide panels everywhere else with 4' wall
 * panels with a center nailer"* — the rule that makes a floor seam land under
 * either a wall panel's edge or its centre nailer. A floor/roof field panel is
 * **half** the standard width, so the load path runs straight down at every
 * one of these settings rather than only at 48.
 *
 * ⚠ **39in IS THE SQUARE BALE PANEL'S OWN WIDTH** (`squareBalePanel.widthIn`
 * — two 18in bales plus two 1.5in studs). It is the one entry here that is not
 * a round module, and it is on the list so a loose-fill building can be tiled
 * to the same width as a bale one.
 *
 * ⚠ **ONLY 48, 32 AND 24 KEEP THE 8FT PLYWOOD MODULE.** A deck's sheathing
 * lands on panel joints when the field width divides 96in: 24, 16 and 12 do
 * (from 48, 32, 24), and 19.5 and 18 (from 39 and 36) do not. At those two
 * settings the deck panels still stack under the walls exactly as he asked —
 * it is the sheet seams that drift, not the structure. Reported rather than
 * prevented: the trade is his to make per building.
 */
export const standardPanelWidthOptionsIn: CatalogValue<readonly number[]> = {
  value: [48, 39, 36, 32, 24],
  status: "confirmed",
  note: "Tommy, 2026-11-19, first-hand: \"snap the dial to 48, 39, 36, 32, 24\". 48 is the default and his 2026-10-23 standard; 39 matches the Square Bale panel's own width; 24 is the floor/roof field width, i.e. a building whose walls and decks share one module. ⚠ Only 48, 32 and 24 leave a deck field width that divides the 8ft plywood sheet.",
};

/** A floor or roof field panel is HALF a wall panel, which is what makes a
 *  deck seam land under either a wall panel's edge or its centre nailer. One
 *  expression so the relationship cannot drift apart again. */
export function deckFieldWidthForStandardWidthIn(standardWidthIn: number): number {
  return standardWidthIn / 2;
}

export const standardPanelHeightIn: CatalogValue<number> = {
  value: 120,
  status: "confirmed",
  note: "10'-0\" (120\"), per Panel Set 1 standard panel spec (Tommy): 118.5\" stud + 0.75\" top skin + 0.75\" bottom skin. Supersedes the earlier UI-only 8ft wall-height default.",
};

/**
 * ⚠ **HOW TALL A PANEL MAY BE ON A WALL THAT CARRIES THE ROOF — his own
 * number, 2026-11-18, B34 stride 3b.**
 *
 * > *"One panel whatever its height up until 16 ft tall peak. Otherwise break
 * > it down to 10 ft wall with another section above it"*
 *
 * An interior wall under a ridge or a purlin runs from its floor to the plate
 * under the roof, and this is the peak height at which that stops being ONE
 * panel and becomes courses of `standardPanelHeightIn` instead. Measured to
 * the PEAK (the roof's underside), not to the top of the panels, because that
 * is the number he gave and the one a section drawing shows.
 *
 * ⚠ **IT WAS 48in PAST `panelHeightInRange.maxIn`, AND HE SETTLED THAT BY
 * RAISING THE RANGE, 2026-11-18.** For one day the two disagreed: this said
 * 16ft and the range said 144in, so a 36ft Multiplex's purlin walls came out
 * as single panels 14'-2⅝" tall that the catalog said could not be built.
 * Asked which won he answered "16 ft wins... so 16ft is a nice new max height
 * for all panels" and the range moved to 192in. **The two are now the same
 * number for the same reason, and must move together.** The Review Log line
 * that reported the disagreement is kept, silent, as the thing that notices
 * if they ever part again.
 */
export const interiorBearingWallOnePanelPeakLimitIn: CatalogValue<number> = {
  value: 16 * 12,
  status: "confirmed",
  note:
    "16'-0\" (192\"). Tommy, 2026-11-18, asked how the row above the ceiling should be built on a wall that " +
    "carries the roof: \"One panel whatever its height up until 16 ft tall peak. Otherwise break it down to 10 ft " +
    "wall with another section above it\". Past 144in it exceeds panelHeightInRange.maxIn, which is reported in " +
    "the Review Log rather than reconciled here.",
};

export const looseDensePackThicknessOptionsIn: number[] = [14, 15.5, 15.75];

export const looseDensePackDefaultThicknessIn: CatalogValue<number> = {
  value: 15.5,
  status: "pending-BI-confirmation",
  note: "15.5\" (14\" + one 2x4) is the temp. standard; 15.75\" matches 400mm exactly (a comparable European straw-panel producer's module) and divides a 4' sheet into 3 clean strips with zero waste. All three are legitimate, selectable options.",
};

export const cornerPanelWidthIn: CatalogValue<number> = {
  value: 15.5,
  status: "confirmed",
  note:
    `15.5in — the wall's own thickness, so a corner panel is square in plan. Tommy, 2026-11-01: ` +
    `"25.5" width not a problem nor baked in hard number to be fixed to for now. Let's change the ` +
    `default to 15.5" so everything lands." ` +
    `⚠ IT IS THE WIDTH THAT MAKES PANELS STACK. A floor/roof deck opens with a 15.5in edge panel ` +
    `(the wall thickness, his rule) and runs 24in field panels; a wall opens with this corner and runs ` +
    `48in standards. 48 is exactly two 24s, so the two runs share a PITCH and interleave perfectly — ` +
    `but only if they START together. At 25.5in they began 10in apart and never met: measured on a ` +
    `25ft 3in x 22ft 9in building, ZERO of 13 deck joints landed on a wall joint. At 15.5in they lock. ` +
    `See panelStacking.ts. ⚠ It was 25.5in (24in core + two 3/4in plywood side faces), which is still ` +
    `what a COLUMN panel is — COLUMN_TOTAL_WIDTH_IN is unchanged. A corner panel is no longer built ` +
    `to a column's width.`,
};

export const sillDefaultHeightIn: CatalogValue<number> = {
  value: 32,
  status: "confirmed",
  note: "Tommy: \"sill panels are almost always 32in tall\" — a sill is otherwise a short Standard Panel (same construction, just this default height instead of the full wall height).",
};

// --- Panel size limits ------------------------------------------------------
// Source: a manufacturer's "possible sizes" spec sheet Tommy supplied
// (metric), translated to the app's own nearest-1/8in convention
// (formatImperialFractionIn) and confirmed with Tommy. Two ceilings were
// deliberately raised above the manufacturer's own numbers so the app's
// existing defaults stay valid — see each note below.

export const panelThicknessInRange: CatalogRange = {
  minIn: 11.75,
  maxIn: 15.75,
  status: "confirmed",
  note: "300-400mm on the mfr spec sheet, translated 1:1 (11¾\"-15¾\"). Covers Standard/Braced/Column/Inclined panel thickness — the app's own 14/15.5/15.75in thickness options all already fall inside this range.",
};

export const panelWidthInRange: CatalogRange = {
  minIn: 15.75,
  maxIn: 48,
  status: "confirmed",
  note: "Mfr spec sheet gives 400-850mm (15¾\"-33½\") for Standard/Braced/Column/Inclined panel width. Tommy raised the max to 48in so the app's existing 40in standard-width default (and Square Bale Panels' fixed 39in) stay valid — the mfr's own 33.5in max is not enforced here.",
};

/**
 * ⚠ **THE MAX IS 16FT AS OF 2026-11-18, AND IT IS THE SAME NUMBER AS
 * `interiorBearingWallOnePanelPeakLimitIn` ON PURPOSE.**
 *
 * > *“16 ft wins. i would like to build a 20' throw compression table, to be
 * > able to make up to 18ft long roof and floor panels (if engioneering
 * > allows it). so 16ft is a nice new max height for all panels”*
 * > — Tommy, 2026-11-18
 *
 * Asked which of two of his own numbers won — the 16ft one-panel rule he gave
 * for a roof-bearing dividing wall, or this range's 144in — he raised THIS one,
 * and widened the answer past the wall he was asked about: **all panels**.
 * So the two constants now agree, which is why the Review Log line that
 * reported the disagreement is silent. It is kept rather than deleted,
 * because it is the thing that notices if either number ever moves again.
 *
 * ⚠ **It is a SHOP CAPACITY, and the shop does not have it yet.** The 20ft
 * throw compression table is something he intends to build, and the 18ft
 * panel LENGTH it would serve is already this app's limit
 * (`MAX_PANEL_LENGTH_IN`). His own *“if engineering allows it”* rides on the
 * whole line, so this is a design ceiling he has chosen, not a capability
 * anybody has measured.
 *
 * ⚠ **Raising it widens the WALL HEIGHT field too**, which is the same
 * control: `maxPanelHeightIn` is clamped to this range and the wall-height
 * input shows it as its hint. He said *“for all panels”*, so that is the ask
 * rather than a side effect.
 */
export const panelHeightInRange: CatalogRange = {
  minIn: 15.75,
  maxIn: 16 * 12,
  status: "confirmed",
  note:
    "Mfr spec sheet gives 400-3000mm (15¾\"-118⅛\") for Standard/Braced/Column/Inclined panel height " +
    "(i.e. wall height). Tommy raised the max to 144in (12ft) in 2026 so the app's 120in/10ft wall-height " +
    "default stayed valid, then to 192in (16ft) on 2026-11-18: \"16 ft wins... so 16ft is a nice new max " +
    "height for all panels\". That is a design ceiling he has chosen against a 20ft throw compression table " +
    "he intends to build — \"if engioneering allows it\" — not a capability anybody has measured, and the " +
    "manufacturer's own 118.125in max is not enforced here.",
};

/**
 * The narrowest panel Building Integrity's own shop can physically build,
 * measured **left to right in elevation view** — a width, not a thickness
 * and not a height. A manufacturing limit, not a design preference.
 *
 * ⚠ **IT WAS 24IN UNTIL 2026-11-28, AND THE RULE CHANGED, NOT ONLY THE
 * NUMBER.** Tommy: *"Shortest width of a panel should actually be 15.5" or
 * whatever the panel depth is. We should be able to make box columns that are
 * a rectangular column. 2ft no longer the min, panel depth is"*. The floor is
 * no longer a flat 2ft — it is **the panel's own depth**, because a panel
 * built exactly as wide as it is deep is a box column, rectangular in
 * section, and there is nothing about one the shop cannot make. The old
 * figure and its provenance are kept in the note below rather than deleted.
 *
 * ⚠ **15.5in is that rule EVALUATED AT THE DEFAULT DEPTH, not a second flat
 * number.** `looseDensePackDefaultThicknessIn` is 15.5in and this must equal
 * it — `data.test.ts` pins the two together, and `cornerPanelWidthIn` with
 * them, because a corner panel is already "the wall's own thickness, so a
 * corner panel is square in plan" and so must come out exactly buildable
 * rather than 8½in under its own floor, which is what it was.
 *
 * ⚠ **KNOWN LIMITATION, flagged rather than quietly left: this does NOT
 * follow the thickness dial.** A project set to either of the other two
 * `looseDensePackThicknessOptionsIn` still gets a 15.5in floor — 1.5in
 * stricter than his rule at 14in (conservative: it refuses a panel the shop
 * could build) and 0.25in looser at 15.75in. Making it per-project means
 * threading a minimum through the tiler, which takes it as a module constant
 * in six places, and it cannot be done alone: `cornerPanelWidthIn` is a flat
 * 15.5 for exactly the same reason, and moving the corner width is what
 * breaks the wall/deck stacking pitch (see its own note). The two move
 * together or not at all.
 *
 * **This is NOT a twin of `panelWidthInRange.minIn` above, and must not be
 * read as one** — though they now nearly touch, where they used to be 8¼in
 * apart. That range's 15.75in floor is the manufacturer's spec sheet
 * translated 1:1 — a true, sourced fact about a different thing.
 * Both are kept: overwriting the mfr's number with this one would destroy a
 * traceable source to record an unrelated one. The names are deliberately
 * unalike so the wrong minimum cannot be reached for by accident.
 *
 * ⚠ **As of 2026-11-28 this floor sits a quarter inch BELOW the
 * manufacturer's, where it used to sit 8¼in above it.** The inversion is
 * intended, and it is the same ordering `sillMinWidthIn` already states in as
 * many words: Building Integrity's own shop capability outranks the mfr sheet
 * for what Building Integrity fabricates. Nothing enforces the mfr floor
 * (only its `maxIn` is read anywhere), so no panel between the two is
 * refused — but `data.test.ts` asserts the ordering either way round so the
 * inversion is a recorded fact rather than a surprise.
 *
 * **Enforced at the point of EDIT, never at LOAD.** Typed entry refuses
 * below it (`resolvePanelWidthEdit` in packages/geometry) and the panel-
 * boundary drag floors at it; a stored design containing a narrower panel
 * still opens, draws, prices and prints exactly as before, and is reported
 * in the Review Log instead. A file must never become unopenable because a
 * limit tightened.
 *
 * **The absorb policy's totality depends on `panelWidthInRange.maxIn` being
 * at least twice this number.** The tiler may either split a leftover
 * two ways (legal only when the parts total >= 2 x this floor) or absorb it
 * into one wider panel (legal only when the result is <= the 48in ceiling).
 *
 * ⚠ **Those two conditions used to meet at exactly one point and now OVERLAP
 * across a 17in band.** At the old 24in floor, splitting became legal at
 * precisely 48in, where absorbing stopped being legal — so "every wall length
 * has a legal tiling" was true by a coincidence of two numbers, one eighth of
 * an inch from being false. At 15.5in, splitting is legal from 31in and
 * absorbing to 48in, so the guarantee now has 17in of slack instead of none.
 * It is still a coupling, not a property of the algorithm: raise this above
 * 24in and the band closes again. `data.test.ts` asserts `maxIn >= 2 x value`
 * directly so that fails loudly.
 *
 * Two neighbours, noted so nobody "fixes" them in passing: `sillMinWidthIn`
 * follows this value and moved with it on 2026-11-28 — a sill IS a short
 * Standard Panel, which is the reason it took the 2ft rule in the first place
 * (Tommy, 2026-09-24, asked directly), so it takes the depth rule on the same
 * authority. `columnMinWidthIn` (16.75in) is now **above** this floor, where
 * it used to be below it; harmless either way, since a Column's real built
 * width is 25.5in. The Safety/Gap panel's 0.75in (or
 * 0.5in on a short run — see `safetyGapTwoTierRule`) is not
 * a panel for this purpose at all — it is a plywood spacer board with no
 * studs, plates or girts.
 */
export const fabricationMinPanelWidthIn: CatalogValue<number> = {
  value: 15.5,
  status: "confirmed",
  note:
    "THE PANEL'S OWN DEPTH, which is 15.5in at the default thickness. Tommy, 2026-11-28, unhedged: " +
    "\"Shortest width of a panel should actually be 15.5\" or whatever the panel depth is. We should be able " +
    "to make box columns that are a rectangular column. 2ft no longer the min, panel depth is\" — a panel as " +
    "wide as it is deep is a box column, rectangular in section, and the shop can build one. " +
    "⚠ SUPERSEDES his own earlier number, kept here rather than deleted because the honest record of a value " +
    "moving is \"it was X on this authority, it is now Y on that one\": it read 24in from 2026-09-24, when he " +
    "said, equally unhedged, \"I can't make any panels that are left to right elevation view shorter than 2'. " +
    "This project is a 14\" thick panel.\" Both are first-hand statements of what Building Integrity's own shop " +
    "can fabricate; the later one governs. His axis (left to right, elevation view) is kept verbatim in both " +
    "because that axis has been misread once already. Nothing here is inferred: he gave a number, a unit and a rule.",
};

/**
 * The perm rating at or above which a finish layer is treated as too
 * vapour-open to be acting as a retarder — so the "exterior must be more
 * vapour-open than the interior" rule stops applying and the assembly is
 * reported as open in both directions instead of PASS/FAIL.
 *
 * ⚠ **ADDED 2026-11-26 because filling in clay and lime's measured perm
 * values made the app's DEFAULT wall print a red FAIL.** Clay interior
 * measures 10.7 perms and lime exterior 7.8, so the exterior is the tighter
 * side and a rule asking only "is exterior > interior?" fails it. Both
 * numbers are far above retarder territory and the wall dries freely in both
 * directions, so that FAIL was misleading — and a check that cries wolf on
 * the default configuration teaches a reader to ignore it.
 *
 * ⚠ **Claude picked this number, not Tommy, and not a code clause that
 * states it as a threshold.** The reasoning: IRC Appendix S §105.6.1 sets 5
 * perms as the minimum for a water-resistive barrier behind an exterior
 * finish, so a layer at or above 5 perms is one the code itself is content to
 * let moisture through. It is also comfortably clear of Class II (0.1–1.0
 * perm) and sits mid-Class-III (1.0–10). Choosing 5 rather than 10 is
 * deliberate: at 10 the rule would still fail the default wall, which is the
 * exact result being corrected, and picking a threshold to make one
 * configuration pass would be reasoning backwards.
 *
 * ⚠ **This governs what the app tells somebody about moisture in their
 * walls, which is the most consequential thing it says.** Tommy confirmed
 * the threshold on 2026-11-26; replacing the whole pass/fail with a
 * dew-point/WUFI-style check remains the better long-term answer.
 */
export const vaporOpenBothSidesThresholdPerm: CatalogValue<number> = {
  value: 5,
  status: "confirmed",
  note: "Tommy, 2026-11-26, shown the number and the reasoning and asked to confirm or replace it: \"Five is great. I like it keep it.\" ⚠ He was told plainly that Claude proposed this number and that no code clause states it as a threshold — it is anchored on IRC Appendix S §105.6.1's 5-perm minimum for a water-resistive barrier behind an exterior finish, i.e. the permeance the code is itself content to let moisture through, and 5 was chosen over 10 because at 10 the rule would still have failed the app's own default wall, and picking a number to make one configuration pass is reasoning backwards. He confirmed it on that basis, so this is a real decision and not an unreviewed default. ⚠ What it is NOT: a substitute for a hygrothermal analysis. It only suppresses a pass/fail that is a category error when neither side is a retarder. See docs/plaster-perm-and-shear-research-2026-11-26.md §1.",
};

export const columnMinWidthIn = 16.75;
// 424mm on the mfr spec sheet (16.7in, rounds to 16¾\" at nearest 1/8in) —
// already satisfied today: Column's real built width (COLUMN_TOTAL_WIDTH_IN,
// see columnPanelMembers.ts) is 25.5in, comfortably above this floor.

export const bigHeaderBeamWidthInRange: CatalogRange = {
  minIn: 15.75,
  maxIn: 118.125,
  status: "confirmed",
  note: "400-3000mm on the mfr spec sheet (15¾\"-118⅛\"), translated 1:1 — no conflict with any existing default (door/window widths are well under this ceiling). Renamed from lintelWidthInRange when the Mid-Wall Bond Beam's own \"Web Braced Lintel\" kind became \"Big Header (Mid-Wall Beam)\" — see the Review Log.",
};

/** The opening-spanning Big Header PANEL type (distinct from
 * `bigHeaderBeamWidthInRange` above, the Mid-Wall Bond Beam's own "Big
 * Header (Mid-Wall Beam)" kind) — Tommy: "they are default 2' tall and 8'
 * wide and both of those are adjustable from 2' to 4' and 4' to 12'."
 * Spawned via the click-cycle wheel, a dedicated left-bar button, or
 * auto-upgraded from a window/door header whose single-peak brace angle
 * would fall outside range — see headerMembers.ts's own HEADER_MAX_ANGLE_DEG. */
export const bigHeaderWidthInRange: CatalogRange = {
  minIn: 48,
  maxIn: 144,
  status: "pending-BI-confirmation",
  note: "Tommy's own stated range (4ft-12ft) — not mfr-sourced.",
};
export const bigHeaderHeightInRange: CatalogRange = {
  minIn: 24,
  maxIn: 48,
  status: "pending-BI-confirmation",
  note: "Tommy's own stated range (2ft-4ft) — not mfr-sourced.",
};
export const bigHeaderDefaultWidthIn: CatalogValue<number> = {
  value: 96,
  status: "pending-BI-confirmation",
  note: "Tommy: \"default 2' tall and 8' wide.\"",
};
export const bigHeaderDefaultHeightIn: CatalogValue<number> = {
  value: 24,
  status: "pending-BI-confirmation",
  note: "Tommy: \"default 2' tall and 8' wide.\"",
};

/**
 * The width a window reservation takes when a panel is freshly toggled into
 * one, rather than whatever width the panel it replaced happened to be.
 *
 * > *"Default window header can be right on 4-ft. That would make headers and
 * > cells line up on floor studs and with roof studs easier. I see the
 * > majority of a building having 15.5 in wide, 2 ft, and 4 ft wide panels.
 * > Everything should pretty much land on each other with those."*
 * > — Tommy, 2026-11-02
 *
 * ⚠ **It is a MODULE figure, not a window size.** 48in is two 24in floor/
 * roof panels, so a header that starts and ends on 4ft boundaries puts its
 * jack studs over deck joints instead of mid-span. The same reasoning that
 * took the corner panel to 15.5in (see `cornerPanelWidthIn`): the runs
 * already shared a pitch, what was missing was the phase.
 *
 * Freshly toggled only. A window the user has since dragged to a width keeps
 * it, the same way `bigHeaderDefaultWidthIn` applies once and then stands
 * aside. Well inside `windowHeaderWidthInRange` (24in-120in), so this can
 * never be the value that gets clamped. */
/** ⚠ **And the pair of them is the whole window vocabulary now** — Tommy,
 *  2026-11-03: *"let's auto spawn windows to either be a 4' window on the south
 *  side and 2' windows one per wall on the other walls... Window headers to be
 *  2' or 4'."* See `seedWindowWidthsIn` below, which is what a freshly drawn
 *  building gets; this is the width a window takes when a panel is turned into
 *  one by hand. */
export const windowHeaderDefaultWidthIn: CatalogValue<number> = {
  value: 48,
  status: "pending-BI-confirmation",
  note: "Tommy: \"Default window header can be right on 4-ft\" — chosen for the 2ft/4ft module, not from a window schedule.",
};

/**
 * The width a DOOR reservation takes when it replaces another reservation —
 * a big header, a column, a window or a framed void — rather than a panel of
 * the tiler's own run.
 *
 * > *"A door keeps the slot's width: its own widths come from a door schedule,
 * > not from this module."* — the rule this does NOT override
 *
 * ⚠ **A door replacing a STANDARD panel still keeps that panel's width**, and
 * that is the rule above. This value exists for the case where there is no
 * such width to keep: a 96in big header asked to become a door handed its
 * 96in over, a 96in door header cannot carry a single peak, and the
 * auto-upgrade turned it straight back into a big header — the panel menu
 * looked broken (B19, measured 2026-11-03).
 *
 * ⚠ **36in, the common single-door width.** It was briefly chosen for a
 * different reason — that it was the only ordinary door width clearing the
 * single-peak header angle on an 8ft wall — and that reason is gone: headers
 * have as many peaks as they need since 2026-11-03, and nothing retypes a door
 * any more. 36in stays because it is the door width, not because the geometry
 * forces it.
 *
 * It is a placeholder on no better authority than that. **A real door schedule
 * should replace it.**
 */
export const doorDefaultWidthIn: CatalogValue<number> = {
  value: 36,
  status: "pending-BI-confirmation",
  note: "The common single-door width. NOT from a door schedule — Tommy said door widths come from one, and this stands in until there is one. Used only when a door replaces another reservation and so has no panel width to inherit.",
};

/**
 * **What a freshly drawn building's windows are.**
 *
 * > *"Let's auto spawn windows to either be a 4' window on the south side and
 * > 2' windows one per wall on the other walls."* — Tommy, 2026-11-03
 *
 * Asked what counts as the south side, he chose **walls facing dead S only** —
 * on a rectangle that is exactly one wall, and an octagon's SE and SW walls get
 * the 2ft like everyone else. Predictable, and it does not depend on the shape.
 *
 * ⚠ These are the SLOT widths, which is to say the header widths: the whole
 * assembly's footprint. The clear rough opening is narrower by one jack stud at
 * each side — *"actual RO slightly smaller because of the jack studs/plywood"*
 * — which `computeRoughOpeningWidthIn` has always done. With the default
 * plywood jacks that is 22.5in clear in a 2ft header and 46.5in in a 4ft one.
 *
 * Both are module figures (see `cornerPanelWidthIn` and
 * `windowHeaderDefaultWidthIn` for the same reasoning): 24in is one floor/roof
 * panel, 48in is two, so a header starts and ends on a deck joint.
 */
export const seedWindowWidthsIn: CatalogValue<{ southIn: number; elsewhereIn: number }> = {
  value: { southIn: 48, elsewhereIn: 24 },
  status: "pending-BI-confirmation",
  note: "Tommy's own stated sizes (4ft south, 2ft elsewhere), chosen for the 2ft/4ft module and for southern exposure, not from a window schedule or a daylighting calculation.",
};

export const sillHeaderHeightInRange: CatalogRange = {
  minIn: 16.75,
  maxIn: 33.5,
  status: "confirmed",
  note: "424-850mm on the mfr spec sheet (16¾\"-33½\") — governs a sill panel's own height/depth (sillDefaultHeightIn's 32in default already fits) and the derived header depth (computeHeaderHeightIn) once sill height becomes independently draggable per window.",
};

/**
 * The narrowest sill panel Building Integrity's shop will build — the same
 * rule as `fabricationMinPanelWidthIn`, because a sill IS a short
 * Standard Panel (same construction, just a shorter height).
 *
 * ⚠ **IT WAS 24IN UNTIL 2026-11-28 AND IT MOVED BECAUSE THAT RULE MOVED, NOT
 * ON A SEPARATE DECISION.** Tommy replaced the flat 2ft floor with the panel's
 * own depth (*"2ft no longer the min, panel depth is"*), and the reason a sill
 * took the 2ft figure in the first place — he was asked directly whether the
 * rule governed sills and said yes, on the grounds that a sill is a short
 * Standard Panel — is a reason that carries the new rule across unchanged.
 * ⚠ **This is a derived change, so it is the one of the two that should be
 * questioned if either is wrong**: he named panels, not sills, on 2026-11-28.
 *
 * **A Building Integrity value SUPERSEDING the manufacturer's, not a
 * rounding.** It read 23.625in — 600mm on the mfr spec sheet — until
 * 2026-09-24. That older figure and its provenance are kept in the note
 * below rather than deleted, because the honest record of a number moving
 * is "it was X from this source, it is now Y on that authority", not a
 * silently edited constant. ⅜in is small enough that this could have been
 * mistaken for a rounding, which is exactly why it is written down: it is a
 * decision, and it reaches the Review Log so a reviewer sees it.
 *
 * **It was deliberately NOT moved when `fabricationMinPanelWidthIn` was
 * added** (Smearforn Stage 1) — a dimension changing because a shop said so
 * is its own change, not a side effect of recording a different value.
 */
export const sillMinWidthIn: CatalogValue<number> = {
  value: 15.5,
  status: "confirmed",
  note:
    "Follows `fabricationMinPanelWidthIn` — the panel's own depth, 15.5in at the default thickness. " +
    "Tommy, 2026-11-28: \"2ft no longer the min, panel depth is\". He named PANELS; a sill takes it because " +
    "a sill is a short Standard Panel, which is the same reason he gave for sills taking the old 2ft rule " +
    "when asked directly on 2026-09-24 (\"I can't make any panels that are left to right elevation view " +
    "shorter than 2'\" — \"does that also govern sills?\" — yes; spec, \"Project Smearforn\" Open Items and " +
    "\"Three neighbours in data.ts\"). It read 24in from then until 2026-11-28. " +
    "⚠ TWO superseded figures are kept here rather than deleted, because a value that has moved twice should " +
    "read as having moved twice: before 2026-09-24 this was the manufacturer's 600mm (23.622in, which rounds " +
    "to 23⅝\" at the app's nearest-1/8in convention). Building Integrity's own shop capability outranks the " +
    "mfr sheet for what Building Integrity fabricates — which is now visible in the numbers, since 15.5in is " +
    "below the mfr figure rather than above it.",
};

export const doorRoughOpeningSelectedHeightIn: CatalogValue<number> = {
  value: 82.5,
  status: "confirmed",
  note: "Tommy: default selected door Rough Opening height (the door unit's own spec height) — see computeDoorRoughOpeningHeightIn, which subtracts the toe-up height to get the real built RO height.",
};

export const toeUpHeightIn: CatalogValue<number> = {
  value: 1.5,
  status: "confirmed",
  note: "Tommy: \"toe up height (usually 1.5in)\" — the floor-to-wall-panel toe-up member's height, subtracted from the selected door RO height to get the real built door RO height (and jack stud height).",
};

/** Header height has no confirmed real formula yet (unlike the door RO
 * height above) — an illustrative default shared by every header/opening-
 * assembly preview (Shop Drawing pages, Building3DView) so they all agree
 * on the same number rather than each picking their own. */
export const headerPreviewHeightIn: CatalogValue<number> = {
  value: 18,
  status: "pending-BI-confirmation",
  note: "Illustrative default — headers don't have their own confirmed real height yet (same gap as the jack stud's own placement mechanism).",
};

// --- Standard panel BOM (Panel Set 1, Tommy) ---------------------------------
// Applies to standard and braced panels (braced = standard panel with bracing
// carved in after fabrication — identical wood BOM). Corner and safety-gap
// panels don't have a BOM yet, so their wood contribution stays unmodeled.

export const standardPanelBom = {
  status: "confirmed" as const,
  note: "Panel Set 1 standard panel: 48\" wide x 120\" tall x 15.5\" deep. Formal Braced Panel spec write-up still pending next round, but this BOM and the placement rules were given directly.",
  bottomPlateSkin: { qty: 1, thicknessIn: 0.75, widthIn: 15.5, lengthIn: 48, material: "plywood" as const },
  bottomPlate2x4s: { qty: 2, lengthIn: 45, material: "lumber" as const },
  topPlateAssembly: { qty: 1, note: "Identical to bottom plate assembly (1 skin + 2x 2x4s), installed inverted." },
  studs: { qty: 4, lengthIn: 118.5, material: "lumber" as const },
  girts: {
    qty: 2,
    block: { lengthIn: 15.5, material: "lumber" as const },
    web: { thicknessIn: 0.5, widthIn: 8.75, lengthIn: 46, material: "plywood" as const },
  },
  nailer: {
    qty: 1,
    optional: true,
    thicknessIn: 1.5,
    widthIn: 3.5,
    lengthIn: 115.5,
    material: "lumber" as const,
    note: "\"With nailer\" vs \"bare standard\" — optional per Tommy's decisions log.",
  },
};

/**
 * How far apart the VERTICAL NAILER OVERLAY's 2x4s may sit, face to face.
 *
 * > *"Vertical nailers is actually a totally different bracing pattern
 * > overlay. Let's make that a button that turns all of the panels into
 * > straight up and down 2x4s just on the exterior."* — Tommy, 2026-11-02
 *
 * > *"The way I want to build these is 24\" spacing, which works well enough
 * > for lumber and sheet goods. We can drop 16\" being meaningful."*
 * > — Tommy, 2026-11-04
 *
 * ⚠ **HIS NUMBER ADDS NO BOARDS, AND HE CHOSE IT KNOWING THAT.** It was put
 * to him that 24in or more is a no-op, and this is the answer. The reason is
 * `MAX_STUD_SPACING_IN`: a standard panel already carries a vertical every
 * 24in so a floor or roof seam lands on a stud, so every panel this app builds
 * ALREADY satisfies 24in and the overlay has nothing to add. A 48in panel's
 * own verticals sit at 23.25in on centre.
 *
 * So what the overlay is, at his number, is a **guarantee rather than a
 * generator**. The Vertical Nailers pattern means "no diagonals, and the
 * centre nailer studs stay" — which is a real difference from the Carrot
 * Pattern, since that one DELETES the centre studs to make room for the legs.
 * If a panel is ever drawn with a bay wider than this — a width change, a new
 * panel type, a different stud rule — nailers appear on their own instead of
 * the wall quietly going unnailable. Nothing here pretends to add wood that
 * his shop does not cut.
 */
export const nailerOverlaySpacingIn: CatalogValue<number> = {
  value: 24,
  status: "confirmed" as const,
  note:
    "Tommy, 2026-11-04: \"The way I want to build these is 24\" spacing, which works well enough for lumber and " +
    "sheet goods. We can drop 16\" being meaningful.\" Said after being told that 24in or more adds no boards, " +
    "because MAX_STUD_SPACING_IN already puts a vertical every 24in for the floor/roof seam. The overlay is " +
    "therefore a guarantee, not a generator: it adds a nailer only to a bay this app would otherwise leave wider " +
    "than his spacing.",
};

/** The panel width the BOM above is actually dimensioned for — compare against the selected standard width to know if the wood-weight calc is exact or approximate. */
export const standardPanelBomReferenceWidthIn = 48;

export const bomWidthMismatchWarning = {
  status: "pending-BI-confirmation" as const,
  note: `Selected standard width differs from Panel Set 1's reference width (${standardPanelBomReferenceWidthIn}in) that the wood BOM (plates, studs, girts) is actually dimensioned for — wood weight is an approximation at this width until the BOM is made parametric to panel width.`,
};

export const referenceDensities = {
  plywoodLbFt3: { value: 36, status: "confirmed" as const, note: "Plywood/OSB reference density." },
  framingLumberLbFt3: {
    value: 30,
    status: "pending-BI-confirmation" as const,
    note: "Midpoint of spec's given range (25-35 lb/ft3 @ 10% moisture) — no single confirmed value, so the calc uses the midpoint for this specific number while the BOM geometry itself is confirmed.",
  },
};

// --- Seismic bracing (Tommy) --------------------------------------------------
//
// Two genuinely different IRC R602.10 concepts, previously conflated into
// one number — researched directly for this rewrite (see PR discussion):
//
// - BRACED WALL PANEL spacing: how far apart the individual braced panels
//   are ALONG one wall line — IRC R602.10.2.2: for intermittent bracing methods in Seismic
//   Design Category A/B/C, adjacent braced wall panels may be no more than
//   20ft apart, and a panel must start within 10ft of each end of the wall
//   line. Higher categories (D0-D2) don't tighten this spacing number
//   directly in the code — they instead raise the required AMOUNT/length
//   of bracing per line (a percentage-of-wall-length calculation this app
//   doesn't model), so `seismicBracedPanelSpacingFt`'s 3-tier "high/
//   moderate/low" scheme below is Building Integrity's own simplified
//   PROXY for that (tighter panel spacing -> more braced panels -> more
//   shear capacity), not a literal code table lookup.
// - BRACED WALL LINE spacing: how far apart two PARALLEL wall lines
//   needing bracing can be, in plan — a completely separate number (this
//   app doesn't check it geometrically yet; `bracedWallLineSpacingFt`
//   below is informational). IRC Table R602.10.1.3 (2021 IRC): up to 60ft
//   for lower/wind-governed categories; R602.10.1.1's older SDC D0-D2 rule
//   caps this at 25ft per story (both directions), with an exception up to
//   35ft for a single room <=900sqft per dwelling unit.
//
// Every number here varies by exact bracing method, wind exposure, story
// count, and adopted code EDITION/jurisdiction amendment — treat these as
// a reasonable illustrative default, not a substitute for a real R602.10
// (or local equivalent) calculation by the project's engineer/plan
// reviewer.

export type SeismicZone = "high" | "moderate" | "low";

/** Braced WALL PANEL spacing (within one wall line). Capped at the real IRC
 * R602.10.2.2 max (20ft, SDC A/B/C, intermittent bracing) for the "low" tier;
 * moderate/high tighten further as BI's own simplified proxy for rising
 * seismic demand (see the block comment above).
 *
 * ⚠ **Since 2026-11-02 this drives ONE rule, and it is not the ground
 * floor's** (B17). It used to seed a braced panel every `spacingIn` along
 * every wall run, plus one at each corner; both rules were retired because the
 * wall brace pattern braces every standard panel anyway, and because Tommy
 * wants the design described TO an engineer rather than prescribed FROM a zone:
 * *"Id rather have a pattern be described to an engineer with estimated values
 * rather than prescribe an engineer seismic zone thing."* What still reads this
 * is `applyAdditionalRowBracedPattern`, the upper-row rule for a wall tall
 * enough to spawn a second band of panels, which the per-slot pattern does not
 * reach. */
export const seismicBracedPanelSpacingFt: Record<SeismicZone, number> = {
  high: 12,
  moderate: 16,
  low: 20,
};

export const seismicBracedPanelSpacingStatus = {
  status: "pending-BI-confirmation" as const,
  note:
    "Braced WALL PANEL spacing (distance between individual braced panels along one wall line) — low=20ft matches " +
    "IRC R602.10.2.2's real max for intermittent bracing in Seismic Design Category A/B/C; moderate=16ft/high=12ft " +
    "are Building Integrity's own tightening as a simplified proxy for higher seismic demand (real code raises the " +
    "required bracing AMOUNT/percentage in SDC D0-D2, not this spacing number directly). Not a substitute for a " +
    "jurisdiction- and method-specific R602.10 calculation.",
};

/** Braced WALL LINE spacing (distance between parallel wall lines needing
 * bracing, in plan) — a DIFFERENT limit than the panel spacing above, not
 * yet geometrically checked by this app (informational only). */
export const bracedWallLineSpacingFt: Record<SeismicZone, number> = {
  high: 25,
  moderate: 45,
  low: 60,
};

export const bracedWallLineSpacingStatus = {
  status: "pending-BI-confirmation" as const,
  note:
    "Braced WALL LINE spacing (distance between parallel wall lines, not between panels within one line) — low/" +
    "moderate=60/45ft interpolates IRC Table R602.10.1.3's wind/lower-Seismic-Design-Category allowance (up to " +
    "60ft); high=25ft matches the older SDC D0-D2 per-story cap (R602.10.1.1), which also allows a one-time " +
    "exception up to 35ft for a single room <=900sqft per dwelling unit (not modeled here). Not yet checked " +
    "against the drawn footprint — informational only. Code editions vary this figure; confirm against the " +
    "project's adopted code/jurisdiction.",
};

// --- Windows -------------------------------------------------------------------

export const standardWindowWidthsIn: CatalogValue<number[]> = {
  value: [24, 30, 36, 48, 60, 72],
  status: "pending-BI-confirmation",
  note: "Common construction window widths — not spec-given or Building-Integrity-sourced yet.",
};

export const windowHeaderWidthInRange: CatalogRange = {
  minIn: 24,
  maxIn: 120,
  status: "pending-BI-confirmation",
  note: "Tommy: window headers 'can be however wide up to 10 ft wide.' Floor matches today's smallest reachable window width; the 120in (10ft) ceiling is Tommy's own stated spec, not mfr-sourced like bigHeaderBeamWidthInRange's 118.125in.",
};

/** 5 standard window heights (Tommy: "an option for 5 different standard
 * window heights, and that should determine the height of the windows") —
 * a project-wide setting (like `standardWidthIn`), not per-window, same
 * unsourced-but-reasonable status as `standardWindowWidthsIn` above. This
 * IS the window's own Rough Opening height (sill-top to header-bottom) —
 * see `computeWindowHeaderHeightIn`, which derives the header's real
 * height from it (wall height minus this RO's own top elevation). */
export const standardWindowHeightsIn: CatalogValue<number[]> = {
  value: [24, 36, 48, 60, 72],
  status: "pending-BI-confirmation",
  note: "Common construction window heights — not spec-given or Building-Integrity-sourced yet, same status as standardWindowWidthsIn.",
};

export const standardWindowHeightDefaultIn: CatalogValue<number> = {
  value: 48,
  status: "pending-BI-confirmation",
  note: "Default among the 5 standard window height options — a common mid-size residential window height, not independently confirmed.",
};

// --- Foundation type ------------------------------------------------------------

/** Per-pier-product load-bearing capacity — deliberately not a single
 * shared unit: each pier product is rated the way its own industry
 * actually rates it (helical piles: direct axial capacity in lb; ground
 * screws: often rated in kN; concrete piers: soil bearing pressure in psf,
 * applied over the pier's own base area), so comparing across types means
 * comparing the *unit* too, not just the number. */
export interface PierLoadCapacity {
  value: number;
  unit: string;
  status: CatalogStatus;
  note: string;
}

export interface FoundationTypeDef {
  id:
    | "crawlspace"
    | "concrete-pier"
    | "ground-screw"
    | "cinderblock-pier"
    | "rubble-trench-beam"
    | "concrete-block-stem-wall"
    | "slab"
    | "basement"
    | "root-cellar";
  label: string;
  vaporNote: string;
  status: "confirmed" | "pending-BI-confirmation";
  /** Full pier/slab-to-wall-plate load path, in order — empty where not
   * yet defined (mirrors `status`/`vaporNote` for the same foundation). */
  loadPath: FoundationLoadPathStep[];
  /** True for foundation types supported on a grid of discrete piers
   * (spaced per `pierSpacingOptionsFt`, perimeter + interior infill) rather
   * than a continuous footer — helical pile, ground screw, and cast
   * concrete piers all qualify. */
  usesPierGrid: boolean;
  /** Only present for pier-based foundations — see PierLoadCapacity. */
  loadCapacity?: PierLoadCapacity;
}

const crawlspaceLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Helical screw pier",
    description: "Full-clearance vented crawlspace support, driven to depth/torque per site soil report (not modeled here).",
  },
  {
    label: "Pier to beam",
    description: "Wood beam bears on the pier cap.",
    fastenerConnection: "Pier to beam",
  },
  {
    label: "Beam to floor panel",
    description: "Floor panel bears on and fastens to the beam.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const concretePierLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Concrete pier",
    description: "Cast-in-place (or precast) concrete pier, spaced per the pier grid, sized/depth per site soil report (not modeled here).",
  },
  {
    label: "Pier to beam",
    description: "Wood beam bears on the pier cap.",
    fastenerConnection: "Pier to beam",
  },
  {
    label: "Beam to floor panel",
    description: "Floor panel bears on and fastens to the beam.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const groundScrewLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Ground screw",
    description: "Direct-drive ground screw (single large helix near the tip, no pre-drilling) — lighter-duty than a multi-helix helical pile, spaced per the pier grid, sized/depth per site soil report (not modeled here).",
  },
  {
    label: "Pier to beam",
    description: "Wood beam bears on the ground screw's bracket/cap.",
    fastenerConnection: "Pier to beam",
  },
  {
    label: "Beam to floor panel",
    description: "Floor panel bears on and fastens to the beam.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const cinderblockPierLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Cinderblock pier",
    description: "Stacked CMU (concrete masonry unit) blocks, mortared and capped, spaced per the pier grid, sized/depth per site soil report (not modeled here).",
  },
  {
    label: "Pier to beam",
    description: "Wood beam bears on the pier cap.",
    fastenerConnection: "Pier to beam",
  },
  {
    label: "Beam to floor panel",
    description: "Floor panel bears on and fastens to the beam.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const rubbleTrenchBeamLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Rubble trench",
    description: "Continuous trench, dug to frost depth, filled with drainage stone/rubble — depth/width per site soil report and frost line (not modeled here).",
  },
  {
    label: "Grade beam",
    description: "Continuous concrete grade beam poured on top of the trench, spanning its full length.",
  },
  {
    label: "Beam to floor panel",
    description: "Floor panel bears on and fastens to the grade beam.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const concreteBlockStemWallLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Footer",
    description: "Continuous concrete footer, sized per site soil report (not modeled here), bears the stem wall.",
  },
  {
    label: "CMU stem wall",
    description: "Stacked, mortared CMU (concrete masonry unit) blocks rise from the footer to grade — a masonry alternative to a poured-concrete stem wall.",
  },
  {
    label: "Sill plate",
    description: "Sill plate anchored to the top of the stem wall.",
  },
  {
    label: "Sill plate to floor panel",
    description: "Floor panel bears on and fastens to the sill plate.",
    fastenerConnection: "Floor panel to beam",
  },
  {
    label: "Floor panel to toe-up",
    description: "Toe-up (ext./int. 2x4 with 1.5\" wood fiberboard between, for thermal continuity) fastens to the floor panel edge.",
    fastenerConnection: "Toe-up to floor panel",
  },
  {
    label: "Toe-up to wall panel",
    description: "Wall panel bottom plate fastens to the toe-up, completing the load path into the wall.",
    fastenerConnection: "Wall panel to toe-up",
  },
];

const slabLoadPath: FoundationLoadPathStep[] = [
  {
    label: "Footer",
    description: "9\" deep x 3'-0\" wide continuous concrete footer, bears the stem wall.",
  },
  {
    label: "Stem wall",
    description: "10\" thick concrete stem wall rises from the footer to grade.",
  },
  {
    label: "Thermal shelf (lip)",
    description: "6\" down from the top of the stem wall, the wall steps in 4\" horizontally, forming a shelf that carries the slab edge.",
  },
  {
    label: "EPS foam thermal break",
    description: "2\" EPS foam runs down the stem wall's exposed upper 6\" face, then turns to run horizontally across the shelf — isolating the slab from the stem wall on both the side and the bottom.",
  },
  {
    label: "Slab",
    description: "Poured on top of the foam. Because the shelf sits only 6\" below the stem wall's top edge while the foam plus slab together are thicker than that, the slab's top surface ends up above the stem wall's top.",
  },
];

/**
 * Real, globally-purchasable ground-screw products (Tommy: "pick the top 3
 * options you see online especially if between them they can be bought all
 * around the world, and include them as sub objects with their relative
 * specs") — researched directly (manufacturer sites + ICC-ES/DIBt approval
 * documents), replacing the single unsourced 6kN placeholder below. Every
 * manufacturer publishes capacity as soil/torque/length/diameter-dependent
 * (not one flat number), so `representativeCapacityKN` is each product's
 * own published CEILING figure for its line (see `capacityBasis` for what
 * it actually represents) — not a substitute for that manufacturer's own
 * site-specific load tables.
 */
export interface GroundScrewProductDef {
  id: string;
  manufacturer: string;
  model: string;
  originCountry: string;
  diameterMm: number;
  /** Fully self-describing (not a bare number) — e.g. "1600-2000mm" or "per
   * design load" — since not every product publishes a simple mm range. */
  lengthMmRange: string;
  representativeCapacityKN: number;
  capacityBasis: string;
  availabilityNote: string;
  status: CatalogStatus;
  note: string;
}

export const groundScrewProducts: GroundScrewProductDef[] = [
  {
    id: "stopdigging-sgu",
    manufacturer: "StopDigging",
    model: "SGU",
    originCountry: "Sweden (design); distributed in Sweden, UK, Norway, Germany, Denmark, Switzerland, Finland, Netherlands, New Zealand, Australia, Canada, USA",
    diameterMm: 67,
    lengthMmRange: "sized per design load (no fixed length published)",
    representativeCapacityKN: 6,
    capacityBasis: "tested compression capacity (612kg) for the base SGU model — also rated 4.5kN tensile / 2.5kN lateral",
    availabilityNote: "Confirmed active distribution in 12 countries across Europe, Oceania, and North America — the broadest confirmed footprint of these 3.",
    status: "confirmed",
    note: "Light-duty, deck/shed-scale reference point — closest match to this catalog's original placeholder figure, now a sourced real product instead of an unsourced guess.",
  },
  {
    id: "ags-model-3",
    manufacturer: "American Ground Screw (AGS)",
    model: "Model 3",
    originCountry: "USA",
    diameterMm: 76,
    lengthMmRange: "1600-2000mm",
    representativeCapacityKN: 200,
    capacityBasis: "ICC-ESR-4160 certified ultimate compression ceiling across the model's diameter/length range (up to 45 kips / ~200kN compression, 20+ kips / ~89kN uplift)",
    availabilityNote: "ICC-ESR-4160 certified — accepted by building departments in all 50 US states without extra engineering letters or special inspection. Primary confirmed market is the USA.",
    status: "confirmed",
    note: "The only one of these 3 with a US model-code evaluation report (ESR-4160) backing it — best fit when the project needs a code-recognized citation, not just a manufacturer claim.",
  },
  {
    id: "krinner-v89",
    manufacturer: "Krinner Schraubfundamente",
    model: "V89 (V-series)",
    originCountry: "Germany",
    diameterMm: 89,
    lengthMmRange: "300-2000mm (extendable)",
    representativeCapacityKN: 200,
    capacityBasis: "DIBt-approved (German national technical approval) for structural loads; Krinner's own V89/V114/V140 test rig is rated to 200kN",
    availabilityNote: "Krinner states the product line is available worldwide, with confirmed distribution through dealers in the US (e.g. Rexel) in addition to Europe.",
    status: "confirmed",
    note: "Krinner's own site states worldwide availability — the strongest single-manufacturer global claim of these 3, though StopDigging's confirmed country list is broader.",
  },
];

export const groundScrewProductsStatus = {
  status: "pending-BI-confirmation" as const,
  note:
    "3 real products researched directly from manufacturer/certification sources (not Building-Integrity-sourced) — a starting reference set, not an exhaustive market survey. Every figure above is each " +
    "manufacturer's own published ceiling/test rating, not a site-specific allowable value; an actual project still needs that manufacturer's own load table + a site soil report/torque correlation.",
};

export const foundationTypes: FoundationTypeDef[] = [
  {
    id: "crawlspace",
    label: "Vented crawlspace (helical pile)",
    vaporNote: "Floor is more vapor-open on the bottom (Mento-type layer) — full load path: helical pier -> wood beam -> floor panel -> toe-up -> wall panel bottom plate.",
    status: "confirmed",
    loadPath: crawlspaceLoadPath,
    usesPierGrid: true,
    loadCapacity: {
      value: 12000,
      unit: "lb (axial compression, per pile)",
      status: "pending-BI-confirmation",
      note: "Placeholder mid-range figure for a multi-helix residential helical pile (industry range ~4,000-30,000 lb depending on helix count/soil) — needs Building Integrity's own product spec + site soil report.",
    },
  },
  {
    id: "concrete-pier",
    label: "Concrete Pier (Poured Column)",
    vaporNote: "Same vapor logic as the helical-pier crawlspace (vented, more vapor-open on the bottom) — only the pier material/install method differs.",
    status: "pending-BI-confirmation",
    loadPath: concretePierLoadPath,
    usesPierGrid: true,
    loadCapacity: {
      value: 1500,
      unit: "psf (allowable soil bearing pressure, applied over the pier's own base area)",
      status: "pending-BI-confirmation",
      note: "IRC prescriptive default for undocumented/assumed soil (Table R401.4.1) — a real design needs an actual site soil report, not this default.",
    },
  },
  {
    id: "ground-screw",
    label: "Ground screw",
    vaporNote: "Same vapor logic as the helical-pier crawlspace (vented, more vapor-open on the bottom) — only the pier material/install method differs.",
    status: "pending-BI-confirmation",
    loadPath: groundScrewLoadPath,
    usesPierGrid: true,
    loadCapacity: {
      value: 6,
      unit: "kN (ultimate, per screw) — light-duty default; see groundScrewProducts for 2 higher-capacity, code-certified options",
      status: "pending-BI-confirmation",
      note: "Matches StopDigging's SGU model (see groundScrewProducts) as the default light-duty reference — American Ground Screw's Model 3 (ICC-ESR-4160) and Krinner's V89 both rate to a ~200kN ceiling for heavier point loads. Still needs Building Integrity's own product spec + site soil report before a real design.",
    },
  },
  {
    id: "cinderblock-pier",
    label: "Cinderblock Pier",
    vaporNote: "Same vapor logic as the helical-pier crawlspace (vented, more vapor-open on the bottom) — only the pier material/install method differs.",
    status: "pending-BI-confirmation",
    loadPath: cinderblockPierLoadPath,
    usesPierGrid: true,
    loadCapacity: {
      value: 1500,
      unit: "psf (allowable soil bearing pressure, applied over the pier's own base area)",
      status: "pending-BI-confirmation",
      note: "Treated the same as a poured concrete pier's IRC prescriptive default (Table R401.4.1) pending Building Integrity's own product spec — a real design needs an actual site soil report, not this default.",
    },
  },
  {
    id: "rubble-trench-beam",
    label: "Rubble Trench w/ Beam",
    vaporNote: "Vapor logic not yet defined for this foundation type.",
    status: "pending-BI-confirmation",
    loadPath: rubbleTrenchBeamLoadPath,
    usesPierGrid: false,
  },
  {
    id: "concrete-block-stem-wall",
    label: "Concrete Block Stem Wall",
    vaporNote: "Vapor logic not yet defined for this foundation type.",
    status: "pending-BI-confirmation",
    loadPath: concreteBlockStemWallLoadPath,
    usesPierGrid: false,
  },
  {
    id: "slab",
    label: "Thermally broken slab",
    vaporNote: "Slab is isolated from the stem wall by a continuous wrap of 2\" EPS foam (side + bottom) — see the Detail Guide Page below for the full detail. Full vapor-perm modeling (like the wall assembly's) is still pending.",
    status: "pending-BI-confirmation",
    loadPath: slabLoadPath,
    usesPierGrid: false,
  },
  {
    id: "basement",
    label: "Unvented basement",
    vaporNote: "Vapor logic not yet defined for this foundation type.",
    status: "pending-BI-confirmation",
    loadPath: [],
    usesPierGrid: false,
  },
  {
    id: "root-cellar",
    label: "Root cellar",
    vaporNote: "Vapor logic not yet defined for this foundation type.",
    status: "pending-BI-confirmation",
    loadPath: [],
    usesPierGrid: false,
  },
];

// --- Pier grid spacing ------------------------------------------------------

export const pierSpacingOptionsFt = [6, 8, 10, 12] as const;

export const pierSpacingDefaultFt = 8;

export const pierSpacingStatus = {
  status: "confirmed" as const,
  note: "Pier grid spacing choices (Tommy) — applies to any pier-based foundation (helical or concrete).",
};

// --- Concrete embodied carbon ------------------------------------------------

const KG_M3_TO_KG_FT3 = 1 / 35.3147;

/** Cast concrete pier dimensions used for the embodied-carbon volume calc
 * — a placeholder until real sizing (depends on site soil report and
 * load) is available. */
export const concretePierDimensions = {
  diameterIn: 12,
  depthFt: 4,
  status: "pending-BI-confirmation" as const,
  note: "Placeholder pier size (12in diameter x 4ft depth) for the embodied-carbon calc — actual sizing depends on site soil report and load, not modeled here.",
};

export const concreteEmbodiedCarbonKgPerFt3: CatalogValue<number> = {
  value: 400 * KG_M3_TO_KG_FT3,
  status: "pending-BI-confirmation",
  note: "~400 kg CO2e/m3 for standard ready-mix concrete (common LCA literature range 300-450 kg CO2e/m3, e.g. ICE database), converted to kg CO2e/ft3 — needs Building Integrity's own mix design/supplier EPD before treating as final.",
};

/**
 * ⚠ **Foundations made largely of concrete or masonry whose VOLUME this
 * app does not compute.**
 *
 * `computeConcretePierVolume` only knows cylindrical piers, so
 * `concretePierVolumeFt3` is 0 for every other foundation — and the Project
 * Totals carbon line used to render that 0 as
 * *"Concrete embodied: −0.0 kg CO2e (none for this foundation type)"*.
 * For a helical pile or a ground screw that is true. **For a thermally broken
 * slab it is false and it flatters the building**, because the net carbon
 * figure is straw sequestered MINUS concrete emitted, and a missing debit
 * makes the number look better than the building is.
 *
 * Measured on The Cindy (55'-3" x 34'-10") 2026-11-29, from the confirmed
 * dimensions in `slabFoundationDimensions`: a 6in slab over the footprint is
 * ~962 ft³, the 9in x 36in footer round a 180ft perimeter ~405 ft³, and
 * the 10in x 24in stem wall ~300 ft³ — about **1,670 ft³**, which at
 * this app's own `concreteEmbodiedCarbonKgPerFt3` is roughly **19 tonnes of
 * CO₂e**. The project reported +29.1 tonnes sequestered with the slab
 * selected, so counting it would cut the claimed net benefit by about two
 * thirds.
 *
 * ⚠ Listing an id here does NOT model it. It makes the omission say so
 * instead of printing a zero — the same convention
 * `PanelWeightComponent.weightKg` uses, where null means *applicable but not
 * yet modelled* and is never silently treated as 0. Remove an id from this
 * list only when its volume is actually computed.
 */
export const foundationTypesWithUnmodelledConcrete: readonly FoundationTypeDef["id"][] = [
  "cinderblock-pier",
  "rubble-trench-beam",
  "concrete-block-stem-wall",
  /* ⚠ "slab" LEFT THIS LIST on 2026-11-29, which is the only way an id
     should ever leave it: `computeSlabFoundationConcreteVolume` now measures
     the slab, the footer and the stem wall from the drawn footprint, so the
     carbon line carries a real debit instead of a caveat. The other four are
     still unmeasured. */
  "basement",
];

/**
 * ⚠ **The foundation is a SPEC, not a line item.** Tommy, 2026-11-29, asked
 * whether the foundation belonged in the price at all:
 *
 * > *"For anything that has a slab we will not be pouring it so we can derive
 * > some specs for it, but no need to price it at all."*
 *
 * So the concrete this app measures is **output, not cost**. Building
 * Integrity sells panels; somebody else pours the footer, the stem wall and
 * the slab, and they need the dimensions and the volume to do it. Two
 * consequences, and they point opposite ways on purpose:
 *
 * - **Carbon counts it.** `concreteEmbodiedCarbonKgPerFt3` is applied to the
 *   full measured volume, because the net figure is straw sequestered MINUS
 *   concrete emitted and the building really does cause that pour. Who writes
 *   the cheque does not change the atmosphere.
 * - **Price does not.** No foundation of any of the nine types has ever
 *   reached `price.total`, so this decision confirms what the code already
 *   did rather than changing it. What it changes is that the sheets now SAY
 *   so: a volume printed in a materials table otherwise reads like something
 *   somebody is charging for.
 *
 * His sentence was about the slab. It is recorded as the rule for every
 * foundation type because no other type is priced either, and a reader
 * comparing two foundations should not have to wonder whether one of them is
 * quietly in the number.
 */
export const foundationConcreteInPrice: CatalogValue<boolean> = {
  value: false,
  status: "confirmed",
  note: "Building Integrity does not pour the foundation (Tommy, 2026-11-29: 'we will not be pouring it so we can derive some specs for it, but no need to price it at all'), so measured concrete is a spec for whoever does pour it and never a dollar line. It still carries its embodied carbon — the building causes the pour whoever pays for it.",
};

// --- Thermally broken slab detail --------------------------------------------

/** Footer/stem-wall/lip/foam dimensions (Tommy) — slabThicknessIn and
 * stemWallHeightIn are the two assumed placeholders (not yet given):
 * slabThicknessIn is chosen so the slab, poured on 2in foam sitting on
 * the 6in-down shelf, clearly clears the stem wall's top edge, matching
 * the described detail; stemWallHeightIn is illustrative only (actual
 * height is site/frost-depth dependent, not modeled). */
export const slabFoundationDimensions = {
  footerDepthIn: 9,
  footerWidthIn: 36,
  stemWallThicknessIn: 10,
  stemWallHeightIn: 24,
  lipDepthFromTopIn: 6,
  lipShelfWidthIn: 4,
  epsFoamThicknessIn: 2,
  slabThicknessIn: 6,
  status: "pending-BI-confirmation" as const,
  note: "Footer (9in x 3'-0\"), stem wall thickness (10in), lip (6in down from top, 4in shelf), and EPS foam (2in) are confirmed (Tommy). Slab thickness (6in) and overall stem wall height (24in) are assumed placeholders, not yet given.",
};

// --- Density ----------------------------------------------------------------

export const targetDensityKgM3: CatalogValue<number> = {
  value: 112.13,
  status: "confirmed",
  note: "7 lb/ft3 (Tommy) — supersedes the earlier ~4.7 lb/ft3 (75 kg/m3) literature-derived starting point. General optimal range 70-120 kg/m3; floor ~50 (collapse risk); ceiling ~150 (impractical, thermal falloff). A comparable European straw-panel producer's own WUFI reports model at 100 kg/m3.",
};

export const densityRangeKgM3 = {
  min: 70,
  max: 120,
  collapseFloor: 50,
  impracticalCeiling: 150,
  status: "confirmed" as const,
  note: "General optimal range and hard floor/ceiling from spec's density discussion.",
};

export const strawCoreVdrf: CatalogValue<number> = {
  value: 1.3,
  status: "confirmed",
  note: "Comparable producer's WUFI reports — confirms straw is non-limiting for vapor calcs.",
};

// --- Price -------------------------------------------------------------------

export const priceRates = {
  /**
   * ⚠ **THE PRICE. One flat rate, every bucket, per square foot of coverage.**
   *
   * > *"it would just make it easy peasy and i believe well within our price
   * > point abilities to just give floors, walls, and roof panels a flat
   * > $25/sq ft of coverage. public users should see that price."*
   * > — Tommy, 2026-11-08
   *
   * Asked whether the buckets he did not name — the gable row, the beams and
   * truss plates, the Big Header — should keep their own rates, he answered
   * **"Flat $25 for absolutely everything"**. So this is the only rate the
   * total reads. Every `*PerSqFt` figure below it is kept for reference and
   * **nothing computes with them any more**; see the note at the bottom of
   * this object.
   *
   * ⚠ **PLYWOOD JACK STUDS ARE INSIDE THIS NUMBER**, by his own answer, and
   * that is written here so nobody later adds them a second time:
   *
   * > *"Id like to still consider exactly pricing each panel (and plywood jack
   * > stud that takes up very little surface area but still costs money) as an
   * > attributes in play, maybe plywood jacks just have a flat fee associated
   * > with them."*
   *
   * He chose "explicitly rolled into the $25" over a separate fee. A jack stud
   * occupies almost no coverage area, so charging it by area under-charges it
   * — that is a known and accepted rounding, not an oversight.
   *
   * ⚠ **IT IS A PRICE, NOT A COST.** There is no cost data anywhere in this
   * app: not material, not labour, not overhead. So nothing here can tell you
   * whether $25/sq ft is profitable, and the per-type rates below could not
   * either — they were prices too (see the note). "Is there margin at $25" is
   * a question that lives outside this file.
   */
  coveragePerSqFt: 25,
  standardPerSqFt: 28,
  cornerPerSqFt: 36,
  bracedPerSqFt: 32,
  headerSillPerSqFt: 34,
  columnPerSqFt: 36,
  /**
   * A **Big Header** panel, by its own elevation face.
   *
   * > *"Big Header price rate: $25/sq ft."* - Tommy, 2026-11-05, asked
   * > directly, because this was the one panel type the app could place and
   * > then charge nothing at all for.
   *
   * His number, not a placeholder - which is why it sits in this block under
   * the shared `confirmed` status rather than in its own `CatalogValue`, the
   * way the retired beam rate had to.
   *
   * ⚠ Superseded for the TOTAL by `coveragePerSqFt` on 2026-11-08, when he
   * put every bucket on one rate. $25 is what a Big Header was already
   * charged, so this is the one panel type whose price did not move.
   *
   * It is the one rate here BELOW the standard panel's $28. Worth saying out
   * loud, because it reads like a mistake and is not: a Big Header is mostly
   * air - two chords, a W-web and two jack studs, with no straw, no girts and
   * no full-height skins - so a square foot of it is less panel than a square
   * foot of anything else on this list.
   */
  bigHeaderPerSqFt: 25,
  roofPerSqFt: 42,
  /**
   * Floor and roof PANELS, by covered area.
   *
   * > *"Beams and roof and floor panels should all have their own prices.
   * > Beam and column pieces should be counted in materials and floor and
   * > roof should be $24/sq ft coverage."* — Tommy
   *
   * ⚠ **Coverage, not elevation face.** Every rate above prices a panel by
   * the face it stands up as. A deck panel lies down, so the area that
   * matters is the floor or roof it covers — and for a roof that is its
   * SLOPED area, the material actually bought and hung, not the ground it
   * shades. `DeckPanelTakeoff.coverageSqFt` is measured that way.
   */
  floorPanelPerSqFt: 24,
  roofPanelPerSqFt: 24,
  /**
   * ⚠ **`totalModifier` IS GONE, AND IT WAS DOUBLE-COUNTING.** It was a 1.3x
   * "fabricator/admin markup" applied on top of the per-type rates, and the
   * code described those rates as base material cost. Asked directly on
   * 2026-11-08, Tommy answered: **"those rates were all-in prices, the 1.3x is
   * double counting."**
   *
   * So for as long as it existed, every fabricator-, admin- and engineer-side
   * total in this app was 1.3x the real price, and the figure shown to PUBLIC
   * viewers — which the UI apologetically called "the base material cost
   * only" — was the correct one. Removing it takes 23% off the number those
   * three roles saw.
   *
   * Its replacement is not another multiplier. `coveragePerSqFt` above is the
   * price, and a fabricator adjusts THAT — one number, in dollars, so there
   * is nothing left for a second factor to silently multiply.
   */
  status: "confirmed" as const,
  note:
    "ONE RATE: total = sum(every priceable area) x coveragePerSqFt. $25/sq ft of coverage across every bucket " +
    "- floor panels, wall panels of every type, roof panels, the gable row, beams, truss plates, box beams, " +
    "Mid-Wall Bond Beams and Big Headers - Tommy 2026-11-08, who answered \"Flat $25 for absolutely everything\" " +
    "when asked about the buckets his instruction did not name. Plywood jack studs are INSIDE this rate by his " +
    "own answer, not charged separately. A fabricator or proposer may adjust the rate (he wants to test $20/sq ft); " +
    "PUBLIC viewers always see the catalog default above, never an adjusted one, because \"the public user should " +
    "definetely not be the one seeing what could be the lowest price point\". " +
    "THE PER-TYPE RATES BELOW ARE NO LONGER USED BY ANY TOTAL. They are kept because he asked to keep per-panel " +
    "pricing in play as a possibility, and they are left exactly as he gave them: standard $28, corner $36, " +
    "braced $32, header/sill $34, column $36, Big Header $25, gable row $42, floor and roof panels $24/sq ft of " +
    "coverage. They were ALL-IN PRICES, not costs - his 2026-11-08 correction - which is why the 1.3x modifier " +
    "that used to sit on top of them was double counting and has been deleted.",
};

/**
 * ⚠ **`shopItemRates` IS GONE — it lived for about four hours and it was
 * wrong by a factor of thirteen.**
 *
 * It held Tommy's 2026-11-15 table: plywood jack studs and safety gaps $4/sq
 * ft, LVLs $10/sq ft per LVL, beams and columns from dimensional lumber $60/sq
 * ft, each charged on the piece's largest face. Asked the same day to check
 * those against reality — *"lets research some prices and set some prices
 * where the price we come up with the app is somewhere roughly 2.2x the raw
 * materials cost"* — the answer was that they did not survive contact with a
 * lumber yard:
 *
 *   one 2x4, 10ft        $175.00 charged       27.6x its materials
 *   one 2x12, 10ft       $562.50 charged       29.6x its materials
 *   a safety gap sheet    $51.67 charged        2.8x its materials
 *   one 2x9 LVL web      $ 75.00 charged        0.8x — BELOW COST
 *
 * ⚠ **A square-foot rate was never going to work for stock, at any value.**
 * A rate per square foot is a rate per unit of SURFACE; lumber is sold by
 * VOLUME. A 3/4in plywood sheet and a 2x12 of the same face area differ in
 * cost by roughly fifteen times, so no single number covers both, and the
 * three-way split by material only narrowed the error rather than removing it.
 *
 * Shop items are now priced at 2.2x their real stock cost — see
 * `materialCosts.ts` for the researched prices and `shopItemPrice.ts` for the
 * arithmetic and for why items and panels deliberately use different methods.
 * `priceRates.coveragePerSqFt` below is unchanged and still prices every straw
 * panel.
 *
 * ⚠ The LARGEST-FACE rule from that same instruction SURVIVES and is not
 * part of what was wrong. It is still what the exported `Sq ft` column reports
 * for a shop item (`shopItemFace.ts`), because that column is about what a
 * crew handles and is credited for, not about what the piece cost.
 */

/**
 * ⚠ **`beamPriceRatePerSqFt` IS GONE, AND THAT RETIRES A REVIEW LOG ENTRY.**
 *
 * It existed because Tommy asked for beams to have their own price and gave
 * no figure, so the bucket was seeded at the roof rate ($42/sq ft) and carried
 * `pending-BI-confirmation` to stop that seed reading as his number. On
 * 2026-11-08 he answered the question it was waiting on — **"Flat $25 for
 * absolutely everything"** — so beams, truss plates, box beams and Mid-Wall
 * Bond Beams are priced at `coveragePerSqFt` like every other bucket, by his
 * own decision.
 *
 * The placeholder is deleted rather than set to 25, because a `CatalogValue`
 * exists to mark a number nobody has confirmed, and this one is now confirmed.
 * Its Review Log entry ("the BEAM rate itself is unset") is deleted with it.
 *
 * ⚠ Note what this did to the money: beams drop from $42 to $25 per square
 * foot, and the area they are charged against is still a stand-in — these are
 * linear members with no real width-x-wall-height face, so each piece is
 * priced on its own covered length x its own assembly's cross-sectional
 * height. That stand-in is unchanged and is NOT what he confirmed; he
 * confirmed the rate.
 */

// --- Panel type roster --------------------------------------------------------

const STRUCTURAL_PENDING_NOTE =
  "Pending Building Integrity's own pre-engineering numbers. Possibly covered by \"For Baleheads Only\" NDS 2018 (ASD) ClearCalcs doc — still unconfirmed whether that's Building Integrity's own engineering.";

export const panelTypes: PanelTypeDef[] = [
  {
    id: "standard",
    label: "Standard",
    description: "Baseline wall panel.",
    loadBearingCapacity: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "corner",
    label: "Corner",
    description:
      "Corner connection panel — same construction as the Column Panel (Tommy): 24in standard-panel core + " +
      "3/4in plywood on both tall sides + 2x4 blocking every 16in, both sides, in addition to girts. 25.5in wide overall.",
    loadBearingCapacity: {
      status: "pending-BI-confirmation",
      note: `Bears load from 2 intersecting walls at the shared corner, not just 1. ${STRUCTURAL_PENDING_NOTE}`,
    },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "column",
    label: "Column",
    description:
      "Reinforced/plywood-sided, for >12' runs needing beam bearing under roof panels; not needed under trusses. " +
      "24in standard-panel core + 3/4in plywood on both tall sides + 2x4 blocking every 16in, both sides, in " +
      "addition to girts — always fabricated 25.5in wide (Tommy). The wall-slot reserved for a Column Panel is " +
      "always this same 25.5in (COLUMN_TOTAL_WIDTH_IN) — converting a panel to Column via the click-cycle " +
      "re-tiles the rest of the wall around exactly that reservation, so the standard panels on either side " +
      "always close up flush with no unaccounted gap.",
    loadBearingCapacity: {
      status: "pending-BI-confirmation",
      note: `This type exists specifically for higher point-load bearing (roof beam reactions on long runs) — expected to rate above standard/corner once modeled. ${STRUCTURAL_PENDING_NOTE}`,
    },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "braced",
    label: "Braced Panel",
    description:
      "Standard-width panel with diagonal bracing carved into the finished compressed panel afterward (formerly called \"carrot panel\", deprecated in Panel Set 1). One braced panel touches each corner panel on every wall; additional braced panels are added along the run per seismic zone (high=8ft/moderate=12ft/low=16ft, Tommy). No longer flanks window openings (Tommy).",
    loadBearingCapacity: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
    shearValue: {
      status: "pending-BI-confirmation",
      note: `This type exists specifically to provide lateral/shear resistance (that's what the diagonal bracing is for) — seismic-zone spacing already governs how many are needed even without a numeric value yet. ${STRUCTURAL_PENDING_NOTE}`,
    },
  },
  {
    id: "header",
    /* ⚠ **"(Lintel)" dropped 2026-12-13, on his word.** *"lets do that except
       without lintels - use h for headers... I don't use that term around
       here"*. It is the EU/UK word; this shop is in Missouri and says header.
       The parenthetical had been carrying a translation nobody here needed,
       and it printed on every fabrication sheet title. */
    label: "Header",
    description:
      "Above-opening beam-bearing panel. Gets a Plywood Jack Stud (\"jack sheet\") on each side of the rough " +
      "opening — 3/4in plywood, panel-depth wide, full rough-opening height, screwed to the adjacent wall panel " +
      "with 2x 4in T25 #9 screws every 6in. See the Plywood Jack Stud detail page for its own geometry/fasteners.",
    loadBearingCapacity: {
      status: "pending-BI-confirmation",
      note: `The header BEAM (double 2x6, or 2x8 for spans to 12ft) carries the actual opening load, not the panel skin itself. ${STRUCTURAL_PENDING_NOTE}`,
    },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "sill",
    label: "Sill",
    description:
      "Below-opening panel. Shares the same pair of Plywood Jack Studs as the header above it (same rough " +
      "opening) — see the Plywood Jack Stud detail page.",
    loadBearingCapacity: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "big-header",
    label: "Big Header",
    description:
      "A header with NO opening under it (Tommy, 2026-11-03: \"Big headers and window headers are really the " +
      "same thing\") - for double doors, large openings and conditioned garages. Two 2x4 chords per wythe rolled " +
      "so their 3.5in face shows in elevation, each chord plywood-capped across both wythes, a repeating W-truss " +
      "web on both wythes at however many peaks keep every segment at or above 30deg, an edge stud inboard of " +
      "each end, and its own two jack studs at x = 0 and x = width - t. No straw, no girts, no full-height " +
      "skins. A sill panel is available UNDER it as an opt-in and is off by default (Tommy: \"2 with the option " +
      "to have a sill under it as an option in the left bar but default not\") - when present it is part of the " +
      "same fabricated part, not a separate Sill instance.",
    loadBearingCapacity: {
      status: "pending-BI-confirmation",
      note: `The chords and the W-web carry the opening load; the assembly's own capacity has never been computed. ${STRUCTURAL_PENDING_NOTE}`,
    },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "inclined-gable",
    label: "Inclined / Gable",
    description: "Roof-slope panel.",
    loadBearingCapacity: {
      status: "pending-BI-confirmation",
      note: `Load path is roof loads (snow/wind/dead), not wall shear — beam sizing depends on roof angle (not yet modeled). ${STRUCTURAL_PENDING_NOTE}`,
    },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "gable",
    label: "Gable End Panel",
    description:
      "Wall panel forming the triangular gable end below the roof — a Standard Panel core, but the top plate is " +
      "cut at the roof pitch instead of flat, so the envelope is trapezoidal, not rectangular. Each instance has " +
      "two distinct edge-stud heights (low edge / high edge, whichever end sits closer to the ridge), each with " +
      "an angle-cut top (modeled as a plain box, not the true bevel). The top plate 2x4s are mitered to the same " +
      "angle and face-fastened to the top plywood skin, which is rip-cut at that angle — the schema reports the " +
      "rip angle and rip length for that skin. Low/high edge heights are supplied manually per instance for now; " +
      "there's no roof/ridge system yet to derive them from a pitch automatically. Distinct from \"Inclined / " +
      "Gable\" above, which is a roof-slope (sloped roof surface) panel, not a gable end wall panel.",
    loadBearingCapacity: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "jack-stud",
    label: "Plywood Jack Stud",
    description:
      "3/4in plywood \"jack sheet,\" panel-depth wide, standing the full rough-opening height under a header — a " +
      "plywood substitute for a dimensional-lumber jack stud. One on each side of a window/door rough opening, " +
      "screwed to the adjacent wall panel with 2x 4in T25 #9 screws every 6in. See the Header/Sill panel " +
      "descriptions above.",
    loadBearingCapacity: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
    shearValue: { status: "pending-BI-confirmation", note: STRUCTURAL_PENDING_NOTE },
  },
  {
    id: "safety-gap",
    label: "Safety / Gap Panel",
    description:
      "Dimensional-tolerance absorption panel: NOT an altered Standard Panel (Tommy) — no studs, plates, or " +
      "girts, just a single plywood sheet (panel-depth wide, full panel height). EVERY wall run gets one, and " +
      "its thickness follows the run's length: 3/4\" (5-ply CDX) on a run over 12ft, 1/2\" (3-ply CDX) on a run " +
      "of 12ft or less (Tommy, 2026-09-30 — see safetyGapTwoTierRule). The reserved wall-run width IS that " +
      "thickness: the gap is the plywood, so the slot the tiling reserves and the sheet built into it are one " +
      "dimension, not two. It is placed farthest from " +
      "the site's least-accessible side. Applies to roof panels too. ⚠ A gap is its OWN slot and nothing " +
      "merges into it (Tommy, 2026-11-02: \"I don't want to see any of the panels combined with safety gaps. " +
      "Safety gaps should be treated as their own slot as they are already measured out with our thresholds\") " +
      "— until then a gap next to a corner grew to standard width + 3/4\" and took the corner brace's role " +
      "as well, which is why a stored project may still show one until it is loaded once. The Material Totals " +
      "page carries its plywood contribution on whichever of the two rows matches its thickness.",
    /**
     * ⚠⚠ **A SAFETY GAP IS THE ONE PANEL TYPE WHOSE STRUCTURAL ENTRY IS
     * `confirmed`, and what is confirmed is that there is NOTHING TO MODEL.**
     *
     * Every other type here is `pending-BI-confirmation`, which says *a real
     * number is coming*. That was this entry's status too until 2026-12-04, and
     * it made the fabrication sheet read *"not yet modeled"* — as though a
     * capacity for the gap were on its way. It is not, by his decision:
     *
     * > *"No engineering values for safety gaps and with a note that says
     * > why."* — Tommy, 2026-12-04
     *
     * `SAFETY_GAP_NO_ENGINEERING_NOTE` is that note, and it is the same string
     * the deck gap's groups and the Review Log entry carry, so the reason is
     * written once. `confirmed` here does NOT mean a figure was confirmed — it
     * means the ABSENCE was, which is why the note says so in words.
     */
    loadBearingCapacity: { status: "confirmed", note: SAFETY_GAP_NO_ENGINEERING_NOTE },
    shearValue: { status: "confirmed", note: SAFETY_GAP_NO_ENGINEERING_NOTE },
  },
];

export const safetyGapPanelRules = {
  widthReductionIn: 0.75,
  plywoodThicknessIn: 0.5,
  plywoodHoldbackIn: 1.25,
  status: "confirmed" as const,
  note: "Fabrication detail (skin/holdback), not tiling width: plus 1/2\" plywood on one face, held back 1 1/4\" from top and bottom (full-height panels); sill panels hold back from bottom only; header panels hold back from top only. widthReductionIn is no longer used to size the gap panel — superseded by Tommy's variable-sizing rule (tileWall derives the gap width from actual leftover wall space instead of a fixed standard-width-minus-3/4\" formula).",
};

/**
 * **The two-tier safety gap — Tommy's own rule, decided 2026-09-30.**
 *
 * The 144in (12ft) figure used to decide whether a run got a safety gap AT
 * ALL; a shorter run got none. It now decides only how THICK the gap's single
 * plywood sheet is, and every run gets one.
 *
 * ⚠ **Measured against the panel RUN, not against the wall.** Those are
 * different lengths the moment a wall butts into a neighbour at either end —
 * a 155in wall that loses both corners is a 124in run, i.e. a SHORT run. The
 * constant that carried this number in packages/geometry used to be called
 * `SAFETY_PANEL_MIN_WALL_LENGTH_IN` while being compared against the run; it
 * is now `SAFETY_GAP_NARROW_MAX_RUN_LENGTH_IN`.
 *
 * `confirmed` rather than `pending-BI-confirmation` on the same grounds
 * `fabricationMinPanelWidthIn` is: a first-hand statement from Building
 * Integrity with a number and a unit, not a researched or industry-typical
 * figure. **Nothing here is inferred, and in particular 12ft has no
 * engineering rationale behind it beyond his own choice** — he proposed the
 * band and confirmed the existing 144in sits inside it.
 *
 * Duplicated in packages/geometry's `tiling.ts` (`WIDE_SAFETY_GAP_WIDTH_IN`,
 * `NARROW_SAFETY_GAP_WIDTH_IN`, `SAFETY_GAP_NARROW_MAX_RUN_LENGTH_IN`) because
 * that package deliberately depends on nothing;
 * `apps/web/app/tilerFabricationLimits.test.ts` asserts the copies agree.
 *
 * The sheet specs are `SKIN_PLY_SPEC` (3/4in 5-ply CDX) and
 * `GIRT_WEB_PLY_SPEC` (1/2in 3-ply CDX), both already in this package — see
 * `safetyGapPlySpecFor`. No new sheet was introduced for this.
 */
/**
 * ⚠ **SPLIT IN TWO ON 2026-10-01, because one `status` was covering two
 * different KINDS of fact.** The two thicknesses below and the run-length
 * threshold in `safetyGapNarrowMaxRunLengthIn` both came out of the same
 * sentence from Tommy, but only the thicknesses are numbers he stated. He gave
 * "1/2in" flat; he gave the threshold as a question with a range and a deferral.
 * A single `confirmed` on the pair made the threshold look specified, and
 * "do not present a hedged number as a stated one" is the whole point of this
 * convention. The two entries are asserted to agree with the geometry
 * constants in `tilerFabricationLimits.test.ts`, which is the one place both
 * packages are visible.
 */
export const safetyGapTwoTierRule = {
  wideThicknessIn: 0.75,
  narrowThicknessIn: 0.5,
  status: "confirmed" as const,
  note: "Tommy, 2026-09-30, verbatim: \"Can we make it so that once below the threshold (of 12'? If it's somewhere around 10-12' rn that's fine) the safety gap is 1/2\\\".\" The 1/2in narrow tier is the stated figure here — a number and a unit, first-hand, unhedged — and it has the same standing as fabricationMinPanelWidthIn. The 3/4in wide tier is his earlier, already-built figure: \"Safety gaps should be .75\\\" of plywood\" — which is also the sentence that settles the gap and the plywood being one thing rather than two. ⚠ The RUN-LENGTH THRESHOLD from the same sentence is deliberately NOT covered by this status: see safetyGapNarrowMaxRunLengthIn, which carries its own, because it is the part he hedged.",
};

/**
 * Which runs get the narrow tier: a run of this length or less takes the 1/2in
 * sheet, a longer one takes the 3/4in sheet. `packages/geometry` holds the same
 * number as `SAFETY_GAP_NARROW_MAX_RUN_LENGTH_IN` (geometry imports nothing), and
 * `safetyGapWidthForRunIn` is the one place the tier is decided.
 *
 * ⚠ **`pending-BI-confirmation`, and the reason is the shape of his sentence
 * rather than any doubt about the app's behaviour.** Everything else about the
 * two-tier gap is settled; this one number is a point he was indifferent about
 * inside a band. Nothing downstream is provisional — the tiler, the member
 * builder and the Material Totals rows all work off whatever this says.
 */
export const safetyGapNarrowMaxRunLengthIn: CatalogValue<number> = {
  value: 144,
  status: "pending-BI-confirmation",
  note: "⚠ 144in (12ft) is ONE CHOICE INSIDE A BAND TOMMY WAS INDIFFERENT TO, not a number he specified — do not read this flag as \"he said 144\". His words, 2026-09-30, with the hedge intact: \"once below the threshold (of 12'? If it's somewhere around 10-12' rn that's fine)\" — a question mark, a 10-12ft range, and deference to whatever the code already had. So what is CONFIRMED is the band 120in-144in and that the value the app already carried is acceptable within it; what is NOT confirmed is this specific point. 144in is unchanged from the old SAFETY_PANEL_MIN_WALL_LENGTH_IN precisely because he deferred to it, so nothing moved — and he was told the comparison is against the panel RUN, not the wall, which is a different length the moment a wall butts into a neighbour. 12ft carries no engineering rationale beyond his choice. If this figure ever has to be defended to an engineer or printed on a drawing, it needs him to pick a number rather than accept a range.",
};

// --- Fasteners -----------------------------------------------------------------

export const fastenerSpacingTable: FastenerSpacingRow[] = [
  {
    connection: "Jack stud to panel",
    fastener: "GRK 5/16\"x4\" star drive washer head",
    spacing: "16\" o.c. exterior, 24\" o.c. interior — the panel-to-panel schedule",
    status: "confirmed",
    note: "Tommy, 2026-11-19, settling the clash the Reference Points page found on the day it was built: \"might as well just have jack studs also get big screws. just the one schedule.\" ⚠ THIS SUPERSEDES his earlier jack-stud rule, which was 2x 4in T25 #9 screws every 6in — a different screw at a different spacing for the same joint, and the only one the app actually counted. There is now ONE schedule: the jack sheet is fastened on the same 16\"/24\" spacing as a panel-to-panel seam, one column of screws to each face, and the app counts THAT. The count drops sharply (four screws a foot becomes roughly one every 16in or 24in) while each screw gets far larger, which is what he is describing. ⚠ Its side member is 3/4in plywood, not the 1 1/2in a panel-to-panel seam presents, so it is a weaker connection per screw than the identical schedule elsewhere — and MORE weakly than this note used to claim. ⚠ **CORRECTED 2026-11-20 while building the phase 2 capacity calculation, which is what caught it.** This note previously read \"ESR-2442 Table 3's 3/4in row (153–214 lbf), not its 1 1/2in row (239–333 lbf)\". Both halves were wrong in the same direction: Table 3's 3/4in rows are for the **2 1/2in screw**, not the 4in screw this joint uses, so Table 3 **refuses** a 4in screw through 3/4in of plywood outright — thinner than tested, and the table cannot be interpolated downward. And **153 lbf is not a value in Table 3 at all** (the tabulated figures are 133, 168, 178, 214, 236, 239, 257, 265, 289, 333 and 472). The honest figure is from the calculated route: **about 115 lbf a screw**, NDS mode IIIs, which is below even the 133 the old range was reaching for. So the schedule worth 236 lbf a screw at a seam is worth roughly HALF that here. See `scheduleCapacity.ts`. ⚠ Nothing in the app checks either against a load.",
  },
  {
    connection: "Panel to panel, interior",
    fastener: "GRK 5/16\"x4\" star drive washer head",
    spacing: "24\" o.c., staggered \"stitching\"/zipper pattern",
    status: "confirmed",
    note: "Tommy, 2026-11-18, first-hand and in full: \"typically we are doing every 16\\\" of 5/16\\\" 4\\\" grk structural screws on the outside of the panel and 2' on the inside.\" The 2' is this row. ⚠ His \"typically we are doing\" describes Building Integrity's own standing practice, which is exactly what a fastener schedule is — it is not a hedge about the number, and the number and its unit are stated flat. That is the bar `confirmed` sets. What it does NOT do is tie the spacing to a load: see the Reference Points page, where this row reports that no force is modelled across the seam.",
  },
  {
    connection: "Panel to panel, exterior",
    fastener: "GRK 5/16\"x4\" star drive washer head",
    spacing: "16\" o.c., staggered",
    status: "confirmed",
    note: "Tommy, 2026-11-18: \"typically we are doing every 16\\\" of 5/16\\\" 4\\\" grk structural screws on the outside of the panel\" — which is this row, stated first-hand, and it SETTLES a conflict this note used to record: NFW's own two source docs disagreed at 6\" vs 18\", and 16\" was carried here as Building Integrity's resolved value without his having said it. He has now said it. ⚠ Same caveat as the interior row: confirmed as a schedule, not derived from a load.",
  },
  {
    connection: "Corner connection",
    fastener: "GRK 5/16\"x5 1/8\" star drive washer head",
    spacing: "18\" o.c., 45deg toe screw; paired at cross piece, 1\" edge distance, 1 1/2\" between pair",
    status: "pending-BI-confirmation",
  },
  {
    connection: "Pier to beam",
    fastener: "(4) Simpson SDS 1/4\"x4 1/2\"",
    spacing: "4 per connection",
    status: "pending-BI-confirmation",
  },
  {
    connection: "Floor panel to beam",
    fastener: "GRK 3/8\"x7 1/4\" or 8\" RSS",
    spacing: "12\" o.c., 45deg toe screw",
    status: "pending-BI-confirmation",
  },
  {
    connection: "Toe-up to floor panel",
    fastener: "16d nails",
    spacing: "12\" o.c. interior, 6\" o.c. exterior",
    status: "pending-BI-confirmation",
  },
  {
    connection: "Ridge beam triangle cap to beam",
    fastener: "Construction adhesive + #10 T25 screw",
    spacing: "8\" o.c., glued and screwed",
    status: "pending-BI-confirmation",
    note: "Tommy, 2026-11-20, first-hand: \"fasteneing schedule for triangle is glue and screw #10 t25 screws every 8\\\".\" ⚠ The SPACING, the SCREW GAUGE and the GLUE are his and are not in doubt; what is missing is the screw's LENGTH, which is the one field a shop cannot order from. That is the only reason this row is not `confirmed`, and one number closes it. ⚠ The app's weight estimate carries the 3.5in #10 already modelled for ring girts — a carry-over, not his figure. ⚠ GLUE IS NOT COUNTED ANYWHERE: no adhesive appears in the material totals or the price, so a glued joint reads as free. See the Reference Points page.",
  },
  {
    connection: "Roof panel to roof panel, all seams",
    fastener: "GRK structural screw",
    spacing: "18\" o.c. along every seam",
    status: "pending-BI-confirmation",
    note: "Tommy, 2026-11-20: \"the roof panels need to have grk's 18\\\" on all the seams\". ⚠ THIS IS THE FIRST FASTENER RULE A ROOF PANEL HAS EVER HAD — until now the roof and floor sheets reported fasteners as UNMODELED rather than zero, because `computeFastenerWeight` is written over wall-panel roles (plates and girt bars) and a roof panel is joists with no girt at all. ⚠ The screw SIZE is not stated here; every other GRK row in this table is the 5/16\\\"x4\\\" RSS and that is what the app would carry, but he did not restate it for this joint. ⚠ \"All the seams\" is read as the panel's four edges, which is what makes his \"4 per panel\" come out right for the truss screws below — if the eave edge is not a seam, both counts change.",
  },
  {
    connection: "Roof panel to ridge beam, at each seam",
    fastener: "Truss screw — 6in Simpson Strong-Drive SDWC, T30 six-lobe, orange",
    spacing: "1 per seam, \"so basically 4 per panel\"",
    status: "confirmed",
    note: "Tommy, 2026-11-20: \"as well as a truss screw at each seam. so basically 4 per panel. truss screws go through the beam not just the triangle so take that into account for pull up resistance engineering calculations.\" ⚠ THE PENETRATION IS THE POINT AND IT IS GEOMETRIC: the triangle cap is only (4.5/2) x pitch/12 deep — 3/4in at 4:12 — and tapers to NOTHING at both edges, so a screw stopping in the cap holds the roof down with at most 3/4in of thread. Through the cap into the beam it gains the 2x12's 11 1/4in, and withdrawal is roughly linear in thread penetration (NDS 12.2.3), so this is most of the capacity rather than a refinement. ⚠ THE SCREW IS NAMED AS OF 2026-12-04 — Tommy: \"truss screws are the 6in orange like t45 simpson orange ones\", which identifies Simpson's Strong-Drive SDWC TRUSS screw (`SDWC15600`, 0.152in shank x 6in). Its WEIGHT is now carried in `fastenerWeight.ts` from the published 500-count pack weight. AND HE CONFIRMED IT THE SAME DAY: asked whether the drive was really a T45, he answered \"It's the T30.\" — which is the SDWC, and rules out the 6in SDWS TIMBER (T40, 0.220in, half again the weight) that his first wording left open. This row is `confirmed` on that, his spacing and his count. ⚠ The screw's WEIGHT is a different question and is NOT confirmed by this row: Simpson publishes no per-screw weight, so `fastenerWeight.ts` divides a retail pack weight by its count and says so on the line item a buyer reads. ⚠ NO CAPACITY IS COMPUTED EVEN SO: a diameter and length now exist for `withdrawalPerInchLb` to use, but nobody has decided to compute a withdrawal. ⚠ And UPLIFT IS STILL NOT A CHECK — the app has no wind or seismic uplift DEMAND, so even a complete screw spec would give a capacity with nothing to compare it against.",
  },
  {
    connection: "Wall panel to toe-up",
    fastener: "GRK 5/16\"x5 1/8\" star drive washer head",
    spacing: "18\" o.c., 45deg toe screw, min. 3 per panel at exterior",
    status: "pending-BI-confirmation",
  },
];

/**
 * ⚠ **THE TABLE AS A WHOLE IS STILL PENDING, AND IT IS NO LONGER UNIFORM.**
 *
 * Seven of the eleven rows are pending. FIVE are NFW reference points nobody at
 * Building Integrity has confirmed; TWO are Tommy's own words of 2026-11-20
 * (the ridge cap and the roof seams) that are pending for a different and much
 * narrower reason — **the rule is his and only the screw SIZE is missing**, which
 * is one number each rather than an open question. The other four — the
 * panel-to-panel pair (2026-11-18), the jack stud (2026-11-19) and the roof truss
 * screw (2026-12-04) — he stated in full and they carry `confirmed`.
 *
 * ⚠ **THE TRUSS SCREW ROW SHOWS HOW A ROW LEAVES THE PENDING SET**, which is the
 * useful half of this note. It was pending on one missing number, he supplied it
 * over two messages on 2026-12-04 (the screw, then its drive when the drive he
 * first described did not match the product), and the row moved. **What did NOT
 * move is the screw's WEIGHT**: that is a retail pack figure, not his and not
 * Simpson's, and it carries its own caveat on the line item rather than
 * inheriting this row's `confirmed`. The table-wide
 * status stays `pending-BI-confirmation`; **read the per-row `status` for any
 * single connection**, not this one.
 *
 * ⚠ **A PENDING ROW IS NOT ALWAYS THE SAME KIND OF PENDING**, and the three
 * added on 2026-11-20 are the reason this note now says so. "Nobody has ever
 * confirmed this" and "he specified it but did not give the length" are both
 * `pending-BI-confirmation`, and an engineer reading the tag alone cannot tell
 * them apart. Each row's own note says which it is.
 */
export const fastenerTableStatus = {
  status: "pending-BI-confirmation" as const,
  note: "Seven of the eleven rows are pending, for two different reasons. Five are NFW reference points nobody at Building Integrity has confirmed. Two are Tommy's own schedule of 2026-11-20 — the ridge cap and the roof seams — pending only because the screw SIZE is missing, which is one number each. ⚠ The third roof row, the truss screw, LEFT this set on 2026-12-04: he named it (a 6in orange Simpson) and then confirmed the drive (\"It's the T30.\"), which identifies the Strong-Drive SDWC, so that row is `confirmed`. Four more are his in full and carry `confirmed`: the two panel-to-panel rows (2026-11-18), the jack stud (2026-11-19) and the roof truss screw (2026-12-04). ⚠ Roof panels had NO fastener rule at all before 2026-11-20 and no COUNT until 2026-12-04; both now exist, and every roof panel's screws appear on its shop sheet and in the project Fasteners table. A FLOOR panel still reports fasteners as unmodeled, because no schedule has ever been stated for one. ⚠ Every spacing in this table is a stated schedule, not a figure derived from a force. What IS now derived is what one screw can hold — see the Reference Points page's capacity section, which cites ICC-ES ESR-2442 and recomputes it from the NDS as a cross-check.",
};

// --- Wall assembly layers (vapor permeability) -----------------------------------

/**
 * ⚠ **What the Finishes switch turns on — one envelope, surface by
 * surface.** Tommy, 2026-11-28:
 *
 * > *"We default with the finishes off, just doing naked panels. Once
 * > finishes are turned on, the default should be clay plaster on the inside
 * > walls, intello on the inside ceiling, Mento on the exterior roof and
 * > Mento on the exterior walls with a rain screen."*
 *
 * ⚠ **A NEW PROJECT USES NONE OF THESE.** It has four empty sets — bare
 * panels. These are what one switch in the Wall Assembly panel checks.
 *
 * ⚠ **They live here, not in page.tsx, so a test can see them.** They were
 * four string literals in `page.tsx`, and nothing anywhere connected them to
 * this catalog: renaming a layer id would have left the switch ticking boxes
 * that do not exist, silently producing a bare building with the switch
 * reading "on". `defaultFinishLayerIds.test.ts` now pins each one to a real
 * layer on the right side.
 *
 * ⚠ **page.tsx must read these INSIDE a component or function, never at
 * module scope** — Turbopack splits this file and a module-scope read of a
 * value declared here throws at module evaluation. See the AGENTS.md note.
 *
 * ⚠ **`wallExterior` was `lime-plaster` until 2026-11-28**, on a reading of
 * *"walls are clay inside like outside"* (2026-11-01). It is Mento now, which
 * matches his own published install guide. Lime plaster is still a
 * first-class exterior option — it is simply not pre-ticked.
 */
export const defaultFinishLayerIds = {
  wallInterior: "clay-plaster",
  wallExterior: "mento",
  roofInterior: "intello-plus",
  roofExterior: "mento",
} as const;

export const wallAssemblyLayers: WallAssemblyLayer[] = [
  {
    id: "clay-plaster",
    side: "interior",
    label: "Clay plaster direct-on-straw (paper + lath)",
    // ⚠ NOT season-variable, unlike Intello Plus below. A plaster's perm
    // rating is a material property; only a smart membrane changes with RH.
    // Both seasons therefore carry the same number deliberately.
    permWinter: 10.7,
    permSummer: 10.7,
    status: "pending-BI-confirmation",
    note: "10.7 US perms at 1.5in thickness. ⚠ **MEASURED RANGE IS 10.7–21.9 US perms** and this entry takes the LOW end, which is the conservative choice for a drying calculation. Low end: Minke's clay earth plaster, 612 ng/(Pa·s·m²) at 38mm = 16.0 US perm-inch, as tabulated in Straube's CMHC/EBNet report Table 2.4. High end: that same report's OWN tests, Table 4.1, Earth Plaster 1/2/3 at 1,259/1,133/1,073 ng = 21.9/19.7/18.7 US perms, average of triplicates at 38 ± 1mm. The spread is wide for nominally the same material because mix, sand, cure and protocol all move it — printing one number would be false precision, which is why the range is here and should be shown. Protocol was ASTM E96 \"used as a basis but some modifications were required\", so these are not clean E96 certificates. For context the code floor is 3 US perms for plaster on a bale wall (5 for a water-resistive barrier behind an exterior finish, IRC Appendix S §105.6.1), so clay clears it 3.5–7×. ⚠ Whatever is painted over it governs: the same report measured oil paint dropping a 1:1:6 stucco to ~0.6 perms (\"oil paint can render a typical stucco a vapour barrier\"), while limewash and wheat-stabilized clay paint barely moved it (19.2 and 20.9 perms). Pending because this is published third-party test data on somebody else's mix, not a rating for Building Integrity's own clay. See docs/plaster-perm-and-shear-research-2026-11-26.md.",
  },
  {
    id: "intello-plus",
    side: "interior",
    label: "Intello Plus (+ furring + drywall)",
    permWinter: 0.13,
    permSummer: 13.2,
    status: "confirmed",
    note: "Variable, 0.13-13.2 perm depending on season/RH.",
    coverageRule: { kind: "wall-and-roof-interior-surface" },
    rollWidthIn: 59.06, // 1.5m — pro clima's common Intello Plus roll width.
    skinColor: "#7fb8e0",
  },
  {
    id: "lime-plaster",
    side: "exterior",
    label: "Lime plaster direct-on-straw (paper + lath)",
    // ⚠ Not season-variable — see the clay-plaster note above.
    permWinter: 7.8,
    permSummer: 7.8,
    status: "pending-BI-confirmation",
    note: "7.8 US perms at 1.5in thickness. ⚠ **MEASURED RANGE IS 7.8–14.0 US perms**, low end taken as the conservative choice. Low end: Minke's lime plaster, 445 ng/(Pa·s·m²) at 38mm = 11.6 US perm-inch (Straube CMHC/EBNet Table 2.4). High end: that report's own test of a **1:3 lime:sand** mix, 804 ng = 14.0 US perms at 38mm (Table 4.1, average of triplicates). ⚠ **That 1:3 mix IS Tommy's own base coat** — his exterior recipe is Sand 3 : Lime 1, the same thing, and the Plaster Master already defaults to it. His float (2.5:1) and finish (2:1) are richer in lime, and the report's Figure 2.2 shows rising lime content RAISING permeance (\"Pure lime:sand stuccos were the most permeable tested\"), so the built-up 3-coat system should sit at or above 14.0, not below. Code floor is 3 US perms, so lime clears it 2.6–4.7×. ⚠ **Lime measures LESS permeable than clay in both sources** (445 vs 612 in Minke; 804 vs 1,073–1,259 in EBNet's own tests) — consistently 40–55% tighter. That is a real material fact, and it means the app's default clay-interior + lime-exterior pairing has a tighter exterior than interior, which `validateVaporOpenness` flags. See that function's own note on why a blunt pass/fail is the wrong test when BOTH layers are far above vapor-retarder territory. ⚠ **BINDER IS TYPE S HYDRATED LIME AGAIN AS OF 2026-11-28** — see limePlasterBinder for the decision, the supplier, the cost research and the durability caveat. It was NHL for two days (2026-11-26, Tommy: *\"Yeah I guess we have to go with NHL.\"*, on IRC Appendix S §104.4.6.2's requirement of \"a binder comprised of hydraulic or natural hydraulic lime\" for lime plaster on STRUCTURAL strawbale walls). He reversed it because that requirement gates only the Table 106.16 shear rows, which this app has never claimed: *\"The shear value should be within the wooden frame, I don't think it really matters if the lime is a little bit less structural because it's just a finish coat.\"* ⚠ **The perm figures above are a PROXY, and 2026-11-29 is the second time that has flipped.** Every source behind them tested a NON-hydraulic lime:sand mix. On 2026-11-28 that read as a direct measurement, because Type S neat is exactly such a mix. Then Tommy said he mixes POZZOLAN into the Type S (see limePlasterBinder), which makes the binder hydraulic in fact — and a Chalmers study finds vapour permeability FALLS as hydraulic binder content rises in lime plasters, with even small amounts having a significant effect. So the sources are standing in again, and probably on the optimistic side. **Keeping 7.8, the conservative end, was the right call and is now right for the correct reason** — it was kept on the principle that a vapour-openness check should not get looser because a binder changed, and that principle is what saved it from a figure it had no business claiming. 14.0 is what a NEAT 1:3 lime:sand measured and is not this render. Still 2.6x the 3-perm code floor. ⚠ No measurement of a pozzolan-amended lime:sand plaster at BI's own proportions exists here, and the proportions themselves are not written down. ⚠ The sand:lime ratios are unchanged by this and were unchanged by the NHL decision too: 3:1 base, 2.5:1 float, 2:1 finish. See docs/plaster-perm-and-shear-research-2026-11-26.md. ⚠ **NOT the exterior default any more, as of 2026-11-28** — the wall exterior default is now `mento` (see its note), because Tommy specified the envelope surface by surface and his own install guide publishes a membrane-and-rainscreen exterior. Lime stays a first-class option on his explicit instruction: *\"I'm most certainly want lime plaster to be an option for the exterior walls.\"* Tick it and the Plaster Master, the 3-coat schedule and the engineer-only plaster shear comparison all return unchanged. ⚠ **His own how-to is on film and is NOT yet written down**: \"E15: Lime Plaster\", https://youtu.be/meYTVdRf-cU — the authority on how BI actually executes this, where the sources above are the authority on what was measured. It shows a Type S mix and Type S timing, which as of 2026-11-28 is the binder again — so the film and the spec agree, and the conflict the two-day NHL decision opened is closed. See §6 of docs/plaster-perm-and-shear-research-2026-11-26.md before drafting any plastering how-to.",
  },
  {
    id: "mento",
    side: "exterior",
    label: "Mento (+ furring + siding)",
    permWinter: 38,
    permSummer: 38,
    status: "confirmed",
    note: "Fixed 38 perm. ⚠ **This is the exterior WALL default as well as the roof's, as of 2026-11-28** — Tommy: \"Mento on the exterior roof and Mento on the exterior walls with a rain screen.\" The \"+ furring\" in the label IS that rainscreen: 3/4in furring over the membrane, siding on the furring, which is the assembly his own Official BI Panel Install and Detail Guide publishes (Intello inside, Mento or Adhero outside, diagonal plywood strips, T&G wood-fibre board, 3/4in rainscreen furring, siding). It replaces `lime-plaster`, which had been the wall exterior default since 2026-11-01 on a reading of one sentence. ⚠ Lime plaster remains a first-class exterior option and nothing about it was removed — his words: \"I'm most certainly want lime plaster to be an option for the exterior walls.\" ⚠ And note that NO finish is checked on a new project at all; see the four envelope defaults in page.tsx.",
  },
  {
    id: "timber-board",
    side: "exterior",
    label: "Timber board (wood-fiber insulation board, continuous thermal break)",
    permWinter: null,
    permSummer: null,
    status: "pending-BI-confirmation",
    note: "No numeric perm rating given in spec yet.",
  },
  {
    id: "plywood-adhero-3000",
    side: "exterior",
    label: "Plywood + Adhero 3000 (+ furring + siding) — needed near openings",
    permWinter: 8,
    permSummer: 8,
    status: "pending-BI-confirmation",
    note: "Adhero 3000 itself is rated 8 perm (fixed); the plywood component has no numeric perm rating in spec, so this assembly's total resistance is not fully modeled.",
  },
  // --- Accessory products (Tommy: "check boxes that we will begin to build
  // the repitior of") — not a whole-assembly vapor layer, so both are
  // unrated (permWinter/permSummer null); their purpose is a computable
  // purchase quantity (coverageRule below), not the perm check.
  {
    id: "exto-seal",
    side: "both",
    label: "Exto Seal (window/door sill tape)",
    permWinter: null,
    permSummer: null,
    status: "pending-BI-confirmation",
    note: "300mm x 20m (65.6ft) roll is a common SKU — Building Integrity hasn't confirmed which exact width/length they'd spec. Not a whole-assembly vapor layer, so no perm rating applies.",
    coverageRule: { kind: "opening-sill-perimeter" },
    skinColor: "#e0a83f",
  },
  {
    id: "tescon-vana",
    side: "both",
    label: "Tescon Vana (seam/connection tape)",
    permWinter: null,
    permSummer: null,
    status: "pending-BI-confirmation",
    note: "60mm x 30m (98.4ft) roll is a common SKU — Building Integrity hasn't confirmed which exact width they'd spec. Not a whole-assembly vapor layer, so no perm rating applies.",
    coverageRule: { kind: "seam-tape-for", coveredProductId: "intello-plus" },
  },
];

export const vaporValidationRule = {
  status: "confirmed" as const,
  note: "Flag any assembly where the exterior side isn't more vapor-open (higher perm) than the interior side. Permeability modeled as resistance-in-series: 1/perm_total = sum(1/perm_i), not perm itself.",
};

// --- Open items not yet modeled at all (surfaced directly, not guessed) ----------

export const shearLoadCapacity = {
  status: "pending-BI-confirmation" as const,
  note: "Pending Building Integrity's own pre-engineering numbers. Possibly covered by \"For Baleheads Only\" NDS 2018 (ASD) ClearCalcs doc — still unconfirmed whether that's Building Integrity's own engineering.",
};

// --- Carbon sequestration -------------------------------------------------------

export const carbonFractionOfDryMass: CatalogValue<number> = {
  value: 0.45,
  status: "pending-BI-confirmation",
  note: "~45% is a commonly cited dry-mass carbon content for cereal straw/plant biomass in carbon-accounting literature. This is a general reference figure, not a Building Integrity-sourced number — confirm before treating as final.",
};

export const strawMoistureContent = {
  standard: 0.15,
  min: 0.05,
  max: 0.2,
  status: "confirmed" as const,
  note: "Standard target moisture content 15%, sensitivity range 5-20% (Tommy). Convention: wet-basis — the fraction of the panel's total (as-weighed) straw weight that is water, i.e. dryWeight = moistWeight x (1 - moistureContent).",
};

// --- Suspended floor joist systems -----------------------------------------------

export interface FloorJoistTypeDef {
  id: "lvl-16" | "lvl-24" | "solid-pine";
  label: string;
  material: string;
  spacingIn: number;
  joistWidthIn: number;
  status: CatalogStatus;
  note: string;
}

export const floorJoistTypes: FloorJoistTypeDef[] = [
  {
    id: "lvl-16",
    label: "LVL @ 16\" o.c.",
    material: "LVL (laminated veneer lumber)",
    spacingIn: 16,
    joistWidthIn: 1.75,
    status: "confirmed",
    note: "Suspended floor joist option (Tommy): LVL, 16in on-center.",
  },
  {
    id: "lvl-24",
    label: "LVL @ 24\" o.c.",
    material: "LVL (laminated veneer lumber)",
    spacingIn: 24,
    joistWidthIn: 1.75,
    status: "confirmed",
    note: "Suspended floor joist option (Tommy): LVL, 24in on-center.",
  },
  {
    id: "solid-pine",
    label: "Solid Pine",
    material: "Solid pine dimensional lumber",
    spacingIn: 16,
    joistWidthIn: 1.5,
    status: "pending-BI-confirmation",
    note: "Spacing defaulted to 16in o.c. (Tommy specified LVL's 2 spacing options but not solid pine's own spacing) — confirm before treating as final.",
  },
];

/** How much shallower a field joist is than the wall panel's own thickness
 * — Tommy: "(panel thickness minus 4.5in) joist". */
export const FIELD_JOIST_DEPTH_REDUCTION_IN = 4.5;

export const floorRimJoistDetail = {
  thermalBreakGapIn: 1.5,
  status: "pending-BI-confirmation" as const,
  note: "Thermally-broken rim joist detail (Tommy), at each short end (symmetric, confirmed): edge-rim joist -> 1.5in insulated gap -> rim joist, transitioning into field joists (depth = panel thickness - 4.5in) at the selected type's o.c. spacing, running to the matching double-rim at the far end. Field-joist-to-field-joist bay width is shown at the type's actual o.c. spacing minus joist width (ordinary batt insulation) — the 1.5in gap is read here as the rim's own thermal-break detail specifically, not a literal fixed width for every field bay; confirm this reading before treating as final.",
};

export const perpendicular2x4Addition = {
  thicknessIn: 1.5,
  widthIn: 3.5,
  status: "confirmed" as const,
  note: "Optional 2x4 strapping run perpendicular to the joists (Tommy) — reduces thermal bridging by breaking the direct conductive path through the joists, creating a separate service/insulation cavity below them. Full build-up (cellulose fill, taped sheathing, splash-protection layer): see floorAddOnLayerLayers below.",
};

export const floorLongSideBlockingNote = {
  status: "pending-BI-confirmation" as const,
  note: "Solid blocking shown just under the panel along the long sides — the sides the joists run alongside (parallel to their own span), rather than land on (Tommy). Exact blocking spacing/sizing not yet specified.",
};

// --- Floor structure — full assembly ----------------------------------------

export interface FloorAssemblyLayerDef {
  id: string;
  label: string;
  description: string;
  status: CatalogStatus;
  note: string;
}

/** Full suspended-floor assembly, bottom to top (Tommy) — order matters,
 * used directly to drive the assembly cross-section diagram. */
export const floorAssemblyLayers: FloorAssemblyLayerDef[] = [
  {
    id: "pressure-treated-sill",
    label: "Pressure-treated boards",
    description: "Bottom-most framing member (sill/rim), pressure-treated for ground/moisture exposure.",
    status: "confirmed",
    note: "Tommy: full floor assembly, bottom to top.",
  },
  {
    id: "wire-mesh",
    label: "Galvanized welded wire mesh",
    description: "Stapled to the underside of the joist bays; openings no larger than 10mm x 10mm (rodent/pest barrier).",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "wood-fiber-board",
    label: "Vapor-permeable, water-resistant wood fiber board",
    description: "Lines the perimeter/rim face.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "cellulose-fill",
    label: "Cellulose insulation",
    description: "Fills the joist bays. Substituted for rock wool per Tommy's direction.",
    status: "confirmed",
    note: "Tommy: \"Cellulose insulation (substituted for rock wool)\".",
  },
  {
    id: "structural-deck",
    label: "OSB or other structural boards",
    description: "Deck/sheathing on top of the joists.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "air-sealing-tape",
    label: "Air sealing tape",
    description: "Applied at OSB seams for airtightness. If tongue-and-groove boards are used instead, taping isn't required but is recommended.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "gap-sealing",
    label: "Gap sealing",
    description: "Any gaps from imprecise board cuts get sealed with air sealing tape, expanding foam, or a gap sealer.",
    status: "confirmed",
    note: "Tommy.",
  },
];

export const floorMeshOpeningMaxMm = {
  value: 10,
  status: "confirmed" as const,
  note: "Galvanized welded wire mesh openings no larger than 10mm x 10mm (rodent/pest barrier), Tommy.",
};

// --- Floor corner & perimeter insulation sequencing -------------------------

export const floorInsulationSequencingRule = {
  status: "confirmed" as const,
  note: "Insulate joist bays running parallel to the wall before the plywood deck is installed over them — once covered, that bay can't be packed anymore (Tommy).",
};

export const floorCornerCavityDetail = {
  fillMaterial: "Cellulose insulation",
  status: "confirmed" as const,
  note: "At the corner, between the doubled rim/perimeter framing members, the cavity is filled with cellulose (substituted for the book's ceramsite/clay pebble fill) rather than batt-style insulation, since the corner geometry doesn't lend itself to batts (Tommy). Plywood decking caps the corner cavity after the cellulose fill is placed.",
};

export const floorFieldBayDetail = {
  status: "confirmed" as const,
  note: "Interior field bays (parallel to the far wall) are packed with cellulose insulation before their plywood cap goes on — same before-decking rule as the corner and perimeter bays (Tommy).",
};

// --- Perpendicular 2x4 add-on layer ------------------------------------------

/** The optional perpendicular-2x4 layer's own build-up, bottom to top —
 * reuses FloorAssemblyLayerDef so its diagram/legend follow the same
 * pattern as the main floor assembly above. */
export const floorAddOnLayerLayers: FloorAssemblyLayerDef[] = [
  {
    id: "addon-2x4-strapping",
    label: "Perpendicular 2x4 strapping",
    description: "Secondary 2x joist layer laid perpendicular to the primary floor joists, sitting on top of the primary structure, directly under the wall base plate — reduces thermal bridging.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "addon-cellulose-fill",
    label: "Cellulose insulation",
    description: "Packed between the perpendicular 2x4 members.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "addon-sheathing",
    label: "OSB or plywood sheathing (taped)",
    description: "Sheathing over the top, seams sealed/taped — this is what the airtightness gain depends on.",
    status: "confirmed",
    note: "Tommy.",
  },
  {
    id: "addon-splash-protection",
    label: "OSB or plywood, taped (splash protection)",
    description: "Sits under the wall base plate for splash protection from floor water. The straw wall base gets an added insulation layer at this junction, further cutting thermal bridging.",
    status: "confirmed",
    note: "Tommy.",
  },
];

// --- Roof --------------------------------------------------------------------
//
// Roof is its own system, parallel to the Floor tab's joist catalog above —
// not a wall panel type. There's always a bearing member on top of the wall
// panels: a truss plate (truss roof) or a box beam (structural-panel roof).
// Both are flagged to model later (Tommy) — only the inset/height/offset
// numbers below are tracked for now; no truss/box-beam geometry exists yet.

export type RoofSystemType = "truss" | "structural-panel";

export interface RoofSystemTypeDef {
  id: RoofSystemType;
  label: string;
  description: string;
}

export const roofSystemTypes: RoofSystemTypeDef[] = [
  {
    id: "truss",
    label: "Truss",
    description: "Prefab roof trusses bear on a truss plate running atop the wall panels.",
  },
  {
    id: "structural-panel",
    label: "Structural Panel (Box Beam)",
    description:
      "Roof is built from structural panels rather than trusses — needs a roof-catcher beam spanning between the " +
      "two Gable End Panels' peaks, bearing on Column Panels (see the Roof-catcher-beam depth offset input below).",
  },
];

/** Tommy: "how fat the truss bottoms are — default of 5.5in from flush with
 * the edge of the floor plan line." Read as the truss bottom chord's own
 * depth doubling as this inset amount (one editable number, not confirmed as
 * two separate figures) — user-editable in the Roof tab, not a fixed
 * constant. */
export const trussPlateInsetDefaultIn: CatalogValue<number> = {
  value: 5.5,
  status: "pending-BI-confirmation",
  note: "Tommy: default 5.5in inset from flush with the wall's exterior/floor-plan line. User-editable per project.",
};

/** Energy-heel (raised-heel) truss seat default (Tommy: "have the truss
 * seat be the full panel width AND THEN go vertical for 6in (adjustable)").
 * Real-world energy-heel trusses typically run 6in-15in (9in-10in minimum
 * for full-depth R-30 insulation over the plate) — 6in is the low end of
 * that range, matching Tommy's own requested default. User-editable in the
 * Roof tab; 0 disables the heel entirely. */
export const gableHeelHeightDefaultIn: CatalogValue<number> = {
  value: 6,
  status: "pending-BI-confirmation",
  note: "Tommy: default 6in energy-heel truss seat height, adjustable. Typical real-world range is 6in-15in.",
};

/**
 * Preset choices for the bearing member's (truss bottom/roof-catcher beam)
 * own truss seat depth — Tommy: "select what depth of truss seat they want
 * (3.5in, 5.5in, 9.5in, 11.25in, 11.75in, or panel depth)". Supersedes an
 * earlier, narrower 3-option version of this same "bottom edge reference"
 * concept (primary edge/3.5in/5.5in) with these standard truss-seat depths
 * (the 5.5in entry still matches trussPlateInsetDefaultIn above, so the
 * default selection is unchanged). "Panel depth" — the seat sitting exactly
 * as deep as the wall panel's own thickness — is inherently dynamic (it
 * tracks whatever thicknessIn the project is actually using), so it isn't a
 * fixed entry here; the UI adds it as its own extra option alongside this
 * list, resolved against the live thicknessIn value.
 */
export const bearingEdgeReferenceOptions = [
  { id: "3.5in", label: "3.5in", insetIn: 3.5 },
  { id: "5.5in-default", label: "5.5in (default)", insetIn: 5.5 },
  { id: "9.5in", label: "9.5in", insetIn: 9.5 },
  { id: "11.25in", label: "11.25in", insetIn: 11.25 },
  { id: "11.75in", label: "11.75in", insetIn: 11.75 },
] as const;

export type BearingEdgeReferenceId = (typeof bearingEdgeReferenceOptions)[number]["id"];

export const roofBearingMemberNote =
  "There's always a bearing member on top of the wall panels — a truss plate (see trussPlateMembers.ts), a box " +
  "beam (2nd-story walls only, per-wall choice — see boxBeamMembers.ts), or a roof-catcher beam spanning between " +
  "the two Gable End Column Panels (structural-panel roof, \"Built-up 3-ply 2x12\" shape — see " +
  "roofCatcherBeamMembers.ts; the other beam shape options remain labels only). A 2nd-story wall defaults to a " +
  "Truss Plate unless Box Beam is turned on for it (see that wall's own elevation view, or the Ring buttons below).";

/** Shape options for the structural-panel roof's catcher beam — only
 * "Built-up 3-ply 2x12" (Tommy: "spawn in 3 2x12 dimensional lumber pieces
 * that span a maximum of 12'") has real modeled geometry (see
 * buildRoofCatcherBeamMembers in roofCatcherBeamMembers.ts); the rest remain
 * labels only, no real geometry/engineering behind them yet. */
export const roofCatcherBeamShapeOptions = [
  "4x12 solid sawn",
  "Built-up 2-ply 2x12",
  "Built-up 3-ply 2x12",
  "LVL 1-3/4in x 11-7/8in",
  "Steel I-beam",
] as const;

export type RoofCatcherBeamShape = (typeof roofCatcherBeamShapeOptions)[number];

export const roofCatcherBeamShapeDefault: RoofCatcherBeamShape = "Built-up 3-ply 2x12";

/** Timber HP is a real wood-fiber board insulation product — fills the
 * truss plate's open cavity on single-story buildings (see
 * trussPlateMembers.ts). Tommy: "its qualities should be calculated as we
 * will build this material in more" — density here is a placeholder
 * general reference for wood-fiber board (~1.9-3.4 lb/ft3 typical range),
 * not yet a Building Integrity-confirmed spec sheet value. */
export const timberHpDensityLbFt3: CatalogValue<number> = {
  value: 2.4,
  status: "pending-BI-confirmation",
  note:
    "Placeholder general reference for wood-fiber board insulation (~1.9-3.4 lb/ft3 typical range) — not yet a " +
    "Building Integrity-confirmed spec sheet value for the specific Timber HP product. Tommy: \"we will build " +
    "this material in more.\"",
};

/** Blown into the two-story box beam's hollow cavity (see
 * boxBeamMembers.ts). Standard published dense-pack cellulose installed-
 * density reference for closed wall cavities. */
export const densePackCelluloseDensityLbFt3: CatalogValue<number> = {
  value: 3.5,
  status: "pending-BI-confirmation",
  note:
    "Standard published dense-pack cellulose installed-density reference (~3.0-3.5 lb/ft3 for closed wall " +
    "cavities, common insulation-industry installation standard) — not yet a Building Integrity-confirmed figure " +
    "for this specific box-beam application.",
};

// --- Shipping ---------------------------------------------------------------

export interface TruckBedSpec {
  id: string;
  label: string;
  /** Usable cargo envelope — front-to-back, side-to-side, floor-to-ceiling. */
  interiorLengthIn: number;
  interiorWidthIn: number;
  interiorHeightIn: number;
}

/**
 * The most common size of each of the 3 requested trailer types (Tommy:
 * "which truck bed size are we using... pull numbers for volume for 1) the
 * most popular conestoga size 2) the most common flat bed and 3) most
 * common type of box trailer") — industry-typical published dimensions,
 * not a specific manufacturer's spec sheet or Building-Integrity-confirmed
 * figure. A wall panel's own 10ft (120in) standard height is taller than
 * every one of these trailers' own cross-section (width/height, ~100in
 * each) — it can only fit lying flat with that 120in dimension running
 * along the trailer's LENGTH (48-53ft), not its width or height — see
 * `computeTruckLoads`.
 */
export const truckBedTypes: CatalogValue<TruckBedSpec[]> = {
  value: [
    {
      id: "conestoga-53",
      label: "Conestoga (53ft) — most popular size",
      interiorLengthIn: 636, // 53ft
      interiorWidthIn: 98, // 102in deck, less for the tarp's own track rails
      interiorHeightIn: 100, // door/cargo height under the tarp, ~98-102in typical
    },
    {
      id: "flatbed-48",
      label: "Flatbed (48ft) — most common size",
      interiorLengthIn: 576, // 48ft, the industry-favorite length
      interiorWidthIn: 102, // full deck width, no side walls
      interiorHeightIn: 102, // legal 13'6" (162in) height limit minus a 60in (5ft) deck height
    },
    {
      id: "dry-van-53",
      label: "Dry Van / Box Trailer (53ft) — most common type",
      interiorLengthIn: 630, // ~52'6" typical interior
      interiorWidthIn: 100,
      interiorHeightIn: 108, // 9ft typical interior height
    },
  ],
  status: "pending-BI-confirmation",
  note:
    "Industry-typical published interior dimensions for the most common size of each trailer type — cross-" +
    "referenced against multiple trucking-industry equipment guides, not a specific manufacturer's spec sheet or " +
    "a Building-Integrity-confirmed figure. Real trailers vary by manufacturer/model.",
};

/** 3in clearance on every side of each stack (Tommy: "always keep in mind a
 * 3in buffer on all sides of each stack") — shared between neighbors (one
 * 3in gap between any two things, stack-to-stack or stack-to-wall), not
 * doubled. */
export const shippingStackBufferIn: CatalogValue<number> = {
  value: 3,
  status: "confirmed",
  note: "Tommy: \"always keep in mind a 3in buffer on all sides of each stack.\"",
};

/** Gap between 2 header/sill panels sharing a stack (Tommy: "header and
 * sills for window RO's... can be stacked together with a small gap") —
 * modeling a thin dunnage/blocking stick used to separate them for
 * handling, never applied between 2 full-sized panels (which stay flush
 * face-to-face) or between a header/sill and a full panel. */
export const headerSillDunnageGapIn: CatalogValue<number> = {
  value: 0.75,
  status: "pending-BI-confirmation",
  note:
    "Placeholder gap between 2+ header/sill panels sharing a stack, modeling a thin dunnage/blocking stick used " +
    "to separate them for handling — not yet a Building-Integrity-confirmed figure.",
};

/** Shipping cost = trucks (computed from the stacking calculation) x miles
 * (one-way, editable) x this rate (editable) — Tommy: "a changeable
 * equation for how many trucks x how many miles x a changeable dollars per
 * hour that defaults at $6/mile one way." The $6 default is given in
 * dollars-per-MILE, not per hour (the two phrasings conflicted; $6/mile is
 * the one with a concrete number attached, confirmed with Tommy). */
export const shippingRatePerMileDefault: CatalogValue<number> = {
  value: 6,
  status: "pending-BI-confirmation",
  note: "Tommy: \"a changeable... dollars per [mile] that defaults at $6/mile one way.\"",
};

// --- Plaster Master -----------------------------------------------------------

/** Cu-ft-per-purchase-unit reference, straight from Tommy's "Faster Plaster
 * Calculator" spreadsheet's own "Cubic Footage Quick Ref." table. */
export const plasterCubicFootageRef = {
  bucketCuFt: { value: 0.5, status: "confirmed" as const, note: "Spreadsheet: \"Bucket\" 0.5 cu ft — NFW best practice, only filled to 4 gal." },
  bagCuFt: {
    value: 1.25,
    status: "confirmed" as const,
    note: "Spreadsheet: \"Bag (Clay)\" and \"Bag (Lime)\" both 1.25 cu ft (\"Getting 2-1/2 buckets from a bag\").",
  },
  tub110GalCuFt: {
    value: 17.11,
    status: "confirmed" as const,
    note: "Spreadsheet's own \"110 gal tub\" divisor — a practical field-use figure (buckets filled only to 4 gal, per NFW best practice), not a pure 110gal-to-cuft geometric conversion, so it doesn't exactly reconcile with the bucket/bag figures above. Reproduced as given.",
  },
};

/** Default mix ratios by volume ("Parts"), from the spreadsheet's own "Key"
 * section. Base Coat parts are identical for both interior/exterior (the
 * spreadsheet gives one Base Coat recipe, used straight-onto-the-straw on
 * either side); Finish Coat only ever gave a Sand:Lime recipe in the
 * source, so the interior (clay-plaster) Finish Coat's Sand:Clay default is
 * this app's own adaptation (same 3:1 structure, clay in place of lime) —
 * confirmed with Tommy as the desired default, fully user-editable either
 * way. */
export const plasterMixPartsDefaults = {
  baseCoat: {
    value: { sand: 3.5, clay: 1, lime: 0.25, straw: 1 },
    status: "confirmed" as const,
    note: "Spreadsheet \"Key\" — Base 1: Sand 3.5, Clay 1, Lime 0.25, Chopped Straw 1.",
  },
  finishCoatClay: {
    value: { sand: 3, clay: 1, lime: 0, straw: 0 },
    status: "pending-BI-confirmation" as const,
    note: "This app's own adaptation for a clay-bound finish coat (interior/clay-plaster default) — the spreadsheet's \"Key\" only gives a Finish recipe of Sand 3 : Lime 1, no clay-finish preset. Same 3:1 structure, clay swapped in for lime. Fully editable.",
  },
  finishCoatLime: {
    value: { sand: 3, clay: 0, lime: 1, straw: 0 },
    status: "confirmed" as const,
    note: "Spreadsheet \"Key\" — Finish: Sand 3, Lime 1 (no clay/straw).",
  },
};

/**
 * **Which lime.** Type S hydrated lime, which is what Tommy has always
 * specified and what his own how-to film shows, restored 2026-11-28 after two
 * days on NHL.
 *
 * The sand:lime RATIOS above are not affected by this and were not affected by
 * the NHL decision either. Only the binder moved, both times.
 *
 * ⚠ **This is the DEFAULT, not the only answer.** Tommy, 2026-11-29:
 * *"It should be easy to switch, perhaps with a toggle to NHL. We can default
 * type S if the structural values of the wall are coming from the braces."*
 * The Plaster Master page carries that toggle, so a project can be quoted and
 * specified either way; this value is where it starts. His condition on the
 * default is already met and is not a thing to maintain — the wall's
 * lateral capacity comes from bracing, screws and plywood, and
 * `plasterShearIndicator` has never returned an applicable number.
 *
 * ⚠ **Whatever reads this must read `limePricePerBagByBinder` with it.**
 * That is the whole lesson of the 2026-11-26 defect: the binder moved in prose
 * and the price did not, so a lime-exterior project was quoted about 5x under
 * for two days. The price is keyed by binder now, which makes a new binder
 * member a type error until it is priced.
 */
export const limePlasterBinder: CatalogValue<LimePlasterBinder> = {
  value: "type-s-with-pozzolan",
  status: "confirmed",
  note:
    "Type S hydrated lime. Tommy, 2026-11-28, reversing his own decision of two days earlier: \"I would like to " +
    "also default to switching back to type S Western lime recipe and structural values. The shear value should be " +
    "within the wooden frame, I don't think it really matters if the lime is a little bit less structural because " +
    "it's just a finish coat.\" " +
    "⚠ SUPERSEDES the 2026-11-26 decision (\"Yeah I guess we have to go with NHL.\"), kept here rather than " +
    "deleted because that decision was RIGHT about the code and is the reason the engineer-only plaster shear " +
    "comparison now carries a sixth caveat. " +
    "WHY TYPE S COSTS HIM NOTHING HE WAS USING, which is his own argument and it checks out: IRC Appendix S " +
    "§104.4.6.1 permits Type N or S hydrated lime as lime plaster generally; §104.4.6.2 requires \"a binder " +
    "comprised of hydraulic or natural hydraulic lime\" ONLY for lime plaster on STRUCTURAL strawbale walls — " +
    "i.e. only to claim rows C1 (330 plf) and C2 (450 plf) of Table 106.16. Building Integrity never claims them: " +
    "plasterShearIndicator returns applicable: false on every call and did so before this change, and the B18 " +
    "derivation sheet counts bracing, screws and plywood only. The forfeit is of a number nothing reads. " +
    "THE SUPPLIER HE NAMED: \"Western lime\" is Western Lime Corporation's Miracle Lime, a Type S (Special) " +
    "DOLOMITIC hydrated lime (calcium magnesium hydroxide) whose bag labelling claims both ASTM C206 (finishing " +
    "lime) and ASTM C207 Type S (masonry). ⚠ The product sheet found is dated May 2003 and C207 has since " +
    "reached its 2024 edition, so confirm the current spec before this goes in a submittal. " +
    "COST, which is why he asked: US retail NHL 3.5 runs about $65 for a 55lb bag (Otterbein via Zoro) and " +
    "LimeWorks' domestic Ecologic PHL 3.5 about $16.67 for 20lb (~$42 per 50lb), against $8-20 for a 50lb bag of " +
    "Type S mason's lime — 2-6x per pound of binder, and the US premium is largely import and distribution " +
    "(Saint-Astier NHL 3.5 is ~£15.91/25kg in the UK). On this app's own formulas that is about $63 of lime per " +
    "1,000 sq ft of exterior wall at Type S against roughly $410 at US-retail NHL. ⚠ So he is right about the " +
    "direction and it is worth having, but the honest size of it is a few hundred dollars on a house, not " +
    "thousands: lime is a quarter of the finish coat by volume and a twenty-third of the base coat. " +
    "⚠ THE REAL ARGUMENT AGAINST TYPE S WAS DURABILITY, NOT STRENGTH — AND IT IS LARGELY ANSWERED, because " +
    "BI does not use Type S neat. Tommy, 2026-11-29: \"I mix pozzalon into type S so I believe that it in a way is " +
    "supposed to set hydraulically. All the mixes are outlined in my lime blaster episode on YouTube.\" He is right, and " +
    "the blend has a standard of its own: ASTM C1707, Pozzolanic Hydraulic Lime for Structural Purposes — one or more " +
    "pozzolans with ASTM C207 Type S hydrated lime, minimum 25% Type S by binder weight. The pozzolanic reaction " +
    "consumes calcium hydroxide in the presence of water and WITHOUT carbon dioxide, so a pozzolan-amended Type S sets " +
    "hydraulically in fact. The practitioner caution below is about NEAT hydrated lime and does not land on this mix. " +
    "⚠ WHAT IS LEFT OF THE QUESTION is proportion, not chemistry: C1707 wants at least 25% Type S by binder weight " +
    "and sets initial/final set limits of 24 and 48 hours, and nothing in this app yet records how much pozzolan BI " +
    "adds or which one. THE POZZOLAN IS NOT IN THE MIX MODEL AND NOT IN THE PRICE — the Plaster Master prices sand, " +
    "clay, lime and chopped straw only. That is the same shape of defect as limePricePerBag in 2026-11-26: a material " +
    "he really uses that the quote never sees. The ratios are in his own E15 film and have not been written down. " +
    "For reference on the alternative: NHL is a quarried hydraulic lime rather than a blended one. " +
    "Those sources are about NEAT hydrated lime: strawbale.com says it rarely recommends it for exterior use " +
    "\"especially in humid climates\", and " +
    "The Last Straw says hydraulic performs better while cost and availability drive the substitution. ASTM C207 " +
    "notes Type N/S carry no air-entraining additive and that air entrainment helps freeze-thaw, while " +
    "air-entrained lime must NOT be used as a finishing lime — so there is no Type SA way out for a finish " +
    "coat. Mitigating, and the reason this is a defensible default rather than a gamble: BI's published exterior is " +
    "a membrane + wood-fibre board + rainscreen and is not plaster at all, finishes default OFF on a new project, " +
    "and where lime IS chosen it is a rainscreened wall rather than a bare render. ⚠ It does NOT go over paper and lath everywhere, which this note used to say: his own film has the plaster keyed directly into the straw over most of the face, with tar paper and fibre lath on stainless staples only over the studs. " +
    "⚠ A point in Type S's favour that the NHL research under-read: the 2003 plaster test program that measured " +
    "about HALF the expected compressive strength used a NON-Type-S high-calcium hydrated lime. Type S is the " +
    "pressure-hydrated, fully-slaked grade with a cap on unhydrated oxide, so that result is not evidence against " +
    "this binder. " +
    "⚠ And this closes a conflict the NHL decision opened: his own how-to film, \"E15: Lime Plaster\", " +
    "https://youtu.be/meYTVdRf-cU, shows a Type S mix and Type S timing, and is the authority on how BI actually " +
    "executes this. See docs/plaster-perm-and-shear-research-2026-11-26.md §2.2. " +
    "⚠ SWITCHABLE AS OF 2026-11-29, which mattered more when the durability question above looked open than " +
    "it does now that the pozzolan has mostly closed it: " +
    "a bet: \"It should be easy to switch, perhaps with a toggle to NHL. We can default type S if the structural " +
    "values of the wall are coming from the braces.\" The Plaster Master page has the toggle, this value is the " +
    "default it starts from, and limePricePerBagByBinder moves the lime price with it. So a wet-climate project " +
    "does not need a code change or a new decision — it needs one dropdown, and the quote follows.",
};

/**
 * **How much pozzolan, and which one.** Tommy, 2026-11-29:
 *
 * > *"For any amount of lime that is in the plaster mix, There is a 15% of
 * > binder volume addition of pozzolon. This is primarily metakaolin. So
 * > 2.5:1 sand/lime where we are mixing 5 gal of lime with 12.5 gal of sand
 * > there's something in the range of like ... 1.5 quarts of pozzolon."*
 *
 * ⚠⚠ **HIS RULE AND HIS WORKED EXAMPLE DISAGREE BY A FACTOR OF TWO,
 * which is why this is `pending-BI-confirmation` and not `confirmed`.** 15% of
 * a 5 gal binder is 0.75 gal, i.e. **3 quarts**. 1.5 quarts is **7.5%**. The
 * rule is stated flatly and the quarts are hedged (*"something in the range of
 * like ..."*), so the rule is what is encoded here — but a factor of two on
 * a binder addition is not a rounding, and nothing should price a real job off
 * this until he says which is right.
 *
 * ⚠ **The denominator is the LIME ALONE, not the whole batch.** *"For any
 * amount of lime that is in the plaster mix"* — lime is the binder, sand is
 * aggregate, chopped straw is fibre. On his 2.5:1 exterior finish that is 15%
 * of 1 part in 3.5, about **4.3% of the wet mix**. Reading it against total
 * volume would put in roughly 3.5x too much pozzolan.
 *
 * ⚠ **NOTHING CONSUMES THIS YET.** The Plaster Master mixes sand, clay,
 * lime and chopped straw, so the pozzolan is still absent from every quote,
 * materials list and cut list. The value exists so the figure sits where a
 * price can reach it instead of in prose — the explicit lesson of the
 * 2026-11-26 lime-price defect — and so the build that wires it in has a
 * traceable number waiting. See docs/queue-2026-11-26-template-readiness.md
 * Addendum 11.
 */
export const plasterPozzolanFractionOfBinderVolume: CatalogValue<number> = {
  value: 0.15,
  status: "pending-BI-confirmation" as const,
  note:
    "15% of BINDER (lime) volume, Tommy 2026-11-29: \"For any amount of lime that is in the plaster mix, There " +
    "is a 15% of binder volume addition of pozzolon. This is primarily metakaolin.\" " +
    "⚠ HIS RULE AND HIS OWN WORKED EXAMPLE DISAGREE BY A FACTOR OF TWO: 5 gal of lime at 15% is 0.75 gal = 3 quarts, " +
    "and he estimated \"something in the range of like ... 1.5 quarts\", which is 7.5%. The rule is stated flatly " +
    "and the quarts are hedged, so the rule is encoded and the example is the thing to confirm. A factor of two on " +
    "a binder addition is not a rounding. " +
    "⚠ THE DENOMINATOR IS THE LIME, NOT THE BATCH — on his 2.5:1 sand:lime finish coat that is ~4.3% of wet " +
    "volume, and reading it against the whole mix would be ~3.5x too much pozzolan. " +
    "⚠ NOT YET CONSUMED BY ANYTHING: the Plaster Master mixes sand, clay, lime and chopped straw only.",
};

/** Which pozzolan. Tommy: *"This is primarily metakaolin."* ⚠ *Primarily*
 *  is his word and it is load-bearing: it leaves room for another pozzolan on
 *  some mixes, and metakaolin, fly ash, brick dust and volcanic ash differ in
 *  price by an order of magnitude. Pricing needs the rest of that sentence. */
export const plasterPozzolanMaterial: CatalogValue<string> = {
  value: "metakaolin",
  status: "pending-BI-confirmation" as const,
  note:
    "Metakaolin, Tommy 2026-11-29: \"This is primarily metakaolin.\" ⚠ PRIMARILY is his word and is kept — " +
    "it is not a claim that every batch is metakaolin, and no second pozzolan has been named. Unpriced, like the " +
    "fraction above. See plasterPozzolanFractionOfBinderVolume.",
};


/** Default coat thicknesses, matching the spreadsheet's own worked example
 * ("Copy of TEMPLATE" sheet: Base 0.75in, Finish 0.25in). Editable per
 * side/coat. */
export const plasterCoatThicknessInDefaults = {
  base: { value: 0.75, status: "confirmed" as const, note: "Spreadsheet's own worked example: Base Coat 0.75in." },
  finish: { value: 0.25, status: "confirmed" as const, note: "Spreadsheet's own worked example: Finish Coat 0.25in." },
};

/** Labor-hours reference constants, from the spreadsheet's own "Time"
 * table: each rough opening (door/window) gets a 15 sqft "edge" (trim/
 * cutting-in) allowance carved out of the total area, billed at a slower
 * rate than the open "field" area. */
export const plasterLaborRatesRef = {
  roughOpeningEdgeAllowanceSqFt: {
    value: 15,
    status: "confirmed" as const,
    note: "Spreadsheet: each RO's own edge/trim area = # ROs x 15 sqft, subtracted from the room's total to get the open \"field\" area.",
  },
  /**
   * ⚠⚠ **RAISED FROM 0.02 TO 0.055 ON 2026-12-11, AT HIS CALL, BECAUSE
   * 0.02 WAS A DRYWALL RATE AND THIS IS PLASTER.**
   *
   * > *"This .02 or 0.04 seems slim ... these quotes so far seem small"*
   *
   * His spreadsheet's Time table said 0.02, and it was `confirmed` on that
   * basis for five months. He was right to doubt it. 0.02 hr/sqft is **1.2
   * minutes a square foot for a COMPLETE TWO-COAT SIDE** — it lands almost
   * exactly on the Craftsman 2018 figure for drywall *hung, taped, three-coated
   * AND sanded* (0.018), i.e. a whole wall assembly in less time than the
   * plastering trade takes for one coat.
   *
   * What the published rates say, per sq ft:
   *
   * | scope | hr/sqft |
   * |---|---|
   * | drywall finishing, fast production, all coats | 0.006-0.010 |
   * | drywall HUNG + taped + 3 coats + sanded (Craftsman) | 0.018 |
   * | drywall finishing, conservative guide | 0.035-0.055 |
   * | hand plastering, general | 0.029-0.040 |
   * | stucco SCRATCH COAT only, 3-man crew 400-600 sqft/day | 0.040-0.060 |
   * | venetian / veneer finishes | 0.060-0.180 |
   *
   * ⚠ **THE ARGUMENT THAT SETTLED IT IS HIS OWN MATERIAL VOLUME, not the
   * cost guides.** 1,200 sqft at 3/4in in two coats is **75 cu ft of mixed
   * plaster, about 3.7 TONS**. At 0.02 the app allowed 24 hours for that — 310
   * lb mixed, hauled and troweled every hour for three days before any
   * screeding. Drywall mud over the same area is roughly a quarter-ton. **Ten
   * times the material mass at a drywall labor rate** is the whole reason the
   * quote read low.
   *
   * ⚠ **0.055 INCLUDES A ~30% CREDIT FOR LAYING FLAT, which is his point and
   * it is a real one** — *"we will apply the plaster flat which is ergonomic
   * for sure"*. Flat work removes scaffold and ladder repositioning, overhead
   * reach and **sag** (so passes can be loaded heavier), and lets a straightedge
   * screed the panel instead of floating a vertical wall; panelizing adds the
   * repetition of one motion a few hundred times on screed rails. It does NOT
   * reduce mixing, hauling, placing or curing, and it ADDS panel handling,
   * stacking and drying that a site plasterer never has — so the credit is
   * about 1.4x, not the 3x the old figure implied. 0.055 still sits BELOW the
   * stucco scratch-coat rate for a single coat.
   *
   * ⚠ **IT IS PER SIDE AND COVERS BOTH COATS**, not per coat —
   * `plasterLaborHoursPerSide` is computed once and multiplied by the active
   * side count. Read that before comparing this against any per-coat figure.
   *
   * ⚠ **`confirmed` because HE CHOSE IT**, 2026-12-11, from the researched
   * options above — the derivation is this app's research, the decision is
   * Building Integrity's. On 1,200 sqft it takes the job from 24 hrs / $1,800
   * to **66 hrs / $4,950**, and the all-in from $1.78 to **$4.41/sqft**, which
   * is inside the $2-10/sqft plastering actually goes for where $1.78 was not.
   *
   * ⚠ **STILL TWO COATS, AND HIS SCHEDULE IS THREE** — a third pass is not
   * in this figure. See the three-coat schedule note in the spec.
   */
  fieldHrsPerSqFt: {
    value: 0.055,
    status: "confirmed" as const,
    note:
      "HIS CALL 2026-12-11, raised from his spreadsheet's 0.02 after he flagged it as slim. Per SIDE, covering "
      + "BOTH coats. 0.02 was a drywall-finishing rate (it matches Craftsman's 0.018 for drywall hung, taped, "
      + "three-coated and sanded); published hand-plastering rates are 0.029-0.040 and a stucco scratch coat "
      + "alone is 0.040-0.060. 0.055 is the vertical plastering range less ~30% for flat, panelized, repetitive "
      + "application, and still under the scratch-coat rate for one coat. The clincher was his own volume: 75 cu "
      + "ft (~3.7 tons) of plaster on 1,200 sqft, which 0.02 gave 24 hours to mix, haul and place.",
  },
  edgeHrsPerSqFt: {
    value: 0.11,
    status: "confirmed" as const,
    note:
      "Double the field rate — the spreadsheet's own relationship, preserved through the 2026-12-11 raise "
      + "(0.02/0.04 became 0.055/0.11). Edge is trim and cutting-in near rough openings, which is the one part "
      + "of a panel that is NOT helped by laying flat, so the doubling is if anything conservative now.",
  },
};

/** Material + labor prices — the source spreadsheet has no pricing at all
 * (materials/quantities only), so every default here is this app's own
 * researched industry-typical placeholder (WebSearch, mid-2026), not a
 * Building-Integrity-confirmed figure. All editable in the Plaster Master
 * page. */
export const plasterPriceDefaults = {
  sandPricePerCuYd: {
    value: 45,
    status: "pending-BI-confirmation" as const,
    note: "Typical mason sand, ~$20-60/cu yd depending on region/quantity (excludes delivery) — e.g. hellogravel.com, bridgewaterfarm.com 2026 pricing guides.",
  },
  clayPricePerBag: {
    value: 19,
    status: "pending-BI-confirmation" as const,
    note: "OM-4 ball clay, 50lb bag (matches the spreadsheet's own \"Clay is OM-4 from VT Ceramics Supply\" note) — ~$7.50-19/bag across ceramics suppliers; used the higher end since this is a ceramics-grade product, not bulk construction clay.",
  },
  limePricePerBag: {
    value: 10,
    status: "pending-BI-confirmation" as const,
    note:
      "Type \"S\" mason's hydrated lime, 50lb bag (matches the spreadsheet's own \"Type 'S' Mason's Lime\" note) — " +
      "~$8-15/bag typical, and correct for the binder again as of 2026-11-28 (see limePlasterBinder). " +
      "⚠ THIS VALUE NEVER MOVED WHEN THE BINDER DID, and for two days that was a live defect rather than a " +
      "rounding: the 2026-11-26 NHL decision changed the spec prose, the research doc and the perm note, and left " +
      "$10 a bag sitting here — so any project that ticked lime exterior was quoted TYPE S lime for an NHL " +
      "render, under by roughly 5x on the lime line. The number is not what got fixed; the shape is. A MATERIAL " +
      "DECISION THAT LIVES ONLY IN PROSE DOES NOT REACH THE PRICE, so the binder is a catalog value now and the two " +
      "cannot drift apart silently again. For reference if it ever moves back: US retail NHL 3.5 is about $65 per " +
      "55lb bag (Otterbein via Zoro) and LimeWorks' domestic Ecologic PHL 3.5 about $16.67 per 20lb, i.e. roughly " +
      "$42-65 per 50lb-equivalent bag.",
  },
  strawPricePerCuFt: {
    value: 1.25,
    status: "pending-BI-confirmation" as const,
    note: "Derived from a typical $5-15 straw bale (~5.25 cu ft for a standard 14x18x36in 2-string bale) — the spreadsheet never gives chopped straw its own bag/bale purchase unit, so this app prices it directly by the cu ft.",
  },
  laborRatePerHour: {
    value: 75,
    status: "confirmed" as const,
    note:
      "⚠ HIS OWN BILLED RATE, 2026-12-11: \"Billed rate should be $75/hr\" — so this is the one price on "
      + "this page that is Building Integrity's and not researched. It was $45 and "
      + "`pending-BI-confirmation` (a mid-point of a published ~$30-100/hr range) until he said so. "
      + "⚠ IT MATTERS MORE THAN EVERY MATERIAL PRICE COMBINED: labor is about 84% of an interior clay "
      + "plaster job at this rate (1,200 sq ft of two-coat 3/4in clay is $1,800 of labor against $337 of "
      + "material), so the figures the other defaults here carry move the total by a few percent and this "
      + "one moves it by two thirds. Confirming it is what took the Plaster Master from an estimate to a quote.",
  },
};

/**
 * **The lime price, keyed by which lime it is.** The structural answer to the
 * defect that shipped on 2026-11-26: the binder changed in prose, in the spec
 * doc, in the research doc and in the perm note, and `limePricePerBag` stayed
 * on its Type S figure — so for two days any project with a lime exterior
 * was quoted Type S lime for an NHL render, under by roughly 5x on that line.
 *
 * Nothing about that was a wrong number. It was a material decision that lived
 * only in prose, where no price could see it. A `Record` keyed by the binder
 * union fixes the SHAPE: adding a third lime to `LimePlasterBinder` is a type
 * error here until somebody prices it, and the Plaster Master's binder toggle
 * reads this map rather than carrying its own figures.
 *
 * ⚠ The Type S entry is `plasterPriceDefaults.limePricePerBag` itself, not
 * a copy of it. One number, one place to change it, and the Plaster Master's
 * own editable field starts from the same value either way.
 */
export const limePricePerBagByBinder: Record<LimePlasterBinder, CatalogValue<number>> = {
  "type-s-hydrated": plasterPriceDefaults.limePricePerBag,
  /* ⚠ The SAME bag, deliberately: a pozzolan-amended mix still buys Type S
     hydrated lime by the 50lb bag, and the pozzolan is a SEPARATE material
     rather than a dearer lime. So this entry is correct and incomplete at the
     same time — correct about the lime, silent about the pozzolan, which
     nothing in the Plaster Master prices yet. The gap is recorded on
     limePlasterBinder and in the Review Log; it is NOT hidden by making this
     number bigger, because a wrong line item is harder to find than a missing
     one. This Record forced the question the moment the binder gained a third
     member, which is what it is for. */
  "type-s-with-pozzolan": plasterPriceDefaults.limePricePerBag,
  "natural-hydraulic": {
    value: 50,
    status: "pending-BI-confirmation" as const,
    note:
      "US-retail NHL 3.5, per 50lb-equivalent bag — this app's own researched placeholder, NOT a " +
      "Building-Integrity-confirmed figure and NOT a quote anyone has given BI. The two real prices behind it: " +
      "Otterbein NHL 3.5 at about $65 per 55lb bag (via Zoro), i.e. ~$59 per 50lb, and LimeWorks' domestic " +
      "Ecologic PHL 3.5 at about $16.67 per 20lb, i.e. ~$42 per 50lb. $50 sits between them. " +
      "⚠ THE SPREAD IS GEOGRAPHY, NOT GRADE: Saint-Astier NHL 3.5 is about £15.91 per 25kg in the UK, " +
      "so most of the US premium is import and distribution rather than the material. A project near a real " +
      "supplier could land well under this; one ordering a pallet freight could land over it. Ask before quoting " +
      "an NHL job off this number. " +
      "⚠ Roughly 5x the Type S figure, which is the whole reason Tommy reversed the default on 2026-11-28 " +
      "(see limePlasterBinder). On this app's own formulas the difference is about $63 of lime per 1,000 sq ft of " +
      "exterior wall at Type S against roughly $410 at this price — real, and a few hundred dollars on a house " +
      "rather than thousands, because lime is a quarter of the finish coat by volume and a twenty-third of the base.",
  },
};

/** Bale Foundation's own rodent/air-sealed steel + clay bottom skin
 * (Tommy: "an option to do rodent and air sealed steel clay bottom") —
 * the mesh backing the clay layer described by the "wire-mesh"
 * floorAssemblyLayers entry above, priced by the sqft since it's stapled
 * across the whole floor-bottom area (same area the clay coats use). */
export const steelMeshPriceDefaults = {
  pricePerSqFt: {
    value: 0.85,
    status: "pending-BI-confirmation" as const,
    note: "Galvanized welded wire mesh (hardware-cloth style, 10mm max opening — see floorMeshOpeningMaxMm), stapled to the underside of the floor framing as a rodent/pest barrier — typical $0.50-1.50/sqft for hardware-cloth/rat-wire rolls, not a Building-Integrity-confirmed figure.",
  },
};
