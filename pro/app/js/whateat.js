/* 지금 뭐 먹지? — 🎡 룰렛 · 🪜 사다리 · 🃏 럭키 카드
 * 운영자가 준 '오늘 점심 뭐 먹지?' 게임(code_artifact.html)을 앱 안으로 옮긴 것.
 * - 후보는 앱의 맛집 데이터(main.js PLACES · foodSub · META)와 사용자가 직접 넣은 '내 맛집'에서 고른다.
 * - 원본의 Gemini AI 검색·Tailwind CDN 은 쓰지 않는다(인증키가 없고, 위치가 바깥으로 나가지 않게, 인터넷 없이도 되게).
 * - 거리는 내 위치(MYPOS)에서 직선거리. 위치가 없으면 '지역 전체'에서 고른다.
 * - main.js 의 'lunch' 상세 화면(data-detail="lunch:1")을 이 게임으로 바꾼다. 들어가는 곳: 홈 빠른 메뉴(Q6)·맛집 테마·더보기.
 * 화면 위치 번호: W1 위치·반경 / W2 음식 종류 / W3 후보 목록 / W4 게임 / W5 기록.
 */
(function(){
  const D = {
    "지금 뭐 먹지?":["What to eat now?","现在吃什么？","今なに食べる？"], "룰렛":["Roulette","轮盘","ルーレット"], "사다리":["Ladder","爬梯子","あみだくじ"], "럭키 카드":["Lucky cards","幸运卡","ラッキーカード"],
    "지역 전체":["Whole area","整个地区","エリア全体"], "내 위치로":["Use my location","用我的位置","現在地で"], "반경":["Radius","半径","半径"],
    "랜덤 6개":["Random 6","随机6个","ランダム6件"], "전체 선택":["Select all","全选","すべて選択"], "전체 해제":["Clear all","全部取消","すべて解除"],
    "룰렛 돌리기!":["Spin!","转动轮盘！","回す！"], "사다리 새로 그리기":["New ladder","重画梯子","新しいあみだ"], "랜덤 출발":["Random start","随机出发","ランダムスタート"],
    "카드 섞기":["Shuffle","洗牌","シャッフル"], "나머지 카드 모두 보기":["Reveal all","翻开全部","全部めくる"],
    "가게 보기":["View place","查看店铺","お店を見る"], "기록 저장":["Save","保存记录","記録する"], "다시 하기":["Again","再来一次","もう一回"],
    "네이버 지도":["Naver Map","Naver地图","Naver地図"], "카카오맵":["Kakao Map","Kakao地图","Kakaoマップ"],
    "최근 당첨 기록":["Recent picks","最近记录","最近の当選"], "기록 지우기":["Clear","清除记录","記録を消す"],
    "내 맛집 추가":["Add my spot","添加我的餐厅","マイ店を追加"], "가게 이름":["Name","店名","店名"], "음식 종류":["Food type","菜系","料理の種類"], "대표 메뉴 / 메모":["Menu / note","招牌菜/备注","メニュー/メモ"],
    "저장":["Save","保存","保存"], "닫기":["Close","关闭","閉じる"], "삭제":["Delete","删除","削除"], "내 맛집":["My spot","我的餐厅","マイ店"],
    "효과음":["Sound","音效","効果音"],
    "후보가 2곳 이상 필요해요":["You need at least 2 candidates","至少需要2个候选","候補が2件以上必要です"],
    "아래 목록에서 2곳 이상 체크하거나, 반경을 넓히거나, 음식 종류를 더 골라 보세요.":["Check 2 or more below, widen the radius, or pick more food types.","请在下方勾选2个以上、扩大半径或多选几种菜系。","下で2件以上チェックするか、半径を広げるか、料理の種類を増やしてください。"],
    "지역 전체로 넓히기":["Widen to whole area","扩大到整个地区","エリア全体に広げる"], "돌리기":["Spin","转动","回す"], "번":["","号","番"], "눌러서 뽑기":["Tap to draw","点击抽取","タップして引く"],
    "이 조건에 맞는 맛집이 없어요. 반경을 넓혀 보세요.":["No restaurants match. Try a wider radius.","没有符合条件的餐厅，请扩大半径。","条件に合う店がありません。半径を広げてみてください。"],
    "보기":["View","查看","見る"], "아직 기록이 없어요. 게임을 돌려 첫 기록을 남겨 보세요!":["No history yet. Play a game to save your first pick!","还没有记录。玩一局留下第一条记录吧！","まだ記録がありません。ゲームで最初の記録を残しましょう！"],
    "저장했어요":["Saved","已保存","保存しました"], "이 휴대폰에만 저장되고, 게임 후보에 바로 들어가요.":["Saved on this phone only and added to the game right away.","仅保存在此手机，并立即加入游戏候选。","この端末にのみ保存され、すぐにゲーム候補に入ります。"], "곳 중":["of","个中","件中"], "곳 게임 참여":["in the game","个参与","件参加"]
  };
  if (typeof I18N_DICT==="object") for (const k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
})();

const WE_KINDS = [["한식","🍚"],["해산물·회","🐟"],["중식","🥟"],["일식","🍣"],["양식","🍝"],["분식·치킨","🍢"],["카페·디저트","🍰"],["기타","🍽️"]];
const WE_EMO = Object.fromEntries(WE_KINDS);
const WE_COLORS = ["#FF6B35","#F59E0B","#10B981","#3B82F6","#8B5CF6","#EC4899","#14B8A6","#F97316","#6366F1","#EF4444","#84CC16","#06B6D4"];
const WE_RADII = [0, 0.5, 1, 2, 3, 5, 7];   // 0 = 지역 전체
const WE_MAX = { roulette:12, ladder:8, card:12 };
const WE_KEY = { custom:"gw_we_custom", hist:"gw_we_hist", sound:"gw_we_sound", radius:"gw_we_radius" };
const weLoad = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch(_) { return d; } };
const weSave = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(_) {} };
const WE = {
  kinds: new Set(), radius: +weLoad(WE_KEY.radius, 0) || 0, mode: "roulette",
  sel: null, sig: "",                     // 게임에 넣을 후보 id. 후보 목록(지역·반경·종류)이 바뀌면 처음 8곳으로 다시
  angle: 0, spinning: false, ladder: null, ladderBusy: false, cards: null, cardPicked: false,
  last: null, saved: false, sound: weLoad(WE_KEY.sound, true) !== false,
  custom: weLoad(WE_KEY.custom, []), hist: weLoad(WE_KEY.hist, []), locating: false
};
if (!Array.isArray(WE.custom)) WE.custom = [];
if (!Array.isArray(WE.hist)) WE.hist = [];
const weBusy = () => WE.spinning || WE.ladderBusy;
const weKm = km => km == null ? "" : km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`;
const weRadTxt = r => r ? (r < 1 ? `${Math.round(r * 1000)}m` : `${r}km`) : "지역 전체";
const weRegName = () => state.region==="all" ? "강원 전체" : ((REG[state.region] || {}).name || "");

// ───────── 후보 ─────────
function weAll(){
  const wantCafe = WE.kinds.has("카페·디저트");
  const list = PLACES.filter(p=>inRegion(p) && !HIDDEN.has(p.id) && (p.cat==="맛집" || (wantCafe && p.cat==="카페"))).map(p=>{
    const kind = p.cat==="카페" ? "카페·디저트" : foodSub(p);
    return { id:p.id, name:p.name, kind, menu: typeof sigShort==="function" ? sigShort(p) : (p.sig || ""), area:p.area || "", km: MYPOS && p.lat ? kmLine(MYPOS, p) : null, p };
  });
  const mine = WE.custom.filter(c=>state.region==="all" || !c.region || c.region===state.region)
    .map(c=>({ id:c.id, name:c.name, kind:c.kind, menu:c.menu || "", area:"", km:null, p:null, mine:true }));
  const inR = x => !WE.radius || !MYPOS || x.mine || (x.km != null && x.km <= WE.radius);
  const score = x => (x.p && typeof nuScore==="function") ? nuScore(x.p) : 0;
  const L = mine.concat(list).filter(inR);
  return MYPOS ? L.sort((a,b)=>(a.mine ? -1 : 0) - (b.mine ? -1 : 0) || (a.km ?? 1e9) - (b.km ?? 1e9))
               : L.sort((a,b)=>(a.mine ? -1 : 0) - (b.mine ? -1 : 0) || score(b) - score(a));
}
function wePool(){ const L = weAll(); return WE.kinds.size ? L.filter(x=>WE.kinds.has(x.kind)) : L; }
// 지금 게임에 들어가는 후보(체크한 곳). 후보 목록이 바뀌면 위에서 8곳을 기본으로 고른다
function weActive(){
  const pool = wePool(), sig = [state.region, WE.radius, [...WE.kinds].sort().join(","), MYPOS ? 1 : 0, WE.custom.length].join("|");
  if (sig !== WE.sig || !WE.sel){ WE.sig = sig; WE.sel = new Set(pool.slice(0, 8).map(x=>x.id)); WE.ladder = null; WE.cards = null; }
  return pool.filter(x=>WE.sel.has(x.id));
}
const weGameList = () => weActive().slice(0, WE_MAX[WE.mode]);

// ───────── 소리 ─────────
let WE_AC = null;
function weCtx(){ try { if (!WE_AC){ const C = window.AudioContext || window.webkitAudioContext; if (C) WE_AC = new C(); } if (WE_AC && WE_AC.state==="suspended") WE_AC.resume().catch(()=>{}); } catch(_) {} return WE_AC; }
function weTick(f = 680, d = .03){ if (!WE.sound) return; const c = weCtx(); if (!c) return;
  try { const o = c.createOscillator(), g = c.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(f, c.currentTime); g.gain.setValueAtTime(.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(.001, c.currentTime + d); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + d); } catch(_) {} }
function weFanfare(){ if (!WE.sound) return; const c = weCtx(); if (!c) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i)=>{ try { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * .09; o.type = "sine";
    o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.11, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .36); } catch(_) {} }); }

// ───────── 화면 ─────────
function weInner(){
  const all = weAll(), pool = wePool(), act = weActive(), game = weGameList();
  const cnt = k => all.filter(x=>x.kind===k).length;
  const kinds = WE_KINDS.filter(([k])=>cnt(k) || WE.kinds.has(k) || k==="카페·디저트");
  const posTxt = MYPOS ? (WE.radius ? `내 위치에서 반경 ${weRadTxt(WE.radius)}` : `${weRegName()} 전체 · 내 위치에서 가까운 순`) : `${weRegName()} 전체`;
  const hint = { roulette:"돌림판을 돌려 오늘 먹을 곳을 정해요!", ladder:"위 번호를 누르거나 랜덤 출발로 사다리를 타요!", card:"카드를 섞고 한 장을 골라 뒤집어 보세요!" }[WE.mode];
  const over = act.length > WE_MAX[WE.mode];
  let stage = "";
  if (game.length < 2) stage = `<div class="we-few"><div aria-hidden="true">🤔</div><b>후보가 2곳 이상 필요해요</b><p>아래 목록에서 2곳 이상 체크하거나, 반경을 넓히거나, 음식 종류를 더 골라 보세요.</p>
      <div class="we-row">${WE.radius ? `<button type="button" class="we-btn" data-werad="0">지역 전체로 넓히기</button>` : ""}<button type="button" class="we-btn dark" data-weall="1">전체 선택</button></div></div>`;
  else if (WE.mode==="roulette") stage = `<div class="we-wheel"><svg class="we-ptr" viewBox="0 0 36 42" aria-hidden="true"><path d="M18 40L3 12C1.2 8.5 3.7 4 7.8 4H28.2C32.3 4 34.8 8.5 33 12L18 40Z" fill="#FF6B35" stroke="#fff" stroke-width="3"/><circle cx="18" cy="13" r="4" fill="#fff"/></svg>
      <div class="we-disc"><canvas id="weWheel" aria-label="룰렛"></canvas></div>
      <button type="button" class="we-hub" data-wespin="1" ${WE.spinning ? "disabled" : ""}><b>SPIN</b><small>돌리기</small></button></div>
    <button type="button" class="we-go" data-wespin="1" ${WE.spinning ? "disabled" : ""}>🎡 <span>룰렛 돌리기!</span></button>`;
  else if (WE.mode==="ladder") stage = `<div class="we-row"><button type="button" class="we-btn" data-wenewl="1" ${WE.ladderBusy ? "disabled" : ""}>🔄 <span>사다리 새로 그리기</span></button><button type="button" class="we-btn hot" data-welrand="1" ${WE.ladderBusy ? "disabled" : ""}>🎲 <span>랜덤 출발</span></button></div>
    <div class="we-ladder"><div class="we-ltop" style="--n:${game.length}">${game.map((_,i)=>`<button type="button" data-wel="${i}" ${WE.ladderBusy ? "disabled" : ""}>${i+1}<span>번</span></button>`).join("")}</div>
      <div class="we-lcv"><canvas id="weLadder" aria-label="사다리"></canvas></div>
      <div class="we-lbot" style="--n:${game.length}">${game.map((x,i)=>`<div id="weLb${i}"${WE.ladder && WE.ladder.win===i ? ` class="on"` : ""}><i aria-hidden="true">${WE_EMO[x.kind] || "🍽️"}</i><b>${esc(x.name)}</b></div>`).join("")}</div></div>`;
  else { if (!WE.cards || WE.cards.length !== game.length || WE.cards.some(id=>!game.some(x=>x.id===id))) { WE.cards = game.map(x=>x.id).sort(()=>Math.random()-.5); WE.cardPicked = false; }
    const byIdW = id => game.find(x=>x.id===id);
    stage = `<div class="we-row"><button type="button" class="we-btn hot" data-weshuf="1">🔀 <span>카드 섞기</span></button>${WE.cardPicked ? `<button type="button" class="we-btn" data-werev="1">👀 <span>나머지 카드 모두 보기</span></button>` : ""}</div>
    <div class="we-cards">${WE.cards.map((id, i)=>{ const x = byIdW(id); if (!x) return ""; return `<button type="button" class="we-card${WE.shuffled ? " shuf" : ""}" data-wecard="${i}" style="animation-delay:${i*35}ms" aria-label="카드 ${i+1}">
      <span class="we-cin"><span class="we-cf"><i aria-hidden="true">🍀</i><b>CARD #${i+1}</b><small>눌러서 뽑기</small></span>
      <span class="we-cb"><i aria-hidden="true">${WE_EMO[x.kind] || "🍽️"}</i><small>${esc(x.kind)}${x.km != null ? ` · ${weKm(x.km)}` : ""}</small><b>${esc(x.name)}</b><em>${esc(x.menu)}</em></span></span></button>`; }).join("")}</div>`; }
  return `<section class="we-sec" data-pos="W1">
      <div class="we-head"><div><b>📍 <span data-noi18n>${esc(posTxt)}</span></b><small>${MYPOS ? "거리는 직선거리예요." : "내 위치를 켜면 가까운 곳부터, 반경으로 골라요."}</small></div>
        <div class="we-tools"><button type="button" class="we-ico" data-wesound="1" aria-pressed="${WE.sound}" aria-label="효과음">${WE.sound ? "🔊" : "🔇"}</button>
          <button type="button" class="we-btn dark sm" data-weadd="1">➕ <span>내 맛집 추가</span>${WE.custom.length ? ` <em data-noi18n>${WE.custom.length}</em>` : ""}</button></div></div>
      <div class="we-rad" role="group" aria-label="반경">${WE_RADII.map(r=>`<button type="button" data-werad="${r}" aria-pressed="${r===WE.radius}">${r ? weRadTxt(r) : "지역 전체"}</button>`).join("")}</div>
      ${!MYPOS ? `<button type="button" class="we-btn wide" data-weloc="1" ${WE.locating ? "disabled" : ""}>📡 <span>${WE.locating ? "위치 찾는 중…" : "내 위치로"}</span></button>` : ""}
    </section>
    <section class="we-sec" data-pos="W2">
      <div class="we-kinds" role="group" aria-label="음식 종류"><button type="button" data-wekind="" aria-pressed="${!WE.kinds.size}">✨ <span>전체</span> <small data-noi18n>${all.length}</small></button>${kinds.map(([k,e])=>`<button type="button" data-wekind="${esc(k)}" aria-pressed="${WE.kinds.has(k)}">${e} <span>${k}</span> <small data-noi18n>${cnt(k)}</small></button>`).join("")}</div>
      <div class="we-row"><button type="button" class="we-btn" data-werand="1">🎲 <span>랜덤 6개</span></button><button type="button" class="we-btn" data-weall="1"><span>전체 선택</span></button><button type="button" class="we-btn" data-wenone="1"><span>전체 해제</span></button></div>
    </section>
    <section class="we-sec" data-pos="W3">
      <p class="we-cnt"><span data-noi18n>${pool.length}</span><span>곳 중</span> <b data-noi18n>${act.length}</b><span>곳 게임 참여</span></p>
      <div class="we-list">${pool.length ? pool.slice(0, 150).map(x=>`<label class="we-it${WE.sel.has(x.id) ? " on" : ""}"><input type="checkbox" data-wesel="${esc(x.id)}" ${WE.sel.has(x.id) ? "checked" : ""}>
        <span><b>${esc(x.name)}</b><small>${WE_EMO[x.kind] || "🍽️"} ${esc(x.kind)}${x.mine ? ` · <em>내 맛집</em>` : ""}${x.area ? ` · ${esc(x.area)}` : ""}</small>${x.menu ? `<small class="we-menu">${esc(x.menu)}</small>` : ""}</span>
        ${x.km != null ? `<i data-noi18n>${weKm(x.km)}</i>` : ""}</label>`).join("") : `<p class="we-empty">이 조건에 맞는 맛집이 없어요. 반경을 넓혀 보세요.</p>`}</div>
    </section>
    <section class="we-sec we-game" data-pos="W4">
      <div class="we-modes" role="tablist" aria-label="게임">${[["roulette","🎡","룰렛"],["ladder","🪜","사다리"],["card","🃏","럭키 카드"]].map(([m,i,l])=>`<button type="button" role="tab" data-wemode="${m}" aria-selected="${m===WE.mode}">${i} <span>${l}</span></button>`).join("")}</div>
      <p class="we-hint">${hint}${over ? ` <span>(${WE_MAX[WE.mode]}곳까지만 들어가요)</span>` : ""}</p>
      ${stage}
    </section>
    <section class="we-sec" data-pos="W5"><div class="we-hh"><b>🗓️ <span>최근 당첨 기록</span></b>${WE.hist.length ? `<button type="button" class="we-link" data-wehclr="1">기록 지우기</button>` : ""}</div>
      ${WE.hist.length ? `<ul class="we-hist">${WE.hist.slice(0, 12).map((h, i)=>`<li><i aria-hidden="true">${WE_EMO[h.kind] || "🍽️"}</i><span><b>${esc(h.name)}</b><small>${esc(h.date)} · ${esc(h.mode)}${h.region ? " · " + esc(h.region) : ""}</small></span>
        ${h.id && byId(h.id) ? `<button type="button" class="we-link" data-detail="p:${esc(h.id)}">보기</button>` : `<a class="we-link" href="${esc(weMapUrl("n", h.name, h.region))}" target="_blank" rel="noopener">지도</a>`}<button type="button" class="we-x" data-wehdel="${i}" aria-label="삭제">✕</button></li>`).join("")}</ul>`
        : `<p class="we-empty">아직 기록이 없어요. 게임을 돌려 첫 기록을 남겨 보세요!</p>`}</section>`;
}
function weHtml(){ requestAnimationFrame(weMount); return `<div class="we" id="weBox" data-pos="S11">${weInner()}</div>`; }
function weRender(){ const b = document.getElementById("weBox"); if (!b) return; b.innerHTML = weInner(); WE.shuffled = false; weMount(); }
function weMount(){ if (WE.mode==="roulette") weDrawWheel(); else if (WE.mode==="ladder") { weLadderSetup(); weDrawLadder(); } }

// ───────── 🎡 룰렛 ─────────
function weDrawWheel(){
  const cv = document.getElementById("weWheel"); if (!cv) return;
  const L = weGameList(), n = L.length; if (n < 2) return;
  // 크기는 폭이 CSS 로 고정된 바깥 틀(.we-wheel)에서 잰다. 캔버스를 감싼 원판(.we-disc)에서 재면
  // 캔버스가 원판을 밀어 내 돌릴 때마다(매 프레임) 조금씩 커지는 문제가 있었다.
  const wheel = cv.closest(".we-wheel"), size = Math.max(200, Math.floor((wheel ? wheel.clientWidth : 300) - 12)), dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(size * dpr)){ cv.width = cv.height = Math.round(size * dpr); cv.style.width = cv.style.height = size + "px"; }
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cx = size / 2, r = size / 2 - 4, sl = Math.PI * 2 / n;
  c.clearRect(0, 0, size, size);
  for (let i = 0; i < n; i++){
    const s = WE.angle + i * sl;
    c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, r, s, s + sl); c.closePath(); c.fillStyle = WE_COLORS[i % WE_COLORS.length]; c.fill(); c.lineWidth = 2; c.strokeStyle = "#fff"; c.stroke();
    c.save(); c.translate(cx, cx); c.rotate(s + sl / 2); c.textAlign = "right"; c.textBaseline = "middle"; c.fillStyle = "#fff";
    c.font = `800 ${n > 10 ? 11 : 13}px "Pretendard","IBM Plex Sans KR",sans-serif`; c.shadowColor = "rgba(0,0,0,.3)"; c.shadowBlur = 3;
    const nm = String(L[i].name).split(" · ")[0].replace(/\s*\(.*?\)\s*/g, ""), max = n > 8 ? 7 : 9;
    c.fillText(nm.length > max ? nm.slice(0, max) + "…" : nm, r - 12, 0); c.restore();
  }
  c.beginPath(); c.arc(cx, cx, r, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = "#fff"; c.stroke();
}
function weSpin(){
  const L = weGameList(); if (WE.spinning || L.length < 2) return;
  WE.spinning = true; document.querySelectorAll("[data-wespin]").forEach(b=>b.disabled = true);
  const sl = Math.PI * 2 / L.length, a0 = WE.angle, delta = (6 + Math.random() * 4) * Math.PI * 2 + Math.random() * Math.PI * 2, dur = 4200, t0 = performance.now();
  const idxAt = a => Math.floor(((Math.PI * 1.5 - (a % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2)) / sl) % L.length;
  let last = -1;
  const step = now => {
    const t = Math.min((now - t0) / dur, 1); WE.angle = a0 + delta * (1 - Math.pow(1 - t, 3.6));
    const k = idxAt(WE.angle); if (k !== last){ weTick(560 + (1 - t) * 260, .025); last = k; }
    weDrawWheel();
    if (t < 1) return requestAnimationFrame(step);
    WE.spinning = false; document.querySelectorAll("[data-wespin]").forEach(b=>b.disabled = false);
    weWin(L[idxAt(WE.angle)], "🎡 룰렛 당첨");
  };
  requestAnimationFrame(step);
}

// ───────── 🪜 사다리 ─────────
const WE_LV = 9;
function weLadderSetup(){
  const L = weGameList(), n = L.length; if (n < 2) return;
  const sig = L.map(x=>x.id).join(",");
  if (WE.ladder && WE.ladder.sig===sig) return;
  const rungs = [];
  for (let lv = 0; lv < WE_LV; lv++){ let c = 0; while (c < n - 1){ if (Math.random() < .44){ rungs.push([lv, c]); c += 2; } else c += 1; } }
  for (let c = 0; c < n - 1; c++) if (!rungs.some(r=>r[1]===c)) rungs.push([(c * 2 + 1) % WE_LV, c]);   // 모든 칸 사이에 가로줄이 하나 이상
  WE.ladder = { sig, n, rungs, path:null, prog:0, win:null };
}
function weLadderGeo(){
  const cv = document.getElementById("weLadder"); if (!cv) return null;
  const r = cv.parentElement.getBoundingClientRect(), w = Math.max(260, r.width), h = Math.max(240, r.height), n = WE.ladder.n, pad = 16;
  return { cv, w, h, pad, x: c => w / n * c + w / n / 2, y: lv => pad + (h - pad * 2) / (WE_LV + 1) * (lv + 1) };
}
function weDrawLadder(){
  if (!WE.ladder) return; const g = weLadderGeo(); if (!g) return;
  const dpr = window.devicePixelRatio || 1, { cv, w, h, pad, x, y } = g, n = WE.ladder.n;
  cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + "px"; cv.style.height = h + "px";
  const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = "round"; c.lineWidth = 4;
  c.strokeStyle = "#cbd5e1"; for (let i = 0; i < n; i++){ c.beginPath(); c.moveTo(x(i), pad); c.lineTo(x(i), h - pad); c.stroke(); }
  c.strokeStyle = "#94a3b8"; WE.ladder.rungs.forEach(([lv, col])=>{ c.beginPath(); c.moveTo(x(col), y(lv)); c.lineTo(x(col + 1), y(lv)); c.stroke(); });
  const P = WE.ladder.path; if (!P || P.length < 2) return;
  const end = Math.min(WE.ladder.prog, P.length - 1), pt = i => [P[i][0] * w, P[i][1] * h];
  c.strokeStyle = "#FF6B35"; c.lineWidth = 6; c.lineJoin = "round"; c.beginPath(); c.moveTo(...pt(0)); for (let i = 1; i <= end; i++) c.lineTo(...pt(i)); c.stroke();
  const [hx, hy] = pt(end); c.fillStyle = "#FF6B35"; c.beginPath(); c.arc(hx, hy, 7, 0, Math.PI * 2); c.fill(); c.lineWidth = 2.5; c.strokeStyle = "#fff"; c.stroke();
}
function weLadderGo(start){
  const L = weGameList(); weLadderSetup(); if (WE.ladderBusy || !WE.ladder || L.length < 2) return;
  const g = weLadderGeo(); if (!g) return;
  const { w, h, pad, x, y } = g, R = WE.ladder.rungs;
  let col = start; const key = [[x(col), pad]];
  for (let lv = 0; lv < WE_LV; lv++){ key.push([x(col), y(lv)]);
    if (R.some(r=>r[0]===lv && r[1]===col)){ col += 1; key.push([x(col), y(lv)]); }
    else if (R.some(r=>r[0]===lv && r[1]===col - 1)){ col -= 1; key.push([x(col), y(lv)]); } }
  key.push([x(col), h - pad]);
  const pts = [];   // 화면 크기가 바뀌어도 다시 그릴 수 있게 0~1 비율로 둔다
  for (let i = 0; i < key.length - 1; i++) for (let s = 0; s < 10; s++){ const t = s / 10; pts.push([(key[i][0] + (key[i+1][0] - key[i][0]) * t) / w, (key[i][1] + (key[i+1][1] - key[i][1]) * t) / h]); }
  pts.push([key[key.length-1][0] / w, key[key.length-1][1] / h]);
  Object.assign(WE.ladder, { path:pts, prog:0, win:null }); WE.ladderBusy = true;
  document.querySelectorAll(".we-lbot > div").forEach(d=>d.classList.remove("on"));
  document.querySelectorAll("[data-wel],[data-wenewl],[data-welrand]").forEach(b=>b.disabled = true);
  const fin = col, step = () => {
    WE.ladder.prog += 2; if (WE.ladder.prog % 12 === 0) weTick(540 + WE.ladder.prog * 1.4, .025);
    weDrawLadder();
    if (WE.ladder.prog < pts.length - 1) return requestAnimationFrame(step);
    WE.ladder.prog = pts.length - 1; WE.ladder.win = fin; WE.ladderBusy = false; weDrawLadder();
    document.querySelectorAll("[data-wel],[data-wenewl],[data-welrand]").forEach(b=>b.disabled = false);
    document.getElementById("weLb" + fin)?.classList.add("on");
    weWin(L[fin], `🪜 사다리 ${start + 1}번 당첨`);
  };
  requestAnimationFrame(step);
}

// ───────── 당첨 ─────────
function weMapUrl(kind, name, region){
  const q = region && !String(name).includes(region) ? `${region} ${name}` : String(name);
  return kind==="k" ? "https://map.kakao.com/?q=" + encodeURIComponent(q) : "https://map.naver.com/p/search/" + encodeURIComponent(q);
}
function weWin(x, mode){
  if (!x) return;
  WE.last = { ...x, mode }; WE.saved = false;
  weFanfare(); weConfetti();
  let m = document.getElementById("weModal");
  if (!m){ m = document.createElement("div"); m.id = "weModal"; m.className = "we-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m); }
  m.hidden = false; m.innerHTML = weModalHtml();
  m.querySelector(".we-mx")?.focus({ preventScroll:true });
}
function weModalHtml(){
  const x = WE.last; if (!x) return "";
  const reg = x.p && REG[x.p.region] ? REG[x.p.region].name.split("·")[0] : (state.region!=="all" && REG[state.region] ? REG[state.region].name.split("·")[0] : "");
  return `<div class="we-mbox">
    <button type="button" class="we-mx" data-weclose="1" aria-label="닫기">✕</button>
    <span class="we-mtag">🎉 <span>${esc(x.mode)}</span></span>
    <div class="we-memo" aria-hidden="true">${WE_EMO[x.kind] || "🍽️"}</div>
    <h3>${esc(x.name)}</h3>
    <div class="we-mbadges"><span>${esc(x.kind)}</span>${x.km != null ? `<span class="g" data-noi18n>📍 ${weKm(x.km)}</span>` : ""}${x.area ? `<span class="s">${esc(x.area)}</span>` : ""}</div>
    ${x.menu ? `<p class="we-mmenu">${esc(x.menu)}</p>` : ""}
    ${x.p ? `<button type="button" class="we-btn dark wide" data-weclose="1" data-detail="p:${esc(x.id)}">🍽️ <span>가게 보기</span></button>` : ""}
    <div class="we-m2"><a class="we-btn naver" href="${esc(weMapUrl("n", x.name, reg))}" target="_blank" rel="noopener">🗺️ <span>네이버 지도</span></a><a class="we-btn kakao" href="${esc(weMapUrl("k", x.name, reg))}" target="_blank" rel="noopener">📍 <span>카카오맵</span></a></div>
    <div class="we-m2"><button type="button" class="we-btn hot" data-wehsave="1" ${WE.saved ? "disabled" : ""}>${WE.saved ? "✅ <span>저장했어요</span>" : "💾 <span>기록 저장</span>"}</button><button type="button" class="we-btn" data-weagain="1">🔄 <span>다시 하기</span></button></div>
  </div>`;
}
function weClose(){ const m = document.getElementById("weModal"); if (m) m.hidden = true; }
function weConfetti(){
  let cv = document.getElementById("weConfetti");
  if (!cv){ cv = document.createElement("canvas"); cv.id = "weConfetti"; cv.className = "we-confetti"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv); }
  const w = cv.width = innerWidth, h = cv.height = innerHeight, c = cv.getContext("2d"); cv.hidden = false;
  const P = Array.from({ length: 85 }, ()=>({ x: w/2 + (Math.random() - .5) * 180, y: h * .42, vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, s: 6 + Math.random() * 6,
    col: WE_COLORS[Math.floor(Math.random() * WE_COLORS.length)], r: Math.random() * 6.3, vr: (Math.random() - .5) * .28, life: 1 }));
  const tick = () => { c.clearRect(0, 0, w, h); let alive = false;
    P.forEach(p=>{ p.x += p.vx; p.y += p.vy; p.vy += .36; p.r += p.vr; p.life -= .013;
      if (p.life > 0){ alive = true; c.save(); c.globalAlpha = p.life; c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.col; c.fillRect(-p.s/2, -p.s/2, p.s, p.s * .65); c.restore(); } });
    if (alive) requestAnimationFrame(tick); else cv.hidden = true; };
  requestAnimationFrame(tick);
}

// ───────── 내 맛집 추가 ─────────
function weAddOpen(){
  let m = document.getElementById("weAdd");
  if (!m){ m = document.createElement("div"); m.id = "weAdd"; m.className = "we-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m); }
  m.hidden = false;
  m.innerHTML = `<div class="we-mbox we-addbox">
    <button type="button" class="we-mx" data-weaddx="1" aria-label="닫기">✕</button>
    <h3>➕ <span>내 맛집 추가</span></h3><p class="we-sub">이 휴대폰에만 저장되고, 게임 후보에 바로 들어가요.</p>
    <form id="weAddForm" class="we-form" autocomplete="off">
      <label><span>가게 이름</span><input id="weNm" required maxlength="30" placeholder="예: 우리 동네 김치찌개"></label>
      <label><span>음식 종류</span><select id="weKd">${WE_KINDS.map(([k,e])=>`<option value="${esc(k)}">${e} ${k}</option>`).join("")}</select></label>
      <label><span>대표 메뉴 / 메모</span><input id="weMn" maxlength="45" placeholder="예: 김치찌개 · 계란말이"></label>
      <button type="submit" class="we-btn hot wide">+ <span>저장</span></button>
    </form>
    <ul class="we-hist">${WE.custom.map(c=>`<li><i aria-hidden="true">${WE_EMO[c.kind] || "🍽️"}</i><span><b>${esc(c.name)}</b><small>${esc(c.kind)}${c.menu ? " · " + esc(c.menu) : ""}${c.region && REG[c.region] ? " · " + esc(REG[c.region].name) : ""}</small></span><button type="button" class="we-x" data-wecdel="${esc(c.id)}" aria-label="삭제">✕</button></li>`).join("")}</ul>
  </div>`;
  setTimeout(()=>document.getElementById("weNm")?.focus(), 50);
}
function weAddClose(){ const m = document.getElementById("weAdd"); if (m) m.hidden = true; }

// ───────── 연결 ─────────
// main.js 의 '오늘 점심 뭐 먹지?'(lunch) 상세를 이 게임으로
if (typeof detailHtml==="function"){
  const _weDetail = detailHtml;
  detailHtml = function(k, id){ if (k==="lunch" || k==="eat") return { title:"지금 뭐 먹지?", html: weHtml() }; return _weDetail(k, id); };
}
document.addEventListener("click", e=>{
  const t = e.target.closest("[data-wespin],[data-wemode],[data-wekind],[data-werad],[data-weloc],[data-werand],[data-weall],[data-wenone],[data-wenewl],[data-welrand],[data-wel],[data-weshuf],[data-werev],[data-wecard],[data-weclose],[data-wehsave],[data-weagain],[data-wehclr],[data-wehdel],[data-wesound],[data-weadd],[data-weaddx],[data-wecdel]");
  if (!t) { const mo = e.target.classList && e.target.classList.contains("we-modal") ? e.target : null; if (mo){ mo.hidden = true; } return; }
  const d = t.dataset;
  if (d.weclose){ weClose(); return; }   // '가게 보기'는 data-detail 처리(main.js)가 이어서 연다
  if (d.weaddx){ weAddClose(); return; }
  if (d.wecdel){ WE.custom = WE.custom.filter(c=>c.id!==d.wecdel); weSave(WE_KEY.custom, WE.custom); weAddOpen(); weRender(); return; }
  if (d.weadd){ weAddOpen(); return; }
  if (d.wesound){ WE.sound = !WE.sound; weSave(WE_KEY.sound, WE.sound); if (WE.sound) weTick(700, .04); weRender(); return; }
  if (d.wehsave && WE.last && !WE.saved){ const now = new Date(), x = WE.last;
    WE.hist.unshift({ id: x.p ? x.id : "", name:x.name, kind:x.kind, mode:x.mode, region: weRegName(), date:`${now.getMonth()+1}/${now.getDate()} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")}` });
    WE.hist = WE.hist.slice(0, 30); weSave(WE_KEY.hist, WE.hist); WE.saved = true;
    const m = document.getElementById("weModal"); if (m) m.innerHTML = weModalHtml(); weRender(); return; }
  if (d.weagain){ weClose(); if (WE.mode==="roulette") weSpin(); else if (WE.mode==="ladder"){ WE.ladder = null; weRender(); } else { WE.cards = null; WE.shuffled = true; weRender(); } return; }
  if (d.wehclr){ if (!confirm("당첨 기록을 모두 지울까요?")) return; WE.hist = []; weSave(WE_KEY.hist, WE.hist); weRender(); return; }
  if (d.wehdel != null && d.wehdel !== ""){ WE.hist.splice(+d.wehdel, 1); weSave(WE_KEY.hist, WE.hist); weRender(); return; }
  if (!document.getElementById("weBox")) return;
  if (d.wespin){ weSpin(); return; }
  if (weBusy()) return;   // 돌아가는 동안에는 조건을 바꾸지 않는다
  if (d.wemode){ WE.mode = d.wemode; weRender(); return; }
  if (d.wekind != null){ const k = d.wekind; if (!k) WE.kinds.clear(); else WE.kinds.has(k) ? WE.kinds.delete(k) : WE.kinds.add(k); weRender(); return; }
  if (d.werad != null){ WE.radius = +d.werad || 0; weSave(WE_KEY.radius, WE.radius);
    if (WE.radius && !MYPOS){ weLocate(); return; } weRender(); return; }
  if (d.weloc){ weLocate(); return; }
  if (d.werand){ const p = wePool(); WE.sel = new Set(p.slice().sort(()=>Math.random()-.5).slice(0, 6).map(x=>x.id)); WE.ladder = null; WE.cards = null; weRender(); return; }
  if (d.weall){ WE.sel = new Set(wePool().map(x=>x.id)); WE.ladder = null; WE.cards = null; weRender(); return; }
  if (d.wenone){ WE.sel = new Set(); weRender(); return; }
  if (d.wenewl){ WE.ladder = null; weRender(); return; }
  if (d.welrand){ const n = weGameList().length; if (n >= 2) weLadderGo(Math.floor(Math.random() * n)); return; }
  if (d.wel != null){ weLadderGo(+d.wel); return; }
  if (d.weshuf){ weTick(620, .04); WE.cards = null; WE.shuffled = true; weRender(); return; }
  if (d.werev){ document.querySelectorAll(".we-card").forEach(c=>c.classList.add("flip")); return; }
  if (d.wecard != null){ if (WE.cardPicked) return; WE.cardPicked = true; weTick(780, .05);
    const i = +d.wecard, x = weGameList().find(y=>y.id===WE.cards[i]); t.classList.add("flip");
    const tools = t.closest(".we-game")?.querySelector(".we-row"); if (tools && !tools.querySelector("[data-werev]")) tools.insertAdjacentHTML("beforeend", `<button type="button" class="we-btn" data-werev="1">👀 <span>나머지 카드 모두 보기</span></button>`);
    setTimeout(()=>weWin(x, "🃏 럭키 카드 당첨"), 650); return; }
});
document.addEventListener("change", e=>{
  const t = e.target.closest("[data-wesel]"); if (!t || weBusy()) return;
  const id = t.dataset.wesel; t.checked ? WE.sel.add(id) : WE.sel.delete(id); WE.ladder = null; WE.cards = null;
  const sc = document.getElementById("subPage"), y = sc ? sc.scrollTop : 0; weRender(); if (sc) sc.scrollTop = y;
});
document.addEventListener("submit", e=>{
  if (e.target.id!=="weAddForm") return; e.preventDefault();
  const name = (document.getElementById("weNm")?.value || "").trim().slice(0, 30); if (!name) return;
  const kind = WE_EMO[document.getElementById("weKd")?.value] ? document.getElementById("weKd").value : "기타";
  WE.custom.unshift({ id:"we-c-" + Date.now(), name, kind, menu:(document.getElementById("weMn")?.value || "").trim().slice(0, 45), region: state.region==="all" ? "" : state.region });
  weSave(WE_KEY.custom, WE.custom); weAddOpen(); weRender();
});
document.addEventListener("keydown", e=>{ if (e.key==="Escape"){ weClose(); weAddClose(); } });
async function weLocate(){
  if (WE.locating) return; WE.locating = true; weRender();
  try { const p = typeof getPos==="function" ? await getPos() : null; if (p && typeof setMyPos==="function") setMyPos(p); } catch(_) {}
  WE.locating = false; weRender();
}
let WE_RZ = 0;
addEventListener("resize", ()=>{ clearTimeout(WE_RZ); WE_RZ = setTimeout(()=>{ if (!document.getElementById("weBox") || weBusy()) return; if (WE.mode==="roulette") weDrawWheel(); else if (WE.mode==="ladder") weDrawLadder(); }, 120); });
