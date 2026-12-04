// Nonogram solver - one mechanism: exact line projection.
//
// Core: for one line (cells + clue) a boolean reachability DP over block
// placements computes exactly (a) the cells filled in every completion,
// (b) the cells empty in every completion, (c) the exact domain of every
// block's start position. Driven to fixpoint over a dirty queue, this is
// the only inference in the program.
// Search: branch on the block-start variable with the smallest surviving
// domain, longest block breaking ties; values ascending. The projection
// that forces cells is the same machinery that orders the guessing.
// Stalls: at the root, one-ply lookahead over those same domains - try
// every value, drop the refuted ones, keep every cell the survivors agree
// on. Budgets counted in DP state visits; no clock, no randomness.
import{readdirSync as RD,readFileSync as RF,writeFileSync as WF,mkdirSync as MD}from'node:fs';
import{join as JP}from'node:path';

const IN=process.env.MAKEFUN_INPUT_DIR??process.argv[2]??'/input';
const OUT=process.env.MAKEFUN_OUTPUT_DIR??process.argv[3]??'/output';

// The two tuning knobs. Work units are DP state visits (see WORK charges).
const SETCAP=5.0e9,PCAP=1.0e9,FLOOR=3.0e7,PSHARE=0.30,PPASS=24,PMAX=8;

let W=0,H=0,N=0,LS=0,RC=[],CC=[];
let WORK=0,CAP=0,ABORT=0;
let A,PE,DF,CE,CF,Fr,Gr,SC,SS,IQ;

function alloc(){
 const L=Math.max(W,H);let k=0;
 for(const c of RC)if(c.length>k)k=c.length;
 for(const c of CC)if(c.length>k)k=c.length;
 LS=L+1;
 A=new Int8Array(L);PE=new Int32Array(L+1);DF=new Int32Array(L+2);
 CE=new Uint8Array(L);CF=new Uint8Array(L);
 Fr=new Uint8Array((k+1)*(L+1));Gr=new Uint8Array((k+1)*(L+1));
 SC=new Int32Array(k+1);SS=new Int32Array((k+1)*LS);
 IQ=new Uint8Array(H+W);
}

// Exact projection of one line. A[0..L) holds the cells: 0 unknown, 1 filled,
// 2 empty. Returns 0 if the line admits no completion. On success:
//   CF[c]=1 iff some completion fills c, CE[c]=1 iff some completion empties c
//   SC[j] = size of block j's start domain, SS[j*LS .. ] = that domain
function proj(b,L){
 const k=b.length,Q=L+1,S=(k+1)*Q;
 WORK+=S*4;
 PE[0]=0;
 for(let i=0;i<L;i++)PE[i+1]=PE[i]+(A[i]===2?1:0);
 Fr.fill(0,0,S);Gr.fill(0,0,S);
 Fr[0]=1;
 for(let i=0;i<=L;i++)for(let j=0;j<=k;j++){
  if(!Fr[j*Q+i])continue;
  if(i<L&&A[i]!==1)Fr[j*Q+i+1]=1;
  if(j<k){const e=i+b[j];
   if(e<=L&&PE[e]===PE[i]){
    if(e===L)Fr[(j+1)*Q+L]=1;
    else if(A[e]!==1)Fr[(j+1)*Q+e+1]=1}}}
 if(!Fr[k*Q+L])return 0;
 Gr[k*Q+L]=1;
 for(let i=L-1;i>=0;i--)for(let j=0;j<=k;j++){
  let v=0;
  if(A[i]!==1&&Gr[j*Q+i+1])v=1;
  else if(j<k){const e=i+b[j];
   if(e<=L&&PE[e]===PE[i]){
    if(e===L)v=Gr[(j+1)*Q+L];
    else if(A[e]!==1)v=Gr[(j+1)*Q+e+1]}}
  Gr[j*Q+i]=v}
 DF.fill(0,0,L+1);
 for(let j=0;j<k;j++){
  const len=b[j],base=j*LS;let n=0;
  for(let s=0;s+len<=L;s++){
   if(!Fr[j*Q+s])continue;
   const e=s+len;
   if(PE[e]!==PE[s])continue;
   const g=e===L?Gr[(j+1)*Q+L]:(A[e]!==1?Gr[(j+1)*Q+e+1]:0);
   if(!g)continue;
   SS[base+n++]=s;
   DF[s]++;DF[e]--}
  SC[j]=n;
  if(n===0)return 0}
 // CF from the block-cover difference array; CE by walking the gap states.
 let run=0;
 for(let c=0;c<L;c++){run+=DF[c];CF[c]=run>0?1:0}
 for(let c=0;c<L;c++){
  if(A[c]===1){CE[c]=0;continue}
  let e=0;
  for(let j=0;j<=k;j++)if(Fr[j*Q+c]&&Gr[j*Q+c+1]){e=1;break}
  CE[c]=e}
 for(let c=0;c<L;c++)if(A[c]===1)CF[c]=1;
 return 1}

// ---- grid state -----------------------------------------------------------
// g: Int8Array(N) with 0 unknown, 1 filled, 2 empty.

function readLine(g,l){
 if(l<H){const o=l*W;for(let i=0;i<W;i++)A[i]=g[o+i];return W}
 const x=l-H;for(let i=0;i<H;i++)A[i]=g[i*W+x];return H}

// Propagate projection to fixpoint over a dirty queue.
// Returns 0 contradiction, 1 fixpoint reached, 2 budget exhausted.
function prop(g,seed){
 const stack=[];
 IQ.fill(0);
 if(seed){for(let i=0;i<seed.length;i++){const l=seed[i];if(!IQ[l]){IQ[l]=1;stack.push(l)}}}
 else for(let l=0;l<H+W;l++){IQ[l]=1;stack.push(l)}
 while(stack.length){
  if(WORK>CAP){ABORT=1;return 2}
  const l=stack.pop();IQ[l]=0;
  const isR=l<H,L=readLine(g,l),b=isR?RC[l]:CC[l-H];
  if(!proj(b,L))return 0;
  for(let i=0;i<L;i++){
   if(A[i]!==0)continue;
   const f=CF[i],e=CE[i];
   if(f&&e)continue;
   if(!f&&!e)return 0;
   const v=f?1:2;
   if(isR)g[l*W+i]=v;else g[i*W+(l-H)]=v;
   const x=isR?H+i:l-H,y=isR?l:i;
   const c1=isR?x:y,c2=isR?y:x;
   if(!IQ[c1]){IQ[c1]=1;stack.push(c1)}
   if(!IQ[c2]){IQ[c2]=1;stack.push(c2)}}}
 return 1}

// ---- branching ------------------------------------------------------------
// Smallest surviving block-start domain across all lines; ties to the longest
// block, then lowest line index. Returns null when every line is determined.
function pickVar(g){
 let bl=-1,bj=-1,bn=1e9,blen=-1;
 for(let l=0;l<H+W;l++){
  const isR=l<H,L=readLine(g,l),b=isR?RC[l]:CC[l-H];
  if(b.length===0)continue;
  let unk=0;
  for(let i=0;i<L;i++)if(A[i]===0)unk++;
  if(unk===0)continue;
  if(!proj(b,L))return undefined;
  for(let j=0;j<b.length;j++){
   const n=SC[j];
   if(n<2)continue;
   if(n<bn||(n===bn&&b[j]>blen)){bn=n;bl=l;bj=j;blen=b[j]}}}
 if(bl<0)return null;
 const isR=bl<H,L=readLine(g,bl),b=isR?RC[bl]:CC[bl-H];
 if(!proj(b,L))return undefined;
 const dom=[];
 for(let i=0;i<SC[bj];i++)dom.push(SS[bj*LS+i]);
 return{line:bl,blk:bj,len:b[bj],L,dom}}

// Assert "block bj of line l starts at s": fill its cells, empty the cells
// that the surviving domain can no longer reach on either side.
function assign(g,v,s){
 const isR=v.line<H,off=isR?v.line*W:v.line-H,L=v.L;
 const set=(i,val)=>{
  const c=isR?off+i:i*W+off;
  if(g[c]!==0&&g[c]!==val)return 0;
  g[c]=val;return 1};
 for(let i=s;i<s+v.len;i++)if(!set(i,1))return 0;
 if(s>0&&!set(s-1,2))return 0;
 if(s+v.len<L&&!set(s+v.len,2))return 0;
 return 1}

function seedsFor(v){
 const isR=v.line<H,out=[v.line];
 for(let i=0;i<v.L;i++)out.push(isR?H+i:i);
 return out}

let LIMIT=0;

function search(g){
 if(WORK>CAP){ABORT=1;return null}
 const v=pickVar(g);
 if(v===undefined)return null;
 if(v===null)return g;
 for(let d=0;d<v.dom.length;d++){
  if(WORK>CAP){ABORT=1;return null}
  const c=g.slice();
  if(!assign(c,v,v.dom[d]))continue;
  const r=prop(c,seedsFor(v));
  if(r===2){ABORT=1;return null}
  if(r===0)continue;
  const out=search(c);
  if(out)return out;
  if(ABORT)return null}
 return null}

// ---- stall breaker --------------------------------------------------------
// One-ply lookahead on the same projection domains. For each block whose start
// domain has 2..PMAX values, test every value: a value whose propagation
// contradicts is removed, and cells on which all survivors agree are forced.
// Pure deduction - it only ever writes cells true in every completion.
function probe(g){
 let total=0;
 for(let pass=0;pass<PPASS;pass++){
  if(WORK>CAP){ABORT=1;return total}
  let gained=0;
  for(let l=0;l<H+W;l++){
   if(WORK>CAP){ABORT=1;return total}
   const isR=l<H,L=readLine(g,l),b=isR?RC[l]:CC[l-H];
   if(b.length===0)continue;
   let unk=0;
   for(let i=0;i<L;i++)if(A[i]===0)unk++;
   if(unk===0)continue;
   if(!proj(b,L))return -1;
   const doms=[];
   for(let j=0;j<b.length;j++){
    const n=SC[j];
    if(n<2||n>PMAX)continue;
    const d=[];
    for(let i=0;i<n;i++)d.push(SS[j*LS+i]);
    doms.push([j,b[j],d])}
   for(let q=0;q<doms.length;q++){
    if(WORK>CAP){ABORT=1;return total}
    const[j,len,d]=doms[q];
    const v={line:l,blk:j,len,L,dom:d};
    let agree=null,alive=0;
    for(let t=0;t<d.length;t++){
     const c=g.slice();
     if(!assign(c,v,d[t]))continue;
     const r=prop(c,seedsFor(v));
     if(r===2){ABORT=1;return total}
     if(r===0)continue;
     alive++;
     if(!agree)agree=c;
     else for(let i=0;i<N;i++)if(agree[i]!==c[i])agree[i]=0}
    if(alive===0)return -1;
    if(!agree)continue;
    let got=0;
    for(let i=0;i<N;i++)if(g[i]===0&&agree[i]!==0){g[i]=agree[i];got++}
    if(got){
     gained+=got;total+=got;
     if(prop(g,null)!==1)return ABORT?total:-1}}}
  if(!gained)break}
 return total}

// ---- per-puzzle driver ----------------------------------------------------
function solve(p,budget){
 W=p.W;H=p.H;N=W*H;RC=p.rows;CC=p.cols;
 alloc();
 WORK=0;CAP=budget;ABORT=0;
 const g=new Int8Array(N);
 const r=prop(g,null);
 if(r===0)return null;
 if(r===2)return null;
 let done=1;
 for(let i=0;i<N;i++)if(g[i]===0){done=0;break}
 if(done)return g;
 // Stall path: if plain projection left a lot open, spend a slice of the
 // budget on lookahead before search. Cheap puzzles never reach it.
 let unk=0;
 for(let i=0;i<N;i++)if(g[i]===0)unk++;
 if(unk>N*0.25&&W>=40){
  const save=CAP;
  CAP=Math.min(budget,WORK+Math.floor(budget*PSHARE));
  const pr=probe(g);
  CAP=save;
  if(pr===-1)return null;
  ABORT=0;
  let d2=1;
  for(let i=0;i<N;i++)if(g[i]===0){d2=0;break}
  if(d2)return g}
 ABORT=0;
 const out=search(g);
 return out}

// ---- verification: the court's own definition -----------------------------
function runs(get,L){
 const o=[];let r=0;
 for(let i=0;i<L;i++){if(get(i)===1)r++;else if(r>0){o.push(r);r=0}}
 if(r>0)o.push(r);
 return o}
function eq(a,b){
 if(a.length!==b.length)return 0;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return 0;
 return 1}
function verify(p,g){
 const w=p.W,h=p.H;
 for(let y=0;y<h;y++)if(!eq(runs(x=>g[y*w+x],w),p.rows[y]))return 0;
 for(let x=0;x<w;x++)if(!eq(runs(y=>g[y*w+x],h),p.cols[x]))return 0;
 return 1}

function parse(text){
 const ls=text.split('\n').map(s=>s.trim()).filter(s=>s.length>0);
 const hd=ls[0].split(/\s+/).map(Number),w=hd[0],h=hd[1];
 const cl=s=>{const a=s.split(/\s+/).map(Number);return(a.length===1&&a[0]===0)?[]:a};
 const rows=[],cols=[];
 for(let i=0;i<h;i++)rows.push(cl(ls[1+i]));
 for(let i=0;i<w;i++)cols.push(cl(ls[1+h+i]));
 return{W:w,H:h,rows,cols}}

function render(p,g){
 const out=[];
 for(let y=0;y<p.H;y++){
  let s='';
  for(let x=0;x<p.W;x++)s+=g[y*p.W+x]===1?'#':'.';
  out.push(s)}
 return out.join('\n')+'\n'}

function blank(p){
 const out=[];
 for(let y=0;y<p.H;y++)out.push('.'.repeat(p.W));
 return out.join('\n')+'\n'}

// ---- main -----------------------------------------------------------------
// Work budget is shared across the set by cost share, so one hard puzzle
// cannot starve the rest. Cost model: W*H*(avg clue length), a static
// property of the input - deterministic, never clock-derived.
function main(){
 let ids=[];
 try{ids=RD(IN,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort()}catch{return}
 const jobs=[];
 for(const id of ids){
  let txt=null;
  try{txt=RF(JP(IN,id,'puzzle.txt'),'utf8')}catch{continue}
  let p=null;
  try{p=parse(txt)}catch{continue}
  if(!p||!p.W||!p.H)continue;
  let k=0;
  for(const c of p.rows)k+=c.length;
  for(const c of p.cols)k+=c.length;
  jobs.push({id,p,cost:p.W*p.H*(k+1)})}
 let tot=0;
 for(const j of jobs)tot+=j.cost;
 for(const j of jobs){
  const share=tot>0?SETCAP*(j.cost/tot):SETCAP;
  const budget=Math.max(FLOOR,Math.min(PCAP,share));
  let g=null;
  try{g=solve(j.p,budget)}catch{g=null}
  let body;
  if(g&&verify(j.p,g))body=render(j.p,g);
  else body=blank(j.p);
  try{MD(JP(OUT,j.id),{recursive:true})}catch{}
  try{WF(JP(OUT,j.id,'solution.txt'),body)}catch{}}}

main();
