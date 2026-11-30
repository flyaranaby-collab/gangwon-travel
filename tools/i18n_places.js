#!/usr/bin/env node
/* 장소·숙소·축제·시장·관광공사 다국어(en/zh/ja) 추출·병합·검증 도구
 * 사용법:
 *   node tools/i18n_places.js extract [--out <파일.json>] [--include-done]
 *   node tools/i18n_places.js merge <번역1.json> [번역2.json ...]
 *   node tools/i18n_places.js network [--out <파일.json>]
 *   node tools/i18n_places.js stats
 *   node tools/i18n_places.js test
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const APP = path.join(ROOT, "pro", "app");
const MAIN_JS = path.join(APP, "js", "main.js");
const RH_JS = path.join(APP, "js", "region-home.js");
const I18N_JS = path.join(APP, "data", "i18n.js");
const I18N_P0_JS = path.join(APP, "data", "i18n-p0.js");
const I18N_EXTRA_JS = path.join(APP, "data", "i18n-extra.js");
const I18N_PLACES_JS = path.join(APP, "data", "i18n-places.js");
const REMOTE_DATA = [
  "https://raw.githubusercontent.com/flyaranaby-collab/gangwon-travel/main/web/gmap.json",
  "https://raw.githubusercontent.com/flyaranaby-collab/gangwon-travel/main/web/kto.json"
];

const HAS_KO = /[가-힣]/;

// JS 파일에서 특정 const 배열/객체 리터럴만 안전하게 잘라내 vm 으로 평가한다(네트워크 코드 실행 안 함)
function extractConst(src, name) {
  const re = new RegExp("(?:^|\\n)\\s*const\\s+" + name + "\\s*=\\s*");
  const m = re.exec(src);
  if (!m) return null;
  let i = m.index + m[0].length;
  while (src.slice(i, i + 2) === "/*") {
    i = src.indexOf("*/", i + 2) + 2;
    while (/\s/.test(src[i])) i++;
  }
  const open = src[i];
  const close = open === "[" ? "]" : "}";
  let depth = 0, inStr = false, q = "", esc = false, inLineCmt = false, inBlkCmt = false;
  const start = i;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (inLineCmt) { if (c === "\n") inLineCmt = false; continue; }
    if (inBlkCmt) { if (c === "*" && n === "/") { inBlkCmt = false; i++; } continue; }
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (c === "\\") { esc = true; continue; }
      if (c === q) inStr = false;
      continue;
    }
    if (c === "/" && n === "/") { inLineCmt = true; i++; continue; }
    if (c === "/" && n === "*") { inBlkCmt = true; i++; continue; }
    if (c === '"' || c === "'" || c === "`") { inStr = true; q = c; continue; }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return vm.runInNewContext("(" + src.slice(start, i + 1) + ")");
    }
  }
  return null;
}

// 기존 사전(i18n.js + i18n-p0.js + i18n-extra.js)을 샌드박스에서 불러 키 집합을 얻는다
function loadExistingDict() {
  const sandbox = {
    window: {},
    location: { search: "" },
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { documentElement: {}, body: {}, querySelectorAll: () => [], addEventListener: () => {} },
    MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    URLSearchParams
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(I18N_JS, "utf8"), sandbox);
  if (fs.existsSync(I18N_P0_JS)) vm.runInContext(fs.readFileSync(I18N_P0_JS, "utf8"), sandbox);
  if (fs.existsSync(I18N_EXTRA_JS)) vm.runInContext(fs.readFileSync(I18N_EXTRA_JS, "utf8"), sandbox);
  return vm.runInContext("I18N_DICT", sandbox);
}

// 기존 pro/app/data/i18n-places.js 의 I18N_EXACT 를 읽는다(없으면 빈 객체)
function loadPlacesDict() {
  if (!fs.existsSync(I18N_PLACES_JS)) return {};
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(I18N_PLACES_JS, "utf8"), ctx);
  return vm.runInContext("typeof I18N_EXACT !== 'undefined' ? I18N_EXACT : {}", ctx);
}

// main.js 의 축약 이름·텍스트 정리 규칙과 동일하게 맞춘다
const shortName = n => String(n || "").split(" · ")[0].replace(/\s*\(.*\)$/, "").trim();
const nuShortName = n => String(n || "").split(" · ")[0].replace(/\s*\(.*?\)\s*/g, "").trim();
const stripTags = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
const ktoShort = t => t && t.length > 60 ? t.slice(0, 58) + "…" : t;
const inGangwon = (lat, lng) => lat > 36.9 && lat < 38.65 && lng > 127.0 && lng < 129.45;
const shopOk = t => /시장|장터|오일장|5일장|고개|상회|건어물|약과|한과|특산|로컬|공방|기념품|아울렛|면세|양조|와이너리|치즈|초콜릿|커피|빵|떡|황태|젓갈|수산|어시장|농원|농장/.test(t)
  && !/마트|편의점|이마트|GS25|CU|세븐일레븐|다이소|안경|의료기|복권/.test(t);

// main.js 와 region-home.js 에서 UI에 표시되는 모든 한국어 문자열을 추출한다
function extractAllStrings() {
  const mainSrc = fs.readFileSync(MAIN_JS, "utf8");
  const rhSrc = fs.readFileSync(RH_JS, "utf8");
  const PLACES = extractConst(mainSrc, "PLACES") || [];
  const LODGING = extractConst(mainSrc, "LODGING") || [];
  const FESTIVALS = extractConst(mainSrc, "FESTIVALS") || [];
  const KTO = extractConst(mainSrc, "KTO_SNAPSHOT") || [];
  const MARKETS = extractConst(rhSrc, "MARKETS") || [];
  const MARKET_SHOPS = extractConst(rhSrc, "MARKET_SHOPS") || {};

  const existingDict = loadExistingDict();
  const existing = new Set(Object.keys(existingDict));

  // 항목별로 분류하되 중복은 최초 분류에 귀속시켜 전체 고유 목록도 함께 반환
  const byCat = {
    place_name: new Set(),
    place_area: new Set(),
    place_sig: new Set(),
    place_tip: new Set(),
    place_hours: new Set(),
    place_fee: new Set(),
    place_closedNote: new Set(),
    place_tags: new Set(),
    lodging_name: new Set(),
    lodging_other: new Set(),
    festival_name: new Set(),
    festival_when: new Set(),
    festival_desc: new Set(),
    market_name: new Set(),
    market_other: new Set(),
    market_shop: new Set(),
    kto_title: new Set(),
    kto_menu: new Set(),
    kto_hours: new Set(),
    kto_fee: new Set(),
    kto_rest: new Set()
  };

  const allRaw = new Set();
  const skippedExisting = new Set();
  const seen = new Set();

  function add(cat, val) {
    if (typeof val !== "string") return;
    const t = val.trim();
    if (!t || !HAS_KO.test(t)) return;
    allRaw.add(t);
    if (existing.has(t)) { skippedExisting.add(t); return; }
    if (seen.has(t)) return;
    seen.add(t);
    byCat[cat].add(t);
  }

  function addName(cat, name) {
    if (!name) return;
    add(cat, name);
    add(cat, shortName(name));
    add(cat, nuShortName(name));
    const left = String(name).split(" · ")[0].trim();
    if (left) add(cat, left);
  }

  for (const p of PLACES) {
    addName("place_name", p.name);
    add("place_area", p.area);
    add("place_area", p.cat);
    add("place_sig", p.sig);
    add("place_tip", p.tip);
    add("place_hours", p.hours);
    add("place_fee", p.fee);
    add("place_closedNote", p.closedNote);
    if (Array.isArray(p.tags)) p.tags.forEach(t => add("place_tags", t));
  }

  for (const l of LODGING) {
    addName("lodging_name", l.name);
    ["type", "area", "price", "why", "tip"].forEach(k => add("lodging_other", l[k]));
  }

  for (const f of FESTIVALS) {
    add("festival_name", f.name);
    add("festival_when", f.when);
    add("festival_desc", f.desc);
  }

  for (const m of MARKETS) {
    addName("market_name", m.name);
    add("market_other", m.type);
    add("market_other", m.closed);
    if (Array.isArray(m.foods)) m.foods.forEach(x => add("market_other", x));
  }

  for (const arr of Object.values(MARKET_SHOPS)) {
    for (const s of arr) {
      addName("market_shop", s.name);
      ["cat", "menu", "tip"].forEach(k => add("market_shop", s[k]));
    }
  }

  // KTO_SNAPSHOT: 앱의 mergeKto 조건(강원 좌표 + 쇼핑 필터)을 통과해 실제로 노출되는 항목
  for (const it of KTO) {
    if (String(it.contenttypeid) === "38" && !shopOk(String(it.title || ""))) continue;
    if (!inGangwon(+it.mapy, +it.mapx)) continue;
    const title = stripTags(it.title);
    addName("kto_title", title);
    const fm = stripTags(it.firstmenu);
    if (fm) add("kto_menu", fm);
    const ut = ktoShort(stripTags(it.usetime));
    if (ut) add("kto_hours", ut);
    const uf = ktoShort(stripTags(it.usefee));
    if (uf) add("kto_fee", uf);
    const rest = stripTags(it.restdate);
    if (rest && !/연중무휴|없음/.test(rest)) add("kto_rest", rest.slice(0, 60));
  }

  return {
    counts: {
      PLACES: PLACES.length,
      LODGING: LODGING.length,
      FESTIVALS: FESTIVALS.length,
      MARKETS: MARKETS.length,
      MARKET_SHOPS: Object.values(MARKET_SHOPS).reduce((a, b) => a + b.length, 0),
      KTO_SNAPSHOT: KTO.length
    },
    allRaw,
    skippedExisting,
    needed: seen,
    byCat
  };
}

// i18n-places.js 파일 저장 (classic script, i18n.js 다음에 로드)
function writePlacesFile(dict) {
  const keys = Object.keys(dict).sort((a, b) => a.localeCompare(b, "ko"));
  const lines = [
    "/* 장소·숙소·축제·시장·관광공사 다국어 완전일치 사전 [en, zh, ja]",
    " * data/i18n.js 다음에 로드된다. I18N_DICT 의 조각 정규식에는 넣지 않고 정확 일치만 조회한다.",
    " * 갱신: node tools/i18n_places.js merge <번역.json>",
    " */",
    "const I18N_EXACT = {"
  ];
  for (let idx = 0; idx < keys.length; idx++) {
    const k = keys[idx];
    const comma = idx < keys.length - 1 ? "," : "";
    lines.push("  " + JSON.stringify(k) + ": " + JSON.stringify(dict[k]) + comma);
  }
  lines.push("};");
  lines.push("// i18n-extra.js 템플릿 래퍼보다 먼저 I18N_EXACT 완전일치를 조회한다(예: '{place}와 가까워요.' 오매칭 방지)");
  lines.push("if (typeof trStr === \"function\" && typeof LANG_IDX === \"object\") {");
  lines.push("  const _trPrev = trStr;");
  lines.push("  trStr = function(s){");
  lines.push("    if (LANG===\"ko\" || !s || !/[가-힣]/.test(s)) return s;");
  lines.push("    const tk = s.trim();");
  lines.push("    if (Object.prototype.hasOwnProperty.call(I18N_EXACT, tk)) {");
  lines.push("      const v = I18N_EXACT[tk][LANG_IDX[LANG]];");
  lines.push("      return tk.length === s.length ? v : s.replace(tk, () => v);");
  lines.push("    }");
  lines.push("    return _trPrev(s);");
  lines.push("  };");
  lines.push("}");
  lines.push("");
  fs.writeFileSync(I18N_PLACES_JS, lines.join("\n"), "utf8");
  return keys.length;
}

function cmdExtract(args) {
  const res = extractAllStrings();
  const done = loadPlacesDict();
  const includeDone = args.includes("--include-done");
  const outIdx = args.indexOf("--out");
  const outPath = outIdx >= 0 ? args[outIdx + 1] : null;

  console.log("=== 추출 요약 ===");
  console.log("원본 항목 수:", res.counts);
  console.log("추출된 고유 한국어 문자열(전체):", res.allRaw.size);
  console.log("기존 I18N_DICT(+p0+extra)에 이미 있음:", res.skippedExisting.size);
  console.log("번역 대상(신규 필요):", res.needed.size);

  const outObj = {};
  let missingTotal = 0;
  for (const [cat, set] of Object.entries(res.byCat)) {
    const list = [...set].filter(k => includeDone || !done[k]);
    missingTotal += list.length;
    console.log(`  ${cat.padEnd(18)} 전체 ${String(set.size).padStart(4)} | 미번역 ${String(list.length).padStart(4)}`);
    if (outPath) outObj[cat] = list;
  }
  console.log("미번역 합계:", missingTotal);

  if (outPath) {
    fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(outObj, null, 2), "utf8");
    console.log("작업 목록 저장:", outPath);
  }
}

function cmdMerge(files) {
  if (!files.length) {
    console.error("병합할 JSON 파일을 지정하세요.");
    process.exit(1);
  }
  const dict = loadPlacesDict();
  let added = 0, updated = 0, invalid = 0;
  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const [k, v] of Object.entries(data)) {
      if (!Array.isArray(v) || v.length !== 3 || v.some(x => typeof x !== "string" || !x.trim())) {
        invalid++;
        continue;
      }
      const key = k.trim();
      const val = v.map(x => x.trim());
      if (dict[key]) updated++;
      else added++;
      dict[key] = val;
    }
  }
  const total = writePlacesFile(dict);
  console.log(`병합 완료: 신규 ${added}, 갱신 ${updated}, 무효 ${invalid}, 전체 ${total}건 -> ${I18N_PLACES_JS}`);
}

// 주간 Google Maps·관광공사 원본에서 앱에 노출될 이름/설명 후보를 따로 뽑는다.
// 번역은 검수 후 merge에 넘긴다. 원격 원본을 사전에 자동 반영하지 않는다.
async function cmdNetwork(args) {
  const existing = { ...loadExistingDict(), ...loadPlacesDict() };
  const values = new Set();
  for (const url of REMOTE_DATA) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    const data = await r.json();
    const rows = Array.isArray(data) ? data : (data.items || data.data || data.places || []);
    for (const row of rows) {
      for (const key of ["name", "title", "sig", "tip", "area", "addr1", "firstmenu", "usetime", "usefee", "restdate"]) {
        const v = stripTags(row && row[key]);
        if (v && HAS_KO.test(v)) values.add(v);
      }
    }
  }
  const missing = [...values].filter(v => !existing[v]).sort((a, b) => a.localeCompare(b, "ko"));
  const outIdx = args.indexOf("--out"), out = outIdx >= 0 ? args[outIdx + 1] : null;
  if (out) fs.writeFileSync(path.resolve(out), JSON.stringify(missing, null, 2), "utf8");
  console.log(`원격 gmap/kto 한국어 후보 ${values.size}건, 사전 미등록 ${missing.length}건`);
  if (out) console.log("작업 목록 저장:", out);
  else missing.forEach(v => console.log(v));
}

function cmdStats() {
  const res = extractAllStrings();
  const done = loadPlacesDict();
  const keys = Object.keys(done);
  let enCnt = 0, zhCnt = 0, jaCnt = 0;
  let enKo = 0, zhKo = 0, jaKo = 0;
  const koSamples = [];

  for (const k of keys) {
    const v = done[k];
    if (!Array.isArray(v) || v.length !== 3) continue;
    if (v[0] && v[0].trim()) { enCnt++; if (HAS_KO.test(v[0])) { enKo++; if (koSamples.length < 10) koSamples.push(["en", k, v[0]]); } }
    if (v[1] && v[1].trim()) { zhCnt++; if (HAS_KO.test(v[1])) { zhKo++; if (koSamples.length < 10) koSamples.push(["zh", k, v[1]]); } }
    if (v[2] && v[2].trim()) { jaCnt++; if (HAS_KO.test(v[2])) { jaKo++; if (koSamples.length < 10) koSamples.push(["ja", k, v[2]]); } }
  }

  let missing = 0;
  let coreTotal = 0, coreDone = 0;
  let ktoTotal = 0, ktoDone = 0;
  for (const [cat, set] of Object.entries(res.byCat)) {
    const isKto = cat.startsWith("kto_");
    for (const s of set) {
      if (isKto) { ktoTotal++; if (done[s]) ktoDone++; }
      else { coreTotal++; if (done[s]) coreDone++; }
      if (!done[s]) missing++;
    }
  }

  console.log("=== 번역 통계 ===");
  console.log(`추출된 고유 문자열: ${res.allRaw.size} (기존 사전 ${res.skippedExisting.size} / 신규 대상 ${res.needed.size})`);
  console.log(`  - 핵심 데이터(PLACES/LODGING/FESTIVALS/MARKETS/MARKET_SHOPS): ${coreDone}/${coreTotal}`);
  console.log(`  - 관광공사(KTO_SNAPSHOT): ${ktoDone}/${ktoTotal}`);
  console.log(`I18N_EXACT 등록 키: ${keys.length} (en: ${enCnt}, zh: ${zhCnt}, ja: ${jaCnt})`);
  console.log(`미번역 잔여: ${missing}`);
  console.log(`번역문 내 한글 잔존: en=${enKo}, zh=${zhKo}, ja=${jaKo}`);
  if (koSamples.length) console.log("한글 잔존 예시:", koSamples);
}

function cmdTest() {
  const sandbox = {
    window: {},
    location: { search: "" },
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { documentElement: {}, body: {}, querySelectorAll: () => [], addEventListener: () => {} },
    MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
    NodeFilter: { SHOW_TEXT: 4, FILTER_REJECT: 2, FILTER_ACCEPT: 1 },
    URLSearchParams,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(I18N_JS, "utf8"), sandbox);
  if (fs.existsSync(I18N_P0_JS)) vm.runInContext(fs.readFileSync(I18N_P0_JS, "utf8"), sandbox);
  if (fs.existsSync(I18N_EXTRA_JS)) vm.runInContext(fs.readFileSync(I18N_EXTRA_JS, "utf8"), sandbox);
  if (fs.existsSync(I18N_PLACES_JS)) vm.runInContext(fs.readFileSync(I18N_PLACES_JS, "utf8"), sandbox);

  const mainSrc = fs.readFileSync(MAIN_JS, "utf8");
  const PLACES = extractConst(mainSrc, "PLACES") || [];
  const findBy = fn => PLACES.find(fn);

  const pEomji = findBy(p => p.name.includes("엄지네포장마차"));
  const pJungang = findBy(p => p.name.includes("강릉중앙시장"));
  const pJangkal = findBy(p => p.name === "장가네칼국수") || findBy(p => /장칼국수/.test(String(p.sig || "")));
  const pBakery = findBy(p => p.name === "강릉빵다방 본점") || findBy(p => /빵다방|베이커리/.test(p.name));
  const pSundubu = findBy(p => p.name === "진솔할머니순두부") || findBy(p => /할머니순두부|순두부/.test(p.name));
  const pCafe = findBy(p => p.name === "보헤미안 박이추 커피 경포점") || findBy(p => p.cat === "카페" && p.tip);
  const pSpot = findBy(p => p.name === "어촌횟집 (남애항)") || findBy(p => p.cat === "맛집" && p.sig && p.tip);

  const samples = [
    ["1. [이름] 엄지네포장마차", pEomji ? pEomji.name : "엄지네포장마차 (본점)"],
    ["2. [이름] 강릉중앙시장(전체)", pJungang ? pJungang.name : "강릉중앙시장 · 월화거리"],
    ["3. [축약] 강릉중앙시장", "강릉중앙시장"],
    ["4. [장칼국수 이름]", pJangkal ? pJangkal.name : "장가네칼국수"],
    ["5. [장칼국수 대표메뉴]", pJangkal ? pJangkal.sig : ""],
    ["6. [장칼국수 팁]", pJangkal ? pJangkal.tip : ""],
    ["7. [빵집 이름]", pBakery ? pBakery.name : "강릉빵다방 본점"],
    ["8. [빵집 대표메뉴]", pBakery ? pBakery.sig : ""],
    ["9. [빵집 팁]", pBakery ? pBakery.tip : ""],
    ["10. [순두부 이름]", pSundubu ? pSundubu.name : "진솔할머니순두부"],
    ["11. [순두부 대표메뉴]", pSundubu ? pSundubu.sig : ""],
    ["12. [순두부 팁]", pSundubu ? pSundubu.tip : ""],
    ["13. [카페 이름]", pCafe ? pCafe.name : ""],
    ["14. [카페 팁]", pCafe ? pCafe.tip : ""],
    ["15. [맛집 팁]", pSpot ? pSpot.tip : ""],
    // 사전에 없는 미등록 문자열 3종(로마자 폴백 및 혼합 가드 확인)
    ["F1. [미등록 폴백 1]", "바다별회센터 (별관)"],
    ["F2. [미등록 폴백 2]", "솔향기감자옹심이"],
    ["F3. [미등록 폴백 3]", "구름언덕펜션카페"]
  ].filter(x => x[1]);

  for (const [label, ko] of samples) {
    console.log(`\n${label}: ${ko}`);
    for (const lang of ["en", "zh", "ja"]) {
      vm.runInContext(`LANG = ${JSON.stringify(lang)};`, sandbox);
      const out = vm.runInContext(`trStr(${JSON.stringify(ko)})`, sandbox);
      console.log(`  [${lang}] ${out}`);
    }
  }
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "extract") cmdExtract(args);
else if (cmd === "merge") cmdMerge(args);
else if (cmd === "network") cmdNetwork(args).catch(e => { console.error(e.message); process.exitCode = 1; });
else if (cmd === "stats") cmdStats();
else if (cmd === "test") cmdTest();
else {
  console.log("사용법: node tools/i18n_places.js <extract|merge|network|stats|test>");
}
