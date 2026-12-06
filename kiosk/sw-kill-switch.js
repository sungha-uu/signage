"use strict";

// 비상 해제용 서비스 워커.
// 서비스 워커 때문에 매장 화면이 갱신되지 않는 등 문제가 생기면, 이 파일 내용을 그대로 루트의 sw.js에 덮어쓰고 푸시한다.
// 매장 PC가 다음에 페이지를 열 때(또는 자동 새로고침 때) 저장본을 모두 지우고 서비스 워커를 해제한다.

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("menu-board-offline-")).map((name) => caches.delete(name)));
    await self.registration.unregister();
    // 페이지를 강제로 다시 열지는 않는다. frame.js가 매번 sw.js를 다시 등록하므로 강제 새로고침을 하면 무한 반복된다.
    // 이 버전은 fetch를 가로채지 않으므로, 다음 새로고침부터는 저장본 없이 항상 인터넷에서 바로 받는다.
  })());
});
