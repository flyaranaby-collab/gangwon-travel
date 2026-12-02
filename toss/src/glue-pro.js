/* 토스판(Pro 앱) 연결 코드 — 앱 스크립트가 끝난 뒤 실행된다. src/glue.js(예전 웹 수첩용)를 바탕으로 뒤로 가기만 Pro 앱 방식(window.gwBack)으로 바꿨다.
   1) 밝은 화면만  2) 토스 뒤로 가기 하나만(최초 화면에서 누르면 미니앱 종료)  3) 외부 링크는 토스 방식으로 열기
   4) 공유는 토스 공유 링크  5) 공유 링크로 들어오면 그 장소 열기 */
(function () {
  var A = window.AIT;
  document.documentElement.setAttribute("data-theme", "light");

  // ── 오른쪽 세로 빠른 메뉴(정보·주변·병원)를 본문 안으로: 떠 있는 메뉴가 카테고리·추천 카드를 가리지 않게(토스 검수)
  //    홈(가볼 곳)의 날씨 아래·테마 위에 가로 한 줄로 넣고, 홈이 다시 그려질 때마다 같은 자리에 다시 넣는다.
  //    다른 탭에서는 숨긴다. 버튼 동작은 문서 전체 클릭 처리라 옮겨도 그대로 된다. 일반 브라우저에서도 똑같이 동작한다.
  (function () {
    var dock = document.getElementById("sideDock"), places = document.getElementById("tab-places");
    if (!dock || !places || !places.parentNode) return;
    var place = function () {
      if (places.contains(dock) && dock.nextElementSibling && dock.nextElementSibling.classList.contains("nu-themes")) return;
      var th = places.querySelector(".nu-themes");
      if (th && th.parentNode) th.parentNode.insertBefore(dock, th);
      else if (dock.parentNode !== places.parentNode) places.parentNode.insertBefore(dock, places);
    };
    var sync = function () { dock.hidden = places.hidden; };
    place(); sync();
    try {
      new MutationObserver(place).observe(places, { childList: true, subtree: true });
      new MutationObserver(sync).observe(places, { attributes: true, attributeFilter: ["hidden"] });
    } catch (_) {}
  })();
  if (!A) return; // 일반 브라우저(검사용)에서는 토스 기능 없이 그대로 동작

  // ── 뒤로 가기: 수첩이 쌓은 방문 기록이 있으면 한 단계 뒤로, 없으면 미니앱 종료
  var depth = 0, push = history.pushState;
  history.pushState = function () { depth++; return push.apply(history, arguments); };
  window.addEventListener("popstate", function () { if (depth > 0) depth--; });
  function onBack() {
    var zb = document.getElementById("zoomBox");
    if (zb && !zb.hidden) { zb.hidden = true; return; }
    var rd = document.querySelector(".redeem:not([hidden]), #redeemBox:not([hidden])");
    if (rd && typeof window.closeRedeem === "function") { window.closeRedeem(); return; }
    var dock = document.getElementById("sideDock");
    if (dock && dock.classList.contains("open")) {
      dock.classList.remove("open");
      var sdH = document.getElementById("sdHandle");
      if (sdH) sdH.setAttribute("aria-expanded", "false");
      return;
    }
    // Pro 앱: 가게·시장·검색·지역 변경 같은 화면이 열려 있으면 앱이 한 단계씩 되돌린다(js/new-ui.js gwBack)
    if (typeof window.gwBack === "function") { try { if (window.gwBack()) return; } catch (_) {} }
    if (depth > 0) { history.back(); return; }
    var sp = document.getElementById("subPage");
    if (sp && !sp.hidden && typeof window.closeSub === "function") { window.closeSub(); return; }
    if (document.body.getAttribute("data-nutab") && document.body.getAttribute("data-nutab") !== "places") {
      var homeBtn = document.querySelector('.bnav button[data-tab="places"]');
      if (homeBtn) { homeBtn.click(); return; }
    }
    A.closeView();
  }
  try { A.graniteEvent.addEventListener("backEvent", { onEvent: onBack, onError: function () {} }); } catch (_) {}

  // ── 외부 링크: 토스 화면 밖으로 이동하지 않고 기기 브라우저·앱에서 연다
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = a.getAttribute("href") || "";
    if (/^(https?:|tel:|sms:|mailto:|kakaot:|kakaomap:|nmap:|tmap:|intent:)/i.test(href)) {
      e.preventDefault(); e.stopPropagation();
      A.Device.openURL(href).catch(function () {});
    }
  }, true);

  // ── 공유 링크로 들어오면(intoss://gangwon-note?place=ID) 그 장소 상세를 연다
  try {
    var q = new URLSearchParams(location.search), pid = q.get("place");
    if (pid && typeof window.openDetail === "function") setTimeout(function () { window.openDetail("p", pid); }, 300);
  } catch (_) {}
})();
