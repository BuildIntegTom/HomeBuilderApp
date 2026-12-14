import type { DerivationInput, DerivationInputStatus } from "./shearDerivation";

/**
 * ⚠⚠ **COMPRESSION PERPENDICULAR TO GRAIN, WHERE A BEAM LANDS ON A PLATE —
 * 2026-12-11, and it closes a gap that has been open since the beams were
 * built.**
 *
 * > *"Can we adjust the engineering rules for hold Downs and uplift and all
 * > that stuff ... to accommodate second story and beams and all this."*
 * > — Tommy
 *
 * `panelStructuralEstimates` computes compression **parallel** to grain —
 * `SPF_NO2_FC_PSI`, 1150 psi — because it is about a STUD, which is loaded
 * along its length. A beam landing on a wall does not load the stud. It loads
 * the **top plate**, flat, across the grain, and that is governed by `Fc⊥`,
 * which for the same timber is **425 psi — 2.7x weaker**. The app builds that
 * detail (a ridge beam on a column, a bond beam in a wall, a spanning header
 * on its jack studs, Coventry's ring beam), priced it, weighed it and drew
 * it, and had no number for the one stress that governs it.
 *
 * ## ⚠ It gives an ALLOWABLE, not a check — same doctrine as the hold-down
 *
 * This app models **no gravity load**: no snow, no live load, no tributary
 * area, no occupancy. So a demand/capacity ratio would be an invented demand,
 * which is the one thing this app refuses to do ([[flags-check-lives-in-spec]]).
 * What this module gives is the **allowable bearing at one seat**, in pounds,
 * for the engineer to put their own reaction against — plus, where the caller
 * knows it, the **modelled DEAD weight** already arriving there, labelled as
 * dead only so nobody reads it as the design reaction.
 *
 * ## ⚠⚠ `CD` DOES NOT APPLY HERE, and that is the trap worth naming
 *
 * Every other allowable in this codebase takes a load-duration factor — the
 * fastener schedule runs at CD 1.6. **NDS Table 4.3.1 excludes `Fc⊥` from
 * `CD` entirely**: perpendicular bearing is a deformation limit, not a
 * strength one, so a short load does not buy capacity. A reviewer who sees
 * 1.6 elsewhere and assumes it here over-predicts by 60%.
 *
 * ## The bearing area factor, which is the only adjustment that does apply
 *
 * `Cb` (NDS 3.10.4) credits the fibres just outside a short bearing, which
 * share the load:
 *
 * ```
 *   Cb = (lb + 0.375) / lb        lb < 6in, and at least 3in from the member's end
 *   Cb = 1.0                      otherwise
 * ```
 *
 * On a 3in seat that is 1.125 — a real 12.5%, and it is the right direction
 * only when both conditions hold. **A beam bearing at the very END of a
 * plate gets no credit at all**, which is exactly where a beam over an
 * opening lands, so the caller has to say which it is rather than inherit a
 * default that flatters.
 *
 * ⚠ **The published 425 psi is at 0.04in of deformation.** Where that much
 * crushing is not acceptable — a beam whose line must stay flat — NDS
 * commentary gives roughly **0.73x** for a 0.02in limit, and
 * `FC_PERP_TIGHT_DEFORMATION_FACTOR` is here for a caller that needs it. The
 * app does not apply it on its own: which deformation a detail can tolerate
 * is a building decision, not an arithmetic one.
 */

/** `Fc⊥` for Spruce-Pine-Fir, all grades — NDS Supplement Table 4A.
 *
 *  ⚠ `Fc⊥` is one value for the whole species group: unlike `Fc`, it does
 *  NOT vary by grade, because it is about the fibres rather than the knots.
 *  So No.2 and Select Structural share it, and nothing here needs to know
 *  which grade arrived. `pending-BI-confirmation` for the same reason
 *  `SPF_NO2_FC_PSI` is: a commonly-published figure this app cites, not one
 *  Building Integrity has confirmed against its own supplier. */
export const SPF_FC_PERP_PSI = 425;

/** NDS commentary: the ratio between the 0.02in-deformation value and the
 *  published 0.04in one. Available, deliberately NOT applied by default. */
export const FC_PERP_TIGHT_DEFORMATION_FACTOR = 0.73;

/** NDS 3.10.4: above this bearing length `Cb` is 1.0 — a long bearing has no
 *  meaningful share from outside it. */
export const CB_MAX_BEARING_LENGTH_IN = 6;

/** NDS 3.10.4: a bearing closer than this to a member's end gets `Cb` = 1.0,
 *  because there are no fibres beyond it to share the load. */
export const CB_MIN_DISTANCE_FROM_END_IN = 3;

/** NDS 3.10.4's own added length. */
export const CB_ADDED_LENGTH_IN = 0.375;

/**
 * `Cb`, NDS 3.10.4. Returns exactly 1.0 — never a credit — for a bearing
 * that is long, at a member end, or degenerate.
 */
export function bearingAreaFactorCb(bearingLengthIn: number, atLeast3inFromEnd: boolean): number {
  if (!(bearingLengthIn > 0)) return 1;
  if (!atLeast3inFromEnd) return 1;
  if (bearingLengthIn >= CB_MAX_BEARING_LENGTH_IN) return 1;
  return (bearingLengthIn + CB_ADDED_LENGTH_IN) / bearingLengthIn;
}

export interface PerpendicularBearingInput {
  /** However the caller names this SEAT — a beam's name and which end, a
   *  wall id and a station. This module does not invent one. */
  seatId: string;
  /** The contact length ALONG the supporting member's grain. For a beam
   *  crossing a top plate this is the beam's own thickness. */
  bearingLengthIn: number;
  /** The contact width ACROSS the supporting member. Clamped to
   *  `supportWidthIn` below: a beam wider than the plate it sits on does not
   *  bear on air. */
  bearingWidthIn: number;
  /** The supporting member's own width — a 2x4 plate laid flat is 3.5in. */
  supportWidthIn: number;
  /** Whether the seat is at least 3in from the END of the supporting member.
   *  ⚠ No default: a beam over an opening lands at a plate end and gets no
   *  `Cb`, so inheriting `true` would flatter exactly the case that matters. */
  atLeast3inFromEnd: boolean;
  /** The modelled DEAD weight already arriving at this seat, where the
   *  caller knows it. Absent means the app does not know, which is a
   *  different statement from zero and is reported as such. */
  modeledDeadLoadLb?: number;
  /** `Fc⊥` for the supporting member. Defaults to `SPF_FC_PERP_PSI`. */
  fcPerpPsi?: number;
}

export interface PerpendicularBearing {
  seatId: string;
  /** `bearingLengthIn x min(bearingWidthIn, supportWidthIn)`. */
  bearingAreaIn2: number;
  /** True when the beam is wider than what carries it, so part of its own
   *  width was ignored. Worth saying: it means the detail as drawn overhangs. */
  widerThanSupport: boolean;
  cb: number;
  /** `Fc⊥ x Cb`. No `CD`, by NDS Table 4.3.1. */
  fcPerpPrimePsi: number;
  /** `Fc⊥' x area` — what this seat may carry. */
  allowableLb: number;
  /** The same allowable at a 0.02in deformation limit, for a detail that
   *  cannot tolerate 0.04in of crushing. Reported, never substituted. */
  allowableTightDeformationLb: number;
  /** As given. `null` when the caller does not know, which is not zero. */
  modeledDeadLoadLb: number | null;
  /** Modelled dead weight over the allowable, or `null` when unknown.
   *  ⚠ **Not a design ratio**: the numerator is dead load only. */
  deadLoadFractionOfAllowable: number | null;
}

export function computePerpendicularBearing(input: PerpendicularBearingInput): PerpendicularBearing | null {
  const supportWidthIn = input.supportWidthIn;
  if (!(input.bearingLengthIn > 0) || !(input.bearingWidthIn > 0) || !(supportWidthIn > 0)) return null;
  const effectiveWidthIn = Math.min(input.bearingWidthIn, supportWidthIn);
  const bearingAreaIn2 = input.bearingLengthIn * effectiveWidthIn;
  const cb = bearingAreaFactorCb(input.bearingLengthIn, input.atLeast3inFromEnd);
  const fcPerpPrimePsi = (input.fcPerpPsi ?? SPF_FC_PERP_PSI) * cb;
  const allowableLb = fcPerpPrimePsi * bearingAreaIn2;
  const modeledDeadLoadLb = input.modeledDeadLoadLb ?? null;
  return {
    seatId: input.seatId,
    bearingAreaIn2,
    widerThanSupport: input.bearingWidthIn > supportWidthIn + 1e-9,
    cb,
    fcPerpPrimePsi,
    allowableLb,
    allowableTightDeformationLb: allowableLb * FC_PERP_TIGHT_DEFORMATION_FACTOR,
    modeledDeadLoadLb,
    deadLoadFractionOfAllowable: modeledDeadLoadLb === null || allowableLb <= 0 ? null : modeledDeadLoadLb / allowableLb,
  };
}

/** The sentence a drawing or a Review Log entry carries for one seat. */
export function perpendicularBearingNote(result: PerpendicularBearing): string {
  const overhang = result.widerThanSupport
    ? ` ⚠ The beam is WIDER than what carries it, so only the overlap is counted and the detail as drawn overhangs its support.`
    : "";
  const dead =
    result.modeledDeadLoadLb === null
      ? ` This app models no gravity load at this seat, so there is nothing here to compare it against — the engineer supplies the reaction.`
      : ` The modelled DEAD weight arriving here is ${Math.round(result.modeledDeadLoadLb).toLocaleString()} lb, ` +
        `${Math.round((result.deadLoadFractionOfAllowable ?? 0) * 100)}% of that allowable. ` +
        `That is dead load only — no snow, no live load, no tributary area — so it is a floor on the demand, never the demand.`;
  return (
    `${result.seatId}: ${result.bearingAreaIn2.toFixed(1)} sq in of bearing at Fc⊥ ${SPF_FC_PERP_PSI} psi ` +
    `x Cb ${result.cb.toFixed(3)} = ${Math.round(result.allowableLb).toLocaleString()} lb allowable ` +
    `(${Math.round(result.allowableTightDeformationLb).toLocaleString()} lb if the detail cannot tolerate 0.04in of crushing).` +
    overhang +
    dead +
    ` ⚠ No load-duration factor is applied: NDS Table 4.3.1 excludes Fc⊥ from CD, so the 1.6 this project's fastener ` +
    `schedule runs at does NOT reach this number.`
  );
}

/** The inputs behind one seat, tagged, for a derivation sheet. */
export function perpendicularBearingInputs(
  input: PerpendicularBearingInput,
  result: PerpendicularBearing,
): DerivationInput[] {
  const tag = (status: DerivationInputStatus) => status;
  return [
    { label: "Bearing length along the support", value: input.bearingLengthIn, unit: "in", status: tag("from-the-drawing"), note: "The beam's own thickness where it crosses the plate." },
    { label: "Bearing width across the support", value: Math.min(input.bearingWidthIn, input.supportWidthIn), unit: "in", status: tag("from-the-drawing"), note: result.widerThanSupport ? "⚠ Clamped to the support's width — the beam as drawn is wider than what carries it." : "The overlap of beam and support." },
    { label: "Bearing area", value: result.bearingAreaIn2, unit: "sq in", status: tag("from-the-drawing"), note: "Length x width." },
    { label: "Fc⊥ — compression perpendicular to grain", value: SPF_FC_PERP_PSI, unit: "psi", status: tag("pending-BI-confirmation"), note: "Spruce-Pine-Fir, all grades, NDS Supplement Table 4A. One value for the species group — unlike Fc it does not vary by grade. At 0.04in deformation." },
    {
      label: "Cb — bearing area factor",
      value: result.cb,
      unit: "",
      status: tag("code-constant"),
      /* ⚠ Branched on WHETHER A CREDIT WAS GIVEN, not on one of the two
         conditions. A note that explains the end rule beside a 1.0 that a
         12in bearing produced sends the reader to the wrong clause — caught
         on the rendered sheet, 2026-12-11. */
      note:
        result.cb > 1
          ? "NDS 3.10.4: (lb + 0.375) / lb — a bearing under 6in, at least 3in from the member's end, is helped by the fibres just outside it."
          : !input.atLeast3inFromEnd
            ? "NDS 3.10.4: 1.0, because this seat is within 3in of the support's end — there are no fibres beyond it to share the load."
            : `NDS 3.10.4: 1.0, because the bearing is ${CB_MAX_BEARING_LENGTH_IN}in or longer — a long bearing gets no meaningful share from outside it.`,
    },
    { label: "CD — load duration factor", value: 1, unit: "", status: tag("code-constant"), note: "⚠ NDS Table 4.3.1 excludes Fc⊥ from CD. It is 1.0 here on purpose, not by omission." },
    { label: "Fc⊥' — adjusted", value: result.fcPerpPrimePsi, unit: "psi", status: tag("app-assumption"), note: "Fc⊥ x Cb. CM, Ct and Ci taken as 1.0 — dry service, normal temperature, not incised." },
    { label: "Allowable bearing at this seat", value: result.allowableLb, unit: "lb", status: tag("app-assumption"), note: "Fc⊥' x area. An ALLOWABLE, not a check: this app models no gravity load, so the engineer supplies the reaction." },
    { label: "Allowable at 0.02in deformation", value: result.allowableTightDeformationLb, unit: "lb", status: tag("pending-BI-confirmation"), note: `NDS commentary's ${FC_PERP_TIGHT_DEFORMATION_FACTOR} x the 0.04in value. Reported for a detail that cannot tolerate the published crush; this app does not choose it.` },
    ...(result.modeledDeadLoadLb === null
      ? []
      : [
          {
            label: "Modelled dead weight at this seat",
            value: result.modeledDeadLoadLb,
            unit: "lb",
            status: tag("app-assumption"),
            note: "What this app's own weight model puts here. Dead load only — a floor on the demand, never the demand.",
          },
        ]),
  ];
}
