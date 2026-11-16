// 問題データの点検：node dev/checkquiz.js .
// 各分野の問題数、id の重複、正解が はずれ に含まれていないか、形式・レベルの値、新しすぎる絵文字 を確認する
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=process.argv[2]||".";
const ctx={console};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,"js/quiz.js"),"utf8"),ctx); // QUIZ の器だけ使う（const なので runInContext("QUIZ") で取り出す）
const QUIZ=vm.runInContext("QUIZ",ctx);
const NEW_EMOJI=/[\u{1FAB0}-\u{1FABF}\u{1FAC0}-\u{1FAFF}\u{1FA70}-\u{1FA7C}]/u; // Unicode 13 以降の新しめの絵文字（🪰🪼🫘🪽 など）
let bad=0;const warn=(m)=>{bad++;console.log("  NG:",m)};let info=0;const note=(m)=>{info++;console.log("  --:",m)};
const EXTRA={flag:["pref.js","trip.js"]}; // 同じ分野に push する追加ファイル
const PIC_RE=/\[img:([\w\/.-]+)(?:\|([^\]]*))?\]/g;
const picOK=(id,s)=>{for(const m of String(s).matchAll(PIC_RE)){const f=path.join(ROOT,"img",m[1]);if(!fs.existsSync(f)){if(m[2])note(`${id}: 写真が無いので絵文字で出る ${m[1]}`);else warn(`${id}: 画像が無い ${m[1]}`)}}};
for(const cat of ["num","eng","flag","animal"]){
  const p=path.join(ROOT,`js/quiz/${cat}.js`);if(!fs.existsSync(p)){warn(`${cat}.js が無い`);continue}
  vm.runInContext(fs.readFileSync(p,"utf8"),ctx,{filename:cat+".js"});
  for(const ex of (EXTRA[cat]||[])){const q=path.join(ROOT,`js/quiz/${ex}`);if(!fs.existsSync(q)){warn(`${ex} が無い`);continue}vm.runInContext(fs.readFileSync(q,"utf8"),ctx,{filename:ex})}
  const qs=QUIZ[cat];const ids=new Set();const lv={1:0,2:0,3:0};const t={pick:0,ico:0,listen:0};
  for(const q of qs){
    if(!q.id||!q.id.startsWith(cat+"_"))warn(`${cat}: id が変 ${q.id}`);
    if(ids.has(q.id))warn(`${cat}: id 重複 ${q.id}`);ids.add(q.id);
    if(!["pick","ico","listen"].includes(q.t))warn(`${q.id}: t=${q.t}`);else t[q.t]++;
    if(![1,2,3].includes(q.lv))warn(`${q.id}: lv=${q.lv}`);else lv[q.lv]++;
    if(typeof q.a!=="string"||!q.a)warn(`${q.id}: a が無い`);
    if(!Array.isArray(q.d)||q.d.length<1||q.d.length>2)warn(`${q.id}: d の数 ${q.d&&q.d.length}`);
    else if(q.d.includes(q.a))warn(`${q.id}: 正解が はずれ に含まれる`);
    else if(new Set(q.d).size!==q.d.length)warn(`${q.id}: はずれ が重複`);
    if(q.t==="listen"&&!q.say)warn(`${q.id}: listen なのに say が無い`);
    if(q.t!=="listen"&&!q.q&&!q.sub)warn(`${q.id}: q も sub も無い`);
    for(const s of [q.q,q.a,...(q.d||[])])if(NEW_EMOJI.test(String(s).replace(/🪲/g,"")))warn(`${q.id}: 新しい絵文字 ${s}`); // 🪲 はカブーン本体で使っているので許可
    for(const s of [q.a,...(q.d||[])])if(!/\[img:/.test(String(s))&&Array.from(String(s)).length>12)warn(`${q.id}: 選択肢が長い「${s}」`);
    for(const s of [q.q,q.a,...(q.d||[])])picOK(q.id,s);
    if(/\[img:/.test(String(q.q))&&(!q.sub||!q.say))warn(`${q.id}: 画像の問題には sub と say が要る`);
    if(q.g===undefined)warn(`${q.id}: g が無い`);
  }
  for(let i=1;i<=15;i++){const id=`${cat}_a${String(i).padStart(2,"0")}`;if(!ids.has(id))warn(`${cat}: 既存問題 ${id} が無い`)}
  console.log(`${cat}: ${qs.length}問　lv1 ${lv[1]} / lv2 ${lv[2]} / lv3 ${lv[3]}　pick ${t.pick} / ico ${t.ico} / listen ${t.listen}`);
  if(qs.length<30)warn(`${cat}: 30問より少ない（${qs.length}）`);
  if(lv[1]<12)warn(`${cat}: lv1 が12問より少ない（${lv[1]}）。lv1 は3日で尽きるので多めに`);
}
// 国データ：svg があるか、sw.js の SHELL に入っているか
const COUNTRIES=vm.runInContext("typeof COUNTRIES==='undefined'?[]:COUNTRIES",ctx);
const sw=fs.readFileSync(path.join(ROOT,"sw.js"),"utf8");const dataJs=fs.readFileSync(path.join(ROOT,"js/data.js"),"utf8");
for(const c of COUNTRIES){
  if(!fs.existsSync(path.join(ROOT,`img/flags/${c.c}.svg`)))warn(`国旗の画像が無い: ${c.c}`);
  if(!sw.includes(`./img/flags/${c.c}.svg`))warn(`sw.js の SHELL に無い: ${c.c}`);
  if(!new RegExp(`\\b${c.c}\\b`).test(dataJs.split("FLAG_CODES")[1]||""))warn(`data.js の FLAG_CODES に無い: ${c.c}`);
  for(const l of c.like||[])if(!COUNTRIES.some(x=>x.c===l))warn(`${c.c} の like に無い国: ${l}`);
}
console.log(`国：${COUNTRIES.length}か国（lv1 ${COUNTRIES.filter(c=>c.lv===1).length} / lv2 ${COUNTRIES.filter(c=>c.lv===2).length} / lv3 ${COUNTRIES.filter(c=>c.lv===3).length}）`);
// ずかん：id の重複、エリア、まめちしき の長さ、img / cut の印と ファイル
vm.runInContext(fs.readFileSync(path.join(ROOT,"js/zukan.js"),"utf8"),ctx,{filename:"zukan.js"});
const ZUKAN=vm.runInContext("ZUKAN",ctx);const zids=new Set();const perArea={};
for(const z of ZUKAN){
  if(zids.has(z.id))warn(`zukan: id 重複 ${z.id}`);zids.add(z.id);perArea[z.area]=(perArea[z.area]||0)+1;
  if(!z.id.startsWith(z.area+"_"))warn(`zukan: id と area が合わない ${z.id}`);
  if(Array.from(String(z.fact)).length>20)warn(`zukan: まめちしき が長い ${z.id}`);
  if(/[一-龥]/.test(z.n+z.fact+z.say))warn(`zukan: 漢字が入っている ${z.id}`);
  const jp=path.join(ROOT,`img/zukan/${z.id}.jpg`),cp=path.join(ROOT,`img/zukan/${z.id}_cut.png`);
  if(z.img&&!fs.existsSync(jp))warn(`zukan: img:true なのに 写真が無い ${z.id}`);if(!z.img&&fs.existsSync(jp))warn(`zukan: 写真があるのに img:true が無い ${z.id}`);
  if(z.cut&&!fs.existsSync(cp))warn(`zukan: cut:true なのに かげ が無い ${z.id}`);if(!z.cut&&fs.existsSync(cp))warn(`zukan: かげ があるのに cut:true が無い ${z.id}`);
  if(z.img&&!fs.readFileSync(path.join(ROOT,"img/zukan/CREDITS.md"),"utf8").includes(`| ${z.id}.jpg |`))warn(`zukan: 出典が CREDITS.md に無い ${z.id}`);
}
console.log("ずかん："+Object.entries(perArea).map(([a,n])=>`${a} ${n}`).join(" / ")+`　写真 ${ZUKAN.filter(z=>z.img).length}　かげ ${ZUKAN.filter(z=>z.cut).length}`);
// 旅の写真：img/photo に あるのに どの問題も 使っていない 写真（余り）が ないか
const allQ=JSON.stringify(QUIZ);
for(const f of fs.readdirSync(path.join(ROOT,"img/photo")).filter(f=>/\.jpe?g$/i.test(f)))if(!allQ.includes(`[img:photo/${f}`))warn(`img/photo/${f} を 使う問題が 無い（問題を 足すか 写真を 消す）`);
// キャラの絵：data.js の CHAR_FILES（起動時に 読みに行く 一覧）と img/chars/*.png が 合っているか
const cfm=dataJs.match(/const CHAR_FILES=\[([^\]]*)\]/),chm=dataJs.match(/const CHARS=\{([\s\S]*?)\};/);
if(!cfm||!chm)warn("data.js に CHAR_FILES か CHARS が 無い");
else{const cids=cfm[1].match(/[a-z0-9_]+/g)||[],keys=(chm[1].match(/[a-z0-9_]+(?=:")/g)||[]),pngs=fs.readdirSync(path.join(ROOT,"img/chars")).filter(f=>f.endsWith(".png")).map(f=>f.slice(0,-4));
  for(const id of cids){if(!pngs.includes(id))warn(`CHAR_FILES に あるのに 絵が 無い: ${id}`);if(!keys.includes(id))warn(`CHAR_FILES の id が CHARS に 無い: ${id}`)}
  // CHARS の id と 同じ 名前なのに 一覧に 無い → 入れ忘れ（NG）。id で ない 名前の 画像は、まだ 使い道を 決めていない 置きもの として 数える だけ
  const loose=[];for(const p of pngs)if(!cids.includes(p)){if(keys.includes(p))warn(`img/chars/${p}.png が CHAR_FILES に 無い（このままでは 表示されない）`);else loose.push(p)}
  console.log(`キャラの絵：${cids.length}まい`+(loose.length?`（ほかに、名前が CHARS の id で ない 画像が ${loose.length}まい。ゲームでは 使われない）`:""))}
console.log((info?`（写真待ち ${info} 件）\n`:"")+(bad?`${bad} 件の問題あり`:"OK"));
process.exit(bad?1:0);
