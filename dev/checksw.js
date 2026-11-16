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
  const w={stores,net:{},online:true,log:[],now:Date.parse("2026-11-14T00:00:00Z"),
    caches:{async open(n){if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {
        async addAll(reqs){const got=[];for(const r of reqs){const q=new Req(r);const res=await w.fetch(q);if(!res.ok)throw new TypeError("addAll "+res.status+" "+q.url);got.push([q.url,res])}for(const [u,res] of got)m.set(u,res)},
        async match(r,opt={}){const u=new Req(r).url;if(m.has(u))return m.get(u).clone();if(opt.ignoreSearch)for(const [k,v] of m)if(strip(k)===strip(u))return v.clone();return undefined},
        async put(r,res){m.set(new Req(r).url,res)}}},
      async keys(){return [...stores.keys()]},async delete(n){return stores.delete(n)}},
    async fetch(q){q=new Req(q);w.log.push(q.url.replace(SCOPE,"")+(q.cache!=="default"?" ["+q.cache+"]":""));if(!w.online)throw new TypeError("Failed to fetch");const h=w.net[q.url];if(h===undefined)return new Res("404",{status:404});return new Res(h,{date:new Date(w.now).toUTCString()})}};
  return w}
function boot(w,src){const L={};const self={addEventListener(t,fn){L[t]=fn},location:new URL(SCOPE+"sw.js"),skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  const FakeDate=class extends Date{static now(){return w.now}};
  const ctx={self,caches:w.caches,fetch:q=>w.fetch(q),URL,Request:Req,Response:Res,Promise,console,Date:FakeDate};vm.createContext(ctx);vm.runInContext(src+";this.__S=SHELL;this.__C=CACHE;this.__I=IMG_CACHE;",ctx);
  const ev=async(t,extra={})=>{const waits=[];let responded=null;const e={waitUntil(x){waits.push(x)},respondWith(x){responded=x},...extra};L[t](e);const r=responded?await responded:undefined;await Promise.all(waits);return r};
  return {ev,SHELL:ctx.__S,CACHE:ctx.__C,IMG:ctx.__I,get:(u,init)=>ev("fetch",{request:new Req(u,init)})}}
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
  console.log("== 本体の 更新に 失敗 ==");
  const w3=world();const a=boot(w3,SRC);for(const u of a.SHELL)w3.net[new URL(u,SCOPE).href]="v1:"+u;await a.ev("install");await a.ev("activate");
  delete w3.net[SCOPE+"js/diary.js"];const b=boot(w3,SRC2);let failed=false;try{await b.ev("install")}catch(e){failed=true}
  ok(failed&&w3.stores.get(a.CACHE).size>0,"ファイルが 1つ 欠けた 更新は 入らず、前の 版が 残る");
  console.log(bad?`\n${bad} 件の問題あり`:"\nOK");process.exit(bad?1:0);
})().catch(e=>{console.log("ERR",e);process.exit(1)});
