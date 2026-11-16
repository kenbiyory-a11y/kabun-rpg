// Node 用の簡易ハーネス：ブラウザ依存をスタブして、ゲームロジックのファイルと tests.js を同じコンテキストで実行する
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=process.argv[2];
const store={};
const ctx={console,Date,Math,JSON,Object,Array,String,Number,Boolean,Set,Map,Promise,RegExp,Error,process,
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},__store:store,
  document:{addEventListener(){},getElementById(){return null},querySelectorAll(){return []}},
  navigator:{},matchMedia:()=>({matches:true}),setTimeout,clearTimeout,setInterval,clearInterval,
  Audio:function(){},URL:{createObjectURL(){return ""},revokeObjectURL(){}},
  sfx(){},render(){},playFx(){},typeText(){},requestAnimationFrame(cb){cb()}}; // 画面と音は読み込まないので空のスタブ
ctx.window=ctx;ctx.globalThis=ctx;
ctx.__imgs=[];ctx.Image=function(){Object.defineProperty(this,"src",{set(v){ctx.__imgs.push(String(v))}})}; // 読みに行った 画像の URL を 記録するだけの にせの Image（chars.js の preloadChars 用）
vm.createContext(ctx);
function loadFile(rel){const p=path.join(ROOT,rel);if(!fs.existsSync(p)){console.log("  (skip, missing)",rel);return false}vm.runInContext(fs.readFileSync(p,"utf8"),ctx,{filename:rel});return true}
["js/data.js","js/quiz.js","js/quiz/num.js","js/quiz/eng.js","js/quiz/flag.js","js/quiz/animal.js","js/quiz/pref.js","js/quiz/trip.js","js/zukan.js","js/state.js","js/media.js","js/backup.js","js/voice.js","js/chars.js","js/minigame.js","js/outside.js"].forEach(loadFile);
vm.runInContext(fs.readFileSync(path.join(__dirname,"tests.js"),"utf8"),ctx,{filename:"tests.js"});
