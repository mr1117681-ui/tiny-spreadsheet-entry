import fs from"fs";
const D="#DIV/0!",V="#VALUE!",R="#REF!",N="#NAME?",A="#N/A",U="#NUM!",C="#CIRC!";
const e=c=>({e:c});
const fn=r=>{if(!isFinite(r))throw e(U);return r};
const n=v=>{
 if(v==null)return 0;
 if(typeof v=="number")return v;
 if(typeof v=="boolean")return v?1:0;
 let s=v.trim();
 if(!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?%?$/.test(s))throw e(V);
 return+s.replace(/%$/,"")/(s.endsWith("%")?100:1);
};
const t=v=>{if(v&&v.e)throw v;return v==null?"":typeof v=="string"?v:typeof v=="boolean"?v?"TRUE":"FALSE":""+(+v.toPrecision(15))};
const b=v=>v==null?false:typeof v=="boolean"?v:typeof v=="number"?v!=0:/^true$/i.test(v)?true:/^false$/i.test(v)?false:(()=>{throw e(V)})();
const rk=v=>(typeof v=="string")+2*(typeof v=="boolean");
const cmp=(a,b)=>{
 a=a??(typeof b=="number"?0:typeof b=="string"?"":false);
 b=b??(typeof a=="number"?0:typeof a=="string"?"":false);
 let x=rk(a),y=rk(b);
 if(x!=y)return x<y?-1:1;
 if(typeof a=="string"){a=a.toLowerCase();b=b.toLowerCase();}
 return a<b?-1:a>b?1:0;
};
const ar=(o,a,b)=>{
 a=n(a);b=n(b);
 if(o=="/"){if(!b)throw e(D);return fn(a/b);}
 if(o=="^"){
  if(!a){if(!b)throw e(U);if(b<0)throw e(D);return 0;}
  let r=a**b;
  if(isNaN(r))throw e(U);
  return fn(r);
 }
 return fn(o=="+"?a+b:o=="-"?a-b:a*b);
};
const ie=x=>Math.trunc(n(E(x)));
const RW=/^\$?[A-Za-z]+\$?\d*/;
let S,I;
const ws=()=>{while(S[I]==" ")I++};
const LV=[["=","<>","<=",">=","<",">"],["&"],["+","-"],["*","/"],["^"]];
const CO=["=","<>","<",">","<=",">="];
const rr=()=>{let m=RW.exec(S.slice(I));I+=m[0].length;let w=m[0].toUpperCase().replace(/\$/g,"");return[w,w.charCodeAt(0)-65,+w.slice(1)]};
function Q(d){
 if(d>4)return H();
 let l=Q(d+1);
 for(;;){
  ws();
  let o=LV[d].find(k=>S.startsWith(k,I));
  if(!o)break;
  I+=o.length;
  l=[o,l,Q(d+1)];
 }
 return l;
}
function H(){
 ws();
 let c=S[I];
 if(c=="-"){I++;return["-",H()];}
 if(c=="+"){I++;return H();}
 let x=P();
 while((ws(),S[I]=="%")){I++;x=["%",x];}
 return x;
}
function P(){
 let c=S[I];
 if(c=='"'){let m=/^"((?:[^"]|"")*)"/.exec(S.slice(I));I+=m[0].length;return m[1].replace(/""/g,'"');}
 if(c>="0"&&c<="9"){let m=/^\d+\.?\d*/.exec(S.slice(I));I+=m[0].length;return+m[0];}
 if(c=="("){I++;let v=Q(0);ws();if(S[I]==")")I++;return v;}
 let[w,co,ro]=rr();
 ws();
 if(S[I]=="("){
  I++;let a=[];
  ws();
  while(S[I]!=")"){a.push(Q(0));ws();if(S[I]==",")I++;}
  if(S[I]==")")I++;
  return[w,...a];
 }
 if(/^[A-Z]\d+$/.test(w)){
  ws();
  if(S[I]==":"){
   I++;ws();
   let[,c2,r2]=rr();
   return["R",co,ro,c2,r2];
  }
  return["r",ro*26+co];
 }
 if(w=="TRUE")return true;
 if(w=="FALSE")return false;
 return["?"];
}
let cells=new Map();
const Z=Date.UTC(1899,11,30);
const G=id=>{
 let cl=cells.get(id);
 if(!cl)return null;
 if(!cl.f)return cl.v;
 if(cl.c)throw e(C);
 if("m"in cl){let v=cl.m;if(v&&v.e)throw v;return v;}
 try{let v=E(cl.f);cl.m=v;return v;}
 catch(err){if(err.e)cl.m=err;throw err;}
};
const Gc=id=>{try{return G(id)}catch(e){return e}};
const RT=x=>{
 if(!Array.isArray(x))return null;
 if(x[0]=="r")return[x[1]%26,(x[1]/26)|0,x[1]%26,(x[1]/26)|0];
 if(x[0]=="R")return[Math.min(x[1],x[3]),Math.min(x[2],x[4]),Math.max(x[1],x[3]),Math.max(x[2],x[4])];
 return null;
};
const RC=x=>{
 let T=RT(x);
 if(!T)return null;
 let r=[];
 for(let row=T[1];row<=T[3];row++)for(let c=T[0];c<=T[2];c++)r.push(Gc(row*26+c));
 return r;
};
function lk(v,cs,ty){
 let best=-1;
 for(let i=0;i<cs.length;i++){
  let u=cs[i];
  if(u==null||u.e||typeof u!=typeof v)continue;
  let c=cmp(u,v);
  if(ty==0){if(c==0)return i;}
  else{if(c*ty>0)break;best=i;}
 }
 return best;
}
function E(x){
 if(!Array.isArray(x))return x;
 let o=x[0];
 if(o=="r")return G(x[1]);
 if(o=="R")throw e(V);
 if(o=="?")throw e(N);
 if((o=="%"||o=="-")&&x.length==2)return o=="%"?n(E(x[1]))/100:-n(E(x[1]));
 if(o=="&")return t(E(x[1]))+t(E(x[2]));
 if("+-*/^".includes(o)&&(o!="-"||x.length==3))return ar(o,E(x[1]),E(x[2]));
 if(CO.includes(o)){
  let c=cmp(E(x[1]),E(x[2]));
  return[c==0,c!=0,c<0,c>0,c<=0,c>=0][CO.indexOf(o)];
 }
 return F(o,x.slice(1));
}
function F(w,a){
 if(!a.length)throw e(V);
 if(["SUM","AVERAGE","MIN","MAX"].includes(w)){
  let s=0,c=0,mn=1/0,mx=-1/0;
  for(let x of a){
   let r=RC(x),vs=r||[E(x)];
   for(let v of vs){
    if(r){if(v&&v.e)throw v;if(typeof v!="number")continue;}
    else v=n(v);
    s+=v;c++;mn=v<mn?v:mn;mx=v>mx?v:mx;
   }
  }
  if(w=="SUM")return fn(s);
  if(w=="AVERAGE")return c?fn(s/c):(()=>{throw e(D)})();
  return c?(w=="MIN"?mn:mx):0;
 }
 if(w=="COUNT"){
  let c=0;
  for(let x of a){
   let r=RC(x),vs=r||[E(x)];
   for(let v of vs){
    if(r){if(typeof v=="number")c++;}
    else if(typeof v=="number"||typeof v=="boolean")c++;
    else if(typeof v=="string")try{n(v);c++;}catch{}
   }
  }
  return c;
 }
 if(w=="IF"){
  if(a.length<2||a.length>3)throw e(V);
  let c=b(E(a[0]));
  return E(c?a[1]:a.length>2?a[2]:false);
 }
 if(w=="VLOOKUP"){
  if(a.length<3||a.length>4)throw e(V);
  let v=E(a[0]);
  if(v==null)throw e(A);
  let T=RT(a[1]);
  if(!T)throw e(V);
  let col=ie(a[2]);
  let ap=a.length>3?b(E(a[3])):true;
  if(col<1)throw e(V);
  if(col>T[2]-T[0]+1)throw e(R);
  return E(["INDEX",a[1],["MATCH",a[0],["R",T[0],T[1],T[0],T[3]],ap?1:0],a[2]]);
 }
 if(w=="INDEX"){
  if(a.length<2||a.length>3)throw e(V);
  let T=RT(a[0]);
  if(!T)throw e(V);
  let row,col;
  if(a.length==2){
   let k=ie(a[1]);
   row=T[1]==T[3]&&T[2]>T[0]?1:k;
   col=row==1?k:1;
  }else{row=ie(a[1]);col=ie(a[2]);}
  if(row<1||col<1)throw e(V);
  if(row>T[3]-T[1]+1||col>T[2]-T[0]+1)throw e(R);
  return G((T[1]+row-1)*26+T[0]+col-1);
 }
 if(w=="MATCH"){
  if(a.length<2||a.length>3)throw e(V);
  let v=E(a[0]);
  if(v==null)throw e(A);
  let T=RT(a[1]);
  if(!T)throw e(V);
  let ty=a.length>2?ie(a[2]):1;
  ty=ty>0?1:ty<0?-1:0;
  if(T[3]>T[1]&&T[2]>T[0])throw e(A);
  let cs=[];
  for(let r=T[1];r<=T[3];r++)for(let c=T[0];c<=T[2];c++)cs.push(Gc(r*26+c));
  let i=lk(v,cs,ty);
  if(i<0)throw e(A);
  return i+1;
 }
 if(w=="CONCAT"){
  let s="";
  for(let x of a){
   let r=RC(x),vs=r||[E(x)];
   for(let v of vs)s+=t(v);
  }
  return s;
 }
 if(["LEFT","RIGHT","LEN"].includes(w)){
  if(a.length<1||a.length>2||w=="LEN"&&a.length>1)throw e(V);
  let s=t(E(a[0]));
  if(w=="LEN")return s.length;
  let k=a.length>1?ie(a[1]):1;
  if(k<0)throw e(V);
  return w=="LEFT"?s.slice(0,k):k==0?"":s.slice(-k);
 }
 if(w=="DATE"){
  if(a.length!=3)throw e(V);
  let y=ie(a[0]),m=ie(a[1]),d=ie(a[2]);
  if(y<1900||y>9999)throw e(U);
  let s=(Date.UTC(y,m-1,d)-Z)/864e5;
  if(!(s>=61)||s>2958465)throw e(U);
  return s;
 }
 if(["YEAR","MONTH","DAY"].includes(w)){
  if(a.length!=1)throw e(V);
  let s=Math.floor(n(E(a[0])));
  if(s<61||s>2958465)throw e(U);
  let d=new Date(Z+s*864e5);
  return w=="YEAR"?d.getUTCFullYear():w=="MONTH"?d.getUTCMonth()+1:d.getUTCDate();
 }
 throw e(N);
}
function refs(x,out){
 if(!Array.isArray(x))return;
 let T=RT(x);
 if(T){
  for(let r=T[1];r<=T[3];r++)for(let c=T[0];c<=T[2];c++){
   let id=r*26+c;
   if(cells.get(id)?.f)out.push(id);
  }
  return;
 }
 for(let y of x)refs(y,out);
}
const fmt=v=>v==null?"0":v.e?v.e:typeof v=="string"?JSON.stringify(v):typeof v=="boolean"?v?"TRUE":"FALSE":""+v;
const{MAKEFUN_INPUT_DIR:IN="/input",MAKEFUN_OUTPUT_DIR:OU="/output"}=process.env;
for(let id of fs.readdirSync(IN).sort()){
 cells=new Map();
 for(let ln of fs.readFileSync(IN+"/"+id+"/workbook.txt","utf8").split("\n")){
  if(!ln)continue;
  let[ref,ct]=ln.split("\t");
  let cid=(+ref.slice(1))*26+ref.charCodeAt(0)-65;
  if(ct[0]=="="){S=ct.slice(1);I=0;cells.set(cid,{f:Q(0),r:ref});}
  else cells.set(cid,{v:ct[0]=="'"?ct.slice(1):ct=="TRUE"?true:ct=="FALSE"?false:/^-?\d+(\.\d+)?$/.test(ct)?+ct:ct});
 }
 for(let[k,cl]of cells)if(cl.f){let o=[];refs(cl.f,o);cl.a=o;}
 for(let[k,cl]of cells){
  if(!cl.f)continue;
  let s=new Set(),q=[k];
  while(q.length){let x=q.pop();if(s.has(x)){if(x==k)cl.c=1;continue;}s.add(x);q.push(...cells.get(x).a);}
 }
 let out="";
 for(let[cid,cl]of cells)if(cl.f){let v;try{v=G(cid)}catch(e){v=e}out+=cl.r+"\t"+fmt(v)+"\n";}
 let O=OU+"/"+id;
 fs.mkdirSync(O,{recursive:true});
 fs.writeFileSync(O+"/values.txt",out);
}
