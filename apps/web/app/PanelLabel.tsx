"use client";

import { Text } from "@react-three/drei";

export interface PanelLabelProps {
  text: string | undefined;
  position: [number, number, number];
  rotation?: [number, number, number];
  fontSize?: number;
  /**
   * ⚠ **The glyph's colour, and the halo flips to white behind it —
   * 2026-12-12, his compass colour coding carried into 3D.**
   *
   * Omitted keeps the original white-fill / dark-outline lettering, which is
   * what `TruckLoad3DView`'s shipping stack still wants: a panel on a truck is
   * stacked by size, not by which wall it came off, so a compass colour there
   * would be a fact nobody can act on.
   *
   * ⚠ The halo has to invert WITH the fill rather than staying dark. These
   * colours are all chosen dark enough to carry white text, so a dark glyph in
   * a dark outline is one unreadable blob.
   */
  color?: string;
}

const DEFAULT_ROTATION: [number, number, number] = [0, 0, 0];

const DEFAULT_FILL = "#ffffff";
const DEFAULT_OUTLINE = "#333333";

/**
 * Shared "double outline, white fill" panel-name label (Tommy: "i liked
 * that double outline with white fill type of lettering we have for the 2d
 * plan view") for every simplified 3D box view — Building3DView's
 * whole-building preview and TruckLoad3DView's shipping-stack view.
 * Position/rotation are the caller's own concern (a wall panel's "top of
 * its largest exterior face" and a stacked truck panel's "top face" are
 * different enough placements that baking either one in here wouldn't fit
 * the other).
 */
export default function PanelLabel({
  text,
  position,
  rotation = DEFAULT_ROTATION,
  fontSize = 0.25,
  color,
}: PanelLabelProps) {
  if (!text) return null;
  return (
    <Text
      position={position}
      rotation={rotation}
      fontSize={fontSize}
      color={color ?? DEFAULT_FILL}
      /* ⚠ A coloured glyph needs a FATTER halo than a white one did. The
         white-on-dark original was outlined to separate it from a tan panel;
         a dark glyph has to be separated from a panel body that is itself
         painted by TYPE, and might be any colour at all. */
      outlineWidth={fontSize * (color === undefined ? 0.12 : 0.18)}
      outlineColor={color === undefined ? DEFAULT_OUTLINE : DEFAULT_FILL}
      anchorX="center"
      anchorY="middle"
    >
      {text}
    </Text>
  );
}
