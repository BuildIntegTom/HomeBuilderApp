/**
 * ⚠⚠ **WHY A SAFETY GAP CARRIES NO ENGINEERING VALUES.** His own reason,
 * 2026-12-04, and it is the reason rather than a disclaimer:
 *
 * > *"The safety gap is not necessarily for engineering because during install
 * > it may change to 1/2" or even 1/4" or no plywood depending on how tight the
 * > installers can be."*
 *
 * So the part that ships is a best guess at a tolerance nobody can know until
 * the wall is standing. The crew may fit the sheet, rip it thinner, or close the
 * joint and fit none at all — and a capacity figure derived from a board that
 * may not be installed is worse than no figure, because it would be counted.
 *
 * ⚠ **It is also already flanked**: assembled, a gap has the neighbouring
 * panels' own studs hard against both of its faces (his *"when assembled the
 * safety gap should have studs from other panels on either side of it"*), which
 * is both why the sheet needs no framing of its own and why removing it does not
 * leave the wall unsupported there. The load path either side of a gap is two
 * real panels' studs, which ARE counted.
 *
 * This string is the note every sheet, log entry and export row quoting the
 * exclusion reads, so there is one wording of it.
 *
 * ⚠⚠ **IT LIVES IN ITS OWN MODULE WITH NO IMPORTS, AND THAT IS LOAD
 * ORDER RATHER THAN TIDINESS.** `data.ts` reads it at MODULE SCOPE, inside the
 * `panelTypes` array; `safetyGapMembers.ts` imports `panelMemberHelpers`, which
 * imports `data.ts`. Declaring it there would close the cycle
 * `data -> safetyGapMembers -> panelMemberHelpers -> data` and the catalog
 * entry would evaluate against `undefined` — the same family as the
 * `PLATE_2X4_THICKNESS_IN` before-initialization crash AGENTS.md records, which
 * `tsc`, `vitest` and lint all pass through while the dev server answers 500.
 */
export const SAFETY_GAP_NO_ENGINEERING_NOTE =
  "No engineering values — not bearing, not shear, not in the panel count. A safety gap is a " +
  "dimensional-tolerance buffer, and on site it may end up 3/4in, 1/2in, 1/4in or no plywood at all " +
  "depending on how tight the installers can hold the run, so nothing structural is derived from it. " +
  "Assembled, it has the neighbouring panels' own studs against both faces, and those panels carry the " +
  "load path through it.";
