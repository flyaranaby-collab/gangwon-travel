"""앱 장소 → 네이버 플레이스 번호 찾기(2026-12-08).
'자세히 보기'가 지도 대신 네이버 가게 페이지(m.place.naver.com/place/<번호>/home — 메뉴·주소·영업시간·리뷰)를 열도록 번호를 미리 찾아 둔다.
- 장소마다 네이버 모바일 검색을 한 번 열어 검색 결과의 장소 번호·이름·좌표를 읽는다(천천히: 기본 1.5초에 1번).
- 이름이 같고(띄어쓰기·'본점' 무시, 한쪽이 다른 쪽을 포함해도 됨) 앱 좌표와 2km 안일 때만 같은 곳으로 본다. 좌표가 없으면 이름만.
- 못 찾은 곳은 앱이 네이버 검색 결과(가게 정보 카드)를 연다.
- 이어서 하기: 이미 찾은 곳(결과 파일에 있는 곳)과 못 찾은 곳(miss 목록)은 건너뛴다.
사용: python -I tools/naver_place_ids.py <장소목록.json> pro/app/data/naver_place.json [--delay 1.5] [--limit N]
  장소목록.json = [[앱id, 이름, 검색어, 위도, 경도, 출처], ...] (앱 PLACES 에서 뽑은 목록)
"""
import json, math, re, sys, time, pathlib, urllib.parse, urllib.request

args = sys.argv[1:]
src, out = pathlib.Path(args[0]), pathlib.Path(args[1])
delay = float(args[args.index("--delay") + 1]) if "--delay" in args else 1.5
limit = int(args[args.index("--limit") + 1]) if "--limit" in args else 10**9
UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36"

places = json.loads(src.read_text(encoding="utf-8"))
res = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
res.setdefault("ids", {}); res.setdefault("miss", [])
done = set(res["ids"]) | set(res["miss"])

ITEM = re.compile(r'"id":"(\d{5,})","name":"([^"]{1,60})"')
XY = re.compile(r'"x":"(1\d\d\.\d+)","y":"(3\d\.\d+)"')
norm = lambda s: re.sub(r"[\s·()\[\]\-_.,'\"]|본점$|점$", "", s or "")

def km(a, b, c, d):
    r = math.radians
    x = (r(d) - r(b)) * math.cos(r((a + c) / 2)); y = r(c) - r(a)
    return 6371 * math.hypot(x, y)

def similar(a, b):
    a, b = norm(a), norm(b)
    return bool(a and b) and (a == b or (min(len(a), len(b)) >= 2 and (a in b or b in a)))

def lookup(q):
    url = "https://m.search.naver.com/search.naver?query=" + urllib.parse.quote(q)
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ko-KR"})
    html = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "replace")
    cands, seen = [], set()
    for m in ITEM.finditer(html):
        pid = m.group(1)
        name = re.sub(r"\u003C/?mark\u003E|\u003C\u002Fmark\u003E|</?mark>", "", m.group(2))
        if pid in seen:
            continue
        xy = XY.search(html, m.end(), m.end() + 4000)
        if not xy:
            continue
        seen.add(pid)
        cands.append((pid, name, float(xy.group(2)), float(xy.group(1))))
        if len(cands) >= 8:
            break
    return cands

n = 0
for pid, name, q, lat, lng, _src in places:
    if pid in done or n >= limit:
        continue
    n += 1
    try:
        cands = lookup(q)
    except Exception as e:
        print("오류", pid, q, e); time.sleep(delay * 4); continue
    best = None
    for nid, nname, clat, clng in cands:
        if lat and lng:
            d = km(lat, lng, clat, clng)
            if d <= 2.0 and similar(name, nname):   # 이름이 같아야 한다(근처 다른 가게가 잡히지 않게)
                if not best or d < best[1]:
                    best = (nid, d, nname)
        elif similar(name, nname):
            best = (nid, 0, nname); break
    if best:
        res["ids"][pid] = best[0]
        print(f"{n} ✓ {name} → {best[2]} ({best[0]}, {best[1]*1000:.0f}m)")
    else:
        res["miss"].append(pid)
        print(f"{n} ✗ {name} ({q}) 후보 {len(cands)}")
    if n % 20 == 0:
        out.write_text(json.dumps(res, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    time.sleep(delay)

res["updated"] = time.strftime("%Y-%m-%d")
out.write_text(json.dumps(res, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("찾음", len(res["ids"]), "· 못 찾음", len(res["miss"]))
