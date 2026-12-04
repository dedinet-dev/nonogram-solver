# NOTES — candidate "infinall" (Opus 5.5 draft, home-courted by sidE)

**Status: courted at home 2026-12-04. Run 1: COURT FAIL (0/60). Run 2 (author-patched): COURT FAIL (28/60) — core repaired, bigs out of budget.**

## Design (author's summary)

One mechanism: exact line projection as the propagation core. A boolean DP
over block placements computes, per line, the cells filled in every
completion, the cells empty in every completion, and each block's surviving
start domain. Branching is on block-start variables (smallest domain first,
longest block as tie-break); a one-ply probe over block-start values breaks
stalls before search. Budgets are counted in DP state visits; a puzzle that
exhausts its budget writes a valid blank grid instead of crashing the run.
Full design note: the author's draft, delivered with the code.

## Measured sizes (home, 2026-12-04)

- Honest source: 11,208 B
- Brotli-11 payload: 3,919 B
- Packed counted (386 B loader + payload + 1,131 B LICENSE, the champion's
  accounting): 5,436 B — vs the champion's 8,751 B. Size is moot at 0 solves;
  it counts only at equal solves.

## Court output (verbatim)

```
practice: solved 0/10 wall=0.2s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-a: solved 0/10 wall=0.2s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-b: solved 0/10 wall=0.2s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-c: solved 0/10 wall=0.2s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-d: solved 0/10 wall=0.3s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-e: solved 0/10 wall=0.3s exit=0  i001:0 i002:0 i003:0 i004:0 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
practice rerun: solved 0/10 wall=0.2s (byte-compared)
COURT FAIL
  - regression: practice i001 solved by base, missed by candidate
  - regression: practice i002 solved by base, missed by candidate
  - regression: practice i003 solved by base, missed by candidate
  - regression: practice i004 solved by base, missed by candidate
  - regression: practice i005 solved by base, missed by candidate
  - regression: practice i006 solved by base, missed by candidate
  - regression: practice i007 solved by base, missed by candidate
  - regression: practice i008 solved by base, missed by candidate
  - regression: practice i009 solved by base, missed by candidate
  - regression: practice i010 solved by base, missed by candidate
  - regression: set-a i001 solved by base, missed by candidate
  - regression: set-a i002 solved by base, missed by candidate
  - regression: set-a i003 solved by base, missed by candidate
  - regression: set-a i004 solved by base, missed by candidate
  - regression: set-a i005 solved by base, missed by candidate
  - regression: set-a i006 solved by base, missed by candidate
  - regression: set-a i007 solved by base, missed by candidate
  - regression: set-a i008 solved by base, missed by candidate
  - regression: set-a i009 solved by base, missed by candidate
  - regression: set-a i010 solved by base, missed by candidate
  - regression: set-b i001 solved by base, missed by candidate
  - regression: set-b i002 solved by base, missed by candidate
  - regression: set-b i003 solved by base, missed by candidate
  - regression: set-b i004 solved by base, missed by candidate
  - regression: set-b i005 solved by base, missed by candidate
  - regression: set-b i006 solved by base, missed by candidate
  - regression: set-b i007 solved by base, missed by candidate
  - regression: set-b i008 solved by base, missed by candidate
  - regression: set-b i009 solved by base, missed by candidate
  - regression: set-b i010 solved by base, missed by candidate
  - regression: set-c i001 solved by base, missed by candidate
  - regression: set-c i002 solved by base, missed by candidate
  - regression: set-c i003 solved by base, missed by candidate
  - regression: set-c i004 solved by base, missed by candidate
  - regression: set-c i005 solved by base, missed by candidate
  - regression: set-c i006 solved by base, missed by candidate
  - regression: set-c i007 solved by base, missed by candidate
  - regression: set-c i008 solved by base, missed by candidate
  - regression: set-c i009 solved by base, missed by candidate
  - regression: set-c i010 solved by base, missed by candidate
  - regression: set-d i001 solved by base, missed by candidate
  - regression: set-d i002 solved by base, missed by candidate
  - regression: set-d i003 solved by base, missed by candidate
  - regression: set-d i004 solved by base, missed by candidate
  - regression: set-d i005 solved by base, missed by candidate
  - regression: set-d i006 solved by base, missed by candidate
  - regression: set-d i007 solved by base, missed by candidate
  - regression: set-d i008 solved by base, missed by candidate
  - regression: set-d i009 solved by base, missed by candidate
  - regression: set-d i010 solved by base, missed by candidate
  - regression: set-e i001 solved by base, missed by candidate
  - regression: set-e i002 solved by base, missed by candidate
  - regression: set-e i003 solved by base, missed by candidate
  - regression: set-e i004 solved by base, missed by candidate
  - regression: set-e i005 solved by base, missed by candidate
  - regression: set-e i006 solved by base, missed by candidate
  - regression: set-e i007 solved by base, missed by candidate
  - regression: set-e i009 solved by base, missed by candidate
  - regression: set-e i010 solved by base, missed by candidate
```

## Home diagnosis

The failure is systematic, not weakness. The candidate exits 0, is
byte-identical across the practice rerun (determinism PASS), and its I/O,
parsing, budget split, self-verify and fail-safe blanking all behave — but
`solve()` returns null on every puzzle, including the smallest, in ~0.02 s
per puzzle: the initial propagation (`prop`) reports failure before search
ever starts. The bug therefore sits inside the projection core or its
consensus write-back, not in the branching, the probe, or the budget math.
The skeleton is sound and the design is the one the brief asked for; the
core routine has a defect the author could not see without a machine.

## Next step

Round 2 belongs to the author: debug `proj`/`prop` against a single small
puzzle (practice i001) with the intermediate consensus printed. Nothing in
the harness, budgets or I/O needs to change. If the core is repaired, the
same court run decides again — the bar is unchanged (59/60, per puzzle).


---

## Run 2 — 2026-12-04, after the author's two patches (courted by sidE)

Author's fixes, applied verbatim at home: (1) `proj` — separator cells now
enter `CE` (`CE[e]=1` for every valid block start; run 1's false
contradiction came from separator-only cells reading CF=0, CE=0; smallest
case: line length 3, clue `1 1`). (2) `prop` write-back — only the crossing
line is queued now.

Sizes after patching: source 11164 B, Brotli-11 payload
3932 B, packed counted 5449 B.

```
practice: solved 5/10 wall=21.6s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-a: solved 4/10 wall=23.0s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-b: solved 5/10 wall=22.4s exit=0  i001:1 i002:1 i003:1 i004:1 i005:1 i006:0 i007:0 i008:0 i009:0 i010:0
set-c: solved 5/10 wall=22.3s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-d: solved 4/10 wall=27.7s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-e: solved 5/10 wall=21.6s exit=0  i001:1 i002:1 i003:1 i004:1 i005:1 i006:0 i007:0 i008:0 i009:0 i010:0
practice rerun: solved 5/10 wall=21.4s (byte-compared)
COURT FAIL
  - regression: practice i005 solved by base, missed by candidate
  - regression: practice i007 solved by base, missed by candidate
  - regression: practice i008 solved by base, missed by candidate
  - regression: practice i009 solved by base, missed by candidate
  - regression: practice i010 solved by base, missed by candidate
  - regression: set-a i005 solved by base, missed by candidate
  - regression: set-a i006 solved by base, missed by candidate
  - regression: set-a i007 solved by base, missed by candidate
  - regression: set-a i008 solved by base, missed by candidate
  - regression: set-a i009 solved by base, missed by candidate
  - regression: set-a i010 solved by base, missed by candidate
  - regression: set-b i006 solved by base, missed by candidate
  - regression: set-b i007 solved by base, missed by candidate
  - regression: set-b i008 solved by base, missed by candidate
  - regression: set-b i009 solved by base, missed by candidate
  - regression: set-b i010 solved by base, missed by candidate
  - regression: set-c i005 solved by base, missed by candidate
  - regression: set-c i007 solved by base, missed by candidate
  - regression: set-c i008 solved by base, missed by candidate
  - regression: set-c i009 solved by base, missed by candidate
  - regression: set-c i010 solved by base, missed by candidate
  - regression: set-d i005 solved by base, missed by candidate
  - regression: set-d i006 solved by base, missed by candidate
  - regression: set-d i007 solved by base, missed by candidate
  - regression: set-d i008 solved by base, missed by candidate
  - regression: set-d i009 solved by base, missed by candidate
  - regression: set-d i010 solved by base, missed by candidate
  - regression: set-e i006 solved by base, missed by candidate
  - regression: set-e i007 solved by base, missed by candidate
  - regression: set-e i009 solved by base, missed by candidate
  - regression: set-e i010 solved by base, missed by candidate
```

**Reading of run 2 (sidE):** the core is repaired — 0/60 → 28/60,
deterministic, every set inside the 60 s wall (21–28 s). The solve pattern
is exact: smalls and mediums fall (i001–i004 everywhere, i006 often) and
everything from the large tier up exhausts its work budget and blanks.
What remains is not correctness but scale: projection-core search speed
and budget allocation on 40+ grids — the same wall every engine in this
repo's history has hit, and the thing the champion's extra machinery
exists to climb.
