"""Pro 앱(pro/app) 자동 업데이트용 파일 목록 만들기.

사용: python3 tools/pro_manifest.py [--root pro/app]
- pro/app/manifest.json : {"v": 버전, "files": {"js/main.js": "<sha256>", ...}}
- pro/app/version.txt   : 버전(YYYYMMDDHHMMSS, UTC)
버전은 'manifest.json·version.txt 를 뺀 pro/app 을 마지막으로 바꾼 커밋 시각'이라
GitHub 의 자동 작업(pro-web.yml)과 APK 빌드가 같은 값을 만든다. 앱(MainActivity)은 이 목록을 받아
앱 안 파일과 지문(sha256)이 다른 파일만 내려받는다.
"""
import argparse, datetime as dt, hashlib, json, pathlib, subprocess, sys

SKIP = {"manifest.json", "version.txt"}


def version(root):
    """pro/app 을 마지막으로 바꾼 커밋 시각(UTC). git 이 없거나 기록이 없으면 지금 시각."""
    try:
        r = subprocess.run(["git", "log", "-1", "--format=%ct", "--", str(root),
                            f":(exclude){root}/manifest.json", f":(exclude){root}/version.txt"],
                           capture_output=True, text=True, check=True)
        ts = int(r.stdout.strip())
    except Exception:
        ts = int(dt.datetime.now(dt.timezone.utc).timestamp())
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y%m%d%H%M%S")


def build(root):
    files = {}
    for f in sorted(root.rglob("*")):
        if not f.is_file(): continue
        rel = f.relative_to(root).as_posix()
        if rel in SKIP: continue
        files[rel] = hashlib.sha256(f.read_bytes()).hexdigest()
    return files


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default="pro/app")
    a = ap.parse_args(argv)
    root = pathlib.Path(a.root)
    if not (root / "index.html").exists():
        print(f"{root}/index.html 이 없습니다", file=sys.stderr); return 2
    v = version(a.root)
    files = build(root)
    (root / "manifest.json").write_text(json.dumps({"v": v, "files": files}, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (root / "version.txt").write_text(v + "\n", encoding="utf-8")
    print(f"버전 {v}, 파일 {len(files)}개")
    return 0


if __name__ == "__main__":
    sys.exit(main())
