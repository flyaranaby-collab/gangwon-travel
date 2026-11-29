Task (ARTBOT / design): give the top header of the "강원, do!" app a clean, aligned DEFAULT layout. The owner complains the items A1–A5 are scattered ("위치가 엄청 제각각").

Repo: C:\Users\정민\gangwon-travel (branch pro-test). App = static web app in pro/app/. Do NOT commit or push. Another agent is writing js/layout-edit.js in parallel. You may edit ONLY pro/app/css/header-layout.css (already linked in index.html after region.css, currently empty). Do not edit any other file.

Header items (inside `.hero .hero-art`, built by js/region-home.js rhTop()):
- A1 `#langSeg` language segmented buttons (한국어/EN/中文/日本語)
- A2 `#rhWx` (.rh-wxpos > .rh-wx) 3-day weather chip
- A3 `#rhArt` (.rh-head) region name `h2.rh-title` (e.g. 강릉, 속초·고성, 정선·영월)
- A4 `.rh-change` "📍 지역 변경" and A5 `.rh-date` "📅 일정" buttons inside `.rh-headbtns`
Existing rules for these live at the end of pro/app/css/region.css (search "상단 기본 화면"); override them from header-layout.css (same or higher specificity), don't delete them.

Goal: a tidy 2-row grid, e.g. row 1: region name (left, large) + language switch (right, compact); row 2: 지역 변경 · 일정 buttons (left) + weather chip (right), all vertically centered on shared baselines, consistent 16px side padding, 8–12px gaps, equal button heights (~32px), header height as small as possible (target ≤ 130px at 390px width). Must not overflow horizontally at 340px width; long names like "정선·영월" must fit (shrink font with clamp). Use the app's existing CSS variables (--hero-ink, --hero-muted, --surface, --line, --shadow). Respect safe-area insets. Keep data-pos attributes untouched (another feature drags these items using CSS transform, so do NOT use transform on A1–A5 yourself).

Verify: serve pro/app with `python -m http.server 8791` (background, from pro/app) and check in a browser at 390x844 and 340x780 after choosing 강릉 then 정선·영월 on first launch; also with the 화면 위치 번호 overlay (body class `showpos`). Save screenshots to C:\Users\정민\gangwon-travel\docs\shots\ (header-390.png, header-340.png).

Deliverable: short Korean report (≤200 words): the layout you chose, measured header height, screenshot paths, anything you could not fix with CSS alone.
