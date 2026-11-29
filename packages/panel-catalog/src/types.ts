export type CatalogStatus = "confirmed" | "pending-BI-confirmation";

/**
 * Wraps any spec-derived number/value with where it stands. `note` should
 * point back to the reason (spec quote, open item) so it's traceable.
 */
export interface CatalogValue<T> {
  value: T;
  status: CatalogStatus;
  note: string;
}

export type ConstructionMethod = "square-bale-reference" | "loose-dense-pack";

/** Which lime binds Building Integrity's lime plaster. Not a cosmetic
 *  distinction: IRC Appendix S gates its STRUCTURAL lime-plaster shear rows
 *  on a "hydraulic or natural hydraulic" binder, so the choice decides
 *  whether Table 106.16's C1/C2 rows can be cited at all. See
 *  limePlasterBinder in data.ts for the decision and its history. */
export type LimePlasterBinder =
  /** Type S hydrated lime, neat. Sets by carbonation only. ⚠ This is NOT
   *  what Building Integrity mixes — see the member below — and it is
   *  kept as the strict default of `plasterShearIndicator` so a caller that
   *  forgets to say gets the least flattering answer. */
  | "type-s-hydrated"
  /** ⭐ **What Building Integrity actually mixes**, Tommy 2026-11-29:
   *  *"I mix pozzalon into type S so I believe that it in a way is supposed to
   *  set hydraulically."* He is right, and it has a standard of its own:
   *  **ASTM C1707, Pozzolanic Hydraulic Lime for Structural Purposes**, which
   *  specifies exactly this blend — one or more pozzolans with ASTM C207
   *  Type S hydrated lime, minimum 25% Type S by binder weight. The pozzolanic
   *  reaction consumes Ca(OH)₂ in the presence of water and without CO₂,
   *  so the set is hydraulic in fact and not only in marketing. */
  | "type-s-with-pozzolan"
  /** Natural hydraulic lime, NHL 3.5 — a quarried hydraulic lime rather
   *  than a blended one. The default for two days in November 2026; now one
   *  choice of three on the Plaster Master toggle. */
  | "natural-hydraulic";

/** A min/max bound in inches — same traceability shape as `CatalogValue`,
 * just for a range instead of a single number (e.g. a manufacturer's
 * possible-panel-size spec sheet). */
export interface CatalogRange {
  minIn: number;
  maxIn: number;
  status: CatalogStatus;
  note: string;
}

/** Any structural figure (load-bearing, shear) with no real number yet —
 * unlike CatalogValue, there's deliberately no `value` field: inventing a
 * placeholder for straw-panel structural capacity (unlike, say, a
 * standard concrete/steel product) has no reasonable industry analog to
 * fall back on, so this just surfaces the open item honestly. */
export interface PanelStructuralStatus {
  status: CatalogStatus;
  note: string;
}

export interface PanelTypeDef {
  id:
    | "standard"
    | "corner"
    | "column"
    | "braced"
    | "header"
    | "sill"
    /* B33 — the Big Header gets a roster entry, because it gets a
       fabrication sheet, and `SHOP_DRAWING_PANEL_TYPES` looks its label and
       description up here like every other type's. */
    | "big-header"
    | "inclined-gable"
    | "gable"
    | "jack-stud"
    | "safety-gap";
  label: string;
  description: string;
  loadBearingCapacity: PanelStructuralStatus;
  shearValue: PanelStructuralStatus;
}

export interface FastenerSpacingRow {
  connection: string;
  fastener: string;
  spacing: string;
  /**
   * ⚠ **PER-ROW, because the table is MIXED and used to claim it was not.**
   * `fastenerTableStatus` once carried one status for all eight rows, on the
   * grounds that they were all *"NFW reference points"*. On 2026-11-18 Tommy
   * stated the two panel-to-panel spacings first-hand, which is the bar
   * `confirmed` sets — so a single table-wide status would now either
   * understate those two or overstate the other six.
   */
  status: CatalogStatus;
  note?: string;
}

export interface FoundationLoadPathStep {
  label: string;
  description: string;
  /** Matches a `connection` in `fastenerSpacingTable` when this step has a
   * modeled fastener — omitted for steps that aren't a fastened connection
   * (e.g. the pier itself) or whose fastener isn't modeled yet. */
  fastenerConnection?: string;
}

/** "both" is for accessory products (tapes) that aren't inherently
 * one-sided — Tommy: "also include Tescon Vana as a check mark," used to
 * seal interior membrane seams but conceptually available on either
 * checkbox list. */
export type AssemblySide = "interior" | "exterior" | "both";

/** How much of a checked product the current building needs, auto-derived
 * from its real geometry (Tommy: "when checked on a product, i want to
 * autofill the most efficient way to use that product in the house") —
 * present only on products with a computable purchase quantity; a plain
 * finish coat like clay/lime plaster has none (its material quantity is
 * already tracked by the separate Plaster Master calc). */
export type ProductCoverageRule =
  | { kind: "opening-sill-perimeter" }
  | { kind: "wall-and-roof-interior-surface" }
  | { kind: "seam-tape-for"; coveredProductId: string };

export interface WallAssemblyLayer {
  id: string;
  side: AssemblySide;
  label: string;
  /** Perm rating in winter/low-RH conditions, null if the spec gives no number for this layer. */
  permWinter: number | null;
  /** Perm rating in summer/high-RH conditions, null if fixed or unrated. */
  permSummer: number | null;
  status: CatalogStatus;
  note: string;
  coverageRule?: ProductCoverageRule;
  /** Roll width (in) — only for roll goods needing seam-count tiling
   * (Intello). Tape products (Exto Seal, Tescon Vana) don't need this;
   * they're purchased by linear length alone, not tiled. */
  rollWidthIn?: number;
  /** 3D Wraps view skin color (CSS color string) — omitted means this
   * product gets no on-screen overlay (e.g. Tescon Vana: quantity-only,
   * no continuous-seam 3D geometry in this first pass). */
  skinColor?: string;
}
