'use strict';
// Reads practice exam PDFs inside the browser. Nothing here can send data anywhere: it has no network code.
const ExamReader=(()=>{
// ---------- a small PDF text extractor
const bin=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return s};
const bytes=s=>{const u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
class Name{constructor(n){this.n=n}}class Ref{constructor(n){this.id=n}}class Op{constructor(o){this.op=o}}
const WS=/[\0\t\n\f\r ]/,DELIM='()<>[]{}/%';
class Lexer{
 constructor(s,i=0,refs=true){this.s=s;this.i=i;this.refs=refs}
 skip(){const s=this.s;for(;;){while(this.i<s.length&&WS.test(s[this.i]))this.i++;if(s[this.i]!=='%')return;while(this.i<s.length&&s[this.i]!=='\n'&&s[this.i]!=='\r')this.i++}}
 next(depth=0){
  if(depth>60)throw Error('nested too deeply');
  this.skip();const s=this.s,c=s[this.i];if(c===undefined)return null;
  if(c==='/'){let j=++this.i;while(j<s.length&&!WS.test(s[j])&&!DELIM.includes(s[j]))j++;const n=s.slice(this.i,j).replace(/#([0-9a-f]{2})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)));this.i=j;return new Name(n)}
  if(c==='(')return this.str();
  if(c==='<'){if(s[this.i+1]==='<'){this.i+=2;const d={};for(;;){this.skip();if(this.i>=s.length)return d;if(s.startsWith('>>',this.i)){this.i+=2;return d}const k=this.next(depth+1);if(!(k instanceof Name))continue;this.skip();if(s.startsWith('>>',this.i)){this.i+=2;return d}d[k.n]=this.next(depth+1)}}
   const e=s.indexOf('>',this.i);let h=s.slice(this.i+1,e<0?s.length:e).replace(/[^0-9a-f]/gi,'');this.i=e<0?s.length:e+1;if(h.length%2)h+='0';return h.replace(/../g,x=>String.fromCharCode(parseInt(x,16)))}
  if(c==='['){this.i++;const a=[];for(;;){this.skip();if(this.i>=s.length)return a;if(s[this.i]===']'){this.i++;return a}a.push(this.next(depth+1))}}
  if(DELIM.includes(c)){this.i++;return new Op(c)}
  let j=this.i;while(j<s.length&&!WS.test(s[j])&&!DELIM.includes(s[j]))j++;const t=s.slice(this.i,j);this.i=j;
  if(/^[-+]*[\d.]/.test(t)){
   if(this.refs&&/^\d+$/.test(t)){const m=/^[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![A-Za-z0-9])/.exec(s.substr(j,24));if(m){this.i=j+m[0].length;return new Ref(+t)}}
   return parseFloat(t.replace(/^[-+]*-/,'-'))||0}
  return t==='true'?true:t==='false'?false:t==='null'?null:new Op(t)}
 str(){const s=this.s;let d=1,o='';this.i++;for(;this.i<s.length;this.i++){let c=s[this.i];
  if(c==='\\'){c=s[++this.i];const e={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f'}[c];if(e)o+=e;else if(c>='0'&&c<='7'){const m=/^[0-7]{1,3}/.exec(s.substr(this.i,3))[0];o+=String.fromCharCode(parseInt(m,8)&255);this.i+=m.length-1}else if(c==='\r'){if(s[this.i+1]==='\n')this.i++}else if(c!=='\n')o+=c??''}
  else if(c==='('){d++;o+=c}else if(c===')'){if(!--d){this.i++;return o}o+=c}else o+=c}return o}
}
const MAXOUT=60e6;
async function inflate(u){
 const run=async kind=>{const ds=new DecompressionStream(kind),w=ds.writable.getWriter(),r=ds.readable.getReader(),out=[];let n=0;w.write(kind==='deflate'?u:u.subarray(2)).catch(()=>{});w.close().catch(()=>{});
  try{for(;;){const{value,done}=await r.read();if(done)break;n+=value.length;if(n>MAXOUT)throw Error('too big');out.push(value)}}catch(e){if(!n||e.message==='too big')throw e}
  const a=new Uint8Array(n);let p=0;for(const c of out){a.set(c,p);p+=c.length}return a};
 try{return await run('deflate')}catch(e){if(e.message==='too big')throw e;return run('deflate-raw')}}
class PDF{
 async open(u){
  const s=this.s=bin(u);if(!s.slice(0,1024).includes('%PDF-'))throw Error('This is not a PDF.');
  this.obj=new Map();const re=/(\d+)[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+obj(?![a-z])/g;let m,root=null,locked=false;const hits=[];while((m=re.exec(s)))hits.push([+m[1],m.index+m[0].length]);
  for(const m of s.matchAll(/trailer\s*<</g)){const d=new Lexer(s,m.index+7).next();if(d){root=d.Root||root;locked=locked||!!d.Encrypt}}
  // later definitions replace earlier ones, as in an edited PDF
  for(const[n,at]of hits){const lx=new Lexer(s,at);let v;try{v=lx.next()}catch{continue}const o={v};
   if(v&&v.constructor===Object){lx.skip();if(s.startsWith('stream',lx.i)){o.at=lx.i+6+(s[lx.i+6]==='\r'&&s[lx.i+7]==='\n'?2:1);re.lastIndex=0}}
   const t=v&&v.Type instanceof Name&&v.Type.n;if(t==='XRef'){root=v.Root||root;locked=locked||!!v.Encrypt;continue}
   this.obj.set(n,o);
   if(t==='ObjStm'){o.packed=true;try{const b=bin(await this.stream(o)),first=this.get(v.First),count=Math.min(this.get(v.N),1e5),h=new Lexer(b,0,false),dir=[];for(let i=0;i<count;i++)dir.push([h.next(),h.next()]);for(const[id,off]of dir)this.obj.set(id,{v:new Lexer(b,first+off).next()})}catch{}}}
  if(locked)throw Error('This PDF is password-protected or locked, so its text cannot be read here.');
  this.root=this.get(root);if(!this.root||!this.root.Pages)for(const o of this.obj.values())if(o.v&&o.v.Type instanceof Name&&o.v.Type.n==='Catalog')this.root=o.v;
  if(!this.root)throw Error('This PDF is damaged.');return this}
 raw(r){return r instanceof Ref?this.obj.get(r.id):null}
 get(r){for(let i=0;i<20&&r instanceof Ref;i++)r=this.obj.get(r.id)?.v;return r instanceof Ref?null:r}
 async stream(o){if(!o||o.at===undefined)return new Uint8Array();const d=o.v,s=this.s;let n=this.get(d.Length);
  if(!(typeof n==='number'&&/^\s*endstream/.test(s.substr(o.at+n,14)))){const e=s.indexOf('endstream',o.at);n=(e<0?s.length:e)-o.at}
  let b=bytes(s.substr(o.at,n)),f=this.get(d.Filter);f=f?(Array.isArray(f)?f:[f]):[];const p=this.get(d.DecodeParms);
  for(const x of f){const k=this.get(x)?.n;if(k!=='FlateDecode'&&k!=='Fl')throw Error('unsupported');b=await inflate(b)}
  const pr=this.get((Array.isArray(p)?this.get(p[0]):p)?.Predictor);if(pr>1)throw Error('unsupported');return b}
 pages(){const out=[],seen=new Set(),walk=(r,inh)=>{const id=r instanceof Ref?r.id:null;if(id!==null){if(seen.has(id))return;seen.add(id)}const n=this.get(r);if(!n||out.length>400)return;const res=n.Resources?this.get(n.Resources):inh;
  const kids=this.get(n.Kids);if(Array.isArray(kids))kids.forEach(k=>walk(k,res));else out.push({n,res})};walk(this.root.Pages,null);return out}
}
const cp=(enc,b)=>new TextDecoder(enc).decode(Uint8Array.of(b));
const GLYPH=Object.fromEntries('space  |exclam !|quotedbl "|numbersign #|dollar $|percent %|ampersand &|quotesingle \'|quoteright ’|quoteleft ‘|parenleft (|parenright )|asterisk *|plus +|comma ,|hyphen -|minus −|period .|slash /|zero 0|one 1|two 2|three 3|four 4|five 5|six 6|seven 7|eight 8|nine 9|colon :|semicolon ;|less <|equal =|greater >|question ?|at @|bracketleft [|backslash \\|bracketright ]|asciicircum ^|underscore _|grave `|braceleft {|braceright }|asciitilde ~|quotedblleft “|quotedblright ”|quotesinglbase ‚|quotedblbase „|bullet •|endash –|emdash —|ellipsis …|fi fi|fl fl|ff ff|ffi ffi|ffl ffl|multiply ×|divide ÷|copyright ©|registered ®|trademark ™|cent ¢|sterling £|yen ¥|Euro €|euro €|degree °|section §|eacute é|egrave è|aacute á|agrave à|ntilde ñ|oacute ó|uacute ú|iacute í|ccedilla ç|uuml ü|ouml ö|auml ä|onehalf ½|onequarter ¼|threequarters ¾|nbspace  |nonbreakingspace  |sfthyphen -|softhyphen -'.split('|').map(x=>{const i=x.indexOf(' ');return[x.slice(0,i),x.slice(i+1)||' ']}));
const glyph=n=>{if(GLYPH[n])return GLYPH[n];if(/^[A-Za-z]$/.test(n))return n;let m=/^uni([0-9A-F]{4})/.exec(n)||/^u([0-9A-F]{4,5})$/.exec(n);if(m)return String.fromCodePoint(parseInt(m[1],16));const b=n.split('.')[0];return b&&b!==n?glyph(b):''};
const STD={39:'’',96:'‘',169:"'",170:'“',174:'fi',175:'fl',177:'–',183:'•',185:'„',186:'”',188:'…',208:'—',180:'·',164:'⁄',162:'¢',163:'£',165:'¥',167:'§'};
const SYM={45:'−',180:'×',184:'÷',183:'•',163:'≤',179:'≥',177:'±',185:'≠'};
const u16=s=>{let o='';for(let i=0;i+1<s.length;i+=2)o+=String.fromCharCode(s.charCodeAt(i)<<8|s.charCodeAt(i+1));return o};
const num=s=>{let n=0;for(let i=0;i<s.length;i++)n=n*256+s.charCodeAt(i);return n};
function cmap(b){const map=new Map(),lx=new Lexer(b,0,false);let st=[],t;
 while((t=lx.next())!==null){if(!(t instanceof Op)){st.push(t);continue}
  if(t.op==='endbfchar')for(let i=0;i+1<st.length;i+=2){if(typeof st[i]==='string'&&typeof st[i+1]==='string')map.set(num(st[i]),u16(st[i+1]))}
  if(t.op==='endbfrange')for(let i=0;i+2<st.length;i+=3){const a=num(st[i]),z=Math.min(num(st[i+1]),a+65535),d=st[i+2];for(let c=a;c<=z;c++){if(Array.isArray(d)){if(typeof d[c-a]==='string')map.set(c,u16(d[c-a]))}else if(typeof d==='string'){const u=u16(d);map.set(c,u.slice(0,-1)+String.fromCharCode(u.charCodeAt(u.length-1)+c-a))}}}
  st=[]}return map}
async function font(pdf,ref){
 const f=pdf.get(ref)||{},two=pdf.get(f.Subtype)?.n==='Type0',W=new Map();let dw=500,map=new Map(),base=c=>c;
 if(f.ToUnicode){try{map=cmap(bin(await pdf.stream(pdf.raw(f.ToUnicode))))}catch{}}
 const nm=String(pdf.get(f.BaseFont)?.n||'');
 if(two){const d=pdf.get((pdf.get(f.DescendantFonts)||[])[0])||{};dw=pdf.get(d.DW)??1000;const w=pdf.get(d.W)||[];for(let i=0;i<w.length;){const a=pdf.get(w[i]),x=pdf.get(w[i+1]);if(Array.isArray(x)){x.forEach((v,k)=>W.set(a+k,pdf.get(v)));i+=2}else{const v=pdf.get(w[i+2]);for(let c=a;c<=Math.min(x,a+65535);c++)W.set(c,v);i+=3}}base=()=>''}
 else{const a=pdf.get(f.FirstChar)||0;(pdf.get(f.Widths)||[]).forEach((v,k)=>W.set(a+k,pdf.get(v)));if(/Courier/.test(nm))dw=600;
  const e=pdf.get(f.Encoding),bn=e instanceof Name?e.n:pdf.get(e?.BaseEncoding)?.n,diff=new Map(),D=pdf.get(e?.Differences);if(Array.isArray(D)){let c=0;for(let x of D){x=pdf.get(x);if(typeof x==='number')c=x;else if(x instanceof Name)diff.set(c++,glyph(x.n))}}
  const sym=/Symbol/.test(nm)&&!bn,tt=pdf.get(f.Subtype)?.n==='TrueType';
  base=c=>diff.has(c)?diff.get(c):sym?SYM[c]??String.fromCharCode(c):bn==='MacRomanEncoding'?cp('macintosh',c):bn==='WinAnsiEncoding'||tt?cp('windows-1252',c):STD[c]??(c<127?String.fromCharCode(c):cp('windows-1252',c))}
 const uni=c=>{let u=map.get(c);if(u===undefined||u==='')u=base(c);return u.replace(/[\uf000-\uf0ff]/g,x=>SYM[x.charCodeAt(0)-0xf000]??'').replace(/\u00a0|\u00ad/g,x=>x==='\u00a0'?' ':'-').replace(/[\u0000-\u001f]/g,'')};
 return s=>{const o=[];if(two)for(let i=0;i+1<s.length;i+=2){const c=s.charCodeAt(i)<<8|s.charCodeAt(i+1);o.push([uni(c),(W.get(c)??dw)/1000,false])}else for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);o.push([uni(c),(W.get(c)||dw)/1000,c===32])}return o}}
const mul=(a,b)=>[a[0]*b[0]+a[1]*b[2],a[0]*b[1]+a[1]*b[3],a[2]*b[0]+a[3]*b[2],a[2]*b[1]+a[3]*b[3],a[4]*b[0]+a[5]*b[2]+b[4],a[4]*b[1]+a[5]*b[3]+b[5]];
async function glyphs(pdf,page,fonts){
 const out=[];const run=async(code,res,ctm,depth)=>{
  const lx=new Lexer(code,0,false);let st=[],g={ctm,f:null,z:0,c:0,w:0,h:1,l:0,r:0},stack=[],tm=[1,0,0,1,0,0],lm=tm,t,ops=0;
  const F=pdf.get(res?.Font)||{},X=pdf.get(res?.XObject)||{};
  const say=s=>{if(!g.f||typeof s!=='string')return;for(const[u,w,sp]of g.f(s)){const a=mul([g.z*g.h,0,0,g.z,0,g.r],mul(tm,g.ctm)),adv=(w*g.z+g.c+(sp?g.w:0))*g.h,b=mul([1,0,0,1,w*g.z*g.h,0],mul(tm,g.ctm));
    if(u&&Math.abs(a[1])<Math.abs(a[0])/4&&a[0]>0)out.push({u,x:a[4],e:b[4],y:a[5],z:Math.abs(a[3])||1});tm=mul([1,0,0,1,adv,0],tm)}};
  const nl=(x,y)=>{lm=mul([1,0,0,1,x,y],lm);tm=lm};
  while((t=lx.next())!==null){if(!(t instanceof Op)){st.push(t);if(st.length>5000)st=[];continue}if(++ops>2e6)break;const a=st;st=[];
   switch(t.op){
    case'q':stack.push({...g});break;case'Q':if(stack.length)g=stack.pop();break;case'cm':if(a.length>5)g.ctm=mul(a.slice(-6),g.ctm);break;
    case'BT':tm=lm=[1,0,0,1,0,0];break;case'Tc':g.c=a[0]||0;break;case'Tw':g.w=a[0]||0;break;case'Tz':g.h=(a[0]??100)/100;break;case'TL':g.l=a[0]||0;break;case'Ts':g.r=a[0]||0;break;
    case'Tf':{const r=F[a[0]?.n];g.z=a[1]||0;if(r){const k=r instanceof Ref?r.id:r;if(!fonts.has(k))fonts.set(k,await font(pdf,r));g.f=fonts.get(k)}break}
    case'Td':nl(a[0]||0,a[1]||0);break;case'TD':g.l=-(a[1]||0);nl(a[0]||0,a[1]||0);break;case'Tm':if(a.length>5)tm=lm=a.slice(-6);break;case'T*':nl(0,-g.l);break;
    case'Tj':say(a[0]);break;case"'":nl(0,-g.l);say(a[0]);break;case'"':g.w=a[0]||0;g.c=a[1]||0;nl(0,-g.l);say(a[2]);break;
    case'TJ':for(const x of a[0]||[])if(typeof x==='number')tm=mul([1,0,0,1,-x/1000*g.z*g.h,0],tm);else say(x);break;
    case'BI':{const m=/[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ]|$)/g;m.lastIndex=lx.i;const e=m.exec(code);lx.i=e?e.index+3:code.length;break}
    case'Do':{const o=pdf.raw(X[a[0]?.n]);if(o&&depth<6&&pdf.get(o.v?.Subtype)?.n==='Form'){try{const M=pdf.get(o.v.Matrix)||[1,0,0,1,0,0];await run(bin(await pdf.stream(o)),pdf.get(o.v.Resources)||res,mul(M.map(v=>pdf.get(v)),g.ctm),depth+1)}catch{}}break}}}};
 let c=page.n.Contents;const v=pdf.get(c);const list=Array.isArray(v)?v:[c];let code='';for(const r of list){const o=pdf.raw(r);if(o)code+=bin(await pdf.stream(o))+'\n'}
 await run(code,page.res,[1,0,0,1,0,0],0);return out}
// lays glyphs out on a character grid, so columns and tables keep their shape
function layout(G){
 G=G.filter(g=>g.u.trim());if(!G.length)return'';G.sort((a,b)=>b.y-a.y||a.x-b.x);const L=[];
 for(const g of G){let l=null;for(let i=L.length-1;i>=0&&i>L.length-4;i--)if(Math.abs(L[i].y-g.y)<.4*Math.min(L[i].z,g.z)){l=L[i];break}if(l){l.g.push(g);if(g.z>l.z){l.z=g.z}}else L.push({y:g.y,z:g.z,g:[g]})}
 for(let i=L.length-2;i>=0;i--){const a=L[i],b=L[i+1];if(a.z<.8*b.z&&a.y-b.y<.62*b.z){a.g.forEach(g=>g.sup=true);b.g.push(...a.g);L.splice(i,1)}}      // exponents sit just above their line
 const W=G.map(g=>(g.e-g.x)/g.u.length).filter(w=>w>0).sort((a,b)=>a-b),cw=W[W.length>>1]||5,left=G.reduce((m,g)=>Math.min(m,g.x),1e9);
 return L.map(l=>{l.g.sort((a,b)=>a.x-b.x);let s='',p=null;for(const g of l.g){if(p&&g.u===p.u&&Math.abs(g.x-p.x)<.12*g.z)continue;const gap=p?g.x-p.e:0,col=Math.round((g.x-left)/cw);
  if(!p)s=' '.repeat(Math.max(0,Math.min(col,200)));else if(gap>1.1*g.z)s+=' '.repeat(Math.min(200,Math.max(3,col-s.length)));else if(gap>.13*g.z)s+=' ';if(g.sup&&p&&!p.sup&&p.u===')')s=s.trimEnd()+'^';s+=g.u;p=g}return s}).join('\n')}
async function text(u){const pdf=await new PDF().open(u),fonts=new Map(),out=[];for(const p of pdf.pages()){let g=[];try{g=await glyphs(pdf,p,fonts)}catch(e){if(e.message==='too big')throw Error('This PDF is too large to read here.')}out.push(layout(g));await new Promise(r=>setTimeout(r))}return out.join('\f')}

// ---------- the exam parser: the same rules as tools/add_exams.py
const TOPICS={BL:'Business Law',CC:'Business Law',CO:'Communications',CR:'Customer Relations',EC:'Economics',EI:'Emotional Intelligence',EN:'Entrepreneurship',FI:'Financial Analysis',FM:'Financial-Information Management',HR:'Human Resources Management',MK:'Marketing',NF:'Information Management',OP:'Operations',PD:'Professional Development',RM:'Risk Management',SM:'Strategic Management'};
const FOOT=/^\s*(Test\s+(Number\s+)?\d+.*(EXAM|KEY|CLUSTER).*|.*Copyright\s*(©|\(c\)).*(MBA|Marketing).*|KEY|Test Number \d+|.*(CLUSTER EXAM|EXAM.?[—–-]+ ?KEY).*\d*|\s*(Test )?\d{3,4}\s+.*FINANCE.*)\s*$/i;
const JUNK=/\s*(ACT – Accounting Applications.*|Finance 2012 EXAM \| ANSWER.*|Finance ANSWER KEY.*|This comprehensive exam was developed.*|\s(CAUTION|AUTION): Posting these.*|\s20\d\d HS ICDC$)/s;
const KEYLINE=/^\s{0,6}1\.\s*[A-D]\s*$/m,LET='ABCD';
const nz=s=>s.toLowerCase().replace(/[^a-z0-9]/g,''),sq=s=>s.replace(/\s+/g,' ').trim();
function ratio(a,b){if(!a.length&&!b.length)return 1;const go=(a0,a1,b0,b1)=>{let best=0,bi=0,bj=0,prev=new Uint16Array(b1-b0+1);for(let i=a0;i<a1;i++){const cur=new Uint16Array(b1-b0+1);for(let j=b0;j<b1;j++)if(a[i]===b[j]){const n=prev[j-b0]+1;cur[j-b0+1]=n;if(n>best){best=n;bi=i-n+1;bj=j-n+1}}prev=cur}return best?best+go(a0,bi,b0,bj)+go(bi+best,a1,bj+best,b1):0};return 2*go(0,a.length,0,b.length)/(a.length+b.length)}
function keyOk(opts,a,why){const tidy=t=>t.toLowerCase().replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\s/g,''),w=tidy(why),T=opts.map(tidy),S=T.map(o=>w.startsWith(o)?1:ratio(w.slice(0,o.length),o));return S[a]>.8&&T.every((o,i)=>i===a||S[i]<S[a]||(T[a].startsWith(o)&&o!==T[a]))}
const marks=l=>[...l.matchAll(/(^\s*|\s{2,})([A-D])\.\s+(?=\S)/g)].map(m=>m.index+m[1].length);
function split(blk){const stem=[],o={},cur={L:null,R:null};let ln='';const rc=blk.some(l=>marks(l).some(p=>p>28));
 const add=(side,t)=>{t=t.trim();if(!t)return;const m=/^([A-D])\.\s+(.*)/s.exec(t);if(m&&o[m[1]]!==undefined)throw Error('option twice');if(m){cur[side]=m[1];o[m[1]]=m[2].trim()}else if(cur[side])o[cur[side]]+=' '+t;else stem.push(side==='R'?t:ln)};
 for(const l of blk){ln=l;const mm=rc?marks(l).filter(p=>p>28):[];if(mm.length){const p=mm[0];ln=l.slice(0,p).trimEnd();add('L',l.slice(0,p));add('R',l.slice(p))}
  else if(rc&&Object.keys(o).length&&cur.R){const ind=l.length-l.trimStart().length,g=/\s{3,}(?=\S)/.exec(l.slice(ind).trimEnd());if(g&&ind+g.index+g[0].length>28){const p=ind+g.index+g[0].length;add('L',l.slice(0,p));add('R',l.slice(p))}else add(ind>28?'R':'L',l)}else add('L',l)}
 for(const k of Object.keys(o)){const m=/^(.*\S)\s+([A-D])\.\s+(.*)$/s.exec(o[k]);if(m&&o[m[2]]===undefined){o[k]=m[1];o[m[2]]=m[3]}}
 for(const k in o)o[k]=sq(sq(o[k]).replace(JUNK,''));return[stem,o]}
function parse(text,exam){const L=[];for(const pg of text.split('\f')){const ls=pg.split('\n').map(l=>l.trimEnd()).filter(l=>l.trim());ls.forEach((l,n)=>{if(!FOOT.test(l)&&!(/^\s*\d{1,3}\s*$/.test(l)&&(n<2||n>=ls.length-2)))L.push(l)})}
 const st=[];L.forEach((l,i)=>{const m=/^\s{0,6}(\d{1,3})\.\s*([A-D])\s*$/.exec(l);if(m&&+m[1]===st.length+1)st.push([m[2],i])});if(!st.length)return{items:[],bad:[],why:'No answer key was found.'};
 const keys={};st.forEach(([a,i],j)=>{const body=L.slice(i+1,j+1<st.length?st[j+1][1]:i+45);let k=body.findIndex(l=>l.includes('SOURCE:'));if(k<0)k=body.length;const c=k<body.length?/SOURCE:\s*([A-Z]{2}):(\d{3})\s*(.*)/.exec(body[k]):null;let pi=c?c[3]:'';if(c)for(const x of body.slice(k+1)){if(x.includes('SOURCE'))break;pi+=' '+x}keys[j+1]=[LET.indexOf(a),sq(body.slice(0,k).join(' ')),c&&c[1],sq(pi)]});
 const first=st[0][1],QL=first>300?L.slice(0,first):L.slice(st[st.length-1][1]),pos=[];QL.forEach((l,i)=>{const m=/^\s{0,8}(\d{1,3})\.\s+\S/.exec(l);if(m&&+m[1]===pos.length+1&&QL.slice(i+1,i+25).some(x=>/^\s*A\.\s/.test(x)))pos.push(i)});
 const items=[],bad=new Set();pos.forEach((i,j)=>{const n=j+1,blk=QL.slice(i,j+1<pos.length?pos[j+1]:i+30);blk[0]=blk[0].replace(/^\s*\d{1,3}\./,m=>' '.repeat(m.length));let s,o;try{[s,o]=split(blk)}catch{bad.add(n);return}
  const K=keys[n],opts=[...LET].map(k=>o[k]);if(!K||!K[1]||!TOPICS[K[2]]||opts.some(x=>!x)||new Set(opts.map(x=>x.toLowerCase())).size<4||!keyOk(opts,K[0],K[1])){bad.add(n);return}
  const pre=s.some(l=>/\S\s{3,}\S/.test(l));let stem;if(pre){const ind=Math.min(...s.map(l=>l.length-l.trimStart().length));stem=s.map(l=>l.slice(ind).trimEnd()).join('\n').replace(/^\n+|\n+$/g,'')}else stem=sq(s.join(' '));if(!stem.trim()){bad.add(n);return}
  items.push({stem,pre,opts,a:K[0],why:K[1],pi:K[3],topic:TOPICS[K[2]],src:[[exam,n]]})});
 for(let q=1;q<=100;q++)if(q>pos.length||!keys[q])bad.add(q);return{items,bad:[...bad].sort((a,b)=>a-b)}}
const NUM=Object.fromEntries('two three four five six seven eight nine ten eleven twelve'.split(' ').map((w,i)=>[w,i+2]));
const words=s=>new Set(s.toLowerCase().replace(/['’]/g,'').match(/[a-z0-9]+/g)||[]);
const nums=s=>new Set([...(s.match(/\d[\d,]*(?:\.\d+)?|\.\d+/g)||[]).map(x=>+x.replace(/,/g,'')),...[...words(s)].filter(w=>NUM[w]).map(w=>NUM[w])]);
const eq=(a,b)=>a.size===b.size&&[...a].every(x=>b.has(x));const common=(a,b)=>{let n=0;for(const x of a)if(b.has(x))n++;return n};
const prep=q=>({q,w:words(q.stem),n:nums(q.stem),o:new Set(q.opts.map(nz)),e:new Set(q.src.map(s=>s[0])),a:nz(q.opts[q.a]),k:nums(q.opts[q.a])});
function same(x,y){const m=Math.min(x.w.size,y.w.size),M=Math.max(x.w.size,y.w.size);if(m<.35*M)return false;const c=common(x.w,y.w),j=c/Math.max(1,x.w.size+y.w.size-c);if(j<.35||!eq(x.n,y.n)||[...x.e].some(e=>y.e.has(e)))return false;const sh=common(x.o,y.o);if(x.a===y.a)return j>=.7||sh>=3||(j>=.6&&sh>=2);if(!eq(x.w,y.w)||!eq(x.k,y.k))return false;return sh>=3||x.w.size>=15||ratio(x.a,y.a)>.7}
async function id(q,used){for(let n=0;;n++){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([nz(q.stem),nz(q.opts[q.a]),n?q.opts:0,n]))),k=[...new Uint8Array(h)].slice(0,5).map(b=>b.toString(16).padStart(2,'0')).join('');if(!used.has(k)){used.add(k);return k}}}
// files: [{name, data: Uint8Array}], bank: questions already on the site. Returns the new bank and a report per file.
async function read(files,bank,say=()=>{}){
 const T=[],report=[],own=structuredClone(bank),P=own.map(prep),used=new Set(own.map(q=>q.id));
 for(const f of files){say(`Reading ${f.name}…`);try{if(f.data.length>40e6)throw Error('This file is over 40 MB.');if(!new TextDecoder('latin1').decode(f.data.subarray(-4096)).includes('%%EOF'))throw Error('This file is not a complete PDF. Download it again.');const t=await text(f.data);if(t.replace(/\s/g,'').length<2000)throw Error('No readable text. It may be a scan, which this site cannot read.');T.push({f,t})}catch(e){report.push({name:f.name,ok:false,msg:/^(This|No) /.test(e.message)?e.message:'This PDF could not be read.'})}}
 for(const{f,t}of T){let x=t;const no=/Test (?:Number )?(\d{4})/.exec(t),y=/Copyright\s*©\s*(\d{4})/.exec(t),c=/(20\d\d) HS ICDC/.exec(t),exam=no?`Test ${no[1]}${y?` (${y[1]})`:''}`:c?`${c[1]} ICDC`:f.name.replace(/\.pdf$/i,'').slice(0,60);
  if(!/^\s*A\.\s+\S/m.test(t)){report.push({name:f.name,ok:KEYLINE.test(t),msg:KEYLINE.test(t)?'Answer key only. It is used when you add it together with its exam.':'No multiple-choice questions were found.'});continue}
  if(own.some(q=>q.src.some(s=>s[0]===exam))){report.push({name:f.name,ok:true,msg:`${exam} is already here.`});continue}
  if(no&&!KEYLINE.test(t)){const k=T.filter(z=>z.f!==f&&KEYLINE.test(z.t)&&new RegExp(`Test (?:Number )?${no[1]}\\b`).test(z.t));if(k.length===1)x+='\f'+k[0].t}
  say(`Checking ${exam}…`);const r=parse(x,exam);if(r.items.length!==100||r.bad.length){report.push({name:f.name,ok:false,msg:r.why||`Only ${r.items.length} of 100 questions could be read and checked against the key, so none were added.`});continue}
  let add=0;for(const q of r.items){const p=prep(q),hit=P.find(b=>same(b,p));if(hit){hit.q.src.push(q.src[0]);if(ratio(p.a,hit.a)<.9)(hit.q.alt=hit.q.alt||[]).push([...q.src[0],q.opts[q.a]]);hit.e.add(exam)}else{q.id=await id(q,used);own.push(q);P.push(p);add++}}
  report.push({name:f.name,ok:true,exam,msg:`${exam}: ${add} new questions, ${100-add} repeats skipped.`})}
 return{bank:own,report}}
return{read,text,parse}})();
if(typeof module!=='undefined')module.exports=ExamReader;
