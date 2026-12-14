import { describe, expect, it } from "vitest";
import type { ProjectState } from "./projectFile";
import {
  DOCUMENT_KEYS,
  UNDO_CLASSIFICATION,
  canRedo,
  canUndo,
  emptyUndoHistory,
  pushUndoEntry,
  redoTo,
  sameDocument,
  undoTo,
} from "./undoHistory";

/** Only the keys these tests touch are real; the rest are irrelevant to the
 * history, which compares by reference and never reads a value. */
const stateWith = (over: Partial<ProjectState> = {}) =>
  ({ editorTab: "wall", viewMode: "plan", shapeTool: "edit", footprint: null, baseWallSlots: {}, ...over }) as ProjectState;

describe("what counts as the document", () => {
  it("classifies every ProjectState key — the build enforces it, this says why", () => {
    // `satisfies Record<keyof ProjectState, ...>` fails compilation when a key
    // is added without a verdict, the same guard redaction.ts uses. This test
    // records the count so a silent mass-reclassification is still visible.
    const all = Object.keys(UNDO_CLASSIFICATION);
    // 74 → 75 on 2026-10-16: `stoppedSlotsByStoryAndWallId`, tile-once Stage
    // 4d's record of the panels a run stop has set aside. Classified
    // `document` — undoing a stop has to put those panels back.
    // 75 → 76 on 2026-10-30: `gableEndsFullHeight`, the flag that runs gable
    // ends up to the top of the roof panels and pulls the roof back off
    // them. Classified `document` — it changes what is drawn.
    // 76 -> 78 on 2026-11-01: `checkedRoofInteriorIds`/`checkedRoofExteriorIds`,
    // the roof's own envelope assembly (Tommy: "roof exterior is Mento 3000
    // and interior is intello"), which until then shared the wall's. Both
    // `document` - they change what the building is made of.
    // 78 -> 79 on 2026-11-02: `wallBracePattern`, which pattern the B15 wall
    // brace overlay lays on every standard panel. Classified `document` — it
    // changes the members on every panel's fabrication sheet.
    // 79 -> 80 on 2026-11-03: `girtStyle` (B24), how every girt row in the
    // project is made up — two 2x4 bars with a plywood web, or the same bars
    // with a 2x6 laid flat. Classified `document`: it changes the members, the
    // cut list, the plywood order and the fabrication sheets.
    // 80 -> 82 on 2026-11-14: `tip4urTimeProjectId` and
    // `tip4urTimePanelCodes`, the permanent id and the panel codes the crew
    // app matches on. Both `transient`, and that one is NOT about tidiness:
    // they are stamped as a side effect of EXPORTING, and the whole promise
    // of a panel code is that it never changes. If undo could remove them, a
    // Ctrl+Z after an export would hand the next export a blank ledger, which
    // would mint fresh codes for the very same panels and detach a crew's
    // claims from the panels they built. A code records something that has
    // already left the building; it is not part of the drawing.
    // 82 -> 83 on 2026-11-14: `jackStudConfig`, how a rough opening's jack
    // studs are made up. ⚠ It was not persisted AT ALL until that day, which
    // was a defect rather than an omission — it sets the clear rough opening
    // on both sides, a Big Header's chord lengths and its web's end inset, so
    // a project saved with 2x4 jack studs reopened as plywood and quietly
    // became a different building. Classified `document`: it changes what is
    // drawn and what is cut.
    // 83 -> 84 on 2026-11-18: `panelNumbersIssuedAt`, when the panel numbers
    // were frozen (B36 stride 2). ⚠ `transient`, and the reason is the
    // stronger version of the ledger's above: undoing past the moment of issue
    // would clear the DATE while the numbers it describes stay frozen, so the
    // Review Log would call provisional a set of numbers a shop is already
    // building to. The two have to move together or not at all, and the ledger
    // cannot move, so neither does this.
    // 84 -> 85 on 2026-11-18: `roofCutToFootprint`, whether the roof is cut
    // to the building or laid across its bounding box (his 2026-11-15 ask,
    // with the overhang kept as his option). Classified `document`: it
    // changes the shape of every roof panel on a chamfered plan, the panel
    // count, and the coverage area that feeds the price.
    // 85 -> 86 on 2026-12-02: `ringRoofPitchIn12`, a ring roof's own pitch
    // (his *"pitch dial soon after"*). Classified `document` for the same
    // reason as the key above it and then some — it sets every ring roof
    // panel's LENGTH, the real sloped area that feeds the price, and how far
    // the inner ring stands above the outer one. Before it existed every
    // courtyard in the app was drawn at the catalog default.
    // 86 -> 87 on 2026-12-10: `openingsEnabled`, whether this project sells
    // window and door openings at all (his *"We are not selling any window or
    // door packages, just walls and beam boxes for this project"*).
    // Classified `document`, and this one needs its reason spelled out,
    // because it is the only scope switch that REWRITES THE SLOTS: turning it
    // off turns every window and door into a standard panel of the same
    // width, parking the original in `PanelSlot.suppressedOpening`. The slots
    // are `document` already, so marking this `transient` would have let one
    // Ctrl+Z put the checkbox back while every window stayed suppressed —
    // the one state of the three that is not a building anybody drew. The box
    // and the openings it parks have to travel together.
    // 87 -> 88 on 2026-12-11: `excludedWallIds`, the walls this project draws
    // but does not supply (his 2026-12-09 *"2x6 walls run the other way, and
    // they are out of our scope"*, for Coventry's two long glass faces).
    // Classified `document` like the three switches above it, and it is the
    // OPPOSITE of `openingsEnabled` in the one way that matters here: it
    // rewrites no slot at all. An excluded wall keeps every panel it had so it
    // can still be edited while out of scope, and the exclusion is applied
    // downstream at `allPanelInstances`. So this array IS the whole state and
    // nothing has to travel with it — but it still belongs in undo, because
    // unchecking a wall moves the panel count, the weight and the price.
    expect(all.length).toBe(88);
    // ...79 -> 80 document keys. (The two Tip4urTime keys above are not.)
    expect(DOCUMENT_KEYS.length).toBe(80);
  });

  it("where the user is standing is NOT the document", () => {
    for (const key of ["editorTab", "viewMode", "shapeTool", "role", "unitSystem"] as const) {
      expect(UNDO_CLASSIFICATION[key]).toBe("transient");
    }
  });

  it("switching tab, view, tool, role or units is not an edit", () => {
    // ⚠ Spread ONE base rather than calling the factory twice: a fresh
    // `baseWallSlots: {}` per call is a different object, so two "identical"
    // states would differ on a document key and this would pass for the
    // wrong reason — which is exactly how the first version of it failed.
    const base = stateWith();
    expect(sameDocument(base, { ...base, editorTab: "roof" })).toBe(true);
    expect(sameDocument(base, { ...base, viewMode: "3d" })).toBe(true);
    expect(sameDocument(base, { ...base, shapeTool: "rectangle" })).toBe(true);
    expect(sameDocument(base, { ...base, role: "public" } as ProjectState)).toBe(true);
    expect(sameDocument(base, { ...base, unitSystem: "metric" })).toBe(true);
    // ...but a document key in the same spread IS an edit.
    expect(sameDocument(base, { ...base, projectName: "renamed" })).toBe(false);
  });

  it("a changed wall IS an edit", () => {
    const base = stateWith({ baseWallSlots: {} });
    expect(sameDocument(base, stateWith({ baseWallSlots: {} }))).toBe(false); // different object
    const shared = {};
    expect(sameDocument(stateWith({ baseWallSlots: shared }), stateWith({ baseWallSlots: shared }))).toBe(true);
  });
});

describe("the history", () => {
  it("cannot undo with only the initial entry, because there is nowhere to go", () => {
    const h = pushUndoEntry(emptyUndoHistory, stateWith());
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(false);
    expect(undoTo(h)).toBeNull();
    expect(redoTo(h)).toBeNull();
  });

  it("walks back and forward over the same states", () => {
    const a = stateWith({ projectName: "a" });
    const b = stateWith({ projectName: "b" });
    const c = stateWith({ projectName: "c" });
    const h = pushUndoEntry(pushUndoEntry(pushUndoEntry(emptyUndoHistory, a), b), c);

    const back1 = undoTo(h)!;
    expect(back1.state).toBe(b);
    const back2 = undoTo(back1.history)!;
    expect(back2.state).toBe(a);
    expect(canUndo(back2.history)).toBe(false);

    const fwd1 = redoTo(back2.history)!;
    expect(fwd1.state).toBe(b);
    expect(redoTo(fwd1.history)!.state).toBe(c);
  });

  it("⚠ a new edit after an undo discards the branch that was abandoned", () => {
    const a = stateWith({ projectName: "a" });
    const b = stateWith({ projectName: "b" });
    const d = stateWith({ projectName: "d" });
    const h = pushUndoEntry(pushUndoEntry(emptyUndoHistory, a), b);
    const back = undoTo(h)!; // on `a`, with `b` ahead
    const afterNewEdit = pushUndoEntry(back.history, d);
    expect(canRedo(afterNewEdit)).toBe(false);
    expect(afterNewEdit.entries).toEqual([a, d]);
  });

  it("caps depth by dropping the OLDEST, and the present stays the present", () => {
    let h = emptyUndoHistory;
    const made: ProjectState[] = [];
    for (let i = 0; i < 10; i++) {
      const s = stateWith({ projectName: `p${i}` });
      made.push(s);
      h = pushUndoEntry(h, s, 4);
    }
    expect(h.entries.length).toBe(4);
    expect(h.entries).toEqual(made.slice(-4));
    // The newest is still what is on screen — an overflow must not leave the
    // index pointing at someone else's entry.
    expect(h.entries[h.index]).toBe(made[9]);
    expect(canRedo(h)).toBe(false);
  });

  it("⚠ undoing after an overflow still lands on the right state", () => {
    let h = emptyUndoHistory;
    const made: ProjectState[] = [];
    for (let i = 0; i < 6; i++) {
      const s = stateWith({ projectName: `p${i}` });
      made.push(s);
      h = pushUndoEntry(h, s, 3);
    }
    // entries are p3 p4 p5, index 2
    expect(undoTo(h)!.state).toBe(made[4]);
    expect(undoTo(undoTo(h)!.history)!.state).toBe(made[3]);
    expect(canUndo(undoTo(undoTo(h)!.history)!.history)).toBe(false);
  });

  it("entries share structure rather than copying the building", () => {
    // The whole reason a full-state entry is affordable: two entries that
    // differ by one wall hold the SAME array for every other wall.
    const wallA: never[] = [];
    const wallB: never[] = [];
    const first = stateWith({ baseWallSlots: { AB: wallA, BC: wallB } });
    const second = stateWith({ baseWallSlots: { AB: [], BC: wallB } });
    const h = pushUndoEntry(pushUndoEntry(emptyUndoHistory, first), second);
    expect(h.entries[0]!.baseWallSlots.BC).toBe(h.entries[1]!.baseWallSlots.BC);
  });
});
