"""사진이 없는 장소(tools/photo_targets.json)의 사진을 구글 장소 사진으로 찾아 web/audit.json 의 fill.photo 에 더한다.

같은 가게로 확인될 때만 쓴다: 이름이 맞고(place_audit.same_name — 일반 낱말만 겹치면 안 됨) 앱 좌표에서 500m 안.
처음 검색('이름 주소')에서 못 찾으면 '이름'만으로 한 번 더 찾는다. 사진에는 찍은 사람 이름(구글 약관)을 붙인다.
앱은 audit.json 의 fill.photo 를 사진 없는 곳에만 쓴다(new-ui.js auApply).
사용: python3 tools/photo_fill.py --key KEY --targets tools/photo_targets.json --out web/audit.json [--max-requests 1500] [--force] [--self-test]
"""
import argparse, json, pathlib, sys, time, urllib.request

import place_audit as pa

SEARCH_URL = pa.SEARCH_URL
MASK = "places.id,places.displayName,places.location,places.businessStatus,places.photos"
USED = {"n": 0}


def search(key, row, query):
    USED["n"] += 1
    body = json.dumps({"textQuery": query, "languageCode": "ko", "regionCode": "KR", "maxResultCount": 5,
                       "locationBias": {"circle": {"center": {"latitude": row["lat"], "longitude": row["lng"]}, "radius": 1500.0}}}).encode()
    req = urllib.request.Request(SEARCH_URL, data=body, method="POST",
                                 headers={"Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": MASK})
    ok, data, err = pa.request_json(req)
    if not ok:
        return "error", None, err
    hit = next((p for p in (data or {}).get("places", []) if pa.acceptable(row, p)), None)
    return ("match", hit, None) if hit else ("not_found", None, None)


def find(key, row):
    """'이름 주소(또는 지역)' → 안 되면 '이름'. 둘 다 조회 오류면 error."""
    queries = [f"{row['name']} {row.get('addr') or row.get('area') or '강원'}", row["name"]]
    kinds = []
    for q in queries:
        kind, place, err = search(key, row, q)
        if kind == "match":
            return kind, place, None
        kinds.append((kind, err))
    if all(k == "error" for k, _ in kinds):
        return "error", None, kinds[-1][1]
    return "not_found", None, None


def self_test():
    pa.self_test()
    row = {"id": "a", "name": "강문해변 · 솟대다리", "lat": 37.0, "lng": 128.0}
    assert pa.acceptable(row, {"displayName": {"text": "강문해변"}, "location": {"latitude": 37.001, "longitude": 128.0}})
    assert not pa.acceptable(row, {"displayName": {"text": "안목해변"}, "location": {"latitude": 37.0, "longitude": 128.0}})
    print("photo_fill self-test: ok")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", required=True); ap.add_argument("--targets", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--max-requests", type=int, default=1500); ap.add_argument("--force", action="store_true"); ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        self_test(); return
    targets = [t for t in json.loads(pathlib.Path(a.targets).read_text(encoding="utf-8")) if t.get("id") and t.get("name") and t.get("lat") is not None and t.get("lng") is not None]
    out = pathlib.Path(a.out)
    data = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    fill = data.setdefault("fill", {}); photos = fill.setdefault("photo", {}); fill.setdefault("addr", {})
    todo = [t for t in targets if a.force or t["id"] not in photos]
    stat = {"targets": len(targets), "todo": len(todo), "photo": 0, "no_photo": 0, "not_found": 0, "error": 0}
    first = []
    for t in todo:
        if USED["n"] + 3 > a.max_requests:   # 검색 2번 + 사진 1번까지 남아 있을 때만
            break
        kind, place, err = find(a.key, t)
        first.append(kind)
        if len(first) == 5 and all(k == "error" for k in first):
            print("처음 5곳 조회가 모두 실패해 저장하지 않습니다:", err, file=sys.stderr); sys.exit(1)
        if kind == "error":
            stat["error"] += 1; print(f"조회 오류: {t['id']} ({err})", file=sys.stderr); continue
        if kind == "not_found":
            stat["not_found"] += 1; continue
        USED["n"] += 1
        ph = pa.photo_of(a.key, place)
        if ph:
            photos[t["id"]] = ph; stat["photo"] += 1
        else:
            stat["no_photo"] += 1
    data["rev"] = int(time.time() * 1000)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(" · ".join(f"{k}={v}" for k, v in stat.items()) + f" · requests={USED['n']}/{a.max_requests}")


if __name__ == "__main__":
    main()
