"""축제(festival_sync)·뉴스(news_sync)·공연전시(culture_sync)·관광안내소(tourinfo_sync) 수집기 시험. 네트워크 없이 돈다.
사용: python -I tools/test_pipeline.py
"""
import sys, pathlib, json, tempfile, unittest, datetime as dt, io, contextlib

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import festival_sync as F  # noqa: E402
import news_sync as N  # noqa: E402
import culture_sync as C  # noqa: E402
import tourinfo_sync as T  # noqa: E402
import gw_regions as G  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
NOW = dt.datetime(2026, 11, 29, 12, 0, tzinfo=KST)
TODAY = NOW.date()
APP_REGIONS = ["gangneung", "sokcho", "yangyang", "donghae", "pyeongchang", "jeongseon",
               "chuncheon", "wonju", "inje", "hongcheon", "hwacheon"]


def fest(cid, start, end, **kw):
    it = {"contentid": cid, "title": f"축제{cid}", "eventstartdate": start, "eventenddate": end,
          "addr1": "강원특별자치도 강릉시 창해로", "mapx": "128.9", "mapy": "37.79", "firstimage": "http://img/x.jpg",
          "cpyrhtDivCd": "Type3", "tel": "033-000-0000", "lDongRegnCd": "51", "lDongSignguCd": "150"}
    it.update(kw); return it


@contextlib.contextmanager
def quiet():
    with contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
        yield


class FestivalRegion(unittest.TestCase):
    def test_ldong_codes(self):
        cases = {"150": "gangneung", "210": "sokcho", "820": "sokcho", "830": "yangyang", "170": "donghae",
                 "230": "donghae", "760": "pyeongchang", "770": "jeongseon", "750": "jeongseon",
                 "110": "chuncheon", "130": "wonju", "810": "inje", "720": "hongcheon", "790": "hwacheon",
                 "190": "etc", "730": "etc", "780": "etc", "800": "etc"}
        for code, rid in cases.items():
            self.assertEqual(F.region_of({"lDongRegnCd": "51", "lDongSignguCd": code}), rid, code)
        # 5자리로 와도 뒤 3자리로 판단
        self.assertEqual(F.region_of({"lDongRegnCd": "51", "lDongSignguCd": "51150"}), "gangneung")

    def test_old_sigungu_codes(self):
        cases = {1: "gangneung", 5: "sokcho", 2: "sokcho", 7: "yangyang", 3: "donghae", 4: "donghae",
                 15: "pyeongchang", 11: "jeongseon", 8: "jeongseon", 13: "chuncheon", 9: "wonju",
                 10: "inje", 16: "hongcheon", 17: "hwacheon", 6: "etc", 12: "etc", 14: "etc", 18: "etc"}
        for code, rid in cases.items():
            self.assertEqual(F.region_of({"areacode": "32", "sigungucode": str(code)}), rid, code)

    def test_addr_last_resort_and_unknown(self):
        self.assertEqual(F.region_of({"addr1": "강원특별자치도 삼척시 근덕면"}), "donghae")
        self.assertEqual(F.region_of({"lDongRegnCd": "51", "lDongSignguCd": "999", "addr1": "강원 영월군 영월읍"}), "jeongseon")
        self.assertEqual(F.region_of({"lDongRegnCd": "51", "lDongSignguCd": "999"}), "etc")
        self.assertEqual(F.region_of({}), "etc")


class FestivalWindow(unittest.TestCase):
    def test_in_window(self):
        d = dt.date
        self.assertTrue(F.in_window(d(2026, 11, 1), d(2026, 12, 5), TODAY))     # 진행 중
        self.assertTrue(F.in_window(d(2026, 11, 29), d(2026, 11, 29), TODAY))   # 오늘 끝남
        self.assertFalse(F.in_window(d(2026, 11, 1), d(2026, 11, 28), TODAY))   # 어제 끝남
        self.assertTrue(F.in_window(TODAY + dt.timedelta(days=180), None, TODAY))
        self.assertFalse(F.in_window(TODAY + dt.timedelta(days=181), None, TODAY))
        self.assertFalse(F.in_window(None, None, TODAY))

    def test_build_filters_sorts_and_dedupes(self):
        rows = [fest("3", "20270101", "20270103"), fest("1", "20261101", "20261130"),
                fest("2", "20261001", "20261010"),  # 끝남
                fest("4", "20271001", "20271003"),  # 180일 넘음
                fest("1", "20261101", "20261130")]  # 중복
        out = F.build(rows, TODAY)
        self.assertEqual([x["id"] for x in out], ["kto-1", "kto-3"])
        self.assertEqual(out[0]["start"], "2026-11-01"); self.assertEqual(out[0]["end"], "2026-11-30")

    def test_image_license_and_coords(self):
        a = F.to_item(fest("1", "20261201", "20261202", cpyrhtDivCd="Type2"))
        self.assertEqual(a["img"], "")
        b = F.to_item(fest("2", "20261201", "", mapx="", mapy=""))
        self.assertEqual(b["img"], "http://img/x.jpg"); self.assertNotIn("lat", b); self.assertEqual(b["end"], "2026-12-01")

    def test_bare_url(self):
        self.assertEqual(F.bare_url('<a href="https://fest.gn.go.kr" target="_blank">강릉</a>'), "https://fest.gn.go.kr")
        self.assertEqual(F.bare_url("홈페이지 http://www.x.kr/a?b=1 바로가기"), "http://www.x.kr/a?b=1")
        self.assertEqual(F.bare_url("www.yyfest.kr"), "https://www.yyfest.kr")
        self.assertEqual(F.bare_url("없음"), "")


class Html(unittest.TestCase):
    def test_strip(self):
        self.assertEqual(N.strip_html("<b>강릉</b> &quot;커피&quot;&amp;축제<br/>개막"), '강릉 "커피"&축제 개막')
        self.assertEqual(N.strip_html("&lt;b&gt;굵게&lt;/b&gt;"), "굵게")
        self.assertEqual(F.strip_html("경포호<br>일원 &amp; 주변"), "경포호 일원 & 주변")

    def test_short_desc(self):
        long = "가" * 300
        self.assertLessEqual(len(N.short(long)), N.DESC_LEN)
        self.assertEqual(N.short("강릉 커피축제 개막 - 강원도민일보", "강릉 커피축제 개막"), "")
        self.assertEqual(N.short("첫 문장이다.둘째 문장이다."), "첫 문장이다. 둘째 문장이다.")


class NewsFilter(unittest.TestCase):
    def test_relevance(self):
        self.assertTrue(N.relevant("강릉 커피축제 내달 개막", ""))
        self.assertTrue(N.relevant("양양군 소식", "해수욕장과 서핑 체험을 확대한다"))   # 요약에 여행 낱말 2개
        self.assertFalse(N.relevant("양양군 소식", "서핑 이야기"))                      # 1개뿐
        self.assertFalse(N.relevant("강릉 축제장 인근 폭행 사건 구속", "축제"))
        self.assertFalse(N.relevant("춘천시의원 선거 출마 선언", "관광 공약"))
        self.assertFalse(N.relevant("[사설] 관광 정책을 묻는다", ""))

    def test_regions_of(self):
        self.assertEqual(N.regions_of("경포해변 해맞이 준비", ""), ["gangneung"])
        self.assertEqual(N.regions_of("동해안 한파", ""), [])
        self.assertEqual(sorted(N.regions_of("속초·양양 해변 개장", "")), ["sokcho", "yangyang"])
        self.assertEqual(N.regions_of("고성능 장비 도입", ""), [])
        self.assertEqual(N.regions_of("겨울 축제 개막", "화천 산천어축제가 열린다"), ["hwacheon"])

    def test_dedupe_and_order(self):
        mk = lambda t, h: {"title": t, "link": "https://x/" + t, "press": "", "desc": "",
                           "date": NOW - dt.timedelta(hours=h)}
        cands = [mk("강릉 커피축제 개막", 5), mk("[포토] 강릉 커피 축제 개막!", 1), mk("강릉 단풍 절정", 2),
                 mk("강릉 해변 개장", 100), mk("강릉 여행 명소", 3), mk("강릉 맛집 거리", 4), mk("강릉 야시장", 6)]
        out = N.pick(cands, NOW)
        titles = [x["title"] for x in out]
        self.assertEqual(titles[0], "[포토] 강릉 커피 축제 개막!")          # 최신순, 중복은 최신 것만
        self.assertNotIn("강릉 커피축제 개막", titles)
        self.assertNotIn("강릉 해변 개장", titles)                           # 72시간 안이 5개 이상이면 오래된 건 뺀다

    def test_widen_to_7_days_and_cap(self):
        mk = lambda i, h: {"title": f"강릉 축제 소식 {i}", "link": f"https://x/{i}", "press": "", "desc": "",
                           "date": NOW - dt.timedelta(hours=h)}
        out = N.pick([mk(1, 1), mk(2, 100), mk(3, 24 * 8)], NOW)
        self.assertEqual(len(out), 2)                                          # 7일 넘은 것 제외
        out = N.pick([mk(i, i) for i in range(30)], NOW)
        self.assertEqual(len(out), N.MAX_PER_REGION)

    def test_press_map(self):
        self.assertEqual(N.press_of("https://www.kado.net/news/a"), "강원도민일보")
        self.assertEqual(N.press_of("http://m.kwnews.co.kr/x"), "강원일보")
        self.assertEqual(N.press_of("https://unknown.example/x"), "")

    def test_parse_dates(self):
        self.assertEqual(N.parse_date("2026-11-28 22:34:59").isoformat(), "2026-11-28T22:34:59+09:00")
        self.assertEqual(N.parse_date("Sat, 28 Nov 2026 13:34:59 GMT").isoformat(), "2026-11-28T22:34:59+09:00")
        self.assertEqual(N.parse_date("Sat, 28 Nov 2026 22:34:59 +0900").isoformat(), "2026-11-28T22:34:59+09:00")


RSS = """<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>강원도민일보</title>
<item><title>강릉 경포 해맞이 축제 준비 한창</title><link>https://www.kado.net/news/articleView.html?idxno=1</link>
<description><![CDATA[<p>강릉시는 경포해변에서 해맞이 <b>축제</b>를 연다.본문은 저장하지 않는다.</p>]]></description>
<pubDate>2026-11-29 09:00:00</pubDate></item>
<item><title>춘천 시의원 선거 출마</title><link>https://www.kado.net/news/articleView.html?idxno=2</link>
<description>관광 공약</description><pubDate>2026-11-29 08:00:00</pubDate></item>
<item><title>원주 소금산 출렁다리 야간 개장</title><link>https://www.kado.net/news/articleView.html?idxno=3</link>
<description>원주 관광</description><pubDate>2026-11-28 08:00:00</pubDate></item>
</channel></rss>"""


class Contract(unittest.TestCase):
    def test_festival_json_keys(self):
        d = tempfile.mkdtemp(); out = pathlib.Path(d) / "festival.json"
        rows = [fest("10", "20261201", "20261203"), fest("11", "20261205", "20261206", mapx="", mapy="")]
        F.list_festivals = lambda key, since, **area: rows
        F.call = lambda key, op, **p: {"items": {"item": [{"homepage": '<a href="https://h.kr">h</a>', "eventplace": "경포"}]}}
        with quiet(): rc = F.main(["--key", "k", "--out", str(out)], now=NOW)
        self.assertEqual(rc, 0)
        j = json.loads(out.read_text(encoding="utf-8"))
        self.assertEqual(set(j), {"updated", "source", "items"})
        self.assertEqual(j["updated"], "2026-11-29T12:00:00+09:00")
        need = {"id", "region", "name", "start", "end", "place", "img", "tel", "src"}
        opt = {"lat", "lng", "homepage"}
        for x in j["items"]:
            self.assertTrue(need <= set(x) <= need | opt, set(x))
            self.assertRegex(x["id"], r"^kto-\d+$"); self.assertRegex(x["start"], r"^\d{4}-\d\d-\d\d$")
            self.assertIn(x["region"], APP_REGIONS + ["etc"])
        self.assertEqual(j["items"][0]["homepage"], "https://h.kr"); self.assertEqual(j["items"][0]["place"], "경포")
        self.assertIn("lat", j["items"][0]); self.assertNotIn("lat", j["items"][1])

    def test_news_json_keys_and_merge(self):
        d = tempfile.mkdtemp(); out = pathlib.Path(d) / "news.json"
        old = {"updated": "x", "source": "x", "regions": {
            "inje": [{"title": "인제 자작나무숲 탐방로 개방", "link": "https://o/1", "press": "강원일보",
                      "pubDate": "2026-11-27T10:00:00+09:00", "desc": ""}],
            "hwacheon": [{"title": "화천 산천어축제 준비", "link": "https://o/2", "press": "",
                          "pubDate": "2026-11-10T10:00:00+09:00", "desc": ""}]}}   # 7일 지남 → 버림
        out.write_text(json.dumps(old, ensure_ascii=False), encoding="utf-8")
        feed = lambda press, url: N.rss_parse(RSS, press) if "kado" in url else []
        with quiet(): rc = N.main(["--out", str(out)], now=NOW, feed=feed)
        self.assertEqual(rc, 0)
        j = json.loads(out.read_text(encoding="utf-8"))
        self.assertEqual(set(j), {"updated", "source", "regions"})
        self.assertEqual(set(j["regions"]), set(APP_REGIONS))
        self.assertIn("RSS", j["source"])
        for arr in j["regions"].values():
            for x in arr:
                self.assertEqual(set(x), {"title", "link", "press", "pubDate", "desc"})
                self.assertLessEqual(len(x["desc"]), N.DESC_LEN); self.assertNotIn("<", x["desc"])
        g = j["regions"]["gangneung"]
        self.assertEqual(len(g), 1); self.assertEqual(g[0]["press"], "강원도민일보")
        self.assertEqual(g[0]["pubDate"], "2026-11-29T09:00:00+09:00")
        self.assertEqual(j["regions"]["chuncheon"], [])                        # 정치 기사는 빠짐
        self.assertEqual(len(j["regions"]["wonju"]), 1)
        self.assertEqual(j["regions"]["inje"][0]["title"], "인제 자작나무숲 탐방로 개방")   # 기존 기사 유지
        self.assertEqual(j["regions"]["hwacheon"], [])

    def test_naver_optional_and_google_off_by_default(self):
        d = tempfile.mkdtemp(); out = pathlib.Path(d) / "news.json"
        called = []
        google = lambda q: called.append(q) or []
        with quiet(): N.main(["--out", str(out)], now=NOW, feed=lambda p, u: [], google=google)
        self.assertEqual(called, [])                                            # 플래그 없으면 구글 안 씀
        with quiet(): N.main(["--out", str(out), "--allow-google"], now=NOW, feed=lambda p, u: [], google=google)
        self.assertTrue(called)


    def test_source_lists_only_working_feeds(self):
        d = tempfile.mkdtemp(); out = pathlib.Path(d) / "news.json"
        def feed(press, url):
            if "kado" in url: raise RuntimeError("403")
            return N.rss_parse(RSS, press)
        with quiet(): N.main(["--out", str(out)], now=NOW, feed=feed)
        self.assertEqual(json.loads(out.read_text(encoding="utf-8"))["source"], "강원신문 RSS")


class KeepOldOnFailure(unittest.TestCase):
    def setUp(self):
        self.d = pathlib.Path(tempfile.mkdtemp())

    def test_festival_api_failure(self):
        out = self.d / "festival.json"; out.write_text('{"old":1}', encoding="utf-8")
        def boom(*a, **k): raise RuntimeError("네트워크 끊김")
        F.list_festivals = boom
        with quiet(): rc = F.main(["--key", "k", "--out", str(out)], now=NOW)
        self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), '{"old":1}')

    def test_festival_ldong_rejected_falls_back_to_areacode(self):
        seen = []
        def lf(key, since, **area):
            seen.append(area)
            if "lDongRegnCd" in area: raise F.ApiError("INVALID_REQUEST_PARAMETER_ERROR")
            return [fest("1", "20261201", "20261202")]
        F.list_festivals = lf
        with quiet(): rows = F.fetch_list("k", TODAY)
        self.assertEqual(seen, [{"lDongRegnCd": 51}, {"areaCode": 32}]); self.assertEqual(len(rows), 1)

    def test_festival_empty_result_keeps_old(self):
        out = self.d / "festival.json"; out.write_text('{"old":2}', encoding="utf-8")
        F.list_festivals = lambda key, since, **area: [fest("2", "20200101", "20200102")]
        with quiet(): rc = F.main(["--key", "k", "--out", str(out)], now=NOW)
        self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), '{"old":2}')

    def test_news_total_failure(self):
        out = self.d / "news.json"; out.write_text('{"old":3}', encoding="utf-8")
        def boom(*a, **k): raise RuntimeError("막힘")
        N.time.sleep = lambda s: None
        with quiet(): rc = N.main(["--out", str(out)], now=NOW, feed=boom)
        self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), '{"old":3}')

    def test_atomic_write_leaves_no_temp(self):
        out = self.d / "x.json"
        N.write_atomic(out, {"a": "가"}); F.write_atomic(out, {"b": 1})
        self.assertEqual(json.loads(out.read_text(encoding="utf-8")), {"b": 1})
        self.assertEqual([p.name for p in self.d.iterdir()], ["x.json"])


# ───────────── 2차: 공연·전시(culture_sync), 관광안내소(tourinfo_sync), 공용 지역표(gw_regions) ─────────────
CULTURE_XML = """<?xml version="1.0" encoding="UTF-8"?>
<response><header><resultCode>00</resultCode><resultMsg>NORMAL SERVICE.</resultMsg></header>
<body><totalCount>4</totalCount><PageNo>1</PageNo><numOfrows>100</numOfrows><items>
<item><serviceName>공연/전시</serviceName><seq>301</seq><title>강릉 송년 음악회</title><startDate>20261220</startDate>
<endDate>20261220</endDate><place>강릉아트센터 사임당홀</place><realmName>음악/콘서트</realmName><area>강원</area>
<sigungu>강릉시</sigungu><thumbnail>https://www.culture.go.kr/upload/a.jpg</thumbnail><gpsX>128.9</gpsX><gpsY>37.7</gpsY></item>
<item><serviceName>공연/전시</serviceName><seq>302</seq><title>춘천 사진전</title><startDate>20261101</startDate>
<endDate>20270131</endDate><place>춘천문화예술회관 전시실</place><realmName>전시</realmName><area>강원</area>
<sigungu></sigungu><thumbnail></thumbnail><gpsX></gpsX><gpsY></gpsY></item>
<item><serviceName>공연/전시</serviceName><seq>303</seq><title>지난 공연</title><startDate>20261001</startDate>
<endDate>20261010</endDate><place>원주 치악예술관</place><realmName>연극</realmName><area>강원</area><sigungu>원주시</sigungu></item>
<item><serviceName>공연/전시</serviceName><seq>304</seq><title>부산 공연</title><startDate>20261210</startDate>
<endDate>20261212</endDate><place>부산문화회관</place><realmName>연극</realmName><area>부산</area><sigungu>남구</sigungu></item>
</items></body></response>"""
CULTURE_DETAIL = """<response><header><resultCode>00</resultCode></header><body><items><item><seq>301</seq>
<price>전석 1만원</price><url>https://www.gnac.or.kr/show/1</url><placeAddr>강원 강릉시 종합운동장길 2</placeAddr>
</item></items></body></response>"""
KEY_ERR_XML = """<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</errMsg>
<returnAuthMsg>등록되지 않은 서비스키</returnAuthMsg><returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>"""
KOPIS_XML = """<dbs><db><mt20id>PF1</mt20id><prfnm>강릉 송년 음악회</prfnm><prfpdfrom>2026.12.20</prfpdfrom>
<prfpdto>2026.12.20</prfpdto><fcltynm>강릉아트센터</fcltynm><poster>http://p/1.gif</poster><area>강원</area></db>
<db><mt20id>PF2</mt20id><prfnm>홍천 뮤지컬</prfnm><prfpdfrom>2027.01.05</prfpdfrom><prfpdto>2027.01.06</prfpdto>
<fcltynm>홍천문화예술회관</fcltynm><poster></poster><area>강원</area></db></dbs>"""

TOURINFO_JSON = json.dumps({"response": {"header": {"resultCode": "00", "resultMsg": "NORMAL_SERVICE", "type": "json"},
    "body": {"items": [
        {"trsmicNm": "강릉역 관광안내소", "trsmicLc": "강릉역 맞이방", "ctprvnNm": "강원특별자치도", "signguNm": "강릉시",
         "rstde": "연중무휴", "summerOperOpenHhmm": "09:00", "summerOperCloseHhmm": "18:00",
         "winterOperOpenHhmm": "09:00", "winterOperCloseHhmm": "18:00", "engGuidanceYn": "Y", "jpGuidanceYn": "Y",
         "chGuidanceYn": "Y", "guidanceFggg": "", "guidancePhoneNumber": "033-640-4537",
         "rdnmadr": "강원특별자치도 강릉시 용지로 176", "lnmadr": "", "latitude": "37.7638", "longitude": "128.8996"},
        {"trsmicNm": "설악산 관광안내소", "trsmicLc": "설악동", "ctprvnNm": "강원특별자치도", "signguNm": "속초시",
         "summerOperOpenHhmm": "0900", "summerOperCloseHhmm": "1800", "winterOperOpenHhmm": "0900",
         "winterOperCloseHhmm": "1700", "engGuidanceYn": "N", "jpGuidanceYn": "N", "chGuidanceYn": "N",
         "guidanceFggg": "러시아어", "guidancePhoneNumber": "033-639-2690", "rdnmadr": "", "lnmadr": "강원도 속초시 설악동 1",
         "latitude": "", "longitude": ""},
        {"trsmicNm": "태백역 관광안내소", "ctprvnNm": "강원특별자치도", "signguNm": "태백시", "rdnmadr": "강원 태백시"},
        {"trsmicNm": "부산역 관광안내소", "ctprvnNm": "부산광역시", "signguNm": "동구", "rdnmadr": "부산 동구"}],
        "totalCount": "4", "numOfRows": "1000", "pageNo": "1"}}}, ensure_ascii=False)


class Regions(unittest.TestCase):
    def test_gw_regions(self):
        self.assertEqual(G.region_of("강릉시"), "gangneung")
        self.assertEqual(G.region_of("고성군"), "sokcho")
        self.assertEqual(G.region_of("", "강원특별자치도 영월군 영월읍"), "jeongseon")
        self.assertEqual(G.region_of(None, "대관령 눈꽃마을"), "pyeongchang")
        self.assertEqual(G.region_of("태백시"), "etc")
        self.assertEqual(G.region_of("", "어딘지 모름"), "etc")
        self.assertEqual(G.regions_in_text("동해안 일출"), [])
        self.assertEqual(N.regions_of("경포 해맞이", ""), ["gangneung"])   # 뉴스도 같은 표를 쓴다


class Culture(unittest.TestCase):
    def test_parse_and_build(self):
        rows, total = C.parse_xml(CULTURE_XML)
        self.assertEqual(total, 4); self.assertEqual(len(rows), 4)
        det = {"301": C.parse_xml(CULTURE_DETAIL)[0][0]}
        out = C.build(rows, TODAY, det)
        self.assertEqual([x["id"] for x in out], ["cul-302", "cul-301"])   # 지난 것·부산 제외, 시작일 순
        a, b = out[1], out[0]
        self.assertEqual((a["region"], a["kind"], a["price"], a["link"]), ("gangneung", "공연", "전석 1만원", "https://www.gnac.or.kr/show/1"))
        self.assertEqual((b["region"], b["kind"], b["img"], b["link"]), ("chuncheon", "전시", "", ""))
        self.assertEqual(a["start"], "2026-12-20")

    def test_window_90_days(self):
        d = dt.date
        self.assertTrue(C.in_window(TODAY + dt.timedelta(days=90), None, TODAY))
        self.assertFalse(C.in_window(TODAY + dt.timedelta(days=91), None, TODAY))
        self.assertFalse(C.in_window(d(2026, 11, 1), d(2026, 11, 28), TODAY))

    def test_kind(self):
        self.assertEqual(C.kind_of("전시"), "전시")
        self.assertEqual(C.kind_of("행사/축제"), "행사")
        self.assertEqual(C.kind_of("", "", "B"), "행사")
        self.assertEqual(C.kind_of("연극"), "공연")

    def test_key_error(self):
        with self.assertRaises(C.ApiError) as cm: C.parse_xml(KEY_ERR_XML)
        self.assertIn("SERVICE_KEY_IS_NOT_REGISTERED_ERROR", str(cm.exception))

    def test_kopis_merge_dedupe(self):
        rows, _ = C.parse_xml(CULTURE_XML)
        kop = C.kopis_parse(KOPIS_XML)
        out = C.build(rows, TODAY, {}, kop)
        titles = [x["title"] for x in out]
        self.assertEqual(titles.count("강릉 송년 음악회"), 1)              # 제목+시작일 중복 → 문화정보 쪽만
        self.assertIn("홍천 뮤지컬", titles)
        h = [x for x in out if x["title"] == "홍천 뮤지컬"][0]
        self.assertEqual((h["region"], h["id"], h["start"]), ("hongcheon", "cul-kopis-PF2", "2027-01-05"))
        with self.assertRaises(C.ApiError):
            C.kopis_parse("<dbs><db><returncode>02</returncode><errmsg>SERVICE KEY IS NOT REGISTERED ERROR</errmsg></db></dbs>")

    def test_contract_and_failure(self):
        d = pathlib.Path(tempfile.mkdtemp()); out = d / "culture.json"
        orig_curl = C.curl
        try:
            C.curl = lambda url, tries=4: CULTURE_DETAIL if "detail2" in url else CULTURE_XML
            with quiet(): rc = C.main(["--key", "k", "--out", str(out)], now=NOW)
            self.assertEqual(rc, 0)
            j = json.loads(out.read_text(encoding="utf-8"))
            self.assertEqual(set(j), {"updated", "source", "items"})
            for x in j["items"]:
                self.assertEqual(set(x), {"id", "region", "kind", "title", "start", "end", "place", "img", "link", "price"})
                self.assertIn(x["kind"], ("공연", "전시", "행사")); self.assertIn(x["region"], APP_REGIONS + ["etc"])
            before = out.read_text(encoding="utf-8")
            C.curl = lambda url, tries=4: KEY_ERR_XML                        # 인증키 오류 → 기존 파일 유지
            with quiet(): rc = C.main(["--key", "k", "--out", str(out)], now=NOW)
            self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), before)
            def boom(url, tries=4): raise RuntimeError("응답 없음")
            C.curl = boom                                                    # 네트워크 실패 → 기존 파일 유지
            with quiet(): rc = C.main(["--key", "k", "--out", str(out)], now=NOW)
            self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), before)
        finally:
            C.curl = orig_curl


class TourInfo(unittest.TestCase):
    def test_parse_build(self):
        rows, total = T.parse(TOURINFO_JSON)
        self.assertEqual(total, 4)
        reg = T.build(rows)
        self.assertEqual(set(reg), set(APP_REGIONS))
        g = reg["gangneung"][0]
        self.assertEqual(g, {"name": "강릉역 관광안내소", "addr": "강원특별자치도 강릉시 용지로 176", "tel": "033-640-4537",
                             "hours": "09:00~18:00 (휴무: 연중무휴)", "lang": "영어·중국어·일본어", "lat": 37.7638, "lng": 128.8996})
        s = reg["sokcho"][0]
        self.assertEqual(s["hours"], "하절기 09:00~18:00 · 동절기 09:00~17:00")
        self.assertEqual(s["lang"], "러시아어"); self.assertNotIn("lat", s); self.assertEqual(s["addr"], "강원도 속초시 설악동 1")
        self.assertEqual(sum(len(v) for v in reg.values()), 2)              # 태백(앱 지역 없음)·부산 제외

    def test_items_as_item_dict_and_nodata(self):
        j = {"response": {"header": {"resultCode": "00"}, "body": {"items": {"item": {"trsmicNm": "x"}}, "totalCount": 1}}}
        self.assertEqual(T.parse(json.dumps(j))[0], [{"trsmicNm": "x"}])
        self.assertEqual(T.parse(json.dumps({"response": {"header": {"resultCode": "03"}}})), ([], 0))
        err = json.dumps({"OpenAPI_ServiceResponse": {"cmmMsgHeader": {"errMsg": "SERVICE_KEY_IS_NULL",
                          "returnAuthMsg": "서비스 접근거부", "returnReasonCode": "20"}}})
        with self.assertRaises(T.ApiError): T.parse(err)

    def test_contract_and_failure(self):
        d = pathlib.Path(tempfile.mkdtemp()); out = d / "tourinfo.json"
        orig = T.curl
        try:
            T.curl = lambda url, tries=4: TOURINFO_JSON
            with quiet(): rc = T.main(["--key", "k", "--out", str(out)], now=NOW)
            self.assertEqual(rc, 0)
            j = json.loads(out.read_text(encoding="utf-8"))
            self.assertEqual(set(j), {"updated", "source", "regions"})
            for arr in j["regions"].values():
                for x in arr:
                    self.assertTrue({"name", "addr", "tel", "hours", "lang"} <= set(x) <= {"name", "addr", "tel", "hours", "lang", "lat", "lng"})
            before = out.read_text(encoding="utf-8")
            T.curl = lambda url, tries=4: json.dumps({"OpenAPI_ServiceResponse": {"cmmMsgHeader": {"errMsg": "SERVICE_KEY_IS_NULL"}}})
            with quiet(): rc = T.main(["--key", "k", "--out", str(out)], now=NOW)
            self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), before)
            T.curl = lambda url, tries=4: json.dumps({"response": {"header": {"resultCode": "00"}, "body": {"items": [], "totalCount": 0}}})
            with quiet(): rc = T.main(["--key", "k", "--out", str(out)], now=NOW)   # 강원 0곳 → 유지
            self.assertNotEqual(rc, 0); self.assertEqual(out.read_text(encoding="utf-8"), before)
        finally:
            T.curl = orig


# ───────────── 3차: 문화공공데이터광장 CNV_060 (KCISA_KEY) ─────────────
class Kcisa(unittest.TestCase):
    def row(self, title, site, period="20261201 ~ 20261205"):
        return {"title": title, "eventSite": site, "eventPeriod": period, "url": "https://www.mcst.go.kr/x", "imageObject": "http://a/b.jpg", "charge": None}

    def test_region_tag_and_venue(self):
        self.assertEqual(C.kcisa_region(self.row("[춘천] 피아노 리사이틀", "춘천문화예술회관")), "chuncheon")
        self.assertEqual(C.kcisa_region(self.row("솔, 경계를 지우다", "강릉아트센터 제3전시실")), "gangneung")
        self.assertIsNone(C.kcisa_region(self.row("[부산] 베토벤", "부산콘서트홀")))
        self.assertIsNone(C.kcisa_region(self.row("기억의 시간", "갤러리 자인제노")))      # '인제' 오탐 방지

    def test_goseong_ambiguity(self):
        self.assertIsNone(C.kcisa_region(self.row("고성 오광대", "고성군 공룡박물관")))
        self.assertEqual(C.kcisa_region(self.row("고성문화재단 전시", "달홀영화관")), "sokcho")

    def test_item_and_window(self):
        it = C.kcisa_item(self.row("백은주 개인전", "KT&G 상상마당 [춘천]"), "chuncheon")
        self.assertEqual((it["kind"], it["start"], it["end"]), ("전시", "2026-12-01", "2026-12-05"))
        self.assertTrue(it["id"].startswith("cul-kcisa-"))
        past = C.kcisa_items([self.row("[원주] 지난 공연", "원주치악예술관", "20261001 ~ 20261002")])
        self.assertEqual(C.build([], dt.date(2026, 11, 29), None, (), past), [])

    def test_main_needs_any_key_and_keeps_old_file(self):
        import tempfile, os as _os
        d = tempfile.mkdtemp(); out = _os.path.join(d, "c.json")
        open(out, "w", encoding="utf-8").write('{"old":1}')
        orig = C.kcisa_list
        C.kcisa_list = lambda *a, **k: (_ for _ in ()).throw(C.ApiError("boom"))
        try:
            env = {k: _os.environ.pop(k) for k in ("KTO_KEY", "KOPIS_KEY") if k in _os.environ}
            self.assertEqual(C.main(["--kcisa-key", "x", "--out", out]), 1)
            self.assertEqual(open(out, encoding="utf-8").read(), '{"old":1}')
            self.assertEqual(C.main(["--out", out]), 2)
        finally:
            C.kcisa_list = orig; _os.environ.update(env)


class TourinfoShape(unittest.TestCase):
    def test_top_level_header_body(self):
        import tourinfo_sync as T
        txt = json.dumps({"header": {"resultCode": "00", "resultMsg": "NORMAL SERVICE."},
                          "body": {"items": {"item": [{"trsmicNm": "강릉역 관광안내소", "ctprvnNm": "강원특별자치도", "signguNm": "강릉시"}]}, "totalCount": 1}})
        it, total = T.parse(txt)
        self.assertEqual((len(it), total), (1, 1))

if __name__ == "__main__":
    N.time.sleep = lambda s: None   # 시험에서는 쉬지 않는다
    unittest.main(verbosity=1)
