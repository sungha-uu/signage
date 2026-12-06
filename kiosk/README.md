# 매장 TV를 브라우저 키오스크로 운영하기

EXE를 배포하지 않고, 매장 PC가 켜질 때 Edge가 GitHub Pages의 **매장용(live) 메뉴판**을 전체 화면으로 여는 방식입니다.
수정 사항은 먼저 개발용(`/signage/dev/`)에 올라가고, 승인(`pnpm run approve:live`)해야 매장 화면에 반영됩니다.

## 동작

- 주소: `https://sungha-uu.github.io/signage/live/?mode=signage`
- 1페이지 30초 → 2페이지 이동과 동시에 영상 자동 재생 → 영상이 끝나면 1페이지로 돌아가 반복
  - 표시 시간은 `content/menu-data.js`의 `settings.staticDurationSeconds`
  - 영상이 재생되지 않거나 끝 신호가 오지 않아도 `영상 길이 + 10초`가 지나면 1페이지로 돌아감
- 화면 꺼짐 방지, 마우스 커서 숨김
- **자동 업데이트**: 3분마다 `menu-version.json`의 `dashboardRevision`을 확인하고, 값이 바뀌었으면 영상이 끝나 1페이지로 돌아오는 순간 새로고침합니다. GitHub Pages 캐시 때문에 푸시 후 화면에 반영되기까지 대략 5~15분 걸립니다.
- **인터넷이 끊겼을 때**: 서비스 워커(`sw.js`)가 마지막으로 받은 메뉴판(HTML·사진·영상)을 PC에 저장해 둡니다. PC를 켰을 때 인터넷이 안 돼도 저장본으로 메뉴판이 뜨고, 인터넷이 돌아오면 다음 업데이트 확인 때 최신으로 바뀝니다.
  - 처음 설치할 때는 반드시 인터넷이 연결된 상태에서 한 번 열어야 저장본이 생깁니다.

## 매장 PC 설치

1. 이 `kiosk` 폴더를 매장 PC에 복사합니다.
2. `설치.cmd`를 더블클릭합니다. 다음을 차례로 묻습니다.
   - 시작프로그램 바로가기 만들기 (자동)
   - 화면 끄기·절전 "안 함"으로 변경 (Y/N)
   - 예전 EXE 메뉴판과 자동 업데이터 끄기 (Y/N, EXE는 지우지 않고 `%LOCALAPPDATA%\Sexy-Kkunmandu\old-exe-backup`으로 옮김)
   - 지금 메뉴판 열기 (Y/N)
3. 메뉴판이 전체 화면으로 뜨고 1분 안팎으로 저장본이 만들어집니다.

- 메뉴판 닫기: `Alt + F4`
- 바로가기 제거: `powershell -ExecutionPolicy Bypass -File install-kiosk.ps1 -Uninstall`
- Edge를 **앱 전체 화면 모드**(`--app` + `--start-fullscreen`)로, 일반 Edge와 따로 노는 전용 프로필(`%LOCALAPPDATA%\Sexy-Kkunmandu\EdgeKiosk`)로 실행합니다.
  - Edge 키오스크 모드(`--kiosk`)는 InPrivate라 끌 때마다 저장본이 지워집니다. 그러면 부팅할 때마다 사진·영상을 새로 받느라 첫 화면이 느리게 뜨고, 인터넷이 끊기면 뜨지 않아서 쓰지 않습니다.
  - 앱 모드는 저장본이 남아 부팅 직후에도 바로 뜹니다.
- 다시 켜기: PC 재부팅, 또는 `Win + R` → `shell:startup` → "섹시한 꾼만두 메뉴판 (키오스크)" 바로가기 더블클릭

## 업데이트 배포 순서

1. 메뉴·사진·코드를 수정합니다.
2. `board.html`, `index.html`의 `?v=` 값과 `menu-version.json`의 `dashboardRevision`을 같은 새 값(예: `20261201-01`)으로 올립니다. **`dashboardRevision`을 올려야 매장 화면이 새 버전을 알아챕니다.**
3. `main`에 푸시합니다. → `https://sungha-uu.github.io/signage/dev/`에서 확인
4. 확인이 끝나면 `pnpm run approve:live` → `live/`와 매장 TV에 반영

## 문제가 생겼을 때

- 매장 화면이 계속 예전 내용이면: 주소에 `&sw=off`를 붙여 한 번 열면 그 PC의 서비스 워커가 해제됩니다.
- 모든 매장 PC에서 서비스 워커를 끄려면: `kiosk/sw-kill-switch.js` 내용을 루트 `sw.js`에 덮어쓰고 푸시한 뒤 `pnpm run approve:live`로 live에 반영합니다.
