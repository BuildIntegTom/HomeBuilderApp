import type { MemberRole, PanelMember } from "./componentSchema";

/**
 * ⚠⚠ **ONE NAME PER MEMBER ROLE, for the cut list AND for the 3D layer
 * switches — Tommy, 2026-12-07:**
 *
 * > *"It would be nice to turn on and off each layer for visualization. I'd
 * > like that to be baked in."*
 *
 * This map lived inside `panelCutList.ts` as a private `ROLE_LABEL` until the
 * layer switches needed the same words. It moved here rather than being
 * copied, because this repo's own recurring lesson is that two labels for one
 * thing drift: a switch reading *"Plywood"* beside a cut list reading
 * *"Skin"* is two names for one board, and a crew reads both documents.
 *
 * ⚠ **The strings are unchanged from the cut list's own.** Every value here
 * is byte-identical to what `panelCutList` has printed since it was written,
 * so no shop drawing's wording moves with this.
 */
export const MEMBER_ROLE_LABEL: Record<MemberRole, string> = {
  plate: "Plate",
  stud: "Stud",
  jack_stud: "Jack Stud",
  girt: "Girt Bar",
  girt_web: "Girt Web",
  nailer: "Nailer",
  brace: "Brace",
  blocking: "Blocking",
  skin: "Skin",
};

/**
 * Every role, in the order a builder meets them — the cut list's own
 * `ROLE_PRIORITY` order, so a layer switch list and a cut list read down the
 * page in the same sequence.
 *
 * ⚠ Not derived from `Object.keys(MEMBER_ROLE_LABEL)`: a map's key order is an
 * implementation detail of however it was written, and this order is a
 * decision. `memberRoles.test.ts` pins that the two cover the same set, so a
 * tenth role cannot be added to one and forgotten in the other.
 */
export const MEMBER_ROLES_IN_BUILD_ORDER: readonly MemberRole[] = [
  "plate",
  "stud",
  "jack_stud",
  "girt",
  "girt_web",
  "nailer",
  "brace",
  "blocking",
  "skin",
];

/**
 * The members left once the given roles are switched off.
 *
 * ⚠ **An empty set returns the SAME ARRAY, not a copy**, and that is load
 * bearing rather than a micro-optimisation: `PanelMembersGroup` derives the
 * straw-fill box from its member list with a `useMemo` keyed on that array, as
 * do several callers, and handing them a fresh array every render would
 * rebuild geometry for every board in the building on every frame. Identity in
 * = identity out is also what makes "no layer hidden" provably identical to
 * the app before layer switches existed.
 *
 * ⚠ **A role is hidden for DRAWING ONLY.** Nothing that counts, prices,
 * weighs, cut-lists or exports goes through here — those read the assemblies
 * on the export seam (`projectExportAssemblies`), which this cannot reach. A
 * switch that quietly changed a price would be a far worse bug than a switch
 * that did nothing, so the filter deliberately lives at the mesh, one step
 * before the GPU, and nowhere upstream of it.
 */
/**
 * ⚠ **ONE module-level empty set — "no layer hidden".**
 *
 * It lives in the catalogue rather than beside the React context that reads
 * it for one concrete reason: `page.tsx` needs the same constant for its
 * initial state, and `Building3DView` (with three.js behind it) is
 * deliberately a `dynamic(..., { ssr: false })` import there. Reaching into
 * that module for a constant would pull the whole 3D bundle into the first
 * load to say nothing at all.
 *
 * A shared constant and not `new Set()` per render: it is a context value and
 * a memo dependency inside every panel in the building, so a fresh empty set
 * each render would invalidate all of them to say the same nothing.
 */
export const HIDDEN_MEMBER_ROLES_NONE: ReadonlySet<MemberRole> = new Set();

export function membersWithoutRoles(
  members: PanelMember[],
  hiddenRoles: ReadonlySet<MemberRole>,
): PanelMember[] {
  if (hiddenRoles.size === 0) return members;
  return members.filter((m) => !hiddenRoles.has(m.role));
}
