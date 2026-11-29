"""전국관광안내소표준데이터(공공데이터포털 표준데이터 Open API)에서 강원 관광안내소를 받아 web/tourinfo.json 에 저장한다.
사용: python3 tools/tourinfo_sync.py [--key 인증키] [--out web/tourinfo.json]
- 인증키: --key 또는 환경변수 KTO_KEY (공공데이터포털 일반 인증키). '전국관광안내소표준데이터' Open API 를 활용신청해 두어야 한다(자동승인).
- 주소: https://api.data.go.kr/openapi/tn_pubr_public_trsmic_api  (pageNo, numOfRows 최대 1000, type=json)
  응답 칸: trsmicNm 안내소명, trsmicLc 위치, ctprvnNm 시도, signguNm 시군구, rstde 휴무일,
          summer/winterOperOpen/CloseHhmm 운영시각, engGuidanceYn·jpGuidanceYn·chGuidanceYn, guidanceFggg 안내 외국어,
          guidancePhoneNumber, rdnmadr·lnmadr 주소, latitude·longitude
- 전국 자료를 다 받아 시도명이 '강원'으로 시작하는 것만 남긴다(시도 이름이 '강원도'/'강원특별자치도' 어느 쪽이어도 되게).
- 형식은 docs/region-focus-contract.md 의 web/tourinfo.json 절을 따른다.
- API 가 실패하거나 강원 자료가 0건이면 기존 파일을 건드리지 않고 0 이 아닌 값으로 끝낸다.
"""
import argparse, json, os, re, subprocess, sys, time, pathlib, urllib.parse, datetime as dt

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))  # python -I 로 돌려도 같은 폴더 모듈을 찾게
from gw_regions import REGION_IDS, region_of, write_atomic  # noqa: E402

API = "https://api.data.go.kr/openapi/tn_pubr_public_trsmic_api"
KST = dt.timezone(dt.timedelta(hours=9))
ROWS = 1000


class ApiError(Exception):
    """API 가 오류 코드를 돌려줌(인증키·활용신청 문제 등)."""


def curl(url, tries=4):
    err = ""
    for t in range(tries):
        r = subprocess.run(["curl", "-sS", "-L", "-m", "60", url], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if r.returncode == 0 and r.stdout.lstrip().startswith("{"): return r.stdout
        err = (r.stderr or r.stdout)[:200]
        time.sleep(3 * (t + 1))
    raise RuntimeError(f"응답 없음 {err}")


def parse(text):
    """표준데이터 JSON → (items, totalCount). 오류 응답이면 ApiError."""
    j = json.loads(text)
    if "OpenAPI_ServiceResponse" in j:
        h = j["OpenAPI_ServiceResponse"].get("cmmMsgHeader", {})
        raise ApiError(f"{h.get('errMsg', '')} {h.get('returnAuthMsg', '')} (코드 {h.get('returnReasonCode', '?')}) "
                       "— 공공데이터포털 활용신청·인증키를 확인하세요")
    r = j.get("response") or (j if "header" in j else {})   # 표준데이터 API 는 response 없이 header/body 를 바로 준다
    if not r:   # 예상과 다른 응답(인증 오류 등): 원문 앞부분을 그대로 남겨 원인을 알 수 있게
        top = j.get("header") or j
        raise ApiError(f"예상과 다른 응답 {str(top.get('resultCode') or top.get('code') or '')} {text.strip()[:200]}")
    code = str((r.get("header") or {}).get("resultCode", ""))
    if code == "03": return [], 0  # NODATA_ERROR
    if code not in ("00", "0", "0000"):
        raise ApiError(f"resultCode {code} {(r.get('header') or {}).get('resultMsg', '')}")
    body = r.get("body") or {}
    it = body.get("items") or []
    if isinstance(it, dict): it = it.get("item") or []
    if isinstance(it, dict): it = [it]
    return it, int(body.get("totalCount") or 0)


def fetch_all(key):
    out, page = [], 1
    while page <= 20:
        got, total = parse(curl(API + "?" + urllib.parse.urlencode(
            {"serviceKey": key, "pageNo": page, "numOfRows": ROWS, "type": "json"}, safe="")))
        out += got
        if not got or len(out) >= total: return out
        page += 1
    return out


def hhmm(s):
    d = re.sub(r"\D", "", str(s or ""))
    if len(d) == 3: d = "0" + d
    return f"{d[:2]}:{d[2:4]}" if len(d) == 4 else (str(s or "").strip())


def hours_of(it):
    """'09:00~18:00' (하절기·동절기가 다르면 둘 다), 휴무일이 있으면 괄호로 붙인다."""
    su = (hhmm(it.get("summerOperOpenHhmm")), hhmm(it.get("summerOperCloseHhmm")))
    wi = (hhmm(it.get("winterOperOpenHhmm")), hhmm(it.get("winterOperCloseHhmm")))
    rng = lambda p: f"{p[0]}~{p[1]}" if p[0] and p[1] else ""
    if rng(su) and rng(wi) and su != wi: h = f"하절기 {rng(su)} · 동절기 {rng(wi)}"
    else: h = rng(su) or rng(wi)
    off = str(it.get("rstde") or "").strip()
    if off and off not in ("-", "없음"): h = (h + f" (휴무: {off})").strip()
    return h


def lang_of(it):
    yn = lambda k: str(it.get(k) or "").strip().upper() in ("Y", "YES", "O", "가능")
    langs = [n for k, n in (("engGuidanceYn", "영어"), ("chGuidanceYn", "중국어"), ("jpGuidanceYn", "일본어")) if yn(k)]
    for w in re.split(r"[,·/+\s]+", str(it.get("guidanceFggg") or "")):
        w = w.strip()
        if w and w not in langs and w not in ("-", "없음", "N"): langs.append(w)
    return "·".join(langs)


def to_item(it):
    addr = (it.get("rdnmadr") or it.get("lnmadr") or "").strip()
    row = {"name": (it.get("trsmicNm") or "").strip(), "addr": addr,
           "tel": (it.get("guidancePhoneNumber") or "").strip(), "hours": hours_of(it), "lang": lang_of(it)}
    try:
        lat, lng = float(it.get("latitude") or 0), float(it.get("longitude") or 0)
        if 33 < lat < 39 and 124 < lng < 132: row["lat"], row["lng"] = round(lat, 6), round(lng, 6)
    except ValueError: pass
    return row


def build(rows):
    """강원만 → 앱 지역별로 → 이름순. 앱 지역이 없는 곳(태백·횡성·철원·양구)은 뺀다."""
    regions = {rid: [] for rid in REGION_IDS}
    seen = set()
    for it in rows:
        if not str(it.get("ctprvnNm") or "").startswith("강원"): continue
        x = to_item(it)
        k = (x["name"], x["addr"])
        if not x["name"] or k in seen: continue
        seen.add(k)
        rid = region_of(it.get("signguNm"), x["addr"], it.get("trsmicLc"), x["name"])
        if rid in regions: regions[rid].append(x)
    for arr in regions.values(): arr.sort(key=lambda x: x["name"])
    return regions


def main(argv=None, now=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", default=os.environ.get("KTO_KEY", ""))
    ap.add_argument("--out", default="web/tourinfo.json")
    a = ap.parse_args(argv)
    if not a.key:
        print("인증키가 없습니다 (--key 또는 환경변수 KTO_KEY)", file=sys.stderr); return 2
    now = now or dt.datetime.now(KST)
    try:
        rows = fetch_all(a.key)
    except Exception as e:
        print(f"관광안내소 받기 실패 — 기존 파일을 그대로 둡니다: {e}", file=sys.stderr); return 1
    regions = build(rows)
    n = sum(len(v) for v in regions.values())
    if not n:
        print(f"강원 관광안내소가 0곳(전국 {len(rows)}건) — 이상하므로 기존 파일을 그대로 둡니다", file=sys.stderr); return 1
    out = {"updated": now.replace(microsecond=0).isoformat(), "source": "전국관광안내소표준데이터", "regions": regions}
    write_atomic(a.out, out)
    print(f"관광안내소 {n}곳 저장 (전국 {len(rows)}건) " + ", ".join(f"{k}:{len(v)}" for k, v in regions.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
