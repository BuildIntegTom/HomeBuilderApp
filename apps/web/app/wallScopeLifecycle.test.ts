import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FULL_PROJECT_SCOPE, pruneExcludedWallIds, setWallInScope } from "@building-integrity/geometry";

/**
 * ⚠⚠ **A WALL ID IS REUSED, so an exclusion must not outlive the wall it
 * names.** `nextHandPlacedInteriorWallId` hands out the next FREE `IW…` id —
 * delete `IW1`, add a wall, and it is `IW1` again. A stale flag would leave
 * that brand-new wall silently out of the price with its box unticked, which
 * is the worst shape a scope bug can take: the money moves and the control
 * says everything is in.
 *
 * `page.tsx` already carries this exact warning on `handleRemoveInteriorWall`
 * for run stops and mid-wall beams. These tests are the scope flag's half.
 */

const PAGE = readFileSync(fileURLToPath(new URL("./page.tsx", import.meta.url)), "utf8");

describe("the arithmetic, where it can be run", () => {
  it("⚠ pruning drops an id that no longer names a wall", () => {
    let scope = setWallInScope(FULL_PROJECT_SCOPE, "IW1", false);
    scope = setWallInScope(scope, "AB", false);
    /* IW1 has been deleted from the building; AB is still there. */
    expect(pruneExcludedWallIds(scope, ["AB", "BC", "CD", "DA"]).excludedWallIds).toEqual(["AB"]);
  });

  it("⚠ the reuse case itself: a pruned scope does NOT exclude the next IW1", () => {
    const stale = setWallInScope(FULL_PROJECT_SCOPE, "IW1", false);
    const pruned = pruneExcludedWallIds(stale, ["AB", "BC", "CD", "DA"]);
    /* Somebody now draws a new interior wall, which is handed IW1 again. */
    expect(pruned.excludedWallIds ?? []).not.toContain("IW1");
  });

  it("a live id survives pruning — this must not become a blanket reset", () => {
    const scope = setWallInScope(FULL_PROJECT_SCOPE, "IW1", false);
    expect(pruneExcludedWallIds(scope, ["AB", "IW1"]).excludedWallIds).toEqual(["IW1"]);
  });
});

/**
 * ⚠ The wiring is inside a 1.3MB client component no test can import, so it
 * is asserted against the SOURCE — the same technique `footprintChangeSeam`
 * uses, and for the same reason: a feature that is correct and unwired passes
 * every other gate. Measured 2026-12-11: `pruneExcludedWallIds` had full unit
 * coverage and ZERO live callers.
 */
describe("the wiring, which no unit test can reach", () => {
  it("⚠ removing an interior wall clears its scope flag", () => {
    const handler = PAGE.slice(
      PAGE.indexOf("const handleRemoveInteriorWall"),
      PAGE.indexOf("const handleEditWallLength"),
    );
    expect(handler.length).toBeGreaterThan(200);
    expect(handler).toContain("setExcludedWallIds");
  });

  it("⚠ loading a project prunes ids against that file's own footprint", () => {
    expect(PAGE).toContain("pruneExcludedWallIds(");
    /* Pruned against the FILE's walls, not the live ones — loading replaces
       the footprint, so reading the current building here would prune
       against the project being closed. */
    /* ⚠ No `s` flag: this project targets below es2018 and `tsc` rejects it
       (TS1501). `[^;]` already matches a newline, so the flag bought
       nothing — it was redundant as well as unavailable. */
    expect(PAGE).toMatch(/pruneExcludedWallIds\([^;]*s\.footprint/);
  });
});
