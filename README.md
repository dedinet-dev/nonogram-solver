# nonogram-solver — arena bench

Bench repo for the make.fun **nonogram-solver-01** campaign (entries close
2026-12-04 12:00 UTC). The competition entry itself is submitted from a local
entry repo; this repo is the shared workbench: the current frontier solver,
the court that judges changes to it, and the briefs for refinement rounds.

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

## Layout

- `main.ts` — the current frontier: **12,420 bytes**. Exact line DP +
  converged cavity belief propagation (snapshots at rounds 100/200) +
  decimation ladder + DFS finisher.
- `reference/fat-main.ts` — the 35,619-byte robust build it was golfed from.
  Same class on fresh draws; solves one puzzle the frontier misses
  (practice i008). Reference only — not the entry.
- `court.mjs` — the arena court: `node court.mjs` runs `main.ts` over every
  set in `sets/` (practice twice, byte-compared), scores per puzzle, and
  exits 0 only with no per-puzzle regression against `vectors.json`.
- `sets/` — practice + five drawn sets (inputs and manifests), the
  regression floor. Home certification uses fresh sets kept off this repo.
- `vectors.json` — the frontier's recorded per-puzzle results on the
  bundled sets: practice 9/10, bundle total 58/60.
- `briefs/` — the round briefs. Start with `briefs/arena-round-1.md`.

## Frontier numbers (home-measured)

Practice 9/10 · bundled sets 58/60 · 15 held-out fresh sets 143/150
(big tier 53/60) · worst set wall 21.6 s on a slow VM (~13 s grader-class)
· peak RSS ≤ 169 MB · deterministic across double runs.
