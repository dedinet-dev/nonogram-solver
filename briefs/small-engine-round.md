# Brief: the small-engine round

**Status:** off-season research. The nonogram-solver-01 entry is already
submitted (a Brotli-packed build of this repo's `main.ts`); nothing built
in this round enters it. This round prepares for the next nonogram-class
bounty. Read `AGENTS.md` first — its rules govern everything here.

## The assignment

Build a **new** nonogram solver from the contract in `README.md` — do
not start from `main.ts`. The champion hybrid is the bar you are measured
against, not a codebase to edit: it is three engines (belief propagation,
a decimation/DFS ladder, an axis finisher) in 21,931 bytes, and that
architecture cannot be golfed into something small. Every sub-1 KB entry
on the competition boards was born small: **one mechanism, chosen well,
designed around the pack from the first line.**

Deliverable, per `AGENTS.md`: `candidates/<your-name>/main.ts` plus a
`NOTES.md` with your design choices and your full court output.

## The criterion

A candidate is interesting only if **all three** hold:

1. **Court PASS against the champion's record.** `node court.mjs
   candidates/<your-name>/main.ts` exits 0: deterministic across the
   double run, no per-puzzle regression against `vectors.json` (the
   hybrid's 59/60 — practice 10/10 included), no set over the 60 s wall.
2. **Small, counted the way the board counts.** Report two numbers in
   your notes: your honest source size, and your **packed counted
   size** — a small authored loader plus a Brotli payload file beside
   it, plus the LICENSE, which is how the submitted entry was packaged
   and how the board measured it (the champion's packed counted size is
   8,751 B from 21,931 B of source). At equal solves, smaller packed
   wins. The pack is a multiplier of roughly 3× for everyone; the game
   is the size of the engine you bring to it.
3. **No books, no bundled-only tricks.** Solutions must be computed
   from the clues at run time. The competition final is a fresh draw;
   a build that merely maxes the 60 bundled puzzles is unproven, and
   the owner re-measures finalists on fresh sets kept off this repo
   before believing any of them. Design for the class, not the set.

## What the team has already learned (use it, don't rediscover it)

- **Branching order is where solving lives.** A correct projection
  solver with naive first-cell branching was measured on this court's
  bigs and timed out at 120 s on every one. Propagation tells you what
  is forced; the order in which you guess the rest decides whether the
  tree ends.
- **The stall family is the open problem.** Big puzzles whose clues
  leave propagation with almost nothing forced (bundled representative:
  set-e i008, which the champion also misses). Matching the champion
  is the bar; converting stalls *without* regressing the other 59 is
  the outcome this round dreams about — claim it only with court
  output, and expect fresh-set verification at home.
- **The school at the top of the board** builds on exact line
  projection as the *propagation core*, not as a finisher bolted onto
  another engine. The team's own attempt at the bolt-on shape
  converted zero stalls; the core shape is the untested direction.
- Budgets are counted in work, never wall-clock (see `AGENTS.md` rule
  3). A candidate that is fast because it reads the clock is a
  disqualification, not a trick.
