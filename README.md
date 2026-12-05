# カブーンのせいちょう物語（PWA 版）

4歳の子供向け・レトロRPG風の知育ゲーム。ペットのカブトムシ「カブーン」をクイズで育て、壁（敵）と戦い、進化させる。
ホーム画面に追加すると、オフラインでもアプリのように遊べる。

ゲームの仕様・データの置き場所・環境依存の注意は [KABUN_HANDOFF.md](KABUN_HANDOFF.md) を参照。

## ファイル構成

```
index.html             画面の骨組み（コンソール・タブ・更新のおしらせ）
manifest.webmanifest   PWA のマニフェスト（名前・アイコン・起動URL）
sw.js                  Service Worker（アプリ本体をキャッシュしてオフライン対応）
css/style.css          見た目ぜんぶ
js/data.js             ステータス・技・相性・進化段階・章（かべ）・はじまりの おはなし（INTRO / PLAYERS）・各種定数
js/quiz.js             クイズの器と 5問セッションの組み立て・採点・復習箱・段階式難易度
js/quiz/num.js         問題データ：かず（旧 すうじ。100問 ＋ かぞえる・あわせて・のこり は quiz.js が自動生成）
js/quiz/eng.js         問題データ：ことば（旧 えいご。えいご60問 ＋ ひらがな10問 ＋ ことわざ20問）
js/quiz/flag.js        問題データ：せかい（旧 こっき。手書き70問 ＋ 70か国の表 COUNTRIES。表から quiz.js が こっき→くに／くに→こっき を自動生成）
js/quiz/animal.js      問題データ：しぜん（旧 いきもの。120問。にんげんのからだ・どうぶつ・こんちゅう を追加）
js/quiz/pref.js        問題データ：せかい に足す 日本の都道府県 141問（47県 × 形・名所・名物。形は img/pref/NN.svg）
js/quiz/trip.js        問題データ：せかい に足す ドイツ・シンガポール・ドバイ 39問（写真は img/photo/、無ければ絵文字）
js/zukan.js            ずかん の生き物（8エリア × 20 = 160。追記専用、id は変えない）
js/minigame.js         そと で いきもの に であったときの ミニゲーム 8種類（しんけいすいじゃく／どこに かくれた？／かくれんぼ タッチ／あみで タッチ／かげあわせ／じゅんばん タッチ／いくつ かな／なかまはずれ）。画面いっぱいの まど で あそぶ
js/outside.js          そと：せかいちず（エリア選択）、タップで歩く たんけん、かげ → ミニゲーム → つかまえる、うらボス、📗 ずかん 画面
js/state.js            セーブデータ S（localStorage "kabun5"、旧 "kabun4" から自動移行）、UI 状態、共通ヘルパー
js/backup.js           バックアップの書き出し・読み込み（json 1つ：なまえ・ステータス・きろく・ずかん）
js/bgm.js              ゲームボーイ風シンセ：BGM（へや／バトル／かち。オリジナル曲）と効果音 sfx
js/voice.js            よみあげ（端末内蔵の音声合成）
js/chars.js            キャラの絵（data.js の CHAR_FILES に ある id の img/chars/<id>.png を 絵文字の代わりに表示。無ければ絵文字）
js/render.js           描画部品・画面の振り分け・せいちょう画面（5問セッション）・バトル画面
js/diary.js            ものがたり（ひびの きろく）
js/settings.js         おうちのひと向け（暗証番号・せいせき・1日のかず・おと・バックアップ・開発用）
js/app.js              起動と Service Worker の登録
icons/                 PWA アイコン（192 / 512 / maskable / apple-touch-icon）
img/flags/             国旗の SVG（flag-icons、MIT。LICENSE.txt 同梱）。絵文字の国旗が文字になる端末向け
img/chars/             キャラの絵（PNG）を置く場所。ファイル名と条件は img/chars/README.md
dev/                   開発用テスト（下記）。アプリからは読み込まない
.nojekyll              GitHub Pages で Jekyll 処理をさせない
```

JS は `<script defer>` で **index.html に書いてある順番**に読み込まれ、グローバルを共有する（ES モジュールではない）。
後のファイルが前のファイルの定数・関数を使うので、順番は変えないこと。新しいファイルを足すときは index.html と sw.js の `SHELL` の両方に追加する。

## テスト（開発用）

```
node dev/harness.js .          # セーブ移行・セッション・採点・章の出現など、ロジックだけを node で確認
node dev/checkquiz.js .        # 問題データ・ずかん・キャラの絵の 点検
node dev/checkbgm.js .         # 曲データの 点検
node dev/checksw.js .          # Service Worker の点検（インストール・更新・オフライン・写真の キャッシュ）
```

画面の流れ（名前入力 → 5問 → 結果 → バトル → 進化 → きろく → 暗証番号）は `dev/smoke.html` で確認する。ローカルサーバーを起動して http://localhost:8000/dev/smoke.html を開くと、ページの下に ok / FAIL の一覧が出る（ヘッドレスなら `chrome --headless=new --dump-dom http://127.0.0.1:8000/dev/smoke.html` でも見られる）。問題データを増やしたときは、各ファイルで id の重複と「正解が はずれ に含まれていないか」を確認する。`dev/shot.html?s=egg|larva|pupa|adult|ch1〜ch6` は見た目の確認用（その画面だけを出す。headless Chrome の `--screenshot` で撮る）。`dev/sweep.html` は全問題（生成問題込み）を実際の画面で描いて、よみあげ ON の経路でも選択肢が必ず出ることを確かめる（にせの音声合成を入れて動かす。同じく headless Chrome で `--dump-dom` し、`<title>` が DONE OK なら合格）。

## ローカルで動かす

Service Worker は `file://` では動かないので、ローカルサーバーで開く。

```
cd kabun-rpg
python -m http.server 8000
```

ブラウザで http://localhost:8000/ を開く。

## GitHub Pages で公開する

公開済み：**https://kenbiyory-a11y.github.io/kabun-rpg/**
リポジトリ：https://github.com/kenbiyory-a11y/kabun-rpg（`main` ブランチの root から配信）

別のアカウント・リポジトリで公開し直す場合の手順：

1. GitHub で新しい公開リポジトリを作る（例：`kabun-rpg`）。
2. このフォルダを push する。

```
cd kabun-rpg
git init
git add .
git commit -m "カブーン PWA 版"
git branch -M main
git remote add origin https://github.com/<ユーザー名>/kabun-rpg.git
git push -u origin main
```

3. リポジトリの **Settings → Pages → Build and deployment** で
   Source: **Deploy from a branch**、Branch: **main** / **/ (root)** を選んで Save。
4. 1〜2 分後に `https://<ユーザー名>.github.io/kabun-rpg/` で開ける。
5. iPhone は Safari で開いて「共有 → ホーム画面に追加」。Android は Chrome のメニューから「アプリをインストール」。

パスはすべて相対（`./`）で書いてあるので、サブパス（`/kabun-rpg/`）でもそのまま動く。

## 更新のしかた

1. ファイルを編集する。
2. **`sw.js` の先頭の `VERSION` を変える**（例：`2026-10-19-1` → `2026-10-19-2`）。これを忘れると、インストール済みの端末に新しいファイルが届かない。
3. commit して push する。
4. 開いている端末には「あたらしい バージョンが あります」と出るので「さいよみこみ」を押す。

## 注意

- セーブデータは端末の中（localStorage）にだけ保存される。GitHub Pages には一切送られない。バックアップは ⚙️ → バックアップ →「セーブデータを保存」（json 1つ）。写真・動画（むかしの おもいでシアター）の zip バックアップは 2026-11-16 に やめた（古い zip は、ひらいて 中の save.json を 読み込めば 記録が 戻る）。全消去・読み込みの直前のセーブは `kabun5-prev` に退避され、⚙️ → バックアップ → 「ひとつ前の セーブに もどす」で戻せる。読めなくなったセーブは `kabun5-broken` に退避され、「こわれたセーブを書き出す」で取り出せる。
- おうちのひと向け画面の暗証番号は localStorage `kabun-pin` に別保存している（バックアップには入らない）。忘れたときはロック画面の「ばんごうを わすれた」を押すと24時間後に番号だけが消える（セーブは消えない。その前に ⚙️ に入れたら取り消せる）。**ブラウザの「サイトデータを削除」はセーブ・写真・記録もすべて消えるので使わない。** PC の Chrome なら F12 → Application → Local Storage → `kabun-pin` だけを消す方法もある。
- よみあげは端末内蔵の音声を使う。日本語音声が無い端末では 🔊 が出ない。iPhone は消音スイッチがオンだと鳴らない。声は ⚙️ → おと → 「こえを えらぶ」でその端末に入っている日本語の声から選べる（localStorage `kabun-voice-ja`、バックアップには入らない。選んでいなければ 自然な声＝Natural・Premium・拡張 → Google → 端末内蔵 の順で自動。読み上げる文は 分かち書きの空白を詰めて渡す＝voice.js の speechText）。
- BGM と効果音は Web Audio で合成している（音源ファイルなし）。曲はこのリポジトリで書いたオリジナルで、既存ゲームの曲は使っていない。ブラウザの制限で最初のタップから鳴り始める。⚙️ → おと で切れる。
- はじめて そとに出た よる：せいちゅう になって最初に そと を開くと、よるの場面のあと ちょうろう クガーン の「しけん」。ダメージは ほとんど入らず 5ターン目に ふきとばされ、「せかいを まわって ちからを つけてこい」と言われて せかいちず へ（一度だけ）。
- そと（せいちゅう から）：バトルタブが「🌳 そと」になり、せかいちず（カブーンが まんなか、まわりに くさむら・かわ・そら・うみ・もり）で 行き先を タップすると 歩いて いく。くさむら は最初から、あとは ひとつ前の エリアの ぬし を倒すと ひらく。1日 1エリアだけ たんけんでき、地図を タップすると カブーンが そこへ歩く。スポットは いきもの 3・🍯 みつ 1・ながめる 1。いきもの の スポットは 半分が「にげていった」、のこりは かげ が出て ミニゲーム（8種類から くじびき、画面いっぱい）。かつと つかまえて 写真と せつめい が出て 📗 ずかん に のる。にげられたとき（スポットで にげた／ミニゲームに まけた）は 🍯 みつ を 1こ つかうと もどってきて もういちど ちょうせん できる（みつ は とっくん で もらえる。旧「むしとりあみ」、セーブのキーは `S.items.net` のまま）。つかまえた いきもの は もう出ない（ダブりなし）。1エリア 20匹で、8エリア 160 すべてに 写真（きょうりゅう は 復元画）が ある。キング カブーン に なると せかいちず の 🚪 ふしぎな とびら が ひらき、きょうりゅうじだい（きょうりゅう 20種）・しんかい（しんかいの いきもの 20種）・うちゅう（ほし と げんしょう 20）へ 行ける（この 3エリアに ぬし は まだ いない）。ぜんぶ つかまえると 🏅 コンプリート。エリアの ぬし を たおすと、その エリアに うらボス（data.js の `URA`。エリアに 1体。キングの 3エリアは ぬし が いないので、いけるように なったら）が出て、バトルで かつと ずかんの「ぬし」に のる。写真は img/zukan/（Wikimedia Commons の 自由に使える写真。出典は img/zukan/CREDITS.md）。ぬし（Lv30 ガキーン、Lv35 ケローン、Lv40 ホウリン、Lv45 タツノオトシゴン、Lv50 クガーン）は そのエリアの 地図の 右はしに出て、歩いて行くと バトルになる。
- 問題の文や選択肢に `[img:pref/32.svg]` / `[img:photo/de_neuschwanstein.jpg|🏰]` と書くと画像で出る（`rich()` が `<img class="pic">` にする。`|` の後ろは画像が無いときの絵文字）。都道府県の形は img/pref/（出典：地球地図日本・国土地理院、img/pref/README.md）、旅の写真は img/photo/（Wikimedia Commons の CC0 写真。出典は img/photo/CREDITS.md。家族の写真に差し替えてよい）。
- そと の 背景イラスト：`img/bg/*.svg`（くさむら・かわ・そら・うみ・もり・きょうりゅうじだい・しんかい・うちゅう と せかいちず 2まい）。`py -3 dev/mkbg.py img/bg` で 作り直せる（図形を 組み合わせた 自作の絵。乱数の 種を 固定してあるので 毎回 同じ絵になる）。
- キャラの絵を 足すとき：`img/chars/<id>.png` を置き、`js/data.js` の `CHAR_FILES` に id を 足す（起動時に 読みに行くのは この 一覧の 絵だけ。前は 絵の 無い キャラも 毎回 探しに行っていた）。`node dev/checkquiz.js .` が 足し忘れと、img/photo の 使っていない 写真を 見つける。
- 国旗は `img/flags/*.svg`（70か国）を使う。国を増やすときは `js/quiz/flag.js` の `COUNTRIES` に1行足し、SVG を置き、`js/data.js` の `FLAG_CODES` と `sw.js` の `SHELL` に同じ国コードを追加する（出典：https://github.com/lipis/flag-icons 、MIT）。`node dev/checkquiz.js .` が抜けを見つける。
- Service Worker がキャッシュするのはアプリ本体・フォントと、見たことのある 写真・絵（img/zukan・img/photo・img/chars）。ユーザーのデータにはさわらない。写真・絵は 専用の キャッシュ（`kabun-img-v1`）に 入り、`VERSION` を 上げても 消えない（オフラインでも 見た 写真は 出る）。同じ 名前で 画像を 差し替えたときは、7日 たってから 見たときに 裏で 取りなおす。すぐ 切りかえたいときは `sw.js` の `IMG_CACHE` の 名前を 変える。
- `dev/smoke.html`・`dev/sweep.html`・`dev/shot.html` は localStorage を ぜんぶ 消して テストするので、**localhost（127.0.0.1）でだけ 動く**。公開サイトの URL で 開いても 何も しない（セーブを 守るため）。
- 2つの タブ・まど で 同時に 開いたときは、あとから 保存した ほうが 正で、もう一方は 見えたときに 読み込みなおす（古い 画面が 新しい セーブを 上書きしない）。
- フォント（DotGothic16）は Google Fonts から取得し、一度取れたらキャッシュされる。初回がオフラインのときは端末のフォントで表示される。
