#!/usr/bin/env python3
"""강원 생활 정보 받기 — 무장애 여행 · 지역화폐 가맹점 · 착한가격업소

필요한 공공데이터포털 활용신청 (KTO_KEY와 같은 일반 인증키):
  - 한국관광공사_무장애 여행 정보          (B551011/KorWithService2)   https://www.data.go.kr/data/15101897/openapi.do
  - 한국조폐공사_통합_가맹점기본정보        (B190001/localFranchisesV3) https://www.data.go.kr/data/15119539/openapi.do
  - 행정안전부_착한가격업소 현황(파일, 신청 불필요)                    https://www.data.go.kr/data/3045247/fileData.do

사용:
  python3 tools/life_sync.py --key KEY --access web/access.json   # 무장애(목록 + 상세는 하루 최대 --budget 건씩 채움)
  python3 tools/life_sync.py --key KEY --pay web/pay              # 지역화폐 가맹점 → web/pay/<시군코드>.json + index.json
  python3 tools/life_sync.py --good web/good.json                 # 착한가격업소(강원만)

결과 형식(짧게 줄인 배열):
  access.json: { ts, src, n, done, items:{ contentid:[이름, 지역id, 위도, 경도, 주소, {항목:설명}, 상세받은날] } }
     항목: wheelchair 휠체어 · stroller 유모차 · lactationroom 수유실 · babysparechair 유아의자 · restroom 화장실 ·
           elevator 승강기 · parking 주차 · exit 출입구 · publictransport 대중교통 · helpdog 보조견
  pay/<시군코드>.json: { ts, sgg, name, region, n, items:[[이름, 분류, 위도, 경도, 주소, 전화]] }
  pay/index.json: { ts, src, sgg:{ 시군코드:[이름, 지역id, 개수] } }
  good.json: { ts, src, n, items:[[시군, 업종, 이름, 주소, [[메뉴, 가격]...]]] }
지역id 는 앱 지역(gangneung …). 앱에 없는 시군(태백·횡성·철원·양구)은 other.
"""
import argparse, csv, io, json, os, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone, timedelta

KST = timezone(timedelta(hours=9))
UA = {"User-Agent": "gangwon-do-bot"}
# 강원 시군코드(법정동 앞 5자리) → [이름, 앱 지역id]
SGG = {
    "51110": ["춘천시", "chuncheon"], "51130": ["원주시", "wonju"], "51150": ["강릉시", "gangneung"], "51170": ["동해시", "donghae"],
    "51190": ["태백시", "other"], "51210": ["속초시", "sokcho"], "51230": ["삼척시", "donghae"], "51720": ["홍천군", "hongcheon"],
    "51730": ["횡성군", "other"], "51750": ["영월군", "jeongseon"], "51760": ["평창군", "pyeongchang"], "51770": ["정선군", "jeongseon"],
    "51780": ["철원군", "other"], "51790": ["화천군", "hwacheon"], "51800": ["양구군", "other"], "51810": ["인제군", "inje"],
    "51820": ["고성군", "sokcho"], "51830": ["양양군", "yangyang"],
}


def now():
    return datetime.now(KST).strftime("%Y-%m-%d %H:%M")


def get(url, tries=4, timeout=40):
    last = ""
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
                body = r.read()
            if body.strip():
                return body
            last = f"빈 응답(HTTP {r.status})"
        except Exception as e:  # 네트워크 오류·빈 응답은 잠깐 쉬었다 다시
            last = str(e)
        time.sleep(3 * (t + 1))
    raise RuntimeError("응답 없음: " + last)


def get_json(url):
    raw = get(url)
    try:
        return json.loads(raw)
    except ValueError:
        raise RuntimeError("JSON 아님: " + raw[:200].decode("utf-8", "ignore").replace("\n", " "))


def save(path, obj):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


# ───────── 무장애 여행 ─────────
W = "https://apis.data.go.kr/B551011/KorWithService2/"
A_KEEP = ["wheelchair", "stroller", "lactationroom", "babysparechair", "restroom", "elevator", "parking", "exit", "publictransport", "helpdog"]


class Limit(RuntimeError):
    pass


def w_call(key, op, **p):
    p.update(serviceKey=key, MobileOS="ETC", MobileApp="gangwon-do", _type="json")
    raw = get(W + op + "?" + urllib.parse.urlencode(p, safe="%"))
    try:
        d = json.loads(raw)
    except ValueError:
        txt = raw[:300].decode("utf-8", "ignore")
        if "LIMITED" in txt:
            raise Limit("하루 호출 한도")
        raise RuntimeError(f"{op}: JSON 아님 — 활용신청을 확인하세요. {txt}")
    h = d.get("response", {}).get("header", {})
    if h.get("resultCode") not in ("0000", "00"):
        if h.get("resultCode") == "22":
            raise Limit("하루 호출 한도")
        raise RuntimeError(f"{op}: {h.get('resultCode')} {h.get('resultMsg')}")
    body = d["response"]["body"]
    it = body.get("items") or {}
    items = it.get("item", []) if isinstance(it, dict) else []
    return body, (items if isinstance(items, list) else [items])


def sync_access(key, path, budget, max_min=40):
    old = {}
    if os.path.exists(path):
        try:
            old = json.load(open(path, encoding="utf-8")).get("items", {})
        except ValueError:
            old = {}
    found, page = {}, 1
    while True:
        body, items = w_call(key, "areaBasedList2", lDongRegnCd="51", numOfRows=500, pageNo=page, arrange="C")
        for x in items:
            sgg = "51" + str(x.get("lDongSignguCd") or "")
            reg = SGG.get(sgg, [None, "other"])[1]
            try:
                lat, lng = round(float(x.get("mapy") or 0), 5), round(float(x.get("mapx") or 0), 5)
            except ValueError:
                lat = lng = 0
            cid = str(x["contentid"])
            prev = old.get(cid)
            found[cid] = [x.get("title", ""), reg, lat, lng, x.get("addr1", ""), prev[5] if prev else {}, prev[6] if prev else ""]
        if page * 500 >= int(body.get("totalCount") or 0) or not items:
            break
        page += 1
    # 상세: 아직 안 받은 곳 → 오래된 곳 순서로 하루 budget 건. 100건마다 중간 저장하고, max_min 분이 지나면 멈춘다.
    def dump():
        ok = sum(1 for v in found.values() if v[6])
        save(path, {"ts": now(), "src": "한국관광공사 무장애 여행 정보(KorWithService2)", "n": len(found), "done": ok, "items": found})
        return ok
    dump()
    todo = sorted(found, key=lambda c: found[c][6] or "")[:budget]
    done, t0 = 0, time.time()
    for cid in todo:
        if time.time() - t0 > max_min * 60:
            print(f"{max_min}분이 지나 멈춰요. 다음 실행에서 이어서 받아요.", file=sys.stderr)
            break
        try:
            _, it = w_call(key, "detailWithTour2", contentId=cid)
        except Limit:
            print("오늘 호출 한도에 닿아 멈춰요. 내일 이어서 받아요.", file=sys.stderr)
            break
        except RuntimeError as e:
            print("상세 실패", cid, e, file=sys.stderr)
            continue
        d = it[0] if it else {}
        found[cid][5] = {k: str(d.get(k) or "").strip() for k in A_KEEP if str(d.get(k) or "").strip()}
        found[cid][6] = datetime.now(KST).strftime("%Y-%m-%d")
        done += 1
        if done % 100 == 0:
            dump()
    ok = dump()
    print(f"무장애: {len(found)}곳, 상세 {ok}곳 (이번에 {done}건)")


# ───────── 지역화폐 가맹점 ─────────
P = "https://apis.data.go.kr/B190001/localFranchisesV3/franchiseV3"


def pay_cat(code, name):
    if "약국" in name:
        return "약국"
    return {"561": "음식점", "562": "카페·주점", "551": "숙박", "559": "숙박", "471": "마트·편의점", "472": "식료품",
            "473": "주유소", "855": "학원", "856": "학원", "861": "병원", "862": "병원"}.get(str(code or "")[:3])


def sync_pay(key, outdir):
    index, fails = {}, []
    old_index = {}
    try:
        old_index = json.load(open(os.path.join(outdir, "index.json"), encoding="utf-8")).get("sgg", {})
    except (OSError, ValueError):
        pass
    for sgg, (nm, reg) in SGG.items():
        try:
            rows = pay_city(key, sgg)
        except RuntimeError as e:  # 한 시군이 실패해도 나머지는 계속, 그 시군은 지난 파일을 그대로 둔다
            print(f"가맹점 {nm} 실패: {e}", file=sys.stderr)
            fails.append(nm)
            if sgg in old_index:
                index[sgg] = old_index[sgg]
            continue
        save(os.path.join(outdir, sgg + ".json"), {"ts": now(), "sgg": sgg, "name": nm, "region": reg, "n": len(rows), "items": rows})
        index[sgg] = [nm, reg, len(rows)]
        print(f"가맹점 {nm}: {len(rows)}곳")
    if index:
        save(os.path.join(outdir, "index.json"), {"ts": now(), "src": "한국조폐공사 통합 가맹점 기본정보(지역사랑상품권)", "sgg": index})
    if fails:
        print("실패한 시군: " + ", ".join(fails), file=sys.stderr)
        if len(fails) == len(SGG):
            sys.exit(1)


def pay_city(key, sgg):
    rows, seen, page = [], set(), 1
    if True:
        while True:
            q = {"serviceKey": key, "page": page, "perPage": 500, "returnType": "JSON",
                 "cond[usage_rgn_cd::EQ]": sgg, "cond[bzmn_stts::EQ]": "01"}
            d = get_json(P + "?" + urllib.parse.urlencode(q, safe="%"))
            data = d.get("data") or []
            for x in data:
                name = (x.get("frcs_nm") or "").strip()
                cat = pay_cat(x.get("ksic_cd"), name)
                if not name or not cat or not x.get("lat"):
                    continue
                k = (x.get("brno") or "") + "|" + name
                if k in seen:  # 카드·모바일·종이 상품권으로 같은 가게가 여러 번 나온다
                    continue
                seen.add(k)
                addr = " ".join(s for s in [(x.get("frcs_addr") or "").strip(), (x.get("frcs_dtl_addr") or "").strip()] if s)
                rows.append([name, cat, round(float(x["lat"]), 5), round(float(x["lot"]), 5),
                             addr.replace("강원특별자치도 ", "").replace("강원 ", ""), (x.get("frcs_rprs_telno") or "").strip()])
            if page * 500 >= int(d.get("matchCount") or 0) or not data:
                break
            page += 1
    return rows


# ───────── 착한가격업소(파일) ─────────
def sync_good(path):
    meta = json.loads(get("https://www.data.go.kr/tcs/dss/selectFileDataDownload.do?" + urllib.parse.urlencode({
        "publicDataPk": "3045247", "publicDataDetailPk": "uddi:0d236000-b33f-41ad-9227-ee0efa3ec6c8",
        "atchFileId": "", "fileDetailSn": "1", "publicDataTyCode": "PR0051"})))
    if not meta.get("status"):
        raise RuntimeError("착한가격업소 파일 정보를 받지 못했어요: " + str(meta.get("error")))
    raw = get(f"https://www.data.go.kr/cmm/cmm/fileDownload.do?atchFileId={meta['atchFileId']}&fileDetailSn={meta['fileDetailSn']}")
    text = None
    for enc in ("utf-8-sig", "cp949"):
        try:
            text = raw.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise RuntimeError("착한가격업소 파일 글자를 읽지 못했어요")
    rows = list(csv.reader(io.StringIO(text)))
    head = [h.strip() for h in rows[0]]
    ix = {h: i for i, h in enumerate(head)}
    if any(h not in ix for h in ["시도", "시군", "업종", "업소명", "주소"]):
        raise RuntimeError("파일 머리줄이 바뀌었어요: " + ",".join(head))
    out = []
    for r in rows[1:]:
        if len(r) < len(head) or not r[ix["시도"]].strip().startswith("강원"):
            continue
        menus = []
        for n in range(1, 10):
            m, p = ix.get(f"메뉴{n}"), ix.get(f"가격{n}")
            if m is None or p is None:
                break
            if r[m].strip():
                menus.append([r[m].strip(), r[p].strip()])
        out.append([r[ix["시군"]].strip(), r[ix["업종"]].strip(), r[ix["업소명"]].strip(), r[ix["주소"]].strip(), menus])
    info = meta.get("dataSetFileDetailInfo") or {}
    save(path, {"ts": now(), "src": "행정안전부 착한가격업소 현황 " + str(info.get("dataNm") or ""), "n": len(out), "items": out})
    print(f"착한가격업소(강원): {len(out)}곳")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--key")
    ap.add_argument("--access")
    ap.add_argument("--budget", type=int, default=900)
    ap.add_argument("--max-min", type=int, default=40)
    ap.add_argument("--pay")
    ap.add_argument("--good")
    a = ap.parse_args()
    if (a.access or a.pay) and not a.key:
        sys.exit("--key 가 필요해요")
    if a.access:
        sync_access(a.key, a.access, a.budget, a.max_min)
    if a.pay:
        sync_pay(a.key, a.pay)
    if a.good:
        sync_good(a.good)
