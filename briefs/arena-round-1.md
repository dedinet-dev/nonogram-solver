# Nonogram solver — Arena Round 1 brief

## The competition

make.fun **nonogram-solver-01**: a program solves a set of 10 nonogram
puzzles; each fully clue-satisfied puzzle earns 100,000 of 1,000,000,
anything less earns 0 for that puzzle. Ties at equal score break by
smaller counted size, then earlier receipt. The final set is a fresh draw
nobody has seen; entries close 2026-12-04 12:00 UTC. The live board's
perfect entries sit at 1,020–4,236 counted bytes.

Contract (full text in README.md): `main.ts` reads
`$MAKEFUN_INPUT_DIR/<id>/puzzle.txt`, writes
`$MAKEFUN_OUTPUT_DIR/<id>/solution.txt`. The whole set must finish in
60 s on the grader (1 CPU, 512 MB), and the set is run twice requiring
byte-identical outputs — budgets are counted in work, never in time.

## The base (in this repo)

`main.ts`, **12,420 bytes**: exact line DP propagation; one converged
cavity belief-propagation run (≤300 rounds, stop at Δ<0.002) with belief
snapshots at rounds 100 and 200; decimation against each snapshot;
belief-ordered DFS finisher; 3.2B work pool per set with a reserved
finisher budget.

Home-measured (on a VM slower than this sandbox): practice **9/10**,
bundled sets **58/60**, 15 held-out fresh sets **143/150** (big tier
53/60), worst set wall 21.6 s VM, peak RSS ≤169 MB, deterministic.

`reference/fat-main.ts` (35,619 B) is the build this was golfed from —
the same solving class, and it solves exactly one puzzle the base
misses: practice i008 (8.5 s, ~56k DFS nodes). Study its finisher.

## The mission

Return a `main.ts` that solves **every puzzle the base solves — per
puzzle, not on totals** — and improves on the base on at least one
axis, in this order of value:

1. **The missing tooth (score axis, primary).** Recover the
   resistant-puzzle class the base misses. The standing test is
   practice i008: the fat reference cracks it (8.5 s, ~56k DFS nodes)
   and the base does not. A stronger or wider DFS finisher for the
   tail, in the spirit of the fat build's, is the plausible attack. A
   build that solves practice i008 with no regression anywhere may
   grow to **at most 15,000 bytes** — on the final draw, one cracked
   beast is worth 100,000 points, while bytes only arrange ties.
   (Generalisation is judged at home on fresh draws; a finisher tuned
   to one named puzzle only is worth nothing.)
2. **Shrink (tiebreak axis).** Below 12,420 bytes, toward the leaders'
   band (≤ ~4 KB, stretch 1–3 KB), at no cost in solves. The
   belief-propagation machinery is load-bearing (see the map); naive
   cuts kill the big tier.

A build that does neither — same solves, same-or-larger size — is not
a result.

## Hard validity clauses

1. **Text-only, single file.** The deliverable is one self-contained
   `main.ts`: no binary files, no sibling data files, no network, Node
   standard library only. This arena's patch export cannot carry binary
   files — a deliverable that is not plain text in `main.ts` does not
   exist.
2. **Per-puzzle vectors are the gate.** `node court.mjs` must exit 0:
   it re-runs practice twice (byte-identical outputs required) and fails
   on any per-puzzle regression against `vectors.json` on any bundled
   set. A smaller file that drops one big puzzle is a regression, not a
   win. Totals can hide a dead puzzle; vectors cannot.
3. **Determinism by construction.** Budgets in work units only. No
   `Date.now`, no unseeded randomness in any decision path.
4. **Walls.** No bundled set over 60 s on this sandbox — and keep real
   margin: the grader's 60 s runs on slower hardware than this sandbox.
5. **Commit as you go.** Every court-passing state is committed
   immediately, with its byte size and court line in the commit message.
   Work that exists only in the sandbox when the session ends is lost.
6. **The floor stays.** Do not delete or weaken `vectors.json`, the
   sets, the court, or the fat reference. Improvements replace
   `main.ts` only.

## The measured map (home campaign — trust it over intuition)

- **Ablation:** exact DP + DFS with *no* belief propagation solves ~0%
  of the big tier. BP is not decoration; it is the bridge over the
  60–70 grids.
- **BP quality is non-monotone in rounds.** On some big puzzles,
  round-40 beliefs are garbage (first wrong cell at confidence rank
  ~49) while round-200 beliefs are excellent (first error at rank
  ~3,792); on others, quality peaks at 200 and degrades by 300. That is
  why the base runs one BP to ≤300 rounds and decimates against the
  100- and 200-round snapshots as well as the final beliefs.
- **Cavity messages are the working kind.** Naive reinforcement BP
  polarises falsely (contradictions inside its own top-200 most
  confident cells); extrinsic row↔column messages do not.
- **The resistant tail is real:** roughly 1 in 24 big puzzles misleads
  beliefs at every length. On the bundled sets those are practice i008
  (the fat build cracks it; the base does not) and set-e i008 (nothing
  cracks it). More BP does not fix this class; the finisher is where
  it can be won.
- **Scoring is binary per puzzle.** A 99%-correct grid earns the same 0
  as a blank one. Never trade a solve for bytes.

## Round 2 addendum (learned from round 1's deal)

Round 1 dealt two workers who shipped nothing: one committed the
court's own output files as its deliverable; the other regressed and
dissolved. Hence, in plain words:

- **The deliverable is `main.ts` and only `main.ts`.** The court now
  writes its run outputs to a temp directory outside this repo —
  solution grids produced by running the solver are exhaust, not work,
  and a diff full of them is an empty deliverable.
- **The program's real names** (use them; invented vocabulary is a
  tell): the line solver is `sL`; beliefs come from the cavity-BP run
  with snapshots; `decimate` fixes cells in belief order; the DFS
  finisher and its batch search close the puzzle. The fat reference's
  strategies are named `'bp'` and `'conf'` in its source.
- If an edit fails because the exact text was not found, re-read the
  file and match its actual bytes — the base is densely packed, and
  guessing at its whitespace burns the round.

## What happens to the winner

The winning state is re-courted at home on fresh sets this arena never
saw (drawn with the competition's own generator), re-scored with the
kit's own checker, and must hold the base's class — held-out rate, big
tier included — before it can become the entry. An improvement claim
must additionally *beat* the base's class on those fresh sets (more
big-tier solves across the draw than the base manages), not merely
solve the one practice puzzle it was aimed at. Arena numbers are
proposals; home numbers decide. Byte size is measured on the file as
committed.
