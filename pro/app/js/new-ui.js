/* 새 화면(New UI) — 홈 · 지도 · 코스 · 저장 · 더보기
 * main.js · region-home.js 다음에 읽는 classic script. 두 파일의 전역(state, PLACES, REG, photoFor, rhImg, loadKakao …)을 그대로 쓴다.
 * - 지역은 앱을 켤 때 나오는 첫 화면(지역 고르기)에서 고르고, 홈의 '📍 지역 변경'(A4)으로 언제든 바꾼다.
 * - 홈: 로고+검색 / 지역 이름·지역 변경 / 오늘·내일·모레 날씨(A2) / 테마 아이콘 2줄(맛집은 한식·중식… 세부 탭) / 지역 빠른 메뉴 / 큰 사진 카드 목록 / '지도 보기' 단추
 * - 화면 위치 번호(더보기 → 화면 위치 번호 보기): 새 화면 요소에도 data-pos(A·N·Q·M·R)를 붙여 수정 요청 때 번호로 말할 수 있게 한다.
 * - 지도: 카카오맵(앱) 또는 약도(키·도메인이 안 맞을 때) 위에 분류별 말풍선 핀, 아래 시트에 고른 장소 카드
 * 바깥에서 온 글자는 모두 esc(), 링크는 safeUrl 로 거른다. 번역은 data/i18n.js 의 MutationObserver 가 알아서 한다.
 */
(function(){
  const D = {
    "어디로 떠나볼까요? (강릉, 오션뷰…)":["Where to? (Gangneung, ocean view…)","去哪里？（江陵、海景…）","どこへ行く？（江陵、オーシャンビュー…）"],
    "장소, 태그 검색…":["Search places, tags…","搜索景点、标签…","スポット・タグ検索…"],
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
    "마이페이지":["My page","我的","マイページ"], "쿠폰북":["Coupons","优惠券","クーポン"], "여행 정보":["Travel info","旅行信息","旅行情報"],
    "빵지순례":["Bakery tour","面包巡礼","パン巡り"], "포토존":["Photo spots","拍照点","フォトスポット"], "숙소":["Stays","住宿","宿泊"], "일출·야경":["Sunrise·Night views","日出·夜景","日の出・夜景"],
    "지역 변경":["Change area","切换地区","エリア変更"], "지금 뭐 먹지?":["What to eat now?","现在吃什么？","今なに食べる？"],
    "스탬프":["Stamps","印章","スタンプ"], "화면 위치 번호":["Screen position numbers","画面位置编号","画面位置番号"],
    "그림":["Illustration","插图","イラスト"], "그림 · 실제 사진이 아니에요":["Illustration · not an actual photo","插图 · 非实景照片","イラスト・実際の写真ではありません"],
    "평점 정보 없음":["No rating yet","暂无评分","評価情報なし"],
    "예약 앱에서 확인":["Check booking apps","请在预订App查看","予約アプリで確認"], "구글 지도에서 평점이 좋은 숙소예요.":["A well-rated stay on Google Maps.","在谷歌地图上评分很高的住宿。","Googleマップで評価の高い宿です。"],
    "요금·객실 구성은 날짜마다 달라요. 예약 앱에서 비교해 보세요.":["Rates and rooms vary by date — compare on booking apps.","价格和房型因日期而异，请在预订App比较。","料金や客室は日によって異なります。予約アプリで比較してください。"], "Google 리뷰":["Google reviews","Google评价","Googleレビュー"], "N 네이버 리뷰 보기":["N Naver reviews","N Naver评价","N Naverレビュー"],
    "목록 보기":["List view","列表视图","一覧表示"],
    // 시장투어·가게 상세·지역 화면(region-home.js) 문구
    "장날":["Market day","集市日","市の日"], "교통":["Transport","交通","交通"], "계절 & 행사":["Seasons & Events","季节与活动","季節とイベント"],
    "할인 방법":["Ways to save","优惠方法","お得情報"], "특산품·선물":["Specialties & Gifts","特产·礼品","特産品・お土産"],
    "공중화장실":["Public restrooms","公共厕所","公衆トイレ"], "공영주차장":["Public parking","公营停车场","公営駐車場"],
    "대표 메뉴":["Signature menu","招牌菜","看板メニュー"], "한마디":["Tip","小贴士","ひとこと"], "시장":["Market","市场","市場"], "휴무":["Closed","休息","定休"],
    "지도에서 보기":["View on map","在地图上查看","地図で見る"], "시장 전체 보기":["Whole market","查看整个市场","市場全体を見る"], "앱 상세 정보 보기":["Details in app","查看应用内详情","アプリで詳細を見る"],
    "(앱에 등록된 곳)":["(listed in the app)","（应用已收录）","（アプリ登録店）"], "이 시장 안 가게 정보를 준비 중이에요.":["Shop info for this market is coming soon.","该市场的店铺信息正在准备中。","この市場の店舗情報は準備中です。"],
    "이 지역 시장 정보를 준비 중이에요.":["Market info for this area is coming soon.","该地区的市场信息正在准备中。","このエリアの市場情報は準備中です。"],
    "5일장은 날짜 끝자리로 열려요(예: 2·7일장 → 2·7·12·17·22·27일). 명절·날씨에 따라 바뀔 수 있어요.":["5-day markets open on dates ending in the market's digits (e.g. a 2·7 market opens on the 2nd, 7th, 12th, 17th, 22nd and 27th). Holidays or weather may change this.","五日集按日期尾数开市（例：2·7日集→2、7、12、17、22、27日），可能因节日或天气变动。","5日市は日付の末尾で開かれます（例：2・7日市→2・7・12・17・22・27日）。祝日や天候で変わることがあります。"],
    "출처: 한국관광공사 · 정선군청 (2026-11 확인). 점포별 휴무가 달라요.":["Sources: Korea Tourism Organization · Jeongseon County (checked Nov 2026). Closing days vary by shop.","来源：韩国观光公社·旌善郡厅（2026年11月确认）。各店休息日不同。","出典：韓国観光公社・旌善郡庁（2026年11月確認）。定休日は店舗ごとに異なります。"],
    "주소":["Address","地址","住所"], "대표 먹거리·품목":["Signature foods & goods","招牌美食·商品","名物グルメ・品目"],
    "🌅 일출":["🌅 Sunrise","🌅 日出","🌅 日の出"], "🌇 일몰":["🌇 Sunset","🌇 日落","🌇 日の入り"], "이 지역엔 일출·야경 명소 정보가 아직 없어요.":["No sunrise or night-view spots listed for this area yet.","该地区暂无日出·夜景景点信息。","このエリアの日の出・夜景スポット情報はまだありません。"],
    "일정":["Schedule","行程","日程"], "강원 전체 둘러보기 ›":["Explore all of Gangwon ›","浏览整个江原 ›","江原全体を見る ›"], "계절별 축제 모두 보기 ›":["All seasonal festivals ›","查看全部季节庆典 ›","季節の祭りをすべて見る ›"],
    "네이버 뉴스에서 찾아보기 ↗":["Search Naver News ↗","在Naver新闻中搜索 ↗","Naverニュースで探す ↗"], "자세히 보기 ↗":["More ↗","查看详情 ↗","詳しく見る ↗"], "뚜벅이":["Car-free","无车出行","車なし旅"],
    "이 지역은 아직 정리한 숙소가 없어요.":["No stays listed for this area yet.","该地区暂无整理的住宿。","このエリアの宿泊はまだありません。"]
  };
  for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

document.body.classList.add("nu");
// 하단 메뉴·더보기에서 여는 화면은 모두 위쪽 '‹ 홈' 줄만 쓰는 간단한 화면으로
["transit","season","deals","pack","souv","ops"].forEach(t=>COMPACT_TABS.add(t));
Object.assign(PAGE_TITLES, { course:"코스", favs:"저장", transit:"교통", season:"계절 & 행사", deals:"할인 방법", pack:"준비물", souv:"특산품·선물", ops:"운영" });

const NU = {
  theme: (()=>{ try { const t = sessionStorage.getItem("gw_nu_theme"); return t && t!=="indoor" && t!=="market" ? t : "all"; } catch(_) { return "all"; } })(),
  indoor: false, near: false, n: 12, fsub: "전체", ftime: "",
  mapKind: "all", sel: null, sheetOpen: false,
  kmap: null, kov: [], kregion: null
};
const NU_SCENIC = ["산","계곡","호수·강","숲·꽃","고원","자연"];
const nuIndoor = p => !!((p.weather && (p.weather.indoor || p.weather.rainOk)) || (p.tags||[]).includes("실내") || p.cat==="카페" || p.cat==="맛집" || p.cat==="소품샵");
const nuHasTag = (p, re) => (p.tags||[]).some(t=>re.test(t));
// 테마 아이콘: 6개씩 2줄(위 줄 → 아래 줄 순서). 'stay'(숙소)는 PLACES 가 아니라 LODGING 목록을 보여 준다.
const NU_THEMES = [
  ["all","전체","✨", ()=>true],
  ["ocean","오션뷰·카페","☕", p=>p.cat==="카페" || p.cat==="바다" || nuHasTag(p, /바다뷰|오션뷰|바다 ?전망/)],
  ["food","로컬맛집","🍜", p=>p.cat==="맛집"],
  ["bread","빵지순례","🥐", p=>(p.tags||[]).includes("빵지순례")],
  ["market","시장투어","🧺", null],   // 목록을 거르지 않고 시장투어 화면(region-home.js rhOpenSub("market"))을 연다
  ["stay","숙소","🛏️", ()=>false],
  ["nature","힐링자연","🌲", p=>NU_SCENIC.includes(p.cat)],
  ["act","액티비티","🏄", p=>p.cat==="체험"],
  ["photo","포토존","📸", p=>nuHasTag(p, /포토존|셀카명소|커플사진|인생샷|촬영지|웨딩스냅/)],
  ["history","역사·문화","🏯", p=>p.cat==="역사" || p.cat==="관광지"],
  ["shop","소품샵","🛍️", p=>p.cat==="소품샵"],
  ["night","일출·야경","🌅", p=>nuHasTag(p, /^(야경|노을|일몰|일출|해돋이|해넘이|별|별보기|은하수|밤바다)$/) || /야경|노을|일몰|일출|해돋이/.test(String(p.sig||""))]
];
// '로컬맛집'을 누르면 나오는 음식 종류 탭(main.js 의 foodSub 분류를 그대로 쓴다)
const NU_FSUBS = [["전체","🍽️"],["한식","🍚"],["해산물·회","🐟"],["중식","🥟"],["일식","🍣"],["양식","🍝"],["분식·치킨","🍢"],["기타","🍴"]];
const nuFsub = p => typeof foodSub==="function" ? foodSub(p) : "기타";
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
// 맛집 테마에서 세부 종류를 고르기 전 목록(종류 탭 숫자 세기용)
function nuFoodBase(){ return PLACES.filter(p=>inRegion(p) && !HIDDEN.has(p.id) && p.cat==="맛집"); }
function nuStays(){
  const list = (typeof LODGING!=="undefined" ? LODGING : []).filter(l=>inRegion(l));
  if (NU.near && MYPOS){ const dk = l => l.lat ? kmLine(MYPOS, l) : 1e9; return list.sort((a,b)=>dk(a)-dk(b)); }
  return list.sort((a,b)=>(typeof soloRank==="function" ? soloRank(a) - soloRank(b) : 0) || KO_COLL.compare(a.name, b.name));
}
function nuPlaces(){
  if (NU.theme==="stay") return nuStays();
  const th = (NU_THEMES.find(t=>t[0]===NU.theme) || NU_THEMES[0])[3];
  const sub = NU.theme==="food" && NU.fsub!=="전체" ? NU.fsub : null;
  const ft = NU.theme==="food" && NU.ftime ? NU_FTIME_FN[NU.ftime] : null;
  const list = PLACES.filter(p=>inRegion(p) && !HIDDEN.has(p.id) && th(p) && (!sub || nuFsub(p)===sub) && (!ft || ft(p)) && (!NU.indoor || nuIndoor(p)));
  if (NU.near && MYPOS){ const dk = p => p.lat ? kmLine(MYPOS, p) : 1e9; return list.sort((a,b)=>dk(a)-dk(b)); }
  return nuSorted(list);
}
// 사진 크기 줄이기: 구글 지도 사진은 주소 끝의 크기만 바꾸면 작게 보내 준다(=s4800-w800 → =w640). 다른 곳 사진은 그대로.
window.gwImg = function(u, w){ u = String(u || ""); return /^https:\/\/lh3\.googleusercontent\.com\//.test(u) ? u.replace(/=[^\/=]*$/, "") + "=w" + (w || 640) : u; };
// 앱 전체가 쓰는 장소 사진(photoFor)을 640px 로(상세·큰 카드). 카드가 작으면 아래 nuPhotoUrl 이 더 줄인다.
const nuIsGoogle = u => /^https?:\/\/[^\/]*\.(googleusercontent|ggpht)\.com\//.test(String(u || ""));
const nuPhKey = u => String(u || "").replace(/=[^\/=]*$/, "");
const NU_DEAD = new Set();   // 이번에 켠 동안 열리지 않은 사진(다시 받지 않고 다음 사진이나 그림을 보여 준다)
// 관광공사가 지운 사진 주소(633241 은 여러 가게가 함께 쓰던 빈 사진). 새 주소가 있으면 NU_KTOX 가 대신한다
const nuKtoGone = u => /^https?:\/\/tong\.visitkorea\.or\.kr\/.*\/(633241|2792094)\.jpe?g$/i.test(String(u || ""));
const nuIsDead = u => nuKtoGone(u) || NU_DEAD.has(nuPhKey(u));
const NU_KTOX = Object.create(null);   // data/photos-extra.json 의 관광공사 사진(만료되지 않음): id → {url, credit, artist}
function nuFreePhoto(){ return null; }
// 새로 받은 구글 사진(web/gphotos.json, 매일 도는 tools/photo_refresh.py): 주소가 약 30일 뒤 만료되기 전에 강릉 장소만 새로 받아 둔다.
// 장소·숙소는 id, 시장 가게는 '<시장id>|<가게>' 가 열쇠. 마지막으로 받은 목록을 저장해 두고 켜자마자 쓴다.
const GP = { rev:0, items:{} };
function gpTake(d){ if (!d || typeof d.items!=="object" || !d.items || !(+d.rev > GP.rev)) return false; GP.rev = +d.rev; GP.items = d.items; return true; }
try { gpTake(JSON.parse(localStorage.getItem("gw_gphotos") || "null")); } catch(_) {}
function gpGet(id){ const g = Object.prototype.hasOwnProperty.call(GP.items, id) ? GP.items[id] : null;
  return g && /^https:\/\/lh3\.googleusercontent\.com\//.test(String(g.url || "")) ? { url:g.url, by:String(g.by || "Google 지도 사용자").slice(0, 60) } : null; }
// 처음부터 사진이 없던 숙소도 새로 받은 사진이 있으면 채운다('<시장>|<가게>' 열쇠는 숙소가 아니다)
function gpStays(){ if (typeof STAY_PH==="object") for (const id of Object.keys(GP.items)){ const g = id.includes("|") ? null : gpGet(id); if (g) STAY_PH[id] = g; } }
if (typeof photoFor === "function"){
  const _gwPhotoFor0 = photoFor;
  nuFreePhoto = function(p){
    const ph = _gwPhotoFor0(Object.assign({}, p, { cat:"", gphoto:null }));
    if (ph && ph.url && !nuIsGoogle(ph.url) && !nuIsDead(ph.url)) return ph;
    const x = NU_KTOX[p.id]; if (x && !nuIsDead(x.url)) return Object.assign({ tag:"", example:false }, x);
    if (p.img && !nuIsGoogle(p.img) && !nuIsDead(p.img)) return { url:httpsUrl(p.img), tag:"", example:false, credit:"사진: 한국관광공사 · 공공누리 제1유형(출처 표시)", artist:"한국관광공사" };
    return (COMMONS_GALLERY[p.id] || [])[0] || null;
  };
  const _gwPhotoFor = photoFor;
  photoFor = function(p){ let ph = _gwPhotoFor(p);
    // 구글 사진 주소는 만료되므로(403), 만료되지 않는 자유 이용 사진(위키미디어·관광공사)이 있으면 그것을 먼저 쓴다
    // 사진이 아예 없거나 지워진 곳도 같은 순서로 찾는다: 자유 이용 사진 → 새로 받은 구글 사진 → 없음(그림)
    if (!ph || !ph.url || nuIsGoogle(ph.url) || nuIsDead(ph.url)){ const free = nuFreePhoto(p); if (free) return free;
      const g = gpGet(p.id); if (g) ph = { url:g.url, credit:`사진: ${g.by} · Google 지도`, artist:g.by };
      if (!ph || !ph.url || nuIsDead(ph.url)) return null; }
    if (!ph || !ph.url) return ph; const u = gwImg(ph.url, 640); return u === ph.url ? ph : Object.assign({}, ph, { url:u }); };
}
// 사진이 열리지 않으면(만료·삭제) 그 자리에 그림을 넣는다. 인터넷이 끊긴 때는 만료로 기억하지 않는다.
// 각 <img> 의 onerror(사진 칸 지우기)보다 먼저 받으려고 window 에서 capture 로 듣는다.
const nuArt = p => typeof nuArtSvg === "function" ? nuArtSvg(p) : "";
const nuArtBox = p => { const a = nuArt(p); return a ? `<div class="nu-artbox" role="img" aria-label="그림">${a}<small>그림 · 실제 사진이 아니에요</small></div>` : ""; };
window.addEventListener("error", e=>{
  const im = e.target; if (!im || im.tagName !== "IMG") return;
  if ((nuIsGoogle(im.src) || /^https:\/\/tong\.visitkorea\.or\.kr\//.test(im.src)) && navigator.onLine !== false) NU_DEAD.add(nuPhKey(im.src));
  const box = im.closest("#subPage .dphoto"), m = location.hash.match(/^#d-p-(.+)$/);
  if (!box || !m || typeof byId !== "function") return;
  let id = m[1]; try { id = decodeURIComponent(id); } catch(_) {}
  const p = byId(id), html = p && nuArtBox(p); if (html) box.insertAdjacentHTML("beforebegin", html);   // 이어서 onerror 가 사진 칸을 지운다
}, true);
function nuPhotoUrl(p, w){ const ph = photoFor(p); return ph && ph.url ? (w ? gwImg(ph.url, w) : ph.url) : ""; }
function nuOpenBadge(p){
  const s = status(p);
  if (s.cls==="closed") return `<em class="nu-badge off">오늘 휴무</em>`;
  const o = isToday() ? openNow(p) : null;
  if (o && !o.always) return `<em class="nu-badge ${o.open ? "on" : "off"}">${esc(o.label)}</em>`;
  return "";
}
const nuTag = p => (p.tags||[]).find(x=>!/^(현지인맛집|리뷰많은곳|평점높은곳|요즘핫플)$/.test(x)) || p.cat;
const nuSearchIco = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;

// ───────── 홈 ─────────
// 날씨는 예전 상단과 같은 오늘·내일·모레 3일 칸(region-home.js 의 rhWxHtml, 누르면 주간 날씨)
function nuWxHtml(){ return typeof rhWxHtml==="function" ? rhWxHtml() : ""; }
function nuRegHtml(){
  const nm = state.region==="all" ? "강원 전체" : (typeof rhName==="function" ? rhName(state.region) : nuRegShort());
  return `<div class="nu-reg" data-pos="A3"><h2 class="nu-regname" data-noi18n>${esc(LANG==="ko" ? nm : trStr(nm))}</h2>
    ${ONLY_REGION ? "" : `<button type="button" class="nu-regbtn" data-rhpick="1" data-pos="A4"><span aria-hidden="true">📍</span><span>지역 변경</span></button>`}</div>`;
}
function nuThemesHtml(){
  // 시장투어 칸은 목록 거르기가 아니라 시장투어 화면을 연다(예전 빠른 메뉴 Q3 자리에서 옮겨 옴). 장날이면 배지
  const mk = typeof rhMarketToday==="function" && rhMarketToday();
  return `<nav class="nu-themes" role="tablist" aria-label="테마" data-pos="N3">${NU_THEMES.map(([k,l,i])=>k==="market"
    ? `<button type="button" data-rhsub="market"><span class="nu-ti" aria-hidden="true">${i}${mk ? `<em class="nu-tbadge">장날</em>` : ""}</span><span class="nu-tl">${l}</span></button>`
    : `<button type="button" role="tab" data-nutheme="${k}" aria-selected="${k===NU.theme}"><span class="nu-ti" aria-hidden="true">${i}</span><span class="nu-tl">${l}</span></button>`).join("")}</nav>`;
}
function nuFsubHtml(){
  if (NU.theme!=="food") return "";
  const base = nuFoodBase(), cnt = k => k==="전체" ? base.length : base.filter(p=>nuFsub(p)===k).length;
  return `<div class="nu-fsubs" role="group" aria-label="음식 종류" data-pos="N4">${NU_FSUBS.filter(([k])=>k==="전체" || cnt(k)).map(([k,i])=>
      `<button type="button" data-nufsub="${esc(k)}" aria-pressed="${k===NU.fsub}"><span aria-hidden="true">${i}</span><span>${k}</span><small data-noi18n>${cnt(k)}</small></button>`).join("")}
    <button type="button" class="nu-eat" data-detail="lunch:1"><span aria-hidden="true">🎰</span><span>지금 뭐 먹지?</span></button></div>
    <div class="nu-fsubs nu-ftime" role="group" aria-label="영업시간">${NU_FTIME.map(([k,i,l])=>`<button type="button" data-nuftime="${k}" aria-pressed="${k===NU.ftime}"><span aria-hidden="true">${i}</span><span>${l}</span><small data-noi18n>${base.filter(NU_FTIME_FN[k]).length}</small></button>`).join("")}</div>
    ${NU.ftime==="nobreak" ? `<p class="nu-fnote">브레이크타임이 적혀 있지 않은 곳이에요. 가게 사정에 따라 쉴 수 있으니 오후 3~5시에는 전화로 확인하세요.</p>` : ""}`;
}
// 영업시간 필터(맛집 탭): 아침 일찍(8시 전 오픈) · 브레이크타임 없음(정보 기준) · 지금 영업 중
const nuOpenMin = p => { const h = String(p.hours||""); const m = h.match(/(\d{1,2}):(\d{2})\s*[~\-–]/) || h.match(/(\d{1,2})\s*[~\-–]\s*\d{1,2}\s*시/); return m ? +m[1]*60 + (+m[2]||0) : null; };
const NU_FTIME = [["early","🌅","아침 일찍(8시 전)"],["nobreak","⏱️","브레이크타임 없음"],["open","🕘","지금 영업 중"]];
const NU_FTIME_FN = {
  early: p => { const a = nuOpenMin(p); return (a != null && a < 8*60) || /아침\s*일찍|새벽/.test(String(p.hours||"")); },
  nobreak: p => { const h = String(p.hours||""), a = nuOpenMin(p); if (a == null || /브레이크|휴게|break/i.test(h)) return false;
    const m = h.match(/[~\-–]\s*(\d{1,2}):(\d{2})/); let b = m ? +m[1]*60 + +m[2] : null; if (b != null && b <= a) b += 1440; return b != null && a <= 14*60 && b >= 18*60; },
  open: p => { const o = openNow(p); return !!(o && o.open); }
};
function nuQuickHtml(){
  if (typeof rhShort!=="function") return "";
  const nm = rhShort(state.region);
  // 시장투어는 테마 칸(N3)으로 옮겼다
  const Q = [["📡", `${nm}${rhJosa(nm)} 지금`, `data-rhsub="now"`], ["🌟","이달의 추천",`data-rhsub="month"`],
    ["🌅","일출·야경",`data-rhsub="sun"`], ["🗺️","테마 코스",`data-rhsub="course"`], ["🎰","지금 뭐 먹지?",`data-detail="lunch:1"`], ["🏅","스탬프",`data-tab="journal"`], ["ℹ️","여행 정보",`data-rhsub="info"`]];
  return `<nav class="nu-quick" aria-label="빠른 메뉴" data-pos="C2">${Q.map(([i,l,a,b], n)=>`<button type="button" ${a} data-pos="Q${n+1}"><span aria-hidden="true">${i}</span><span>${l}</span>${b ? `<em>${esc(b)}</em>` : ""}</button>`).join("")}</nav>`;
}
// ───────── 평점: Google 지도 별점·리뷰 수 ─────────
// 네이버는 별점을 공개하지 않고(2021년 폐지) 공식 API 도 없어, 공식으로 받을 수 있는 Google 평점을 'Google' 표시와 함께 보여 주고
// 상세 화면에 '네이버 리뷰 보기' 바로가기를 둔다.
// 자료: web/ratings.json(앱이 직접 정리한 장소, 앱 id 기준 — tools/ratings_sync.py) + web/gmap.json(구글 인기 장소, 구글 장소 번호 gid 기준)
const NU_RATE = { byId:{}, byGid:{} };
function nuRateLoadGmap(g){ ((g && g.items) || []).forEach(it=>{ if (it && it.id && +it.rating) NU_RATE.byGid[it.id] = [+it.rating, +it.reviews || 0, it.gmaps || ""]; });
  ((g && g.stays) || []).forEach(it=>{ if (it && it.id && +it.rating) NU_RATE.byGid[it.id] = [+it.rating, +it.reviews || 0, it.gmaps || ""]; });
  nuMergeStays((g && g.stays) || []); }
// 구글 지도 숙소(gmap.json 의 stays, tools/gmap_discover.py --stays)를 숙소 목록(LODGING)에 더한다.
// 이미 정리해 둔 숙소와 이름이 같거나 200m 안에 같은 이름 핵심어가 있으면 넣지 않는다. 요금은 모르니 예약 앱 비교 링크로 안내한다.
const NU_STAY_KIND = { "호텔":1, "리조트":1, "펜션":1, "게스트하우스":1, "한옥":1 };
function nuMergeStays(list){
  if (typeof LODGING==="undefined" || !Array.isArray(list) || !list.length) return 0;
  const nz = s => String(s||"").replace(/\s|\(.*?\)|호텔|리조트|펜션|게스트하우스|강릉|속초|양양|점$/g, "");
  let n = 0;
  list.forEach(it=>{
    if (!it || !it.id || !it.name || !REG[it.region] || !inApp(it) || !(+it.lat) || LODGING.some(l=>l.id===it.id)) return;
    if (typeof DELETED!=="undefined" && DELETED.has(it.id)) return;
    const k = nz(it.name);
    if (LODGING.some(l=>nz(l.name)===k || (k.length >= 2 && l.lat && kmLine(l, it) < 0.2 && (nz(l.name).includes(k) || k.includes(nz(l.name)))))) return;
    const type = NU_STAY_KIND[it.type] ? it.type : "호텔";
    LODGING.push({ id:it.id, region:it.region, name:String(it.name), type, area:String(it.area || it.city || ""), lat:+it.lat, lng:+it.lng,
      price:"예약 앱에서 확인", why:"구글 지도에서 평점이 좋은 숙소예요.", tip:"요금·객실 구성은 날짜마다 달라요. 예약 앱에서 비교해 보세요.", q:String(it.name), source:"gmap" });
    if (it.photo && it.photo.url && typeof STAY_PH==="object" && !STAY_PH[it.id]) STAY_PH[it.id] = gpGet(it.id) || { url:it.photo.url, by:it.photo.by || "" };
    n++;
  });
  return n;
}
// 평점 기준: 네이버(운영자가 네이버 플레이스에서 확인해 입력한 OWNER.nrate) → 없으면 Google. [별점, 리뷰 수, 링크, 출처]
function nuGoogleRating(p){
  if (!p) return null;
  const r = NU_RATE.byId[p.id] || (p.gid && NU_RATE.byGid[p.gid]) || NU_RATE.byGid[p.id];
  return r && r[0] >= 1 && r[0] <= 5 ? [r[0], r[1], r[2], "Google"] : null;
}
function nuNaverRating(p){
  const v = p && typeof OWNER==="object" && OWNER.nrate && OWNER.nrate[p.id];
  return v && +v[0] > 0 && +v[0] <= 5 ? [+v[0], +v[1] || 0, "", "네이버", v[2] || ""] : null;
}
function nuRating(p){ return nuNaverRating(p) || nuGoogleRating(p); }
const nuRevFmt = n => n >= 10000 ? (n/1000).toFixed(0) + "k" : n >= 1000 ? (n/1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n||0);
const nuStars = (r, src) => src==="네이버" ? (Math.round(r*100)/100).toFixed(2).replace(/0$/, "") : r.toFixed(1);   // 네이버는 소수 둘째 자리까지(예: 4.62)
function nuRateHtml(p, cls){
  const r = nuRating(p); if (!r) return "";
  const nv = r[3]==="네이버";
  return `<span class="nu-rate ${cls||""}${nv ? " nv" : ""}" data-noi18n title="${r[3]}"><i aria-hidden="true">★</i><b>${nuStars(r[0], r[3])}</b>${r[1] ? `<small>(${nuRevFmt(r[1])})</small>` : ""}<em>${nv ? "N" : "Google"}</em></span>`;
}
(async function nuRateInit(){
  try { nuRateLoadGmap(JSON.parse(localStorage.getItem("gw_gmap") || "null")); } catch(_) {}
  const get = async f => { try { const r = await fetch(GH.raw + f + "?t=" + Math.floor(Date.now() / 36e5), { cache:"no-store" }); return r.ok ? r.json() : null; } catch(_) { return null; } };
  const [rt, gm] = await Promise.all([get("ratings.json"), Object.keys(NU_RATE.byGid).length ? null : get("gmap.json")]);
  if (rt && rt.items && typeof rt.items === "object") for (const [id, v] of Object.entries(rt.items)) if (Array.isArray(v) && +v[0]) NU_RATE.byId[id] = [+v[0], +v[1] || 0, String(v[2] || "")];
  if (gm) nuRateLoadGmap(gm);
  if (Object.keys(NU_RATE.byId).length || Object.keys(NU_RATE.byGid).length){ nuList(); }
})();

// 목록 보기: 한 줄에 1장(큰 사진) · 2장 · 4장. 휴대폰에 기억한다
const NU_COLS = [1, 2, 4];
NU.cols = (()=>{ try { const c = +localStorage.getItem("gw_nu_cols"); return NU_COLS.includes(c) ? c : 1; } catch(_) { return 1; } })();
const nuPage = () => ({ 1:12, 2:16, 4:24 })[NU.cols] || 12;
NU.n = nuPage();
const NU_COL_ICO = {
  1:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2.5"/></svg>`,
  2:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="7.5" height="16" rx="2"/><rect x="13" y="4" width="7.5" height="16" rx="2"/></svg>`,
  4:`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.8"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.8"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.8"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.8"/></svg>`
};
function nuColsHtml(){
  return `<span class="nu-cols" role="group" aria-label="목록 보기" data-pos="N8">${NU_COLS.map(c=>`<button type="button" data-nucols="${c}" aria-pressed="${c===NU.cols}" aria-label="${c}장씩 보기">${NU_COL_ICO[c]}</button>`).join("")}</span>`;
}

function nuCard(p){
  const u = nuPhotoUrl(p, NU.cols > 1 ? 480 : 640), fav = state.favs.includes(p.id);
  const sig = (p.cat==="맛집" || p.cat==="카페") && typeof sigShort==="function" ? sigShort(p) : String(p.sig||"").split(/[,，]/)[0].trim();
  return `<article class="nu-card">
    <button type="button" class="nu-cmain" data-detail="p:${esc(p.id)}" aria-label="${esc(p.name)} 자세히 보기">
      <span class="nu-cph${u ? "" : " noimg"}" data-pc="${esc(p.cat||"")}">${nuArt(p) || `<i class="nu-cemo" aria-hidden="true">${catEmoji(p.cat)}</i>`}${u ? rhImg(u, "") : ""}
        <span class="nu-ctop"><em class="nu-tag">#${esc(nuTag(p))}</em>${nuOpenBadge(p)}</span>${nuRateHtml(p, "ph")}</span>
      <span class="nu-cbody"><b class="nu-cname">${esc(p.name)}</b>
        <small class="nu-cmeta"><span>${esc(nuRegOf(p))}</span> · <span>${esc(p.cat)}</span>${p.area ? ` · <span>${esc(p.area)}</span>` : ""}${(MYPOS && p.lat) ? ` · <span data-noi18n>${esc(medKm(kmLine(MYPOS, p)))}</span>` : ""}</small>
        ${sig ? `<span class="nu-csig">${esc(sig)}</span>` : ""}</span>
    </button>
    <button type="button" class="nu-fav${fav ? " on" : ""}" data-fav="${esc(p.id)}" aria-pressed="${fav}" aria-label="${fav ? "찜 해제" : "찜하기"}">${fav ? ICO.heartOn : ICO.heart}</button>
  </article>`;
}
function nuList(){
  const box = document.getElementById("nuList"); if (!box) return;
  const stay = NU.theme==="stay", L = nuPlaces(), shown = L.slice(0, NU.n);
  const cnt = document.getElementById("nuCount"); if (cnt) cnt.textContent = L.length;
  const lbl = document.getElementById("nuCountLbl"); if (lbl) lbl.textContent = stay ? "숙소" : "추천 장소";
  box.classList.toggle("stays", stay);
  NU_COLS.forEach(c=>box.classList.toggle("c" + c, !stay && c===NU.cols));   // 숙소 카드는 예약 링크가 많아 항상 1장씩
  // 숙소는 예전 '숙소' 화면과 같은 카드(예약 비교·후기·지도 링크, 이 숙소에서 출발)
  // 숙소 카드 제목 옆에도 Google 평점
  const one = stay ? (l => typeof stayCard==="function" ? stayCard(l, null).replace("</h3>", "</h3>" + nuRateHtml(l, "st")) : "") : nuCard;
  box.innerHTML = L.length ? shown.map(one).join("") + (L.length > shown.length ? `<button type="button" class="nu-more" data-numore><span>더 보기</span> · <span data-noi18n>${L.length - shown.length}</span></button>` : "")
    : `<div class="nu-empty">${stay ? "이 지역은 아직 정리한 숙소가 없어요." : "조건에 맞는 장소가 없어요."}</div>`;
}
function nuHomeHtml(){
  return `<div class="nu-home">
    <div class="nu-top" data-pos="N1">
      <div class="nu-bar"><h1 class="nu-logo" data-noi18n>강릉,<span>do!</span></h1>
        <button type="button" class="nu-search" data-nusearch data-pos="N2">${nuSearchIco}<span>어디로 떠나볼까요? (강릉, 오션뷰…)</span></button>
        <button type="button" class="nu-lang" data-nulang aria-label="Language" data-noi18n data-pos="A1">${({ko:"KO",en:"EN",zh:"中",ja:"日"})[LANG] || "KO"}</button></div>
    </div>
    <div class="nu-pad">
      ${typeof rhNoticeHtml==="function" ? rhNoticeHtml() : ""}
      <div id="nuReg">${nuRegHtml()}</div>
      <div id="nuWx" class="nu-wx2" data-pos="A2">${nuWxHtml()}</div>
      <div id="nuThemes">${nuThemesHtml()}</div>
      <div id="nuFsub">${nuFsubHtml()}</div>
      ${nuQuickHtml()}
      <div class="nu-lh" data-pos="N5"><span class="nu-lht"><span id="nuCountLbl">추천 장소</span> <b id="nuCount" data-noi18n>0</b><span>곳</span></span>
        <span class="nu-lhr">${nuColsHtml()}<button type="button" class="nu-sort" data-nusort>${NU.near ? "가까운순 정렬" : "인기순 정렬"}</button></span></div>
      <div id="nuList" class="nu-list" data-pos="N6"></div>
      ${typeof hpBannerHtml==="function" ? `<div class="nu-promo">${hpBannerHtml()}</div>` : ""}
    </div>
    <button type="button" class="nu-mapbtn" data-tab="map" data-pos="N7"><span>지도 보기</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg></button>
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
  const u = nuPhotoUrl(p, 320), fav = state.favs.includes(p.id), k = NU_KIND(p);
  const dir = typeof kakaoDir==="function" ? safeUrl(kakaoDir(p), "") : "";
  return `<div class="nu-pc">
    <div class="nu-pcrow">
      <button type="button" class="nu-pcph${u ? "" : " noimg"}" data-pc="${esc(p.cat||"")}" data-detail="p:${esc(p.id)}" aria-label="${esc(p.name)} 자세히 보기">${nuArt(p) || `<i aria-hidden="true">${catEmoji(p.cat)}</i>`}${u ? rhImg(u, "") : ""}</button>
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
  el.innerHTML = `<div class="nu-map" id="nuMap" data-pos="M4"></div>
    <div class="nu-mtop">
      <div class="nu-mbar"><button type="button" class="nu-search" data-nusearch data-pos="M1">${nuSearchIco}<span>${ONLY_REGION ? "장소, 태그 검색…" : "강원 장소, 태그 검색…"}</span></button>
        <button type="button" class="nu-mwx" data-detail="wx:1" data-noi18n aria-label="weather" data-pos="M2">${d ? `${wxSym(d.s)[0]} ${wxDeg(d.hi)}` : "🧭"}</button></div>
      <nav class="nu-mkinds" aria-label="분류" data-pos="M3">${NU_KINDS.map(([k,l,i])=>`<button type="button" data-nukind="${k}" aria-pressed="${k===NU.mapKind}"><span aria-hidden="true">${i}</span><span>${l}</span></button>`).join("")}</nav>
    </div>
    <button type="button" class="nu-me" data-nume aria-label="내 위치" data-pos="M5"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7.5"/></svg></button>
    <div class="nu-sheet${NU.sheetOpen ? " open" : ""}" id="nuSheet" data-pos="M6">${nuSheetHtml()}</div>`;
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
  const wx = document.getElementById("nuWx"); if (wx){ const h = nuWxHtml(); if (wx.dataset.h !== h){ wx.dataset.h = h; wx.innerHTML = h; } }
  const rg = document.getElementById("nuReg"); if (rg){ const h = nuRegHtml(); if (rg.dataset.h !== h){ rg.dataset.h = h; rg.innerHTML = h; } }
  // 운영자 로그인·로그아웃 직후 더보기의 관리자 입구(R3)를 바로 바꾼다
  const adm = document.querySelector("#tab-more .nu-admin");
  if (adm && (adm.dataset.tab==="ops") !== !!state.isOps && typeof renderMore==="function") renderMore();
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
  const pos = document.body.classList.contains("showpos");
  top.innerHTML = `<div class="nu-mgrid" data-pos="R1">
      <button type="button" data-tab="my"><span aria-hidden="true">👤</span><b>마이페이지</b></button>
      <button type="button" data-tab="coupons"><span aria-hidden="true">🎟️</span><b>쿠폰북</b></button>
      <button type="button" data-tab="transit"><span aria-hidden="true">🚄</span><b>교통</b></button>
      <button type="button" data-tab="season"><span aria-hidden="true">🎉</span><b>계절 & 행사</b></button>
      <button type="button" data-tab="deals"><span aria-hidden="true">🏷️</span><b>할인 방법</b></button>
      <button type="button" data-tab="souv"><span aria-hidden="true">🎁</span><b>특산품·선물</b></button>
      <button type="button" data-openfac="wc"><span aria-hidden="true">🚻</span><b>공중화장실</b></button>
      <button type="button" data-openfac="pk"><span aria-hidden="true">🅿️</span><b>공영주차장</b></button>
      <button type="button" data-rhsub="info"><span aria-hidden="true">ℹ️</span><b>여행 정보</b></button>
      <button type="button" data-detail="lunch:1"><span aria-hidden="true">🎰</span><b>지금 뭐 먹지?</b></button>
      <button type="button" data-tab="journal"><span aria-hidden="true">🏅</span><b>스탬프</b></button>
      <button type="button" data-nushowpos="1" aria-pressed="${pos}"><span aria-hidden="true">🔢</span><b>화면 위치 번호</b></button></div>
    <div class="nu-langrow" data-pos="R2"><b>언어</b><span class="seg" role="group" aria-label="Language" data-noi18n>${Object.entries({ ko:"한국어", en:"EN", zh:"中文", ja:"日本語" }).map(([k,v])=>`<button type="button" data-lang="${k}" aria-pressed="${k===LANG}">${v}</button>`).join("")}</span></div>
    ${window.APK_BUILD ? (state.isOps
      ? `<button type="button" class="nu-admin on" data-tab="ops" data-pos="R3"><span aria-hidden="true">⚙️</span><span><b>관리자 메뉴</b><small>장소·네이버 평점·공지·이달의 추천·수익 설정</small></span><em>›</em></button>`
      : `<button type="button" class="nu-admin" data-apkops="open" data-scrollentry="1" data-pos="R3"><span aria-hidden="true">🔐</span><span><b>운영자 로그인</b><small>관리자만 쓰는 메뉴예요</small></span><em>›</em></button>`) : ""}`;
  el.prepend(top);
  // 아래 목록 정리: 위 격자와 겹치는 메뉴·새 화면에서 쓰지 않는 메뉴는 빼고, 이름을 새 화면에 맞춘다
  const DUP = ["가볼 곳", "계절&행사", "특산품·기념 선물", "교통", "할인 방법"];
  el.querySelectorAll(".mrow").forEach(row=>{
    const b = row.querySelector(".mtx b"), t = b ? b.textContent.trim() : "";
    if (DUP.includes(t) || row.hasAttribute("data-leedit")) { row.remove(); return; }
    if (t==="오늘 점심 뭐 먹지?"){ b.textContent = "지금 뭐 먹지?"; const s = row.querySelector(".mtx small"); if (s) s.textContent = "룰렛·사다리·카드로 오늘 먹을 곳 정하기"; }
  });
};

// ───────── 관리자 메뉴(운영 화면): 섹션 바로가기 + 네이버 평점 입력 ─────────
// 네이버는 평점을 주는 공식 API 가 없어(지역 검색 API 에 평점·리뷰 수 항목 없음) 운영자가 네이버 플레이스에서 확인해 입력한다.
// 저장은 장소 관리와 같은 길(pmChanged → pmSave → owner.json)로 공개된다.
const NR = { region:null, q:"", only:false, page:0, msg:"", err:"" };
const NR_N = 30;
const nrToday = () => typeof isoLocal==="function" ? isoLocal(new Date()) : new Date().toISOString().slice(0, 10);
function nrList(){
  const reg = NR.region || (state.region!=="all" && REG[state.region] ? state.region : "gangneung");
  const L = PLACES.filter(p=>p.region===reg && !HIDDEN.has(p.id)).concat((typeof LODGING!=="undefined" ? LODGING : []).filter(l=>l.region===reg));
  const sc = new Map(L.map(p=>[p.id, (typeof nuScore==="function" && PLACES.includes(p) ? nuScore(p) : 0) + (nuGoogleRating(p) ? Math.log10(1 + nuGoogleRating(p)[1]) : 0)]));
  const q = NR.q.trim().toLowerCase();
  return L.filter(p=>(!q || String(p.name).toLowerCase().includes(q)) && (!NR.only || !nuNaverRating(p)))
    .sort((a,b)=>sc.get(b.id) - sc.get(a.id) || KO_COLL.compare(a.name, b.name));
}
function nrHtml(){
  const reg = NR.region || (state.region!=="all" && REG[state.region] ? state.region : "gangneung");
  const all = nrList(), pages = Math.max(1, Math.ceil(all.length / NR_N)); NR.page = Math.min(NR.page, pages - 1);
  const L = all.slice(NR.page * NR_N, NR.page * NR_N + NR_N), done = Object.keys(OWNER.nrate || {}).length;
  const regName = id => (REG[id] || {}).name || id;
  return `<section class="revbox pm nu-nr" id="nrBox" aria-label="네이버 평점" data-pos="R4">
    <h2>⭐ 네이버 평점 입력</h2>
    <p class="meta">네이버 지도 앱/웹에서 가게를 찾아 <b>별점과 리뷰 수</b>를 적어 주세요. 앱은 네이버 평점을 먼저 보여 주고, 비어 있는 곳만 Google 평점을 보여 줘요.
      네이버 별점은 사업자가 공개한 가게에만 보여요 — 별점이 없으면 비워 두면 돼요. 지금까지 입력: <b>${done}곳</b></p>
    <div class="filters nu-nrf"><select id="nrRegion" aria-label="지역">${REGIONS.map(r=>`<option value="${esc(r.id)}" ${r.id===reg?"selected":""}>${esc(r.name)}</option>`).join("")}</select>
      <input id="nrQ" type="search" placeholder="가게 이름으로 찾기" value="${esc(NR.q)}">
      <label class="pmday"><input type="checkbox" id="nrOnly" ${NR.only?"checked":""}> 아직 안 넣은 곳만</label></div>
    <p class="meta">${esc(regName(reg))} ${all.length}곳 · ${NR.page + 1}/${pages}쪽 (인기·리뷰 많은 순)</p>
    <ul class="nu-nrlist">${L.map(p=>{ const nv = nuNaverRating(p), gg = nuGoogleRating(p);
      const q = (REG[p.region] ? REG[p.region].name.split("·")[0] + " " : "") + p.name;
      const nurl = safeUrl("https://map.naver.com/p/search/" + encodeURIComponent(q), "");
      return `<li data-nrid="${esc(p.id)}"><div class="nu-nrt"><b>${esc(p.name)}</b><small>${esc(p.cat || p.type || "")}${p.area ? " · " + esc(p.area) : ""}${gg ? ` · Google ★${gg[0].toFixed(1)} (${gg[1]})` : ""}${nv && nv[4] ? ` · 네이버 입력 ${esc(nv[4])}` : ""}</small></div>
        <div class="nu-nri"><label>★<input type="number" inputmode="decimal" step="0.01" min="0" max="5" data-nrr value="${nv ? nv[0] : ""}" placeholder="4.52" aria-label="${esc(p.name)} 네이버 별점"></label>
          <label>리뷰<input type="number" inputmode="numeric" step="1" min="0" data-nrn value="${nv ? nv[1] : ""}" placeholder="1234" aria-label="${esc(p.name)} 네이버 리뷰 수"></label>
          ${nurl ? `<a class="btn ghost" href="${esc(nurl)}" target="_blank" rel="noopener">네이버 ↗</a>` : ""}</div></li>`; }).join("") || `<li class="meta">조건에 맞는 곳이 없어요.</li>`}</ul>
    <div class="row nu-nrb"><button type="button" class="btn ghost" data-nrpage="-1" ${NR.page===0?"disabled":""}>‹ 이전</button><button type="button" class="btn ghost" data-nrpage="1" ${NR.page>=pages-1?"disabled":""}>다음 ›</button>
      <button type="button" class="btn" data-nrsave="1" ${PM.busy?"disabled":""}>이 쪽 저장하고 공개</button></div>
    ${NR.err ? `<p class="errline">${esc(NR.err)}</p>` : ""}${NR.msg ? `<p class="okline">${esc(NR.msg)}</p>` : ""}
  </section>`;
}
function nrMount(){
  const ops = document.getElementById("tab-ops"); if (!ops || !state.isOps || !ops.innerHTML) return;
  let box = document.getElementById("nrBox");
  const html = nrHtml();
  if (box){ box.outerHTML = html; }
  else {
    const pm = [...ops.querySelectorAll("section")].find(s=>/장소 관리/.test((s.querySelector("h2")||{}).textContent || ""));
    pm ? pm.insertAdjacentHTML("afterend", html) : ops.insertAdjacentHTML("beforeend", html);
  }
  auMount(ops);   // 폐업 후보·확인 필요(R6): 바로가기 줄을 만들기 전에 넣는다
  // 섹션 바로가기: 운영 화면이 길어 원하는 칸으로 바로 간다
  let jump = document.getElementById("opsJump");
  const heads = [...ops.querySelectorAll("section > h2, .revbox > h2, details > summary h2")].filter(h=>h.textContent.trim());
  if (!jump){ jump = document.createElement("nav"); jump.id = "opsJump"; jump.className = "nu-opsjump"; jump.setAttribute("aria-label", "관리자 메뉴 바로가기"); jump.dataset.pos = "R5"; ops.prepend(jump); }
  jump.innerHTML = heads.map((h, i)=>{ h.dataset.opsh = i; return `<button type="button" data-opsjump="${i}">${esc(h.textContent.replace(/[▾▸]/g, "").trim().slice(0, 14))}</button>`; }).join("");
}
if (typeof renderOps==="function"){
  const _nuRenderOps = renderOps;
  renderOps = function(){ _nuRenderOps(); try { nrMount(); } catch(e){ console.error(e); } };
}
function nrSave(){
  const box = document.getElementById("nrBox"); if (!box) return;
  NR.err = NR.msg = "";
  // 먼저 모두 검사하고(잘못된 줄이 하나라도 있으면 아무것도 바꾸지 않는다), 통과하면 한꺼번에 반영한다
  const set = {}, del = [], bad = [];
  box.querySelectorAll("[data-nrid]").forEach(li=>{
    const id = li.dataset.nrid, rv = li.querySelector("[data-nrr]").value.trim(), cv = li.querySelector("[data-nrn]").value.trim();
    const cur = OWNER.nrate[id];
    if (!rv){ if (cur) del.push(id); return; }
    const r = Math.round(parseFloat(rv) * 100) / 100, c = cv ? Math.round(+cv) : 0;
    if (!(r > 0 && r <= 5) || !isFinite(c) || c < 0){ bad.push((li.querySelector(".nu-nrt b")||{}).textContent || id); return; }
    if (!cur || cur[0]!==r || cur[1]!==c) set[id] = [r, c, nrToday()];
  });
  if (bad.length){ NR.err = `별점은 0보다 크고 5 이하로 적어 주세요(저장하지 않았어요): ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? " 외" : ""}`; nrMount(); return; }
  const n = Object.keys(set).length + del.length;
  if (!n){ NR.msg = "바뀐 값이 없어요."; nrMount(); return; }
  Object.assign(OWNER.nrate, set); del.forEach(id=>delete OWNER.nrate[id]);
  NR.msg = "저장하는 중…"; nrMount();
  if (typeof pmChanged==="function") pmChanged();
  // 장소 관리와 같은 저장 길. 실패하면 pmSave 가 PM.err 에 까닭을 남기고, 바꾼 값은 이 휴대폰에 남아 다시 누르면 된다
  Promise.resolve(typeof pmSave==="function" ? pmSave() : null).then(()=>{
    if (PM.err){ NR.msg = ""; NR.err = `${n}곳을 바꿨지만 아직 공개하지 못했어요. ` + PM.err; }
    else NR.msg = `${n}곳 저장했어요. 공개까지 길게는 5분 걸려요.`;
    nrMount(); renderGrid();
  });
}
document.addEventListener("click", e=>{
  const j = e.target.closest("[data-opsjump]");
  if (j){ const h = document.querySelector(`#tab-ops [data-opsh="${j.dataset.opsjump}"]`); if (h){ const bar = document.getElementById("pageBar");
    window.scrollTo({ top: h.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 10, behavior:"smooth" }); } return; }
  const pg = e.target.closest("[data-nrpage]"); if (pg){ NR.page = Math.max(0, NR.page + (+pg.dataset.nrpage)); NR.msg = NR.err = ""; nrMount(); document.getElementById("nrBox")?.scrollIntoView({ block:"start" }); return; }
  if (e.target.closest("[data-nrsave]")){ nrSave(); return; }
});
document.addEventListener("change", e=>{
  if (e.target.id==="nrRegion"){ NR.region = e.target.value; NR.page = 0; NR.msg = NR.err = ""; nrMount(); }
  else if (e.target.id==="nrOnly"){ NR.only = e.target.checked; NR.page = 0; nrMount(); }
});
let NR_QT = 0;
document.addEventListener("input", e=>{ if (e.target.id!=="nrQ") return; clearTimeout(NR_QT);
  NR_QT = setTimeout(()=>{ NR.q = e.target.value; NR.page = 0; nrMount(); const i = document.getElementById("nrQ"); if (i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); });

// ───────── 자동 점검 결과(web/audit.json, tools/place_audit.py 가 매주 만든다) ─────────
// - 사진·주소가 비어 있던 곳은 구글에서 같은 가게로 확인된 값으로 채운다(앱 화면에서만, 원본 자료는 그대로).
// - 폐업 후보·확인 필요 목록은 관리자 메뉴에 보여 주고, 지우기는 운영자가 직접 누를 때만 한다(자동 삭제 없음).
const AU = { data:null, msg:"", err:"", dirty:0, open:false };
function auItem(id){ return (typeof byId==="function" && byId(id)) || (typeof LODGING!=="undefined" && LODGING.find(l=>l.id===id)) || null; }
function auApply(){
  const f = AU.data && AU.data.fill; if (!f) return 0; let n = 0;
  if (f.addr && typeof f.addr==="object") for (const [id, a] of Object.entries(f.addr)){ const p = auItem(id); if (p && !String(p.addr||"").trim() && typeof a==="string" && a.includes("강원")){ p.addr = a.slice(0, 120); n++; } }
  if (f.photo && typeof f.photo==="object") for (const [id, ph] of Object.entries(f.photo)){ const p = auItem(id);
    if (p && ph && typeof ph.url==="string" && /^https:\/\//.test(ph.url) && !(typeof photoFor==="function" && photoFor(p))){ p.gphoto = { url:ph.url, by:String(ph.by || "Google").slice(0, 60) }; n++; } }
  return n;
}
function auRows(list){
  return (Array.isArray(list) ? list : []).filter(x=>x && x.id && auItem(x.id) && !(typeof DELETED!=="undefined" && DELETED.has(x.id)) && !(OWNER.auditok && OWNER.auditok[x.id]));
}
// 만료되지 않는 자유 이용 사진(data/photos-extra.json: 위키미디어 공용, 관광공사 공공누리 1·3유형): 사진이 없거나 구글 사진뿐인 곳에 쓴다. 출처·라이선스를 그대로 표시한다
(async function nuPhotoExtra(){
  try { const r = await fetch("data/photos-extra.json", { cache:"no-cache" }); if (!r.ok) return; const x = await r.json(); let n = 0;
    for (const [id, v] of Object.entries(x || {})){
      const kl = v && /^KOGL-([13])$/.exec(v.license || "");
      if (kl && /^https:\/\/tong\.visitkorea\.or\.kr\//.test(v.url || "")){
        NU_KTOX[id] = { url:v.url, artist:"한국관광공사", credit:"사진: 한국관광공사 · 공공누리 " + (kl[1]==="1" ? "제1유형(출처 표시)" : "제3유형(출처 표시·변경 금지)") }; n++; continue; }
      const p = typeof byId==="function" && byId(id);
      if ((!p && !id.startsWith("g-")) || !v || typeof v.url!=="string" || !/^https:\/\/upload\.wikimedia\.org\//.test(v.url)) continue;
      const cur = p && photoFor(p); if (cur && !nuIsGoogle(cur.url)) continue;   // 구글 사진(만료됨)보다 자유 이용 사진을 먼저. 구글 지도 장소(g-)는 나중에 불러오므로 먼저 적어 둔다
      PHOTOS[id] = { url:v.url, artist:String(v.artist||"작가 미상").slice(0, 80), license:String(v.license||"").slice(0, 40), page:/^https:\/\/commons\.wikimedia\.org\//.test(v.page||"") ? v.page : "" }; n++; }
    if (n) { try { nuList(); } catch(_) {} }
  } catch(_) {}
})();
(async function gpInit(){
  gpStays();
  try { const r = await fetch(GH.raw + "gphotos.json?t=" + Math.floor(Date.now() / 36e5), { cache:"no-store" }); if (!r.ok) return; const t = await r.text();
    if (!gpTake(JSON.parse(t))) return; try { localStorage.setItem("gw_gphotos", t); } catch(_) {}
    gpStays(); nuList(); } catch(_) {}
})();
(async function auInit(){
  try { const r = await fetch(GH.raw + "audit.json?t=" + Math.floor(Date.now() / 36e5), { cache:"no-store" }); if (!r.ok) return; AU.data = await r.json(); } catch(_) { return; }
  if (auApply()) { try { nuList(); } catch(_) {} }
  if (state.isOps) { try { renderOps(); } catch(_) {} }
})();
const auDate = ms => { const d = new Date(+ms || 0); return +ms ? `${d.getMonth() + 1}/${d.getDate()}` : "-"; };
function auRowHtml(x, closed){
  const p = auItem(x.id), reg = p && REG[p.region] ? REG[p.region].name.split("·")[0] : "", q = (reg ? reg + " " : "") + (p ? p.name : x.name);
  const nurl = safeUrl("https://map.naver.com/p/search/" + encodeURIComponent(q), ""), gurl = safeUrl("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q), "");
  return `<li data-auid="${esc(x.id)}"><div class="nu-nrt"><b>${esc(p ? p.name : x.name)}</b><small>${esc(p ? (p.cat || p.type || "") : "")}${p && p.area ? " · " + esc(p.area) : ""} · ${esc(x.reason || "")}${x.at ? " · " + auDate(x.at) : ""}</small></div>
    <div class="nu-nri">${nurl ? `<a class="btn ghost" href="${esc(nurl)}" target="_blank" rel="noopener">네이버 ↗</a>` : ""}${gurl ? `<a class="btn ghost" href="${esc(gurl)}" target="_blank" rel="noopener">Google ↗</a>` : ""}
      ${closed ? `<button type="button" class="btn" data-audel="${esc(x.id)}">삭제</button>` : ""}<button type="button" class="btn ghost" data-auok="${esc(x.id)}">${closed ? "폐업 아님" : "확인함"}</button></div></li>`;
}
function auHtml(){
  const d = AU.data, closed = auRows(d && d.closed), review = auRows(d && d.review);
  const nf = d && d.fill ? Object.keys(d.fill.addr || {}).length + Object.keys(d.fill.photo || {}).length : 0;
  const head = `<h2>🔎 장소 점검</h2>`;
  if (!d) return `<section class="revbox pm nu-au" id="auBox" data-pos="R6">${head}<p class="meta">아직 점검 결과가 없어요. 매주 일요일 새벽에 자동으로 점검해요. (GitHub 작업 ‘장소 점검’을 직접 실행해도 돼요)</p></section>`;
  const checked = Object.keys(d.checked || {}).length;
  return `<section class="revbox pm nu-au" id="auBox" data-pos="R6">${head}
    <p class="meta">구글 정보로 매주 자동 점검해요(AI 비용 없음). 마지막 점검 ${auDate(d.rev)} · 확인한 장소 ${checked}곳 · 빈 사진·주소 채움 ${nf}건.
      <b>폐업 후보라도 자동으로 지우지 않아요</b> — 직접 확인한 뒤 ‘삭제’를 눌러 주세요. 지운 뒤에는 아래 ‘저장하고 공개’를 눌러야 다른 휴대폰에도 반영돼요.</p>
    <h3 class="dh">폐업 후보 <small>(${closed.length})</small></h3>
    <ul class="nu-nrlist">${closed.map(x=>auRowHtml(x, true)).join("") || `<li class="meta">폐업 후보가 없어요.</li>`}</ul>
    <h3 class="dh">확인 필요 <small>(${review.length})</small></h3>
    ${review.length ? `<details ${AU.open ? "open" : ""} id="auRev"><summary>임시 휴업·구글에서 못 찾은 곳 보기</summary><ul class="nu-nrlist">${review.slice(0, 100).map(x=>auRowHtml(x, false)).join("")}</ul>${review.length > 100 ? `<p class="meta">100곳까지만 보여요.</p>` : ""}</details>` : `<p class="meta">확인할 곳이 없어요.</p>`}
    <div class="row nu-nrb"><button type="button" class="btn" data-ausave="1" ${AU.dirty && !PM.busy ? "" : "disabled"}>${AU.dirty ? `바뀐 ${AU.dirty}건 ` : ""}저장하고 공개</button></div>
    ${AU.err ? `<p class="errline">${esc(AU.err)}</p>` : ""}${AU.msg ? `<p class="okline">${esc(AU.msg)}</p>` : ""}</section>`;
}
function auMount(ops){
  if (!ops || !state.isOps) return;
  const html = auHtml(), box = document.getElementById("auBox");
  if (box){ const open = document.getElementById("auRev"); if (open) AU.open = open.open; box.outerHTML = auHtml(); return; }
  const nr = document.getElementById("nrBox"); nr ? nr.insertAdjacentHTML("afterend", html) : ops.insertAdjacentHTML("beforeend", html);
}
function auPublish(msgOk){
  if (typeof pmChanged==="function") pmChanged();
  AU.msg = "저장하는 중…"; AU.err = ""; auMount(document.getElementById("tab-ops"));
  Promise.resolve(typeof pmSave==="function" ? pmSave() : null).then(()=>{
    if (PM.err){ AU.msg = ""; AU.err = "아직 공개하지 못했어요. " + PM.err; }
    else { AU.msg = msgOk; AU.dirty = 0; }
    auMount(document.getElementById("tab-ops")); try { renderGrid(); renderTop(); } catch(_) {}
  });
}
document.addEventListener("click", e=>{
  const del = e.target.closest("[data-audel]");
  if (del){ const id = del.dataset.audel, p = auItem(id); if (!p || !confirm(`‘${p.name}’을(를) 지울까요?\n(폐업이 맞는지 네이버·Google 로 먼저 확인해 주세요)`)) return;
    pmDelete(id); AU.dirty++; AU.msg = `‘${p.name}’을(를) 지웠어요. 아래 ‘저장하고 공개’를 눌러 주세요.`; AU.err = ""; auMount(document.getElementById("tab-ops")); renderGrid(); return; }
  const ok = e.target.closest("[data-auok]");
  if (ok){ OWNER.auditok[ok.dataset.auok] = nrToday(); AU.dirty++; AU.msg = ""; auMount(document.getElementById("tab-ops")); return; }
  if (e.target.closest("[data-ausave]")){ auPublish("저장했어요. 공개까지 길게는 5분 걸려요."); return; }
});

// ───────── 클릭 ─────────
document.addEventListener("click", e=>{
  // 더보기 격자의 "화면 위치 번호"는 아래 목록의 원래 단추(main.js 의 [data-showpos] 처리)를 대신 누른다
  const sp = e.target.closest("[data-nushowpos]"); if (sp){ document.querySelector("#tab-more .mrow[data-showpos]")?.click(); return; }
  const t = e.target.closest("[data-nutheme],[data-nufsub],[data-nuftime],[data-nucols],[data-nusort],[data-numore],[data-nusearch],[data-nulang],[data-nukind],[data-nupin],[data-nusheet],[data-nume]"); if (!t) return;
  if (t.dataset.nutheme){ NU.theme = t.dataset.nutheme; NU.n = nuPage(); NU.fsub = "전체"; NU.ftime = ""; try { sessionStorage.setItem("gw_nu_theme", NU.theme); } catch(_) {}
    document.querySelectorAll("[data-nutheme]").forEach(b=>b.setAttribute("aria-selected", b===t));
    const fs = document.getElementById("nuFsub"); if (fs) fs.innerHTML = nuFsubHtml(); nuList(); return; }
  if (t.dataset.nufsub){ NU.fsub = t.dataset.nufsub; NU.n = nuPage(); document.querySelectorAll("[data-nufsub]").forEach(b=>b.setAttribute("aria-pressed", b===t)); nuList(); return; }
  if (t.dataset.nuftime){ NU.ftime = NU.ftime===t.dataset.nuftime ? "" : t.dataset.nuftime; NU.n = nuPage(); const fs = document.getElementById("nuFsub"); if (fs) fs.innerHTML = nuFsubHtml(); nuList(); return; }
  if (t.dataset.nucols){ const c = +t.dataset.nucols; if (!NU_COLS.includes(c) || c===NU.cols) return;
    NU.cols = c; NU.n = Math.max(NU.n, nuPage()); try { localStorage.setItem("gw_nu_cols", String(c)); } catch(_) {}
    document.querySelectorAll("[data-nucols]").forEach(b=>b.setAttribute("aria-pressed", b===t)); nuList(); return; }
  if (t.hasAttribute("data-nusort")){ NU.near = !NU.near; t.textContent = NU.near ? "가까운순 정렬" : "인기순 정렬";
    if (NU.near && !MYPOS && typeof findPosForSort==="function") findPosForSort(true); nuList(); return; }
  if (t.hasAttribute("data-numore")){ NU.n += nuPage(); nuList(); return; }
  if (t.hasAttribute("data-nusearch")){ openSearch(); return; }
  if (t.hasAttribute("data-nulang")){ const order = ["ko","en","zh","ja"]; setLang(order[(order.indexOf(LANG) + 1) % order.length]); renderPlaces(); return; }
  if (t.dataset.nukind){ NU.mapKind = t.dataset.nukind; NU.sel = null; document.querySelectorAll("[data-nukind]").forEach(b=>b.setAttribute("aria-pressed", b===t)); nuDrawMap().then(nuSheetRefresh); return; }
  if (t.dataset.nupin){ nuSelect(t.dataset.nupin, !!t.closest(".nu-shlist")); return; }
  if (t.hasAttribute("data-nusheet")){ NU.sheetOpen = !NU.sheetOpen; nuSheetRefresh(); return; }
  if (t.hasAttribute("data-nume")){ (async()=>{ const p = MYPOS || await getPos(); if (!p) return; setMyPos(p);
    if (NU.kmap && window.kakao){ NU.kmap.setCenter(new kakao.maps.LatLng(p.lat, p.lng)); NU.kmap.setLevel(5); } nuDrawMap(); })(); return; }
});

// ───────── 장소 상세: 사진 바로 아래 '자세히 보기'(D5) — 네이버 가게 페이지(메뉴·주소·영업시간·리뷰) ─────────
// 네이버 플레이스 번호(data/naver_place.json, tools/naver_place_ids.py 가 이름·좌표를 맞춰 미리 찾아 둠): { ids:{ 앱id: 네이버번호 } }
// 번호가 있으면 가게 페이지를 바로, 없으면 네이버 모바일 검색(맨 위 가게 정보 카드)을 연다. 운영자가 OWNER.nplace 로 번호를 고칠 수 있다.
let NU_NPLACE = {};
(async ()=>{ try { const r = await fetch("data/naver_place.json", { cache:"no-cache" }); if (r.ok) NU_NPLACE = (await r.json()).ids || {}; } catch(_) {} })();
function nuNaverPlaceUrl(p, q){
  const own = typeof OWNER==="object" && OWNER.nplace && OWNER.nplace[p.id];
  const nid = String(own || NU_NPLACE[p.id] || "");
  return /^\d{5,12}$/.test(nid) ? "https://m.place.naver.com/place/" + nid + "/home"
    : "https://m.search.naver.com/search.naver?query=" + encodeURIComponent(q);
}
if (typeof detailHtml==="function"){
  const _nuDetail = detailHtml;
  detailHtml = function(k, id){
    const d = _nuDetail(k, id); if (k!=="p" || !d || !d.html) return d;
    const p = byId(id); if (!p) return d;
    // 2026-12-08 사용자 요청: 구글 평점·리뷰 줄 대신 '자세히 보기' 하나 → 지도 말고 네이버 가게 페이지(메뉴·주소가 나오는 화면)를 연다.
    // 예: 최일순 짬뽕순두부 → m.place.naver.com/place/1161455816/home. 검색어는 DEALMAP.q 또는 '지역 이름'.
    // 운영자가 네이버 플레이스에서 확인해 넣은 네이버 평점(OWNER.nrate)이 있으면 그것만 옆에 보여 준다.
    const nv = nuNaverRating(p), reg = REG[p.region] ? REG[p.region].name.split("·")[0] : "";
    const dq = typeof DEALMAP!=="undefined" && DEALMAP[p.id] && DEALMAP[p.id].q;
    const q = dq || ((reg && !String(p.name).includes(reg) ? reg + " " : "") + String(p.name).split(" · ")[0]);
    const naver = safeUrl(nuNaverPlaceUrl(p, q), "");
    const big = r => `<span class="nu-rate big nv" data-noi18n><i aria-hidden="true">★</i><b>${nuStars(r[0], r[3])}</b><small>${r[1] ? `(${r[1].toLocaleString("en-US")})` : ""}</small><em>N 네이버</em></span>`;
    const bar = `<div class="nu-drate" data-pos="D5">
      <span class="nu-drs">${nv && nv[3]==="네이버" ? big(nv) + (nv[4] ? `<small class="nu-rdate" data-noi18n>${esc(nv[4])}</small>` : "") : ""}</span>
      <span class="nu-dlinks">${naver ? `<a class="nv" href="${esc(naver)}" target="_blank" rel="noopener">자세히 보기<span aria-hidden="true"> ›</span></a>` : ""}</span></div>`;
    if (!photoFor(p)) d.html = nuArtBox(p) + bar + d.html;   // 사진이 없는 곳은 그림
    const html = d.html.startsWith('<div class="nu-artbox"') ? d.html : d.html.startsWith('<div class="dphoto">') ? d.html.replace(/^(<div class="dphoto">[\s\S]*?<\/div>)/, "$1" + bar) : bar + d.html;
    return { ...d, html };
  };
}

// ───────── 지역 고르기: 앱을 켤 때 첫 화면 + 홈의 '📍 지역 변경'(A4, region-home.js 의 [data-rhpick] 처리) ─────────
// 지역을 새로 고르면 홈 테마·지도 범위를 처음부터
const _nuRhEnter = rhEnter;
rhEnter = function(id){ Object.assign(NU, { theme:"all", indoor:false, n:nuPage(), fsub:"전체", ftime:"", sel:null, kregion:null, mapKind:"all", sheetOpen:false }); try { sessionStorage.removeItem("gw_nu_theme"); } catch(_) {} _nuRhEnter(id); };
// 지역 고르기 첫 화면은 처음 한 번만(2026-12-08 사용자 요청). 다시 켜면 마지막으로 고른 지역 홈으로 바로 시작한다.
// 아직 한 번도 고르지 않았으면 region-home.js rhTop() 이 고르기 화면을 연다. 바꾸고 싶으면 홈의 '📍 지역 변경'.

// 뒤에 읽는 기능 파일(버스·여행 정보·생활 정보)이 각자 render() 하지 않고 다음 화면 한 번에 묶어 그리게 한다(앱 켤 때 속도)
let GW_RS = 0;
window.gwRenderSoon = function(){ if (GW_RS) return; GW_RS = requestAnimationFrame(()=>{ GW_RS = 0; try { render(); } catch(_) {} }); };
// 한 지역 전용이면 어디서 지역을 바꿔도(장소 바로가기 등) 그 지역으로 되돌린 뒤 그린다
if (ONLY_REGION){ const _rd = render; render = function(){ state.region = ONLY_REGION; return _rd.apply(this, arguments); }; }
render();
document.body.classList.add("nu-ready");   // 새 화면을 다 그린 뒤에 본문을 보여 준다(예전 화면이 잠깐 비치지 않게)

// ───────── 안드로이드 뒤로 가기·자동 업데이트(새 APK 의 MainActivity 가 부른다) ─────────
// gwBack: 가게·시장·검색·지역 고르기 같은 화면이 열려 있으면 정확히 한 단계만 돌아가고 true. 아무것도 안 열려 있으면 false(→ 앱이 탭 기록/종료 처리).
// WebView 의 goBack 은 일부 기록을 건너뛸 수 있어서, 열린 화면은 JS 의 history.back 으로 되돌린다(popstate 가 이전 화면을 다시 연다).
window.gwBack = function(){
  const sub = document.getElementById("subPage"), so = document.getElementById("searchOv"), pick = document.getElementById("rhPick");
  const pickOpen = !!(pick && pick.dataset.closable === "1");
  if (!((sub && !sub.hidden) || (so && !so.hidden) || pickOpen)) return false;
  const st = history.state || {};
  if (st.gw && st.gw !== "tab"){ history.back(); return true; }
  if (pickOpen && typeof rhClosePick === "function") rhClosePick();
  if (so && !so.hidden && typeof closeSearch === "function") closeSearch();
  if (sub && !sub.hidden && typeof closeSub === "function") closeSub();
  return true;
};
// gwIdle: 새 화면 파일을 받았을 때 바로 다시 읽어도 되는지 — 아직 아무것도 누르지 않았고 열린 화면이 없을 때만 true
window.gwIdle = function(){
  const sub = document.getElementById("subPage"), so = document.getElementById("searchOv");
  return (!sub || sub.hidden) && (!so || so.hidden) && !(typeof UX === "object" && UX && UX.touched);
};
