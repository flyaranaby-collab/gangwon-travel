/* 생활 정보 화면 — 지역화폐 가맹점 · 착한가격업소 · 무장애(휠체어·유모차 대여)
 * 자료: main 브랜치 web/ (GitHub 자동 작업 '생활 정보 업데이트', tools/life_sync.py)
 *   pay/<시군코드>.json { ts, name, region, n, items:[[이름, 분류, 위도, 경도, 주소, 전화]] }
 *   good.json { ts, src, n, items:[[시군, 업종, 이름, 주소, [[메뉴, 가격]]]] }
 *   access.json { ts, src, items:{ id:[이름, 지역id, 위도, 경도, 주소, {항목:설명}, 날짜] } }
 * 진입: 더보기 메뉴(💳 지역화폐 · 💰 착한가격업소), 맛집 탭 줄(💰 착한가격업소 · 💳 지역화폐), 여행 정보(♿ 무장애 대여)
 */
(function(){
  const D = {
    "💳 지역화폐 가맹점":["💳 Local currency shops","💳 地方货币加盟店","💳 地域通貨加盟店"], "💰 착한가격업소":["💰 Good-price shops","💰 平价良心店","💰 良心価格店"],
    "지역화폐":["Local currency","地方货币","地域通貨"], "착한가격업소":["Good-price shops","平价良心店","良心価格店"],
    "강원상품권·시군 지역화폐(카드·모바일·종이)를 쓸 수 있는 가게예요.":["Shops that accept Gangwon gift certificates and city/county local currency (card, mobile, paper).","可使用江原商品券及市郡地方货币（卡、手机、纸质）的店铺。","江原商品券・市郡の地域通貨（カード・モバイル・紙）が使える店です。"],
    "행정안전부와 시·군이 지정한, 값을 올리지 않고 착한 가격을 지키는 가게예요.":["Shops designated by the Ministry of the Interior and local governments for keeping fair prices.","由行政安全部与市郡指定、坚持平价的店铺。","行政安全部と市郡が指定した、良心的な価格を守る店です。"],
    "가까운 순":["Nearest","由近到远","近い順"], "위치를 찾는 중이에요…":["Finding your location…","正在查找您的位置…","現在地を取得中…"],
    "자료를 받는 중…":["Loading…","加载中…","読み込み中…"], "자료를 아직 받지 못했어요. 잠시 뒤 다시 열어 주세요.":["Data isn't ready yet. Please try again shortly.","数据尚未就绪，请稍后再试。","データがまだありません。しばらくしてからお試しください。"],
    "조건에 맞는 가게가 없어요. 거리를 넓혀 보세요.":["No shops match. Try a wider radius.","没有符合条件的店铺，请扩大范围。","条件に合う店がありません。範囲を広げてください。"],
    "조건에 맞는 가게가 없어요.":["No shops match.","没有符合条件的店铺。","条件に合う店がありません。"],
    "♿ 무장애 정보 (한국관광공사)":["♿ Accessibility info (KTO)","♿ 无障碍信息（韩国观光公社）","♿ バリアフリー情報（韓国観光公社）"],
    "휠체어·유모차 대여가 있다고 등록된 곳이에요.":["Places listed with wheelchair or stroller rental.","登记有轮椅·婴儿车租借的地点。","車いす・ベビーカー貸出が登録された場所です。"],
    "기준":["Based on","基准","基準"]
  };
  for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

const LL_SGG = { gangneung:["51150"], sokcho:["51210","51820"], yangyang:["51830"], donghae:["51170","51230"], pyeongchang:["51760"],
  jeongseon:["51770","51750"], chuncheon:["51110"], wonju:["51130"], inje:["51810"], hongcheon:["51720"], hwacheon:["51790"] };
const LL_SGGNAME = { "강릉시":"gangneung","속초시":"sokcho","고성군":"sokcho","양양군":"yangyang","동해시":"donghae","삼척시":"donghae","평창군":"pyeongchang",
  "정선군":"jeongseon","영월군":"jeongseon","춘천시":"chuncheon","원주시":"wonju","인제군":"inje","홍천군":"hongcheon","화천군":"hwacheon" };
const LL_DATA = {}, LL_BUSY = {};
function llGet(name){
  if (LL_DATA[name] !== undefined) return Promise.resolve(LL_DATA[name]);
  if (LL_BUSY[name]) return LL_BUSY[name];
  return LL_BUSY[name] = fetch(GH.raw + name + "?t=" + Math.floor(Date.now()/36e5), { cache:"no-store" })
    .then(r=>r.ok ? r.json() : null).catch(()=>null).then(d=>{ if (d) LL_DATA[name] = d; delete LL_BUSY[name]; return d; });   // 실패는 기억하지 않아 다음에 다시 시도한다
}
// 지금 지역(강원 전체면 내 위치에서 가장 가까운 지역)
function llRegion(pos){
  if (state.region!=="all" && LL_SGG[state.region]) return state.region;
  const p = pos || MYPOS; if (!p) return "gangneung";
  let best = "gangneung", bd = 1e9; Object.keys(LL_SGG).forEach(id=>{ const r = REG[id]; if (r){ const d = kmLine(p, r); if (d < bd){ bd = d; best = id; } } }); return best;
}
const llMap = (n, la, lo) => safeUrl(`https://map.kakao.com/link/map/${encodeURIComponent(n)},${la},${lo}`, "#");
const llTel = t => { const d = String(t||"").replace(/[^\d-]/g, ""); return d.replace(/\D/g,"").length >= 7 ? `<a class="btn ghost" href="${esc(safeUrl("tel:" + d, "#"))}">📞 <span>전화</span></a>` : ""; };

// ───────── 💳 지역화폐 가맹점 ─────────
const LP = { pos:null, src:"", r:1, cat:"전체" };
const LP_CATS = ["전체","음식점","카페·주점","마트·편의점","식료품","주유소","숙박","약국","병원","학원"];
async function lpRows(){
  const reg = llRegion(LP.pos), files = await Promise.all((LL_SGG[reg] || []).map(c=>llGet("pay/" + c + ".json")));
  const ok = files.filter(Boolean);
  if (!ok.length) return { err:true };
  const P = LP.pos;
  let L = [].concat(...ok.map(f=>f.items || [])).map(x=>({ x, d:kmLine(P, { lat:x[2], lng:x[3] }) })).filter(o=>o.d <= LP.r);
  if (LP.cat!=="전체") L = L.filter(o=>o.x[1]===LP.cat);
  L.sort((a,b)=>a.d-b.d);
  return { L, ts:ok[0].ts };
}
async function lpRender(){
  const box = document.getElementById("lpBox"); if (!box) return;
  const head = `<p class="ll-lead">강원상품권·시군 지역화폐(카드·모바일·종이)를 쓸 수 있는 가게예요.</p>
    <div class="nearhead"><span class="meta"><span>기준</span>: ${esc(LP.src || "")}</span>
    <div class="seg" role="group" aria-label="거리">${[1,3,10].map(r=>`<button type="button" data-lpr="${r}" aria-pressed="${r===LP.r}">${r}km</button>`).join("")}</div></div>
    <div class="ll-cats">${LP_CATS.map(c=>`<button type="button" class="chipbtn" data-lpcat="${esc(c)}" aria-pressed="${c===LP.cat}">${esc(c)}</button>`).join("")}</div>`;
  if (!LP.pos){ box.innerHTML = head + `<p class="meta">위치를 찾는 중이에요…</p>`; return; }
  box.innerHTML = head + `<p class="meta">자료를 받는 중…</p>`;
  if (!LP.pos) return;
  const R = await lpRows(); if (!document.getElementById("lpBox") || !LP.pos) return;   // 화면을 닫았거나 다시 여는 중이면 그리지 않는다
  if (R.err){ box.innerHTML = head + `<p class="errline">자료를 아직 받지 못했어요. 잠시 뒤 다시 열어 주세요.</p>`; return; }
  box.innerHTML = head + (R.L.length ? `<p class="meta"><span data-noi18n>${R.L.length}</span>${LANG==="ko" ? "곳" : ""} · <span>가까운 순</span></p><div class="medlist">${R.L.slice(0, 60).map(({x,d})=>`<div class="medrow">
      <div class="medtop"><b data-noi18n>${esc(x[0])}</b><span class="medst unk">${esc(x[1])} · ${medKm(d)}</span></div>
      <div class="meta" data-noi18n>${esc(x[4] || "")}</div>
      <div class="cbar">${llTel(x[5])}<a class="btn ghost" href="${esc(llMap(x[0], x[2], x[3]))}" target="_blank" rel="noopener">🗺️ <span>지도</span></a></div></div>`).join("")}</div>`
      : `<div class="empty">조건에 맞는 가게가 없어요. 거리를 넓혀 보세요.</div>`)
    + `<p class="meta">자료: 한국조폐공사 통합 가맹점 기본정보(${esc(R.ts || "")} 갱신) · 거리는 직선거리 · 결제 가능 여부는 가게에서 한 번 더 확인하세요.</p>`;
}
async function openPay(){
  openSub("💳 지역화폐 가맹점", `<div id="lpBox"></div>`, null);
  try { history.pushState({ gw:"pay", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
  LP.pos = null; lpRender();
  const pos = await getPos();
  if (pos){ LP.pos = pos; LP.src = "내 위치"; setMyPos(pos); }
  else { const c = REG[llRegion()] || REG.gangneung; LP.pos = { lat:c.lat, lng:c.lng }; LP.src = `${c.name} 중심 (위치 권한이 없어 지역 중심으로 찾았어요)`; }
  lpRender();
}

// ───────── 💰 착한가격업소 ─────────
const GD = { kind:"전체" };
async function gdRender(){
  const box = document.getElementById("gdBox"); if (!box) return;
  box.innerHTML = `<p class="meta">자료를 받는 중…</p>`;
  const d = await llGet("good.json"); if (!document.getElementById("gdBox")) return;
  if (!d){ box.innerHTML = `<p class="errline">자료를 아직 받지 못했어요. 잠시 뒤 다시 열어 주세요.</p>`; return; }
  const reg = llRegion();
  const here = (d.items || []).filter(x=>state.region==="all" || LL_SGGNAME[x[0]]===reg);
  const kinds = ["전체", ...new Set(here.map(x=>x[1]).filter(Boolean))];
  if (!kinds.includes(GD.kind)) GD.kind = "전체";
  const L = here.filter(x=>GD.kind==="전체" || x[1]===GD.kind);
  const won = p => /^\d+$/.test(String(p).trim()) ? (+p).toLocaleString("ko-KR") + "원" : String(p);
  box.innerHTML = `<p class="ll-lead">행정안전부와 시·군이 지정한, 값을 올리지 않고 착한 가격을 지키는 가게예요.</p>
    <div class="ll-cats">${kinds.map(k=>`<button type="button" class="chipbtn" data-gdkind="${esc(k)}" aria-pressed="${k===GD.kind}">${esc(k)}<small data-noi18n> ${k==="전체" ? here.length : here.filter(x=>x[1]===k).length}</small></button>`).join("")}</div>
    ${L.length ? `<div class="medlist">${L.map(x=>{ const q = String(x[3]||"").replace(/\s*\(.*\)\s*$/,"");
      return `<div class="medrow"><div class="medtop"><b data-noi18n>${esc(x[2])}</b><span class="medst unk">${esc(x[1])} · ${esc(x[0])}</span></div>
        ${(x[4]||[]).length ? `<div class="ll-menu">${x[4].map(([m,p])=>`<span><span data-noi18n>${esc(m)}</span> <b data-noi18n>${esc(won(p))}</b></span>`).join("")}</div>` : ""}
        <div class="meta" data-noi18n>${esc(x[3] || "")}</div>
        <div class="cbar"><a class="btn ghost" href="${esc(safeUrl("https://map.kakao.com/link/search/" + encodeURIComponent(q), "#"))}" target="_blank" rel="noopener">🗺️ <span>지도</span></a></div></div>`; }).join("")}</div>`
      : `<div class="empty">조건에 맞는 가게가 없어요.</div>`}
    <p class="meta">자료: ${esc(d.src || "행정안전부 착한가격업소 현황")} · 가격은 지정 당시 기준이라 바뀌었을 수 있어요.</p>`;
}
function openGood(){
  openSub("💰 착한가격업소", `<div id="gdBox"></div>`, null);
  try { history.pushState({ gw:"good", tab:state.tab }, "", "#" + state.tab); } catch(_) {}
  gdRender();
}

// ───────── ♿ 무장애(대여) — 여행 정보 안 ─────────
function accHtml(){
  const d = LL_DATA["access.json"];
  if (d === undefined){ if (!LL_BUSY["access.json"]) llGet("access.json").then(x=>{ if (x && typeof rhLiveRefresh==="function") rhLiveRefresh(); }); return ""; }
  const reg = state.region, rent = s => /대여/.test(String(s || ""));
  const L = Object.values(d.items || {}).filter(x=>(reg==="all" || x[1]===reg) && x[5] && (rent(x[5].wheelchair) || rent(x[5].stroller)));
  if (!L.length) return "";
  return `<h4 class="rh-h4">♿ 무장애 정보 (한국관광공사)</h4><p class="li-lead">휠체어·유모차 대여가 있다고 등록된 곳이에요.</p>
    <ul class="li-list">${L.slice(0, 30).map(x=>`<li class="li-item"><div class="li-h"><b data-noi18n>${esc(x[0])}</b></div>
      ${rent(x[5].wheelchair) ? `<p>♿ ${esc(x[5].wheelchair)}</p>` : ""}${rent(x[5].stroller) ? `<p>👶 ${esc(x[5].stroller)}</p>` : ""}${x[5].lactationroom ? `<p>🍼 ${esc(x[5].lactationroom)}</p>` : ""}
      <div class="li-act">${x[2] ? `<a class="chipbtn" href="${esc(llMap(x[0], x[2], x[3]))}" target="_blank" rel="noopener">🗺️ <span>지도</span></a>` : ""}</div></li>`).join("")}</ul>
    <p class="li-foot">${esc(d.src || "")} · ${esc(d.ts || "")}</p>`;
}
if (typeof rhInfoHtml==="function"){
  const _llInfo = rhInfoHtml;
  rhInfoHtml = function(){ return _llInfo() + `<div class="li-wrap">${accHtml()}</div>`; };
}

// ───────── 진입점 ─────────
if (typeof renderMore==="function"){
  const _llMore = renderMore;
  renderMore = function(){ _llMore(); const g = document.querySelector("#tab-more .nu-mgrid"); if (!g || g.querySelector("[data-openpay]")) return;
    g.insertAdjacentHTML("afterbegin", `<button type="button" data-openpay><span aria-hidden="true">💳</span><b>지역화폐</b></button><button type="button" data-opengood><span aria-hidden="true">💰</span><b>착한가격업소</b></button>`); };
}
if (typeof nuFsubHtml==="function"){
  const _llFsub = nuFsubHtml;
  nuFsubHtml = function(){ const h = _llFsub(); return h ? h.replace('<div class="nu-fsubs nu-ftime"', `<div class="nu-fsubs nu-ftime"><button type="button" data-opengood><span aria-hidden="true">💰</span><span>착한가격업소</span></button><button type="button" data-openpay><span aria-hidden="true">💳</span><span>지역화폐</span></button></div><div class="nu-fsubs nu-ftime"`) : h; };
}
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-openpay],[data-opengood],[data-lpr],[data-lpcat],[data-gdkind]"); if (!t) return;
  if (t.hasAttribute("data-openpay")){ openPay(); return; }
  if (t.hasAttribute("data-opengood")){ openGood(); return; }
  if (t.dataset.lpr){ LP.r = +t.dataset.lpr; lpRender(); return; }
  if (t.dataset.lpcat){ LP.cat = t.dataset.lpcat; lpRender(); return; }
  if (t.dataset.gdkind){ GD.kind = t.dataset.gdkind; gdRender(); return; }
});
try { (window.gwRenderSoon || render)(); } catch(_) {}   // 여러 파일이 각자 다시 그리지 않게 한 번으로 묶는다
