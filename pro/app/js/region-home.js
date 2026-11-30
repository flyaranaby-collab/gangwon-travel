/* 지역 집중(Region Focus) — 지역 고르기 첫 화면 + 지역 홈(빠른 메뉴 · 축제·행사 · 지역 소식 · 테마 코스)
 * main.js 다음에 읽는 classic script. main.js 의 전역(state, REGIONS, REG, PLACES, FESTIVALS, GH, store, save, render,
 * photoFor, esc, safeUrl, httpsUrl, naver, festIcon, TEMPLATES, WX ...)을 그대로 쓴다.
 * main.js 쪽 연결 고리: renderTop() 끝의 rhTop(), renderPlaces() 맨 위의 rhHomeHtml().
 * 바깥(인터넷)에서 온 글자는 모두 esc(), 링크는 rhHref()(http/https 만)로 거른다.
 * 데이터 형식: docs/region-focus-contract.md (web/festival.json, news.json, culture.json, tourinfo.json, owner.json notices·monthPicks)
 */
// 지역별 공식 관광 사이트·대표 전화 [표시 이름, 주소/번호] — 운영 책임자가 확인한 것만 넣는다.
// 비어 있으면 사이트는 네이버 검색 "<지역> 관광 공식" 으로 대신 연결하고, 전화는 1330 만 보여 준다.
// 확인: 2026-11-29 공식 사이트 직접 접속
const OFFICIAL_SITES = {
  gangneung:[["강릉","https://www.visitgangneung.net"]],
  sokcho:[["속초","https://www.sokcho.go.kr/ct/tour"],["고성","https://www.gwgs.go.kr/tour/"]],
  yangyang:[["양양","https://tour.yangyang.go.kr"]],
  donghae:[["동해","https://www.dh.go.kr/tour/index.do"],["삼척","https://www.samcheok.go.kr/tour.web"]],
  pyeongchang:[["평창","https://tour.pc.go.kr"]],
  jeongseon:[["정선","https://www.jeongseon.go.kr/tour"],["영월","https://www.yw.go.kr/tour/index.do"]],
  chuncheon:[["춘천","https://www.chuncheon.go.kr/tour/"]],
  wonju:[["원주","https://www.wonju.go.kr/tour/index.do"]],
  inje:[["인제","https://tour.inje.go.kr"]],
  hongcheon:[["홍천","https://www.hongcheon.go.kr/tour/index.do"]],
  hwacheon:[["화천","https://tour.ihc.go.kr/tour"]]
};
// 확인: 2026-11-29 공식 사이트 직접 접속
const OFFICIAL_TEL = {
  gangneung:[["강릉 관광 대표전화","033-660-2018"]],
  sokcho:[["속초 관광 대표전화","033-639-2369"],["고성군청 대표","033-680-3114"]],
  yangyang:[["양양군청 대표","033-670-2114"]],
  donghae:[],
  pyeongchang:[["평창군청 대표","033-330-2000"]],
  jeongseon:[["정선군 콜센터","1544-9053"],["영월군 관광안내","1577-0545"]],
  chuncheon:[["춘천시청 대표","033-250-3114"]],
  wonju:[["원주 관광안내 콜센터(09~18시)","033-742-2111"]],
  inje:[],
  hongcheon:[["홍천관광안내소","033-433-1259"]],
  hwacheon:[["화천군청 대표","033-442-1211"]]
};
const NATIONAL_TEL = ["1330 관광통역안내(24시간·외국어)", "1330"];
(function(){
  // ───────── 다국어: data/i18n.js 의 I18N_DICT 에 [en, zh, ja] 를 더한다(기존 번역은 덮어쓰지 않음) ─────────
  var D = {
    "어디로 떠나세요?":["Where are you headed?","您要去哪里？","どこへ行きますか？"],
    "지역을 고르면 그 지역의 가볼 곳·축제·소식만 모아 보여 드려요.":["Pick a region and we'll show only its places, festivals and news.","选择地区后，只为您展示该地区的景点、节庆和资讯。","地域を選ぶと、その地域のスポット・祭り・ニュースだけをまとめて表示します。"],
    "다음":["Next","下一步","次へ"],
    "지역을 골라 주세요":["Choose a region","请选择地区","地域を選んでください"],
    "강원 전체 둘러보기":["Browse all of Gangwon","浏览江原道全部","江原道全体を見る"],
    "지역 변경":["Change region","切换地区","地域を変更"],
    "지역 선택":["Choose region","选择地区","地域選択"],
    "닫기":["Close","关闭","閉じる"],
    "강원, do!":["Gangwon Travel Note","江原, do!","江原旅行手帳"],
    "지금 열리는 축제·행사":["Festivals & events now","正在举办的节庆·活动","開催中・予定の祭り・イベント"],
    "소식":["News","资讯","ニュース"],
    "테마 코스":["Themed routes","主题路线","テーマコース"],
    "누르면 내 일정에 담겨요":["Tap to load it into your plan","点击即可加入我的行程","タップで日程に追加"],
    "해마다":["Yearly","每年","毎年"],
    "은 지금":[" now","现况","の今"],
    "는 지금":[" now","现况","の今"],
    "축제·행사":["Festivals","节庆·活动","祭り・行事"],
    "공연·전시":["Shows & exhibits","演出·展览","公演・展示"],
    "공연":["Show","演出","公演"],
    "전시":["Exhibit","展览","展示"],
    "행사":["Event","活动","イベント"],
    "예정된 공연·전시가 없어요.":["No upcoming shows or exhibitions.","暂无即将举行的演出·展览。","予定されている公演・展示はありません。"],
    "공연·전시 정보를 불러오지 못했어요.":["Couldn't load shows & exhibitions.","无法加载演出·展览信息。","公演・展示情報を読み込めませんでした。"],
    "공식 관광 사이트에서 보기":["See the official tourism site","查看官方旅游网站","公式観光サイトで見る"],
    "공식 관광 사이트":["Official tourism site","官方旅游网站","公式観光サイト"],
    "공식 관광 사이트 찾기":["Find the official tourism site","查找官方旅游网站","公式観光サイトを探す"],
    "이달의 추천":["Picks of the month","本月推荐","今月のおすすめ"],
    "운영자 추천":["Editor's pick","运营者推荐","運営者おすすめ"],
    "여행 정보":["Travel info","旅行信息","旅行情報"],
    "테마 코스":["Theme courses","主题路线","テーマコース"],
    "가성비 숙소 고르는 법":["How to pick a budget stay","性价比住宿挑选法","コスパ宿の選び方"],
    "싸게 묵는 다섯 가지":["5 ways to stay for less","省钱住宿五招","安く泊まる5つのコツ"],
    "일~목요일에 묵기":["Stay Sun–Thu","周日至周四入住","日〜木曜に泊まる"],
    "주말보다 훨씬 싸요":["Much cheaper than weekends","比周末便宜很多","週末よりずっと安い"],
    "7일 전에 예약":["Book 7 days ahead","提前7天预订","7日前に予約"],
    "최저가를 잡기 쉬워요":["Easier to get the lowest price","更容易抢到最低价","最安値を取りやすい"],
    "역·터미널 근처":["Near the station or terminal","住在车站·客运站附近","駅・ターミナルの近く"],
    "KTX·버스 여행이면 비즈니스호텔이 이동비까지 아껴 줘요":["Coming by KTX or bus? A business hotel there also saves on transport","乘KTX·大巴出行，商务酒店还能省交通费","KTX・バス旅ならビジネスホテルで移動費も節約"],
    "혼자면 도미토리":["Solo? Try a dorm","独自出行选多人间","一人ならドミトリー"],
    "게스트하우스 다인실이 가장 저렴해요":["Guesthouse dorm beds are the cheapest","民宿多人间最便宜","ゲストハウスの相部屋が最安"],
    "숙박 할인 쿠폰":["Lodging discount coupons","住宿优惠券","宿泊割引クーポン"],
    "숙박세일페스타 같은 할인 행사를 확인하세요":["Check promotions like the Korea Stay Sale Festa","留意“住宿特卖节”等优惠活动","宿泊セールフェスタなどの割引を確認"],
    "시장투어":["Market tour","市场之旅","市場めぐり"],
    "일출·야경":["Sunrise & night views","日出·夜景","日の出・夜景"],
    "오늘 장날":["Market day today","今天赶集","本日市の日"],
    "스탬프":["Stamps","集章","スタンプ"],
    "스탬프 투어":["Stamp tour","集章之旅","スタンプツアー"],
    "지금 영업 중":["Open now","正在营业","営業中"],
    "영업 중":["Open","营业中","営業中"],
    "오늘 휴무":["Closed today","今日休息","本日休業"],
    "영업 끝":["Closed now","已打烊","営業終了"],
    "바꾸기 ▾":["Change ▾","修改 ▾","変更 ▾"],
    "접기 ▴":["Close ▴","收起 ▴","閉じる ▴"],
    "이 지역 테마 코스를 준비 중이에요.":["Theme courses for this area are coming soon.","该地区主题路线准备中。","このエリアのテーマコースは準備中です。"],
    "ℹ️ 여행 정보·관광안내소":["ℹ️ Travel info · visitor centers","ℹ️ 旅行信息·游客中心","ℹ️ 旅行情報・観光案内所"],
    "정보":["Info","信息","情報"],
    "이번 달 추천을 준비 중이에요.":["Picks for this month are coming soon.","本月推荐准备中。","今月のおすすめは準備中です。"],
    "관광안내소":["Tourist information centers","旅游咨询处","観光案内所"],
    "등록된 관광안내소 정보가 없어요.":["No tourist information centers listed.","暂无旅游咨询处信息。","観光案内所の情報がありません。"],
    "전화":["Call","电话","電話"],
    "지도":["Map","地图","地図"],
    "시티투어":["City tour","城市观光巴士","シティツアー"],
    "안내":["Info","通知","お知らせ"],
    "이벤트":["Event","活动","イベント"],
    "통제·안전":["Closure·Safety","管制·安全","規制・安全"],
    "자세히 보기":["Details","查看详情","詳しく見る"],
    "1330 관광통역안내(24시간·외국어)":["1330 Korea Travel Hotline (24h, multilingual)","1330 旅游翻译咨询（24小时·外语）","1330 観光通訳案内（24時間・外国語）"],
    "진행 중":["Now on","进行中","開催中"],
    "업데이트":["Updated","更新","更新"],
    "출처":["Source","来源","出典"],
    "한국관광공사":["Korea Tourism Organization","韩国观光公社","韓国観光公社"],
    "앱 내장 일정":["built-in schedule","内置日程","アプリ内蔵の日程"],
    "정보가 오래됐어요. 출발 전 공식 일정을 꼭 확인하세요.":["This info may be outdated. Check the official schedule before you go.","信息可能已过时，出发前请务必确认官方日程。","情報が古い可能性があります。出発前に公式日程を必ずご確認ください。"],
    "소식이 오래됐어요. 최신 기사는 언론사에서 확인하세요.":["News may be outdated. Check the press for the latest.","资讯可能已过时，请到媒体网站查看最新报道。","ニュースが古い可能性があります。最新記事は各報道機関でご確認ください。"],
    "실시간 정보를 불러오지 못해 앱에 저장된 축제 일정을 보여 드려요. 날짜는 해마다 바뀌니 출발 전 확인하세요.":["Couldn't load live data, so we're showing the built-in festival schedule. Dates change every year — check before you go.","无法加载实时信息，现显示应用内置的节庆日程。日期每年不同，出发前请确认。","リアルタイム情報を取得できなかったため、アプリ内蔵の日程を表示しています。日程は毎年変わるので出発前にご確認ください。"],
    "예정된 축제·행사가 없어요.":["No upcoming festivals or events.","暂无即将举办的节庆·活动。","予定されている祭り・イベントはありません。"],
    "계절별 축제 모두 보기":["See all seasonal festivals","查看全部季节节庆","季節の祭りをすべて見る"],
    "불러오는 중…":["Loading…","加载中…","読み込み中…"],
    "최근 소식이 없어요":["No recent news","暂无最新资讯","最近のニュースはありません"],
    "소식을 불러오지 못했어요. 인터넷 연결을 확인하거나 잠시 후 다시 열어 주세요.":["Couldn't load news. Check your connection or try again shortly.","无法加载资讯。请检查网络或稍后再试。","ニュースを読み込めませんでした。接続を確認するか、しばらくしてからお試しください。"],
    "네이버 뉴스에서 찾아보기":["Search on Naver News","在 Naver 新闻中搜索","NAVERニュースで探す"],
    "기사 제목과 요약만 보여 드려요. 누르면 언론사 기사로 이동해요.":["Only headlines and summaries are shown. Tap to read the article on the publisher's site.","仅显示标题和摘要，点击前往媒体原文。","見出しと要約のみ表示します。タップで記事元へ移動します。"],
    "스탬프":["Stamps","印章","スタンプ"],
    "날씨":["Weather","天气","天気"],
    "오늘":["Today","今天","今日"],
    "내일":["Tomorrow","明天","明日"],
    // 지역 한 줄 소개
    "커피거리와 경포·정동진, 바다와 솔숲의 도시":["Coffee street, Gyeongpo & Jeongdongjin — sea and pine forests","咖啡街、镜浦与正东津，大海与松林之城","コーヒー通りと鏡浦・正東津、海と松林の街"],
    "설악산과 동해, 아바이마을·중앙시장":["Seoraksan, the East Sea, Abai Village & Jungang Market","雪岳山与东海、阿爸村·中央市场","雪嶽山と東海、アバイ村・中央市場"],
    "서핑 해변과 낙산사 일출":["Surf beaches and sunrise at Naksansa","冲浪海滩与洛山寺日出","サーフビーチと洛山寺の日の出"],
    "촛대바위 일출과 무릉계곡, 동해안 드라이브":["Chotdae Rock sunrise, Mureung Valley & coastal drives","烛台岩日出、武陵溪谷与东海岸兜风","ろうそく岩の日の出、武陵渓谷と海岸ドライブ"],
    "대관령 목장과 월정사 전나무숲":["Daegwallyeong farms and Woljeongsa fir forest","大关岭牧场与月精寺冷杉林","大関嶺の牧場と月精寺のモミの森"],
    "정선5일장·한반도지형, 첩첩 산골 풍경":["Jeongseon 5-day market, Hanbando landform & deep valleys","旌善五日集、朝鲜半岛地形与重峦叠嶂","旌善五日市・韓半島地形、山あいの風景"],
    "닭갈비·막국수, 남이섬과 호수의 도시":["Dakgalbi, makguksu, Nami Island — a city of lakes","辣炒鸡排·荞麦冷面、南怡岛与湖畔之城","タッカルビ・マッククス、南怡島と湖の街"],
    "뮤지엄산과 소금산 출렁다리":["Museum SAN and the Sogeumsan suspension bridge","SAN 博物馆与小金山吊桥","ミュージアムSANと小金山の吊り橋"],
    "백담사·자작나무숲, 내린천 레포츠":["Baekdamsa, birch forest & Naerincheon river sports","百潭寺·白桦林、内麟川户外运动","百潭寺・白樺の森、内麟川のレジャー"],
    "홍천강 물놀이와 산속 휴양":["Hongcheongang river fun and mountain retreats","洪川江戏水与山中休闲","洪川江の水遊びと山のリゾート"],
    "산천어축제와 북한강 물길":["Sancheoneo Ice Festival and the Bukhangang river","山鳟鱼节与北汉江水路","ヤマメ祭りと北漢江の流れ"],
    "산과 동해, 강원 곳곳을 한눈에":["Mountains, the East Sea and all of Gangwon at a glance","山与东海，江原各地一览无余","山と東海、江原道のすべてをひと目で"]
  };
  for (var k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
  for (var r in I18N_RE) delete I18N_RE[r];
})();

// ───────── 지역 정보 ─────────
const RH_TAG = {
  gangneung:"커피거리와 경포·정동진, 바다와 솔숲의 도시", sokcho:"설악산과 동해, 아바이마을·중앙시장", yangyang:"서핑 해변과 낙산사 일출",
  donghae:"촛대바위 일출과 무릉계곡, 동해안 드라이브", pyeongchang:"대관령 목장과 월정사 전나무숲", jeongseon:"정선5일장·한반도지형, 첩첩 산골 풍경",
  chuncheon:"닭갈비·막국수, 남이섬과 호수의 도시", wonju:"뮤지엄산과 소금산 출렁다리", inje:"백담사·자작나무숲, 내린천 레포츠",
  hongcheon:"홍천강 물놀이와 산속 휴양", hwacheon:"산천어축제와 북한강 물길", all:"산과 동해, 강원 곳곳을 한눈에"
};
// 대표 사진 후보(앞에서부터 사진이 있는 곳) — 없으면 그 지역에서 사진 있는 자연·볼거리 장소를 자동으로 고른다
const RH_PHOTO_PREF = {
  gangneung:["gyeongpo-beach","gyeongpodae","jeongdongjin","anmok"], sokcho:["seorak","yeonggeumjeong","sokcho-beach"], yangyang:["hajodae","naksansa"],
  donghae:["chuam","mureung","mangsang"], pyeongchang:["samyang","woljeongsa","yangtte"], jeongseon:["hanbando","manhangjae"],
  chuncheon:["nami","samak-cable"], wonju:["museumsan"], inje:["baekdamsa"], hongcheon:[], hwacheon:["sancheoneo"]
};
const RH_PICKED_KEY = "regionPicked";   // localStorage gn_regionPicked
const rhPicked = () => !!store.get(RH_PICKED_KEY, false) && (state.region==="all" || !!REG[state.region]);
const rhName = id => id==="all" ? "강원 전체" : (REG[id] ? REG[id].name : "강원");
const rhCount = id => id==="all" ? PLACES.length : PLACES.filter(p=>p.region===id).length;
const RH_PHCACHE = {};
// 앱 안에 대표 사진이 없는 지역(출처: 한국관광공사 · 비발디파크)
const RH_PHOTO_FIXED = { hongcheon: "photos/r-hongcheon.jpg" };
function rhPhoto(id){
  if (RH_PHCACHE[id]) return RH_PHCACHE[id];
  const ok = p => { if (!p || HIDDEN.has(p.id)) return null; const ph = photoFor(p); return ph && ph.url && !ph.example ? ph.url : null; };
  let url = null;
  for (const pid of (RH_PHOTO_PREF[id] || [])){ url = ok(byId(pid)); if (url) break; }
  if (!url){
    const scenic = p => !["맛집","카페","숙소","소품샵"].includes(p.cat);
    const list = PLACES.filter(p=>(id==="all" || p.region===id) && scenic(p));
    for (const p of list){ url = ok(p); if (url) break; }
  }
  if (!url && RH_PHOTO_FIXED[id]) url = RH_PHOTO_FIXED[id];
  return url ? (RH_PHCACHE[id] = httpsUrl(url)) : null;
}
// 바깥 링크는 http/https 만
// (빈 값·상대 주소는 safeUrl 이 현재 페이지 주소로 풀어 버리므로, 처음부터 http(s):// 로 시작하는 것만 받는다)
const rhHref = u => { const t = String(u == null ? "" : u).trim(); if (!/^https?:\/\//i.test(t)) return ""; const s = safeUrl(t, ""); return /^https?:/i.test(s) ? s : ""; };
// 앱에 든 사진(…/assets/photos/파일)은 상대 경로 photos/파일 로 — APK(appassets)와 브라우저 모두에서 같은 파일을 읽는다
const rhLocalPhoto = u => { const m = String(u||"").match(/\/(?:assets|android_asset)\/photos\/([\w.-]+)$/); return m ? "photos/" + m[1] : u; };
// 사진: 인터넷 주소(http/https)와 앱 안에 든 사진(photos/파일명.jpg)만 쓴다
const rhImg = (u, alt, cls) => { const lp = rhLocalPhoto(u), s = /^photos\/[\w.-]+\.(jpe?g|png|webp)$/i.test(String(lp)) ? lp : rhHref(httpsUrl(lp)); return s ? `<img${cls?` class="${cls}"`:""} src="${esc(s)}" alt="${esc(alt||"")}" loading="lazy" onerror="this.remove()">` : ""; };

// ───────── 시간 표시 ─────────
const rhLocale = () => LANG==="zh" ? "zh-CN" : (LANG || "ko");
function rhAgo(ms){
  if (!isFinite(ms)) return "";
  const diff = ms - Date.now(), a = Math.abs(diff);
  let rtf; try { rtf = new Intl.RelativeTimeFormat(rhLocale(), { numeric:"auto" }); } catch(_) { return ""; }
  if (a < 60e3) return rtf.format(0, "second");
  if (a < 3600e3) return rtf.format(Math.round(diff/60e3), "minute");
  if (a < 86400e3) return rtf.format(Math.round(diff/3600e3), "hour");
  return rtf.format(Math.round(diff/86400e3), "day");
}
const rhStamp = ms => { const d = new Date(ms); return `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`; };
const rhParseT = s => { const t = Date.parse(String(s||"")); return isFinite(t) ? t : NaN; };
const RH_ISO = /^\d{4}-\d{2}-\d{2}$/;
const rhDay0 = iso => new Date(iso + "T00:00:00");
const rhMD = iso => { const d = rhDay0(iso); return `${d.getMonth()+1}/${d.getDate()}`; };

// ───────── 실시간 데이터(web/festival.json, web/news.json) — 마지막으로 받은 것을 저장해 바로 보여 주고 뒤에서 새로 받는다 ─────────
const RH = {
  fest:{ file:"festival.json", key:"rhFest", staleH:24, data:store.get("rhFest", null), failed:false, loading:false, at:0 },
  news:{ file:"news.json", key:"rhNews", staleH:12, data:store.get("rhNews", null), failed:false, loading:false, at:0 },
  cult:{ file:"culture.json", key:"rhCult", staleH:24, data:store.get("rhCult", null), failed:false, loading:false, at:0 },
  info:{ file:"tourinfo.json", key:"rhInfo", staleH:24*8, data:store.get("rhInfo", null), failed:false, loading:false, at:0 }
};
const rhValid = {
  fest: j => j && typeof j==="object" && Array.isArray(j.items),
  news: j => j && typeof j==="object" && j.regions && typeof j.regions==="object",
  cult: j => j && typeof j==="object" && Array.isArray(j.items),
  info: j => j && typeof j==="object" && j.regions && typeof j.regions==="object"
};
async function rhLoad(kind){
  const S = RH[kind]; if (S.loading) return; S.loading = true; S.at = Date.now();
  try {
    const r = await fetch(GH.raw + S.file + "?t=" + Date.now(), { cache:"no-store" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (!rhValid[kind](j)) throw new Error("bad shape");
    // 저장본보다 오래된 파일(캐시된 CDN 등)은 무시
    const nu = rhParseT(j.updated), ou = S.data ? rhParseT(S.data.updated) : NaN;
    if (!(isFinite(ou) && isFinite(nu) && nu < ou)){ S.data = j; store.set(S.key, j); }
    S.failed = false;
  } catch(_) { S.failed = true; }
  S.loading = false;
  rhLiveRefresh();
}
function rhLoadAll(force){ Object.keys(RH).forEach(k=>{ if (force || Date.now() - RH[k].at > 10*60e3) rhLoad(k); }); }
document.addEventListener("visibilitychange", ()=>{ if (document.visibilityState==="visible" && rhPicked()) rhLoadAll(false); });

// 업데이트 · 출처 줄 + 오래됨 경고
function rhMeta(S, srcName){
  const u = S.data ? rhParseT(S.data.updated) : NaN;
  const stale = isFinite(u) && Date.now() - u > S.staleH * 36e5;
  const time = isFinite(u) ? `<span data-noi18n>${esc(rhStamp(u))} (${esc(rhAgo(u))})</span>` : "";
  return `<p class="rh-meta">${S.loading && !S.data ? `<span>불러오는 중…</span>` : ""}${time ? `<span>업데이트</span>: ${time} · ` : ""}<span>출처</span>: ${esc(srcName)}</p>
    ${stale ? `<p class="rh-stale" role="status">⚠️ <span>${S===RH.news ? "소식이 오래됐어요. 최신 기사는 언론사에서 확인하세요." : "정보가 오래됐어요. 출발 전 공식 일정을 꼭 확인하세요."}</span></p>` : ""}`;
}

// ───────── 축제·행사 ─────────
const rhToday = () => isoLocal(new Date());
// 앱 내장 FESTIVALS 의 when("10월 (2026년 10/9~10/12)")에서 날짜를 꺼낸다
function rhBuiltinDates(f){
  const m = String(f.when||"").match(/(\d{4})년\s*(\d{1,2})\/(\d{1,2})(?:\s*~\s*(\d{1,2})\/(\d{1,2}))?/);
  if (!m) return null;
  const y = +m[1], p2 = n => String(n).padStart(2,"0");
  const start = `${y}-${p2(m[2])}-${p2(m[3])}`;
  let end = start; if (m[4]){ const ey = +m[4] < +m[2] ? y+1 : y; end = `${ey}-${p2(m[4])}-${p2(m[5])}`; }
  return { start, end };
}
function rhFestItems(){
  const today = rhToday(), rid = state.region, S = RH.fest;
  const fit = x => rid==="all" || x.region===rid;
  const order = (a,b) => (a.on===b.on ? 0 : a.on ? -1 : 1) || (a.on ? a.end.localeCompare(b.end) : a.start.localeCompare(b.start));
  if (S.data && Array.isArray(S.data.items)){
    const items = S.data.items.filter(x=>x && typeof x==="object" && fit(x) && typeof x.name==="string" && RH_ISO.test(x.start||""))
      .map(x=>{ const end = RH_ISO.test(x.end||"") ? x.end : x.start; return { live:true, name:x.name, start:x.start, end, place:String(x.place||""), img:x.img||"", homepage:x.homepage||"", region:x.region, on:x.start<=today && end>=today }; })
      .filter(x=>x.end >= today).sort(order);
    return { live:true, items };
  }
  // 대체: 앱 내장 일정. 날짜가 적힌 것 중 아직 안 끝난 것 → 그다음엔 해마다 열리는 축제를 가까운 달 순서로(날짜 대신 when 문구)
  const m = new Date().getMonth()+1, mdist = f => Math.min(...(f.months||[13]).map(x=>(x - m + 12) % 12));
  const dated = [], yearly = [];
  FESTIVALS.filter(fit).forEach(f=>{ const d = rhBuiltinDates(f);
    if (d && d.end >= today) dated.push({ live:false, f, name:f.name, start:d.start, end:d.end, place:"", img:f.img||"", region:f.region, on:d.start<=today });
    else yearly.push({ live:false, f, name:f.name, undated:true, place:"", img:f.img||"", region:f.region, on:false, md:mdist(f) }); });
  yearly.sort((a,b)=>a.md-b.md);
  return { live:false, items:[...dated.sort(order), ...yearly] };
}
function rhFestCard(x){
  let badge, dates;
  if (x.undated){ badge = `<em class="rh-badge">해마다</em>`; dates = String(x.f.when||"").replace(/\s*\(.*\)\s*$/, ""); }
  else {
    const dd = Math.round((rhDay0(x.start) - rhDay0(rhToday())) / 864e5);
    badge = x.on ? `<em class="rh-badge on">진행 중</em>` : `<em class="rh-badge" data-noi18n>${dd===0 ? "D-DAY" : "D-" + dd}</em>`;
    dates = x.start===x.end ? rhMD(x.start) : `${rhMD(x.start)}~${rhMD(x.end)}`;
  }
  const img = rhImg(x.img, x.name);
  const icon = `<i aria-hidden="true">${typeof festIcon==="function" ? festIcon({ name:x.name }) : "🎉"}</i>`;
  const body = `<span class="rh-fph">${icon}${img}${badge}</span><span class="rh-ftx"><b>${esc(x.name)}</b><small${x.undated ? "" : " data-noi18n"}>${esc(dates)}</small>${x.place ? `<small>${esc(x.place)}</small>` : (state.region==="all" && REG[x.region] ? `<small>${esc(REG[x.region].name)}</small>` : "")}</span>`;
  if (!x.live) return `<button type="button" class="rh-fest" data-detail="f:${esc(x.f.id)}">${body}</button>`;
  const href = rhHref(x.homepage) || naver(x.name + " 일정");
  return `<a class="rh-fest" href="${esc(href)}" target="_blank" rel="noopener">${body}</a>`;
}
function rhFestHtml(){
  const S = RH.fest, { live, items } = rhFestItems();
  const src = live ? (/관광공사|TourAPI/i.test(String(S.data.source||"")) ? "한국관광공사" : String(S.data.source||"")) : "한국관광공사 · 앱 내장 일정";
  const list = items.slice(0, 10);
  return `${list.length ? `<div class="rh-fests">${list.map(rhFestCard).join("")}</div>` : `<div class="rh-empty">예정된 축제·행사가 없어요.</div>`}
    ${!live && !S.loading ? `<p class="rh-stale">ℹ️ <span>실시간 정보를 불러오지 못해 앱에 저장된 축제 일정을 보여 드려요. 날짜는 해마다 바뀌니 출발 전 확인하세요.</span></p>` : ""}
    ${live ? rhMeta(S, src) : `<p class="rh-meta"><span>출처</span>: ${esc(src)}</p>`}
    <p class="rh-more"><button type="button" class="linkbtn" data-tab="season">계절별 축제 모두 보기 ›</button></p>`;
}

// ───────── 지역 소식 ─────────
function rhNewsItems(){
  const S = RH.news; if (!S.data || !S.data.regions) return null;
  const regs = state.region==="all" ? Object.keys(REG) : [state.region];
  const seen = new Set(), out = [];
  regs.forEach(id=>{ const arr = S.data.regions[id]; if (!Array.isArray(arr)) return;
    arr.forEach(n=>{ if (!n || typeof n.title!=="string" || !n.title.trim()) return; const href = rhHref(n.link); if (!href) return;
      const key = n.title.trim(); if (seen.has(key)) return; seen.add(key);
      out.push({ title:key, href, press:String(n.press||""), t:rhParseT(n.pubDate), desc:String(n.desc||"") }); }); });
  return out.sort((a,b)=>(isFinite(b.t)?b.t:0) - (isFinite(a.t)?a.t:0)).slice(0, state.region==="all" ? 12 : 10);
}
function rhNewsHtml(){
  const S = RH.news, items = rhNewsItems(), name = rhName(state.region);
  const q = state.region==="all" ? "강원" : (REG[state.region].q || REG[state.region].name);
  const search = `<a class="linkbtn" href="${esc(safeUrl("https://search.naver.com/search.naver?where=news&query=" + encodeURIComponent(q + " 여행")))}" target="_blank" rel="noopener">네이버 뉴스에서 찾아보기 ↗</a>`;
  let body;
  if (items && items.length){
    body = `<ul class="rh-news">${items.map(n=>`<li><a href="${esc(n.href)}" target="_blank" rel="noopener"><b>${esc(n.title)}</b>${n.desc ? `<span class="rh-ndesc">${esc(n.desc)}</span>` : ""}<small>${n.press ? `${esc(n.press)} · ` : ""}<span data-noi18n>${isFinite(n.t) ? esc(rhAgo(n.t)) : ""}</span></small></a></li>`).join("")}</ul>
      <p class="rh-meta">기사 제목과 요약만 보여 드려요. 누르면 언론사 기사로 이동해요.</p>`;
  } else if (items){
    body = `<div class="rh-empty"><b><span>${esc(name)}</span> · <span>최근 소식이 없어요</span></b><br>${search}</div>`;
  } else if (S.loading || !S.at){
    body = `<div class="rh-empty">불러오는 중…</div>`;
  } else {
    body = `<div class="rh-empty">소식을 불러오지 못했어요. 인터넷 연결을 확인하거나 잠시 후 다시 열어 주세요.<br>${search}</div>`;
  }
  return `${body}${S.data ? rhMeta(S, String(S.data.source || "")) : ""}`;
}
// ───────── 공식 관광 사이트 ─────────
// [{ label, href, official }] — 확인된 사이트가 없으면 네이버 검색 한 개
function rhOfficial(id){
  const list = (OFFICIAL_SITES[id] || []).map(([label, u])=>({ label, href:rhHref(u), official:true })).filter(x=>x.href);
  return list.length ? list : [{ label:"", href:naver((id==="all" ? "강원" : rhName(id)) + " 관광 공식"), official:false }];
}
const rhOfficialLink = id => rhOfficial(id).map(o=>`<a class="linkbtn" href="${esc(o.href)}" target="_blank" rel="noopener">${o.official ? `${o.label ? `<span>${esc(o.label)}</span> ` : ""}<span>공식 관광 사이트에서 보기</span>` : "공식 관광 사이트 찾기"} ↗</a>`).join(" · ");
const rhTelHref = t => { const d = String(t||"").replace(/[^\d+-]/g, ""); return d.replace(/\D/g,"").length >= 4 ? safeUrl("tel:" + d, "") : ""; };

// ───────── 공연·전시(web/culture.json) ─────────
function rhCultHtml(){
  const S = RH.cult, today = rhToday(), rid = state.region;
  if (!S.data || !Array.isArray(S.data.items)){
    return S.loading || !S.at ? `<div class="rh-empty">불러오는 중…</div>`
      : `<div class="rh-empty">공연·전시 정보를 불러오지 못했어요.<br>${rhOfficialLink(rid)}</div>`;
  }
  const items = S.data.items.filter(x=>x && typeof x==="object" && (rid==="all" || x.region===rid) && typeof x.title==="string" && x.title.trim() && RH_ISO.test(x.start||""))
    .map(x=>{ const end = RH_ISO.test(x.end||"") ? x.end : x.start; return { ...x, end, on:x.start<=today && end>=today }; })
    .filter(x=>x.end >= today)
    .sort((a,b)=>(a.on===b.on ? 0 : a.on ? -1 : 1) || (a.on ? a.end.localeCompare(b.end) : a.start.localeCompare(b.start))).slice(0, 12);
  const KIND = { 공연:"🎭", 전시:"🖼️", 행사:"🎪" };
  const list = items.length ? `<ul class="rh-cult">${items.map(x=>{
      const kind = KIND[x.kind] ? x.kind : "행사", dd = Math.round((rhDay0(x.start) - rhDay0(today)) / 864e5);
      const badge = x.on ? `<em class="rh-badge on">진행 중</em>` : `<em class="rh-badge" data-noi18n>${dd===0 ? "D-DAY" : "D-" + dd}</em>`;
      const dates = x.start===x.end ? rhMD(x.start) : `${rhMD(x.start)}~${rhMD(x.end)}`;
      const href = rhHref(x.link) || naver(String(x.title) + " " + String(x.place||""));
      return `<li><a href="${esc(href)}" target="_blank" rel="noopener"><span class="rh-cph2">${rhImg(x.img, x.title)}<i aria-hidden="true">${KIND[kind]}</i></span>
        <span class="rh-ctx"><span class="rh-crow"><em class="rh-kind k-${kind==="공연"?"show":kind==="전시"?"exh":"evt"}">${kind}</em>${badge}</span><b>${esc(x.title)}</b>
        <small><span data-noi18n>${esc(dates)}</span>${x.place ? ` · ${esc(x.place)}` : ""}${x.price ? ` · ${esc(x.price)}` : ""}</small></span></a></li>`; }).join("")}</ul>`
    : `<div class="rh-empty">예정된 공연·전시가 없어요.<br>${rhOfficialLink(rid)}</div>`;
  return list + rhMeta(S, String(S.data.source || ""));
}

// ───────── "<지역>은 지금" 허브: 축제·행사 | 공연·전시 | 소식 ─────────
const RH_HUB_TABS = [["fest","축제·행사"], ["cult","공연·전시"], ["news","소식"]];
let RH_HUB = (()=>{ try { const v = sessionStorage.getItem("gw_rhhub"); return RH_HUB_TABS.some(t=>t[0]===v) ? v : "fest"; } catch(_) { return "fest"; } })();
// 받침이 있으면 '은', 없으면 '는'
const rhJosa = name => { const c = String(name).charCodeAt(String(name).length-1); return c>=0xAC00 && c<=0xD7A3 && (c-0xAC00)%28 ? "은" : "는"; };
function rhHubBody(){ return RH_HUB==="cult" ? rhCultHtml() : RH_HUB==="news" ? rhNewsHtml() : rhFestHtml(); }
function rhHubHtml(){
  const name = rhName(state.region);
  return `<div class="rh-sec-h"><h3><span>${esc(name)}</span><span>${rhJosa(name)} 지금</span></h3></div>
    <div class="rh-seg" role="tablist" aria-label="지역 정보">${RH_HUB_TABS.map(([k,l])=>`<button type="button" role="tab" data-rhhub="${k}" aria-selected="${k===RH_HUB}">${l}</button>`).join("")}</div>
    <div class="rh-hubbody" role="tabpanel">${rhHubBody()}</div>`;
}

// ───────── 공지·안전 알림(OWNER.notices) ─────────
const RH_LEVEL = { warn:["⚠️","통제·안전"], event:["🎉","이벤트"], info:["📢","안내"] };
function rhNotices(){
  const today = rhToday(), rid = state.region, L = { warn:0, event:1, info:2 };
  return (Array.isArray(OWNER.notices) ? OWNER.notices : []).filter(n=>n && typeof n.title==="string" && n.title.trim()
      && (n.region==="all" || n.region===rid || rid==="all")
      && (!RH_ISO.test(n.start||"") || n.start<=today) && (!RH_ISO.test(n.end||"") || n.end>=today))
    .sort((a,b)=>(L[a.level]??2) - (L[b.level]??2));
}
function rhNoticeHtml(){
  const list = rhNotices(); if (!list.length) return "";
  return `<div class="rh-notices" data-pos="C1" role="region" aria-label="공지">${list.map(n=>{ const lv = RH_LEVEL[n.level] ? n.level : "info", [ic, lbl] = RH_LEVEL[lv], href = rhHref(n.link);
    const body = String(n.body||"").trim();
    return `<details class="rh-notice lv-${lv}"><summary><span aria-hidden="true">${ic}</span><em>${lbl}</em><b>${esc(n.title)}</b></summary>
      ${body || href ? `<div class="rh-nbody">${body ? `<p>${esc(body)}</p>` : ""}${href ? `<a class="linkbtn" href="${esc(href)}" target="_blank" rel="noopener">자세히 보기 ↗</a>` : ""}${RH_ISO.test(n.end||"") ? `<small data-noi18n>~${esc(rhMD(n.end))}</small>` : ""}</div>` : ""}</details>`; }).join("")}</div>`;
}

// ───────── 이달의 추천 ─────────
// 운영자가 정한 OWNER.monthPicks[지역][월] → 없으면 계절 추천(SEASONS)에서 이번 달에 맞는 곳 → 그 계절에만 좋은 곳 → 동행 추천순
function rhMonthFits(when, m){
  const t = String(when||"");
  const r = t.match(/(\d{1,2})\s*~\s*(\d{1,2})월/); if (r){ const a = +r[1], b = +r[2]; return a<=b ? m>=a && m<=b : m>=a || m<=b; }
  const ms = [...t.matchAll(/(\d{1,2})월/g)].map(x=>+x[1]); return ms.length ? ms.includes(m) : true;
}
function rhMonthPicks(){
  const m = new Date().getMonth()+1, rid = state.region, out = [], why = {};
  const ok = p => p && !HIDDEN.has(p.id) && (rid==="all" || inRegion(p)) && !out.includes(p);
  const add = (p, w) => { if (out.length < 4 && ok(p)){ out.push(p); if (w) why[p.id] = w; } };
  const mp = OWNER.monthPicks && OWNER.monthPicks[rid] && OWNER.monthPicks[rid][String(m)];
  if (Array.isArray(mp)) mp.forEach(id=>add(byId(id), "운영자 추천"));
  const sk = seasonOf(m), ss = SEASONS[sk];
  // 계절 추천 중 시기 문구가 이번 달을 가리키는 곳(모든 계절에서) → 이번 계절 추천 → 이 계절에만 좋은 곳 → 볼거리 위주 동행 추천순
  Object.values(SEASONS).forEach(S=>S.picks.forEach(x=>{ if (/\d/.test(x[1]) && rhMonthFits(x[1], m)) add(byId(x[0]), x[2]); }));
  if (ss) ss.picks.forEach(x=>add(byId(x[0]), x[2]));
  regionPlaces().filter(p=>Array.isArray(p.seasons) && p.seasons.length===1 && p.seasons[0]===sk).forEach(p=>add(p, "#" + sk));
  try { const hot = autoHot(), scenic = p => !["맛집","카페","숙소","소품샵"].includes(p.cat);
    hot.filter(scenic).forEach(p=>add(p, "")); hot.forEach(p=>add(p, "")); } catch(_) {}
  return out.map(p=>({ p, why:why[p.id] || "" }));
}
function rhMonthHtml(){
  const list = rhMonthPicks(); if (!list.length) return "";
  const m = new Date().getMonth()+1;
  return `<div class="rh-sec-h"><h3>이달의 추천</h3><span class="rh-sub">${m}월</span></div>
    <div class="rh-courses rh-month">${list.map(({p, why})=>{ const ph = photoFor(p);
      return `<button type="button" class="rh-course" data-detail="p:${esc(p.id)}"><span class="rh-cph">${ph && !ph.example ? rhImg(ph.url, "") : ""}<i aria-hidden="true">${catEmoji(p.cat)}</i>${why==="운영자 추천" ? `<em class="rh-badge on">운영자 추천</em>` : ""}</span><b>${esc(shortName(p))}</b><small>${esc(why && why!=="운영자 추천" ? why : (p.area || p.cat || ""))}</small></button>`; }).join("")}</div>`;
}

// ───────── 여행 정보(관광안내소 · 공식 사이트 · 교통) ─────────
function rhInfoHtml(){
  const S = RH.info, rid = state.region;
  const regs = rid==="all" ? Object.keys(REG) : [rid];
  const centers = S.data && S.data.regions ? regs.flatMap(id=>Array.isArray(S.data.regions[id]) ? S.data.regions[id] : []).filter(c=>c && typeof c.name==="string" && c.name.trim()).slice(0, 8) : null;
  const tel = t => { const d = String(t||"").replace(/[^\d+-]/g, ""); return d.replace(/\D/g,"").length >= 7 ? d : ""; };
  const map = c => { const lat = +c.lat, lng = +c.lng;
    return safeUrl(isFinite(lat) && isFinite(lng) && lat && lng ? `https://map.kakao.com/link/map/${encodeURIComponent(c.name)},${lat},${lng}` : "https://map.kakao.com/link/search/" + encodeURIComponent(String(c.addr || c.name))); };
  const list = centers == null ? (S.loading || !S.at ? `<div class="rh-empty">불러오는 중…</div>` : "")
    : centers.length ? `<ul class="rh-info">${centers.map(c=>{ const t = tel(c.tel);
        return `<li><div class="rh-itx"><b>${esc(c.name)}</b><small>${c.hours ? `🕘 ${esc(c.hours)}` : ""}${c.lang ? ` · 🌐 ${esc(c.lang)}` : ""}</small>${c.addr ? `<small>${esc(c.addr)}</small>` : ""}</div>
          <div class="rh-iact">${t ? `<a class="chipbtn" href="${esc(safeUrl("tel:" + t))}">📞 <span>전화</span></a>` : ""}<a class="chipbtn" href="${esc(map(c))}" target="_blank" rel="noopener">🗺️ <span>지도</span></a></div></li>`; }).join("")}</ul>`
    : `<div class="rh-empty">등록된 관광안내소 정보가 없어요.</div>`;
  const sites = rhOfficial(rid), tels = [...(OFFICIAL_TEL[rid] || []), NATIONAL_TEL];
  return `<div class="rh-sec-h"><h3>여행 정보</h3></div>
    <div class="rh-ishort">
      ${sites.map(o=>`<a class="rh-ibtn" href="${esc(o.href)}" target="_blank" rel="noopener"><span aria-hidden="true">🏛️</span><span>${o.official ? `${o.label ? `<span>${esc(o.label)}</span> ` : ""}<span>공식 관광 사이트</span>` : "공식 관광 사이트 찾기"}</span></a>`).join("")}
      <button type="button" class="rh-ibtn" data-tab="transit"><span aria-hidden="true">🚄</span><span>교통</span></button>
      <button type="button" class="rh-ibtn" data-tab="transit" data-rhscroll="D4"><span aria-hidden="true">🚌</span><span>시티투어</span></button>
    </div>
    <ul class="rh-tels">${tels.map(([label, num])=>{ const h = rhTelHref(num);
      return `<li><span${num===NATIONAL_TEL[1] ? "" : " data-noi18n"}>${esc(label)}</span>${h ? `<a class="chipbtn" href="${esc(h)}">📞 <span data-noi18n>${esc(num)}</span></a>` : ""}</li>`; }).join("")}</ul>
    <h4 class="rh-h4">관광안내소</h4>${list}${S.data ? rhMeta(S, String(S.data.source || "")) : ""}`;
}

function rhLiveRefresh(){
  const h = document.querySelector("#rhHub .rh-hubbody"); if (h) h.innerHTML = rhHubBody();
  const i = document.getElementById("rhInfo"); if (i) i.innerHTML = rhInfoHtml();
}

// ───────── 지역 홈(가볼 곳 탭 맨 위) ─────────
function rhQuickHtml(){
  const here = regionPlaces(), sn = here.filter(p=>state.stamps[p.id]).length;
  // 1줄: 지역 정보·추천(서브 화면) / 2줄: 장소 찾기. 번호는 화면 위치 번호(Q1~Q10)
  const Q = [
    ["📡",`${rhShort(state.region)}${rhJosa(rhShort(state.region))} 지금`,`data-rhsub="now"`],
    ["🌟","이달의 추천",`data-rhsub="month"`],
    ["🧺","시장투어",`data-rhsub="market"`, rhMarketToday() ? "장날" : ""],
    ["🌅","일출·야경",`data-rhsub="sun"`],
    ["🗺️","테마 코스",`data-rhsub="course"`],
    ["🍽️","맛집",`data-cat="맛집" data-rhscroll="C8"`],
    ["☕","카페",`data-cat="카페" data-rhscroll="C8"`],
    ["🛏️","숙소",`data-cat="숙소" data-rhscroll="C8"`],
    ["🕘","영업 중",`data-rhopen="1" data-rhscroll="C8"`],
    ["🏅","스탬프",`data-tab="journal"`, sn ? `${sn}` : ""]
  ];
  return `<nav class="rh-quick" data-pos="C2" aria-label="빠른 메뉴">${Q.map(([ic,l,a,b], i)=>`<button type="button" data-pos="Q${i+1}" ${a}><span class="rh-qi" aria-hidden="true">${ic}</span><span class="rh-ql">${l}</span>${b ? `<em class="rh-qb" data-noi18n>${esc(b)}</em>` : ""}</button>`).join("")}</nav>`;
}
function rhCourseHtml(){
  const list = TEMPLATES.map((t,i)=>({ t, i })).filter(x=>inRegion(x.t)).slice(0, 8);
  if (!list.length) return "";
  return `<div class="rh-sec-h"><h3>테마 코스</h3><span class="rh-sub">누르면 내 일정에 담겨요</span></div>
    <div class="rh-courses">${list.map(({t,i})=>{
      const ps = t.ids.map(byId).filter(Boolean), cover = ps.map(p=>{ const ph = photoFor(p); return ph && !ph.example ? ph.url : null; }).find(Boolean);
      return `<button type="button" class="rh-course" data-tpl="${i}" data-rhgo="course"><span class="rh-cph">${cover ? rhImg(cover, "") : ""}<i aria-hidden="true">🗺️</i>${t.carfree ? `<em class="rh-badge on">뚜벅이</em>` : ""}</span><b>${esc(t.name)}</b><small>${esc(ps.slice(0,4).map(shortName).join(" → "))}</small></button>`; }).join("")}</div>`;
}
function rhHomeHtml(){
  if (!rhPicked()) return "";
  return `<section class="rh-home" aria-label="지역 홈">
    ${rhNoticeHtml()}
    ${rhQuickHtml()}
  </section>`;
}

// ───────── 시장투어 ─────────
// 장날(5일장)은 날짜 끝자리. 예: days:[2,7] → 2·7·12·17·22·27일. 확인 출처는 src 에 남긴다.
// 출처: 한국관광공사 TourAPI(쇼핑·전통시장) 2026-11 기준, 정선5일장은 정선군청. 장날·주소 미확인인 인제전통시장은 뺐다.
const MARKETS = [
  {"id": "gn-jungang", "region": "gangneung", "name": "강릉중앙시장", "type": "상설", "days": [], "addr": "강원특별자치도 강릉시 금성로 21", "lat": 37.753997, "lng": 128.898632, "foods": ["닭강정", "감자전", "수제어묵"], "closed": "점포별 상이"},
  {"id": "gn-jumunjin", "region": "gangneung", "name": "주문진수산시장", "type": "상설", "days": [], "addr": "강원특별자치도 강릉시 주문진읍 시장길 38", "lat": 37.89137, "lng": 128.827945, "foods": ["오징어", "모둠회", "건어물"], "closed": "연중무휴"},
  {"id": "sc-susan", "region": "sokcho", "name": "속초관광수산시장", "type": "상설", "days": [], "addr": "강원특별자치도 속초시 중앙로147번길 12", "lat": 38.203936, "lng": 128.590523, "foods": ["닭강정", "오징어순대", "아바이순대"], "closed": "점포별 상이"},
  {"id": "sc-ganseong", "region": "sokcho", "name": "간성전통시장(고성)", "type": "상설+5일장", "days": [2, 7], "addr": "강원특별자치도 고성군 간성읍 간성시장2길 9-3", "lat": 38.380158, "lng": 128.469695, "foods": ["감자옹심이", "메밀전", "도루묵찌개"], "closed": ""},
  {"id": "yy-jeontong", "region": "yangyang", "name": "양양전통시장", "type": "상설+5일장", "days": [4, 9], "addr": "강원특별자치도 양양군 양양읍 남문5길 9", "lat": 38.075075, "lng": 128.62331, "foods": ["감자옹심이", "수수부꾸미", "제철 송이·산나물"], "closed": ""},
  {"id": "dh-bukpyeong", "region": "donghae", "name": "북평민속오일장", "type": "5일장", "days": [3, 8], "addr": "강원특별자치도 동해시 오일장길 32", "lat": 37.482479, "lng": 129.126033, "foods": ["오징어·대게·도루묵", "버섯", "메밀음식·손칼국수"], "closed": ""},
  {"id": "dh-mukho", "region": "donghae", "name": "묵호시장", "type": "상설", "days": [], "addr": "강원특별자치도 동해시 일출로 67", "lat": 37.552345, "lng": 129.114878, "foods": ["자연산 회", "건어물"], "closed": ""},
  {"id": "dh-samcheok", "region": "donghae", "name": "삼척중앙시장", "type": "상설+5일장", "days": [2, 7], "addr": "강원특별자치도 삼척시 진주로 12-21", "lat": 37.441805, "lng": 129.165048, "foods": ["생선·건어물", "과채류"], "closed": ""},
  {"id": "pc-bongpyeong", "region": "pyeongchang", "name": "봉평전통시장(봉평5일장)", "type": "5일장", "days": [2, 7], "addr": "강원특별자치도 평창군 봉평면 창동리 280-6", "lat": 37.615404, "lng": 128.377634, "foods": ["메밀국수", "메밀전", "메밀 닭강정"], "closed": ""},
  {"id": "pc-jinbu", "region": "pyeongchang", "name": "진부전통시장", "type": "5일장", "days": [3, 8], "addr": "강원특별자치도 평창군 진부면 진부시장안길 23", "lat": 37.637775, "lng": 128.558272, "foods": ["산나물", "농산물"], "closed": ""},
  {"id": "pc-olympic", "region": "pyeongchang", "name": "평창올림픽시장", "type": "상설+5일장", "days": [5, 0], "addr": "강원특별자치도 평창군 평창읍 평창시장1길 8-1", "lat": 37.36675, "lng": 128.394612, "foods": ["메밀부치기", "메밀전병", "올챙이국수"], "closed": ""},
  {"id": "js-arirang", "region": "jeongseon", "name": "정선아리랑시장(정선5일장)", "type": "상설+5일장", "days": [2, 7], "addr": "강원특별자치도 정선군 정선읍 봉양7길 39", "lat": 37.380531, "lng": 128.664791, "foods": ["곤드레밥", "수수부꾸미", "콧등치기국수"], "closed": ""},
  {"id": "yw-seobu", "region": "jeongseon", "name": "영월서부시장", "type": "상설", "days": [], "addr": "강원특별자치도 영월군 영월읍 중앙로 30-1", "lat": 37.183288, "lng": 128.466716, "foods": ["메밀전병", "수수부꾸미", "올챙이국수"], "closed": ""},
  {"id": "yw-5il", "region": "jeongseon", "name": "영월민속오일장(덕포)", "type": "5일장", "days": [4, 9], "addr": "강원특별자치도 영월군 영월읍 덕포리", "lat": 37.1816, "lng": 128.4764, "foods": ["농산물", "수산물"], "closed": ""},
  {"id": "cc-pungmul", "region": "chuncheon", "name": "춘천풍물시장", "type": "상설+5일장", "days": [2, 7], "addr": "강원특별자치도 춘천시 영서로 2352-21", "lat": 37.868227, "lng": 127.716955, "foods": ["메밀전병", "장떡", "닭갈비"], "closed": ""},
  {"id": "cc-jungang", "region": "chuncheon", "name": "춘천중앙시장", "type": "상설", "days": [], "addr": "강원특별자치도 춘천시 명동길 34", "lat": 37.878075, "lng": 127.725553, "foods": ["국수", "순댓국"], "closed": ""},
  {"id": "wj-pungmul", "region": "wonju", "name": "원주민속풍물시장", "type": "5일장", "days": [2, 7], "addr": "강원특별자치도 원주시 풍물시장길 30", "lat": 37.348987, "lng": 127.954117, "foods": ["봄나물", "약초"], "closed": ""},
  {"id": "wj-jungang", "region": "wonju", "name": "원주중앙시장(미로예술시장)", "type": "상설", "days": [], "addr": "강원특별자치도 원주시 중앙시장길 2", "lat": 37.350073, "lng": 127.94878, "foods": ["소고기 특수부위", "미로예술시장 먹거리·공방"], "closed": ""},
  {"id": "ij-wontong", "region": "inje", "name": "원통전통시장(원통장)", "type": "상설+5일장", "days": [2, 7], "addr": "강원특별자치도 인제군 북면 원통리 647-6", "lat": 38.122566, "lng": 128.204435, "foods": ["산나물·더덕", "송이버섯", "약재"], "closed": ""},
  {"id": "hc-jungang", "region": "hongcheon", "name": "홍천중앙시장", "type": "상설+5일장", "days": [1, 6], "addr": "강원특별자치도 홍천군 홍천읍 홍천로8길 17", "lat": 37.691024, "lng": 127.886107, "foods": ["올챙이국수"], "closed": ""},
  {"id": "hw-hwacheon", "region": "hwacheon", "name": "화천시장", "type": "상설", "days": [], "addr": "강원특별자치도 화천군 화천읍 중앙로4길 12", "lat": 38.1039, "lng": 127.705235, "foods": ["순대국밥", "만두"], "closed": "연중무휴"}
];
const rhMarketDay = (m, d) => m.days && m.days.length && m.days.includes(d.getDate() % 10) && d.getDate() !== 31;
function rhNextMarket(m, from){ if (!m.days || !m.days.length) return null; const d = new Date(from); d.setHours(0,0,0,0);
  for (let i = 0; i < 12; i++){ if (rhMarketDay(m, d)) return new Date(d); d.setDate(d.getDate()+1); } return null; }
const rhMarkets = () => MARKETS.filter(m=>state.region==="all" || m.region===state.region);
const rhMarketToday = () => { const t = new Date(); return rhMarkets().some(m=>rhMarketDay(m, t)); };
function rhMarketHtml(){
  const list = rhMarkets(); if (!list.length) return `<div class="rh-empty">이 지역 시장 정보를 준비 중이에요.</div>`;
  const today = new Date(), trip = tripDay(), md = d => `${d.getMonth()+1}/${d.getDate()}(${WD[d.getDay()]})`;
  const rows = list.map(m=>{ const on = rhMarketDay(m, today), nx = rhNextMarket(m, trip > today ? trip : today);
    const dayTxt = m.days && m.days.length ? `${m.days.map(x=>x||10).sort((a,b)=>a-b).join("·")}일장` : "";
    const badge = on ? `<em class="rh-badge warn">오늘 장날</em>` : (nx ? `<em class="rh-badge">다음 장 ${md(nx)}</em>` : `<em class="rh-badge on">${esc(m.type || "상설")}</em>`);
    const map = rhHref(isFinite(+m.lat) && +m.lat ? `https://map.kakao.com/link/map/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}` : "https://map.kakao.com/link/search/" + encodeURIComponent(m.addr || m.name));
    const to = isFinite(+m.lat) && +m.lat ? rhHref(`https://map.kakao.com/link/to/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}`) : "";
    return `<li class="rh-mk${on ? " on" : ""}"><button type="button" class="rh-mkopen" data-rhmk="${esc(m.id)}" aria-label="${esc(m.name)} 자세히"></button>${rhMkPhotoHtml(m, "rh-mkth")}<div class="rh-mkh"><b>${esc(m.name)}</b>${badge}</div>
      <small>${esc([(on || nx) ? m.type : "", dayTxt, m.closed ? `휴무 ${m.closed}` : ""].filter(Boolean).join(" · "))}</small>
      ${(m.foods||[]).length ? `<div class="rh-mkf">${m.foods.map(f=>`<span>${esc(f)}</span>`).join("")}</div>` : ""}
      ${m.addr ? `<small class="rh-mka">${esc(m.addr)}</small>` : ""}
      <div class="rh-iact">${map ? `<a class="chipbtn" href="${esc(map)}" target="_blank" rel="noopener">🗺️ <span>지도</span></a>` : ""}${to ? `<a class="chipbtn" href="${esc(to)}" target="_blank" rel="noopener">🧭 <span>길찾기</span></a>` : ""}</div></li>`; }).join("");
  return `<p class="rh-sub rh-mkintro">5일장은 날짜 끝자리로 열려요(예: 2·7일장 → 2·7·12·17·22·27일). 명절·날씨에 따라 바뀔 수 있어요.</p><ul class="rh-mks">${rows}</ul><p class="rh-meta">출처: 한국관광공사 · 정선군청 (2026-11 확인). 점포별 휴무가 달라요.</p>`;
}

// 시장 '안' 가게: 운영자가 정리한 목록(있으면 이것만 보여 준다). 2026-11-29 운영자 제공.
const MARKET_SHOPS = {
"gn-jungang": [
{
"cat": "닭강정",
"name": "배니닭강정",
"menu": "순한맛·매운맛·반반 닭강정, 후라이드",
"tip": "50년 전통, 아몬드·땅콩 토핑, 3번 출입구 인근, 포장 회전율 빠름"
},
{
"cat": "닭강정",
"name": "명성 닭강정 본점",
"menu": "전통 시장식 양념 닭강정",
"tip": "닭강정 골목 터줏대감, 오후 늦게까지 영업해 야식 포장 용이"
},
{
"cat": "닭강정",
"name": "강릉만복래닭강정",
"menu": "닭강정",
"tip": "중앙시장2길 위치, 깔끔한 맛, 매주 수요일 휴무"
},
{
"cat": "닭강정",
"name": "중앙닭강정",
"menu": "닭강정",
"tip": "금성로13번길 먹거리 골목 중심, 영업시간 유동적(낮 방문 권장)"
},
{
"cat": "길거리 간식",
"name": "강릉수제어묵고로케",
"menu": "어묵고로케 (치즈·땡초·고구마·김치·단팥)",
"tip": "쫄깃한 어묵 반죽, 치즈·땡초 인기, 테이크아웃 전용"
},
{
"cat": "길거리 간식",
"name": "월화김치말이삼겹살",
"menu": "김치말이삼겹살 (김치·양배추·깻잎·치즈)",
"tip": "철판 즉석 구이, 식기 전에 현장에서 바로 먹는 것을 추천"
},
{
"cat": "길거리 간식",
"name": "강릉사임당오징어순대",
"menu": "누룽지 오징어순대, 계란물 오징어순대, 오순카츠",
"tip": "메인 먹거리 골목 위치, 바삭한 찹쌀 누룽지 시그니처"
},
{
"cat": "길거리 간식",
"name": "모자호떡",
"menu": "아이스크림 호떡, 치즈 호떡",
"tip": "달콤한 디저트 간식, 저녁 8시 30분까지 운영"
},
{
"cat": "길거리 간식",
"name": "놀랄호떡 군만두",
"menu": "아이스크림 호떡, 모짜렐라 치즈 호떡, 군만두",
"tip": "호떡과 군만두를 함께 판매해 단짠 조합으로 인기"
},
{
"cat": "베이커리",
"name": "강릉중화짬뽕빵",
"menu": "불짬뽕빵, 크림짬뽕빵, 고추잡채소보루, 대파마라빵",
"tip": "정오(12시) 오픈, 재료 소진 시 조기 마감(낮 방문 권장)"
},
{
"cat": "베이커리",
"name": "팡파미유 중앙시장점",
"menu": "육쪽 마늘빵, 마농바게트",
"tip": "오전 11시~오후 3시 영업(짧은 영업시간), 수요일 휴무"
},
{
"cat": "베이커리",
"name": "팡파미유성남마늘빵전문점",
"menu": "마늘빵",
"tip": "성남동 시장 구역 내 위치, 포장·선물용 적합, 영업 여부 사전 확인 권장"
},
{
"cat": "한 끼 식사",
"name": "광덕식당 중앙시장점",
"menu": "소머리국밥, 순대국밥, 소순이",
"tip": "소머리국밥 골목 대표, 오전 7시 오픈(아침 식사 가능), 화요일 휴무"
},
{
"cat": "한 끼 식사",
"name": "성남칼국수",
"menu": "장칼국수, 칼국수, 칼비빔국수",
"tip": "가성비 로컬 식당, 점심 피크 대기 있음, 현금·계좌이체 위주"
},
{
"cat": "한 끼 식사",
"name": "불개미식당",
"menu": "한식 메뉴",
"tip": "성남동 구역, 오전 10시~저녁 8시 30분 연중무휴"
},
{
"cat": "지하 어시장",
"name": "원조소문난무침회",
"menu": "무침회",
"tip": "중앙시장1길 1층, 주말 오전 10시~밤 9시 운영, 저녁 안주 포장 적합"
},
{
"cat": "지하 어시장",
"name": "칼언니횟집",
"menu": "모둠회 세트 (광어·우럭·오징어·제철 회)",
"tip": "지하 회센터 포장 전문, 보냉 포장 지원"
},
{
"cat": "지하 어시장",
"name": "고고횟집",
"menu": "활어회",
"tip": "지하 어시장 9·10호, 주말 오전 9시~밤 9시 운영"
},
{
"cat": "지하 어시장",
"name": "대게특별시",
"menu": "대게 찜",
"tip": "수산 코너 중량별 시세 판매, 손질·찜 포장 및 배달 위주"
}
]
};
const RH_MKCAT_IC = { "닭강정":"🍗", "길거리 간식":"🍢", "베이커리":"🥐", "한 끼 식사":"🍲", "지하 어시장":"🐟" };
// 정리한 목록이 없는 시장: 앱 장소 중 시장 안(120~150m 안이면서 같은 시장 길 주소이거나 이름에 시장)만
function rhMkInside(m){
  const core = m.name.replace(/\(.*?\)/g, "").replace(/\s/g, "");
  const road = (String(m.addr||"").match(/([가-힣0-9]+(?:로|길))\s*\d/) || [])[1] || "";
  const tok = core.replace(/(전통|민속|관광|수산)?시장$/, "");
  return rhMkNear(m, 0.15).filter(({p})=>{ const n = p.name.replace(/\s/g, ""), a = String(p.addr||"");
    if (n.startsWith(core)) return false;
    return (road && a.includes(road)) || /시장|장터/.test(n) || (tok.length >= 2 && (n.includes(tok + "시장") || a.includes(tok + "시장"))); });
}
// 시장 대표 사진: 시장 이름이 같은 장소 → 300m 안 시장 장소 → 300m 안 볼거리 순으로 사진을 찾는다
function rhMkNear(m, r){ if (!isFinite(+m.lat) || !+m.lat) return []; const at = { lat:+m.lat, lng:+m.lng };
  return PLACES.filter(p=>p.lat && p.region===m.region).map(p=>({ p, d:kmLine(at, p) })).filter(x=>x.d <= r).sort((a,b)=>a.d-b.d); }
function rhMkPhoto(m){
  const core = m.name.replace(/\(.*?\)/g, "").replace(/전통|민속/g, "").replace(/\s/g, "");
  const ok = p => { const ph = photoFor(p); return ph && ph.url && !ph.example ? ph.url : null; };
  const byName = PLACES.find(p=>p.region===m.region && p.name.replace(/\s/g,"").includes(core) && ok(p));
  if (byName) return ok(byName);
  const near = rhMkNear(m, 0.3);
  const x = near.find(({p})=>/시장|장터/.test(p.name) && ok(p)) || near.find(({p})=>p.cat!=="숙소" && ok(p));
  return x ? ok(x.p) : null;
}
const rhMkPhotoHtml = (m, cls) => { const u = rhMkPhoto(m); return u ? `<span class="${cls}">${rhImg(u, m.name)}</span>` : ""; };
const rhShopName = x => String(x||"").replace(/\(.*?\)|\s|본점|중앙시장점/g, "");
function rhMarketShopPlace(m, shop){
  const name = rhShopName(shop.name);
  return PLACES.find(p=>p.region===m.region && rhShopName(p.name) &&
    (rhShopName(p.name)===name || rhShopName(p.name).startsWith(name) || name.startsWith(rhShopName(p.name))) &&
    (!p.lat || !+m.lat || kmLine(m, p) < 0.4));
}
function rhMarketShopDetail(id, index){
  const m = MARKETS.find(x=>x.id===id), shop = m && (MARKET_SHOPS[m.id]||[])[index]; if (!m || !shop) return "";
  const p = rhMarketShopPlace(m, shop), ph = p && photoFor(p), icon = RH_MKCAT_IC[shop.cat] || "🏪";
  const day = m.days && m.days.length ? `${m.days.map(x=>x||10).sort((a,b)=>a-b).join("·")}일장` : "상설(매일)";
  const query = `${rhShort(m.region) || "강원"} ${shop.name}`;
  const to = isFinite(+m.lat) && +m.lat ? rhHref(`https://map.kakao.com/link/to/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}`) : rhHref("https://map.kakao.com/link/search/" + encodeURIComponent(query));
  const map = isFinite(+m.lat) && +m.lat ? rhHref(`https://map.kakao.com/link/map/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}`) : rhHref("https://map.kakao.com/link/search/" + encodeURIComponent(query));
  return `<div class="rh-mkd rh-shopd">${ph && ph.url && !ph.example ? `<span class="rh-mkhero">${rhImg(ph.url, shop.name)}</span>` : `<span class="rh-shopicon" aria-hidden="true">${icon}</span>`}
    <div class="rh-mkh"><b>${esc(shop.name)}</b><em class="rh-badge on">${esc(shop.cat || "가게")}</em></div>
    ${shop.menu ? `<p class="rh-shopt"><b>대표 메뉴</b><br>${esc(shop.menu)}</p>` : ""}${shop.tip ? `<p class="rh-shopt"><b>한마디</b><br>${esc(shop.tip)}</p>` : ""}
    <dl class="rh-mkdl"><dt>시장</dt><dd>${esc(m.name)}</dd><dt>장날</dt><dd>${esc(day)}</dd>${m.closed ? `<dt>휴무</dt><dd>${esc(m.closed)}</dd>` : ""}</dl>
    <div class="rh-iact">${to ? `<a class="chipbtn" href="${esc(to)}" target="_blank" rel="noopener">🧭 <span>길찾기</span></a>` : ""}${map ? `<a class="chipbtn" href="${esc(map)}" target="_blank" rel="noopener">🗺️ <span>지도에서 보기</span></a>` : ""}<button type="button" class="chipbtn" data-rhmk="${esc(m.id)}">시장 전체 보기</button>${p ? `<button type="button" class="chipbtn" data-detail="p:${esc(p.id)}">앱 상세 정보 보기</button>` : ""}</div></div>`;
}
function rhMarketDetail(id){
  const m = MARKETS.find(x=>x.id===id); if (!m) return "";
  const today = new Date(), on = rhMarketDay(m, today), nx = rhNextMarket(m, tripDay() > today ? tripDay() : today), md = d => `${d.getMonth()+1}/${d.getDate()}(${WD[d.getDay()]})`;
  const dayTxt = m.days && m.days.length ? `${m.days.map(x=>x||10).sort((a,b)=>a-b).join("·")}일장` : "상설(매일)";
  const core = m.name.replace(/\(.*?\)/g, "").replace(/\s/g, "");
  const map = isFinite(+m.lat) && +m.lat ? rhHref(`https://map.kakao.com/link/map/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}`) : "";
  const to = map ? rhHref(`https://map.kakao.com/link/to/${encodeURIComponent(m.name)},${+m.lat},${+m.lng}`) : "";
  const shops = MARKET_SHOPS[m.id];
  let list, head;
  if (shops && shops.length){
    head = `시장 안 가게 <small>(${shops.length}곳)</small>`;
    const groups = {}; shops.forEach(x=>{ (groups[x.cat] ||= []).push(x); });
    list = Object.entries(groups).map(([cat, xs])=>`<h5 class="rh-mkg">${RH_MKCAT_IC[cat] || "🏪"} ${esc(cat)}</h5><ul class="rh-mklist">${xs.map(x=>{
      const p = rhMarketShopPlace(m, x), index = shops.indexOf(x);
      const ph = p ? photoFor(p) : null;
      const inner = `<span class="rh-mkl-ph">${ph && ph.url && !ph.example ? rhImg(ph.url, "") : `<i aria-hidden="true">${RH_MKCAT_IC[cat] || "🏪"}</i>`}</span>
        <span class="rh-mkl-tx"><b>${esc(x.name)}</b><small>${esc(x.menu)}</small><small class="rh-mkl-tip">${esc(x.tip)}</small></span>`;
      return `<li><button type="button" data-rhshop="${esc(m.id)}|${index}">${inner}<em>›</em></button></li>`; }).join("")}</ul>`).join("");
  } else {
    const inside = rhMkInside(m);
    head = `시장 안 가게 <small>(앱에 등록된 곳)</small>`;
    list = inside.length ? `<ul class="rh-mklist">${inside.map(({p})=>{ const ph = photoFor(p);
      return `<li><button type="button" data-detail="p:${esc(p.id)}"><span class="rh-mkl-ph">${ph && ph.url && !ph.example ? rhImg(ph.url, "") : `<i aria-hidden="true">${catEmoji(p.cat)}</i>`}</span>
        <span class="rh-mkl-tx"><b>${esc(shortName(p))}</b><small>${esc(p.cat)}${p.sig ? ` · ${esc(String(p.sig).slice(0, 28))}` : ""}</small></span><em>›</em></button></li>`; }).join("")}</ul>`
      : `<div class="rh-empty">이 시장 안 가게 정보를 준비 중이에요.</div>`;
  }
  return `<div class="rh-mkd">${rhMkPhotoHtml(m, "rh-mkhero")}
    <div class="rh-mkh"><b>${esc(m.name)}</b>${on ? `<em class="rh-badge warn">오늘 장날</em>` : nx ? `<em class="rh-badge">다음 장 ${md(nx)}</em>` : `<em class="rh-badge on">${esc(m.type)}</em>`}</div>
    <dl class="rh-mkdl"><dt>장날</dt><dd>${esc(dayTxt)}</dd>${m.closed ? `<dt>휴무</dt><dd>${esc(m.closed)}</dd>` : ""}<dt>주소</dt><dd data-noi18n>${esc(m.addr)}</dd></dl>
    ${(m.foods||[]).length ? `<h4 class="rh-h4">대표 먹거리·품목</h4><div class="rh-mkf">${m.foods.map(f=>`<span>${esc(f)}</span>`).join("")}</div>` : ""}
    <div class="rh-iact">${map ? `<a class="chipbtn" href="${esc(map)}" target="_blank" rel="noopener">🗺️ <span>지도</span></a>` : ""}${to ? `<a class="chipbtn" href="${esc(to)}" target="_blank" rel="noopener">🧭 <span>길찾기</span></a>` : ""}</div>
    <h4 class="rh-h4">${head}</h4>${list}
    <p class="rh-meta">출처: 한국관광공사 · 정선군청 (2026-11 확인). 점포별 휴무가 달라요.</p></div>`;
}

// ───────── 일출·야경 ─────────
function rhSunHtml(){
  const here = regionPlaces().filter(p=>(p.tags||[]).some(t=>t==="일출" || t==="야경"));
  const at = REG[state.region] || REG.gangneung, d = tripDay(), t = sunTimes(d, at);
  const hm = m => `${String(Math.floor(m/60)).padStart(2,"0")}:${String(Math.round(m%60)).padStart(2,"0")}`;
  const head = `<div class="rh-sunh"><span>🌅 일출 <b data-noi18n>${hm(t.rise)}</b></span><span>🌇 일몰 <b data-noi18n>${hm(t.set)}</b></span><small>${d.getMonth()+1}/${d.getDate()} ${esc(at.name)} 기준</small></div>`;
  if (!here.length) return head + `<div class="rh-empty">이 지역엔 일출·야경 명소 정보가 아직 없어요.</div>`;
  const card = p => { const ph = photoFor(p), tg = (p.tags||[]).filter(t=>t==="일출" || t==="야경");
    return `<button type="button" class="rh-course" data-detail="p:${esc(p.id)}"><span class="rh-cph">${ph && !ph.example ? rhImg(ph.url, "") : ""}<i aria-hidden="true">${tg.includes("일출") ? "🌅" : "🌃"}</i>${tg.slice(0,1).map(x=>`<em class="rh-badge on">${esc(x)}</em>`).join("")}</span><b>${esc(shortName(p))}</b><small>${esc(p.area || p.cat || "")}</small></button>`; };
  return head + `<div class="rh-vlist"><div class="rh-courses">${here.slice(0, 20).map(card).join("")}</div></div>`;
}

// ───────── 서브 화면: '<지역>은 지금' · '이달의 추천'(빠른 메뉴) · '여행 정보'(오른쪽 슬라이드 메뉴) ─────────
const rhShort = id => REG[id] ? REG[id].q : "강원";
function rhOpenSub(kind, noPush){
  const name = rhName(state.region);
  let title, html;
  if (kind==="now"){ title = `${name}${rhJosa(name)} 지금`; html = `<div class="rh-card rh-hub rh-insub" data-pos="S1" id="rhHub">${rhHubHtml()}</div>`; }
  else if (kind==="month"){ title = `이달의 추천 · ${new Date().getMonth()+1}월`; const m = rhMonthHtml(); html = `<div class="rh-card rh-insub" data-pos="S2">${m || `<div class="rh-empty">이번 달 추천을 준비 중이에요.</div>`}</div>`; }
  else if (kind==="course"){ title = `${name} 테마 코스`; const c = rhCourseHtml(); html = `<div class="rh-card rh-insub rh-vlist" data-pos="S5">${c || `<div class="rh-empty">이 지역 테마 코스를 준비 중이에요.</div>`}</div>`; }
  else if (kind==="market"){ title = `${name} 시장투어`; html = `<div class="rh-card rh-insub" data-pos="S3">${rhMarketHtml()}</div>`; }
  else if (kind==="sun"){ title = `${name} 일출·야경`; html = `<div class="rh-card rh-insub" data-pos="S4">${rhSunHtml()}</div>`; }
  else if (kind==="info"){ title = `${name} 여행 정보`; html = `<div class="rh-card rh-insub" data-pos="S6" id="rhInfo">${rhInfoHtml()}</div>`; }
  else return;
  openSub(title, html, null);
  if (!noPush) try { history.pushState({ gw:"rhsub", kind, tab:state.tab }, "", "#" + state.tab); } catch(_) {}   // 안드로이드 뒤로 가기 = 닫기
  rhLoadAll(false);
}

// ───────── 상단(히어로) — renderTop() 끝에서 불린다 ─────────
function rhWxHtml(){
  const r = typeof wxRegion==="function" ? wxRegion() : null; if (!r || !(r.days||[]).length) return "";
  const T = WX_T[LANG] || WX_T.ko, todayK = isoLocal(new Date());
  const days = r.days.filter(x=>x.d >= todayK).slice(0, 3); if (!days.length) return "";
  const lbl = (x, i) => x.d===todayK ? T.today : i===1 ? ({ ko:"내일", en:"Tomorrow", zh:"明天", ja:"明日" })[LANG] || "내일" : (()=>{ const dt = new Date(x.d+"T12:00:00"); return `${dt.getMonth()+1}/${dt.getDate()}`; })();
  return `<button type="button" class="rh-wx" data-detail="wx:1" data-noi18n aria-label="${esc(T.title)}">${days.map((x,i)=>{ const [ico, key] = wxSym(x.s);
    return `<span><small>${esc(lbl(x,i))}</small><i title="${esc(T.s[key])}">${ico}</i><b>${wxDeg(x.lo)}/${wxDeg(x.hi)}</b></span>`; }).join("")}<em>›</em></button>`;
}
function rhTop(){
  const on = rhPicked();
  document.body.classList.toggle("rh-on", on);
  // 처음 켰거나 지역을 아직 안 골랐으면 고르기 화면
  if (!on && !document.getElementById("rhPick")) rhOpenPick(false);
  // 탭 줄·페이지 줄의 '지역 변경' 단추
  const pillHtml = `<span class="rh-pin" aria-hidden="true">📍</span><b>${esc(rhName(state.region))}</b><span class="rh-chg">지역 변경</span>`;
  [[".tabbar .inner", ".searchbtn"], ["#pageBar", null]].forEach(([sel, before])=>{
    const host = document.querySelector(sel); if (!host) return;
    let b = host.querySelector(":scope > .rh-pill");
    if (!on){ if (b) b.remove(); return; }
    if (!b){ b = document.createElement("button"); b.type = "button"; b.className = "rh-pill"; b.setAttribute("data-rhpick", "1");
      const ref = before && host.querySelector(before); ref ? host.insertBefore(b, ref) : host.appendChild(b); }
    if (b.dataset.k !== state.region){ b.dataset.k = state.region; b.innerHTML = pillHtml; b.setAttribute("aria-label", rhName(state.region) + " · 지역 변경"); }
  });
  // 일정·찜 등 하단 메뉴 화면: 페이지 줄 아래에도 공지 띠
  { const pb = document.getElementById("pageBar"); let ns = document.getElementById("rhNoticeTop");
    if (pb){ if (!ns){ ns = document.createElement("div"); ns.id = "rhNoticeTop"; ns.className = "rh-ntop"; pb.insertAdjacentElement("afterend", ns); }
      const html = on && document.body.classList.contains("compact") ? rhNoticeHtml() : "";
      if (ns.dataset.h !== html){ ns.dataset.h = html; ns.innerHTML = html; } } }
  // 상단 기본 화면: 언어 선택 · 지역(변경·일정 단추) · 날씨만. 그림은 쓰지 않는다.
  const art = document.querySelector(".hero-art"), lang = document.getElementById("langSeg");
  let a = document.getElementById("rhArt"), wx = document.getElementById("rhWx");
  if (!on || !art) return;
  art.removeAttribute("role"); art.removeAttribute("aria-label");   // 이제 그림이 아니라 상단 줄이다
  if (lang && lang.parentElement !== art) art.prepend(lang);
  if (!a){ a = document.createElement("div"); a.id = "rhArt"; a.className = "rh-head"; a.dataset.pos = "A3"; art.appendChild(a); }
  if (!wx){ wx = document.createElement("div"); wx.id = "rhWx"; wx.className = "rh-wxpos"; wx.dataset.pos = "A2"; art.appendChild(wx); }
  const wh = rhWxHtml(); if (wx.dataset.h !== wh){ wx.dataset.h = wh; wx.innerHTML = wh; }
  const k = state.region + "|" + LANG;
  if (a.dataset.k !== k){ a.dataset.k = k; const open = document.body.classList.contains("rh-cond-open");
    a.innerHTML = `<h2 class="rh-title">${esc(rhName(state.region))}</h2>
      <div class="rh-headbtns"><button type="button" class="rh-change" data-pos="A4" data-rhpick="1">📍 <span>지역 변경</span></button><button type="button" class="rh-date" data-pos="A5" data-rhcond aria-expanded="${open}">📅 <span>일정</span></button></div>`; }
}
// 날씨가 새로 도착하거나 언어가 바뀌면(setLang → wxRefresh) 지역 화면도 다시 그린다
if (typeof wxRefresh==="function"){
  const _wxRefresh = wxRefresh;
  wxRefresh = function(){ _wxRefresh(); if (rhPicked()){ rhTop(); rhLiveRefresh(); } };
}

// ───────── 지역 고르기 화면 ─────────
let RH_SEL = null;
function rhPickHtml(closable){
  const sel = RH_SEL;
  return `<div class="rh-pick-in">
    <div class="rh-pick-top"><span class="rh-kick">강원, do!</span>
      <div class="seg rh-lang" role="group" aria-label="Language" data-noi18n>${Object.entries({ ko:"한국어", en:"EN", zh:"中文", ja:"日本語" }).map(([k,v])=>`<button type="button" data-lang="${k}" aria-pressed="${k===LANG}">${v}</button>`).join("")}</div>
      ${closable ? `<button type="button" class="rh-x" data-rhclose aria-label="닫기">×</button>` : ""}</div>
    <h2 id="rhPickT">어디로 떠나세요?</h2>
    <p class="rh-pick-sub">지역을 고르면 그 지역의 가볼 곳·축제·소식만 모아 보여 드려요.</p>
    <div class="rh-grid" role="radiogroup" aria-labelledby="rhPickT">${REGIONS.map(r=>{ const ph = rhPhoto(r.id), on = r.id===sel;
      return `<button type="button" class="rh-rc${on?" on":""}" role="radio" aria-checked="${on}" data-rhsel="${esc(r.id)}">
        <span class="rh-rph">${ph ? rhImg(ph, "") : ""}<span class="rh-check" aria-hidden="true">✓</span></span>
        <span class="rh-rtx"><b>${esc(r.name)}</b><small class="rh-cnt">${rhCount(r.id)}곳</small><span class="rh-rtag">${esc(RH_TAG[r.id] || "")}</span></span></button>`; }).join("")}</div>
    <button type="button" class="rh-all" data-rhall>강원 전체 둘러보기 ›</button>
  </div>
  <div class="rh-foot"><button type="button" class="rh-next" data-rhnext ${sel ? "" : "disabled"}>${sel ? `<span>${esc(rhName(sel))}</span> · <span>다음</span> →` : `<span>지역을 골라 주세요</span>`}</button></div>`;
}
function rhOpenPick(closable){
  RH_SEL = state.region!=="all" && REG[state.region] ? state.region : null;   // 기존 사용자는 쓰던 지역이 미리 골라져 있게
  let ov = document.getElementById("rhPick");
  if (!ov){ ov = document.createElement("div"); ov.id = "rhPick"; ov.className = "rh-pick"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-labelledby","rhPickT"); document.body.appendChild(ov); }
  ov.dataset.closable = closable ? "1" : "";
  ov.innerHTML = rhPickHtml(closable);
  document.body.classList.add("rh-picking");
  ov.scrollTop = 0;
  if (closable){ const s = ov.querySelector(".rh-rc.on"); if (s) s.scrollIntoView({ block:"center" });
    try { history.pushState({ gw:"rhpick", tab:state.tab }, "", location.hash || "#"+state.tab); } catch(_) {} }   // 안드로이드 뒤로 가기 = 닫기
}
window.addEventListener("popstate", e=>{ const ov = document.getElementById("rhPick"); if (ov && ov.dataset.closable==="1") rhClosePick();
  const st = e.state || {};
  if (st.gw==="rhshop" && st.market) openSub(st.title || "시장 가게", `<div class="rh-card rh-insub" data-pos="S12">${rhMarketShopDetail(st.market, st.index)}</div>`, null);
  else if (st.gw==="rhmk" && st.market){ const m = MARKETS.find(x=>x.id===st.market); if (m) openSub(m.name, `<div class="rh-card rh-insub" data-pos="S3">${rhMarketDetail(m.id)}</div>`, null); }
  else if (st.gw==="rhsub" && st.kind) rhOpenSub(st.kind, true); });
function rhClosePick(){ const ov = document.getElementById("rhPick"); if (ov) ov.remove(); document.body.classList.remove("rh-picking"); }
function rhEnter(id){
  if (id!=="all" && !REG[id]) return;
  state.region = id;
  const s0 = STARTS.find(s=>s.region===id);   // main.js 의 지역 칩과 같은 규칙: 코스가 비어 있으면 출발지를 그 지역으로
  if (id!=="all" && s0 && startPt().region!==id && !state.course.length) state.start = s0.id;
  state.cat = "전체"; state.tab = "places";
  store.set(RH_PICKED_KEY, true); save();
  rhClosePick();
  try { closeSub(); closeSearch(); navPush(false); } catch(_) {}
  render(); window.scrollTo({ top:0, behavior:"instant" });
  rhLoadAll(false);
  try { if (typeof trackEvent==="function") trackEvent("region_pick", { region:id }); } catch(_) {}
}
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-rhsel],[data-rhnext],[data-rhall],[data-rhclose],[data-rhpick],[data-lang],[data-rhscroll],[data-rhgo],[data-rhhub],[data-rhsub],[data-rhcond],[data-rhopen],[data-rhmk],[data-rhshop]"); if (!t) return;
  if (t.dataset.rhopen){ state.openNow = true; state.cat = "전체"; renderPlaces(); }
  if (t.hasAttribute("data-rhcond")){ const o = document.body.classList.toggle("rh-cond-open"); t.setAttribute("aria-expanded", o); return; }
  if (t.dataset.rhshop){ const [market, raw] = t.dataset.rhshop.split("|"), index = +raw, m = MARKETS.find(x=>x.id===market), shop = m && (MARKET_SHOPS[market]||[])[index]; if (!shop) return;
    openSub(shop.name, `<div class="rh-card rh-insub" data-pos="S12">${rhMarketShopDetail(market, index)}</div>`, null);
    try { history.pushState({ gw:"rhshop", market, index, title:shop.name, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
  if (t.dataset.rhmk){ const m = MARKETS.find(x=>x.id===t.dataset.rhmk); if (!m) return;
    openSub(m.name, `<div class="rh-card rh-insub" data-pos="S3">${rhMarketDetail(m.id)}</div>`, null);
    try { history.pushState({ gw:"rhmk", market:m.id, tab:state.tab }, "", "#" + state.tab); } catch(_) {} return; }
  if (t.dataset.rhsub){ const dock = document.getElementById("sideDock"); if (dock){ dock.classList.remove("open"); document.getElementById("sdHandle")?.setAttribute("aria-expanded", false); } rhOpenSub(t.dataset.rhsub); return; }
  if (t.dataset.rhhub){ RH_HUB = t.dataset.rhhub; try { sessionStorage.setItem("gw_rhhub", RH_HUB); } catch(_) {}
    const hub = document.getElementById("rhHub"); if (hub){ hub.innerHTML = rhHubHtml(); hub.querySelector(`[data-rhhub="${RH_HUB}"]`)?.focus({ preventScroll:true }); }
    if (Date.now() - (RH[RH_HUB] ? RH[RH_HUB].at : 0) > 10*60e3) rhLoad(RH_HUB); return; }
  if (t.dataset.rhsel){ RH_SEL = t.dataset.rhsel; const ov = document.getElementById("rhPick"), y = ov.scrollTop; ov.innerHTML = rhPickHtml(ov.dataset.closable==="1"); ov.scrollTop = y; ov.querySelector("[data-rhnext]")?.focus({ preventScroll:true }); return; }
  if (t.hasAttribute("data-rhnext")){ if (RH_SEL) rhEnter(RH_SEL); return; }
  if (t.hasAttribute("data-rhall")){ rhEnter("all"); return; }
  if (t.hasAttribute("data-rhclose")){ rhClosePick(); return; }
  if (t.dataset.rhpick){ rhOpenPick(true); return; }
  if (t.dataset.lang && document.getElementById("rhPick")){ const ov = document.getElementById("rhPick"), y = ov.scrollTop; ov.innerHTML = rhPickHtml(ov.dataset.closable==="1"); ov.scrollTop = y; return; }
  // 빠른 메뉴(맛집·카페·숙소 …): main.js 가 분류를 바꿔 다시 그린 뒤, 목록 위치로 내려 준다
  if (t.dataset.rhscroll){ const pos = t.dataset.rhscroll; requestAnimationFrame(()=>{ const el = document.querySelector(`main .panel:not([hidden]) [data-pos="${pos}"]`), bar = document.querySelector(".tabbar");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (bar ? bar.offsetHeight : 0) - 8, behavior:"smooth" }); }); return; }
  // 테마 코스: main.js 가 일정에 담은 뒤 일정 화면으로
  if (t.dataset.rhgo==="course"){ setTimeout(()=>document.querySelector('.bnav [data-tab="course"]')?.click(), 0); return; }
});
document.addEventListener("keydown", e=>{ if (e.key==="Escape" && document.getElementById("rhPick")?.dataset.closable==="1") rhClosePick(); });

// ───────── 운영 탭: 공지 관리 · 이달의 추천 지정 (main.js renderOps() 가 placeManager() 다음에 부른다) ─────────
// 저장은 장소 관리와 같은 길(pmChanged → pmSave → owner.json 공개)을 쓴다.
const NM = { msg:"", err:"", mpRegion:null, mpMonth:null };
function noticeManager(){
  const today = rhToday(), plus7 = isoLocal(new Date(Date.now() + 7*864e5));
  const regOpt = (cur, withAll) => [...(withAll ? [["all","강원 전체"]] : []), ...REGIONS.map(r=>[r.id, r.name])].map(([v,t])=>`<option value="${esc(v)}" ${v===cur?"selected":""}>${esc(t)}</option>`).join("");
  const lvOpt = [["info","안내"],["event","이벤트"],["warn","통제·안전"]].map(([v,t])=>`<option value="${v}">${t}</option>`).join("");
  const list = (OWNER.notices||[]).slice().sort((a,b)=>String(b.start||"").localeCompare(String(a.start||"")));
  const state0 = n => { const live = (!n.start || n.start<=today) && (!n.end || n.end>=today); return live ? "게시 중" : (n.end && n.end<today ? "종료" : "예정"); };
  const mr = NM.mpRegion || (state.region!=="all" && REG[state.region] ? state.region : "gangneung"), mm = NM.mpMonth || String(new Date().getMonth()+1);
  const cur = ((OWNER.monthPicks||{})[mr] || {})[mm] || [];
  return `<section class="revbox pm rh-nm" aria-label="공지 관리" id="nmBox">
    <h2>공지 관리</h2>
    <p>지역 홈 맨 위에 보이는 공지·안전 알림이에요. <b>통제·안전</b>은 빨간 띠로 가장 위에 나와요. 게시 기간(시작~끝) 동안만 보여요. 추가·삭제하면 바로 저장하고 공개돼요.</p>
    <ul class="rh-nmlist">${list.map(n=>`<li><span class="rh-nmt"><b>${esc((RH_LEVEL[n.level]||RH_LEVEL.info)[0])} ${esc(n.title)}</b><small>${esc(n.region==="all" ? "강원 전체" : rhName(n.region))} · ${esc(n.start||"")} ~ ${esc(n.end||"")} · ${state0(n)}</small></span>
      <button type="button" class="btn ghost" data-nmdel="${esc(n.id)}">삭제</button></li>`).join("") || `<li class="meta">등록된 공지가 없어요.</li>`}</ul>
    <form class="revform pmform" id="nmForm" autocomplete="off">
      <h3>새 공지</h3>
      <div class="formgrid">
        <label>지역<select id="nmRegion">${regOpt(state.region==="all" ? "all" : state.region, true)}</select></label>
        <label>종류<select id="nmLevel">${lvOpt}</select></label>
        <label>제목<input id="nmTitle" maxlength="80" required placeholder="예: 경포해변 주차장 공사로 12/1~12/5 이용 제한"></label>
        <label>내용(선택)<textarea id="nmBody" maxlength="400" rows="3"></textarea></label>
        <label>링크(선택, https)<input id="nmLink" type="url" placeholder="https://"></label>
        <label>시작<input id="nmStart" type="date" value="${today}"></label>
        <label>끝<input id="nmEnd" type="date" value="${plus7}"></label>
      </div>
      <div class="row"><button class="btn" type="submit">공지 추가하고 공개</button></div>
    </form>
    <h3 style="margin-top:18px">이달의 추천 지정</h3>
    <p class="meta">비워 두면 계절 추천과 동행 추천순으로 자동으로 골라요. 장소 이름이나 id를 쉼표로 4곳까지 적어 주세요.</p>
    <div class="filters"><select id="mpRegion" aria-label="지역">${regOpt(mr, false)}</select>
      <select id="mpMonth" aria-label="월">${Array.from({length:12},(_,i)=>String(i+1)).map(m=>`<option value="${m}" ${m===mm?"selected":""}>${m}월</option>`).join("")}</select></div>
    <p class="meta">지금: ${cur.length ? cur.map(id=>esc((byId(id)||{}).name || id)).join(", ") : "자동"}</p>
    <div class="row"><input id="mpIds" style="flex:1;min-width:0" placeholder="예: 안반데기, 정동진" value="${esc(cur.map(id=>(byId(id)||{}).name || id).join(", "))}">
      <button type="button" class="btn" data-mpsave>지정하고 공개</button>${cur.length ? `<button type="button" class="btn ghost" data-mpclear>자동으로</button>` : ""}</div>
    ${NM.err ? `<p class="errline">${esc(NM.err)}</p>` : ""}${NM.msg && !(PM.err && NM.msg) ? `<p class="okline">${esc(NM.msg)}</p>` : ""}
    ${PM.busy ? `<p class="meta">공개하는 중…</p>` : PM.err ? `<p class="errline">공개하지 못했어요: ${esc(PM.err)}</p>` : ""}
  </section>`;
}
function nmPublish(msg){
  NM.msg = msg; NM.err = "";
  if (typeof pmChanged==="function") pmChanged();
  if (typeof pmSave==="function") pmSave();   // 장소 관리와 같은 공개 경로(owner.json)
  renderOps(); if (state.tab!=="ops") render();
}
document.addEventListener("submit", e=>{
  if (e.target.id!=="nmForm") return; e.preventDefault();
  const v = id => (document.getElementById(id)?.value || "").trim();
  const region = v("nmRegion"), level = v("nmLevel"), title = v("nmTitle").slice(0, 80), body = v("nmBody").slice(0, 400), link = v("nmLink"), start = v("nmStart"), end = v("nmEnd");
  if (!title){ NM.err = "제목을 적어 주세요."; renderOps(); return; }
  if (region!=="all" && !REG[region]){ NM.err = "지역을 골라 주세요."; renderOps(); return; }
  if (!RH_ISO.test(start) || !RH_ISO.test(end) || end < start){ NM.err = "게시 기간(시작~끝)을 확인해 주세요."; renderOps(); return; }
  if (link && !rhHref(link)){ NM.err = "링크는 https:// 로 시작하는 주소만 넣을 수 있어요."; renderOps(); return; }
  OWNER.notices = [...(OWNER.notices||[]), { id:"n-" + Date.now(), region, level: RH_LEVEL[level] ? level : "info", title, body, link: link ? rhHref(link) : "", start, end }];
  nmPublish("공지를 추가했어요. 공개까지 길게는 5분 걸려요.");
});
document.addEventListener("change", e=>{
  if (e.target.id==="mpRegion"){ NM.mpRegion = e.target.value; renderOps(); }
  else if (e.target.id==="mpMonth"){ NM.mpMonth = e.target.value; renderOps(); }
});
document.addEventListener("click", e=>{
  const d = e.target.closest("[data-nmdel]");
  if (d){ const n = (OWNER.notices||[]).find(x=>x.id===d.dataset.nmdel); if (!n || !confirm(`‘${n.title}’ 공지를 지울까요?`)) return;
    OWNER.notices = OWNER.notices.filter(x=>x.id!==n.id); nmPublish("공지를 지웠어요."); return; }
  const s = e.target.closest("[data-mpsave],[data-mpclear]"); if (!s) return;
  const r = document.getElementById("mpRegion")?.value, m = document.getElementById("mpMonth")?.value;
  if (!REG[r] || !/^(1[0-2]|[1-9])$/.test(m||"")) return;
  OWNER.monthPicks = OWNER.monthPicks || {};
  if (s.hasAttribute("data-mpclear")){ if (OWNER.monthPicks[r]) delete OWNER.monthPicks[r][m]; nmPublish(`${rhName(r)} ${m}월 추천을 자동으로 바꿨어요.`); return; }
  const words = (document.getElementById("mpIds")?.value || "").split(/[,，]/).map(x=>x.trim()).filter(Boolean).slice(0, 4);
  const ids = [], miss = [];
  words.forEach(w=>{ const p = byId(w) || PLACES.find(x=>x.region===r && (x.name===w || shortName(x)===w)); if (p && p.region===r) ids.push(p.id); else miss.push(w); });
  if (miss.length || !ids.length){ NM.err = miss.length ? `${rhName(r)}에서 찾지 못한 장소: ${miss.join(", ")}` : "장소를 적어 주세요."; NM.msg = ""; renderOps(); return; }
  OWNER.monthPicks[r] = { ...(OWNER.monthPicks[r]||{}), [m]: ids };
  nmPublish(`${rhName(r)} ${m}월 추천을 지정했어요.`);
});

// ───────── 시작 ─────────
(function rhInit(){
  try { render(); } catch(_) {}   // main.js 가 처음 그릴 땐 이 파일이 아직 없었으니 한 번 더
  if (rhPicked()) rhLoadAll(true);
  else rhLoadAll(true);   // 고르는 동안 미리 받아 둔다
})();
