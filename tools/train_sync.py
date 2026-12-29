"""국토교통부(TAGO) 열차정보로 강원 주요 역 ↔ 서울·청량리(그리고 강원 안 몇 구간)의 며칠치(기본 3일) 열차 시간표·요금을 받아 web/train.json 에 저장한다.
사용: python3 tools/train_sync.py --key DATA_GO_KR_KEY --out web/train.json
- API: https://apis.data.go.kr/1613000/TrainInfo (2026-03 바뀐 주소). 공공데이터포털에서 '국토교통부_(TAGO)_열차정보' 활용신청이 필요하다.
- 호출 수를 줄이려고 첫날 열차가 없는 구간은 나머지 날짜를 건너뛴다(하루 약 200~300회).
- 좌석 잔여 여부는 이 API에 없다. 앱은 시간표·요금을 보여 주고, 예매는 네이버·코레일 화면으로 넘긴다.
- 공공데이터포털이 GitHub(해외) 서버에 늦게 답하거나 끊는 날이 많아서(2026-12), 정해진 시간(--budget) 안에서만 받고
  받은 만큼은 기존 train.json 과 합쳐 저장한다. 연결 실패가 계속되면 일찍 멈춘다. 강릉 구간을 먼저 받는다.
"""
import argparse, json, sys, time, datetime as dt, pathlib, urllib.parse, urllib.request, urllib.error

# 2026-03 에 주소가 바뀌었다. 새 주소가 안 되면 예전 주소(TrainInfoService, 소문자 작업 이름)로 한 번 더 시도한다.
BASES = [("https://apis.data.go.kr/1613000/TrainInfo/", lambda op: op), ("https://apis.data.go.kr/1613000/TrainInfoService/", lambda op: op[0].lower() + op[1:])]
BASE, OPN = BASES[0]
KST = dt.timezone(dt.timedelta(hours=9))
HUBS = ["서울", "청량리"]
GW = ["강릉", "정동진", "묵호", "동해", "진부", "평창", "둔내", "횡성", "만종", "원주", "서원주", "춘천", "남춘천", "영월", "민둥산", "정선", "태백", "삼척"]
INNER = [("강릉", "정동진"), ("강릉", "동해"), ("강릉", "묵호"), ("원주", "강릉"), ("만종", "강릉")]
DAYS = 3          # 받을 날짜 수(오늘부터). 예전 7일은 포털이 느린 날 20분 안에 끝나지 않았다.
TIMEOUT = 12      # 요청 한 번 기다리는 초
TRIES = 2         # 연결 실패 때 다시 시도하는 횟수


class ApiError(Exception):
    pass


def call(key, op, **params):
    q = {"serviceKey": key, "_type": "json", "numOfRows": 300, "pageNo": 1, **params}
    url = BASE + OPN(op) + "?" + urllib.parse.urlencode(q, safe="%")
    last = None
    for i in range(TRIES):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"Accept": "application/json"}), timeout=TIMEOUT) as r:
                raw = r.read().decode("utf-8", "replace")
            if raw.lstrip().startswith("<"):
                # 인증 오류 등은 XML 로 온다
                code = raw.split("<returnReasonCode>")[1].split("<")[0] if "<returnReasonCode>" in raw else "?"
                msg = raw.split("<returnAuthMsg>")[1].split("<")[0] if "<returnAuthMsg>" in raw else raw[:200]
                raise ApiError(f"{code} {msg}")
            j = json.loads(raw)
            h = j.get("response", {}).get("header", {})
            if h.get("resultCode") not in ("00", "0000", None):
                raise ApiError(f"{h.get('resultCode')} {h.get('resultMsg')}")
            items = (j["response"].get("body", {}) or {}).get("items") or {}
            it = items.get("item", []) if isinstance(items, dict) else []
            return it if isinstance(it, list) else [it]
        except ApiError:
            raise
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300].replace("\n", " ")
            raise ApiError(f"HTTP {e.code} {body}")
        except Exception as e:
            last = e; time.sleep(2 * (i + 1))
    raise ApiError(f"연결 실패 {last}")


def hhmm(v):
    s = str(v)
    return s[8:12] if len(s) >= 12 else ""


def load_old(path, today_s):
    """기존 train.json 에서 오늘 이후 날짜만 남겨 돌려준다. 없거나 깨졌으면 빈 dict."""
    try:
        j = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
        old = {}
        for k, per in (j.get("routes") or {}).items():
            keep = {d: v for d, v in per.items() if d >= today_s and v}
            if keep: old[k] = keep
        return old
    except Exception:
        return {}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--key", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--days", type=int, default=DAYS); ap.add_argument("--budget", type=int, default=900, help="받기에 쓸 최대 초(넘으면 받은 만큼 저장)")
    a = ap.parse_args()
    t0 = time.time(); deadline = t0 + a.budget
    key = urllib.parse.unquote(a.key)  # 인코딩된 키가 와도 한 번 풀어서 쓴다
    global BASE, OPN
    cities, errs = None, []
    for base, opn in BASES:
        BASE, OPN = base, opn
        try:
            cities = call(key, "GetCtyCodeList"); print("사용 주소:", base, file=sys.stderr); break
        except ApiError as e:
            errs.append(f"{base} → {e}")
    if cities is None:
        print(f"열차정보 API를 쓸 수 없어요: {' / '.join(errs)}\n공공데이터포털이 응답하지 않거나, '국토교통부_(TAGO)_열차정보' 활용신청이 안 되어 있을 수 있어요. 기존 train.json 은 그대로 둡니다.", file=sys.stderr)
        sys.exit(1)
    want = [c for c in cities if any(k in str(c.get("cityname", "")) for k in ("서울", "강원"))]
    stations = {}
    for c in want:
        try:
            for s in call(key, "GetCtyAcctoTrainSttnList", cityCode=c["citycode"]):
                stations[str(s["nodename"]).strip()] = str(s["nodeid"])
        except ApiError as e:
            print(f"  역 목록({c.get('cityname')}) 받기 실패: {e}", file=sys.stderr)
    miss = [n for n in HUBS + GW if n not in stations]
    if miss: print("역 ID를 못 찾은 역:", miss, file=sys.stderr)
    pairs = []
    for g in GW:
        for h in HUBS:
            if g in stations and h in stations: pairs += [(h, g), (g, h)]
    for x, y in INNER:
        if x in stations and y in stations: pairs += [(x, y), (y, x)]
    pairs.sort(key=lambda p: "강릉" not in p)   # 강릉 구간 먼저 (시간이 모자라도 강릉은 받도록)
    today = dt.datetime.now(KST).date()
    today_s = today.strftime("%Y%m%d")
    days = [(today + dt.timedelta(days=i)).strftime("%Y%m%d") for i in range(a.days)]
    routes = load_old(a.out, today_s)
    calls = ok = empty = fails_in_row = 0
    stopped = ""
    for (x, y) in pairs:
        if stopped: break
        key_r = f"{x}>{y}"; per = dict(routes.get(key_r, {}))
        for di, d in enumerate(days):
            if time.time() > deadline:
                stopped = f"정한 시간({a.budget}초)이 지나서"; break
            if fails_in_row >= 6:
                stopped = "연결 실패가 6번 연달아 나서"; break
            calls += 1
            try:
                rows = call(key, "GetStrtpntAlocFndTrainInfo", depPlaceId=stations[x], arrPlaceId=stations[y], depPlandTime=d)
            except ApiError as e:
                fails_in_row += 1
                print(f"  {key_r} {d}: {e}", file=sys.stderr)
                continue   # 실패한 날짜는 예전 자료를 그대로 둔다
            ok += 1; fails_in_row = 0
            out = []
            for r in rows:
                dep, arr = hhmm(r.get("depplandtime")), hhmm(r.get("arrplandtime"))
                if not dep or not arr: continue
                out.append([dep, arr, str(r.get("traingradename", "")).strip(), str(r.get("trainno", "")).strip(), int(r.get("adultcharge") or 0)])
            out.sort()
            if out: per[d] = out
            else: per.pop(d, None)
            if di == 0 and not out:
                empty += 1; break   # 첫날 열차가 없으면 직행이 없는 구간으로 보고 건너뛴다
            time.sleep(0.15)
        if per: routes[key_r] = per
        else: routes.pop(key_r, None)
    if stopped: print(f"{stopped} 멈추고 받은 만큼 저장합니다.", file=sys.stderr)
    if ok == 0:
        print("새로 받은 자료가 없어 기존 train.json 을 그대로 둡니다.", file=sys.stderr); sys.exit(1)
    if len(routes) < 4:
        print(f"구간이 {len(routes)}개뿐이라 저장하지 않습니다", file=sys.stderr); sys.exit(1)
    all_days = sorted({d for per in routes.values() for d in per} | set(days))
    st = sorted({n for k in routes for n in k.split(">")}, key=lambda n: (n not in HUBS, (HUBS + GW).index(n) if n in HUBS + GW else 99))
    pathlib.Path(a.out).write_text(json.dumps({"rev": int(time.time() * 1000), "src": "국토교통부(TAGO) 열차정보", "days": all_days, "stations": st, "routes": routes},
                                              ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    n = sum(len(v) for r in routes.values() for v in r.values())
    print(f"열차 {n}편 저장: 구간 {len(routes)}개, 호출 {calls}회(성공 {ok}), 직행 없는 구간 {empty}개, {int(time.time() - t0)}초")


if __name__ == "__main__":
    main()
