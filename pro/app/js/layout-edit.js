/* 상단 A1~A5 마우스·손가락으로 위치 옮기기 (Claude 작업자 담당)
 * 저장: localStorage "gw_hdr_layout" = { v:1, items:{ A1:{x,y}, … }, h }
 *   x = 상단 너비에 대한 비율(휴대폰 폭이 달라도 비슷한 자리), y = px, h = 상단 높이 px(없으면 기본)
 * 우선순위: 내가 저장한 배치 > 운영자가 공개한 OWNER.layout > 기본(옮김 없음)
 * 들어가는 길: 더보기 › '상단 배치 편집', 또는 '화면 위치 번호'를 켠 채 상단을 0.7초 길게 누르기
 */
(function(){
  "use strict";
  var KEY = "gw_hdr_layout2", /* 2026-11-30 기본 배치를 3줄로 바꿔 예전 저장 위치는 새로 시작 */ IDS = ["A1","A2","A3","A4","A5"], SNAP = 4, HMIN = 80, HMAX = 320;

  // ───────── 다국어 ─────────
  var D = {
    "상단 배치 편집":["Edit header layout","编辑顶部布局","ヘッダー配置の編集"],
    "언어·날씨·지역 이름·단추를 끌어서 옮겨요":["Drag the language, weather, region name and buttons","拖动语言、天气、地区名称和按钮","言語・天気・地域名・ボタンをドラッグで移動"],
    "끌어서 옮기고 아래 막대로 높이를 바꿔요":["Drag items; use the bottom bar to resize","拖动项目，用底部横条调整高度","ドラッグで移動、下のバーで高さを変更"],
    "겹쳐 있으면 짧게 눌러 아래 항목을 골라요":["If items overlap, tap to pick the one underneath","重叠时轻点可选中下面的项目","重なっているときは短くタップで下の項目を選択"],
    "저장":["Save","保存","保存"],
    "되돌리기(기본값)":["Reset (default)","恢复默认","リセット(既定)"],
    "취소":["Cancel","取消","キャンセル"],
    "모두에게 적용":["Apply for everyone","应用到所有人","全員に適用"],
    "상단 배치를 저장했어요.":["Header layout saved.","已保存顶部布局。","ヘッダー配置を保存しました。"],
    "기본 배치로 되돌렸어요.":["Reset to the default layout.","已恢复默认布局。","既定の配置に戻しました。"],
    "모두에게 적용했어요. 공개까지 길게는 5분 걸려요.":["Applied for everyone. Publishing can take up to 5 minutes.","已应用到所有人，发布最多需要5分钟。","全員に適用しました。公開まで最大5分かかります。"],
    "상단 높이":["Header height","顶部高度","ヘッダーの高さ"],
    "이 휴대폰에 저장하지 못했어요. 저장 공간 설정을 확인해 주세요.":["Could not save on this phone. Check storage settings.","无法保存到此手机，请检查存储设置。","この端末に保存できませんでした。ストレージ設定を確認してください。"],
    "공개하는 중…":["Publishing…","正在发布…","公開中…"],
    "공개하지 못했어요":["Could not publish","发布失败","公開できませんでした"]
  };
  try {
    if (typeof I18N_DICT === "object"){
      for (var k in D) if (!Object.prototype.hasOwnProperty.call(I18N_DICT, k)) I18N_DICT[k] = D[k];
      if (typeof I18N_RE === "object") for (var r in I18N_RE) delete I18N_RE[r];
    }
  } catch(_) {}

  // ───────── 데이터 ─────────
  var YMAX = 320;
  function num(v, lo, hi){ v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0; }
  function ok(v, lo, hi){ return typeof v === "number" && isFinite(v) && v >= lo && v <= hi; }   // 숫자 문자열·NaN·범위 밖 값은 버린다
  function san(o){
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    var out = { v:1, items:{} }, it = o.items && typeof o.items === "object" && !Array.isArray(o.items) ? o.items : {};
    IDS.forEach(function(id){ var p = it[id];
      if (p && typeof p === "object" && ok(p.x, -1, 1) && ok(p.y, -YMAX, YMAX) && (p.x || p.y)) out.items[id] = { x:+p.x.toFixed(4), y:Math.round(p.y) }; });
    if (ok(o.h, HMIN, HMAX)) out.h = Math.round(o.h);
    return out;
  }
  function readUser(){ try { return san(JSON.parse(localStorage.getItem(KEY) || "null")); } catch(_) { return null; } }
  function owner(){ try { return typeof OWNER === "object" && OWNER ? san(OWNER.layout) : null; } catch(_) { return null; } }
  function effective(){ return readUser() || owner() || { v:1, items:{} }; }
  function clone(o){ return JSON.parse(JSON.stringify(o)); }

  var LE = { on:false, draft:null, drag:null, sel:null, busy:false };
  function art(){ return document.querySelector(".hero .hero-art"); }
  function itemEl(a, id){ return id === "A1" ? document.getElementById("langSeg") : a.querySelector('[data-pos="' + id + '"]'); }
  function inHero(a, el){ return !!el && a.contains(el); }

  // ───────── 적용 ─────────
  var PX = {};   // 지금 화면에 쓴 이동량(px, 잘림 막기까지 반영)
  function setT(el, x, y){ if (x || y || LE.on) el.style.transform = "translate(" + x + "px," + y + "px)"; else el.style.removeProperty("transform"); }
  // 요소를 (mx,my) 더 옮겼을 때 상단 안에 머물려면 추가로 얼마나 옮겨야 하는지
  // 항목과 그 안의 항목(A3 안의 A4·A5)을 모두 감싸는 상자
  function boxOf(el){
    var r = el.getBoundingClientRect(), L = r.left, T = r.top, R = r.right, B = r.bottom;
    el.querySelectorAll(".le-item").forEach(function(c){ var q = c.getBoundingClientRect(); if (!q.width && !q.height) return;
      L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); });
    return { left:L, top:T, width:R - L, height:B - T };
  }
  // 상단 높이의 최소값: 가장 큰 항목(A3 는 자식까지)이 들어가는 높이
  function minH(a){ var m = HMIN;
    IDS.forEach(function(id){ var el = itemEl(a, id); if (inHero(a, el)) m = Math.max(m, Math.ceil(boxOf(el).height) + 4); });
    return Math.min(HMAX, Math.ceil(m / SNAP) * SNAP); }
  function clampDelta(a, el, mx, my){
    var h = a.getBoundingClientRect(), r = boxOf(el);
    var L = r.left + mx, T = r.top + my, cx = 0, cy = 0;
    if (L + r.width > h.right) cx = h.right - (L + r.width);
    if (L + cx < h.left) cx = h.left - L;
    if (T + r.height > h.bottom) cy = h.bottom - (T + r.height);
    if (T + cy < h.top) cy = h.top - T;
    return { x:Math.round(cx), y:Math.round(cy) };
  }
  function apply(lay){
    var a = art(); if (!a) return;
    setTimeout(reselect, 0);
    lay = lay || (LE.on ? LE.draft : effective());
    if (lay.h){ a.style.removeProperty("height"); a.style.height = Math.max(lay.h, minH(a)) + "px"; } else a.style.removeProperty("height");
    a.classList.toggle("le-h", !!lay.h);
    var W = a.clientWidth || 1;
    PX = {};
    IDS.forEach(function(id){ var el = itemEl(a, id); if (!inHero(a, el)) return;
      el.classList.add("le-item"); el.setAttribute("data-le-id", id);
      var p = lay.items[id], dx = p ? Math.round(p.x * W / SNAP) * SNAP : 0, dy = p ? p.y : 0;
      PX[id] = { x:dx, y:dy }; setT(el, dx, dy); });
    // 휴대폰 폭이 달라 상단 밖으로 나가면 안으로 들인다(부모 A3 다음 자식 A4·A5 순)
    IDS.forEach(function(id){ var el = itemEl(a, id); if (!inHero(a, el) || !PX[id]) return;   // 부모(A3)를 옮겨 자식이 밖으로 나간 경우도 확인
      var c = clampDelta(a, el, 0, 0); if (c.x || c.y){ PX[id].x += c.x; PX[id].y += c.y; setT(el, PX[id].x, PX[id].y); } });
  }

  // rhTop() 이 #rhArt 를 새로 그리면(지역·언어 변경) A4·A5 가 새 요소가 되므로 다시 적용
  if (typeof rhTop === "function"){
    var _rhTop = rhTop;
    rhTop = function(){ var r = _rhTop.apply(this, arguments); try { apply(); if (LE.on) decorate(); } catch(_) {} return r; };
  }
  var rzT = 0;
  window.addEventListener("resize", function(){ clearTimeout(rzT); rzT = setTimeout(function(){ if (!LE.drag) apply(); }, 120); });
  try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function(){ if (!LE.drag) apply(); }); } catch(_) {}

  // ───────── 편집 모드 ─────────
  function toast(msg){
    var t = document.getElementById("leToast");
    if (!t){ t = document.createElement("div"); t.id = "leToast"; t.className = "le-toast"; t.setAttribute("role","status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("on"); clearTimeout(t._t); t._t = setTimeout(function(){ t.classList.remove("on"); }, 2600);
  }
  function isOps(){ try { return !!(typeof state === "object" && state.isOps); } catch(_) { return false; } }
  function decorate(){
    var a = art(); if (!a) return;
    if (!a.querySelector(".le-hh")){ var hh = document.createElement("div"); hh.className = "le-hh"; hh.setAttribute("role","slider");
      hh.setAttribute("aria-label","상단 높이"); hh.setAttribute("aria-valuemin", HMIN); hh.setAttribute("aria-valuemax", HMAX); a.appendChild(hh); }
    var bar = document.getElementById("leBar");
    if (!bar){ bar = document.createElement("div"); bar.id = "leBar"; bar.className = "le-bar"; document.body.appendChild(bar); }
    var html = '<p>끌어서 옮기고 아래 막대로 높이를 바꿔요<br><small>겹쳐 있으면 짧게 눌러 아래 항목을 골라요</small></p><div>'
      + '<button type="button" class="btn" data-le="save">저장</button>'
      + '<button type="button" class="btn ghost" data-le="reset">되돌리기(기본값)</button>'
      + '<button type="button" class="btn ghost" data-le="cancel">취소</button>'
      + (isOps() ? '<button type="button" class="btn ghost" data-le="publish">모두에게 적용</button>' : "") + "</div>";
    if (bar.dataset.h !== html){ bar.dataset.h = html; bar.innerHTML = html; }
  }
  function removeUi(){
    var a = art(); if (a){ var hh = a.querySelector(".le-hh"); if (hh) hh.remove(); }
    var bar = document.getElementById("leBar"); if (bar) bar.remove();
  }
  function enter(){
    if (LE.on) return;
    if (document.body.classList.contains("compact")){   // 더보기 등 상단이 숨은 화면이면 가볼 곳으로
      var go = document.querySelector('.bnav [data-tab="places"]') || document.querySelector('[data-tab="places"]'); if (go) go.click(); }
    LE.on = true; LE.draft = clone(effective());
    document.body.classList.add("le-edit");
    decorate(); apply();
    try { window.scrollTo({ top:0, behavior:"instant" }); } catch(_) { window.scrollTo(0, 0); }
  }
  function exit(){
    select(null);
    LE.on = false; LE.drag = null; document.body.classList.remove("le-edit");
    removeUi(); apply(); refreshMore();
  }
  function act(what){
    if (LE.busy) return;
    if (what === "save"){
      if (!writeUser(san(LE.draft))){ toast("이 휴대폰에 저장하지 못했어요. 저장 공간 설정을 확인해 주세요."); return; }
      exit(); toast("상단 배치를 저장했어요."); }
    else if (what === "reset"){
      // '기본값'을 내 배치로 기록 → 운영자 배치(OWNER.layout)가 있어도 지역·언어를 바꿀 때 되살아나지 않는다
      if (!writeUser({ v:1, items:{} })){ toast("이 휴대폰에 저장하지 못했어요. 저장 공간 설정을 확인해 주세요."); return; }
      select(null); LE.on = false; LE.drag = null; document.body.classList.remove("le-edit"); removeUi();
      apply(); refreshMore(); toast("기본 배치로 되돌렸어요."); }
    else if (what === "cancel") exit();
    else if (what === "publish" && isOps()) publish();
  }
  function writeUser(v){
    var j = JSON.stringify(v);
    try { localStorage.setItem(KEY, j); return localStorage.getItem(KEY) === j; } catch(_) { return false; }
  }
  // 운영자: OWNER.layout 에 넣고 장소 관리와 같은 길(pmSave → owner.json)로 공개. pmSave 가 끝난 뒤 PM.err 를 보고 성공일 때만 알린다
  async function publish(){
    if (typeof pmSave !== "function" || typeof PM !== "object"){ toast("공개하지 못했어요"); return; }
    var prevOwner = OWNER.layout, bar = document.getElementById("leBar"), err = "";
    LE.busy = true; if (bar) bar.classList.add("busy");
    toast("공개하는 중…");
    try {
      OWNER.layout = san(LE.draft);
      if (typeof pmChanged === "function") pmChanged();
      await pmSave();
      err = PM.err || "";
    } catch(e){ err = (e && e.message) || "error"; }
    LE.busy = false; if (bar) bar.classList.remove("busy");
    if (err){ OWNER.layout = prevOwner; toast("공개하지 못했어요" + ": " + err); return; }   // 실패: 운영 데이터와 내 배치는 그대로, 편집도 계속
    try { localStorage.removeItem(KEY); } catch(_) {}   // 운영자 화면도 공개된 배치로
    exit(); toast("모두에게 적용했어요. 공개까지 길게는 5분 걸려요.");
  }

  // ───────── 고른 항목(겹칠 때): 맨 위로 올리고, 짧게 누르면 그 자리의 다음 항목으로 ─────────
  function hits(x, y){ var a = art(), out = []; if (!a) return out;
    document.elementsFromPoint(x, y).forEach(function(n){ var it = n.closest && n.closest(".le-item"); if (it && a.contains(it) && out.indexOf(it) < 0) out.push(it); });
    return out; }
  function select(el){
    var a = art(); if (!a) return;
    a.querySelectorAll(".le-top,.le-top-anc").forEach(function(n){ n.classList.remove("le-top", "le-top-anc"); });
    LE.sel = el ? el.getAttribute("data-le-id") : null; if (!el) return;
    el.classList.add("le-top");
    for (var p = el.parentElement; p && p !== a; p = p.parentElement) if (p.classList.contains("le-item")) p.classList.add("le-top-anc");
  }
  function reselect(){ var a = art(); if (LE.on && a && LE.sel) select(itemEl(a, LE.sel)); }

  // ───────── 끌기(마우스·손가락 공통: Pointer Events) ─────────
  function onDown(e){
    if (!LE.on) return;
    var a = art(); if (!a || !a.contains(e.target)) return;
    if (LE.drag || e.isPrimary === false || (e.button != null && e.button > 0)){ e.preventDefault(); e.stopPropagation(); return; }   // 끄는 중의 두 번째 손가락·다른 단추는 무시
    var hh = e.target.closest(".le-hh"), el = hh ? null : e.target.closest(".le-item");
    if (!hh && !el) return;
    if (el && LE.sel){ var s0 = itemEl(a, LE.sel); if (s0 && s0 !== el && hits(e.clientX, e.clientY).indexOf(s0) >= 0) el = s0; }   // 고른 항목이 이 자리에 있으면 그것을 잡는다
    if (el) select(el);
    e.preventDefault(); e.stopPropagation();
    var tgt = hh || el; try { tgt.setPointerCapture(e.pointerId); } catch(_) {}
    if (hh) LE.drag = { hh:true, id:e.pointerId, sy:e.clientY, h0:a.getBoundingClientRect().height, hPrev:LE.draft.h, min:minH(a), tgt:tgt };
    else { var id = el.getAttribute("data-le-id"), p0 = PX[id] || { x:0, y:0 };
      LE.drag = { id:e.pointerId, pos:id, el:el, sx:e.clientX, sy:e.clientY, x0:p0.x, y0:p0.y }; el.classList.add("le-drag"); }
  }
  function onMove(e){
    var d = LE.drag; if (!d || e.pointerId !== d.id) return;
    e.preventDefault();
    var a = art(); if (!a) return;
    if (d.hh){ var h = Math.max(d.min, Math.round(num(d.h0 + e.clientY - d.sy, d.min, HMAX) / SNAP) * SNAP); LE.draft.h = h;
      a.style.height = h + "px"; a.classList.add("le-h"); d.tgt.setAttribute("aria-valuenow", h); return; }
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return;   // 짧게 누르기와 구분
    d.moved = true;
    var nx = Math.round((d.x0 + e.clientX - d.sx) / SNAP) * SNAP, ny = Math.round((d.y0 + e.clientY - d.sy) / SNAP) * SNAP;
    var cur = PX[d.pos] || { x:0, y:0 };
    var c = clampDelta(a, d.el, nx - cur.x, ny - cur.y); nx += c.x; ny += c.y;
    PX[d.pos] = { x:nx, y:ny }; setT(d.el, nx, ny);
  }
  function onUp(e){
    var d = LE.drag; if (!d || e.pointerId !== d.id) return;
    LE.drag = null;
    var a = art(); if (!a) return;
    if (d.hh){ apply(); return; }   // 높이가 바뀌면 다른 항목도 상단 안으로
    d.el.classList.remove("le-drag");
    if (!d.moved){ var hs = hits(d.sx, d.sy); if (hs.length > 1) select(hs[(hs.indexOf(d.el) + 1) % hs.length]); return; }
    var p = PX[d.pos] || { x:0, y:0 }, W = a.clientWidth || 1;
    if (p.x || p.y) LE.draft.items[d.pos] = { x:+(p.x / W).toFixed(4), y:p.y }; else delete LE.draft.items[d.pos];
  }
  document.addEventListener("pointerdown", onDown, true);
  document.addEventListener("pointermove", onMove, { capture:true, passive:false });
  document.addEventListener("pointerup", onUp, true);
  // 취소(전화·스크롤 전환·캡처 잃음): 끌던 항목을 처음 자리로 되돌리고 표시도 지운다
  function onCancel(e){
    var d = LE.drag; if (!d || e.pointerId !== d.id) return;
    LE.drag = null;
    var a = art(); if (!a) return;
    if (d.hh){ if (d.hPrev) LE.draft.h = d.hPrev; else delete LE.draft.h; apply(); return; }
    d.el.classList.remove("le-drag");
    PX[d.pos] = { x:d.x0, y:d.y0 }; setT(d.el, d.x0, d.y0);
  }
  document.addEventListener("pointercancel", onCancel, true);
  document.addEventListener("lostpointercapture", onCancel, true);

  // 클릭: 편집 중엔 상단 항목의 원래 단추(언어·날씨·지역 변경·일정)가 눌리지 않게 캡처 단계에서 막는다
  window.addEventListener("click", function(e){
    var t = e.target;
    if (LE.on){ var a = art(); if (a && a.contains(t)){ e.stopPropagation(); e.preventDefault(); return; } }
    var b = t.closest && t.closest("[data-le]");
    if (b){ e.stopPropagation(); if (LE.on) act(b.getAttribute("data-le")); return; }
    var m = t.closest && t.closest("[data-leedit]");
    if (m){ e.stopPropagation(); enter(); }
  }, true);
  document.addEventListener("keydown", function(e){ if (LE.on && e.key === "Escape") act("cancel"); });
  window.addEventListener("popstate", function(){ if (LE.on) act("cancel"); });   // 뒤로 가기 = 편집 취소

  // ───────── '화면 위치 번호'를 켠 채 상단 길게 누르기(0.7초) ─────────
  var lp = null;
  function lpCancel(){ if (lp){ clearTimeout(lp.t); lp = null; } }
  document.addEventListener("pointerdown", function(e){
    if (LE.on || !document.body.classList.contains("showpos")) return;
    if (e.button !== 0 || e.isPrimary === false){ lpCancel(); return; }   // 주 단추·첫 손가락만(오른쪽 클릭·두 번째 손가락 제외)
    var a = art(); if (!a || !a.contains(e.target)) return;
    lpCancel(); lp = { x:e.clientX, y:e.clientY, t:setTimeout(function(){ lp = null; enter(); }, 700) };
  });
  document.addEventListener("pointermove", function(e){ if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 8) lpCancel(); });
  document.addEventListener("pointerup", lpCancel); document.addEventListener("pointercancel", lpCancel);
  document.addEventListener("contextmenu", function(e){ var a = art(); if (LE.on && a && a.contains(e.target)) e.preventDefault(); });

  // ───────── 더보기 줄(main.js renderMore() 가 다시 그릴 때마다 '화면 위치 번호' 아래에 끼운다) ─────────
  function refreshMore(){
    var more = document.getElementById("tab-more"); if (!more) return;
    var pos = more.querySelector("[data-showpos]"); if (!pos || more.querySelector("[data-leedit]")) return;
    var b = document.createElement("button"); b.className = "mrow"; b.setAttribute("data-leedit", "1");
    b.innerHTML = '<span class="mico">🧩</span><span class="mtx"><b>상단 배치 편집</b><small>언어·날씨·지역 이름·단추를 끌어서 옮겨요</small></span><span class="mgo">›</span>';
    pos.insertAdjacentElement("afterend", b);
  }
  var moreEl = document.getElementById("tab-more");
  if (moreEl) new MutationObserver(refreshMore).observe(moreEl, { childList:true });
  refreshMore();

  // ───────── 시작 ─────────
  apply();
  window.leLayout = { apply:apply, enter:enter, get:effective };
})();
