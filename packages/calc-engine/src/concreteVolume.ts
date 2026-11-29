const IN_TO_FT = 1 / 12;

export interface ConcretePierVolumeResult {
  volumeFt3PerPier: number;
  totalVolumeFt3: number;
}

/** Volume of cast cylindrical concrete piers (diameter x depth) times the
 * pier count from the grid layout (see computePierGrid, @building-integrity/geometry). */
export function computeConcretePierVolume(
  pierCount: number,
  diameterIn: number,
  depthFt: number,
): ConcretePierVolumeResult {
  const radiusFt = (diameterIn * IN_TO_FT) / 2;
  const volumeFt3PerPier = Math.PI * radiusFt * radiusFt * depthFt;
  return { volumeFt3PerPier, totalVolumeFt3: volumeFt3PerPier * pierCount };
}


export interface SlabFoundationDimensionsIn {
  footerDepthIn: number;
  footerWidthIn: number;
  stemWallThicknessIn: number;
  stemWallHeightIn: number;
  slabThicknessIn: number;
}

export interface SlabFoundationConcreteVolume {
  slabFt3: number;
  footerFt3: number;
  stemWallFt3: number;
  totalFt3: number;
}

/**
 * **Concrete in a thermally broken slab: the slab, the footer and the stem
 * wall.**
 *
 * ⚠ **Why this exists.** Until 2026-11-29 the only concrete this app could
 * measure was a cylindrical pier, so selecting a slab left the project's
 * embodied-carbon line reading *"Concrete embodied: −0.0 kg CO2e (none for
 * this foundation type)"*. The net carbon figure is straw sequestered MINUS
 * concrete emitted, so a missing debit does not read as missing — it reads
 * as a better building. On The Cindy it was hiding roughly 19 tonnes of
 * CO₂e against a claimed +29 tonnes sequestered.
 *
 * Area and perimeter come from the drawn footprint, so an octagon or a
 * courtyard is measured as drawn rather than as its bounding box.
 *
 * ⚠ **THREE APPROXIMATIONS, each in the conservative-to-neutral direction
 * and none of them hidden:**
 *
 * 1. **The slab is taken over the whole footprint.** It really stops on the
 *    lip shelf inboard of the stem wall, so this is over by roughly
 *    `perimeter x (stemWallThickness - lipShelfWidth)` — about 90 ft² of
 *    area, under 5% of the slab, on a house the size of The Cindy.
 * 2. **The footer and stem wall run the full perimeter with no corner
 *    deduction**, so each outside corner is counted twice over its own
 *    width. A few ft³ on a rectangle.
 * 3. **No interior footings**, no thickened slab under a bearing line, no
 *    reinforcement and no waste factor.
 *
 * It is a takeoff-grade figure for carbon, not a concrete order. Two of the
 * dimensions it reads (`slabThicknessIn`, `stemWallHeightIn`) are themselves
 * flagged as assumed placeholders in the catalog.
 */
export function computeSlabFoundationConcreteVolume(
  footprintAreaSqFt: number,
  perimeterFt: number,
  dims: SlabFoundationDimensionsIn,
): SlabFoundationConcreteVolume {
  const area = Math.max(0, footprintAreaSqFt);
  const perimeter = Math.max(0, perimeterFt);
  const slabFt3 = area * dims.slabThicknessIn * IN_TO_FT;
  const footerFt3 = perimeter * (dims.footerWidthIn * IN_TO_FT) * (dims.footerDepthIn * IN_TO_FT);
  const stemWallFt3 = perimeter * (dims.stemWallThicknessIn * IN_TO_FT) * (dims.stemWallHeightIn * IN_TO_FT);
  return { slabFt3, footerFt3, stemWallFt3, totalFt3: slabFt3 + footerFt3 + stemWallFt3 };
}
