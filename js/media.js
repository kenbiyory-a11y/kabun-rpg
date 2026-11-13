// ---------- メディア：むかしの おもいでシアターの 写真・動画・音楽（この端末の IndexedDB）。数える・zip バックアップに 入れる だけで、追加する 画面は 無い ----------
const PH=new Map(),VM=new Map(),AU=new Map();
const STORES=["photos","videos","vmeta","audio"];
function idb(){return new Promise((res,rej)=>{let r;try{r=indexedDB.open("kabun-photos",2)}catch(e){return rej(e)}
  r.onupgradeneeded=()=>{const db=r.result;for(const s of STORES)if(!db.objectStoreNames.contains(s))db.createObjectStore(s,{keyPath:"id"})};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error("blocked"))})}
function ptx(store,mode,fn){return idb().then(db=>new Promise((res,rej)=>{const t=db.transaction(store,mode);const req=fn(t.objectStore(store));let out;if(req)req.onsuccess=()=>{out=req.result};
  t.oncomplete=()=>{db.close();res(out)};t.onerror=()=>{db.close();rej(t.error)};t.onabort=()=>{db.close();rej(t.error)}}))}
const sPut=(s,o)=>ptx(s,"readwrite",st=>st.put(o)),sGet=(s,id)=>ptx(s,"readonly",st=>st.get(id)),sAll=s=>ptx(s,"readonly",st=>st.getAll()),sClear=s=>ptx(s,"readwrite",st=>st.clear());
async function loadMedia(){try{
  const ph=await sAll("photos");PH.clear();for(const p of ph||[])if(p&&p.id&&p.data)PH.set(p.id,p.data);
  const vm=await sAll("vmeta");VM.clear();for(const m of vm||[])if(m&&m.id)VM.set(m.id,m);
  const au=await sAll("audio");for(const [,a] of AU)try{URL.revokeObjectURL(a.url)}catch(e){}AU.clear();for(const a of au||[])if(a&&a.id&&a.blob)AU.set(a.id,{name:a.name,size:a.size,mime:a.mime,url:URL.createObjectURL(a.blob)});
  }catch(e){}}
