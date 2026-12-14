import { describe, expect, it } from "vitest";
import {
  DECK_AND_SLOT_ROLE_LETTERS,
  PANEL_ROLE_LETTERS,
  PANEL_ROLE_LETTER_LEGEND,
  PANEL_TREATMENT_LETTER_LEGEND,
  panelGroupTypeCode,
  panelTreatmentLetters,
  panelTypeCode,
} from "./panelTypeLetter";
import type { NamedPanelType, PanelInstance } from "./panelInstances";

/**
 * ⚠⚠ **2026-12-13 — ROLE plus TREATMENT, not one flat list of types.**
 *
 * > *"braced is almost a subtype... Also, the way I want to build headers is
 * > basically braced."* — Tommy, 2026-12-13
 */

const inst = (over: Partial<PanelInstance> = {}): PanelInstance => ({
  name: "N3",
  direction: "N",
  indexInSeries: 3,
  wallId: "w1",
  panelType: "standard",
  widthIn: 48,
  slotIndexInWall: 2,
  ...over,
});

describe("PANEL_ROLE_LETTERS", () => {
  it("gives every named panel type exactly one role letter", () => {
    for (const [type, letter] of Object.entries(PANEL_ROLE_LETTERS)) {
      expect(letter, type).toMatch(/^[A-Z]$/);
    }
  });

  it("⚠ makes braced a STANDARD panel's role, which is the whole split", () => {
    /* If `braced` kept its own role letter, a bracing pattern spanning five
       panels would print as five unrelated types and an engineer would have to
       reassemble the pattern from the letters. */
    expect(PANEL_ROLE_LETTERS.braced).toBe(PANEL_ROLE_LETTERS.standard);
  });

  it("collapses the two headers and the two corners, deliberately", () => {
    expect(PANEL_ROLE_LETTERS["big-header"]).toBe(PANEL_ROLE_LETTERS.header);
    expect(PANEL_ROLE_LETTERS["safety-oct-corner"]).toBe(PANEL_ROLE_LETTERS.corner);
  });

  it("reads Load for the column panel, and keeps C for the corner", () => {
    expect(PANEL_ROLE_LETTERS.column).toBe("L");
    expect(PANEL_ROLE_LETTERS.corner).toBe("C");
  });

  it("⚠ keeps the safety gap off X, so X stays free for a treatment", () => {
    /* He reached for `0043 XY` wanting a compound treatment code. A safety gap
       on X would have taken the letter before the grammar could use it. */
    expect(PANEL_ROLE_LETTERS["safety-gap"]).toBe("Z");
    expect(Object.values(PANEL_ROLE_LETTERS)).not.toContain("X");
  });

  it("⚠ shares no letter with a treatment, or a code could not be read", () => {
    /* `PB` only means "standard, braced" because no role letter is `B`. */
    const roles = new Set<string>([
      ...Object.values(PANEL_ROLE_LETTERS),
      ...Object.values(DECK_AND_SLOT_ROLE_LETTERS),
    ]);
    for (const [letter] of PANEL_TREATMENT_LETTER_LEGEND) {
      expect(roles.has(letter), letter).toBe(false);
    }
  });

  it("legends every letter it can print, and prints every letter it legends", () => {
    const legended = new Set(PANEL_ROLE_LETTER_LEGEND.map(([letter]) => letter));
    const produced = new Set<string>([
      ...Object.values(PANEL_ROLE_LETTERS),
      ...Object.values(DECK_AND_SLOT_ROLE_LETTERS),
    ]);
    expect([...produced].filter((l) => !legended.has(l))).toEqual([]);
    expect([...legended].filter((l) => !produced.has(l))).toEqual([]);
  });
});

describe("panelTreatmentLetters", () => {
  it("⚠ gives a NAILER pair N, never B — it adds no diagonal at all", () => {
    /* The trap the shear total already fell into: `bracePairPattern !== undefined`
       is true for a Nailer, which braces nothing. Tommy: "It is indeed the same
       as a standard panel with nailer added". */
    expect(panelTreatmentLetters(inst({ bracePairPattern: "nailer" }))).toBe("N");
    expect(panelTypeCode(inst({ bracePairPattern: "nailer" }))).toBe("PN");
  });

  it("gives B to every form of real bracing this app builds", () => {
    expect(panelTypeCode(inst({ panelType: "braced" }))).toBe("PB");
    expect(panelTypeCode(inst({ bracePairPattern: "superbrace" }))).toBe("PB");
    expect(panelTypeCode(inst({ bracePairPattern: "braced" }))).toBe("PB");
    expect(panelTypeCode(inst({ braceFigure: "little-carrot" }))).toBe("PB");
  });

  it("⚠ describes the panel that gets BUILT, not the one that was asked for", () => {
    /* A braced band too short to anchor a brace degrades to `standard` and
       carries no pattern fields. It is a plain panel and prints one. */
    expect(panelTypeCode(inst({ panelType: "standard" }))).toBe("P");
  });

  it("needs no B on a header, which is braced by construction", () => {
    expect(panelTypeCode(inst({ panelType: "header" }))).toBe("H");
  });
});

describe("panelGroupTypeCode", () => {
  it("⚠ dedupes a sill run instead of printing one S per sill", () => {
    /* A window tile is a header plus however many sills share the run. The
       reader needs to know a sill is in there, not how many times to say so. */
    const header = inst({ panelType: "header" });
    const sill = inst({ panelType: "sill" });
    expect(panelGroupTypeCode([header, sill, sill, sill])).toBe("H+S");
  });

  it("keeps the numbers' own order", () => {
    const header = inst({ panelType: "header" });
    const sill = inst({ panelType: "sill" });
    expect(panelGroupTypeCode([sill, header])).toBe("S+H");
  });

  it("is empty-safe", () => {
    expect(panelGroupTypeCode([])).toBe("");
  });

  it("collapses a run of identical panels to one letter", () => {
    const a = inst();
    expect(panelGroupTypeCode([a, a, a])).toBe("P");
  });

  it("⚠ tells a braced panel from its plain neighbour in a mixed group", () => {
    /* Two standard panels where one carries the pattern is the commonest
       real group, and `P` alone would hide the difference. */
    const plain = inst();
    const braced = inst({ panelType: "braced" });
    expect(panelGroupTypeCode([plain, braced])).toBe("P+PB");
  });
});

describe("the whole table, walked", () => {
  it("produces a readable code for every named panel type", () => {
    const types = Object.keys(PANEL_ROLE_LETTERS) as NamedPanelType[];
    for (const panelType of types) {
      expect(panelTypeCode(inst({ panelType })), panelType).toMatch(/^[A-Z]{1,3}$/);
    }
  });
});
