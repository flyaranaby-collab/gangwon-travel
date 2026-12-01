# Android 뒤로 가기 진단
1. **가장 직접적인 재현 후보는 시작 직후 자동 업데이트다.** `MainActivity.java:253–259`는 시작 15초 내 다운로드가 끝나면 현재 화면 확인 없이 `loadUrl(pageUrl())`로 홈 문서를 다시 연다. 업데이트 토스트와 함께 BACK 전후에 겹칠 수 있다. 최신 파일에서도 반복되면 이 후보는 약해진다.
2. **다음 후보는 WebView의 기록 건너뛰기다.** `MainActivity.java:366–368` → `AwContents` → `NavigationControllerImpl`은 기능 활성 시 건너뛸 항목을 제외한다. 같은 해시의 `pushState`도 같은 문서에 별도 항목을 추가한다. 건너뛰기는 URL 중복 제거와 별개다. `history.back()`과 Playwright Chromium의 `page.goBack()`은 바로 이전 항목을 대상으로 한다. [WebView](https://chromium.googlesource.com/chromium/src/+/main/android_webview/java/src/org/chromium/android_webview/AwContents.java) · [Chromium](https://chromium.googlesource.com/chromium/src/+/e87b7bec0357fb3ffad3518998141c5696eb0c05/content/browser/renderer_host/navigation_controller_impl.cc#848) · [Playwright](https://github.com/microsoft/playwright/blob/main/packages/playwright-core/src/server/chromium/crPage.ts#L552) `region-home.js:1741–1753`의 시장·가게 진입은 동기 위임 클릭이다. 손가락의 신뢰된 입력은 보통 클릭 전에 활성화를 준다. 합성 `.click()`·접근성 경로는 기기에서 확인해야 한다. 개입은 문서 단위이며 정상 활성화가 같은 문서의 건너뛰기 표시를 지우므로 시장 항목만 빠진다는 설명은 약하다. `new-ui.js:699`의 시작 선택기는 `rhOpenPick(false)`라 push가 없고, true는 UI 클릭이다. `main.js:7412–7413`은 시작 시 현재 항목만 바꾸고 `#d-p-` 상세는 400ms 후 push 없이 연다. 비동기 push 후보는 영수증(`6379`)과 합성 탭 클릭(`region-home.js:1767` → `main.js:5955,7390`)이며, 이전 활성화가 있으면 타이머만으로 건너뛰지 않는다. [Chromium 개입 규칙](https://chromium.googlesource.com/chromium/src/+/main/docs/history_manipulation_intervention.md) **기록 덮어쓰기·JS 리로드 점검.** `region-home.js:1723–1724`는 진입 전에 기존 상태에 스크롤만 병합하고, 비동기 사진(`1541–1555`)은 DOM만 갱신한다. `bus.js:130–135`, `local-life.js:76–110`은 클릭 뒤 fetch/위치 조회 전에 push하며 `life-info.js`에는 기록 변경이 없다. `main.js:7348,7391`의 replace는 검색 결과·탭/지역 변경 경로다. owner/KTO(`3931,7199`)의 `softReload`는 입력 후나 하위 화면에서 알림만 표시한다(`7375–7383`). GMap은 DOM 갱신(`7205–7218`), 나머지 reload(`3550,7245,7294`)는 운영자 경로다. JS 해시 직접 대입은 없었다. `popstate`는 `main.js:7393–7405` 후 `region-home.js:1716–1721`이 복원한다. 실기기에서 WebView 버전, 탭의 `isTrusted`·`navigator.userActivation.hasBeenActive`, BACK 전후 `copyBackForwardList()` 인덱스, `popstate.state`, 메인 프레임 로드 시각을 함께 기록하면 스킵·상태 소실·업데이트를 구별할 수 있다. 현재 기기 증거는 없다.
아래 패치는 신규 APK에서 하위 화면을 DOM·스크롤 스택으로 복원하고, 검색·닫을 수 있는 지역 선택기를 먼저 닫는다. 탭은 기존 기록을 사용한다. 별도 배포 보완으로는 실행 중 자동 재로드를 제거하고 다음 실행에서 새 파일을 적용한다. Java는 APK 재빌드, JS는 `pro-test` 파일·manifest/version 갱신으로 배포한다(`tools/pro_manifest.py:46`). 구 APK·일반 브라우저는 기존 기록 경로를 사용한다.
```diff
--- a/app/src/main/java/kr/gangwon/travelnote/MainActivity.java
+++ b/app/src/main/java/kr/gangwon/travelnote/MainActivity.java
@@ -302,0 +303 @@
+        @JavascriptInterface public boolean usesAppBack() { return true; }
@@ -367,2 +368,3 @@
-        if (web.canGoBack()) web.goBack();
-        else super.onBackPressed();
+        web.evaluateJavascript("typeof window.gwBack === 'function' && window.gwBack()", handled -> {
+            if (isFinishing() || isDestroyed() || "true".equals(handled)) return;
+            if (web.canGoBack()) web.goBack(); else super.onBackPressed(); });
--- a/pro/app/js/main.js
+++ b/pro/app/js/main.js
@@ -7034 +7034,10 @@
-function openSub(title, html, st){
+const GW_NATIVE = typeof window.AndroidBridge?.usesAppBack === "function", GW_SUB = [];
+let gwRoute = null; function gwPushOverlay(st, unused, url){ if (!GW_NATIVE) history.pushState(st, unused, url); else if (/^rh(sub|mk|shop)$/.test(st.gw)) gwRoute = st; }
+window.gwBack = function(){ if (!GW_NATIVE) return false;
+  if (document.getElementById("rhPick")?.dataset.closable === "1"){ rhClosePick(); return true; }
+  if (!document.getElementById("searchOv").hidden){ closeSearch(); return true; }
+  const sp = document.getElementById("subPage"); if (sp.hidden) return false; const prev = GW_SUB.pop(); if (!prev){ closeSub(); return true; }
+  document.getElementById("subTitle").textContent = prev.title;
+  document.getElementById("subBody").replaceChildren(...prev.nodes); Object.assign(SUB, prev.sub); gwRoute = prev.route; sp.scrollTop = prev.y; return true; };
+function openSub(title, html, st, refresh = false){ const page = document.getElementById("subPage");
+  if (GW_NATIVE && !refresh && !page.hidden) GW_SUB.push({ title:document.getElementById("subTitle").textContent, nodes:[...document.getElementById("subBody").childNodes], sub:{ ...SUB }, route:gwRoute, y:page.scrollTop }); if (!refresh) gwRoute = null;
@@ -7041 +7050 @@
-    SUB.k = st.k; SUB.id = st.id; try { history.pushState(st, "", "#d-"+st.k+"-"+st.id); } catch(_) {} }
+    SUB.k = st.k; SUB.id = st.id; try { gwPushOverlay(st, "", "#d-"+st.k+"-"+st.id); } catch(_) {} }
@@ -7044 +7053 @@
-function closeSub(){ const sp = document.getElementById("subPage"); if (!sp || sp.hidden) return; sp.hidden = true; SUB.k = SUB.id = null; document.body.style.overflow = ""; }
+function closeSub(){ GW_SUB.length = 0; gwRoute = null; const sp = document.getElementById("subPage"); if (!sp || sp.hidden) return; sp.hidden = true; SUB.k = SUB.id = null; document.body.style.overflow = ""; }
@@ -7090 +7099 @@
-  if (e.target.closest("#subBack")){ history.state && history.state.gw==="detail" ? history.back() : closeSub(); }
+  if (e.target.closest("#subBack") && !window.gwBack()){ history.state && history.state.gw==="detail" ? history.back() : closeSub(); }
@@ -7327 +7336 @@
-  if (push) { try { history.pushState({ gw:"search" }, "", "#search"); } catch(_) {} }
+  if (push) { try { gwPushOverlay({ gw:"search" }, "", "#search"); } catch(_) {} }
@@ -7338 +7347 @@
-document.addEventListener("keydown", e=>{ if (e.key==="Escape" && !document.getElementById("searchOv").hidden) history.back(); });
+document.addEventListener("keydown", e=>{ if (e.key==="Escape" && !document.getElementById("searchOv").hidden && !window.gwBack()) history.back(); });
@@ -7349 +7358 @@
-  if (g.dataset.sstay){ if (p && typeof stayCard==="function"){ openSub(p.name, `<div class="nu-staysub">${stayCard(p, null)}</div>`, null); try { history.pushState({ gw:"stay", tab:state.tab }, "", "#" + state.tab); } catch(_) {} } return; }
+  if (g.dataset.sstay){ if (p && typeof stayCard==="function"){ openSub(p.name, `<div class="nu-staysub">${stayCard(p, null)}</div>`, null); try { gwPushOverlay({ gw:"stay", tab:state.tab }, "", "#" + state.tab); } catch(_) {} } return; }
--- a/pro/app/js/region-home.js
+++ b/pro/app/js/region-home.js
@@ -1547 +1547 @@
-    const sp = document.getElementById("subPage"), st = history.state || {};
+    const sp = document.getElementById("subPage"), st = (GW_NATIVE ? gwRoute : history.state) || {};
@@ -1633,2 +1633,2 @@
-  openSub(title, html, null);
-  if (!noPush) try { history.pushState({ gw:"rhsub", kind, tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
+  openSub(title, html, null, noPush);
+  if (!noPush) try { gwPushOverlay({ gw:"rhsub", kind, tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
@@ -1714 +1714 @@
-    try { history.pushState({ gw:"rhpick", tab:state.tab }, "", location.hash || "#"+state.tab); } catch(_) {} }   // 안드로이드 뒤로 가기 = 닫기
+    try { gwPushOverlay({ gw:"rhpick", tab:state.tab }, "", location.hash || "#"+state.tab); } catch(_) {} }   // 안드로이드 뒤로 가기 = 닫기
@@ -1748 +1748 @@
-    try { history.pushState({ gw:"rhshop", market, index, title:shop.name, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
+    try { gwPushOverlay({ gw:"rhshop", market, index, title:shop.name, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
@@ -1752 +1752 @@
-    try { history.pushState({ gw:"rhmk", market:m.id, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
+    try { gwPushOverlay({ gw:"rhmk", market:m.id, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
--- a/pro/app/js/bus.js
+++ b/pro/app/js/bus.js
@@ -131 +131 @@
-  try { history.pushState({ gw:"bus", tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
+  try { gwPushOverlay({ gw:"bus", tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
--- a/pro/app/js/local-life.js
+++ b/pro/app/js/local-life.js
@@ -77 +77 @@
-  try { history.pushState({ gw:"pay", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
+  try { gwPushOverlay({ gw:"pay", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
@@ -110 +110 @@
-  try { history.pushState({ gw:"good", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
+  try { gwPushOverlay({ gw:"good", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
```
