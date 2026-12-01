# 강원, do! QA 감사

대상은 pro-test의 7aab023과 main의 실시간 데이터다. 개별 응답과 모든 사용 위치는 [qa-links.json](qa-links.json)에 있다.

## 링크

- 중복 제거 후 1,602건 확인. OK 1,575건(WebView 패키지 사진 49건 포함), BROKEN 24건, SUSPECT 3건. Raw JSON 36개를 모두 정상 수신했다.
- 브라우저 User-Agent, 동시 요청 최대 5개, HEAD 실패 시 GET, 요청별 제한 15초, 리디렉션 추적을 적용했다. TLS 오류는 Windows curl로 재확인했다. 지도는 호스트별 예시 쿼리로 확인했다. 예약 제휴 예시에는 제휴 ID를 넣지 않았다.
- lh3.googleusercontent.com과 tong.visitkorea.or.kr 각각 30개를 고정 시드로 표본 검사했다. HTTP 도달성을 기준으로 분류했다. 지도 검색 결과, 소프트 404 및 런타임에 사용자 입력으로 만들어지는 URL은 미검증이다.

### BROKEN

- 404 · web/kto.json:1 · [tong.visitkorea.or.kr](https://tong.visitkorea.or.kr/cms2/website/94/4062194.JPG)
- 404 · pro/app/data/i18n-places.js:124, pro/app/js/main.js:4030 · [www.alpensia.com](https://www.alpensia.com/ski/)
- HTTPS 연결 거부 · pro/app/js/main.js:3973 · [www.haslla.kr](https://www.haslla.kr)
- 403, 자동 요청 차단 가능 · pro/app/js/config.js:25 · [www.klook.com](https://www.klook.com/ko/search/result/?query=Gangneung)
- 429 · Wikimedia 미리보기 20건. 로봇 정책 또는 요청 제한 응답으로 이미지 삭제 여부는 미확인이다. pro/app/data/photos-extra.json 24, 31, 38, 45, 52, 59, 66, 73, 80, 94, 101, 108, 115, 122, 129, 136, 143, 150, 157, 164행에서 사용한다. 이미지 로딩은 pro/app/js/new-ui.js:592–595에서 이루어진다.
### SUSPECT

- Google Calendar · pro/app/js/main.js:6704 · 예시 일정 링크가 Google 로그인 화면으로 이동했다. 로그인 후 기능은 미검증이다.
- 카카오 SDK와 관광공사 API · pro/app/js/main.js:5078,4141 · 인증 없는 예시 요청은 각각 401을 반환했다. 앱 권한이 적용된 상태에서의 기능은 미검증이다.

## 정적 검사

JS 25개 파일이 node --check를 통과했다. index.html 로드 순서대로 결합해 ESLint/Espree로 공유 전역, 중복 선언, 정적·동적 DOM ID를 대조했다. 실행 경로에서 확인된 미정의 전역, 중복 함수 선언, 누락 DOM ID는 없었다. gwImg와 kakao는 window 속성 및 SDK로 제공된다. aiText와 ktoKey는 연결된 폼이 없는 이전 코드다.

| 심각도 | 발견 및 위치 | 수정 제안 |
|---|---|---|
| 중간 | 생활정보 요청이 일시 실패하면 null을 캐시하므로 지역화폐·착한가격·무장애 화면을 다시 열어도 재시도하지 않는다. pro/app/js/local-life.js:30–34,66–67,90–91,116–117 | 성공 응답만 LL_DATA에 캐시하고 진행 중 항목은 finally에서 정리한다. 무장애 화면의 실패 후 재요청에는 재시도 간격을 둔다. |
| 중간 | 지역화폐 화면을 닫고 다시 여는 중 이전 요청이 완료되면 LP.pos가 null인 채 거리 계산에 들어갈 수 있다. 위치·필터가 로딩 중 바뀌면 이전 렌더가 최신 상태를 덮을 수 있다. pro/app/js/local-life.js:49–54,58–68,75–82 | 위치·조건을 요청 시작 때 복사하고 화면별 요청 번호로 오래된 응답과 위치 콜백을 무시한다. |
| 중간 | 숙소 검색 상세, 버스, 지역화폐, 착한가격의 기록은 추가되지만 앞으로 가기에서 탭만 복원한다. pro/app/js/main.js:7364,7408–7419, pro/app/js/bus.js:128–132, pro/app/js/local-life.js:75–82,108–111 | history.state에 숙소 ID와 버스 목적지를 저장하고 popstate에서 기록을 다시 추가하지 않는 모드로 각 화면을 복원한다. |
| 낮음 | 쿠폰 사용 모달은 자체 닫기에서 타이머를 비운다. 뒤로 가기로 탭을 벗어나면 모달과 1초 타이머가 남을 수 있다. pro/app/js/main.js:6194–6226,7408–7419, pro/app/js/new-ui.js:719–728 | Android 뒤로 가기에서 쿠폰 모달을 우선 닫고 브라우저 기록 이동에서도 closeRedeem을 실행한다. |

## 시작 성능 개선안

이 스냅샷의 JS는 3,623,372 B다. gzip은 파일별 추정치이며 실행 시간은 계측하지 않았다.

| 우선 | 변경 지점과 제안 | 예상 절감과 위험 |
|---|---|---|
| 1 | pro/app/index.html:101–102의 장소 사전 태그를 로더로 옮긴다. pro/app/data/i18n.js:9,116–123,164–173에서 시작 언어 또는 언어 전환이 비한국어일 때 공용 Promise로 기본 사전 → 네트워크 사전을 순서대로 불러온다. 최신 언어 요청인지 확인한 뒤 setLang과 UI 갱신을 실행한다(pro/app/js/main.js:7430, pro/app/js/new-ui.js:669). | 한국어 시작에서 **1,234,909 B 원본 / 약 364 KB gzip** 및 파싱·병합 절감. 중간 위험. URL과 저장 언어 우선순위, 완전일치 래퍼의 우선순위(pro/app/data/i18n-places.js:4770–4781)를 보존한다. 같은 언어로 재적용하면 임시 번역을 건너뛸 수 있으므로 로드 후 언어를 적용하고 실패 후 재시도를 허용한다. |
| 2 | pro/app/js/main.js:7425와 pro/app/js/new-ui.js:713의 초기 render를 한 번으로 통합할 수 있는지 계측한다. 최종 UI 래퍼 설치 후 렌더·언어 적용·초안 복원·딥링크를 실행한다. | 전체 렌더 최대 **1회** 절감. 중간 위험. main.js:7426–7432 초기화, 지역 선택과 딥링크를 확인한다. |
| 3 | pro/app/index.html:1,118의 음식 게임 CSS/JS를 pro/app/js/main.js:7094에서 lunch/eat 첫 진입 시 로드하고 완료 뒤 기록을 한 번만 남긴다. pro/app/js/whateat.js:304의 상세 화면 교체와 앞으로 가기 복원을 확인한다. 구 UI가 필요 없다면 main.js:7072,7110–7198의 분기·리스너를 제거한다. | 일반 시작에서 **50,148 B 원본 / 약 16 KB gzip**. 구 UI 제거 시 추가 **7,509 B 원본**. 중간 위험. 첫 클릭 지연과 로드 실패를 처리한다. |
| 4 | pro/app/js/layout-edit.js:82–106,247–286의 배치 적용과 편집을 분리한다. 시작 시 저장 배치와 OWNER.layout을 적용하고 더보기 또는 길게 누르기에서 편집기와 포인터 리스너를 불러온다. | 파일 전체는 **20,013 B 원본 / 약 7.5 KB gzip**으로 실제 절감은 이보다 작다. 중간 위험. 일반 사용자도 저장·공개 배치 및 편집을 쓰므로 운영자 조건으로 전체를 지연하면 기능이 빠진다. |
