// Nonogram solver - TWO mechanisms, deliberately. See NOTES.md run 4.
//
// M1: exact line projection. A boolean DP over block placements computes,
// for one line, the cells filled in every completion, the cells empty in
// every completion, and each block's exact surviving start domain.
// M2: global two-value probing. For a frontier cell, assert filled and
// assert empty, propagate both; a refuted value fixes the cell, and any
// cell on which both survivors agree is forced in every completion.
// M2 derives facts from the whole grid, not from one line - information
// M1 cannot produce at any speed. This breaks the brief's one-mechanism
// rule on purpose, at the owner's instruction.
//
// Branching: global smallest block-start domain, longest block as tie-break,
// values ascending. Domain sizes are cached per line during propagation, so
// selection costs one projection per node, not H+W.
// Budgets counted in DP state visits. No clock, no randomness anywhere.
import{readdirSync as RD,readFileSync as RF,writeFileSync as WF,mkdirSync as MD}from'node:fs';
import{join as JP}from'node:path';

const IN=process.env.MAKEFUN_INPUT_DIR??process.argv[2]??'/input';
const OUT=process.env.MAKEFUN_OUTPUT_DIR??process.argv[3]??'/output';

// Calibration from runs 2 and 3 at home: ~2.3e8 work units per second.
// SETCAP 8.0e9 targets ~30-35 s on the worst set, inside the 60 s contract.
// Wall is bounded by work, so probing cannot blow the wall - it can only
// spend budget that search would otherwise have spent.
const SETCAP=8.0e9,PCAP=1.4e9,FLOOR=4.0e7;
// Probe slice by search depth: index d, fraction of the puzzle budget this
// probe call may consume. Length sets the max depth that probes at all.
const PF=[0.30,0.05],PPASS=6,PCELL=64,MAXD=1<<30;

let W=0,H=0,N=0,LS=0,RC=[],CC=[];
let WORK=0,CAP=0,ABORT=0;
let A,PE,DF,CE,CF,Fr,Gr,SC,SS,IQ,LB,LJ;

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
 LB=new Int32Array(H+W);LJ=new Int32Array(H+W);
 LB.fill(MAXD);
}

// ---- M1: exact line projection -------------------------------------------
// A[0..L) holds the cells: 0 unknown, 1 filled, 2 empty. Returns 0 if the
// line admits no completion. On success:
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
 DF.fill(0,0,L+1);CE.fill(0,0,L);
 for(let j=0;j<k;j++){
  const len=b[j],base=j*LS;let n=0;
  for(let s=0;s+len<=L;s++){
   if(!Fr[j*Q+s])continue;
   const e=s+len;
   if(PE[e]!==PE[s])continue;
   const g=e===L?Gr[(j+1)*Q+L]:(A[e]!==1?Gr[(j+1)*Q+e+1]:0);
   if(!g)continue;
   SS[base+n++]=s;
   DF[s]++;DF[e]--;
   if(e<L)CE[e]=1}
  SC[j]=n;
  if(n===0)return 0}
 // CF from the block-cover difference array. CE = separator cells (above)
 // plus cells skipped as free gaps: state (j,c) -> (j,c+1).
 let run=0;
 for(let c=0;c<L;c++){run+=DF[c];CF[c]=run>0?1:0}
 for(let c=0;c<L;c++){
  if(A[c]===1){CE[c]=0;CF[c]=1;continue}
  if(CE[c])continue;
  for(let j=0;j<=k;j++)if(Fr[j*Q+c]&&Gr[j*Q+c+1]){CE[c]=1;break}}
 return 1}

// ---- grid state -----------------------------------------------------------
// g: Int8Array(N) with 0 unknown, 1 filled, 2 empty.

function readLine(g,l){
 if(l<H){const o=l*W;for(let i=0;i<W;i++)A[i]=g[o+i];return W}
 const x=l-H;for(let i=0;i<H;i++)A[i]=g[i*W+x];return H}

// Cache this line's best branching candidate from the projection just run.
// Forced cells written after a projection do not change the set of
// completions, so the cached domain size stays exact until a crossing line
// writes into this one - and that always queues this line.
function note(l,b){
 let bj=-1,m=MAXD,ml=-1;
 for(let j=0;j<b.length;j++){
  const n=SC[j];
  if(n<2)continue;
  if(n<m||(n===m&&b[j]>ml)){m=n;bj=j;ml=b[j]}}
 if(bj<0){LB[l]=MAXD;LJ[l]=0}else{LB[l]=m;LJ[l]=bj}}

// Propagate M1 to fixpoint over a dirty queue.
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
  note(l,b);
  for(let i=0;i<L;i++){
   if(A[i]!==0)continue;
   const f=CF[i],e=CE[i];
   if(f&&e)continue;
   if(!f&&!e)return 0;
   const v=f?1:2;
   if(isR)g[l*W+i]=v;else g[i*W+(l-H)]=v;
   const c1=isR?H+i:i;
   if(!IQ[c1]){IQ[c1]=1;stack.push(c1)}}}
 return 1}

// ---- branching ------------------------------------------------------------
// Globally smallest surviving block-start domain, longest block as tie-break.
// Run 3 replaced this with a fewest-unknowns line heuristic for speed and
// lost three mid-tier puzzles; the cache above buys the speed back without
// weakening the choice. Returns null when every line is determined,
// undefined on contradiction or budget abort.
function pickVar(g){
 for(;;){
  if(WORK>CAP){ABORT=1;return undefined}
  let bl=-1,bn=MAXD,blen=-1;
  for(let l=0;l<H+W;l++){
   const n=LB[l];
   if(n>=MAXD)continue;
   const b=l<H?RC[l]:CC[l-H],ln=b[LJ[l]];
   if(n<bn||(n===bn&&ln>blen)){bn=n;blen=ln;bl=l}}
  if(bl<0)return null;
  const isR=bl<H,L=readLine(g,bl),b=isR?RC[bl]:CC[bl-H];
  if(!proj(b,L))return undefined;
  note(bl,b);
  const bj=LB[bl]>=MAXD?-1:LJ[bl];
  if(bj<0)continue;
  const dom=[];
  for(let i=0;i<SC[bj];i++)dom.push(SS[bj*LS+i]);
  return{line:bl,blk:bj,len:b[bj],L,dom}}}

// Assert "block bj of line l starts at s": fill its cells, cap both ends.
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

function seedsFor(v,s){
 const isR=v.line<H,out=[v.line];
 const lo=Math.max(0,s-1),hi=Math.min(v.L,s+v.len+1);
 for(let i=lo;i<hi;i++)out.push(isR?H+i:i);
 return out}

// ---- M2: global two-value probing ----------------------------------------
// For each unknown cell on the frontier (an unknown cell orthogonally
// adjacent to a decided one), assert filled and assert empty, propagating
// each. Three sound outcomes:
//   both refuted  -> the grid is unsatisfiable
//   one refuted   -> the other value is forced
//   both survive  -> every cell where the two survivors agree is forced,
//                    because the real solution is in one branch or the other
// Nothing here guesses: it only writes cells true in every completion.
// Returns -1 on contradiction, else the number of cells forced.
function pbody(g){
 let total=0;
 const sb=new Int32Array(H+W),sj=new Int32Array(H+W);
 const pa=new Int8Array(N),pb=new Int8Array(N);
 for(let pass=0;pass<PPASS;pass++){
  if(WORK>CAP)return total;
  let gained=0,tried=0;
  for(let i=0;i<N&&tried<PCELL;i++){
   if(g[i]!==0)continue;
   const y=(i/W)|0,x=i-y*W;
   let fr=0;
   if(x>0&&g[i-1]!==0)fr=1;
   else if(x+1<W&&g[i+1]!==0)fr=1;
   else if(y>0&&g[i-W]!==0)fr=1;
   else if(y+1<H&&g[i+W]!==0)fr=1;
   if(!fr)continue;
   if(WORK>CAP)return total;
   tried++;
   sb.set(LB);sj.set(LJ);
   const sd=[y,H+x];
   pa.set(g);pa[i]=1;const ra=prop(pa,sd);
   if(ra===2){LB.set(sb);LJ.set(sj);return total}
   pb.set(g);pb[i]=2;const rb=prop(pb,sd);
   if(rb===2){LB.set(sb);LJ.set(sj);return total}
   LB.set(sb);LJ.set(sj);
   if(ra===0&&rb===0)return -1;
   let seeds=null;
   if(ra===0||rb===0){
    g[i]=ra===0?2:1;gained++;total++;seeds=sd}
   else{
    const sl=[];
    for(let c=0;c<N;c++)if(g[c]===0&&pa[c]!==0&&pa[c]===pb[c]){g[c]=pa[c];gained++;total++;const yy=(c/W)|0;sl.push(yy,H+(c-yy*W))}
    if(sl.length)seeds=sl}
   if(seeds){
    const r=prop(g,seeds);
    if(r===2)return total;
    if(r===0)return -1}}
  if(!gained)break}
 return total}

// Run M2 against a slice of the puzzle budget, then restore the real cap.
// A probe that runs out of its slice is a soft stop, not a puzzle abort.
function probe(g,frac){
 const real=CAP;
 CAP=Math.min(real,WORK+Math.floor(real*frac));
 let r=0;
 try{r=pbody(g)}finally{CAP=real;ABORT=WORK>real?1:0}
 return r}

// ---- search ---------------------------------------------------------------
function search(g,d){
 if(WORK>CAP){ABORT=1;return null}
 if(d<PF.length){
  const pr=probe(g,PF[d]);
  if(ABORT)return null;
  if(pr<0)return null}
 const v=pickVar(g);
 if(v===undefined)return null;
 if(v===null)return g;
 const sb=LB.slice(),sj=LJ.slice();
 for(let k=0;k<v.dom.length;k++){
  if(WORK>CAP){ABORT=1;return null}
  LB.set(sb);LJ.set(sj);
  const c=g.slice();
  if(!assign(c,v,v.dom[k]))continue;
  const r=prop(c,seedsFor(v,v.dom[k]));
  if(r===2){ABORT=1;return null}
  if(r===0)continue;
  const out=search(c,d+1);
  if(out)return out;
  if(ABORT)return null}
 return null}

// ---- per-puzzle driver ----------------------------------------------------
function solve(p,budget){
 W=p.W;H=p.H;N=W*H;RC=p.rows;CC=p.cols;
 alloc();
 WORK=0;CAP=budget;ABORT=0;
 const g=new Int8Array(N);
 if(prop(g,null)!==1)return null;
 let unk=0;
 for(let i=0;i<N;i++)if(g[i]===0)unk++;
 if(unk===0)return g;
 ABORT=0;
 return search(g,0)}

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
// Budget shared across the set by static cost share, so one hard puzzle
// cannot starve the rest. Cost model W*H*(clue entries + 1) is read from the
// input text - deterministic, never clock-derived.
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
