'use strict';
const Q=window.QUESTIONS||[],byId=new Map(Q.map(q=>[q.id,q])),L='ABCD',KEY='fin-bank-public-v1',m=document.getElementById('m');
// DECA 2026-27 finance blueprint: district, association, ICDC
const BP={'Financial Analysis':[24,28,30],'Professional Development':[13,14,15],'Financial-Information Management':[9,10,12],'Emotional Intelligence':[9,8,6],'Business Law':[7,8,7],'Risk Management':[6,7,9],'Information Management':[6,5,5],'Operations':[6,5,4],'Economics':[6,5,4],'Customer Relations':[5,5,4],'Communications':[5,4,3],'Marketing':[1,1,1],'Human Resources Management':[1,0,0],'Entrepreneurship':[1,0,0],'Strategic Management':[1,0,0]};
const LV=['District','Association (state)','ICDC'];
const empty=()=>({h:{},p:null,x:null,mocks:[]});
function validate(d){
 const check=v=>{if(!v)throw Error('Invalid progress')};
 const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 const time=n=>count(n)&&n<=8640000000000000;
 const choice=n=>count(n)&&n<4;
 const id=v=>typeof v==='string'&&/^[a-f0-9]{10}$/.test(v);
 const out=empty();
 check(obj(d)&&obj(d.h)&&Array.isArray(d.mocks));
 for(const [key,h] of Object.entries(d.h)){
  check(id(key)&&obj(h));
  const {r,w,ok,c,t}=h;
  check(count(r)&&count(w)&&typeof ok==='boolean'&&(ok?r:w)>0&&time(t)&&(w?choice(c):c===undefined));
  out.h[key]={r,w,ok,c,t};
 }
 for(const row of d.mocks){
  check(obj(row));
  const {t,l,s,n,m}=row;
  check(time(t)&&LV.includes(l)&&count(s)&&count(n)&&n>0&&n<=100&&s<=n&&count(m));
  out.mocks.push({t,l,s,n,m});
 }
 const stale=[];
 for(const name of ['p','x']){
  const v=d[name];if(v==null)continue;
  try{
  check(obj(v));
  const {ids,i}=v;
  check(Array.isArray(ids)&&ids.length&&ids.every(id)&&new Set(ids).size===ids.length&&count(i));
  if(name==='p'){
   const {f,c,r,w}=v;
   check(obj(f)&&typeof f.topic==='string'&&typeof f.exam==='string'&&['all','miss','new'].includes(f.status)&&
    (f.order===undefined||['mix','exam'].includes(f.order))&&i<=ids.length&&(c===null||(i<ids.length&&choice(c)))&&
    count(r)&&count(w)&&r+w===i+Number(c!==null));
   out.p={f:{topic:f.topic,exam:f.exam,status:f.status,order:f.order||'mix'},ids,i,c,r,w};
  }else{
   const {k,a,t,done}=v;
   check(count(k)&&k<LV.length&&obj(a)&&time(t)&&typeof done==='boolean'&&ids.length<=100&&i<ids.length);
   for(const [key,c] of Object.entries(a))check(ids.includes(key)&&choice(c));
   out.x={k,ids,a,i,t,done};
  }
  check(ids.every(key=>byId.has(key)));
  }catch{out[name]=null;stale.push(name==='p'?'practice set':'mock exam')}
 }
 return {out,warning:stale.length?'Your unfinished '+stale.join(' and ')+' could not be reopened and was closed. Your answers, mistakes and scores are still here.':''};
}
let S=empty(),saved=null,blocked=false,unsaved=false;
const notice=msg=>document.getElementById('notice').textContent=msg;
function read(){
 S=empty();saved=null;blocked=unsaved=false;
 try{
  saved=localStorage.getItem(KEY);
  if(saved!==null){const {out,warning}=validate(JSON.parse(saved));S=out;notice(warning)}else notice('')
 }catch{
  blocked=true;notice('Your saved progress could not be read, so nothing new is being saved over it. Load a backup, or reset to start fresh.')
 }
}
read();
// another tab saved: pick up its progress, unless this tab holds answers that were never saved
addEventListener('storage',e=>{if((e.key===KEY||e.key===null)&&!unsaved&&!blocked){read();show(view)}});
function save(candidate=S,replace=false){
 try{
  if(localStorage.getItem(KEY)!==saved){
   unsaved=true;notice('Your progress changed in another tab, so this tab has stopped saving. Download a backup here if you need these answers, then reload.');return false
  }
  if(blocked&&!replace){unsaved=true;return false}
  const raw=JSON.stringify(candidate);
  localStorage.setItem(KEY,raw);saved=raw;blocked=unsaved=false;notice('');return true
 }catch{unsaved=true;notice('This browser is not saving your progress. Download a backup before you leave, or use Chrome or Edge outside private mode.');return false}
}

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pct=(r,t)=>t?Math.round(r/t*1000)/10+'%':'–';
// h[id] = {r: times right, w: times wrong, ok: last result, c: last wrong choice, t: time}
function record(id,c){const q=byId.get(id),ok=c===q.a,h=S.h[id]||(S.h[id]={r:0,w:0});ok?h.r++:(h.w++,h.c=c);h.ok=ok;h.t=Date.now();return ok}
function tally(list){let r=0,w=0,seen=0,fix=0,ms=0;for(const q of list){const h=S.h[q.id];if(!h)continue;seen++;r+=h.r;w+=h.w;if(h.ok)ms++;else fix++}return{r,w,seen,fix,ms}}
const alt=q=>(q.alt||[]).map(x=>`<p class="mute">On ${esc(x[0])} #${x[1]}, the right answer is worded “${esc(x[2])}”.</p>`).join('');
const src=q=>q.src.map(s=>`${esc(s[0])} #${s[1]}`).join(', ');
const stem=q=>`<div tabindex="-1" class="stem${q.pre?' pre':''}">${q.pre?q.stem.split('\n').map(l=>/\S {3,}\S/.test(l)?`<span class="t">${esc(l)}</span>`:esc(l)).join('\n'):esc(q.stem)}</div>`;
const topics=Object.keys(BP).filter(t=>Q.some(q=>q.topic===t)).concat([...new Set(Q.map(q=>q.topic))].filter(t=>!BP[t]));
const exams=[...new Set(Q.flatMap(q=>q.src.map(s=>s[0])))];

function home(){const t=tally(Q);
 m.innerHTML=`<h1>Your progress</h1><div class="score"><div><b>${pct(t.r,t.r+t.w)}</b><span>accuracy, all answers</span></div><div><b class="r">${t.r}</b><span>right</span></div><div><b class="w">${t.w}</b><span>wrong</span></div><div><b>${t.seen} / ${Q.length}</b><span>questions tried</span></div><div><b>${t.fix}</b><span>still to fix</span></div></div>
 <div class="row"><button class="btn p" id="go">${S.p?'Continue practice':'Start practicing'}</button>${t.fix?`<button class="btn" id="fix">Retry ${t.fix} missed</button>`:''}</div>
 <h2>Accuracy by topic</h2><div class="tw"><table><tr><th>Topic</th><th class="n">On state exam</th><th class="n">Tried</th><th class="n">Right</th><th class="n">Wrong</th><th class="n">Accuracy</th><th>Last answer right</th></tr>${topics.map(n=>{const l=Q.filter(q=>q.topic===n),x=tally(l);return`<tr><td><button class="btn" data-t="${esc(n)}" style="padding:4px 10px;text-align:left">${esc(n)}</button></td><td class="n">${BP[n]?BP[n][1]:'–'}</td><td class="n">${x.seen} / ${l.length}</td><td class="n">${x.r}</td><td class="n">${x.w}</td><td class="n">${pct(x.r,x.r+x.w)}</td><td><div class="bar" role="img" aria-label="${x.ms} of ${l.length}"><i style="width:${x.ms/l.length*100}%"></i></div></td></tr>`}).join('')}</table></div>
 ${S.mocks.length?`<h2>Mock exams</h2><div class="tw"><table><tr><th>Date</th><th>Level</th><th class="n">Score</th><th class="n">Minutes</th></tr>${[...S.mocks].reverse().map(x=>`<tr><td>${new Date(x.t).toLocaleDateString()}</td><td>${esc(x.l)}</td><td class="n">${+x.s} / ${+x.n}</td><td class="n">${+x.m}</td></tr>`).join('')}</table></div>`:''}
 <h2>Save or move your progress</h2><p class="mute">Progress is stored in this browser only. Download a backup before clearing browser data or switching computers.</p><div class="row"><button class="btn" id="ex">Download backup</button><button class="btn" id="im">Load backup</button><button class="btn" id="rs">Reset everything</button><input type="file" id="fi" accept=".json" hidden></div>`;
 m.querySelector('#go').onclick=()=>show('practice');
 const f=m.querySelector('#fix');if(f)f.onclick=()=>start({topic:'',exam:'',status:'miss'});
 m.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>start({topic:b.dataset.t,exam:'',status:'all'}));
 m.querySelector('#ex').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='finance-progress.json';a.click()};
 const fi=m.querySelector('#fi');m.querySelector('#im').onclick=()=>fi.click();
 fi.onchange=async()=>{
  const file=fi.files[0];fi.value='';if(!file)return;
  let result;
  try{result=validate(JSON.parse(await file.text()))}
  catch{alert('That file is not a progress backup from this site. Nothing was changed.');return}
  if(!fi.isConnected||!confirm([result.warning,'Replace all progress with this backup?'].filter(Boolean).join('\n')))return;
  if(save(result.out,true)){S=result.out;home()}
 };
 m.querySelector('#rs').onclick=()=>{
  const fresh=empty();
  if(confirm('Erase all answers, mistakes and mock scores? This cannot be undone.')&&save(fresh,true)){S=fresh;home()}
 }
}
function pool(f){return Q.filter(q=>(!f.topic||q.topic===f.topic)&&(!f.exam||q.src.some(s=>s[0]===f.exam))&&(f.status==='all'||(f.status==='new'?!S.h[q.id]:S.h[q.id]&&!S.h[q.id].ok)))}
function start(f){const l=pool(f);if(!l.length){alert(f.status==='miss'?'Nothing to retry here.':'No questions match those choices.');return}
 let ids=l.map(q=>q.id);if(f.exam&&f.order==='exam'){const n=q=>byId.get(q).src.find(s=>s[0]===f.exam)[1];ids.sort((a,b)=>n(a)-n(b))}else ids=shuffle(ids);
 S.p={f,ids,i:0,c:null,r:0,w:0};save();show('practice')}
function practice(){const f=S.p?S.p.f:{topic:'',exam:'',status:'new',order:'mix'};const o=(v,t,s)=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(t)}</option>`;
 m.innerHTML=`<h1>Practice</h1><div class="row"><label>Topic<select id="t">${o('','All topics',f.topic)}${topics.map(t=>o(t,`${t} (${Q.filter(q=>q.topic===t).length})`,f.topic)).join('')}</select></label><label>Exam<select id="e">${o('','All exams',f.exam)}${exams.map(t=>o(t,t,f.exam)).join('')}</select></label><label>Questions<select id="s">${o('new','Not tried yet',f.status)}${o('miss','Missed',f.status)}${o('all','All',f.status)}</select></label><label>Order<select id="or">${o('mix','Shuffled',f.order)}${o('exam','Exam order (pick an exam)',f.order)}</select></label><button class="btn p" id="st">Start set</button></div><div id="card"></div>`;
 const g=i=>m.querySelector(i).value;m.querySelector('#st').onclick=()=>start({topic:g('#t'),exam:g('#e'),status:g('#s'),order:g('#or')});
 if(S.p)card();else m.querySelector('#card').innerHTML='<p class="mute">Choose a set and press Start. Answer with the mouse or the A–D keys, then Enter for the next one.</p>'}
function card(){const p=S.p,c=m.querySelector('#card');
 if(p.i>=p.ids.length){c.innerHTML=`<div class="q"><h2 style="margin-top:0">Set finished</h2><p>${p.r} right, ${p.w} wrong. Accuracy ${pct(p.r,p.r+p.w)}.</p><button class="btn" id="mi">Review mistakes</button></div>`;c.querySelector('#mi').focus();c.querySelector('#mi').onclick=()=>show('miss');return}
 const q=byId.get(p.ids[p.i]),d=p.c!==null,ok=p.c===q.a;
 c.innerHTML=`<div class="q"><div class="meta"><span>Question ${p.i+1} of ${p.ids.length}</span><span>${p.r} right · ${p.w} wrong · ${pct(p.r,p.r+p.w)}</span></div>${stem(q)}${q.opts.map((t,i)=>`<button class="opt ${d?(i===q.a?'ok':i===p.c?'no':''):''}" data-i="${i}" ${d?'disabled':''}><b>${L[i]}</b><span>${esc(t)}</span>${d&&i===q.a?'<em class="r">Correct</em>':d&&i===p.c?'<em class="w">Your answer</em>':''}</button>`).join('')}<div aria-live="polite">${d?`<div class="why${ok?'':' no'}"><b class="${ok?'r':'w'}">${ok?'Right.':`Wrong. The answer is ${L[q.a]}.`}</b><p>${esc(q.why)}</p>${alt(q)}</div>`:''}</div><div class="meta"><span>${esc(q.topic)}${q.pi?': '+esc(q.pi):''}</span><span>${src(q)}</span></div>${d?'<div class="row"><button class="btn p" id="nx">Next question</button></div>':''}</div>`;
 c.querySelectorAll('.opt').forEach(b=>b.onclick=()=>pick(+b.dataset.i));const n=c.querySelector('#nx');if(n){n.onclick=next;const feedback=c.querySelector('.why');feedback.id='feedback';n.setAttribute('aria-describedby','feedback');n.focus()}
 else c.querySelector('.stem').focus()}
function pick(i){const p=S.p;if(!p||p.c!==null||p.i>=p.ids.length)return;p.c=i;record(p.ids[p.i],i)?p.r++:p.w++;save();card()}
function next(){const p=S.p;if(p.c===null)return;p.i++;p.c=null;save();card()}

const available=k=>Object.keys(BP).reduce((n,t)=>n+Math.min(BP[t][k],Q.filter(q=>q.topic===t).length),0);
function mock(){const x=S.x;if(!x){m.innerHTML=`<h1>Mock exam</h1><p>${LV.every((l,i)=>available(i)===100)?'100 questions in':'Up to 100 questions in'} the same topic mix as DECA\'s 2026–27 finance blueprint. Answers and reasoning appear after you submit.</p><div class="row">${LV.map((l,i)=>`<button class="btn${i===1?' p':''}" data-l="${i}" ${available(i)?'':'disabled'}>${l}${available(i)<100?` (${available(i)} questions)`:''}</button>`).join('')}</div>`;
  m.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const k=+b.dataset.l;if(!available(k))return;let ids=[];for(const t in BP)ids.push(...shuffle(Q.filter(q=>q.topic===t)).slice(0,BP[t][k]).map(q=>q.id));S.x={k,ids:shuffle(ids),a:{},i:0,t:Date.now(),done:false};save();mock()});return}

 if(x.done){const bad=x.ids.filter(i=>x.a[i]!==byId.get(i).a),s=x.ids.length-bad.length;
  m.innerHTML=`<h1>${LV[x.k]} mock: ${s} / ${x.ids.length}</h1><div class="score"><div><b>${pct(s,x.ids.length)}</b><span>accuracy</span></div><div><b class="r">${s}</b><span>right</span></div><div><b class="w">${bad.length}</b><span>wrong or blank</span></div></div><button class="btn p" id="nw">New mock exam</button><h2>What you missed</h2>${bad.map(i=>missCard(byId.get(i),x.a[i])).join('')||'<p>Nothing. Perfect score.</p>'}`;
  m.querySelector('#nw').onclick=()=>{S.x=null;save();mock()};return}
 const q=byId.get(x.ids[x.i]),n=Object.keys(x.a).length;
 m.innerHTML=`<h1>${LV[x.k]} mock exam</h1><div class="q"><div class="meta"><span>Question ${x.i+1} of ${x.ids.length}</span><span>${n} answered · started ${new Date(x.t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}</span></div>${stem(q)}${q.opts.map((t,i)=>`<button class="opt ${x.a[q.id]===i?'sel':''}" aria-pressed="${x.a[q.id]===i}" data-i="${i}"><b>${L[i]}</b><span>${esc(t)}</span></button>`).join('')}<div class="row"><button class="btn" id="pv" ${x.i?'':'disabled'}>Back</button><button class="btn" id="nx" ${x.i<x.ids.length-1?'':'disabled'}>Next</button><button class="btn" id="bl">Next blank</button><button class="btn p" id="sb" style="margin-left:auto">Submit exam</button></div></div><div class="row"><button class="btn" id="qt">Quit without scoring</button></div>`;
 m.querySelector('.stem').focus();const go=i=>{x.i=i;save();mock()};
 m.querySelectorAll('.opt').forEach(b=>b.onclick=()=>mpick(+b.dataset.i));m.querySelector('#pv').onclick=()=>go(x.i-1);m.querySelector('#nx').onclick=()=>go(x.i+1);
 m.querySelector('#bl').onclick=()=>{const k=x.ids.findIndex(i=>x.a[i]===undefined);if(k>=0)go(k);else alert('Every question is answered.')};
 m.querySelector('#qt').onclick=()=>{if(confirm('Quit this mock exam? Its answers will be discarded.')){S.x=null;save();mock()}};
 m.querySelector('#sb').onclick=()=>{const left=x.ids.length-n;if(left&&!confirm(`${left} question${left>1?'s are':' is'} blank and will count as wrong on this mock. Submit?`))return;let s=0;for(const i of x.ids)if(x.a[i]!==undefined&&record(i,x.a[i]))s++;x.done=true;S.mocks.push({t:Date.now(),l:LV[x.k],s,n:x.ids.length,m:Math.max(0,Math.round((Date.now()-x.t)/6e4))});save();mock();scrollTo(0,0)}}
function mpick(i){const x=S.x;if(!x||x.done)return;x.a[x.ids[x.i]]=i;save();
 m.querySelectorAll('.opt').forEach((b,j)=>{b.classList.toggle('sel',i===j);b.setAttribute('aria-pressed',String(i===j));if(i===j)b.focus()});
 const counter=m.querySelector('.meta span:last-child');counter.textContent=counter.textContent.replace(/^\d+/,String(Object.keys(x.a).length))}

function missCard(q,c){return`<article class="miss"><div class="meta"><span>${esc(q.topic)}</span><span>${src(q)}</span></div>${stem(q)}<div class="w"><b>${c===undefined?'Left blank':`You chose ${L[c]}:`}</b> ${c===undefined?'':esc(q.opts[c])}</div><div class="r"><b>Correct ${L[q.a]}:</b> ${esc(q.opts[q.a])}</div><div class="why"><b>Why</b><p>${esc(q.why)}</p>${alt(q)}</div></article>`}
let mf={t:'',k:'fix'};
function miss(){const all=Q.filter(q=>S.h[q.id]&&S.h[q.id].w),l=all.filter(q=>(!mf.t||q.topic===mf.t)&&(mf.k==='all'||!S.h[q.id].ok)).sort((a,b)=>S.h[b.id].t-S.h[a.id].t),fix=all.filter(q=>!S.h[q.id].ok).length;
 m.innerHTML=`<h1>Mistakes</h1><p>${fix} still to fix, ${all.length-fix} fixed. A question moves to fixed once you answer it right.</p><div class="row"><label>Show<select id="k"><option value="fix">Still to fix</option><option value="all"${mf.k==='all'?' selected':''}>Every question I ever missed</option></select></label><label>Topic<select id="t"><option value="">All topics</option>${topics.map(t=>`<option${mf.t===t?' selected':''}>${esc(t)}</option>`).join('')}</select></label>${l.length?'<button class="btn p" id="re">Retry these</button>':''}</div>${l.map(q=>missCard(q,S.h[q.id].c)).join('')||'<p class="mute">Nothing here yet. Questions you miss will show up with the reasoning.</p>'}`;
 m.querySelector('#k').onchange=e=>{mf.k=e.target.value;miss()};m.querySelector('#t').onchange=e=>{mf.t=e.target.value;miss()};
 const r=m.querySelector('#re');if(r){
  const left=l.filter(q=>!S.h[q.id].ok).length;r.textContent=`Retry ${left} still to fix`;r.disabled=!left;
  r.onclick=()=>start({topic:mf.t,exam:'',status:'miss'})
 }}

const V={home,practice,mock,miss};let view='home';
function show(v){view=v;document.querySelectorAll('nav button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));V[v]();scrollTo(0,0)}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(b.dataset.v));
addEventListener('keydown',e=>{if(e.repeat&&e.key==='Enter'){e.preventDefault();return}if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||/SELECT|INPUT/.test(e.target.tagName))return;if(view==="practice"&&e.key==="Enter"&&S.p?.c!=null&&e.target===document.body){e.preventDefault();next();return}const i=L.indexOf(e.key.toUpperCase());if(e.key.length===1&&i>=0&&i<4){if(view==='practice')pick(i);else if(view==='mock')mpick(i)}});
if(Q.length&&byId.size===Q.length)show('home');else {
 document.querySelectorAll('nav button').forEach(b=>b.disabled=true);
 m.innerHTML='<h1>Questions did not load</h1><p>Reload the page to try again.</p>';
}
