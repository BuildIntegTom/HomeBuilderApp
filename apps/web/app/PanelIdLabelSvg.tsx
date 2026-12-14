import { LABEL_HALO_COLOR, seriesLabelColor } from "./compassLabelColor";
import type { PanelLabelParts } from "./panelInstances";

export interface PanelIdLabelSvgProps {
  parts: PanelLabelParts;
  x: number;
  y: number;
  /** The size of the NUMBER. The location subscript is derived from it. */
  fontSize: number;
  /** Anchor, passed straight through — the elevation centres its label. */
  textAnchor?: "start" | "middle" | "end";
  /** A rotation to apply about `(x, y)`, for the elevation's vertical label. */
  transform?: string;
}

/**
 * ⚠⚠ **ONE PANEL LABEL, SHARED BY EVERY SVG DRAWING — 2026-12-12.**
 *
 * > *"I think having the 0043 is a must on all sheets so the subscript, double
 * > name I think is a good way to describe these panels."* — Tommy, 2026-12-12
 *
 * The NUMBER, large, in its wall's compass colour; the LOCATION beside it,
 * smaller and lighter. Both in one `<text>` with the location as a `<tspan>`,
 * so the pair moves, rotates and anchors as a single object — two separate
 * `<text>` elements would have to re-derive the subscript's offset at each of
 * the three call sites, and the elevation's is rotated.
 *
 * ⚠ **`paintOrder="stroke"` is not optional.** SVG paints fill and then
 * stroke, so a white stroke over a coloured glyph eats half the glyph's
 * width — a 9px number would come out as a hairline. See `LABEL_HALO_COLOR`.
 *
 * ⚠ **The subscript is 0.78 of the number and `fillOpacity` 0.85**, which is
 * what makes the pair read as one dominant token and one qualifier rather than
 * as two labels. It keeps the direction colour: the whole point of the colour
 * is that it is on the lettering, and halving it on the half that carries the
 * compass LETTER would be the wrong half to fade.
 *
 * ⚠ **A group with no location prints the number alone**, which is both the
 * un-issued case (where `primary` already IS the location) and the
 * no-project-context case. See `panelLabelParts`.
 */
export default function PanelIdLabelSvg({ parts, x, y, fontSize, textAnchor, transform }: PanelIdLabelSvgProps) {
  const color = seriesLabelColor(parts.series);
  return (
    <text
      x={x}
      y={y}
      fontSize={fontSize}
      fontWeight={700}
      fill={color.background}
      stroke={LABEL_HALO_COLOR}
      strokeWidth={fontSize * 0.28}
      paintOrder="stroke"
      strokeLinejoin="round"
      textAnchor={textAnchor}
      transform={transform}
    >
      {parts.primary}
      {parts.secondary !== "" && (
        <tspan fontSize={fontSize * 0.78} fontWeight={500} fillOpacity={0.85}>
          {` ${parts.secondary}`}
        </tspan>
      )}
    </text>
  );
}
