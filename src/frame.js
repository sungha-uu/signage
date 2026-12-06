(function () {
  "use strict";

  const DESIGN_WIDTH = 1920;
  const DESIGN_HEIGHT = 1080;
  const stage = document.querySelector("#signage-stage");
  const frame = document.querySelector(".signage-frame");
  const screenButtons = document.querySelectorAll(".mobile-screen-button");

  const outerParams = new URLSearchParams(window.location.search);
  const frameUrl = new URL(frame.getAttribute("src"), window.location.href);
  ["mode", "test", "effects", "updateCheckSeconds"].forEach((key) => {
    if (outerParams.has(key)) frameUrl.searchParams.set(key, outerParams.get(key));
  });
  if (frameUrl.href !== frame.src) frame.src = frameUrl.href;

  if (outerParams.get("effects") === "summer") {
    document.documentElement.dataset.effects = "summer";
    const effectLayer = document.createElement("div");
    effectLayer.className = "summer-effects";
    effectLayer.setAttribute("aria-hidden", "true");

    const leafPositions = [3, 8, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 90, 94, 97];
    leafPositions.forEach((top, index) => {
      const leaf = document.createElement("i");
      leaf.className = "summer-leaf";
      leaf.style.setProperty("--leaf-y", `${top}%`);
      leaf.style.setProperty("--leaf-size", `${28 + (index % 5) * 6}px`);
      leaf.style.setProperty("--leaf-delay", `${-1.25 * index}s`);
      leaf.style.setProperty("--leaf-duration", `${13 + (index % 4) * 2.5}s`);
      leaf.style.setProperty("--leaf-drift", `${-85 + (index % 6) * 34}px`);
      leaf.style.setProperty("--leaf-turn", `${210 + (index % 5) * 70}deg`);
      leaf.style.setProperty("--leaf-turn-mid", `${118 + (index % 5) * 42}deg`);
      effectLayer.appendChild(leaf);
    });

    stage.appendChild(effectLayer);
  }

  function fitStage() {
    const scale = Math.min(window.innerWidth / DESIGN_WIDTH, window.innerHeight / DESIGN_HEIGHT);
    stage.style.setProperty("--stage-scale", String(scale));
  }

  const signageMode = outerParams.get("mode") === "signage";
  if (signageMode) document.documentElement.dataset.mode = "signage";

  // 사이니지 모드: 매장 TV 화면이 절전으로 꺼지지 않게 한다. 탭이 다시 보일 때마다 다시 요청한다.
  async function keepScreenAwake() {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    try {
      await navigator.wakeLock.request("screen");
    } catch {
      // 지원하지 않거나 거부되면 Windows 전원 설정(화면 끄기: 안 함)에 맡긴다.
    }
  }
  if (signageMode) {
    keepScreenAwake();
    document.addEventListener("visibilitychange", keepScreenAwake);
  }

  // 서비스 워커: 인터넷이 될 때 받은 메뉴판을 PC에 저장해 두고, 인터넷이 끊기면 저장본을 보여준다.
  // GitHub Pages(https)에서만 켠다. 로컬 개발·EXE에서는 ?sw=1로만 켤 수 있고, ?sw=off는 해제한다.
  const swParam = outerParams.get("sw");
  if ("serviceWorker" in navigator) {
    if (swParam === "off") {
      navigator.serviceWorker.getRegistrations().then((list) => list.forEach((reg) => reg.unregister()));
    } else if (window.location.protocol === "https:" || swParam === "1") {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(() => {});
    }
  }

  fitStage();
  window.addEventListener("resize", fitStage, { passive: true });
  window.addEventListener("orientationchange", fitStage, { passive: true });

  screenButtons.forEach((button) => {
    button.addEventListener("click", () => {
      frame.contentWindow.postMessage(
        { type: "menu-board-set-screen", screen: Number(button.dataset.screen) },
        window.location.origin
      );
    });
  });

  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin || event.data?.type !== "menu-board-active-screen") return;
    screenButtons.forEach((button) => {
      button.classList.toggle("is-active", Number(button.dataset.screen) === Number(event.data.screen));
    });
  });
})();
