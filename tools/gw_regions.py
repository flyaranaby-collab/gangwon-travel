"""강원 앱 지역 판단을 여러 수집기(뉴스·공연전시·관광안내소)가 같이 쓰는 작은 모듈.
지역 ID 와 코드 표는 docs/region-focus-contract.md 를 따른다.
다른 스크립트에서 쓰려면 (python -I 로 돌려도 되게) 먼저
    sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
를 한 뒤 `from gw_regions import ...` 한다.
"""
import json, os, pathlib, tempfile

REGION_IDS = ["gangneung", "sokcho", "yangyang", "donghae", "pyeongchang", "jeongseon",
              "chuncheon", "wonju", "inje", "hongcheon", "hwacheon"]

# ───────────── 운영자가 고쳐 쓰는 목록 ─────────────
# 앱 지역 → 이 이름이 글(제목·장소·주소)에 나오면 그 지역으로 본다 (시군 이름 + 이름난 곳)
PLACES = {
    "gangneung": ["강릉", "경포", "주문진", "정동진", "안목해변", "안목항", "사천해변", "오죽헌"],
    "sokcho": ["속초", "고성", "설악", "대포항", "영랑호", "청초호", "아바이마을", "화진포", "통일전망대", "송지호"],
    "yangyang": ["양양", "낙산", "하조대", "죽도해변", "인구해변", "서피비치", "남애항"],
    "donghae": ["동해시", "동해항", "동해 ", "삼척", "묵호", "추암", "무릉계곡", "망상해변", "환선굴", "장호항", "도째비골"],
    "pyeongchang": ["평창", "대관령", "봉평", "오대산", "월정사", "진부", "알펜시아", "용평", "발왕산"],
    "jeongseon": ["정선", "영월", "하이원", "고한", "사북", "아우라지", "가리왕산", "청령포", "동강", "별마로"],
    "chuncheon": ["춘천", "남이섬", "소양강", "의암호", "레고랜드", "삼악산", "김유정"],
    "wonju": ["원주", "소금산", "치악산", "뮤지엄산", "간현"],
    "inje": ["인제", "원대리", "자작나무숲", "백담사", "내린천", "방태산"],
    "hongcheon": ["홍천", "비발디", "홍천강", "수타사"],
    "hwacheon": ["화천", "산천어", "파로호", "평화의댐"],
}
# 지역 이름과 헷갈리는 낱말(지역 판단 전에 지운다)
FALSE_HITS = ["동해안", "동해선", "동해바다", "고성능", "원주민", "진부한", "진부하", "인제야", "자인제"]
# 강원이지만 앱 지역이 없는 시군 → "etc"
ETC_TOWNS = ["태백", "횡성", "철원", "양구"]
# ─────────────────────────────────────────────

# 행정 시군 이름(강릉시·고성군 …) → 앱 지역. 시군구명 칸처럼 정확한 값이 올 때 쓴다.
SIGUNGU_NAMES = {
    "강릉": "gangneung", "속초": "sokcho", "고성": "sokcho", "양양": "yangyang", "동해": "donghae", "삼척": "donghae",
    "평창": "pyeongchang", "정선": "jeongseon", "영월": "jeongseon", "춘천": "chuncheon", "원주": "wonju",
    "인제": "inje", "홍천": "hongcheon", "화천": "hwacheon",
    "태백": "etc", "횡성": "etc", "철원": "etc", "양구": "etc",
}


def regions_in_text(text):
    """글에 나오는 시군·명소 이름 → 앱 지역 목록(여러 개일 수 있음, 없으면 [])."""
    t = text or ""
    for w in FALSE_HITS: t = t.replace(w, "")
    t += " "
    return [rid for rid, names in PLACES.items() if any(n in t for n in names)]


def region_of_sigungu(name):
    """'강릉시', '고성군', '강원특별자치도 평창군' 같은 시군 이름 → 앱 지역, 모르면 None."""
    for w in (name or "").split():
        w = w.strip()
        if len(w) >= 2 and w[-1] in "시군": w = w[:-1]
        if w in SIGUNGU_NAMES: return SIGUNGU_NAMES[w]
    return None


def region_of(*texts):
    """시군구명 칸 → 장소·주소 글 순서로 보고 앱 지역 하나를 정한다. 강원 앱 지역이 없으면 'etc'."""
    for t in texts:
        rid = region_of_sigungu(t)
        if rid: return rid
    for t in texts:
        hit = regions_in_text(t)
        if hit: return hit[0]
    return "etc"


def write_atomic(path, obj):
    """임시 파일에 다 쓴 뒤 바꿔 끼워, 중간에 끊겨도 깨진 파일이 남지 않게 한다."""
    p = pathlib.Path(path); p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=str(p.parent), prefix="." + p.name, suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        os.replace(tmp, p)
    except BaseException:
        try: os.unlink(tmp)
        except OSError: pass
        raise
