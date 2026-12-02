import{readFileSync as R,writeFileSync as Wf,mkdirSync as M,readdirSync as Rd}from'node:fs';
import{join as J}from'node:path';
const I=process.env.MAKEFUN_INPUT_DIR??'/input',O=process.env.MAKEFUN_OUTPUT_DIR??'/output';
let WK=0,SP=0,ND=0,AB=false,NC=Infinity;
const _f=new Float64Array(2911),_b=new Float64Array(2911),_df=new Float64Array(72),_pf=new Int32Array(72);
function sL(b,s,n){
const k=b.length,Q=k+1;_pf[0]=0;
for(let i=0;i<n;i++)_pf[i+1]=_pf[i]+(s[i]===0?1:0);
const ok=(a,z)=>_pf[z]-_pf[a]===0;
for(let i=0;i<(n+1)*Q;i++){_f[i]=0;_b[i]=0}
_f[0]=1;
for(let p=1;p<=n;p++){
const cE=s[p-1]!==1;
for(let j=0;j<=k;j++){
let v=cE?_f[(p-1)*Q+j]:0;
if(j>0){const st=p-b[j-1];
if(st>=0&&ok(st,p)){if(st===0)v+=_f[j-1];else if(s[st-1]!==1)v+=_f[(st-1)*Q+j-1]}}
_f[p*Q+j]=v}}
const T=_f[n*Q+k];
if(T===0)return{contra:true};
_b[n*Q+k]=1;
for(let q=n-1;q>=0;q--){
const cE=s[q]!==1;
for(let j=k;j>=0;j--){
let v=cE?_b[(q+1)*Q+j]:0;
if(j<k){const e=q+b[j];
if(e<=n&&ok(q,e)){if(e===n)v+=_b[n*Q+j+1];else if(s[e]!==1)v+=_b[(e+1)*Q+j+1]}}
_b[q*Q+j]=v}}
for(let i=0;i<=n;i++)_df[i]=0;
for(let j=0;j<k;j++){const len=b[j];
for(let st=0;st+len<=n;st++){const e=st+len;
if(!ok(st,e))continue;
const vf=st===0?_f[j]:(s[st-1]!==1?_f[(st-1)*Q+j]:0);
if(vf===0)continue;
const vb=e===n?_b[n*Q+j+1]:(s[e]!==1?_b[(e+1)*Q+j+1]:0);
if(vb===0)continue;
const w=vf*vb;_df[st]+=w;_df[e]-=w}}
const marg=new Float64Array(n),ded=[];
let run=0;
for(let c=0;c<n;c++){run+=_df[c];marg[c]=run/T;
if(s[c]===-1){
if(run===0)ded.push([c,0]);
else{let ce=0;
for(let j=0;j<=k;j++)ce+=_f[c*Q+j]*_b[(c+1)*Q+j];
if(ce===0)ded.push([c,1])}}}
WK+=3*n*(k+1);SP+=3*n*(k+1);
return{contra:false,ded,total:T,marg}}
const _ln=new Int8Array(70);
function prop(ctx,st,seed){
const{W,H,RC,CC}=ctx,g=st.g,cache=st.cache;
const inQ=new Uint8Array(H+W),stack=[];
const push=l=>{if(!inQ[l]){inQ[l]=1;stack.push(l)}};
if(seed)for(const l of seed)push(l);else for(let l=0;l<H+W;l++)push(l);
while(stack.length){
const l=stack.pop();inQ[l]=0;
const isR=l<H,clue=isR?RC[l]:CC[l-H],n=isR?W:H;
for(let i=0;i<n;i++)_ln[i]=isR?g[l*W+i]:g[i*W+(l-H)];
const r=sL(clue,_ln,n);
if(r.contra)return false;
cache[l]=r;
for(const[idx,val]of r.ded){
const cell=isR?l*W+idx:idx*W+(l-H);
if(g[cell]===-1){g[cell]=val;push(isR?H+idx:idx)}
else if(g[cell]!==val)return false}}
return true}
const cl=st=>({g:st.g.slice(),cache:st.cache.slice()});
const _wf=new Float64Array(2911),_wb=new Float64Array(2911),_LF=new Float64Array(72),_LB=new Float64Array(72),_PF=new Float64Array(72),_raw=new Float64Array(41);
function wL(b,s,n,wF,wE,post){
const k=b.length,Q=k+1;_pf[0]=0;
for(let i=0;i<n;i++)_pf[i+1]=_pf[i]+(s[i]===0?1:0);
const ok=(a,z)=>_pf[z]-_pf[a]===0;
_PF[0]=1;
for(let i=0;i<n;i++)_PF[i+1]=_PF[i]*wF[i];
for(let i=0;i<(n+1)*Q;i++){_wf[i]=0;_wb[i]=0}
_wf[0]=1;_LF[0]=0;
for(let p=1;p<=n;p++){
let sum=0;
for(let j=0;j<=k;j++){
let v=s[p-1]!==1?wE[p-1]*_wf[(p-1)*Q+j]:0;
if(j>0){const st=p-b[j-1];
if(st>=0&&ok(st,p)){const fw=_PF[p]/_PF[st];
if(st===0)v+=fw*_wf[j-1]*Math.exp(-_LF[p-1]);
else if(s[st-1]!==1)v+=fw*wE[st-1]*_wf[(st-1)*Q+j-1]*Math.exp(_LF[st-1]-_LF[p-1])}}
_raw[j]=v;sum+=v}
if(sum===0){for(let j=0;j<=k;j++)_wf[p*Q+j]=0;_LF[p]=_LF[p-1];continue}
const inv=1/sum;
for(let j=0;j<=k;j++)_wf[p*Q+j]=_raw[j]*inv;
_LF[p]=_LF[p-1]+Math.log(sum)}
_wb[n*Q+k]=1;_LB[n]=0;
for(let q=n-1;q>=0;q--){
let sum=0;
for(let j=0;j<=k;j++){
let v=s[q]!==1?wE[q]*_wb[(q+1)*Q+j]:0;
if(j<k){const e=q+b[j];
if(e<=n&&ok(q,e)){const fw=_PF[e]/_PF[q];
if(e===n)v+=fw*_wb[n*Q+j+1]*Math.exp(-_LB[q+1]);
else if(s[e]!==1)v+=fw*wE[e]*_wb[(e+1)*Q+j+1]*Math.exp(_LB[e+1]-_LB[q+1])}}
_raw[j]=v;sum+=v}
if(sum===0){for(let j=0;j<=k;j++)_wb[q*Q+j]=0;_LB[q]=_LB[q+1];continue}
const inv=1/sum;
for(let j=0;j<=k;j++)_wb[q*Q+j]=_raw[j]*inv;
_LB[q]=_LB[q+1]+Math.log(sum)}
for(let c=0;c<n;c++){
if(s[c]!==-1){post[c]=s[c];continue}
let ew=0;
if(s[c]!==1){let dot=0;
for(let j=0;j<=k;j++)dot+=_wf[c*Q+j]*_wb[(c+1)*Q+j];
ew=wE[c]*Math.exp(_LF[c]+_LB[c+1])*dot}
let fw=0;
for(let j=0;j<k;j++){const len=b[j];
for(let st=Math.max(0,c-len+1);st<=c&&st+len<=n;st++){const e=st+len;
if(!ok(st,e))continue;
const vf=st===0?_wf[j]:(s[st-1]!==1?wE[st-1]*_wf[(st-1)*Q+j]:0);
if(vf===0)continue;
const vb=e===n?_wb[n*Q+j+1]:(s[e]!==1?wE[e]*_wb[(e+1)*Q+j+1]:0);
if(vb===0)continue;
fw+=vf*vb*(_PF[e]/_PF[st])*Math.exp(_LF[st===0?0:st-1]+_LB[e===n?n:e+1])}}
post[c]=fw+ew>0?fw/(fw+ew):0.5}
WK+=6*n*(k+1);SP+=6*n*(k+1);
return true}
const cp=x=>Math.min(0.999,Math.max(0.001,x)),od=p=>p/(1-p),fo=o=>o/(1+o);
const _wF=new Float64Array(70),_wE=new Float64Array(70),_po=new Float64Array(70),_ce=new Int8Array(70);
const BPS=[];
function bp(ctx,st,rounds,conv,snaps){
const{W,H,RC,CC}=ctx,g=st.g;
const mR=new Float64Array(W*H).fill(0.5),mC=new Float64Array(W*H).fill(0.5),bel=new Float64Array(W*H).fill(0.5);
const pb=conv?new Float64Array(W*H).fill(0.5):null;
for(let round=0;round<rounds;round++){
for(let r=0;r<H;r++){
for(let c=0;c<W;c++){const cell=r*W+c;_ce[c]=g[cell];const p=g[cell]===-1?cp(mC[cell]):0.5;_wF[c]=p;_wE[c]=1-p}
if(!wL(RC[r],_ce,W,_wF,_wE,_po))return bel;
for(let c=0;c<W;c++){const cell=r*W+c;
if(g[cell]!==-1)continue;
const msg=cp(fo(od(cp(_po[c]))/od(cp(mC[cell]))));
mR[cell]=fo(Math.exp(0.5*Math.log(od(msg))+0.5*Math.log(od(mR[cell]))))}}
for(let c=0;c<W;c++){
for(let r=0;r<H;r++){const cell=r*W+c;_ce[r]=g[cell];const p=g[cell]===-1?cp(mR[cell]):0.5;_wF[r]=p;_wE[r]=1-p}
if(!wL(CC[c],_ce,H,_wF,_wE,_po))return bel;
for(let r=0;r<H;r++){const cell=r*W+c;
if(g[cell]!==-1)continue;
const msg=cp(fo(od(cp(_po[r]))/od(cp(mR[cell]))));
mC[cell]=fo(Math.exp(0.5*Math.log(od(msg))+0.5*Math.log(od(mC[cell]))))}}
if(snaps&&(round+1===snaps[0]||round+1===snaps[1])){
const sb=new Float64Array(W*H);
for(let i=0;i<W*H;i++)sb[i]=g[i]!==-1?g[i]:fo(od(mR[i])*od(mC[i]));
BPS.push(sb)}
if(pb){
let mx=0;
for(let i=0;i<W*H;i++){const b=g[i]!==-1?g[i]:fo(od(mR[i])*od(mC[i]));const d=Math.abs(b-pb[i]);if(d>mx)mx=d;pb[i]=b}
if(round>=19&&mx<0.002)break}}
for(let i=0;i<W*H;i++)bel[i]=g[i]!==-1?g[i]:fo(od(mR[i])*od(mC[i]));
return bel}
function decB(ctx,st0,bel,budget,depth,batch0){
const{W,H}=ctx;
let st=cl(st0),batch=batch0;
while(true){
if(WK>budget){AB=true;return st}
let unk=0;const cand=[];
for(let i=0;i<W*H;i++){
if(st.g[i]!==-1)continue;
unk++;cand.push([Math.abs(bel[i]-0.5),i,bel[i]>=0.5?1:0])}
if(unk<=depth||cand.length===0)return st;
cand.sort((x,y)=>y[0]-x[0]);
const take=Math.min(batch,cand.length),snap=cl(st),seeds=new Set();
for(let i=0;i<take;i++){const[,cell,v]=cand[i];st.g[cell]=v;seeds.add(Math.floor(cell/W));seeds.add(H+(cell%W))}
if(!prop(ctx,st,[...seeds])){
st=snap;batch=Math.floor(batch/2);
if(batch<1){
if(take!==1)return null;
const[,cell,v]=cand[0];
st.g[cell]=1-v;
if(!prop(ctx,st,[Math.floor(cell/W),H+(cell%W)]))return null;
batch=batch0}}}}
function decR(ctx,st0,bel0,budget,depth,batch0,stage,refRounds){
let st=cl(st0),b2=bel0;
while(true){
if(WK>budget){AB=true;return st}
const u0=cu(st.g);
if(u0<=depth)return st;
const target=Math.max(depth,u0-stage);
const st2=decB(ctx,st,b2,budget,target,batch0);
if(!st2)return null;
st=st2;
const u1=cu(st.g);
if(u1<=depth)return st;
if(u1>=u0)return st;
b2=bp(ctx,st,refRounds);ctx.bel=b2}}
function pick(ctx,st){
const{W,H}=ctx,g=st.g;
let bc=-1,bo=null,bd=-1;
for(let i=0;i<W*H;i++){
if(g[i]!==-1)continue;
const d=Math.abs(ctx.bel[i]-0.5);
if(d>bd){bd=d;bc=i;bo=ctx.bel[i]>=0.5?[1,0]:[0,1]}}
return bc<0?null:{cell:bc,order:bo}}
function dfs(ctx,st,budget){
let unk=0;
for(let i=0;i<st.g.length;i++)if(st.g[i]===-1)unk++;
if(unk===0)return st;
const br=pick(ctx,st);
if(!br)return null;
ND++;
if(ND>NC){AB=true;return null}
const{W,H}=ctx,r=Math.floor(br.cell/W),c=br.cell%W;
for(const v of br.order){
if(WK>budget){AB=true;return null}
const ch=cl(st);ch.g[br.cell]=v;
if(prop(ctx,ch,[r,H+c])){
const res=dfs(ctx,ch,budget);
if(res)return res;
if(AB)return null}}
return null}
function tF(ctx,st,cells){
const{W,H}=ctx,st2=cl(st),seeds=new Set();
for(const[cell,v]of cells){st2.g[cell]=v;seeds.add(Math.floor(cell/W));seeds.add(H+(cell%W))}
return prop(ctx,st2,[...seeds])?st2:null}
let LREF=Infinity;
function bs(ctx,st,cells,B,budget){
if(WK>budget){AB=true;return null}
let unk=0;
for(let i=0;i<st.g.length;i++)if(st.g[i]===-1)unk++;
if(unk===0)return st;
if(unk<LREF-600&&unk>150){
LREF=unk;
const bel2=bp(ctx,st,12);ctx.bel=bel2;
if(WK>budget){AB=true;return null}
const nc=[];
for(let i=0;i<st.g.length;i++){
if(st.g[i]!==-1)continue;
nc.push([i,bel2[i]>=0.5?1:0,Math.abs(bel2[i]-0.5)])}
nc.sort((x,y)=>y[2]-x[2]);
return bs(ctx,st,nc,B,budget)}
const live=[];
for(const c of cells)if(st.g[c[0]]===-1)live.push(c);
if(live.length===0)return dfs(ctx,st,budget);
const take=Math.min(B,live.length),batchCells=live.slice(0,take),rest=live.slice(take);
const st2=tF(ctx,st,batchCells.map(([cell,v])=>[cell,v]));
if(st2){const r=bs(ctx,st2,rest,B,budget);if(r||AB)return r}
if(AB)return null;
if(take===1){
const[cell,v]=batchCells[0];
const st3=tF(ctx,st,[[cell,1-v]]);
if(!st3)return null;
return bs(ctx,st3,rest,B,budget)}
return bs(ctx,st,live,Math.floor(take/2),budget)}
function parse(text){
const lines=text.split('\n').map(x=>x.trim()).filter(x=>x.length>0);
const[W,H]=lines[0].split(/\s+/).map(Number);
const clue=ln=>{const a=ln.split(/\s+/).map(Number);return(a.length===1&&a[0]===0)?[]:a};
const RC=[],CC=[];
for(let r=0;r<H;r++)RC.push(clue(lines[1+r]));
for(let c=0;c<W;c++)CC.push(clue(lines[1+H+c]));
return{W,H,RC,CC}}
const cu=g=>{let u=0;for(let i=0;i<g.length;i++)if(g[i]===-1)u++;return u};
function solveP(p){
const ctx={W:p.W,H:p.H,RC:p.RC,CC:p.CC,bel:null};
const root={g:new Int8Array(p.W*p.H).fill(-1),cache:new Array(p.H+p.W).fill(null)};
if(!prop(ctx,root))return{grid:root.g,solved:false};
let best=root,bestUnk=cu(root.g);
if(bestUnk===0)return{grid:root.g,solved:true};
const bel0=new Float64Array(p.W*p.H);
for(let r=0;r<p.H;r++)for(let c=0;c<p.W;c++){
const cell=r*p.W+c;
if(root.g[cell]!==-1){bel0[cell]=root.g[cell];continue}
const a=root.cache[r].marg[c],b=root.cache[p.H+c].marg[r];
bel0[cell]=(a*b)/(a*b+(1-a)*(1-b)+1e-12)}
ctx.bel=bel0;
{
WK=0;ND=0;AB=false;NC=Infinity;
const r=dfs(ctx,cl(root),3000000);
if(r)return{grid:r.g,solved:true}}
const tryDec=(bel,batch,depth,nodecap,workcap)=>{
WK=0;ND=0;AB=false;
const dst=decB(ctx,root,bel,workcap/2,depth,batch);
if(!dst)return null;
const u=cu(dst.g);
if(u<bestUnk){bestUnk=u;best=dst}
if(u===0)return dst;
WK=0;ND=0;AB=false;NC=nodecap;
const r=dfs(ctx,dst,workcap);
NC=Infinity;
return r};
const tryRef=(bel,workcap)=>{
WK=0;ND=0;AB=false;
const dst=decR(ctx,root,bel,workcap/2,250,128,800,12);
if(!dst)return null;
const u=cu(dst.g);
if(u<bestUnk){bestUnk=u;best=dst}
if(u===0)return dst;
WK=0;ND=0;AB=false;NC=200000;
const r=dfs(ctx,dst,workcap);
NC=Infinity;
return r};
let sol=null;
if(SP<=3200000000){
const bel=bp(ctx,cl(root),40);ctx.bel=bel;
sol=tryDec(bel,128,250,60000,60000000);
if(!sol&&SP<=3200000000)sol=tryRef(bel,120000000)}
if(!sol&&SP<=3200000000){
BPS.length=0;
const bel=bp(ctx,cl(root),300,1,[100,200]);ctx.bel=bel;
if(BPS.length>1){ctx.bel=BPS[1];sol=tryDec(BPS[1],128,250,60000,150000000)}
if(!sol&&SP<=3200000000){ctx.bel=bel;sol=tryDec(bel,128,250,60000,150000000)}
if(!sol&&BPS.length>0&&SP<=3200000000){ctx.bel=BPS[0];sol=tryDec(BPS[0],128,250,60000,150000000)}
ctx.bel=bel;
if(!sol&&SP<=3200000000){
const cells=[];
for(let i=0;i<p.W*p.H;i++){
if(root.g[i]!==-1)continue;
cells.push([i,bel[i]>=0.5?1:0,Math.abs(bel[i]-0.5)])}
cells.sort((x,y)=>y[2]-x[2]);
WK=0;ND=0;AB=false;NC=Infinity;LREF=cu(root.g);
const r=bs(ctx,cl(root),cells,128,120000000);
if(r)sol=r}
if(!sol&&SP<=3200000000)sol=SP<=2400000000?tryDec(bel,128,900,400000,200000000):null}
if(sol){best=sol;bestUnk=0}
const out=best.g.slice();
if(bestUnk>0){
const cache=best.cache;
for(let r=0;r<p.H;r++)for(let c=0;c<p.W;c++){
const cell=r*p.W+c;
if(out[cell]===-1){
const rm=cache[r]&&cache[r].marg?cache[r].marg[c]:0;
const cm=cache[p.H+c]&&cache[p.H+c].marg?cache[p.H+c].marg[r]:0;
out[cell]=(rm+cm)>=1?1:0}}}
return{grid:out,solved:bestUnk===0}}
const ids=Rd(I).sort();
const jobs=ids.map(id=>({id,p:parse(R(J(I,id,'puzzle.txt'),'utf8'))}));
jobs.sort((x,y)=>x.p.W*x.p.H-y.p.W*y.p.H);
for(const{id,p}of jobs){
const{grid}=solveP(p);
const rows=[];
for(let r=0;r<p.H;r++){
let s='';
for(let c=0;c<p.W;c++)s+=grid[r*p.W+c]===1?'#':'.';
rows.push(s)}
M(J(O,id),{recursive:true});
Wf(J(O,id,'solution.txt'),rows.join('\n')+'\n')}
