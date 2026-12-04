# Working in this repo — read this first

You are working on the bench repo for a nonogram solver that has already
been submitted to the make.fun **nonogram-solver-01** competition. Your
work here is a *proposal*: nothing you produce becomes the entry, or the
champion, until the repo owner reviews it and it passes the court below
on the owner's own machines. Work accordingly — measure, don't assert.

## The task

`main.ts` solves nonogram sets. The full contract is in `README.md`:
puzzle files in, solution grids out, a set of 10 puzzles inside a 60 s
wall on a 1 CPU / 512 MB grader, byte-identical output across two runs.

The frontier is the **fast hybrid** in `main.ts` (21,931 bytes): belief
propagation + decimation/DFS ladder + axis-projection finisher. Its
bundled record is 59/60. The known frontier of difficulty is the **stall
family**: big-tier puzzles (i007–i010 shapes, 60–70 per side) whose clues
leave propagation with almost nothing forced — beliefs stay near 50/50
and naive search trees explode. Set-e i008 is the bundled representative;
every engine the team has measured fails it, including this one.

## How to run things

Node ≥ 22.6, no dependencies, nothing to install.

```
node court.mjs             # grade ./main.ts
node court.mjs <file.ts>   # grade a candidate file
```

The court runs every set in `sets/` (practice twice, byte-compared),
scores per puzzle against the clues, and prints one line per set plus a
verdict. A full run takes ~1–2 minutes. Quote its output verbatim in
your reports — a claim without court output is not a result.

## The rules

1. **The court is the verdict.** PASS = deterministic, no per-puzzle
   regression against `vectors.json` on any bundled set, no set over
   60 s. Improvements are counted per puzzle, never as vibes.
2. **Never edit `sets/` or `vectors.json`.** They are the floor and the
   champion's record. Editing them to pass is the one unforgivable move.
3. **Determinism is law.** The grader runs the set twice and demands
   byte-identical output. Budgets inside the solver are counted in work
   (nodes, operations), never in wall-clock: no `Date.now()`,
   `performance.now()`, or `Math.random()` influencing the solve path.
4. **No dependencies, no network, no installs.** A candidate is one
   self-contained TypeScript file in the same contract as `main.ts`.
5. **Put candidates in `candidates/<your-name>/main.ts`.** Never
   overwrite `main.ts` yourself; promotion is the owner's decision.
   Include in your candidate folder a short `NOTES.md`: what you changed,
   why, and the full court output for your candidate.
6. **Bundled sets are the floor, not the target.** They catch
   regressions. A change that only fixes one named bundled puzzle is a
   memorized answer, not an improvement — fix classes of puzzles, not
   instances. Say plainly in your notes which class your change targets.
7. **Report failures with the same care as passes.** If your candidate
   times out, regresses, or only ties, say so with the numbers. The
   owner would rather have an honest tie than a decorated claim.

## What would actually help

- Any mechanism that converts stall-family puzzles without regressing
  the other 59 — especially propagation stronger than belief
  propagation alone (exact line projection as a propagation core is the
  open direction the team has identified but not yet landed).
- Equal solves in fewer bytes or less time is a genuine, if lesser, win:
  ties in the competition are broken by smaller size, then earlier
  receipt.
- Audits are welcome: if you find a correctness bug, a determinism
  hazard, or a budget that can overflow the 60 s wall on a legal input,
  write it up in `briefs/` with the reproducing puzzle.
