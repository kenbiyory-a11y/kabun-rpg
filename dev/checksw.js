// Service Worker の点検：node dev/checksw.js .
// sw.js を にせの caches / fetch の上で 動かして、インストール・更新・オフライン・写真の キャッシュを 確かめる。
// とくに「あとから 読んだ 写真・絵（img/zukan・img/photo・img/chars）が、版が 上がっても 消えない」こと（2026-11-14 の 修正）
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=process.argv[2]||".";
const SRC=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");
const SCOPE="https://example.github.io/kabun-rpg/";
let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?"  ok: ":"  NG: ")+m)};
class Req{constructor(u,init={}){if(u instanceof Req){this.url=u.url;this.method=u.method;this.mode=u.mode;this.cache=u.cache}else{this.url=new URL(u,SCOPE+"sw.js").href;this.method=init.method||"GET";this.mode=init.mode||"cors";this.cache=init.cache||"default"}}}
class Res{constructor(body,{status=200,date=null}={}){this.body=body;this.status=status;this.ok=status>=200&&status<300;this.type="basic";this.date=date;this.headers={get:k=>String(k).toLowerCase()==="date"?this.date:null}}
  clone(){return new Res(this.body,{status:this.status,date:this.date})}static error(){const r=new Res(null,{status:0});r.type="error";return r}}
function world(){const stores=new Map();const strip=u=>{const x=new URL(u);x.search="";return x.href};
  const w={stores,net:{},online:true,slow:0,putFail:0,log:[],now:Date.parse("2026-11-14T00:00:00Z"),
    caches:{async open(n){if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {
        async addAll(reqs){const got=[];for(const r of reqs){const q=new Req(r);const res=await w.fetch(q);if(!res.ok)throw new TypeError("addAll "+res.status+" "+q.url);got.push([q.url,res])}for(const [u,res] of got)m.set(u,res)},
        async match(r,opt={}){const u=new Req(r).url;if(m.has(u))return m.get(u).clone();if(opt.ignoreSearch)for(const [k,v] of m)if(strip(k)===strip(u))return v.clone();return undefined},
        async put(r,res){if(w.putFail>0){w.putFail--;throw new TypeError("put failed（本体を 最後まで 受けとれなかった つもり）")}m.set(new Req(r).url,res)},
        async keys(){return [...m.keys()].map(u=>new Req(u))},
        async delete(r,opt={}){const u=new Req(r).url;let n=0;for(const k of [...m.keys()])if(k===u||(opt.ignoreSearch&&strip(k)===strip(u))){m.delete(k);n++}return n>0}}},
      async keys(){return [...stores.keys()]},async delete(n){return stores.delete(n)}},
    async fetch(q){q=new Req(q);w.log.push(q.url.replace(SCOPE,"")+(q.cache!=="default"?" ["+q.cache+"]":""));if(w.slow)await new Promise(r=>setTimeout(r,w.slow));if(!w.online)throw new TypeError("Failed to fetch");const h=w.net[q.url]!==undefined?w.net[q.url]:w.net[strip(q.url)];if(h===undefined)return new Res("404",{status:404});return new Res(h,{date:new Date(w.now).toUTCString()})}};
  return w}
function boot(w,src){const L={};const self={addEventListener(t,fn){L[t]=fn},location:new URL(SCOPE+"sw.js"),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  const FakeDate=class extends Date{static now(){return w.now}};
  const ctx={self,caches:w.caches,fetch:q=>w.fetch(q),URL,Request:Req,Response:Res,Promise,console,Date:FakeDate,setTimeout,encodeURIComponent};vm.createContext(ctx);vm.runInContext(src+";this.__S=SHELL;this.__C=CACHE;this.__I=IMG_CACHE;",ctx);
  // waitUntil は、返事（respondWith）が 済んだ あとに 呼ぶと 本物では 例外に なる ことが ある。ここでは きびしく、済んだ あとなら かならず 例外に する
  let lastMs=0;
  const ev=async(t,extra={})=>{const waits=[];let responded=null,settled=false;const t0=Date.now();
    const e={waitUntil(x){if(settled)throw new Error("InvalidStateError: waitUntil を 返事の あとに 呼んだ");waits.push(x)},respondWith(x){responded=Promise.resolve(x);responded.then(()=>{settled=true},()=>{settled=true})},...extra};
    L[t](e);const r=responded?await responded:undefined;lastMs=Date.now()-t0;await Promise.all(waits);return r};
  return {ev,SHELL:ctx.__S,CACHE:ctx.__C,IMG:ctx.__I,get:(u,init)=>ev("fetch",{request:new Req(u,init)}),ms:()=>lastMs}}
(async()=>{
  const w=world();const v1=boot(w,SRC);for(const u of v1.SHELL)w.net[new URL(u,SCOPE).href]="v1:"+u;
  const PHOTO=SCOPE+"img/zukan/grass_batta.jpg",CHAR=SCOPE+"img/chars/kugaan.png",TRIP=SCOPE+"img/photo/sg_merlion.jpg";
  for(const u of [PHOTO,CHAR,TRIP])w.net[u]="img1:"+u.split("/").pop();
  await v1.ev("install");await v1.ev("activate");
  console.log("== インストール ==");
  ok(w.stores.get(v1.CACHE).size===new Set(v1.SHELL.map(u=>new URL(u,SCOPE).href)).size,"SHELL を ぜんぶ キャッシュ（"+w.stores.get(v1.CACHE).size+"）");
  console.log("== 写真・絵 の キャッシュ ==");
  let r=await v1.get(PHOTO);ok(r.body==="img1:grass_batta.jpg"&&w.stores.get(v1.IMG).has(PHOTO)&&!w.stores.get(v1.CACHE).has(PHOTO),"はじめて 見た 写真は 画像用の キャッシュに 入る（版つきの キャッシュには 入れない）");
  await v1.get(CHAR);await v1.get(TRIP);ok(w.stores.get(v1.IMG).size===3,"キャラの絵・旅の写真も 同じ");
  r=await v1.get(SCOPE+"img/zukan/nope.jpg");ok(r.status===404&&!w.stores.get(v1.IMG).has(SCOPE+"img/zukan/nope.jpg"),"無い 画像（404）は キャッシュしない");
  w.online=false;w.log.length=0;r=await v1.get(PHOTO);ok(r&&r.body==="img1:grass_batta.jpg","オフラインでも 見た 写真は 出る");
  r=await v1.get(SCOPE+"img/zukan/river_medaka.jpg");ok(r&&r.type==="error","オフラインで まだ 見ていない 写真は エラー（アプリが 絵文字に 切りかえる）");
  w.online=true;
  console.log("== 更新（VERSION が 変わる）==");
  const SRC2=SRC.replace(/const VERSION = "[^"]*"/,'const VERSION = "TEST-2"');const v2=boot(w,SRC2);for(const u of v2.SHELL)w.net[new URL(u,SCOPE).href]="v2:"+u;
  await v2.ev("install");await v2.ev("activate");
  ok(!w.stores.has(v1.CACHE)&&w.stores.has(v2.CACHE),"古い 版の キャッシュは 消える");
  ok(w.stores.has(v2.IMG)&&w.stores.get(v2.IMG).size===3,"写真・絵 の キャッシュは 更新しても 残る（"+w.stores.get(v2.IMG).size+"）");
  w.online=false;r=await v2.get(PHOTO);ok(r&&r.body==="img1:grass_batta.jpg","更新の あと オフラインでも 写真が 出る");
  r=await v2.get(SCOPE,{mode:"navigate"});ok(r&&r.body==="v2:./","更新の あとは 新しい 本体が 出る");
  r=await v2.get(SCOPE+"nowhere/",{mode:"navigate"});ok(r&&r.body==="v2:./index.html","オフラインで 知らない 場所は index.html");
  w.online=true;
  console.log("== 差し替えた 画像 ==");
  w.net[PHOTO]="img2:grass_batta.jpg";w.log.length=0;
  r=await v2.get(PHOTO);ok(r.body==="img1:grass_batta.jpg"&&w.log.length===0,"7日 たつまでは キャッシュを そのまま 返す（通信しない）");
  w.now+=8*24*3600*1000;w.log.length=0;
  r=await v2.get(PHOTO);ok(r.body==="img1:grass_batta.jpg"&&w.log.length===1&&/no-cache/.test(w.log[0]),"7日 たったら すぐ 返しつつ、裏で 取りなおす");
  r=await v2.get(PHOTO);ok(r.body==="img2:grass_batta.jpg","つぎに 見たときは 新しい 画像");
  w.now+=8*24*3600*1000;w.online=false;r=await v2.get(PHOTO);ok(r&&r.body==="img2:grass_batta.jpg","古くなっても オフラインなら キャッシュを 返す");
  w.online=true;
  console.log("== キャラの絵は 版ごとに 取りなおす（同じ 名前の まま 描き直した 絵。2026-12-05）==");
  {const m=w.stores.get(v2.IMG);const keysOf=u=>[...m.keys()].filter(k=>k===u||k.startsWith(u+"?"));const ver=s=>SRC.replace(/const VERSION = "[^"]*"/,'const VERSION = "'+s+'"');
   const quick=s=>s.replace(/const IMG_WAIT_MS = \d+/,"const IMG_WAIT_MS = 40"); // 待ち時間を 40ms に（テストを 速く）
   const up=async(src,tag)=>{const v=boot(w,src);for(const u of v.SHELL)w.net[new URL(u,SCOPE).href]=tag+":"+u;await v.ev("install");await v.ev("activate");return v};
   const wait=ms=>new Promise(r=>setTimeout(r,ms));const OWL=SCOPE+"img/chars/hourin.png";
   // (1) v1 の 版で しまった 絵（kugaan）。いまは v2。サーバーの 絵を 描き直した
   ok(keysOf(CHAR).length===1&&/\?kv=/.test(keysOf(CHAR)[0])&&!m.has(CHAR),"キャラの絵は 版つきの キーで しまう: "+keysOf(CHAR)[0].replace(SCOPE,""));
   w.net[CHAR]="img2:kugaan.png";w.log.length=0;
   r=await v2.get(CHAR);ok(r.body==="img2:kugaan.png"&&w.log.length===1&&/kugaan\.png\?kv=TEST-2 \[no-cache\]$/.test(w.log[0]),"版が 上がった あとの 1回目は、版つきの 名前で ネットから 取りなおして 描き直した 絵を 出す");
   ok(keysOf(CHAR).length===1&&keysOf(CHAR)[0].endsWith("kv=TEST-2"),"前の 版の ぶんは 消えて、いまの 版の 1つだけ 残る");
   w.log.length=0;r=await v2.get(CHAR);ok(r.body==="img2:kugaan.png"&&w.log.length===0,"2回目からは キャッシュを 返す（通信しない）");
   ok(m.has(PHOTO)&&m.has(TRIP)&&m.size===3,"写真（zukan・photo）は 前の キーの まま 残る（キャラの絵の 入れかえで 消えない）");
   // (2) 公開ずみの 版（キーに 版が 無い）で 絵を しまった 端末
   m.set(OWL,new Res("old:hourin.png",{date:new Date(w.now).toUTCString()}));w.net[OWL]="new:hourin.png";
   r=await v2.get(OWL);ok(r.body==="new:hourin.png"&&!m.has(OWL)&&keysOf(OWL).length===1,"公開ずみの 版で しまった 絵（版なしの キー）も、1回目で 描き直した 絵に 入れかわる");
   // (3) いまの 版の 絵が 7日 たった：すぐ 返して 裏で 取りなおす（同じ キーに 上書き）
   w.net[OWL]="new2:hourin.png";w.now+=8*24*3600*1000;w.log.length=0;
   r=await v2.get(OWL);ok(r.body==="new:hourin.png"&&w.log.length===1&&/\[no-cache\]/.test(w.log[0]),"7日 たった キャラの絵は すぐ 返しつつ、裏で 取りなおす");
   r=await v2.get(OWL);ok(r.body==="new2:hourin.png"&&keysOf(OWL).length===1&&keysOf(OWL)[0].endsWith("kv=TEST-2"),"つぎに 見たときは 新しい 絵（キーは 1つの まま）");
   // (4) つぎの 版に 上げた 直後に オフライン：前の 絵を 出す（消さない）
   let v3=await up(quick(ver("TEST-3")),"v3");w.net[OWL]="v3:hourin.png";w.online=false;
   r=await v3.get(OWL);ok(r&&r.body==="new2:hourin.png"&&keysOf(OWL).length===1,"版が 上がっても オフラインなら 前の 絵を 出す（消さない）");w.online=true;
   // (5) 取りなおしの 途中で 通信が 切れて しまえなかった：前の 絵を 出し、前の 絵も 消えない。つぎは 取りなおせる
   w.putFail=1;r=await v3.get(OWL);ok(r&&r.body==="new2:hourin.png"&&keysOf(OWL).length===1&&keysOf(OWL)[0].endsWith("kv=TEST-2"),"取りなおしの 途中で 切れたら 前の 絵を 出す（前の 絵は 消えない）");
   r=await v3.get(OWL);ok(r&&r.body==="v3:hourin.png"&&keysOf(OWL).length===1&&keysOf(OWL)[0].endsWith("kv=TEST-3"),"その つぎは 取りなおせて、前の ぶんと 入れかわる");
   // (6) おそい 回線：待ち時間（40ms）を すぎたら 前の 絵を 出す。裏で しまえた 絵は つぎから 出る
   const v4=await up(quick(ver("TEST-4")),"v4");w.net[OWL]="v4:hourin.png";w.net[CHAR]="v4:kugaan.png";w.slow=200;
   const p1=v4.get(OWL);await wait(90);const firstMs=v4.ms();
   r=await v4.get(CHAR);const secondMs=v4.ms();const r1=await p1;
   ok(r1&&r1.body==="v3:hourin.png"&&firstMs>=35&&firstMs<150,"おそい ときは 待ち時間で 切りあげて 前の 絵を 出す: "+firstMs+"ms");
   ok(r&&r.body==="img2:kugaan.png"&&secondMs<30,"いちど おそかったら、つぎの 絵は 待たずに 前の 絵を 出す: "+secondMs+"ms");
   w.slow=0;w.log.length=0;r=await v4.get(OWL);ok(r&&r.body==="v4:hourin.png"&&w.log.length===0&&keysOf(OWL).length===1&&keysOf(OWL)[0].endsWith("kv=TEST-4"),"裏で しまえた 絵は つぎから 出る（通信しない）");
   // (7) 同じ 絵を 同時に 2回：取りに いくのは 1回、どちらにも 新しい 絵
   const v5=await up(ver("TEST-5"),"v5");w.net[OWL]="v5:hourin.png";w.log.length=0;
   {const [ra,rb]=await Promise.all([v5.get(OWL),v5.get(OWL)]);ok(ra.body==="v5:hourin.png"&&rb.body==="v5:hourin.png"&&ra!==rb&&w.log.length===1&&keysOf(OWL).length===1,"同じ 絵を 同時に 2回 たのまれても、取りに いくのは 1回。どちらにも 新しい 絵を 返す")}
   // (8) サーバーから 絵が 無くなった（404）：前の 絵の まま。前の 絵も 無ければ 404 を そのまま 返す
   delete w.net[OWL];const v6=await up(ver("TEST-6"),"v6");r=await v6.get(OWL);ok(r&&r.body==="v5:hourin.png"&&keysOf(OWL).length===1,"サーバーに 無くなった 絵は 前の 絵の まま 出す");
   r=await v6.get(SCOPE+"img/chars/nobody.png");ok(r.status===404&&keysOf(SCOPE+"img/chars/nobody.png").length===0,"無い 絵（404）は キャッシュしない");
   // (9) はじめての 絵が しまえなかった（容量が いっぱい など）：その場では 絵を 出す
   const NEWC=SCOPE+"img/chars/keroon.png";w.net[NEWC]="img:keroon.png";w.putFail=1;r=await v6.get(NEWC);ok(r&&r.body==="img:keroon.png"&&keysOf(NEWC).length===0,"しまえなくても、ネットが つながって いれば 絵は 出る");
   r=await v6.get(NEWC);ok(r&&r.body==="img:keroon.png"&&keysOf(NEWC).length===1,"つぎは しまえる");
   // (10) オフライン
   w.online=false;r=await v6.get(SCOPE+"img/chars/never.png");ok(r&&r.type==="error","オフラインで まだ 見ていない 絵は エラー（アプリが 絵文字に 切りかえる）");
   r=await v6.get(NEWC);ok(r&&r.body==="img:keroon.png","オフラインでも しまった 絵は 出る");
   r=await v6.get(PHOTO);ok(r&&r.body==="img2:grass_batta.jpg","写真は 版が 上がっても オフラインで 出る");w.online=true}
  console.log("== 本体の 更新に 失敗 ==");
  const w3=world();const a=boot(w3,SRC);for(const u of a.SHELL)w3.net[new URL(u,SCOPE).href]="v1:"+u;await a.ev("install");await a.ev("activate");
  delete w3.net[SCOPE+"js/diary.js"];const b=boot(w3,SRC2);let failed=false;try{await b.ev("install")}catch(e){failed=true}
  ok(failed&&w3.stores.get(a.CACHE).size>0,"ファイルが 1つ 欠けた 更新は 入らず、前の 版が 残る");
  console.log(bad?`\n${bad} 件の問題あり`:"\nOK");process.exit(bad?1:0);
})().catch(e=>{console.log("ERR",e);process.exit(1)});
