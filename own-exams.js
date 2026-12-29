'use strict';
// The "Your exams" page: reads practice exam PDFs the visitor already has. The files stay on the visitor's device.
let ownReport=[],ownBusy=false;
const isBuiltIn=s=>s[0]==='Original practice';
const mine=()=>Q.filter(q=>q.src.some(s=>!isBuiltIn(s)));
V.own=()=>{const list=[...new Set(Q.flatMap(q=>q.src.filter(s=>!isBuiltIn(s)).map(s=>s[0])))];
 m.innerHTML=`<h1>Your exams</h1><p>Have DECA finance practice exams with answer keys? Add the PDFs and their questions join your practice, mistakes and mock exams. <b>The files are read on this device and are never uploaded.</b></p>
 <div class="q" id="drop"><div class="row" style="margin-top:0"><button class="btn p" id="pick">Choose PDFs</button><span class="mute">or drop them here. You can add several at once.</span></div><input type="file" id="pdfs" accept="application/pdf,.pdf" multiple hidden><p id="ownsay" role="status" class="mute" style="margin-bottom:0"></p></div>
 ${ownReport.length?`<h2>What happened</h2><ul>${ownReport.map(r=>`<li class="${r.ok?'r':'w'}">${esc(r.ok&&r.exam?r.msg:`${r.name}: ${r.msg}`)}</li>`).join('')}</ul>`:''}
 <h2>Exams you added</h2>${list.length?`<p>${mine().length} questions from ${list.length} exam${list.length>1?'s':''}.</p><ul>${list.map(e=>`<li>${esc(e)}</li>`).join('')}</ul><button class="btn" id="own0">Remove all my exams</button>`:'<p class="mute">None yet.</p>'}
 <h2>Good to know</h2><ul><li>Use text PDFs in the standard 100-question format with the answer key and reasoning. Scanned pages will not work.</li><li>Every answer is checked against the key's own reasoning. If any question cannot be read cleanly, that exam is left out and you are told.</li><li>Practice exams are usually copyrighted. Add only copies you are allowed to have, and keep them to yourself.</li><li>Clearing this browser's data removes your exams. Your progress backup does not include them, so keep the PDFs.</li></ul>`;
 const inp=m.querySelector('#pdfs'),drop=m.querySelector('#drop');m.querySelector('#pick').onclick=()=>inp.click();inp.onchange=()=>addExams([...inp.files]);
 drop.ondragover=e=>{e.preventDefault();drop.style.borderColor='var(--acc)'};drop.ondragleave=()=>drop.style.borderColor='';drop.ondrop=e=>{e.preventDefault();drop.style.borderColor='';addExams([...e.dataTransfer.files])};
 const z=m.querySelector('#own0');if(z)z.onclick=async()=>{if(!confirm('Remove every exam you added? Your answers stay saved and come back if you add the same PDFs again.'))return;try{await OwnStore.clear();reopen([])}catch{alert('This browser could not remove them. Try again.')}}};
const reopen=r=>{sessionStorage.setItem('own-report',JSON.stringify(r));location.reload()};
async function addExams(files){if(ownBusy||!files.length)return;ownBusy=true;const say=t=>{const e=document.getElementById('ownsay');if(e)e.textContent=t};
 try{const data=[];for(const f of files)data.push({name:f.name,data:f.size>40e6?{length:f.size}:new Uint8Array(await f.arrayBuffer())});
  const{bank,report}=await ExamReader.read(data,Q,say);if(report.some(r=>r.exam)){await OwnStore.set(bank.filter(q=>q.src.some(s=>!isBuiltIn(s))));reopen(report)}else{ownReport=report;show('own')}
 }catch(e){say(e&&e.name==='QuotaExceededError'?'This browser is out of storage space, so nothing was added.':'Something went wrong, so nothing was added. Try one PDF at a time.')}finally{ownBusy=false}}
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>e.preventDefault());
{const r=sessionStorage.getItem('own-report');if(r){sessionStorage.removeItem('own-report');try{ownReport=JSON.parse(r)}catch{}show('own')}else if(window.ownFailed)notice('This browser is not letting the site keep added exams. The built-in questions still work.')}
document.documentElement.dataset.ready='1';
