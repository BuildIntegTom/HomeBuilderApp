"use client";

import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { PanelStack, TruckDims, TruckLoad } from "@building-integrity/geometry";
import { BOX_FACES } from "@building-integrity/panel-catalog";
import type { NamedPanelType } from "./panelInstances";
import { NAMED_PANEL_TYPE_COLORS } from "./panelColors";
import PanelLabel from "./PanelLabel";

const CANVAS_WIDTH = 420;
const CANVAS_HEIGHT = 320;
const IN_PER_FT = 12;
const ELEVATION_DEG = 22;
const AZIMUTH_DEG = 35;
const TRAILER_COLOR = "#999999";
const LABEL_MIN_WIDTH_FT = 0.5;
// Tommy: "double the size of the box view labeling" — same multiplier
// Building3DView's WallPanelLabel applies, for visual consistency across
// every simplified box view.
const LABEL_SIZE_MULTIPLIER = 2;

export interface TruckLoad3DViewProps {
  load: TruckLoad;
  truck: TruckDims;
  /** Fallback height for a panel absent from `panelHeightById` — matches
   * the same default computeTruckLoads itself was called with. */
  panelHeightIn: number;
  bufferIn: number;
  /** Looks up each panel id's own named type, for its box color (Tommy:
   * "panels to appear as their respective color"). */
  panelTypeById: Map<string, NamedPanelType>;
  /** Each panel's own real width/height (Tommy: "windows and column panels
   * are not loading correctly... they are mostly loading as big blocks") —
   * a narrow Column panel or a short header/sill renders at its own true
   * size instead of the shared stack footprint every panel used to borrow. */
  panelWidthById: Map<string, number>;
  panelHeightById: Map<string, number>;
  /** Only present for `"gable"`-typed panels (Tommy: "gable end panels are
   * still showing up as boxes instead of how an inclined/gable panel
   * actually looks like... their trapezoidal shape should be carried to
   * the... shipping truck logistics engine") — each edge's own real local
   * rise in inches, mirroring `PanelInstance.leftEdgeHeightIn`/
   * `rightEdgeHeightIn` already used by the main 3D view. Absent (or a
   * missing entry) falls back to the plain flat-box rendering every other
   * panel type already uses. */
  panelGableEdgeHeightsById?: Map<string, { leftIn: number; rightIn: number }>;
  /** ⚠ **What to print on the box, when the id is not it.** Since
   * 2026-12-14 a trailer carries BUNDLES, and a bundle's entry id is a panel
   * KEY (`Wall panel|N1`) standing for a whole layer — so the box is labelled
   * from here instead (`N1`, or `N1 +2` for a layer of three; see
   * `BundleFreight` in panel-catalog). A missing entry falls back to the id,
   * which is what every pre-bundle caller already relied on. */
  panelLabelById?: Map<string, string>;
  /** ⚠ Colour override, for the panels `NAMED_PANEL_TYPE_COLORS` has no
   * entry for. A trailer now carries floor and roof decks, ridge beams, truss
   * plates and bond beams alongside wall panels, and none of those is a
   * `NamedPanelType` — their colours live in `DECK_PANEL_COLORS` and
   * `ASSEMBLY_COLORS`. A missing entry falls through to the type colour. */
  panelColorById?: Map<string, string>;
  /** Gap rendered between 2 stacked header/sill panels within the same
   * stack (Tommy: "stacked together with a small gap") — never between a
   * header/sill and a full panel, and never between 2 full panels, which
   * stay flush. See `packages/panel-catalog/src/data.ts`'s
   * `headerSillDunnageGapIn`. */
  dunnageGapIn: number;
  displayName?: string;
}

/**
 * Same 3-face convention as Building3DView's WallPanelLabel (top, front,
 * right — Tommy: "the panel ID labels that we have on the 3D Framed
 * model") adapted to a truck-loaded panel's own axes: width (X) x
 * thickness (Y, the stacking direction) x depth (Z, the panel's own real
 * height, running along the trailer's length). "Front" sits on the thin
 * end closest to the trailer's own exterior/rear opening; "right" sits on
 * the panel's own tall edge — its largest side face (thickness x depth is
 * bigger than width x thickness for every panel type this app ships).
 * Both are visible for every panel in a stack (each occupies its own Y-
 * slice, never obscured by its neighbors from these angles) — only "top"
 * is gated to the stack's own topmost panel, since every panel below it is
 * hidden top-to-bottom.
 */
function TruckPanelLabel({
  text,
  widthFt,
  thicknessFt,
  depthFt,
  isTopOfStack,
}: {
  text: string | undefined;
  widthFt: number;
  thicknessFt: number;
  depthFt: number;
  isTopOfStack: boolean;
}) {
  if (!text || widthFt < LABEL_MIN_WIDTH_FT) return null;
  const topFontSize = Math.max(0.1, Math.min(0.3, widthFt * 0.25, depthFt * 0.2)) * LABEL_SIZE_MULTIPLIER;
  const frontFontSize = Math.max(0.06, Math.min(0.2, widthFt * 0.2, thicknessFt * 0.5)) * LABEL_SIZE_MULTIPLIER;
  const rightFontSize = Math.max(0.06, Math.min(0.2, thicknessFt * 0.5, depthFt * 0.2)) * LABEL_SIZE_MULTIPLIER;
  return (
    <>
      {isTopOfStack && (
        <PanelLabel text={text} position={[0, thicknessFt / 2 + 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={topFontSize} />
      )}
      <PanelLabel text={text} position={[0, 0, -depthFt / 2 - 0.01]} rotation={[0, Math.PI, 0]} fontSize={frontFontSize} />
      <PanelLabel text={text} position={[widthFt / 2 + 0.01, 0, 0]} rotation={[0, Math.PI / 2, 0]} fontSize={rightFontSize} />
    </>
  );
}

/** A gable panel's real sloped wedge shape (Tommy: "gable end panels are
 * still showing up as boxes... their trapezoidal shape should be carried to
 * the 3d box and shipping truck logistics engine") — same 8-corner +
 * `BOX_FACES` topology `PanelMembersGroup`'s own `buildTrapezoidGeometry`
 * already uses for a diagonal brace's beveled ends, built directly from the
 * 2 edge heights rather than a `PanelMember` since this view renders one
 * flat shape per panel, never member-by-member (see this file's own doc
 * comment). Centered at the local origin, matching `<boxGeometry>`'s own
 * centering, so it drops into the same `position={[laneCenterXFt, centerYFt,
 * stackCenterZFt]}` every other panel already uses. `DoubleSide` is applied
 * at the material for the same defensive reason `buildTrapezoidGeometry`
 * uses it — `BOX_FACES`' winding was only ever validated against the OBJ
 * format's own convention, not three.js' CCW-front-face one. */
function buildGableWedgeGeometry(widthFt: number, thicknessFt: number, depthFt: number, leftHeightFt: number, rightHeightFt: number): THREE.BufferGeometry {
  const hx = widthFt / 2;
  const hy = thicknessFt / 2;
  const z0 = -depthFt / 2;
  const corners: [number, number, number][] = [
    [-hx, -hy, z0],
    [hx, -hy, z0],
    [hx, hy, z0],
    [-hx, hy, z0],
    [-hx, -hy, z0 + leftHeightFt],
    [hx, -hy, z0 + rightHeightFt],
    [hx, hy, z0 + rightHeightFt],
    [-hx, hy, z0 + leftHeightFt],
  ];
  const positions = new Float32Array(corners.length * 3);
  corners.forEach(([x, y, z], i) => {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  });
  const indices: number[] = [];
  for (const [a, b, c, d] of BOX_FACES) {
    indices.push(a - 1, b - 1, c - 1, a - 1, c - 1, d - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function isHeaderOrSill(panelId: string, panelTypeById: Map<string, NamedPanelType>): boolean {
  const t = panelTypeById.get(panelId);
  return t === "header" || t === "sill";
}

/** Each panel's own center-Y offset within its stack, bottom to top,
 * index 0 = the bottom-most panel — a running cumulative sum rather than a
 * closed-form `index * thicknessIn` formula, since a `dunnageGapIn` gap now
 * only applies between 2 CONSECUTIVE header/sill panels (Tommy: "stacked
 * together with a small gap") — never between a header/sill and a full
 * panel, and never between 2 full panels, which stay flush. */
function computeCenterYFtFromBottom(stack: PanelStack, bufferIn: number, dunnageGapIn: number, panelTypeById: Map<string, NamedPanelType>): number[] {
  const n = stack.panelIds.length;
  const result: number[] = [];
  let yCursorIn = bufferIn;
  for (let indexFromBottom = 0; indexFromBottom < n; indexFromBottom++) {
    const indexFromTop = n - 1 - indexFromBottom;
    const panelId = stack.panelIds[indexFromTop]!;
    /* ⚠ A bundle column's entries are NOT one thickness (see
       `PanelStack.panelThicknessesIn`) — a 16in wall layer can sit on a
       7.25in deck layer in the same strapped pile. Falls back to the stack's
       own single thickness for every group-chunked stack, which is what
       every caller before 2026-12-14 produced. */
    const entryThicknessIn = stack.panelThicknessesIn?.[indexFromTop] ?? stack.thicknessIn;
    result.push((yCursorIn + entryThicknessIn / 2) / IN_PER_FT);
    yCursorIn += entryThicknessIn;
    const nextUpId = stack.panelIds[n - 1 - (indexFromBottom + 1)];
    if (nextUpId && isHeaderOrSill(panelId, panelTypeById) && isHeaderOrSill(nextUpId, panelTypeById)) yCursorIn += dunnageGapIn;
  }
  return result;
}

/**
 * One trailer's own load, rendered as simple flat-colored boxes — always
 * simplified (Tommy: "for these drawings, lets not see all the wooden
 * pieces... just appear as the primary 3D shapes that they are"), since a
 * full truckload of panels shown member-by-member would be unreadable
 * clutter. Renders `load.rows` exactly as `computeTruckLoads`/
 * `packLanesWithLookahead` packed them — a row can hold 2+ narrower lanes
 * side by side (Tommy: "its very very handy to be able to have 2 rows of
 * panels"), and each lane can itself hold 2+ stacks packed one behind
 * another via depth-backfill — so the render can never drift out of sync
 * with the real capacity calculation.
 */
export default function TruckLoad3DView({
  load,
  truck,
  panelHeightIn,
  bufferIn,
  panelTypeById,
  panelWidthById,
  panelHeightById,
  panelGableEdgeHeightsById,
  panelLabelById,
  panelColorById,
  dunnageGapIn,
  displayName = "Truck",
}: TruckLoad3DViewProps) {
  // Each row's own real depth (Tommy: "you can orient the panels however
  // you want to make them space efficient") — the deepest LANE in the row
  // (see PanelLane's own depthIn, which already accounts for 2+ stacks
  // packed one behind another within that lane via depth-backfill), not a
  // fixed uniform depth for every row.
  const rowDepthsIn = load.rows.map((row) => Math.max(...row.map((lane) => lane.depthIn)));
  const rowZStartsIn: number[] = [];
  let cumulativeZIn = bufferIn;
  for (const rowDepthIn of rowDepthsIn) {
    rowZStartsIn.push(cumulativeZIn);
    cumulativeZIn += rowDepthIn + bufferIn;
  }

  const truckWidthFt = truck.widthIn / IN_PER_FT;
  const truckHeightFt = truck.heightIn / IN_PER_FT;
  const truckLengthFt = truck.lengthIn / IN_PER_FT;
  const centerX = truckWidthFt / 2;
  const centerY = truckHeightFt / 2;
  const centerZ = truckLengthFt / 2;
  const maxDim = Math.max(truckWidthFt, truckHeightFt, truckLengthFt);

  const distance = maxDim * 1.6;
  const elevationRad = (ELEVATION_DEG * Math.PI) / 180;
  const azimuthRad = (AZIMUTH_DEG * Math.PI) / 180;
  const camHeight = centerY + distance * Math.sin(elevationRad);
  const camHorizontal = distance * Math.cos(elevationRad);
  const cameraPosition: [number, number, number] = [
    centerX + camHorizontal * Math.cos(azimuthRad),
    camHeight,
    centerZ + camHorizontal * Math.sin(azimuthRad),
  ];

  return (
    <div style={{ width: "100%", maxWidth: CANVAS_WIDTH }}>
      <p style={{ fontSize: 13, fontWeight: 600, margin: "0 0 4px" }}>{displayName}</p>
      <div style={{ width: "100%", maxWidth: CANVAS_WIDTH, height: CANVAS_HEIGHT, border: "1px solid #ccc" }}>
        <Canvas camera={{ position: cameraPosition, fov: 45, near: 0.01, far: 2000 }}>
          <ambientLight intensity={0.75} />
          <directionalLight position={[maxDim, maxDim * 2, maxDim]} intensity={0.8} />
          <mesh position={[centerX, centerY, centerZ]}>
            <boxGeometry args={[truckWidthFt, truckHeightFt, truckLengthFt]} />
            <meshBasicMaterial color={TRAILER_COLOR} wireframe />
          </mesh>
          {load.rows.map((row, rowIndex) => {
            const rowZStartIn = rowZStartsIn[rowIndex]!;
            let laneXStartIn = bufferIn;
            return row.map((lane) => {
              const laneCenterXFt = (laneXStartIn + lane.widthIn / 2) / IN_PER_FT;
              laneXStartIn += lane.widthIn + bufferIn;
              let stackZStartIn = rowZStartIn; // front of the lane; each stack sits behind the previous one
              return lane.stacks.map((stack) => {
                const stackCenterZFt = (stackZStartIn + stack.heightIn / 2) / IN_PER_FT;
                stackZStartIn += stack.heightIn + bufferIn;
                const centerYFtFromBottom = computeCenterYFtFromBottom(stack, bufferIn, dunnageGapIn, panelTypeById);
                const n = stack.panelIds.length;
                return stack.panelIds.map((panelId, indexFromTop) => {
                  const centerYFt = centerYFtFromBottom[n - 1 - indexFromTop]!;
                  const thicknessFt = (stack.panelThicknessesIn?.[indexFromTop] ?? stack.thicknessIn) / IN_PER_FT;
                  const color = panelColorById?.get(panelId) ?? NAMED_PANEL_TYPE_COLORS[panelTypeById.get(panelId) ?? "standard"];
                  const widthFt = (panelWidthById.get(panelId) ?? stack.widthIn) / IN_PER_FT;
                  const depthFt = (panelHeightById.get(panelId) ?? panelHeightIn) / IN_PER_FT;
                  // Only the topmost panel of each stack ever has its own top
                  // face actually visible from above (Tommy: "the specific
                  // panel label... across all models") — every panel under it
                  // is hidden face-to-face there, though its front/right
                  // faces are still visible (see TruckPanelLabel's own doc
                  // comment).
                  const isTopOfStack = indexFromTop === 0;
                  const gableEdges = panelGableEdgeHeightsById?.get(panelId);
                  const wedgeGeometry = gableEdges
                    ? buildGableWedgeGeometry(widthFt, thicknessFt, depthFt, gableEdges.leftIn / IN_PER_FT, gableEdges.rightIn / IN_PER_FT)
                    : undefined;
                  return (
                    <mesh key={panelId} position={[laneCenterXFt, centerYFt, stackCenterZFt]} geometry={wedgeGeometry}>
                      {!wedgeGeometry && <boxGeometry args={[widthFt, thicknessFt, depthFt]} />}
                      <meshStandardMaterial color={color} side={wedgeGeometry ? THREE.DoubleSide : THREE.FrontSide} />
                      <TruckPanelLabel text={panelLabelById?.get(panelId) ?? panelId} widthFt={widthFt} thicknessFt={thicknessFt} depthFt={depthFt} isTopOfStack={isTopOfStack} />
                    </mesh>
                  );
                });
              });
            });
          })}
          <OrbitControls target={[centerX, centerY, centerZ]} makeDefault />
        </Canvas>
      </div>
    </div>
  );
}
