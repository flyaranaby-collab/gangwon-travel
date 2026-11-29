"""한국관광공사 TourAPI(KorService2 searchFestival2)에서 강원 축제·행사를 받아 web/festival.json 에 저장한다.
사용: python3 tools/festival_sync.py --key 인증키 [--out web/festival.json]
- 인증키는 --key 또는 환경변수 KTO_KEY 로 받고, 파일에 저장하지 않는다.
- 형식은 docs/region-focus-contract.md 의 web/festival.json 절을 따른다.
- 사진은 공공누리 제1·3유형(출처 표시, 상업 이용 가능)만 쓴다.
- API 가 통째로 실패하면 기존 파일을 건드리지 않고 0 이 아닌 값으로 끝낸다(앱은 기존 파일/내장 자료를 계속 씀).
"""
import argparse, json, os, re, subprocess, sys, pathlib, html, tempfile, urllib.parse
import concurrent.futures as cf, datetime as dt

B = "https://apis.data.go.kr/B551011/KorService2"
KST = dt.timezone(dt.timedelta(hours=9))
OK_LICENSE = {"Type1", "Type3"}
LOOKBACK_DAYS = 60    # 이만큼 전에 시작한 행사부터 받아 온다(이미 진행 중인 행사 포함)
AHEAD_DAYS = 180      # 앞으로 이 기간 안에 시작하는 행사까지
DETAIL_WORKERS = 4    # 상세 정보(홈페이지·장소) 동시 요청 수 — 하루 호출 한도를 생각해 작게

# (옛) TourAPI 강원(areaCode=32) 시군구 코드 → 앱 지역 (계약 문서 표). 법정동 코드가 없을 때만 쓴다.
SIGUNGU = {1: "gangneung", 5: "sokcho", 2: "sokcho", 7: "yangyang", 3: "donghae", 4: "donghae",
           15: "pyeongchang", 11: "jeongseon", 8: "jeongseon", 13: "chuncheon", 9: "wonju",
           10: "inje", 16: "hongcheon", 17: "hwacheon"}
# 법정동 시군구 코드(강원특별자치도 lDongRegnCd=51, lDongSignguCd 3자리) → 앱 지역. 이쪽이 기본.
LDONG = {"150": "gangneung", "210": "sokcho", "820": "sokcho", "830": "yangyang", "170": "donghae",
         "230": "donghae", "760": "pyeongchang", "770": "jeongseon", "750": "jeongseon", "110": "chuncheon",
         "130": "wonju", "810": "inje", "720": "hongcheon", "790": "hwacheon"}
LDONG_ETC = {"190", "730", "780", "800"}  # 태백·횡성·철원·양구: 앱 지역 없음
# 코드가 둘 다 없을 때 주소 글자로 찾는다
ADDR = [("강릉시", "gangneung"), ("속초시", "sokcho"), ("고성군", "sokcho"), ("양양군", "yangyang"),
        ("동해시", "donghae"), ("삼척시", "donghae"), ("평창군", "pyeongchang"), ("정선군", "jeongseon"),
        ("영월군", "jeongseon"), ("춘천시", "chuncheon"), ("원주시", "wonju"), ("인제군", "inje"),
        ("홍천군", "hongcheon"), ("화천군", "hwacheon")]


class ApiError(Exception):
    """관광공사 API 가 오류 코드를 돌려줌(인증키·파라미터 문제 등)."""


def call(key, op, **p):
    p.update(serviceKey=key, MobileOS="ETC", MobileApp="GangwonTrip", _type="json")
    u = B + "/" + op + "?" + urllib.parse.urlencode(p, safe="")
    err = ""
    for _ in range(5):
        r = subprocess.run(["curl", "-sS", "-m", "45", u], capture_output=True, text=True, encoding="utf-8")
        if r.returncode == 0 and r.stdout.startswith("{"):
            j = json.loads(r.stdout)
            if "response" not in j:  # 일부 오류는 {"resultCode":..,"resultMsg":..} 형태로 온다
                raise ApiError(f"{op}: {j.get('resultMsg') or str(j)[:200]}")
            h = j["response"]["header"]
            if h["resultCode"] != "0000": raise ApiError(f"{op}: {h['resultMsg']}")
            return j["response"]["body"]
        err = r.stderr or r.stdout[:200]
    raise RuntimeError(f"{op}: 응답 없음 {err}")


def items(b):
    it = (b or {}).get("items") or {}
    it = it.get("item") if isinstance(it, dict) else None
    return it if isinstance(it, list) else ([it] if it else [])


def list_festivals(key, since, **area):
    out, page = [], 1
    while True:
        b = call(key, "searchFestival2", eventStartDate=since, numOfRows=100, pageNo=page, arrange="A", **area)
        got = items(b); out += got
        if not got or len(out) >= int(b.get("totalCount") or 0): return out
        page += 1


def fetch_list(key, today):
    """법정동 코드(lDongRegnCd=51, 강원특별자치도)로 받는다. KorService2 에서 areaCode/sigunguCode 는
    '미사용·삭제 예정'이라, 법정동 방식이 오류를 낼 때만 areaCode=32 로 다시 받는다."""
    since = (today - dt.timedelta(days=LOOKBACK_DAYS)).strftime("%Y%m%d")
    try:
        return list_festivals(key, since, lDongRegnCd=51)
    except ApiError as e:
        print(f"법정동 코드 방식 거부({e}) → areaCode=32 로 다시 받습니다", file=sys.stderr)
    return list_festivals(key, since, areaCode=32)


def region_of(it):
    """행사 한 건 → 앱 지역 ID. 법정동 코드 → (옛) 시군구 코드 → 주소 글자 순서로 찾는다.
    강원이지만 앱 지역이 없는 곳(태백·횡성·철원·양구)이나 모르는 코드는 'etc'."""
    ld = re.sub(r"\D", "", str(it.get("lDongSignguCd") or ""))
    if str(it.get("lDongRegnCd") or "") == "51" and ld:
        rid = LDONG.get(ld[-3:])
        if rid: return rid
        if ld[-3:] in LDONG_ETC: return "etc"
    sg = str(it.get("sigungucode") or "").strip()
    if str(it.get("areacode") or "") == "32" and sg.isdigit() and int(sg) in SIGUNGU:
        return SIGUNGU[int(sg)]
    addr = (it.get("addr1") or "") + " " + (it.get("addr2") or "")
    for word, rid in ADDR:
        if word in addr: return rid
    return "etc"


def ymd(s):
    s = re.sub(r"\D", "", str(s or ""))
    try: return dt.datetime.strptime(s[:8], "%Y%m%d").date()
    except ValueError: return None


def in_window(start, end, today, ahead=AHEAD_DAYS):
    """아직 안 끝났고, 앞으로 ahead 일 안에 시작하는(또는 이미 시작한) 행사만."""
    if not start: return False
    end = end or start
    return end >= today and start <= today + dt.timedelta(days=ahead)


def strip_html(s):
    s = re.sub(r"<br\s*/?>", " ", s or "", flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    return re.sub(r"\s+", " ", html.unescape(s)).strip()


def bare_url(s):
    """홈페이지 칸(<a href="...">..</a> 같은 HTML)에서 주소 하나만 꺼낸다."""
    s = s or ""
    m = re.search(r'href\s*=\s*["\']?(https?://[^"\'\s>]+)', s, re.I) or re.search(r"https?://[^\s\"'<>]+", html.unescape(s))
    if m: return html.unescape(m.group(1) if m.lastindex else m.group(0)).rstrip(").,")
    t = strip_html(s)
    if re.match(r"^(www\.)?[\w-]+(\.[\w-]+)+(/\S*)?$", t): return "https://" + t
    return ""


def detail(key, cid):
    """홈페이지(detailCommon2)와 행사 장소·행사 홈페이지(detailIntro2). 실패해도 빈 값."""
    out = {}
    try:
        d = (items(call(key, "detailCommon2", contentId=cid)) or [{}])[0]
        out["homepage"] = bare_url(d.get("homepage"))
    except Exception: pass
    try:
        d = (items(call(key, "detailIntro2", contentId=cid, contentTypeId=15)) or [{}])[0]
        out["place"] = strip_html(d.get("eventplace"))
        if not out.get("homepage"): out["homepage"] = bare_url(d.get("eventhomepage"))
    except Exception: pass
    return out


def to_item(it, d=None):
    """API 한 건 + 상세 → 계약 형식 한 건."""
    d = d or {}
    start, end = ymd(it.get("eventstartdate")), ymd(it.get("eventenddate"))
    end = end or start
    row = {"id": "kto-" + str(it["contentid"]), "region": region_of(it), "name": strip_html(it.get("title")),
           "start": start.isoformat(), "end": end.isoformat(),
           "place": d.get("place") or strip_html(it.get("addr1"))}
    try:
        lat, lng = float(it.get("mapy") or 0), float(it.get("mapx") or 0)
        if lat and lng: row["lat"], row["lng"] = round(lat, 6), round(lng, 6)
    except ValueError: pass
    row["img"] = it.get("firstimage", "") if it.get("cpyrhtDivCd") in OK_LICENSE else ""
    row["tel"] = strip_html(it.get("tel"))
    if d.get("homepage"): row["homepage"] = d["homepage"]
    row["src"] = "관광공사"
    return row


def build(rows, today, details=None):
    """기간 거르기 → 중복 제거 → 계약 형식 → 시작일 오름차순."""
    details = details or {}
    seen, out = set(), []
    for it in rows:
        cid = str(it.get("contentid") or "")
        if not cid or cid in seen: continue
        if not in_window(ymd(it.get("eventstartdate")), ymd(it.get("eventenddate")), today): continue
        seen.add(cid); out.append(to_item(it, details.get(cid)))
    out.sort(key=lambda x: (x["start"], x["end"], x["name"]))
    return out


def write_atomic(path, obj):
    """임시 파일에 다 쓴 뒤 바꿔 끼워, 중간에 끊겨도 깨진 파일이 남지 않게 한다."""
    p = pathlib.Path(path); p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(p.parent), prefix="." + p.name, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, p)
    except BaseException:
        try: os.unlink(tmp)
        except OSError: pass
        raise


def main(argv=None, now=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", default=os.environ.get("KTO_KEY", ""))
    ap.add_argument("--out", default="web/festival.json")
    a = ap.parse_args(argv)
    if not a.key:
        print("인증키가 없습니다 (--key 또는 환경변수 KTO_KEY)", file=sys.stderr); return 2
    now = now or dt.datetime.now(KST); today = now.date()
    try:
        rows = fetch_list(a.key, today)
    except Exception as e:
        print(f"축제 목록 받기 실패 — 기존 파일을 그대로 둡니다: {e}", file=sys.stderr); return 1
    keep = build(rows, today)
    if not keep:
        print(f"기간 안의 축제가 0건(받은 목록 {len(rows)}건) — 이상하므로 기존 파일을 그대로 둡니다", file=sys.stderr); return 1
    with cf.ThreadPoolExecutor(DETAIL_WORKERS) as ex:
        ids = [x["id"][4:] for x in keep]
        details = dict(zip(ids, ex.map(lambda c: detail(a.key, c), ids)))
    out = {"updated": now.replace(microsecond=0).isoformat(), "source": "한국관광공사 TourAPI 4.0 searchFestival2",
           "items": build(rows, today, details)}
    write_atomic(a.out, out)
    by = {}
    for x in out["items"]: by[x["region"]] = by.get(x["region"], 0) + 1
    print(f"축제 {len(out['items'])}건 저장 (받은 목록 {len(rows)}건) " + ", ".join(f"{k}:{v}" for k, v in sorted(by.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
