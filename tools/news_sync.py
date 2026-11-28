"""강원 앱 지역별로 여행에 쓸모 있는 지역 뉴스를 모아 web/news.json 에 저장한다.
사용: python3 tools/news_sync.py [--out web/news.json] [--allow-google]
- 기본(1순위): 강원 지역 언론 RSS(강원도민일보·강원신문). 인증키가 필요 없다.
  기사 제목·요약에 나오는 시군·명소 이름으로 앱 지역을 나누고, 여행 관련 낱말로 거른다.
- 선택: 네이버 뉴스 검색. 비밀값이 있을 때만 켜진다(약관상 결과 화면 광고·유료화 금지에 유의).
    새 API(네이버 클라우드 API HUB): NCP_APIHUB_KEY_ID / NCP_APIHUB_KEY
    옛 API(개발자센터, 2027-06-30 까지):  NAVER_CLIENT_ID / NAVER_CLIENT_SECRET
- Google 뉴스 RSS 는 약관상 개인·비상업 용도라 기본으로 쓰지 않는다. --allow-google 을 줄 때만 쓴다.
- RSS 는 최근 기사 수십 건만 주므로, 기존 news.json 의 기사와 합쳐(7일 지난 것은 버림) 지역별로 쌓는다.
- 제목·링크·짧은 요약(140자 이내)만 저장한다. 기사 본문은 저장하지 않는다(저작권).
- 형식은 docs/region-focus-contract.md 의 web/news.json 절을 따른다.
- 새로 받기가 모두 실패하면 기존 파일을 그대로 두고 0 이 아닌 값으로 끝낸다.
"""
import argparse, json, os, re, subprocess, sys, time, pathlib, html, urllib.parse
import datetime as dt, email.utils
import xml.etree.ElementTree as ET

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # python -I 로 돌려도 같은 폴더 모듈을 찾게
from gw_regions import PLACES, regions_in_text, write_atomic  # noqa: E402

# ───────────── 운영자가 고쳐 쓰는 목록 ─────────────
# 지역 언론 RSS (이름, 주소). 강원일보(kwnews.co.kr) RSS 는 비어 있어서 뺐다.
# kado.net 은 짧은 시간에 요청이 몰리면 한동안 403 으로 막으므로 피드를 너무 늘리지 말 것.
FEEDS = [
    ("강원도민일보", "https://www.kado.net/rss/allArticle.xml"),
    ("강원도민일보", "https://www.kado.net/rss/S1N6.xml"),   # 지역
    ("강원도민일보", "https://www.kado.net/rss/S1N4.xml"),   # 문화
    ("강원도민일보", "https://www.kado.net/rss/S1N3.xml"),   # 사회
    ("강원신문", "https://www.gwnews.org/rss/allArticle.xml"),
]
# 지역 이름(시군·명소) 목록은 tools/gw_regions.py 에 있다(축제·공연·안내소 수집기와 같이 씀).
# 네이버·구글(선택 소스)로 검색할 동네 이름과 함께 묶을 여행 낱말
SEARCH_TOWNS = ["강릉", "속초", "강원 고성", "양양", "동해시", "삼척", "평창", "정선", "영월", "춘천", "원주", "인제", "홍천", "화천"]
QUERY_WORDS = ["관광", "축제", "여행", "맛집", "개장", "통제"]
# 제목·요약에 하나라도 있어야 남기는 낱말 (여행자에게 쓸모 있는 기사)
KEEP_WORDS = [
    "관광", "축제", "여행", "맛집", "개장", "통제", "개방", "휴장", "해수욕장", "해변", "스키", "리조트",
    "케이블카", "출렁다리", "전망대", "박물관", "미술관", "전시", "공연", "체험", "캠핑", "숙박", "호텔", "펜션",
    "카페", "전통시장", "중앙시장", "야시장", "먹거리", "열차", "KTX", "고속도로", "교통", "도로 통제", "도로통제", "통행", "주차",
    "날씨", "폭설", "대설", "한파", "강풍", "풍랑", "태풍", "호우", "단풍", "눈꽃", "해돋이", "일출", "행사",
    "페스티벌", "관광객", "방문객", "명소", "트레킹", "둘레길", "등산", "입산", "온천", "레저",
    "서핑", "낚시", "빙어", "송어", "산천어", "커피", "가볼만한", "투어", "크루즈", "유람선", "개막", "공연장",
]
# 제목에 있으면 버리는 낱말 (사건사고·정치·의견 글 비중 줄이기)
DROP_WORDS = [
    "살인", "살해", "폭행", "성폭", "성추행", "추행", "사기", "마약", "구속", "기소", "징역", "체포", "검거", "입건",
    "송치", "횡령", "뇌물", "재판", "판결", "법원", "검찰", "음주운전", "숨져", "숨진", "사망", "시신", "자살",
    "선거", "공천", "출마", "후보", "국회의원", "도의원", "시의원", "군의원", "민주당", "국민의힘", "정당",
    "여당", "야당", "탄핵", "의회", "갑질", "징계", "비리", "압수수색", "로또", "화재", "교통사고", "집회",
    "[사설]", "[칼럼]", "[기고]", "[시론]", "[데스크", "[부음]", "부고", "[인사]",
]
# 언론사 도메인 → 이름 (네이버 originallink 로 언론사 이름을 붙인다)
PRESS = {
    "kado.net": "강원도민일보", "kwnews.co.kr": "강원일보", "gwnews.org": "강원신문", "g1tv.co.kr": "G1방송",
    "yna.co.kr": "연합뉴스", "news1.kr": "뉴스1", "newsis.com": "뉴시스", "kbs.co.kr": "KBS", "imbc.com": "MBC",
    "sbs.co.kr": "SBS", "ytn.co.kr": "YTN", "jtbc.co.kr": "JTBC", "chosun.com": "조선일보", "joongang.co.kr": "중앙일보",
    "donga.com": "동아일보", "hani.co.kr": "한겨레", "khan.co.kr": "경향신문", "hankookilbo.com": "한국일보",
    "seoul.co.kr": "서울신문", "segye.com": "세계일보", "munhwa.com": "문화일보", "kmib.co.kr": "국민일보",
    "mk.co.kr": "매일경제", "hankyung.com": "한국경제", "sedaily.com": "서울경제", "edaily.co.kr": "이데일리",
    "mt.co.kr": "머니투데이", "asiae.co.kr": "아시아경제", "heraldcorp.com": "헤럴드경제", "fnnews.com": "파이낸셜뉴스",
    "nocutnews.co.kr": "노컷뉴스", "ohmynews.com": "오마이뉴스", "newspim.com": "뉴스핌", "dailian.co.kr": "데일리안",
    "mbn.co.kr": "MBN", "ichannela.com": "채널A", "tvchosun.com": "TV조선",
}
MAX_PER_REGION = 15
RECENT_HOURS = 72      # 이 안의 기사를 우선
MIN_RECENT = 5         # 72시간 안 기사가 이보다 적으면
KEEP_DAYS = 7          # 7일까지 넓힌다(이보다 오래된 기사는 버린다)
DESC_LEN = 140
# ─────────────────────────────────────────────

KST = dt.timezone(dt.timedelta(hours=9))
NAVER_OLD = "https://openapi.naver.com/v1/search/news.json"
NAVER_HUB = "https://naverapihub.apigw.ntruss.com/search/v1/news"
GOOGLE = "https://news.google.com/rss/search?"
SRC_NAVER, SRC_GOOGLE = "네이버 뉴스 검색 API", "Google 뉴스 RSS"


def curl(url, headers=(), tries=4):
    """curl 로 받아 본문 문자열을 돌려준다. 잠깐의 오류는 다시 시도."""
    cmd = ["curl", "-sS", "-L", "-m", "30", "--compressed", "-A", "Mozilla/5.0 (GangwonTravelNote news bot)"]
    for h in headers: cmd += ["-H", h]
    err = ""
    for t in range(tries):
        r = subprocess.run(cmd + ["-w", "\n%{http_code}", url], capture_output=True, text=True, encoding="utf-8", errors="replace")
        body, _, code = (r.stdout or "").rpartition("\n")
        if r.returncode == 0 and code == "200": return body
        err = f"HTTP {code} " + re.sub(r"<[^>]+>|\s+", " ", r.stderr or body).strip()[:120]
        if code in ("401", "403"): break  # 키 문제는 다시 해도 같다
        time.sleep(2 * (t + 1))
    raise RuntimeError(err)


def strip_html(s):
    """태그·HTML 엔티티 제거 (엔티티 안에 태그가 숨어 있는 경우까지 두 번)."""
    s = s or ""
    for _ in range(2):
        s = re.sub(r"<br\s*/?>", " ", s, flags=re.I)
        s = re.sub(r"<[^>]+>", "", s)
        s = html.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def norm_title(t):
    """중복 판단용 제목: [포토] 같은 머리말, 공백·문장부호를 지운다."""
    t = re.sub(r"^\s*(\[[^\]]*\]|\([^)]*\)|【[^】]*】)\s*", "", strip_html(t))
    return re.sub(r"[^0-9a-z가-힣]", "", t.lower())


def press_of(url):
    host = (urllib.parse.urlsplit(url or "").hostname or "").lower()
    for dom, name in PRESS.items():
        if host == dom or host.endswith("." + dom): return name
    return ""


def regions_of(title, desc):
    """제목(+요약 앞부분)에 나오는 시군·명소 이름 → 앱 지역 목록. 제목에서 찾으면 요약은 보지 않는다."""
    return regions_in_text(title) or regions_in_text(title + " " + desc[:200])


def relevant(title, desc):
    """여행자에게 쓸모 있는 기사인가: 제목에 사건·정치 낱말이 없고,
    제목에 여행 낱말이 있거나 요약에 서로 다른 여행 낱말이 2개 이상 있다."""
    if any(w in title for w in DROP_WORDS): return False
    if any(w in title for w in KEEP_WORDS): return True
    return sum(1 for w in KEEP_WORDS if w in desc) >= 2


def short(desc, title=""):
    """요약 1~2문장, 140자 이내. 제목만 반복하는 요약은 버린다."""
    d = re.sub(r"([다요]\.)(?=\S)", r"\1 ", strip_html(desc))  # '했다.다음' → '했다. 다음'
    if title and norm_title(d).startswith(norm_title(title)): return ""
    if len(d) <= DESC_LEN: return d
    cut = d[:DESC_LEN]; end = max(cut.rfind("다. "), cut.rfind("다."))
    return cut[:end + 2] if end >= 40 else cut[:DESC_LEN - 1].rstrip() + "…"


def parse_date(s):
    """RFC 822(네이버·구글), 'YYYY-MM-DD HH:MM:SS'(지역 언론 RSS, 한국 시각), ISO 모두 받는다."""
    s = (s or "").strip()
    if not s: return None
    try:
        d = dt.datetime.fromisoformat(s)
        return (d if d.tzinfo else d.replace(tzinfo=KST)).astimezone(KST)
    except ValueError: pass
    try:
        d = email.utils.parsedate_to_datetime(s)
        return (d if d.tzinfo else d.replace(tzinfo=dt.timezone.utc)).astimezone(KST)
    except Exception:
        return None


def rss_parse(xml_text, press=""):
    """RSS 2.0 → 기사 목록. <source> 가 있으면(구글) 그 이름을 언론사로 쓴다."""
    out = []
    for it in ET.fromstring(xml_text.encode("utf-8")).iter("item"):
        src = it.find("source"); p = (src.text or "").strip() if src is not None else press
        title = strip_html(it.findtext("title"))
        if p and title.endswith(" - " + p): title = title[: -len(p) - 3].rstrip()
        link = (it.findtext("link") or "").strip()
        out.append({"title": title, "link": link, "press": p or press_of(link),
                    "date": parse_date(it.findtext("pubDate")), "desc": short(it.findtext("description"), title)})
    return out


def fetch_feed(press, url):
    return rss_parse(curl(url), press)


def naver_search(q, auth):
    """auth = ('hub', id, key) 또는 ('old', id, secret)."""
    kind, kid, sec = auth
    if kind == "hub":
        base, hd = NAVER_HUB, [f"X-NCP-APIGW-API-KEY-ID: {kid}", f"X-NCP-APIGW-API-KEY: {sec}"]
    else:
        base, hd = NAVER_OLD, [f"X-Naver-Client-Id: {kid}", f"X-Naver-Client-Secret: {sec}"]
    j = json.loads(curl(base + "?" + urllib.parse.urlencode({"query": q, "display": 50, "sort": "date"}), hd))
    out = []
    for it in j.get("items", []):
        link = it.get("originallink") or it.get("link") or ""
        title = strip_html(it.get("title"))
        out.append({"title": title, "link": link, "press": press_of(link),
                    "date": parse_date(it.get("pubDate")), "desc": short(it.get("description"), title)})
    return out


def google_search(q):
    url = GOOGLE + urllib.parse.urlencode({"q": q, "hl": "ko", "gl": "KR", "ceid": "KR:ko"})
    return rss_parse(curl(url))


def naver_auth():
    e = os.environ.get
    if e("NCP_APIHUB_KEY_ID") and e("NCP_APIHUB_KEY"): return ("hub", e("NCP_APIHUB_KEY_ID"), e("NCP_APIHUB_KEY"))
    if e("NAVER_CLIENT_ID") and e("NAVER_CLIENT_SECRET"): return ("old", e("NAVER_CLIENT_ID"), e("NAVER_CLIENT_SECRET"))
    return None


def gather(jobs, log=None, pause=0.3):
    """jobs = [(이름, 함수)]. 성공한 기사 목록과 성공 건수."""
    log = log or sys.stderr
    raw, ok = [], 0
    for name, fn in jobs:
        try:
            got = fn(); raw += got; ok += 1
            print(f"{name}: {len(got)}건", file=log)
        except Exception as e:
            print(f"{name}: 실패 {type(e).__name__}: {e}", file=log)
        time.sleep(pause)
    return raw, ok


def old_items(old):
    """기존 news.json 기사 → 내부 형식(지역 정보 포함)."""
    out = []
    for rid, arr in (old.get("regions") or {}).items():
        for x in arr or []:
            d = parse_date(x.get("pubDate"))
            if d and x.get("title") and x.get("link"):
                out.append({"title": x["title"], "link": x["link"], "press": x.get("press", ""),
                            "date": d, "desc": x.get("desc", ""), "regions": [rid]})
    return out


def pick(cands, now):
    """관련성 거르기 → 제목 중복 제거 → 최신순 → 72시간 우선(적으면 7일) → 최대 15개."""
    seen, good = set(), []
    for x in sorted((x for x in cands if x.get("date") and x.get("link")), key=lambda x: x["date"], reverse=True):
        k = norm_title(x["title"])
        if not k or k in seen or not relevant(x["title"], x["desc"]): continue
        if x["date"] > now + dt.timedelta(hours=1): continue
        seen.add(k); good.append(x)
    recent = [x for x in good if x["date"] >= now - dt.timedelta(hours=RECENT_HOURS)]
    if len(recent) < MIN_RECENT:
        recent = [x for x in good if x["date"] >= now - dt.timedelta(days=KEEP_DAYS)]
    return [{"title": x["title"], "link": x["link"], "press": x["press"],
             "pubDate": x["date"].replace(microsecond=0).isoformat(), "desc": x["desc"]} for x in recent[:MAX_PER_REGION]]


def build(new_raw, old, now):
    """새 기사(지역 분류) + 기존 기사 → 계약 형식 regions."""
    per = {rid: [] for rid in PLACES}
    for x in new_raw:
        for rid in regions_of(x["title"], x["desc"]): per[rid].append(x)
    for x in old_items(old):
        if x["regions"][0] in per: per[x["regions"][0]].append(x)
    return {rid: pick(arr, now) for rid, arr in per.items()}


def main(argv=None, now=None, feed=None, naver=None, google=None, log=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="web/news.json")
    ap.add_argument("--allow-google", action="store_true", help="Google 뉴스 RSS 도 쓴다(개인·비상업 약관 — 상업 앱에서는 끄기)")
    a = ap.parse_args(argv)
    now = now or dt.datetime.now(KST); log = log or sys.stderr
    feed = feed or fetch_feed
    raw, used = [], []
    # 1) 지역 언론 RSS (기본)
    names = []
    for p, url in FEEDS:
        got, ok = gather([(url, lambda p=p, u=url: feed(p, u))], log, 1.5)
        raw += got
        if ok and p not in names: names.append(p)
    if names: used.append("·".join(names) + " RSS")
    # 2) 네이버 (비밀값이 있을 때만)
    auth = naver_auth()
    if auth or naver:
        fn = naver or (lambda q: naver_search(q, auth))
        got, ok = gather([(q, lambda q=q: fn(q)) for t in SEARCH_TOWNS for q in (f"{t} {w}" for w in QUERY_WORDS)], log, 0.1)
        raw += got
        if ok: used.append(SRC_NAVER)
    # 3) 구글 (명시적으로 허락할 때만)
    if a.allow_google:
        fn = google or google_search
        got, ok = gather([(t, lambda t=t: fn(f"{t} ({' OR '.join(QUERY_WORDS)}) when:{KEEP_DAYS}d")) for t in SEARCH_TOWNS], log, 0.5)
        raw += got
        if ok: used.append(SRC_GOOGLE)
    if not used:
        print("뉴스를 하나도 받지 못해 기존 파일을 그대로 둡니다", file=log); return 1
    try: old = json.loads(pathlib.Path(a.out).read_text(encoding="utf-8"))
    except Exception: old = {}
    regions = build(raw, old, now)
    out = {"updated": now.replace(microsecond=0).isoformat(), "source": " + ".join(used), "regions": regions}
    write_atomic(a.out, out)
    print(f"뉴스 저장 ({out['source']}, 새로 받은 {len(raw)}건): " + ", ".join(f"{k}:{len(v)}" for k, v in regions.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
