"""손으로 고른 장소의 폐업·사진·주소 보완 후보를 Google Places로 점검한다."""
import argparse
import json
import math
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
SEARCH_MASK = "places.id,places.displayName,places.formattedAddress,places.location,places.businessStatus,places.photos"
DETAIL_MASK = "id,displayName,formattedAddress,location,businessStatus,photos"
DAY_MS = 21 * 24 * 60 * 60 * 1000   # 한 곳을 3주에 한 번만 다시 확인(구글 요청 아끼기)


def bracket(text, start):
    depth, quote, escape, i = 0, None, False, start
    while i < len(text):
        ch = text[i]
        if quote:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if not depth:
                return text[start:i + 1]
        i += 1
    raise ValueError("배열의 닫는 대괄호를 찾지 못했습니다")


def objects(array):
    out, depth, quote, escape, begin = [], 0, None, False, None
    for i, ch in enumerate(array):
        if quote:
            if escape:
                escape = False
            elif ch == "\\":
                escape = True
            elif ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif ch == "{":
            if depth == 0:
                begin = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and begin is not None:
                out.append(array[begin:i + 1])
    return out


def value(obj, field):
    string = re.search(r"\b" + re.escape(field) + r"\s*:\s*([\"'])(.*?)\1", obj, re.S)
    if string:
        return string.group(2)
    number = re.search(r"\b" + re.escape(field) + r"\s*:\s*(-?\d+(?:\.\d+)?)", obj)
    return float(number.group(1)) if number else None


def parse_places(src):
    text = pathlib.Path(src).read_text(encoding="utf-8")
    parsed, skipped = [], 0
    for array_name in ("PLACES", "LODGING"):
        found = re.search(r"\bconst\s+" + array_name + r"\s*=\s*\[", text)
        if not found:
            raise ValueError(f"const {array_name} 배열을 찾지 못했습니다")
        for obj in objects(bracket(text, text.index("[", found.start()))):
            row = {key: value(obj, key) for key in ("id", "gid", "name", "cat", "region", "area", "addr", "lat", "lng")}
            if not row["id"] or not row["name"] or row["lat"] is None or row["lng"] is None:
                skipped += 1
                continue
            row["source"] = array_name
            parsed.append(row)
    return parsed, skipped, text


def normal(text):
    return re.sub(r"[\s()\[\]&\-_.,'·/~]", "", str(text or "")).lower()


# 이름의 일반 낱말(이것만 겹쳐서는 같은 곳으로 보지 않는다)
GENERIC = {"맛집", "카페", "시장", "본점", "강원", "거리", "마을", "해변", "해수욕장", "호텔", "모텔", "펜션", "리조트", "게스트하우스",
           "캠핑장", "공원", "체험", "체험장", "농장", "계곡", "폭포", "식당", "횟집", "전망대", "박물관", "미술관", "축제", "센터", "관광지",
           "휴양림", "수목원", "산", "사", "길", "항", "점", "강릉", "속초", "양양", "고성", "동해", "삼척", "평창", "정선", "영월", "춘천",
           "원주", "인제", "홍천", "화천", "태백", "횡성", "철원", "양구"}
SPLIT = r"[\s()\[\]&\-_.,'·/~]+"


def same_name(wanted, displayed):
    # 가운뎃점(·)·괄호로 나뉜 이름(예: '강문해변 · 솟대다리', '번영수퍼 (북평)')은 조각마다 비교한다
    w, d = normal(wanted), normal(displayed)
    if not w or not d:
        return False
    if w in d or d in w:
        return True
    for token in re.split(SPLIT, str(wanted)):
        t = normal(token)
        if len(t) >= 2 and token.strip() not in GENERIC and t not in GENERIC and t in d:
            return True
    return False


def distance_m(lat1, lng1, lat2, lng2):
    radius = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(a))


def acceptable(row, place):
    loc = place.get("location") or {}
    name = (place.get("displayName") or {}).get("text", "")
    if loc.get("latitude") is None or loc.get("longitude") is None:
        return False
    return same_name(row["name"], name) and distance_m(row["lat"], row["lng"], loc["latitude"], loc["longitude"]) <= 500


def request_json(request):
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            return True, json.loads(response.read()), None
    except urllib.error.HTTPError as exc:
        return False, None, f"HTTP {exc.code}"
    except Exception as exc:
        return False, None, str(exc)


def lookup(key, row):
    headers = {"X-Goog-Api-Key": key, "X-Goog-FieldMask": DETAIL_MASK}
    if row.get("gid"):
        url = "https://places.googleapis.com/v1/places/" + urllib.parse.quote(str(row["gid"]), safe="")
        ok, place, error = request_json(urllib.request.Request(url, headers=headers))
        return ("match", place, None) if ok and acceptable(row, place) else ("not_found", None, None) if ok else ("error", None, error)
    query_area = row.get("addr") or row.get("area") or "강원"
    body = json.dumps({"textQuery": f"{row['name']} {query_area}", "languageCode": "ko", "regionCode": "KR", "maxResultCount": 5,
                       "locationBias": {"circle": {"center": {"latitude": row["lat"], "longitude": row["lng"]}, "radius": 1500.0}}}).encode()
    headers.update({"Content-Type": "application/json", "X-Goog-FieldMask": SEARCH_MASK})
    ok, data, error = request_json(urllib.request.Request(SEARCH_URL, data=body, headers=headers, method="POST"))
    if not ok:
        return "error", None, error
    place = next((item for item in data.get("places", []) if acceptable(row, item)), None)
    return ("match", place, None) if place else ("not_found", None, None)


def photo_of(key, place):
    photos = (place or {}).get("photos") or []
    if not photos or not photos[0].get("name"):
        return None
    url = f"https://places.googleapis.com/v1/{photos[0]['name']}/media?maxWidthPx=800&key={urllib.parse.quote(key)}&skipHttpRedirect=true"
    ok, data, _ = request_json(urllib.request.Request(url))
    uri = (data or {}).get("photoUri") if ok else None
    # 구글 약관: 사진을 찍은 사람 이름을 함께 보여야 한다
    attr = (photos[0].get("authorAttributions") or [{}])[0].get("displayName") or "Google 지도 사용자"
    return {"url": uri, "by": attr} if uri else None


def ids(value):
    return {x if isinstance(x, str) else x.get("id") for x in (value or []) if isinstance(x, str) or isinstance(x, dict)}


def photo_ids(main_text, kto, owner):
    found = set(re.findall(r"[\"']([^\"']+)[\"']\s*:\s*\{\s*[\"']url[\"']\s*:", main_text))
    for data in (kto, owner):
        for field in ("photos", "fphoto"):
            if isinstance(data.get(field), dict):
                found.update(data[field])
    return found


def suggestion(row, kind, now):
    if kind == "not_found":
        return {"id": row["id"], "name": row["name"], "at": now, "reason": "구글에서 같은 가게를 못 찾음"}
    return None


def merge_entries(old, updates, operational, live_ids, limit=None):
    merged = {item.get("id"): item for item in old if item.get("id") in live_ids}
    for place_id in operational:
        merged.pop(place_id, None)
    for item in updates:
        merged[item["id"]] = item
    result = sorted(merged.values(), key=lambda item: int(item.get("at", 0)), reverse=True)
    return result[:limit] if limit else result


def self_test():
    row = {"id": "a", "name": "테스트 카페", "lat": 37.0, "lng": 128.0}
    assert same_name("테스트 카페", "테스트카페 강릉점")
    assert not same_name("테스트 카페", "다른 식당")
    assert same_name("강문해변 · 솟대다리", "강문해변")                 # 가운뎃점으로 나뉜 이름
    assert same_name("번영수퍼 (북평)", "번영수퍼")                       # 괄호 안 지명
    assert not same_name("경포 해변", "안목 해변")                        # 일반 낱말(해변)만 겹치면 다른 곳
    assert not same_name("하조대 펜션", "바다 펜션")
    assert not same_name("강릉 호텔", "강릉 시티 호텔")
    assert acceptable(row, {"displayName": {"text": "테스트카페"}, "location": {"latitude": 37.0, "longitude": 128.0}})
    assert not acceptable(row, {"displayName": {"text": "테스트카페"}, "location": {"latitude": 37.01, "longitude": 128.0}})
    assert suggestion(row, "error", 1) is None
    assert suggestion(row, "not_found", 1)["reason"] == "구글에서 같은 가게를 못 찾음"
    old = [{"id": "a", "at": 1, "reason": "old"}, {"id": "gone", "at": 1}]
    assert merge_entries(old, [], {"a"}, {"a"}) == []
    assert merge_entries(old, [{"id": "a", "at": 2}], set(), {"a"}) == [{"id": "a", "at": 2}]
    print("offline self-test: ok")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--key", required=True); parser.add_argument("--src", required=True)
    parser.add_argument("--kto", default="web/kto.json"); parser.add_argument("--owner", default="web/owner.json")
    parser.add_argument("--out", required=True); parser.add_argument("--max-requests", type=int, default=400)
    parser.add_argument("--region", default="", help="이 지역만 점검한다(예: gangneung). 다른 지역 결과는 그대로 둔다")
    parser.add_argument("--force", action="store_true"); parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test(); return
    if args.max_requests < 1:
        parser.error("--max-requests는 1 이상이어야 합니다")
    rows, parse_skipped, main_text = parse_places(args.src)
    output = pathlib.Path(args.out)
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    kto = json.loads(pathlib.Path(args.kto).read_text(encoding="utf-8")) if pathlib.Path(args.kto).exists() else {}
    owner = json.loads(pathlib.Path(args.owner).read_text(encoding="utf-8")) if pathlib.Path(args.owner).exists() else {}
    hidden_deleted = ids(owner.get("hidden")) | ids(owner.get("deleted"))
    rows = [row for row in rows if row["id"] not in hidden_deleted]
    all_rows = rows
    if args.region:
        rows = [row for row in rows if (row["region"] or "gangneung") == args.region]   # region 을 안 적은 장소는 앱에서 강릉
    now = int(time.time() * 1000)
    checked = dict(previous.get("checked", {}))
    targets = [row for row in rows if args.force or now - int(checked.get(row["id"], 0)) >= DAY_MS]
    targets.sort(key=lambda row: (0 if row["id"] not in checked else 1, int(checked.get(row["id"], 0))))
    targets = targets[:args.max_requests]
    outcomes = []
    for row in targets:
        kind, place, error = lookup(args.key, row)
        outcomes.append((row, kind, place, error))
    if len(outcomes) >= 5 and all(kind == "error" for _, kind, _, _ in outcomes[:5]):
        print("처음 5건의 조회가 모두 실패하여 기존 감사 결과를 보존합니다", file=sys.stderr)
        sys.exit(1)
    known_photos = photo_ids(main_text, kto, owner)
    fill = previous.get("fill", {})
    fill_addr, fill_photo = dict(fill.get("addr", {})), dict(fill.get("photo", {}))
    closed_updates, review_updates, operational, errors = [], [], set(), 0
    for row, kind, place, error in outcomes:
        if kind == "error":
            errors += 1
            print(f"조회 오류: {row['id']} ({error})", file=sys.stderr)
            continue
        checked[row["id"]] = now
        if kind == "not_found":
            review_updates.append(suggestion(row, kind, now))
            continue
        status = place.get("businessStatus")
        if status == "CLOSED_PERMANENTLY":
            closed_updates.append({"id": row["id"], "name": row["name"], "at": now, "reason": "구글: 영구 폐업"})
        elif status == "CLOSED_TEMPORARILY":
            review_updates.append({"id": row["id"], "name": row["name"], "at": now, "reason": "구글: 임시 휴업"})
        elif status == "OPERATIONAL":
            operational.add(row["id"])
        if row["id"] not in known_photos and row["id"] not in fill_photo:   # 이미 채운 곳은 다시 요청하지 않는다
            photo = photo_of(args.key, place)
            if photo:
                fill_photo[row["id"]] = photo
        address = place.get("formattedAddress", "")
        if not row.get("addr") and "강원" in address:
            fill_addr[row["id"]] = re.sub(r"^대한민국\s+", "", address)
    live_ids = {row["id"] for row in all_rows}
    data = {"rev": now, "src": "Google Places", "checked": checked,
            "closed": merge_entries(previous.get("closed", []), closed_updates, operational, live_ids),
            "review": merge_entries(previous.get("review", []), review_updates, operational, live_ids, 300),
            "fill": {"addr": fill_addr, "photo": fill_photo}}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"checked={sum(1 for _, kind, _, _ in outcomes if kind != 'error')}, closed={len(data['closed'])}, review={len(data['review'])}, filled addr={len(fill_addr)}, filled photo={len(fill_photo)}, requests used / cap={len(outcomes)}/{args.max_requests}, errors={errors}, parse_skipped={parse_skipped}")


if __name__ == "__main__":
    main()
