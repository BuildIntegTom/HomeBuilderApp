import { Text } from "react-konva";
import { LABEL_HALO_COLOR, seriesLabelColor } from "./compassLabelColor";
import type { PanelLabelParts } from "./panelInstances";

/**
 * ⚠ **The horizontal advance of one character of the NUMBER, as a fraction of
 * the font size** — used only to park the location subscript just past the
 * number.
 *
 * Konva draws to a canvas and has no `<tspan>`, so the pair has to be two
 * `Text` nodes and the second one's `x` has to be worked out here. A node's
 * real measured width is only available from an imperative ref after a frame,
 * which is a re-render to position a label by.
 *
 * ⚠ **It is close to exact for the string it is used on, which is why an
 * estimate is acceptable at all.** A panel number is digits, and in Arial —
 * Konva's default family — every digit is tabular: the same 0.556em advance.
 * `0.58` leaves a hair of air and absorbs the `+` (0.584em) in a window slot's
 * combined `0018+0019`. If the label font is ever changed, change this with
 * it; the failure is cosmetic (the subscript crowds or drifts), never wrong
 * information.
 */
const NUMBER_ADVANCE_EM = 0.58;

export interface PanelIdLabelKonvaProps {
  parts: PanelLabelParts;
  x: number;
  y: number;
  fontSize: number;
}

/**
 * ⚠⚠ **ONE PANEL LABEL ON THE INTERACTIVE PLAN — 2026-12-12.** The Konva
 * twin of `PanelIdLabelSvg`; see that file for the rule both follow (the
 * number large and in its wall's compass colour, the location smaller beside
 * it, a white halo painted behind both).
 *
 * ⚠ **`fillAfterStrokeEnabled` is this surface's `paint-order="stroke"`.**
 * Konva, like SVG, paints fill then stroke, so without it the white halo eats
 * half of the coloured glyph and a 9px number reads as a hairline.
 */
export default function PanelIdLabelKonva({ parts, x, y, fontSize }: PanelIdLabelKonvaProps) {
  const color = seriesLabelColor(parts.series);
  const subFontSize = fontSize * 0.78;
  return (
    <>
      <Text
        x={x}
        y={y}
        text={parts.primary}
        fontSize={fontSize}
        fontStyle="bold"
        fill={color.background}
        stroke={LABEL_HALO_COLOR}
        strokeWidth={fontSize * 0.28}
        fillAfterStrokeEnabled
        lineJoin="round"
        listening={false}
      />
      {parts.secondary !== "" && (
        <Text
          x={x + parts.primary.length * fontSize * NUMBER_ADVANCE_EM + fontSize * 0.25}
          /* Baseline-aligned with the number rather than top-aligned, so the
             smaller token sits ON the number's line instead of floating above
             it. Konva's `y` is the text box's TOP, so the smaller box drops by
             the difference. */
          y={y + (fontSize - subFontSize)}
          text={parts.secondary}
          fontSize={subFontSize}
          fill={color.background}
          opacity={0.85}
          stroke={LABEL_HALO_COLOR}
          strokeWidth={subFontSize * 0.28}
          fillAfterStrokeEnabled
          lineJoin="round"
          listening={false}
        />
      )}
    </>
  );
}
