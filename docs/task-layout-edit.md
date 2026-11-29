Task (Claude worker): drag-to-position editor for the top header items A1–A5 of the "강원, do!" app.

Repo: C:\Users\정민\gangwon-travel (git, branch pro-test). App = static web app in pro/app/ (index.html, js/*.js, css/*.css), shipped inside an Android WebView APK. Do NOT commit or push; another agent edits css/header-layout.css in parallel — do not touch that file. You may edit ONLY: pro/app/js/layout-edit.js (already created, empty, loaded after region-home.js), and if strictly needed a few lines in pro/app/js/region-home.js, pro/app/js/main.js and pro/app/css/region.css (append only).

Header items (data-pos attributes, all inside `.hero .hero-art` after js/region-home.js `rhTop()` runs):
- A1 `#langSeg` language buttons
- A2 `#rhWx` 3-day weather
- A3 `#rhArt` region name (h2.rh-title) — also contains the A4/A5 buttons
- A4 `.rh-change` "지역 변경" button, A5 `.rh-date` "일정" button (both inside #rhArt .rh-headbtns)
rhTop() re-renders innerHTML of #rhArt when region/lang changes, so re-apply positions after every render (wrap rhTop the same way region-home.js wraps wxRefresh, or use a MutationObserver).

Build:
1. Edit mode toggle: in the 더보기 tab main.js renders a row with `data-showpos` ("화면 위치 번호"). Add (from layout-edit.js, without editing main.js — e.g. inject after renderMore via MutationObserver on #tab-more) a row "상단 배치 편집" that toggles edit mode. Also allow entering edit mode by long-press (700ms) on the header while body has class `showpos`.
2. In edit mode: header gets a dashed outline; each of A1–A5 shows its number badge and is draggable with pointer events (mouse AND touch; setPointerCapture; touch-action:none while editing). Movement applies `translate(dx, dy)` relative to the element's natural position; store dx as a fraction of header width and dy in px so it adapts to phone widths. Snap to 4px. Keep each item inside the header bounds. A bottom-edge handle changes header height (min 80px, max 320px). A floating toolbar: "저장", "되돌리기(기본값)", "취소". Clicks on the items' own buttons must NOT fire while editing (capture-phase stopPropagation).
3. Persistence: save `{v:1, items:{A1:{x,y},...}, h}` to localStorage `gw_hdr_layout` (try/catch). Apply on load. If `OWNER.layout` exists (operator-published, same shape) use it unless the user saved their own. For operators (`state.isOps` true) add a toolbar button "모두에게 적용" that sets `OWNER.layout` and publishes through the existing owner publish path — see how notices are published in region-home.js (`nmPublish`/`pmSave`); add `layout` to the OWNER sanitize / ownerJson() logic in main.js (minimal lines) so it survives load.
4. "되돌리기" clears saved layout and restores defaults (no transforms).
5. UI text Korean; add en/zh/ja via the I18N_DICT pattern at the top of region-home.js.

Verify: serve pro/app with `python -m http.server 8790` (background, from pro/app) and use Playwright MCP (load via ToolSearch "playwright") at 390x844 and 340x780: pick a region on first launch, toggle edit mode from 더보기, drag A2 and A4 with page.mouse, save, reload → positions persist; 되돌리기 resets; buttons don't fire while editing and work after; no console errors; no horizontal overflow. Save screenshots to C:\Users\정민\gangwon-travel\docs\shots\ (edit-mode.png, after-save.png).

Deliverable: report (Korean, ≤300 words) listing files/lines changed, how it works, test evidence (what you ran and saw), screenshot paths, known limits.
