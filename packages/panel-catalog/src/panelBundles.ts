import type { InstallPhase } from "./installSequence";
import { assemblyPanelKeys } from "./panelKey";

/**
 * ⚠ **THE BUNDLE — a shop day and a lift, derived fresh every render
 * (2026-12-14).**
 *
 * > *"groups of 3 panels (or more if multiple small panels take the place of
 * > a full sized panel) that are stacked in install order (closest to the
 * > point of least accessability on top)"* — Tommy, 2026-12-13
 *
 * > *"Can we make it so that you can select how many panels tall. Bundle is,
 * > default 3 but also could be up to 8. I prefer to work in smaller bundles
 * > cuz I can always stack them on top of each other."* — Tommy, 2026-12-13
 *
 * > *"If I'm in the shop and I see we have some 152 P, 153 P, 154 H, 155 S, I
 * > can imagine that would make a nice bundle and that would be a good shop
 * > day to build all of those."* — Tommy, 2026-12-13
 *
 * ## ⚠⚠ A bundle has NO identity, and that is the whole design
 *
 * > *"Rebuild themselves every time and need no identity at all; sounds
 * > good."* — Tommy, 2026-12-14, answering exactly this question
 *
 * The question that forced it: a bundle has to know which panels are in it
 * *after a redraw*, which is the same position-vs-part problem as the panel
 * ledger key (`docs/queue-2026-12-12-ledger-key-anchor.md`). His answer makes
 * a bundle **the next N layers of the install order** and nothing more — so
 * there is no stored membership to go stale, no migration, and no second
 * place where a panel's grouping could disagree with its install step.
 *
 * ⚠ The cost, stated rather than discovered later: **a bundle number is not
 * stable across an edit.** Draw one more window and the bundles after it
 * renumber. That is the same contract `computeInstallSequence` carries and it
 * is printed the same way — as an order, never as an identity, and never
 * stencilled on a panel.
 *
 * ## ⚠ The bundle number is a SEPARATE field, never folded into the panel number
 *
 * He proposed aligning panel numbers to bundles — every bundle starting at the
 * nearest ten. The arithmetic kills it: bundles of 3 aligned to 10 use 3
 * numbers of every 10, so the 400-number wall block would hold 120 wall panels
 * and a job 1.5x the Cindy would overflow it. He prefers *small* bundles, so
 * his two preferences are in direct conflict, and he wrote "Ugh." at his own
 * spread-out example. EcoCocon keep their Lorry-Pack in its own field for the
 * same reason. Full working in
 * `docs/queue-2026-12-13-panel-numbering-scheme.md`.
 *
 * ## ⚠⚠ THIS IS NOT THE TRUCK STACKER, and the two must not be confused
 *
 * `truckLoads.ts` already stacks panels — `PanelStack`, `chunkIntoStacksSmart`,
 * the never-bottom rule for headers and sills, the +/-10% width band. That one
 * answers *"how does this fit in a trailer"*: it packs lanes and rows against
 * a real cargo envelope.
 *
 * This answers the other question he asked — *"a good shop day to build all of
 * those"* — and the two differ in what they cover:
 *
 * | | truckLoads.ts | here |
 * | --- | --- | --- |
 * | order | `computePanelLoadOrder` | `computeInstallSequence` |
 * | families | wall panels + loose jack studs | every family, decks included |
 * | storeys | ground only | all |
 * | sized by | the trailer's ceiling | **his 3-to-8 setting** |
 *
 * ⚠ **Those two orders already disagree today, and this module does not fix
 * it.** `computePanelLoadOrder` predates the 2026-12-12 answer that reversed
 * the ring walk to interior-to-exterior and put the floor phase first, and it
 * never saw an upper storey. Reconciling them is its own stride and his call —
 * logged in `docs/open-questions-for-tommy.md`. What IS shared is the one
 * number below: the same `bundleHeight` caps the trailer's stack, so the app
 * can never tell a crew "3 panels tall" in the shop and "6 panels tall" on the
 * truck.
 */

/** His floor, his ceiling, his default — *"default 3 but also could be up to
 *  8"*. Below 3 is not offered: two panels is a pair, not a bundle. */
export const BUNDLE_HEIGHT_MIN = 3;
export const BUNDLE_HEIGHT_MAX = 8;
export const BUNDLE_HEIGHT_DEFAULT = 3;

export function clampBundleHeight(n: number): number {
  if (!Number.isFinite(n)) return BUNDLE_HEIGHT_DEFAULT;
  return Math.min(BUNDLE_HEIGHT_MAX, Math.max(BUNDLE_HEIGHT_MIN, Math.round(n)));
}

/** One panel as a bundler sees it. ⚠ Every field is handed in; nothing here
 *  works out where a panel goes. Same rule `installSequence.ts` states for
 *  itself, and for the same reason — a second derivation is how two orders
 *  come to disagree about what the crew is holding. */
export interface BundleablePanel {
  /** `panelKey(family, name, pipelineIndex, storyIndex)` — the join key. */
  key: string;
  /** The stencilled name, `N3`. For the strap tag. */
  name: string;
  family: string;
  phase: InstallPhase;
  /** The PHYSICAL storey, 0 = ground. Bundles never straddle it. */
  storyIndex: number;
  /** Its place in the install order, from `computeInstallSequence`. */
  step: number;
  widthIn: number;
  heightIn: number;
  /** Face-to-face thickness — what makes a stack tall. */
  depthIn: number;
}

export interface PanelBundle {
  /** 1-based, project-wide, in install order. ⚠ An ORDER, not an identity. */
  number: number;
  phase: InstallPhase;
  storyIndex: number;
  /** ⚠ **Top first** — *"closest to the point of least accessability on
   *  top"*, which is the panel installed FIRST, so `layers[0]` holds the
   *  lowest install steps. */
  layers: BundleablePanel[][];
  panelCount: number;
  /** The widest and tallest faces in the bundle — the lift's own footprint.
   *  Same "widest member" convention `PanelStack` uses one module over. */
  footprintWidthIn: number;
  footprintHeightIn: number;
  /** How tall the strapped stack stands: each layer's thickest panel, summed.
   *  ⚠ No dunnage, no buffer — those belong to the trailer, not the lift. */
  stackThicknessIn: number;
  firstStep: number;
  lastStep: number;
}

function faceAreaSqIn(p: BundleablePanel): number {
  const a = p.widthIn * p.heightIn;
  return Number.isFinite(a) && a > 0 ? a : 0;
}

/**
 * ⚠⚠ **The layer is a CAPACITY, not a packing proof — say so wherever it is
 * printed.**
 *
 * His *"or more if multiple small panels take the place of a full sized
 * panel"* is a real instruction and it is the reason a layer is not simply one
 * panel. But honouring it exactly would mean 2D bin-packing a window header
 * beside a sill beside a corner panel, and this app does not get to invent a
 * stacking geometry nobody specified (`no_overlapping_members`' sibling rule:
 * never invent a dimension to make geometry close).
 *
 * So a layer fills by **face area** up to one full panel's worth, where a full
 * panel is the largest face in that phase — measured off the building, not
 * assumed. Two 2ft panels fill the layer one 4ft panel would; a header and its
 * own sill ride together. ⚠ What it does NOT claim is that they tessellate.
 * The shop still lays the layer out.
 *
 * ⚠ Per PHASE, because the phases are different objects: a floor deck's full
 * face is nothing like a wall panel's, and one project-wide capacity would let
 * four wall panels ride in a deck's layer.
 */
function layerCapacityByPhase(panels: readonly BundleablePanel[]): Map<InstallPhase, number> {
  const byPhase = new Map<InstallPhase, number>();
  for (const p of panels) {
    const area = faceAreaSqIn(p);
    if (area <= 0) continue;
    const seen = byPhase.get(p.phase);
    if (seen === undefined || area > seen) byPhase.set(p.phase, area);
  }
  return byPhase;
}

/**
 * The bundles, in install order.
 *
 * ⚠ **A new bundle starts when the phase or the storey changes**, never
 * mid-run. Both are a real pause in the work — the floor deck is a different
 * day and a different trade from the walls above it, and a crew finishing
 * storey 1 does not want storey 2 in the same strap. Within a phase and a
 * storey the run is contiguous, which is what makes his shop read
 * (*"152 P, 153 P, 154 H, 155 S"*) print as one bundle.
 *
 * ⚠ A panel whose face area is unmeasurable (zero, NaN, a sliver) takes a
 * layer of its own rather than being packed against a capacity it cannot be
 * compared to. Fails closed, the same convention `isValidDimension` uses in
 * `truckLoads.ts`.
 */
export function computePanelBundles(
  panels: readonly BundleablePanel[],
  bundleHeight: number,
): PanelBundle[] {
  const layersPerBundle = clampBundleHeight(bundleHeight);
  const ordered = [...panels].sort((a, b) => a.step - b.step);
  const capacity = layerCapacityByPhase(ordered);

  const bundles: PanelBundle[] = [];
  let layers: BundleablePanel[][] = [];
  let layer: BundleablePanel[] = [];
  let layerUsedSqIn = 0;

  const closeLayer = (): void => {
    if (layer.length > 0) layers.push(layer);
    layer = [];
    layerUsedSqIn = 0;
  };

  const closeBundle = (): void => {
    closeLayer();
    if (layers.length === 0) return;
    const all = layers.flat();
    bundles.push({
      number: bundles.length + 1,
      phase: all[0]!.phase,
      storyIndex: all[0]!.storyIndex,
      layers,
      panelCount: all.length,
      footprintWidthIn: Math.max(...all.map((p) => p.widthIn)),
      footprintHeightIn: Math.max(...all.map((p) => p.heightIn)),
      stackThicknessIn: layers.reduce((sum, l) => sum + Math.max(...l.map((p) => p.depthIn)), 0),
      firstStep: all[0]!.step,
      lastStep: all[all.length - 1]!.step,
    });
    layers = [];
  };

  for (const p of ordered) {
    const open = layer[0] ?? layers[0]?.[0];
    if (open !== undefined && (open.phase !== p.phase || open.storyIndex !== p.storyIndex)) {
      closeBundle();
    }

    const cap = capacity.get(p.phase) ?? 0;
    const area = faceAreaSqIn(p);
    /* ⚠ `>` not `>=`: a panel exactly filling the layer belongs in it. A
       zero-area panel (`area === 0`) cannot share, so it closes the layer it
       lands in and sits alone. */
    if (layer.length > 0 && (area === 0 || cap <= 0 || layerUsedSqIn + area > cap)) {
      closeLayer();
    }
    /* ⚠⚠ **A full bundle may only close while no layer is open.**
       `closeBundle` calls `closeLayer` first, so closing it with a
       part-filled layer still in hand pushes that layer in as one MORE —
       a 3-layer bundle going out 4 layers tall. Measured on a Tiny House
       on 2026-12-14: most bundles were 4 layers, one was 5, and a 62in
       strap in a 94in trailer meant no two straps could ever stack, which
       is what turned the trailer's own density from 6 panels a column into
       3 and put a whole extra truck on the invoice.

       Checked in BOTH places a layer can close: here, when the arriving
       panel did not fit the open layer, and at the foot of the loop, when
       the layer filled exactly. */
    if (layer.length === 0 && layers.length >= layersPerBundle) closeBundle();
    layer.push(p);
    layerUsedSqIn += area;
    if (area === 0 || cap <= 0 || layerUsedSqIn >= cap) closeLayer();

    if (layer.length === 0 && layers.length >= layersPerBundle) closeBundle();
  }
  closeBundle();

  return bundles;
}

/**
 * ⚠ **The export seam, turned into bundler input — the ONE place that join
 * happens.**
 *
 * Reads the same `exportableAssemblies` list the numbering and the install
 * order read, and keys every physical panel with `assemblyPanelKeys`, the one
 * formula — so a bundle can never name a panel the sheet does not, which is
 * exactly the failure that formula exists to stop.
 *
 * ⚠ **Every copy of one assembly shares its width, height and depth**, which
 * is true by construction: an assembly IS a set of identical panels, and that
 * is also what keeps a Tiny House at a dozen fabrication sheets rather than
 * 74.
 *
 * ⚠ A panel with no install step is DROPPED rather than bundled at step 0. It
 * has no place in the order, so it has no place in a stack built out of the
 * order, and putting it first would put an unplaced panel on top of the first
 * lift.
 */
export function bundleablePanelsFromAssemblies(
  assemblies: readonly {
    panelType: string;
    widthIn: number;
    heightIn: number;
    depthIn: number;
    instanceNames: readonly string[];
    instanceStoryIndices?: readonly number[];
  }[],
  installSequence: ReadonlyMap<string, number>,
  phaseByKey: ReadonlyMap<string, InstallPhase>,
): BundleablePanel[] {
  const out: BundleablePanel[] = [];
  for (const assembly of assemblies) {
    const keys = assemblyPanelKeys(assembly);
    keys.forEach((key, i) => {
      const step = installSequence.get(key);
      const phase = phaseByKey.get(key);
      if (step === undefined || phase === undefined) return;
      out.push({
        key,
        name: assembly.instanceNames[i] ?? "",
        family: assembly.panelType,
        phase,
        storyIndex: assembly.instanceStoryIndices?.[i] ?? 0,
        step,
        widthIn: assembly.widthIn,
        heightIn: assembly.heightIn,
        depthIn: assembly.depthIn,
      });
    });
  }
  return out;
}

/** Which bundle each panel rides in, keyed by `panelKey` — what a fabrication
 *  sheet reads to print *"bundle 7"* beside its install step. */
export function bundleNumberByPanelKey(bundles: readonly PanelBundle[]): Map<string, number> {
  const byKey = new Map<string, number>();
  for (const bundle of bundles) {
    for (const p of bundle.layers.flat()) {
      if (!byKey.has(p.key)) byKey.set(p.key, bundle.number);
    }
  }
  return byKey;
}

/**
 * ⚠⚠ **A bundle as the TRAILER sees it — one box per LAYER, not per panel.**
 *
 * The shipping engine stacks whole bundles (see `packBundlesIntoStacks` in
 * geometry's `truckLoads.ts`), and a trailer stack is a one-dimensional pile:
 * one entry, one slice of height. A bundle layer is not one-dimensional — it
 * can hold two 2ft panels side by side, and that is the whole point of the
 * area rule above.
 *
 * So the trailer gets **one entry per layer**, identified by that layer's
 * FIRST panel's key (its lowest install step), carrying the layer's own
 * thickness. A layer holding more than one panel is one box in the trailer
 * view, labelled `N1 +2`, not two boxes — because the alternative is either
 * two overlapping boxes at the same height (a drawn lie, and against
 * [[no-overlapping-members]]) or a column counted thicker than the strap it
 * represents, which costs real trucks.
 *
 * ⚠ The per-panel manifest is NOT lost: every fabrication sheet already
 * prints *"Strapped into bundle N"*, which is where a shop hand reads what is
 * in a strap. The trailer view answers a different question — how many
 * trucks, and what goes where in them.
 */
export interface BundleFreight {
  number: number;
  /** One per layer, top first — that layer's first panel's key. */
  panelIds: string[];
  /** Parallel to `panelIds`: that layer's own thickness, its deepest panel. */
  panelThicknessesIn: number[];
  /** Parallel to `panelIds`: `N1`, or `N1 +2` for a layer of three. */
  layerLabels: string[];
  widthIn: number;
  heightIn: number;
  /** The strap's own total height — `PanelBundle.stackThicknessIn`. */
  thicknessIn: number;
}

function layerThicknessIn(layer: readonly BundleablePanel[]): number {
  let max = 0;
  for (const p of layer) {
    if (Number.isFinite(p.depthIn) && p.depthIn > max) max = p.depthIn;
  }
  return max;
}

export function bundleFreight(bundle: PanelBundle): BundleFreight {
  const layers = bundle.layers.filter((layer) => layer.length > 0);
  return {
    number: bundle.number,
    panelIds: layers.map((layer) => layer[0]!.key),
    panelThicknessesIn: layers.map((layer) => layerThicknessIn(layer)),
    layerLabels: layers.map((layer) => (layer.length === 1 ? layer[0]!.name : `${layer[0]!.name} +${layer.length - 1}`)),
    widthIn: bundle.footprintWidthIn,
    heightIn: bundle.footprintHeightIn,
    thicknessIn: bundle.stackThicknessIn,
  };
}

export function bundleFreightList(bundles: readonly PanelBundle[]): BundleFreight[] {
  return bundles.map(bundleFreight);
}
