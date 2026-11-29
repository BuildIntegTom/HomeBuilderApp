import {
  plasterShearAspectRatio2to1Factor,
  plasterShearReferenceRows,
  plasterShearWindIncreaseFactor,
  type LimePlasterBinder,
  type PlasterShearReferenceRow,
} from "@building-integrity/panel-catalog";

/**
 * The **comparison-only** plaster shear figure.
 *
 * ⚠⚠ **NOTHING STRUCTURAL MAY CONSUME THIS.** The shear derivation sheet
 * counts bracing, screws and plywood, and that is the app's one structural
 * path. This module answers a different, narrower question Tommy asked for:
 * *"if 7lbs/cuft straw actually has any sheer associated with it as well as
 * exterior plaster"* — i.e. what would a wall of this length be worth if it
 * were the site-plastered straw-bale wall the code tested, rather than the
 * panelised wall he actually builds.
 *
 * The answer is always returned together with the reasons it does not apply,
 * and `applicable` is **never true** for a Building Integrity panel. That is
 * not a placeholder; it is the finding. See
 * docs/plaster-perm-and-shear-research-2026-11-26.md §4.
 */

export type PlasterBinder = PlasterShearReferenceRow["binder"];

export interface PlasterShearIndicatorInput {
  /** Total length of plastered shear wall, feet. */
  wallLengthFt: number;
  /** Wall height, feet — drives the aspect-ratio knockdown of footnote (f). */
  wallHeightFt: number;
  binder: PlasterBinder;
  /** Which lime, when `binder` is `"lime"`. §104.4.6.2 gates rows C1/C2 on
   *  a hydraulic or natural hydraulic binder, so NEAT Type S forfeits them
   *  outright — a sixth independent reason this figure is not designable,
   *  on top of the five that hold whatever the binder is.
   *
   *  ⚠ Building Integrity's own binder is `"type-s-with-pozzolan"`, which
   *  does NOT forfeit the row and does not clearly claim it either: ASTM C1707
   *  calls that blend a *pozzolanic hydraulic lime*, so whether §104.4.6.2
   *  accepts it is a reading for an engineer and not for this module. It says
   *  so, in those words, instead of picking an answer. Nothing depends on the
   *  outcome, because the five reasons above are each sufficient alone.
   *
   *  Ignored for any other binder. ⚠ Defaults to NEAT Type S rather than to
   *  BI's actual binder, on purpose: a caller that forgets to say gets the
   *  strictest answer rather than the flattering one. */
  limeBinder?: LimePlasterBinder;
  /** True for wind, which footnote (h) permits a 40% increase for. Seismic
   *  takes the tabulated value with no increase. */
  forWind?: boolean;
}

export interface PlasterShearIndicatorResult {
  /** ⚠ ALWAYS false for a BI panel. Present so a caller must look at it. */
  applicable: false;
  /** The table row this figure came from, or null when the binder has no row. */
  row: PlasterShearReferenceRow | null;
  /** Indicative allowable shear per foot after the aspect-ratio and wind
   *  adjustments, or null when there is no row. */
  indicativePlf: number | null;
  /** indicativePlf x wallLengthFt, or null. */
  indicativeTotalLb: number | null;
  /** The aspect-ratio factor applied: 1 at 1:1 or better, 0.5 at 2:1,
   *  linearly interpolated between, and null above 2:1 where the table stops. */
  aspectRatioFactor: number | null;
  /** True when `row` is a lime row the binder is **definitely** not allowed
   *  to claim (§104.4.6.2) — i.e. neat Type S. ⚠ False does NOT mean
   *  claimable: for BI's pozzolan-amended Type S it means *unresolved*, and
   *  `binderGateUnresolved` says which of the two a false is. `indicativePlf`
   *  is the row's own figure either way — this module reports what the
   *  table says and why it is not yours, and blanking the number would hide
   *  the comparison Tommy asked for rather than qualify it. */
  rowForfeitedByBinder: boolean;
  /** True when the binder is a pozzolan-amended Type S on a lime row: ASTM
   *  C1707 calls that a pozzolanic hydraulic lime, so §104.4.6.2 may well be
   *  satisfied, and nobody here is qualified to say it is. Reported as an
   *  open reading rather than as a reason, because an uncertain item listed
   *  among five certain ones weakens all six. */
  binderGateUnresolved: boolean;
  /** Every reason this number must not be designed to. Never empty. */
  inapplicabilityReasons: string[];
}

/**
 * Footnote (f): full value at an aspect ratio (height:length) of 1:1 or
 * better, 50% at 2:1, linear interpolation between, and **the table does not
 * extend past 2:1** — above that it returns null rather than extrapolating.
 *
 * ⚠ Aspect ratio here is HEIGHT over LENGTH. A long low wall is the good
 * case; a narrow tall pier is the penalised one.
 */
export function plasterShearAspectRatioFactor(
  wallLengthFt: number,
  wallHeightFt: number,
): number | null {
  if (!(wallLengthFt > 0) || !(wallHeightFt > 0)) return null;
  const ratio = wallHeightFt / wallLengthFt;
  if (ratio <= 1) return 1;
  if (ratio > 2) return null;
  // Linear between (1 -> 1.0) and (2 -> 0.5).
  return 1 - (ratio - 1) * (1 - plasterShearAspectRatio2to1Factor);
}

/** The stiffest row available for a binder — the table gives several per
 *  binder and they differ only by mesh and fastening. */
function bestRowFor(binder: PlasterBinder): PlasterShearReferenceRow | null {
  const rows = plasterShearReferenceRows.filter((r) => r.binder === binder);
  if (rows.length === 0) return null;
  return rows.reduce((a, b) => (b.allowableShearPlf > a.allowableShearPlf ? b : a));
}

export function plasterShearIndicator(
  input: PlasterShearIndicatorInput,
): PlasterShearIndicatorResult {
  const { wallLengthFt, wallHeightFt, binder, limeBinder = "type-s-hydrated", forWind = false } = input;
  const row = bestRowFor(binder);
  const aspectRatioFactor = plasterShearAspectRatioFactor(wallLengthFt, wallHeightFt);

  /* ⚠ These are not boilerplate. Each one is an independent reason the table
     does not describe a BI panel, and any ONE of them is sufficient. They are
     stated in full on every result so the number can never travel without
     them — a figure like "20,250 lb" copied into an email with the caveats
     left behind is exactly the failure this guards against. */
  const inapplicabilityReasons = [
    "Table 106.16 describes a site-plastered straw-BALE wall. A Building Integrity panel is a stud-framed, straw-filled panel, which the table does not cover.",
    "The table's mechanism is a monolithic BALE CORE transferring shear between two plaster skins bonded directly to the straw. A Building Integrity panel has no such core: it is stud-framed, so in-plane load goes through the studs and their fasteners, not through the straw. ⚠ Corrected 2026-11-29 from his own film, which says the opposite of what this reason used to say: the plaster keys DIRECTLY INTO THE STRAW over most of the face (\"I'm basically using the panelized straw bales that I have as the key for the majority of where the plaster is going to go\"), with tar paper and fibre lath on stainless staples only OVER THE STUDS. So the membrane is not what rules the table out — the framing is.",
    "The table requires mesh running continuous from sill plate to top plate, or lapped at least 8 inches (§106.10.1), stapled at 2in o.c. to the top plate and 4in at the sill. A pre-plastered panel's mesh stops at the panel edge inside cured plaster and cannot lap.",
    "Both faces must be plastered to the tabulated thickness; the table has no single-skin row.",
    "No Building Integrity panel has been tested against this table.",
  ];
  if (aspectRatioFactor === null && wallLengthFt > 0 && wallHeightFt > 0) {
    inapplicabilityReasons.push(
      `This wall's aspect ratio is ${(wallHeightFt / wallLengthFt).toFixed(2)}:1, beyond the 2:1 limit of footnote (f), so the table gives no value at all — it is not extrapolated.`,
    );
  }
  if (row === null) {
    inapplicabilityReasons.push(`Table 106.16 has no row for a ${binder} binder.`);
  }
  /* The SIXTH reason, and the only one that depends on a material choice
     rather than on how a BI panel is built. It is stated on top of the five
     above, never instead of them: whatever the binder, the other five would
     still each be sufficient on their own.

     ⚠ It fires for NEAT Type S only. Building Integrity's own binder is
     Type S WITH A POZZOLAN, which ASTM C1707 specifies as a pozzolanic
     hydraulic lime — so the gate may well be met, and this module reports
     that as unresolved rather than claiming either way. An uncertain reason
     listed beside five certain ones makes the whole list read as softer than
     it is, so the uncertainty travels in its own field and its own sentence. */
  const isLimeRow = row !== null && binder === "lime";
  const rowForfeitedByBinder = isLimeRow && limeBinder === "type-s-hydrated";
  const binderGateUnresolved = isLimeRow && limeBinder === "type-s-with-pozzolan";
  if (rowForfeitedByBinder) {
    inapplicabilityReasons.push(
      "IRC Appendix S §104.4.6.2 requires \"a binder comprised of hydraulic or natural hydraulic lime\" for lime " +
        "plaster on a structural strawbale wall. This project's binder is neat Type S hydrated lime, which " +
        "§104.4.6.1 permits as lime plaster but not as a structural one — so this row could not be claimed " +
        "even if every other condition above were met.",
    );
  }
  if (binderGateUnresolved) {
    inapplicabilityReasons.push(
      "One thing this list does NOT claim: that §104.4.6.2's requirement of \"a binder comprised of hydraulic or " +
        "natural hydraulic lime\" is unmet. Building Integrity mixes a pozzolan into Type S, and ASTM C1707 " +
        "specifies that blend as a pozzolanic hydraulic lime, so the gate may well be satisfied. It is an open " +
        "reading for an engineer. Nothing above depends on the answer — each of the five reasons is sufficient " +
        "on its own — and the proportion BI actually uses is not recorded anywhere in this app.",
    );
  }

  const indicativePlf =
    row === null || aspectRatioFactor === null
      ? null
      : row.allowableShearPlf * aspectRatioFactor * (forWind ? plasterShearWindIncreaseFactor : 1);

  return {
    applicable: false,
    row,
    indicativePlf,
    indicativeTotalLb: indicativePlf === null ? null : indicativePlf * wallLengthFt,
    aspectRatioFactor,
    rowForfeitedByBinder,
    binderGateUnresolved,
    inapplicabilityReasons,
  };
}
