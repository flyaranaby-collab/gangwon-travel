#!/usr/bin/env node
/* 원격 gmap/kto 다국어 완전일치 사전(pro/app/data/i18n-places-net.js) 병합·검증 도구
 * 사용법:
 *   node tools/i18n_places_net.js merge <번역1.json> [번역2.json ...]
 *   node tools/i18n_places_net.js stats [--remote]
 *   node tools/i18n_places_net.js test
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const APP = path.join(ROOT, "pro", "app");
const I18N_JS = path.join(APP, "data", "i18n.js");
const I18N_P0_JS = path.join(APP, "data", "i18n-p0.js");
const I18N_EXTRA_JS = path.join(APP, "data", "i18n-extra.js");
const I18N_PLACES_JS = path.join(APP, "data", "i18n-places.js");
const I18N_PLACES_NET_JS = path.join(APP, "data", "i18n-places-net.js");
const REMOTE_DATA = [
  "https://raw.githubusercontent.com/flyaranaby-collab/gangwon-travel/main/web/gmap.json",
  "https://raw.githubusercontent.com/flyaranaby-collab/gangwon-travel/main/web/kto.json"
];

const HAS_KO = /[가-힣]/;
const stripTags = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

function loadNetDict() {
  if (!fs.existsSync(I18N_PLACES_NET_JS)) return {};
  const ctx = { I18N_EXACT: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(I18N_PLACES_NET_JS, "utf8"), ctx);
  return ctx.I18N_EXACT || {};
}

function loadAllSandbox() {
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
  for (const f of [I18N_JS, I18N_P0_JS, I18N_EXTRA_JS, I18N_PLACES_JS, I18N_PLACES_NET_JS]) {
    if (fs.existsSync(f)) vm.runInContext(fs.readFileSync(f, "utf8"), sandbox);
  }
  return sandbox;
}

function writeNetFile(dict) {
  const keys = Object.keys(dict).sort((a, b) => a.localeCompare(b, "ko"));
  const lines = [
    "/* 원격 gmap/kto 장소·주소·운영정보 다국어 완전일치 사전 [en, zh, ja]",
    " * data/i18n-places.js 다음에 로드되어 I18N_EXACT 에 병합된다.",
    " * 갱신: node tools/i18n_places_net.js merge <번역.json>",
    " */",
    "if (typeof I18N_EXACT !== \"undefined\") Object.assign(I18N_EXACT, {"
  ];
  for (let idx = 0; idx < keys.length; idx++) {
    const k = keys[idx];
    const comma = idx < keys.length - 1 ? "," : "";
    lines.push("  " + JSON.stringify(k) + ": " + JSON.stringify(dict[k]) + comma);
  }
  lines.push("});");
  lines.push("");
  fs.writeFileSync(I18N_PLACES_NET_JS, lines.join("\n"), "utf8");
  return keys.length;
}

function cmdMerge(files) {
  const replace = files.includes("--replace");
  const realFiles = files.filter(f => f !== "--replace");
  if (!realFiles.length) {
    console.error("병합할 JSON 파일을 지정하세요.");
    process.exit(1);
  }
  const dict = replace ? {} : loadNetDict();
  let added = 0, updated = 0, invalid = 0;
  for (const f of realFiles) {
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
  const total = writeNetFile(dict);
  console.log(`병합 완료: 신규 ${added}, 갱신 ${updated}, 무효 ${invalid}, 전체 ${total}건 -> ${I18N_PLACES_NET_JS}`);
}

async function cmdStats(args) {
  const dict = loadNetDict();
  const keys = Object.keys(dict);
  let enCnt = 0, zhCnt = 0, jaCnt = 0;
  let enKo = 0, zhKo = 0, jaKo = 0;
  const koSamples = [];
  for (const k of keys) {
    const v = dict[k];
    if (!Array.isArray(v) || v.length !== 3) continue;
    if (v[0] && v[0].trim()) { enCnt++; if (HAS_KO.test(v[0])) { enKo++; if (koSamples.length < 10) koSamples.push(["en", k, v[0]]); } }
    if (v[1] && v[1].trim()) { zhCnt++; if (HAS_KO.test(v[1])) { zhKo++; if (koSamples.length < 10) koSamples.push(["zh", k, v[1]]); } }
    if (v[2] && v[2].trim()) { jaCnt++; if (HAS_KO.test(v[2])) { jaKo++; if (koSamples.length < 10) koSamples.push(["ja", k, v[2]]); } }
  }
  console.log("=== i18n-places-net.js 통계 ===");
  console.log(`등록 키: ${keys.length} (en: ${enCnt}, zh: ${zhCnt}, ja: ${jaCnt})`);
  console.log(`번역문 내 한글 잔존: en=${enKo}, zh=${zhKo}, ja=${jaKo}`);
  if (koSamples.length) console.log("한글 잔존 예시:", koSamples);

  if (args.includes("--remote")) {
    const sb = loadAllSandbox();
    const existing = { ...vm.runInContext("I18N_DICT", sb), ...vm.runInContext("I18N_EXACT", sb) };
    const values = new Set();
    for (const url of REMOTE_DATA) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
      const data = await r.json();
      const rows = Array.isArray(data) ? data : (data.items || data.data || data.places || []);
      // gmap의 숙소는 items와 별도 배열이다. 앱이 표시하는 이름·지역·유형도 완전일치 사전에 포함한다.
      if (!Array.isArray(data)) rows.push(...(data.stays || []));
      for (const row of rows) {
        for (const key of ["name", "title", "sig", "tip", "area", "type", "addr1", "firstmenu", "usetime", "usefee", "restdate"]) {
          const v = stripTags(row && row[key]);
          if (v && HAS_KO.test(v)) values.add(v);
        }
      }
    }
    const missing = [...values].filter(v => !existing[v]);
    console.log(`원격 gmap/kto 한국어 후보 ${values.size}건, 병합 후 미등록 잔여 ${missing.length}건`);
    if (missing.length) {
      const at = args.indexOf("--offset"), li = args.indexOf("--limit");
      const offset = at >= 0 ? Math.max(0, Number(args[at + 1]) || 0) : 0;
      const limit = li >= 0 ? Math.max(1, Number(args[li + 1]) || missing.length) : missing.length;
      console.log(args.includes("--all") ? `잔여 전체 ${offset}~${Math.min(offset + limit, missing.length)}:` : "잔여 예시:", args.includes("--all") ? missing.slice(offset, offset + limit) : missing.slice(0, 10));
    }
  }
}

function cmdTest() {
  const sb = loadAllSandbox();
  const samples = [
    "버드나무브루어리",
    "김영애 할머니 순두부 본점",
    "엄지네포장마차 본점",
    "테라로사 커피공장 강릉본점",
    "보헤미안 박이추커피 본점",
    "대관령 하늘목장",
    "소금산 출렁다리",
    "란",
    "노메드",
    "바로방",
    "오그란이(Ograni) 단팥빵",
    "삼교리동치미막국수 양양점",
    "소금빵(초당옥수수크림·명란마요), 강릉감자라떼",
    "강릉에서 가장 큰 실내 놀이 시설이에요. 키즈존은 130cm 미만, 36개월 미만 유아존, 120cm 이상 어드벤처존으로 나뉘어요. 값은 다른 곳보다 높은 편이에요.",
    "석탄카스테라 4,000원~7,000원",
    "강원특별자치도 강릉시 가작로 128-1 (교동)"
  ];
  for (const ko of samples) {
    const out = [];
    for (const lang of ["en", "zh", "ja"]) {
      vm.runInContext(`LANG = ${JSON.stringify(lang)};`, sb);
      out.push(vm.runInContext(`trStr(${JSON.stringify(ko)})`, sb));
    }
    console.log(`${ko} → ${out[0]} | ${out[1]} | ${out[2]}`);
  }
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "merge") cmdMerge(args);
else if (cmd === "stats") cmdStats(args).catch(e => { console.error(e.message); process.exitCode = 1; });
else if (cmd === "test") cmdTest();
else console.log("사용법: node tools/i18n_places_net.js <merge|stats|test>");
