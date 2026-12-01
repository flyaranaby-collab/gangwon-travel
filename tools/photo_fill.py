"""장소 검색 결과에서 이름과 좌표를 확인하고 촬영자와 함께 사진을 저장한다."""
import argparse, json, pathlib, re, sys, time, urllib.parse, urllib.request
from collections import Counter

import place_audit as pa

CITIES = dict(zip(
    "gangneung donghae samcheok sokcho wonju chuncheon taebaek goseong yanggu yangyang yeongwol inje jeongseon cheorwon pyeongchang hongcheon hwacheon hoengseong".split(),
    "강릉시 동해시 삼척시 속초시 원주시 춘천시 태백시 고성군 양구군 양양군 영월군 인제군 정선군 철원군 평창군 홍천군 화천군 횡성군".split()))
FIELDS = "id,displayName,location,photos"
MASK = ",".join("places." + field for field in FIELDS.split(","))


def variants(row):
    name = row["name"].strip()
    base = re.sub(r"\([^()]*\)|\[[^\[\]]*\]", " ", name)
    base = re.sub(r"(?:주식회사|농업회사법인|영농조합법인)", " ", base).strip()
    base = re.sub(r"^강원\s+", "", base)
    areas = {city[:-1] for city in CITIES.values()} | set(CITIES.values())
    if row.get("area"):
        areas.add(row["area"])
    branches = "|".join(re.escape(area) + "점" for area in sorted(areas))
    base = re.sub(r"(?:(?:본점|직영점|관광농원|" + branches + r")\s*)+$", "", base)
    return list(dict.fromkeys(filter(None, [name, " ".join(base.split())])))


def within(row, place, radius):
    loc = place.get("location") or {}
    return (loc.get("latitude") is not None and loc.get("longitude") is not None
            and pa.distance_m(row["lat"], row["lng"], loc["latitude"], loc["longitude"]) <= radius)


# 공백을 없앤 일반어 조합(예: 강릉호텔)도 고유 이름에서 제외한다.
GENERIC_ONLY = re.compile("(?:" + "|".join(map(re.escape, pa.GENERIC)) + ")+$")


def specific(name):
    return bool(pa.normal(name)) and not GENERIC_ONLY.fullmatch(pa.normal(name))


def matches(row, place):
    shown = (place.get("displayName") or {}).get("text", "")
    names = variants(row)
    if not specific(shown) or not specific(names[-1]):
        return False
    if row.get("cat") == "산":
        mountain = pa.normal(names[-1])
        if pa.normal(shown) not in {mountain, mountain + "국립공원", mountain + "도립공원",
                                    mountain + "군립공원", mountain + "정상"}:
            return False
    radius = 1500 if row.get("cat") in {"숙소", "산", "호수·강", "호수"} else 500
    # 2차 단계는 낱말 하나만 겹쳐도 맞다고 보지 않는다(예: '동명항 오징어난전' ↔ '동명항대게마을' 오답).
    # 이름 전체(공백 무시)가 서로 들어 있어야 하고, '○○ 주변 …' 같은 묶음 항목은 아예 찾지 않는다.
    if "주변" in row["name"]:
        return False
    d = pa.normal(shown)
    return within(row, place, radius) and any(len(w) >= 2 and (w in d or d in w) for w in map(pa.normal, names))


def searches(row):
    names = variants(row)
    name, base = names[0], names[-1]
    city = CITIES.get(row.get("region"), row.get("area") or "강원")
    seen = set()
    for step, query in [("text1", f"{name} {row.get('addr') or row.get('area') or '강원'}"),
                        ("text1", name), ("details", None), ("text2", base),
                        ("text2", f"{base} {city}"), ("nearby", None)]:
        if step == "details" and not row.get("gid"):
            continue
        if query and query in seen:
            continue
        seen.add(query)
        yield step, query


def lookup(key, row, step, query):
    center = {"latitude": row["lat"], "longitude": row["lng"]}
    mask = MASK
    body = None
    if step == "details":
        url = "https://places.googleapis.com/v1/places/" + urllib.parse.quote(row["gid"], safe="")
        mask = FIELDS
    elif step == "nearby":
        url = "https://places.googleapis.com/v1/places:searchNearby"
        body = {"languageCode": "ko", "maxResultCount": 20,
                "locationRestriction": {"circle": {"center": center, "radius": 200.0}}}
    else:
        url = pa.SEARCH_URL
        mask += ",places.businessStatus"
        body = {"textQuery": query, "languageCode": "ko", "regionCode": "KR", "maxResultCount": 5,
                "locationBias": {"circle": {"center": center, "radius": 1500.0}}}
    headers = {"Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": mask}
    req = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=headers)
    ok, data, err = pa.request_json(req)
    if not ok:
        return [], err
    if step == "details":
        return ([data] if data and within(row, data, 1000) else []), None
    if step == "text1":
        return [p for p in (data or {}).get("places", []) if pa.acceptable(row, p)][:1], None
    return [p for p in (data or {}).get("places", []) if matches(row, p)], None


def self_test():
    pa.self_test()
    for name, base in [("번영수퍼 (북평)", "번영수퍼"), ("바람부리별밤캠핑장 관광농원", "바람부리별밤캠핑장"),
                       ("(주)강릉커피농장", "강릉커피농장"), ("더스완 강릉점", "더스완"), ("굴리아케이크", "굴리아케이크")]:
        assert variants({"name": name})[-1] == base
    near = {"name": "동명항 오징어난전", "cat": "맛집", "lat": 37, "lng": 128}
    assert not matches(near, {"displayName": {"text": "동명항대게마을"}, "location": {"latitude": 37, "longitude": 128}})
    assert matches(near, {"displayName": {"text": "동명항오징어난전"}, "location": {"latitude": 37, "longitude": 128}})
    assert not matches({"name": "강릉역 주변 모텔·비즈니스호텔", "cat": "숙소", "lat": 37, "lng": 128}, {"displayName": {"text": "강릉역"}, "location": {"latitude": 37, "longitude": 128}})
    mountain = {"name": "오대산", "cat": "산", "lat": 37, "lng": 128}
    for shown, expected in [("오대산 국립공원", True), ("오대산 월정사", False), ("월정사", False)]:
        assert matches(mountain, {"displayName": {"text": shown},
                                  "location": {"latitude": 37.01, "longitude": 128}}) == expected
    row = {"id": "a", "name": "강문해변 · 솟대다리", "lat": 37.0, "lng": 128.0}
    assert pa.acceptable(row, {"displayName": {"text": "강문해변"}, "location": {"latitude": 37.001, "longitude": 128.0}})
    assert not pa.acceptable(row, {"displayName": {"text": "안목해변"}, "location": {"latitude": 37.0, "longitude": 128.0}})
    print("photo_fill self-test: ok")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--key", required=True); ap.add_argument("--targets", required=True); ap.add_argument("--out", required=True)
    ap.add_argument("--max-requests", type=int, default=1500)
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--force", action="store_true")
    mode.add_argument("--only-missing", action="store_true")
    ap.add_argument("--self-test", action="store_true")
    a = ap.parse_args()
    if a.self_test:
        self_test(); return
    targets = [t for t in json.loads(pathlib.Path(a.targets).read_text(encoding="utf-8")) if t.get("id") and t.get("name") and t.get("lat") is not None and t.get("lng") is not None]
    out = pathlib.Path(a.out)
    data = json.loads(out.read_text(encoding="utf-8")) if out.exists() else {}
    fill = data.setdefault("fill", {}); photos = fill.setdefault("photo", {}); fill.setdefault("addr", {})
    # 검수에서 틀린 사진으로 뺀 곳({"no": 이유})은 --force 로도 다시 찾지 않는다
    rejected = {k for k, v in photos.items() if isinstance(v, dict) and v.get("no")}
    todo = [t for t in targets if t["id"] not in rejected and (a.force or t["id"] not in photos)]
    stat = {"targets": len(targets), "todo": len(todo), "photo": 0, "no_photo": 0, "not_found": 0, "error": 0}
    calls = Counter(dict.fromkeys(("text1", "details", "text2", "nearby", "media"), 0))
    hits = Counter()
    for index, t in enumerate(todo):
        if calls.total() >= a.max_requests:
            break
        successful_lookup = matched = saved = False
        attempted_media = set()
        err = None
        for step, query in searches(t):
            if calls.total() >= a.max_requests:
                break
            calls[step] += 1
            places, err = lookup(a.key, t, step, query)
            successful_lookup |= err is None
            matched |= bool(places)
            for place in places:
                media = (place.get("photos") or [{}])[0].get("name")
                if not media or media in attempted_media or calls.total() >= a.max_requests:
                    continue
                attempted_media.add(media)
                calls["media"] += 1
                photo = pa.photo_of(a.key, place)
                if photo:
                    if step != "text1":
                        photo["via"] = step
                    photos[t["id"]] = photo
                    hits[step] += 1
                    saved = True
                    break
            if saved:
                break
        if saved:
            stat["photo"] += 1
        elif not successful_lookup:
            stat["error"] += 1
            print(f"조회 오류: {t['id']} ({err})", file=sys.stderr)
        else:
            stat["no_photo" if matched else "not_found"] += 1
        if index == 4 and stat["error"] == 5:
            sys.exit("처음 5곳 조회가 모두 실패해 저장하지 않습니다.")
        if calls.total() >= a.max_requests:
            break
    print("단계별 요청", dict(calls), "단계별 저장", dict(hits))
    data["rev"] = int(time.time() * 1000)
    out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(" · ".join(f"{k}={v}" for k, v in stat.items()) + f" · requests={calls.total()}/{a.max_requests}")


if __name__ == "__main__":
    main()
