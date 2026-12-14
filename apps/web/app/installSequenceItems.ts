import type { InstallPhase, InstallSequenceItem } from "@building-integrity/panel-catalog";
/* ⚠ The one formula for "which instance is this, by name" — shared with the
   panel-number and compass-direction maps rather than copied. A second copy
   here is how a panel gets a number from one storey and a position from the
   other. */
import { instanceLookupKey } from "./panelInstances";

/**
 * ⚠ **TURNING THE BUILDING'S EIGHT EXPORT PIPELINES INTO ONE INSTALL ORDER —
 * B35, 2026-11-16.**
 *
 * `installSequence` (panel-catalog) sorts. `installRingWallOrder` (geometry)
 * answers *"from the point of least accessibility, clockwise, **interior to
 * exterior**"* — reversed 2026-12-12 on his answer, from 2026-11-16's "out to
 * in".
 * This is the join between them: which phase each pipeline installs in, and
 * which of them carry a real position.
 *
 * ⚠ **It is its own module because every ordering fault in B35 was here, and
 * none of them was visible to a test while it lived inside a `useMemo`.** All
 * four were found by reading 86 chips off a shop packet in the browser. Three
 * are the same shape and the shape is worth stating once:
 *
 * > **A fabrication group gathers physically IDENTICAL panels, so an export's
 * > own order is SHAPE order, not building order.** Two panels at opposite
 * > ends of a run share a group and come out adjacent.
 *
 * Which is why a family with real positional data must use it, and a family
 * without one must say so rather than defaulting to zero.
 */

/** Where a wall panel sits, as the caller already knows it. */
export interface WallSlotPosition {
  /** ⚠ The SORT rank, not the physical storey — a gable row is given
   *  `stories.length` so the whole row sorts above the top storey's panels.
   *  See `InstallSequenceItem.storyRank`. Real since 2026-12-12: it was
   *  hardcoded to 0 for every wall panel while only the ground storey reached
   *  the export seam, so the field existed and measured nothing. */
  storyRank: number;
  ringIndex: number;
  wallIndex: number;
  /** ⚠ The TILE index, already unfolded — see `installSlotIndex`. */
  slotIndex: number;
  bandIndex: number;
}

/** Where a piece sits along a run or a ring, for the families that know. */
export interface RunPosition {
  wallIndex: number;
  slotIndex: number;
}

/**
 * ⚠ **A GABLE TILE'S `slotIndexInWall` IS NEGATIVE AND COUNTS DOWN.**
 *
 * `allPanelInstances` gives a gable tile `-(tileIndex + 1)` so a gable row's
 * indices cannot collide with the ground slots on the same wall. Sorted raw,
 * that runs the row **backwards**: measured on the 16ft Octagon, the first
 * gable tile numbered was `NE8` and the last `NE5`, against a name series that
 * is assigned in true along-wall order.
 *
 * Unfolded back to the tile index here, in one place, so the sequence and the
 * names agree about which end of a gable row a crew starts at.
 */
export function installSlotIndex(slotIndexInWall: number): number {
  return slotIndexInWall < 0 ? -slotIndexInWall - 1 : slotIndexInWall;
}

/**
 * ⚠ **Which phase each export family installs in, and whether it has a
 * position of its own.**
 *
 * The phases are his packet order (2026-11-04): floor sheets, walls, truss
 * plate, **roof last**.
 *
 * `groupRank` above 0 means *"this family has no position"* — a spanning
 * header over three panels and a beam partway up a wall belong to a wall, but
 * the app does not know where in a crew's sequence one goes. They follow the
 * panels in their phase, in the app's own order. ⚠ Left at the default they
 * would score 0 on every positional field and take `0001` on the whole
 * building.
 *
 * ⚠ **`"Deck panel"` is the floor AND the roof**, which is the fault that put
 * `R1`–`R8` at 0011–0018, in among the floor deck and ahead of every wall
 * panel. The family alone cannot answer it; `roofDeckKeys` does, from the
 * pipeline's own `kind`. **Never from the `R` on the front of the name** —
 * `PanelInstance.name` is a display string, and parsing it is what broke
 * `combinedPanelLabel` the moment a hyphen changed.
 */
export const INSTALL_PHASE_BY_FAMILY: Readonly<Record<string, { phase: InstallPhase; groupRank: number }>> = {
  "Deck panel": { phase: "floor", groupRank: 0 },
  /* ⚠⚠ **A deck safety gap is laid WITH ITS DECK — added 2026-12-14, and it
     was absent.** Missing from this table it fell to `UNKNOWN_FAMILY_PHASE`,
     which is the WALL phase at `groupRank: 9`: a floor strip was installed at
     step 66 among the walls and, once the number blocks landed, **numbered
     252 — inside the wall block** — on a part that is laid with the floor.
     The blocks are what made it visible; the misplacement predates them.
     `groupRank: 1` so the strips follow the deck panels they sit between. */
  "Deck safety gap": { phase: "floor", groupRank: 1 },
  "Wall panel": { phase: "wall", groupRank: 0 },
  "Spanning header": { phase: "wall", groupRank: 1 },
  "Mid-wall beam": { phase: "wall", groupRank: 2 },
  "Tilted gable": { phase: "wall", groupRank: 3 },
  "Roof bearing": { phase: "roof-bearing", groupRank: 0 },
  "Ridge post": { phase: "roof-bearing", groupRank: 1 },
  "Ridge beam": { phase: "roof", groupRank: 0 },
  /* ⚠ A courtyard ring's roof installs in the ROOF phase like any other
     roof panel. Registered rather than left to `UNKNOWN_FAMILY_PHASE`, which
     would have numbered the whole ring among the WALLS. */
  "Ring roof": { phase: "roof", groupRank: 1 },
};

/**
 * ⚠ **An unknown family lands in the WALL phase, at the back, rather than
 * being left out.** A new pipeline arriving unnumbered would be invisible to a
 * crew; arriving in roughly the right place is recoverable and obvious.
 */
export const UNKNOWN_FAMILY_PHASE: { phase: InstallPhase; groupRank: number } = { phase: "wall", groupRank: 9 };

export interface InstallSequenceItemsInput {
  /** The export seam's own list, in its own order. */
  assemblies: readonly {
    panelType: string;
    instanceNames: readonly string[];
    /** ⚠ Parallel to `instanceNames`; absent reads as the ground floor. See
     *  `ExportableAssembly.instanceStoryIndices`. */
    instanceStoryIndices?: readonly number[];
  }[];
  /**
   * Wall-panel positions, keyed by `instanceLookupKey` — ⚠ **name AND
   * storey, since 2026-12-12.**
   *
   * A name alone is not unique across storeys: both floors have an `N3`. With
   * a name-only map the upper storey's panels would each take the GROUND
   * panel's position, so a whole storey would number interleaved with the one
   * below it — the same failure B35 measured on the Multiplex's centre wall
   * (*"0022, 0035, 0037, 0040 … a crew would have been sent back and forth
   * across the building"*), one axis up.
   */
  wallPositionByName: ReadonlyMap<string, WallSlotPosition>;
  /**
   * ⚠ **Which deck items are ROOF rather than floor — keyed `family|name`**,
   * the same convention `runPositionByFamilyAndName` uses, and from the
   * pipeline's own `kind`.
   *
   * ⚠⚠ **It is family-qualified for a reason.** It used to be bare names
   * gated on `family === "Deck panel"`, which worked only because the deck
   * panels and the deck safety gaps happen to share one name series today (a
   * strip takes `F13` and no panel does). The moment a second family needed
   * the same promotion — 2026-12-14, the safety gaps — a bare-name set would
   * have let a ROOF deck panel promote a FLOOR strip of the same name to the
   * roof phase. Qualifying the key costs one template literal and removes the
   * assumption entirely.
   */
  roofDeckKeys: ReadonlySet<string>;
  /** A truss plate or box beam's own wall, as a ring position. */
  roofBearingPositionByName: ReadonlyMap<string, { ringIndex: number; wallIndex: number }>;
  /** Keyed `family|name`: the deck and tilted-gable rows, which know where
   *  along their run each piece sits. */
  runPositionByFamilyAndName: ReadonlyMap<string, RunPosition>;
}

export function buildInstallSequenceItems(input: InstallSequenceItemsInput): InstallSequenceItem[] {
  const items: InstallSequenceItem[] = [];
  let pipelineIndex = 0;

  for (const assembly of input.assemblies) {
    const family = assembly.panelType;
    const fallback = INSTALL_PHASE_BY_FAMILY[family] ?? UNKNOWN_FAMILY_PHASE;

    assembly.instanceNames.forEach((name, i) => {
      let placement: Omit<InstallSequenceItem, "family" | "name" | "pipelineIndex">;

      const storyIndex = assembly.instanceStoryIndices?.[i] ?? 0;
      const wall =
        family === "Wall panel"
          ? input.wallPositionByName.get(instanceLookupKey({ name, storyIndex }))
          : undefined;
      const roofBearing = family === "Roof bearing" ? input.roofBearingPositionByName.get(name) : undefined;
      const run = input.runPositionByFamilyAndName.get(`${family}|${name}`);

      if (wall) placement = { phase: "wall", groupRank: 0, ...wall };
      else if (roofBearing) placement = { phase: "roof-bearing", groupRank: 0, ...roofBearing };
      else if (run) placement = { ...fallback, ...run };
      else placement = fallback;

      /* ⚠ LAST, so it wins over the family's own phase: a roof panel and a
         floor panel are the same family and install at opposite ends of the
         job. It keeps whatever position the run gave it. ⚠ Covers the deck
         SAFETY GAPS too as of 2026-12-14 — a roof strip is laid with the roof,
         not with the floor its family defaults to. */
      if (input.roofDeckKeys.has(`${family}|${name}`)) {
        placement = { ...placement, phase: "roof" };
      }

      /* ⚠ `storyIndex` LAST so it is never overwritten by a placement: it is
         the physical storey and it is what `panelKey` reads, where
         `storyRank` is only a sort field. Set on EVERY family, not just the
         walls — a key that omits it would not match the one
         `panelNumberKeys` builds. */
      items.push({ family, name, pipelineIndex: pipelineIndex++, ...placement, storyIndex });
    });
  }

  return items;
}
