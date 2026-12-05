import { describe, expect, it } from "vitest";

import { fastenerSpacingTable, fastenerTableStatus } from "./data";

/**
 * ⚠ **His two statements, pinned.**
 *
 * > *"typically we are doing every 16" of 5/16" 4" grk structural screws on
 * > the outside of the panel and 2' on the inside."* — 2026-11-18
 *
 * > *"might as well just have jack studs also get big screws. just the one
 * > schedule."* — 2026-11-19
 *
 * The first moved the two panel-to-panel rows off `pending-BI-confirmation`.
 * The second moved the jack stud onto the SAME schedule, settling a clash the
 * Reference Points page found the day before: his own 2x T25 #9 every 6in was
 * the only rule the app counted, while this table quoted a GRK for the same
 * joint and nothing counted it. These tests exist so a later edit cannot
 * quietly take any of that back, and so the remaining five rows cannot drift
 * onto `confirmed` without somebody saying who confirmed them.
 */
describe("the fastener schedule's per-row provenance", () => {
  it("gives every row a status", () => {
    expect(fastenerSpacingTable.length).toBeGreaterThan(0);
    for (const row of fastenerSpacingTable) {
      expect(row.status, row.connection).toMatch(/^(confirmed|pending-BI-confirmation)$/);
    }
  });

  it("⚠ confirms EXACTLY the four rows Tommy stated himself", () => {
    /* ⚠ WAS THREE until 2026-12-04. The roof truss screw row joined them when
       he named the screw ("the 6in orange like t45 simpson orange ones") and
       then confirmed its drive ("It's the T30."), which together identify
       Simpson's Strong-Drive SDWC. This list is exhaustive ON PURPOSE: a row
       drifting onto `confirmed` without somebody saying who confirmed it is
       the whole failure this file exists to catch, so adding one has to be a
       deliberate edit here and not a silently passing filter. */
    const confirmed = fastenerSpacingTable.filter((r) => r.status === "confirmed").map((r) => r.connection);
    expect(confirmed.sort()).toEqual([
      "Jack stud to panel",
      "Panel to panel, exterior",
      "Panel to panel, interior",
      "Roof panel to ridge beam, at each seam",
    ]);
  });

  it("⚠ puts the jack stud on THE ONE SCHEDULE — the same screw, the same spacings", () => {
    /* "just the one schedule." A jack-stud row that drifted back to its own
       spacing, or to its own fastener, would recreate the clash he settled. */
    const jack = fastenerSpacingTable.find((r) => r.connection === "Jack stud to panel")!;
    const exterior = fastenerSpacingTable.find((r) => r.connection === "Panel to panel, exterior")!;
    expect(jack.fastener).toBe(exterior.fastener);
    expect(jack.spacing).toContain('16"');
    expect(jack.spacing).toContain('24"');
    /* ⚠ And the note must record WHAT IT SUPERSEDED. A row that simply reads
       "16/24, confirmed" loses the fact that the shop was told something else
       until 2026-11-19. */
    expect(jack.note).toContain("SUPERSEDES");
    expect(jack.note).toContain("T25 #9");
    expect(jack.note).toContain("just the one schedule");
  });

  it("⚠ records that a jack stud is a WEAKER connection at the same spacing", () => {
    /* Its side member is 3/4in plywood, not the 1 1/2in a panel-to-panel seam
       presents, so ESR-2442 Table 3's 3/4in row applies rather than its
       1 1/2in row. Identical schedule, different capacity per screw — the
       kind of thing a reader would otherwise assume away. */
    const jack = fastenerSpacingTable.find((r) => r.connection === "Jack stud to panel")!;
    expect(jack.note).toContain("3/4in plywood");
    expect(jack.note).toContain("ESR-2442");
  });

  it("holds his two spacings exactly: 16in outside, 24in inside", () => {
    const exterior = fastenerSpacingTable.find((r) => r.connection === "Panel to panel, exterior");
    const interior = fastenerSpacingTable.find((r) => r.connection === "Panel to panel, interior");
    expect(exterior?.spacing).toContain('16"');
    expect(interior?.spacing).toContain('24"');
    /* Both are the same screw, which is the half of his sentence that is easy
       to drop: one fastener at two spacings, not two fasteners. */
    expect(exterior?.fastener).toBe(interior?.fastener);
    expect(exterior?.fastener).toContain('5/16"x4"');
  });

  it("⚠ cites him in every confirmed row's note, so nothing reads as confirmed by nobody", () => {
    for (const row of fastenerSpacingTable.filter((r) => r.status === "confirmed")) {
      expect(row.note, row.connection).toBeDefined();
      /* A date and a quotation. Which statement differs by row. ⚠ The date
         window had to widen on 2026-12-04: the truss screw row is confirmed on
         two messages, 2026-11-20 for the schedule and 2026-12-04 for the screw
         itself, so a regex pinned to 2026-11-18/19 excluded it. Widened to the
         three dates that actually confirm something rather than to \d{4}-\d\d-\d\d,
         which would accept any date at all and stop being a provenance check. */
      expect(row.note!, row.connection).toMatch(/2026-11-1[89]|2026-12-04/);
      expect(row.note!, row.connection).toMatch(
        /typically we are doing|just the one schedule|It's the T30/,
      );
    }
  });

  it("⚠ the exterior row no longer claims 16in is unattributed", () => {
    /* It used to read "Building Integrity's resolved value — NFW's own two
       source docs conflicted at 6" vs 18"", i.e. a number carried without his
       having said it. He has now said it, and the note records both. */
    const exterior = fastenerSpacingTable.find((r) => r.connection === "Panel to panel, exterior")!;
    expect(exterior.note).toContain("SETTLES");
    expect(exterior.note).toContain('6" vs 18"');
  });

  it("⚠ leaves the table-wide status PENDING, because five rows still are", () => {
    expect(fastenerTableStatus.status).toBe("pending-BI-confirmation");
    const pending = fastenerSpacingTable.filter((r) => r.status === "pending-BI-confirmation");
    /* ⚠ WAS length - 3. The roof truss screw row moved to `confirmed` on
       2026-12-04 — he named the screw and then confirmed its drive — so four
       rows are his in full now rather than three. */
    expect(pending).toHaveLength(fastenerSpacingTable.length - 4);
    /* ⚠ Was "Five of the eight". Three roof rows arrived on 2026-11-20, so
       the count moved and a stale count in a status note is exactly what
       this file exists to stop. */
    expect(fastenerTableStatus.note).toContain("Seven of the eleven");
    /* ⚠⚠ AND THE SECOND HALF OF THIS ASSERTION WENT STALE ITSELF, which is
       this file's own defect one level up. It pinned "the COUNT does not" —
       the note's claim that a roof panel's screws were scheduled but never
       counted. That stopped being true on 2026-12-04: the count reaches both
       roof sheets and the project Fasteners table, and the screw itself is
       weighed. So the assertion is re-pinned on what is true now, and the
       stale phrase is asserted ABSENT rather than just unmentioned — a test
       that only checks for new text lets the old claim sit beside it. */
    expect(fastenerTableStatus.note).not.toContain("the COUNT does not");
    expect(fastenerTableStatus.note).toContain("no COUNT until 2026-12-04");
    expect(fastenerTableStatus.note).toContain("A FLOOR panel still reports fasteners as unmodeled");
  });

  it("⚠ the table-wide note says no row is tied to a LOAD", () => {
    /* The thing a reader is most likely to assume from a confirmed spacing.
       Phase 2 of the roof-bracing item is what changes this. */
    expect(fastenerTableStatus.note).toContain("not a figure derived from a force");
    /* ⚠ ...but it must now also point at the capacity that DOES exist, or a
       reader would conclude the app still knows nothing about loads. */
    expect(fastenerTableStatus.note).toContain("ESR-2442");
  });

  it("✅ THE ROOF HAS A SCHEDULE NOW — and this test is why the page got corrected", () => {
    /* ⚠ This assertion was INVERTED, not deleted, and it did exactly the job
       it was written for. It used to read `expect(roofRows).toEqual([])` with
       the note: "it will fail the day a roof row is added, which is exactly
       when the page's wording needs revisiting."

       It failed on 2026-11-20 when Tommy gave the roof its first schedule, and
       the revisiting it forced was real: `gap-roof` on the Reference Points
       page still said "THE SCHEDULE HAS NO ROOF ROW AT ALL", which had just
       become false. That gap is now narrowed to the eave. A reminder that
       fires once and gets inverted is a reminder that worked. */
    const roofRows = fastenerSpacingTable.filter((r) => /roof|ridge|rafter/i.test(r.connection));
    expect(roofRows).toHaveLength(3);
    expect(roofRows.map((r) => r.connection).sort()).toEqual([
      "Ridge beam triangle cap to beam",
      "Roof panel to ridge beam, at each seam",
      "Roof panel to roof panel, all seams",
    ]);
  });

  it("⚠ every still-PENDING roof row names the one number it waits on", () => {
    /* The rule in each of the three is Tommy's own, first-hand, 2026-11-20 —
       so these are not the same kind of pending as the five NFW rows nobody
       has ever confirmed. Each note has to make that distinction itself,
       because the `status` tag cannot. */
    const roofRows = fastenerSpacingTable.filter((r) => /roof|ridge/i.test(r.connection));
    /* ⚠ TWO OF THE THREE, as of 2026-12-04. The truss screw row left the
       pending set that day — its missing number was the screw, he supplied it,
       and no amount of note-writing keeps a row pending once the thing it was
       waiting for arrives. The OTHER two are still waiting on a screw size, so
       the claim in this test's title still has rows to be true of. */
    const stillPending = roofRows.filter((r) => r.status === "pending-BI-confirmation");
    expect(stillPending).toHaveLength(roofRows.length - 1);
    for (const row of stillPending) {
      /* ⚠ AND IT IS NOT THE SAME NUMBER FOR BOTH, which the old title got
         wrong by saying "its screw SIZE" of all three. The roof-seam row waits
         on a SIZE; the ridge cap waits on a LENGTH — `scheduleCapacity.ts`
         refuses those two with different reasons (`size-not-stated` against
         `length-not-stated`) for exactly that reason. So this asserts that the
         row names A missing dimension, not that it names the same one. */
      expect(row.note, row.connection).toMatch(/SIZE|LENGTH|length/);
    }
    for (const row of roofRows) {
      expect(row.note).toContain("2026-11-20");
      /* It must quote him, so the rule's provenance is on the row itself. */
      expect(row.note).toMatch(/Tommy, 2026-11-20/);
    }
    /* ⚠ And the one that matters most must carry his uplift instruction,
       because it is the only place a reader learns WHY the screw has to reach
       the beam rather than stopping in the cap. */
    const truss = roofRows.find((r) => r.connection.includes("at each seam"))!;
    expect(truss.note).toContain("3/4in at 4:12");
    expect(truss.note).toContain("NDS 12.2.3");
  });
});
