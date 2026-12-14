import { describe, expect, it } from "vitest";
import {
  FULL_PROJECT_SCOPE,
  excludedWallIdSet,
  isPartialScope,
  isWallInScope,
  pruneExcludedWallIds,
  resolveProjectScope,
  setWallInScope,
} from "./projectScope";

describe("a wall that is drawn but not supplied", () => {
  it("⚠ absent means every wall is in scope — no saved project changes meaning", () => {
    expect(isWallInScope(undefined, "N")).toBe(true);
    expect(isWallInScope(FULL_PROJECT_SCOPE, "N")).toBe(true);
    expect(excludedWallIdSet(undefined).size).toBe(0);
    expect(resolveProjectScope(undefined).excludedWallIds).toBeUndefined();
  });

  it("excludes and restores one wall without touching the others", () => {
    const out = setWallInScope(FULL_PROJECT_SCOPE, "N", false);
    expect(isWallInScope(out, "N")).toBe(false);
    expect(isWallInScope(out, "S")).toBe(true);
    const back = setWallInScope(out, "N", true);
    expect(isWallInScope(back, "N")).toBe(true);
  });

  it("⚠ never writes an empty array where absent would do — a restored project saves byte-identical to one that never touched the control", () => {
    const excluded = setWallInScope(FULL_PROJECT_SCOPE, "N", false);
    const restored = setWallInScope(excluded, "N", true);
    expect(restored.excludedWallIds).toBeUndefined();
    expect(JSON.stringify(restored)).toBe(JSON.stringify(FULL_PROJECT_SCOPE));
  });

  it("is idempotent in both directions", () => {
    const once = setWallInScope(FULL_PROJECT_SCOPE, "N", false);
    const twice = setWallInScope(once, "N", false);
    expect(JSON.stringify(twice)).toBe(JSON.stringify(once));
    const back = setWallInScope(once, "N", true);
    expect(JSON.stringify(setWallInScope(back, "N", true))).toBe(JSON.stringify(back));
  });

  it("an excluded wall makes the scope partial, so a quote has to say so out loud", () => {
    expect(isPartialScope(FULL_PROJECT_SCOPE)).toBe(false);
    expect(isPartialScope(setWallInScope(FULL_PROJECT_SCOPE, "N", false))).toBe(true);
  });

  it("⚠ drops ids that no longer name a wall — a resize can delete an interior wall, and a stale id would silently exclude whatever reused that id", () => {
    let scope = setWallInScope(FULL_PROJECT_SCOPE, "N", false);
    scope = setWallInScope(scope, "C1", false);
    const pruned = pruneExcludedWallIds(scope, ["N", "E", "S", "W"]);
    expect(isWallInScope(pruned, "N")).toBe(false);
    expect(pruned.excludedWallIds).toEqual(["N"]);
  });

  it("pruning every id leaves the field absent rather than empty", () => {
    const scope = setWallInScope(FULL_PROJECT_SCOPE, "C1", false);
    expect(pruneExcludedWallIds(scope, ["N", "E", "S", "W"]).excludedWallIds).toBeUndefined();
  });

  it("pruning nothing returns the very same object, so no memo downstream is invalidated", () => {
    const scope = setWallInScope(FULL_PROJECT_SCOPE, "N", false);
    expect(pruneExcludedWallIds(scope, ["N", "E", "S", "W"])).toBe(scope);
  });

  it("⚠ COVENTRY: the two long glass faces out, the straw cross-walls and short ends in", () => {
    /* His 2026-12-09 answer: "2x6 walls run the other way, and they are out
       of our scope." N and S are the 68ft glass faces; E and W are the short
       ends and C1/C2 are the straw cross-walls, all of which ARE ours. */
    let scope: typeof FULL_PROJECT_SCOPE = FULL_PROJECT_SCOPE;
    scope = setWallInScope(scope, "N", false);
    scope = setWallInScope(scope, "S", false);
    for (const ours of ["E", "W", "C1", "C2"]) expect(isWallInScope(scope, ours)).toBe(true);
    for (const theirs of ["N", "S"]) expect(isWallInScope(scope, theirs)).toBe(false);
    expect(isPartialScope(scope)).toBe(true);
  });
});
