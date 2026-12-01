"""시장 가게별 Google 지도 사진을 찾아 JSON에 저장한다."""
import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
import io
import json
import math
from pathlib import Path
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from gplaces_sync import PLACES_BASE, same_name

SEARCH_MASK = "places.id,places.displayName,places.formattedAddress,places.location,places.photos"


class Requests:
    """검색과 사진 요청에 공통으로 속도 제한과 일시 오류 재시도를 적용한다."""

    def __init__(self):
        self.next_request = 0.0

    def read(self, request):
        for attempt in range(3):
            time.sleep(max(0.0, self.next_request - time.monotonic()))
            self.next_request = time.monotonic() + 0.2
            try:
                with urlopen(request, timeout=15) as response:
                    return response.read()
            except HTTPError as exc:
                exc.close()
                if exc.code not in (408, 429, 500, 502, 503, 504) or attempt == 2:
                    raise
            except (URLError, OSError):
                if attempt == 2:
                    raise
            time.sleep(2 ** attempt)

    def json(self, request):
        return json.loads(self.read(request))


def distance_km(lat, lng, location):
    """시장 좌표와 검색 결과 좌표 사이의 직선 거리를 구한다."""
    try:
        other_lat = float(location["latitude"])
        other_lng = float(location["longitude"])
    except (KeyError, TypeError, ValueError):
        return math.inf
    if not (-90 <= other_lat <= 90 and -180 <= other_lng <= 180):
        return math.inf
    a = (math.sin(math.radians(other_lat - lat) / 2) ** 2
         + math.cos(math.radians(lat)) * math.cos(math.radians(other_lat))
         * math.sin(math.radians(other_lng - lng) / 2) ** 2)
    return 6371 * 2 * math.asin(math.sqrt(min(1.0, a)))


def find_place(requests, key, shop, radius=0.4):
    """가게(또는 시장 자체)를 찾는다. 이름(별칭 포함)이 맞고 시장 좌표에서 radius km 안일 때만 받아들인다."""
    lat, lng = float(shop["lat"]), float(shop["lng"])
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValueError("시장 좌표 범위 오류")
    radius = float(shop.get("radius") or radius)
    names = [shop["name"]] + [a for a in (shop.get("aliases") or []) if a and a != shop["name"]]
    hint = shop.get("hint") or ""   # 예: 수산 가게는 '횟집'을 붙여 한 번 더 찾는다
    queries = []
    for nm in names:
        for area in (shop.get("market_name"), shop.get("city")):
            if area and area != nm:
                queries.append(f"{area} {nm}".strip())
        if hint:
            queries.append(f"{shop.get('city') or ''} {nm} {hint}".strip())
        queries.append(nm)
    queries = list(dict.fromkeys(queries))
    status = "name"
    for query in queries:
        body = {
            "textQuery": query,
            "languageCode": "ko",
            "locationBias": {"circle": {
                "center": {"latitude": lat, "longitude": lng},
                "radius": max(600.0, radius * 1500),
            }},
        }
        request = Request(
            f"{PLACES_BASE}/places:searchText",
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json", "X-Goog-Api-Key": key,
                     "X-Goog-FieldMask": SEARCH_MASK},
            method="POST",
        )
        for place in requests.json(request).get("places", []):
            display = (place.get("displayName") or {}).get("text", "")
            if not any(same_name(nm, display) for nm in names):
                continue
            if distance_km(lat, lng, place.get("location") or {}) <= radius:
                return place, None
            status = "distance"
    return None, status


class Judge:
    """기존 음식 사진 판별 문구에 시장 상품을 추가한다."""

    def __init__(self):
        import torch
        from PIL import Image
        from transformers import CLIPModel, CLIPProcessor
        from food_photo import FOOD, OTHER

        model = "openai/clip-vit-base-patch32"
        self.torch = torch
        self.image = Image
        self.model = CLIPModel.from_pretrained(model).eval()
        self.processor = CLIPProcessor.from_pretrained(model)
        product = FOOD + [
            "a close-up photo of fresh market produce or seafood for sale",
            "a close-up photo of a product or craft for sale at a market stall",
        ]
        self.product_count = len(product)
        self.tokens = self.processor(text=product + OTHER, return_tensors="pt", padding=True)

    def score(self, data):
        with self.image.open(io.BytesIO(data)) as image:
            pixels = self.processor(images=image.convert("RGB"), return_tensors="pt")
        with self.torch.no_grad():
            logits = self.model(**self.tokens, **pixels).logits_per_image[0]
        score = float(logits.softmax(dim=-1)[:self.product_count].sum())
        return min(1.0, max(0.0, score)) if math.isfinite(score) else None


def report_error(context, exc):
    # 요청 URL에 키가 들어갈 수 있어 예외 메시지 대신 종류와 HTTP 상태만 기록한다.
    detail = f"HTTP {exc.code}" if isinstance(exc, HTTPError) else type(exc).__name__
    print(f"  {context}: {detail}", file=sys.stderr)


def pick_photo(requests, key, photos, judge, max_photos):
    params = urlencode({"maxWidthPx": 800, "key": key, "skipHttpRedirect": "true"})
    best = None
    for photo in photos[:max_photos if judge else 1]:
        try:
            endpoint = f"{PLACES_BASE}/{photo['name']}/media?{params}"
            uri = requests.json(Request(endpoint)).get("photoUri")
            if not uri:
                continue
            parsed = urlsplit(uri)
            if parsed.scheme != "https" or parsed.hostname != "lh3.googleusercontent.com":
                continue
            authors = photo.get("authorAttributions") or []
            candidate = {"url": uri, "by": authors[0].get("displayName", "") if authors else "",
                         "food": None}
        except Exception as exc:
            report_error("사진 주소 요청 오류", exc)
            continue
        if judge:
            try:
                candidate["food"] = judge.score(requests.read(Request(uri)))
            except Exception as exc:
                report_error("사진 판별 오류", exc)
        score = candidate["food"]
        if best is None or (score is not None and (best["food"] is None or score > best["food"])):
            best = candidate
    if best is not None and best["food"] is not None:
        best["food"] = round(best["food"], 2)
    return best


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--key", required=True)
    parser.add_argument("--shops", type=Path, default=Path("web/market_shops.json"))
    parser.add_argument("--out", type=Path, default=Path("web/market_photos.json"))
    parser.add_argument("--limit", type=int, default=0, help="처리할 가게 수 (0은 전체)")
    parser.add_argument("--max", type=int, default=3, help="CLIP으로 비교할 가게별 사진 수")
    parser.add_argument("--refresh", action="store_true", help="저장된 가게도 다시 검색")
    parser.add_argument("--only", default="", help="쉼표로 구분한 시장 ID")
    parser.add_argument("--radius", type=float, default=0.4, help="시장 좌표에서 받아들일 거리(km, 항목의 radius 가 우선)")
    args = parser.parse_args()
    if not args.key.strip() or args.limit < 0 or args.max < 1:
        parser.error("키가 필요하며 --limit은 0 이상, --max는 1 이상이어야 합니다.")

    shops = json.loads(args.shops.read_text(encoding="utf-8"))["shops"]
    items = json.loads(args.out.read_text(encoding="utf-8"))["items"] if args.out.exists() else {}
    markets = {market.strip() for market in args.only.split(",") if market.strip()}
    selected = [shop for shop in shops if not markets or shop["market"] in markets]
    # 검수에서 뺀 사진(blocked)은 --refresh 때도 다시 찾지 않는다(같은 엉뚱한 사진이 다시 붙지 않게)
    targets = [shop for shop in selected if (args.refresh or shop["key"] not in items) and not (items.get(shop["key"]) or {}).get("blocked")]
    if args.limit:
        targets = targets[:args.limit]

    requests = Requests()
    judge = None
    judge_pending = True
    counts = Counter()
    for shop in targets:
        try:
            place, skipped = find_place(requests, args.key, shop, args.radius)
            if skipped:
                counts[skipped] += 1
                continue
            counts["matched"] += 1
            photos = place.get("photos") or []
            if photos and judge_pending:
                judge_pending = False
                try:
                    judge = Judge()
                except Exception as exc:
                    report_error("CLIP 사용 불가, 첫 사진 사용", exc)
            # 시장 자체 사진은 음식 판별 없이 첫 사진(대개 시장 입구·전경)
            photo = pick_photo(requests, args.key, photos, None if shop.get("kind") == "market" else judge, 1 if shop.get("kind") == "market" else args.max)
            if photo is None:
                counts["photo"] += 1
                continue
            # 재수집에 실패하면 기존에 저장한 사진을 유지한다.
            items[shop["key"]] = {
                **photo, "gid": place["id"], "name": place["displayName"]["text"],
            }
            counts["saved"] += 1
        except Exception as exc:
            counts["error"] += 1
            report_error(f"가게 처리 오류 ({shop.get('name', '')})", exc)

    result = {
        "ts": datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M"),
        "src": "Google 지도",
        "n": len(items),
        "items": items,
    }
    args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    skipped = sum(counts[key] for key in ("name", "distance", "photo", "error"))
    print(f"전체 {len(shops)} / 대상 {len(selected)} / 처리 {len(targets)} / 이름·거리 일치 {counts['matched']} / "
          f"사진 수집 {counts['saved']} (저장 {len(items)}) / 건너뜀 {skipped} "
          f"(이름 불일치 {counts['name']}, 거리 초과·누락 {counts['distance']}, "
          f"사진 없음·요청 실패 {counts['photo']}, 처리 오류 {counts['error']})")


if __name__ == "__main__":
    main()