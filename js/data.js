// ---------- ステータス・技・相性・章 ----------
// 仕様は KABUN_HANDOFF.md「設計書」。数値は定数に寄せ、実データを見て調整する。
const STATS=["str","wise","world","heart"];
const STAT_OF={num:"str",eng:"wise",flag:"world",animal:"heart"};
const STAT_NAME={str:"ちから",wise:"ちえ",world:"はやさ",heart:"こころ"};
const STAT_ICO={str:"💪",wise:"💡",world:"💨",heart:"💗"};
// 分野の表示名（2026-10-28 に すうじ・えいご・こっき・いきもの から広げた。キー num/eng/flag/animal と STATS の対応は変えない）
const CAT={num:{n:"かず",ico:"🔢"},eng:{n:"ことば",ico:"🔤"},flag:{n:"せかい",ico:"🌍"},animal:{n:"しぜん",ico:"🌿"}};
const CATS=Object.keys(CAT);

// とっくん：1セッション5問。正解数 → 上昇（満点は「5 ＋ おまけ 2」）
const SESSION_N=5, GAIN_TABLE=[0,1,2,3,4,7], DIARY_GAIN=1;
// レベル：4ステータスの合計 ÷ 8（固定。レベルごとに増やさない。上限なし）
const LV_DIV=8;
// 🍯 みつ（2026-11-11 に むしとりあみ から変更。セーブのキーは S.items.net のまま）：セッション完了 +1、満点 +2、きょうの5つ で +1、そと の ✨ で +1、上限 9。
// つかいみち：そと で いきもの に にげられたとき（スポットで にげた／ミニゲームに まけた）、1こ つかうと もどってきて もういちど ちょうせん できる。つかまえるのに みつ は いらない。
const ITEM_ICO="🍯",ITEM_N="みつ";
const NET_MAX=9;
// 選択肢を押せるようになるまでの待ち（衝動タップ対策、ms）
const OPT_LOCK_MS=800;

// 固定技（たまご・ようちゅう・さなぎ）：段階ごとに4技、威力＝base＋ステータス
const STAGE_MOVES=[
 {base:6, str:"ごろごろ",        wise:"ぴかっ",          world:"ゆらゆら",      heart:"ぬくぬく"},
 {base:10,str:"ずんずんタックル",wise:"ぴかぴかサーチ",  world:"おちばシャワー",heart:"もぐもぐソング"},
 {base:14,str:"からやぶり",      wise:"しずかなひらめき",world:"ゆめのかぜ",    heart:"ねむりのうた"}
];
// せいちゅう以降：そのステータスの値で習得。king:true はキング限定
const MOVES={
 str:  [{at:0,n:"つのアタック",base:16},  {at:30,n:"かぶとタックル",base:22},{at:70,n:"ひゃくれつつの",base:30},{at:120,n:"おうさまのつの",base:40,king:true}],
 wise: [{at:0,n:"ひらめきパンチ",base:16},{at:30,n:"ひらめきビーム",base:22},{at:70,n:"だいはっけん",base:30},  {at:120,n:"おうさまのひかり",base:40,king:true}],
 world:[{at:0,n:"はばたき",base:16},      {at:30,n:"せかいのかぜ",base:22},  {at:70,n:"ちきゅうスピン",base:30},{at:120,n:"おうさまのかぜ",base:40,king:true}],
 heart:[{at:0,n:"やさしいこえ",base:16},  {at:30,n:"なかまのちから",base:22},{at:70,n:"もりのうた",base:30},    {at:120,n:"おうさまのうた",base:40,king:true}]
};
function moveAt(k,stage,val){if(stage<3){const m=STAGE_MOVES[stage];return {n:m[k],base:m.base}}
  let m=MOVES[k][0];for(const x of MOVES[k]){if(x.king&&stage<4)continue;if(val>=x.at)m=x}return m}
function moveOf(k){return moveAt(k,stageIdx(),S[k])}
function power(k){return moveOf(k).base+S[k]}
// つぎに覚える技までの残り（せいちゅう以降だけ）
function nextMoveInfo(k){if(stageIdx()<3)return null;const st=stageIdx();const x=MOVES[k].find(x=>S[k]<x.at&&(!x.king||st>=4));return x?{n:x.n,left:x.at-S[k]}:null}

// 相性（マークあわせ）：★＝にがて ×1.5、🛡️＝まもり ×0.5、それ以外 ×1（不利なし）
const BATSUGUN=1.5, WEAK_MULT=1, GUARD_MULT=0.5;
function multOf(k,foe){if(foe.weak===k)return BATSUGUN;if(foe.guard===k)return GUARD_MULT;return WEAK_MULT}

// 国旗：絵文字は Windows で文字になるので、img/flags/*.svg（flag-icons、MIT）を同梱して差し替える。ここにある国コードだけ画像になる
const FLAG_CODES=new Set(("jp us cn kr gb fr it de ca au br in es ru mx th "+"vn ph id tw sg my eg tr nl ch se no dk fi gr be ie pl ua ar cl pe za ke nz np sa jm "+"pt at cu mn is cz hu hr ro il ir iq pk bd lk kh mm kz ng gh ma et co ve fj pw").split(" "));

// 進化段階
const STAGES=[{ico:"🥚",name:"たまご",id:"kabun_egg"},{ico:"🐛",name:"ようちゅう",id:"kabun_larva"},{ico:"🫘",name:"さなぎ",id:"kabun_pupa"},{ico:"🪲",name:"せいちゅう",id:"kabun_adult"},{ico:"👑",name:"キング カブーン",id:"kabun_king"}];

// キャラの絵：img/chars/<id>.png（背景が透明の正方形 PNG）を置くと、その絵文字の代わりに表示される。無ければ絵文字のまま
// 例：img/chars/kabun_egg.png、img/chars/kugaan.png。kid1 / kid2 は ⚙️ で登録した なまえ の順
const CHARS={kabun_egg:"🥚",kabun_larva:"🐛",kabun_pupa:"🫘",kabun_adult:"🪲",kabun_king:"👑",
  shell:"🪨",fly:"🪰",soil:"🧱",wind:"❄️",dirt:"🌀",skin:"🥥",gakeen:"🐜",keroon:"🐸",hourin:"🦉",tatsunootoshigon:"🐠",kugaan:"🐉",
  ura_grass_mogura:"🐭",ura_river_oosanshouuo:"🦎",ura_sky_hashibirokou:"🐦",ura_sea_kujira:"🐳",ura_forest_tanuki:"🦝",ura_dino_tyranno:"🦖",ura_deep_ryuuguunotsukai:"🐟",ura_space_hebitsukai:"🐍",
  papa:"👨",mama:"👩",kid1:"🧒",kid2:"🧒",kid3:"🧒"};
// 絵が ある id の 一覧。起動時に 読みに行くのは ここに ある ものだけ（無い絵を 毎回 探しに行かない）。絵を 足したら id を ここに 足す（dev/checkquiz.js が 抜けを 見つける）
const CHAR_FILES=["kabun_egg","kabun_larva","kabun_pupa","kabun_adult","kabun_king","gakeen","keroon","hourin","tatsunootoshigon","kugaan",
  "ura_grass_mogura","ura_river_oosanshouuo","ura_sky_hashibirokou","ura_sea_kujira","ura_forest_tanuki","ura_dino_tyranno","ura_deep_ryuuguunotsukai","ura_space_hebitsukai"];
const STAGE_CHEER=["ぷるぷる！","もぐもぐ！","ぴくっ！","やったー！","さすが おうさま！"];

// 章（かべ）：lv に達すると現れる。倒すと章が進み、evolve があれば進化。全敵の HP は PACE で一括調整
// HP の目安：★連打で 4〜5ターン、ふつう連打で 7〜8ターン（第1話は 4ターン、第2話の小イベントは 3ターン）
const PACE=1.0;
const CHAPTERS=[
 {lv:5, bg:"cave", place:"へや",             title:"だい1わ　からを やぶれ",                    foe:{id:"shell",ico:"🪨",name:"たまごのから",hp:70, dmg:5, weak:"str"},              why:"からは つので つつけば われる",                      win:"バリッ！ からが われた！",evolve:1},
 {lv:8, bg:"cave", place:"へや",             title:"だい2わ　コバエを おいはらえ",              foe:{id:"fly",ico:"🪰",alt:"🦟",name:"コバエ",hp:80,dmg:5,weak:"world"},        why:"かるい むしは かぜで ふきとばせる",                  win:"コバエは とんでいった！ かごが きれいに なった！"},
 {lv:12,bg:"cave", place:"へや",             title:"だい3わ　つちを ほって さなぎの へやを つくれ",foe:{id:"soil",ico:"🧱",name:"かたいつち",hp:220,dmg:7,weak:"wise"},             why:"かたい つちは ぴかっと てらして やわらかい ところを さがす",win:"ほれた！ りっぱな へやで さなぎに なった！",evolve:2},
 {lv:15,bg:"snow", place:"へや",             title:"だい4わ　さむい ふゆを こえろ",              foe:{id:"wind",ico:"❄️",name:"こおりのかぜ",hp:290,dmg:8,weak:"heart"},           why:"さむい かぜも なかまと いれば へっちゃら",            win:"はるが きた！ さなぎは がんばった！"},
 {lv:18,bg:"cave", place:"へや",             title:"だい5わ　さなぎの へやを まもれ",            foe:{id:"dirt",ico:"🌀",name:"くずれるつち",hp:330,dmg:9,weak:"world",guard:"str"},why:"くずれる つちは かぜで ぱたぱた はらう",              win:"へやは ぶじ！ もうすこしで そとだ！"},
 {lv:20,bg:"cave", place:"へや",             title:"だい6わ　さなぎから はいだせ",              foe:{id:"skin",ico:"🥥",name:"さなぎのかわ",hp:360,dmg:10,weak:"str"},            why:"かわは つので やぶる",                                win:"バリバリッ！ つのが でてきた！ カブーンだ！",evolve:3},
 // ---- ここから そと：エリアの ぬし（area は AREAS の id。倒すと つぎの エリアが ひらく）----
 {lv:30,bg:"day",  area:"grass", place:"くさむら の おく", title:"だい7わ　ガキーンと しょうぶ",         foe:{id:"gakeen",ico:"🐜",name:"ガキーン",hp:560,dmg:12,weak:"wise",guard:"str"},   why:"つちの なかに すむ ありは ひかりが にがて。おおきな あごは つのを はじく",            win:"ガキーン「つよいな……じゅえきを わけてやる」"},
 {lv:35,bg:"river",area:"river", place:"かわ の ほとり",   title:"だい8わ　かわの ぬし ケローン",         foe:{id:"keroon",ico:"🐸",name:"ケローン",hp:650,dmg:13,weak:"world",guard:"heart"}, why:"かえるの ながい したは はやく うごけば あたらない。みずの なかでは やさしい こえが とどかない",win:"ケローン「はやいなあ…… かわを わたって いいよ」"},
 {lv:40,bg:"night",area:"sky",   place:"よるの そら",      title:"だい9わ　よるの そらを こえて",         foe:{id:"hourin",ico:"🦉",name:"ホウリン",hp:750,dmg:14,weak:"heart",guard:"world"},why:"ふくろうは やさしい こえで ねむくなる。かぜは つばさで うけながす",win:"ホウリンは おどろいて とんでいった！"},
 {lv:45,bg:"sea",  area:"sea",   place:"うみ の おき",     title:"だい10わ　うみの ぬし タツノオトシゴン",foe:{id:"tatsunootoshigon",ico:"🐠",name:"タツノオトシゴン",hp:840,dmg:14,weak:"str",guard:"wise"},why:"しっぽで かいそうに つかまって いる。つので おせば はなれる！ かいそうに かくれて ひかりが とどかない",win:"タツノオトシゴン「つよいなあ…… うみを とおって いいよ」"},
 {lv:50,bg:"forest",area:"forest",place:"もり の おく",    title:"さいしゅうわ　もりの おうさまへ",      foe:{id:"kugaan",ico:"🐉",name:"ちょうろう クガーン",hp:900,dmg:15,weak:"wise",guard:"str",shift:true},why:"★は ばつぐんの あとで となりに うごく",win:"クガーン「みごとじゃ…… この おうかんを さずけよう」",evolve:4}
];
// そと のエリア（せいちゅう から）。順番どおりに ひらく：くさむら は最初から、あとは ひとつ前のエリアの ぬし を倒すと ひらく
// ground は歩ける帯（field の高さに対する %）。bg は css の .field.<bg>
const AREAS=[
 {id:"grass", n:"くさむら",ico:"🌾",bg:"day",   ground:[58,90],look:"🌿 くさの なかで むしの こえが きこえる"},
 {id:"river", n:"かわ",    ico:"🏞️",bg:"river", ground:[74,92],look:"💧 みずに カブーンが うつってる。りっぱな つの！"},
 {id:"sky",   n:"そら",    ico:"🌙",bg:"night", ground:[60,90],look:"⭐ ほしが いっぱい。おおきな つきが でている"},
 {id:"sea",   n:"うみ",    ico:"🌊",bg:"sea",   ground:[76,92],look:"🐚 なみの おとが ざざーん。かいがらが おちている"},
 {id:"forest",n:"もり",    ico:"🌳",bg:"forest",ground:[62,90],look:"🍄 おおきな きの したに きのこが はえている"},
 // ---- キング カブーン に なると ひらく「ふしぎな せかい」（king:true。せかいちず の 🚪 ふしぎな とびら から）。ぬし は いない（うらボス だけ） ----
 {id:"dino",  n:"きょうりゅうじだい",ico:"🦕",bg:"dino", ground:[64,90],look:"🌋 とおくで かざんが どーん！ じめんが ゆれた",king:true},
 {id:"deep",  n:"しんかい",        ico:"🌑",bg:"deep", ground:[68,92],look:"💧 あわが ぷくぷく。まっくらで しずかだ",king:true},
 {id:"space", n:"うちゅう",        ico:"🚀",bg:"space",ground:[66,90],look:"🌍 とおくに あおい ちきゅうが みえる",king:true}
];
// うらボス：エリアに 1体。ふつうの エリアは ぬし を たおしたあと、キングの エリア（ぬし が いない）は いけるように なったら、地図の 右はしに でる。かつと ずかんの「ぬし」に のる（1かい きり）。まけても そんは なく、きずは のこる。
// 2026-12-05：ユーザーが 絵と 割りあてを 決めた（仮の クモーン・ワニーン・ワシーン・タコーン・クマーン は やめた）。id は 絵の ファイル名（img/chars/<id>.png）と 同じに してある。id は 変えない（S.dex / S.uraHp に のこるため）
// つよさ：ふつうの エリアは その エリアの ぬし の HP ×1.2、こうげき +1（★連打で 6ターンほど）。キングの エリアは クガーン より 強く（Lv50 で ★連打 7〜8ターン）。にがて は ちから・ちえ・せかい・こころ に 2体ずつ
const URA=[
 {id:"ura_grass_mogura",        area:"grass", ico:"🐭",name:"モグラーン",      hp:670, dmg:13,weak:"world",guard:"str",  why:"じめんの うえでは うごきが おそい。はやく うごいて めを まわそう！ おおきな つめは つのを うけとめる",win:"モグラーン「めが まわった…… くさむらの ちかみちを おしえるよ」",fact:"つちの なかに ながい トンネルを ほる"},
 {id:"ura_river_oosanshouuo",   area:"river", ico:"🦎",name:"オオサンショーン",hp:780, dmg:14,weak:"wise", guard:"str",  why:"よるに うごく いきものは まぶしい ひかりが にがて。ぬるぬるの からだは つのが すべる",win:"オオサンショーン「まぶしい……！ まいった」",fact:"いわの かげで じっと さかなを まつ"},
 {id:"ura_sky_hashibirokou",    area:"sky",   ico:"🐦",name:"ハシビロコーン",  hp:900, dmg:15,weak:"world",guard:"heart",why:"じっと して うごかない とり。はやく うごけば ついて これない。うたを きいても しらんぷり",win:"ハシビロコーンは しずかに おじぎを した",fact:"くつの ような おおきな くちばしの とり"},
 {id:"ura_sea_kujira",          area:"sea",   ico:"🐳",name:"クジラーン",      hp:1000,dmg:15,weak:"heart",guard:"str",  why:"くじらは うたが だいすき。うたで なかよく なろう。おおきな からだに つのは きかない",win:"クジラーン「よい うたじゃった…… うみの たからを あげよう」",fact:"うたを うたって なかまと はなす"},
 {id:"ura_forest_tanuki",       area:"forest",ico:"🦝",name:"タヌキーン",      hp:1100,dmg:16,weak:"str",  guard:"heart",why:"おどろくと ねた ふりを する。つので つんつん おこそう。おなかの たいこで うたが きこえない",win:"タヌキーン「ばれたか…… もりの きのみを あげるよ」",fact:"ふゆに なると けが ふわふわに なる"},
 {id:"ura_dino_tyranno",        area:"dino",  ico:"🦖",name:"ティラノン",      hp:1200,dmg:16,weak:"str",  guard:"world",why:"うでが みじかくて つのを とめられない。まっすぐ ぶつかれ！ おおきな からだは かぜでは うごかない",win:"ティラノン「がおー…… つよい つのだ。まいった」",fact:"あごは おおきいのに うでは とても ちいさい"},
 {id:"ura_deep_ryuuguunotsukai",area:"deep",  ico:"🐟",name:"リュウグーン",    hp:1300,dmg:16,weak:"wise", guard:"world",why:"くらい うみの さかなは まぶしい ひかりが にがて。ふかい うみまで かぜは とどかない",win:"リュウグーン「きれいな ひかりだ…… ふかい うみへ かえるよ」",fact:"ふかい うみに すむ とても ながい さかな"},
 {id:"ura_space_hebitsukai",    area:"space", ico:"🐍",name:"ヘビツカイン",    hp:1400,dmg:17,weak:"heart",guard:"wise", why:"へびは やさしい うたで おとなしく なる。ほしの ひかりで できて いるから ひかりは きかない",win:"ヘビツカイン「みごとな うただ…… ほしぞらは きみの ものだ」",fact:"へびを もった ひとの かたちの せいざ"}
];
function areaOf(id){return AREAS.find(a=>a.id===id)||null}
function areaBossIdx(a){return CHAPTERS.findIndex(c=>c.area===a.id)}
// ひらいているか：せいちゅう以降で、最初のエリアか、ひとつ前のエリアの ぬし を倒している
function areaOpen(a){const i=AREAS.indexOf(a);if(i<0||stageIdx()<3)return false;if(a.king)return stageIdx()>=4;if(i===0)return true;return S.ch>areaBossIdx(AREAS[i-1])}
// このエリアに いま ぬし が出ているか（レベル到達ずみで、まだ倒していない）
function bossHere(a){const c=chapterReady();return !!(c&&c.area===a.id)}
function maxHp(){return Math.min(120,50+2*level())}
function mkFoe(i){const c=CHAPTERS[i];const hp=Math.round(c.foe.hp*PACE);
  return {ch:i,id:c.foe.id||null,ico:c.foe.ico,alt:c.foe.alt||null,name:c.foe.name,hp,max:hp,dmg:c.foe.dmg,weak:c.foe.weak||null,guard:c.foe.guard||null,shift:!!c.foe.shift,src:"story",whySaid:false}}
// いま挑める章（レベル条件を満たしている）。無ければ null
function chapterReady(){const c=CHAPTERS[S.ch];return c&&level()>=c.lv?c:null}

// はじまりの おはなし（初回だけ。⚙️ と ものがたり から読み返せる）。
// {name} は えらんだ なまえ、{family} は「パパと ママと ○○と ○○」に置き換わる。きょうだいの なまえは S.kids（端末内。⚙️ で登録）に持ち、コードには書かない
const KIDS_MAX=3;
function familyLine(){const ks=(S.kids||[]).filter(Boolean);return `パパと ママと ${ks.length?ks.join("と "):"こどもたち"}`}
const INTRO=[
 {bg:"night",ico:"🌙",t:"なつの よる。もりの おくで、カブトムシの おかあさんが たまごを うみました。"},
 {bg:"cave", ico:"🥚",char:"kabun_egg",t:"たまごは つちの なかで、しずかに ねむっています。\n『はやく おおきく なりたいなあ』"},
 {bg:"diary",ico:"🏠",name:true,t:"この たまごを そだてる きみの なまえは？"},
 {bg:"diary",ico:"🏠",family:true,t:"ある ひ、{family}が くらす おうちに、ちいさな たまごが やってきました。"},
 {bg:"day",  ico:"🐉",char:"kugaan",t:"もりの ちょうろう クガーンが いいました。\n『この たまごは、{name}が がんばると おおきく なるんじゃ。いつか わしの ところまで おいで』"},
 {bg:"day",  ico:"📖",t:"とっくんで ちからを つけると、たまごは そだちます。\nかべが あらわれたら、★の ボタンで たたかおう。"},
 {bg:"day",  ico:"🥚",char:"kabun_egg",t:"たまごに『カブーン』と なまえを つけると、たまごが ぷるぷる うごいた！\nぼうけんの はじまり！"}
];

// ひびの きろく
const DIARY_EMO=["🌟","🚲","🏊","✏️","🍚","🦷","🎹","⚽","🎉","🌱"];
const DIARY_CHIPS=["ひとりで できた","おてつだい した","さいごまで がんばった","ともだちと なかよく","おおきな こえで あいさつ","やさいを たべた","はやく ねた","かたづけ した","はじめて ちょうせん","なかなおり した","やくそくを まもった","ほかの こと"];
const KABUN_SAY={"ひとりで できた":"カブーンも ひとりで できるように なりたいな！","おてつだい した":"カブーンも おてつだい したいな！","さいごまで がんばった":"さいごまで やるの、かっこいい！","ともだちと なかよく":"なかよしは さいこうだね！","おおきな こえで あいさつ":"カブーンにも きこえたよ！","やさいを たべた":"カブーンも おちばを もりもり たべる！","はやく ねた":"ねると おおきく なるんだって！","かたづけ した":"かごも ぴかぴかに しなくちゃ！","はじめて ちょうせん":"はじめては どきどき するよね！","なかなおり した":"なかなおり できて よかった！","やくそくを まもった":"やくそくを まもるの、すごい！","ほかの こと":"すごいね！ カブーンも うれしい！"};

