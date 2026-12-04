# NOTES — candidate "infinall" (Opus 5.5 draft, home-courted by sidE)

**Status: UNTESTED DRAFT, courted at home 2026-12-04. Verdict: COURT FAIL (0/60).**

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
