"""강릉 장소의 구글 사진 주소를 만료되기 전에 새로 받는다(강릉 전용 앱, 2026-12-15).

왜: 구글 사진 주소는 받은 지 약 30일 뒤 열리지 않는다(403). 사진 파일은 저장하지 않고 주소와 찍은 사람만 새로 받는다.
비용: 사진 요청은 한 달 1,000건까지 무료다. 이 도구는 한 달에 --month-cap 건에서 스스로 멈춘다.
  web/gphotos.json 의 month 에 달마다 요청 수를 적는다(구글 기준인 미국 태평양 시간). 실패한 요청도 센다.
  장소 번호(gid)를 아는 곳은 'id,photos' 만 조회하고, 모르는 곳만 이름으로 한 번 찾아 번호를 적어 둔다.
고르는 법: 지금 앱에 나오는 사진과 같은 사람이 찍은 사진을 먼저 찾는다. 없으면 예전에 골랐던 순서(k), 그것도 없으면 첫 사진.

사용: python3 tools/photo_refresh.py --key KEY [--max 400] [--month-cap 900] [--days 27]
      python3 tools/photo_refresh.py --self-test
대상 목록 tools/photo_targets_gn.json 은 앱 화면에서 실제로 구글 사진을 쓰는 곳만 뽑은 것이다(items: 인기순, known: 그때 이미 있던 구글 지도 장소 번호).
"""
import argparse, datetime, json, os, pathlib, re, sys, time, urllib.parse

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import place_audit as pa   # noqa: E402
import photo_fill as pf    # noqa: E402

API = "https://places.googleapis.com/v1"
DAY = 24 * 60 * 60 * 1000
MISS_DAYS = 60   # 구글에서 같은 곳을 못 찾았거나 사진이 없던 곳은 두 달 뒤에 다시 본다
LH3 = re.compile(r"^https://lh3\.googleusercontent\.com/")


def month_key(now_ms):
    """구글의 한 달(태평양 시간). 서머타임 한 시간 차이는 무시한다(작업이 달이 바뀌는 시각을 피해 돈다)."""
    return datetime.datetime.fromtimestamp(now_ms / 1000, datetime.timezone(datetime.timedelta(hours=-8))).strftime("%Y-%m")


def clean(text):
    return re.sub(r"[<>\"]", "", str(text or "")).strip()[:60]


def authors(photo):
    return [x.get("displayName", "") for x in photo.get("authorAttributions") or [] if x.get("displayName")]


def choose(photos, by, k):
    """같은 사람이 찍은 사진 → 예전에 고른 순서 → 첫 사진."""
    wanted = {pa.normal(x) for x in str(by or "").split(", ")} - {"", "google", pa.normal("Google 지도 사용자")}
    same = [p for p in photos if wanted & {pa.normal(a) for a in authors(p)}]
    if same:
        # 같은 사람이 여러 장 올렸으면 예전에 고른 순서의 사진을 먼저
        return photos[k] if isinstance(k, int) and 0 <= k < len(photos) and photos[k] in same else same[0]
    return photos[k] if isinstance(k, int) and 0 <= k < len(photos) else photos[0]


def get(url, key, mask=None, body=None):
    headers = {"X-Goog-Api-Key": key, "Content-Type": "application/json"}
    if mask:
        headers["X-Goog-FieldMask"] = mask
    return pa.request_json(pa.urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=headers))


def find_gid(key, row):
    body = {"textQuery": f"{row['name']} {row.get('addr') or row.get('area') or '강릉'}", "languageCode": "ko", "regionCode": "KR", "maxResultCount": 5,
            "locationBias": {"circle": {"center": {"latitude": row["lat"], "longitude": row["lng"]}, "radius": 1500.0}}}
    ok, data, err = get(f"{API}/places:searchText", key, "places.id,places.displayName,places.location", body)
    if not ok:
        return None, err
    places = (data or {}).get("places", [])
    hit = next((p for p in places if pa.acceptable(row, p)), None) or next((p for p in places if pf.matches(row, p)), None)
    return (hit or {}).get("id"), None


def plan(rows, data, now, days):
    """이번에 새로 받을 곳. 한 번도 안 받은 곳(이미 만료된 곳 → 인기순)이 먼저, 그다음 오래된 순."""
    items, miss = data["items"], data["miss"]
    todo = []
    for n, row in enumerate(rows):
        if now - miss.get(row["id"], 0) < MISS_DAYS * DAY:
            continue
        at = (items.get(row["id"]) or {}).get("at", 0)
        if now - at >= days * DAY:
            todo.append((at, 0 if row.get("dead") else 1, n, row))
    return [x[-1] for x in sorted(todo, key=lambda x: x[:3])]


def load_rows(a):
    t = json.loads(pathlib.Path(a.targets).read_text(encoding="utf-8"))
    rows, known = list(t["items"]), set(t.get("known", []))
    gm = json.loads(pathlib.Path(a.gmap).read_text(encoding="utf-8")) if pathlib.Path(a.gmap).exists() else {}
    # 목록을 뽑은 뒤 새로 찾은 구글 지도 장소
    for x, pre in [(x, "g-") for x in gm.get("items", [])] + [(x, "") for x in gm.get("stays", [])]:
        if x.get("region") == a.region and x["id"] not in known and x.get("photo"):
            rows.append({"id": pre + x["id"], "name": x["name"], "cat": x.get("cat", "숙소"), "lat": x["lat"], "lng": x["lng"], "gid": x["id"], "by": x["photo"].get("by", "")})
    op = pathlib.Path(a.owner)
    owner = json.loads(op.read_text(encoding="utf-8")) if op.exists() else {}
    skip = pa.ids(owner.get("hidden")) | pa.ids(owner.get("deleted")) | {k for k, v in (owner.get("photos") or {}).items() if (v or {}).get("url")}
    return [r for r in rows if r["id"] not in skip]


def run(a, rows, data, now):
    items, gids, miss, month = data["items"], data["gid"], data["miss"], data["month"]
    mk = month_key(now); month.setdefault(mk, 0)
    c = dict(saved=0, search=0, none=0, error=0); streak = 0
    for row in plan(rows, data, now, a.days):
        if c["saved"] + c["error"] >= a.max or month[mk] >= a.month_cap:
            break
        if streak >= 8:
            print("연속 8건 실패: 키·한도 문제로 보고 멈춥니다", file=sys.stderr); break
        rid = row["id"]; gid = gids.get(rid) or row.get("gid")
        if not gid:
            c["search"] += 1
            gid, err = find_gid(a.key, row)
            if err:
                c["error"] += 1; streak += 1; continue
            if not gid:
                miss[rid] = now; c["none"] += 1; continue
            gids[rid] = gid
        ok, place, err = get(f"{API}/places/{urllib.parse.quote(gid, safe='')}", a.key, "id,photos")
        if not ok:
            if err in ("HTTP 404", "HTTP 400"):   # 없어진 장소 번호
                gids.pop(rid, None); miss[rid] = now; c["none"] += 1
            else:
                c["error"] += 1; streak += 1
            continue
        photos = place.get("photos") or []
        if not photos:
            miss[rid] = now; c["none"] += 1; continue
        ph = choose(photos, (items.get(rid) or {}).get("by") or row.get("by"), row.get("k"))
        month[mk] += 1   # 요청하기 전에 먼저 센다
        ok, got, err = get(f"{API}/{ph['name']}/media?maxWidthPx=800&skipHttpRedirect=true", a.key)
        uri = (got or {}).get("photoUri") if ok else None
        if not uri or not LH3.match(uri):
            c["error"] += 1; streak += 1; continue
        items[rid] = {"url": uri, "by": clean(", ".join(authors(ph))) or "Google 지도 사용자", "at": now}
        miss.pop(rid, None); c["saved"] += 1; streak = 0
        time.sleep(a.pause)
    return c, mk


def self_test():
    ph = [{"name": "p0", "authorAttributions": [{"displayName": "가"}]}, {"name": "p1", "authorAttributions": [{"displayName": "나"}]}, {"name": "p2", "authorAttributions": [{"displayName": "나"}]}]
    assert choose(ph, "나", None)["name"] == "p1"
    assert choose(ph, "나", 2)["name"] == "p2"
    assert choose(ph, "없는 사람", 2)["name"] == "p2"
    assert choose(ph, "Google", None)["name"] == "p0"
    assert choose(ph, "없는 사람", 9)["name"] == "p0"
    now = 100 * DAY
    rows = [{"id": "fresh"}, {"id": "old"}, {"id": "new"}, {"id": "dead", "dead": 1}, {"id": "missed"}, {"id": "older"}]
    data = {"items": {"fresh": {"at": now - 20 * DAY}, "old": {"at": now - 27 * DAY}, "older": {"at": now - 29 * DAY}}, "miss": {"missed": now - DAY}}
    assert [r["id"] for r in plan(rows, data, now, 27)] == ["dead", "new", "older", "old"]
    jan1 = int(datetime.datetime(2027, 1, 1, 7, 59, tzinfo=datetime.timezone.utc).timestamp() * 1000)
    assert month_key(jan1) == "2026-12" and month_key(jan1 + 60000) == "2027-01"
    # 한 달 한도에서 멈추는지(구글에 보내지 않고 흉내)
    global get
    real, calls = get, []
    def fake(url, key, mask=None, body=None):
        calls.append(url)
        return (True, {"photoUri": "https://lh3.googleusercontent.com/x"}, None) if "/media" in url else (True, {"id": "x", "photos": ph}, None)
    get = fake
    try:
        a = argparse.Namespace(key="x", max=99, month_cap=5, days=27, pause=0)
        d = {"items": {}, "gid": {}, "miss": {}, "month": {month_key(now): 3}}
        c, mk = run(a, [{"id": str(i), "gid": "g"} for i in range(9)], d, now)
        assert c["saved"] == 2 and d["month"][mk] == 5 and sum("/media" in u for u in calls) == 2
        get = lambda *x, **k: (False, None, "HTTP 403")
        d = {"items": {"0": {"url": "keep", "at": 0}}, "gid": {}, "miss": {}, "month": {}}
        c, mk = run(a, [{"id": str(i), "gid": "g"} for i in range(30)], d, now)
        assert c["error"] == 8 and d["items"]["0"]["url"] == "keep"
    finally:
        get = real
    print("offline self-test: ok")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--key", default=os.environ.get("GOOGLE_PLACES_KEY", ""))
    p.add_argument("--targets", default="tools/photo_targets_gn.json"); p.add_argument("--gmap", default="web/gmap.json")
    p.add_argument("--owner", default="web/owner.json"); p.add_argument("--out", default="web/gphotos.json")
    p.add_argument("--region", default="gangneung"); p.add_argument("--max", type=int, default=400, help="한 번에 받을 사진 수")
    p.add_argument("--month-cap", type=int, default=900, help="한 달 사진 요청 상한(무료 1,000건에서 여유를 둔 값)")
    p.add_argument("--days", type=int, default=27); p.add_argument("--pause", type=float, default=0.1); p.add_argument("--self-test", action="store_true")
    a = p.parse_args()
    if a.self_test:
        self_test(); return
    if not a.key:
        p.error("GOOGLE_PLACES_KEY 가 없습니다")
    if not 0 < a.month_cap <= 950:
        p.error("--month-cap 은 1~950 사이여야 합니다(무료 한도 보호)")
    out = pathlib.Path(a.out)
    data = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    for k in ("month", "items", "gid", "miss"):
        data.setdefault(k, {})
    rows, now = load_rows(a), int(time.time() * 1000)
    c, mk = run(a, rows, data, now)
    live = {r["id"] for r in rows}
    data["items"] = {k: v for k, v in data["items"].items() if k in live}
    data["month"] = dict(sorted(data["month"].items())[-6:])
    if any(c.values()):   # 실패만 했어도 요청 수는 남긴다
        data["rev"] = now
        out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"대상 {len(rows)}곳 · 새로 받음 {c['saved']} · 이름 검색 {c['search']} · 못 찾음/사진 없음 {c['none']} · 오류 {c['error']} · {mk} 사진 요청 {data['month'][mk]}/{a.month_cap}")
    if c["error"] and not c["saved"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
