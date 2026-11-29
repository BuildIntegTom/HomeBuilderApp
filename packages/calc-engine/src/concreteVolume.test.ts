import { describe, expect, it } from "vitest";
import { computeConcretePierVolume, computeSlabFoundationConcreteVolume } from "./concreteVolume";
import { concreteEmbodiedCarbonKgPerFt3, slabFoundationDimensions } from "@building-integrity/panel-catalog";

describe("computeConcretePierVolume", () => {
  it("computes a single pier's volume as pi x r^2 x depth, in ft3", () => {
    // 12in diameter -> 0.5ft radius; depth 4ft -> pi * 0.25 * 4 = pi ft3
    const result = computeConcretePierVolume(1, 12, 4);
    expect(result.volumeFt3PerPier).toBeCloseTo(Math.PI, 6);
    expect(result.totalVolumeFt3).toBeCloseTo(Math.PI, 6);
  });

  it("scales linearly with pier count", () => {
    const one = computeConcretePierVolume(1, 12, 4);
    const ten = computeConcretePierVolume(10, 12, 4);
    expect(ten.totalVolumeFt3).toBeCloseTo(one.volumeFt3PerPier * 10, 6);
  });
});


/**
 * ⚠ **The slab was worth ZERO concrete until 2026-11-29**, because the only
 * volume this module could compute was a cylindrical pier. The net carbon
 * figure is straw sequestered MINUS concrete emitted, so the gap did not read
 * as missing — it read as a better building.
 */
describe("computeSlabFoundationConcreteVolume", () => {
  const dims = {
    footerDepthIn: 9,
    footerWidthIn: 36,
    stemWallThicknessIn: 10,
    stemWallHeightIn: 24,
    slabThicknessIn: 6,
  };

  it("adds the slab, the footer and the stem wall, each from its own dimensions", () => {
    // 100 ft2 of footprint, 40 ft of perimeter, round numbers throughout.
    const r = computeSlabFoundationConcreteVolume(100, 40, dims);
    expect(r.slabFt3).toBeCloseTo(100 * 0.5, 9); //          6in over 100 ft2
    expect(r.footerFt3).toBeCloseTo(40 * 3 * 0.75, 9); //    36in x 9in x 40ft
    expect(r.stemWallFt3).toBeCloseTo(40 * (10 / 12) * 2, 9); // 10in x 24in x 40ft
    expect(r.totalFt3).toBeCloseTo(r.slabFt3 + r.footerFt3 + r.stemWallFt3, 9);
  });

  it("⚠ reproduces the measurement that found the gap — The Cindy", () => {
    // 55'-3" x 34'-10": 1,924 ft2 and a 180.2ft perimeter, with the real
    // catalog dimensions rather than the round ones above.
    const areaSqFt = 55.25 * 34.8333;
    const perimeterFt = 2 * (55.25 + 34.8333);
    const r = computeSlabFoundationConcreteVolume(areaSqFt, perimeterFt, slabFoundationDimensions);
    expect(r.slabFt3).toBeGreaterThan(950);
    expect(r.slabFt3).toBeLessThan(975);
    expect(r.totalFt3).toBeGreaterThan(1600);
    expect(r.totalFt3).toBeLessThan(1700);
    /* And what it is worth in the figure it was missing from: roughly 19
       tonnes against a building claiming +29 tonnes sequestered. If this
       ever drifts far from 19,000 kg the carbon line moved and somebody
       should know why. */
    const co2eKg = r.totalFt3 * concreteEmbodiedCarbonKgPerFt3.value;
    expect(co2eKg).toBeGreaterThan(17000);
    expect(co2eKg).toBeLessThan(21000);
  });

  it("the slab is about half of it, so neither half can be dropped quietly", () => {
    const r = computeSlabFoundationConcreteVolume(1924, 180.2, slabFoundationDimensions);
    const perimeterWork = r.footerFt3 + r.stemWallFt3;
    expect(r.slabFt3 / r.totalFt3).toBeGreaterThan(0.45);
    expect(perimeterWork / r.totalFt3).toBeGreaterThan(0.35);
  });

  it("is zero for a building with no footprint, and never negative", () => {
    expect(computeSlabFoundationConcreteVolume(0, 0, dims).totalFt3).toBe(0);
    expect(computeSlabFoundationConcreteVolume(-5, -5, dims).totalFt3).toBe(0);
  });
});
