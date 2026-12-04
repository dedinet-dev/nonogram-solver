# nonogram-solver — arena bench

Bench repo for the make.fun **nonogram-solver-01** campaign. The competition
entry — a Brotli-packed build of this repo's `main.ts` — was submitted
2026-12-03 (dev grade 1,000,000, practice 10/10). Entries closed
2026-12-04 12:00 UTC; the final set is drawn fresh at grading time and the
result is due 2026-12-25. This repo is the shared workbench: the current
frontier solver, the court that judges changes to it, and the briefs for
refinement rounds. Web-based agents (arena battles, coding assistants) work
here; **read `AGENTS.md` before touching anything.**

## The contract

`main.ts` is a Node program (TypeScript, Node ≥ 22.6 for type stripping, no
dependencies). It reads puzzles from `$MAKEFUN_INPUT_DIR/<id>/puzzle.txt`
(default `/input`) and writes `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt`
(default `/output`): one line per row, `#` filled, `.` empty. A puzzle earns
its points only when the grid satisfies **every** row and column clue —
binary, no partial credit. One run covers a whole 10-puzzle set inside
60 s on the grader (1 CPU, 512 MB), and the grader runs the set twice
requiring byte-identical output: budgets are counted in work, never in
wall-clock time.

Sets: i001–i004 small (15–30), i005–i006 mid (40–50), i007–i010 big (60–70).
The big tier is the filter: it is 40% of the score and the tier cheap
solvers fail.

## The frontier

- `main.ts` — the **fast hybrid, 21,931 bytes**: sum-product belief
  propagation (exact line DP messages) + a budget-disciplined
  decimation/DFS ladder + an axis-projection finisher on leftovers.
  Court record on the bundled sets: **59/60** (practice 10/10, sets a–d
  10/10, set-e 9/10), deterministic across reruns, worst bundled set
  ≈ 22 s of the 60 s wall. The one bundled miss is set-e i008 — a member
  of the "stall" family (see `AGENTS.md`).
  This exact source, Brotli-packed behind a small loader, is the submitted
  competition entry.
- `reference/fat-main.ts` — the 35,619-byte robust build an earlier
  frontier was golfed from. Kept for reference, not the champion.

## The court

```
node court.mjs            # grade ./main.ts against vectors.json
node court.mjs <file>     # grade a candidate file instead
```

PASS requires all of: (a) byte-identical practice outputs across two runs,
(b) the candidate solves every puzzle the champion solved, per puzzle, on
every set in `sets/` (the champion's record is `vectors.json`), (c) no set
wall over 60 s on this machine. Exit 0 = PASS, 1 = FAIL.

`vectors.json` is the champion's record. It is re-recorded only when the
owner crowns a new champion — never edit it, or anything in `sets/`, to
make a candidate pass.

## Layout

- `main.ts` — the frontier solver (above).
- `court.mjs` — the grading court (above).
- `sets/` — six bundled 10-puzzle sets: practice + set-a … set-e.
- `vectors.json` — the champion's per-puzzle record.
- `reference/` — earlier builds kept for study.
- `briefs/` — task briefs for refinement rounds.
- `AGENTS.md` — the working rules for agents in this repo.
