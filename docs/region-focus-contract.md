# 지역 집중(Region Focus) 개편 — 데이터 계약

앱(pro/app)과 자동 수집기(tools/*.py + .github/workflows/*.yml)가 공유하는 JSON 형식.
수집기는 `web/` 아래에 쓰고, 앱은 `GH.raw + "<파일>?t=" + Date.now()` 로 읽는다 (main 브랜치 raw).
파일이 없거나(404) 깨져 있으면 앱은 앱 안에 내장된 데이터(FESTIVALS 등)로 조용히 대체한다.

## 앱 지역 ID ↔ TourAPI 강원 코드
KorService2 에서 areaCode/sigunguCode 는 '미사용·삭제 예정'이므로 **법정동 코드(lDongRegnCd=51 강원특별자치도, lDongSignguCd)가 기본**이고,
옛 시군구 코드(areaCode=32, sigunguCode)는 법정동 방식이 오류를 낼 때만 쓴다. 둘 다 없으면 addr1 글자("강릉시" 등)로 찾는다.

| 앱 region | 이름 | lDongSignguCd (기본) | sigunguCode (옛, 대체) |
|---|---|---|---|
| gangneung | 강릉 | 150 | 1 |
| sokcho | 속초·고성 | 210, 820 | 5, 2 |
| yangyang | 양양 | 830 | 7 |
| donghae | 동해·삼척 | 170, 230 | 3, 4 |
| pyeongchang | 평창 | 760 | 15 |
| jeongseon | 정선·영월 | 770, 750 | 11, 8 |
| chuncheon | 춘천 | 110 | 13 |
| wonju | 원주 | 130 | 9 |
| inje | 인제 | 810 | 10 |
| hongcheon | 홍천 | 720 | 16 |
| hwacheon | 화천 | 790 | 17 |
(태백 190/14, 횡성 730/18, 철원 780/12, 양구 800/6 및 모르는 코드는 앱 지역이 없으므로 region:"etc" 로 넣는다.)

## web/festival.json  (축제·행사, 매일 갱신)
```json
{
  "updated": "2026-11-29T03:10:00+09:00",
  "source": "한국관광공사 TourAPI 4.0 searchFestival2",
  "items": [
    {
      "id": "kto-1234567",
      "region": "gangneung",
      "name": "강릉 커피축제",
      "start": "2026-10-09",
      "end": "2026-10-12",
      "place": "강릉 경포호 일원",
      "lat": 37.79, "lng": 128.90,
      "img": "https://tong.visitkorea.or.kr/...",
      "tel": "033-...",
      "homepage": "https://...",
      "src": "관광공사"
    }
  ]
}
```
- id = "kto-" + contentid. start/end = YYYY-MM-DD. place = eventplace 또는 addr1.
- lat/lng 는 없으면 생략. img 는 공공누리 1·3유형만, 없으면 "". homepage 는 있으면.
- 범위: 이미 시작했지만 아직 안 끝난 것 ~ 앞으로 180일 안에 시작하는 것.
- items 는 start 오름차순.

## web/news.json  (지역 뉴스, 3시간마다 갱신)
```json
{
  "updated": "2026-11-29T03:10:00+09:00",
  "source": "네이버 뉴스 검색 API",
  "regions": {
    "gangneung": [
      { "title": "…", "link": "https://…", "press": "강원일보",
        "pubDate": "2026-11-28T18:20:00+09:00", "desc": "요약 1~2문장(HTML 태그 제거)" }
    ]
  }
}
```
- source 는 실제로 쓴 소스 이름. 기본은 지역 언론 RSS(예: "강원도민일보·강원신문 RSS"),
  네이버 키가 있으면 " + 네이버 뉴스 검색 API" 가 붙는다. Google 뉴스 RSS 는 비상업 약관이라 기본으로 쓰지 않는다.
- RSS 는 최근 기사만 주므로 수집기가 기존 news.json 과 합쳐 쌓는다(7일 지난 기사는 버림). 기사가 0개인 지역도 빈 배열로 들어간다.
- press 는 모르면 "".
- 지역마다 최신순 최대 15개, 72시간 이내 기사 우선. 제목 중복 제거.
- 여행자에게 쓸모 있는 기사 위주(관광·축제·여행·맛집·교통·날씨·통제 등), 사건사고·정치 비율을 줄인다.
- 제목·링크·짧은 요약만 저장(본문 복제 금지 → 저작권).

---
# 2차: "<지역>은 지금" 정보 허브 (visitgangneung.net 참고)

## web/culture.json  (공연·전시, 매일 갱신)
```json
{
  "updated": "2026-11-29T05:20:00+09:00",
  "source": "한국문화정보원 공연·전시 정보",
  "items": [
    { "id": "cul-<원본ID>", "region": "gangneung", "kind": "공연",
      "title": "…", "start": "2026-12-01", "end": "2026-12-24",
      "place": "강릉아트센터", "img": "https://…", "link": "https://…", "price": "" }
  ]
}
```
- kind: "공연" | "전시" | "행사". region 은 위 지역 표, 모르면 "etc". 끝나지 않았고 90일 안에 시작하는 것만. start 오름차순.

## web/tourinfo.json  (관광안내소, 매주 갱신)
```json
{
  "updated": "…", "source": "전국관광안내소표준데이터",
  "regions": { "gangneung": [ { "name": "강릉역 관광안내소", "addr": "…", "tel": "033-…",
      "hours": "09:00~18:00", "lang": "영어·중국어·일본어", "lat": 37.76, "lng": 128.89 } ] }
}
```

## owner.json 추가 필드 (운영자가 앱 운영 탭에서 작성·공개)
```json
"notices": [ { "id": "n-1764380000000", "region": "gangneung",   // 또는 "all"
  "level": "info",            // info(안내) | event(이벤트) | warn(통제·안전)
  "title": "경포해변 주차장 공사로 12/1~12/5 이용 제한",
  "body": "…", "link": "https://…", "start": "2026-11-29", "end": "2026-12-05" } ],
"monthPicks": { "gangneung": { "12": ["anbandegi", "jeongdongjin"] } }
```
- 앱은 start ≤ 오늘 ≤ end 인 공지만 보여 준다. warn 은 맨 위·빨간 띠.
