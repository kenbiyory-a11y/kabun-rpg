// ---------- 状態（localStorage） ----------
const SAVE_KEY="kabun5", OLD_KEYS=["kabun4"];
const PREV_KEY="kabun5-prev";     // 全消去・読み込みの直前の退避（↩️ で戻せる）
const BROKEN_KEY="kabun5-broken"; // 読めなかったセーブの退避（⚙️ から書き出せる）
// 絵文字（国旗の地域表示記号を含む）の判定。render.js / voice.js で共用
const EMOJI_RE=/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u;
// 画像トークン [img:pref/32.svg] / [img:photo/x.jpg|🏰]（| の後ろは画像が無いときの絵文字）。q や選択肢に書くと rich() が <img> にする
var IMG_BASE="./img/"; // 画像の置き場所（dev/ のページは "../img/" に差し替える）
const PIC_RE=/\[img:([\w\/.-]+)(?:\|([^\]]*))?\]/g;
function isPic(s){return EMOJI_RE.test(String(s))||/\[img:/.test(String(s))}
function stripPic(s){return String(s).replace(PIC_RE,"")}
function picFail(im){try{im.replaceWith(document.createTextNode(im.dataset.fb||"🖼️"))}catch(e){}}
const H=()=>({n:0,best:0,miss:{},last:[]});
const FRESH=()=>({name:"",kids:[],intro:0,ch:0,str:0,wise:0,world:0,heart:0,view:"growth",sub:"menu",line:0,hp:50,foe:null,sess:null,
  daily:{d:"",done:{},score:{},diary:false,bonus:false,bonusNet:false,explore:null},cap:1,explore:null,seen:{},uraHp:{},foeKeep:null,
  lv:{num:1,eng:1,flag:1,animal:1},rev:{num:[],eng:[],flag:[],animal:[]},hist:{num:H(),eng:H(),flag:H(),animal:H()},
  used:{},items:{net:0},dex:{},flags:{},custom:[],chips:null,voice:true,se:true,
  msg:null,diary:[],emo:"🌟",chip:null,memories:[],memo:"📸",part:"daily",pidx:-1,bgm:"gen1",bgmOn:true});
function valid(o){return !!(o&&typeof o==="object"&&typeof o.ch==="number"&&typeof o.view==="string"&&STATS.every(k=>typeof o[k]==="number"&&isFinite(o[k]))&&typeof o.name==="string"&&Array.isArray(o.diary))}
function migrate(){
  const fresh=FRESH();
  for(const k of STATS)S[k]=Math.max(0,Math.floor(Number(S[k])||0));
  if(typeof S.ch!=="number"||!isFinite(S.ch))S.ch=0;S.ch=Math.max(0,Math.floor(S.ch));
  for(const key of ["daily","lv","rev","hist","used","items","dex","flags","seen","uraHp"])if(!S[key]||typeof S[key]!=="object"||Array.isArray(S[key]))S[key]=fresh[key];
  // うらボス と たたかっている途中で 閉じたとき：のこり HP を おぼえて（たおしていたら ずかんへ）、ぬし との たたかいかけ を もどす
  if(S.foe&&typeof S.foe==="object"&&S.foe.ura){if(typeof S.foe.hp==="number"&&S.foe.hp<=0)S.dex[S.foe.ura]=S.dex[S.foe.ura]||{d:ymd(),n:1};else if(typeof S.foe.hp==="number")S.uraHp[S.foe.ura]=S.foe.hp;S.foe=(S.foeKeep&&typeof S.foeKeep==="object")?S.foeKeep:null}
  S.foeKeep=null;
  if(!S.daily.done||typeof S.daily.done!=="object")S.daily.done={};if(!S.daily.score||typeof S.daily.score!=="object")S.daily.score={};
  for(const c of CATS){
    if(typeof S.lv[c]!=="number")S.lv[c]=1;if(!Array.isArray(S.rev[c]))S.rev[c]=[];
    if(!S.hist[c]||typeof S.hist[c]!=="object")S.hist[c]=H();else{const h=S.hist[c];h.n=h.n||0;h.best=h.best||0;if(!h.miss||typeof h.miss!=="object")h.miss={};if(!Array.isArray(h.last))h.last=[]}
    // 旧セーブ：出題済みが配列の添字だったので id に変換する
    S.used[c]=Array.isArray(S.used[c])?S.used[c].map(x=>typeof x==="number"?legacyId(c,x):x).filter(x=>typeof x==="string"):[];
  }
  if(!Array.isArray(S.custom))S.custom=[];if(typeof S.items.net!=="number")S.items.net=0;
  if(typeof S.intro!=="number")S.intro=0;
  if(!Array.isArray(S.kids))S.kids=[];S.kids=S.kids.filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim()).slice(0,KIDS_MAX);
  // 旧セーブ（flags.intro が無い）を初めて読むとき：すでに遊んでいる人には はじまりの おはなし を出さず、いまの なまえ を かぞく に入れる（一度きり）
  if(S.flags.intro===undefined){S.flags.intro=!!S.name;if(S.name&&!S.kids.includes(S.name)&&S.kids.length<KIDS_MAX)S.kids.push(S.name)}
  if(typeof S.voice!=="boolean")S.voice=true;if(typeof S.se!=="boolean")S.se=true;if(typeof S.cap!=="number")S.cap=1;
  if(typeof S.chip!=="string")S.chip=null;
  // おもいで（シアター）は v2 では UI から外したが、データは残す
  if(!Array.isArray(S.memories))S.memories=[];for(const d of S.memories)if(!Array.isArray(d.media))d.media=[];
  S.diary=S.diary.filter(d=>{if(d.p){d.media=[{id:d.p,type:"photo"},...(d.media||[])];delete d.p}if(Array.isArray(d.media)&&d.media.length){S.memories.push({date:d.date,e:d.e,t:d.t,media:d.media});return false}delete d.media;return true});
  if(typeof S.memo!=="string")S.memo="📸";if(typeof S.bgm!=="string")S.bgm="gen1";if(typeof S.bgmOn!=="boolean")S.bgmOn=true;S.part="daily";
  // 旧：1問ごとのクイズ状態は捨てる。戦っていた かべ のHPは S.foe に引き継ぐ
  delete S.quiz;delete S.ans;
  // 2026-10-28：第8話 ケローン と 第10話 サメーン を足して 9章 → 11章にした。旧セーブの章番号を一度だけ直す（7 以下はそのまま）
  if(!S.flags.ch11){S.flags.ch11=true;const mv=n=>n<=7?n:n===8?9:11;if(typeof S.ch==="number")S.ch=mv(S.ch);if(S.foe&&typeof S.foe.ch==="number")S.foe.ch=mv(S.foe.ch)}
  if(S.ch>CHAPTERS.length)S.ch=CHAPTERS.length;
  if(S.foe&&typeof S.foe==="object"&&!S.foe.trial&&CHAPTERS[S.ch]&&S.foe.id!==CHAPTERS[S.ch].foe.id)S.foe=null;
  if(S.flags.outIntro===undefined&&S.ch>6)S.flags.outIntro=true; // すでに そとで ぬし を倒している旧セーブには「はじめて そとに出た よる」を出さない // 章番号を直した結果 ぬし が入れ替わったら、戦いかけは捨てる
  if(S.daily.explore!==undefined&&typeof S.daily.explore!=="string")S.daily.explore=null;
  if(S.explore&&(typeof S.explore!=="object"||!Array.isArray(S.explore.spots)||!S.explore.area||!S.explore.pos||typeof S.explore.pos.x!=="number"||typeof S.explore.pos.y!=="number"))S.explore=null;
  if(typeof S.foehp==="number"&&S.ch<CHAPTERS.length&&S.foehp>0){S.foe=mkFoe(S.ch);S.foe.hp=Math.min(S.foe.max,S.foehp)}delete S.foehp;
  if(S.foe&&(typeof S.foe!=="object"||S.foe.ch!==S.ch||typeof S.foe.hp!=="number"||S.ch>=CHAPTERS.length))S.foe=null;
  if(S.foe){const base=mkFoe(S.ch);for(const key of Object.keys(base))if(S.foe[key]===undefined)S.foe[key]=base[key]}
  if(!["growth","battle","diary","settings"].includes(S.view))S.view="growth";
  if(S.view==="diary"&&S.sub==="dentry"&&!S.diary[S.pidx])S.sub="menu";
  if(!["menu","dentry","backup","stats","cap","sound","pin","dev","paste","kids","voicepick"].includes(S.sub))S.sub="menu";
  if(S.sess&&(typeof S.sess!=="object"||!CATS.includes(S.sess.cat)||!Array.isArray(S.sess.items)||!Array.isArray(S.sess.res)||typeof S.sess.i!=="number"||S.sess.i<0||S.sess.i>S.sess.items.length))S.sess=null;
  if(S.sess&&S.sess.d!==ymd()&&!S.sess.result&&!settleSess())S.sess=null; // きのうの セッション：5問とも 答え終わっていれば 採点して 結果を のこす。途中なら 捨てる
  if(typeof S.hp!=="number"||S.hp<=0||S.hp>maxHp())S.hp=maxHp();
  S.line=0;S.msg=null;
}
let S=FRESH();
const UI={busy:false,busyText:"",exportText:null,pendingImport:null,confirm:false,draft:"",quota:"",lockUntil:0,pinBuf:"",pinNew:"",unlockUntil:0,pinFail:0,pinLockUntil:0,saveErr:false,replay:false,introSaid:false,sayPrefix:null,active:false,loadWarn:false,tapFn:null,doneSaid:"",pcheckUntil:0,pnext:null,enc:null,caught:null,caughtSaid:false,dexId:null,mgForce:null,mgLast:null,mgSaid:null};
// kabun5 → kabun4 の順に読む。kabun5 があるのに読めないときは BROKEN_KEY に退避してから古い方を読む（上書きで失わないように）
function load(){for(const key of [SAVE_KEY,...OLD_KEYS]){let v=null;try{v=localStorage.getItem(key)}catch(e){}if(!v)continue;
    try{const o=JSON.parse(v);if(valid(o)){S=Object.assign(FRESH(),o);return key}}catch(e){}
    if(key===SAVE_KEY){UI.loadWarn=true;try{if(!localStorage.getItem(BROKEN_KEY))localStorage.setItem(BROKEN_KEY,v)}catch(e){}}}
  return null}
function save(){if(UI.stale)return; // ほかの タブ・まど が 新しい セーブを 書いた（app.js の storage イベント）。古い 中身で 上書きしない
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));UI.saveErr=false}catch(e){UI.saveErr=true}}
// 全消去・読み込みの直前に、いまのセーブを「ひとつ前」として退避する
function stashPrev(){try{const v=localStorage.getItem(SAVE_KEY);if(v)localStorage.setItem(PREV_KEY,v)}catch(e){}}
// 日付が変わったら きょうの分 をリセット（端末のローカル日付）。採点ずみの結果画面は残す
// 5問とも 答え終わって「つぎへ」を 押していない セッションを 採点する（日付が 変わって 捨てられる 前に。きのうの 分として 数え、きょうの 回数は 減らさない）
function settleSess(){const s=S.sess;if(!s||s.result||!Array.isArray(s.items)||!Array.isArray(s.res)||!s.items.length||s.res.length<s.items.length)return false;
  try{s.i=s.items.length;s.phase=null;s.pending=false;s.msg=null;finishSession()}catch(e){return false}return !!s.result}
function dayRoll(){const t=ymd();if(S.daily.d!==t){if(S.sess&&S.sess.d!==t)settleSess();S.daily={d:t,done:{},score:{},diary:false,bonus:false,bonusNet:false,explore:null};if(S.sess&&S.sess.d!==t&&!S.sess.result)S.sess=null;if(S.explore&&S.explore.d!==t)S.explore=null;return true}return false}
const $=id=>document.getElementById(id);
// 入力欄に 文字を 入れている 途中か（裏の 読み込みが 終わったときに 描きなおして 入力を 消さないため）
function typing(){try{const a=document.activeElement;return !!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))}catch(e){return false}}
function el(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function esc(s){return String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
// esc に加えて、国旗の絵文字（地域表示記号2文字）を同梱 SVG の <img> に置き換える（画像が無い国はそのまま）
const FLAG_RE=/[\u{1F1E6}-\u{1F1FF}]{2}/gu;
function rich(s){return esc(s).replace(PIC_RE,(m,p,fb)=>`<img class="pic" src="./img/${p}" alt="" data-fb="${fb||"🖼️"}" onerror="picFail(this)">`).replace(FLAG_RE,m=>{const code=Array.from(m).map(c=>String.fromCharCode(c.codePointAt(0)-0x1F1E6+97)).join("");return FLAG_CODES.has(code)?`<img class="flag" src="./img/flags/${code}.svg" alt="${code}">`:m})}
// 進化段階：倒した章の evolve から求める（S.ch は戻さないので不可逆）
function stageIdx(){let s=0;for(let i=0;i<S.ch&&i<CHAPTERS.length;i++)if(CHAPTERS[i].evolve!=null)s=CHAPTERS[i].evolve;return Math.min(s,STAGES.length-1)}
function statSum(){return STATS.reduce((a,k)=>a+S[k],0)}
function level(){return 1+Math.floor(statSum()/LV_DIV)}
function hpClass(r){return r<.25?"bad":r<.5?"mid":""}
function mb(n){return (n/1048576).toFixed(1)+" MB"}
function ymd(d){d=d||new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function addDays(iso,n){const [y,m,d]=String(iso).split("-").map(Number);return ymd(new Date(y,m-1,d+n))}
function parseDate(s){const [y,m,d]=String(s).split("/").map(Number);return new Date(y||2000,(m||1)-1,d||1).getTime()}
function todayJ(){const d=new Date();return `${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`}
