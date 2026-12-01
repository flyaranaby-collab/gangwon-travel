// 토스판(Pro 앱) 만들기: ① 토스 기능 묶음(ait-bridge.js) ② pro/app 을 토스 규칙에 맞게 바꿔 dist/ 에 저장 → 그다음 `ait build` 가 .ait 로 묶는다
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
await build({ entryPoints: ["src/bridge.js"], bundle: true, minify: true, format: "iife", target: ["es2018"], outfile: "dist/ait-bridge.js", legalComments: "none" });
const py = process.platform === "win32" ? "python" : "python3";
execFileSync(py, ["../tools/toss_pro.py", "../pro/app", "dist", "src/glue-pro.js"], { stdio: "inherit" });
