// Nonogram solver (scratch court build): exact line DP with completion counts and per-cell fill
// marginals, dirty-queue propagation to fixpoint, then DFS branching on the line with the fewest
// completions, cell chosen by maximin marginal split. All budgets counted in DP state visits
// (work), never the clock, so runs are deterministic.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UNKNOWN = 0, FILLED = 1, EMPTY = 2;

interface Puzzle { W: number; H: number; rows: number[][]; cols: number[][] }

export function readPuzzle(text: string): Puzzle {
  const lines = text.trim().split('\n');
  const [W, H] = lines[0]!.split(' ').map(Number);
  const clue = (l: string) => (l.trim() === '0' ? [] : l.trim().split(/\s+/).map(Number));
  return {
    W: W!, H: H!,
    rows: lines.slice(1, 1 + H!).map(clue),
    cols: lines.slice(1 + H!, 1 + H! + W!).map(clue),
  };
}

// ---- Line DP -------------------------------------------------------------
// For one line (cells a[0..L), clue b[0..k)) compute: total completions T, and for each cell the
// number of completions in which it is filled (fillWays). Consensus follows: a cell filled in all
// completions is FILLED, in none is EMPTY. State = (blocks placed j, next free position i).
export class LineDP {
  L: number; k: number;
  F: Float64Array; G: Float64Array;
  prefE: Int32Array; prefF: Int32Array;
  fillDiff: Float64Array;
  fillWays: Float64Array;
  constructor(maxL: number, maxK: number) {
    const S = (maxK + 1) * (maxL + 1);
    this.F = new Float64Array(S);
    this.G = new Float64Array(S);
    this.prefE = new Int32Array(maxL + 1);
    this.prefF = new Int32Array(maxL + 1);
    this.fillDiff = new Float64Array(maxL + 1);
    this.fillWays = new Float64Array(maxL);
    this.L = 0; this.k = 0;
  }
  // a: Int8Array of length L (the line's cells). Returns T (0 = contradiction).
  run(a: Int8Array, L: number, b: number[]): number {
    const { F, G, prefE, prefF, fillDiff, fillWays } = this;
    const k = b.length;
    const W1 = L + 1;
    this.L = L; this.k = k;
    prefE[0] = 0; prefF[0] = 0;
    for (let i = 0; i < L; i++) {
      prefE[i + 1] = prefE[i] + (a[i] === EMPTY ? 1 : 0);
      prefF[i + 1] = prefF[i] + (a[i] === FILLED ? 1 : 0);
    }
    const states = (k + 1) * W1;
    F.fill(0, 0, states);
    G.fill(0, 0, states);
    F[0] = 1;
    for (let i = 0; i <= L; i++) {
      for (let j = 0; j <= k; j++) {
        const v = F[j * W1 + i];
        if (v === 0) continue;
        if (i < L && a[i] !== FILLED) F[j * W1 + i + 1] += v;
        if (j < k) {
          const len = b[j]!;
          const e = i + len;
          if (e <= L && prefE[e] - prefE[i] === 0) {
            if (e === L) F[(j + 1) * W1 + L] += v;
            else if (a[e] !== FILLED) F[(j + 1) * W1 + e + 1] += v;
          }
        }
      }
    }
    const T = F[k * W1 + L];
    if (T === 0) return 0;
    // Backward: G[j][i] = completions from state (j, i). Base: G[j][L] = (j === k) ? 1 : 0.
    for (let j = 0; j <= k; j++) G[j * W1 + L] = j === k ? 1 : 0;
    for (let i = L - 1; i >= 0; i--) {
      for (let j = 0; j <= k; j++) {
        let v = 0;
        if (a[i] !== FILLED) v += G[j * W1 + i + 1];
        if (j < k) {
          const len = b[j]!;
          const e = i + len;
          if (e <= L && prefE[e] - prefE[i] === 0) {
            if (e === L) v += G[(j + 1) * W1 + L];
            else if (a[e] !== FILLED) v += G[(j + 1) * W1 + e + 1];
          }
        }
        G[j * W1 + i] = v;
      }
    }
    // Marginals: for every valid block placement (j, s), weight w = F[j][s] * G-after-block.
    fillDiff.fill(0, 0, L + 1);
    for (let j = 0; j < k; j++) {
      const len = b[j]!;
      for (let s = 0; s + len <= L; s++) {
        const f = F[j * W1 + s];
        if (f === 0) continue;
        const e = s + len;
        if (prefE[e] - prefE[s] !== 0) continue;
        let g: number;
        if (e === L) g = G[(j + 1) * W1 + L];
        else {
          if (a[e] === FILLED) continue;
          g = G[(j + 1) * W1 + e + 1];
        }
        if (g === 0) continue;
        const w = f * g;
        fillDiff[s] += w;
        fillDiff[e] -= w;
      }
    }
    let run = 0;
    for (let c = 0; c < L; c++) { run += fillDiff[c]; fillWays[c] = run; }
    return T;
  }
  // Weighted variant: completions are weighted by per-cell weights wf (filled) / we (empty).
  // Returns the total weight T and fills fillWays with the weighted mass of completions in which
  // each cell is filled, so fillWays[c] / T is the weighted marginal. Biases are capped upstream
  // so products over <=70 cells stay inside Float64 range.
  pwF: Float64Array = new Float64Array(128);
  pwE: Float64Array = new Float64Array(128);
  runW(a: Int8Array, L: number, b: number[], wf: Float64Array, we: Float64Array): number {
    const { F, G, pwF, pwE, fillDiff, fillWays } = this;
    const k = b.length;
    const W1 = L + 1;
    this.L = L; this.k = k;
    pwF[0] = 1; pwE[0] = 1;
    for (let i = 0; i < L; i++) { pwF[i + 1] = pwF[i] * wf[i]!; pwE[i + 1] = pwE[i] * we[i]!; }
    const states = (k + 1) * W1;
    F.fill(0, 0, states);
    G.fill(0, 0, states);
    // Feasibility of a block at [s, e): no EMPTY inside (weights do not change support).
    const prefE = this.prefE;
    prefE[0] = 0;
    for (let i = 0; i < L; i++) prefE[i + 1] = prefE[i] + (a[i] === EMPTY ? 1 : 0);
    const blockW = (s: number, e: number) => (pwF[e] / pwF[s]) * (e < L ? we[e]! : 1);
    F[0] = 1;
    for (let i = 0; i <= L; i++) {
      for (let j = 0; j <= k; j++) {
        const v = F[j * W1 + i];
        if (v === 0) continue;
        if (i < L && a[i] !== FILLED) F[j * W1 + i + 1] += v * we[i]!;
        if (j < k) {
          const len = b[j]!;
          const e = i + len;
          if (e <= L && prefE[e] - prefE[i] === 0) {
            if (e === L) F[(j + 1) * W1 + L] += v * blockW(i, e);
            else if (a[e] !== FILLED) F[(j + 1) * W1 + e + 1] += v * blockW(i, e);
          }
        }
      }
    }
    const T = F[k * W1 + L];
    if (T === 0) return 0;
    for (let j = 0; j <= k; j++) G[j * W1 + L] = j === k ? 1 : 0;
    for (let i = L - 1; i >= 0; i--) {
      for (let j = 0; j <= k; j++) {
        let v = 0;
        if (a[i] !== FILLED) v += we[i]! * G[j * W1 + i + 1];
        if (j < k) {
          const len = b[j]!;
          const e = i + len;
          if (e <= L && prefE[e] - prefE[i] === 0) {
            if (e === L) v += blockW(i, e) * G[(j + 1) * W1 + L];
            else if (a[e] !== FILLED) v += blockW(i, e) * G[(j + 1) * W1 + e + 1];
          }
        }
        G[j * W1 + i] = v;
      }
    }
    fillDiff.fill(0, 0, L + 1);
    for (let j = 0; j < k; j++) {
      const len = b[j]!;
      for (let s = 0; s + len <= L; s++) {
        const f = F[j * W1 + s];
        if (f === 0) continue;
        const e = s + len;
        if (prefE[e] - prefE[s] !== 0) continue;
        let g: number;
        if (e === L) g = G[(j + 1) * W1 + L];
        else {
          if (a[e] === FILLED) continue;
          g = G[(j + 1) * W1 + e + 1];
        }
        if (g === 0) continue;
        const w = f * blockW(s, e) * g;
        fillDiff[s] += w;
        fillDiff[e] -= w;
      }
    }
    let run = 0;
    for (let c = 0; c < L; c++) { run += fillDiff[c]; fillWays[c] = run; }
    return T;
  }
  // Whether cell c can be empty in some completion (given run() just ran on the same line).
  canEmpty(a: Int8Array, c: number): boolean {
    const { F, G } = this;
    const L = this.L, W1 = L + 1, k = this.k;
    if (a[c] === FILLED) return false;
    for (let j = 0; j <= k; j++) {
      if (F[j * W1 + c] > 0 && G[j * W1 + c + 1] > 0) return true;
    }
    return false;
  }
}

// ---- Solver --------------------------------------------------------------
interface Ctx {
  p: Puzzle;
  dp: LineDP;
  lineBuf: Int8Array;
  rowWays: Float64Array; colWays: Float64Array;
  rowFill: Float64Array[]; colFill: Float64Array[];
  unkRow: Int32Array; unkCol: Int32Array;
  work: number; budget: number;
  nodes: number; maxDepth: number; nodeCap: number;
  belief: Float64Array | null;
  best: Int8Array; bestUnk: number;
}

function makeCtx(p: Puzzle, budget: number): Ctx {
  const maxL = Math.max(p.W, p.H);
  let maxK = 0;
  for (const c of [...p.rows, ...p.cols]) maxK = Math.max(maxK, c.length);
  return {
    p, dp: new LineDP(maxL, maxK), lineBuf: new Int8Array(maxL),
    rowWays: new Float64Array(p.H).fill(Infinity), colWays: new Float64Array(p.W).fill(Infinity),
    rowFill: Array.from({ length: p.H }, () => new Float64Array(p.W)),
    colFill: Array.from({ length: p.W }, () => new Float64Array(p.H)),
    unkRow: new Int32Array(p.H).fill(p.W), unkCol: new Int32Array(p.W).fill(p.H),
    work: 0, budget, nodes: 0, maxDepth: 0, nodeCap: Infinity, belief: null,
    best: new Int8Array(p.W * p.H), bestUnk: Infinity,
  };
}

// Solve one line of the grid in place; returns -1 contradiction, else #cells changed.
// isRow: line index y (row) or x (col). Updates grid, cross dirty flags, cached ways, unk counts.
function solveGridLine(ctx: Ctx, grid: Int8Array, isRow: boolean, idx: number,
                       dirtyR: Uint8Array, dirtyC: Uint8Array): number {
  const { p, dp, lineBuf } = ctx;
  const { W, H } = p;
  const L = isRow ? W : H;
  const clue = isRow ? p.rows[idx]! : p.cols[idx]!;
  for (let i = 0; i < L; i++) lineBuf[i] = isRow ? grid[idx * W + i]! : grid[i * W + idx]!;
  ctx.work += (L + 1) * (clue.length + 1);
  const T = dp.run(lineBuf, L, clue);
  if (isRow) { ctx.rowWays[idx] = T; ctx.rowFill[idx]!.set(dp.fillWays.subarray(0, L)); }
  else { ctx.colWays[idx] = T; ctx.colFill[idx]!.set(dp.fillWays.subarray(0, L)); }
  if (T === 0) return -1;
  let changed = 0;
  for (let c = 0; c < L; c++) {
    if (lineBuf[c] !== UNKNOWN) continue;
    const fw = dp.fillWays[c]!;
    let v = UNKNOWN;
    if (fw >= T) v = FILLED;
    else if (fw <= 0) v = EMPTY;
    if (v === UNKNOWN) continue;
    if (isRow) {
      grid[idx * W + c] = v;
      dirtyC[c] = 1;
      ctx.unkRow[idx]--; ctx.unkCol[c]--;
    } else {
      grid[c * W + idx] = v;
      dirtyR[c] = 1;
      ctx.unkRow[c]--; ctx.unkCol[idx]--;
    }
    changed++;
  }
  return changed;
}

// Full clue check of a complete grid (safety net for the counting DP).
function verifyGrid(p: Puzzle, grid: Int8Array): boolean {
  const { W, H, rows, cols } = p;
  const check = (get: (i: number) => number, L: number, clue: number[]): boolean => {
    let ci = 0, run = 0;
    for (let i = 0; i < L; i++) {
      if (get(i) === FILLED) run++;
      else if (run > 0) { if (clue[ci++] !== run) return false; run = 0; }
    }
    if (run > 0) { if (clue[ci++] !== run) return false; }
    return ci === clue.length;
  };
  for (let y = 0; y < H; y++) if (!check((x) => grid[y * W + x]!, W, rows[y]!)) return false;
  for (let x = 0; x < W; x++) if (!check((y) => grid[y * W + x]!, H, cols[x]!)) return false;
  return true;
}

// Propagate to fixpoint. Returns 'solved' | 'stuck' | 'contradiction' | 'budget'.
function propagate(ctx: Ctx, grid: Int8Array, seedRows: number[], seedCols: number[]): string {
  const { p } = ctx;
  const dirtyR = new Uint8Array(p.H);
  const dirtyC = new Uint8Array(p.W);
  for (const y of seedRows) dirtyR[y] = 1;
  for (const x of seedCols) dirtyC[x] = 1;
  // Simple sweep loop over dirty lines (grids are small; a queue scan is cheap and simple).
  for (;;) {
    let any = false;
    for (let y = 0; y < p.H; y++) {
      if (!dirtyR[y]) continue;
      dirtyR[y] = 0; any = true;
      // Never skip a dirty line, even a full one: its last cell may have been set by a cross
      // line or a branch, and only this line's own DP can convict a bad completion.
      const r = solveGridLine(ctx, grid, true, y, dirtyR, dirtyC);
      if (r < 0) return 'contradiction';
      if (ctx.work > ctx.budget) return 'budget';
    }
    for (let x = 0; x < p.W; x++) {
      if (!dirtyC[x]) continue;
      dirtyC[x] = 0; any = true;
      const r = solveGridLine(ctx, grid, false, x, dirtyR, dirtyC);
      if (r < 0) return 'contradiction';
      if (ctx.work > ctx.budget) return 'budget';
    }
    if (!any) break;
  }
  let unk = 0;
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) unk++;
  if (unk < ctx.bestUnk) { ctx.bestUnk = unk; ctx.best.set(grid); }
  if (unk === 0) return verifyGrid(ctx.p, grid) ? 'solved' : 'contradiction';
  return 'stuck';
}

// Rationed probing on `grid` (in place): trial each unknown cell both ways on copies; a value that
// contradicts is ruled out, cells both trials agree on are set. Bounded by probeBudget work units.
// Returns 'solved' | 'stuck' | 'contradiction'.
function probeRoot(ctx: Ctx, grid: Int8Array, probeBudget: number): string {
  const { W, H } = ctx.p;
  const snap = () => ({
    unkRow: ctx.unkRow.slice(), unkCol: ctx.unkCol.slice(),
    rowWays: ctx.rowWays.slice(), colWays: ctx.colWays.slice(), work: ctx.work,
  });
  const restore = (s: ReturnType<typeof snap>) => {
    ctx.unkRow.set(s.unkRow); ctx.unkCol.set(s.unkCol);
    ctx.rowWays.set(s.rowWays); ctx.colWays.set(s.colWays); ctx.work = s.work;
  };
  const trial = (cell: number, v: number) => {
    const s = snap();
    const g = grid.slice();
    g[cell] = v;
    ctx.unkRow[(cell / W) | 0]--; ctx.unkCol[cell % W]--;
    const st = propagate(ctx, g, [(cell / W) | 0], [cell % W]);
    const out = { st, grid: g, work: ctx.work - s.work };
    restore(s);
    ctx.work = s.work + out.work; // probing spends real work from the puzzle budget
    return out;
  };
  for (let moved = true; moved; ) {
    moved = false;
    for (let cell = 0; cell < grid.length; cell++) {
      if (grid[cell] !== UNKNOWN) continue;
      if (ctx.work > probeBudget) return 'stuck';
      const a = trial(cell, FILLED);
      if (a.st === 'solved') { grid.set(a.grid); return 'solved'; }
      const b = trial(cell, EMPTY);
      if (b.st === 'solved' && a.st === 'contradiction') { grid.set(b.grid); return 'solved'; }
      if (a.st === 'contradiction' && b.st === 'contradiction') return 'contradiction';
      let changed = false;
      if (a.st === 'contradiction') { grid.set(b.grid); changed = true; }
      else if (b.st === 'contradiction') { grid.set(a.grid); changed = true; }
      else {
        // Adopt the propagated base state for cells both trials set identically.
        const s = snap();
        let anySet = false;
        for (let i = 0; i < grid.length; i++) {
          if (grid[i] === UNKNOWN && a.grid[i] !== UNKNOWN && a.grid[i] === b.grid[i]) { grid[i] = a.grid[i]; anySet = true; }
        }
        if (anySet) {
          // Recompute counters for the merged grid with a full propagation.
          ctx.unkRow.fill(W); ctx.unkCol.fill(H);
          for (let i = 0; i < grid.length; i++) if (grid[i] !== UNKNOWN) { ctx.unkRow[(i / W) | 0]--; ctx.unkCol[i % W]--; }
          const allR = Array.from({ length: H }, (_, i) => i);
          const allC = Array.from({ length: W }, (_, i) => i);
          const st = propagate(ctx, grid, allR, allC);
          if (st === 'solved') return 'solved';
          if (st === 'contradiction') return 'contradiction';
          changed = true;
        } else restore(s);
      }
      if (changed) {
        // Counters/grid changed under us: recompute unk counters from scratch for safety.
        ctx.unkRow.fill(W); ctx.unkCol.fill(H);
        for (let i = 0; i < grid.length; i++) if (grid[i] !== UNKNOWN) { ctx.unkRow[(i / W) | 0]--; ctx.unkCol[i % W]--; }
        const allR = Array.from({ length: H }, (_, i) => i);
        const allC = Array.from({ length: W }, (_, i) => i);
        const st = propagate(ctx, grid, allR, allC);
        if (st === 'solved') return 'solved';
        if (st === 'contradiction') return 'contradiction';
        moved = true;
      }
    }
  }
  return 'stuck';
}

// Belief propagation with proper cavity messages: rM/cM are the row->cell and col->cell messages
// (P(filled)). Each line's weighted marginals are computed from the OTHER axis's messages, and
// the outgoing message is the extrinsic ratio, so a cell's own belief never feeds itself.
// Deterministic: fixed rounds, fixed damping, pure Float64 arithmetic. Work is charged per line DP.
function runBP(ctx: Ctx, grid: Int8Array, rounds: number): Float64Array {
  const p = ctx.p;
  const { W, H } = p;
  const dp = new LineDP(Math.max(W, H), 64);
  const rM = new Float64Array(W * H).fill(0.5);
  const cM = new Float64Array(W * H).fill(0.5);
  const lineA = new Int8Array(Math.max(W, H));
  const wf = new Float64Array(Math.max(W, H));
  const we = new Float64Array(Math.max(W, H));
  const ROUNDS = process.env.NONO_BP ? Number(process.env.NONO_BP) : rounds;
  const DAMP = 0.5;
  const clamp = (q: number) => Math.min(0.999, Math.max(0.001, q));
  const extrinsic = (m: number, q: number) => {
    const a = m / q, b = (1 - m) / (1 - q);
    return a / (a + b);
  };
  for (let round = 0; round < ROUNDS; round++) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) { lineA[x] = grid[y * W + x]; const q = clamp(cM[y * W + x]); wf[x] = q; we[x] = 1 - q; }
      const T = dp.runW(lineA, W, p.rows[y]!, wf, we);
      ctx.work += (W + 1) * (p.rows[y]!.length + 1);
      if (T === 0) continue;
      for (let x = 0; x < W; x++) {
        if (lineA[x] !== UNKNOWN) continue;
        const m = clamp(dp.fillWays[x]! / T);
        const out = clamp(extrinsic(m, clamp(cM[y * W + x])));
        rM[y * W + x] = Math.exp((1 - DAMP) * Math.log(rM[y * W + x]) + DAMP * Math.log(out));
      }
    }
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) { lineA[y] = grid[y * W + x]; const q = clamp(rM[y * W + x]); wf[y] = q; we[y] = 1 - q; }
      const T = dp.runW(lineA, H, p.cols[x]!, wf, we);
      ctx.work += (H + 1) * (p.cols[x]!.length + 1);
      if (T === 0) continue;
      for (let y = 0; y < H; y++) {
        if (lineA[y] !== UNKNOWN) continue;
        const m = clamp(dp.fillWays[y]! / T);
        const out = clamp(extrinsic(m, clamp(rM[y * W + x])));
        cM[y * W + x] = Math.exp((1 - DAMP) * Math.log(cM[y * W + x]) + DAMP * Math.log(out));
      }
    }
  }
  const belief = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (grid[i] === FILLED) belief[i] = 1;
    else if (grid[i] === EMPTY) belief[i] = 0;
    else belief[i] = (rM[i] * cM[i]) / (rM[i] * cM[i] + (1 - rM[i]) * (1 - cM[i]));
  }
  return belief;
}

interface Frame {
  grid: Int8Array;
  cell: number;        // branch cell chosen for this frame (-1 = not yet branched)
  vals: number[];      // values to try, in order
  vi: number;          // next value index to try
  rowOfCell: number; colOfCell: number;
  savedUnkRow: Int32Array; savedUnkCol: Int32Array;
  savedRowWays: Float64Array; savedColWays: Float64Array;
}

export function solve(p: Puzzle, budget: number): { solved: boolean; grid: Int8Array; work: number; nodes: number; rootUnk: number } {
  const ctx = makeCtx(p, budget);
  const { W, H } = p;
  const allRows = Array.from({ length: H }, (_, i) => i);
  const allCols = Array.from({ length: W }, (_, i) => i);
  const root = new Int8Array(W * H);
  const st0 = propagate(ctx, root, allRows, allCols);
  let rootUnk = 0;
  for (const c of root) if (c === UNKNOWN) rootUnk++;
  if (st0 === 'solved') return { solved: true, grid: root, work: ctx.work, nodes: 0, rootUnk };
  if (st0 !== 'stuck') return { solved: false, grid: ctx.best, work: ctx.work, nodes: 0, rootUnk };
  if (process.env.NONO_PROBE) {
    const slice = ctx.work + Math.floor(budget * Number(process.env.NONO_PROBE));
    const ps = probeRoot(ctx, root, slice);
    let pu = 0;
    for (const c of root) if (c === UNKNOWN) pu++;
    process.stderr.write(`  probe: ${ps}, unknowns ${rootUnk} -> ${pu}, work now ${ctx.work}\n`);
    if (ps === 'solved') return { solved: true, grid: root, work: ctx.work, nodes: 0, rootUnk };
    if (ps === 'contradiction') return { solved: false, grid: ctx.best, work: ctx.work, nodes: 0, rootUnk };
    rootUnk = pu;
  }

  if (rootUnk > 64 && process.env.NONO_NOBP === undefined) {
    // Two BP runs at different lengths: bistable regions polarise differently at 40 vs 100
    // rounds, and each length has instances it alone cracks — so the attempt ladder
    // interleaves both belief sets. (Measured: 40 rounds alone missed 2/12 fresh big puzzles,
    // 100 rounds alone missed practice i008; the union missed none.)
    const beliefA = runBP(ctx, root, 40);
    const beliefB = runBP(ctx, root, 100);
    const baseGrid = root.slice();
    const baseSnap: Frame = {
      grid: root, cell: -1, vals: [], vi: 0, rowOfCell: -1, colOfCell: -1,
      savedUnkRow: ctx.unkRow.slice(), savedUnkCol: ctx.unkCol.slice(),
      savedRowWays: ctx.rowWays.slice(), savedColWays: ctx.colWays.slice(),
    };
    // Attempt ladder: decimate to a residual of ~stopAt unknowns, then DFS with a node cap.
    // If the DFS cannot solve the residual, a decimated cell was likely wrong — retry with
    // the other belief set or a shallower decimation (wrong cells sit in the confident tail's
    // saturated ranks, so depth and belief length both matter).
    type Att = { belief: Float64Array; stopAt: number; cap: number };
    const attempts: Att[] = process.env.NONO_LADDER
      ? process.env.NONO_LADDER.split(',').map((s, i) => ({
          belief: beliefB,
          stopAt: s.trim() === 'inf' ? Infinity : Number(s),
          cap: process.env.NONO_CAPS ? Number(process.env.NONO_CAPS.split(',')[i] ?? 3_000) : 200_000,
        }))
      : [
          { belief: beliefA, stopAt: 250, cap: 8_000 },
          { belief: beliefB, stopAt: 250, cap: 8_000 },
          { belief: beliefA, stopAt: 900, cap: 60_000 },
          { belief: beliefB, stopAt: 900, cap: 60_000 },
          { belief: beliefA, stopAt: Infinity, cap: 200_000 },
          { belief: beliefB, stopAt: Infinity, cap: 400_000 },
        ];
    for (let attempt = 0; attempt < attempts.length; attempt++) {
      const att = attempts[attempt]!;
      ctx.belief = att.belief;
      root.set(baseGrid);
      restoreCtx(ctx, baseSnap);
      const dst = decimate(ctx, root, att.belief, att.stopAt, allRows, allCols);
      if (dst === 'solved') return { solved: true, grid: root, work: ctx.work, nodes: ctx.nodes, rootUnk };
      let du = 0;
      for (const c of root) if (c === UNKNOWN) du++;
      if (process.env.NONO_DEBUG) process.stderr.write(`  attempt ${attempt} (stopAt=${att.stopAt}): residual unknowns ${du}, work ${ctx.work}\n`);
      rootUnk = du;
      ctx.nodeCap = ctx.nodes + att.cap;
      const g = dfsRun(ctx, root);
      ctx.nodeCap = Infinity;
      if (g) return { solved: true, grid: g, work: ctx.work, nodes: ctx.nodes, rootUnk };
      if (ctx.work > budget) break;
    }
    return { solved: false, grid: ctx.best, work: ctx.work, nodes: ctx.nodes, rootUnk };
  }

  const g0 = dfsRun(ctx, root);
  if (g0) return { solved: true, grid: g0, work: ctx.work, nodes: ctx.nodes, rootUnk };
  return { solved: false, grid: ctx.best, work: ctx.work, nodes: ctx.nodes, rootUnk };
}

// Fix unknown cells in belief-confidence order, in batches, propagating exactly after each
// batch, until only ~stopAt unknowns remain. A contradicting batch is rolled back whole and
// decimation stops (the DFS then owns those cells). Returns 'solved' or 'stuck'.
function decimate(ctx: Ctx, grid: Int8Array, belief: Float64Array, stopAt: number,
                  allRows: number[], allCols: number[]): 'solved' | 'stuck' {
  const cand: number[] = [];
  for (let i = 0; i < grid.length; i++) if (grid[i] === UNKNOWN) cand.push(i);
  cand.sort((a, b) => Math.abs(belief[b]! - 0.5) - Math.abs(belief[a]! - 0.5));
  const BATCH = 128;
  let ci = 0;
  while (ci < cand.length) {
    let unk = 0;
    for (const c of grid) if (c === UNKNOWN) unk++;
    if (unk <= stopAt) break;
    const snap: Frame = {
      grid, cell: -1, vals: [], vi: 0, rowOfCell: -1, colOfCell: -1,
      savedUnkRow: ctx.unkRow.slice(), savedUnkCol: ctx.unkCol.slice(),
      savedRowWays: ctx.rowWays.slice(), savedColWays: ctx.colWays.slice(),
    };
    const before = grid.slice();
    const end = Math.min(ci + BATCH, cand.length);
    for (; ci < end; ci++) {
      const i = cand[ci]!;
      if (grid[i] === UNKNOWN) grid[i] = belief[i]! >= 0.5 ? FILLED : EMPTY;
    }
    recountCtx(ctx, grid);
    const st = propagate(ctx, grid, allRows, allCols);
    if (st === 'solved') return 'solved';
    if (st !== 'stuck') {
      grid.set(before);
      restoreCtx(ctx, snap);
      const st2 = propagate(ctx, grid, allRows, allCols);
      if (st2 === 'solved') return 'solved';
      break;
    }
  }
  return 'stuck';
}

// Depth-first search over `root` (already propagated to a fixpoint, ctx counters in sync).
// Returns the solved grid, or null on exhaustion / budget / node cap.
function dfsRun(ctx: Ctx, root: Int8Array): Int8Array | null {
  const p = ctx.p;
  const { W, H } = p;
  const stack: Frame[] = [{
    grid: root, cell: -1, vals: [], vi: 0, rowOfCell: -1, colOfCell: -1,
    savedUnkRow: ctx.unkRow.slice(), savedUnkCol: ctx.unkCol.slice(),
    savedRowWays: ctx.rowWays.slice(), savedColWays: ctx.colWays.slice(),
  }];
  while (stack.length > 0) {
    const fr = stack[stack.length - 1]!;
    if (fr.cell < 0) {
      const strat = process.env.NONO_STRAT ?? (ctx.belief ? 'bp' : 'line');
      if (strat === 'bp' && ctx.belief) {
        // Most belief-confident unknown cell first; belief's majority value first.
        let bestCell = -1, bestConf = -1;
        for (let i = 0; i < fr.grid.length; i++) {
          if (fr.grid[i] !== UNKNOWN) continue;
          const conf = Math.abs(ctx.belief[i]! - 0.5);
          if (conf > bestConf) { bestConf = conf; bestCell = i; }
        }
        if (bestCell < 0) return fr.grid;
        fr.cell = bestCell; fr.rowOfCell = (bestCell / W) | 0; fr.colOfCell = bestCell % W;
        fr.vals = ctx.belief[bestCell]! >= 0.5 ? [FILLED, EMPTY] : [EMPTY, FILLED];
      } else if (strat === 'rand') {
        // Seeded-random cell and value order (court experiment: are solutions reachable at all?)
        let s = (Number(process.env.NONO_SEED ?? 1) * 2654435761 + ctx.nodes * 97 + stack.length) >>> 0;
        const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
        const unk: number[] = [];
        for (let i = 0; i < fr.grid.length; i++) if (fr.grid[i] === UNKNOWN) unk.push(i);
        if (unk.length === 0) return fr.grid;
        const cell = unk[Math.floor(rnd() * unk.length)]!;
        fr.cell = cell; fr.rowOfCell = (cell / W) | 0; fr.colOfCell = cell % W;
        fr.vals = rnd() < 0.5 ? [FILLED, EMPTY] : [EMPTY, FILLED];
      } else if (strat === 'conf') {
        // Most confident cell first: maximise |p - 0.5| with p the average of the two axes'
        // exact marginals (cached at this frame's fixpoint).
        let bestCell = -1, bestConf = -1, bestP = 0.5;
        for (let y = 0; y < H; y++) {
          const tw = ctx.rowWays[y]!;
          if (ctx.unkRow[y] === 0 || !(tw >= 1)) continue;
          for (let x = 0; x < W; x++) {
            if (fr.grid[y * W + x] !== UNKNOWN) continue;
            const cw = ctx.colWays[x]!;
            const pr = ctx.rowFill[y]![x]! / tw;
            const pc = cw > 0 && isFinite(cw) ? ctx.colFill[x]![y]! / cw : pr;
            const p = (pr + pc) / 2;
            const conf = Math.abs(p - 0.5);
            if (conf > bestConf) { bestConf = conf; bestCell = y * W + x; bestP = p; }
          }
        }
        if (bestCell < 0) { stack.pop(); restoreCtx(ctx, fr); continue; }
        fr.cell = bestCell; fr.rowOfCell = (bestCell / W) | 0; fr.colOfCell = bestCell % W;
        fr.vals = bestP >= 0.5 ? [FILLED, EMPTY] : [EMPTY, FILLED];
      } else if (strat === 'cell' || strat === 'rowmajor') {
        // Branch on a cell scored by both axes' cached completion counts / marginals.
        let bestCell = -1, bestScore = Infinity, bestP = 0.5;
        for (let y = 0; y < H; y++) {
          const tw = ctx.rowWays[y]!;
          if (ctx.unkRow[y] === 0 || !(tw >= 2)) continue;
          const lw = Math.log(tw);
          for (let x = 0; x < W; x++) {
            if (fr.grid[y * W + x] !== UNKNOWN) continue;
            const cw = ctx.colWays[x]!;
            const score = strat === 'rowmajor' ? y * W + x : lw + Math.log(cw);
            if (score < bestScore) {
              bestScore = score; bestCell = y * W + x;
              const pr = ctx.rowFill[y]![x]! / tw;
              const pc = cw > 0 && isFinite(cw) ? ctx.colFill[x]![y]! / cw : pr;
              bestP = (pr + pc) / 2;
            }
          }
        }
        if (bestCell < 0) { stack.pop(); restoreCtx(ctx, fr); continue; }
        fr.cell = bestCell; fr.rowOfCell = (bestCell / W) | 0; fr.colOfCell = bestCell % W;
        fr.vals = bestP >= 0.5 ? [FILLED, EMPTY] : [EMPTY, FILLED];
      } else if (strat === 'toprow') {
        let bestLine = -1;
        for (let y = 0; y < H; y++) if (ctx.unkRow[y] > 0) { bestLine = y; break; }
        if (bestLine < 0) { stack.pop(); restoreCtx(ctx, fr); continue; }
        const L = W;
        const clue = p.rows[bestLine]!;
        for (let i = 0; i < L; i++) ctx.lineBuf[i] = fr.grid[bestLine * W + i]!;
        ctx.work += (L + 1) * (clue.length + 1);
        const T = ctx.dp.run(ctx.lineBuf, L, clue);
        if (T === 0) { stack.pop(); restoreCtx(ctx, fr); continue; }
        let bestC = -1, bestScore = -1, bestFw = 0;
        for (let c = 0; c < L; c++) {
          if (ctx.lineBuf[c] !== UNKNOWN) continue;
          const fw = ctx.dp.fillWays[c]!;
          const score = Math.min(fw, T - fw);
          if (score > bestScore) { bestScore = score; bestC = c; bestFw = fw; }
        }
        fr.cell = bestLine * W + bestC; fr.rowOfCell = bestLine; fr.colOfCell = bestC;
        fr.vals = bestFw * 2 >= T ? [FILLED, EMPTY] : [EMPTY, FILLED];
      } else if (false) {
        // placeholder
      } else {
      // 'line': choose branch line: min cached ways among lines with unknowns.
      let bestLine = -1, bestIsRow = true, bestWays = Infinity;
      for (let y = 0; y < H; y++) {
        if (ctx.unkRow[y] === 0) continue;
        const w = ctx.rowWays[y]!;
        if (w >= 2 && w < bestWays) { bestWays = w; bestLine = y; bestIsRow = true; }
      }
      for (let x = 0; x < W; x++) {
        if (ctx.unkCol[x] === 0) continue;
        const w = ctx.colWays[x]!;
        if (w >= 2 && w < bestWays) { bestWays = w; bestLine = x; bestIsRow = false; }
      }
      if (bestLine < 0) { // no line with >=2 ways but unknowns remain: fall back to first unknown cell
        let cell = -1;
        for (let i = 0; i < fr.grid.length; i++) if (fr.grid[i] === UNKNOWN) { cell = i; break; }
        if (cell < 0) return fr.grid;
        fr.cell = cell; fr.rowOfCell = (cell / W) | 0; fr.colOfCell = cell % W;
        fr.vals = [FILLED, EMPTY];
      } else {
        // Fresh DP on the branch line for exact marginals.
        const L = bestIsRow ? W : H;
        const clue = bestIsRow ? p.rows[bestLine]! : p.cols[bestLine]!;
        for (let i = 0; i < L; i++) ctx.lineBuf[i] = bestIsRow ? fr.grid[bestLine * W + i]! : fr.grid[i * W + bestLine]!;
        ctx.work += (L + 1) * (clue.length + 1);
        const T = ctx.dp.run(ctx.lineBuf, L, clue);
        if (T === 0) { stack.pop(); restoreCtx(ctx, fr); continue; }
        let bestC = -1, bestScore = -1, bestFw = 0;
        for (let c = 0; c < L; c++) {
          if (ctx.lineBuf[c] !== UNKNOWN) continue;
          const fw = ctx.dp.fillWays[c]!;
          const score = Math.min(fw, T - fw);
          if (score > bestScore) { bestScore = score; bestC = c; bestFw = fw; }
        }
        const cell = bestIsRow ? bestLine * W + bestC : bestC * W + bestLine;
        fr.cell = cell; fr.rowOfCell = (cell / W) | 0; fr.colOfCell = cell % W;
        fr.vals = bestFw * 2 >= T ? [FILLED, EMPTY] : [EMPTY, FILLED];
      }
      }
    }
    if (fr.vi >= fr.vals.length) { stack.pop(); if (stack.length > 0) restoreCtx(ctx, stack[stack.length - 1]!); continue; }
    const nodeCap = Math.min(ctx.nodeCap, Number(process.env.NONO_NODECAP ?? Infinity));
    if (ctx.nodes > nodeCap) return null;
    const v = fr.vals[fr.vi++]!;
    const child = fr.grid.slice();
    child[fr.cell] = v;
    // Restore ctx bookkeeping to this frame's state, then apply the branch cell's effect.
    restoreCtx(ctx, fr);
    ctx.unkRow[fr.rowOfCell]--; ctx.unkCol[fr.colOfCell]--;
    ctx.nodes++;
    const st = propagate(ctx, child, [fr.rowOfCell], [fr.colOfCell]);
    if (st === 'solved') return child;
    if (st === 'budget') return null;
    if (st === 'stuck') {
      if (stack.length + 1 > ctx.maxDepth) {
        ctx.maxDepth = stack.length + 1;
        if (process.env.NONO_DEBUG && ctx.maxDepth % 25 === 0) process.stderr.write(`  depth ${ctx.maxDepth} at nodes=${ctx.nodes} work=${ctx.work} bestUnk=${ctx.bestUnk}\n`);
      }
      stack.push({
        grid: child, cell: -1, vals: [], vi: 0, rowOfCell: -1, colOfCell: -1,
        savedUnkRow: ctx.unkRow.slice(), savedUnkCol: ctx.unkCol.slice(),
        savedRowWays: ctx.rowWays.slice(), savedColWays: ctx.colWays.slice(),
      });
    }
    // contradiction: loop continues with this frame's next value
  }
  return null;
}

function restoreCtx(ctx: Ctx, fr: Frame) {
  ctx.unkRow.set(fr.savedUnkRow);
  ctx.unkCol.set(fr.savedUnkCol);
  ctx.rowWays.set(fr.savedRowWays);
  ctx.colWays.set(fr.savedColWays);
}

function recountCtx(ctx: Ctx, grid: Int8Array) {
  const { W, H } = ctx.p;
  ctx.unkRow.fill(0);
  ctx.unkCol.fill(0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (grid[y * W + x] === UNKNOWN) { ctx.unkRow[y]!++; ctx.unkCol[x]!++; }
}

// ---- Driver ---------------------------------------------------------------
const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// Work budgets (never the clock): a per-puzzle allowance plus a set-level pool, spent in
// ascending-size order so cheap puzzles bank first and no single puzzle can starve the set.
// Calibration on this VM (~70M work-units/s): BP + decimation ~15M per hard puzzle; the
// hardest observed full solve cost ~480M. 700M per puzzle / 2.4B per set keeps the worst
// case near ~35 s on this slow VM, i.e. comfortably inside 60 s on arena hardware.
const PUZZLE_BUDGET = Number(process.env.NONO_BUDGET ?? 900_000_000);
const SET_BUDGET = Number(process.env.NONO_SET_BUDGET ?? 2_600_000_000);

const ids = process.env.NONO_LIB ? [] : readdirSync(I).filter((d) => /^i\d+$/.test(d)).sort();
const jobs: { id: string; p: Puzzle }[] = [];
for (const id of ids) jobs.push({ id, p: readPuzzle(readFileSync(join(I, id, 'puzzle.txt'), 'utf8')) });
jobs.sort((a, b) => a.p.W * a.p.H - b.p.W * b.p.H);
let spent = 0;
for (const { id, p } of jobs) {
  const budget = Math.max(80_000_000, Math.min(PUZZLE_BUDGET, SET_BUDGET - spent));
  const t0 = Date.now();
  const r = solve(p, budget);
  spent += r.work;
  const ms = Date.now() - t0;
  process.stderr.write(`${id} ${p.W}x${p.H} solved=${r.solved} work=${r.work} nodes=${r.nodes} rootUnk=${r.rootUnk} ${ms}ms\n`);
  if (process.env.NONO_DEBUG) process.stderr.write(`  (maxDepth tracked in-process only)\n`);
  const out: string[] = [];
  for (let y = 0; y < p.H; y++) {
    let row = '';
    for (let x = 0; x < p.W; x++) row += r.grid[y * p.W + x] === FILLED ? '#' : '.';
    out.push(row);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), out.join('\n') + '\n');
}
