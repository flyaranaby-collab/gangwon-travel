새 작업(이전 '상단 기본 배치 디자인' 지시는 취소, 다른 작업자가 끝냄): 코드 검수만 하세요. 파일 수정·커밋·푸시 금지.

저장소: C:\Users\정민\gangwon-travel (브랜치 pro-test). `git diff` 로 보이는 미커밋 변경 4개 파일을 검수:
- pro/app/js/layout-edit.js (새 기능: 상단 A1~A5 항목을 마우스·터치로 끌어 위치 저장, localStorage gw_hdr_layout, 운영자 '모두에게 적용' → OWNER.layout)
- pro/app/css/header-layout.css (상단 2줄 기본 배치), pro/app/css/region.css (끝부분 추가분), pro/app/js/main.js (OWNER.layout 2줄)
안드로이드 WebView(APK) 안에서 도는 정적 웹앱이다.

찾을 것(실제 버그만, 근거와 줄 번호로):
1. 오류·예외 가능성: localStorage 접근 실패, OWNER.layout 이 이상한 값(문자열·NaN·거대한 수)일 때 화면이 깨지거나 항목이 화면 밖으로 사라지는지(값 범위 검증 여부)
2. 보안: OWNER.layout 은 인터넷(GitHub owner.json)에서 오므로 innerHTML/스타일 주입 위험
3. 이벤트: 편집 중이 아닐 때 기존 버튼·스크롤·길게 누르기 동작을 막지 않는지, 리스너 누수, pointercancel 처리
4. 여러 화면 크기·언어 변경·지역 변경 후 위치 재적용
가능하면 `python -m http.server 8792` (pro/app 에서, 백그라운드)로 띄워 헤드리스 브라우저로 1번(이상한 값 주입)을 직접 확인.

보고: 한국어, 심각도(높음/보통/낮음)별 목록, 각 항목에 파일:줄, 재현 방법, 고치는 방법 한 줄. 문제가 없으면 없다고 명확히. 300단어 이하.
