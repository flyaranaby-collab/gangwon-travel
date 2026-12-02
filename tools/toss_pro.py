"""Pro 앱(pro/app, 여러 파일)을 앱인토스(토스 미니앱) 묶음 폴더로 바꾼다. pro/app 원본은 건드리지 않고 복사본만 고친다.
예전 웹 수첩용 tools/toss_copy.py 와 같은 토스 검수 기준을 적용한다.
- 밝은 화면만, 손가락 확대 막기, 바깥 글꼴(구글 폰트) 빼기
- 안드로이드 앱 표시(APK_BUILD) 끄고 토스 표시(TOSS_BUILD) 켜기 → 운영자 기능·앱 전용 기능이 켜지지 않음
- 카카오 지도 바깥 스크립트 불러오지 않기(약도로 표시, 장소 검색은 '지도 앱에서 찾기'로)
- 위치는 토스 위치 기능, 앱을 열자마자 위치 권한을 묻지 않기(이미 허용한 경우만 자동)
- 공유는 토스 공유 링크(intoss://), 외부 링크는 토스 방식으로 열기(glue-pro.js)
- 광고 없음(2026-12-02 토스에 올린 v2 부터)
- 오른쪽에 떠 있는 세로 빠른 메뉴(정보·주변·병원)는 홈 본문 안 칩 줄로(토스 검수: 항목을 가리지 않게)
사용: python3 tools/toss_pro.py <pro/app 폴더> <출력 폴더(dist)> <glue-pro.js>
"""
import re, sys, time, shutil, pathlib

src, dst, glue = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])
APP_NAME = "gangwon-note"             # 앱인토스 콘솔에 등록한 앱 이름과 같아야 해요(toss/apps-in-toss.config.ts 의 appName)
fails = []

# 1) 복사(자동 업데이트 목록·시험 파일 제외). ait-bridge.js 는 build-pro.mjs 가 먼저 만들어 두므로 지우지 않는다.
dst.mkdir(parents=True, exist_ok=True)
for item in dst.iterdir():
    if item.name == "ait-bridge.js":
        continue
    shutil.rmtree(item) if item.is_dir() else item.unlink()
for f in src.rglob("*"):
    rel = f.relative_to(src)
    if f.is_dir() or rel.name in ("manifest.json", "version.txt") or rel.name.startswith("_"):
        continue
    out = dst / rel
    out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(f, out)


def patch(path, pairs):
    p = dst / path
    s = p.read_text(encoding="utf-8")
    for old, new, need in pairs:
        if isinstance(old, re.Pattern):
            # 바꿀 글을 그대로 넣는다(문자열로 주면 '\n' 이 진짜 줄바꿈이 되어 토스 공유 스크립트가 깨진다)
            s, n = old.subn(lambda _m, _new=new: _new, s, count=1)
        else:
            n = s.count(old)
            s = s.replace(old, new, 1)
        if need and n == 0:
            fails.append(f"{path}: {str(getattr(old, 'pattern', old))[:60]}")
    p.write_text(s, encoding="utf-8")


# 2) 설정: 토스판 표시, 카카오 키 비우기
patch("js/config.js", [
    ("window.APK_BUILD=true;", "window.APK_BUILD=false;window.TOSS_BUILD=true;", True),
    (re.compile(r'KAKAO_KEY:"[^"]*"'), 'KAKAO_KEY:""', True),
])

# 3) main.js: 토스 규칙(예전 toss_copy.py 와 같은 내용)
patch("js/main.js", [
    (re.compile(r'const KMAP_KEY = window\.KAKAO_KEY \|\| "[^"]*";'), 'const KMAP_KEY = "";', True),
    ('(window.APK_BUILD ? "" : `<div class="ownerline">', '((window.APK_BUILD||window.TOSS_BUILD) ? "" : `<div class="ownerline">', True),
    ('showRev: window.APK_BUILD ? false', 'showRev: (window.APK_BUILD||window.TOSS_BUILD) ? false', True),
    ('function getPos(){\n  return new Promise(ok=>{', 'function getPos(){\n  if (window.TOSS_BUILD && window.AIT_GETPOS) return window.AIT_GETPOS();\n  return new Promise(ok=>{', True),
    ('async function refreshMyPos(){\n  if (MYPOS_BUSY', 'async function refreshMyPos(){\n  if (window.TOSS_BUILD && !(window.AIT_POS_OK && await window.AIT_POS_OK())) return;\n  if (MYPOS_BUSY', True),
    ('    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent) && !window.APK_BUILD){',
     '    if (window.TOSS_BUILD && window.AIT_SHARE){ await window.AIT_SHARE(b.dataset.sharelink); return; }\n    if (navigator.share && /Android|iPhone|iPad/i.test(navigator.userAgent) && !window.APK_BUILD){', True),
    ('🔗 이 장소 링크 복사', '🔗 이 장소 공유하기', False),
    (re.compile(r''' onclick="setTimeout\(\(\)=>\{ if\(!document\.hidden\) location\.href='https://www\.kakaomobility\.com/'; \},1500\)"'''), '', False),
])

# 4) index.html: 밝은 화면·확대 막기·바깥 글꼴 빼기·토스 기능 연결·광고 자리·연결 코드
VER = time.strftime("%Y%m%d%H%M%S")
pre = ('<script>window.TOSS_BUILD=true;window.TOSS_VER="' + VER + '";'
       'document.documentElement.setAttribute("data-theme","light");</script>\n'
       '<script src="./ait-bridge.js"></script>\n'
       '<script>(function(){var A=window.AIT;if(!A)return;'
       'window.AIT_GETPOS=function(){return A.Device.getLocation({accuracy:A.Accuracy.Balanced}).then(function(l){var c=l&&l.coords;return c?{lat:c.latitude,lng:c.longitude,acc:Math.round(c.accuracy||0)}:null;}).catch(function(){return null;});};'
       'window.AIT_POS_OK=function(){try{return A.Device.getLocation.getPermission().then(function(p){return p==="allowed";}).catch(function(){return false;});}catch(e){return Promise.resolve(false);}};'
       'window.AIT_SHARE=function(id){var p=(typeof byId==="function"&&byId(id))||{};return A.Share.createLink({path:"intoss://' + APP_NAME + '?place="+encodeURIComponent(id)}).then(function(link){return A.Share.sendMessage({message:"강원, do! · "+(p.name||"")+"\\n"+link});}).catch(function(){});};'
       '})();</script>\n'
       # 화면 정리(2026-12-02 토스에 올린 v2 와 같음): 운영자 메뉴·자체 뒤로 가기·로고 숨김, 상단 바는 고정하지 않음(토스 상단 바와 겹치지 않게)
       '<style>#apkEntry,[data-apkops],[data-tab="ops"],#tab-ops{display:none!important}#subBack,.pagebar .pbhome,.nu-logo,.rh-pick-top .rh-kick,.rh-pick-top .rh-x{display:none!important}.nu-top{position:static!important;background:transparent!important;border-bottom:0!important;backdrop-filter:none!important;padding:10px 16px 4px!important}body.compact .pagebar{position:static!important;background:transparent!important;border-bottom:0!important;backdrop-filter:none!important;padding:14px 16px 2px!important}body.compact .pagebar b{font-size:20px;font-weight:800}.subbar{position:static!important;background:transparent!important;border-bottom:0!important;backdrop-filter:none!important;padding:14px 16px 2px!important;max-width:960px;margin:0 auto}.subbar b{font-size:20px;font-weight:800}.rh-pick-in{padding-top:14px!important}.rh-pick-top{justify-content:flex-end}'
       # 토스 검수(2026-12): 오른쪽 가장자리에 떠 있는 세로 빠른 메뉴(정보·주변·병원)가 카테고리·추천 카드와 찜 버튼을 가린다 →
       # 떠 있지 않게 홈의 날씨 아래·테마 위에 가로 한 줄 칩으로 바꾼다(옆으로 밀어 보기). 옮기는 일은 glue-pro.js 가 한다.
       '#sideDock{position:static!important;transform:none!important;top:auto!important;bottom:auto!important;right:auto!important;display:block!important;margin:2px 0 10px;touch-action:auto;z-index:auto}'
       '#sideDock[hidden]{display:none!important}'
       '#sideDock .sdhandle{display:none!important}'
       '#sideDock .sdpanel{min-width:0;display:flex;flex-wrap:nowrap;align-items:center;gap:6px;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;border:0;border-radius:0;box-shadow:none;background:transparent;padding:2px 0 6px}'
       '#sideDock .sdpanel::-webkit-scrollbar{display:none}'
       '#sideDock .sdpanel b{flex:0 0 auto;font-size:13px;white-space:nowrap}'
       '#sideDock .sdpanel .sdrow{display:flex;gap:5px;flex:0 0 auto}'
       '#sideDock .sdpanel .chipbtn{flex:0 0 auto;padding:6px 10px;white-space:nowrap}'
       '</style>\n'
       # 새 화면 준비 표시(nu-ready)가 늦어도 3초 뒤에는 본문을 보여 준다(빈 화면 방지, v2 와 같음)
       '<script>setTimeout(function(){document.body.classList.add("nu-ready")},3000)</script>\n')
patch("index.html", [
    (re.compile(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">'), '', False),
    (re.compile(r'<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>'), '', False),
    (re.compile(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"]*">'), '', False),
    (re.compile(r'<html lang="ko">'), '<html lang="ko" data-theme="light">', True),
    (re.compile(r'<meta name="viewport" content="[^"]*">'), '<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover"><meta name="color-scheme" content="light">', True),
    (re.compile(r'<body class="nu">'), '<body class="nu">\n' + pre, True),
    ('</body></html>', '<script src="./glue-pro.js"></script>\n</body></html>', True),
])
shutil.copy2(glue, dst / "glue-pro.js")

# 5) 남은 바깥 스크립트 확인(토스 검수: 묶음 밖 코드 실행 금지)
html = (dst / "index.html").read_text(encoding="utf-8")
ext = re.findall(r'<script[^>]+src="(https?:[^"]+)"', html)
if ext:
    fails.append("바깥 스크립트가 남아 있어요: " + ", ".join(ext))
if fails:
    print("바꾸지 못한 곳:", *fails, sep="\n  ")
    sys.exit(1)
size = sum(f.stat().st_size for f in dst.rglob("*") if f.is_file())
print(f"토스판(Pro) 저장: {dst} · 파일 {sum(1 for f in dst.rglob('*') if f.is_file())}개 · {size/1048576:.1f}MB · 버전 {VER}")
