<!-- BEGIN:nextjs-agent-rules -->
# Checking your work in this app

- **Typecheck BOTH projects.** `npx tsc --noEmit` in `apps/web` does not
  cover `packages/geometry`, which has its own `tsconfig.json`. A signature
  change there was silently accepted by a geometry test file because only
  `apps/web` was checked. Run it in both.
- ⚠⚠⚠ **SOLVED 2026-12-04: THE COMPILER BAILOUT IS THE *STACK*, NOT THE
  HEAP. PASS `--stack-size`. EVERYTHING BELOW THIS BULLET ABOUT MEMORY, FREE
  RAM, HEAP CAPS AND FILE SIZE IS SUPERSEDED** — kept because the reasoning is
  instructive and because it records what was ruled out, but do not spend
  another run on it.

  **The one command that works:**

  ```
  cd apps/web && node --stack-size=8000 --max-old-space-size=12288 ../../node_modules/eslint/bin/eslint.js app/page.tsx -f json
  ```

  Measured on ONE file, `5eba848:apps/web/app/page.tsx` (1,239,965 bytes — the
  exact copy the 2026-11-29 entries below record as returning the full family),
  same heap cap, same machine, within half an hour:

  | `--stack-size` | total | pmm | refs | purity | immutability |
  |---|---|---|---|---|---|
  | default (~1MB) | 43 | **0** | 0 | 0 | 0 |
  | 2000 | **130** | **83** | 2 | 1 | 1 |
  | 8000 | **130** | **83** | 2 | 1 | 1 |
  | 30000 | **130** | **83** | 2 | 1 | 1 |

  ⚠ **That bottom row is not "about right", it is the 2026-11-29 entry's
  figures to the finding** — that entry records this file as *"130 / pmm 83 /
  refs 2 / purity 1 / immutability 1"*. All three stack sizes reproduce all
  five numbers exactly. The gate never degraded; it was being handed the wrong
  resource. And since 2000 works as well as 30000, this is not a knob to tune:
  it is a wall you are either over or under.

  ⚠⚠ **AND IT WORKS ON TODAY'S FILE, WHICH IS THE PART THAT MATTERS.** The
  run above is a historical copy; the same flag was then used for a real gate
  on **`page.tsx` at 1,369,240 bytes** — 100KB past the "~1.26MB wall" the
  entries below declare — against HEAD's own copy in the same chain:

  | rule | HEAD | edited | delta |
  |---|---|---|---|
  | `preserve-manual-memoization` | **91** | **91** | 0 |
  | `refs` | 2 | 2 | 0 |
  | `purity` | 1 | 1 | 0 |
  | `immutability` | 1 | 1 | 0 |
  | `exhaustive-deps` | 11 | 11 | 0 |
  | `no-unused-vars` | 4 | 4 | 0 |
  | `set-state-in-effect` | 3 | 3 | 0 |
  | `no-unescaped-entities` | 15 | 15 | 0 |
  | TOTAL | 128 | 128 | 0 |

  **So there is no size wall at all**, and the first genuine eight-rule zero
  delta since 2026-11-29 is the one recorded in that run. Runtimes 314s and
  466s, stderr the one benign Babel note on each.

  ⚠ **THE NEW BASELINE IS `preserve-manual-memoization` 91, NOT 83** — and
  that difference is the cost of the outage. The count was 83 when the gate
  last worked on 2026-11-29; **eight findings accumulated over the following
  week with nothing measuring them.** Every commit in that window recorded a
  "zero delta" across the four rules that still reported, which was honest and
  was also half a gate. If one of those eight is a real defect, it was
  introduced between 2026-11-29 and 2026-12-04 — worth a look rather than
  re-baselining in silence.

  ✅ **THE LOOK HAPPENED, 2026-12-05. NONE OF THE EIGHT IS A DEFECT, AND THE
  OUTAGE LET IN NO NEW CORRECTNESS FINDING AT ALL.** Measured, not reasoned
  about: `5eba848:apps/web/app/page.tsx` — the 2026-11-29 copy — was written
  back out and linted with `--stack-size=8000`, and each finding's own flagged
  SOURCE LINE was used as its identity so the two runs could be diffed across
  ~2,900 lines of drift. 13 appeared, 5 went, net **+8**, and they are:

  | what | count | reading |
  |---|---|---|
  | `wallSeamStudXs` — a new `useMemo` | +2 | the deck-seam stud work |
  | `jogRoofReviewEntries` — a new `useMemo` | +1 | the bump-in/bump-out roof work |
  | `gableTilesByWallId`'s dep array widened | +1 | `ringRoofPitchIn12` + 2 more added |
  | four loose dep-array lines | +4 | `gableEaveHeightIn`, `stories`, `defaultBracePattern`, `defaultBracedMirrored` |
  | three `}, [… roofBearingModel]);` lines | ±0 | same three findings, `wallSeamStudXs` added to the array |
  | the deck-takeoff dep array | ±0 | rewritten, one finding either side |

  **Every one of them is the same rule saying the same thing it already said
  83 times**: *"Compilation Skipped: Existing memoization could not be
  preserved."* That is an OPTIMIZATION note — the compiler declines to
  optimize `LayoutEditor`, which it already declined to do at 83 — not a
  staleness bug. A missing dependency is `exhaustive-deps`' job, and that
  count is **11 then and 11 now**.

  ⚠ **The measurement that actually settles it is the other four rules.**
  `refs` **2 → 2**, `purity` **1 → 1**, `immutability` **1 → 1**,
  `set-state-in-effect` **3 → 3**, `no-unescaped-entities` **15 → 15** across
  that whole dark week. The rules that find real faults found nothing new; all
  eight are memoization notes on code written while nobody was looking.

  ⚠ **The pre-existing ones were a different story, and three of them were
  real.** They had been reporting since before 2026-11-29 and nobody had read
  them, which is its own lesson — a gate that has been dark for a week is also
  a gate whose standing findings have never been triaged:

  - **`purity` — a genuine bug, fixed.** `reconcileOneWallZonesForHeightChange`
    called `Math.random()` to pick which bay gets the auto-seeded ground
    window, and it ran **inside a `setWallSlotsForStory` updater**. React may
    invoke one updater more than once for a single user action, and each
    invocation would have chosen a DIFFERENT bay. Fixed by drawing one seed in
    the handler and rebuilding a `seededRandomFn` (new, in
    `packages/geometry`) inside the updater, so the action rolls once and every
    replay agrees. Tommy's 2026-11-26 *"pre-designs stay random on purpose"*
    is untouched — the roll is still a roll.
  - **`immutability` — real, trivial, fixed.** A `useEffect` calling
    `setPanelPlacementTool` stood ~50 lines above the `useState` that creates
    it. Moved under it. ⚠ Fixing it REVEALED a `set-state-in-effect` finding on
    the same effect that the compiler had not reached, so that count is 3 → 4
    and the extra one is not new code.
  - **`no-unused-vars` ×4 — the gate was wrong, not the code.** All four were
    one idiom: `const { lockedWidthIn: _released, ...rest } = s`, which is how
    this app drops an optional field without mutating. `ignoreRestSiblings:
    true` is now set in `eslint.config.mjs`, which exempts exactly that and
    nothing else.
  - **`refs` ×2 and `purity` ×2 — reviewed, and the rule is wrong here.** Both
    are *"passing a ref to a function may read its value during render"* on an
    `onCommit` prop, and both `Math.random()` sites are in plain-`const`
    handlers. The compiler cannot tell a handler from render code when the
    function is not written inline into JSX. The two `purity` ones carry a
    narrow `eslint-disable-next-line` with the caller list; the two `refs` ones
    are left REPORTING on purpose, because a disable comment cannot be placed
    on a JSX attribute line without hoisting the callback, and hoisting two of
    several hundred inline callbacks to satisfy a lint rule is worse code.
  - **`set-state-in-effect` ×4 — left standing, deliberately.** Three are
    reset-on-subject-change (`setAdjustingGableMaxHeight(false)` and
    `setPanelPlacementTool(null)` on a wall switch, `setEditorTab` snapping off
    a tab Panelizer just disabled) and one is a mount-only read of
    `window.location.search`. React's recommended rewrite is to adjust during
    render instead, which is a change to this page's state flow and wants its
    own pass rather than a drive-by.

  **Total after all of that: 128 → 123**, with `preserve-manual-memoization`
  still **91**, which is how you know the gate still ran the whole family.

  ⚠ **THE MECHANISM, because it predicts the next surprise.** The React
  Compiler recurses over the component's control-flow graph, and depth scales
  with how large and deeply nested `LayoutEditor` is. That spends **stack**,
  which V8 caps near **1MB regardless of how much memory the machine has** —
  `--max-old-space-size` does not touch it. Overflow throws `RangeError`, the
  ESLint plugin catches it per function and carries on, so you get a complete,
  well-formed, entirely plausible JSON with the compiler's whole rule family
  silently absent. That is why it reads as a pass.

  ⚠ **WHAT THIS EXPLAINS, AND WHAT IT FALSIFIES.** Every one of the following
  was a real measurement and a wrong conclusion:

  - **"Raise the heap."** 6144, 12288, 20480 and 24576 all bail. Heap was
    never the binding limit, so the tallies below (12288 "3 of 8") are
    coin-flips on where the overflow happened to land, not a bias.
  - **"Check free memory."** Non-monotonic because it was never the variable.
  - **"The file crossed a size threshold at ~1.26MB."** Inferred from ONE good
    run at 1,239,965 bytes against four bad ones at 1,262,441. **That same
    1,239,965-byte file bails at the default stack today and reports the full
    family at `--stack-size=2000`.** Size correlates only because a bigger
    file nests deeper. Stop treating ~1.26MB as a wall.
  - **"There IS an end date — the 16GB stick."** It was fitted on 2026-12-04.
    The box now has **23.88GB with 18.46GB free** and `page.tsx` bailed exactly
    as before. **More RAM fixed nothing**, and that is the cleanest proof in
    this whole entry that memory was never it.
  - **"Re-run it; it's a coin toss with a bias."** Do not. It is
    deterministic once the stack is big enough.

  ⚠ **HOW IT WAS FOUND, which is the transferable part.** Not by another
  lint run — by **asking whether the rule family works AT ALL** before
  theorising about this file. A 20-line synthetic file with a bad `useMemo`, a
  mutating memo and a ref read during render was linted in seconds:
  `react-hooks/refs` fired. So the compiler was working and the rules were on
  (confirmed independently with `eslint --print-config app/page.tsx`, which
  showed all four at severity 2). That turned "why does this file fail?" into
  "what resource does this file exhaust that a small one does not?", and the
  answer is not the one anybody had been adjusting. **Before investigating why
  a tool fails on YOUR input, prove it succeeds on a trivial input.**

  ⚠ **Ruled out with evidence, so nobody re-runs these:**
  `eslint-plugin-react-hooks` has been **7.1.1 since 2026-07-07** and the
  lockfile has not moved since 2026-09-25 (checked across its history), so no
  dependency changed under us; eslint is 9.39.4 and node v24.18.0 — a node
  upgrade is the likeliest reason the same bytes measured differently in
  November and December, since frame sizes set how deep ~1MB goes.

  ⚠ **Still true, and still the only honest tell:** read the
  `preserve-manual-memoization` count before deciding whether the gate
  counted. ~83 means the family ran; a handful or zero means it bailed and the
  correctness rules (`refs`, `purity`, `immutability`) measured **nothing** —
  report UNMEASURED, never clean. The difference now is that a bailout is a
  **fixable mistake** (you forgot `--stack-size`) rather than a fact of life.

  ⚠ **Splitting `page.tsx` is still queued and still worth doing** — a
  14-minute single-file lint is its own problem — but it is **no longer the
  only route to a working gate**, which is how it was framed below.

- **Lint needs more heap than the default, AND a bigger stack.** ESLint OOMs
  at 2GB on `app/page.tsx`. As of 2026-12-04 `npm run lint --workspace=apps/web`
  runs node with **`--stack-size=8000 --max-old-space-size=12288`** — the stack
  flag is what makes the React Compiler rules report at all (see the bullet
  above) and 4096 of heap had already stopped being enough. Run it from
  `apps/web` — the flat config lives there, and from the repo root ESLint
  reports a migration error and writes nothing.

  ⚠ **4096 IS NO LONGER RELIABLY ENOUGH, and it fails SILENTLY.** Measured
  2026-11-13: three runs at 4GB produced a **zero-byte** JSON file while the
  shell happily reported success, because the OOM goes to stderr and the
  usual incantation sends stderr to `/dev/null`. A single-file run on
  `page.tsx` alone then took over ten minutes before being killed. The same
  tree linted clean at `--max-old-space-size=6144` in one pass.

  So: **use 6144**, and **never discard stderr** — redirect it to a file and
  look at it. A successful run's stderr is one benign Babel note ("has
  deoptimised the styling of ... page.tsx as it exceeds the max of 500KB");
  anything else, or an empty JSON, means the gate did not run. An empty
  result is not a clean result, and it is easy to read as one.
- ⚠ **THE COMPILER RULES CAN GO SILENT ON `page.tsx` AND STILL LOOK LIKE A
  PASS — measured 2026-11-24.** A run came back with
  `preserve-manual-memoization` **83 → 0**, `refs` 2 → 0, `purity` 1 → 0,
  `immutability` 1 → 0 on `page.tsx`, while every other rule in the repo was
  byte-identical. That reads like a 87-problem improvement. It is the React
  Compiler **bailing out of `LayoutEditor` entirely** and reporting nothing.

  ⚠ **It is environmental, not a code change, and here is how that was
  settled**: lint HEAD's own `page.tsx` under the same conditions. Copy it
  aside under a different name and lint that one file —

  ```
  git show HEAD:apps/web/app/page.tsx > apps/web/app/__tmp_head.tsx
  (cd apps/web && node --max-old-space-size=6144 ../../node_modules/eslint/bin/eslint.js app/__tmp_head.tsx -f json)
  ```

  — and it came back with the same 3 as the edited file. **The baseline had
  degraded, not the diff.** Everything else on `page.tsx` matched exactly
  (`no-unused-vars` 14, `exhaustive-deps` 11, `no-unescaped-entities` 15,
  `set-state-in-effect` 3), so the change still measured a true zero delta —
  it was just measured against a gate that had lost a rule family on both
  sides.

  ⚠ **The cause is MEMORY, and this machine has 8GB.** `--max-old-space-size=6144`
  asks for a 6GB heap on an 8GB box; that run had ~3GB actually free. The
  tell is the clock: AGENTS.md's own earlier note records a single-file
  `page.tsx` run finishing in **about a minute** at 6144. This one took
  **12m25s** — twelve times slower — and then skipped the compiler pass.

  ⚠ **This is a WORSE failure than the 4GB one documented below it.** At 4GB
  the gate wrote a zero-byte file, which is obviously broken. Here it writes a
  complete, well-formed, plausible JSON with one rule family quietly missing.
  Both say "an empty result is not a clean result"; this one adds **a SMALLER
  result is not a better result**. `preserve-manual-memoization` on `page.tsx`
  sat at 90 across fourteen runs from 2026-11-19 to 2026-11-23 — if it moves
  by tens, suspect the gate before the diff.

  **So, before trusting a run:** close the dev server AND the browser preview,
  check free memory (`Get-CimInstance Win32_OperatingSystem`), and sanity-check
  that `page.tsx` still reports ~83 `preserve-manual-memoization`. If it
  reports a handful, the compiler bailed and the correctness rules
  (`refs`, `purity`, `immutability`) measured nothing — say the gate is
  unverified rather than reading zero as clean.

  ⚠ **IT HAPPENED AGAIN ON 2026-11-26, and the recipe above worked a second
  time — use it rather than re-deriving it.** Same signature exactly:
  `preserve-manual-memoization` 83 → **0**, `refs` 2 → 0, `purity` 1 → 0,
  `immutability` 1 → 0, with `no-unused-vars` 14, `set-state-in-effect` 3,
  `exhaustive-deps` 11 and `no-unescaped-entities` 15 byte-identical. The
  change under test was **76 added lines and no deletions**, so "87 problems
  better" was obviously the gate rather than the diff.

  ⚠ **The threshold is tighter than the 2026-11-24 entry implies.** That one
  had ~3GB free; this one had **2.1GB free of 7.9GB** and bailed the same way.
  Treat anything under ~4GB free as a gate that will not be trusted, and free
  memory BEFORE starting rather than diagnosing afterwards — closing the
  browser pane and waiting for vitest to exit are the two cheap wins, and
  **vitest and lint must not overlap** (vitest alone held this box at 1.7GB
  free).

  ⚠ **THE FREE-MEMORY THRESHOLD MISPREDICTS IN BOTH DIRECTIONS — measured
  2026-11-28. Check the COUNT, not the memory.** The entry above says to treat
  anything under ~4GB free as a gate that will not be trusted. Two
  **single-file** runs on `page.tsx` that day reported the **full** compiler
  family (`preserve-manual-memoization` 83, `refs` 2, `purity` 1,
  `immutability` 1, total 130) at **2.77GB** and **1.92GB** free — while the
  2026-11-26 bailout recorded above had **2.1GB**, between the two. So free
  memory alone predicts neither outcome.

  What the two good runs had in common was being **single-file** (one or two
  changed files, not the whole app) with the dev server and the browser pane
  stopped. Both still took **14 minutes**, against the ~1 minute this file
  records elsewhere, so a slow run is not by itself a bailout either.

  ⚠ **A FOURTH POINT, later the same day: a FOUR-file run at 1.65GB free
  bailed out** — `page.tsx` reported 43 problems, with
  `preserve-manual-memoization` 0 instead of 83, `refs` 0, `purity` 0,
  `immutability` 0, and every other rule byte-identical to the baseline. So
  the four measurements now read, in order of free memory:

  | free | files in the run | result |
  |---|---|---|
  | 2.77GB | 1 | full family |
  | 2.1GB | — | **bailed** |
  | 1.92GB | 1 | full family |
  | 1.65GB | 4 | **bailed** |

  Still non-monotonic in memory, and the one variable that does line up is
  **how many files are in the run**. Lint `page.tsx` BY ITSELF and lint any
  other changed files in a second command; a four-file invocation cost a
  14-minute run that measured nothing. That is a pattern across four points,
  not a mechanism anybody has confirmed — check the count regardless.

  ⚠ **A FIFTH AND SIXTH POINT, later the same day, AND THE FIFTH FALSIFIES
  THE PARAGRAPH ABOVE.** A **single-file** run on `page.tsx` with the dev server
  and browser pane stopped and **3.00GB free** came back with 43 problems,
  `preserve-manual-memoization` **0**, `refs` 0, `purity` 0, `immutability` 0 and
  every other rule byte-identical — i.e. it **bailed**, under the same
  conditions as the two good single-file runs recorded above. Re-running the
  identical command at **4.11GB free** gave the full family: 130 problems, pmm
  83. Nothing changed between the two runs but the clock.

  | free | files in the run | result |
  |---|---|---|
  | 4.11GB | 1 | full family |
  | 3.00GB | 1 | **bailed** |
  | 2.77GB | 1 | full family |
  | 2.1GB | — | **bailed** |
  | 1.92GB | 1 | full family |
  | 1.65GB | 4 | **bailed** |

  ⚠ **So the "check the COUNT, not the memory" prescription above is wrong,
  or at least not sufficient** — it was written off four points and the fifth
  breaks it: one file, more free memory than either good run below it, and it
  bailed anyway. **Neither free memory nor file count predicts the outcome.**
  Both still look worth doing (nothing here argues for a four-file run), but
  neither buys a trustworthy gate.

  ⚠ **What DOES work is the cheap thing: re-run it.** A bailout and a good
  run are the same command minutes apart, so budget for two runs rather than
  trying to pick conditions that guarantee one. And **read the pmm count before
  deciding whether the gate counted** — that is the only part of this entry
  that has never misled.

  ⚠⚠ **2026-11-29: RAISE THE HEAP. This is the first lever that has
  actually worked, and it beats re-running.** Three runs in a row on one file
  failed with `--max-old-space-size=6144`: the first died outright with
  `FATAL ERROR: Ineffective mark-compacts near heap limit` after V8 climbed to
  **5.4GB** against the 6GB cap, and the next two bailed gracefully (43 / pmm
  0) at **3.94GB and 4.03GB free** — more headroom than either good run in
  the table above. **The same command with `--max-old-space-size=12288`
  returned the full 130/83 family on the first try.**

  So the bailout is not luck and not system memory: **it is the React Compiler
  hitting the Node heap ceiling and giving up on the file**, and `page.tsx` has
  now crossed the size where 6GB is not enough. A graceful bailout and the
  FATAL crash are the same wall — one reported, one not. Use:

  ```
  node --max-old-space-size=12288 ../../node_modules/eslint/bin/eslint.js <files> -f json
  ```

  ⚠ The machine had under 4GB physically free while that 12GB run
  succeeded, so **the cap is a ceiling, not a reservation** — raising it
  costs nothing when the compiler does not need the room, and Windows pages the
  rest when it does. Still read the pmm count: a bigger cap makes the full
  family likely, not certain, and the file will keep growing.

  ⚠⚠ **CORRECTION, LATER THE SAME DAY: 12288 IS NOT THE LEVER EITHER.
  It is 2 for 5.** The paragraph above was written off two consecutive
  successes; three runs on the very next stride **all bailed at 12288**, at
  3.9GB free, one file, dev server and browser stopped. Running tally for
  2026-11-29:

  | cap | result (whole of 2026-11-29) |
  |---|---|
  | 6144 | FATAL crash at 5.4GB, then bail, then bail — **0 of 3** |
  | 12288 | full, full, bail, bail, bail, bail, bail, full — **3 of 8** |
  | 20480 | bail — **0 of 1** |
  | 24576 | bail — **0 of 1** |

  ⚠⚠ **LATER THE SAME DAY, THE BEST EVIDENCE YET, AND IT IS NOT A COIN
  TOSS: THE FILE'S SIZE IS THE VARIABLE.** On the ring-roof stride, `page.tsx`
  bailed **four times running** — three at 12288 and one at 24576 — and then
  **HEAD's own copy of the same file, at the same cap, in the same minutes,
  returned the full family on the FIRST TRY** (130 / pmm 83 / refs 2 /
  purity 1 / immutability 1).

  | file | bytes | runs |
  |---|---|---|
  | HEAD `page.tsx` | 1,239,965 | full family, **1 of 1** |
  | the edited `page.tsx` | 1,262,441 | **0 of 4** (12288 x3, 24576 x1) |

  **+22,476 bytes, +1.8%, is the only thing that differs.** That does NOT
  contradict the note above ruling size out: that one was measured across a
  **692-byte, 0.06%** growth, which is thirty times smaller. A 0.06% growth did
  not move it; a 1.8% growth appears to.

  ⚠ **So raising the cap is finished as a strategy** — 6144, 12288, 20480 and
  24576 have all now bailed on a file this size, and 24576 is three times the
  machine's physical memory. Nothing you can pass to node fixes this.

  ⚠ **WHAT TO DO INSTEAD, and do this FIRST rather than re-rolling:** lint
  HEAD's copy of the file beside yours.

  ```
  git show HEAD:apps/web/app/page.tsx > apps/web/app/__tmp_head.tsx
  (cd apps/web && node --max-old-space-size=12288 ../../node_modules/eslint/bin/eslint.js app/__tmp_head.tsx -f json)
  rm apps/web/app/__tmp_head.tsx
  ```

  It costs one run and it tells you which of two very different situations you
  are in. **HEAD bails too** → the environment is degraded on both sides, the
  gate is unverified, re-roll. **HEAD gets the family and yours does not** →
  your own diff pushed the file past the threshold, and no number of re-rolls
  will change that. Say so, and report the four non-compiler rules (which DO
  report on a bailed run) as what was measured.

  ⚠ **DELETE THE PROBE, and check with `git status` rather than by eye.** The
  `rm` on this stride ran from the wrong working directory and left
  `__tmp_head3d.tsx` sitting in `apps/web/app`; `git status --porcelain` found
  it. A leftover probe has already once inflated both the lint count and the
  test count (see the 2026-11-22 note).

  ⚠⚠ **2026-11-29, THE NEXT STRIDE: BOTH SIDES BAIL NOW, WHICH SETTLES
  IT.** The comparison above was run again with HEAD at **1,262,441 bytes**
  (yesterday's commit grew it) and the edited copy at 1,262,650 — a
  **209-byte** difference. Both bailed, at 12288, in the same minutes, with
  byte-identical results: 33 findings, pmm **0**.

  | file | bytes | pmm |
  |---|---|---|
  | HEAD `page.tsx` | 1,262,441 | **0** |
  | the edited `page.tsx` | 1,262,650 | **0** |

  So the earlier HEAD-gets-it / yours-does-not split was not luck either: HEAD
  was 1,239,965 bytes THEN and is over the line NOW. **At ~1.26MB the React
  Compiler family does not run at all.** The comparison recipe below still
  earns its one run — it is what tells you your diff is not the cause — but
  do not expect a re-roll to rescue it, and say the family is UNMEASURED
  rather than clean.

  ⚠ **THE REAL FIX IS THAT `page.tsx` IS 22,400 LINES AND 1.26MB.** Every
  one of the 83 `preserve-manual-memoization` findings is in this one file, so
  the gate's whole correctness half rides on a file that has now grown past
  what the React Compiler will finish analysing. Splitting it is queued — see
  `docs/queue-2026-11-26-template-readiness.md`. Until then, expect any stride
  that adds a thousand lines here to cost you the compiler family.

- ⚠ **`computeFootprintAreaSqFt` RETURNS A MEANINGLESS NUMBER ON A
  COURTYARD, and it will not tell you.** It shoelaces the interleaved corner
  array, so with two loops it traces a shape nobody drew — **1,712 sq ft for a
  Square Courtyard whose floor is 1,344**. Its neighbour's doc comment has said
  so since the ring was built; three live call sites in `page.tsx` were reading
  it anyway (2026-11-29): the slab's concrete volume, the roof membrane
  fallback and the floor underside's plaster. Use `footprintAreaWithHolesSqFt`,
  or `footprintHoleAreaSqFt` for the court alone.

  ⚠ **And do NOT get the court by subtracting one from the other.** That
  reads **368** for a 256 sq ft court — one good number minus one meaningless
  one is not a convention difference. It shipped into the Review Log for one
  build and was caught by reading the rendered sentence against a hand check
  (40ft square, 12ft ring → 16 x 16).

- ⚠⚠ **A BOARD RAKED IN PLAN CANNOT CARRY A FIVE-CORNERED END CUT, and
  that is a limit of the member model rather than of any one panel.** There
  are three extrusion mechanisms on `MemberPosition` and each carries ONE
  plane: `trapezoidCornersIn` is X-Z through Y, `planPolygonCornersIn` is X-Y
  through Z, `sectionCornersIn` is Y-Z through X. A board that is raked in
  PLAN **and** cut through its DEPTH needs the first of those plus
  `trapezoidFarCornersIn` — one quad per depth face — and that pair is the
  diagonal brace's own type, a **4-tuple everywhere in the package**.

  ⚠ So when a cut turns a corner, it cannot be drawn on a raked board. The
  ring roof's eave bird's mouth does turn one (level along the seat, then up
  the fascia plate's inner face for the last 1 5/16in = five corners in
  section), and the ring panel takes the single plane through the true
  boundary at each depth face instead. **Measure what the approximation costs
  and report it** rather than leaving it to be found: 3 1/4in at 11 3/8in into
  a 15 1/2in panel, on one chord, which is in `TaperedPanelResult` and on the
  sheet. It **errs short, never long** — it never passes the fascia plate and
  never dips below the seat — and that is the property to check, not the size
  of the gap.

- ⚠⚠ **A RING ROOF'S TALL END GETS NO BEARING WEDGE, where a deck roof
  panel's does, and `bearingSeatDepthIn` builds BOTH on a deck panel.** On
  `FloorRoofPanelOptions` that one field builds the eave's bird's mouth AND a
  triangular wedge under the tall end. The wedge is right there because a deck
  roof's tall end is a ridge beam or a gable peak and bears LEVEL. A ring
  roof's tall end is the courtyard wall, which carries the cross-tilted row,
  and `crossTiltRowHeightsIn` falls that row's top through `depth x pitch/12`
  across the wall — *"an inclined top plate sloped to receive the roof
  panels"*. Bearing is already flush across the full wall depth, so a wedge
  would stand the panel OFF its own bearing. `buildTaperedPanelMembers` calls
  `plumbEndCut` WITHOUT the seat and `eaveCut` WITH it.

  ⚠ **The same question is open on a SHED deck roof** — its tall end is
  also a cross-tilted row and it does get a wedge. Not answered on 2026-12-01;
  filed as its own task.

- ⚠⚠ **THE TAPERED PANEL'S SPAN RUNS THE OTHER WAY FROM THE RECTANGULAR
  ONE'S.** `taperedPanelMembers`: `z = 0` is the INNER edge, which on a ring
  shed is the TALL end, and `z = lengthIn` is the EAVE.
  `floorRoofPanelMembers` is the reverse. **The whole mirror is
  `z -> lengthIn - z`** — borrow `plumbEndCut` and `eaveCut` and map their
  answers rather than re-deriving the trigonometry, which that file's own
  comments keep warning gets a sign backwards in a way that still looks
  plausible. There is a test asserting the mirror directly against the
  rectangular panel's cut.

  ⚠ **Mirroring a section REVERSES its perimeter winding**, so reverse the
  point array as well as flipping z. `memberFaceIndices` builds its side quads
  and its end caps off that order, and a reversed ring draws every face of
  every plumb-cut member inside out — which reads as a hole, not as an error.

- ⚠⚠ **A BOARD 1 1/2in THICK MEASURED PERPENDICULAR TO A RAKED AXIS
  OCCUPIES `1.5 / cos(rake)` ACROSS THE PANEL** — 2.05in at 43° — and a
  girt cut to the clear width between two such boards has to say so. The
  tapered panel's girts were cut to the width at their NEAR face with a flat
  1.5in allowance, and ran into both joists at their far face: measured
  2026-12-01, **8 overlapping pairs on a 5.4° panel and 12 at a hip**. The
  second half matters as much as the first: a girt is 2 1/8in thick through
  its web and its ties, and over 2 1/8in of span a 5.4° edge moves 0.20in,
  so the clear width has to be taken at the girt's NARROWEST station.

  ⚠ It was PRE-EXISTING, and it was found by running `overlappingMemberPairs`
  on a tapered panel for the first time. **Run the overlap audit on any panel
  type the moment you touch it**; his no-overlapping-members rule is a standing
  one and a builder nobody has audited is a builder with overlaps in it.

- ⚠ **THE JSX LEADING-SPACE TRAP BIT AGAIN, four times in one paragraph**
  (2026-12-01, the ring sheet). `{expr} of the inner wall` renders as
  `15.5"of the inner wall` whenever the text node's first line BEGINS with
  that space, because JSX trims leading whitespace off every line. It is not
  about the expression — it is about where the line break falls. The house
  pattern is `{" "}` at the end of the line before. Found by reading the
  rendered sheet, as every previous instance of it was.

- ⚠⚠ **A RIGHT AREA IS NOT A RIGHT ROOF.** The ring roof's coverage, price,
  weight and carbon were all exactly correct for a month while the panels
  themselves were drawn in the wrong place: built as symmetric trapezoids and
  anchored along the inner edge, the ten panels of a 480in facet overlapped
  each other by 28 3/4in apiece and spanned **220.8in of 480in**, leaving the
  ring's four corners open to the sky. Coverage sums each panel's own
  trapezoid and never asks where it sits.

  ⚠ **So when a takeoff places parts, TEST THE TILING, not just the area.**
  `ringRoofTakeoff.test.ts` and `ringFacetPanels.test.ts` both walk a facet
  now and assert that each panel's outer end picks up exactly where the last
  one left off, and that the run lands on the far hip at both edges. An area
  assertion passes either way.

  ⚠ **A facet that tapers CANNOT be tiled by congruent panels.** Widths can
  match all the way along while the skew runs from the hip angle at each end
  to square in the middle, and a skewed panel is a different part. "One jig
  covers the ring" was printed on screen and was never true: a square
  courtyard's 40 panels are **10 parts**. Anything that claims a part count
  should read the GROUP count, which is what the sheets print.

- ⚠⚠ **A ROOF PANEL'S ANCHOR IS ITS TOP, so it must clear the roofline by
  the PLUMB thickness** — `roofTopAboveRooflineIn(depth, pitch)`, 16 3/8in on
  a 15 1/2in panel at 4:12, not 15 1/2in. The deck roof has read it since
  2026-10-30; the ring roof did not, and hung a whole panel depth below both
  of its walls. If you add a third kind of roof panel, read that function.

- ⚠⚠ **A REFLEX CORNER MAKES A WALL LONGER, NOT SHORTER**, and anything
  deriving a wall's run from `wall.lengthFt x 12` less an inset is wrong at
  one. On a box the inset IS the wall thickness and the neighbour's corner
  panel is the same 15.5in, so the two cancel; at a courtyard's inner corners
  the wall GAINS the corner square, so a 192in court wall tiles **207.5in**
  and starts 15.5in BEFORE its own corner. `wallGeometryFor` already answers
  this with `runStartOffsetIn` and `lengthIn` — take them rather than
  deriving. The cross-tilt row derived, and refused on three of a courtyard's
  four inner walls.

- ⚠⚠ **A JOGGED PLAN IS NOT ITS OWN BOUNDING BOX, AND THE ROOF IS LAID ON
  THE BOX.** A bump in or a bump out is the only right-angled shape the app
  can draw that is not a rectangle, and on 2026-11-29 it was wrong three
  ways at once:

  | reads | the fault |
  |---|---|
  | `gableEndWallIdsFor` | a jog's two short returns counted as gable ends, so the pair became four, no pitch resolved, and **the building got NO ROOF** — 0 panels, $38,250 against $47,600 |
  | `deckSpanRangeFtAt` | floor and roof each claimed the bounding box at the two stations where the jog's side walls stand (14.4 and 16 sq ft on a 40x24) |
  | nothing | the roof passes over the jogged wall's top plate by `setback x pitch / 12` and nothing fills it |

  ⚠ **A GABLE END IS WHERE THE RIDGE STOPS, not any wall facing that way.**
  `gableEndWallIdsFor` takes the OUTERMOST pair along the ridge now. It
  still returns the honest larger set when there is no clean pair (a bump on
  a gable END wall), so the existing "needs two opposite gable walls" path
  reports rather than a pair being invented.

  ⚠⚠ **AN OCTAGON HAS THE SAME SETBACK AND IT IS NOT A FAULT — this is the
  distinction to get right before touching any of it.** Its chamfer facets
  stand 4.69ft back from the eave on a 16ft tile, and a MITERED shape gives
  every wall with roof above it its own gable row (`wallRoofTopsFor`, his
  *"some very unique gable panels"*). A plan of right angles gets a row only
  at the two ends of the ridge. So `wallTopsOpenToRoof` takes the CLOSED set
  from its caller and `page.tsx` passes the LIVE gable set plus the
  cross-tilt walls — passing `gableEndWallIdsFor` instead would report four
  open facets on every octagon, all of them built.

  ⚠ **What roof belongs over a jog is NOT decided.** A raised wall top, a
  return gable, a valley, a separate roof over the bump: each has a water
  path, so it is Tommy's. The app draws the bounding-box roof and says so.

- ⚠⚠ **A COURTYARD IS A HOLE, AND ALMOST NOTHING ASKS WHETHER IT IS
  THERE.** Three separate faults of exactly one shape were found on the two
  courtyard templates inside two days (2026-11-29), and they all come from a
  function answering about the BOUNDING BOX or the OUTER EXTENT while a ring
  has neither:

  | reads | the fault | the fix |
  |---|---|---|
  | `simpleRoofPlanes` | a gable deck roof priced across the open court | `ringRoofGableBlockReason` refuses it |
  | `deckSpanRangeFtAt` | the floor laid straight across the court | `deckSpanIntervalsFtAt` + `DeckPanelCut.segments` |
  | `roofNeedsRidgeBeam` | floor panels reinforced for a ridge beam that is not built | the same `ringRoofGableBlockReason` gate |

  ⚠ **`deckSpanRangeFtAt` IS STILL RIGHT AND IS STILL THERE.** It answers
  the OUTER extent, min to max, on purpose — the roof band cut wants that.
  Anything deciding what MATERIAL exists at a station wants
  `deckSpanIntervalsFtAt`, which returns every stretch. Picking the wrong one
  is silent: on a solid building the two agree exactly.

  ⚠ **The sampling trap, if you touch the clipper.** A panel edge lands
  exactly on a court corner by construction (`deckRunSplitPointsIn` puts a
  joint on every corner), and exactly there the court is a zero-width slit
  whose walls lie along the span: the panel before it reads TWO stretches at
  that edge and ONE in its own middle. So the clipper samples a hair inside
  each edge and projects back out — exact, because the boundaries move
  linearly between corners — clamped to the exact edge reading. Do not
  "simplify" it to sample the edges directly; the octagon will not catch it,
  the square courtyard will.

  ⚠ **Where two corners are closer than the minimum panel width, one joint
  has to be given up, and `planDeckRunWidths` used to always give up the LEFT
  one.** `keepSplitAtIn` (from `deckHoleRunSplitPointsIn`) says which boundary
  outranks its neighbour. The rule of thumb: sacrifice a boundary whose loss
  makes the deck SHORT, never one whose loss makes it hang over a hole.

- ⚠⚠ **THE DEV SERVER WILL SERVE A STALE BUILD AFTER A COMPILE ERROR, AND
  THE BROWSER GIVES NO SIGN OF IT.** On 2026-11-29 a module was renamed
  mid-stride; Next cached `Module not found` plus the old import's
  `Export ... doesn't exist`, and went on serving the last good build. Every
  browser check for the next half hour was reading code from before the
  edit, so a change that was correct, typechecked and tested looked as
  though it had not fired — and the obvious next move, doubting the code,
  was the wrong one.

  ⚠ **`preview_logs` with `level: "error"` says so in one call.** Ask it the
  FIRST time a browser check disagrees with a passing test, before reading
  any source. Then `preview_stop` + `preview_start`: an HMR reload does not
  clear it.

- ⚠ **A half-written `.next/dev/types/*.d.ts` fails `tsc --noEmit` in
  apps/web and NONE of it is your code.** Stopping the dev server mid-write
  leaves a truncated generated file (seen 2026-11-29: `routes.d.ts` cut off
  inside a string, 8 syntax errors in `routes.d.ts` and `validator.ts`). Every
  error path starts with `.next/`, which is the tell. `rm -rf .next/dev/types`
  and re-run; Next regenerates it. Do not go looking in `app/` for it.

  ⚠ **20480 BAILS TOO, so headroom is not the answer at any size.** It was
  tried precisely because 12288 had just failed three times running; it
  failed as well, and then a later 12288 run returned the full family on the
  first try with nothing changed. **Treat it as a coin toss with a bias, not
  as a thing you can configure.**

  ✅ **ANSWERED 2026-12-04, AND THE ANSWER WAS NO.** This paragraph used to
  say a 16GB stick was on order and to re-measure once it was fitted, because
  "if the bailout goes away, most of what is written here stops mattering". It
  was fitted that day — the box went to **23.88GB with 18.46GB free** — and
  `page.tsx` bailed exactly as before, at every heap cap tried. So the memory
  theory is dead on its own terms, by the test this paragraph itself proposed.
  Most of what is written here DID stop mattering, but for the reason in the
  `--stack-size` bullet at the top of this section, not this one.

  So raising the cap is still worth doing (6144 has never once worked since
  `page.tsx` passed ~1.2MB) but **it does not buy a reliable gate, and nothing
  found so far does.** Ruled out as causes on the three failures: free memory
  (3.9–4.0GB, same as both successes), file count (one), a competing dev
  server (stopped), and the file crossing a size threshold — `page.tsx` grew
  **692 bytes, 0.06%**, between the last good run and the first bad one.

  ⚠ **When it will not run, reason about the DIFF instead of re-rolling.**
  The four non-compiler rules (`no-unescaped-entities`, `no-unused-vars`,
  `exhaustive-deps`, `set-state-in-effect`) report on a bailed run too, and
  they are byte-comparable. If those are identical AND the diff cannot reach a
  component body — a module-scope constant, a string literal, a comment —
  then the compiler rules provably cannot have moved, because they only
  analyse components and hooks. **Say in the commit that the gate was met by
  argument and not by measurement.** Do not claim a clean lint you did not
  get, and do not treat 43/pmm-0 as a pass.

  ⚠ **ONE MORE TRAP, measured on the 4.11GB run: a tuple diff of
  `(rule, message)` reported 92 added and 92 removed on a verified ZERO delta.**
  The 2026-11-16 note above says the message body carries the file's own path;
  it also carries **the ESLint code frame**, whose gutter is padded to the width
  of the line NUMBER. A change that adds 40 lines pushes line numbers from 4
  digits to 5 and **re-pads every frame below it**, so identical messages differ
  by one space. Stripping digits out of the message
  (`re.sub(r"\d+", "#", msg)`) took the diff to +2/−2, and those two were
  the same whitespace artifact one column over. **Compare the per-rule counts
  first; use the message diff only to attribute a count that actually moved.**

  **The only reliable tell remains the one already written above: does
  `page.tsx` report ~83 `preserve-manual-memoization`?** 83 means the family
  ran and a zero delta is real; a handful means it bailed and the correctness
  rules measured nothing. Read the number before deciding whether the gate
  counts — and do not call a run unverified on the memory figure alone, which
  would have thrown away two good measurements here.

  ⚠ **Two practical notes on running the HEAD copy.** Lint the two or three
  CHANGED FILES only, not the whole app — all 83 of the rule live in
  `page.tsx`, so a targeted run reproduces the number, finishes in a few
  minutes instead of fifteen, and needs far less heap. And when diffing the
  probe against the real file, **the message BODY contains the file's own
  path**, so a naive `(file, rule, message)` tuple diff reports every row as
  both added and removed; normalise `__tmp_head.tsx` → `page.tsx` inside the
  message text as well as in the filename, or compare `(line, column, rule)`
  instead. Here that artifact showed as a spurious +3/−3 on
  `set-state-in-effect` whose three rows had identical lines and columns.

- **Measure a lint DELTA, not a total, and count WARNINGS too.** This app
  carries pre-existing errors (94 across the editor files as of
  2026-09-25), so "eslint reported errors" means nothing on its own.
  Compare rule+message counts against the base commit — **including
  severity-1 warnings**. A "zero delta" claim that counted only errors once
  missed a live `react-hooks/exhaustive-deps` warning on a memo that fed the
  cut list, which is a warning that cuts real parts wrong.
- **The zero-delta gate is not one rule — judge by which rule moved.** The
  gate exists because a `react-hooks/exhaustive-deps` **warning** once hid a
  live defect on a memo that fed the cut list, i.e. a warning that cut real
  parts wrong. So: `exhaustive-deps`, `refs`, `set-state-in-effect`,
  `set-state-in-render`, `purity` and `immutability` must **never** rise —
  those track correctness. `preserve-manual-memoization` tracks React
  Compiler memoization hints and **`page.tsx` is already saturated with it**
  (61 on `ac55a39`, including 6854/6855/6872/6873 around the
  `absorbedCornerWalls` memo). It may rise **only** when copying an existing
  flagged pattern, **or is a new `useMemo` in a file already saturated with
  it**, and only if every new error is named individually with what it came
  from. **A rise you cannot attribute is a failure, not an exception.**

  ⚠ **Recorded exception, 2026-09-30 — and the first version of this rule
  was wrong.** The corner-brace Review Log entry took +4 of that rule
  (61 → 65) with `exhaustive-deps` unchanged at 12 and no correctness rule
  moving. I first wrote this rule as "only when copying an existing flagged
  pattern", on a report that said 3 of the 4 were copies. The builder then
  checked the raw ESLint JSON and corrected me: **only 2 are copies**
  (`cornerBraceCombineRefusals` and its `secondStory` dep, mirroring
  `absorbedCornerWalls` directly above, which carries the identical two).
  The other two are `slotIndexPinnedWallIds`, a **brand-new** memo, and that
  same memo appearing in the Review Log memo's dependency array. Both are
  accepted as an explicit exception rather than reclassified as copies.
  Note what that second one means: adding a new memo to a dep array can
  flag *there* while its neighbours on the lines above do not — so expect
  one new memo to cost two errors, and say so rather than rounding down.
  ⚠ **Recorded exception, 2026-11-02 — the Derivation Sheet (B18), +3.**
  `preserve-manual-memoization` 58 -> 61, every other rule byte-identical, no
  correctness rule moved. All three are the SAME new `useMemo`,
  `shearDerivation` in `page.tsx`, which is the file this rule is already
  saturated with:

  - `8463:27` — the `useMemo` call itself.
  - `8488:74` — `defaultBracePattern` in its own dependency array.
  - `8488:95` — `defaultBracedMirrored`, likewise.

  So the 2026-09-30 note's *"expect one new memo to cost two errors"* is a
  FLOOR, not a ceiling: a new memo costs one for itself plus one for each
  already-flagged value in its dep array, and this one carries two.

  ⚠ The same change had `exhaustive-deps` at **13** for one run, and that was
  fixed rather than accepted — the memo was calling a helper defined in the
  component body. The helper moved to `shearMembers.ts` as a pure function
  taking an explicit context object, which removed the dependency instead of
  listing it. `useCallback` would have traded a banned rule for a rationed one.

  ⚠ **Recorded exception, 2026-11-14 — the gable-window seed, +10.**
  `preserve-manual-memoization` 62 -> 72. Every other rule byte-identical and
  no correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1). It is **one call**:
  `seedGableWindowsForFootprint(fp, autoGableWallIds, nextSlots, …)` inside
  `applyRoofDefaultsForFootprint`.

  ⚠ **This one is NOT a new `useMemo` and not a copied pattern**, so it does
  not fit either case above. It is recorded as an exception on the strength of
  the bisect rather than waved through, and the bisect is the useful part:

  - Removing that one call returns the count to **exactly 62**.
  - A bare `setGableWindowAnchorsByWallId((prev) => prev)` in the same place
    costs **nothing**, so it is not "a second writer of that state".
  - Moving the body into its own module, replacing the options object with
    positional arguments, and moving the `existing` read inside the updater
    each changed **nothing** — all three were tried and all three read 72.
  - What it leaves is `nextSlots`, the whole freshly-tiled slot record,
    escaping into a function the compiler cannot see through. That record is
    also this function's RETURN value and feeds `setBaseWallSlots`, so every
    memo downstream of the building's slots stops being preservable. The ten
    are all memos keyed on `gableEaveHeightIn` / the gable row.

  ⚠ **Recorded exception, 2026-11-15 — the ridge beam's parts list, +1.**
  `preserve-manual-memoization` 72 -> 73. Every other rule byte-identical and
  no correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1, `no-unused-vars` 35).

  It is ONE dependency: **`secondStory` at `page.tsx:8054:5`**, added to
  `ridgeBeamForPlan`'s dep array so that memo can work out how tall the ridge
  posts are per story. That is the 2026-09-30 note's own case — adding an
  already-flagged value to a dep array flags *there* while its neighbours do
  not. `wallHeightFt`, added on the line above it, costs nothing, because it is
  a plain number.

  ⚠ **It is not a choice between +1 and 0.** The dependency is REQUIRED: drop
  it and `exhaustive-deps` rises instead, and that rule may never rise. So the
  trade is one rationed error against one banned one.

  ⚠ **And the useful half: TWO BRAND-NEW `useMemo`s cost NOTHING** —
  `ridgeBeamFabricationGroups` and `ridgeColumnFabricationGroups`, both added
  in the same change. Each reads exactly one already-memoised value
  (`ridgeBeamForPlan`) and nothing else. That is worth knowing against the
  2026-09-30 note's *"expect one new memo to cost two errors"*: the cost is not
  in the memo, it is in how many already-flagged values its dependency array
  touches. A memo with one clean dep is free.

  ⚠ **Recorded exception, 2026-11-15 (second of the day) — the gable-window
  roofline entry, +1.** `preserve-manual-memoization` 73 -> 74. Every other
  rule byte-identical and no correctness rule moved (`exhaustive-deps` 12,
  `refs` 29, `set-state-in-effect` 12, `purity` 1, `immutability` 1,
  `no-unused-vars` 35).

  It is ONE dependency, attributed by the single-file bisect below rather than
  by reading line numbers: **`gableTilesByWallId` in the new
  `gableWindowRooflineReviewEntries` memo's dep array**. The memo itself is
  free; its other three deps (`footprint`, `gableEaveHeightIn`, `unitSystem`)
  are free; the one already-memoized value costs one. That is the 2026-11-15
  ridge-beam note's rule holding again, now in both directions: **a memo costs
  one per already-flagged value its dep array touches, and nothing for
  itself.**

  ⚠ **The accompanying one-line behaviour fix cost NOTHING** — replacing
  `setGableWindowAnchorsByWallId((prev) => ({ ...seeded, ...prev }))` with
  `setGableWindowAnchorsByWallId(seeded)` measured 73, identical to HEAD. Worth
  knowing: removing an updater function from a setter is free here, so a merge
  that has to become a replacement never has to be argued against this budget.

  ⚠ **A correction to the 2026-11-15 ridge-beam entry above.** It attributes
  its +1 to `secondStory` at `page.tsx:8054:5`. That line was ALREADY flagged
  at HEAD along with `gableEaveHeightIn` at `8051:5` — the `ridgeBeamForPlan`
  dep array carries two, not one, and did before that change. The entry's
  conclusion stands (the dep was required, and dropping it would have raised
  `exhaustive-deps`); its line-number attribution does not. **Attribute by
  diffing the flagged SOURCE LINE TEXT between two runs, not by eye against
  shifted line numbers** — an edit earlier in the file moves every number below
  it, and this file is 17,000 lines long.

- **2026-11-16, the gable's dual bevel, +1.**
  `preserve-manual-memoization` 76 -> 77. Every other rule byte-identical and
  no correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1, `no-unused-vars` 35,
  `no-unescaped-entities` 15).

  One line, `page.tsx:12389` — the dep array of the new
  `gableBevelRefusedReviewEntries` memo,
  `[allInstances, thicknessIn, gableEaveHeightIn, gableCrossRiseInByWallId]`.
  The rule holding a fourth time: one per already-flagged value a dep array
  touches, nothing for the memo itself.

  ⚠ **Two things in this change cost NOTHING, and the second is the useful
  one.** The whole compound-bevel part — a new `MemberPosition` field, an
  exact 3D separating-axis test in `memberPrism`, a rewritten gable top
  assembly, a new geometry module and three new test files — is outside
  `apps/web` and never touches this budget at all. And inside `page.tsx`, the
  wiring itself (a widened memo, four new call sites, a group-key field and a
  prop threaded through two components) measured **zero**.

  ⚠ **A plain helper function is NOT free, and that is the trap worth
  remembering.** The cross rise started as
  `const gableCrossRiseInFor = (wallId: string) => ...` in the component body.
  A function declared there is a new value every render, so every memo calling
  it grew a **missing dependency** — `exhaustive-deps` went 12 -> 13, and that
  rule may never rise. Wrapping it in its own `useMemo` fixed that and cost a
  `preserve-manual-memoization` instead. Building the record **inside the memo
  that already derives it** (`gableRoofTops`, which now returns both the map
  and the record) costs neither. Reach for that shape first: a derived lookup
  belongs in the memo that produced the data, not beside it.

- **2026-11-16, the ground story's corner mitre: ZERO delta.** 183 / 136 / 47,
  every rule byte-identical again.

  ⚠ **A brand-new `useMemo` cost nothing** — `wallPlanMitreByWallId`, over
  `[footprint, thicknessIn]`. Both are plain `useState` values, so the rule
  from 2026-11-15 holds once more: a memo over raw state is free however much
  it does. Two new call sites, a widened group key and a prop threaded through
  two components also moved nothing.

  ⚠ **AND THE GATE DID NOT CATCH THE REAL DEFECT IN THIS CHANGE**, which is
  worth recording beside the number. Giving `buildCornerStuds` a
  `PanelPlanMitre` closed an import cycle — `panelMemberHelpers` is imported by
  almost everything and `panelPlanMitre` imports IT for its constants — so
  `MIN_MITRED_INTERIOR_LENGTH_IN = 2 * PLATE_2X4_THICKNESS_IN` evaluated before
  that constant existed. **`tsc`, `vitest` and lint all passed; the dev server
  answered 500** with *"Cannot access 'PLATE_2X4_THICKNESS_IN' before
  initialization"*. Same family as the module-scope catalog read further up
  this file. **Adding an import to a widely-imported leaf module is the move
  to be suspicious of, and only the browser finds it** — which is the argument
  for opening the preview on any change that touches the catalogue's shared
  helpers, not only on changes you can see.

- **2026-11-17, B34 stride 2 (the centre wall panelized): ZERO delta.** 185 /
  137 / 48, every rule byte-identical to the post-B35 baseline
  (`preserve-manual-memoization` 80, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **A NEW `useMemo` COST NOTHING AGAIN, and its dep is why**:
  `interiorWallNotDrawnReviewEntries` is keyed on `[footprint]` alone, a plain
  `useState` value. The 2026-11-15 rule holding for the seventh time — **a memo
  over raw state is free however much it does.** Worth reaching for
  deliberately: when a Review Log entry can be derived from state rather than
  from other memos, it is free, and when it needs another memo it costs one.

  ⚠ **`no-unused-vars` read 36 for one run and it was a real leftover again** —
  the `CompassDirection` TYPE import in `panelInstances.ts`, dead the moment
  `counters` and `pushInstance` widened to `WallSeriesLabel`. The function
  `wallCompassDirection` is still used; only the type went. Second time in two
  days that widening a type left its narrower neighbour behind, so: **after
  widening a field's type, check whether the old one is still imported.**

- **2026-11-18, the Reference Points page: ZERO delta — after a +2 that was
  attributed and then FIXED rather than recorded.** Final: **188 problems**,
  every rule byte-identical (`preserve-manual-memoization` 83,
  `no-unused-vars` 35, `refs` 29, `no-unescaped-entities` 15,
  `set-state-in-effect` 12, `exhaustive-deps` 12, `immutability` 1,
  `purity` 1).

  ⚠ **THE FIND, AND IT IS THE 2026-11-17 RULE IN A NEW DISGUISE: a plain
  render-time `const` can cost this budget, not just a `useMemo`.** The page's
  sheet is deliberately NOT memoised — it is a dozen object literals built from
  values already in scope, and a memo would have touched two already-flagged
  values. That part worked. But the first run still came back **83 -> 85**, and
  the source-line diff printed **one line, twice**:

  ```
  +2  [footprint, foundationType, pierSpacingFt],
  ```

  Nothing was added to either array. **`foundationType` BECAME a flagged
  value**, and then cost one in each of the two dep arrays that touch it. The
  cause: the sheet read `foundationFasteners` (a component const derived from
  `foundationType`) and passed it into `buildReferencePoints`, an imported
  function the compiler cannot see through — the same escape the 2026-11-14
  gable-window entry found with `nextSlots`.

  ⚠ **Fixed, not recorded as an exception, because it fit NEITHER case the
  rule allows** — not a new `useMemo`, not a copied pattern. The derivation
  became a module-scope pure function taking the plain `useState` id,
  `foundationFastenerConnections(foundationTypeId)`, so `foundationType` never
  escapes. Re-measured: **83, and every other rule on `page.tsx` identical to
  HEAD.** Same prescription as 2026-11-17: **if something needs a derived
  value, give it a pure function, not a closure over the component's own
  const** — and now it is known to apply to a render-time const, not only to a
  handler declared above the value.

  ⚠ **The function reads the catalog INSIDE its body**, which is forced: a
  module-scope `const` reading `data.ts` throws at module evaluation under
  Turbopack (see the note further down this file). A module-scope FUNCTION that
  reads it when called is fine.

  ⚠ **And the single-file bisect settled the whole-app number without a second
  20-minute run.** All 85 of that rule were in `page.tsx`, and nothing else in
  `apps/web` had changed since the full run — so linting `page.tsx` alone at
  HEAD, before the fix and after it gave all three columns at once. Worth
  reaching for whenever the moved rule lives in one file.

  ⚠ **The gate missed every real defect again, for the eighth time.** Three of
  them, all found by READING THE PAGE IN A BROWSER: a duplicate brace row
  quoting 232 screws directly beneath the tally line's 344 **for the same
  screw**; a *Jack stud to panel* row filed under a *Panel to panel* heading
  and carrying a sentence about diaphragm seams; and five copies of one
  paragraph burying the only line that differed between the rows. `tsc`,
  `vitest` and lint passed on all three. The narrow lesson is new: **a page
  whose job is to be read is only testable by reading it** — none of the three
  is expressible as a wrong number.

- **2026-11-18, a stacked panel buys its own height's materials: ZERO delta.**
  **188 problems**, every rule byte-identical again. The change is six
  arguments inside one existing `useMemo` plus a `const` at the top of its
  loop; no memo was added, removed or re-keyed, and its dep array did not move.

  ⚠ **A BROWSER A/B ON A TEMPLATE IS NOT A CONTROLLED COMPARISON, and that
  is worth knowing before quoting one.** The window seeder places one window
  per 12ft of wall AT RANDOM, so drawing the same Home tile twice gives two
  buildings that differ by a panel or two — here 101 wall + 23 safety gaps on
  one draw and 100 + 26 on the other. Every total downstream (weight, price,
  sheets, board feet) moves with that. A delta far larger than one panel is
  still evidence, and this one was (90 sticks of 2x4); a delta of the same
  order as one panel is not. For an exact figure, save the project and load
  the same file on both sides.

- **2026-11-18, the interior-wall elevation: ZERO delta.** **188 problems**,
  every rule byte-identical to the stride-3b run
  (`preserve-manual-memoization` 83, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **A new exported function, a narrowed prop type, a new optional prop,
  three JSX conditionals and a DELETED `useMemo` all measured zero together.**
  The deleted one (`interiorWallNotDrawnReviewEntries`, keyed on `[footprint]`)
  cost nothing to begin with — the 2026-11-17 note's rule from the other side:
  a memo over raw state is free, so removing one refunds nothing. And
  `viewerStops` kept its single `[footprint]` dep while its body became one
  function call, which is why extracting it was free.

  ⚠ **DO NOT RUN `npx prettier --write` ON A FILE IN THIS REPO.** Measured
  the hard way: `prettier --write app/page.tsx` rewrote **10,883 lines and
  deleted 5,317** in one command. This repo is NOT prettier-formatted — its
  line width and wrapping are its own — so prettier does not tidy a file here,
  it reformats the whole thing and buries a 100-line change inside a 16,000-line
  diff. Recovered by `git checkout HEAD -- app/page.tsx` and replaying the
  edits, which only worked because every edit had been made by a saved script.
  **Keep patch scripts; they are the undo for a mistake like this.** If a file
  genuinely needs formatting, match the surrounding style by hand.

  ⚠ **AND THE BROWSER FOUND A NUMBER OFF THE 1/8in GRID.** The new
  elevation printed `194.58333333333331"` as a dividing wall's height. Two
  separate faults behind one symptom: the label was rendered raw (`{eaveHeightIn}"`,
  fine for as long as a wall height was always whole), and the HEIGHT ITSELF
  was unquantized, because a purlin wall's rise is a roof plane's over a
  fraction of its run. The second is the one that mattered: it is a CUT
  height, the shop sheet was already rounding it to an eighth, and the model
  was holding a figure 1/24in away from the sheet. Both fixed, and the grid is
  now asserted. **A number that only a drawing ever shows is still a number
  somebody cuts to** — and no test was looking at it, because no test renders
  a label.

- **2026-11-18, B34 stride 3b (a wall that carries the roof is built up to
  it), +2.** `preserve-manual-memoization` 81 -> 83, **188 problems** against a
  freshly re-measured 186. Every other rule byte-identical and no correctness
  rule moved (`exhaustive-deps` 12, `refs` 29, `set-state-in-effect` 12,
  `purity` 1, `immutability` 1, `no-unused-vars` 35,
  `no-unescaped-entities` 15).

  Attributed by the flagged-SOURCE-LINE-TEXT multiset diff against a real lint
  run of the base commit (`git stash` the change, lint, pop). It printed three
  additions and one removal, and the removal is the useful half:

  - `+1  const roofBearingModel = useMemo(() => {` — the memo CALL itself.
  - `+2  }, [footprint, roofEnabled, roofFormFromProfile, roofTrussLayoutContext, gableEaveHeightIn, stories, maxPanelHeightIn]);`
    — that memo's own dep array, which touches **two** already-flagged values
    (`roofFormFromProfile` and `gableEaveHeightIn`).
  - `-1  }, [footprint, roofEnabled, roofFormFromProfile, roofTrussLayoutContext, gableEaveHeightIn, unitSystem]);`
    — the OLD `roofBearingReviewEntries` array, which **stopped being flagged**
    once its derivation moved into the new memo and its deps became
    `[roofBearingModel, maxPanelHeightIn, unitSystem]`.

  So the net is 3 - 1. Both halves of the 2026-11-15 rule holding at once: a
  dep array costs one per already-flagged value it touches, and **it stops
  costing when those values leave it**. Moving a derivation up into one memo
  that several readers share is close to free: you pay for the new array and
  you get the old ones back.

  ⚠ **Five dep arrays in this change gained `roofBearingModel` and cost
  NOTHING** — `strawWeight`, `totalWoodWeightKg`, `secondStoryAllInstances`,
  `trussPlateWallLengthTotalIn` and `roofBearingFabricationGroups`. They show
  in the diff as a removed line and an added line with the SAME count, because
  the array's TEXT changed while its flag count did not. Read the multiset
  diff, not the raw line list, or five unchanged arrays look like ten events.

  ⚠ **And three things that are not memos measured zero**: a plain
  `const wallPanelInstances = [...]` rebuilt every render over two instance
  lists, a new prop threaded through two components, and a module-level helper
  function in `Building3DView`.

  ⚠ **THE GATE MISSED THREE REAL DEFECTS AGAIN, and all three were
  pre-existing.** `tsc`, `vitest` and lint passed on a build where (1) the
  Project Summary counted 62 wall panels for a building whose shop drawings
  are 99, because `panelCounts.wall` counted SLOTS and a banded column is two
  or three panels; (2) `FootprintCanvas` labelled the plan from an instance
  list **it built itself** out of four arguments, so its own counter named the
  centre wall C1-C11 where the building names it C1-C33 and the `0109` on
  screen was a different panel from the `0109` on the sheet; (3) a banded
  safety gap's fabrication sheet was headed with the first instance's height,
  because `groupKeyFor` returns early for `safety-gap` on the thickness alone.
  All three had been true since Mid-Wall Bond Beams and only became visible
  when a flagship template started banding its walls. The reusable lesson:
  **when a change makes an existing shape COMMON, re-read everything that
  shape passes through** — a defect nobody has met is still a defect.

- **2026-11-18, B34 stride 5 (the interior walls are drawn): ZERO delta.**
  **186 problems**, every rule byte-identical (`preserve-manual-memoization`
  81, `no-unused-vars` 35, `refs` 29, `no-unescaped-entities` 15,
  `set-state-in-effect` 12, `exhaustive-deps` 12, `immutability` 1,
  `purity` 1).

  ⚠ **A new renderer that runs on EVERY RENDER cost nothing, and that is the
  reusable half.** `allInteriorSlotRects` is called inline in two components'
  JSX, not from a memo — so there is no dep array to touch an already-flagged
  value, and the rule from the 2026-11-15 entries holds from the other side
  again: **the budget is spent by `useMemo`s and by what their dep arrays
  touch, not by how much work a render does.** A second loop in
  `panelSlotBoxes3D` (outside `apps/web` entirely) and a new test file likewise
  measured zero.

  ⚠ **The one thing to be careful of here was the opposite of a lint
  question.** Both plan renderers now map over a CONCATENATED list — the
  outline's rects plus the interior ones — which meant un-nesting an existing
  `.flatMap(...).map(...)` into one `.map(...)`. `tsc` catches a bracket
  mistake there instantly, but nothing would have caught the alternative
  design: a SECOND pass that draws interior walls with its own colours,
  labels and handlers. One list is what keeps a dividing wall's panels
  behaving like every other panel, and it is worth preferring even though it
  is the fiddlier edit.

- **2026-11-18, B36 strides 2 and 3 (one panel number, and the label IS the
  number): ZERO delta.** **186 problems**, every rule byte-identical
  (`preserve-manual-memoization` 81, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **TWO new `useMemo`s cost nothing, and one of them REPLACED a memo**, which
  is worth separating. `panelNumbers` took the place of `installNumberByKey`
  and grew two deps (`exportableAssemblies`, `panelNumberLedger`) — neither
  flagged, so the 2026-11-15 rule holds again: one per ALREADY-FLAGGED value a
  dep array touches, nothing otherwise. `wallPanelNumberByName` is brand new,
  over `[allInstances, panelNumbers]`, and is free for the same reason.

  ⚠ **And `panelNumberContext` is deliberately NOT a memo** — a three-field
  object literal read off values already in scope, rebuilt every render and
  passed to six fabrication sheets. Memoising it would have cost one per
  flagged dep for no benefit; the sheets are not memo-gated on it.

  ⚠ **The rest of a large change measured zero**: two new panel-catalog modules
  and a deleted formatter, a rewritten CSV column, a renamed `PanelInstance`
  field, an optional prop threaded through FOUR drawing components, a new
  Review Log memo and two new test files.

  ⚠ **AND THE GATE MISSED THE ONLY REAL DEFECT, for the fifth time this week.**
  The new Review Log entry was filed with `status: "confirmed"`, and
  `toReviewLog` (calc-engine) keeps **only** `pending-BI-confirmation` entries
  — so it rendered in **no build at all** while `tsc`, `vitest` and lint passed
  clean. Found by reading the Review Log in the browser after pressing the new
  button. The narrow lesson: **a Review Log entry that is not
  `pending-BI-confirmation` does not exist.** The wider one is the same as
  2026-11-17's: a thing with no test and no type is only visible where a person
  looks at it.

- **2026-11-18, hold-the-pitch + B36 stride 1: ZERO delta.** **186 problems**,
  every rule byte-identical (`preserve-manual-memoization` 81,
  `no-unused-vars` 35, `refs` 29, `no-unescaped-entities` 15,
  `set-state-in-effect` 12, `exhaustive-deps` 12, `immutability` 1,
  `purity` 1).

  ⚠ Worth recording for the size of it: a rewritten resize seam
  (`footprintForBox` now carries and scales interior walls), two rewritten slot
  paths, a changed series generator in geometry, a changed guard, two new test
  files and a deleted Review Log entry — and **not one flag moved, because the
  change added no memo at all.** The rule from the 2026-11-15 entries holding
  again from the other side: the budget is spent by `useMemo`s and by what
  their dep arrays touch, not by how much code there is.

  ⚠ **And the real defect was again invisible to all three gates.** A resize
  deleted a Multiplex's interior walls — 63 wall panels to 34, roof 72 to 36 —
  and `tsc`, `vitest` and lint all passed. **The browser found it, and only
  because the verification happened to look at a panel COUNT.** The narrower
  lesson is the one worth keeping: the footprint and the SLOTS are two separate
  paths, so fixing the first made the building report *"3 interior walls are
  built and priced"* while 33 of its panels were missing from the cut list.
  **A wall existing is not a wall having panels.**

- **2026-11-17, B34 stride 4 (the Multiplex tile at 8:12): ZERO delta, after a
  +3 that was diagnosed and fixed rather than recorded.** Final: **186
  problems**, every rule byte-identical to the stride-3c run
  (`preserve-manual-memoization` 81, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **THE FIND, AND IT IS A NEW RULE: reading a component value from a
  handler declared ABOVE it costs this budget.** The first run came back
  `preserve-manual-memoization` **81 -> 84, +3**, and the source-line diff
  printed three lines that are all the same cause:

  ```
  +1  roofFormFromProfile,
  +1  [footprint, thicknessIn, roofFormFromProfile, roofTrussLayoutContext, gableEaveHeightIn, gableEndsFullHeight],
  +1  }, [footprint, roofEnabled, roofFormFromProfile, roofTrussLayoutContext, gableEaveHeightIn, unitSystem]);
  ```

  Nothing was added to those arrays. **`roofFormFromProfile` itself BECAME a
  flagged value**, and then cost one in each of the three dep arrays that
  touch it — including one array that was already flagged for a different
  dep, which is why the multiset diff shows it as +1 rather than as unchanged.

  The cause: `refreshRoofForShapeChange` (declared around line 4,100) started
  reading `roofFormFromProfile` (declared around line 8,450). The value escapes
  into a function defined *before* it, so the compiler stops treating it as
  preservable and everything downstream of it flags.

  ⚠ **Fixed rather than recorded as an exception, and the fix was also more
  correct.** The derivation moved into `roofPitchFromRise.ts` as a pure
  `roofFormFromProfilePositions(walls, gableEndWallIds, positions)`. The
  handler now asks it about the **OLD footprint**, which is the honest question
  anyway — the stored rise was measured under the old building's form, not
  the new one's. Same family as the 2026-11-16 note about a plain helper
  function in the component body: **if a handler needs a derived value, give it
  a pure function, not a closure over the component's own const.**

  ⚠ **`no-unused-vars` then read 36**: `gableProfilePointIsShedEnd` in
  `page.tsx`, dead the moment the derivation moved out — the only remaining
  mention was in a comment. Removed, not silenced. **Third time this week that
  an extraction orphaned its import**, so it is worth making a habit: after
  moving a derivation into a module, grep the old file for the helpers it used.

- **2026-11-17, B34 stride 3c (a wall under each roof purlin), +1.**
  `preserve-manual-memoization` 80 -> 81, **186 problems**. Every other rule
  byte-identical and no correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1, `no-unused-vars` 35,
  `no-unescaped-entities` 15).

  Attributed by the single-file bisect plus the flagged-SOURCE-LINE-TEXT diff,
  which printed **exactly one added line and nothing else**:

  `}, [footprint, roofEnabled, roofFormFromProfile, roofTrussLayoutContext, gableEaveHeightIn, unitSystem]);`

  It is `gableEaveHeightIn`, added to `roofBearingReviewEntries`' dep array
  because that memo now builds the roof planes to work out the panel bands.
  Same already-flagged value that cost +1 on 2026-11-16, and the rule holding
  again: **one per already-flagged value a dep array touches.**

  ⚠ **And it is forced.** Drop the dep and `exhaustive-deps` rises instead,
  which may never rise. One rationed error against one banned one, the same
  trade as the 2026-11-15 ridge-beam entry.

  ⚠ **A brand-new `useMemo` cost NOTHING again** — `roofBandCount`, over
  `[deckPanelTakeoff]`. One dep, and that dep is not itself flagged, however
  large a thing it is. So is everything else in a change of this size: a new
  geometry module and its tests, a rewritten roof loop in `deckPanelTakeoff.ts`
  (a run becomes N runs), two new interface fields, a new template option, a
  deduped facing list in `Building3DView.tsx`, and a new test file.

  ⚠ **AND THE GATE MISSED THE REAL DEFECT AGAIN, for the fourth time this
  week** — though this one was not found in the browser either. Stride 3
  stopped building the ridge beam and its posts when a wall runs under the
  ridge, and `deckPanelTakeoff` went on laying the extra structural girts that
  go **underneath those posts** into the floor panels: six girts of
  reinforcement for posts that are not built, on every Multiplex, in the shop
  sheets and in the weight. It changes no panel COUNT, so nothing on screen
  moves and no existing test could see it. **Found by reading the function
  while waiting for a lint run.** The lesson is narrower than "open the
  browser": **when you stop building a part, grep for what else was built
  FOR it.**

- **2026-11-17, B34 stride 3 (the centre wall carries the ridge): ZERO delta.**
  **185 problems**, every rule byte-identical to the stride-2 run
  (`preserve-manual-memoization` 80, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **A NEW `useMemo` WITH FIVE DEPS COST NOTHING**, and one of them is
  another memo. `roofBearingReviewEntries` is keyed on
  `[footprint, roofEnabled, roofFormFromProfile, roofTrussLayoutContext,
  unitSystem]`, and `roofTrussLayoutContext` is itself a `useMemo` — but it is
  not a FLAGGED one, and that is the whole rule. The 2026-11-15 note said "one
  per already-flagged value a dep array touches"; it is easy to misread as "one
  per memo a dep array touches", which is not the same thing and would have
  predicted +1 here. **Check whether the dep is flagged, not whether it is a
  memo.**

  ⚠ **A CORRECTION TO THE STRIDE-2 ENTRY BELOW: its error/warning split was
  mis-transcribed as 137 / 48.** The per-rule table in it is exactly right and
  is the same table as this run's, and that table forces **138 errors / 47
  warnings**: `no-unused-vars` (35) and `exhaustive-deps` (12) are the only
  severity-1 rules in this config, and 35 + 12 = 47. Nothing moved between
  runs. **When the per-rule table and the totals disagree, trust the table**
  — it is the thing the gate is actually about, and it is the half that gets
  read.

- **2026-11-17, B35's install sequence, +2 (`preserve-manual-memoization`
  78 -> 80).** No correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1,
  `no-unescaped-entities` 15), and `no-unused-vars` came back to its baseline
  35 after a fix, below.

  Attributed by the multiset diff of flagged SOURCE-LINE TEXT, which printed
  exactly two lines and no noise:

  - `const installSequence = useMemo(() => {` — **the memo call itself**.
  - `stories.length,` — an already-flagged value **in that memo's own dep
    array**.

  So this is the 2026-11-02 Derivation Sheet's pattern rather than the
  2026-11-15 one: the `useMemo` call CAN flag on its own, and then it costs one
  more per already-flagged dep it touches. Worth holding both notes together —
  *"a memo costs one per already-flagged value its dep array touches"* is the
  reliable half; whether the call line itself flags depends on what the memo
  closes over.

  ⚠ **Two OTHER new memos in the same change cost nothing** —
  `installNumberByKey` (deps `[installSequence]`) and
  `wallInstanceDirectionByName` (deps `[allInstances]`). One clean dep each.
  And so did everything else in a large change: three new modules outside
  `apps/web`, a new local module and its tests, a rendered chip with its CSS,
  a new CSV column, and **six fabrication-sheet call sites** rewired.

  ⚠ **`no-unused-vars` read 37 for one run, and that was a real fix rather
  than an exception.** The two were `InstallPhase` and `InstallSequenceItem`,
  type imports in `page.tsx` that went dead the moment the item-building logic
  was extracted into `installSequenceItems.ts`. Removing them took `page.tsx`
  from 16 to 14 in a single-file run, i.e. the whole-app count back to 35.
  **An unused import is sometimes a missing feature and sometimes a leftover;
  this one was a leftover, and the extraction is why.**

  ⚠ **AND THE GATE MISSED EVERY REAL DEFECT IN THIS CHANGE, for the third time
  in two days.** All four of B35's ordering faults — roof panels numbered with
  the floor deck, the gable row numbered backwards, the truss plates out of
  clockwise, the deck and tilted rows scrambled — passed `tsc`, `vitest` AND
  lint, and were found by reading 86 numbered chips off a shop packet **in the
  browser**. They were invisible because the logic lived inside a `useMemo`.
  It is now its own module with its own tests. **If a `useMemo` is deciding
  something a person could be wrong about, it is in the wrong place.**

- **2026-11-16, the corner mitre's girt row and nailer: ZERO delta.**
  183 / 136 / 47, every rule byte-identical again
  (`preserve-manual-memoization` 78, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **A new Review Log entry cost NOTHING, and the reason is reusable: it went
  INTO AN EXISTING MEMO rather than beside it.** The corner-panel
  no-girt-row entry was added to `gableMitreRefusedReviewEntries`, whose dep
  array grew three values — `isSquareBalePanelization`, `wallPlanMitreByWallId`
  and `heightIn` — and **none of the three is itself flagged**, so the rule
  from 2026-11-15 holds for a sixth time: one per already-flagged value a dep
  array touches, nothing otherwise. Compare the gable's own entry a few hours
  earlier, which cost +1 only because it needed `gableEaveHeightIn`. **Adding
  to a memo you already pay for is the cheapest shape there is**, and here it
  was also the right one: the two entries are the same finding one story apart
  and belong next to each other in the log.

  ⚠ **AND THE GATE AGAIN DID NOT CATCH THE REAL DEFECT**, for the second time
  in a day on this same feature. All three gates passed on a build where the
  app's own 15½in corner panel had **two girt bars 2.482in inside each other**
  — because every test built a 25½in panel (`COLUMN_TOTAL_WIDTH_IN`, the
  COLUMN's width and one a corner panel never has). **The browser's Review Log
  named it in one line.** Open the preview on anything that touches the
  catalogue's shared builders, and check it at the size the app EMITS, not the
  size the constant is named after.

- **2026-11-16, proposals (stride C): ZERO delta.** 183 / 136 / 47, every rule
  byte-identical to the corner-mitre run earlier the same day
  (`preserve-manual-memoization` 78, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ Worth recording for the size of it: three API routes, a server component,
  **two new client components**, a display module, three test files, and two
  props threaded through `HomePage` and `page.tsx` — and not one flag moved.

  ⚠ **Why, and it is reusable:** neither new client component has an EFFECT
  at all. `SendAsProposal` and `AdoptProposal` are `useState` plus event
  handlers, so `set-state-in-effect` cannot rise and there is no dep array to
  touch an already-flagged value. The server component has no hooks. That is
  the same rule from the 2026-11-15 entries read from the other side: the
  budget is spent by `useMemo`s and by what their dep arrays touch, and a
  component that memoises nothing is free however much it does.

- **2026-11-16, the gable row's 22½° corner mitre, +1.**
  `preserve-manual-memoization` 77 -> 78 (**183 / 136 / 47** against the
  dual-bevel run's 182 / 135 / 47). Every other rule byte-identical and no
  correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1, `no-unused-vars` 35,
  `no-unescaped-entities` 15).

  One line, **`page.tsx:12567`** — `gableEaveHeightIn` in the dep array of the
  new `gableMitreRefusedReviewEntries` memo. The rule from 2026-11-15 holding a
  fifth time: one per already-flagged value a dep array touches, nothing for
  the memo itself. Its other five deps (`allInstances`, `thicknessIn`,
  `gablePlanMitreByTile`, `includeNailer`, `girtStyle`) cost nothing.

  ⚠ **A whole new `useMemo` cost ZERO again** — `gablePlanMitreByTile`, over
  `[footprint, gableTilesByWallId, thicknessIn]`. Same shape as
  `trueGableEndWallIds` on 2026-11-15: its deps are state and other memos that
  are not themselves flagged, so the memo is free no matter how much work it
  does. And the rest of the change — a new geometry export, a new catalogue
  module, a rewritten girt row, a prop threaded through two components, a plan
  shear on a 3D mesh and two new test files — measured zero.

  ⚠ **THE CHEAP BISECT WORKS AND IS WORTH THE TWO MINUTES.** Linting
  `app/page.tsx` ALONE reproduced this rule's count exactly (**77** at HEAD,
  78 with the change), and the whole-app run confirmed all 78 are in that one
  file. Method, which is the 2026-11-15 note's own and has now been used
  twice without a phantom:

  ```
  cp apps/web/app/page.tsx <scratchpad>/page_new.tsx
  git checkout HEAD -- apps/web/app/page.tsx
  (cd apps/web && node --max-old-space-size=6144 ../../node_modules/eslint/bin/eslint.js app/page.tsx -f json > base.json)
  cp <scratchpad>/page_new.tsx apps/web/app/page.tsx
  ```

  then resolve each run's flagged line numbers against ITS OWN file, sort the
  resulting source-line TEXT, and `diff`. Here that printed exactly one added
  line, `gableEaveHeightIn,` — and because that text occurs four times in the
  file, the last step is to go back to the JSON and find which of the four
  line numbers is new. Three were already flagged (8416, 8655, 12257); 12567
  is the new memo.

  ⚠ **The whole-app run took ~15 minutes twice and produced a ZERO-BYTE file
  both times when a dev server was running beside it.** ESLint only writes the
  JSON at the end, so 0 bytes mid-run is normal — but at 6144 with Next's dev
  server competing for memory it never finished. Stop the preview server
  first. A good run's stderr is still the one benign Babel note.

- **2026-11-15, the octagon's roof meeting its walls, +2.**
  `preserve-manual-memoization` 74 -> 76. Every other rule byte-identical, no
  correctness rule moved (`exhaustive-deps` 12, `refs` 29,
  `set-state-in-effect` 12, `purity` 1, `immutability` 1, `no-unused-vars` 35).

  Both are the one new `gableWallRoofTops` memo — the `useMemo` itself and its
  dep array `[footprint, roofProfilePointHeightsFt, gableStructuralPanelWallIds,
  gableEaveHeightIn]`. Nothing else in the change moved a single flag, which is
  worth knowing given how much of it there was: a new geometry module, a
  widened gable-wall set, a new seeder parameter and three rewritten call
  sites all cost **zero**. The budget is spent by memos, not by code.

  ⚠ **And not by every memo.** A SECOND memo added in the same change —
  `trueGableEndWallIds`, over `[footprint, gableEndWallIds]` — measured
  **76 again, free**. Both of its deps are plain `useState` values, where
  `gableWallRoofTops` depends on `gableStructuralPanelWallIds` and
  `roofProfilePointHeightsFt`. That is the rule from the ridge-beam note
  holding a third time: **the cost is one per ALREADY-FLAGGED value a dep
  array touches, and nothing for the memo itself** — so a memo over raw state
  is free no matter how much work it does.

  ⚠ **AND THE ATTRIBUTION METHOD ABOVE HAS A TRAP THAT CAUGHT ME.** "Diff the
  flagged SOURCE LINE TEXT" is right, but the OLD run's line numbers have to be
  resolved against the OLD FILE, which by then is no longer on disk. Resolving
  them against the edited file reported **60-odd phantom new entries** and
  buried the two real ones. Get the old text out of git first:

  ```
  git show <commit>:apps/web/app/page.tsx > old.tsx
  ```

  then read each old message's line from `old.tsx` and each new one from the
  working file. Done that way the delta here came out as exactly two lines,
  both in the new memo, and no noise at all.

  ⚠ **How to bisect this rule cheaply, which was the real find.** The
  whole-app run takes ~10 minutes, but linting **`app/page.tsx` alone**
  finishes in about a minute and reproduces this rule's count exactly
  (62 at `d3dfff8`). The warning further up about a single-file run taking
  over ten minutes was at 4GB; at 6144 it is fast. Copy `page.tsx` aside,
  `git checkout HEAD -- app/page.tsx` to confirm the baseline, then put
  changes back in groups.

- **2026-11-21, the roof bracing's 3D members: ZERO delta.** **188 problems**,
  141 errors / 47 warnings, every rule byte-identical
  (`preserve-manual-memoization` 83, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ The change adds **one file to `apps/web`** — a test — and it carries no
  flags of its own, so the rule from the 2026-11-18 entries holds again: the
  budget is spent by `useMemo`s and by what their dep arrays touch, and
  nothing here is a memo. The rest of the stride is in
  `packages/panel-catalog`, which this gate never lints.

  ⚠ **THE END-TO-END TEST IS IN `apps/web` BECAUSE NO PACKAGE CAN HOLD IT, and
  that is worth reaching for deliberately.** The roof bracing figure lives in
  `@building-integrity/geometry`; the panel and its members live in
  `@building-integrity/panel-catalog`; neither depends on the other and
  neither should. `apps/web` is the first place both are in scope. **Both
  defects this stride found were defects of the JOIN** — every brace board
  buried inside both top joist chords (200 overlap pairs on one roof), and 80
  more inside an end lid because the figure was held back by a constant
  instead of by the panel's own geometry. Each package's own tests passed
  throughout, because each was right about its own half. When two leaf
  packages have to agree about a shape, the test for that agreement belongs
  here, and `overlappingMemberPairs` is what makes it cheap to write.

  ⚠ **AND WHEN THAT TEST HELPER TURNS OUT TO BE THE RECIPE, PROMOTE IT RATHER
  THAN COPY IT.** The next stride wired this bracing into the building, and
  the production code it needed was exactly the helper the test had grown:
  clear band, figure, snap, slice, members, in that order. It moved to
  `app/roofBracePlan.ts` and the test now calls it, so the app and the
  assertions cannot brace a run differently. A second copy would have been
  two recipes that agree today.

- **A FEATURE CAN CHANGE WHAT COUNTS AS A UNIQUE PART, and two tests will
  tell you by failing in ways that sound unrelated** (2026-11-21, roof
  bracing). Adding plane-wide bracing put the brace geometry into the deck
  panel group key — it had to, or a whole run would be fabricated from
  whichever panel grouped first. Consequences, both found only by running the
  suite: the 24x48 fixture's *"a handful of parts"* assertion went from under
  10 to 24, and an OCTAGON test that compared the cut roof's group count
  against the box roof's INVERTED, because the box roof is braced and the
  mitred one is refused bracing. The second is the instructive one: that
  assertion had been a proxy for *"the mitre splits parts"*, and a proxy
  stops measuring what it was written for the moment something else moves the
  same number. It now asserts the thing directly, against the panels' own
  widths and spans. **When a test fails on a count rather than a value, ask
  what the count was standing in for before you re-pin it.**

- **2026-11-22, the roof zigzag replacing the carrot: ZERO delta.** **188
  problems**, 141 errors / 47 warnings, every rule byte-identical
  (`preserve-manual-memoization` 83, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1). Verified as a tuple-level diff against the
  previous run's JSON rather than a count comparison: 0 added, 0 removed.

  ⚠ **The run before it was 191, and all three were avoidable.** See the
  lint-diff note above. A new module in `packages/` is not linted by this
  gate at all — only `apps/web` is — so `roofZigzagBracing.ts` contributed
  nothing either way.

- **2026-11-22, the roof brace's face: ZERO delta.** **188 problems**,
  141 errors / 47 warnings, every rule byte-identical
  (`preserve-manual-memoization` 83, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1). The only `page.tsx` edit was prose inside an
  existing Review Log note and an existing sheet paragraph — no new memo, no
  new dep, no new JSX — so zero was the expected answer and it was still
  measured rather than assumed. JSON 2,275,140 bytes against the previous
  stride's 2,274,942; stderr the one benign Babel `page.tsx` note.

  ⚠ **Dropping a now-unused PARAMETER is a lint-driven call, not a style
  one.** `roofBraceTopFaceClearZIn` stopped needing `panelDepthIn` once the
  slice moved to y=0. Leaving it would have been +1 `no-unused-vars` against
  a baseline of 35, so it came out of the signature and all five call sites
  changed with it.

- **2026-11-21, the girts dodging the bracing: ZERO delta.** **188 problems**,
  141 errors / 47 warnings, every rule byte-identical
  (`preserve-manual-memoization` 83, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1).

  ⚠ **A NEW `useMemo` COST NOTHING AGAIN** — `girtBraceDodgeReviewEntries`,
  over `[deckPanelTakeoff, unitSystem]`. Neither dep is itself flagged
  (`deckPanelTakeoff` is a memo but not a flagged one; `unitSystem` is plain
  state), so the 2026-11-15 rule holds once more: **the cost is one per
  ALREADY-FLAGGED value a dep array touches, and nothing for the memo itself.**
  A new paragraph of JSX on the deck sheet, a new field on the takeoff group
  and a corrected sentence in an existing entry all measured zero too.

- **A TEST THAT BUILDS ITS OWN OPTIONS CANNOT SEE THE WIRING, and a mutation
  run is what says so** (2026-11-21, the girt dodge). Deleting the one line in
  `deckPanelTakeoff.ts` that hands a roof panel its brace bands left **every
  test green**: the end-to-end brace test constructs `FloorRoofPanelOptions`
  itself, and the catalog's tests call the planner directly, so nothing was
  looking at the seam between them. The whole feature could have shipped
  unwired. The fix is a test that reads `group.options` off the REAL takeoff
  and then checks the consequence in the MEMBERS — not one that rebuilds the
  options and re-derives the answer. **Whenever a feature's value is "X now
  reaches Y", assert it on the object Y actually receives.**

- **An equivalent mutant is a result, not a gap — prove it by measurement**
  (same stride). `blockerOf` sorts the blocking bands by start, descending, and
  flipping that to ascending survived every test. It is not a hole: walking
  down one band at a time and jumping straight to the earliest blocker reach
  the SAME station, because any intermediate position a band leaves clear is
  one the earlier band already covered. Rather than argue it, both orderings
  were run over **4,000 random band sets and produced byte-identical
  stations**. Two vitest runs and a `diff`. Do that before either chasing a
  survivor with a new test or waving it away.

- **A mutant can HANG the suite, and a killed mutation script leaves the mutant
  in your tree.** One mutant here removed the pull-back's lower bound, which let
  the walk run its 4,096-iteration guard building girts into a panel; the run
  blew past ten minutes with its output buffered behind `| tail`. `TaskStop`
  killed it **before its `finally` restored the file**, and `const lowerBoundIn
  = -1e9;` was sitting in `floorRoofPanelMembers.ts` afterwards. Two habits:
  give `subprocess.run` a `timeout=` so a hang counts as caught, and **`git
  status` the tree after killing any script that edits files.**

- **A CENTRELINE IS NOT A BOARD, and a geometric argument about LINES has to
  be re-checked against the SOLID** (2026-11-22, the roof zigzag). The whole
  design rested on "an odd number of traverses per bay leaves the chain on the
  opposite joist, so no diagonal ever lands on a girt". True of the
  centrelines. False of the boards: a piece is `PLATE_2X4_WIDTH_IN` across, so
  each end's corners run `(width/2)/cos(angle)` — 2.14in at 36deg — further
  along the span than its endpoint does, straight into the girt. **24
  brace-against-girt pairs per group on the Tank, invisible to every
  centreline test.** Whenever a claim is about where lines meet, ask what the
  material around them is doing.

- **AN UNCONVERGED FIXED POINT READS AS A COLLISION** (same stride). The inset
  that holds a board off a girt depends on the angle and the angle on the
  inset, so it was iterated four times. That leaves a residual around 1e-5in,
  which sounds like nothing — and is not, because `overlappingMemberPairs`
  forgives a shared face only within **1e-6**. Every bay boundary reported an
  overlap, all of them **0.0000in deep**. Fixing n first and iterating the
  inset alone makes the map a contraction; it then lands on the exact flush
  butt the joint is supposed to be. **If a solver feeds a tolerance-based
  check, converge it rather than iterating a fixed count.**

- **DIFF THE LINT JSON, DO NOT EYEBALL THE COUNTS** (same stride). The gate
  came back 191 against a baseline of 188, all `no-unused-vars`. Two were real
  (an import the rewrite orphaned, a map callback's unused index). The third
  was **a temp probe file left behind in `apps/web/app`** — which had also
  been quietly inflating the test count. Counting per rule would never have
  found it; a `Counter` diff of the two runs' JSON named all three in one
  step, including the file that should not have existed. **Keep the previous
  run's JSON and diff (file, rule, message) tuples.**

- **A COMMENT CAN STATE THE DEFECT AS ITS PREMISE, and then every test agrees
  with it** (2026-11-22, the roof brace's face). Every roof brace board in
  this app was nailed to the panel's **INTERIOR** face for its whole life.
  The cause was one line whose own comment asserted the false bit: *"a roof
  panel's exterior face is the far one in depth, so this is measured back
  from `panelDepthIn`"*. It is not. **`yIn` is measured FROM the exterior
  face on every panel here** — `PanelMembersGroup`'s frame doc says
  *"Z=depth from its exterior face"*, the wall chevron documented *"on the
  exterior wythe"* is `yIn: 0`, and the floor's toe-up pair puts the exterior
  board at 0–3.5in against the interior one at 12–15.5in. A roof panel's own
  silhouette settles it too: the **y=0 edge runs the full span** while the
  y=depth edge is cut back at both ends, which is Tommy's *"top face is the
  long point"*.

  ⚠ **NO GATE COULD SEE IT, because every derived number is face-invariant.**
  The figure, the bay choice, the snap, the slicing, the cut lengths, the
  angles, the overlap counts, the weight and the price are all identical on
  either face — only which side of the panel the board is nailed to changed.
  Found by Tommy looking at the 3D view: *"diagonal roof bracing is appearing
  on the bottom/underside of the roof panels instead of the exterior/top"*.
  **Eleventh time he or the browser found what the three gates could not.**

  ⚠ **THE REUSABLE LESSON: when a comment and an assertion disagree, the
  COMMENT is the spec.** Three places pinned the wrong face while their own
  prose stated the right intent — a describe block named *"a 2x4 lying flat
  on the exterior face"* asserting `y0 = PANEL_DEPTH_IN - 1.5`; a comment
  reading *"its exterior face, which on a roof panel is the top"* sitting
  directly above `expect(...yIn).toBeCloseTo(group.options.depthIn - 0.75)`;
  and a test comment explaining a SURVIVING MUTANT by reciting the defect as
  fact (*"on every real roof the eave end's clear band is 0 at every
  width"* — true of the interior face, false of the exterior one). Prose that
  contradicts the number next to it is a defect report, not decoration.

  ⚠ **AND THE BLAST RADIUS WAS IN THE CONSEQUENCES, not the boards.** The
  clear band on the real top face is `2.37 .. 144.28` where the interior read
  `0 .. 144.28`, because the eave lid's face studs reach z 2.37 and nothing
  caps the interior face at the eave at all. That moved every bay boundary,
  so: the 48ft plane's before-count went 99→98 pairs, the dodge's girt bill
  went 12→15 / 29→30 / 123→122, and **the stuck-girt case went from reaching
  NO Home template to reaching five of nine** (the Multiplex alone has 16).
  A one-line face change is not a cosmetic change when anything downstream
  reads the panel's members to decide where to put something.

- **A literal space next to a JSX expression does not survive** (same stride).
  `{count} of this panel&apos;s ...` rendered as **"1of this panel's"** on the
  shop sheet — the text node came back with no leading space. `tsc`, `vitest`
  and lint all passed; only reading the page showed it. This file's own house
  pattern is `{" "}`, and the sturdier answer for a sentence built from a
  number is **one template literal** rather than JSX text wrapped around an
  expression. Ninth time the gates missed what the browser found.

  ⚠ **And the SAME paragraph had a second defect the browser found a few
  minutes later, which is the more useful one.** Its condition was
  `shiftedCount > 0 || crossesBraceCount > 0`, but its first sentence assumed
  shifting had happened — so a panel with a girt that had NOWHERE to move
  and none that did printed *"0 of this panel's anti-twist girts are NOT on the
  plain 5ft stride ... moved back by up to 0in"*. Three such panels on a
  40 x 20 peaked roof. **When a block is shown on `A || B`, every sentence in it
  must be true under A alone and under B alone** — or it wants two blocks. No
  test can see this: both sentences are prose, and the numbers behind them were
  already correct.

  ⚠ **Worth knowing HOW the second one was found, because the first attempt
  failed.** None of the eight Home templates reaches the stuck case; the one
  that does is the 40 x 20 peaked fixture from `deckPanelTakeoff.test.ts`. It
  was reached in the browser by drawing The Tank and typing into the Width and
  Depth dimension HANDLES — which are canvas-drawn, so `querySelector('input')`
  finds nothing until the handle is clicked, and then the textbox exists and
  `form_input` works on it. **If a test fixture exercises a branch no template
  does, build that fixture's building in the browser rather than trusting the
  branch.**

- **Lint does not work from a git worktree that has no root `node_modules`,
  and it fails in TWO different ways depending on how you invoke it.**
  `npm run lint --workspace=apps/web` from the worktree dies immediately
  with `MODULE_NOT_FOUND` (no `eslint` under the worktree's root
  `node_modules`). Pointing at the MAIN checkout's eslint binary with cwd
  inside the worktree does not fail — it **hangs**; a reviewer burned 40+
  minutes that way on 2026-09-29 with no output. Both end the same place:
  the gate unverified. Either `npm install` in the worktree, or run lint
  in the MAIN checkout against the merged tree, where it finishes in
  minutes. **Never restate a lint number you did not observe yourself** —
  say the gate is unverified instead.
- **A worktree's `node_modules` may hold only a `.vite` cache**, in which
  case `@building-integrity/*` resolves UP to the main checkout and your
  tests, typecheck and dev server all measure the *other* copy of the
  package — not your diff. Create junctions at
  `<worktree>/node_modules/@building-integrity/{geometry,calc-engine,panel-catalog}`
  pointing at the worktree's own `packages/*`, and verify before trusting
  any number you measure there.
- **The baseline, measured on `main` @ `ac55a39` (2026-09-29): 167 problems,
  119 errors / 48 warnings.** Compare against a fresh run of the base
  commit rather than trusting this figure as it ages. Re-measured on
  2026-11-01 @ `0a713cb`: **166 problems, 120 errors / 46 warnings**, per
  rule `exhaustive-deps` 12, `immutability` 1,
  `preserve-manual-memoization` 62, `purity` 1, `refs` 29,
  `set-state-in-effect` 12. Re-measured again later the same day @ `fb9bc2e`:
  **168 problems, 120 errors / 48 warnings** — every rule above unmoved, the
  two extra warnings both `no-unused-vars` in `projectFile.test.ts`, which
  grew by 49 lines over the commits in between. Worth keeping as the shape of
  this gate: a total that drifts while every rule that matters sits still.
  Re-measured 2026-11-02 after B16/B17/B20: **164 problems, 116 errors / 48
  warnings**, with `preserve-manual-memoization` down to 58 (B16 deleted two
  memos). After B18 it is **167 / 119 / 48** — see the recorded exception
  for the Derivation Sheet further up this list.
- **⚠ Do NOT read a value from `@building-integrity/panel-catalog` at MODULE
  SCOPE in `page.tsx`.** Turbopack splits `data.ts` into parts, and a value
  declared late in that very long file is not evaluated before this module's
  top-level code runs: it throws `ReferenceError: <name> is not defined` **at
  module evaluation**, which takes the whole page down. Measured 2026-11-01
  on `beamPriceRatePerSqFt` (declared ~line 900 of `data.ts`). It is a LOAD
  ORDER problem, not a missing export — `priceRates`, declared ~line 855 of
  the same file, resolves at module scope perfectly well, and `npx tsc
  --noEmit`, `vitest` and the lint gate all pass while the dev server 500s.
  Deleting `.next` does not help. **Read catalog values inside a function or
  a component**, where every other catalog read in the file already happens
  — see `phase2Assumptions()`, which was a `const` array until it quoted one.

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

- **2026-11-16, the floor deck cut to the building: ZERO delta.** 181 / 134 / 47,
  every rule byte-identical to the 2026-11-15 baseline —
  `preserve-manual-memoization` 76, `no-unused-vars` 35, `refs` 29,
  `no-unescaped-entities` 15, `set-state-in-effect` 12, `exhaustive-deps` 12,
  `immutability` 1, `purity` 1.

  ⚠ Worth recording for the size of it: a new geometry module, a new option on
  the floor/roof panel builder, three rewritten member builders, a sheared 3D
  prism, a new group field and a new paragraph of JSX on the fabrication sheet
  — and **not one flag moved**. That is the rule from the 2026-11-15 entries
  holding again from the other side: **the budget is spent by `useMemo`s and by
  what their dep arrays touch, not by how much code there is.** This change
  added no memo at all.

  ⚠ **The one delta there WAS got fixed rather than recorded.** An intermediate
  run read `no-unused-vars` **36**: `floorRoofPanelCutLengthIn` imported into
  `deckPanelTakeoff.ts` and never called. It was a real omission, not a style
  nit — the panel's long point is the number a shop cuts to, and nothing was
  carrying it. It became `DeckPanelTakeoffGroup.cutLengthIn` and then a line on
  the fabrication sheet. **An unused import is sometimes a missing feature;
  check which before silencing it.**
- **⚠ LINE ENDINGS: this repo is LF, in the repository AND in the working
  tree, and `.gitattributes` now enforces it.** `* text=auto eol=lf`, with a
  guard test (`apps/web/app/lineEndings.test.ts`) that fails on any tracked
  file that goes mixed. Before that rule existed, `core.autocrlf=true` gave a
  CRLF working tree while every tool here writes LF unconditionally — bash
  heredocs, the scratchpad patch scripts, the OBJ exporter — so appending to
  a file left it **HALF AND HALF, with no warning at all.**

  Three ways it bit, all measured rather than imagined:

  1. **Patch scripts matched ZERO anchors.** They sniff the convention
     (`nl = "\r\n" if "\r\n" in s else "\n"`); a mixed file answers CRLF
     while the lines being targeted are LF. Two scripts in one hour.
  2. **Files drifted.** A script that picked CRLF rewrote the LF lines too,
     flipping a file a few lines at a time.
  3. **An unreviewable commit.** `page.tsx` once staged as **21,789
     insertions / 21,205 deletions for a 172-line change** — 21,315 carriage
     returns its parent did not have. Normalising to LF before staging turned
     the same change into 635/49. A diff like that destroys review and
     `git blame`.

  ⚠ **`git add --renormalize` DOES NOT FIX A CRLF-COMMITTED FILE, and that
  is documented git behaviour, not a misconfiguration.** `text=auto`
  deliberately leaves alone any file that was *committed* with CRLF, to avoid
  churn. It staged **nothing** here. The one such file
  (`WallElevationDiagram.tsx`, 3,013 CRLF lines in its blob) had to have its
  bytes rewritten and committed as an ordinary change. If the guard ever
  fails on a file whose BLOB is CRLF, renormalize will not help.

  ⚠ **`git checkout-index -a -f` does not convert an existing working tree
  either** — it skips files whose stat info looks current. A *fresh* checkout
  of a deleted file does come out LF, which is how that was confirmed. To
  convert in place, rewrite the bytes directly; the blobs are already LF, so
  nothing changes in git.

  ⚠ **AND `git status` WILL DISAGREE WITH `git diff` WHILE YOU DO IT.** After
  rewriting 338 files to LF, `git status` listed every one as ` M` and
  `git update-index --refresh` said "needs update" and exited 1 — while
  `git diff --name-only` reported **0**. The size changed, so the cached stat
  is stale, and changing `.gitattributes` forces a re-filter. **Trust the
  index hash, not the status letter**: `git hash-object --path=<p> -- <p>`
  against `git ls-files -s` settles it in one command. Here all 929 entries
  hashed identically, and `git add -u` only refreshed the cache.

  ⚠ **A doubled CR hides inside a mixed file and survives every gate.** Line
  18 of `WallElevationDiagram.tsx` ended `\r\r\n` — a CRLF-aware script
  writing `\r\n` onto a line that already ended in `\r`. In TypeScript a
  `\r` is whitespace, so it compiled, linted and tested clean, and no editor
  shows it. Found by counting bytes. The guard checks for it separately from
  mixed-ness for that reason.

  ⚠ **Do not stash or check out while a 15-minute lint run is in flight.**
  Doing it once here swapped two files underneath ESLint and made the run
  worthless; it had to be killed and repeated. Measure the gate on a tree
  that is not moving.

## A diagonal on a RAKED panel (2026-12-01)

⚠⚠ **A board's end face reaches further along the span when the joist it is
cut on is RAKED, and the two ends of one board do not reach the same
distance.** `(w/2) / cos(angle)` is the span-extent of an end face cut on a
plane of CONSTANT X; it is wrong the moment the cut line tilts. The real
figure is

```
halfReach = (w/2) x sec(angle) / |s - slope x tan(angle)|
```

where `s` is +1 when the board runs toward the far joist and -1 when it runs
back, and `slope` is that END's own joist (`dx` per inch of span) — the one it
leaves for the start face, the one it arrives at for the end face. It reduces
to the old formula at slope 0.

Getting this wrong is not subtle and it is not caught by any angle or length
check: laying a ring panel's zigzag with one inset everywhere produced **four
overlapping member pairs** — two boards burying their corners in each other at
a node, two more driven into a girt at a bay boundary. The whole purpose of
the inset is that those corners only TOUCH (his rule, 2026-11-22: *"the
edge/tip of one should meet the edge/tip of the other"*). **The overlap audit
is the gate for this, not the eye.**

⚠ **A traverse's RUN across a raked panel is not the perpendicular width.**
Toward the far joist it is `(width + widthSlope x y) / (1 - qSlope x tan)`;
back toward the near one, `/ (1 + pSlope x tan)`. A board running WITH the
splay reaches further than one running against it, so a raked bay has TWO
traverse lengths where a rectangular one has exactly one — and it is why a
board can be PARALLEL to the joist it is reaching for and never meet it. Bound
the angle search at `0.999 / |slope|` rather than trusting the solve.

⚠ **Solve a bay for its ANGLE, not its rise.** One angle per bay is what keeps
a tapered bay to one bevel per end; only the lengths alternate. The walk's bay
height is strictly increasing in the trial angle, so bisection finds the
closing angle, and at slope 0 the walk reduces to
`rise = bayHeight / n - 2 x halfReach` — the fixed point it replaces. **Pin
that reduction with a test that recomputes the closed form from nothing**, or
every deck roof in the app can move without anything failing.

⚠⚠ **LET A BAY TURN THE CHAIN ROUND.** The odd-traverse rule exists so a
chain leaves a bay on the opposite joist and carries into the next one; the
first implementation therefore inherited each bay's starting direction. On a
RAKED panel the two directions are not mirrors, and a bay can be unable to
climb at any angle the joists allow in the direction it inherited. Trying both
and keeping the better took the Square Courtyard's worst band miss from
**14.8deg to 5.9deg**. On a rectangular panel the two directions ARE mirrors,
the continuous one wins the tie, and nothing moves.

⚠ **A raked brace has a LONG POINT and TWO bevels**, because its two cuts are
not parallel. `roofBraceLongPointIn` is what a cut list must print; the
centreline under-cuts the board. The bevels also go STEEP — up to 76.6deg off
square on the Square Courtyard, against 30-45deg on a deck panel — because the
board runs nearly along the joist it bears on. That is a real shop cost and
belongs on the sheet, not only in the cut list's own rows.

⚠ **Plan the figure BEFORE the girts.** The girts go on the figure's bay
boundaries; a girt placed on a stride is a girt a diagonal runs into. This is
the same rule `planRoofRunBracing` hands a rectangular panel through
`girtStationsIn`, done inside the builder for a tapered one.

⚠ **Why a courtyard roof can be braced and an octagon DECK roof cannot.**
`planRoofRunBracing` lays ONE figure on a run's full rectangle, so a mitred
panel — pulled back from that rectangle by a different amount at each edge —
would get boards hanging past the building, and it refuses the whole run. A
ring panel is not pulled back from anything: its two joists ARE its shape, so
the per-panel planner can work inside the real quadrilateral and every board
lands on a joist by construction. The refusal is about the RUN rectangle, not
about mitres as such.


## A ring roof's pitch, and the limit that is NOT a preference (2026-12-02)

⚠⚠ **A RING ROOF PANEL CANNOT BE SPLIT, so the pitch has a hard ceiling
that a gable roof does not have.** Every panel on a ring reaches from the
inner wall to the outer wall — Scheme B's rule, because a panel that stops
short of either wall leaves its joist hanging — so `decideRoofForm`'s way
out, halving a too-wide roof at a ridge, is **not available**. The panel IS
the ring's width over the cosine of the pitch, against the 18ft
`MAX_PANEL_LENGTH_IN`:

| ring width | steepest pitch an 18ft panel reaches |
|---|---|
| 10ft | 17:12 |
| 12ft | 13:12 |
| **14ft** | **9:12** |
| 16ft | 6:12 |
| 18ft | none, at any pitch |

`maxRingRoofPitchIn12` answers it and takes the caller's preference ceiling
(his 9/12) as a floor on the answer. **The curve is the fact; 9/12 is a
preference that happens to sit on it at 14ft.**

⚠⚠ **`divideRingFacet` CHECKED THE PANEL'S WIDTH AND NEVER ITS LENGTH**,
from the day it was written until 2026-12-02 — and `MAX_PANEL_LENGTH_IN` is
declared in that very file. A 12ft ring at 14:12 drew forty 221.3in panels,
weighed, priced and sheeted, with no refusal. The general shape: **when a
constant names two dimensions of an envelope, grep for both.** Checking one
and declaring the other reads as enforcement.

⚠⚠ **A REFUSED TAKEOFF IS A BUILDING MISSING THAT WHOLE SYSTEM, and the
Review Log has to say so by name.** `ringRoofTakeoff.refusal` had exactly one
reader: a paragraph in the roof editor. So a 16ft ring at 9:12 went from 40
roof panels to **zero** while the Review Log described four facets as though
they were built, the price fell silently by the whole roof, and `tsc`,
`vitest` and lint all passed. **An entry that describes a part must be
conditioned on that part existing** — and the panel COUNT is the cheap tell.

⚠ **Report, do not clamp.** When a control can be set past what the geometry
allows, refuse in words and leave the setting alone. Clamping it would mean
drawing a roof nobody asked for, which is the exact fault the dial was added
to end.

⚠ **One substitution is the whole wiring.** `ringRoofPitchIn12` stands
precisely where `DEFAULT_ROOF_PITCH_IN12` stood inside `deckPanelTakeoffInput`
— and that one place reaches the ring's panels, the cross-tilted row that
carries them, `Building3DView` (which is handed
`deckPanelTakeoffInput.roofPitchIn12` as a prop), the price and every sheet.
Before adding a second path for a value like this, check whether the input
object already carries it.

⚠ **Read the pitch off the GROUP, not off the constant.** Three places on
the ring sheets printed `DEFAULT_ROOF_PITCH_IN12` — the plumb-cut angle, the
eave cap's depth and the panel's own pitch line — and all three would have
gone stale the moment the dial moved. `group.options.pitchIn12` is what built
the members, so it is what the sheet describing them has to quote.


## A pitch dial has MORE THAN ONE ceiling, and they are set by different parts (2026-12-02)

⚠⚠ **RAISING A CAP IS NOT A ONE-LINE CHANGE, because the number that was
binding may not be the number that binds next.** The ring dial's cap went
from 9 to 13 on his word; within the hour a 12ft ring at 13:12 was measured
building **all forty roof panels and ZERO panels of the cross-tilted row they
bear on**. The roof's own limit is the 18ft panel and does not bite until
14:12. The row's limit is its TOP PLATE — it lies flat with the roof's slope
ripped into its top face, the rip takes `3.5in x pitch/12`, and at 12:12 that
is the whole 3.5in of a 4x4. So the real ceiling is **11:12**, lower than
either of the two anybody was reasoning about.

**Before raising any limit, list every part that reads the value and find
each one's own ceiling.** Here there were three and the lowest belonged to a
different system from the one the dial is named after.

⚠ **A REFUSAL THAT HAS BEEN IN A COMMENT FOR A YEAR IS NOT A GUARD.**
`crossTiltPanelMembers.ts` has said *"Past 12:12 this detail needs a
different plate, and which one is a decision nobody has made"* since the 4x4
was added. It refused correctly the whole time. Nothing upstream asked it
what its ceiling was, so a dial was free to offer a pitch it would refuse.
**Export the limit as a function and have the control read it** —
`maxCrossTiltRowPitchIn12`, computed from the plate stock rather than written
as 11, so it moves if the stock does.

⚠ **THE PANEL COUNT IS THE CHEAP TELL, and it is the second time in one day
it was the only one.** Both failures this stride — the ring roof refusing
outright, and the row refusing under a roof that built — changed no screen
layout, threw no error, and passed `tsc`, `vitest` and lint. Both showed as a
category silently missing from `51 wall + 30 floor + 40 ring roof + ...` on
the Price page. **After any change to a limit, read that line.**

⚠ **When a control is disabled, say WHICH limit disabled it.** The ring
dial's greyed options read "— panel too long" for one build, which is wrong
on a 12ft ring: there the panel has room to spare and it is the plate that
ran out. A wrong reason sends the reader to the wrong lever.


## A preference that lands ON its geometric ceiling needs a GATE, not a comment (2026-12-02)

> *"I don't think we need to build anything steeper than 11/12."* — Tommy,
> the third and final number of the day

`RING_ROOF_MAX_PITCH_IN12` went 9 → 13 → **11** in one day, and 11 is
exactly `maxCrossTiltRowPitchIn12()`: the last pitch the tilted row's 4x4 top
plate can be ripped to. His preference and the geometry coincide.

⚠⚠ **That is a good place to be and a dangerous one to leave
unguarded.** While the cap sat 2 above its lowest ceiling, a reader could
nudge it and only meet a refusal. Sitting ON the ceiling, one more offers a
pitch at which the roof builds and the wall it bears on does not — which is
the exact fault the section above this one is about.

**So when a hand-set limit comes to rest on a derived one, assert the
relationship and put the DECISION in the failure message.**
`ringRoofTakeoff.test.ts` holds it:

```
⚠⚠ HIS CAP MAY NOT EXCEED THE PLATE'S — the invariant that makes 11 safe to keep
```

It asserts `DIAL_CAP <= maxCrossTiltRowPitchIn12()` and fails with *"going
steeper is a decision about which plate carries a deeper rip — a 6x6
reaches about 20:12 — not an edit to the cap."* A reader who meets that
message knows what to do; a reader who meets `expect(11).toBeLessThan(11)`
does not. **The second assertion in that test matters as much**: the cap is
still load-bearing on its own, because an 8ft ring's panel would allow 24:12.
Without it somebody deletes the cap as redundant with the plate.

⚠ **A constant restated in a test is a liability unless the test pins
it.** `DIAL_CAP = 11` is a copy of a value in a 1.3MB client component no
test can import. That copy is only safe because the invariant above would
fail if the real one moved past the plate — which is the case the copy
exists to catch. Prefer exporting the constant; where the file makes that
impossible, pin the copy with the relationship rather than with its value.

⚠ **A branch that can no longer be reached may still be right to keep.**
With the cap equal to the plate's ceiling, `binding === "row"` never fires
and the greyed-option suffix never reads "over the cap". Both stay, because
the cap is the one of the three ceilings a person may change, and
`capAndPlateAgree` is READ from the two numbers rather than written as true —
so the prose keeps telling the truth if either moves.


## A derived ceiling usually holds MORE THAN ONE control, and capping the dial is half the fix (2026-12-02)

`maxCrossTiltRowPitchIn12()` was written for the ring roof's pitch dial. The
SAME plate holds a shed's tall wall, because `crossTiltWallIdsFor` gives a
shed the identical cross-tilted row — and the shed's picker had shipped at
12/12. Two clicks from a starter template took the Tiny House from `7 tilted
gable` panels to none while its twelve roof panels still built.

**So after fixing a limit on one control, grep for every other control that
sets the same value.** The ring's bug lived for an hour; this one was live.

⚠ **But do not cap every control that shares a list.** `ROOF_PITCH_OPTIONS_IN12`
feeds the Shed picker AND the Centered Peak picker, and only the shed grows a
row — `crossTiltWallIdsFor` returns an empty set for a peaked roof.
Narrowing both would have changed peaked buildings for nothing. **The
question is not which control reads the value; it is which control's value
reaches the part that refuses.**

⚠⚠ **AND A CAPPED DIAL IS NOT A CLAMPED VALUE.** The same pitch is
reachable by dragging a roofline point or typing into *Ridge rise above
eave*, whose own title says *"advisory, nothing clamps this"*. Verified: a
16ft rise over a 16ft run resolves to 12.00/12 and loses the row just as the
dial did. **When a value has a typeable path, the cap is the courtesy and a
Review Log entry on the refusal is the actual coverage** — ours names the
resolved pitch to two decimals, distinguishes the slope from the run as the
cause, and says outright that the log's other entries describe a row this
building does not have. A reader who trusts those entries is the person this
is for.


## ⚠⚠ `position.zIn` IS NOT WHERE A MEMBER IS — use `shiftMembersZIn` (2026-12-02)

There are SIX fields on `MemberPosition` that can carry real geometry, and
three of them have a Z in them. A caller that raises a built member array with

```ts
members.map((m) => ({ ...m, position: { ...m.position, zIn: m.position.zIn + delta } }))
```

**moves the plain boxes and leaves every shaped member behind.** Nothing
fails: no throw, no type error, no test. The panel simply stands in two
pieces, feet apart.

| field | plane | what a Z shift must do |
|---|---|---|
| `zIn` | — | `+ delta` |
| `trapezoidCornersIn` / `trapezoidFarCornersIn` | X-Z | every corner's `zIn` |
| `sectionCornersIn` / `sectionFarCornersIn` | Y-Z | every corner's `zIn` |
| `planPolygonCornersIn` | X-Y | **nothing** — extruded upward FROM `zIn` |

⚠ **It has now been found TWICE in the same shape.**
`openingAssemblyMembers`' `shiftAndPrefix` carries the first in its own
comment: a header's diagonal braces stayed at their near-floor Z while the
assembly rose — Tommy's *"bracing spawns awkwardly on the ground."* That fix
covered the trapezoid pair and nobody swept the other call sites, because the
SECTION mechanism did not exist yet. The second was the **gable window cap**
in `Building3DView`, measured on the Tiny House's west gable: the raised
bottom plate and the girts moved to the rough-opening head, the corner studs,
centre nailer and raked top plate stayed at the gable row's base, and a girt
ended up 19in ABOVE the top plate it hangs under.

**One function now: `shiftMembersZIn` in `panelMemberHelpers`.** Reaching
into `position` to move a member array is the bug, not the style.

⚠ **A test on `position.zIn` would have PASSED on the broken code.** Assert
through `memberLocalCornersIn`, which is the one function that knows all the
mechanisms and is what the renderer itself calls — see
`shiftMembersZ.test.ts`, which also keeps the old bare-`zIn` bump around and
asserts that it DOES leave members behind, so the change cannot be read as a
refactor with no behaviour in it.

⚠ **And a square panel is not a test fixture for this.** The first version
of that test used a plain floor panel, whose members are all boxes — it
passed under both shifts. It uses a gable cap (trapezoids) and a pitched roof
panel (sections) instead, and asserts the count of shaped members is non-zero
before measuring anything.

⚠ **A new export from `panel-catalog` needs the dev server restarted, not
just HMR.** `shiftMembersZIn is not defined` came back from a browser whose
`tsc` was clean, survived `rm -rf .next` AND a fresh `preview_start`, and went
away on a hard reload: the page was holding a cached chunk. `preview_logs`
with `level: "error"` named it in one call, which is the habit this file
already prescribes.


## ⚠⚠ ONE GRID: a wall panel is exactly two deck panels (2026-12-03)

> *"I want the center line between joists/seam of panels of the floor to be
> vertically lined up with the studs/seam of wall panels ... And for those to
> be lined up with the [seam] between two joists/ roof panels."* — Tommy,
> 2026-12-02

**The rule has no arithmetic in it.** `origin + 2f·k` IS `origin + f·(2k)`,
so **if both runs start at the same point and put their leftover at the same
end, every wall joint is a deck seam — on any building length.** Nothing to
check, no condition on the wall's length. Only two things can break it:

1. **A different origin.** A wall is tiled from its OWN start corner, and two
   opposite walls' start corners are opposite ends of the same building axis.
   `gridOriginEndFor` answers which end the building's grid starts from, and
   `buildPlainMiddle` reverses the slot list on the way out so every consumer
   still reads slots start-to-end.
2. **A leftover at a different end.** The tiler used to grow full-width
   panels inward from BOTH corners and bury the odd one in the middle, so a
   wall's joints were measured from both ends while a deck's are measured
   from one.

⚠ **MEASURE IN BUILDING COORDINATES OR YOU WILL READ IT BACKWARDS.** On the
first pass the north wall came out 7 of 8 and the south wall 2 of 8, and I
nearly filed the south one as a bug. It was 7 of 8 as well — its joints are
cumulative from the far end of the axis, and the probe compared them against
the deck's own origin. Convert, then compare.

⚠ **The safety gap is a SPACER, not a panel**, so the deck has no seam at
its far edge and never will. That is the one 3/4in miss left on every wall;
`panelStacking.test.ts` asserts it as exactly the gap's width rather than as
a tolerance, so a real regression cannot hide behind one.

⚠ **`gapEnd` is NOT the grid origin and must not be reused as one.** It
carries his own separate rule — the gap goes on the far side of each wall,
furthest from the least-accessible corner (`computeGapEnd`) or, on a mitered
shape, the left corner seen from outside (`computeSafetyEnd`). The two
answers are independent and both are needed: `gapAtOrigin = gapEnd ===
gridOriginEnd` is what decides whether the FIRST panel pays for the gap or
the closer does.

⚠ **It cost bearing and shear, and that is arithmetic rather than a
defect.** Consolidating a leftover removes one panel JOINT per wall, and a
joint is a doubled stud. Tiny House: 19 wall panels → 17, 14 gable → 12,
bearing ~294,799 → ~282,238 lb (−4.3%), shear ~66,951 → ~58,172 lb
(−13.1%), with coverage and price unmoved. **Say it out loud when a
geometry change moves a capacity number** — nothing in the gates will.

### What the 31 failing tests taught, which is the reusable half

- ⚠ **ONE of them was a real defect and no digest could have found it.** A
  run whose whole budget is exactly the gap's width emitted a **0in slot**.
  `lockedWidthReforce`'s pinned sweep named the exact wall (112⅝in, a
  61½in window against the corner); the three digests only said "something
  moved". **Read the invariant sweeps first and the digests last.**
- ⚠ **A fixture that anchors on an ARRAY INDEX breaks on any layout
  change, and it fails looking like a regression.** Two
  `panelTypeTransition` rows hardcoded index 5; slot 5 stopped being a
  standard, so one of them braced nothing at all. Pick by ROLE. And where a
  test wants "it did not move along the wall", assert the **standard-family
  ordinal** — that is the contract `reconcileBracedPlacement` and
  `getOpeningAnchors` actually share; the array index is not, and it moves
  whenever a gap does.
- ⚠ **A digest's CLAIM can expire even when re-baselining it is correct.**
  The row titled *"at 39in, 40in and 48in standard widths NOTHING moved"*
  held a value measured at BOTH the 24in and the 15.5in floor, which is the
  only reason it could prove anything about the 2026-11-28 change. A
  one-grid change re-tiles at every standard width by design. Retitle it and
  record the old value; swapping the number quietly would have destroyed the
  one thing it was good for.
- ⚠ **A case COUNT that FALLS wants explaining as much as a digest that
  moves.** `lockedWidthReforce` went 71,237 → 49,912 cases with 0
  violations: the last standard-family slot is now often the narrow closer,
  so `pinLast - offset` lands under the shop's floor and the guard skips it.
  The cases that went away are pins on panels that no longer exist — not
  invariant checks that stopped running, which is what the drop would mean
  if it were a bug.


## ⚠⚠ A TEST CAN MEASURE RUN COORDINATES AND CLAIM BUILDING SPACE (2026-12-03)

`deckPanelTakeoff.test.ts`'s *"every ROOF seam lands on a FLOOR seam, **in
building space**"* was written on 2026-12-02 for the `runStartInsetIn` fix. It
walked each run's planned widths forward from the inset:

```ts
let atIn = offsetIn;
takeoff.instances.filter((i) => i.runIndex === runIndex).map((i) => (atIn += i.widthIn))
```

**That is the run's own coordinate, and it assumes every run goes the way the
floor does.** A roof plane's run direction comes from that plane's winding
(`spanPointsInward`), so a gable roof has one plane running each way and a
plain shed's single plane can run backwards. The backward ones' seams were
`runLength mod fieldWidth` off the floor's — **17in on the Tiny House, on
every interior seam** — while this assertion read them as exact.

| Tiny House, 24 x 16 | stations in building X |
|---|---|
| floor | 0, 15.5, 39.5, 63.5, … 255.5, 272.5, 288 |
| roof, as built | 15.5, **32.5, 56.5, 80.5** … 272.5 |

Two interleaved families, sharing only the run's two ends. The roof's own
`runStartInsetIn` doc comment claims the field *"lands on the floor's own
seams by construction rather than by luck"*; it fixed where the run STARTS
and not which end its LEFTOVER goes at, and `gridOriginEndFor` states the
rule in both halves.

⚠ **It was found by building a list the feature needed, not by the gate.**
`DeckSeamStations` collects every panel edge so a wall panel can put a stud
on one; printing it on the Tiny House showed 24 stations where 14 were
expected. **When a derivation finally makes two systems' answers
comparable, PRINT them before asserting anything** — and read a test's
title against the expression under it, which this file already records as a
family (*"when a comment and an assertion disagree, the COMMENT is the
spec"*).

⚠ **The fix is `leftoverAtRunStart` on `planFloorRoofPanelRun`** — the
width list reversed, nothing else: same origin, same direction, same total,
same widths, so coverage, price and weight do not move. What DOES move is
which panel is the odd one (R1 is now the 17in remainder), the plywood sheet
layout along the run, and the roof's install numbering.

⚠ **The corrected test reads `world.anchorX` and the rotation**, which is
where the part actually is, and there is now a second one asserting both
decks put their odd panel in the same HALF of the building — asserted on
the leftover's position, because its index in the plan is exactly what moved.

⚠ **AND A SECOND PRE-EXISTING DEFECT CAME OUT OF THE SAME PRINTOUT:**
`includeNailer: true` puts the optional vertical nailer at
`widthIn/2 - 1.75, yIn 0, zIn skin+plate, rotationDeg 90` — the identical
position `buildCentreNailerStuds` gives `stud_centre_1_exterior`. Every
standard width returns `["stud_centre_1_exterior x nailer"]`, and every width
returns `[]` with the toggle off, which is the app's default. No test swept
that toggle. Filed as its own task; the toggle being off by default is the
only reason no shipped building has it.

## Recorded exception, 2026-12-11 — per-wall scope, +2 (`preserve-manual-memoization` 91 → 93)

**123 → 125.** No correctness rule moved: `exhaustive-deps` 11, `refs` 2,
`set-state-in-effect` 4, `no-unescaped-entities` 15, `no-unused-vars` 0 — all
byte-identical to HEAD. pmm 93 confirms the family ran.

Attributed by the flagged-SOURCE-LINE multiset diff against a real lint of
`HEAD:apps/web/app/page.tsx`, which printed **+6 / −4**. Four of those cancel
and the cancellations are the instructive half:

| added | removed | net | why |
|---|---|---|---|
| `}, [… roofBearingModel, excludedWallIds]);` | same array without it | **0** | a dep array gained a value and its COUNT did not move |
| `[footprint, thicknessIn, standardWidthIn, …]` ×2 | same ×2 | **0** | ditto |
| `}, [… wallSeamStudXs, excludedWallIds]);` ×3 | same ×3 | **0** | ditto |
| `secondStory,` | `[footprint, secondStory, standardWidthIn, …]` | **0** | the array was REFORMATTED to multi-line, so the flagged line TEXT changed while the finding did not |

⚠ **That last row is a trap worth naming**: wrapping a dep array onto
several lines makes every one of its findings read as removed-and-added with
different text. Read the multiset, and expect a reformat to look like churn.

**The two that are genuinely new, named individually:**

- **`scopeExclusionNote`** (`}, [projectScope, overlayWallSlots]);`) —
  `projectScope` **BECAME a flagged value**, because its memo now reads
  `excludedWallIds`.
- **`holdDownPreSpecReviewEntries`**
  (`}, [wallHeightFt, stories.length, baseWallSlots, shopDrawings]);`) — the
  same propagation one step further out, through `allInstances` →
  `shopDrawings`. **Neither array's own text changed**; a value inside it did.

That is the 2026-11-17 / 2026-11-18 mechanism exactly (*"X BECAME a flagged
value, and then cost one in each dep array that touches it"*).

⚠ **Why this is RECORDED and not FIXED, unlike `foundationType` and
`roofFormFromProfile`.** Both of those were fixed because a value was escaping
into an imported function **where it did not need to** — a pure function taking
the plain `useState` id removed the escape and was better code. Here there is
no such extraction: `excludedWallIds` is plain state that genuinely must reach
`allPanelInstances` and `projectScope`, and **dropping either dependency raises
`exhaustive-deps`, which may never rise.** This is the 2026-11-15 ridge-beam
trade — *"not a choice between +1 and 0 … one rationed error against one
banned one"* — twice.

⚠ **And `no-unused-vars` went 1 → 0 on a real leftover**, not a silencing:
`isHoldDownPanelGroup` and its `HOLD_DOWN_PANEL_TYPE_IDS`, both dead since the
hold-down pre-spec moved from per-PANEL to per-SEGMENT. Its doc comment
explained why a `big-header`, header, sill and gable cap are excluded —
knowledge its successor `SEGMENT_MEMBER_TYPES` did not carry — so that moved
across before the delete. **An unused symbol's COMMENT can outlive its code.**

⚠ **One run was wasted by editing `page.tsx` while it was in flight**, which
this file already warns about from the `git stash` direction. Any edit under a
running gate, not just a checkout, makes the result measure a tree that no
longer exists. Freeze the tree, then start the run.

## 2026-12-11, hold-downs on every storey + the exportable sheet: ZERO delta on top of the per-wall-scope +2

**125 problems against `HEAD:apps/web/app/page.tsx`'s 123** — the SAME 125 the
per-wall-scope entry above already recorded, so **this stride added nothing**.
Every correctness rule byte-identical: `exhaustive-deps` 11, `refs` 2,
`set-state-in-effect` 4, `no-unescaped-entities` 15, `no-unused-vars` 0. pmm
**91 → 93** confirms the family ran on both sides; stderr the one benign Babel
note on each. ⚠ The tree carries BOTH strides (nothing is committed), so the
HEAD comparison measures the two together and the attribution below is what
separates them.

The flagged-SOURCE-LINE multiset diff printed **+9 / −7**, and six of those
cancel as text-identical arrays that gained `excludedWallIds`. What is left:

| | reading |
|---|---|
| `+1 }, [projectScope, overlayWallSlots]);` | `scopeExclusionNote` — **the per-wall-scope stride's**, already recorded |
| `+1 secondStory,` / `−1 [footprint, secondStory, standardWidthIn, …]` | the multi-line REFORMAT of `secondStoryAllInstances`' array — also already recorded |
| `+1 stories,` | the per-wall-scope stride's SECOND finding, **moved**: it was on `holdDownPreSpecReviewEntries`' old single-line array, which this stride replaced; it now sits on `holdDownPreSpecs`' multi-line one |

⚠ **A finding can MOVE between arrays and read as new.** The old
`}, [wallHeightFt, stories.length, baseWallSlots, shopDrawings]);` is gone and
shows no `−1`, because its replacement flags under different text. Count the
rule first; only then chase identities, or a relocation looks like a regression
and a cancellation looks like churn.

⚠ **TWO NEW `useMemo`s COST ZERO, and the big one is the instructive half.**
`shopDrawingsByStory` wraps the app's largest derivation (every panel type's
instances, per storey) and its dep array lists **fourteen** values — all plain
state or unflagged memos, so it is free. The 2026-11-15 rule holding yet again:
**the cost is one per ALREADY-FLAGGED value a dep array touches, and nothing
for the memo itself, however much work it does.**

⚠ **And `topPlateBearing` is a memo with a genuinely EMPTY dep array** — it
closes over nothing but module constants — which is the cheapest shape there
is and is why the `Fc⊥` seat is computed in a memo rather than at module scope.
⚠ It is NOT a module-scope const on purpose: `PLATE_2X4_WIDTH_IN` comes from
`@building-integrity/panel-catalog`, and this file's Turbopack rule says a
catalog value is read inside a function or a component, never at module scope.

⚠ **THE BROWSER FOUND BOTH REAL DEFECTS AGAIN, and one of them was
arithmetic.** `tsc` (both projects), 308 test files / 6,145 tests and this lint
all passed on a sheet that said a 20ft wall was 10ft tall. A dividing wall
carrying the roof is built up to it (`roofBearingModel`), so the Four-plex's
second-storey `CTR` is a 20ft element standing on a 10ft storey: `h/b` read
**1.25 where its own geometry says 2.75**, understating every uplift on that
row by half — **while the dead load beside it was already right**, because that
comes from the instances and they are built to the real height. A row whose
weight knew and whose height did not. The reusable rule: **a storey height is
not a wall height.** Read `roofBearingModel`, the same source `strawWeight`
uses.

⚠ **The second was prose that pointed at the wrong NDS clause.** A 12in bearing
gives `Cb = 1.0` because it is LONG, and the note beside it explained the
member-END rule. Both are 1.0 and the reasons are opposite. **Branch a note on
whether the credit was given, not on one of the conditions that could have
given it** — and the test pins all three branches, including that the
long-bearing one does not mention the end.

⚠ **THE JSX LEADING-SPACE TRAP BIT THREE TIMES IN ONE SHEET** — `A segmentis`,
`1150psi`, `applied.NDS`. Two of the three were after a `</strong>`, which is
the variant worth naming: the space sits at the start of the next source line
and JSX trims it. `{" "}` at the end of the line before. Found by reading the
rendered text, as every previous instance of it was.

## ⚠⚠ A SWEEP IS ONLY EVIDENCE IF IT COMPOSES THE ROW THE WAY page.tsx DOES (2026-12-07)

Stride 5's first sweep of every octagon this app can draw reported **11,112
gable tiles with a member below the row's base** and **945 extra bevel
refusals** after the truss-plate drop. The live 16ft Octagon has **2** and
**0**.

The harness called `computeGableTiledRow(wallLenIn, eave, points, 48)` and
stopped there. `page.tsx` passes **eleven more arguments**, and one of them —
`wallSlotsIn`, B3's joint alignment — is what puts a **15 1/2in corner tile**
at each octagon corner. That tile is exactly the one that absorbs the band
where the drop would push an edge below the base. Without it the harness
invented a whole class of defect.

**Before reporting a sweep result, diff your call against the real one
argument by argument.** A tiling function with a dozen optional parameters
will happily tile a row nobody builds, and it will not tell you. This is the
same lesson stride 4 learned from the other side (a probe that used
`form: "peaked"` against a template that is a SHED) — **reproduce the building
before concluding the code is wrong about it.**

## ⚠⚠ THE GATE CAUGHT A REAL ONE, and the browser could not have (2026-12-07)

**The raked truss plate's stride 4 (price, weight, sheets, install order,
Review Log): ZERO delta after a +1 on a BANNED rule that was diagnosed and
FIXED rather than recorded.** Final: **123 problems**, every rule
byte-identical to the stride-3 run (`preserve-manual-memoization` 91,
`exhaustive-deps` 11, `refs` 2, `set-state-in-effect` 4,
`no-unescaped-entities` 15), stderr the one benign Babel note.

⚠ **The first run read `exhaustive-deps` 11 → 12**, and this file forbids that
rule rising at all. The finding:

```
React Hook useMemo has a missing dependency: 'rakedTrussPlateFabricationGroups'.
```

It is **`exportableAssemblies`** — the app's single list of everything
fabricated. A `toExportableAssemblies({...})` block had been added to the
memo's BODY and its groups never added to the memo's DEPENDENCY ARRAY.

⚠⚠ **THAT IS A LIVE STALENESS BUG, not a lint nit, and this is the gate's
own stated reason for existing** — *"a warning that cut real parts wrong."*
`shopItemPrice`, the weight totals, the CSV, the OBJ, `panelNumbers` and
`installSequence` all read that one memo, so a roof whose pitch or form had
moved would still be priced, weighed, **numbered** and exported with the
PREVIOUS roof's plates.

⚠ **No browser check could have found it, and five were run.** Every reading
that stride was of a freshly drawn building, where a stale memo and a correct
one agree exactly — it takes a roof EDIT after the first render to diverge.
This file's running tally is of the gate MISSING what the browser found; this
is the other direction, and the two failure modes are complementary rather
than redundant. **A fresh draw cannot test a dependency array.**

⚠ **The transferable rule is mechanical: adding a pipeline to the export seam
is TWO edits and `tsc` only checks one.** The descriptor goes in the body, the
groups go in the array. Grep the memo's dep list whenever you add to its body.

⚠ **THREE NEW `useMemo`s IN THIS STRIDE COST ZERO** —
`rakedTrussPlateFabricationGroups` (deps `[footprint, roofEnabled,
gableRowTopMode, gableRooflineByWallId, gableTilesByWallId, thicknessIn]`),
`rakedTrussPlateTimberHpTotal` (one dep) and the Review Log entries memo. The
2026-11-15 rule holding yet again: **the cost is one per ALREADY-FLAGGED value
a dep array touches, and nothing for the memo itself.** Adding `unitSystem` to
the document-page memo's array was likewise free, and it was REQUIRED — the
page index now reads a unit-formatted name, so leaving it out would have raised
`exhaustive-deps` a second time.

⚠ **And the message-level diff again reported +1/−1 on a verified zero
delta**, both rows the same `preserve-manual-memoization` text one column
apart — the code-frame gutter re-padding this file already documents. **Per-rule
counts first; the message diff only to attribute a count that actually moved.**

## 2026-12-12, one number every storey: ZERO delta on top of the two strides already in the tree

**125 problems against `HEAD:apps/web/app/page.tsx`'s 123** — the SAME 125 the
per-wall-scope entry and the hold-down entry above already recorded, so **this
stride added nothing.** Every correctness rule byte-identical:
`exhaustive-deps` **11**, `refs` **2**, `set-state-in-effect` **4**,
`no-unescaped-entities` **15**. pmm **91 → 93** confirms the family ran on both
sides; stderr the one benign Babel note on each. HEAD reproduced its recorded
baseline exactly on the first try (123 / pmm 91) at
`--stack-size=8000 --max-old-space-size=12288`.

The flagged-SOURCE-LINE multiset diff printed **+9 / −7**, and the attribution
is entirely into entries already written:

| | net | reading |
|---|---|---|
| `[footprint, thicknessIn, standardWidthIn, …]` ×2, with/without `excludedWallIds` | **0** | the per-wall-scope stride's; text changed, count did not |
| `}, [stories, thicknessIn, densityLbFt#, roofBearingModel(, excludedWallIds)]);` | **0** | ditto |
| `}, [… wallSeamStudXs(, excludedWallIds)]);` ×3 | **0** | ditto |
| `+1 secondStory,` / `−1 [footprint, secondStory, standardWidthIn, …]` | **0** | `secondStoryAllInstances`' array REFORMATTED to multi-line — already recorded |
| `+1 }, [projectScope, overlayWallSlots]);` | +1 | `scopeExclusionNote` — **already recorded**, per-wall scope |
| `+1 stories,` | +1 | `holdDownPreSpecs`' array — **already recorded**, hold-downs |

⚠ **SIX of the nine additions CANCEL, which is the thing to read first.** An
array that gains a dependency without gaining a finding appears as a removed
line and an added line with the same count; a MULTI-LINE REFORMAT does the
same. Count the rule, then the multiset, and only then chase identities — this
file already says so twice and it held a third time.

⚠⚠ **A WIDE SEAM COST NOTHING, and the dep arrays are why.** This stride
widened `panelFabricationGroups` and `fastenerItemTotals` from one storey to
all of them, which meant adding `shopDrawingsByStory` and `stories` to one dep
array and `secondStoryAllInstances` to three more. **None of those four arrays
appears in the diff at all** — every value added is plain state or an unflagged
memo. The 2026-11-15 rule holding yet again: **one per ALREADY-FLAGGED value a
dep array touches, and nothing otherwise.** A new per-storey helper
(`storyWallHeightInFor`, a plain arrow inside an existing memo) is likewise
free, because it is not a memo and has no array.

⚠ **THE BROWSER FOUND BOTH REAL DEFECTS AGAIN — and both were PRE-EXISTING,
surfaced by the new requirement rather than introduced.** `tsc` (four
projects), 308 files / 6,158 tests and this lint all passed on a shop packet
where six parts had been issued numbers no sheet showed, and four more numbers
were each shared by two different parts.

1. ⚠⚠ **A FAMILY STRING IS HALF OF `panelKey`.** The deck safety-gap sheets
   passed `withPanelTags("Floor safety gap" / "Roof safety gap", …)` while the
   export descriptor says `panelType: "Deck safety gap"`. The ledger stamped
   `0263`–`0268` and every one of those sheets fell back to a plain name.
   **Both halves were silently self-consistent**, which is exactly why nothing
   failed. If a part's number is missing, suspect the FAMILY before the name.
2. ⚠ **A roof gap strip's name carried no plane suffix.**
   `planFloorRoofPanelRun` numbers `R1, R2, R3 …` across a plane's panels AND
   its gap slots from ONE index, restarting per plane and per slope band. The
   PANEL branch has carried the facing since bands were added — **its own
   comment warns about this exact failure** — and the GAP branch, a hundred
   lines earlier in the same loop, never got it. Two sheets of different cut
   lengths each listed `R2`, `R5`, `R15`, `R18`. One `nameFor` now serves both.

⚠ **The same call site also passed `location:`, a key
`PanelFabricationInstanceRef` does not have.** `withPanelTags`' generic passes
an unknown key straight through, so the run number was dropped **with no type
error** on the way to a sheet that renders `note`. A generic that widens `T`
is a generic that stops excess-property checking from helping you.

⚠ **How both were found, which is the transferable part: scrape every numbered
chip off the Print page and ask two questions a person would ask** — *is every
number on a sheet, and does any number appear twice?* Neither is expressible as
a wrong value, so no test was looking. Final reading on the two-storey
Four-plex: **347 chips, numbers 1–347, zero duplicates, zero gaps, zero sheets
without numbers.**

⚠ **A GUARD ASSERTION EARNED ITS KEEP IMMEDIATELY.** The first draft of the new
gap-name test measured a building with **no gap strips in it at all** — a gap
is only planned when `leastAccessibleCorner` is given (`deckGapEndForAxis`
returns undefined without it and `safetyGapEnd` is omitted entirely), and
`deckPanelTakeoff.test.ts`'s shared `input()` does not pass one. The
`expect(roofGaps.length).toBeGreaterThan(1)` beside the real assertion is what
turned a vacuous pass into a failure. **A test for a conditional part needs an
assertion that the part exists.**

⚠ **One field used for two purposes is one field too few, and no gate can see
it.** `InstallSequenceItem.storyIndex` was the SORT key, and a gable row is
handed `stories.length` so it sorts above the top storey — one past the top
floor, **not a storey anybody stands on**. Feeding that to `panelKey` would
have named a floor that does not exist and left **every gable tile
unnumbered**, matching nothing `panelNumberKeys` built. Split into `storyRank`
(sorts) and `storyIndex` (identifies), with a test asserting the inflated rank
does NOT reach the key. Found by reading the two uses of one field.

⚠ **And the defect this nearly introduced: a STOREY height is not a WALL
height** — the same sentence the 2026-12-11 hold-down entry above records, one
day later in a different memo. `panelFabricationGroups` read `wallHeightFt *
12`, the GROUND storey's. Widening it without `storyWallHeightInFor` would have
GROUPED a second-storey standard panel at the ground's height, so one sheet
would have claimed two different parts. `heightOverrideIn` does not cover it —
it is set only where a Mid-Wall Bond Beam has banded the wall.

⚠ **MERGED PER TYPE, not concatenated per storey.** Mapping
`shopDrawingsByStory` per storey would have built a separate group map each and
emitted two *"Standard Panel 48in"* sheets for one part — grouping on physical
identity is what keeps a Tiny House at a dozen sheets instead of 74. The
storeys are merged before grouping, zipped by INDEX off the one
`SHOP_DRAWING_PANEL_TYPES` array so a mismatch throws rather than silently
dropping a type.

⚠ **A React `key` goes stale when a list's scope widens.** The fabrication
sheet's copy chips were keyed `inst.name`, which stopped being unique on the
sheet the moment one sheet covered two storeys. A duplicate key renders — it
does not throw — so nothing would have said so.


## 2026-12-12, the number on every drawing, coloured by direction: ZERO delta, measured on the FOUR drawing files rather than on `page.tsx`

> *"I suppose this is me proposing to homogenize our naming convention across
> the board on shops, plan, etc, to be 0001 and then with a color associating
> cardinal direction."* — Tommy, 2026-12-12

**`page.tsx` was not touched at all**, which is the whole reason this stride
cost one six-minute gate run instead of two. The four drawing surfaces already
hold `PanelInstance`s, and an instance has carried its own `direction` since
B35 — so the colour needed **no new map, no new memo and no new prop out of
`page.tsx`**. Check what the leaf component already has before threading
anything down; the expensive file was never in the path.

The gate was therefore run on the changed files only, HEAD's copies beside
them (`git show HEAD:… > app/__head_X.tsx`):

| rule | HEAD | now |
|---|---|---|
| `@typescript-eslint/no-unused-vars` | 4 | **4** |
| `react-hooks/exhaustive-deps` | 1 | **1** |
| `react-hooks/refs` | 27 | **27** |
| `react-hooks/set-state-in-effect` | 4 | **4** |
| TOTAL | 36 | **36** |

⚠ **`preserve-manual-memoization` is absent from BOTH runs and that is not a
bailout** — all 91 live in `page.tsx`, which is in neither. The tell that the
compiler family ran here is **`react-hooks/refs` reporting 27**: it is a
compiler rule, so a bailout would have zeroed it. When the usual pmm check does
not apply because the run excludes `page.tsx`, say which compiler rule you read
instead.

⚠ **The three NEW files contributed nothing**, including a component with JSX
and a test file. 309 test files / 6,169 tests, four `tsc` projects clean.

### What was actually built, and the one part of his proposal that was declined

⚠⚠ **`combinedPanelLabel` returns ONE string, and once a project has numbers
that string IS the number — so the plan, the elevation and the 3D view had
been showing the location nowhere at all.** Not a regression: B36 stride 3 made
the number the label on purpose, and the shop sheet has a second field beside
its chip to put the location in. The four drawings had no second field, so they
silently dropped it. `panelLabelParts` returns `{ primary, secondary, series }`
and is what all four read now.

⚠ **ONE function, FOUR renderers, THREE painting idioms.** The rule (glyph in
the direction colour, white halo *behind* it) is stated once in
`compassLabelColor.ts` and each surface implements it in its own idiom, because
none of the three defaults to a halo:

| surface | the halo |
|---|---|
| SVG (printed plan, elevation) | `paintOrder="stroke"` — without it the white stroke eats half the glyph |
| Konva (interactive plan) | `fillAfterStrokeEnabled` — the same failure |
| drei `<Text>` (3D) | `outlineWidth`/`outlineColor` is already a true halo |

⚠ **Konva has no `<tspan>`, so the subscript's `x` is an ESTIMATE
(`NUMBER_ADVANCE_EM = 0.58`) and that is acceptable only because of what the
string is.** A panel number is digits, and Arial's digits are tabular — one
advance for all ten. A real measured width is only available from an imperative
ref after a frame, i.e. a re-render to place a label. The failure mode is
cosmetic crowding, never wrong information; it is named and commented rather
than left as a magic number.

⚠ **The 3D subscript stacks UNDER the number where the 2D ones sit beside
it**, and that is forced rather than inconsistent: `PanelLabel` is
centre-anchored and troika measures its own text, so there is no x to put a
second token at. **The right face gets no subscript at all** — it is the panel
seen edge-on across 15 1/2in and already carries the smallest of the three font
sizes.

⚠⚠ **HE PROPOSED DROPPING THE COMPASS LETTER AND KEEPING ONLY THE COLOUR.
Declined, with measurements, and the record is in `compassLabelColor.ts`
beside the rule it tested.** Three findings, any one of which is enough:
(1) under deuteranopia this palette collapses into two clusters — NE/S/SW into
one olive, N/E/SE/W into one blue-grey — which survives on a rectangle and does
**not** on an octagon, and this app draws octagons; (2) on the Tiny House
**36 of 82 numbered parts have no direction at all**, so the colour channel is
silent on 44% of a packet; (3) a direction's panels are **not one contiguous
run of numbers** (`N@14, E@24, S@30, W@40, E@46, W@53` — E and W each appear
twice, because a wall's raked row installs after every ground row), so colour
cannot be read as "go down the line of blue, then the line of green". **What
changed is the letter's RANK, not its presence.**

⚠ **And a live defect found while measuring this, which is NOT fixed and is
the thing that deserves the next stride.** `PanelNumberLedger.codesByKey` is
keyed on the panel's *derived location* (`"Standard Panel|N3"`). Insert a panel
upstream and the series shifts, so the key `|N3` now names a **different
physical panel** — measured on a throwaway probe: issue `N1..N5` as
`0001..0005`, insert at slot 2, re-stamp, and every key still resolves while
the panel that was `N2` now wears `0003`, a number already stencilled on
something else. The ledger kept its promise never to touch an existing key; the
keys stopped naming the same parts. ⚠ **His proposal makes it UNDETECTABLE**:
today a sheet carries `0003` and `N3`, so a mismatch against the plan is
visible to a person. Options written up for him; the discriminator is that
`retileWithOpenings` rebuilds slot arrays on a resize (preserving openings and
braced decisions, not slot identity), so **any per-slot identity dies on a
resize and only a geometric RECONCILIATION survives one.**

## 2026-12-13, the type letter and the four number blocks

Two strides on one day, both his. Stride 3 (bundles) is written up and not built.

### The ROLE/TREATMENT split

> *"braced is almost a subtype... Also, the way I want to build headers is
> basically braced."* — Tommy

He is right and the code had already found it: `panelType === "braced"` stopped
meaning "has bracing" when patterned panels began counting for shear. So
`panelTypeLetter.ts` gives a panel **one role letter plus zero or more
treatment letters** — `PB` is a standard panel carrying bracing, `H` needs no
`B` because a header is braced by construction.

⚠ **`braced` maps to `P`, not to its own letter.** Encoding bracing in the role
would atomise a Carrot spanning five panels into five unrelated claims. The
pattern stays a wall-level fact drawn across the elevation.

⚠ **`B` is read from the FIELDS and the Nailer is the named exception.** A
Nailer pair sets `bracePairPattern` and braces nothing (*"the same as a
standard panel with nailer added"*). The shear total learned this the expensive
way and now counts from each panel's members; a label renders on four surfaces
every frame and cannot afford that, so the exception is written down in
`panelTreatmentLetters` rather than discovered. **A new pattern must be added
to that list or it silently prints a bare `P`.**

⚠ **The letter rides on `primary`, not `secondary`.** `primary` is what gets
stencilled — his standard is that the number and the letter go on the physical
panel and the location is a fact about the drawing. Which meant the
`secondary` test had to move from `primary === location` to
`identity === location`, or an un-issued panel printed `N3 P` with `N3` again
under it.

### The four blocks

`PANEL_NUMBER_BLOCKS`: floor 1–199, wall 200–599, roof bearing 600–699, roof
700–999, and `formatPanelNumber` pads to **three**, because the blocks spend
the leading digit on the phase.

⚠ **His draft was 1–199 / 200–499 / 500–999 and the measurements say that is
backwards.** Walls are the largest family on every template (Tiny House 51
wall / 13 floor / 12 roof; The Tank 68 / 25 / 48); the roof only overtakes the
floor once the roof is peaked. Counts in
`docs/queue-2026-12-13-panel-numbering-scheme.md`.

⚠⚠ **`projectFile.ts` is where `nextSeqByPhase` would have been LOST.** The
ledger is normalised field by field there, so a field the package type gains
and that normaliser does not is dropped on load — every block would restart at
its own start and reissue numbers already painted on panels. The normaliser now
spreads instead of listing fields. **Any future ledger field has the same
trap.**

⚠ **The designing path had to learn blocks too.** `panelNumbering` used the
raw install step, so an un-issued drawing would have read `001` and then
jumped to `243` the moment somebody pressed Issue. `panelBlockNumberByKey` and
`stampPanelNumbers` share `keysInInstallOrder` and both start each phase at its
block start, so the moment of issue stays invisible; pinned by a test.

⚠ **An overflow is reported, never absorbed, and NOT through `toReviewLog`'s
usual meaning.** A full block keeps counting and spills into the next range,
because refusing to number a real panel is worse. `panelNumbering` returns
`overflowPhases` and `page.tsx` raises a Review Log line — which still has to
wear `pending-BI-confirmation`, since that filter drops everything else.

### ⚠⚠ A pre-block ledger can already occupy a block

Found reviewing my own stride, not by a test failing. The obvious seed — start
each phase at its block start — collides the moment a project numbered BEFORE
the blocks ran past 199: those numbers are one run from 1, so a 250-panel
project already owns 200–250, and the first new wall panel would have been
stamped `200` on top of one that is already wearing it. **The single failure
the whole module exists to prevent, arriving through the door of the thing
meant to organise it.**

`nextSeqForPhase` now seeds a fresh phase AFTER the highest number already
sitting inside its block, and `stampPanelNumbers` carries a growing `taken` set
and steps over stragglers one at a time. Both halves are needed — the seed for
a contiguous legacy run, the step for a ledger with holes.

⚠ Numbers are compared as NUMBERS, not strings: a ledger written before
2026-12-13 pads to four and one written after pads to three, so `"0200"` and
`"200"` are the same number and a string compare would have missed the
collision entirely.

### The memo split in `page.tsx`

`computeInstallSequence` returns steps and throws the phase away. Rather than
widen its return type and touch six call sites, the one memo that did the
eight-pipeline join now returns **both maps** — `{ steps, phases }` — and the
two locals are plain destructuring off it, so `installSequence` keeps its name
and nothing downstream changed.

⚠ **I wrote it as three memos first and the lint caught it**: items in one
memo, two thin memos deriving the maps, which cost two
`preserve-manual-memoization` findings for no benefit. ⚠ Rebuilding the items
a second time would have run the whole eight-pipeline join twice per render,
which is why the naive "just add a second memo" shape is wrong too.

### ⚠⚠ `preserve-manual-memoization` does NOT count memos — measured

Three shapes of this one memo, same file, same lint invocation, everything
else identical:

| shape | pmm |
| --- | --- |
| HEAD (returns one Map) | 91 |
| three memos (items + two derived) | 93 |
| **one memo returning `{ steps, phases }`** | **92** |
| probe: one memo returning one Map, phases unused | **93** |

That last row is the surprise and the reason to write this down. The probe
differs from the shipped file in **exactly one thing** — whether the memo
returns the object or the single map — and returning the OBJECT scores one
BETTER. So the finding count is not "one per `useMemo`", and a shape that looks
cheaper by eye can lint worse.

⚠ **Do not chase this number by reasoning about it. Measure the shape you are
about to ship, and do not assume reverting a shape lowers it.**

The shipped +1 over HEAD could not be attributed to any single edit of this
stride, and page.tsx carries four earlier uncommitted strides whose own pmm
contribution was never measured. It is accepted rather than explained. Every
rule in the never-rise set — `exhaustive-deps` 11, `refs` 2,
`set-state-in-effect` 4, `no-unescaped-entities` 15 — is **+0** against HEAD,
and `preserve-manual-memoization` is deliberately not in that set.

### Verified

| check | result |
|---|---|
| `tsc` apps/web, geometry, panel-catalog, calc-engine | all clean |
| `page.tsx` lint vs its HEAD copy | 124 vs 123 — every never-rise rule +0, the +1 is `preserve-manual-memoization`; see the section above |
| full `vitest run` | **311 files, 6207 tests passed** (+2 files, +38 tests over the 309/6169 baseline — the two new test files exactly) |
| browser, printed plan | 28 labels, all `0NNN C N1` → `200 C N1` form; wall panels all in the 200s; `H+S` on every window tile; `Z` on every safety gap |
| browser, Review Log | *"82 panel numbers are PROVISIONAL … each phase inside its own block — floor 1–199, wall 200–599, roof bearing 600–699, roof 700–999"* |
| browser, sheet titles | `3'3" Header 48"` — the `(Lintel)` is gone |
| line endings | 0 CR bytes in all 17 touched files |

⚠ **Plan-view label density, measured rather than guessed.** On the Tiny
House's 28 labels: number alone **14** overlapping pairs, number + letter
**18**, number + subscript **18**, number + letter + subscript **24**. So the
letter costs exactly what the subscript costs, and the sheet was already
crowded before either. Stacking the subscript onto a second line was measured
too and only moved 24 → 23, so it was not done.

## 2026-12-14, the bundle — and the strip that wore a wall number

### ⚠ A bundle has NO identity, and that decided everything else

> *"Rebuild themselves every time and need no identity at all; sounds good."*
> — Tommy, 2026-12-14

The question put to him was the one that mattered: a bundle has to know which
panels are in it after a redraw, which is the same position-vs-part problem as
the ledger key. His answer makes a bundle **the next N layers of the install
order** and nothing more.

What that bought: no stored membership to go stale, no migration, no second
place a panel's grouping can disagree with its install step. What it cost,
stated in the code rather than discovered later: **a bundle number is not
stable across an edit.** Same contract as `computeInstallSequence`, printed
the same way — as an order, never stencilled.

⚠ It also **retired the editing list** the queue doc carried (split, merge,
pin, reorder). Every one of those needs a bundle to BE something across a
redraw. Don't rebuild them without reopening his answer.

### ⚠⚠ The bundle height nearly doubled his shipping invoice

The first wiring capped `computeTruckLoads`' usable trailer height at
`bundleHeight × thickness`, reasoning that "3 panels tall" should hold
everywhere. His own next sentence says otherwise:

> *"I prefer to work in smaller bundles cuz **I can always stack them on top of
> each other**."*

A bundle is a strapped **lift**; the trailer stacks lifts. The cap halved what
fits, so it **doubled the truck count and `shippingCost` with it** — a real
invoice moved by a misreading of half a sentence. Backed out before it ran.

⚠ **The lesson to carry: a number that sounds like it should apply everywhere
usually has exactly one reader.** Before wiring a second one, find the sentence
that says so. `truckLoads.ts` and `panelBundles.ts` both stack panels and
answer different questions; the module header now carries a table of the
differences so the next reader does not reconcile them by hand.

### ⚠ There are TWO install orders in this app and they disagree

Found while wiring the bundles, **not fixed**, logged in
`docs/open-questions-for-tommy.md`:

| | `computeInstallSequence` | `computePanelLoadOrder` |
| --- | --- | --- |
| read by | numbering, sheets, bundles | the truck packer + 3D truck view |
| ring walk | interior → exterior (his 2026-12-12 answer) | exterior → interior (the old one) |
| phases | all four | none — wall panels only |
| storeys | all | ground only |
| deck panels | yes | **none at all** |

`installSequence.ts`' own header warns that *"a second derivation here is how
two orders come to disagree about what the crew is holding."* They already do.
Reconciling them moves truck counts and therefore the shipping figure, so it
is his call.

### ⚠⚠ The number blocks exposed a strip wearing a wall number

Measured in the browser on the Tiny House: the floor safety-gap strip `F13`
came out at **install step 66, in among the wall panels**, and with the four
blocks live it wore **`252` — inside the wall block** — on a part that is laid
with the floor deck.

Cause: `"Deck safety gap"` was simply **absent from
`INSTALL_PHASE_BY_FAMILY`**, so it fell to `UNKNOWN_FAMILY_PHASE`, which is
`{ phase: "wall", groupRank: 9 }`. The misplacement predates the blocks by
weeks; the blocks are what made it *visible*, because a wrong block shows up in
the number itself where a wrong step number did not.

⚠ **This is the argument for the blocks beyond readability.** A step number
cannot be read as wrong — any integer looks plausible. A number in the wrong
*range* is wrong on sight.

Fixed with `{ phase: "floor", groupRank: 1 }` — after the deck panels, among
the deck. ⚠ No migration: `panelKey` is `family|name` and neither changed, so
an issued project keeps every stored number and only designing numbers move.

### ⚠ `roofPanelNames` → `roofDeckKeys`, keyed `family|name`

The roof promotion used to be bare names gated on `family === "Deck panel"`.
That worked **only because deck panels and deck safety gaps happen to share one
name series today** — the strip takes `F13` and no panel does. The moment a
second family needed the same promotion, a bare-name set would have let a ROOF
deck panel promote a FLOOR strip of the same name. One template literal removes
the assumption; a test pins it.

⚠ This is the same shape as the `panelKey` storey trap: *"they were
byte-identical before the storey existed, which is precisely how two copies of
a formula come to differ."* A set that is accidentally unique is a set that
will stop being unique.

### Where a bundle shows up

| | |
| --- | --- |
| `packages/panel-catalog/src/panelBundles.ts` | the derivation, 24 tests |
| Shipping detail page | the 3–8 control, the bundle count, and the note that a bundle is not the trailer stack |
| every fabrication sheet | *"Strapped into bundle 7."* beside the install step, via `withPanelTags` |

⚠ `withPanelTags` is the ONE place a sheet ref gets its number, step and
bundle. Add a fourth fact there, not at a call site — there are six.

⚠ **The bundle height does not persist with the project**, the same as the
truck bed and the miles beside it (neither has a `projectFile` field either).
Deliberate, and flagged for him rather than assumed.

### Measured on the Tiny House, 2026-12-14

| | |
| --- | --- |
| bundles at height 3 | **20**, holding **1 to 12** panels each |
| number blocks, all four populated | floor 1–14, wall 200–251, roof bearing 4 items, roof from 700 |
| sheets printing the bundle line | **41**, singular/plural both correct |
| `F13` (the floor strip) | was `252` / step 66 / bundle 13 → now **`014` / step 14 / bundle 5** |
| fresh tab | draws clean, **zero console messages** |

⚠ **The 12-panel bundle is not a bug and was checked by hand.** Every part in
it is genuinely small (a 3/4in strip, seven short gable ends, a sill, a
header), all one phase and one storey. It is his *"or more if multiple small
panels take the place of a full sized panel"* working. Whether he wants a
second, panel-COUNT cap on top of the layer cap is logged for him — do not add
one on a hunch.

⚠ A thing that looked like two bugs and was neither, recorded so the next
reader does not re-chase it: a `Floor Safety Gap` sheet showing an instance
named `W7` numbered `239`, and a `Super Carrot` sheet showing `T1` numbered
`246`. Both are **wall**-phase items sharing a sheet with something that looks
like another phase, because sheets group on PHYSICAL identity — which is the
whole reason a Tiny House prints a dozen sheets instead of 74. The numbers were
right; the sheet titles just read like phases.

## 2026-12-14, the trailer carries bundles — and the 4-layer bundle

His three answers, in his words:

> *"No cap, as the kids say, for #1. I would like bundles to be as dense as
> reasonably doable."*
>
> *"I am not tied to how the app has previously bundled up/stacked panels —
> what we are doing now should change shipping arrangements because shipping
> is based on bundles and we just defined bundles."*
>
> *"I like the options of 3-8 tall bundles because I am aware that the
> thickness can change. For now we can assume floors walls and roof should be
> treated equally as far as bundle height."*

Two of those needed no code (no cap was already true; one global height
already treated the phases alike). The middle one is the stride.

### What the truck used to pack, and why it had to change

`computePanelLoadOrder`'s exterior-to-interior wall walk, ground storey only,
over `allInstances` — **with no floor or roof deck panel in it at all**, no
beams, no truss plates, no second storey. It had disagreed with
`computeInstallSequence` since 2026-12-12 and was logged rather than fixed,
because moving it moves truck counts and therefore `shippingCost`. His
sentence above is the authorisation.

Now: `computePanelBundles` → `bundleFreightList` → `packBundlesIntoStacks` →
`computeTruckLoadsFromStacks`. One order feeds the shop packet and the
trailer. `computePanelLoadOrder` and `partitionLongHeaders` are no longer
called from the app; both stay exported and tested in geometry.

### Three things that were only findable by measuring a real building

**1. ⚠⚠ Every bundle was going out one layer too tall.** `closeBundle` calls
`closeLayer` first, and the full-bundle check ran while a part-filled layer
was still open — so a 3-layer bundle shipped 4 layers, and one shipped 5. The
24 tests written the day before all used panels that exactly fill a layer, so
the layer was always empty at the moment the bundle closed and not one of them
could see it. The fix is a `layer.length === 0` guard on both close points;
the regression test uses 36in panels under a 48in capacity, which is the only
shape that reproduces it.

It mattered in dollars, not tidiness: a 3-layer strap of 15.5in panels is
46.5in and **two fit a 94in trailer envelope**; a 4-layer strap is 62in and
**two never do**. Half the trailer's height, one more truck.

**2. The bearing rule between straps is one-directional.** The first version
used the symmetric `isWidthCompatible` band and left **19 columns for 20
bundles** — nothing stacked. A column fills downward (first-installed bundle
on top, so it comes off first), so an arriving bundle is the new BOTTOM and
only has to be big enough to carry what is above it. Tommy, long ago:
*"smaller panels can always be on top of bigger panels, just not under."*
`STACK_SAFETY_TOLERANCE`, both dimensions.

**3. A bundle layer is not one-dimensional, and a trailer stack is.** A layer
can hold two 2ft panels side by side. Rendering one box per panel would either
overlap two boxes at the same height or count the column thicker than the
strap really is — and that second one is whole trucks. So `BundleFreight`
hands the trailer **one box per layer**, labelled `N1 +2`. The per-panel
manifest is already on the fabrication sheets.

### Measured, Tiny House, 100in box van

| | before | after |
|---|---|---|
| bundles | 20 (several 4 layers tall) | 21, none over 3 |
| trailer columns | 19 | 17 |
| trucks | 2 | **3** |
| what was on them | walls only | floor, walls, beams, roof |

⚠ **The truck count went UP and that is the honest number, not a regression.**
Eleven of the 21 bundles are decks and beams that were never on a truck
before. The packer itself is unchanged and is still a bounded-lookahead
reference packer, not an optimiser.

| check | result |
|---|---|
| full suite | 313 files, 6255 tests |
| `page.tsx` lint | **121**, down from 124 (pmm 92 → 89 — four by-id maps became one) |
| four packages typecheck | clean |
