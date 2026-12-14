import { describe, expect, it } from "vitest";
import { computeInstallSequence } from "@building-integrity/panel-catalog";
import {
  INSTALL_PHASE_BY_FAMILY,
  UNKNOWN_FAMILY_PHASE,
  buildInstallSequenceItems,
  installSlotIndex,
  type InstallSequenceItemsInput,
} from "./installSequenceItems";

/* ──────────────────────────────────────────────────────────────────────────
   B35 — THE FOUR ORDERING FAULTS, PINNED

   ⚠ Every one of these was found by reading 86 chips off a shop packet in the
   BROWSER, while this logic lived inside a `useMemo` where no test could see
   it. Three are the same shape, and it is the shape that matters:

     A fabrication group gathers physically IDENTICAL panels, so an export's
     own order is SHAPE order, not building order.

   Which is why a family that HAS positional data must use it, and a family
   that has none must say so rather than defaulting to zero.
   ────────────────────────────────────────────────────────────────────────── */

/**
 * ⚠ **`wallPositionByName` IS KEYED BY NAME *AND STOREY* SINCE 2026-12-12** —
 * `instanceLookupKey`'s format. A test that keys it by bare name silently
 * places nothing, and "nothing placed" is the fault three of the four B35
 * faults below ARE, so it would pass while measuring the wrong thing.
 */
const g = (name: string) => `0|${name}`;
/** The same, one floor up. */
const up = (name: string) => `1|${name}`;

const EMPTY: InstallSequenceItemsInput = {
  assemblies: [],
  wallPositionByName: new Map(),
  roofDeckKeys: new Set(),
  roofBearingPositionByName: new Map(),
  runPositionByFamilyAndName: new Map(),
};

/** The names in numbering order. */
function order(input: Partial<InstallSequenceItemsInput>): string[] {
  const items = buildInstallSequenceItems({ ...EMPTY, ...input });
  const sequence = computeInstallSequence(items);
  return [...sequence.entries()].sort((a, b) => a[1] - b[1]).map(([key]) => key.split("|")[1]!);
}

describe("⚠ fault 1 — a roof panel and a floor panel share ONE export family", () => {
  /* Measured: R1-R8 came out 0011-0018, in among the floor deck and ahead of
     every wall panel, against his own packet order (floor, walls, truss
     plate, ROOF LAST). Both are `"Deck panel"`. */
  const assemblies = [
    { panelType: "Deck panel", instanceNames: ["F1", "R1", "F2", "R2"] },
    { panelType: "Wall panel", instanceNames: ["N1"] },
  ];
  const wallPositionByName = new Map([
    [g("N1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
  ]);

  it("without the roof set, every deck panel numbers before the walls — the fault", () => {
    expect(order({ assemblies, wallPositionByName })).toEqual(["F1", "R1", "F2", "R2", "N1"]);
  });

  it("⚠ told apart by the pipeline's own `kind`, the roof goes LAST", () => {
    expect(
      order({ assemblies, wallPositionByName, roofDeckKeys: new Set(["Deck panel|R1", "Deck panel|R2"]) }),
    ).toEqual(["F1", "F2", "N1", "R1", "R2"]);
  });

  it("⚠ never by the `R` on the front of the name", () => {
    /* `PanelInstance.name` is a display string. Parsing it is what broke
       `combinedPanelLabel` the moment a hyphen changed — so a floor panel
       that happens to be called `R1` is still a floor panel here. */
    expect(
      order({
        assemblies: [{ panelType: "Deck panel", instanceNames: ["R1", "F1"] }],
        roofDeckKeys: new Set(),
      }),
    ).toEqual(["R1", "F1"]);
  });
});

describe("⚠ fault 2 — a gable tile's slot index is NEGATIVE and counts down", () => {
  it("unfolds `-(tileIndex + 1)` back to the tile index", () => {
    /* Measured: the gable row numbered backwards, NE8 first and NE5 last,
       against a name series assigned in true along-wall order. */
    expect([-1, -2, -3, -4].map(installSlotIndex)).toEqual([0, 1, 2, 3]);
  });

  it("leaves an ordinary wall slot alone", () => {
    expect([0, 1, 7].map(installSlotIndex)).toEqual([0, 1, 7]);
  });

  it("so a gable row numbers along the wall, not against it", () => {
    const names = ["NE5", "NE6", "NE7", "NE8"];
    expect(
      order({
        assemblies: [{ panelType: "Wall panel", instanceNames: [...names].reverse() }],
        wallPositionByName: new Map(
          names.map((name, tileIndex) => [
            g(name),
            {
              storyRank: 1,
              ringIndex: 0,
              wallIndex: 1,
              slotIndex: installSlotIndex(-(tileIndex + 1)),
              bandIndex: 0,
            },
          ]),
        ),
      }),
    ).toEqual(names);
  });
});

describe("⚠ fault 3 — a family with a real position must use it", () => {
  /* Measured: the truss plates came out N, E, S, W and only then NE, SE, SW,
     NW — the four square facets ahead of the four diagonals, because those
     shapes group together on a fabrication sheet. */
  const assemblies = [{ panelType: "Roof bearing", instanceNames: ["plate-N", "plate-E", "plate-NE"] }];

  it("without the wall lookup it keeps the fabrication groups' order — the fault", () => {
    expect(order({ assemblies })).toEqual(["plate-N", "plate-E", "plate-NE"]);
  });

  it("⚠ given each plate's own wall, it runs clockwise", () => {
    expect(
      order({
        assemblies,
        roofBearingPositionByName: new Map([
          ["plate-N", { ringIndex: 0, wallIndex: 0 }],
          ["plate-NE", { ringIndex: 0, wallIndex: 1 }],
          ["plate-E", { ringIndex: 0, wallIndex: 2 }],
        ]),
      }),
    ).toEqual(["plate-N", "plate-NE", "plate-E"]);
  });
});

describe("⚠ fault 4 — the deck and tilted-gable rows scrambled the same way", () => {
  it("both run along their own run, by `atIn`", () => {
    expect(
      order({
        assemblies: [{ panelType: "Tilted gable", instanceNames: ["T1", "T4", "T2", "T3"] }],
        runPositionByFamilyAndName: new Map([
          ["Tilted gable|T1", { wallIndex: 1, slotIndex: 0 }],
          ["Tilted gable|T2", { wallIndex: 1, slotIndex: 48 }],
          ["Tilted gable|T3", { wallIndex: 1, slotIndex: 96 }],
          ["Tilted gable|T4", { wallIndex: 1, slotIndex: 144 }],
        ]),
      }),
    ).toEqual(["T1", "T2", "T3", "T4"]);
  });

  it("⚠ `slotIndex` takes INCHES here, and fractions sort correctly", () => {
    /* Every field is only ever compared, so any number that increases along
       the run is a valid answer — and the distance along the run is the
       truest one that pipeline has. */
    expect(
      order({
        assemblies: [{ panelType: "Deck panel", instanceNames: ["b", "a"] }],
        runPositionByFamilyAndName: new Map([
          ["Deck panel|a", { wallIndex: 0, slotIndex: 0.125 }],
          ["Deck panel|b", { wallIndex: 0, slotIndex: 19.375 }],
        ]),
      }),
    ).toEqual(["a", "b"]);
  });
});

describe("the phase table is his packet order", () => {
  it("floor sheets first, walls, truss plate, roof last", () => {
    expect(INSTALL_PHASE_BY_FAMILY["Deck panel"]!.phase).toBe("floor");
    expect(INSTALL_PHASE_BY_FAMILY["Wall panel"]!.phase).toBe("wall");
    expect(INSTALL_PHASE_BY_FAMILY["Roof bearing"]!.phase).toBe("roof-bearing");
    expect(INSTALL_PHASE_BY_FAMILY["Ridge beam"]!.phase).toBe("roof");
  });

  it("⚠ the families with no position of their own follow the panels in their phase", () => {
    /* Left at the default they would score 0 on every positional field and
       take 0001 on the whole building. */
    for (const family of ["Spanning header", "Mid-wall beam", "Tilted gable", "Ridge post"]) {
      expect(INSTALL_PHASE_BY_FAMILY[family]!.groupRank, family).toBeGreaterThan(0);
    }
    expect(
      order({
        assemblies: [
          { panelType: "Mid-wall beam", instanceNames: ["beam"] },
          { panelType: "Wall panel", instanceNames: ["N1"] },
        ],
        wallPositionByName: new Map([
          [g("N1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
        ]),
      }),
    ).toEqual(["N1", "beam"]);
  });

  it("⚠ an unknown family is numbered anyway, at the back of the wall phase", () => {
    /* A new pipeline arriving UNNUMBERED would be invisible to a crew. */
    expect(UNKNOWN_FAMILY_PHASE.phase).toBe("wall");
    expect(
      order({
        assemblies: [
          { panelType: "Something new", instanceNames: ["X1"] },
          { panelType: "Wall panel", instanceNames: ["N1"] },
        ],
        wallPositionByName: new Map([
          [g("N1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
        ]),
      }),
    ).toEqual(["N1", "X1"]);
  });
});

describe("⚠⚠ 2026-12-12 — every storey, in his order: first story to second story and beyond", () => {
  /* > *"count up clockwise starting at point of least accessability walls,
     >  interior to exterior, first story to second story and beyond, then
     >  after walls comes floor and then roof panels. Well I guess maybe would
     >  make more sense for floor to be first if the project contains them."*
     > — Tommy, 2026-12-12

     ⚠ **The storey clause measured NOTHING until this date.** `page.tsx`
     handed every wall panel `0`, because only the ground storey reached the
     export seam at all — 61 panels and $60,607 of a 36 x 36 Duplex with no
     drawing, no number and no row in the crew export. */

  it("a panel called N3 on each floor gets TWO steps, ground first", () => {
    /* ⚠ The failure without the storey in the key is not a wrong ORDER, it is
       a missing PANEL: the two collide, the map keeps the first, and the
       upper one is numbered nowhere. */
    expect(
      order({
        assemblies: [
          {
            panelType: "Wall panel",
            /* Deliberately upstairs-first, which is a real possibility — the
               export seam's order is SHAPE order. */
            instanceNames: ["N3", "N3"],
            instanceStoryIndices: [1, 0],
          },
        ],
        wallPositionByName: new Map([
          [up("N3"), { storyRank: 1, ringIndex: 1, wallIndex: 0, slotIndex: 2, bandIndex: 0 }],
          [g("N3"), { storyRank: 0, ringIndex: 1, wallIndex: 0, slotIndex: 2, bandIndex: 0 }],
        ]),
      }),
      /* `order` strips the family off the key, so the ground panel reads `N3`
         and the upper one carries `panelKey`'s own storey segment. Two
         entries is the assertion; which way round they are is the order. */
    ).toEqual(["N3", "N3@S2"]);
  });

  it("⚠ a whole upper storey numbers after the ground storey, not interleaved with it", () => {
    /* The B35 failure one axis up: with a name-only position map the upper
       storey's panels take the GROUND panel's position, and a crew is sent
       back and forth between floors. Here the upper panel sits on the FIRST
       wall and the ground panel on the ninth, so the storey has to beat the
       wall index or this passes by accident. */
    expect(
      order({
        assemblies: [
          {
            panelType: "Wall panel",
            instanceNames: ["upstairs", "ground9"],
            instanceStoryIndices: [1, 0],
          },
        ],
        wallPositionByName: new Map([
          [up("upstairs"), { storyRank: 1, ringIndex: 1, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
          [g("ground9"), { storyRank: 0, ringIndex: 1, wallIndex: 9, slotIndex: 0, bandIndex: 0 }],
        ]),
      }),
    ).toEqual(["ground9", "upstairs@S2"]);
  });

  it("⚠ an absent `instanceStoryIndices` reads as the ground floor", () => {
    /* Every pipeline but the walls omits it — a deck, a beam, a truss plate
       and a roof panel each belong to one level by construction — and so did
       the walls until a building had a second storey. The key must come out
       byte-identical to the pre-2026-12-12 one, or every project file's
       stored panel-number ledger reissues. */
    expect(
      order({
        assemblies: [{ panelType: "Wall panel", instanceNames: ["N1"] }],
        wallPositionByName: new Map([
          [g("N1"), { storyRank: 0, ringIndex: 1, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
        ]),
      }),
    ).toEqual(["N1"]);
  });

  it("⚠ the interior dividing walls number FIRST — his 'interior to exterior'", () => {
    /* `installRingWallOrder` is what produces these indices (0 = the dividing
       walls, the outline's ring last); this asserts the join carries them
       through rather than flattening them. It is the reverse of what shipped
       between 2026-11-16 and 2026-12-12. */
    expect(
      order({
        assemblies: [{ panelType: "Wall panel", instanceNames: ["N1", "C1"] }],
        wallPositionByName: new Map([
          [g("N1"), { storyRank: 0, ringIndex: 1, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
          [g("C1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
        ]),
      }),
    ).toEqual(["C1", "N1"]);
  });
});

describe("the whole building, in one pass", () => {
  it("⚠ reproduces the 16ft Octagon's shape: deck, walls, gable row, plates, roof", () => {
    const wallPositionByName = new Map([
      [g("N1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
      [g("NE1"), { storyRank: 0, ringIndex: 0, wallIndex: 1, slotIndex: 0, bandIndex: 0 }],
      [g("NE5"), { storyRank: 1, ringIndex: 0, wallIndex: 1, slotIndex: installSlotIndex(-1), bandIndex: 0 }],
    ]);
    expect(
      order({
        /* Deliberately in the export seam's own order, which is not install
           order — that is the whole point. */
        assemblies: [
          { panelType: "Wall panel", instanceNames: ["NE5", "N1", "NE1"] },
          { panelType: "Roof bearing", instanceNames: ["plate-N"] },
          { panelType: "Deck panel", instanceNames: ["R1", "F1"] },
        ],
        wallPositionByName,
        roofDeckKeys: new Set(["Deck panel|R1"]),
        roofBearingPositionByName: new Map([["plate-N", { ringIndex: 0, wallIndex: 0 }]]),
        runPositionByFamilyAndName: new Map([
          ["Deck panel|F1", { wallIndex: 0, slotIndex: 0 }],
          ["Deck panel|R1", { wallIndex: 1, slotIndex: 0 }],
        ]),
      }),
    ).toEqual(["F1", "N1", "NE1", "NE5", "plate-N", "R1"]);
  });
});

describe("⚠ a deck SAFETY GAP is laid with its deck — the fault the number blocks exposed", () => {
  /* Measured on the Tiny House, 2026-12-14: the floor strip `F13` came out at
     install step 66, in among the wall panels, and once the four number blocks
     landed it wore `252` — a WALL number on a part laid with the floor.
     `"Deck safety gap"` was absent from `INSTALL_PHASE_BY_FAMILY`, so it fell
     to `UNKNOWN_FAMILY_PHASE`: the wall phase at `groupRank: 9`. */
  const assemblies = [
    { panelType: "Deck panel", instanceNames: ["F1", "F2"] },
    { panelType: "Deck safety gap", instanceNames: ["F13"] },
    { panelType: "Wall panel", instanceNames: ["N1"] },
  ];
  const wallPositionByName = new Map([
    [g("N1"), { storyRank: 0, ringIndex: 0, wallIndex: 0, slotIndex: 0, bandIndex: 0 }],
  ]);

  it("numbers with the floor deck, ahead of every wall panel", () => {
    expect(order({ assemblies, wallPositionByName })).toEqual(["F1", "F2", "F13", "N1"]);
  });

  it("is in the FLOOR phase, which is the block its number comes from", () => {
    const items = buildInstallSequenceItems({ ...EMPTY, assemblies, wallPositionByName });
    const gap = items.find((i) => i.family === "Deck safety gap")!;
    expect(gap.phase).toBe("floor");
    /* ⚠ After the deck panels (rank 0), not among them. */
    expect(gap.groupRank).toBe(1);
  });

  it("⚠ a ROOF strip follows its own deck to the roof phase", () => {
    const items = buildInstallSequenceItems({
      ...EMPTY,
      assemblies,
      wallPositionByName,
      roofDeckKeys: new Set(["Deck safety gap|F13"]),
    });
    expect(items.find((i) => i.family === "Deck safety gap")!.phase).toBe("roof");
    expect(order({ assemblies, wallPositionByName, roofDeckKeys: new Set(["Deck safety gap|F13"]) })).toEqual([
      "F1",
      "F2",
      "N1",
      "F13",
    ]);
  });

  it("⚠⚠ a roof DECK PANEL cannot promote a floor STRIP that shares its name", () => {
    /* The whole reason `roofDeckKeys` is family-qualified. With bare names,
       `R1` in the set would have promoted both of these. */
    const shared = [
      { panelType: "Deck panel", instanceNames: ["R1"] },
      { panelType: "Deck safety gap", instanceNames: ["R1"] },
    ];
    const items = buildInstallSequenceItems({
      ...EMPTY,
      assemblies: shared,
      roofDeckKeys: new Set(["Deck panel|R1"]),
    });
    expect(items.find((i) => i.family === "Deck panel")!.phase).toBe("roof");
    expect(items.find((i) => i.family === "Deck safety gap")!.phase).toBe("floor");
  });
});
