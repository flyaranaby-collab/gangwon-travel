"""실행하지 않고 main.js의 PLACES/LODGING을 읽어 Google 평점을 동기화한다."""
import argparse, concurrent.futures as cf, json, math, pathlib, re, time, urllib.request

URL = "https://places.googleapis.com/v1/places:searchText"
MASK = "places.id,places.displayName,places.location,places.rating,places.userRatingCount,places.googleMapsUri"
DAY_MS = 30 * 24 * 60 * 60 * 1000
GENERIC = {"맛집", "카페", "시장", "해변", "본점", "강원", "거리", "마을"}

def bracket(text, start):
    """문자열/주석 안의 괄호는 무시해 배열 끝 위치를 찾는다."""
    depth, quote, escape, i = 0, None, False, start
    while i < len(text):
        ch = text[i]
        if quote:
            if escape: escape = False
            elif ch == "\\": escape = True
            elif ch == quote: quote = None
        elif ch in "'\"`": quote = ch
        elif ch == "[": depth += 1
        elif ch == "]":
            depth -= 1
            if not depth: return text[start:i + 1]
        i += 1
    raise ValueError("배열의 닫는 대괄호를 찾지 못했습니다")

def objects(array):
    out, depth, quote, escape, begin = [], 0, None, False, None
    for i, ch in enumerate(array):
        if quote:
            if escape: escape = False
            elif ch == "\\": escape = True
            elif ch == quote: quote = None
        elif ch in "'\"`": quote = ch
        elif ch == "{":
            if depth == 0: begin = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and begin is not None: out.append(array[begin:i + 1])
    return out

def value(obj, field):
    string = re.search(r"\b" + re.escape(field) + r'\s*:\s*(["\'])(.*?)\1', obj, re.S)
    if string: return string.group(2)
    number = re.search(r"\b" + re.escape(field) + r"\s*:\s*(-?\d+(?:\.\d+)?)", obj)
    return float(number.group(1)) if number else None

def parse_places(src):
    text = pathlib.Path(src).read_text(encoding="utf-8")
    parsed, skipped = [], 0
    for array_name in ("PLACES", "LODGING"):
        found = re.search(r"\bconst\s+" + array_name + r"\s*=\s*\[", text)
        if not found: raise ValueError(f"const {array_name} 배열을 찾지 못했습니다")
        for obj in objects(bracket(text, text.index("[", found.start()))):
            row = {key: value(obj, key) for key in ("id", "name", "cat", "region", "area", "addr", "lat", "lng")}
            if not row["id"] or not row["name"] or row["lat"] is None or row["lng"] is None:
                skipped += 1; continue
            row["source"] = array_name
            parsed.append(row)
    return parsed, skipped

def normal(value): return re.sub(r"[\s()\[\]&\-_.,'·]", "", str(value or "")).lower()

def same_name(wanted, displayed):
    wanted, displayed = normal(wanted), normal(displayed)
    if not wanted or not displayed: return False
    if wanted in displayed or displayed in wanted: return True
    for token in re.split(r"[\s()\[\]&\-_.,'·]+", wanted):
        if len(token) >= 2 and token not in GENERIC and token in displayed: return True
    return False

def distance_m(lat1, lng1, lat2, lng2):
    radius = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2-p1)/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(math.radians(lng2-lng1)/2)**2
    return 2 * radius * math.asin(math.sqrt(a))

def lookup(key, row):
    query_area = row.get("addr") or row.get("area") or "강원"
    body = json.dumps({"textQuery": f"{row['name']} {query_area}", "languageCode": "ko", "regionCode": "KR", "maxResultCount": 5,
                       "locationBias": {"circle": {"center": {"latitude": row["lat"], "longitude": row["lng"]}, "radius": 1500.0}}}).encode()
    headers = {"Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": MASK}
    try:
        req = urllib.request.Request(URL, data=body, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=25) as response: places = json.loads(response.read()).get("places", [])
    except Exception as exc:
        return row["id"], None, f"오류: {exc}"
    for place in places:
        loc = place.get("location") or {}
        name = (place.get("displayName") or {}).get("text", "")
        if loc.get("latitude") is None or not same_name(row["name"], name): continue
        if distance_m(row["lat"], row["lng"], loc["latitude"], loc["longitude"]) <= 1000:
            rating, reviews = place.get("rating"), place.get("userRatingCount")
            if rating is not None and reviews is not None:
                return row["id"], [round(float(rating), 1), int(reviews), place.get("googleMapsUri", "")], None
    return row["id"], None, "이름 또는 1km 좌표 검증 실패"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--key", required=True); parser.add_argument("--src", required=True); parser.add_argument("--out", required=True)
    parser.add_argument("--max-requests", type=int, default=1600); parser.add_argument("--force", action="store_true")
    parser.add_argument("--region", default="", help="이 지역만 새로 받는다(예: gangneung). 다른 지역 값은 그대로 둔다")
    parser.add_argument("--workers", type=int, default=5); parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        assert same_name("테스트 카페", "테스트카페 강릉점")
        assert distance_m(37.0, 128.0, 37.0, 128.0) == 0
        print("offline self-test: ok"); return
    rows, parse_skipped = parse_places(args.src)
    if args.region: rows = [r for r in rows if (r["region"] or "gangneung") == args.region]   # region 을 안 적은 장소는 앱에서 강릉
    output = pathlib.Path(args.out); data = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    items, checked, now = dict(data.get("items", {})), dict(data.get("checked", {})), int(time.time() * 1000)
    targets, fresh_skipped = [], 0
    for row in rows:
        if not args.force and now - int(checked.get(row["id"], 0)) < DAY_MS:
            fresh_skipped += 1
        else: targets.append(row)
    capped = targets[:args.max_requests]
    cap_skipped = len(targets) - len(capped)
    with cf.ThreadPoolExecutor(max_workers=max(1, args.workers)) as executor:
        results = list(executor.map(lambda row: lookup(args.key, row), capped))
    matched = unmatched = 0
    for place_id, rating, error in results:
        checked[place_id] = now
        if rating:
            items[place_id] = rating; matched += 1
        else:
            unmatched += 1
    # checked는 30일 재조회 방지용 메타데이터다. 실패해도 기존 items 값은 지우지 않는다.
    output.write_text(json.dumps({"rev": now, "src": "Google Places", "items": items, "checked": checked}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Text Search requests: {len(capped)}/{args.max_requests}; matched={matched}, unmatched={unmatched}, skipped={fresh_skipped + cap_skipped} (fresh={fresh_skipped}, cap={cap_skipped}), parse_skipped={parse_skipped}")

if __name__ == "__main__": main()
