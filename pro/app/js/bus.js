/* 시내버스 길찾기 — 1단계: 목적지를 고르면 카카오맵·네이버지도의 '대중교통 경로'로 바로 연다.
 * 환승 버스·배차·도착 예정·버스 현재 위치는 그 지도 앱의 대중교통 경로 화면에서 확인한다.
 * (2단계: 국토교통부 TAGO 버스 도착·위치·노선 API + ODsay 환승 경로를 앱 안 화면으로 — 키 신청 후)
 * main.js · new-ui.js 다음에 읽는다. 쓰는 전역: PLACES, STARTS, REG, state, MYPOS, getPos, setMyPos, openSub, esc, kmLine, medKm, byId, HIDDEN
 * 확인: 2026-11-30 map.kakao.com/link/by/traffic/… → target=traffic(대중교통)으로 열림
 */
(function(){
  const D = {
    "버스 길찾기":["Bus directions","公交路线","バス経路"], "버스로 가기":["Go by bus","乘公交前往","バスで行く"],
    "출발":["From","出发","出発"], "도착":["To","到达","到着"], "📍 지금 내 위치":["📍 My location","📍 我的位置","📍 現在地"],
    "어디로 갈까요? (장소 이름)":["Where to? (place name)","去哪里？（地点名称）","どこへ？（スポット名）"],
    "카카오맵에서 버스 경로 보기":["Bus route in KakaoMap","在KakaoMap查看公交路线","カカオマップでバス経路"],
    "네이버지도에서 버스 경로 보기":["Bus route in NAVER Map","在NAVER地图查看公交路线","NAVER地図でバス経路"],
    "버스 번호·환승·도착 예정 시간·버스 현재 위치는 지도 앱의 대중교통 경로 화면에서 바로 볼 수 있어요.":["Bus numbers, transfers, arrival times and live bus locations are shown in the map app's transit route.","公交线路、换乘、预计到达时间和车辆实时位置可在地图应用的公交路线中查看。","バス番号・乗換・到着予定・バスの現在地は地図アプリの経路画面で確認できます。"],
    "내 위치를 찾는 중이에요…":["Finding your location…","正在查找您的位置…","現在地を取得中…"],
    "위치를 못 찾았어요. 출발지를 골라 주세요.":["Couldn't get your location. Please pick a starting point.","无法获取位置，请选择出发地。","現在地を取得できません。出発地を選んでください。"],
    "목적지를 골라 주세요":["Choose a destination","请选择目的地","目的地を選んでください"], "바꾸기":["Change","更改","変更"],
    "역·터미널":["Stations & terminals","车站·客运站","駅・ターミナル"], "직선거리":["Straight-line","直线距离","直線距離"],
    "걸어서 가기 좋은 거리예요":["Close enough to walk","步行即可到达","徒歩圏内です"]
  };
  for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

const BUS = { from:"me", to:null, q:"", locating:false, failed:false };
const busName = p => String(p.name).split(" · ")[0].trim();
const busPt = id => STARTS.find(s=>s.id===id) || byId(id);
const busOk = p => !!p && typeof p.lat==="number" && typeof p.lng==="number" && !!p.lat && !!p.lng;
function busFromPt(){
  if (BUS.from==="me") return MYPOS ? { name:"내 위치", lat:MYPOS.lat, lng:MYPOS.lng } : null;
  return busPt(BUS.from) || null;
}
function busKakao(a, b){
  const seg = p => `${encodeURIComponent(busName(p))},${p.lat},${p.lng}`;
  return busOk(a) ? `https://map.kakao.com/link/by/traffic/${seg(a)}/${seg(b)}` : `https://map.kakao.com/link/to/${seg(b)}`;
}
function busNaver(a, b){
  const seg = p => `${p.lng},${p.lat},${encodeURIComponent(busName(p))},,`;
  return `https://map.naver.com/p/directions/${busOk(a) ? seg(a) : "-"}/${seg(b)}/-/transit`;
}
function busStarts(){
  const here = STARTS.filter(s=>state.region==="all" || s.region===state.region);
  return here.length ? here : STARTS;
}
function busResults(){
  const q = BUS.q.trim().toLowerCase();
  const pool = PLACES.filter(p=>busOk(p) && !HIDDEN.has(p.id) && (state.region==="all" || p.region===state.region));
  if (!q){ const sights = pool.filter(p=>!["맛집","카페","숙소"].includes(p.cat)); return (typeof nuSorted==="function" ? nuSorted(sights) : sights).slice(0, 8); }
  const hit = s => String(s||"").toLowerCase().includes(q);
  const st = STARTS.filter(s=>hit(s.name)).map(s=>Object.assign({ _st:true }, s));
  return st.concat(pool.filter(p=>hit(p.name) || hit(p.area) || (p.tags||[]).some(hit))).slice(0, 12);
}
function busResHtml(){
  const L = busResults();
  return L.map(p=>`<button type="button" class="bus-ri" data-busto="${esc(p.id)}"><span class="bus-re" aria-hidden="true">${p._st ? "🚉" : (typeof catEmoji==="function" ? catEmoji(p.cat) : "📍")}</span><b>${esc(p.name)}</b><small>${p._st ? "역·터미널" : esc(p.cat || "")}${p.area ? " · " + esc(p.area) : ""}</small></button>`).join("")
    || `<div class="nu-empty">조건에 맞는 장소가 없어요.</div>`;
}
function busHtml(){
  const to = BUS.to && busPt(BUS.to), from = busFromPt();
  const fromSel = `<select id="busFrom" aria-label="출발">
      <option value="me"${BUS.from==="me" ? " selected" : ""}>📍 지금 내 위치</option>
      <optgroup label="역·터미널">${busStarts().map(s=>`<option value="${esc(s.id)}"${BUS.from===s.id ? " selected" : ""}>${esc(s.name)}</option>`).join("")}</optgroup></select>`;
  const locNote = BUS.from==="me" && !MYPOS ? `<p class="bus-note">${BUS.failed ? "위치를 못 찾았어요. 출발지를 골라 주세요." : "내 위치를 찾는 중이에요…"}</p>` : "";
  let result = "";
  if (to){
    const km = busOk(from) && busOk(to) ? kmLine(from, to) : null;
    result = `<div class="bus-go">
      <div class="bus-sum"><b>${esc(from ? busName(from) : "📍 지금 내 위치")}</b><span aria-hidden="true">→</span><b>${esc(to.name)}</b></div>
      ${km != null ? `<p class="bus-km"><span>직선거리</span> <span data-noi18n>${esc(medKm(km))}</span>${km < 1 ? ` · <span>걸어서 가기 좋은 거리예요</span>` : ""}</p>` : ""}
      <a class="nu-b bus-kakao" href="${esc(safeUrl(busKakao(from, to), "#"))}" target="_blank" rel="noopener">🚌 <span>카카오맵에서 버스 경로 보기</span></a>
      <a class="nu-b bus-naver" href="${esc(safeUrl(busNaver(from, to), "#"))}" target="_blank" rel="noopener">🚌 <span>네이버지도에서 버스 경로 보기</span></a>
      <p class="bus-note">버스 번호·환승·도착 예정 시간·버스 현재 위치는 지도 앱의 대중교통 경로 화면에서 바로 볼 수 있어요.</p>
    </div>`;
  }
  return `<div class="bus">
    <div class="bus-f"><span class="bus-l">출발</span>${fromSel}</div>${locNote}
    <div class="bus-f"><span class="bus-l">도착</span>${to
      ? `<div class="bus-to"><b>${esc(to.name)}</b><button type="button" class="bus-chg" data-busclr>바꾸기</button></div>`
      : `<input id="busQ" type="search" placeholder="어디로 갈까요? (장소 이름)" value="${esc(BUS.q)}" autocomplete="off" enterkeyhint="search">`}</div>
    ${to ? result : `<p class="bus-h">목적지를 골라 주세요</p><div class="bus-res" id="busRes">${busResHtml()}</div>`}
  </div>`;
}
function busRender(){ const b = document.getElementById("busBox"); if (b) b.innerHTML = busHtml(); }
function busLocate(){
  if (MYPOS || BUS.locating) return;
  BUS.locating = true; BUS.failed = false;
  getPos().then(p=>{ BUS.locating = false; if (p) setMyPos(p); else BUS.failed = true; busRender(); });
}
// 버스 길찾기 화면 열기(목적지를 미리 넣을 수 있다)
function openBus(toId){
  BUS.to = toId || null; BUS.q = "";
  openSub("버스 길찾기", `<div id="busBox">${busHtml()}</div>`, null);
  try { history.pushState({ gw:"bus", tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
  if (BUS.from==="me") busLocate();
}
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-bus],[data-busto],[data-busclr]"); if (!t) return;
  if (t.hasAttribute("data-bus")){ e.preventDefault(); openBus(t.dataset.bus || null); return; }
  if (t.dataset.busto){ BUS.to = t.dataset.busto; busRender(); const sp = document.getElementById("subPage"); if (sp) sp.scrollTop = 0; return; }
  if (t.hasAttribute("data-busclr")){ BUS.to = null; busRender(); setTimeout(()=>document.getElementById("busQ")?.focus(), 0); return; }
});
document.addEventListener("input", e=>{ if (e.target.id!=="busQ") return; BUS.q = e.target.value; const r = document.getElementById("busRes"); if (r) r.innerHTML = busResHtml(); });
document.addEventListener("change", e=>{ if (e.target.id!=="busFrom") return; BUS.from = e.target.value; if (BUS.from==="me") busLocate(); busRender(); });

// ───────── 진입점: 장소 상세 '바로 길찾기' 옆 · 교통 화면 맨 위 · 홈 빠른 메뉴 · 지도 장소 카드 ─────────
const _busDetailHtml = detailHtml;
detailHtml = function(k, id){
  const d = _busDetailHtml(k, id);
  if (d && k==="p" && busOk(byId(id))){
    const btn = `<button type="button" class="bus-dbtn" data-bus="${esc(id)}">🚌 <span>버스로 가기</span></button>`;
    d.html = /바로 길찾기[\s\S]*?<\/nav>/.test(d.html) ? d.html.replace(/(바로 길찾기[\s\S]*?<\/nav>)/, "$1" + btn) : d.html + btn;
  }
  return d;
};
const _busTransit = renderTransitTab;
renderTransitTab = function(){
  _busTransit();
  const el = document.getElementById("tab-transit"); if (!el) return;
  const c = document.createElement("button"); c.type = "button"; c.className = "bus-card"; c.setAttribute("data-bus", "");
  c.innerHTML = `<span class="bus-ci" aria-hidden="true">🚌</span><span class="bus-ct"><b>버스 길찾기</b><small>버스 번호·환승·도착 예정 시간·버스 현재 위치는 지도 앱의 대중교통 경로 화면에서 바로 볼 수 있어요.</small></span><span class="bus-cg" aria-hidden="true">›</span>`;
  el.prepend(c);
};
if (typeof nuQuickHtml==="function"){
  const _busQuick = nuQuickHtml;
  nuQuickHtml = function(){ return _busQuick().replace(/(<nav class="nu-quick"[^>]*>)/, `$1<button type="button" data-bus=""><span aria-hidden="true">🚌</span><span>버스 길찾기</span></button>`); };
}
if (typeof nuSheetCard==="function"){
  const _busSheet = nuSheetCard;
  nuSheetCard = function(p){ const h = _busSheet(p); return p && busOk(p) ? h.replace('<div class="nu-pcact">', `<div class="nu-pcact bus4">`).replace(/(<button type="button" class="nu-b heart)/, `<button type="button" class="nu-b busb" data-bus="${esc(p.id)}" aria-label="버스로 가기">🚌</button>$1`) : h; };
}
try { render(); } catch(_) {}
