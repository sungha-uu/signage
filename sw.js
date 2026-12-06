"use strict";

// 섹시한 꾼만두 메뉴판 서비스 워커
//
// 목적: 매장 TV PC가 인터넷 없이 켜져도 마지막으로 받은 메뉴판을 보여준다.
//
// 동작 원칙
// - HTML·JS·CSS·메뉴 데이터·사진: 항상 인터넷에서 먼저 받고(최신 우선), 성공하면 저장본을 갱신한다.
//   인터넷이 안 되거나 응답이 늦으면 저장본을 쓴다.
// - 영상: 크기가 커서 저장본을 먼저 쓰고, 뒤에서 서버 파일이 바뀌었는지(ETag) 확인해 바뀌었을 때만 다시 받는다.
//   브라우저는 영상을 구간(Range) 단위로 요청하므로 저장된 전체 파일에서 요청 구간만 잘라서 돌려준다.
// - 저장본 키는 ?v= 같은 쿼리를 뺀 경로다. 그래서 항상 "마지막으로 받은 버전" 하나만 남는다.
//
// 비상 해제: 서비스 워커 때문에 문제가 생기면 이 파일 내용을 kiosk/sw-kill-switch.js 내용으로
// 바꿔서 dev → live 순서로 반영하면, 매장 PC가 다음에 페이지를 열 때 서비스 워커와 저장본이 지워진다.

const SCOPE_PATH = new URL(self.registration.scope).pathname;
// 저장본 이름에 주소(/signage/dev/, /signage/live/)를 붙여 개발용과 매장용 저장본이 서로 섞이거나 지워지지 않게 한다.
const CACHE_PREFIX = "menu-board-offline-";
const CACHE_NAME = `${CACHE_PREFIX}v2:${SCOPE_PATH}`;
const NETWORK_TIMEOUT_MS = 8000;
const VIDEO_CHECK_INTERVAL_MS = 10 * 60 * 1000;

const CORE_FILES = [
  "index.html",
  "board.html",
  "menu-version.json",
  "src/frame.css",
  "src/frame.js",
  "src/styles.css",
  "src/app.js",
  "content/menu-data.js",
  "content/assets/images/crown-simple.svg"
];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

// 쿼리를 떼고, 폴더 주소(/signage/)는 index.html로 맞춘 저장 키.
function cacheKey(url) {
  const parsed = new URL(url);
  let pathname = parsed.pathname;
  if (pathname.endsWith("/")) pathname += "index.html";
  return parsed.origin + pathname;
}

async function storeIfGood(cache, key, response) {
  if (response && response.ok && response.status === 200 && !response.redirected && response.type === "basic") {
    await cache.put(key, response);
  }
}

async function precacheFile(cache, path) {
  const url = scopeUrl(path);
  const response = await fetch(url, { cache: "no-store" });
  await storeIfGood(cache, cacheKey(url), response.clone());
  return response;
}

// 메뉴 데이터와 CSS에 적힌 사진·글꼴·영상 경로를 읽어서 함께 저장한다(사진 파일이 바뀌어도 목록을 고칠 필요 없음).
async function precacheAll() {
  const cache = await caches.open(CACHE_NAME);
  const texts = await Promise.allSettled(CORE_FILES.map(async (path) => {
    const response = await precacheFile(cache, path);
    return /\.(js|css)$/.test(path) ? response.text() : "";
  }));
  const assets = new Set();
  for (const result of texts) {
    if (result.status !== "fulfilled") continue;
    for (const match of result.value.matchAll(/(?:\.\.\/)?(content\/assets\/[^"'?)\s]+)/g)) assets.add(match[1]);
  }
  const video = [...assets].filter((path) => path.endsWith(".mp4"));
  const others = [...assets].filter((path) => !path.endsWith(".mp4"));
  await Promise.allSettled(others.map((path) => precacheFile(cache, path)));
  await Promise.allSettled(video.map((path) => refreshVideo(cacheKey(scopeUrl(path)), true)));
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precacheAll().catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // 같은 주소의 예전 저장본만 지운다(다른 주소의 저장본은 건드리지 않음).
    const isOwnOld = (name) => name !== CACHE_NAME && name.startsWith(CACHE_PREFIX) && (name.endsWith(`:${SCOPE_PATH}`) || !name.includes(":"));
    await Promise.all(names.filter(isOwnOld).map((name) => caches.delete(name)));
    // clients.claim()은 하지 않는다. 처음 설치된 순간 이미 열려 있는 페이지를 가로채면,
    // 네트워크에서 받던 영상의 나머지 구간이 저장본(서비스 워커가 만든 응답)으로 바뀌어
    // 브라우저가 출처가 섞였다며 영상을 멈춘다(MEDIA_ERR_NETWORK). 첫 실행은 그대로 네트워크로 재생하고,
    // 다음에 페이지를 열 때(재부팅·자동 새로고침)부터 저장본을 쓴다.
  })());
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error("network timeout")), ms));
}

async function networkFirst(request) {
  const key = cacheKey(request.url);
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await Promise.race([fetch(request), timeout(NETWORK_TIMEOUT_MS)]);
    if (response.ok) await storeIfGood(cache, key, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw error;
  }
}

let videoRefreshPromise = null;
let lastVideoCheck = 0;

// 서버 영상이 저장본과 다르면(ETag 비교) 전체를 새로 받아 저장한다.
function refreshVideo(key, force = false) {
  if (videoRefreshPromise) return videoRefreshPromise;
  if (!force && Date.now() - lastVideoCheck < VIDEO_CHECK_INTERVAL_MS) return Promise.resolve();
  lastVideoCheck = Date.now();
  videoRefreshPromise = (async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);
    const head = await fetch(key, { method: "HEAD", cache: "no-store" });
    if (!head.ok) return;
    const etag = head.headers.get("etag");
    if (cached && etag && cached.headers.get("etag") === etag) return;
    const full = await fetch(key, { cache: "no-store" });
    await storeIfGood(cache, key, full);
  })().catch(() => {}).finally(() => { videoRefreshPromise = null; });
  return videoRefreshPromise;
}

async function rangeResponse(cached, rangeHeader) {
  const blob = await cached.blob();
  const type = cached.headers.get("content-type") || "video/mp4";
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader || "");
  if (!match) {
    return new Response(blob, { status: 200, headers: { "Content-Type": type, "Content-Length": String(blob.size), "Accept-Ranges": "bytes" } });
  }
  let start = match[1] ? Number(match[1]) : 0;
  let end = match[2] ? Number(match[2]) : blob.size - 1;
  if (!match[1] && match[2]) { start = Math.max(0, blob.size - Number(match[2])); end = blob.size - 1; }
  end = Math.min(end, blob.size - 1);
  if (start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
  }
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": type,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${blob.size}`,
      "Accept-Ranges": "bytes"
    }
  });
}

async function videoResponse(event) {
  const request = event.request;
  const key = cacheKey(request.url);
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(key);
  event.waitUntil(refreshVideo(key));
  if (cached) return rangeResponse(cached, request.headers.get("range"));
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;
  if (url.pathname.endsWith("/sw.js")) return;
  if (url.pathname.endsWith(".mp4")) {
    event.respondWith(videoResponse(event));
    return;
  }
  event.respondWith(networkFirst(request));
});
