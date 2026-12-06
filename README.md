# 섹시한 꾼만두 디지털 메뉴보드

TV, PC, 휴대폰에서 같은 주소로 볼 수 있는 정적 웹 메뉴판입니다. 별도의 서버나 데이터베이스 없이 GitHub Pages에서 실행됩니다.

## 관리하는 메뉴판 3가지

| 메뉴판 | 파일 | 비고 |
|---|---|---|
| TV 사이니지 메뉴판 | `index.html` → `board.html` + `src/` + `content/menu-data.js` | 매장 TV가 보는 화면 (1페이지 사진·메뉴, 2페이지 영상) |
| A4 한글 메뉴판 | `print/a4.html` | TV 1페이지를 그대로 A4 가로 한 장으로 출력. 메뉴 데이터 공유 |
| A4 외국인 전용 메뉴판 | `print/foreign-a4.html` | 영어·중국어 별도 레이아웃. **가격·메뉴가 HTML에 직접 적혀 있어** 메뉴를 바꾸면 따로 고쳐야 함 |

## 배포: 개발용(dev) → 승인 → 매장용(live)

| 주소 | 용도 | 바뀌는 시점 |
|---|---|---|
| https://sungha-uu.github.io/signage/dev/ | 개발용 TV 메뉴판 | `main`에 푸시할 때마다 |
| https://sungha-uu.github.io/signage/dev/print/a4.html | A4 한글 메뉴판 | `main`에 푸시할 때마다 |
| https://sungha-uu.github.io/signage/dev/print/foreign-a4.html | A4 외국인 메뉴판 | `main`에 푸시할 때마다 |
| https://sungha-uu.github.io/signage/live/ | 매장 TV 전용 (TV 메뉴판 파일만 있음) | 승인(`pnpm run approve:live`)했을 때만 |
| https://sungha-uu.github.io/signage/ | `live/`로 넘겨주는 안내 페이지 | - |

live에는 TV 사이니지에 필요한 파일(`index.html`, `board.html`, `sw.js`, `menu-version.json`, `src/`, `content/menu-data.js`, 화면에서 실제로 쓰는 사진·글꼴·영상)만 올라갑니다. A4 메뉴판만 고친 경우에는 live 승인이 필요 없습니다.

1. 수정 → 캐시 버전(`?v=`)과 `menu-version.json`의 `dashboardRevision`을 새 값으로 올림 → `main`에 푸시
2. 1~2분 뒤 `dev/`에서 확인 (TV처럼 자동 순환으로 보려면 `dev/?mode=signage`)
3. 확인이 끝나면 `pnpm run approve:live` → `LIVE_COMMIT`에 현재 커밋이 적혀 푸시되고 `live/`가 그 버전으로 바뀜
4. 매장 TV는 5~15분 안에 자동으로 새 버전을 보여줌

배포는 `.github/workflows/pages.yml`(GitHub Actions)이 합니다. `main` 최신은 `dev/`로, `LIVE_COMMIT`에 적힌 커밋은 `live/`로 올립니다.
되돌리기: `LIVE_COMMIT`에 예전 커밋 해시를 적어 푸시하면 `live/`가 그 버전으로 돌아갑니다.

## 메뉴 수정

`content/menu-data.js`만 수정하면 됩니다.

- `name`: 메뉴명
- `price`: 숫자 가격
- `description`: 보조 설명
- `badge`: `인기`, `여름 한정` 같은 강조 문구
- `accent`: `true`이면 빨간색 강조
- `visible`: `false`이면 화면에서 숨김

카테고리(`mandu`, `special`, `noodle`)와 1페이지 사진(`tangsuyuk`, `fishcake`, `noodle`)은 배열 순서가 아니라 `id`로 찾습니다. 순서를 바꿔도 되지만 `id`는 지우거나 바꾸면 안 됩니다.

화면 아래 문구 같은 고정 문구는 `src/app.js`의 `DEFAULT_LABELS`에 기본값이 있고, `menu-data.js`에 `labels: { videoFooterRight: "..." }`처럼 넣으면 덮어씁니다.

## 사진·영상 교체

- 사진: `content/assets/images/`
- 영상: `content/assets/video/menu-video.mp4`
- 로고: `content/assets/images/logo.png`

파일명은 그대로 두고 파일만 교체하면 코드 수정 없이 반영됩니다.

사진별 권장 크기와 촬영 기준은 `content/assets/images/사진-교체-안내.md`에 정리되어 있습니다.

## 실행

`index.html`을 브라우저로 열거나 로컬 웹 서버를 실행합니다.

```powershell
python -m http.server 8080
```

그다음 `http://localhost:8080`에 접속합니다. 화면 오른쪽 아래의 전체 화면 버튼 또는 `F11`을 사용하면 TV 화면을 가득 채웁니다.

## 웹 페이지 동작

웹 페이지에서는 1번·2번 메뉴판을 화면 전환 버튼으로만 이동합니다. 2번 영상도 자동으로 재생되지 않으며 사용자가 영상 재생 버튼을 눌러야 시작합니다.

EXE는 `index.html?mode=signage`를 실행하여 자동 순환과 영상 자동 재생을 활성화합니다. 1번 메뉴판은 `settings.staticDurationSeconds` 동안 표시되고, 2번 영상이 끝나면 다시 1번으로 돌아갑니다.

## Windows EXE

배포 폴더에는 일반 실행 파일 하나가 생성됩니다.

- `섹시한 꾼만두 메뉴판.exe`: 계절 효과 없이 페이지 전환 애니메이션만 적용한 일반 버전.

EXE는 사이니지 모드로 실행하며 다음 동작을 자동으로 수행합니다.

- 1페이지 30초 표시
- 2페이지 자동 전환
- 영상 자동 재생
- 영상 종료 후 1페이지 복귀
- Windows 화면 절전 방지

배포 폴더에서는 EXE 옆의 `content` 폴더를 우선 사용합니다. 따라서 `content/menu-data.js`, 사진, 영상만 수정하면 EXE를 다시 빌드하지 않아도 됩니다.

종료는 `Ctrl + Q`, 전체 화면 전환은 `F11`입니다. 자세한 내용은 `EXE_사용법.md`를 참고합니다.

## V1 디자인 명세

- TV 메뉴판: `design/TV_MENU_DESIGN_V1.md`
- A4 한국어: `design/A4_KOREAN_MENU_DESIGN_V1.md`
- A4 외국어: `design/A4_FOREIGN_MENU_DESIGN_V1.md`
- 실제 Chromium 계산 좌표: `design/*_METRICS_V1.json`

명세 좌표를 다시 측정하려면 로컬 서버를 4173 포트로 실행한 뒤 `pnpm run metrics:design`을 사용합니다.

### EXE 빌드

```powershell
pnpm install
pnpm run release:win
```

`menu-version.json`의 `versionTag`와 `package.json`의 `version`을 먼저 올린 뒤 실행합니다. 완성본은 빌드 시각과 버전 태그를 사용한 아래 형식으로 생성됩니다.

```text
dist/release_YYMMDD_HHMMSS_vX.Y/
dist/release_YYMMDD_HHMMSS_vX.Y.zip
```

V1 최초 배포 형식(TV + A4 폴더)이 필요하면 `pnpm run release:v1`을 사용합니다.

`RELEASE_STAMP=YYMMDD_HHMMSS` 환경 변수를 지정하면 배포 폴더명을 고정할 수 있습니다. TV ZIP에는 EXE 하나만 포함되고 A4 PNG는 별도 폴더로 생성됩니다.

TV, PC, 휴대폰 모두 같은 16:9 가로 메뉴판을 표시합니다. 휴대폰 세로 화면에서는 전체 메뉴판이 축소되어 위아래 여백과 함께 표시되며, 가로로 돌리면 더 크게 볼 수 있습니다.
