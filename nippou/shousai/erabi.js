"use strict";
/* 現場を選ぶ窓（2027-01-02 利用者の指示：作業日報で作った現場の選び方を、常用日報にも）。作業日報の genba.js と同じ決まり。
   ・担当者・期・地域・元請で絞る（数字は件数）。名前・コード・元請・担当・場所で探す（ひらがなでもカタカナでも、間を空ければ全部に当たるもの）。
   ・終わった現場は「終わった現場も出す」で出る。終わった＝「現場の設定」か工程表で完了、工期の終わりが開いている日より前、一覧にも工程表にも無い現場。ただし、その日の前30日〜後60日に日報があれば、終わったとみない。
   ・自分が最近行った現場を上に出す。その上に、常用の日報がある現場。常用と決まっていない現場も全部出す（書いた日だけ常用になる。iriguchi.js）。地域・元請のボタンの右クリック（消す・足す・名前を直す）は navigation.js のまま。 */
const ERABI = (() => {
  const 未 = "未設定", KEY = { tan: "担当者", period: "期", area: "地域", gen: "元請" }, 仮 = s => nk(s).replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96));
  let 終も = false, 広 = localStorage.getItem("jouyou_gbhiro") === "1", 工 = [], 工読 = false, at = -1, 開時 = 0;
  const 合 = (M, s) => (s.コード && M.find(x => x.コード && String(x.コード) === String(s.コード))) || M.find(x => (!s.コード || !x.コード) && [x.名前, x.略称, x.正式名].some(n => n && [s.名前, s.略称].some(q => q && nk(q) === nk(n)))) || null;
  const 名簿 = () => [...MS.社員, ...MS.従業員].map(x => String(typeof x === "string" ? x : x && (x.名前 || x.氏名) || "").trim()).filter(Boolean);
  function 人(t, N) { const q = nk(t); if (!q) return 未; const h = N.find(n => nk(n) === q); if (h) return h; const a = [...new Set(N.filter(n => nk(n).startsWith(q)))]; return a.length === 1 ? a[0] : String(t).trim(); }   // 担当は名字だけのことがある。名簿で1人に決まれば、その人の名前にそろえる
  function 集める() {
    const 私 = nk(myName()), a = addD(UI.day, -30), b = addD(UI.day, 60), N = 名簿();
    return jouSites0().filter(s => !isHonshaSite(s)).map(s => {
      const m = 合(MS.現場, s) || {}, k = 合(工, s) || {}, 本 = isHonshaSite(s), d = detailMeta(s); let 近 = false, 後 = "", 行 = "";
      (本 ? DB.現場.filter(isHonshaSite) : [s]).forEach(x => Object.entries(x.日 || {}).forEach(([day, r]) => { if (day < a && day <= 後 || !hasData(r)) return; if (day >= a && day <= b) 近 = true; if (day <= UI.day && day > 後) 後 = day; if (私 && day >= a && day <= UI.day && day > 行 && (nk(r.担当者) === 私 || rowsOf(r).some(y => y && y[0] && nk(y[0]) === 私))) 行 = day; }));
      const 至 = k.工期至 || m.工期至 || s.工期終了 || "", 元 = genLabelOf(s);
      return { s, 本, 常: 常(s), 後, 行, tan: 人(k.担当 || m.担当 || s.現場担当者, N), period: d.period || 未, area: areaLabel(d.area || 未), gen: 元 || 未,
        終: genbaMarkOf(s) === "完了" || !本 && !近 && !!(s.完了 || k.完了 || (至 ? 至 < UI.day : MS.現場.length && !m.名前 && !k.名前)), 字: 仮([s.名前, s.略称, s.コード, m.正式名, m.元請, 元, m.地域, m.場所, k.工事名, k.住所, k.担当, m.担当, s.現場担当者].filter(Boolean).join("|")) };
    }).sort((x, y) => y.本 - x.本 || x.終 - y.終 || y.後.localeCompare(x.後) || siteLabel(x.s).localeCompare(siteLabel(y.s), "ja", { numeric: true }));
  }
  const 常 = s => isJouSite(s) || (s.完了 && (s.形態 === "常用" || Object.values(s.日 || {}).some(d => d && d.形態手 && d.形態 === "常用")));
  /* 絞り込みの言葉は、探す字を除いて navigation.js と同じ入れ物（UI.siteFilters）。jouSites0 は全部の現場を返させて、ここで絞る */
  function 全部() { const f = UI.siteFilters; UI.siteFilters = {}; try { return 集める(); } finally { UI.siteFilters = f; } }
  const 語 = () => String((UI.siteFilters || {}).query || "").split(/\s+/).filter(Boolean).map(仮);
  const 通 = (x, 除) => { const f = UI.siteFilters || {}; return (終も || !x.終) && Object.keys(KEY).every(k => k === 除 || !f[k] || x[k] === f[k]) && 語().every(w => x.字.includes(w)); };
  function 札(x) {
    const s = x.s, 今 = site(), 同 = 今 && (s.id === 今.id || (x.本 && isHonshaSite(今))), 日 = k => (k.slice(0, 4) === UI.day.slice(0, 4) ? "" : k.slice(0, 4) + "/") + +k.slice(5, 7) + "/" + +k.slice(8);
    const 副 = [s.コード, x.tan !== 未 && "担当 " + x.tan, x.gen !== 未 && x.gen, x.area !== 未 && x.area, x.後 && "最近 " + 日(x.後)].filter(Boolean).join("・");
    return `<button type="button" class="site-choice${同 ? " selected" : ""}${x.終 ? " owa" : ""}" data-select-site="${esc(s.id)}"><b>${esc(s.略称 || s.名前)}${x.終 ? "<i>終わった現場</i>" : ""}</b><small>${esc(副)}</small></button>`;
  }
  function 描() {
    const f = UI.siteFilters || {}, L = 全部(), 私 = myName();
    for (const [k, id] of [["tan", "tanChoices"], ["period", "periodChoices"], ["area", "areaChoices"], ["gen", "genChoices"]]) {
      const n = new Map(); L.filter(x => !x.本 && 通(x, k)).forEach(x => n.set(x[k], (n.get(x[k]) || 0) + 1)); if (f[k] && !n.has(f[k])) n.set(f[k], 0);
      let V = [...n.keys()]; if (k === "tan") V = V.filter(v => !detailGone(v)); if (k === "area" || k === "gen") V = chipList(k === "area" ? "地域" : "元請", V);
      V.sort((a, b) => (a === 未) - (b === 未) || (k === "tan" && (nk(b) === nk(私)) - (nk(a) === nk(私))) || a.localeCompare(b, "ja", { numeric: true }));
      const 押 = document.activeElement, 焦 = 押 && $(id).contains(押) ? 押.dataset.filterValue : null;
      $(id).innerHTML = [["", "すべて"], ...V.map(v => [v, k === "tan" && nk(v) === nk(私) ? v + "（自分）" : v])].map(([v, t]) => `<button type="button" class="sub" data-filter-key="${k}" data-filter-value="${esc(v)}" aria-pressed="${String((f[k] || "") === v)}">${esc(t)}${v ? `<small>${n.get(v) || 0}</small>` : ""}</button>`).join("");
      if (焦 !== null) [...$(id).children].find(b => b.dataset.filterValue === 焦)?.focus({ preventScroll: true });
    }
    const 中 = ["period", "area", "gen"].map(k => f[k]).filter(Boolean); $("siteMore").hidden = !広; $("siteHiro").setAttribute("aria-expanded", String(広)); $("siteHiro").textContent = `${広 ? "▼" : "▶"} 期・地域・元請で絞る${中.length ? "：" + 中.join("・") : ""}`;
    const X = L.filter(x => 通(x)), 絞 = Object.keys(KEY).some(k => f[k]) || 語().length > 0, 常用 = X.filter(x => x.常), 最 = 絞 ? [] : X.filter(x => x.行 && !x.常).sort((a, b) => b.行.localeCompare(a.行)).slice(0, 6), 残 = X.filter(x => !x.常 && !最.includes(x)), 束 = (t, A) => A.length ? `<h4>${t}</h4>${A.map(札).join("")}` : "";
    $("sitePinned").innerHTML = ""; $("siteResults").innerHTML = 束("常用の現場", 常用) + 束(`${esc(私)} さんが最近行った現場`, 最) + 束("ほかの現場（選んで書くと、その日が常用日報になります）", 残) || '<p class="note">合う現場がありません。絞り込みを変えるか、「終わった現場も出す」に印を付けてください。</p>';
    $("siteCount").textContent = X.length + "件"; $("siteOwa").checked = 終も; $("siteOwaT").textContent = `終わった現場も出す（${L.filter(x => x.終).length}件）`; $("clearSiteFilters").disabled = !絞; at = -1; if (語().length) 当てる(0);
  }
  function 当てる(i) { const B = [...$("siteResults").querySelectorAll("[data-select-site]")]; B.forEach(b => b.classList.remove("on")); at = Math.max(-1, Math.min(i, B.length - 1)); if (B[at]) { B[at].classList.add("on"); B[at].scrollIntoView({ block: "nearest" }); } }
  async function 工程() {   // 全体工程表（読むだけ）。担当者と、完了・工期に使う。読めなくても現場一覧だけで選べる
    if (工読 || DEMO || !signedIn()) return; 工読 = true;
    try { const st = HX.store(msalApp, "kotei"), L = (await st.list()).filter(x => /^現場_[^-]+\.json$/.test(x.name.normalize("NFC"))); 工 = (await Promise.all(L.map(x => st.get(x.name).catch(() => null)))).map(r => r && r.data).filter(x => x && !x.消した); if ($("dSite").open) 描(); } catch (e) { 工読 = false; console.warn("工程表", e); }
  }
  const 描0 = detailRenderPickers; detailRenderPickers = function () { const r = 描0.apply(this, arguments); if ($("dSite").open) 描(); return r; };
  const 開0 = detailOpenSites; detailOpenSites = function () { UI.siteFilters = {}; 終も = false; $("siteQuery").value = ""; const r = 開0.apply(this, arguments); 描(); $("siteResults").scrollTop = 0; 開時 = performance.now(); 工程(); return r; };
  $("dSite").addEventListener("click", e => { if (performance.now() - 開時 < 450 && e.target.closest("[data-select-site]")) { e.stopPropagation(); e.preventDefault(); } }, true);   // 欄を続けて2回押したとき、2回目で窓の中の現場を選ばない
  $("siteHiro").onclick = () => { 広 = !広; localStorage.setItem("jouyou_gbhiro", 広 ? "1" : ""); 描(); };
  $("siteOwa").onchange = e => { 終も = e.target.checked; 描(); };
  $("siteQuery").addEventListener("keydown", e => { if (e.isComposing || e.keyCode === 229) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); 当てる(at + (e.key === "ArrowDown" ? 1 : -1)); } else if (e.key === "Enter") { e.preventDefault(); $("siteResults").querySelector(".on")?.click(); } });
  /* 上の帯の「現場」も、押すと同じ窓（元の一覧は出さない。上に重ねた .erO が受けるので iPad でも同じ） */
  const 帯0 = jouPaintSel; jouPaintSel = function () { const r = 帯0.apply(this, arguments), s = $("jouSel"); if (!s.parentElement.classList.contains("erS")) { const w = document.createElement("span"); w.className = "erS"; s.before(w); w.append(s); w.insertAdjacentHTML("beforeend", '<span class="erO"></span>'); s.title = "押すと現場を選ぶ窓が出ます"; w.lastChild.onclick = e => { e.preventDefault(); detailOpenSites(); }; s.onkeydown = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift" || e.key === "Escape") return; e.preventDefault(); detailOpenSites(); }; } return r; };
  jouPaintSel(); return { 集める };
})();
