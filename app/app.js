/* Sharp app. Plain JS, no build step. Works on the web (getsharpapp.com/app/) and inside Capacitor. */
{
const C=window.SHARP_CONFIG||{};
const NATIVE=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());
const LIBP=C.LIB||(NATIVE?"library/":"../library/");
const ONLINE=!!(C.SUPABASE_URL&&C.SUPABASE_ANON_KEY);
const FREE=C.FREE||{books:["phy-11"],uploads:1,cards:30};
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const okId=s=>typeof s==="string"&&/^[a-z0-9:-]{1,80}$/.test(s);
const pad2=n=>String(n).padStart(2,"0");
const ymd=(d=new Date())=>d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate());
const addDays=(s,n)=>{const [y,m,d]=s.split("-").map(Number);return ymd(new Date(y,m-1,d+n))};
const now=()=>Date.now();
const fmtN=n=>Math.round(n).toLocaleString("en-IN");
function hash(s){let h=0;for(let k=0;k<s.length;k++)h=(h*31+s.charCodeAt(k))|0;return (h>>>0).toString(36)}
function rid(){return Math.random().toString(36).slice(2,10)+now().toString(36).slice(-4)}

/* ---------- icons ---------- */
const P={home:'<path d="M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4z"/>',lib:'<path d="M5 4v16M9.5 4v16M14 5l4.5 15"/><path d="M3 20h18"/>',cards:'<rect x="4" y="7" width="13" height="13" rx="2.5"/><path d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"/>',user:'<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5"/>',
 back:'<path d="m14.5 6-6 6 6 6"/>',next:'<path d="m9.5 6 6 6-6 6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m5.5 12.5 4.5 4.5 8.5-9.5"/>',play:'<path d="M8 5.5v13l10.5-6.5z"/>',pause:'<path d="M8.5 5.5v13M15.5 5.5v13"/>',
 minus:'<path d="M6 12h12"/>',plus:'<path d="M12 6v12M6 12h12"/>',search:'<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',sliders:'<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
 lock:'<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
 flame:'<path d="M12 3.5c.6 3.2 4.5 5 4.5 9.6A4.5 4.5 0 0 1 12 17.6a4.5 4.5 0 0 1-4.5-4.5c0-1.7.8-2.9 1.8-3.9.2 1.3.9 2.1 1.7 2.3-.4-2.9.2-5.8 1-8z"/><path d="M8 20.5h8"/>',
 restore:'<path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4"/><path d="M4 4.5V8h3.5"/>',out:'<path d="M14 4.5H6.5v15H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5"/>',rew:'<path d="M11 7 6 12l5 5M18 7l-5 5 5 5"/>',fwd:'<path d="m13 7 5 5-5 5M6 7l5 5-5 5"/>',
 file:'<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M9.5 12h6M9.5 15h6M9.5 18h4"/>',trash:'<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'};
const ic=(n,cl="")=>'<svg class="ic '+cl+'" viewBox="0 0 24 24" aria-hidden="true">'+(P[n]||"")+'</svg>';
const GL={Physics:'<path d="M14 46 46 14"/><path d="M38 14h8v8"/><circle cx="22" cy="38" r="3"/><path d="M12 52h40" stroke-dasharray="2 3"/>',
 Chemistry:'<path d="M32 10 50 20.5v21L32 52 14 41.5v-21z"/><path d="M32 18 43 24.5v13L32 44 21 37.5v-13z"/>',
 Biology:'<path d="M20 10c0 14 24 14 24 22S20 40 20 54"/><path d="M44 10c0 14-24 14-24 22s24 8 24 22"/><path d="M24 18h16M24 46h16M27 32h10"/>',
 Maths:'<path d="M10 42c6-20 12-20 18 0s12 20 18 0"/><path d="M8 32h48M32 8v48"/>',
 Upload:'<path d="M18 8h20l10 10v38H18z"/><path d="M38 8v10h10M24 30h18M24 37h18M24 44h12"/>'};
const glyph=s=>'<svg class="cover-glyph" viewBox="0 0 64 64" aria-hidden="true">'+(GL[s]||GL.Upload)+'</svg>';

/* ---------- local state ---------- */
const KEY="sharp-app-v1";
const DEF={v:1,profile:{name:"",social:"",plan:"free",email:""},settings:{theme:"system",wpm:300,chunk:1,goal:20,font:"M"},progress:{},days:{},cards:{},uploads:[],last:"",dirty:{p:{},d:{},c:{},prof:false}};
function loadState(){let s={};try{s=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){}
  const o=Object.assign({},DEF,s);for(const k of ["profile","settings","dirty"])o[k]=Object.assign({},DEF[k],s[k]||{});
  for(const k of ["progress","days","cards"])if(!o[k]||typeof o[k]!=="object")o[k]={};if(!Array.isArray(o.uploads))o.uploads=[];
  for(const k of ["p","d","c"])if(!o.dirty[k]||typeof o.dirty[k]!=="object")o.dirty[k]={};return o}
let S=loadState();
let saveT=null;
function save(){clearTimeout(saveT);saveT=setTimeout(saveNow,250)}
function saveNow(){clearTimeout(saveT);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function setTheme(){const m=S.settings.theme;const t=m==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):m;document.documentElement.dataset.theme=t;
  const mt=document.querySelector('meta[name=theme-color]');if(mt)mt.content=t==="dark"?"#0e0e0d":"#f1efea"}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",setTheme);setTheme();
/* native shell (Capacitor): status bar follows the theme, Android back button walks back */
const NP=NATIVE&&window.Capacitor.Plugins||{};
function nativeBar(){try{NP.StatusBar&&NP.StatusBar.setStyle({style:document.documentElement.dataset.theme==="dark"?"DARK":"LIGHT"})}catch(e){}}
if(NATIVE){new MutationObserver(nativeBar).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]});nativeBar();
  try{NP.App&&NP.App.addListener("backButton",()=>{const h=location.hash;if(!h||h==="#home"||h==="#signin")NP.App.exitApp();else history.back()})}catch(e){}
  try{NP.App&&NP.App.addListener("appStateChange",st=>{if(!st.isActive){saveNow()}})}catch(e){}}

/* uploads text lives in IndexedDB (can be large) */
const IDB={db:null,open(){return this.db||(this.db=new Promise((ok,no)=>{const r=indexedDB.open("sharp",1);r.onupgradeneeded=()=>r.result.createObjectStore("up");r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))},
 async op(mode,fn){const db=await this.open();return new Promise((ok,no)=>{const t=db.transaction("up",mode),st=t.objectStore("up"),r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error)})},
 get(k){return this.op("readonly",s=>s.get(k))},put(k,v){return this.op("readwrite",s=>s.put(v,k))},del(k){return this.op("readwrite",s=>s.delete(k))}};

/* ---------- days, streak ---------- */
function day(d=ymd()){return S.days[d]||(S.days[d]={s:0,w:0,c:0,at:0})}
function touchDay(d=ymd()){S.days[d].at=now();S.dirty.d[d]=1;save();queueSync()}
const active=d=>{const x=S.days[d];return !!x&&(x.s>=60||x.c>=5)};
function streak(){let d=ymd(),n=0;if(!active(d))d=addDays(d,-1);while(active(d)){n++;d=addDays(d,-1)}return n}
function bestStreak(){const ks=Object.keys(S.days).filter(active).sort();let best=0,run=0,prev="";for(const k of ks){run=prev&&addDays(prev,1)===k?run+1:1;best=Math.max(best,run);prev=k}return best}

/* ---------- library ---------- */
const SUB=["Physics","Chemistry","Biology","Maths"],CODE={Physics:"phy",Chemistry:"che",Biology:"bio",Maths:"mat"};
const COURSES=[["all","All"],["jee","JEE"],["neet","NEET"],["c11","Class 11"],["c12","Class 12"],["up","My uploads"]];
const inCourse=(b,c)=>c==="all"?true:c==="up"?b.up:c==="jee"?!b.up&&b.s!=="Biology":c==="neet"?!b.up&&b.s!=="Maths":c==="c11"?b.c===11:c==="c12"?b.c===12:true;
let LIB=null,LIBP_=null,BOOKS={};
async function getJ(u){const r=await fetch(u);if(!r.ok)throw new Error("http "+r.status);return r.json()}
function libIndex(){return LIBP_||(LIBP_=getJ(LIBP+"index.json").then(d=>{LIB=(d&&d.chapters||[]).filter(c=>c&&okId(c.id));buildBooks();return LIB}).catch(e=>{LIBP_=null;throw e}))}
const UPW=3000;
function buildBooks(){const B={};for(const c of LIB||[]){const id=CODE[c.s]+"-"+c.c;if(!CODE[c.s])continue;const b=B[id]||(B[id]={id,s:c.s,c:+c.c,t:c.s+" Class "+c.c,ch:[]});
    b.ch.push({id:c.id,t:c.t,n:c.n,w:c.w||700,os:c.k==="os"})}
  for(const b of Object.values(B))b.ch.sort((x,y)=>(x.os-y.os)||(x.n-y.n));
  S.uploads.forEach((u,k)=>{const parts=Math.max(1,Math.ceil(u.w/UPW)),ch=[];for(let p=0;p<parts;p++)ch.push({id:"up:"+u.id+":"+p,t:parts>1?"Part "+(p+1):u.t,n:p+1,w:Math.min(UPW,u.w-p*UPW)});
    B["up-"+u.id]={id:"up-"+u.id,s:"Upload",c:0,t:u.t,ch,up:true,k}});
  BOOKS=B}
const bookOf=itemId=>Object.values(BOOKS).find(b=>b.ch.some(c=>c.id===itemId));
function chProg(c){const p=S.progress[c.id];if(!p)return 0;const n=p.n||c.w;return n>1?Math.min(1,p.p/(n-1)):0}
function bookProg(b){let tw=0,rw=0;for(const c of b.ch){tw+=c.w;rw+=c.w*chProg(c)}return tw?rw/tw:0}
function minsLeft(b){let w=0;for(const c of b.ch)w+=c.w*(1-chProg(c));return Math.max(0,Math.round(w*1.25/S.settings.wpm))}
const isPaid=()=>!ONLINE||S.profile.plan==="lifetime";
function canOpen(b){if(isPaid())return true;if(b.up)return b.k<FREE.uploads;return FREE.books.includes(b.id)}

/* chapter text */
const got={};
async function chapter(id){if(got[id])return got[id];
  if(id.startsWith("up:")){const [,u,p]=id.split(":"),t=await IDB.get(u);if(typeof t!=="string")throw new Error("missing");const w=t.split(/\s+/);const m=S.uploads.find(x=>x.id===u);return got[id]={t:m?m.t:"Upload",x:w.slice(+p*UPW,(+p+1)*UPW).join(" ")}}
  if(id.startsWith("os-"))return got[id]=await osChap(id);
  const d=await getJ(LIBP+id+".json");if(!d||typeof d.x!=="string")throw new Error("empty");return got[id]={t:d.t||"Chapter",x:d.x}}
async function osChap(id){const e=(LIB||[]).find(c=>c.id===id),b=e&&OSB[e.b];if(!b||!/^\d+$/.test(String(e.p)))throw new Error("os");
  const c=await getJ(b.u+"/wp-json/pressbooks/v2/chapters/"+e.p),x=osClean(c&&c.content&&c.content.rendered||"");if(x.split(" ").length<100)throw new Error("empty");
  return {t:e.t,x,a:"From "+b.n+" by OpenStax, Rice University ("+b.y+"), CC BY 4.0. Free at "+b.o+". Adapted by Sharp: figures, equations, tables and exercises removed.",l:String(c.link||"")}}
/* File readers and OpenStax fetch, copied from the homepage reader (index.html). */
const OSB={up1:{u:"https://pressbooks.online.ucf.edu/osuniversityphysics",n:"University Physics Volume 1",y:2016,o:"openstax.org/details/books/university-physics-volume-1"},
 up2:{u:"https://pressbooks.online.ucf.edu/osuniversityphysics2",n:"University Physics Volume 2",y:2016,o:"cnx.org/contents/7a0f9770-1c44-4acd-9920-1cd9a99f2a1e@16.7"},
 che:{u:"https://pressbooks.openedmb.ca/chemistry2e2019",n:"Chemistry 2e",y:2019,o:"openstax.org/details/books/chemistry-2e"},
 bio:{u:"https://bccampusbiology.pressbooks.tru.ca",n:"Biology 2e",y:2018,o:"cnx.org/contents/8d50a0af-948b-4204-a71d-4826cba765b8@14.24"}};
function osClean(html){const d=new DOMParser().parseFromString(html,"text/html");
  d.querySelectorAll("figure,.bc-figure,.wp-caption,table,math,script,style,.textbox,.interactive,.summary,.multiple-choice,.critical-thinking,.free-response,.review-questions,.exercises,.problems,.conceptual-questions,.key-equations,.glossary,img,sup,sub,.footnote,.MathJax,mjx-container").forEach(e=>e.remove());
  const out=[];d.querySelectorAll("h2,h3,h4,p,li").forEach(el=>{if(el.tagName!=="LI"&&el.closest("li"))return;let t=el.textContent.replace(/\s+/g," ");
    t=t.replace(/\((?:see |as shown in |as in )?(?:Figure|Table|Example|Equation)[^)]*\)/g,"").replace(/\s+([,.;:])/g,"$1").trim();const h=/^H/.test(el.tagName);
    if(!h&&t.split(" ").length<4)return;if(/[=<>^\\]|\b[a-z]\s*\/\s*[a-z]\b/.test(t))return;
    if(h){if(/^(learning objectives|check your understanding|example|strategy|solution|significance|link to learning|interactive)/i.test(t))return;t=t.replace(/\.$/,"")+"."}
    else t=(t.match(/[^.!?]+[.!?]+["”')]*|[^.!?]+$/g)||[t]).filter(x=>!/\b(Figure|Table|Example)\b/.test(x)).join(" ").trim();
    if(t)out.push(t)});
  let w=0;const keep=[];for(const t of out){const n=t.split(" ").length;if(w+n>2500&&w>400)break;keep.push(t);w+=n}
  return keep.join(" ").replace(/\u2014/g,", ").replace(/\u2013/g," to ").replace(/\s+/g," ").trim()}
let pdfReady=null;
function loadPdfJs(){return pdfReady||(pdfReady=new Promise((ok,no)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";ok(window.pdfjsLib)};s.onerror=()=>{pdfReady=null;no(new Error("load"))};document.head.appendChild(s)}))}
async function unzip(buf){const d=new DataView(buf),u8=new Uint8Array(buf),dec=new TextDecoder();let e=-1;for(let k=buf.byteLength-22;k>=Math.max(0,buf.byteLength-65557);k--)if(d.getUint32(k,true)===0x06054b50){e=k;break}if(e<0)throw new Error("zip");
  const n=d.getUint16(e+10,true),files={};let o=d.getUint32(e+16,true);
  for(let k=0;k<n;k++){if(d.getUint32(o,true)!==0x02014b50)break;const meth=d.getUint16(o+10,true),cs=d.getUint32(o+20,true),nl=d.getUint16(o+28,true),xl=d.getUint16(o+30,true),cl=d.getUint16(o+32,true),lo=d.getUint32(o+42,true);files[dec.decode(u8.subarray(o+46,o+46+nl))]={meth,cs,lo};o+=46+nl+xl+cl}
  return async name=>{const f=files[name];if(!f)return null;const s=f.lo+30+d.getUint16(f.lo+26,true)+d.getUint16(f.lo+28,true),raw=u8.subarray(s,s+f.cs);if(f.meth===0)return dec.decode(raw);if(f.meth!==8)throw new Error("method");
    const st=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));return dec.decode(await new Response(st).arrayBuffer())}}
function xml(s,html){const p=new DOMParser();let doc=p.parseFromString(s,html?"application/xhtml+xml":"application/xml");if(doc.querySelector("parsererror"))doc=p.parseFromString(s,"text/html");return doc}
async function readEpub(buf,m){if(!window.DecompressionStream)throw new Error("old");const get=await unzip(buf);const con=await get("META-INF/container.xml");if(!con)throw new Error("epub");
  const opfPath=xml(con).querySelector("rootfile").getAttribute("full-path"),opf=xml(await get(opfPath)),at=(h,b)=>decodeURIComponent(new URL(h,"http://e/"+b).pathname.slice(1));
  const man={};opf.querySelectorAll("manifest > item").forEach(it=>man[it.getAttribute("id")]=it);const t=(opf.getElementsByTagNameNS("*","title")[0]||{}).textContent||"";
  const spine=[...opf.querySelectorAll("spine > itemref")].filter(r=>r.getAttribute("linear")!=="no").map(r=>man[r.getAttribute("idref")]).filter(Boolean);let x="";
  for(let k=0;k<spine.length;k++){m.textContent="Reading EPUB... part "+(k+1)+" of "+spine.length;const s=await get(at(spine[k].getAttribute("href"),opfPath));if(!s)continue;const doc=xml(s,true),b=doc.body||doc.documentElement;if(!b)continue;
    b.querySelectorAll("script,style").forEach(el=>el.remove());b.querySelectorAll("p,div,br,li,tr,td,th,h1,h2,h3,h4,h5,h6,section,blockquote,dt,dd,figcaption").forEach(el=>el.append(" "));x+=b.textContent+"\n"}
  return {t:t.trim(),x}}

/* ---------- accounts and sync (Supabase) ---------- */
let sb=null,user=null,syncT=null,syncing=false;
function loadScript(src){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("load "+src));document.head.appendChild(s)})}
async function initAuth(){if(!ONLINE)return;
  if(!window.supabase)await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js");
  sb=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const {data}=await sb.auth.getSession();user=data.session&&data.session.user||null;
  sb.auth.onAuthStateChange((ev,ses)=>{const was=user&&user.id;user=ses&&ses.user||null;if(user&&user.id!==was){S.profile.email=user.email||"";pull().then(route)}if(!user&&was){route()}});
  if(user){S.profile.email=user.email||"";pull()}}
function queueSync(){if(!sb||!user)return;clearTimeout(syncT);syncT=setTimeout(push,3000)}
async function pull(){if(!sb||!user)return;try{
  const uid=user.id;
  const [pr,pg,dy,cd]=await Promise.all([sb.from("profiles").select("*").eq("id",uid).maybeSingle(),sb.from("progress").select("*").eq("user_id",uid),sb.from("days").select("*").eq("user_id",uid),sb.from("cards").select("*").eq("user_id",uid)]);
  if(pr.data){const p=pr.data;S.profile.plan=p.plan||"free";S.profile.paid_at=p.paid_at||null;
    if(!S.dirty.prof){S.profile.name=p.name||"";S.profile.social=p.social||"";if(p.settings&&typeof p.settings==="object")Object.assign(S.settings,p.settings);setTheme()}}
  for(const r of pg.data||[]){const l=S.progress[r.item_id],at=Date.parse(r.updated_at)||0;if(!l||l.at<at){S.progress[r.item_id]={p:r.pos,n:r.total,at};delete S.dirty.p[r.item_id]}}
  for(const r of dy.data||[]){const l=day(r.day);l.s=Math.max(l.s,r.secs);l.w=Math.max(l.w,r.words);l.c=Math.max(l.c,r.cards)}
  for(const r of cd.data||[]){const l=S.cards[r.id],at=Date.parse(r.updated_at)||0;if(!l||l.at<at){S.cards[r.id]={id:r.id,deck:r.deck,src:r.src,q:r.q,a:r.a,due:r.due,ivl:r.ivl,reps:r.reps,del:r.deleted,at};delete S.dirty.c[r.id]}}
  saveNow();await push()}catch(e){console.warn("pull",e)}}
async function push(){if(!sb||!user||syncing)return;syncing=true;try{const uid=user.id,ts=x=>new Date(x||now()).toISOString();
  const pk=Object.keys(S.dirty.p),dk=Object.keys(S.dirty.d),ck=Object.keys(S.dirty.c);
  if(S.dirty.prof){const {error}=await sb.from("profiles").update({name:S.profile.name.slice(0,80),social:S.profile.social.slice(0,200),settings:S.settings}).eq("id",uid);if(!error)S.dirty.prof=false}
  if(pk.length){const rows=pk.filter(k=>S.progress[k]).map(k=>({user_id:uid,item_id:k,pos:S.progress[k].p|0,total:S.progress[k].n|0,updated_at:ts(S.progress[k].at)}));const {error}=await sb.from("progress").upsert(rows);if(!error)pk.forEach(k=>delete S.dirty.p[k])}
  if(dk.length){const rows=dk.filter(k=>S.days[k]).map(k=>({user_id:uid,day:k,secs:Math.round(S.days[k].s),words:S.days[k].w|0,cards:S.days[k].c|0}));const {error}=await sb.from("days").upsert(rows);if(!error)dk.forEach(k=>delete S.dirty.d[k])}
  if(ck.length){const rows=ck.filter(k=>S.cards[k]).map(k=>{const c=S.cards[k];return {user_id:uid,id:k,deck:c.deck,src:c.src||"",q:c.q,a:c.a,due:c.due,ivl:c.ivl|0,reps:c.reps|0,deleted:!!c.del,updated_at:ts(c.at)}});
    for(let i=0;i<rows.length;i+=200){const {error}=await sb.from("cards").upsert(rows.slice(i,i+200));if(error)throw error}ck.forEach(k=>delete S.dirty.c[k])}
  saveNow()}catch(e){console.warn("push",e)}finally{syncing=false}}
document.addEventListener("visibilitychange",()=>{if(document.hidden){saveNow();push()}else pull()});

/* ---------- payment (web only) ---------- */
async function buy(btn,msg){if(NATIVE)return;if(!sb||!user){location.hash="#signin";return}
  btn.disabled=true;msg.textContent="Opening checkout...";
  try{if(!window.Razorpay)await loadScript("https://checkout.razorpay.com/v1/checkout.js");
    const {data,error}=await sb.functions.invoke("pay",{body:{action:"order"}});if(error||!data||!data.order_id)throw new Error("order");
    const rz=new window.Razorpay({key:data.key||C.RAZORPAY_KEY_ID,order_id:data.order_id,amount:data.amount,currency:"INR",name:"Sharp",description:"Sharp Lifetime",prefill:{email:user.email||""},theme:{color:"#151514"},
      modal:{ondismiss:()=>{btn.disabled=false;msg.textContent=""}},
      handler:async r=>{msg.textContent="Confirming payment...";const v=await sb.functions.invoke("pay",{body:Object.assign({action:"verify"},r)});
        if(v.error||!v.data||!v.data.ok){btn.disabled=false;msg.textContent="We could not confirm the payment yet. If money left your account, press Restore purchase in a minute.";return}
        S.profile.plan="lifetime";S.profile.paid_at=new Date().toISOString();saveNow();toast("Lifetime unlocked. Thank you.");location.hash="#home"}});
    rz.on("payment.failed",()=>{btn.disabled=false;msg.textContent="The payment did not go through. No money was taken. Try again."});rz.open()}
  catch(e){btn.disabled=false;msg.textContent="Checkout could not open. Check your connection and try again."}}

/* ---------- flashcards (rule-based, from the user's own text) ---------- */
const BL="____",GEN=new Set("result answer value quantity thing way idea reason process method part case example point rule number unit term word name type kind form effect change answer first second last next constant factor".split(" "));
function makeCards(text,deck,src){const out=[],seen=new Set();
  const sents=text.replace(/\s+/g," ").split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map(s=>s.trim()).filter(s=>/[.!?]$/.test(s));
  const add=(q,a)=>{a=a.replace(/^(the|a|an)\s+/i,"").replace(/[.,;:]+$/,"").trim();if(!a||a.split(" ").length>4||q.length<25||q.length>170)return;if(q.startsWith(BL)&&q.split(" ").length<7)return;if(/^(its|it|here|this|these|those|they|he|she|there|such)\b/i.test(q)||/\b(the opposite|the same|above|below|former|latter)\b/i.test(a+" "+q))return;if(/\b(power|times|of|and|or|to)$/i.test(a))return;const k=q.toLowerCase();if(seen.has(k))return;seen.add(k);out.push({q,a})};
  for(const s of sents){const n=s.split(" ").length;if(n<6||n>40||/[=<>^\\]/.test(s))continue;let m;
    if(m=s.match(/^(.{8,}?)\b(is called|are called|is known as|are known as|is termed|are termed|is named)\s+(?:the |a |an )?([^,;]+?)[.!?]$/i)){add(m[1]+m[2]+" "+BL+".",m[3]);continue}
    if(m=s.match(/^(.*\bSI unit of [^,]+? is) (?:the )?([a-z][a-z\- ]{1,30}?)(?: \(.*\))?[.,]/i)){add(m[1]+" "+BL+".",m[2]);continue}
    if(m=s.match(/^(.{6,}?)\b(equals|is equal to|is proportional to|is inversely proportional to)\s+([^,;]+?)[.!?]$/i)){add(m[1]+m[2]+" "+BL+".",m[3]);continue}
    if(m=s.match(/^((?:The |A |An )?[A-Za-z][\w\-']*(?: [\w\-']+){0,3}) (is|are) ((?:the|a|an|defined as) .{12,})$/)){const subj=m[1],pred=m[3],core=subj.replace(/^(the|a|an) /i,"").toLowerCase();if(/^(this|that|it|its|their|his|her|our|they|there|these|those|he|she|one|each|which|what|such|another|other)\b/i.test(subj)||GEN.has(core)||/^the same\b|, and |, but /i.test(pred))continue;add(BL+" "+m[2]+" "+pred,subj)}}
  return out.slice(0,6).map(c=>({id:hash(deck+"|"+c.q),deck,src,q:c.q,a:c.a,due:ymd(),ivl:0,reps:0,at:now()}))}
const liveCards=()=>Object.values(S.cards).filter(c=>!c.del);
const dueCards=(deck)=>liveCards().filter(c=>(!deck||c.deck===deck)&&c.due<=ymd());
async function genForBook(b,msgEl){if(!canOpen(b)){goUnlock();return 0}let made=0,have=liveCards().length;
  for(let k=0;k<b.ch.length;k++){const c=b.ch[k];if(msgEl)msgEl.textContent="Reading chapter "+(k+1)+" of "+b.ch.length+"...";
    let t;try{t=await chapter(c.id)}catch(e){continue}
    for(const card of makeCards(t.x,b.id,c.id)){if(S.cards[card.id])continue;if(!isPaid()&&have>=FREE.cards)break;S.cards[card.id]=card;S.dirty.c[card.id]=1;made++;have++}}
  save();queueSync();return made}
function grade(c,ok){const t=ymd();if(ok){c.ivl=c.ivl<1?1:c.ivl<3?3:Math.round(c.ivl*2.5);c.reps++;c.due=addDays(t,c.ivl)}else{c.ivl=0;c.due=t}c.at=now();S.dirty.c[c.id]=1;day().c++;touchDay()}
const cloze=(q,a)=>esc(q).replace(BL,a==null?'<span class="cloze" aria-label="blank"></span>':'<span class="cloze cloze--a">'+esc(a)+'</span>');

/* ---------- reader engine (same timing as the homepage reader) ---------- */
const mult=w=>{let m=1;if(/[.!?]["')]?$/.test(w))m=2;else if(/[,;:]$/.test(w))m=1.5;if(w.length>8)m*=1.2;return m};
const pv=n=>n<=1?0:n<=5?1:n<=9?2:n<=13?3:4;
const R={words:[],i:0,on:false,tm:null,id:"",lastT:0,saveT:0};
function rShow(){const W=$("rw");if(!W)return;const n=S.settings.chunk||1,w=R.words.slice(R.i,R.i+n).join(" ");
  if(n===1){const p=pv(w.length);W.children[0].textContent=w.slice(0,p);W.children[1].textContent=w.charAt(p);W.children[2].textContent=w.slice(p+1)}
  else{W.children[0].textContent="";W.children[1].textContent="";W.children[2].textContent="";W.children[1].textContent=w}
  const a=Math.max(0,R.i-7),b=Math.min(R.words.length,R.i+n+7);$("rctx").innerHTML=esc(R.words.slice(a,R.i).join(" "))+" <b>"+esc(w)+"</b> "+esc(R.words.slice(R.i+n,b).join(" "));
  const pc=R.words.length>1?Math.round(R.i/(R.words.length-1)*100):0;$("rbar").style.width=pc+"%";$("rpct").textContent=pc+"%";
  const left=R.words.slice(R.i).reduce((s,x)=>s+mult(x),0)*60/S.settings.wpm/n;$("rleft").textContent=left<60?Math.max(5,Math.round(left/5)*5)+" sec left":Math.round(left/60)+" min left"}
function rTick(){if(!R.on)return;const t=now(),dt=Math.min(3000,t-R.lastT);R.lastT=t;const d=day();d.s+=dt/1000;
  rShow();const n=S.settings.chunk||1,chunk=R.words.slice(R.i,R.i+n);d.w+=chunk.length;
  if(R.i+n>=R.words.length){R.i=R.words.length-1;rStop();rEnd();return}
  R.i+=n;if(t-R.saveT>4000)rSave();R.tm=setTimeout(rTick,Math.max(...chunk.map(mult))*60000/S.settings.wpm*(n>1?n*.8:1))}
function rIcon(){const b=$("rplay");if(b){b.innerHTML=ic(R.on?"pause":"play");b.setAttribute("aria-label",R.on?"Pause":"Play")}}
function rPlay(){if(!R.words.length)return;if(R.i>=R.words.length-1)R.i=0;R.on=true;R.lastT=now();$("rend").hidden=true;rIcon();rTick()}
function rStop(){if(!R.on)return;R.on=false;clearTimeout(R.tm);rIcon();rSave()}
function rSave(){if(!R.id)return;R.saveT=now();S.progress[R.id]={p:R.i,n:R.words.length,at:now()};S.dirty.p[R.id]=1;S.last=R.id;touchDay()}
function rEnd(){const e=$("rend");if(e)e.hidden=false}

/* ---------- shell ---------- */
const NAV=[["home","Home","home"],["library","Library","lib"],["cards","Flashcards","cards"],["profile","Profile","user"]];
function shell(cur,bare){const a=$("app");a.classList.toggle("is-bare",!!bare);
  $("tabbar").innerHTML=NAV.map(([h,t,i])=>'<a href="#'+h+'" class="tabbar__item'+(h===cur?' is-on" aria-current="page':"")+'">'+ic(i)+"<span>"+t+"</span></a>").join("");
  $("rail").innerHTML='<a class="rail__mark" href="#home" aria-label="Sharp home">S<i>.</i></a><div class="rail__nav">'+NAV.map(([h,t,i])=>'<a href="#'+h+'" class="rail__item'+(h===cur?' is-on" aria-current="page':"")+'">'+ic(i)+"<span>"+(t==="Flashcards"?"Cards":t)+"</span></a>").join("")+'</div><a href="#settings" class="rail__item rail__item--foot'+(cur==="settings"?" is-on":"")+'">'+ic("sliders")+'<span>Settings</span></a><a href="#profile" class="avatar avatar--sm" aria-label="Profile">'+esc(initial())+"</a>"}
const initial=()=>(S.profile.name||S.profile.email||"S").trim().charAt(0).toUpperCase()||"S";
function view(html,cls=""){const m=$("main");m.innerHTML='<div class="view '+cls+'">'+html+"</div>";window.scrollTo(0,0)}
let toastT=null;function toast(t){let e=$("toast");if(!e){e=document.createElement("div");e.id="toast";e.className="toast";e.setAttribute("role","status");document.body.appendChild(e)}e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,2800)}
function goUnlock(){if(NATIVE){toast("This book is part of Sharp Lifetime.");return}location.hash="#unlock"}
const bar=p=>'<div class="bar"><i style="width:'+Math.round(p*100)+'%"></i></div>';
function ring(p,sz=28){const r=sz/2-2,c=2*Math.PI*r;return '<svg class="ring" width="'+sz+'" height="'+sz+'" viewBox="0 0 '+sz+" "+sz+'" aria-hidden="true"><circle class="ring__track" cx="'+sz/2+'" cy="'+sz/2+'" r="'+r+'"/>'+(p>0.005?'<circle class="ring__fill" cx="'+sz/2+'" cy="'+sz/2+'" r="'+r+'" stroke-dasharray="'+(c*p).toFixed(1)+" "+c.toFixed(1)+'" transform="rotate(-90 '+sz/2+" "+sz/2+')"/>':'')+'</svg>'}
function hello(){const h=new Date().getHours();return h<5?"Good night":h<12?"Good morning":h<17?"Good afternoon":"Good evening"}
const dateLabel=()=>new Date().toLocaleDateString("en-IN",{weekday:"short",day:"2-digit",month:"short"});
function bookCard(b,k){const p=bookProg(b),lock=!canOpen(b);
  return '<button class="book" data-book="'+esc(b.id)+'"><span class="book__cover crop">'+'<span class="label book__idx">'+(b.up?"U":b.s.charAt(0))+pad2(k+1)+"</span>"+glyph(b.up?"Upload":b.s)+"</span>"+
   '<span class="book__title">'+esc(b.up?b.t:b.s+(b.c===11?" Part I":" Part II"))+'</span><span class="book__meta"><span class="label">'+(b.up?"Upload":"Class "+b.c)+'</span><span class="label">'+(lock?ic("lock","lock"):Math.round(p*100)+"%")+"</span></span>"+bar(p).replace("bar","bar bar--thin")+"</button>"}
function weekStrip(){const t=ymd(),d=new Date(),dow=(d.getDay()+6)%7,mon=addDays(t,-dow),L="MTWTFSS";let h='<div class="week">';
  for(let k=0;k<7;k++){const ds=addDays(mon,k),done=active(ds),today=ds===t;h+='<div class="week__day'+(done?" is-done":"")+(today&&!done?" is-today":"")+'"><span class="label">'+L[k]+'</span><span class="week__dot">'+(done?ic("check"):"")+"</span></div>"}return h+"</div>"}
let course="all";try{course=localStorage.getItem("sharp-course")||"all"}catch(e){}
function shelves(q){const list=Object.values(BOOKS).filter(b=>inCourse(b,course));let h="";
  const groups=course==="up"?[["Upload","My uploads"]]:SUB.map(s=>[s,s]).concat([["Upload","My uploads"]]);
  for(const [s,t] of groups){const bs=list.filter(b=>(b.up?"Upload":b.s)===s).sort((a,b)=>a.c-b.c);if(!bs.length&&s!=="Upload")continue;if(s==="Upload"&&course!=="all"&&course!=="up")continue;
    h+='<section class="shelf"><div class="shelf__head"><h2 class="shelf__title">'+t+'</h2><span class="label">'+pad2(bs.length)+(bs.length===1?" book":" books")+'</span></div><div class="shelf__row">'+bs.map(bookCard).join("")+
      (s==="Upload"?'<a class="book book--add" href="#library"><span class="book__cover crop">'+ic("plus")+'</span><span class="book__title">Add your own</span><span class="book__meta"><span class="label">PDF, EPUB, text</span></span></a>':"")+"</div></section>"}
  return h}
function searchRes(q){q=q.trim().toLowerCase();if(!q)return "";const rows=[];
  for(const b of Object.values(BOOKS)){if(b.t.toLowerCase().includes(q))rows.push({h:"#book/"+b.id,t:b.t,s:Math.round(bookProg(b)*100)+"% read",l:b.up?"Upload":b.s});
    for(const c of b.ch)if(c.t.toLowerCase().includes(q))rows.push({h:"#read/"+c.id,t:c.t,s:b.t+(c.os?" · OpenStax":""),l:pad2(c.n)})}
  if(!rows.length)return '<p class="empty">Nothing matches "'+esc(q)+'".</p>';
  return '<ul class="list results card">'+rows.slice(0,40).map(r=>'<li><a class="list__item" href="'+r.h+'"><span class="list__idx label">'+esc(r.l).slice(0,4)+'</span><span class="list__body"><span class="list__title">'+esc(r.t)+'</span><span class="list__sub">'+esc(r.s)+"</span></span>"+ic("next","ic--dim")+"</a></li>").join("")+"</ul>"}
function chipsH(){return '<div class="chips" role="group" aria-label="Course">'+COURSES.map(([k,t])=>'<button class="chip'+(k===course?" is-on":"")+'" data-course="'+k+'" aria-pressed="'+(k===course)+'">'+t+"</button>").join("")+"</div>"}

function vHome(){shell("home");const last=S.last&&bookOf(S.last),lc=last&&last.ch.find(c=>c.id===S.last),due=dueCards().length,st=streak(),best=bestStreak(),decks=new Set(liveCards().map(c=>c.deck)).size;
  const cont=lc?'<div class="card crop continue"><div class="card__head"><span class="label">Continue reading</span><span class="label">'+esc(last.up?"U":last.s.charAt(0))+pad2(lc.n)+'</span></div><div class="stack-4"><h2 class="title">'+esc(lc.t)+'</h2><p class="sub">'+esc(last.t)+(last.up?"":", chapter "+lc.n)+'</p></div><div class="continue__prog">'+bar(chProg(lc))+'<div class="meta"><span class="label label--ink">'+Math.round(chProg(lc)*100)+'%</span><span class="label">'+Math.max(1,Math.round(lc.w*(1-chProg(lc))/S.settings.wpm))+' min left</span></div></div><a class="btn btn--primary btn--block" href="#read/'+esc(lc.id)+'">'+ic("play")+"Resume reading</a></div>"
   :'<div class="card crop continue"><span class="label">Start here</span><h2 class="title">Pick a chapter. Sharp shows it one word at a time.</h2><p class="sub">Your place is saved, so you can stop any time.</p><a class="btn btn--primary btn--block" href="#book/phy-11">'+ic("play")+"Open Physics Class 11</a></div>";
  view('<header class="head"><div class="stack-4"><span class="label">'+esc(dateLabel())+'</span><h1 class="title">'+hello()+(S.profile.name?", "+esc(S.profile.name.split(" ")[0]):"")+'</h1></div><a class="avatar" href="#profile" aria-label="Profile">'+esc(initial())+'</a></header>'+
   '<label class="search">'+ic("search")+'<input id="q" type="search" placeholder="Search books and chapters" autocomplete="off" aria-label="Search books and chapters"></label><div id="res"></div>'+
   '<div id="homeBody" class="stack-16" style="gap:var(--s6)"><div class="grid-home">'+cont+
   '<a class="card" href="#cards" style="justify-content:space-between"><div class="card__head"><span class="label">Streak</span><span class="label">Best '+best+'</span></div><div class="streak__num">'+ic("flame",st?"ic--focus":"ic--dim")+'<span class="num">'+st+'</span><span class="streak__unit">day<br>streak</span></div>'+weekStrip()+'<div class="stack-4">'+bar(Math.min(1,day().s/60/S.settings.goal))+'<span class="label">'+Math.floor(day().s/60)+" / "+S.settings.goal+' min today</span></div></a>'+
   '<a class="card" href="'+(due?"#study/all":"#cards")+'" style="justify-content:space-between"><div class="card__head"><span class="label">Cards</span><span class="label">'+decks+(decks===1?" deck":" decks")+'</span></div><div class="due__num"><span class="num">'+due+'</span><span class="streak__unit">cards<br>due</span></div><span class="btn btn--ghost btn--block">'+(due?"Study cards":decks?"All done today":"Make cards")+"</span></a></div>"+
   chipsH()+'<div id="shelves" class="stack-16" style="gap:var(--s6)">'+(LIB?shelves():'<p class="sub">Loading the library...</p>')+"</div></div>");
  $("q").addEventListener("input",e=>{const v=e.target.value;$("res").innerHTML=searchRes(v);$("homeBody").hidden=!!v.trim()})}

function vLibrary(){shell("library");
  view('<header class="head"><h1 class="display">Library</h1><span class="label">'+Object.keys(BOOKS).length+' books</span></header>'+
   '<label class="search">'+ic("search")+'<input id="q" type="search" placeholder="Search books and chapters" autocomplete="off" aria-label="Search books and chapters"></label><div id="res"></div>'+
   '<div id="homeBody" class="stack-16" style="gap:var(--s6)">'+chipsH()+'<ul class="list card rows" id="blist"></ul>'+
   '<section class="card crop upl" id="upl"><div class="card__head"><span class="label">Add your own</span><span class="label">'+(isPaid()?"Unlimited":S.uploads.length+" / "+FREE.uploads)+'</span></div><h2 class="title">Your notes, PDFs and EPUB books</h2><p class="sub">The file stays on this device. Your progress and flashcards sync to your account.</p>'+
   '<div class="stack-8"><label class="btn btn--primary btn--block">'+ic("file")+'Open a file<input class="sr" type="file" id="file" accept=".txt,.pdf,.epub,text/plain,application/pdf,application/epub+zip"></label><button class="btn btn--ghost btn--block" id="pasteBtn">Paste text</button></div>'+
   '<div id="pasteBox" class="stack-8" hidden><div class="field"><label class="label" for="pt">Title</label><input id="pt" type="text" maxlength="80" placeholder="Rotational motion notes"></div><textarea class="field__ta" id="px" placeholder="Paste your notes here"></textarea><button class="btn btn--primary" id="pSave">Save to library</button></div><p class="sub" id="umsg" role="status"></p></section></div>');
  const draw=()=>{const bs=Object.values(BOOKS).filter(b=>inCourse(b,course)).sort((a,b)=>(a.up-b.up)||SUB.indexOf(a.s)-SUB.indexOf(b.s)||a.c-b.c);
    $("blist").innerHTML=bs.length?bs.map((b,k)=>'<li><button class="list__item" data-book="'+esc(b.id)+'"><span class="list__idx label">'+pad2(k+1)+'</span><span class="list__body"><span class="list__title">'+esc(b.t)+'</span><span class="list__sub">'+b.ch.length+(b.ch.length===1?" part":" chapters")+" · "+minsLeft(b)+' min left</span></span><span class="list__state">'+(canOpen(b)?ring(bookProg(b)):ic("lock","lock"))+"</span></button></li>").join(""):'<li class="sub" style="padding:16px 0">No uploads yet. Add one below.</li>'};
  draw();window.__drawLib=draw;
  $("q").addEventListener("input",e=>{const v=e.target.value;$("res").innerHTML=searchRes(v);$("homeBody").hidden=!!v.trim()});
  $("pasteBtn").onclick=()=>{$("pasteBox").hidden=!$("pasteBox").hidden;if(!$("pasteBox").hidden)$("px").focus()};
  $("pSave").onclick=()=>{const x=$("px").value.trim();if(x.split(/\s+/).length<20){$("umsg").textContent="Paste at least a paragraph.";return}addUpload($("pt").value.trim()||x.split(/\s+/).slice(0,5).join(" "),x)};
  $("file").addEventListener("change",async e=>{const f=e.target.files[0];e.target.value="";if(!f)return;const m=$("umsg");try{
    let x="",t=f.name.replace(/\.[^.]+$/,"");
    if(/\.epub$/i.test(f.name)||f.type==="application/epub+zip"){m.textContent="Reading EPUB...";const r=await readEpub(await f.arrayBuffer(),m);x=r.x;if(r.t)t=r.t}
    else if(/\.pdf$/i.test(f.name)||f.type==="application/pdf"){m.textContent="Reading PDF...";const lib=await loadPdfJs();const doc=await lib.getDocument({data:await f.arrayBuffer()}).promise;for(let p=1;p<=doc.numPages;p++){const c=await(await doc.getPage(p)).getTextContent();x+=c.items.map(it=>it.str).join(" ")+"\n";m.textContent="Reading PDF... page "+p+" of "+doc.numPages}}
    else x=await f.text();
    x=x.replace(/\s+/g," ").trim();if(!x){m.textContent="No text found. Scanned PDFs have no text to read.";return}addUpload(t,x)}
   catch(err){m.textContent=err.message==="old"?"This browser cannot open EPUB files. Update it, or paste the text.":"Could not open that file. Try a .txt file or paste the text."}})}
async function addUpload(t,x){const m=$("umsg");if(!isPaid()&&S.uploads.length>=FREE.uploads){goUnlock();return}
  const id=rid(),w=x.split(/\s+/).length;try{await IDB.put(id,x)}catch(e){m.textContent="Could not save on this device. Storage may be full.";return}
  S.uploads.unshift({id,t:t.slice(0,80),w,at:now()});buildBooks();saveNow();toast("Added: "+t.slice(0,40));location.hash="#book/up-"+id}

function vBook(id){const b=BOOKS[id];if(!b){vMissing();return}shell("library");const p=bookProg(b),lock=!canOpen(b),nx=b.ch.find(c=>chProg(c)<.97)||b.ch[0],nc=liveCards().filter(c=>c.deck===b.id).length;let hd=false;
  view('<div class="topbar topbar--nav"><a class="iconbtn" href="#library" aria-label="Back">'+ic("back")+'</a><span class="label">'+esc(b.up?"Upload":b.s)+'</span><span class="iconbtn-spacer"></span></div>'+
   '<header class="bookhead"><div class="stack-8"><h1 class="display">'+esc(b.t)+'</h1><p class="sub">'+b.ch.length+(b.ch.length===1?" part":" chapters")+" · "+minsLeft(b)+' min left at '+S.settings.wpm+' wpm</p></div><div class="bookhead__stat">'+ring(p,52)+'<span class="num num--md">'+Math.round(p*100)+'%</span></div></header>'+
   (lock?'<div class="card card--quiet"><p class="sub">This book is part of Sharp Lifetime.'+(NATIVE?"":" One payment opens every book, uploads and unlimited flashcards.")+'</p>'+(NATIVE?"":'<a class="btn btn--primary" href="#unlock">Unlock lifetime</a>')+"</div>"
    :'<div class="grid-2"><a class="btn btn--primary" href="#read/'+esc(nx.id)+'">'+ic("play")+(p>0?"Resume":"Start")+'</a><button class="btn btn--ghost" id="gen">'+(nc?nc+" flashcards":"Make flashcards")+'</button></div><p class="sub" id="gmsg" role="status"></p>')+
   '<ul class="list card rows">'+b.ch.map(c=>{const cp=chProg(c),h=c.os&&!hd?(hd=true,'<li class="label" style="padding:18px 0 8px">Further reading from OpenStax</li>'):"";
     return h+'<li class="'+(c.id===S.last?"is-current":"")+'"><a class="list__item" href="#read/'+esc(c.id)+'"><span class="list__idx label">'+pad2(c.n)+'</span><span class="list__body"><span class="list__title">'+esc(c.t)+'</span><span class="list__sub">'+fmtN(c.w)+" words · "+Math.max(1,Math.round(c.w*(1-cp)/S.settings.wpm))+" min"+'</span>'+(cp>0&&cp<.97?bar(cp):"")+'</span><span class="list__state">'+(lock?ic("lock","lock"):cp>=.97?ic("check"):cp>0?'<span class="label label--ink">'+Math.round(cp*100)+"%</span>":"")+"</span></a></li>"}).join("")+"</ul>");
  if(b.up){const u=S.uploads[b.k],d=document.createElement("div");d.className="danger";d.innerHTML='<button class="textlink textlink--quiet" id="rmUp">Remove from library</button><p class="sub sub--sm">Deletes the file from this device, with its progress and flashcards.</p>';$("main").firstChild.appendChild(d);
    $("rmUp").onclick=()=>confirmBox("Remove "+b.t.slice(0,40)+"?","The file, its progress and its flashcards will be deleted.","Remove",async()=>{try{await IDB.del(u.id)}catch(e){}
      S.uploads=S.uploads.filter(x=>x.id!==u.id);for(const c of b.ch){if(S.progress[c.id]){S.progress[c.id]={p:0,n:0,at:now()};S.dirty.p[c.id]=1}}
      for(const c of liveCards())if(c.deck===b.id){c.del=true;c.at=now();S.dirty.c[c.id]=1}if(S.last.startsWith("up:"+u.id))S.last="";buildBooks();saveNow();queueSync();toast("Removed");location.hash="#library"})}
  const g=$("gen");if(g)g.onclick=async()=>{if(nc){location.hash="#deck/"+b.id;return}g.disabled=true;const n=await genForBook(b,$("gmsg"));g.disabled=false;
    $("gmsg").textContent=n?n+" cards made from this book.":(!isPaid()&&liveCards().length>=FREE.cards?"Free accounts keep "+FREE.cards+" cards. Lifetime has no limit.":"No clear facts found to turn into cards.");if(n)setTimeout(()=>location.hash="#deck/"+b.id,700)}}

async function vRead(id){const b=bookOf(id);if(!b){vMissing();return}if(!canOpen(b)){goUnlock();return}const c=b.ch.find(x=>x.id===id),k=b.ch.indexOf(c),nxt=b.ch[k+1];
  shell("",true);$("main").innerHTML='<div class="reader" id="reader"><div class="topbar"><a class="iconbtn" href="#book/'+esc(b.id)+'" aria-label="Close">'+ic("x")+'</a><div class="reader__ch"><span class="label">'+esc(b.up?"Upload":b.s+" "+b.c)+" · "+pad2(c.n)+'</span><span>'+esc(c.t)+'</span></div><span class="iconbtn-spacer"></span></div>'+
   '<div class="reader__stage" id="rstage"><div class="rsvp" id="rw"><span class="rsvp__l"></span><span class="rsvp__f"></span><span class="rsvp__r"></span></div><p class="reader__ctx" id="rctx">Loading...</p>'+
   '<div class="reader__end" id="rend" hidden><span class="label">Chapter done</span><div class="grid-2" style="width:min(100%,420px)">'+(nxt?'<a class="btn btn--primary" href="#read/'+esc(nxt.id)+'">Next chapter</a>':'<a class="btn btn--primary" href="#book/'+esc(b.id)+'">Back to book</a>')+'<a class="btn btn--ghost" href="#book/'+esc(b.id)+'">Make flashcards</a></div></div></div>'+
   '<div class="reader__foot"><div class="track" id="rtrack"><div class="bar"><i id="rbar" style="width:0"></i></div></div><div class="meta"><span class="label label--ink" id="rpct">0%</span><span class="label" id="rleft"></span></div>'+
   '<div class="reader__ctl"><div class="stepper"><button class="stepper__btn" id="rslow" aria-label="Slower">'+ic("minus")+'</button><span class="stepper__val" id="rwpm">'+S.settings.wpm+' wpm</span><button class="stepper__btn" id="rfast" aria-label="Faster">'+ic("plus")+'</button></div>'+
   '<button class="playbtn" id="rplay" aria-label="Play">'+ic("play")+'</button><div style="display:flex"><button class="iconbtn" id="rback" aria-label="Back 10 words">'+ic("rew")+'</button><button class="iconbtn" id="rfwd" aria-label="Forward 10 words">'+ic("fwd")+'</button></div></div><p class="attr" id="rattr" hidden></p></div></div>';
  const fs={S:.8,M:1,L:1.2}[S.settings.font]||1;$("rw").style.fontSize="calc(clamp(38px,9vw,96px)*"+fs+")";$("rw").classList.toggle("multi",(S.settings.chunk||1)>1);
  R.words=[];R.id="";let t;try{t=await chapter(id)}catch(e){$("rctx").textContent=id.startsWith("os-")?"Could not load this OpenStax section. Check your connection.":"Could not open this chapter. Check your connection and try again.";return}
  if(location.hash!=="#read/"+id)return;
  R.words=t.x.trim().split(/\s+/).filter(Boolean);R.id=id;const sp=S.progress[id];R.i=sp&&sp.p<R.words.length-1?sp.p:0;S.last=id;save();rShow();if(R.i===0)$("rctx").textContent="Tap the word or press space to start.";
  if(t.a){const a=$("rattr");a.hidden=false;a.textContent=t.a+" ";if(/^https:\/\//.test(t.l)){const l=document.createElement("a");l.href=t.l;l.target="_blank";l.rel="noopener";l.textContent="Original section";a.append(l)}}
  const tog=()=>R.on?rStop():rPlay(),jump=n=>{R.i=Math.max(0,Math.min(R.words.length-1,R.i+n));rShow();rSave()},spd=d=>{S.settings.wpm=Math.max(100,Math.min(1000,S.settings.wpm+d));S.dirty.prof=true;save();$("rwpm").textContent=S.settings.wpm+" wpm";if(!R.on)rShow()};
  $("rplay").onclick=tog;$("rstage").onclick=e=>{if(!e.target.closest("a,button"))tog()};$("rback").onclick=()=>jump(-10);$("rfwd").onclick=()=>jump(10);$("rslow").onclick=()=>spd(-25);$("rfast").onclick=()=>spd(25);
  $("rtrack").onclick=e=>{const r=e.currentTarget.getBoundingClientRect();R.i=Math.round((e.clientX-r.left)/r.width*(R.words.length-1));rShow();rSave()}}
document.addEventListener("keydown",e=>{if(!R.id||!$("reader")||/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(e.key===" "){e.preventDefault();R.on?rStop():rPlay()}else if(e.key==="ArrowLeft"){$("rback").click()}else if(e.key==="ArrowRight"){$("rfwd").click()}else if(e.key==="ArrowUp"){e.preventDefault();$("rfast").click()}else if(e.key==="ArrowDown"){e.preventDefault();$("rslow").click()}else if(e.key==="Escape"){location.hash="#book/"+bookOf(R.id).id}});

function vCards(){shell("cards");const all=liveCards(),decks={},lb=S.last&&bookOf(S.last),src=lb&&canOpen(lb)?lb:BOOKS["phy-11"];for(const c of all)(decks[c.deck]=decks[c.deck]||{n:0,due:0,nw:0}),decks[c.deck].n++,c.due<=ymd()&&decks[c.deck].due++,c.reps===0&&decks[c.deck].nw++;
  const due=dueCards().length,ks=Object.keys(decks);
  view('<header class="head"><h1 class="display">Flashcards</h1><span class="label">'+ks.length+(ks.length===1?" deck":" decks")+'</span></header>'+
   (all.length?'<div class="card crop duehero"><div class="due__num"><span class="num num--xl">'+due+'</span><span class="streak__unit">due<br>today</span></div>'+(due?'<a class="btn btn--primary" href="#study/all">Study all</a>':'<span class="label">All done</span>')+"</div>":"")+
   (ks.length?'<ul class="list card rows">'+ks.map((k,i)=>{const b=BOOKS[k],d=decks[k];return '<li><a class="deck__row" href="#deck/'+esc(k)+'"><span class="list__idx label">D'+pad2(i+1)+'</span><span class="list__body"><span class="list__title">'+esc(b?b.t:"Old deck")+'</span><span class="list__sub">'+d.n+' cards</span></span><span class="deck__counts"><span class="deck__due'+(d.due?"":" is-zero")+'"><b>'+d.due+'</b> due</span><span><b>'+d.nw+"</b> new</span></span></a></li>"}).join("")+"</ul>"
    :'<div class="card crop stack-12"><span class="label">No cards yet</span><p class="sub">Sharp turns a book\'s key facts into fill-in-the-blank cards. You can also make cards from any book or upload.</p>'+(src?'<button class="btn btn--primary btn--block" id="mk">'+ic("cards")+"Make cards from "+esc(src.t)+"</button>":"")+'<a class="btn btn--ghost btn--block" href="#library">Pick a book</a><p class="sub" id="gmsg" role="status"></p></div>')+
   '<p class="sub">Cards are made from your own books and uploads. '+(isPaid()?"":"Free accounts keep "+FREE.cards+" cards. ")+"Press Got it to see a card again in a few days, or Again to see it later today.</p>");
  const mk=$("mk");if(mk)mk.onclick=async()=>{mk.disabled=true;const n=await genForBook(src,$("gmsg"));mk.disabled=false;if(n)location.hash="#deck/"+src.id;else $("gmsg").textContent="No clear facts found in this book. Try another one."}}

function vDeck(id){shell("cards");const b=BOOKS[id],cs=liveCards().filter(c=>c.deck===id).sort((a,b)=>a.due<b.due?-1:1),due=cs.filter(c=>c.due<=ymd()).length;
  view('<div class="topbar topbar--nav"><a class="iconbtn" href="#cards" aria-label="Back">'+ic("back")+'</a><span class="label">Deck</span><span class="iconbtn-spacer"></span></div>'+
   '<header class="bookhead"><div class="stack-8"><h1 class="display">'+esc(b?b.t:"Deck")+'</h1><p class="sub">'+cs.length+" cards · "+due+' due today</p></div></header>'+
   '<div class="grid-2"><a class="btn btn--primary'+(due?"":"\" aria-disabled=\"true")+'" href="#study/'+esc(id)+'">Study '+(due||"")+'</a>'+(b?'<a class="btn btn--ghost" href="#book/'+esc(id)+'">Open book</a>':"<span></span>")+"</div>"+
   '<ul class="cardlist card">'+(cs.length?cs.map(c=>'<li><p>'+cloze(c.q,c.a)+'<br><span class="label">'+(c.due<=ymd()?"Due today":"Next "+esc(c.due))+'</span></p><button class="iconbtn" data-del="'+esc(c.id)+'" aria-label="Delete card">'+ic("trash","ic--dim")+"</button></li>").join(""):'<li class="sub">No cards in this deck.</li>')+"</ul>");
  const f=document.createElement("form");f.className="card stack-12";f.id="addc";f.innerHTML='<span class="label">Add a card</span><div class="field"><label class="label" for="cq">Question</label><input id="cq" type="text" maxlength="300" placeholder="The SI unit of charge is ____." required></div><div class="field"><label class="label" for="ca">Answer</label><input id="ca" type="text" maxlength="120" placeholder="coulomb" required></div><p class="sub sub--sm">Write ____ where the answer goes. If you leave it out, the blank goes at the end.</p><button class="btn btn--primary">Add card</button>';$("main").firstChild.appendChild(f);
  f.onsubmit=e=>{e.preventDefault();let q=$("cq").value.trim(),a=$("ca").value.trim();if(!q||!a)return;if(!isPaid()&&liveCards().length>=FREE.cards){goUnlock();return}if(!q.includes(BL))q=q+" "+BL;
    const c={id:hash(id+"|"+q+"|"+now()),deck:id,src:"",q,a,due:ymd(),ivl:0,reps:0,at:now()};S.cards[c.id]=c;S.dirty.c[c.id]=1;save();queueSync();toast("Card added");vDeck(id)};
  $("main").onclick=e=>{const d=e.target.closest("[data-del]");if(!d)return;const c=S.cards[d.dataset.del];if(c){c.del=true;c.at=now();S.dirty.c[c.id]=1;save();queueSync();d.closest("li").remove();toast("Card deleted")}}}

let Q=[];
function vStudy(id){shell("cards",true);Q=dueCards(id==="all"?null:id).sort(()=>Math.random()-.5);const total=Q.length;let done=0,flipped=false;
  const draw=()=>{const c=Q[0];if(!c){view('<div class="topbar topbar--nav"><a class="iconbtn" href="#cards" aria-label="Close">'+ic("x")+'</a><span class="label">Done</span><span class="iconbtn-spacer"></span></div><div class="card crop center" style="padding:48px 24px">'+ic("check")+'<h1 class="title--lg">'+(total?"All "+total+" cards done":"Nothing due")+'</h1><p class="sub">Come back tomorrow to keep your streak.</p><a class="btn btn--primary" href="#home">Home</a></div>',"view--narrow");return}
    const b=BOOKS[c.deck];view('<div class="topbar topbar--nav"><a class="iconbtn" href="#cards" aria-label="Close">'+ic("x")+'</a><span class="label">'+Math.min(done+1,total)+" / "+total+'</span><span class="iconbtn-spacer"></span></div>'+bar(done/Math.max(1,total))+
     '<div class="card crop study__card" id="sc" role="button" tabindex="0" aria-label="Show answer"><div class="card__head"><span class="label">'+(flipped?"Answer":"Question")+'</span><span class="label">'+esc(b?b.t:"")+'</span></div><p class="study__q">'+cloze(c.q,flipped?c.a:null)+'</p>'+(flipped?"":'<p class="study__hint label">Tap to show</p>')+"</div>"+
     '<div class="study__actions'+(flipped?"":" is-idle")+'"><button class="btn btn--ghost" id="again"'+(flipped?"":" disabled")+'>Again</button><button class="btn btn--primary" id="got"'+(flipped?"":" disabled")+">Got it</button></div>","view--narrow");
    const flip=()=>{if(!flipped){flipped=true;draw()}};$("sc").onclick=flip;$("sc").onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();flip()}};
    $("again").onclick=()=>{grade(c,false);Q.push(Q.shift());flipped=false;draw()};$("got").onclick=()=>{grade(c,true);Q.shift();done++;flipped=false;draw()}};
  draw()}

function stats(){let w=0,s=0;for(const d of Object.values(S.days)){w+=d.w||0;s+=d.s||0}const fin=Object.values(BOOKS).filter(b=>bookProg(b)>=.97).length;return {w,h:s/3600,best:bestStreak(),fin}}
function vProfile(){shell("profile");const st=stats(),joined=S.profile.created?new Date(S.profile.created).toLocaleDateString("en-IN",{month:"short",year:"numeric"}):"";
  view('<div class="topbar"><span class="label">Profile</span><a class="iconbtn" href="#settings" aria-label="Settings">'+ic("sliders")+'</a></div>'+
   '<div class="profile__id"><span class="avatar avatar--lg">'+esc(initial())+'</span><div class="stack-4"><h1 class="title--lg">'+esc(S.profile.name||"Your name")+'</h1><span class="label">'+esc(S.profile.email||(ONLINE?"":"On this device"))+'</span></div></div>'+
   '<div class="field"><label class="label" for="pn">Name</label><input id="pn" type="text" maxlength="80" autocomplete="name" value="'+esc(S.profile.name)+'" placeholder="Aarav Mehta"></div>'+
   '<div class="field"><label class="label" for="ps">Social link</label><div class="field__wrap">'+ic("link")+'<input id="ps" type="url" maxlength="200" inputmode="url" value="'+esc(S.profile.social)+'" placeholder="instagram.com/yourname"></div></div><p class="err" id="perr"></p>'+
   '<div class="card rows"><div class="row"><span class="row__k">Words read</span><span class="row__v">'+fmtN(st.w)+'</span></div><div class="row"><span class="row__k">Hours</span><span class="row__v">'+st.h.toFixed(1)+'</span></div><div class="row"><span class="row__k">Best streak</span><span class="row__v">'+st.best+(st.best===1?" day":" days")+'</span></div><div class="row"><span class="row__k">Books finished</span><span class="row__v">'+st.fin+"</span></div></div>"+
   '<ul class="list list--nav"><li><a class="list__item" href="#settings">'+ic("sliders")+'<span class="list__body"><span class="list__title">Settings</span></span>'+ic("next","ic--dim")+'</a></li><li><a class="list__item" href="#account">'+ic("lock")+'<span class="list__body"><span class="list__title">Account</span></span>'+ic("next","ic--dim")+"</a></li></ul>","view--narrow");
  const upd=()=>{const n=$("pn").value.trim(),s=$("ps").value.trim();let ok=true;
    if(s&&!/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(s)){$("perr").textContent="Enter a web address, like instagram.com/yourname.";ok=false}else $("perr").textContent="";
    if(!ok)return;S.profile.name=n;S.profile.social=s?(/^https?:\/\//.test(s)?s:"https://"+s):"";S.dirty.prof=true;save();queueSync()};
  $("pn").addEventListener("change",()=>{upd();toast("Saved")});$("ps").addEventListener("change",()=>{upd();if(!$("perr").textContent)toast("Saved")})}

function seg(name,opts,val){return '<div class="seg" role="radiogroup" data-seg="'+name+'">'+opts.map(([v,t])=>'<button class="seg__opt'+(String(v)===String(val)?" is-on":"")+'" role="radio" aria-checked="'+(String(v)===String(val))+'" data-v="'+v+'">'+t+"</button>").join("")+"</div>"}
function stepper(name,val,unit){return '<div class="stepper" data-step="'+name+'"><button class="stepper__btn" data-d="-1" aria-label="Less">'+ic("minus")+'</button><span class="stepper__val">'+val+" "+unit+'</span><button class="stepper__btn" data-d="1" aria-label="More">'+ic("plus")+"</button></div>"}
function vSettings(){shell("settings");const s=S.settings;
  view('<div class="topbar topbar--nav"><a class="iconbtn" href="#profile" aria-label="Back">'+ic("back")+'</a><span class="label">Settings</span><span class="iconbtn-spacer"></span></div><h1 class="display">Settings</h1>'+
   '<div class="stack-8"><span class="label">Appearance</span><div class="card card--inset rows"><div class="row row--ctl"><span class="row__k">Theme</span>'+seg("theme",[["system","System"],["light","Light"],["dark","Dark"]],s.theme)+'</div><div class="row row--ctl"><span class="row__k">Word size</span>'+seg("font",[["S","S"],["M","M"],["L","L"]],s.font)+"</div></div></div>"+
   '<div class="stack-8"><span class="label">Reading</span><div class="card card--inset rows"><div class="row row--ctl"><span class="row__k">Default speed</span>'+stepper("wpm",s.wpm,"wpm")+'</div><div class="row row--ctl"><span class="row__k">Words per flash</span>'+seg("chunk",[[1,"1"],[2,"2"],[3,"3"]],s.chunk)+"</div></div></div>"+
   '<div class="stack-8"><span class="label">Daily</span><div class="card card--inset rows"><div class="row row--ctl"><span class="row__k">Daily goal</span>'+stepper("goal",s.goal,"min")+'</div></div><p class="sub sub--sm">A day counts toward your streak after one minute of reading or five flashcards.</p></div>',"view--narrow");
  $("main").onclick=e=>{const o=e.target.closest(".seg__opt");if(o){const k=o.closest("[data-seg]").dataset.seg,v=o.dataset.v;s[k]=k==="chunk"?+v:v;if(k==="theme")setTheme();S.dirty.prof=true;save();queueSync();vSettings();return}
    const b=e.target.closest(".stepper__btn");if(b){const k=b.closest("[data-step]").dataset.step,d=+b.dataset.d;if(k==="wpm")s.wpm=Math.max(100,Math.min(1000,s.wpm+25*d));else s.goal=Math.max(5,Math.min(180,s.goal+5*d));S.dirty.prof=true;save();queueSync();b.parentNode.querySelector(".stepper__val").textContent=(k==="wpm"?s.wpm+" wpm":s.goal+" min")}}}

function vAccount(){shell("profile");const paid=S.profile.plan==="lifetime";
  view('<div class="topbar topbar--nav"><a class="iconbtn" href="#profile" aria-label="Back">'+ic("back")+'</a><span class="label">Account</span><span class="iconbtn-spacer"></span></div><h1 class="display">Account</h1>'+
   (ONLINE?'<div class="card rows"><div class="row"><span class="row__k">Email</span><span class="row__v">'+esc(S.profile.email)+'</span></div><div class="row"><span class="row__k">Plan</span><span class="row__v">'+(paid?'Lifetime <span class="tag">Paid</span>':"Free")+"</span></div>"+(paid&&S.profile.paid_at?'<div class="row"><span class="row__k">Purchased</span><span class="row__v">'+esc(new Date(S.profile.paid_at).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}))+"</span></div>":"")+"</div>"+
     (!paid&&!NATIVE?'<a class="btn btn--primary btn--block" href="#unlock">Unlock lifetime</a>':"")+
     '<button class="btn btn--ghost btn--block" id="restore">'+ic("restore")+'Restore purchase</button><button class="btn btn--ghost btn--block" id="signout">'+ic("out")+'Sign out</button>'+
     '<div class="danger"><button class="textlink textlink--quiet" id="del">Delete account</button><p class="sub sub--sm">Permanent. Removes your profile, progress and flashcards.</p><a class="textlink textlink--quiet" href="'+(NATIVE?esc(C.SITE||"")+"/privacy/":"../privacy/")+'" target="_blank" rel="noopener">Privacy policy</a></div>'
   :'<div class="banner"><span>Accounts are not switched on yet. Everything is saved on this device.</span></div>'),"view--narrow");
  if(!ONLINE)return;
  $("restore").onclick=async()=>{try{await sb.functions.invoke("pay",{body:{action:"restore"}})}catch(e){}await pull();toast(S.profile.plan==="lifetime"?"Lifetime is active":"No purchase found for "+S.profile.email);vAccount()};
  $("signout").onclick=async()=>{await push();await sb.auth.signOut();const keep=S.settings;S=loadState();localStorage.removeItem(KEY);S=loadState();S.settings=keep;saveNow();location.hash="#signin"};
  $("del").onclick=()=>confirmBox("Delete your account?","This removes your profile, reading progress and flashcards for good. Uploaded files on this device stay until you clear them.","Delete account",async()=>{
    const {error}=await sb.functions.invoke("delete-account",{body:{}});if(error){toast("Could not delete. Try again.");return}await sb.auth.signOut();localStorage.removeItem(KEY);S=loadState();location.hash="#signin";toast("Account deleted")})}
function confirmBox(t,b,yes,fn){const L=$("layer");L.innerHTML='<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dt"><div class="card"><h2 class="title" id="dt">'+esc(t)+'</h2><p class="sub">'+esc(b)+'</p><div class="grid-2"><button class="btn btn--ghost" id="dno">Cancel</button><button class="btn btn--primary" id="dyes">'+esc(yes)+"</button></div></div></div>";
  $("dno").onclick=()=>L.innerHTML="";$("dyes").onclick=()=>{L.innerHTML="";fn()};$("dno").focus()}

function vUnlock(){if(NATIVE){location.hash="#account";return}shell("",true);const paid=S.profile.plan==="lifetime";
  view('<div class="topbar"><a href="#home" class="wordmark" aria-label="Sharp home" style="font-size:22px;letter-spacing:-.04em">Sh<span style="color:var(--focus)">a</span>rp</a><a class="textlink textlink--quiet" href="#home">Not now</a></div>'+
   '<div class="paywrap"><div class="stack-16"><span class="label">One payment. Yours for good.</span><h1 class="display display--xl">Every book, every device.</h1><p class="sub" style="font-size:16px;max-width:30em">Read all the Sharp notes, add your own PDFs and EPUBs, keep your streak and make unlimited flashcards. Sign in on the web, iPhone or Android with the same email.</p></div>'+
   '<div class="card crop pay"><div class="pay__top"><span class="tile">S<i>.</i></span><span class="label">Launch price</span></div><div class="stack-4 center" style="display:flex;flex-direction:column"><span class="sub">Sharp Lifetime</span><div class="pay__price"><span class="num num--xl">₹'+(C.PRICE||500)+'</span><s class="pay__mrp">₹'+(C.MRP||999)+'</s></div></div>'+
   '<div class="card card--inset rows"><div class="row"><span class="row__k">Access</span><span class="row__v">All books and uploads</span></div><div class="row"><span class="row__k">Devices</span><span class="row__v">Web, iOS, Android</span></div><div class="row"><span class="row__k">Billing</span><span class="row__v">One time</span></div><div class="row"><span class="row__k">Pay with</span><span class="row__v">UPI, cards, netbanking</span></div></div>'+
   (paid?'<p class="btn btn--ghost btn--block btn--lg">'+ic("check")+'Lifetime is active</p>':C.RAZORPAY_KEY_ID?'<button class="btn btn--primary btn--block btn--lg" id="buy">Pay ₹'+(C.PRICE||500)+"</button>":'<button class="btn btn--primary btn--block btn--lg" disabled>Payments open soon</button>')+'<p class="sub sub--sm center" id="bmsg" role="status" style="text-align:center">Secure checkout by Razorpay.</p>'+
   '<p class="sub sub--sm" style="text-align:center">Institutions: bulk licences at '+esc(C.CONTACT||"")+"</p></div></div>");
  const b=$("buy");if(b)b.onclick=()=>buy(b,$("bmsg"))}

let otpEmail="",resendAt=0,resendT=null;const waitSecs=e=>{const m=/after (\d+) second/.exec(e&&e.message||"");return m?+m[1]:0};const OTPN=+C.OTP_LEN||6; /* must match Supabase > Auth > Email > Email OTP length */
function vSignin(step){shell("",true);if(step!=="code"){
  view('<div class="auth stack-16" style="display:flex;gap:var(--s6)"><div class="auth__hero"><a href="'+(NATIVE?"#home":"/")+'" aria-label="Sharp home page" class="auth__home"><svg viewBox="0 0 120 60" width="180" aria-hidden="true"><text x="60" y="40" text-anchor="middle" font-family="Geist,Inter,sans-serif" font-weight="300" font-size="34" letter-spacing="-1.5" fill="currentColor">Sh<tspan fill="var(--focus)">a</tspan>rp</text><path d="M60 2v8M60 50v8" stroke="currentColor" stroke-width="1"/></svg></a></div>'+
   '<div class="stack-8"><h1 class="display">Sign in</h1><p class="sub">We will email you a'+(OTPN===8||OTPN===11?'n':'')+' '+OTPN+'-digit code. No password.</p></div><form id="ef" class="stack-12"><div class="field"><label class="label" for="em">Email</label><input id="em" type="email" autocomplete="email" inputmode="email" required value="'+esc(otpEmail)+'" placeholder="you@gmail.com"></div><p class="err" id="eerr" role="alert"></p><button class="btn btn--primary btn--block btn--lg" id="esend">Send code</button></form>'+
   '<p class="sub sub--sm">New here? The same step creates your account.</p></div>',"view--narrow");
  $("ef").onsubmit=async e=>{e.preventDefault();const v=$("em").value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)){$("eerr").textContent="Enter a valid email.";return}
    if(C.REVIEW_EMAIL&&v===C.REVIEW_EMAIL.toLowerCase()){/* app store review account: password sign-in, since reviewers cannot read our emails */
      let pw=$("pw");if(!pw){$("em").closest(".field").insertAdjacentHTML("afterend",'<div class="field"><label class="label" for="pw">Password</label><input id="pw" type="password" autocomplete="current-password"></div>');$("pw").focus();return}
      $("esend").disabled=true;const {error}=await sb.auth.signInWithPassword({email:v,password:pw.value});$("esend").disabled=false;if(error){$("eerr").textContent="Wrong password.";return}location.hash="#home";return}
    $("esend").disabled=true;$("eerr").textContent="";const {error}=await sb.auth.signInWithOtp({email:v,options:{shouldCreateUser:true}});$("esend").disabled=false;
    if(error){const w=waitSecs(error);if(w&&error.code==="over_email_send_rate_limit"){otpEmail=v;resendAt=now()+w*1000;vSignin("code");toast("A code was sent a moment ago. Use that one.");return}
      $("eerr").textContent=w?"Too many tries. Wait "+w+" seconds, then try again.":error.status===429?"Too many tries. Wait a few minutes, then try again.":"Could not send the code. Check the email and try again.";return}
    otpEmail=v;resendAt=now()+60000;vSignin("code")};return}
  view('<div class="auth stack-16" style="display:flex;gap:var(--s6)"><div class="stack-8"><h1 class="display">Enter the code</h1><p class="sub">Sent to '+esc(otpEmail)+'</p></div>'+
   '<div class="otp" id="otp" style="--n:'+OTPN+'">'+Array.from({length:OTPN},(_,k)=>k).map(k=>'<span class="otp__box" data-k="'+k+'"></span>').join("")+'<input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="'+OTPN+'" aria-label="'+OTPN+'-digit code"></div><p class="err" id="cerr" role="alert"></p>'+
   '<button class="btn btn--primary btn--block btn--lg" id="cgo" disabled>Verify code</button><div class="meta"><button class="textlink textlink--quiet" id="resend" disabled>Resend</button><button class="textlink" id="diff">Use a different email</button></div></div>',"view--narrow");
  const inp=$("code"),boxes=[...document.querySelectorAll(".otp__box")];
  const paint=()=>{const v=inp.value;boxes.forEach((b,k)=>{b.textContent=v[k]||"";b.classList.toggle("is-filled",!!v[k]);b.classList.toggle("is-active",k===Math.min(v.length,OTPN-1)&&document.activeElement===inp)});$("cgo").disabled=v.length!==OTPN};
  let busy=false;const go=async()=>{if(busy||inp.value.length!==OTPN)return;busy=true;$("cgo").disabled=true;$("cerr").textContent="";const {error}=await sb.auth.verifyOtp({email:otpEmail,token:inp.value,type:"email"});busy=false;
    if(error){$("cerr").textContent=error.status===429?"Too many tries. Wait a few minutes, then try again.":"That code did not work. Check it, or ask for a new one.";inp.value="";paint();inp.focus();return}location.hash="#home"};
  inp.addEventListener("input",()=>{inp.value=inp.value.replace(/\D/g,"").slice(0,OTPN);paint();if(inp.value.length===OTPN)go()});inp.addEventListener("focus",paint);inp.addEventListener("blur",paint);
  $("otp").onclick=()=>inp.focus();$("cgo").onclick=go;$("diff").onclick=()=>vSignin();
  const tick=()=>{const r=$("resend");if(!r)return clearInterval(resendT);const s=Math.ceil((resendAt-now())/1000);r.disabled=s>0;r.textContent=s>0?"Resend in "+Math.floor(s/60)+":"+pad2(s%60):"Resend code"};clearInterval(resendT);resendT=setInterval(tick,1000);tick();
  $("resend").onclick=async()=>{const {error}=await sb.auth.signInWithOtp({email:otpEmail,options:{shouldCreateUser:true}});const w=error&&waitSecs(error);
    if(error&&!w){$("cerr").textContent="Could not send a new code. Try again in a few minutes.";return}resendAt=now()+(w?w*1000:60000);tick();if(!error)toast("New code sent")};inp.focus()}

function vMissing(){shell("home");view('<div class="empty">This page is not here. It may be an upload from another device.</div><a class="btn btn--ghost" href="#home">Home</a>',"view--narrow")}

/* ---------- router ---------- */
async function route(){if(R.on)rStop();R.id="";$("layer").innerHTML="";
  const h=(location.hash||"#home").slice(1),[v,...rest]=h.split("/"),arg=rest.join("/");
  if(ONLINE&&!user&&v!=="signin"){location.replace("#signin");return vSignin()}
  if(ONLINE&&user&&v==="signin"){location.replace("#home");return}
  if(!LIB&&v!=="signin"){try{await libIndex()}catch(e){}if(!LIB&&!["profile","settings","account","unlock"].includes(v)){buildBooks()}}
  if(!LIB)buildBooks();
  const V={home:vHome,library:vLibrary,book:()=>vBook(arg),read:()=>vRead(arg),cards:vCards,deck:()=>vDeck(arg),study:()=>vStudy(arg||"all"),profile:vProfile,settings:vSettings,account:vAccount,unlock:vUnlock,signin:()=>vSignin()};
  (V[v]||vMissing)();$("main").focus({preventScroll:true})}
document.addEventListener("click",e=>{const c=e.target.closest("[data-course]");if(c){course=c.dataset.course;try{localStorage.setItem("sharp-course",course)}catch(x){}
    document.querySelectorAll("[data-course]").forEach(b=>{const on=b.dataset.course===course;b.classList.toggle("is-on",on);b.setAttribute("aria-pressed",on)});
    if($("shelves"))$("shelves").innerHTML=shelves();if(window.__drawLib&&$("blist"))window.__drawLib();return}
  const b=e.target.closest("[data-book]");if(b){const bk=BOOKS[b.dataset.book];if(bk&&!canOpen(bk)&&!b.closest(".list"))return goUnlock();location.hash="#book/"+b.dataset.book}});
window.addEventListener("hashchange",route);
window.addEventListener("pagehide",()=>{if(R.on)rStop();saveNow()});
(async()=>{try{await initAuth()}catch(e){console.warn("auth",e)}route()})();
}
