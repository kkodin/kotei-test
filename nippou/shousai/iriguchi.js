"use strict";
/* 常用日報の入り口（2027-01-01 利用者：常用日報と作業日報の入り口を分ける。常用日報を作る人が混乱しないように）
   ・どの現場でも常用日報を作れる（2027-01-02 利用者：1つの現場しか作れない仕組みになってしまった。前は 現場設定.json の 形態＝常用 の現場だけを出していた）。
     常用と決まっていない現場は、ここで新しく書いた日だけを常用にする（日.形態手。用紙の「常用」✓ と同じ）。現場の設定（請負）は変えない。
   ・いつも「現場で見る」。日付を押しても、集計を開いても、現場は変わらない（前は書いた人の日報の現場へ移り、単価の無い現場の集計になって金額が消えた）。
   ・現場を選んだだけでは日報を作らない（前は、日報の無い日に自分が記入者の日報を作っていた）。書き始めたときに作る。
     そのときの記入者は、その日その現場を自分で書いた人 → 配置表の担当（黄色＝行った人） → 自分 の順。 */
const isJouSite = s => !!s && !isHonPart(s) && !s.完了 && (s.形態 === "常用" || Object.keys(s.日 || {}).some(k => s.日[k].形態手 && s.日[k].形態 === "常用"));   // 請負の現場でも、その日だけ常用にした日があれば出す
const jouSites = () => realSites().filter(isJouSite).sort((a, b) => lastDay(b).localeCompare(lastDay(a)) || siteLabel(a).localeCompare(siteLabel(b), "ja"));
const lastDay = s => Object.keys(s.日 || {}).filter(k => hasData(s.日[k])).sort().pop() || "";
const jouFuyasu = s => !!s && !isHonshaSite(s) && nextForm(s) !== "常用";   // 常用と決まっていない現場＝書いた日だけ常用にする
let JOU_PICK = false;   // 自分で現場を選んだあとは、読み込みが終わっても別の現場へ移さない
VB = "site"; MINE.on = false;

/* 現場を選ぶ窓：本社のほかは全部（並べ方は erabi.js） */
const jouSites0 = detailSites;
detailSites = function () { return jouSites0.apply(this, arguments).filter(s => !isHonshaSite(s)); };
paintSiteLook = function () { };   // 「開く・書く／だけを見る」の選び分けは、いつも現場で見るので要らない
const jouPickSite = e => {
  const b = e.target.closest("[data-select-site]"); if (!b) return;
  closeDlg($("dSite")); jouOpen(b.dataset.selectSite, UI.day);
};
$("siteResults").onclick = jouPickSite; if ($("sitePinned")) $("sitePinned").onclick = jouPickSite;
function jouOpen(id, k) {
  VB = "site"; VIEW_PERSON = ""; TAB_WHO = ""; TAB_EMPTY = null; UI.detailView = "site"; const t = UI.tab; JOU_PICK = true; UI.jouSite = id; detailSelectSite(id, k);
  if (t === "sum") showTab("sum"); else if (t === "master") showTab("master");
}

/* 上の帯：いまの現場と、常用の現場の切り替え */
const jouBar0 = paintViewBar;
paintViewBar = function () {
  jouBar0.apply(this, arguments); const bar = $("vwBar"), s = site(); if (!bar) return;
  if (VB === "site" && s) bar.querySelector('[data-vw="who"]')?.remove();
  const back = VB === "who" ? `<button type="button" class="small" data-vw="site">現場で見るに戻る</button>` : "";
  if (back) { bar.querySelector('[data-vw="site"]')?.remove(); bar.insertAdjacentHTML("afterbegin", back); }
  let el = $("jouNote"); if (!el) { el = document.createElement("div"); el.id = "jouNote"; el.className = "wrbar"; bar.after(el); el.onclick = e => { if (e.target.closest("[data-sagyou]")) jouToSagyou(); else if (e.target.closest("[data-jouhi]") && !$("hForm").checked) $("hForm").click(); }; }
  const d = day(), 有 = hasData(d), 常 = 有 && formOf(s, UI.day) === "常用", 行 = `　<button type="button" class="small" data-sagyou>作業日報で開く</button>`;
  el.hidden = !(s && FORM_READY && jouFuyasu(s) && !常 && !(typeof dayLoading === "function" && dayLoading()));
  if (!el.hidden) el.innerHTML = 有 ? `この日は<b>請負</b>の日報です。${canEdit() ? `<button type="button" class="small" data-jouhi>この日を常用にする</button>` : ""}${行}` : `<b>${esc(s.略称 || s.名前)}</b> の常用日報を新しく書けます。書いた日だけが常用になります（現場の設定は変わりません）${行}`;
  jouPaintSel(); jouWho(s, UI.day);
};
function jouPaintSel() {
  let el = $("jouSel"); if (!el) { const w = document.createElement("label"); w.className = "jousel"; w.innerHTML = `現場 <select id="jouSel" title="常用の現場を切り替える"></select>`; $("views").before(w); el = $("jouSel"); el.onchange = () => { if (el.value) { detailCommit(); jouOpen(el.value, UI.day); } }; }
  const s = site(), L = jouSites(), h = (s && !L.includes(s) ? `<option value="${esc(s.id)}">${esc(s.略称 || s.名前)}</option>` : "") + (!s ? `<option value="">選んでください</option>` : "") + L.map(x => `<option value="${esc(x.id)}">${esc(x.略称 || x.名前)}</option>`).join("");
  if (el._h !== h) { el.innerHTML = h; el._h = h; } el.value = s ? s.id : "";
}
async function jouToSagyou() { const k = UI.day, s = site(); if (typeof appMenuBefore === "function") await window.appMenuBefore().catch(() => { }); HX.go("sagyou", `?d=${k}&name=${encodeURIComponent(s ? s.略称 || s.名前 : "")}&code=${encodeURIComponent(s && s.コード || "")}`); }

/* 記入者：書き始める前に、だれの日報になるかを調べておく */
const JW = {};
async function jouWho(s, k) {
  if (!s || isHonPart(s) || day()) return; const key = s.id + "|" + k; if (key in JW) return; JW[key] = "";
  try {
    const docs = await nippouDocs(k.slice(0, 7)), me = nk(myName());
    const own = docs.filter(o => (((o.日 || {})[k] || {}).行 || []).some(r => r && !r.書式 && !r.詳細 && r.本人 !== false && r.行先 && sameSite(s, r) && !/^(jouyou|haichi):/.test(String(r.取込 || "")))).map(o => o.名前);
    JW[key] = own.find(n => nk(n) === me) || own[0] || ((await haichiTanto(s, k)) || {}).name || "";
  } catch (e) { delete JW[key]; console.warn(e); }
}
const jouEnsure0 = ensureDay;
ensureDay = function () {
  const had = day(), d = jouEnsure0.apply(this, arguments), s = site();
  if (d && !had && !entryNow() && jouFuyasu(s)) { d.形態 = "常用"; d.形態手 = true; }
  if (d && !had && !entryNow() && !isHonPart(s)) { const w = JW[s.id + "|" + UI.day]; if (w && nk(w) !== nk(d.担当者)) d.担当者 = masterName(w); }
  return d;
};
const jouPull0 = linkPull;
linkPull = async function (s, k) { if (!day()) { delete JW[s.id + "|" + k]; await jouWho(s, k); } return jouPull0.apply(this, arguments); };

/* 集計：常用の現場でないときは、金額が出ない理由と行き先を出す */
const jouSum0 = renderSum;
renderSum = function () {
  const r = jouSum0.apply(this, arguments), s = site(), L = jouSites(); let m = "";
  if (!s || !isJouSite(s)) m = `${s ? `<b>${esc(siteLabel(s))}</b> には常用の日報がまだ無いので、金額は出ません。` : ""}常用の日報がある現場：${L.map(x => `<button type="button" class="sub small" data-jou="${esc(x.id)}">${esc(x.略称 || x.名前)}</button>`).join(" ")}`;
  else if (UI.hideMoney) m = `金額を隠しています　<button type="button" class="small" data-jmon>金額を表示</button>`;
  else if (UI.sumForm === "請負") m = `「請負」だけを出しているので、金額は出ません　<button type="button" class="small" data-jmon>常用に戻す</button>`;
  else if (!(s.単価 || []).length) m = `この現場には単価がまだ入っていません。「現場の設定」の単価に入れると金額が出ます`;
  if (m) $("sumBody").insertAdjacentHTML("afterbegin", `<div class="wrbar" id="jouSum">${m}</div>`);
  return r;
};
$("sumBody").addEventListener("click", e => { const b = e.target.closest("[data-jou]"); if (b) return jouOpen(b.dataset.jou, UI.day); if (e.target.closest("[data-jmon]")) { UI.hideMoney = false; if (UI.sumForm === "請負") UI.sumForm = "常用"; saveUI(); renderSumShow(); renderSum(); } });

/* 開いたとき：前に見ていた常用の現場の今日。無ければ、いちばん新しい日報のある常用の現場 */
let JOU_T = 0;
function jouStart() {
  if (OPEN_Q.get("open") === "entry" || (LK.entry && LK.entry.site)) return;
  const L = jouSites(); if (JOU_PICK || isJouSite(site()) || (site() && UI.site === UI.jouSite)) return; const x = realSites().find(s => s.id === UI.jouSite) || L[0]; if (x) jouOpen(x.id, UI.day); else if (JOU_T++ < 30) setTimeout(jouStart, 1000);
}
const jouSave0 = saveUI; saveUI = function () { if (isJouSite(site())) UI.jouSite = UI.site; return jouSave0.apply(this, arguments); };
if (OPEN_Q.get("open") !== "entry") UI.day = ymd(new Date());
setTimeout(jouStart, 0); const jouForm0 = formLoad; formLoad = async function () { const r = await jouForm0.apply(this, arguments); jouStart(); refreshSheet(); return r; };
renderAll();
