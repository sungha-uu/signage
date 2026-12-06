"use strict";

// 비상 해제용 서비스 워커.
// 서비스 워커 때문에 매장 화면이 갱신되지 않는 등 문제가 생기면, 이 파일 내용을 그대로 sw.js에 덮어쓰고
// dev → live 순서로 반영한다. 매장 PC가 다음에 페이지를 열 때(또는 자동 새로고침 때) 그 주소의 저장본을 지우고
// 서비스 워커를 해제한다.
// GitHub Pages 맨 위 주소(/signage/)의 sw.js로도 쓰인다: 예전에 맨 위 주소에 설치된 서비스 워커를 정리한다.

const SCOPE_PATH = new URL(self.registration.scope).pathname;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // 이 주소의 저장본과 주소 구분 없던 예전 저장본만 지운다(다른 주소의 저장본은 그대로 둔다).
    const isOwn = (name) => name.startsWith("menu-board-offline-") && (name.endsWith(`:${SCOPE_PATH}`) || !name.includes(":"));
    await Promise.all(names.filter(isOwn).map((name) => caches.delete(name)));
    await self.registration.unregister();
    // 페이지를 강제로 다시 열지는 않는다. frame.js가 매번 sw.js를 다시 등록하므로 강제 새로고침을 하면 무한 반복된다.
    // 이 버전은 fetch를 가로채지 않으므로, 다음 새로고침부터는 저장본 없이 항상 인터넷에서 바로 받는다.
  })());
});
