/* 사진 대신 쓰는 그림(2026-12-15). 직접 그린 벡터라 만료·저작권·요금 걱정이 없다.
   - 구글 사진 주소는 몇 주~몇 달 뒤 만료(403)된다. 사진이 없거나 만료된 카드·상세에 음식·장소 종류별 그림을 보여 준다.
   - nuArtKind(p): 대표 메뉴(sig) → 이름 → 분류 순서로 그림 종류를 고른다.  nuArtSvg(p): <svg> 글자열
   실제 가게 사진으로 오해하지 않게 일부러 단순한 그림체로 그렸다. */
const NU_ART = (()=>{
  const bg = c => `<rect width="400" height="300" fill="${c}"/>`;
  const table = c => `<ellipse cx="200" cy="222" rx="138" ry="20" fill="${c}"/>`;
  const steam = `<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".85"><path d="M165 92c-10-14 10-20 0-36"/><path d="M200 84c-10-14 10-20 0-36"/><path d="M235 92c-10-14 10-20 0-36"/></g>`;
  // 그릇: 바깥색 b, 국물색 s, 안에 담긴 것 top
  const bowl = (b, s, top) => `<path d="M92 130h216c0 56-40 92-84 92h-48c-44 0-84-36-84-92z" fill="${b}"/><ellipse cx="200" cy="130" rx="108" ry="32" fill="#fff"/><ellipse cx="200" cy="131" rx="96" ry="25" fill="${s}"/>${top}`;
  const plate = top => `<ellipse cx="200" cy="182" rx="132" ry="48" fill="#dfe5ec"/><ellipse cx="200" cy="174" rx="132" ry="48" fill="#fff"/><ellipse cx="200" cy="174" rx="102" ry="34" fill="#f3f6f9"/>${top}`;
  const dots = (c, r, pts) => pts.map(([x, y])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("");
  const waves = (c, w, y) => `<path d="M120 ${y}q20-12 40 0t40 0 40 0 40 0" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const fish = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-62 0q50-40 104 0-54 40-104 0z" fill="${c}"/><path d="M36 0l34-24v48z" fill="${c}"/><circle cx="-36" cy="-5" r="5" fill="#1e293b"/><path d="M-16-16q10 16 0 32" fill="none" stroke="#fff" stroke-width="4" opacity=".7"/></g>`;
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="50" width="12" height="24" fill="#8b5e3c"/><path d="M0-50l36 52h-18l24 50h-84l24-50h-18z" fill="${c}"/></g>`;
  const sun = (x, y, c = "#fbbf24") => `<circle cx="${x}" cy="${y}" r="28" fill="${c}"/>`;
  return {
    spicy: bg("#fde2d3") + table("#f3c4ab") + steam + bowl("#334155", "#e2452c", `<rect x="146" y="114" width="40" height="22" rx="7" fill="#fffaf0"/><rect x="196" y="122" width="42" height="22" rx="7" fill="#fff3dc"/><path d="M226 112q20-12 30 6" stroke="#fb923c" stroke-width="10" fill="none" stroke-linecap="round"/>${dots("#4ade80", 5, [[188,112],[250,138],[134,134]])}`),
    soup: bg("#fdeecb") + table("#efd49a") + steam + bowl("#475569", "#f4dfb4", `<rect x="150" y="118" width="36" height="18" rx="6" fill="#b98a5e"/><rect x="204" y="124" width="38" height="18" rx="6" fill="#a97a50"/>${dots("#65a30d", 5, [[194,114],[232,114],[176,144],[138,130]])}`),
    noodle: bg("#e6f0d8") + table("#c9dcae") + bowl("#b45309", "#e9c9a0", `${waves("#8a6a4f", 7, 120)}${waves("#a07e60", 7, 131)}${waves("#8a6a4f", 7, 142)}<ellipse cx="200" cy="116" rx="22" ry="13" fill="#fff"/><circle cx="200" cy="116" r="8" fill="#fbbf24"/><path d="M152 124l26-8M226 136l26-6" stroke="#4ade80" stroke-width="7" stroke-linecap="round"/>`) + `<path d="M246 108L330 34M262 112L346 46" stroke="#7c4a24" stroke-width="7" stroke-linecap="round"/>`,
    sashimi: bg("#d8effa") + table("#b4dcef") + plate(`${[132,168,204,240].map((x, i)=>`<path d="M${x} 180q4-34 34-36 10 16-4 38z" fill="${i % 2 ? "#fda4a0" : "#fff1ee"}" stroke="#f58b86" stroke-width="3"/>`).join("")}<path d="M120 188q80 22 160 0" stroke="#4ade80" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="286" cy="168" r="12" fill="#84cc16"/>`),
    fish: bg("#dbe9f7") + table("#bcd3ea") + plate(fish(196, 170, "#c98a4b", 1.2) + `<path d="M160 158l12 22M184 154l14 30M208 156l12 26" stroke="#7c4a24" stroke-width="5" stroke-linecap="round"/><path d="M262 194a22 22 0 0 0 34-18z" fill="#fde047"/>`),
    seafood: bg("#d3f0ee") + table("#a9dcd8") + plate(`<path d="M150 170c0-34 100-34 100 0 0 26-100 26-100 0z" fill="#ef5b3c"/><path d="M152 158q-34-8-30-38 20 2 22 22M248 158q34-8 30-38-20 2-22 22" fill="none" stroke="#ef5b3c" stroke-width="13" stroke-linecap="round"/><path d="M158 182l-26 14M172 188l-16 16M242 182l26 14M228 188l16 16" stroke="#d9482b" stroke-width="8" stroke-linecap="round"/>${dots("#1e293b", 5, [[184,156],[216,156]])}`),
    bbq: bg("#f7ddd6") + table("#e6b8ac") + `<ellipse cx="200" cy="184" rx="130" ry="44" fill="#334155"/><ellipse cx="200" cy="174" rx="130" ry="44" fill="#475569"/><path d="M96 162h208M84 176h232M98 190h204" stroke="#64748b" stroke-width="5"/>${[[140,166],[200,156],[252,172],[180,188]].map(([x, y])=>`<g transform="translate(${x} ${y})"><rect x="-30" y="-13" width="60" height="24" rx="9" fill="#b4442f"/><path d="M-24-3h48" stroke="#f9c6b5" stroke-width="6" stroke-linecap="round"/></g>`).join("")}` + steam,
    chicken: bg("#fdebc3") + table("#f0d08a") + plate([[154,164,-24],[212,154,12],[248,176,34]].map(([x, y, r])=>`<g transform="translate(${x} ${y}) rotate(${r})"><rect x="20" y="-6" width="46" height="12" rx="6" fill="#fff7e6"/><ellipse rx="36" ry="25" fill="#d9822b"/><path d="M-20-6q14-12 30-6" stroke="#f3b562" stroke-width="5" fill="none" stroke-linecap="round"/></g>`).join("")),
    bunsik: bg("#ffe0de") + table("#f5bab6") + plate(`<ellipse cx="200" cy="172" rx="92" ry="28" fill="#dc3a26"/>${[[148,164,20],[184,176,-14],[222,162,10],[252,174,-24],[198,158,40]].map(([x, y, r])=>`<rect x="${x - 24}" y="${y - 8}" width="48" height="16" rx="8" fill="#ff8a66" transform="rotate(${r} ${x} ${y})"/>`).join("")}<ellipse cx="168" cy="186" rx="14" ry="10" fill="#fff"/><circle cx="168" cy="186" r="5" fill="#fbbf24"/>`),
    rice: bg("#f0ead9") + table("#dccfae") + `<g><path d="M140 136h120c0 44-24 70-46 70h-28c-22 0-46-26-46-70z" fill="#57534e"/><ellipse cx="200" cy="136" rx="60" ry="17" fill="#fff"/><path d="M148 134q52-46 104 0z" fill="#fffdf6"/></g>${[[96,186,"#65a30d"],[304,186,"#dc2626"],[124,222,"#f59e0b"],[276,222,"#a16207"]].map(([x, y, c])=>`<ellipse cx="${x}" cy="${y}" rx="36" ry="15" fill="#fff"/><ellipse cx="${x}" cy="${y - 3}" rx="23" ry="9" fill="${c}"/>`).join("")}`,
    jeon: bg("#f8ecc6") + table("#e6d193") + plate(`<ellipse cx="200" cy="170" rx="88" ry="28" fill="#e0a63c"/><ellipse cx="200" cy="166" rx="84" ry="25" fill="#f3c766"/><path d="M144 162l34 10M194 152l18 22M226 164l30-6M170 180l24-6" stroke="#65a30d" stroke-width="7" stroke-linecap="round"/>${dots("#ef4444", 5, [[184,160],[238,174],[158,174]])}`),
    dumpling: bg("#ece6f5") + table("#d2c7e5") + `<rect x="92" y="150" width="216" height="62" rx="16" fill="#c08a4e"/><path d="M92 172h216M92 192h216" stroke="#a06f38" stroke-width="4"/><ellipse cx="200" cy="150" rx="108" ry="28" fill="#e2b97c"/>${[[148,142],[200,134],[252,142],[174,156],[226,156]].map(([x, y])=>`<path d="M${x - 24} ${y + 8}q24-38 48 0q-24 12-48 0z" fill="#fffaf0" stroke="#e7d9c0" stroke-width="3"/>`).join("")}` + steam,
    western: bg("#fbe3cf") + table("#eec19d") + `<path d="M200 226L96 106q104-54 208 0z" fill="#f7c34f"/><path d="M96 106q104-54 208 0l-12 16q-92-46-184 0z" fill="#c9803a"/>${dots("#d9412b", 15, [[164,130],[224,126],[200,172]])}${dots("#4d7c0f", 6, [[194,142],[238,150],[180,158],[208,200]])}`,
    beer: bg("#fdf0c4") + table("#ecd68e") + `<path d="M252 124h30q22 0 22 24v18q0 24-22 24h-30" fill="none" stroke="#e7ecf2" stroke-width="13"/><rect x="146" y="92" width="110" height="130" rx="14" fill="#f8fafc"/><rect x="156" y="112" width="90" height="100" rx="8" fill="#f5a524"/><path d="M178 130v62M201 130v62M224 130v62" stroke="#fbc768" stroke-width="7" stroke-linecap="round"/>${dots("#fff", 21, [[160,94],[190,84],[220,86],[246,96]])}`,
    coffee: bg("#efe3d6") + table("#d9c3ab") + steam + `<path d="M268 138h20q26 0 26 24t-26 24h-26" fill="none" stroke="#fff" stroke-width="13"/><path d="M122 122h156v34c0 40-30 62-58 62h-40c-28 0-58-22-58-62z" fill="#fff"/><ellipse cx="200" cy="122" rx="78" ry="21" fill="#f5efe8"/><ellipse cx="200" cy="123" rx="67" ry="16" fill="#7b4b2a"/><path d="M200 133c-22-10-20-20-9-20q7 0 9 5 2-5 9-5c11 0 13 10-9 20z" fill="#f3dcc0"/>`,
    bread: bg("#fbe8cc") + table("#eccb98") + `<path d="M90 196c-10-46 34-92 110-92s120 46 110 92c-4 20-34 22-46 6-18 14-40 16-64 16s-46-2-64-16c-12 16-42 14-46-6z" fill="#d98a35"/><path d="M152 114q-20 38-10 84M200 106v108M248 114q20 38 10 84" stroke="#f3b867" stroke-width="11" fill="none" stroke-linecap="round"/>`,
    dessert: bg("#fbdfe9") + table("#f2bcd0") + `<path d="M130 150h140l-22 62q-48 18-96 0z" fill="#e0f2fe"/><path d="M122 150q78-112 156 0z" fill="#fff"/><path d="M152 112q48-48 96 0-14 22-28 6-12 20-24 0-16 18-44-6z" fill="#f472a6"/><circle cx="200" cy="78" r="14" fill="#e11d48"/>${dots("#7c2d12", 7, [[152,138],[180,142],[222,142],[250,138]])}`,
    food: bg("#e4eef5") + table("#c5d8e6") + plate("") + `<g stroke="#64748b" stroke-width="9" stroke-linecap="round" fill="none"><path d="M46 110v36M60 110v36M53 146v78"/><path d="M346 224v-114q-20 20-16 60h16"/></g><path d="M200 190c-40-20-38-44-16-44q12 0 16 10 4-10 16-10c22 0 24 24-16 44z" fill="#fb923c"/>`,
    sea: bg("#bfe6fa") + sun(304, 70) + `<rect y="140" width="400" height="160" fill="#38a3d8"/><path d="M0 176q50-18 100 0t100 0 100 0 100 0v40H0z" fill="#6cc4ea"/><path d="M0 212q50-18 100 0t100 0 100 0 100 0v88H0z" fill="#f6e0ad"/><path d="M0 212q50-18 100 0t100 0 100 0 100 0" fill="none" stroke="#fff" stroke-width="10"/><path d="M156 148h74l-12 20h-50z" fill="#fff"/><path d="M190 144V84l36 54z" fill="#f87171"/>`,
    mountain: bg("#d5ecf7") + sun(310, 70) + `<path d="M-10 250L120 84l70 90 60-70 170 146v60H-10z" fill="#6f9a80"/><path d="M120 84l34 44-18 10-16-12-18 14-14-10z" fill="#fff"/><path d="M-10 260q110-70 210-20t210-10v80H-10z" fill="#3f7d5b"/>${pine(84, 216, .6, "#2f6648")}${pine(300, 214, .7, "#2f6648")}`,
    lake: bg("#d9eef5") + `<path d="M-10 170L90 92l80 70 70-50 180 60v20H-10z" fill="#7fae95"/><rect y="170" width="400" height="130" fill="#5bb0cf"/><path d="M60 206h90M220 196h110M130 240h140M40 262h70" stroke="#a7dbeb" stroke-width="7" stroke-linecap="round"/><path d="M150 208h100q-10 26-30 26h-40q-20 0-30-26z" fill="#b45309"/>`,
    valley: bg("#dcefd9") + `<path d="M0 60l130 40-10 200H0zM400 60L270 100l10 200h120z" fill="#64906f"/><path d="M150 70h100l14 230H136z" fill="#7fcbe6"/><path d="M172 76v120M200 76v150M228 76v110" stroke="#d8f3fb" stroke-width="9" stroke-linecap="round"/><ellipse cx="200" cy="262" rx="130" ry="34" fill="#a5e0f0"/>${dots("#8a9aa5", 22, [[96,254],[306,258]])}`,
    forest: bg("#e2f3d5") + sun(316, 64) + `<path d="M0 240q200-50 400 0v60H0z" fill="#86b96b"/>${pine(90, 180, 1.1, "#3d7d4f")}${pine(200, 170, 1.35, "#2f6b43")}${pine(310, 184, 1.05, "#4a8d5b")}${dots("#f472b6", 7, [[60,268],[140,274],[256,270],[340,276]])}`,
    highland: bg("#cfe9fa") + `<g fill="#fff"><ellipse cx="90" cy="66" rx="46" ry="16"/><ellipse cx="310" cy="50" rx="38" ry="13"/></g><path d="M0 200q100-70 210-20t190-10v130H0z" fill="#8cc46c"/><path d="M0 250q140-50 400-10v60H0z" fill="#6fae55"/><path d="M236 190V90" stroke="#f8fafc" stroke-width="9"/><g stroke="#fff" stroke-width="10" stroke-linecap="round"><path d="M236 90l-6-54M236 90l50 22M236 90l-44 32"/></g><circle cx="236" cy="90" r="9" fill="#cbd5e1"/><g transform="translate(120 222)"><ellipse rx="30" ry="20" fill="#fff"/><circle cx="28" cy="-10" r="12" fill="#475569"/></g>`,
    history: bg("#f3e8d3") + `<rect x="96" y="214" width="208" height="18" fill="#a8a29e"/><rect x="118" y="148" width="14" height="66" fill="#b4432f"/><rect x="170" y="148" width="14" height="66" fill="#b4432f"/><rect x="216" y="148" width="14" height="66" fill="#b4432f"/><rect x="268" y="148" width="14" height="66" fill="#b4432f"/><rect x="132" y="158" width="136" height="56" fill="#f6ddb0"/><path d="M60 148q50-10 66-58h148q16 48 66 58z" fill="#475569"/><path d="M112 148h176" stroke="#2f8f6b" stroke-width="10"/>`,
    activity: bg("#dceafd") + `<path d="M0 226q200-40 400 0v74H0z" fill="#8cc46c"/><path d="M200 40c54 0 84 38 84 78 0 36-44 66-62 82h-44c-18-16-62-46-62-82 0-40 30-78 84-78z" fill="#f87171"/><path d="M200 40c24 0 38 38 38 78 0 36-18 66-24 82h-28c-6-16-24-46-24-82 0-40 14-78 38-78z" fill="#fde68a"/><path d="M182 200l4 22M218 200l-4 22" stroke="#7c4a24" stroke-width="4"/><rect x="180" y="220" width="40" height="28" rx="6" fill="#a16207"/>`,
    shop: bg("#f1e4f6") + `<rect x="92" y="122" width="216" height="110" rx="8" fill="#fffaf2"/><path d="M78 84h244l14 46H64z" fill="#a78bda"/><path d="M127 84h48l-3 46h-54zM225 84h48l9 46h-54z" fill="#fff"/><rect x="116" y="154" width="84" height="56" rx="6" fill="#cfe9f7"/><rect x="226" y="150" width="56" height="82" rx="6" fill="#b98a5e"/><circle cx="272" cy="192" r="4" fill="#fff"/>${dots("#f472a6", 10, [[138,192],[160,196],[182,190]])}`,
    sight: bg("#dbeef8") + sun(90, 72) + `<path d="M0 226q200-44 400 0v74H0z" fill="#93c47d"/><path d="M200 62c38 0 62 28 62 62 0 44-62 106-62 106s-62-62-62-106c0-34 24-62 62-62z" fill="#ef6351"/><circle cx="200" cy="124" r="24" fill="#fff"/>`
  };
})();
// 음식: 앞에 있는 규칙이 먼저. 대표 메뉴의 첫 낱말부터 맞춰 본다(예: "얼큰한 짬뽕순두부" → spicy)
const NU_ART_FOOD = [
  ["dessert", /빙수|젤라또|소르베|아이스크림|케이크|케잌|마카롱|디저트|와플|푸딩/],
  ["bread", /빵|베이글|크루아상|크로플|바게트|베이커리|도넛|꽈배기|호떡|쿠키|스콘|샌드위치|타르트/],
  ["coffee", /커피|라떼|라테|에스프레소|핸드드립|드립|아메리카노|원두|블렌드|로스터|홍차|말차|전통차/],
  ["bunsik", /떡볶이|김밥|분식|튀김|순대볶음|뽀글이|쫄면/],
  ["dumpling", /만두|딤섬/],
  ["sashimi", /물회|생선회|모둠회|모듬회|방어|사시미|초밥|스시|횟집|회덮밥|(^|[\s,·])(광어|오징어|가자미|도다리)?회($|[\s,·(])/],
  ["spicy", /짬뽕|순두부|김치찌개|매운탕|육개장|장칼국수|마라|부대찌개|닭볶음탕|두루치기|해물탕|어죽|아귀찜|아구찜/],
  ["chicken", /닭강정|치킨|닭갈비|통닭|찜닭/],
  ["bbq", /갈비|삼겹|한우|고기|화로|불고기|정육|곱창|막창|족발|보쌈|수육|스테이크|숯불|등심|목살/],
  ["seafood", /대게|홍게|새우|조개|꼬막|문어|전복|홍합|멍게|해산물|해물|게장|랍스터/],
  ["fish", /생선|황태|고등어|도루묵|장어|송어|가자미|오징어|조림|명태|코다리|임연수|양미리/],
  ["noodle", /국수|라면|라멘|우동|냉면|소바|짜장/],
  ["western", /피자|파스타|버거|브런치|리조또|돈까스|돈가스|스파게티|양식|타코/],
  ["beer", /맥주|막걸리|안주|칵테일|위스키|하이볼|와인|이자카야|포차|호프|양조/],
  ["jeon", /감자전|메밀전|부침|파전|녹두전|빈대떡|전병/],
  ["soup", /국밥|찌개|옹심이|해장|탕|전골|샤브|순댓국|순대|두부|수제비/],
  ["rice", /정식|백반|밥|한상|산채|곤드레|나물/]
];
const NU_ART_CAT = { "바다":"sea", "산":"mountain", "호수·강":"lake", "계곡":"valley", "숲·꽃":"forest", "고원":"highland", "역사":"history", "체험":"activity", "소품샵":"shop", "관광지":"sight" };
function nuArtKind(p){
  if (!p) return "sight";
  if (p.cat !== "맛집" && p.cat !== "카페") return NU_ART_CAT[p.cat] || "sight";
  const parts = [...String(p.sig || "").split(/[,，·/]/), String(p.name || "")];
  for (const t of parts){ const s = t.trim(); if (!s) continue; const hit = NU_ART_FOOD.find(([, re])=>re.test(s)); if (hit) return hit[0]; }
  return p.cat === "카페" ? "coffee" : "food";
}
function nuArtSvg(p){ return `<svg class="nu-art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${NU_ART[nuArtKind(p)] || NU_ART.sight}</svg>`; }
