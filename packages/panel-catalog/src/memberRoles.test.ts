import { describe, expect, it } from "vitest";
import type { MemberRole } from "./componentSchema";
import {
  MEMBER_ROLES_IN_BUILD_ORDER,
  MEMBER_ROLE_LABEL,
  membersWithoutRoles,
} from "./memberRoles";
import { buildBracedPanelMembers } from "./bracedPanelMembers";
import { buildGablePanelMembers } from "./gablePanelMembers";

describe("the member-role layer list", () => {
  it("⚠ the ordered list and the label map cover exactly the same roles", () => {
    /* A tenth role added to the union must reach BOTH, or a layer switch for
       it silently never appears and its label reads `undefined` on a cut
       list. Compared as sets so the order itself is free to be a decision. */
    expect([...MEMBER_ROLES_IN_BUILD_ORDER].sort()).toEqual(Object.keys(MEMBER_ROLE_LABEL).sort());
  });

  it("every label is distinct — two layers must not wear one name", () => {
    const labels = Object.values(MEMBER_ROLE_LABEL);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("⚠ every role in the union has a label, by exhaustive assignment", () => {
    /* A compile-time check as well as a runtime one: `Record<MemberRole, …>`
       on the map means a new role fails `tsc` here rather than rendering a
       switch with no words on it. */
    const everyRole: MemberRole[] = [...MEMBER_ROLES_IN_BUILD_ORDER];
    for (const role of everyRole) expect(MEMBER_ROLE_LABEL[role].length).toBeGreaterThan(0);
  });
});

describe("membersWithoutRoles", () => {
  const braced = buildBracedPanelMembers(48, 15.5, 96, false, "chevron", false);
  const gable = buildGablePanelMembers(39.75, 15.5, 9.369, 18.738, false, undefined, 3.653);

  it("⚠ an empty set returns the SAME ARRAY — identity in, identity out", () => {
    /* Not just equal: the same object. Callers memoise geometry on this
       array, and "no layer hidden" has to be provably the app as it was. */
    expect(membersWithoutRoles(braced, new Set())).toBe(braced);
    expect(membersWithoutRoles(gable, new Set())).toBe(gable);
  });

  it("hiding one role drops exactly that role's members and keeps the rest in order", () => {
    for (const role of MEMBER_ROLES_IN_BUILD_ORDER) {
      for (const [label, members] of [
        ["braced", braced],
        ["gable", gable],
      ] as [string, typeof braced][]) {
        const kept = membersWithoutRoles(members, new Set([role]));
        expect(kept.some((m) => m.role === role), `${label}/${role}`).toBe(false);
        expect(kept, `${label}/${role}`).toEqual(members.filter((m) => m.role !== role));
        expect(kept.length + members.filter((m) => m.role === role).length).toBe(members.length);
      }
    }
  });

  it("⚠ hiding EVERY role leaves nothing — no member escapes the filter", () => {
    /* The real check behind this one: every member a builder emits carries a
       role in the union. A member with some other role would survive here
       and its layer switch would appear to do nothing. */
    expect(membersWithoutRoles(braced, new Set(MEMBER_ROLES_IN_BUILD_ORDER))).toEqual([]);
    expect(membersWithoutRoles(gable, new Set(MEMBER_ROLES_IN_BUILD_ORDER))).toEqual([]);
  });

  it("the panel's own members are untouched — the filter copies, it does not mutate", () => {
    const before = braced.length;
    membersWithoutRoles(braced, new Set(["skin"]));
    expect(braced.length).toBe(before);
  });
});
