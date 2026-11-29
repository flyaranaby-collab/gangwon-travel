"""한국문화정보원 '한눈에보는문화정보 조회서비스'(공연·전시·행사)에서 강원 정보를 받아 web/culture.json 에 저장한다.
사용: python3 tools/culture_sync.py [--key 인증키] [--out web/culture.json]
- 인증키: --key 또는 환경변수 KTO_KEY (공공데이터포털 일반 인증키 하나로 활용신청한 모든 API 를 쓴다).
  공공데이터포털에서 '한국문화정보원_한눈에보는문화정보조회서비스' 를 활용신청해 두어야 한다.
- 주소: https://apis.data.go.kr/B553457/cultureinfo/area2 (지역별), detail2 (상세: 링크·요금)
  요청: sido=강원, from/to=YYYYMMDD, PageNo, numOfrows(최대 100), serviceTp=A(공연/전시)·B(행사/축제). 응답은 XML.
- 문화공공데이터광장(api.kcisa.kr) '문화예술공연(통합)' CNV_060 — 환경변수 KCISA_KEY. 전국 자료라 제목 [지역] 표시·공연장 이름으로 강원만 고른다.
  호출 한도가 '10초에 1번'이라 페이지 사이를 11초씩 쉰다. 최근 등록순으로 앞 KCISA_PAGES 페이지(1,000건씩)만 받는다.
- 두 키 중 하나만 있어도 된다. 둘 다 실패하면 기존 파일을 그대로 둔다.
- 선택: KOPIS(공연예술통합전산망) 키가 환경변수 KOPIS_KEY 에 있으면 강원 공연을 더 받아 합친다(제목+시작일로 중복 제거).
- 형식은 docs/region-focus-contract.md 의 web/culture.json 절을 따른다.
- 문화정보 API 가 실패하면 기존 파일을 건드리지 않고 0 이 아닌 값으로 끝낸다.
"""
import argparse, os, re, subprocess, sys, time, pathlib, html, urllib.parse
import concurrent.futures as cf, datetime as dt
import xml.etree.ElementTree as ET

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # python -I 로 돌려도 같은 폴더 모듈을 찾게
from gw_regions import region_of, region_of_sigungu, regions_in_text, write_atomic  # noqa: E402
import hashlib, json  # noqa: E402

B = "https://apis.data.go.kr/B553457/cultureinfo"
KOPIS = "http://www.kopis.or.kr/openApi/restful/pblprfr"
KOPIS_VIEW = "https://www.kopis.or.kr/por/db/pblprfr/pblprfrView.do?menuId=MNU_00020&mt20Id="
KCISA = "https://api.kcisa.kr/openapi/CNV_060/request"
KCISA_PAGES = 4       # 1,000건씩. 최근 등록순이라 앞쪽만 봐도 진행·예정 공연이 거의 다 들어온다
KCISA_WAIT = 11       # 초. 한도 '10초에 1번'
GW_GOSEONG = ("속초", "설악", "강원", "달홀", "간성", "거진", "명태", "토성면", "현내", "화진포", "송지호")
KST = dt.timezone(dt.timedelta(hours=9))
AHEAD_DAYS = 90       # 앞으로 이 기간 안에 시작하는 것까지
DETAIL_WORKERS = 4    # 상세(링크·요금) 동시 요청 수
SERVICE_TYPES = ["A", "B"]   # A: 공연/전시, B: 행사/축제
KOPIS_SIDO = ["51", "42"]    # 강원특별자치도(51). 결과가 없으면 옛 코드(42)도 시도 — 실제 값은 키를 받아 확인 필요


class ApiError(Exception):
    """API 가 오류 코드를 돌려줌(인증키·활용신청·파라미터 문제 등)."""


def curl(url, tries=4):
    err = ""
    for t in range(tries):
        r = subprocess.run(["curl", "-sS", "-L", "-m", "45", url], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode == 0 and r.stdout.lstrip().startswith("<"): return r.stdout
        err = (r.stderr or r.stdout)[:200]
        time.sleep(2 * (t + 1))
    raise RuntimeError(f"응답 없음 {err}")


def parse_xml(text):
    """data.go.kr XML → (items, totalCount). 오류 응답이면 ApiError."""
    root = ET.fromstring(text.encode("utf-8"))
    err = root.findtext(".//returnAuthMsg") or root.findtext(".//errMsg")
    if root.tag == "OpenAPI_ServiceResponse" or (err and root.find(".//item") is None):
        raise ApiError(f"{root.findtext('.//errMsg') or ''} {root.findtext('.//returnAuthMsg') or ''} "
                       f"(코드 {root.findtext('.//returnReasonCode') or '?'}) — 공공데이터포털 활용신청·인증키를 확인하세요".strip())
    code = root.findtext(".//resultCode") or root.findtext(".//reseultCode")  # 명세서에 reseultCode 오타가 있다
    if code == "03": return [], 0  # NODATA_ERROR: 조건에 맞는 자료 없음
    if code and code not in ("00", "0000", "0") and root.find(".//item") is None:
        raise ApiError(f"resultCode {code} {root.findtext('.//resultMsg') or ''}")
    items = [{c.tag: (c.text or "").strip() for c in it} for it in root.iter("item")]
    return items, int(re.sub(r"\D", "", root.findtext(".//totalCount") or "0") or 0)


def call(key, op, **p):
    p["serviceKey"] = key
    return parse_xml(curl(B + "/" + op + "?" + urllib.parse.urlencode(p, safe="")))


def list_area(key, today):
    out, seen = [], set()
    for tp in SERVICE_TYPES:
        page = 1
        while page <= 30:
            got, total = call(key, "area2", sido="강원", **{"from": today.strftime("%Y%m%d")},
                              to=(today + dt.timedelta(days=AHEAD_DAYS)).strftime("%Y%m%d"),
                              PageNo=page, numOfrows=100, serviceTp=tp)
            for it in got:
                if it.get("seq") and it["seq"] not in seen: seen.add(it["seq"]); it["_tp"] = tp; out.append(it)
            if not got or page * 100 >= total: break
            page += 1
    return out


def detail(key, seq):
    try:
        got, _ = call(key, "detail2", seq=seq)
        return got[0] if got else {}
    except Exception:
        return {}


def ymd(s):
    s = re.sub(r"\D", "", s or "")
    try: return dt.datetime.strptime(s[:8], "%Y%m%d").date()
    except ValueError: return None


def strip_html(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def kind_of(realm, service="", tp=""):
    t = (realm or "") + " " + (service or "")
    if "전시" in (realm or ""): return "전시"
    if tp in ("B", "C") or any(w in t for w in ("행사", "축제", "교육", "체험")): return "행사"
    return "공연"


def in_window(start, end, today, ahead=AHEAD_DAYS):
    if not start: return False
    return (end or start) >= today and start <= today + dt.timedelta(days=ahead)


def is_gangwon(area):
    return not area or area.startswith("강원")


def to_item(it, d=None):
    d = d or {}
    start, end = ymd(it.get("startDate")), ymd(it.get("endDate"))
    end = end or start
    place = strip_html(it.get("place") or d.get("place"))
    link = (d.get("url") or d.get("placeUrl") or "").strip()
    if link and not re.match(r"^https?://", link): link = "https://" + link.lstrip("/")
    return {"id": "cul-" + it["seq"],
            "region": region_of(it.get("sigungu"), d.get("sigungu"), place, d.get("placeAddr"), it.get("title")),
            "kind": kind_of(it.get("realmName"), it.get("serviceName"), it.get("_tp", "")),
            "title": strip_html(it.get("title")), "start": start.isoformat(), "end": end.isoformat(),
            "place": place, "img": (it.get("thumbnail") or d.get("imgUrl") or "").strip(), "link": link,
            "price": strip_html(d.get("price"))[:80]}


# ───── KOPIS (선택) ─────
def kopis_parse(text):
    root = ET.fromstring(text.encode("utf-8"))
    code = root.findtext(".//returncode")
    if code and code != "00": raise ApiError(f"KOPIS {code} {root.findtext('.//errmsg') or ''}")
    return [{c.tag: (c.text or "").strip() for c in db} for db in root.iter("db") if db.find("mt20id") is not None]


def kopis_list(key, today):
    """KOPIS 는 조회 기간이 31일 이하라 나눠서 받는다."""
    for sido in KOPIS_SIDO:
        out, seen, s = [], set(), today
        while s <= today + dt.timedelta(days=AHEAD_DAYS):
            e = min(s + dt.timedelta(days=30), today + dt.timedelta(days=AHEAD_DAYS))
            for page in range(1, 11):
                q = {"service": key, "stdate": s.strftime("%Y%m%d"), "eddate": e.strftime("%Y%m%d"),
                     "cpage": page, "rows": 100, "signgucode": sido}
                got = kopis_parse(curl(KOPIS + "?" + urllib.parse.urlencode(q)))
                for x in got:
                    if x["mt20id"] not in seen: seen.add(x["mt20id"]); out.append(x)
                if len(got) < 100: break
            s = e + dt.timedelta(days=1)
        out = [x for x in out if "강원" in (x.get("area") or "강원")]
        if out: return out
    return []


def kopis_item(x):
    start, end = ymd(x.get("prfpdfrom")), ymd(x.get("prfpdto"))
    end = end or start
    return {"id": "cul-kopis-" + x["mt20id"], "region": region_of(x.get("fcltynm"), x.get("prfnm")), "kind": "공연",
            "title": strip_html(x.get("prfnm")), "start": start.isoformat(), "end": end.isoformat(),
            "place": strip_html(x.get("fcltynm")), "img": (x.get("poster") or "").strip(),
            "link": KOPIS_VIEW + x["mt20id"], "price": ""}


# ───── 문화공공데이터광장 CNV_060 (KCISA_KEY) ─────
def kcisa_list(key, pages=KCISA_PAGES, wait=KCISA_WAIT):
    out = []
    for page in range(1, pages + 1):
        if page > 1: time.sleep(wait)
        q = {"serviceKey": key, "numOfRows": 1000, "pageNo": page}
        for t in range(3):
            r = subprocess.run(["curl", "-sS", "-m", "120", "-H", "Accept: application/json", KCISA + "?" + urllib.parse.urlencode(q)],
                               capture_output=True, text=True, encoding="utf-8", errors="replace")
            try: j = json.loads(r.stdout)
            except ValueError: j = {}
            if j.get("http_status_code") == 429 or not j: time.sleep(wait + 2 * t); continue
            break
        if "response" not in j: raise ApiError(f"KCISA {j.get('http_status_code', '')} {j.get('message', r.stderr[:120])}")
        h = j["response"].get("header", {})
        if h.get("resultCode") not in ("0000", "00", None): raise ApiError(f"KCISA {h.get('resultCode')} {h.get('resultMsg')}")
        items = ((j["response"].get("body") or {}).get("items") or {}).get("item") or []
        if isinstance(items, dict): items = [items]
        out += items
        if len(items) < 1000: break
    return out


def kcisa_region(x):
    """강원 공연이면 앱 지역(또는 'etc'), 아니면 None. 제목 맨 앞 [지역] 표시를 먼저 믿는다."""
    title, site = x.get("title") or "", x.get("eventSite") or ""
    m = re.match(r"\s*\[([^\]]{1,12})\]", title)
    if m:
        tag = m.group(1).replace("강원", "").strip()
        rid = region_of_sigungu(tag) or (regions_in_text(tag) or [None])[0]
        if rid: return rid
        if "강원" not in m.group(1) and not regions_in_text(site): return None   # [부산]·[대학로] 등
    hits = regions_in_text(site) or regions_in_text(title)
    text = title + " " + site
    # 고성: 강원 고성(속초권)인지 경남 고성인지 헷갈린다 → 강원 고성 표시가 있을 때만
    if hits == ["sokcho"] and "고성" in text and not any(w in text for w in GW_GOSEONG): return None
    if hits: return hits[0]
    if "강원" in text: return "etc"
    return None


def kcisa_item(x, rid):
    per = re.findall(r"\d{8}", x.get("eventPeriod") or x.get("period") or "")
    start = ymd(per[0]) if per else None
    end = ymd(per[1]) if len(per) > 1 else start
    if not start: return None
    title = strip_html(x.get("title")); site = strip_html(x.get("eventSite"))
    t = title + " " + site
    kind = "전시" if any(w in t for w in ("전시", "갤러리", "미술관", "展", "개인전", "기획전", "초대전", "사진전", "단체전", "작가")) else "행사" if any(w in t for w in ("축제", "페스티벌", "체험", "강연", "교육")) else "공연"
    link = (x.get("url") or "").strip()
    if link and not re.match(r"^https?://", link): link = ""
    hid = hashlib.md5((title + "|" + start.isoformat() + "|" + site).encode("utf-8")).hexdigest()[:12]
    return {"id": "cul-kcisa-" + hid, "region": rid, "kind": kind, "title": title, "start": start.isoformat(), "end": (end or start).isoformat(),
            "place": site, "img": (x.get("imageObject") or "").strip(), "link": link, "price": strip_html(x.get("charge"))[:80]}


def kcisa_items(rows):
    out = []
    for x in rows:
        rid = kcisa_region(x)
        if rid is None: continue
        it = kcisa_item(x, rid)
        if it: out.append(it)
    return out


def norm(t):
    return re.sub(r"[^0-9a-z가-힣]", "", (t or "").lower())


def build(rows, today, details=None, kopis=(), kcisa=()):
    """기간·강원 거르기 → 계약 형식 → 제목+시작일 중복 제거(문화정보 우선) → 시작일 오름차순."""
    details = details or {}
    out, seen = [], set()
    cand = [to_item(it, details.get(it["seq"])) for it in rows
            if it.get("seq") and is_gangwon(it.get("area", "")) and in_window(ymd(it.get("startDate")), ymd(it.get("endDate")), today)]
    cand += [x for x in kcisa if in_window(ymd(x["start"]), ymd(x["end"]), today)]
    cand += [kopis_item(x) for x in kopis if in_window(ymd(x.get("prfpdfrom")), ymd(x.get("prfpdto")), today)]
    for x in cand:
        k = (norm(x["title"]), x["start"])
        if k in seen or x["id"] in seen: continue
        seen.add(k); seen.add(x["id"]); out.append(x)
    out.sort(key=lambda x: (x["start"], x["end"], x["title"]))
    return out


def main(argv=None, now=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", default=os.environ.get("KTO_KEY", ""))
    ap.add_argument("--kcisa-key", default=os.environ.get("KCISA_KEY", ""))
    ap.add_argument("--out", default="web/culture.json")
    a = ap.parse_args(argv)
    if not a.key and not a.kcisa_key:
        print("인증키가 없습니다 (KTO_KEY 또는 KCISA_KEY)", file=sys.stderr); return 2
    now = now or dt.datetime.now(KST); today = now.date()
    rows, details, kc, srcs = [], {}, [], []
    if a.key:
        try:
            rows = list_area(a.key, today)
            keep = build(rows, today)
            with cf.ThreadPoolExecutor(DETAIL_WORKERS) as ex:
                seqs = [x["id"][4:] for x in keep]
                details = dict(zip(seqs, ex.map(lambda s: detail(a.key, s), seqs)))
            srcs.append("한국문화정보원 공연·전시 정보")
        except Exception as e:
            rows = []; print(f"공공데이터포털 문화정보 실패(건너뜀): {e}", file=sys.stderr)
    if a.kcisa_key:
        try:
            raw = kcisa_list(a.kcisa_key); kc = kcisa_items(raw)
            srcs.append("문화공공데이터광장 문화예술공연"); print(f"KCISA 받은 {len(raw)}건 중 강원 {len(kc)}건", file=sys.stderr)
        except Exception as e:
            print(f"문화공공데이터광장 실패(건너뜀): {e}", file=sys.stderr)
    kopis = []
    if os.environ.get("KOPIS_KEY"):
        try:
            kopis = kopis_list(os.environ["KOPIS_KEY"], today); srcs.append("KOPIS")
            print(f"KOPIS {len(kopis)}건", file=sys.stderr)
        except Exception as e:
            print(f"KOPIS 실패(건너뜀): {e}", file=sys.stderr)
    items = build(rows, today, details, kopis, kc)
    if not srcs or not items:
        print(f"받은 공연·전시가 없습니다(소스 {len(srcs)}개) — 기존 파일을 그대로 둡니다", file=sys.stderr); return 1
    out = {"updated": now.replace(microsecond=0).isoformat(), "source": " + ".join(srcs), "items": items}
    write_atomic(a.out, out)
    by = {}
    for x in out["items"]: by[x["region"]] = by.get(x["region"], 0) + 1
    print(f"공연·전시 {len(out['items'])}건 저장 · " + ", ".join(f"{k}:{v}" for k, v in sorted(by.items())))
    return 0


if __name__ == "__main__":
    sys.exit(main())
