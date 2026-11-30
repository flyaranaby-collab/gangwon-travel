/* 새 화면(New UI) — 홈 · 지도 · 코스 · 저장 · 더보기
 * main.js · region-home.js 다음에 읽는 classic script. 두 파일의 전역(state, PLACES, REG, photoFor, rhImg, loadKakao …)을 그대로 쓴다.
 * - 지역은 앱을 켤 때 나오는 첫 화면(지역 고르기)에서만 고른다. 홈·지도에는 지역 바꾸기 단추가 없다.
 * - 홈: 로고+검색 / 테마 아이콘 탭 / 날씨 추천 띠(실내만 보기 전환) / 지역 빠른 메뉴 / 큰 사진 카드 목록 / '지도 보기' 단추
 * - 지도: 카카오맵(앱) 또는 약도(키·도메인이 안 맞을 때) 위에 분류별 말풍선 핀, 아래 시트에 고른 장소 카드
 * 바깥에서 온 글자는 모두 esc(), 링크는 safeUrl 로 거른다. 번역은 data/i18n.js 의 MutationObserver 가 알아서 한다.
 */
(function(){
  const D = {
    "어디로 떠나볼까요? (강릉, 오션뷰…)":["Where to? (Gangneung, ocean view…)","去哪里？（江陵、海景…）","どこへ行く？（江陵、オーシャンビュー…）"],
    "강원 장소, 태그 검색…":["Search places, tags…","搜索景点、标签…","スポット・タグ検索…"],
    "전체":["All","全部","すべて"], "오션뷰·카페":["Ocean view·Cafés","海景·咖啡","海景・カフェ"], "로컬맛집":["Local eats","本地美食","地元グルメ"],
    "힐링자연":["Nature","自然疗愈","癒しの自然"], "액티비티":["Activities","体验活动","アクティビティ"], "실내":["Indoor","室内","屋内"],
    "역사·문화":["History·Culture","历史·文化","歴史・文化"], "소품샵":["Gift shops","小物店","雑貨店"],
    "추천 장소":["Recommended","推荐景点","おすすめスポット"], "인기순 정렬":["Popular first","按人气排序","人気順"], "가까운순 정렬":["Nearest first","按距离排序","近い順"],
    "지도 보기":["Map","查看地图","地図で見る"],
    "전환":["Switch","切换","切替"], "모두 보기":["Show all","查看全部","すべて表示"],
    "비 소식이 있나요? 탭해서 실내 스팟만 보기":["Rain on the way? Tap to see indoor spots only","有雨吗？点击只看室内景点","雨の予報？タップで屋内スポットだけ表示"],
    "실내 스팟만 보는 중이에요":["Showing indoor spots only","正在只显示室内景点","屋内スポットのみ表示中"],
    "오션뷰·야외 추천":["Great for ocean views & outdoors","推荐海景·户外","オーシャンビュー・屋外おすすめ"],
    "실내 추천":["Indoor spots recommended","推荐室内","屋内おすすめ"],
    "더 보기":["More","更多","もっと見る"], "홈":["Home","首页","ホーム"], "지도":["Map","地图","地図"], "코스":["Route","路线","コース"], "저장":["Saved","收藏","保存"], "더보기":["More","更多","その他"],
    "관광지":["Sights","景点","観光地"], "카페":["Cafés","咖啡","カフェ"], "맛집":["Eats","美食","グルメ"],
    "이 지역 추천 장소":["Top spots in this area","本地区推荐景点","このエリアのおすすめ"], "목록 펼치기 ▲":["Expand list ▲","展开列表 ▲","リストを開く ▲"], "목록 접기 ▼":["Collapse ▼","收起列表 ▼","閉じる ▼"],
    "상세보기":["Details","详情","詳細"], "길찾기":["Directions","导航","ルート"], "내 위치":["Me","我的位置","現在地"],
    "조건에 맞는 장소가 없어요.":["No places match.","没有符合条件的地点。","条件に合う場所がありません。"],
    "오늘 휴무":["Closed today","今日休息","本日休業"],
    "여행 날짜·동행":["Trip dates & companions","旅行日期·同伴","旅行日・同行者"], "언어":["Language","语言","言語"],
    "곳":["places","个","か所"],
    "마이페이지":["My page","我的","マイページ"], "쿠폰북":["Coupons","优惠券","クーポン"], "여행 정보":["Travel info","旅行信息","旅行情報"]
  };
  for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

document.body.classList.add("nu");
// 하단 메뉴·더보기에서 여는 화면은 모두 위쪽 '‹ 홈' 줄만 쓰는 간단한 화면으로
["transit","season","deals","pack","souv","ops"].forEach(t=>COMPACT_TABS.add(t));
Object.assign(PAGE_TITLES, { course:"코스", favs:"저장", transit:"교통", season:"계절 & 행사", deals:"할인 방법", pack:"준비물", souv:"특산품·선물", ops:"운영" });

const NU = {
  theme: (()=>{ try { return sessionStorage.getItem("gw_nu_theme") || "all"; } catch(_) { return "all"; } })(),
  indoor: false, near: false, n: 12,
  mapKind: "all", sel: null, sheetOpen: false,
  kmap: null, kov: [], kregion: null
};
const NU_SCENIC = ["산","계곡","호수·강","숲·꽃","고원","자연"];
const nuIndoor = p => !!((p.weather && (p.weather.indoor || p.weather.rainOk)) || (p.tags||[]).includes("실내") || p.cat==="카페" || p.cat==="맛집" || p.cat==="소품샵");
const NU_THEMES = [
  ["all","전체","✨", ()=>true],
  ["ocean","오션뷰·카페","☕", p=>p.cat==="카페" || p.cat==="바다" || (p.tags||[]).some(t=>/바다뷰|오션뷰|바다 ?전망/.test(t))],
  ["food","로컬맛집","🍜", p=>p.cat==="맛집"],
  ["nature","힐링자연","🌲", p=>NU_SCENIC.includes(p.cat)],
  ["act","액티비티","🏄", p=>p.cat==="체험"],
  ["indoor","실내","🏛️", p=>!!((p.weather && p.weather.indoor) || (p.tags||[]).includes("실내"))],
  ["history","역사·문화","🏯", p=>p.cat==="역사" || p.cat==="관광지"],
  ["shop","소품샵","🛍️", p=>p.cat==="소품샵"]
];
// 지도 분류(핀 색)
const NU_KIND = p => p.cat==="맛집" ? "food" : p.cat==="카페" ? "cafe" : p.cat==="체험" ? "act" : p.cat==="소품샵" ? "shop" : "sight";
const NU_KINDS = [["all","전체","✨"],["sight","관광지","⛰️"],["cafe","카페","☕"],["food","맛집","🍜"],["act","액티비티","🏄"],["shop","소품샵","🛍️"]];
const NU_KCOLOR = { sight:"#12b07a", cafe:"#0ea5e9", food:"#f97316", act:"#8b5cf6", shop:"#ec4899" };
const NU_KICON = { sight:"⛰️", cafe:"☕", food:"🍜", act:"🏄", shop:"🛍️" };
const nuShortName = p => String(p.name).split(" · ")[0].replace(/\s*\(.*?\)\s*/g, "").trim();
const nuRegShort = () => state.region==="all" ? "강원" : (REG[state.region] ? (REG[state.region].q || REG[state.region].name) : "강원");
const nuRegOf = p => REG[p.region] ? REG[p.region].name.split("·")[0] : "";

// 인기 점수: 운영자 추천 순서 → 동행 점수 → 사진 → 요즘 뜨는 곳·리뷰 많은 곳 → 오늘 휴무는 뒤로
function nuScore(p){
  const fixed = (OWNER.picks && OWNER.picks[state.region + "|" + state.who]) || [];
  const fi = fixed.indexOf(p.id), tags = p.tags || [];
  return (fi >= 0 ? 1000 - fi : 0) + ((p.who && p.who[state.who]) || 0) * 3 + (photoFor(p) ? 6 : 0)
    + (tags.includes("요즘핫플") ? 3 : 0) + (tags.includes("리뷰많은곳") || tags.includes("평점높은곳") ? 2 : 0)
    + (NU.theme==="all" && !["맛집","카페","숙소"].includes(p.cat) ? 4 : 0)
    + (typeof CURATED==="object" && CURATED[p.id] ? 2 : 0) + (p.source==="kto" ? -1 : 0) - (status(p).cls==="closed" ? 40 : 0);
}
function nuSorted(list){
  const sc = new Map(list.map(p=>[p.id, nuScore(p)]));
  return list.sort((a,b)=>sc.get(b.id)-sc.get(a.id) || KO_COLL.compare(a.name, b.name));
}
function nuPlaces(){
  const th = (NU_THEMES.find(t=>t[0]===NU.theme) || NU_THEMES[0])[3];
  const list = PLACES.filter(p=>inRegion(p) && !HIDDEN.has(p.id) && th(p) && (!NU.indoor || nuIndoor(p)));
  if (NU.near && MYPOS){ const dk = p => p.lat ? kmLine(MYPOS, p) : 1e9; return list.sort((a,b)=>dk(a)-dk(b)); }
  return nuSorted(list);
}
function nuPhotoUrl(p){ const ph = photoFor(p); return ph && ph.url ? ph.url : ""; }
function nuOpenBadge(p){
  const s = status(p);
  if (s.cls==="closed") return `<em class="nu-badge off">오늘 휴무</em>`;
  const o = isToday() ? openNow(p) : null;
  if (o && !o.always) return `<em class="nu-badge ${o.open ? "on" : "off"}">${esc(o.label)}</em>`;
  if (p.weather && p.weather.indoor) return `<em class="nu-badge on">실내</em>`;
  return "";
}
const nuTag = p => (p.tags||[]).find(x=>!/^(현지인맛집|리뷰많은곳|평점높은곳|요즘핫플)$/.test(x)) || p.cat;
const nuSearchIco = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;

// ───────── 홈 ─────────
function nuWxBanner(){
  const d = typeof wxDay==="function" ? wxDay(new Date()) : null;
  const wet = typeof wxWet==="function" && wxWet(d);
  const T = WX_T[LANG] || WX_T.ko, nm = LANG==="ko" ? nuRegShort() : trStr(nuRegShort());
  const [ico, key] = d ? wxSym(d.s) : ["🧭", ""];
  const head = d ? `<span>오늘</span> <span data-noi18n>${esc(nm)} ${esc(T.s[key])} ${wxDeg(d.hi)}C</span> · <span>${wet ? "실내 추천" : "오션뷰·야외 추천"}</span>`
                 : `<span data-noi18n>${esc(nm)}</span> · <span>${wet ? "실내 추천" : "오션뷰·야외 추천"}</span>`;
  return `<button type="button" class="nu-wx${NU.indoor ? " on" : ""}${wet ? " wet" : ""}" data-nuindoor aria-pressed="${NU.indoor}">
    <span class="nu-wxi" aria-hidden="true">${ico}</span>
    <span class="nu-wxt"><b>${head}</b><small>${NU.indoor ? "실내 스팟만 보는 중이에요" : "비 소식이 있나요? 탭해서 실내 스팟만 보기"}</small></span>
    <span class="nu-wxb">${NU.indoor ? "모두 보기" : "전환"}</span></button>`;
}
function nuQuickHtml(){
  if (typeof rhShort!=="function") return "";
  const nm = rhShort(state.region), mk = typeof rhMarketToday==="function" && rhMarketToday();
  const Q = [["📡", `${nm}${rhJosa(nm)} 지금`, `data-rhsub="now"`], ["🌟","이달의 추천",`data-rhsub="month"`], ["🧺","시장투어",`data-rhsub="market"`, mk ? "장날" : ""],
    ["🌅","일출·야경",`data-rhsub="sun"`], ["🗺️","테마 코스",`data-rhsub="course"`], ["🏅","스탬프",`data-tab="journal"`], ["ℹ️","여행 정보",`data-rhsub="info"`]];
  return `<nav class="nu-quick" aria-label="빠른 메뉴">${Q.map(([i,l,a,b])=>`<button type="button" ${a}><span aria-hidden="true">${i}</span><span>${l}</span>${b ? `<em>${esc(b)}</em>` : ""}</button>`).join("")}</nav>`;
}
function nuCard(p){
  const u = nuPhotoUrl(p), fav = state.favs.includes(p.id);
  const sig = (p.cat==="맛집" || p.cat==="카페") && typeof sigShort==="function" ? sigShort(p) : String(p.sig||"").split(/[,，]/)[0].trim();
  return `<article class="nu-card">
    <button type="button" class="nu-cmain" data-detail="p:${esc(p.id)}" aria-label="${esc(p.name)} 자세히 보기">
      <span class="nu-cph"><i class="nu-cemo" aria-hidden="true">${catEmoji(p.cat)}</i>${u ? rhImg(u, "") : ""}
        <span class="nu-ctop"><em class="nu-tag">#${esc(nuTag(p))}</em>${nuOpenBadge(p)}</span></span>
      <span class="nu-cbody"><b class="nu-cname">${esc(p.name)}</b>
        <small class="nu-cmeta"><span>${esc(nuRegOf(p))}</span> · <span>${esc(p.cat)}</span>${p.area ? ` · <span>${esc(p.area)}</span>` : ""}${(MYPOS && p.lat) ? ` · <span data-noi18n>${esc(medKm(kmLine(MYPOS, p)))}</span>` : ""}</small>
        ${sig ? `<span class="nu-csig">${esc(sig)}</span>` : ""}</span>
    </button>
    <button type="button" class="nu-fav${fav ? " on" : ""}" data-fav="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav ? "찜 해제" : "찜하기"}">${fav ? ICO.heartOn : ICO.heart}</button>
  </article>`;
}
function nuList(){
  const box = document.getElementById("nuList"); if (!box) return;
  const L = nuPlaces(), shown = L.slice(0, NU.n);
  const cnt = document.getElementById("nuCount"); if (cnt) cnt.textContent = L.length;
  box.innerHTML = L.length ? shown.map(nuCard).join("") + (L.length > shown.length ? `<button type="button" class="nu-more" data-numore><span>더 보기</span> · <span data-noi18n>${L.length - shown.length}</span></button>` : "")
    : `<div class="nu-empty">조건에 맞는 장소가 없어요.</div>`;
}
function nuHomeHtml(){
  return `<div class="nu-home">
    <div class="nu-top">
      <div class="nu-bar"><h1 class="nu-logo" data-noi18n>강원,<span>do!</span></h1>
        <button type="button" class="nu-search" data-nusearch>${nuSearchIco}<span>어디로 떠나볼까요? (강릉, 오션뷰…)</span></button>
        <button type="button" class="nu-lang" data-nulang aria-label="Language" data-noi18n>${({ko:"KO",en:"EN",zh:"中",ja:"日"})[LANG] || "KO"}</button></div>
      <nav class="nu-themes" role="tablist" aria-label="테마">${NU_THEMES.map(([k,l,i])=>`<button type="button" role="tab" data-nutheme="${k}" aria-selected="${k===NU.theme}"><span class="nu-ti" aria-hidden="true">${i}</span><span class="nu-tl">${l}</span></button>`).join("")}</nav>
    </div>
    <div class="nu-pad">
      ${typeof rhNoticeHtml==="function" ? rhNoticeHtml() : ""}
      <div id="nuWx">${nuWxBanner()}</div>
      ${nuQuickHtml()}
      <div class="nu-lh"><span class="nu-lht"><span>추천 장소</span> <b id="nuCount" data-noi18n>0</b><span>곳</span></span>
        <button type="button" class="nu-sort" data-nusort>${NU.near ? "가까운순 정렬" : "인기순 정렬"}</button></div>
      <div id="nuList" class="nu-list"></div>
      ${typeof hpBannerHtml==="function" ? `<div class="nu-promo">${hpBannerHtml()}</div>` : ""}
    </div>
    <button type="button" class="nu-mapbtn" data-tab="map"><span>지도 보기</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg></button>
  </div>`;
}
function nuRenderHome(){
  const el = document.getElementById("tab-places"); if (!el) return;
  el.innerHTML = nuHomeHtml();
  nuList();
}

// ───────── 지도 ─────────
function nuMapPlaces(){
  return nuSorted(PLACES.filter(p=>inRegion(p) && !HIDDEN.has(p.id) && p.lat && p.lng && (NU.mapKind==="all" || NU_KIND(p)===NU.mapKind))).slice(0, 40);
}
function nuSheetCard(p){
  if (!p) return `<div class="nu-empty">조건에 맞는 장소가 없어요.</div>`;
  const u = nuPhotoUrl(p), fav = state.favs.includes(p.id), k = NU_KIND(p);
  const dir = typeof kakaoDir==="function" ? safeUrl(kakaoDir(p), "") : "";
  return `<div class="nu-pc">
    <div class="nu-pcrow">
      <button type="button" class="nu-pcph" data-detail="p:${esc(p.id)}" aria-label="${esc(p.name)} 자세히 보기"><i aria-hidden="true">${catEmoji(p.cat)}</i>${u ? rhImg(u, "") : ""}</button>
      <div class="nu-pctx"><small style="color:${NU_KCOLOR[k]}"><span>${esc(nuRegOf(p))}</span> · <span>${esc(p.cat)}</span></small>
        <b>${esc(p.name)}</b>
        <span class="nu-pctags">${(p.tags||[]).slice(0, 2).map(t=>`<em>#${esc(t)}</em>`).join("")}${nuOpenBadge(p)}</span></div></div>
    <div class="nu-pcact"><button type="button" class="nu-b dark" data-detail="p:${esc(p.id)}">상세보기</button>
      ${dir ? `<a class="nu-b blue" href="${esc(dir)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 18-8-8 18-2-8-8-2z"/></svg><span>길찾기</span></a>` : ""}
      <button type="button" class="nu-b heart${fav ? " on" : ""}" data-fav="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav ? "찜 해제" : "찜하기"}">${fav ? ICO.heartOn : ICO.heart}</button></div>
  </div>`;
}
function nuSheetHtml(){
  const L = nuMapPlaces(), sel = (NU.sel && L.find(p=>p.id===NU.sel)) || L[0];
  NU.sel = sel ? sel.id : null;
  return `<button type="button" class="nu-grip" data-nusheet aria-label="목록 펼치기 ▲"></button>
    <div class="nu-sh"><b><span>이 지역 추천 장소</span> <span data-noi18n>${L.length}${LANG==="ko" ? "곳" : ""}</span></b><button type="button" data-nusheet>${NU.sheetOpen ? "목록 접기 ▼" : "목록 펼치기 ▲"}</button></div>
    ${NU.sheetOpen ? `<div class="nu-shlist">${L.map(p=>`<button type="button" class="nu-shrow${p.id===NU.sel ? " on" : ""}" data-nupin="${esc(p.id)}"><i style="background:${NU_KCOLOR[NU_KIND(p)]}" aria-hidden="true">${NU_KICON[NU_KIND(p)]}</i><b>${esc(p.name)}</b><small>${esc(p.cat)}${p.area ? " · " + esc(p.area) : ""}</small></button>`).join("")}</div>` : nuSheetCard(sel)}`;
}
function nuMapShell(){
  const el = document.getElementById("tab-map"); if (!el) return;
  const d = typeof wxDay==="function" ? wxDay(new Date()) : null;
  NU.kmap = null;
  el.innerHTML = `<div class="nu-map" id="nuMap"></div>
    <div class="nu-mtop">
      <div class="nu-mbar"><button type="button" class="nu-search" data-nusearch>${nuSearchIco}<span>강원 장소, 태그 검색…</span></button>
        <button type="button" class="nu-mwx" data-detail="wx:1" data-noi18n aria-label="weather">${d ? `${wxSym(d.s)[0]} ${wxDeg(d.hi)}` : "🧭"}</button></div>
      <nav class="nu-mkinds" aria-label="분류">${NU_KINDS.map(([k,l,i])=>`<button type="button" data-nukind="${k}" aria-pressed="${k===NU.mapKind}"><span aria-hidden="true">${i}</span><span>${l}</span></button>`).join("")}</nav>
    </div>
    <button type="button" class="nu-me" data-nume aria-label="내 위치"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/></svg></button>
    <div class="nu-sheet${NU.sheetOpen ? " open" : ""}" id="nuSheet">${nuSheetHtml()}</div>`;
  nuDrawMap();
}
function nuSheetRefresh(){ const s = document.getElementById("nuSheet"); if (!s) return; s.classList.toggle("open", NU.sheetOpen); s.innerHTML = nuSheetHtml(); }
const nuPinHtml = p => `<i aria-hidden="true">${NU_KICON[NU_KIND(p)]}</i><span>${esc(nuShortName(p) || p.name)}</span>`;
// 겹치는 핀은 작은 점으로: 고른 곳 → 인기순으로 이름표를 놓고, 이미 놓인 이름표와 겹치면 점으로 바꾼다
function nuDeclutter(){
  const host = document.getElementById("nuMap"); if (!host) return;
  const pins = [...host.querySelectorAll(".nu-pin")]; if (!pins.length) return;
  const order = nuMapPlaces().map(p=>p.id), rank = id => id===NU.sel ? -1 : order.indexOf(id);
  pins.forEach(b=>b.classList.remove("dot"));
  const boxes = pins.map(b=>({ b, r:b.getBoundingClientRect(), k:rank(b.dataset.nupin) })).sort((x,y)=>x.k-y.k);
  const kept = [], pad = 3;
  boxes.forEach(({ b, r })=>{
    if (kept.some(q=>r.left < q.right + pad && r.right > q.left - pad && r.top < q.bottom + pad && r.bottom > q.top - pad)) b.classList.add("dot");
    else kept.push(r);
  });
}
function nuSelect(id, pan){
  NU.sel = id; NU.sheetOpen = false;
  document.querySelectorAll("#nuMap .nu-pin").forEach(b=>b.classList.toggle("on", b.dataset.nupin===id));
  NU.kov.forEach(o=>{ if (o._id) o.setZIndex(o._id===id ? 99 : 10); });
  if (NU.kmap && pan && window.kakao){ const p = byId(id); if (p) NU.kmap.panTo(new kakao.maps.LatLng(p.lat, p.lng)); }
  nuSheetRefresh(); requestAnimationFrame(nuDeclutter);
}
async function nuDrawMap(){
  const host = document.getElementById("nuMap"); if (!host) return;
  const L = nuMapPlaces();
  if (!L.some(p=>p.id===NU.sel)) NU.sel = L[0] ? L[0].id : null;
  try {
    const K = await loadKakao(); if (!host.isConnected || host.offsetParent === null) return;
    if (!NU.kmap){ host.innerHTML = ""; host.classList.add("live"); NU.kmap = new K.maps.Map(host, { center:new K.maps.LatLng(37.75, 128.9), level:8 }); NU.kregion = null;
      K.maps.event.addListener(NU.kmap, "idle", ()=>requestAnimationFrame(nuDeclutter)); }
    const m = NU.kmap; m.relayout();
    NU.kov.forEach(o=>o.setMap(null)); NU.kov = [];
    const bd = new K.maps.LatLngBounds();
    L.forEach(p=>{ const pos = new K.maps.LatLng(p.lat, p.lng); bd.extend(pos);
      const b = document.createElement("button"); b.type = "button"; b.className = "nu-pin" + (p.id===NU.sel ? " on" : ""); b.dataset.nupin = p.id;
      b.style.setProperty("--c", NU_KCOLOR[NU_KIND(p)]); b.innerHTML = nuPinHtml(p);
      const o = new K.maps.CustomOverlay({ position:pos, content:b, yAnchor:1.15, xAnchor:.5, zIndex:p.id===NU.sel ? 99 : 10, clickable:true }); o._id = p.id; o.setMap(m); NU.kov.push(o); });
    if (MYPOS){ const d = document.createElement("div"); d.className = "nu-mypos"; d.innerHTML = `<i></i><span>내 위치</span>`;
      const o = new K.maps.CustomOverlay({ position:new K.maps.LatLng(MYPOS.lat, MYPOS.lng), content:d, yAnchor:.3, zIndex:5 }); o.setMap(m); NU.kov.push(o); }
    const key = state.region + "|" + NU.mapKind;
    if (NU.kregion !== key && L.length){ NU.kregion = key; if (L.length > 1) m.setBounds(bd, 130, 30, 250, 30); else { m.setCenter(bd.getSouthWest()); m.setLevel(5); } }
    requestAnimationFrame(nuDeclutter);
  } catch(_) { if (host.isConnected) nuDrawSketch(host, L); }
}
// 카카오맵을 못 쓸 때: 좌표를 그대로 옮긴 약도(바닷가 지역은 동쪽에 바다)
function nuDrawSketch(host, L){
  host.classList.remove("live"); NU.kmap = null;
  if (!L.length){ host.innerHTML = `<div class="nu-sketch"></div>`; return; }
  const me = MYPOS && L.some(q=>kmLine(q, MYPOS) < 30) ? MYPOS : null;
  const pts = me ? L.concat([me]) : L;
  let a = Math.min(...pts.map(p=>p.lat)), b = Math.max(...pts.map(p=>p.lat)), c = Math.min(...pts.map(p=>p.lng)), d = Math.max(...pts.map(p=>p.lng));
  const pl = Math.max(.004, (b-a)*.06), pg = Math.max(.004, (d-c)*.1); a -= pl; b += pl; c -= pg; d += pg;
  const X = lng => 10 + (lng - c) / (d - c) * 72, Y = lat => 22 + (b - lat) / (b - a) * 36;
  const coast = ["gangneung","sokcho","yangyang","donghae","all"].includes(state.region);
  host.innerHTML = `<div class="nu-sketch${coast ? " sea" : ""}">${coast ? `<span class="nu-seal">동 해</span>` : ""}
    ${L.slice().reverse().map(p=>`<button type="button" class="nu-pin${p.id===NU.sel ? " on" : ""}" data-nupin="${esc(p.id)}" style="--c:${NU_KCOLOR[NU_KIND(p)]};left:${X(p.lng).toFixed(2)}%;top:${Y(p.lat).toFixed(2)}%">${nuPinHtml(p)}</button>`).join("")}
    ${me ? `<div class="nu-mypos" style="left:${X(me.lng).toFixed(2)}%;top:${Y(me.lat).toFixed(2)}%"><i></i><span>내 위치</span></div>` : ""}</div>`;
  requestAnimationFrame(nuDeclutter);
}

// ───────── 연결: main.js 함수 감싸기 ─────────
renderPlaces = function(){ nuRenderHome(); };
renderGrid = function(){ nuList(); nuSheetRefresh(); };
const _nuRenderTop = renderTop;
renderTop = function(){
  _nuRenderTop();
  const tab = state.tab, mp = document.getElementById("tab-map");
  document.body.dataset.nutab = tab;
  // 하단 메뉴에 없는 화면(마이·쿠폰북·교통 …)은 '더보기'에 불을 켠다
  if (!document.querySelector(".bnav button.on")){ const mb = document.querySelector('.bnav [data-tab="more"]'); if (mb){ mb.classList.add("on"); mb.setAttribute("aria-current","page"); } }
  if (mp){ mp.hidden = tab!=="map"; if (tab==="map") requestAnimationFrame(()=>{ if (!document.getElementById("nuMap")) nuMapShell(); else { nuDrawMap(); nuSheetRefresh(); } }); }
  const wx = document.getElementById("nuWx"); if (wx){ const h = nuWxBanner(); if (wx.dataset.h !== h){ wx.dataset.h = h; wx.innerHTML = h; } }
  nuMoveCond();
};
// 여행 날짜·동행 고르기는 '코스' 화면 맨 위로 옮긴다(홈에는 위쪽 그림 영역이 없다)
function nuMoveCond(){
  const el = document.getElementById("tab-course"); if (!el || state.tab!=="course") return;
  let box = document.getElementById("nuCond");
  if (!box){ box = document.createElement("div"); box.id = "nuCond"; box.className = "nu-cond";
    box.innerHTML = `<h3>여행 날짜·동행</h3>`;
    const cond = document.querySelector(".hero .cond"), days = document.getElementById("dayChips");
    if (cond) box.appendChild(cond); if (days) box.appendChild(days); }
  if (box.parentElement !== el) el.prepend(box);
}
const _nuRenderCourse = renderCourse;
// renderCourse 가 innerHTML 을 새로 쓰기 전에 날짜·동행 상자를 떼어 두었다가 다시 붙인다(입력칸이 지워지지 않게)
renderCourse = function(){ const box = document.getElementById("nuCond"); if (box) box.remove(); _nuRenderCourse(); if (box) document.getElementById("tab-course").prepend(box); nuMoveCond(); };
const _nuRenderMore = renderMore;
renderMore = function(){
  _nuRenderMore();
  const el = document.getElementById("tab-more"); if (!el) return;
  const top = document.createElement("div"); top.className = "nu-moretop";
  top.innerHTML = `<div class="nu-mgrid">
      <button type="button" data-tab="my"><span aria-hidden="true">👤</span><b>마이페이지</b></button>
      <button type="button" data-tab="coupons"><span aria-hidden="true">🎟️</span><b>쿠폰북</b></button>
      <button type="button" data-tab="transit"><span aria-hidden="true">🚄</span><b>교통</b></button>
      <button type="button" data-tab="season"><span aria-hidden="true">🎉</span><b>계절 & 행사</b></button>
      <button type="button" data-tab="deals"><span aria-hidden="true">🏷️</span><b>할인 방법</b></button>
      <button type="button" data-tab="souv"><span aria-hidden="true">🎁</span><b>특산품·선물</b></button>
      <button type="button" data-openfac="wc"><span aria-hidden="true">🚻</span><b>공중화장실</b></button>
      <button type="button" data-openfac="pk"><span aria-hidden="true">🅿️</span><b>공영주차장</b></button>
      <button type="button" data-rhsub="info"><span aria-hidden="true">ℹ️</span><b>여행 정보</b></button></div>
    <div class="nu-langrow"><b>언어</b><span class="seg" role="group" aria-label="Language" data-noi18n>${Object.entries({ ko:"한국어", en:"EN", zh:"中文", ja:"日本語" }).map(([k,v])=>`<button type="button" data-lang="${k}" aria-pressed="${k===LANG}">${v}</button>`).join("")}</span></div>`;
  el.prepend(top);
};

// ───────── 클릭 ─────────
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-nutheme],[data-nuindoor],[data-nusort],[data-numore],[data-nusearch],[data-nulang],[data-nukind],[data-nupin],[data-nusheet],[data-nume]"); if (!t) return;
  if (t.dataset.nutheme){ NU.theme = t.dataset.nutheme; NU.n = 12; try { sessionStorage.setItem("gw_nu_theme", NU.theme); } catch(_) {}
    document.querySelectorAll("[data-nutheme]").forEach(b=>b.setAttribute("aria-selected", b===t)); t.scrollIntoView({ block:"nearest", inline:"center", behavior:"smooth" }); nuList(); return; }
  if (t.hasAttribute("data-nuindoor")){ NU.indoor = !NU.indoor; NU.n = 12; const w = document.getElementById("nuWx"); if (w){ w.dataset.h = ""; w.innerHTML = nuWxBanner(); } nuList(); return; }
  if (t.hasAttribute("data-nusort")){ NU.near = !NU.near; t.textContent = NU.near ? "가까운순 정렬" : "인기순 정렬";
    if (NU.near && !MYPOS && typeof findPosForSort==="function") findPosForSort(true); nuList(); return; }
  if (t.hasAttribute("data-numore")){ NU.n += 24; nuList(); return; }
  if (t.hasAttribute("data-nusearch")){ openSearch(); return; }
  if (t.hasAttribute("data-nulang")){ const order = ["ko","en","zh","ja"]; setLang(order[(order.indexOf(LANG) + 1) % order.length]); renderPlaces(); return; }
  if (t.dataset.nukind){ NU.mapKind = t.dataset.nukind; NU.sel = null; document.querySelectorAll("[data-nukind]").forEach(b=>b.setAttribute("aria-pressed", b===t)); nuDrawMap().then(nuSheetRefresh); return; }
  if (t.dataset.nupin){ nuSelect(t.dataset.nupin, !!t.closest(".nu-shlist")); return; }
  if (t.hasAttribute("data-nusheet")){ NU.sheetOpen = !NU.sheetOpen; nuSheetRefresh(); return; }
  if (t.hasAttribute("data-nume")){ (async()=>{ const p = MYPOS || await getPos(); if (!p) return; setMyPos(p);
    if (NU.kmap && window.kakao){ NU.kmap.setCenter(new kakao.maps.LatLng(p.lat, p.lng)); NU.kmap.setLevel(5); } nuDrawMap(); })(); return; }
});

// ───────── 지역은 앱을 켤 때 첫 화면에서만 고른다 ─────────
// '지역 변경' 단추는 쓰지 않는다(다른 click 처리보다 먼저 막는다)
document.addEventListener("click", e=>{ if (e.target.closest("[data-rhpick]")){ e.stopImmediatePropagation(); e.preventDefault(); } }, true);
// 지역을 새로 고르면 홈 테마·지도 범위를 처음부터
const _nuRhEnter = rhEnter;
rhEnter = function(id){ Object.assign(NU, { theme:"all", indoor:false, n:12, sel:null, kregion:null, mapKind:"all", sheetOpen:false }); try { sessionStorage.removeItem("gw_nu_theme"); } catch(_) {} _nuRhEnter(id); };
// 앱을 새로 켤 때마다 첫 화면에서 지역을 고른다(지난번 지역이 미리 골라져 있어 '다음'만 누르면 된다)
try {
  if (!sessionStorage.getItem("gw_nu_pick")){
    sessionStorage.setItem("gw_nu_pick", "1");
    if (rhPicked() && !/^#d-p-/.test(location.hash)) rhOpenPick(false);
  }
} catch(_) {}

render();
