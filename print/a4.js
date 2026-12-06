(function () {
  "use strict";

  // A4 한글 메뉴판: TV 사이니지 1페이지를 그대로 불러와 A4 가로 한 장으로 출력한다.
  // (A4 외국인 전용 메뉴판은 레이아웃이 다른 별도 파일 foreign-a4.html)
  const frame = document.getElementById("tv-menu-frame");
  frame.src = "../board.html?mode=signage&screen=0&a4=1";
}());
