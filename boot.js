'use strict';
// Exams a visitor adds are kept in this browser's own database (IndexedDB) and joined to the built-in questions here.
const OwnStore={
 open(){return new Promise((ok,no)=>{const r=indexedDB.open('finance-own-exams',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})},
 async run(mode,f){const db=await this.open();try{return await new Promise((ok,no)=>{const t=db.transaction('kv',mode),r=f(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{db.close()}},
 get(){return this.run('readonly',s=>s.get('bank'))},set(v){return this.run('readwrite',s=>s.put(v,'bank'))},clear(){return this.run('readwrite',s=>s.clear())}};
const BUILTIN=window.QUESTIONS;
(async()=>{let own=null;window.ownFailed=false;
 const good=q=>q&&/^[a-f0-9]{10}$/.test(q.id)&&typeof q.stem==='string'&&typeof q.why==='string'&&typeof q.topic==='string'&&Array.isArray(q.opts)&&q.opts.length===4&&q.opts.every(o=>typeof o==='string')&&[0,1,2,3].includes(q.a)&&Array.isArray(q.src)&&q.src.length&&q.src.every(s=>Array.isArray(s)&&typeof s[0]==='string'&&Number.isInteger(s[1]))&&(q.alt===undefined||Array.isArray(q.alt)&&q.alt.every(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isInteger(x[1])&&typeof x[2]==='string'));
 try{own=await OwnStore.get()}catch{window.ownFailed=true}
 // the built-in questions always come from this version of the site; only the visitor's own additions come from storage
 const ids=new Set(BUILTIN.map(q=>q.id)),extra=[],more=new Map();
 for(const q of Array.isArray(own)?own:[])if(good(q)){if(ids.has(q.id))more.set(q.id,q.src);else{ids.add(q.id);extra.push(q)}}
 window.QUESTIONS=BUILTIN.map(q=>more.has(q.id)?{...q,src:[...q.src,...more.get(q.id).filter(s=>!q.src.some(t=>t[0]===s[0]&&t[1]===s[1]))]}:q).concat(extra);
 for(const f of['app.js','own-exams.js'])await new Promise((ok,no)=>{const s=document.createElement('script');s.src=f;s.onload=ok;s.onerror=no;document.body.append(s)});
})();
