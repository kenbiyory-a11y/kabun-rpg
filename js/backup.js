// ---------- バックアップの 書き出し・読み込み（json 1つ：なまえ・ステータス・きろく・ずかん） ----------
// 2026-11-16：写真・動画・音楽（おもいでシアター）の zip バックアップは 外した（追加する 画面が 無く、端末にも 無かったため）。
// 端末の IndexedDB "kabun-photos" には さわらない（消さない）。古い zip の バックアップは、zip を ひらいて 中の save.json を 読み込めば 記録は 戻る
const DLP=(window.claude&&typeof window.claude.use==="function")?window.claude.use("downloads").catch(()=>null):Promise.resolve(null);
async function deliver(fname,data,size){
  const dl=await DLP;
  if(dl){await dl.save({filename:fname,data});return `保存しました（${fname}、${size}）`}
  if(!window.claude){const a=document.createElement("a");a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=fname;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);return `保存しました（${fname}、${size}）`}
  return null}
function dlErrMsg(e){const c=e&&e.code;if(c==="declined")return "保存をやめました。";if(c==="too_large")return "大きすぎて保存できません。";return null}
async function exportJson(){
  UI.busy=true;UI.busyText="つくっています…";S.msg=null;render();
  const text=JSON.stringify({app:"kabun",ver:3,exported:new Date().toISOString(),save:S});const fname=`kabun-save-${ymd()}.json`;
  try{const r=await deliver(fname,text,mb(new Blob([text]).size));if(r)S.msg=r;else{UI.exportText=text;S.sub="export"}}
  catch(e){S.msg=dlErrMsg(e);if(!S.msg){UI.exportText=text;S.sub="export"}}
  UI.busy=false;save();render()}
function importJsonText(text){let o=null;try{o=JSON.parse(String(text).trim())}catch(e){}
  if(!(o&&o.app==="kabun"&&valid(o.save))){S.msg="読み込めませんでした。カブーンのセーブデータではないようです。";render();return}
  UI.pendingImport={idx:o};S.sub="import";render()}
async function importFile(file){
  if(/\.zip$/i.test(file.name)||file.type==="application/zip"||file.type==="application/x-zip-compressed"){S.msg="zip の バックアップは 読み込めなくなりました。zip を ひらいて、中の save.json を えらんでください（きろく は それで 戻ります）。";S.sub="backup";render();return}
  try{importJsonText(await file.text())}catch(e){S.msg="ファイルを読めませんでした。";render()}}
// 読み込む セーブを 組み立てる（migrate と dayRoll を 通す）。形が おかしければ 例外。いまの S には さわらない（途中で 失敗しても かならず もとに もどす）
function prepSave(obj){const keep=S;try{S=Object.assign(FRESH(),obj);migrate();dayRoll();return S}finally{S=keep}}
function applyImport(){const pi=UI.pendingImport;UI.pendingImport=null;if(!pi)return;const {idx}=pi;
  // 先にセーブ本体を組み立てる。壊れていたら端末のデータには触らずにやめる
  let next;try{next=prepSave(idx.save)}
  catch(e){S.msg="読み込めませんでした（セーブデータの形がちがいます）。端末のデータはそのままです。";S.sub="backup";render();return}
  stashPrev();S=next;S.view="settings";S.sub="menu";UI.draft="";
  S.msg=`読み込みました（ひびの記録 ${S.diary.length}こ）。もとに戻すときは「ひとつ前の セーブに もどす」`;save();render()}
// はじめから：いまの セーブを「ひとつ前」に 退避して、あたらしい セーブに する。migrate で flags を はじめての 起動と 同じに そろえる（無いと、なまえを 決めて すぐ 閉じたとき おはなし の 残りが 飛んだ）
function resetAll(){stashPrev();S=FRESH();migrate();UI.draft="";UI.nameDraft="";UI.busy=false;UI.replay=false;UI.introSaid=false;
  for(const key of [SAVE_KEY,...OLD_KEYS]){try{localStorage.removeItem(key)}catch(e){}}dayRoll();S.view="growth";S.sub="menu";render()}
// ↩️ 全消去・読み込みの直前のセーブに戻す
function restorePrev(){let v=null;try{v=localStorage.getItem(PREV_KEY)}catch(e){}
  if(!v){S.msg="ひとつ前のセーブがありません";S.sub="backup";render();return}
  let o=null;try{o=JSON.parse(v)}catch(e){}
  if(!valid(o)){S.msg="ひとつ前のセーブが読めませんでした";S.sub="backup";render();return}
  let next;try{next=prepSave(o)}catch(e){S.msg="ひとつ前のセーブが読めませんでした";S.sub="backup";render();return}
  stashPrev();S=next;S.view="settings";S.sub="menu";UI.replay=false;
  S.msg=`ひとつ前のセーブに戻しました（ひびの記録 ${S.diary.length}こ）`;save();render()}
// 🧩 読めなかったセーブをそのまま書き出す
async function exportBroken(){let v=null;try{v=localStorage.getItem(BROKEN_KEY)}catch(e){}
  if(!v){S.msg="こわれたセーブはありません";render();return}
  UI.busy=true;UI.busyText="つくっています…";S.msg=null;render();const fname=`kabun-broken-${ymd()}.json`;
  try{const r=await deliver(fname,v,mb(new Blob([v]).size));if(r)S.msg=r;else{UI.exportText=v;S.sub="export"}}
  catch(e){S.msg=dlErrMsg(e);if(!S.msg){UI.exportText=v;S.sub="export"}}
  UI.busy=false;render()}

