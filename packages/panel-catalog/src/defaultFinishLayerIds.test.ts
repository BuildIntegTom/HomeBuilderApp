import { describe, expect, it } from "vitest";
import { defaultFinishLayerIds, wallAssemblyLayers } from "./data";

/**
 * ⚠ **This file exists because the four ids used to be string literals in
 * `page.tsx` with nothing connecting them to the catalog.**
 *
 * The failure it guards is quiet rather than loud: rename or retire a layer
 * in `wallAssemblyLayers` and the Finishes switch goes on ticking an id that
 * no longer resolves. `mostRestrictiveLayer` finds nothing, the checkbox
 * renders unchecked, and the building is bare while the switch reads "on".
 * No type error, no test failure, no crash — just a project quoted without
 * the finishes somebody asked for.
 */
describe("defaultFinishLayerIds — the Finishes switch's four ids", () => {
  const byId = new Map(wallAssemblyLayers.map((l) => [l.id, l]));

  it("every id resolves to a real catalog layer", () => {
    for (const [surface, id] of Object.entries(defaultFinishLayerIds)) {
      expect(byId.has(id), `${surface} points at "${id}", which is not in wallAssemblyLayers`).toBe(true);
    }
  });

  /* ⚠ Side matters as much as existence. The interior and exterior checkbox
     lists are FILTERED by `side`, so an interior default that is an exterior
     layer never appears in the list it is meant to tick — the same silent
     no-op as a missing id. ("both" is allowed on either side: that is what
     the accessory products use.) */
  it("each id is offered on the side it is the default for", () => {
    const interiorOk = (id: string) => ["interior", "both"].includes(byId.get(id)!.side);
    const exteriorOk = (id: string) => ["exterior", "both"].includes(byId.get(id)!.side);

    expect(interiorOk(defaultFinishLayerIds.wallInterior)).toBe(true);
    expect(exteriorOk(defaultFinishLayerIds.wallExterior)).toBe(true);
    expect(interiorOk(defaultFinishLayerIds.roofInterior)).toBe(true);
    expect(exteriorOk(defaultFinishLayerIds.roofExterior)).toBe(true);
  });

  /* His 2026-11-28 sentence, pinned verbatim-ish rather than left to drift:
     "clay plaster on the inside walls, intello on the inside ceiling, Mento
     on the exterior roof and Mento on the exterior walls with a rain
     screen." If any of these four changes, it should be because he said so. */
  it("is the assembly he specified on 2026-11-28", () => {
    expect(defaultFinishLayerIds).toEqual({
      wallInterior: "clay-plaster",
      wallExterior: "mento",
      roofInterior: "intello-plus",
      roofExterior: "mento",
    });
  });

  /* ⚠ **Lime plaster must stay available** — "I'm most certainly want lime
     plaster to be an option for the exterior walls." It stopped being the
     DEFAULT on 2026-11-28; this asserts it did not stop being an OPTION,
     which is a different thing and the one he was explicit about. */
  it("still offers lime plaster on the exterior, just not as the default", () => {
    const lime = byId.get("lime-plaster");
    expect(lime, "lime-plaster was removed from the catalog").toBeDefined();
    expect(["exterior", "both"]).toContain(lime!.side);
    expect(defaultFinishLayerIds.wallExterior).not.toBe("lime-plaster");
  });
});
