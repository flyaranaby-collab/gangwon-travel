// 새 버전 앱(pro/app)을 웹(GitHub Pages)용으로 만든다. 설치 없이 휴대폰 브라우저로 열고 '홈 화면에 추가'로 앱처럼 쓰게 한다.
// 사용: node tools/pro_web_build.js <앱 폴더 pro/app> <내보낼 폴더 _site/pro>
// - 앱 파일은 그대로 복사한다(APK 안 앱과 같은 파일). 바뀌는 건 index.html 의 머리말(웹 앱 정보·검색 제외)과 아래 새 파일뿐이다.
// - 홈 화면에 추가 정보(app.webmanifest), 아이콘, 아무것도 저장하지 않는 서비스 워커(sw.js: 예전 화면이 남는 일이 없게 항상 인터넷에서 받는다)
const fs = require("fs"), path = require("path");
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error("사용: node tools/pro_web_build.js <앱 폴더> <내보낼 폴더>"); process.exit(1); }
const icons = path.join(__dirname, "pwa-icons");
function copy(a, b) { fs.mkdirSync(b, { recursive: true }); for (const e of fs.readdirSync(a, { withFileTypes: true })) { const s = path.join(a, e.name), d = path.join(b, e.name); e.isDirectory() ? copy(s, d) : fs.copyFileSync(s, d); } }
fs.rmSync(out, { recursive: true, force: true });
copy(src, out);
fs.mkdirSync(path.join(out, "icons"), { recursive: true });
for (const n of ["icon-192.png", "icon-512.png"]) fs.copyFileSync(path.join(icons, n), path.join(out, "icons", n));

fs.writeFileSync(path.join(out, "app.webmanifest"), JSON.stringify({
  name: "강원, do!", short_name: "강원, do!", description: "강원도 여행 장소·코스·시장·맛집 안내", lang: "ko",
  start_url: "./", scope: "./", display: "standalone", orientation: "portrait",
  background_color: "#ffffff", theme_color: "#1D3150",
  icons: [{ src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" }, { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }]
}, null, 2));

// 서비스 워커: 설치 가능 조건만 채운다. 어떤 파일도 저장하지 않고 그대로 인터넷에서 받아 오므로 예전 화면이 남지 않는다.
fs.writeFileSync(path.join(out, "sw.js"), `// 강원, do! 웹 앱: 저장하지 않는 통과형 서비스 워커
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
`);

const p = path.join(out, "index.html");
let html = fs.readFileSync(p, "utf8");
const head = `<meta name="robots" content="noindex"><meta name="theme-color" content="#1D3150"><link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="강원, do!">`;
if (!html.includes("</head>")) throw new Error("index.html 에 </head> 가 없습니다");
html = html.replace("</head>", head + "</head>");
const reg = `<script>if("serviceWorker" in navigator && location.protocol==="https:") addEventListener("load", function(){ navigator.serviceWorker.register("sw.js").catch(function(){}); });</script>`;
html = html.includes("</body>") ? html.replace("</body>", reg + "</body>") : html + reg;
fs.writeFileSync(p, html);
const n = (function count(d) { let c = 0; for (const e of fs.readdirSync(d, { withFileTypes: true })) c += e.isDirectory() ? count(path.join(d, e.name)) : 1; return c; })(out);
console.log(`웹 앱 만들기 완료: ${out} (파일 ${n}개)`);
