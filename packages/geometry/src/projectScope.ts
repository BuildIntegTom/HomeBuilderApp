import type { PanelSlot, PanelSlotType, SuppressedOpening } from "./types";

/**
 * ⚠⚠ **WHAT THIS PROJECT IS SELLING — his 2026-12-10 ask, three switches.**
 *
 * > *"This project will not include roof or floor panels, I aim to offer
 * > floor and roof at the end of next year. We can keep defaults for the app
 * > as they are."* ... *"We are not selling any window or door packages, just
 * > walls and beam boxes for this project. Things should be able to toggle on
 * > and off."*
 *
 * And the condition that makes it real work rather than a display filter:
 *
 * > *"when they are toggled off, they should not be included in any count nor
 * > shown in the model nor shop drawings etc."*
 *
 * ⚠ **OFF MEANS NOT BUILT. This is the opposite of the 3D layer switches**,
 * which are drawing-only and whose whole point is that *a hidden board is
 * still fabricated, shipped and billed*. Two switches that look alike and
 * mean opposite things is the trap worth naming, so the UI labels this one
 * by scope and that one by visibility, and neither reads the other's state.
 *
 * ⚠ **THE APP DEFAULT IS EVERYTHING ON** — `FULL_PROJECT_SCOPE`. This is a
 * per-project scope, not a change of what the app does by default, because he
 * said so in the same breath as asking for it.
 *
 * ⚠⚠ **TWO OF THE THREE SWITCHES ALREADY EXISTED, AND THIS IS DERIVED FROM
 * THEM RATHER THAN HELD BESIDE THEM.** His *"when they are toggled off"* is
 * not a request for new toggles: `floorsEnabled` and `roofEnabled` have been
 * Panelizer's scope-of-work checkboxes since the keyhole shipped, they are
 * saved in the project file, they are undoable as `"document"`, and they
 * already gate the editor tabs, the 3D decks and the floor documents.
 *
 * What they never reached was **`computeDeckPanelTakeoff`** — measured
 * 2026-12-10, `deckPanelTakeoffInput` reads neither of them — so turning the
 * roof off removed the roof from the picture and the tab bar and left every
 * roof panel in the price, the panel count, the weight, the shop packet and
 * every export. That is the gap, and it is why only `openings` is new state.
 * `page.tsx` builds a `ProjectScope` from the three the same way it already
 * builds `ScopeOfWork` from four booleans — one value, no second source of
 * truth to fall out of step.
 */
export interface ProjectScope {
  /** The floor deck: its panels, its safety gaps, its coverage and its price. */
  floorPanels: boolean;
  /** Every roof panel — the deck roof AND a courtyard ring's fan, which are
   *  two different takeoffs and so two different places to ask. */
  roofPanels: boolean;
  /** Window and door openings in the walls. See `suppressOpeningsInSlots` for
   *  why this one cannot be done the same way as the other two. */
  openings: boolean;
  /**
   * ⚠⚠ **WALLS THAT ARE DRAWN BUT NOT SUPPLIED — 2026-12-11, for
   * Coventry's two long glass faces.**
   *
   * His 2026-12-09 answer already settled the engineering:
   *
   * > *"A hybrid: 2x6 walls run the other way, and they are out of our
   * > scope. This client has other engineers to check the entire
   * > enclosure."*
   *
   * The app had no way to say that. Coventry's north and south faces are
   * glazing and light framing by others, and the app tiled both of them as
   * solid straw and billed them: **about 1,231 sq ft at $25, roughly
   * $30,800** of a $112,143.50 quote — a bigger error than the floor and
   * roof decks that `floorPanels`/`roofPanels` were built for. The proposal
   * document removed them by hand, which is exactly the hand-editing a
   * drawn quote is supposed to end.
   *
   * ⚠ **AN EXCLUDED WALL IS STILL A WALL.** It stays in the footprint, so
   * the building still closes, the roof still spans it, `roofSpanFt` and the
   * gable ends are unchanged, and the neighbouring walls' corner panels are
   * unaffected — their return legs simply meet somebody else's framing
   * instead of ours. What it stops being is **fabricated**: no panels, no
   * coverage, no price, no weight, no shop sheets, no 3D, no export. That
   * is `scope.floorPanels`'s meaning applied to a wall, not a new idea.
   *
   * ⚠⚠ **IT IS A READ FLAG, BUT THERE ARE TWO FAMILIES OF READER, NOT
   * ONE — and the first version of this comment got that wrong.**
   *
   * The INSTANCE readers do have a chokepoint: both of `allPanelInstances`'
   * wall loops open with `wallSlots[wall.id] ?? []`, so a wall that yields
   * nothing produces nothing — the same shape an `"open"` slot has always
   * had. One `continue` per loop reaches the panel counts, the shop sheets,
   * the 3D view, the wood weight, the install order and every export.
   *
   * ⚠ **The PRICE does not go through instances. It reads the SLOTS.**
   * `areaSqFtFor`, `cornerEdgeAreaSqFtFor` and two weight sums in `page.tsx`
   * all walk `Object.entries(story.wallSlots)` directly, because area is
   * width x built height and that is a slot's property, not a panel's. So
   * excluding a wall dropped its panels from every count and left **the
   * price completely unchanged** — 1,780 sq ft and $44,500 before and
   * after, on a Tiny House, measured in the browser on 2026-12-11 while the
   * panel count went 35 -> 27 and the quote note correctly said "NOT IN THIS
   * PRICE: the wall AB".
   *
   * ⚠ **`tsc`, `vitest` and the instance tests all passed on that.** The
   * tests asserted the thing that worked. A price that does not move is not
   * an exception any of them could see, which is why this was found by
   * excluding a wall in the real app and reading the total. **When a flag is
   * meant to remove something from a QUOTE, read the quote.**
   *
   * So the rule for anyone adding a reader: if it walks `wallSlots`, it must
   * ask this set itself. Openings needed 69 edits and had to change the
   * model; a wall needs six, and they are named above.
   *
   * ⚠ **Absent means every wall is in scope**, the same reading the whole
   * object takes of being absent — so no saved project changes meaning.
   */
  excludedWallIds?: readonly string[];
}

/** The app's default and every saved project's meaning: sell everything. */
export const FULL_PROJECT_SCOPE: ProjectScope = {
  floorPanels: true,
  roofPanels: true,
  openings: true,
};

/**
 * ⚠ **Absent scope means FULL scope**, so every project file ever saved still
 * means what it meant and no migration runs — the same reading
 * `Footprint.interiorWalls` takes of being optional.
 */
export function resolveProjectScope(scope: ProjectScope | undefined): ProjectScope {
  return scope ?? FULL_PROJECT_SCOPE;
}

/** True when this project is selling less than everything — what a quote, a
 *  shop packet or an export needs in order to say so out loud. */
export function isPartialScope(scope: ProjectScope | undefined): boolean {
  const s = resolveProjectScope(scope);
  return !s.floorPanels || !s.roofPanels || !s.openings || excludedWallIdSet(s).size > 0;
}

/** The excluded walls as a set — built once by a caller that is about to ask
 *  about many walls, rather than scanning an array per wall. */
export function excludedWallIdSet(scope: ProjectScope | undefined): ReadonlySet<string> {
  return new Set(resolveProjectScope(scope).excludedWallIds ?? []);
}

/** Is this wall ours to build? The one predicate every caller should ask;
 *  `undefined` scope and an absent list both mean yes. */
export function isWallInScope(scope: ProjectScope | undefined, wallId: string): boolean {
  return !excludedWallIdSet(scope).has(wallId);
}

/**
 * Put a wall in or out of scope, returning a new scope. Idempotent in both
 * directions, and it never writes an empty array where absent would do — so
 * a project that has had a wall excluded and then restored saves byte-identical
 * to one that never touched the control.
 */
export function setWallInScope(scope: ProjectScope, wallId: string, inScope: boolean): ProjectScope {
  const next = new Set(scope.excludedWallIds ?? []);
  if (inScope) next.delete(wallId);
  else next.add(wallId);
  if (next.size === 0) {
    const { excludedWallIds: _dropped, ...rest } = scope;
    return rest;
  }
  return { ...scope, excludedWallIds: [...next].sort() };
}

/**
 * ⚠ **Excluded ids that no longer name a wall are dropped**, which matters
 * because a resize can delete an interior wall ([[resize-drops-interior-walls]])
 * and a stale id would then quietly exclude a DIFFERENT wall if that id were
 * ever reused. Call this whenever the footprint changes.
 */
export function pruneExcludedWallIds(scope: ProjectScope, liveWallIds: readonly string[]): ProjectScope {
  const live = new Set(liveWallIds);
  const kept = (scope.excludedWallIds ?? []).filter((id) => live.has(id));
  if (kept.length === (scope.excludedWallIds ?? []).length) return scope;
  if (kept.length === 0) {
    const { excludedWallIds: _dropped, ...rest } = scope;
    return rest;
  }
  return { ...scope, excludedWallIds: kept };
}

/**
 * ⚠ **The two slot types this switch covers, and ONLY these two.**
 *
 * He named *"window or door packages"*. A `big-header` is deliberately NOT
 * here: it is a beam with its own price bucket and its own sheet, and it is
 * what carries a wide opening rather than being one — switching it off would
 * take a structural member out of a wall that still has to hold a roof up.
 * `spanning-header` likewise prices as a shop item, not as an opening.
 */
export const OPENING_SLOT_TYPES: readonly PanelSlotType[] = ["window", "door"];

export function isOpeningSlotType(type: PanelSlotType): boolean {
  return OPENING_SLOT_TYPES.includes(type);
}

/**
 * ⚠⚠ **WHY OPENINGS ARE A STATE CHANGE AND THE DECKS ARE A READ FLAG.**
 *
 * Measured 2026-12-10, before any of this was written: `"window"` and
 * `"door"` are read in **69 places** — 55 in `apps/web` across 8 files, plus
 * 14 files in `packages/geometry` and `packages/panel-catalog`. There is no
 * chokepoint. A `scope.openings` flag threaded to the readers would be 69
 * edits, `tsc` would check none of them for completeness, and the first one
 * missed would price a window nobody is selling.
 *
 * The floor and roof decks are the opposite: every reader in the app goes
 * through `computeDeckPanelTakeoff` or `computeRingRoofTakeoff`, so one flag
 * at each takeoff reaches all of them and a reader added tomorrow is covered
 * the day it is written.
 *
 * So openings are switched off by **changing the model**: the slot becomes a
 * `standard` panel of exactly the same width, and the original slot is kept
 * whole inside it. All 69 readers are then correct for free, because the
 * building genuinely has no opening in it — the price, the 3D view, the shop
 * packet, the Review Log and every export agree without being told.
 *
 * ⚠ **THE CAPSULE IS THE WHOLE SLOT, not a list of its fields.** `PanelSlot`
 * has fifteen optional fields and openings use at least five of them
 * (`heightIn`, `sillHeightIn`, `secondaryType`, `anchorOffsetIn`, `zones`).
 * Storing a hand-written subset would mean a field added next year is
 * silently dropped on the first round trip; storing the slot itself cannot
 * drift. The one thing that is NOT preserved by reference is `widthIn`, which
 * is re-stated on the standard panel because **the wall length still has to
 * sum** — see the dimensional-tightness rule. It is the same number, carried
 * twice on purpose.
 */
export type { SuppressedOpening } from "./types";

/** One slot's suppression. Idempotent: a slot already carrying a capsule is
 *  returned untouched, so flipping the switch twice cannot double-wrap and
 *  lose the original. */
export function suppressOpeningInSlot(slot: PanelSlot): PanelSlot {
  if (slot.suppressedOpening !== undefined) return slot;
  if (!isOpeningSlotType(slot.type)) return slot;
  return {
    type: "standard",
    widthIn: slot.widthIn,
    suppressedOpening: { slot },
  };
}

/** Put one slot back exactly as it was. A slot with no capsule is returned
 *  untouched, so restoring an already-restored wall is a no-op. */
export function restoreOpeningInSlot(slot: PanelSlot): PanelSlot {
  const capsule = slot.suppressedOpening;
  if (capsule === undefined) return slot;
  return capsule.slot;
}

export function suppressOpeningsInSlots(slots: PanelSlot[]): PanelSlot[] {
  return slots.map(suppressOpeningInSlot);
}

export function restoreOpeningsInSlots(slots: PanelSlot[]): PanelSlot[] {
  return slots.map(restoreOpeningInSlot);
}

/**
 * Bring one wall's slots into line with the switch, whichever way it moved.
 * This is the only function a caller needs: it is correct called repeatedly,
 * called on a wall that is already right, and called on a wall that has never
 * seen the switch.
 */
export function applyOpeningScopeToSlots(slots: PanelSlot[], openingsOn: boolean): PanelSlot[] {
  return openingsOn ? restoreOpeningsInSlots(slots) : suppressOpeningsInSlots(slots);
}

/**
 * ⚠ **THE GUARD, and the reason this file has a test that walks every slot.**
 *
 * With openings off, no slot anywhere in the building may be a window or a
 * door — not on the ground story, not upstairs, not on an interior wall, not
 * in a gable row. This is the predicate the test asserts over whole buildings,
 * so a new way of making a window (a seeder, a template, a resize that
 * re-tiles) fails the gate rather than quietly selling glazing.
 */
export function slotsViolatingOpeningScope(slots: PanelSlot[], openingsOn: boolean): PanelSlot[] {
  if (openingsOn) return [];
  return slots.filter((slot) => isOpeningSlotType(slot.type) || isOpeningSlotType(slot.secondaryType ?? "standard"));
}
