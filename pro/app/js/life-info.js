/* 여행 편의·할인 정보 화면 — data/life-info.js(공식 출처로 확인된 것만)를 보여 준다.
 * - 여행 정보(region-home.js rhInfoHtml): 🧳 짐 보관·배송, ♿ 유모차·휠체어 대여
 * - 할인 방법(main.js renderDeals): 🏠 도민·시민 할인, 🎫 디지털 관광주민증·지역 패스
 * - 장소 상세(main.js detailHtml 'p'): 그 장소의 도민·시민 할인
 * 고른 지역 것을 먼저, 나머지 지역은 '다른 지역 보기'로 접어 둔다. 모든 항목에 출처 링크와 확인 날짜를 붙인다.
 */
(function(){
  const D = {
    "🧳 짐 보관·배송":["🧳 Luggage storage & delivery","🧳 行李寄存·配送","🧳 荷物預かり・配送"],
    "♿ 유모차·휠체어 대여":["♿ Stroller & wheelchair rental","♿ 婴儿车·轮椅租借","♿ ベビーカー・車いす貸出"],
    "🎫 디지털 관광주민증·지역 패스":["🎫 Digital tourist resident card & area passes","🎫 数字观光居民证·地区通票","🎫 デジタル観光住民証・地域パス"],
    "🏠 도민·시민 할인":["🏠 Resident discounts","🏠 本地居民优惠","🏠 住民割引"],
    "다른 지역 보기":["Other areas","查看其他地区","他の地域を見る"], "출처":["Source","来源","出典"], "확인":["Checked","确认","確認"],
    "이 지역은 확인된 짐 보관 장소가 아직 없어요. 역 안내소나 관광안내소에 문의해 보세요.":["No verified luggage storage here yet. Ask at the station or a tourist information center.","该地区暂无确认的行李寄存处，请咨询车站或游客中心。","この地域で確認済みの荷物預かりはまだありません。駅や観光案内所にお問い合わせください。"],
    "이 지역은 확인된 대여 정보가 아직 없어요.":["No verified rental info here yet.","该地区暂无确认的租借信息。","この地域で確認済みの貸出情報はまだありません。"],
    "이 지역은 확인된 도민·시민 할인이 아직 없어요.":["No verified resident discounts here yet.","该地区暂无确认的居民优惠。","この地域で確認済みの住民割引はまだありません。"],
    "이 지역은 확인된 패스 정보가 아직 없어요.":["No verified passes here yet.","该地区暂无确认的通票信息。","この地域で確認済みのパスはまだありません。"],
    "요금·조건은 바뀔 수 있어요. 가기 전에 출처에서 확인하세요.":["Prices and terms can change. Check the source before you go.","价格和条件可能变动，出发前请查看来源。","料金・条件は変わることがあります。お出かけ前に出典をご確認ください。"],
    "신분증·주소가 적힌 증빙을 매표소에서 보여 주세요.":["Show ID or proof of address at the ticket office.","请在售票处出示身份证或住址证明。","チケット売り場で身分証・住所の証明を提示してください。"],
    "디지털 관광주민증은 한국관광공사 누리집에서 무료로 발급받아 휴대폰으로 보여 주면 돼요.":["Get the Digital Tourist Resident Card free from the Korea Tourism Organization site and show it on your phone.","数字观光居民证可在韩国观光公社网站免费申领，出示手机即可。","デジタル観光住民証は韓国観光公社のサイトで無料発行し、スマホで提示します。"],
    "관광주민증 발급하기":["Get the tourist resident card","申领观光居民证","観光住民証を発行"],
    "강원 다른 지역":["Elsewhere in Gangwon","江原其他地区","江原道の他の地域"],
    "짐 보관":["Storage","寄存","預かり"], "짐 배송":["Delivery","配送","配送"], "보관함":["Lockers","储物柜","ロッカー"],
    "이 장소 도민·시민 할인":["Resident discount here","此地居民优惠","この場所の住民割引"]
  };
  for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

const LI = () => window.LIFE_INFO || { luggage:[], rental:[], passes:[], resident:[] };
const liHere = it => state.region==="all" || it.region===state.region || (Array.isArray(it.regions) && it.regions.includes(state.region));
const liRegName = id => REG[id] ? REG[id].name : (id==="other" ? "강원 다른 지역" : "");
const liOtherReg = it => Array.isArray(it.regions) ? !it.regions.includes(state.region) : it.region!==state.region;
const liRegOf = it => Array.isArray(it.regions) ? it.regions.map(liRegName).filter(Boolean).join("·") : liRegName(it.region);
function liSrc(it){
  const u = safeUrl(it.source_url, "");
  if (!u || !/^https?:/.test(u)) return it.source_name ? `<span class="li-src"><span>출처</span>: <span>${esc(it.source_name)}</span></span>` : "";
  let host = ""; try { host = new URL(u).hostname; } catch(_) {}
  return `<a class="li-src" href="${esc(u)}" target="_blank" rel="noopener"><span>출처</span>: <span data-noi18n>${esc(it.source_name || host)}</span> ↗</a>`;
}
const liTel = t => { const d = String(t||"").replace(/[^\d-]/g, ""); return d.replace(/\D/g,"").length >= 7 ? `<a class="chipbtn" href="${esc(safeUrl("tel:" + d, "#"))}">📞 <span data-noi18n>${esc(t)}</span></a>` : ""; };
const LI_TYPE = { staffed:"짐 보관", delivery:"짐 배송", locker:"보관함", tourist_center:"관광안내소" };
const liRegTag = it => state.region!=="all" && liOtherReg(it) ? `<small>${esc(liRegOf(it))}</small>` : (state.region==="all" ? `<small>${esc(liRegOf(it))}</small>` : "");
// 고른 지역 → 나머지 지역(접힘)
function liGroup(list, row, emptyMsg){
  const here = list.filter(liHere), rest = ONLY_REGION ? [] : list.filter(x=>!liHere(x));
  const body = here.length ? `<ul class="li-list">${here.map(row).join("")}</ul>` : `<p class="li-empty">${emptyMsg}</p>`;
  return body + (rest.length && state.region!=="all" ? `<details class="li-more"><summary><span>다른 지역 보기</span> <span data-noi18n>(${rest.length})</span></summary><ul class="li-list">${rest.map(row).join("")}</ul></details>` : "");
}
const liFoot = () => `<p class="li-foot"><span>요금·조건은 바뀔 수 있어요. 가기 전에 출처에서 확인하세요.</span> <span>확인</span> <span data-noi18n>${esc(LI().checked || "")}</span></p>`;

function liLuggageHtml(){
  return `<h4 class="rh-h4">🧳 짐 보관·배송</h4>` + liGroup(LI().luggage, x=>`<li class="li-item"><div class="li-h"><b>${esc(x.name)}</b><em>${esc(LI_TYPE[x.type] || "")}</em>${liRegTag(x)}</div>
      ${x.hours ? `<p>🕘 ${esc(x.hours)}</p>` : ""}${x.fee ? `<p>💳 ${esc(x.fee)}</p>` : ""}${x.limits ? `<p>📦 ${esc(x.limits)}</p>` : ""}${x.addr ? `<p data-noi18n>📍 ${esc(x.addr)}</p>` : ""}
      <div class="li-act">${liTel(x.tel)}${liSrc(x)}</div></li>`, "이 지역은 확인된 짐 보관 장소가 아직 없어요. 역 안내소나 관광안내소에 문의해 보세요.");
}
function liRentalHtml(){
  return `<h4 class="rh-h4">♿ 유모차·휠체어 대여</h4>` + liGroup(LI().rental, x=>`<li class="li-item"><div class="li-h"><b>${esc(x.name)}</b><em>${(x.items||[]).map(i=>i==="유모차" ? "👶 유모차" : i==="휠체어" ? "♿ 휠체어" : esc(i)).join(" · ")}</em>${liRegTag(x)}</div>
      ${x.place ? `<p>📍 ${esc(x.place)}</p>` : ""}${x.fee ? `<p>💳 ${esc(x.fee)}</p>` : ""}${x.how ? `<p>ℹ️ ${esc(x.how)}</p>` : ""}${x.hours ? `<p>🕘 ${esc(x.hours)}</p>` : ""}
      <div class="li-act">${liTel(x.tel)}${liSrc(x)}</div></li>`, "이 지역은 확인된 대여 정보가 아직 없어요.");
}
function liPassesHtml(){
  const gen = safeUrl("https://korean.visitkorea.or.kr/dgtourcard/biz/main/main.do", "#");
  return `<section class="li-sec"><h2 class="li-t">🎫 디지털 관광주민증·지역 패스</h2>
    <p class="li-lead"><span>디지털 관광주민증은 한국관광공사 누리집에서 무료로 발급받아 휴대폰으로 보여 주면 돼요.</span> <a class="linkbtn" href="${esc(gen)}" target="_blank" rel="noopener"><span>관광주민증 발급하기</span> ↗</a></p>
    ${liGroup(LI().passes, x=>`<li class="li-item"><div class="li-h"><b>${esc(x.name)}</b><em>${x.kind==="digital_tourist_resident" ? "🎫" : "🎫"}</em>${liRegTag(x)}</div>
      ${(x.benefits||[]).map(b=>`<p>✅ ${esc(b)}</p>`).join("")}${x.price ? `<p>💳 ${esc(x.price)}</p>` : ""}${x.valid ? `<p>📅 ${esc(x.valid)}</p>` : ""}${x.how_to_get ? `<p>ℹ️ ${esc(x.how_to_get)}</p>` : ""}
      <div class="li-act">${liSrc(x)}</div></li>`, "이 지역은 확인된 패스 정보가 아직 없어요.")}
    ${liFoot()}</section>`;
}
function liResRow(x){
  const p = x.app_place_id && typeof byId==="function" ? byId(x.app_place_id) : null;
  return `<li class="li-item"><div class="li-h">${p ? `<button type="button" class="li-pl" data-detail="p:${esc(p.id)}">${esc(x.place)} ›</button>` : `<b>${esc(x.place)}</b>`}<em class="li-dc">${esc(x.discount)}</em>${liRegTag(x)}</div>
    <p>👤 ${esc(x.who)}</p>${x.conditions ? `<p>ℹ️ ${esc(x.conditions)}</p>` : ""}
    <div class="li-act">${liSrc(x)}</div></li>`;
}
function liResidentHtml(){
  return `<section class="li-sec"><h2 class="li-t">🏠 도민·시민 할인</h2>
    <p class="li-lead">신분증·주소가 적힌 증빙을 매표소에서 보여 주세요.</p>
    ${liGroup(LI().resident, liResRow, "이 지역은 확인된 도민·시민 할인이 아직 없어요.")}${liFoot()}</section>`;
}

// ───────── 연결 ─────────
if (typeof rhInfoHtml==="function"){
  const _liInfo = rhInfoHtml;
  rhInfoHtml = function(){ return _liInfo() + `<div class="li-wrap">${liLuggageHtml()}${liRentalHtml()}${liFoot()}</div>`; };
}
const _liDeals = renderDeals;
renderDeals = function(){
  _liDeals();
  const el = document.getElementById("tab-deals"); if (!el) return;
  const box = document.createElement("div"); box.className = "li-deals";
  box.innerHTML = liResidentHtml() + liPassesHtml();
  el.prepend(box);
};
const _liDetail = detailHtml;
detailHtml = function(k, id){
  const d = _liDetail(k, id);
  if (d && k==="p"){
    const L = LI().resident.filter(x=>x.app_place_id===id);
    if (L.length) d.html = `<div class="li-pbox"><b>🏠 <span>이 장소 도민·시민 할인</span></b><ul class="li-list">${L.map(liResRow).join("")}</ul></div>` + d.html;
  }
  return d;
};
try { (window.gwRenderSoon || render)(); } catch(_) {}   // 여러 파일이 각자 다시 그리지 않게 한 번으로 묶는다
