// Arena court for the nonogram solver campaign.
// Usage: node court.mjs [solverFile] [--record]
//   solverFile defaults to main.ts in this directory.
//   --record writes vectors.json from this run instead of comparing against it.
//
// What it does:
//   - Runs the solver on every set in sets/ (practice twice, for determinism).
//   - Scores each puzzle by the competition's own definition: a solution.txt of
//     '#' and '.' whose row and column run-lengths satisfy every clue in
//     puzzle.txt earns the puzzle; anything else does not. (Home verdicts are
//     always re-scored with the kit's own checker; this court mirrors it.)
//   - Without --record: PASS requires (a) byte-identical practice outputs
//     across the two runs, (b) the candidate solves every puzzle the base
//     solved, per puzzle, on every set (vectors.json), (c) no set wall over
//     60 s on this machine. Exit 0 = PASS, 1 = FAIL.
import { spawn } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, rmSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const record = args.includes('--record');
const solver = args.find((a) => !a.startsWith('--')) ?? join(root, 'main.ts');
const setsDir = join(root, 'sets');
// Run outputs live OUTSIDE the repo tree (a temp dir), never inside it:
// anything the court writes into the repo can be swept into a deliverable
// diff and mistaken for work. Exhaust belongs in /tmp.
const outRoot = mkdtempSync(join(tmpdir(), 'nono-court-'));

function readPuzzle(text) {
  const lines = text.trim().split('\n');
  const [width, height] = lines[0].split(' ').map(Number);
  const clue = (l) => (l.trim() === '0' ? [] : l.trim().split(' ').map(Number));
  return { width, height, rows: lines.slice(1, 1 + height).map(clue), cols: lines.slice(1 + height, 1 + height + width).map(clue) };
}
function clueOf(cells) {
  const out = [];
  let run = 0;
  for (const c of cells) { if (c) run++; else if (run > 0) { out.push(run); run = 0; } }
  if (run > 0) out.push(run);
  return out;
}
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
function solved(puzzleText, solText) {
  if (solText == null) return false;
  const p = readPuzzle(puzzleText);
  const lines = solText.split('\n');
  if (lines.at(-1) === '') lines.pop();
  if (lines.length !== p.height) return false;
  const grid = [];
  for (let y = 0; y < p.height; y++) {
    if (!new RegExp(`^[#.]{${p.width}}$`).test(lines[y])) return false;
    grid.push([...lines[y]].map((c) => c === '#'));
  }
  return p.rows.every((c, y) => same(clueOf(grid[y]), c)) && p.cols.every((c, x) => same(clueOf(grid.map((r) => r[x])), c));
}

async function runSet(setName) {
  const setDir = join(setsDir, setName);
  const outDir = join(outRoot, setName);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const env = { ...process.env, MAKEFUN_INPUT_DIR: join(setDir, 'input'), MAKEFUN_OUTPUT_DIR: outDir };
  const t0 = Date.now();
  const child = spawn('node', [solver], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => { err += d; });
  const code = await new Promise((res) => child.on('close', res));
  const wall = Date.now() - t0;
  const manifest = JSON.parse(readFileSync(join(setDir, 'reference', 'manifest.json'), 'utf8'));
  const vec = {};
  const raw = {};
  for (const inst of manifest.instances) {
    const id = inst.id;
    const puzzle = readFileSync(join(setDir, 'input', id, 'puzzle.txt'), 'utf8');
    const solPath = join(outDir, id, 'solution.txt');
    const sol = existsSync(solPath) ? readFileSync(solPath, 'utf8') : null;
    raw[id] = sol;
    vec[id] = solved(puzzle, sol) ? 1 : 0;
  }
  return { vec, raw, wall, code, err };
}

const setNames = readdirSync(setsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const results = {};
let fail = [];
for (const name of setNames) {
  const r = await runSet(name);
  results[name] = r;
  const n = Object.values(r.vec).reduce((a, b) => a + b, 0);
  console.log(`${name}: solved ${n}/10 wall=${(r.wall / 1000).toFixed(1)}s exit=${r.code}  ${Object.entries(r.vec).map(([k, v]) => `${k}:${v}`).join(' ')}`);
  if (r.code !== 0) fail.push(`${name}: solver exited ${r.code}: ${r.err.trim().split('\n').at(-1) ?? ''}`);
  if (r.wall > 60000) fail.push(`${name}: set wall ${(r.wall / 1000).toFixed(1)}s over the 60s contract`);
}
// Determinism: second practice run must be byte-identical.
const det = await runSet('practice');
for (const id of Object.keys(results.practice.raw)) {
  if (results.practice.raw[id] !== det.raw[id]) fail.push(`determinism: practice ${id} output differs between runs`);
}
console.log(`practice rerun: solved ${Object.values(det.vec).reduce((a, b) => a + b, 0)}/10 wall=${(det.wall / 1000).toFixed(1)}s (byte-compared)`);

if (record) {
  const vec = {};
  for (const name of setNames) vec[name] = results[name].vec;
  writeFileSync(join(root, 'vectors.json'), JSON.stringify({ solver, recordedAt: new Date().toISOString(), sets: vec }, null, 1));
  console.log('vectors.json recorded from this run.');
} else {
  const base = JSON.parse(readFileSync(join(root, 'vectors.json'), 'utf8'));
  for (const name of setNames) {
    for (const [id, v] of Object.entries(base.sets[name])) {
      if (v === 1 && results[name].vec[id] !== 1) fail.push(`regression: ${name} ${id} solved by base, missed by candidate`);
    }
  }
}
if (fail.length) { console.log('COURT FAIL'); for (const f of fail) console.log('  - ' + f); process.exit(1); }
console.log('COURT PASS');
