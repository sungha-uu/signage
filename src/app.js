(function () {
  "use strict";

  const data = window.MENU_BOARD_DATA;
  const app = document.querySelector("#app");
  const controls = document.querySelector(".controls");
  const dots = document.querySelector("#screen-dots");
  const previousButton = document.querySelector("#previous-screen");
  const nextButton = document.querySelector("#next-screen");
  const fullscreenButton = document.querySelector("#fullscreen");

  let activeScreen = 0;
  let screenTimer = null;

  // 화면에 들어가는 고정 문구 기본값. menu-data.js 또는 외국어판에서 data.labels로 덮어쓸 수 있다.
  const DEFAULT_LABELS = {
    manduChoice: "꾼만두/찐만두 선택",
    bestMenu: "베스트 인기 메뉴",
    staticFooterLeft: "매일 직접 빚는 수제만두 전문점",
    staticFooterRight: "맛있는 한 끼, 정성껏 준비했습니다.",
    videoEyebrow: "BEST COMBO",
    videoFooterLeft: "FRESH & HANDMADE",
    videoFooterRight: "매일 정성껏 빚고, 깨끗하게 튀깁니다."
  };
  const labels = { ...DEFAULT_LABELS, ...data.labels };

  // 카테고리·사진은 배열 순서가 아니라 id로 찾는다. 없으면 바로 알 수 있게 오류를 낸다.
  function findById(list, id, kind) {
    const found = list.find((entry) => entry.id === id);
    if (!found) throw new Error(`menu-data.js에 ${kind} "${id}"가 없습니다.`);
    return found;
  }
  const category = (id) => findById(data.categories, id, "카테고리");

  // 예전 menu-data.js(사진에 id가 없음)는 [탕수육, 냄비우동, 어묵] 순서였다.
  // 매장 EXE 옆의 외부 content 폴더에 예전 파일이 남아 있어도 동작하도록 순서로 대신 찾는다.
  const LEGACY_GALLERY_ORDER = ["tangsuyuk", "noodle", "fishcake"];
  function galleryPhoto(id) {
    if (data.gallery.some((photo) => photo.id)) return findById(data.gallery, id, "사진");
    return data.gallery[LEGACY_GALLERY_ORDER.indexOf(id)];
  }

  // 대표 세트 이름은 "앞 + 뒤" 형식. 뒤쪽이 강조색으로 표시된다.
  function heroTitleParts() {
    const [main, accent = ""] = data.hero.title.split(" + ");
    return { main, accent };
  }
  const menuPrice = (price) => Number(price).toLocaleString("ko-KR");
  const comboPrice = (price) => `<span class="combo-currency">₩</span>${Number(price).toLocaleString("ko-KR")}`;
  const visibleItems = (group) => group.items.filter((item) => item.visible !== false);
  const searchParams = new URLSearchParams(window.location.search);
  const signageMode = searchParams.get("mode") === "signage";
  const a4Mode = searchParams.get("a4") === "1";
  // 인쇄·출력용 고정 화면(A4 한글판은 a4=1, 외국어 A4는 still=1): 1페이지에 멈춰 있는다.
  const stillMode = a4Mode || searchParams.get("still") === "1";
  const testMode = searchParams.get("test") === "1";
  const effectsMode = searchParams.get("effects");
  const previewPalette = searchParams.get("palette");
  const previewPalettes = {
    "golden-butter": ["#ffe699", "#ffd966", "#fff2e7"],
    "warm-butter": ["rgba(255, 220, 105, .22)", "#eadfbd", "#fff0eb"],
    champagne: ["rgba(194, 156, 96, .16)", "#e5d5bb", "#fff2e7"],
    peach: ["rgba(240, 150, 112, .14)", "#edd2c5", "#ffebe3"],
    sage: ["rgba(164, 178, 116, .18)", "#d7ddbf", "#fff0e9"]
  };
  if (previewPalettes[previewPalette]) {
    const [card, line, set] = previewPalettes[previewPalette];
    document.documentElement.style.setProperty("--menu-card-yellow", card);
    document.documentElement.style.setProperty("--menu-card-line", line);
    document.documentElement.style.setProperty("--coral-soft", set);
  }
  if (effectsMode === "summer") {
    document.body.dataset.effects = "summer";
    document.body.classList.add("effects-summer");
  }
  const behavior = {
    ...data.settings,
    ...(signageMode ? data.settings.signageMode : {}),
    // 출력용 고정 화면은 자동 순환·영상 자동 재생을 끈다.
    ...(stillMode ? { autoRotate: false, videoAutoplay: false } : {})
  };
  const staticDurationSeconds = testMode ? 1 : data.settings.staticDurationSeconds;
  const requestedScreen = Number(searchParams.get("screen"));

  document.body.classList.toggle("signage-mode", signageMode);
  document.body.classList.toggle("a4-mode", a4Mode);

  function badge(text, variant = "coral") {
    if (!text) return "";
    return `<span class="badge badge--${variant}">${text}</span>`;
  }

  function comboBadge() {
    const crown = `<img class="combo-badge-crown" src="content/assets/images/crown-simple.svg?v=2" alt="" aria-hidden="true" />`;
    return `<span class="combo-badge-wrap">${crown}${badge("추천")}</span>`;
  }

  function categoryIcon(category) {
    if (category.iconImage) {
      return `<span class="category-icon category-icon--brand" aria-hidden="true"><img src="${category.iconImage}" alt="" /></span>`;
    }
    return `<span class="category-icon" aria-hidden="true">${category.icon}</span>`;
  }

  function categoryHeading(category) {
    return `${categoryIcon(category)}${category.title}`;
  }

  function categoryChoice(category) {
    if (category.id !== "mandu") return "";
    return `<small class="category-choice">${labels.manduChoice}</small>`;
  }

  function menuPriceMarkup(item) {
    if (!item.sizePrices) return `<strong class="menu-row__price">${menuPrice(item.price)}</strong>`;
    return `
      <strong class="menu-row__price menu-row__price--split" aria-label="${item.sizePrices.map(({ label, price }) => `${label} ${menuPrice(price)}원`).join(", ")}">
        ${item.sizePrices.map(({ label, price }) => `
          <span class="menu-row__price-line"><small>${label}</small><span>${menuPrice(price)}</span></span>
        `).join("")}
      </strong>`;
  }

  function menuRow(item, dense = false) {
    return `
      <li class="menu-row ${item.accent ? "menu-row--accent" : ""} ${dense ? "menu-row--dense" : ""}">
        <div class="menu-row__copy">
          <div class="menu-row__title-line">
            ${item.badge ? badge(item.badge, item.badgeVariant || (item.badge.includes("여름") ? "blue" : "coral")) : ""}
            <strong class="menu-row__name">${item.name}</strong>
          </div>
          ${item.description ? `<small class="menu-row__description">${item.description}</small>` : ""}
        </div>
        <span class="menu-row__leader" aria-hidden="true"></span>
        ${menuPriceMarkup(item)}
      </li>`;
  }

  function categoryBlock(group) {
    return `
      <section class="category category--${group.id}">
        <header class="category__header">
          <h2>${categoryHeading(group)}</h2>
        </header>
        <ul class="menu-list">${visibleItems(group).map((item) => menuRow(item, true)).join("")}</ul>
      </section>`;
  }

  function galleryFigure(id) {
    const photo = galleryPhoto(id);
    return `<figure class="static-photo static-photo--${id}"><img src="${photo.image}" alt="${photo.alt}" /></figure>`;
  }

  function renderStaticScreen() {
    const mandu = category("mandu");
    const { main: heroMain, accent: heroAccent } = heroTitleParts();

    return `
      <section class="screen screen--static" data-screen="0" aria-label="전체 메뉴판">
        <div class="board board--static">
          <section class="static-photo-row" aria-label="대표 음식 사진">
            <div class="static-feature">
              <div class="static-feature__copy">
                ${comboBadge()}
                <p class="static-feature__kicker">${labels.bestMenu}</p>
                <h1><span>${heroMain}</span><em>+</em><span class="accent">${heroAccent}</span></h1>
                <p class="static-feature__price">${comboPrice(data.hero.price)}</p>
              </div>
              <div class="static-feature__image-wrap">
                <img src="${data.hero.image}" alt="${data.hero.imageAlt}" class="static-feature__image" />
              </div>
            </div>
            <section class="static-gallery-card">
              ${["tangsuyuk", "fishcake", "noodle"].map(galleryFigure).join("\n              ")}
            </section>
          </section>
          <section class="static-menu-row">
            <section class="dumpling-panel">
              <header class="dumpling-panel__header">
                <h2>${categoryHeading(mandu)}</h2>
                ${categoryChoice(mandu)}
              </header>
              <ul class="dumpling-grid">${visibleItems(mandu).map((item) => menuRow(item, true)).join("")}</ul>
            </section>
            ${categoryBlock(category("special"))}
            ${categoryBlock(category("noodle"))}
          </section>
        </div>
        <footer class="screen-footer">
          <span>${labels.staticFooterLeft}</span>
          <div class="screen-footer__logo"><img src="${data.brand.logo}" alt="${data.brand.name}" /></div>
          <p>${labels.staticFooterRight}</p>
        </footer>
      </section>`;
  }

  function renderVideoScreen() {
    const compactGroups = ["mandu", "special", "noodle"].map(category);
    const { main: heroMain, accent: heroAccent } = heroTitleParts();

    return `
      <section class="screen screen--video" data-screen="1" aria-label="메뉴와 영상">
        <div class="board board--video">
          <aside class="video-menu">
            <section class="video-menu__hero">
              <div class="video-menu__hero-copy">
                <span class="video-menu__eyebrow">${labels.videoEyebrow}</span>
                ${comboBadge()}
                <h1><span>${heroMain} + </span><span class="accent">${heroAccent}</span></h1>
                <strong>${comboPrice(data.hero.price)}</strong>
              </div>
            </section>
            <div class="video-menu__groups">
              ${compactGroups.map((group) => `
                <section class="compact-group compact-group--${group.id}">
                  <header><h2>${categoryHeading(group)}</h2>${categoryChoice(group)}</header>
                  <ul>${visibleItems(group).map((item) => menuRow(item, true)).join("")}</ul>
                </section>`).join("")}
            </div>
          </aside>
          <section class="video-stage" aria-label="${data.video.title}">
            <video id="menu-video" playsinline preload="metadata" ${data.settings.videoMuted ? "muted" : ""} ${behavior.videoControls ? "controls" : ""} poster="${data.video.poster}">
              <source src="${data.video.src}" type="video/mp4" />
              사용 중인 브라우저에서 영상을 재생할 수 없습니다.
            </video>
            <div class="video-stage__label"><span class="pulse"></span>${data.video.title}</div>
            <button type="button" class="video-stage__sound" id="video-sound" aria-label="영상 소리 켜기">소리 켜기</button>
          </section>
        </div>
        <footer class="screen-footer">
          <span>${labels.videoFooterLeft}</span>
          <div class="screen-footer__logo"><img src="${data.brand.logo}" alt="${data.brand.name}" /></div>
          <p>${labels.videoFooterRight}</p>
        </footer>
      </section>`;
  }

  // 화면 목록. 배열 순서대로 0번, 1번 화면이 된다. 영상이 들어간 화면은 video: true.
  const SCREENS = [
    { render: renderStaticScreen, dotLabel: "1번 메뉴판" },
    { render: renderVideoScreen, dotLabel: "2번 영상 메뉴판", video: true }
  ];

  const VIDEO_FALLBACK_SECONDS = 180; // 영상 길이를 아직 모를 때 쓰는 최대 재생 시간
  const VIDEO_GRACE_SECONDS = 10;

  function returnToFirstScreenSoon(seconds) {
    if (!behavior.autoRotate) return;
    clearTimeout(screenTimer);
    screenTimer = setTimeout(() => setActiveScreen(0), seconds * 1000);
  }

  // ── 새 버전 자동 반영 (사이니지 모드 전용) ──────────────────────────────
  // menu-version.json의 dashboardRevision을 주기적으로 확인한다. 값이 바뀌면 바로 새로고침하지 않고
  // 영상이 끝나 1번 화면으로 돌아오는 순간 새로고침해서, 손님이 보는 도중 화면이 끊기지 않게 한다.
  // 확인 주기 3분. 테스트할 때만 ?updateCheckSeconds=5 처럼 줄일 수 있다.
  const UPDATE_CHECK_SECONDS = Number(searchParams.get("updateCheckSeconds")) || 180;
  let loadedRevision = null;
  let pendingRevision = null;

  async function fetchRevision() {
    const response = await fetch(`menu-version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const info = await response.json();
    return info?.components?.tvMenu?.dashboardRevision || null;
  }

  async function checkForUpdate() {
    try {
      const revision = await fetchRevision();
      if (!revision) return;
      if (!loadedRevision) loadedRevision = revision;
      else if (revision !== loadedRevision) pendingRevision = revision;
    } catch {
      // 인터넷이 끊겼거나 서버 오류: 다음 확인 때 다시 시도한다.
    }
  }

  function reloadWhenBackOnFirstScreen() {
    if (!pendingRevision) return false;
    const target = window.top || window;
    const url = new URL(target.location.href);
    url.searchParams.set("rev", pendingRevision); // 브라우저 캐시를 피해 새 index.html을 받는다.
    target.location.replace(url.href);
    return true;
  }

  function startUpdateWatcher() {
    if (!signageMode || testMode || stillMode) return;
    checkForUpdate();
    setInterval(checkForUpdate, UPDATE_CHECK_SECONDS * 1000);
  }

  function setActiveScreen(index, manual = false) {
    activeScreen = ((index % SCREENS.length) + SCREENS.length) % SCREENS.length;
    document.querySelectorAll(".screen").forEach((screen, screenIndex) => {
      screen.classList.toggle("is-active", screenIndex === activeScreen);
      screen.setAttribute("aria-hidden", screenIndex === activeScreen ? "false" : "true");
    });
    document.querySelectorAll(".screen-dot").forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === activeScreen);
    });

    clearTimeout(screenTimer);
    const video = document.querySelector("#menu-video");

    if (SCREENS[activeScreen].video) {
      video.currentTime = 0;
      if (behavior.videoAutoplay) {
        const playAttempt = video.play();
        if (playAttempt) playAttempt.catch(() => returnToFirstScreenSoon(staticDurationSeconds));
      } else {
        video.pause();
      }
      if (behavior.autoRotate) {
        // 영상이 끝나면 "ended"로 1번 화면에 돌아간다. 영상이 멈추거나 끝 신호가 오지 않아도
        // 화면이 영상에 갇히지 않도록 영상 길이 + 여유 시간 뒤에는 무조건 돌아간다.
        const videoSeconds = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : VIDEO_FALLBACK_SECONDS;
        returnToFirstScreenSoon(videoSeconds + VIDEO_GRACE_SECONDS);
      }
    } else {
      video.pause();
      video.currentTime = 0;
      if (activeScreen === 0 && reloadWhenBackOnFirstScreen()) return;
      if (behavior.autoRotate) {
        screenTimer = setTimeout(() => setActiveScreen(activeScreen + 1), staticDurationSeconds * 1000);
      }
    }

    if (manual) {
      document.body.classList.add("controls-visible");
    }

    if (window.parent !== window) {
      window.parent.postMessage({ type: "menu-board-active-screen", screen: activeScreen }, window.location.origin);
    }
  }

  function initialize() {
    app.innerHTML = SCREENS.map((screen) => screen.render()).join("");
    dots.innerHTML = SCREENS
      .map((screen, index) => `<button class="screen-dot${index === 0 ? " is-active" : ""}" aria-label="${screen.dotLabel}"></button>`)
      .join("");
    controls.hidden = behavior.showControls === false;

    document.querySelectorAll(".screen-dot").forEach((dot, index) => dot.addEventListener("click", () => setActiveScreen(index, true)));
    previousButton.addEventListener("click", () => setActiveScreen(activeScreen - 1, true));
    nextButton.addEventListener("click", () => setActiveScreen(activeScreen + 1, true));
    const menuVideo = document.querySelector("#menu-video");
    menuVideo.addEventListener("ended", () => {
      if (behavior.autoRotate) setActiveScreen(0);
    });
    // 영상 파일을 못 읽으면(인터넷 끊김 + 저장본 없음 등) 영상 화면에 머물지 않고 잠시 뒤 1번 화면으로 돌아간다.
    const onVideoError = () => {
      if (SCREENS[activeScreen].video) returnToFirstScreenSoon(staticDurationSeconds);
    };
    menuVideo.addEventListener("error", onVideoError);
    menuVideo.querySelectorAll("source").forEach((source) => source.addEventListener("error", onVideoError));
    document.querySelector("#video-sound").addEventListener("click", (event) => {
      const video = document.querySelector("#menu-video");
      video.muted = !video.muted;
      event.currentTarget.textContent = video.muted ? "소리 켜기" : "소리 끄기";
    });
    fullscreenButton.addEventListener("click", async () => {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") setActiveScreen(activeScreen + 1, true);
      if (event.key === "ArrowLeft") setActiveScreen(activeScreen - 1, true);
      if (event.key.toLowerCase() === "f") fullscreenButton.click();
    });
    window.addEventListener("message", (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "menu-board-set-screen") setActiveScreen(Number(event.data.screen), true);
    });
    const initialScreen = Number.isInteger(requestedScreen) && requestedScreen >= 0 && requestedScreen < SCREENS.length
      ? requestedScreen
      : 0;
    setActiveScreen(initialScreen);
    startUpdateWatcher();
  }

  initialize();
})();
