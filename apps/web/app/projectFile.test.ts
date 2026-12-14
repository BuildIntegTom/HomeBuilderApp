import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PROJECT_FILE_VERSION,
  REDACTED_FIELD_SURVIVED_MESSAGE,
  REDACTED_UNMARKED_MESSAGE,
  parseProjectFile,
  parseRedactedProjectFile,
  redactedUnknownPathMessage,
  serializeProject,
  type ProjectState,
} from "./projectFile";
import { resolveTitleBlockDate, titleBlockDateLabel } from "./titleBlockDate";
import { findSubMinimumPanelWidths, mergeRunStopOpenings, type PanelSlot } from "@building-integrity/geometry";
import { fabricationMinPanelWidthIn, priceRates } from "@building-integrity/panel-catalog";

function makeState(overrides: Partial<ProjectState> = {}): ProjectState {
  return {
    editorTab: "wall",
    viewMode: "plan",
    shapeTool: "rectangle",
    footprint: {
      corners: [
        { id: "A", point: { x: 0, y: 0 } },
        { id: "B", point: { x: 20, y: 0 } },
      ],
      walls: [{ id: "AB", startCorner: "A", endCorner: "B", lengthFt: 20 }],
    },
    isBumpedOut: false,
    primaryCornerIds: new Set(["A", "B"]),
    offsetPx: { x: 60, y: 60 },
    baseWallSlots: {
      AB: [
        { type: "standard", widthIn: 40 },
        { type: "braced", widthIn: 40, bracedPattern: "hatch", bracedMirrored: true },
      ],
    },
    leastAccessibleCorner: "A",
    standardWidthIn: 40,
    thicknessIn: 15.5,
    densityLbFt3: 7,
    wallHeightFt: 10,
    includeNailer: false,
    checkedInteriorIds: new Set(["intello-plus"]),
    checkedExteriorIds: new Set(["mento"]),
    season: "winter",
    seismicZone: "moderate",
    foundationTypeId: "vented-crawlspace-helical",
    pierSpacingFt: 8,
    zipCode: "97201",
    role: "fabricator",
    unitSystem: "imperial",
    pricePerSqFt: 25,
    floorSystemId: null,
    perpendicular2x4Enabled: false,
    baleFoundationTopDepthIn: 5.5,
    baleFoundationBottomDepthIn: 5.5,
    baleFoundationGapIn: 1.5,
    baleFoundationFieldSpacingIn: 16,
    floorBottomSkinEnabled: true,
    roofSystemTypeId: "truss",
    roofProfileType: "peaked",
    roofProfilePointHeightsFt: [16],
    gableProfilePositionsInByWallId: {},
    gableWindowAnchorsByWallId: {},
    maxGablePanelHeightIn: 96,
    maxPanelHeightIn: 120,
    trussPlateInsetIn: 5.5,
    heelHeightIn: 6,
    roofBearingAnchorMode: "truss-heel",
    boxBeamCoverageByWallId: {},
    boxBeamSizeId: "9x2-lvl",
    midWallBeamsByStoryAndWallId: { ground: {}, second: {} },
    roofCatcherBeamOffsetIn: 11.25,
    roofCatcherBeamShape: "Built-up 2-ply 2x12",
    octagonRingDiameterFt: 3,
    roofTrussCategory: "classic",
    selectedClassicTrussId: "king-post",
    highPerfTrussTypeId: "energy-heel",
    highPerfTrussCavityDepthIn: 18,
    highPerfTrussBearingShapeId: "built-up-3ply-2x12",
    roofTrussSpacingIn: 24,
    roofTrussDoublingStrategy: "single",
    gableEndWallIds: new Set(),
    gableStructuralPanelWallIds: new Set(),
    stories: [
      {
        id: "ground",
        label: "Ground Floor",
        wallHeightFt: 10,
        wallSlots: {
          AB: [
            { type: "standard", widthIn: 40 },
            { type: "braced", widthIn: 40, bracedPattern: "hatch", bracedMirrored: true },
          ],
        },
      },
    ],
    panelizationType: "loose-packed-braced",
    timberFrameCurtainPanelType: "standard",
    timberFrameCurtainWidthIn: 36,
    nailerOffsetIn: 0,
    squareBaleStudConfig: "single-2x4",
    bracingStyle: "chevron",
    bracedStateSeeded: true,
    projectName: "Untitled Project",
    wallsEnabled: true,
    floorsEnabled: false,
    roofEnabled: false,
    foundationEnabled: false,
    wallRunStopsByWallId: {},
    wallReviewNotes: [{ id: "note-1", wallId: "AB", author: "Eng. Smith", note: "Confirm rim joist connection detailing." }],
    ...overrides,
  };
}

describe("serializeProject / parseProjectFile round-trip", () => {
  it("round-trips every field, converting primaryCornerIds through an array", () => {
    const state = makeState();
    const file = serializeProject(state);
    expect(file.schemaVersion).toBe(PROJECT_FILE_VERSION);
    expect(file.state.primaryCornerIds).toEqual(["A", "B"]);

    const result = parseProjectFile(JSON.stringify(file));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.primaryCornerIds).toBeInstanceOf(Set);
    expect([...result.state.primaryCornerIds]).toEqual(["A", "B"]);
    expect(result.state).toEqual(state);
  });

  /**
   * ⚠⚠ **HIS 2026-12-10 OPENINGS SCOPE SWITCH SURVIVES A SAVE AND A
   * RELOAD — and it takes TWO things to be saved, not one.**
   *
   * > *"We are not selling any window or door packages, just walls and beam
   * > boxes for this project."*
   *
   * Switching openings off rewrites the slots: each window becomes a
   * `standard` panel carrying its original self in
   * `PanelSlot.suppressedOpening`. So the parked openings live in
   * `baseWallSlots`, and the checkbox's own position lives in
   * `openingsEnabled`. Saving one without the other is the failure this
   * guards — a file with suppressed slots and a checked box would reopen
   * claiming to sell windows it has already turned into solid panels, and one
   * with the box unchecked and the capsules dropped would have deleted the
   * client's openings for good.
   */
  it("round-trips a parked window, capsule and checkbox together", () => {
    const parked: PanelSlot = {
      type: "standard",
      widthIn: 48,
      suppressedOpening: {
        slot: { type: "window", widthIn: 48, heightIn: 36, sillHeightIn: 30, anchorOffsetIn: 263.5 },
      },
    };
    const state = makeState({
      openingsEnabled: false,
      baseWallSlots: { A: [{ type: "corner", widthIn: 15.5 }, parked] },
    });

    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.state.openingsEnabled).toBe(false);
    const reloaded = result.state.baseWallSlots.A![1]!;
    expect(reloaded.type).toBe("standard");
    expect(reloaded.widthIn).toBe(48);
    /* The whole capsule, field for field — this is what makes re-checking the
       box put the window back exactly where it was. */
    expect(reloaded.suppressedOpening?.slot).toEqual({
      type: "window",
      widthIn: 48,
      heightIn: 36,
      sillHeightIn: 30,
      anchorOffsetIn: 263.5,
    });
  });

  /**
   * ⚠ **ABSENT MEANS FULL SCOPE**, which is what every file saved before
   * 2026-12-10 meant. Reading an absent key as `false` would reinterpret every
   * stored building as one with no openings for sale — and because the flag
   * is optional, no version bump and no migration stands between an old file
   * and this code path.
   */
  it("reads a file written before the openings switch as selling openings", () => {
    const file = serializeProject(makeState()) as { state: Record<string, unknown> };
    delete file.state.openingsEnabled;
    const result = parseProjectFile(JSON.stringify(file));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.openingsEnabled ?? true).toBe(true);
  });

  /**
   * The roof's own envelope assembly, 2026-11-01, also deliberately NOT a
   * version bump.
   *
   * > *"roof exterior is Mento 3000 and interior is intello."* — Tommy
   *
   * ⚠ The property that makes it safe is that an old file comes back
   * **undefined** rather than as an empty Set. `undefined` means "this file
   * predates the roof having an assembly", which the caller answers with his
   * defaults; an empty Set would mean "he unchecked everything on the roof",
   * which is a statement no saved file has ever made. If these two ever
   * collapse into each other, every project saved before this date silently
   * loses its roof build.
   */
  describe("the roof's own assembly (2026-11-01)", () => {
    it("⚠ comes back UNDEFINED, not empty, when the file predates it", () => {
      const state = makeState();
      expect(state.checkedRoofInteriorIds).toBeUndefined();
      const file = serializeProject(state);
      expect(file.state.checkedRoofInteriorIds).toBeUndefined();
      const result = parseProjectFile(JSON.stringify(file));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.checkedRoofInteriorIds).toBeUndefined();
      expect(result.state.checkedRoofExteriorIds).toBeUndefined();
    });

    it("keeps both sides, as Sets, when the file has them", () => {
      const state = makeState({
        checkedRoofInteriorIds: new Set(["intello-plus"]),
        checkedRoofExteriorIds: new Set(["mento", "timber-board"]),
      });
      const result = parseProjectFile(JSON.stringify(serializeProject(state)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.checkedRoofInteriorIds).toBeInstanceOf(Set);
      expect([...result.state.checkedRoofInteriorIds!]).toEqual(["intello-plus"]);
      expect([...result.state.checkedRoofExteriorIds!]).toEqual(["mento", "timber-board"]);
      // And the WALL assembly is untouched by any of it.
      expect([...result.state.checkedInteriorIds]).toEqual([...state.checkedInteriorIds]);
    });

    it("does not move the file version", () => {
      expect(serializeProject(makeState({ checkedRoofExteriorIds: new Set(["mento"]) })).schemaVersion).toBe(
        PROJECT_FILE_VERSION,
      );
    });
  });

  /**
   * Smearforn Stage 2b's key, which is deliberately NOT a version bump.
   *
   * The whole argument for that rests on two properties: a file WITHOUT the
   * key loads to a state without it (so every file ever saved round-trips
   * byte-identically, and `PROJECT_FILE_VERSION` — and its hand-pasted
   * Supabase redaction migration — does not have to move), and a file WITH
   * it keeps every field of every header. Both are asserted rather than
   * argued.
   */
  describe("spanningHeadersByStoryAndWallId (Stage 2b)", () => {
    it("is absent after a round trip when the file never had it", () => {
      const state = makeState();
      expect(state.spanningHeadersByStoryAndWallId).toBeUndefined();
      const result = parseProjectFile(JSON.stringify(serializeProject(state)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect("spanningHeadersByStoryAndWallId" in result.state).toBe(false);
      expect(result.state).toEqual(state);
    });

    it("round-trips a header's slot range and both heights exactly", () => {
      const state = makeState({
        spanningHeadersByStoryAndWallId: {
          ground: { AB: [{ id: "h-1", heightIn: 96, headerHeightIn: 24, startSlotIndex: 1, endSlotIndex: 3 }] },
          second: {},
        },
      });
      const result = parseProjectFile(JSON.stringify(serializeProject(state)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.spanningHeadersByStoryAndWallId).toEqual({
        ground: { AB: [{ id: "h-1", heightIn: 96, headerHeightIn: 24, startSlotIndex: 1, endSlotIndex: 3 }] },
        second: {},
      });
    });

    it("normalizes a half-written record rather than handing a consumer an undefined story", () => {
      const file = serializeProject(makeState());
      const halfWritten = {
        ...file,
        state: { ...file.state, spanningHeadersByStoryAndWallId: { ground: { AB: [] } } },
      };
      const result = parseProjectFile(JSON.stringify(halfWritten));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.spanningHeadersByStoryAndWallId).toEqual({ ground: { AB: [] }, second: {} });
    });
  });

  /**
   * Smearforn Stage 3's run-stop opening memory (Tommy, 2026-09-29: **"Drop
   * them, and remember"**), which is deliberately NOT a version bump either,
   * and for exactly the argument above: absent means nothing was ever
   * withheld, which is what every file ever saved meant.
   *
   * The second test is the one that carries the promise. A remembered window
   * is only worth remembering if every field survives the trip to disk and
   * back — a width without its height and sill is not the window Tommy drew.
   */
  describe("unbuiltOpeningsByStoryAndWallId (Stage 3's opening memory)", () => {
    it("is absent after a round trip when the file never had it", () => {
      const state = makeState();
      expect(state.unbuiltOpeningsByStoryAndWallId).toBeUndefined();
      const result = parseProjectFile(JSON.stringify(serializeProject(state)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect("unbuiltOpeningsByStoryAndWallId" in result.state).toBe(false);
      expect(result.state).toEqual(state);
    });

    it("round-trips every field of a withheld opening, not just its width", () => {
      const withheld = {
        beforeStandardCount: 3,
        type: "big-header" as const,
        widthIn: 61.5,
        heightIn: 60,
        sillHeightIn: 36,
        includeSillOnBigHeader: true,
        zones: [{ type: "standard" as const, heightIn: 60, sillHeightIn: 36 }],
      };
      // The memory is BOTH halves: the withheld anchor and the pre-stop order
      // that puts it back on the correct side of the opening that survived. A
      // file that carried only the first would restore a window and a door in
      // each other places — see runStopOpenings.ts.
      const memory = {
        unbuilt: [withheld],
        preStop: [
          { beforeStandardCount: 1, withheld: false },
          { beforeStandardCount: 3, withheld: true },
        ],
      };
      const state = makeState({
        unbuiltOpeningsByStoryAndWallId: { ground: { AB: memory }, second: {} },
      });
      const result = parseProjectFile(JSON.stringify(serializeProject(state)));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.unbuiltOpeningsByStoryAndWallId).toEqual({ ground: { AB: memory }, second: {} });
    });

    it("normalizes a half-written record rather than handing a consumer an undefined story", () => {
      const file = serializeProject(makeState());
      const halfWritten = {
        ...file,
        state: { ...file.state, unbuiltOpeningsByStoryAndWallId: { ground: { AB: { unbuilt: [], preStop: [] } } } },
      };
      const result = parseProjectFile(JSON.stringify(halfWritten));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.unbuiltOpeningsByStoryAndWallId).toEqual({ ground: { AB: { unbuilt: [], preStop: [] } }, second: {} });
    });

    /**
     * ⚠ **A memory shaped like this feature's own FIRST commit white-screened
     * the editor rather than degrading.** The memory used to be a bare anchor
     * array, that shape still exists on a live branch, and the tiler reads
     * `…?.[wall.id]?.unbuilt.length` — so `undefined.length` threw straight out
     * of the re-tile and left no building on screen. Read as what it was: the
     * withheld anchors — **with a pre-stop order SYNTHESIZED from them, because
     * an empty one deletes them.** The test below this one is the proof.
     */
    it("reads a bare anchor array — the pre-`preStop` shape — as the withheld anchors", () => {
      const withheld = { beforeStandardCount: 3, type: "window" as const, widthIn: 61.5 };
      const file = serializeProject(makeState());
      const legacyShape = {
        ...file,
        state: { ...file.state, unbuiltOpeningsByStoryAndWallId: { ground: { AB: [withheld] }, second: {} } },
      };
      const result = parseProjectFile(JSON.stringify(legacyShape));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.unbuiltOpeningsByStoryAndWallId).toEqual({
        ground: {
          AB: {
            unbuilt: [withheld],
            preStop: [{ beforeStandardCount: 3, withheld: true, payload: { type: "window", widthIn: 61.5 } }],
          },
        },
        second: {},
      });
    });

    /**
     * ⚠ **The guard is only worth having if the openings it rescues actually
     * come back, and with an empty `preStop` they did NOT.** The fourth review
     * measured it: `mergeRunStopOpenings` emits withheld anchors only by walking
     * `memory.preStop`, so an empty one emits none and the window is gone — from
     * the slots, and then from state on the next re-tile. This drives the parser
     * output straight into the merge, which is the only place the rescue is
     * observable.
     */
    it("a legacy bare array really does restore its openings through the merge", () => {
      const withheld = { beforeStandardCount: 3, type: "window" as const, widthIn: 61.5 };
      const survivor = { beforeStandardCount: 1, type: "door" as const, widthIn: 37.5 };
      const file = serializeProject(makeState());
      const legacyShape = {
        ...file,
        state: { ...file.state, unbuiltOpeningsByStoryAndWallId: { ground: { AB: [withheld] }, second: {} } },
      };
      const result = parseProjectFile(JSON.stringify(legacyShape));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const memory = result.state.unbuiltOpeningsByStoryAndWallId!.ground.AB!;
      // With a survivor on the wall: nothing is lost. The order is approximate
      // — a bare array never recorded where the survivor sat — and
      // `runStopRestoreFidelity` says so, which is what keeps the user-facing
      // wording honest here.
      expect(mergeRunStopOpenings([survivor], memory).map((o) => o.type)).toEqual(["door", "window"]);
      // Fully stopped: the wall gets its opening back, which is the whole point.
      expect(mergeRunStopOpenings([], memory)).toEqual([withheld]);
    });

    /**
     * The merge walks `preStop`'s withheld entries and `unbuilt` in lockstep
     * (`memory.unbuilt[unbuiltIndex++]!`), so a hand-edited file claiming more
     * withheld entries than it carries anchors pushes `undefined` into the
     * anchor list and `retileWithOpenings` dereferences it — the same white
     * screen as the bare array, one field over. The order is what is wrong, so
     * the order is what is dropped; the anchors are kept.
     */
    it("rejects a pre-stop order that does not correspond to the anchors it indexes", () => {
      const withheld = { beforeStandardCount: 3, type: "window" as const, widthIn: 61.5 };
      const file = serializeProject(makeState());
      const overclaiming = {
        ...file,
        state: {
          ...file.state,
          unbuiltOpeningsByStoryAndWallId: {
            ground: {
              AB: {
                unbuilt: [withheld],
                preStop: [
                  { beforeStandardCount: 3, withheld: true },
                  { beforeStandardCount: 5, withheld: true },
                ],
              },
            },
            second: {},
          },
        },
      };
      const result = parseProjectFile(JSON.stringify(overclaiming));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const memory = result.state.unbuiltOpeningsByStoryAndWallId!.ground.AB!;
      expect(memory.preStop).toEqual([
        { beforeStandardCount: 3, withheld: true, payload: { type: "window", widthIn: 61.5 } },
      ]);
      // And the shape that used to crash the tiler now merges cleanly.
      expect(mergeRunStopOpenings([], memory)).toEqual([withheld]);
    });

    /** Not a memory at all — the wall simply has nothing withheld, which is the
     * state every project saved before this feature is in. Anything else here
     * means a crash inside the tiler. */
    it("drops a value that is not a memory rather than handing it to the tiler", () => {
      const file = serializeProject(makeState());
      const junk = {
        ...file,
        state: {
          ...file.state,
          unbuiltOpeningsByStoryAndWallId: { ground: { AB: "nonsense", BC: { preStop: [] } }, second: 7 },
        },
      };
      const result = parseProjectFile(JSON.stringify(junk));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.state.unbuiltOpeningsByStoryAndWallId).toEqual({ ground: {}, second: {} });
    });

    it("does not move PROJECT_FILE_VERSION — an additive optional key needs no bump", () => {
      // Stated in projectFile.ts's own note and asserted here so the
      // claim cannot drift: a file written with the new key is still a v25
      // file, and a v26 file written without it still opens.
      expect(PROJECT_FILE_VERSION).toBe(26);
      const withKey = serializeProject(makeState({ unbuiltOpeningsByStoryAndWallId: { ground: {}, second: {} } }));
      expect(withKey.schemaVersion).toBe(26);
      expect(parseProjectFile(JSON.stringify(withKey)).ok).toBe(true);
    });
  });

  it("round-trips a null footprint (nothing drawn yet)", () => {
    const state = makeState({ footprint: null, primaryCornerIds: new Set() });
    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.footprint).toBeNull();
    expect(result.state.primaryCornerIds.size).toBe(0);
  });

  it("always stamps bracedStateSeeded: true on save, even if the in-memory state being saved didn't have it set", () => {
    // Simulates an in-memory state that originated from an old
    // (pre-migration) load, before page.tsx's own load handler had a
    // chance to seed it.
    const state = makeState();
    delete state.bracedStateSeeded;
    const file = serializeProject(state);
    expect(file.state.bracedStateSeeded).toBe(true);
  });

  it("parses an old-format file with no bracedStateSeeded field at all (the actual pre-migration shape) without error", () => {
    const file = serializeProject(makeState());
    const { bracedStateSeeded: _drop, ...oldFormatState } = file.state;
    const result = parseProjectFile(JSON.stringify({ ...file, state: oldFormatState }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Absent, not defaulted — parseProjectFile itself doesn't run the
    // migration seed pass (that's page.tsx's own load-handler job, since
    // it needs reconcileBracedPlacement + the project's own seismic
    // settings, not something this file-format layer should own).
    expect(result.state.bracedStateSeeded).toBeUndefined();
  });

  it("round-trips a 2-entry stories array (ground + second story)", () => {
    const state = makeState({
      stories: [
        { id: "ground", label: "Ground Floor", wallHeightFt: 10, wallSlots: { AB: [{ type: "standard", widthIn: 40 }] } },
        { id: "second", label: "Second Story", wallHeightFt: 9, wallSlots: { AB: [{ type: "window", widthIn: 40 }] } },
      ],
    });
    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.stories).toEqual(state.stories);
  });
});

describe("the standing 1/8in grid repair, exercised through a v25 file", () => {
  /** A real 30x20 rectangle, so corner ownership and butt-joint insets are
   * the genuine ones rather than a degenerate 2-corner fixture's.
   *
   * Wall AB here loses its corner at BOTH ends to its two shorter neighbours,
   * so `wallGeometryFor(...).lengthIn` is 360 - 2 x 15.5 = **329in**. Worth
   * stating outright, because the file's OTHER fixture — `makeState()`'s
   * default two-corner footprint — gives wall AB a length of **240in** with no
   * insets at all, and the two are easy to confuse when reading a residual. */
  const rectangleFootprint = {
    corners: [
      { id: "A", point: { x: 0, y: 0 } },
      { id: "B", point: { x: 30, y: 0 } },
      { id: "C", point: { x: 30, y: 20 } },
      { id: "D", point: { x: 0, y: 20 } },
    ],
    walls: [
      { id: "AB", startCorner: "A", endCorner: "B", lengthFt: 30 },
      { id: "BC", startCorner: "B", endCorner: "C", lengthFt: 20 },
      { id: "CD", startCorner: "C", endCorner: "D", lengthFt: 30 },
      { id: "DA", startCorner: "D", endCorner: "A", lengthFt: 20 },
    ],
  };

  /** Builds a raw v25-shaped file: a current serialization with the version
   * rolled back, v26's own key stripped, AND the key v26 renamed put back.
   * That last part is what makes this different from every earlier fixture in
   * this file — v25->v26 is the first migration here that renames rather than
   * adds, so a v25 file is not merely missing `pricePerSqFt`, it is carrying
   * `priceModifier` instead. Both halves matter: the first proves the
   * required-key check excuses the new name, the second proves the parser
   * drops the old one. (The 1/8in repair these tests exercise is
   * unconditional — it runs on every load — so the version number here only
   * decides which required-key set applies.) */
  function makeV25File(overrides: Partial<ProjectState> = {}) {
    const { pricePerSqFt: _p, ...v25State } = serializeProject(makeState(overrides)).state;
    return {
      schemaVersion: 25,
      savedAt: new Date().toISOString(),
      state: { ...v25State, priceModifier: 1.3 },
    };
  }

  /** Wall AB of the rectangle above loses a corner at each end to its two
   * shorter neighbours, so its tiled length is 360 - 2 x thickness. These
   * widths sum to exactly that, but two of them sit on a SIXTEENTH — the
   * literal output of the pre-fix `(standardWidthIn + remainderIn) / 2`. */
  const offGridSlots = [
    { type: "standard" as const, widthIn: 23.5625 },
    { type: "standard" as const, widthIn: 23.5625 },
    { type: "standard" as const, widthIn: 312.875 },
  ];

  function loadWithOffGridWall(extraOverrides: Partial<ProjectState> = {}) {
    const file = makeV25File({
      footprint: rectangleFootprint,
      primaryCornerIds: new Set(["A", "B", "C", "D"]),
      leastAccessibleCorner: "A",
      thicknessIn: 15.5,
      baseWallSlots: { AB: offGridSlots },
      stories: [{ id: "ground" as const, label: "Ground Floor", wallHeightFt: 10, wallSlots: { AB: offGridSlots } }],
      ...extraOverrides,
    });
    return parseProjectFile(JSON.stringify(file));
  }

  it("puts every slot width on the 1/8in grid, summing exactly to the wall's own length", () => {
    const result = loadWithOffGridWall();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const repaired = result.state.baseWallSlots.AB!;
    for (const slot of repaired) {
      expect(Math.abs(slot.widthIn * 8 - Math.round(slot.widthIn * 8))).toBeLessThan(1e-9);
      expect(slot.widthIn).toBeGreaterThanOrEqual(0);
    }
    // Integer eighths, not toBeCloseTo — a tolerance would pass on exactly the
    // defect this migration exists to repair.
    const sumEighths = repaired.reduce((sum, slot) => sum + Math.round(slot.widthIn * 8), 0);
    // 360in, not 329in: AB is the LONGER wall of this fixture, so since
    // 2026-10-01 it runs through both its corners instead of being inset at both
    // (the fixture's widest slot grew by the 31in that frees up).
    expect(sumEighths).toBe(Math.round(30 * 12 * 8));
  });

  it("repairs the second story's own wallSlots too, not just baseWallSlots", () => {
    const result = loadWithOffGridWall();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const slot of result.state.stories[0]!.wallSlots.AB!) {
      expect(Math.abs(slot.widthIn * 8 - Math.round(slot.widthIn * 8))).toBeLessThan(1e-9);
    }
  });

  it("is a REPAIR, not a re-tile — slot count, order and types all survive", () => {
    const result = loadWithOffGridWall();
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const repaired = result.state.baseWallSlots.AB!;
    expect(repaired).toHaveLength(offGridSlots.length);
    expect(repaired.map((s) => s.type)).toEqual(offGridSlots.map((s) => s.type));
    // Nothing moved more than its own rounding plus one eighth.
    repaired.forEach((slot, i) => {
      expect(Math.abs(slot.widthIn - offGridSlots[i]!.widthIn)).toBeLessThanOrEqual(1 / 16 + 0.125);
    });
  });

  it("keeps a manual panel-mover adjustment (lockedWidthIn), repairing it onto the grid", () => {
    // The whole reason this is a repair rather than a re-tile: a re-tile would
    // discard this.
    const locked = [
      { type: "standard" as const, widthIn: 23.5625, lockedWidthIn: 23.5625 },
      { type: "standard" as const, widthIn: 23.5625 },
      { type: "standard" as const, widthIn: 281.875 },
    ];
    const result = loadWithOffGridWall({ baseWallSlots: { AB: locked } });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots.AB![0]!.lockedWidthIn).toBe(23.625);
  });

  it("snaps footprint corners onto the grid and recomputes wall lengths from them", () => {
    const drifted = {
      corners: [
        { id: "A", point: { x: 0, y: 0 } },
        { id: "B", point: { x: 30.007, y: 0 } },
        { id: "C", point: { x: 30.007, y: 20.004 } },
        { id: "D", point: { x: 0, y: 20.004 } },
      ],
      walls: [
        { id: "AB", startCorner: "A", endCorner: "B", lengthFt: 30.007 },
        { id: "BC", startCorner: "B", endCorner: "C", lengthFt: 20.004 },
        { id: "CD", startCorner: "C", endCorner: "D", lengthFt: 30.007 },
        { id: "DA", startCorner: "D", endCorner: "A", lengthFt: 20.004 },
      ],
    };
    const result = parseProjectFile(JSON.stringify(makeV25File({ footprint: drifted, baseWallSlots: {}, stories: [] })));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    for (const wall of result.state.footprint!.walls) {
      expect(Math.abs(wall.lengthFt * 12 * 8 - Math.round(wall.lengthFt * 12 * 8))).toBeLessThan(1e-9);
    }
  });

  it("does not stretch a wall whose slots were never a tiling of it", () => {
    // The guard, on `rectangleFootprint` (so the target is 360in — see that
    // fixture's own comment): two 40in panels totalling 80in is not a
    // rounding residual of a 360in wall, so the repair works against the
    // wall's own stored total instead of inventing 280in of panel width.
    const result = loadWithOffGridWall({
      baseWallSlots: { AB: [{ type: "standard", widthIn: 40 }, { type: "standard", widthIn: 40 }] },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots.AB!.map((s) => s.widthIn)).toEqual([40, 40]);
  });

  /** Wall AB of `rectangleFootprint`, exactly as `tileWall(360, 40, 25.5,
   * "end", true, true)` produces it: 11 slots summing to precisely 360in, every
   * width already a whole eighth.
   *
   * ⚠ **Re-measured 2026-10-01.** It used to be the 10-slot, corner-less tiling
   * of a 329in run, because AB was inset at both ends. AB is the LONGER wall
   * here, so it now runs through and owns both corner panels. Keeping the old
   * array would have left the test below passing through the GUARD instead of
   * the no-op branch it exists to exercise — green, and measuring nothing. */
  const genuinelyTiledSlots = [
    { type: "corner" as const, widthIn: 25.5 },
    { type: "standard" as const, widthIn: 40 },
    { type: "standard" as const, widthIn: 40 },
    { type: "standard" as const, widthIn: 40 },
    { type: "standard" as const, widthIn: 40 },
    { type: "standard" as const, widthIn: 40 },
    { type: "standard" as const, widthIn: 34.125 },
    { type: "standard" as const, widthIn: 34.125 },
    { type: "safety-gap" as const, widthIn: 0.75 },
    { type: "standard" as const, widthIn: 40 },
    { type: "corner" as const, widthIn: 25.5 },
  ];

  it("is a true no-op on a genuinely tiled wall — the residual is zero, not merely guarded", () => {
    // This is the one that actually exercises the NO-OP branch. Every other
    // round-trip in this file uses makeState()'s degenerate 2-corner footprint
    // (80in of slots on a 240in wall), so they reach the same unchanged result
    // via the GUARD instead, and would keep passing if the no-op path broke.
    const result = parseProjectFile(
      JSON.stringify(
        makeV25File({
          footprint: rectangleFootprint,
          primaryCornerIds: new Set(["A", "B", "C", "D"]),
          leastAccessibleCorner: "A",
          thicknessIn: 15.5,
          baseWallSlots: { AB: genuinelyTiledSlots },
          stories: [{ id: "ground" as const, label: "Ground Floor", wallHeightFt: 10, wallSlots: { AB: genuinelyTiledSlots } }],
        }),
      ),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // The precondition that makes this the no-op branch rather than the guard:
    // the stored widths already sum to the wall's own tiled length.
    expect(genuinelyTiledSlots.reduce((sum, s) => sum + s.widthIn, 0)).toBe(360);
    expect(result.state.baseWallSlots.AB).toEqual(genuinelyTiledSlots);
    expect(result.state.stories[0]!.wallSlots.AB).toEqual(genuinelyTiledSlots);
  });

  it("leaves an already-quantized current-version file completely alone", () => {
    const state = makeState();
    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots).toEqual(state.baseWallSlots);
    expect(result.state.stories).toEqual(state.stories);
  });

  it("passes a v24 beam through untouched — v24->v25 changes no beam field", () => {
    const beams = {
      ground: { AB: [{ id: "beam-1", heightIn: 60, sizeId: "9x2-lvl" as const, kind: "box-beam" as const, startSlotIndex: 0, endSlotIndex: 3 }] },
      second: {},
    };
    const result = parseProjectFile(JSON.stringify(makeV25File({ midWallBeamsByStoryAndWallId: beams })));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.midWallBeamsByStoryAndWallId.ground.AB).toEqual(beams.ground.AB);
  });

  it("now rejects v24, which has fallen out of the one-version-back window", () => {
    const tooOld = { ...makeV25File(), schemaVersion: 24 };
    const result = parseProjectFile(JSON.stringify(tooOld));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/version/i);
  });
});

describe("limits are enforced on EDIT, never on LOAD (Smearforn Stage 1)", () => {
  /** A design stored before the 24in fabrication minimum existed: one 20in
   * panel, which the shop cannot build and the tiler can still produce by
   * itself (computePlainSizing's two-way split). */
  /* ⚠ **12in, not the 20in this was until 2026-11-28.** The fabrication floor
     dropped from 24in to 15.5in (the panel's own depth — Tommy, "2ft no longer
     the min, panel depth is"), which made a 20in panel perfectly buildable and
     left the "a stored sub-minimum panel opens unrepaired and is REPORTED"
     tests asserting nothing. 12in is under any floor the catalog has carried.
     The three load tests either side of this are about a limit tightening
     without breaking old files, and they still are — only the fixture moved. */
  const withNarrowPanel: PanelSlot[] = [
    { type: "standard", widthIn: 12 },
    { type: "standard", widthIn: 40 },
    { type: "braced", widthIn: 40, bracedPattern: "hatch", bracedMirrored: true },
  ];

  it("opens a stored design containing a 12in panel, with every width exactly as saved", () => {
    // The rule: a file must never become unopenable, or be quietly corrected,
    // because a limit tightened. Nothing about this load may differ from what
    // it did before the minimum existed.
    const state = makeState({
      baseWallSlots: { AB: withNarrowPanel },
      stories: [{ id: "ground", label: "Ground Floor", wallHeightFt: 10, wallSlots: { AB: withNarrowPanel } }],
    });
    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots.AB).toEqual(withNarrowPanel);
    expect(result.state.stories[0]!.wallSlots.AB).toEqual(withNarrowPanel);
  });

  it("opens the same design out of a v25 file too, and still does not touch it", () => {
    /* A v25 file is the current shape minus `pricePerSqFt` and plus the key
       v26 renamed. It was v24-shaped here until the v26 bump moved the
       one-version-back window along. */
    const { pricePerSqFt: _p, ...v25State } = serializeProject(
      makeState({ baseWallSlots: { AB: withNarrowPanel } }),
    ).state;
    const result = parseProjectFile(
      JSON.stringify({ schemaVersion: 25, savedAt: "2026-09-01T12:00:00.000Z", state: { ...v25State, priceModifier: 1.3 } }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots.AB).toEqual(withNarrowPanel);
  });

  it("reports that panel instead of repairing it — the Review Log's own source", () => {
    const result = parseProjectFile(JSON.stringify(serializeProject(makeState({ baseWallSlots: { AB: withNarrowPanel } }))));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(findSubMinimumPanelWidths(result.state.baseWallSlots, fabricationMinPanelWidthIn.value)).toEqual([
      { wallId: "AB", slotIndex: 0, type: "standard", widthIn: 12 },
    ]);
  });

  it("keeps a hand-set width that is itself under the minimum — a pin is user work, not an error to clean up", () => {
    // 12in for the same reason as `withNarrowPanel` above: a 20in pin is no
    // longer under the minimum.
    const pinned: PanelSlot[] = [{ type: "standard", widthIn: 12, lockedWidthIn: 12 }, { type: "standard", widthIn: 40 }];
    const result = parseProjectFile(JSON.stringify(serializeProject(makeState({ baseWallSlots: { AB: pinned } }))));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.baseWallSlots.AB).toEqual(pinned);
  });
});

/**
 * ⚠ THE v24 -> v25 BLOCK THAT USED TO BE HERE IS DELETED, NOT RENAMED.
 *
 * It tested that a v24 file opened with its Foundation tab still enabled. v24
 * is now two formats back and `parseProjectFile` refuses it outright, so those
 * assertions could not pass and must not be made to look as though they do: a
 * test renamed to the current version while still asserting the old
 * migration's behaviour is worse than a deleted one, because it reports
 * coverage it does not have. The v24 -> v25 migration itself is history, and
 * `PROJECT_FILE_VERSION`'s own doc comment is where that history lives.
 */
describe("v25 -> v26 migration (one price, and the first RENAMED key)", () => {
  /** A file saved before the pricing change: the current serialization with
   * the version rolled back, v26's key removed, and the key v26 renamed put
   * BACK. That last part is what makes this the first fixture in this file
   * that is not simply "current minus a key" — a v25 save really does carry
   * `priceModifier`, and the parser has to drop it. */
  function makeV25PricingFile(overrides: Partial<ProjectState> = {}) {
    const { pricePerSqFt: _p, ...v25State } = serializeProject(makeState(overrides)).state;
    return {
      schemaVersion: 25,
      savedAt: "2026-11-01T12:00:00.000Z",
      state: { ...v25State, priceModifier: 1.4 },
    };
  }

  it("opens a v25 file although it has no pricePerSqFt", () => {
    const v25 = makeV25PricingFile();
    expect("pricePerSqFt" in v25.state).toBe(false);
    expect("priceModifier" in v25.state).toBe(true);
    const result = parseProjectFile(JSON.stringify(v25));
    expect(result.ok).toBe(true);
  });

  it("⚠ gives it the CATALOG rate, and does not try to convert the old multiplier", () => {
    /* The old key held a multiplier (1.4x on top of per-type rates); the new
       one holds dollars per square foot. Converting between them would need
       the building's own areas, which a parser does not have. So every v25
       file opens at the catalog default — stated in PROJECT_FILE_VERSION's
       note because it moves money, and defensible because the multiplier was
       double-counting ("those rates were all-in prices, the 1.3x is double
       counting"), so there was no correct prior price to preserve. */
    const result = parseProjectFile(JSON.stringify(makeV25PricingFile()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pricePerSqFt).toBe(priceRates.coveragePerSqFt);
    expect(result.state.pricePerSqFt).not.toBe(1.4);
  });

  it("⚠ DROPS the old key, so a re-save cannot carry a dead multiplier forward", () => {
    /* `state` is spread wholesale into the parsed ProjectState, and a spread
       gets no excess-property check, so without the explicit delete the old
       key would ride along in memory and be written straight back out by
       serializeProject — putting a dead 1.4 into a v26 file and leaving the
       next reader to work out which number won. */
    const result = parseProjectFile(JSON.stringify(makeV25PricingFile()));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect("priceModifier" in result.state).toBe(false);
    const resaved = serializeProject(result.state);
    expect("priceModifier" in resaved.state).toBe(false);
    expect(resaved.schemaVersion).toBe(26);
  });

  it("drops nothing else: every other v25 value comes back as it was saved", () => {
    const v25 = makeV25PricingFile({
      projectName: "Rogers-Sehorn ADU",
      floorsEnabled: true,
      foundationEnabled: true,
      foundationTypeId: "concrete-pier",
      pierSpacingFt: 6,
      zipCode: "82801",
      unitSystem: "metric",
    });
    const result = parseProjectFile(JSON.stringify(v25));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.projectName).toBe("Rogers-Sehorn ADU");
    expect(result.state.floorsEnabled).toBe(true);
    expect(result.state.foundationEnabled).toBe(true);
    expect(result.state.foundationTypeId).toBe("concrete-pier");
    expect(result.state.pierSpacingFt).toBe(6);
    expect(result.state.zipCode).toBe("82801");
    expect(result.state.unitSystem).toBe("metric");
  });

  it("a v26 file keeps its own rate, adjusted or not", () => {
    const result = parseProjectFile(JSON.stringify(serializeProject(makeState({ pricePerSqFt: 20 }))));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pricePerSqFt).toBe(20);
  });
});


describe("savedAt -> title-block date", () => {
  afterEach(() => vi.useRealTimers());

  it("a file saved at T and reloaded later resolves to T, not the load time", () => {
    const savedAtT = new Date("2025-03-14T12:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(savedAtT);
    const raw = JSON.stringify(serializeProject(makeState()));

    vi.setSystemTime(new Date("2026-09-13T15:00:00.000Z"));
    const result = parseProjectFile(raw);
    if (!result.ok) throw new Error(result.error);
    expect(result.savedAt).toBe(savedAtT.toISOString());

    const resolved = resolveTitleBlockDate({ lastSave: { savedAt: result.savedAt, source: "local-file" }, now: new Date() });
    expect(resolved.source).toBe("local-file");
    expect(resolved.date?.getTime()).toBe(savedAtT.getTime());
  });

  it("carries savedAt through a prior-version file that goes through the load-time repair", () => {
    const file = { ...serializeProject(makeState()), schemaVersion: PROJECT_FILE_VERSION - 1, savedAt: "2025-01-02T12:00:00.000Z" };
    const result = parseProjectFile(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error);
    expect(result.savedAt).toBe("2025-01-02T12:00:00.000Z");
  });

  /** Load a file, then resolve its title-block date exactly as page.tsx does. */
  function loadAndLabel(file: object) {
    const result = parseProjectFile(JSON.stringify(file));
    if (!result.ok) throw new Error(result.error);
    const resolved = resolveTitleBlockDate({ lastSave: { savedAt: result.savedAt, source: "local-file" }, now: new Date("2026-09-13T15:00:00.000Z") });
    return { result, resolved, label: titleBlockDateLabel(resolved) };
  }

  it('still loads a file with no savedAt, and its sheet prints "Date not recorded" rather than today', () => {
    const { savedAt: _dropped, ...withoutSavedAt } = serializeProject(makeState());
    const { result, resolved, label } = loadAndLabel(withoutSavedAt);
    expect(result.savedAt).toBeUndefined();
    expect(resolved.source).toBe("local-file-unrecorded");
    expect(label).toBe("Date not recorded");
  });

  it("still loads a file whose savedAt is not a string, and prints Date not recorded", () => {
    const { result, label } = loadAndLabel({ ...serializeProject(makeState()), savedAt: 12345 });
    expect(result.savedAt).toBeUndefined();
    expect(label).toBe("Date not recorded");
  });

  it.each([["2025"], ["0"], ["not a date"], ["2025-02-30"], ["2025-03-14T12:00:00"]])(
    'loads a file with hand-written savedAt "%s" and prints Date not recorded',
    (savedAt) => {
      const { result, resolved, label } = loadAndLabel({ ...serializeProject(makeState()), savedAt });
      expect(result.savedAt).toBe(savedAt);
      expect(resolved.source).toBe("local-file-unrecorded");
      expect(label).toBe("Date not recorded");
    },
  );

  it('loads a file with hand-written date-only savedAt "2025-03-14" as that local calendar day', () => {
    const { resolved } = loadAndLabel({ ...serializeProject(makeState()), savedAt: "2025-03-14" });
    expect(resolved.source).toBe("local-file");
    expect([resolved.date?.getFullYear(), resolved.date?.getMonth(), resolved.date?.getDate()]).toEqual([2025, 2, 14]);
  });
});

describe("parseProjectFile rejecting malformed input", () => {
  it("rejects invalid JSON", () => {
    const result = parseProjectFile("{not json");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/valid JSON/i);
  });

  it("rejects a JSON value that isn't an object", () => {
    const result = parseProjectFile("42");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/JSON object/i);
  });

  it("rejects a mismatched schema version", () => {
    const result = parseProjectFile(JSON.stringify({ schemaVersion: 999, state: {} }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/version/i);
  });

  it("rejects a file missing the state object", () => {
    const result = parseProjectFile(JSON.stringify({ schemaVersion: PROJECT_FILE_VERSION }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/project state/i);
  });

  it("rejects a state object missing a required field", () => {
    const file = serializeProject(makeState());
    const { standardWidthIn: _drop, ...incompleteState } = file.state;
    const result = parseProjectFile(JSON.stringify({ ...file, state: incompleteState }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/standardWidthIn/);
  });

  it("rejects a state whose primaryCornerIds isn't a list", () => {
    const file = serializeProject(makeState());
    const result = parseProjectFile(JSON.stringify({ ...file, state: { ...file.state, primaryCornerIds: "A,B" } }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/primaryCornerIds/);
  });
});

// ---------------------------------------------------------------------------
// Stage 4B: parseRedactedProjectFile — the browse path's own parse
// ---------------------------------------------------------------------------

/**
 * Exactly what `browse_version` sends: the stored document minus every
 * classified money path, plus the top-level `redaction` marker. Built from a
 * real serialized project so the two never drift, and shaped after a genuine
 * `browse_redact` output read off local PostgreSQL 17.4 (see
 * `cloud/redaction.test.ts` for the captured original).
 */
function redactedFile(overrides: Partial<ProjectState> = {}) {
  const file = serializeProject(makeState(overrides));
  const { pricePerSqFt: _removed, ...state } = file.state;
  return {
    ...file,
    state,
    redaction: {
      schemaVersion: file.schemaVersion,
      removedPaths: ["state.pricePerSqFt"],
      reason: "another company's cost information",
    },
  };
}

describe("parseRedactedProjectFile", () => {
  it("opens a stripped document that parseProjectFile refuses as corrupt", () => {
    const raw = JSON.stringify(redactedFile());

    // THE WHOLE REASON THIS FUNCTION EXISTS. pricePerSqFt is in
    // REQUIRED_STATE_KEYS, so the ordinary parser reads a redacted document as
    // a broken file — which would be the message on EVERY browsed project.
    const refused = parseProjectFile(raw);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error).toMatch(/pricePerSqFt/);

    const parsed = parseRedactedProjectFile(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.costsRedacted).toBe(true);
    expect(parsed.removedPaths).toEqual(["state.pricePerSqFt"]);
    expect(parsed.reason).toBe("another company's cost information");
  });

  it("holds the price modifier as NaN — never 1, never 0, never 1.3", () => {
    const parsed = parseRedactedProjectFile(JSON.stringify(redactedFile()));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Number.isNaN(parsed.state.pricePerSqFt)).toBe(true);
    // Said as its own assertion because the point is what it is NOT: a missed
    // display gate must print $NaN, not a plausible figure.
    expect(parsed.state.pricePerSqFt).not.toBe(1);
    expect(parsed.state.pricePerSqFt).not.toBe(0);
    expect(parsed.state.pricePerSqFt).not.toBe(1.3);
    // Any arithmetic on it stays NaN, so no downstream total can launder it.
    expect(Number.isNaN(parsed.state.pricePerSqFt * 48210)).toBe(true);
  });

  it("brings the whole design through — money no, design yes (decision 20)", () => {
    const doc = redactedFile();
    const parsed = parseRedactedProjectFile(JSON.stringify(doc));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.state.projectName).toBe(makeState().projectName);
    expect(parsed.state.baseWallSlots.AB).toHaveLength(2);
    expect(parsed.state.primaryCornerIds).toBeInstanceOf(Set);
    expect(parsed.state.zipCode).toBe("97201");
    // The title block's fallback: the version's own created_at is what the
    // browse open actually writes, but savedAt must survive the parse.
    expect(parsed.savedAt).toBe(doc.savedAt);
  });

  it("refuses a document with NO marker, rather than treating it as a full one", () => {
    const file = serializeProject(makeState());
    const { pricePerSqFt: _removed, ...state } = file.state;
    const parsed = parseRedactedProjectFile(JSON.stringify({ ...file, state }));
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.error).toBe(REDACTED_UNMARKED_MESSAGE);
  });

  it("refuses a marker whose schemaVersion disagrees with the document's", () => {
    const doc = redactedFile();
    const parsed = parseRedactedProjectFile(
      JSON.stringify({ ...doc, redaction: { ...doc.redaction, schemaVersion: PROJECT_FILE_VERSION - 1 } }),
    );
    expect(parsed.ok).toBe(false);
  });

  it("refuses a marker naming a path this app does not know how to open without", () => {
    const doc = redactedFile();
    const parsed = parseRedactedProjectFile(
      JSON.stringify({ ...doc, redaction: { ...doc.redaction, removedPaths: ["state.zipCode"] } }),
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.error).toBe(redactedUnknownPathMessage("state.zipCode"));
  });

  it("refuses a FORGED marker that tries to excuse a real design field", () => {
    // The defence that matters: a marker cannot be used to open a document
    // with a hole in the DESIGN. `standardWidthIn` is required and is not
    // money, so naming it excuses nothing.
    const file = serializeProject(makeState());
    const { pricePerSqFt: _money, standardWidthIn: _design, ...state } = file.state;
    const parsed = parseRedactedProjectFile(
      JSON.stringify({
        ...file,
        state,
        redaction: { schemaVersion: file.schemaVersion, removedPaths: ["state.pricePerSqFt", "state.standardWidthIn"], reason: "x" },
      }),
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.error).toBe(redactedUnknownPathMessage("state.standardWidthIn"));
  });

  it("refuses a document whose marker says the field went but the field is still there", () => {
    // The server's account of what it sent is wrong. Refuse rather than show
    // another company's markup under a banner saying costs are not shown.
    const doc = redactedFile();
    const parsed = parseRedactedProjectFile(JSON.stringify({ ...doc, state: { ...doc.state, pricePerSqFt: 25.4321 } }));
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.error).toBe(REDACTED_FIELD_SURVIVED_MESSAGE);
  });

  it("refuses a money field that survived WITHOUT being named — the other side of the same fault", () => {
    const doc = redactedFile();
    const parsed = parseRedactedProjectFile(
      JSON.stringify({ ...doc, state: { ...doc.state, pricePerSqFt: 25.4321 }, redaction: { ...doc.redaction, removedPaths: [] } }),
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.error).toBe(REDACTED_FIELD_SURVIVED_MESSAGE);
  });

  it("still refuses everything the ordinary parser refuses: version, shape, and other missing keys", () => {
    const doc = redactedFile();
    expect(parseRedactedProjectFile("not json").ok).toBe(false);
    expect(parseRedactedProjectFile(JSON.stringify({ ...doc, schemaVersion: 2, redaction: { ...doc.redaction, schemaVersion: 2 } })).ok).toBe(
      false,
    );
    const { standardWidthIn: _drop, ...state } = doc.state;
    const missing = parseRedactedProjectFile(JSON.stringify({ ...doc, state }));
    expect(missing.ok).toBe(false);
    if (missing.ok) return;
    expect(missing.error).toMatch(/standardWidthIn/);
  });

  it("does not loosen parseProjectFile: an ordinary file still needs every required key", () => {
    const file = serializeProject(makeState());
    const { pricePerSqFt: _drop, ...state } = file.state;
    // Even WITH a marker attached, the ordinary parser is unchanged: it does
    // not read the marker, so the key is still required.
    const withMarker = { ...file, state, redaction: { schemaVersion: file.schemaVersion, removedPaths: ["state.pricePerSqFt"], reason: "x" } };
    const result = parseProjectFile(JSON.stringify(withMarker));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/pricePerSqFt/);
  });

  it("no PROJECT_FILE_VERSION bump of its own: a redacted document is still the current version", () => {
    const doc = redactedFile();
    expect(doc.schemaVersion).toBe(PROJECT_FILE_VERSION);
    expect(parseRedactedProjectFile(JSON.stringify(doc)).ok).toBe(true);
  });
});

describe("a stored wall whose safety gap was COMBINED with a panel (2026-11-02)", () => {
  /* Tommy: *"We don't need any of this safety Gap combining stuff. I don't
     want to see any of the panels combined with safety gaps."* The combine is
     deleted, but a file saved before today still carries its result, and
     nothing re-tiles a stored wall until somebody edits it " so the load has
     to undo it. See `uncombineSafetyGapsInState` for the whole reasoning and
     `uncombineSafetyGaps.test.ts` for the split itself; these cover the
     WIRING, which is the half that can silently not run. */

  /** 171-3/4in of wall, with the start-corner gap combined: it carries
      `secondaryType: "braced"`, it is `standardWidthIn + 3/4in` wide, and the
      panel it swallowed is simply absent from the run. */
  const COMBINED: PanelSlot[] = [
    { type: "corner", widthIn: 15.5 },
    { type: "safety-gap", secondaryType: "braced", widthIn: 48.75 },
    { type: "standard", widthIn: 48 },
    { type: "standard", widthIn: 44 },
    { type: "corner", widthIn: 15.5 },
  ];

  const load = (state: ProjectState) => {
    const result = parseProjectFile(JSON.stringify(serializeProject(state)));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error);
    return result.state;
  };

  it("splits it back into a gap and the panel it swallowed, without moving the wall", () => {
    const loaded = load(makeState({ baseWallSlots: { AB: COMBINED }, standardWidthIn: 48 }));
    const slots = loaded.baseWallSlots.AB!;

    expect(slots.some((s) => s.secondaryType !== undefined)).toBe(false);
    expect(slots.map((s) => [s.type, s.widthIn])).toEqual([
      ["corner", 15.5],
      ["safety-gap", 0.75],
      ["standard", 48],
      ["standard", 48],
      ["standard", 44],
      ["corner", 15.5],
    ]);
    const sum = (list: PanelSlot[]) => list.reduce((a, x) => a + x.widthIn, 0);
    expect(sum(slots)).toBe(sum(COMBINED));
  });

  it("carries a Mid-Wall Bond Beam over the restored panel, so it covers the same panels it did", () => {
    /* ⚠ The reason this migration is more than a `.map`. A beam is stored as
       `[startSlotIndex, endSlotIndex)` against the run, and restoring a panel
       moves every index at or past it " `Building3DView` reads
       `offsetsIn[header.startSlotIndex] ?? 0`, a silent fallback to zero, so an
       unshifted range is a fabricated part pointing at the wrong panels. The
       whole `slotIndicesArePinned` apparatus existed to stop the combine doing
       this in the other direction; it is deleted, and this is what replaces it. */
    const beam = {
      id: "beam-1",
      heightIn: 48,
      kind: "box-beam" as const,
      sizeId: "9x2-lvl" as const,
      startSlotIndex: 2,
      endSlotIndex: 4,
    };
    const covered = (run: PanelSlot[], from: number, to: number) => run.slice(from, to).map((x) => [x.type, x.widthIn]);
    const before = covered(COMBINED, beam.startSlotIndex, beam.endSlotIndex);

    const loaded = load(
      makeState({
        baseWallSlots: { AB: COMBINED },
        standardWidthIn: 48,
        midWallBeamsByStoryAndWallId: { ground: { AB: [beam] }, second: {} },
      }),
    );
    const moved = loaded.midWallBeamsByStoryAndWallId.ground.AB![0]!;
    expect([moved.startSlotIndex, moved.endSlotIndex]).toEqual([3, 5]);
    expect(covered(loaded.baseWallSlots.AB!, moved.startSlotIndex, moved.endSlotIndex)).toEqual(before);
    // Everything else about the beam is untouched " this migration moves
    // indices and nothing else.
    expect({ ...moved, startSlotIndex: 0, endSlotIndex: 0 }).toEqual({ ...beam, startSlotIndex: 0, endSlotIndex: 0 });
  });

  it("leaves a wall with no combined gap completely alone", () => {
    /* Unconditional and therefore run on every file ever loaded, so the no-op
       case is the one that actually matters. */
    const plain: PanelSlot[] = [
      { type: "corner", widthIn: 15.5 },
      { type: "safety-gap", widthIn: 0.75 },
      { type: "standard", widthIn: 48 },
      { type: "corner", widthIn: 15.5 },
    ];
    const beam = { id: "beam-1", heightIn: 48, kind: "box-beam" as const, sizeId: "9x2-lvl" as const, startSlotIndex: 2, endSlotIndex: 3 };
    const loaded = load(
      makeState({
        baseWallSlots: { AB: plain },
        standardWidthIn: 48,
        midWallBeamsByStoryAndWallId: { ground: { AB: [beam] }, second: {} },
      }),
    );
    expect(loaded.baseWallSlots.AB).toEqual(plain);
    expect(loaded.midWallBeamsByStoryAndWallId.ground.AB).toEqual([beam]);
  });

  it("counts the ground floor's restored panel ONCE, though `stories[0]` carries the same wall", () => {
    /* ⚠ `stories[0]` is a saved view over the ground floor that the loader
       rebuilds from `baseWallSlots` and never reads back. It is still
       un-combined, so a re-save is consistent, but its insertions are dropped
       on purpose: counting them as well would shift every ground-floor beam
       TWO panels instead of one. */
    const beam = { id: "beam-1", heightIn: 48, kind: "box-beam" as const, sizeId: "9x2-lvl" as const, startSlotIndex: 2, endSlotIndex: 4 };
    const loaded = load(
      makeState({
        baseWallSlots: { AB: COMBINED },
        standardWidthIn: 48,
        stories: [{ id: "ground", label: "Ground Floor", wallHeightFt: 10, wallSlots: { AB: COMBINED } }],
        midWallBeamsByStoryAndWallId: { ground: { AB: [beam] }, second: {} },
      }),
    );
    expect(loaded.midWallBeamsByStoryAndWallId.ground.AB![0]!.startSlotIndex).toBe(3);
    // And the saved view was fixed too, rather than left carrying a combined slot.
    expect(loaded.stories[0]!.wallSlots.AB!.some((s) => s.secondaryType !== undefined)).toBe(false);
  });
});

describe("⚠ B36 stride 2 — a project issued before the merge loads with `P-0042` remapped to `0042`", () => {
  /* ⚠ **A VALUE remap, not a version migration**, and it was possible where
     B36 stride 1's was NOT — which is the lesson worth keeping. `P-` is a
     prefix that parses back; stride 1's ambiguous `C21` key could not be, so
     its numbers were left to be reissued instead. Left unremapped, a project
     issued before this change would stencil `P-0042` on a panel while every
     screen in the app said `0042`. */
  const loadWithLedger = (codesByKey: Record<string, string>, nextSeq = 3) => {
    const file = serializeProject(makeState({ tip4urTimePanelCodes: { codesByKey, nextSeq } }));
    const result = parseProjectFile(JSON.stringify(file));
    expect(result.ok).toBe(true);
    return result.ok ? result.state.tip4urTimePanelCodes : undefined;
  };

  it("strips the prefix, keeps the digits, and leaves nextSeq alone", () => {
    expect(loadWithLedger({ "Wall panel|N1": "P-0001", "Deck panel|F2": "P-0002" })).toEqual({
      codesByKey: { "Wall panel|N1": "0001", "Deck panel|F2": "0002" },
      nextSeq: 3,
    });
  });

  it("is idempotent — a file already in the new format is untouched", () => {
    expect(loadWithLedger({ "Wall panel|N1": "0001" })?.codesByKey).toEqual({ "Wall panel|N1": "0001" });
  });

  it("⚠ leaves anything that is NOT the one known prefix exactly alone", () => {
    /* A number that failed to remap would be a panel silently issued a SECOND
       number, so nothing is guessed at. */
    expect(loadWithLedger({ a: "X-7", b: "P0003", c: "" })?.codesByKey).toEqual({ a: "X-7", b: "P0003", c: "" });
  });

  it("a project that was never issued keeps no ledger rather than gaining an empty one", () => {
    const result = parseProjectFile(JSON.stringify(serializeProject(makeState())));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.tip4urTimePanelCodes).toBeUndefined();
    expect(result.state.panelNumbersIssuedAt).toBeUndefined();
  });

  it("round-trips the issue DATE, which is a separate optional field", () => {
    const at = "2026-11-18T12:00:00.000Z";
    const result = parseProjectFile(
      JSON.stringify(serializeProject(makeState({ panelNumbersIssuedAt: at }))),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.panelNumbersIssuedAt).toBe(at);
  });
});
