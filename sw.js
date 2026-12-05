/* カブーンのせいちょう物語 — Service Worker
 * 役割：アプリ本体（HTML/CSS/JS/アイコン）を端末にキャッシュして、オフラインでも開けるようにする。
 * セーブデータは localStorage にあり、この SW は一切さわらない。
 *
 * 更新のしかた：ファイルを変えたら VERSION を変える（例：2026-10-19-1 → 2026-10-19-2）。
 * 古いキャッシュは activate 時に消え、開いている画面には「さいよみこみ」ボタンが出る。
 * あとから 読む 写真・絵（img/zukan・img/photo・img/chars）は IMG_CACHE に 入れ、版が 上がっても 消さない
 * （2026-11-14：前は 版つきの キャッシュに 入れていたので、更新の たびに 見た 写真が 消え、オフラインで 絵文字に 戻っていた）。
 * キャラの絵（img/chars）だけは、同じ 名前の まま 描き直す ことが あるので、版が 上がったら 取りなおす（2026-12-05）。
 * キーに 版を つけて しまい（…/hourin.png?kv=<VERSION>）、あたらしい 絵を しまえてから 前の ぶんを 消す。取れない・おそい ときは 前の 絵を 出す。
 */
const VERSION = "2026-12-05-1";
const CACHE = "kabun-app-" + VERSION;
const FONT_CACHE = "kabun-fonts";
const IMG_CACHE = "kabun-img-v1"; // 写真・キャラの絵。版（VERSION）に つけない
const IMG_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // これより 古い 画像は、見たときに 裏で 取りなおす（差し替えた 絵が 古いままに ならないように）
const isLazyImg = (url) => /\/img\/(zukan|photo|chars)\//.test(url.pathname);
const isCharImg = (url) => /\/img\/chars\//.test(url.pathname);
const IMG_WAIT_MS = 1500; // キャラの絵を 取りなおす とき、前の 絵が あれば ここまで 待つ。まにあわなければ 前の 絵を 出す（取りなおしは 裏で 続ける）
const charRefresh = new Map(); // 絵の 場所 → 取りなおし中の Promise（同じ 絵を 同時に 2回 取りに いかない）
let netSlow = false; // いちど 待ち時間を すぎたら、つぎからは 待たずに 前の 絵を 出す（この SW が 起きている あいだ。取りなおせたら もどす）

// GitHub Pages はサブパス（/リポジトリ名/）で配信されるので、すべて相対パスで書く
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/data.js",
  "./js/quiz.js",
  "./js/quiz/num.js",
  "./js/quiz/eng.js",
  "./js/quiz/flag.js",
  "./js/quiz/animal.js",
  "./js/quiz/pref.js",
  "./js/quiz/trip.js",
  "./js/zukan.js",
  "./js/minigame.js",
  "./img/bg/grass.svg",
  "./img/bg/river.svg",
  "./img/bg/sky.svg",
  "./img/bg/sea.svg",
  "./img/bg/forest.svg",
  "./img/bg/world.svg",
  "./img/bg/dino.svg",
  "./img/bg/deep.svg",
  "./img/bg/space.svg",
  "./img/bg/world2.svg",
  "./js/outside.js",
  "./img/pref/01.svg",
  "./img/pref/02.svg",
  "./img/pref/03.svg",
  "./img/pref/04.svg",
  "./img/pref/05.svg",
  "./img/pref/06.svg",
  "./img/pref/07.svg",
  "./img/pref/08.svg",
  "./img/pref/09.svg",
  "./img/pref/10.svg",
  "./img/pref/11.svg",
  "./img/pref/12.svg",
  "./img/pref/13.svg",
  "./img/pref/14.svg",
  "./img/pref/15.svg",
  "./img/pref/16.svg",
  "./img/pref/17.svg",
  "./img/pref/18.svg",
  "./img/pref/19.svg",
  "./img/pref/20.svg",
  "./img/pref/21.svg",
  "./img/pref/22.svg",
  "./img/pref/23.svg",
  "./img/pref/24.svg",
  "./img/pref/25.svg",
  "./img/pref/26.svg",
  "./img/pref/27.svg",
  "./img/pref/28.svg",
  "./img/pref/29.svg",
  "./img/pref/30.svg",
  "./img/pref/31.svg",
  "./img/pref/32.svg",
  "./img/pref/33.svg",
  "./img/pref/34.svg",
  "./img/pref/35.svg",
  "./img/pref/36.svg",
  "./img/pref/37.svg",
  "./img/pref/38.svg",
  "./img/pref/39.svg",
  "./img/pref/40.svg",
  "./img/pref/41.svg",
  "./img/pref/42.svg",
  "./img/pref/43.svg",
  "./img/pref/44.svg",
  "./img/pref/45.svg",
  "./img/pref/46.svg",
  "./img/pref/47.svg",
  "./js/state.js",
  "./js/backup.js",
  "./js/bgm.js",
  "./js/voice.js",
  "./js/chars.js",
  "./js/render.js",
  "./js/diary.js",
  "./js/settings.js",
  "./js/app.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
  // 国旗 SVG（flag-icons、MIT）。js/data.js の FLAG_CODES と同じ 70 か国にすること
  "./img/flags/jp.svg","./img/flags/us.svg","./img/flags/cn.svg","./img/flags/kr.svg","./img/flags/gb.svg","./img/flags/fr.svg","./img/flags/it.svg","./img/flags/de.svg",
  "./img/flags/ca.svg","./img/flags/au.svg","./img/flags/br.svg","./img/flags/in.svg","./img/flags/es.svg","./img/flags/ru.svg","./img/flags/mx.svg","./img/flags/th.svg",
  "./img/flags/vn.svg","./img/flags/ph.svg","./img/flags/id.svg","./img/flags/tw.svg","./img/flags/sg.svg","./img/flags/my.svg","./img/flags/eg.svg","./img/flags/tr.svg",
  "./img/flags/nl.svg","./img/flags/ch.svg","./img/flags/se.svg","./img/flags/no.svg","./img/flags/dk.svg","./img/flags/fi.svg","./img/flags/gr.svg","./img/flags/be.svg",
  "./img/flags/ie.svg","./img/flags/pl.svg","./img/flags/ua.svg","./img/flags/ar.svg","./img/flags/cl.svg","./img/flags/pe.svg","./img/flags/za.svg","./img/flags/ke.svg",
  "./img/flags/nz.svg","./img/flags/np.svg","./img/flags/sa.svg","./img/flags/jm.svg",
  "./img/flags/pt.svg","./img/flags/at.svg","./img/flags/cu.svg","./img/flags/mn.svg","./img/flags/is.svg","./img/flags/cz.svg","./img/flags/hu.svg","./img/flags/hr.svg",
  "./img/flags/ro.svg","./img/flags/il.svg","./img/flags/ir.svg","./img/flags/iq.svg","./img/flags/pk.svg","./img/flags/bd.svg","./img/flags/lk.svg","./img/flags/kh.svg",
  "./img/flags/mm.svg","./img/flags/kz.svg","./img/flags/ng.svg","./img/flags/gh.svg","./img/flags/ma.svg","./img/flags/et.svg","./img/flags/co.svg","./img/flags/ve.svg",
  "./img/flags/fj.svg","./img/flags/pw.svg"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // HTTP キャッシュを飛ばして必ず最新を取る
    await cache.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("kabun-app-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

const isFont = (url) => url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";

// キャラの絵（img/chars）を 返す。キーは 版つき（…/hourin.png?kv=<VERSION>）。
//  1) いまの 版の ぶんが あれば それを 返す（7日より 古ければ 裏で 取りなおす）
//  2) 無ければ ネットから 取りなおす。前の 版の 絵（old）が あるなら IMG_WAIT_MS だけ 待ち、まにあわなければ old を 出す（取りなおしは 裏で 続く）
//  3) 取りなおせなかった とき（オフライン・404・途中で 切れた）は old。old も 無ければ ふつうに 取りに いく（だめなら エラー → アプリが 絵文字に 切りかえる）
async function charImage(e, cache, req, url) {
  const plain = url.origin + url.pathname;
  const key = new Request(plain + "?kv=" + encodeURIComponent(VERSION));
  const hit = await cache.match(key);
  if (hit) {
    const t = Date.parse((hit.headers && hit.headers.get("date")) || "");
    if (!(Date.now() - t < IMG_MAX_AGE)) e.waitUntil(refreshChar(cache, plain, key));
    return hit;
  }
  const old = await cache.match(new Request(plain), { ignoreSearch: true, ignoreVary: true });
  const net = refreshChar(cache, plain, key);
  if (old) {
    e.waitUntil(net);
    if (netSlow) return old;
    const done = await Promise.race([net, new Promise((r) => setTimeout(() => r("slow"), IMG_WAIT_MS))]);
    if (done === "slow") { netSlow = true; return old; }
  } else {
    await net;
  }
  const now = await cache.match(key);
  if (now) return now;
  if (old) return old;
  try { return await fetch(req); } catch (err) { return Response.error(); }
}
// キャラの絵を ネットから 取って、版つきの キーで しまう。しまえたら true（それから 前の 版の ぶんを 消す）。同じ 絵の 取りなおしは 1本に まとめる。
// cache.put は 本体を 最後まで 受けとれた ときだけ 成功する。途中で 切れたら 失敗に なり、前の 絵は 消えずに 残る。
// ネットへは 版つきの 名前で 取りに いく（配信側や ブラウザの キャッシュが 前の 絵を 返さない ように）
function refreshChar(cache, plain, key) {
  let p = charRefresh.get(plain);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(new Request(key.url, { cache: "no-cache" }));
        if (!res || !res.ok) return false;
        await cache.put(key, res);
        netSlow = false;
        try {
          const keys = await cache.keys();
          await Promise.all(keys.filter((k) => { const u = new URL(k.url); return u.origin + u.pathname === plain && k.url !== key.url; }).map((k) => cache.delete(k)));
        } catch (err) {}
        return true;
      } catch (err) { return false; }
    })();
    charRefresh.set(plain, p);
    p.then(() => { charRefresh.delete(plain); });
  }
  return p;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Google Fonts：キャッシュがあれば即返し、裏で更新（オフラインでもフォントが出る）
  if (isFont(url)) {
    e.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const hit = await cache.match(req);
      const refresh = fetch(req).then((res) => { if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()); return res; }).catch(() => null);
      return hit || (await refresh) || Response.error();
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  // 写真・キャラの絵：専用の キャッシュ。あれば すぐ 返す（オフラインでも 出る）。7日より 古ければ 裏で 取りなおす
  if (isLazyImg(url)) {
    e.respondWith((async () => {
      const cache = await caches.open(IMG_CACHE);
      if (isCharImg(url)) return charImage(e, cache, req, url);
      const hit = await cache.match(req, { ignoreSearch: true });
      const store = (res) => { if (res && res.ok) cache.put(req, res.clone()).catch(() => {}); return res; };
      if (hit) {
        const t = Date.parse((hit.headers && hit.headers.get("date")) || "");
        if (!(Date.now() - t < IMG_MAX_AGE)) e.waitUntil(fetch(new Request(req.url, { cache: "no-cache" })).then(store).catch(() => null));
        return hit;
      }
      try { return store(await fetch(req)); } catch (err) { return Response.error(); }
    })());
    return;
  }

  // 同一オリジン：キャッシュ優先。無ければネットから取ってキャッシュに入れる。
  // ページ遷移（起動）でどちらも無ければ index.html を返す。
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") {
        const index = await cache.match("./index.html");
        if (index) return index;
      }
      return Response.error();
    }
  })());
});
