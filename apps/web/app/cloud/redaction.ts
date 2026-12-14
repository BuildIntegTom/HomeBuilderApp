// TYPE-ONLY, deliberately: `projectFile.ts` imports MONEY_STATE_KEYS from here
// for its redacted parse path, and a type import is erased, so the two files do
// not form a runtime cycle.
import type { ProjectState } from "../projectFile";

/**
 * Which fields of a saved document are another company's money — decision 21's
 * "tested against `ProjectState`'s own key list", Stage 4.
 *
 * THE POINT OF THIS FILE IS THAT IT DOES NOT REDACT ANYTHING. The redactor runs
 * in the database (`browse_redact`, migration 0009) because the publishable key
 * ships in the browser bundle, so anything RLS will serve, PostgREST will serve
 * directly; a TypeScript redactor could simply be gone around. What lives here
 * is the CLASSIFICATION — the list the database's seed row must agree with —
 * and the shape of the marker the database adds in place of what it removed.
 *
 * THREE LAYERS, AND WHAT EACH ONE CATCHES (spec, "The TypeScript side"):
 *
 *   (a) `MONEY_CLASSIFICATION` is exhaustive over `keyof ProjectState` by type.
 *       Add a field to `ProjectState` and forget to classify it and `tsc
 *       --noEmit` FAILS, naming the missing key. A silently unclassified new
 *       field is how the first leak would happen, so the compiler is the gate,
 *       not a test that someone could skip.
 *   (b) `redaction.test.ts` serializes a real project and asserts every runtime
 *       key of `serializeProject(state).state` appears here — drift the type
 *       cannot see.
 *   (c) `redaction.test.ts` reads `0009_stage4_browsing.sql` and asserts its
 *       seeded paths for `PROJECT_FILE_VERSION` are exactly the keys classified
 *       `money` here. So a new money field fails (a); classifying it without
 *       seeding it fails (c); and a schema version with no seed row at all is
 *       asserted to be absent — which is the state that makes the database
 *       refuse to serve it rather than serve it unredacted.
 *
 * WHAT IS NOT HERE, AND WHY. `shippingRatePerMile`, the four `plaster*Price*`,
 * `steelMeshPricePerSqFt` and `plasterLaborRatePerHour` are dollars, but they
 * are `useState` in `page.tsx` and are NOT in `ProjectState`, so they are not in
 * the document and there is nothing to redact. THE DAY THEY ARE ADDED TO
 * `ProjectState` THEY BECOME MONEY, and (a) is what will force that decision:
 * the build will not compile until each one is classified. The browse path says
 * so in words meanwhile — see `viewerOwnDefaultsNote` in `browseDisplay.ts`.
 *
 * The catalog list rates (`priceRates.*`) are the app's own arithmetic, in the
 * app's own code, and are not hidden from anyone (decision 21's own note).
 */
export type MoneyClassification = "money" | "not-money";

/**
 * `satisfies` rather than a type annotation on purpose: it enforces
 * exhaustiveness over `keyof ProjectState` (a missing or misspelled key fails
 * the build, by name) while keeping the literal values, so `MoneyStateKey`
 * below can be derived from it instead of restated.
 */
export const MONEY_CLASSIFICATION = {
  /* --- the one money field ------------------------------------------------
     Renamed from `priceModifier` at schema version 26, when the 1.3x markup
     was replaced by a dollars-per-square-foot rate. Still exactly ONE money
     field, which is what keeps this whole surface small.

     ⚠ THE RENAME CHANGES THE DOTTED PATH THE DATABASE'S MARKER NAMES.
     `browse_schema_redaction` is seeded per schema version, and v25's row
     names `state.priceModifier`; a v26 document needs its own row naming
     `state.pricePerSqFt` before it can be browsed at all. That is a migration
     to paste, not a code change, and until it is pasted the browse path fails
     CLOSED (0A000 -> 422) rather than serving a document unredacted — which
     is the behaviour that was designed for exactly this moment. */
  pricePerSqFt: "money",

  // --- everything else, said explicitly rather than by default --------------
  editorTab: "not-money",
  viewMode: "not-money",
  shapeTool: "not-money",
  footprint: "not-money",
  isBumpedOut: "not-money",
  primaryCornerIds: "not-money",
  offsetPx: "not-money",
  baseWallSlots: "not-money",
  leastAccessibleCorner: "not-money",
  standardWidthIn: "not-money",
  thicknessIn: "not-money",
  densityLbFt3: "not-money",
  wallHeightFt: "not-money",
  maxPanelHeightIn: "not-money",
  includeNailer: "not-money",
  girtStyle: "not-money",
  checkedInteriorIds: "not-money",
  checkedRoofInteriorIds: "not-money",
  checkedRoofExteriorIds: "not-money",
  checkedExteriorIds: "not-money",
  season: "not-money",
  seismicZone: "not-money",
  foundationTypeId: "not-money",
  pierSpacingFt: "not-money",
  // A design input, and decision 12 already accepted that a browsing company
  // sees which client and place a project is for.
  zipCode: "not-money",
  // Already ignored on a cloud open (Roles, 9): the viewer's own toggle wins.
  role: "not-money",
  unitSystem: "not-money",
  floorSystemId: "not-money",
  perpendicular2x4Enabled: "not-money",
  baleFoundationTopDepthIn: "not-money",
  baleFoundationBottomDepthIn: "not-money",
  baleFoundationGapIn: "not-money",
  baleFoundationFieldSpacingIn: "not-money",
  floorBottomSkinEnabled: "not-money",
  roofSystemTypeId: "not-money",
  roofProfileType: "not-money",
  roofProfilePointHeightsFt: "not-money",
  gableProfilePositionsInByWallId: "not-money",
  gableWindowAnchorsByWallId: "not-money",
  maxGablePanelHeightIn: "not-money",
  trussPlateInsetIn: "not-money",
  heelHeightIn: "not-money",
  roofBearingAnchorMode: "not-money",
  boxBeamCoverageByWallId: "not-money",
  boxBeamSizeId: "not-money",
  midWallBeamsByStoryAndWallId: "not-money",
  // Smearforn Stage 2b. Slot indices, a height and an id — geometry, no
  // price anywhere in it, exactly like the Mid-Wall Bond Beam record above
  // that it mirrors.
  spanningHeadersByStoryAndWallId: "not-money",
  roofCatcherBeamOffsetIn: "not-money",
  roofCatcherBeamShape: "not-money",
  octagonRingDiameterFt: "not-money",
  roofTrussCategory: "not-money",
  selectedClassicTrussId: "not-money",
  highPerfTrussTypeId: "not-money",
  highPerfTrussCavityDepthIn: "not-money",
  highPerfTrussBearingShapeId: "not-money",
  roofTrussSpacingIn: "not-money",
  roofTrussDoublingStrategy: "not-money",
  gableEndWallIds: "not-money",
  gableStructuralPanelWallIds: "not-money",
  stories: "not-money",
  panelizationType: "not-money",
  timberFrameCurtainPanelType: "not-money",
  timberFrameCurtainWidthIn: "not-money",
  nailerOffsetIn: "not-money",
  squareBaleStudConfig: "not-money",
  bracingStyle: "not-money",
  bracedStateSeeded: "not-money",
  projectName: "not-money",
  wallsEnabled: "not-money",
  floorsEnabled: "not-money",
  roofEnabled: "not-money",
  foundationEnabled: "not-money",
  /* ⚠ **A SCOPE, NOT A PRICE** — the same reading the four above get. It
     moves the total (a suppressed opening takes its spanning header's shop
     item with it), but this map classifies what the VALUE IS, not what it
     affects: a boolean saying whether this project sells windows is something
     a client should see, and redacting it would hide the scope their own
     quote was written against. */
  openingsEnabled: "not-money",
  /* A list of wall ids. It MOVES the price, but it is not itself a price, and
     a client reading a redacted share needs to know which faces are theirs. */
  excludedWallIds: "not-money",
  wallRunStopsByWallId: "not-money",
  // Smearforn Stage 3's opening memory: the window/door/column reservations a
  // wall's unbuilt span swallowed, held so un-stopping brings them back. A
  // width, a height, a sill height and a slot ordinal — a remembered window
  // is geometry, and there is no price anywhere in it. Its absence from a
  // redacted document costs a browsing company nothing it was entitled to.
  unbuiltOpeningsByStoryAndWallId: "not-money",
  /* Panel geometry set aside by a run stop — widths and types, no price. */
  stoppedSlotsByStoryAndWallId: "not-money",
  wallReviewNotes: "not-money",
  // REPANELIZE R0. Panel widths, thickness, corner width, bracing spacing and
  // the least-accessible corner — the settings a tiling was produced under.
  // Geometry and fabrication rules throughout; there is no price in it, and
  // none of it is derivable into one. A browsing company seeing it learns how
  // the walls were panelized, which the panel layout already tells them.
  tilingBasis: "not-money",
  gableEndsFullHeight: "not-money",
  roofCutToFootprint: "not-money",
  ringRoofPitchIn12: "not-money",
  wallBracePattern: "not-money",
  /* A permanent project id and a set of opaque join keys. Neither is a price
     and neither names a client — which is the point of the Tip4urTime export
     being panel data only, so a sync link can serve it later. */
  /* A framing choice, not a price. */
  jackStudConfig: "not-money",
  tip4urTimeProjectId: "not-money",
  tip4urTimePanelCodes: "not-money",
  /* A date, not a price. */
  panelNumbersIssuedAt: "not-money",
} as const satisfies Record<keyof ProjectState, MoneyClassification>;

/** The keys classified `money`, as a literal union. Derived, never restated. */
export type MoneyStateKey = {
  [K in keyof typeof MONEY_CLASSIFICATION]: (typeof MONEY_CLASSIFICATION)[K] extends "money" ? K : never;
}[keyof typeof MONEY_CLASSIFICATION];

/**
 * Compile-time: every money field must be a NUMBER, because `NaN` is how the
 * redacted parse path poisons it (a visible `$NaN` beats a plausible 1.0 or
 * 1.3 — spec, "What the client does with a redacted document"). A money field
 * of some other type would need its own decision about what the gap looks
 * like, and this line is what forces that conversation instead of letting
 * `NaN` be assigned to a string.
 */
type MoneyFieldsAreNumbers = ProjectState[MoneyStateKey] extends number ? true : never;
const _moneyFieldsAreNumbers: MoneyFieldsAreNumbers = true;
void _moneyFieldsAreNumbers;

/** Sorted, so every comparison against the migration and the marker is stable. */
export const MONEY_STATE_KEYS: readonly MoneyStateKey[] = (Object.keys(MONEY_CLASSIFICATION) as (keyof typeof MONEY_CLASSIFICATION)[])
  .filter((key): key is MoneyStateKey => MONEY_CLASSIFICATION[key] === "money")
  .sort();

/** `["state.pricePerSqFt"]` — the dotted paths the database's marker names
 * for the format the app writes TODAY. For an older document, see the registry
 * below; this constant is the current version's row of it. */
export const MONEY_DOCUMENT_PATHS: readonly string[] = MONEY_STATE_KEYS.map((key) => `state.${key}`);

/**
 * ⚠ **THE MONEY KEY'S NAME IS VERSION-DEPENDENT, AND THIS IS THE REGISTRY.**
 *
 * Until schema version 26 there was one money key with one name in every
 * format, so a single list served every document and `MONEY_DOCUMENT_PATHS`
 * above was the whole story. v26 renamed `priceModifier` to `pricePerSqFt`
 * (a 1.3x multiplier became a dollars-per-square-foot rate), and that broke
 * the assumption in a way worth stating plainly:
 *
 *   **The redactor classifies BY FORMAT, and the database keeps every format
 *   forever**, because a saved version is never migrated in place. So a v25
 *   document's marker says `state.priceModifier` and a v26 document's says
 *   `state.pricePerSqFt`, and BOTH are live at the same time. Checking either
 *   one against a single current list refuses a perfectly good document.
 *
 * Caught by `redaction.test.ts`, which compares the database's own seed rows
 * against this classification — the test exists precisely because an
 * unclassified format had shipped once before (the v24->v25 bump).
 *
 * ⚠ **A version missing from this map FAILS CLOSED**: `moneyStateKeysFor`
 * returns null, every caller refuses, and nothing is served unredacted. That
 * is the same rule the database follows (a schema version with no
 * `browse_schema_redaction` row raises `0A000`), and it is why adding a row
 * here is part of a version bump rather than an afterthought.
 *
 * ⚠ **Old rows are never deleted.** A v24 document saved in 2026 is still
 * servable in 2030; dropping its row would make it unservable, which is the
 * one thing this subsystem must never do.
 */
export const MONEY_STATE_KEYS_BY_SCHEMA_VERSION: Readonly<Record<number, readonly string[]>> = {
  24: ["priceModifier"],
  25: ["priceModifier"],
  26: ["pricePerSqFt"],
};

/** The money keys in a document of this format, or null if this app does not
 * know the format — in which case every caller must refuse. */
export function moneyStateKeysFor(schemaVersion: number): readonly string[] | null {
  return MONEY_STATE_KEYS_BY_SCHEMA_VERSION[schemaVersion] ?? null;
}

/** The dotted paths a marker on a document of this format may name. */
export function moneyDocumentPathsFor(schemaVersion: number): readonly string[] | null {
  const keys = moneyStateKeysFor(schemaVersion);
  return keys === null ? null : keys.map((key) => `state.${key}`);
}

// ---------------------------------------------------------------------------
// The marker the database adds in place of what it removed
// ---------------------------------------------------------------------------

/**
 * The top-level key `browse_redact` writes beside `schemaVersion` / `savedAt` /
 * `state`. Read off PostgreSQL 17.4 rather than assumed:
 *
 *   "redaction": { "schemaVersion": 24,
 *                  "removedPaths": ["state.priceModifier"],
 *                  "reason": "another company's cost information" }
 *
 * `parseProjectFile` reads only `schemaVersion`, `state` and `savedAt`, so an
 * extra top-level key is ignored by it and NO `PROJECT_FILE_VERSION` BUMP IS
 * NEEDED (Open Item 1, as decided).
 */
export const REDACTION_MARKER_KEY = "redaction";

export interface RedactionMarker {
  schemaVersion: number;
  removedPaths: string[];
  reason: string;
}

/**
 * The marker, or null when the document does not carry a well-formed one.
 *
 * Null is the FAIL-CLOSED answer on the browse path: `browse_version` always
 * adds a marker, so a browsed document without one is a fault, and the caller
 * refuses rather than treating it as an ordinary full document. It never
 * invents a marker, and it never trusts a marker's own claim that a path was
 * removed — `parseRedactedProjectFile` checks the path is genuinely absent.
 */
export function readRedactionMarker(document: unknown): RedactionMarker | null {
  if (!document || typeof document !== "object" || Array.isArray(document)) return null;
  const marker = (document as Record<string, unknown>)[REDACTION_MARKER_KEY];
  if (!marker || typeof marker !== "object" || Array.isArray(marker)) return null;
  const record = marker as Record<string, unknown>;
  if (typeof record.schemaVersion !== "number" || !Number.isInteger(record.schemaVersion)) return null;
  if (!Array.isArray(record.removedPaths) || !record.removedPaths.every((p) => typeof p === "string")) return null;
  if (typeof record.reason !== "string") return null;
  return { schemaVersion: record.schemaVersion, removedPaths: record.removedPaths as string[], reason: record.reason };
}

/**
 * Is this dotted path one this app knows how to open a document of THIS FORMAT
 * without? Only the paths the classification calls money for that version are,
 * so a marker claiming `state.zipCode` was removed is refused rather than
 * opened with a hole in the design.
 *
 * ⚠ The version argument is required, and an unknown version answers false
 * for every path — fail closed. Before v26 this function took a path alone,
 * which was correct only while the money key had the same name in every
 * format; see `MONEY_STATE_KEYS_BY_SCHEMA_VERSION`.
 */
export function isRedactablePath(path: string, schemaVersion: number): boolean {
  return moneyDocumentPathsFor(schemaVersion)?.includes(path) ?? false;
}
