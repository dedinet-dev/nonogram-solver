# NOTES — candidate "infinall" (Opus 5.5 draft, home-courted by sidE)

**Status: courted at home 2026-12-04. Run 1: 0/60 (core bug). Run 2: 28/60 (core repaired). Run 3: 25/60 (speed patches regressed). Run 4: 30/60 (second mechanism added by owner's path-2 decision; best yet; bigs still unconverted).**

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


---

## Run 3 — 2026-12-04, after the author's three speed patches (courted by sidE)

Author's changes, applied verbatim at home: (1) `pickVar` rewritten — one
projection per node on the most-constrained line instead of re-projecting
all H+W lines; (2) `seedsFor` narrowed to crossings of cells actually
written; (3) probe deleted, budgets raised (SETCAP 1.5e10, PCAP 3.0e9,
FLOOR 5.0e7). Source shrank to 9121 B (probe removal);
Brotli-11 payload 3410 B; packed counted 4927 B.

```
practice: solved 4/10 wall=42.9s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-a: solved 4/10 wall=26.5s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-b: solved 4/10 wall=38.8s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-c: solved 5/10 wall=36.4s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-d: solved 4/10 wall=32.5s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
set-e: solved 4/10 wall=63.9s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:0 i007:0 i008:0 i009:0 i010:0
practice rerun: solved 4/10 wall=41.9s (byte-compared)
COURT FAIL
  - set-e: set wall 63.9s over the 60s contract
  - regression: practice i005 solved by base, missed by candidate
  - regression: practice i006 solved by base, missed by candidate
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
  - regression: set-b i005 solved by base, missed by candidate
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
  - regression: set-e i005 solved by base, missed by candidate
  - regression: set-e i006 solved by base, missed by candidate
  - regression: set-e i007 solved by base, missed by candidate
  - regression: set-e i009 solved by base, missed by candidate
  - regression: set-e i010 solved by base, missed by candidate
```

**Reading of run 3 (sidE):** 28/60 → 25/60, and set-e now breaks the 60 s
wall (63.9 s). The author's diagnosis (pickVar cost, probe burn) was
plausible and the patches did what they claimed mechanically — nodes are
cheaper — but zero big-tier puzzles converted, three mediums the probe
had been quietly converting were lost (practice i006, set-b i005,
set-e i006), and the tripled budgets mostly bought wall time. This is
the outcome the author himself pre-registered: if the bigs still blank
after the speed fixes, the limit is not speed — projection plus
block-start search plateaus at the medium tier, and the next experiment
is a different inference, not more tuning. Two independent speed
interventions (runs 2→3) now support that reading with measurements.
The candidate rests here unless the author takes up that experiment.


---

## Run 4 — 2026-12-04, path 2: second mechanism added (courted by sidE)

Owner's decision (path 2 of the author's three): break the one-mechanism
rule deliberately, one round. The author also corrected his run-3
diagnosis before patching — and the correction itself was courted:

- **Width check (author's proposed test):** practice i006 = 49 wide,
  set-b i005 = 44, set-e i005 = 42 — all >= 40, so run 2's probe gate
  (W >= 40) does not exclude them. The author's corrected attribution
  (pickVar downgrade, not probe removal) is therefore NOT confirmed by
  his own test; both run-3 changes remain suspects. Noted here because
  he asked for the check and the record should carry its result.
- **Erratum to the run-3 entry above (sidE's error):** the third lost
  medium was set-e **i005**, not i006. The author's list was right.

Changes: M2 global two-value probing added (frontier cells, both values
propagated, agreement forced — deduction only); strong global fail-first
branching restored, made cheap by caching each line's best domain during
propagation (`note`/`LB`/`LJ`); budgets sized from the runs 2–3
calibration (~2.3e8 work/s): SETCAP 8.0e9, PCAP 1.4e9, FLOOR 4.0e7;
probe slices PF [0.30, 0.05] at depths 0–1, PCELL 64, PPASS 6.

Sizes: source 12682 B, Brotli-11 payload 4583 B,
packed counted 6100 B (champion: 8,751 B — smaller, at
30/60 vs 59/60; size counts only at equal solves).

```
practice: solved 5/10 wall=19.1s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-a: solved 5/10 wall=24.6s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-b: solved 5/10 wall=11.7s exit=0  i001:1 i002:1 i003:1 i004:1 i005:1 i006:0 i007:0 i008:0 i009:0 i010:0
set-c: solved 5/10 wall=11.4s exit=0  i001:1 i002:1 i003:1 i004:1 i005:0 i006:1 i007:0 i008:0 i009:0 i010:0
set-d: solved 5/10 wall=14.7s exit=0  i001:1 i002:1 i003:1 i004:1 i005:1 i006:0 i007:0 i008:0 i009:0 i010:0
set-e: solved 5/10 wall=4.9s exit=0  i001:1 i002:1 i003:1 i004:1 i005:1 i006:0 i007:0 i008:0 i009:0 i010:0
practice rerun: solved 5/10 wall=19.0s (byte-compared)
COURT FAIL
  - regression: practice i005 solved by base, missed by candidate
  - regression: practice i007 solved by base, missed by candidate
  - regression: practice i008 solved by base, missed by candidate
  - regression: practice i009 solved by base, missed by candidate
  - regression: practice i010 solved by base, missed by candidate
  - regression: set-a i005 solved by base, missed by candidate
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

**Reading of run 4 (sidE):** 25/60 → **30/60, the best of the four runs**,
deterministic, and the walls collapsed (4.9–24.6 s per set; the budget
calibration is exact). All three lost mediums are back. But M2 converted
**zero** big-tier puzzles: i007–i010 miss in all six sets, plus one
large per set. The per-set walls sit far under the caps because the
per-puzzle PCAP binds first — bigs starve inside a set that finishes
early. The author's own tuning ladder names the next rung (PCAP
1.4e9 → 2.0e9, SETCAP → 1.0e10), and after that, by his own pre-registered
stop rule, the ceiling is real: this family tops out in the low thirties
and the gap to 59 is three engines wide. Whether to climb the ladder is
the owner's call.


---

## Diagnostic — 2026-12-04, after run 4 (sidE, at the author's direction)

The author's arithmetic objection to the run-4 reading above was correct:
set-e's 4.9 s wall implies ~1.13e9 total work, less than one big's cap, so
set-e's bigs cannot have starved. Per his prescription, the candidate was
instrumented behind MAKEFUN_DEBUG (stderr line per puzzle: budget, work
used, frac = used/budget, solved) with zero behaviour change — the court
reproduced run 4 exactly (30/60, byte-identical rerun). The court does not
forward candidate stderr, so the frac table was gathered by direct
per-set runs. A second pass with the per-puzzle catch made to name its
exception completed the picture.

**Result: every one of the 30 misses is accounted for, in two modes.**

- **19 misses are a swallowed `RangeError: Maximum call stack size
  exceeded`.** The recursive `search()` overflows the stack; the
  per-puzzle catch writes a blank and says nothing. Practice i008, i009;
  set-a i005, i010; set-b i007, i008, i010; set-c i007, i008, i010;
  set-d i006, i007, i008, i010; set-e i006, i007, i008, i009, i010.
  Their fracs run 0.096–0.816 — they die whenever the tree grows deep,
  at any point in the budget.
- **11 misses are genuinely budget-bound (frac = 1.000):** practice
  i005, i007, i010; set-a i007, i008, i009; set-b i006, i009; set-c
  i005, i009; set-d i009.

The remaining bigs that neither overflowed nor solved spent 0.10–0.45 of
budget before their trees died by the same overflow in a sibling branch
or exhausted the domain loop — no third mode was observed.

**Reading (sidE):** the run-4 "starvation" diagnosis is withdrawn — it
fit the slowest set and was wrong for the other five. The stop rule has
NOT fairly fired: nearly two-thirds of the misses never received the
budget the notes claimed. The warranted next step is one bug-fix run —
remove the recursion ceiling (iterative search, or an equivalent
restructure) — not a tuning run and not the budget-shape patch, which
the author had already shown cannot pay against an exponential tree.
Instrumentation was reverted after measurement; the candidate file is
byte-identical to run 4 (12,682 B).
