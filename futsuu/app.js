"use strict";
/* 普通の日報（班ごとに書く）の試し。作りもののデータだけ・この端末の localStorage だけ。本物の日報は読み書きしない。
   保存の形は詳細日報（常用日報Vr000）と同じ：日.下 の行（0名前 1始業 2終業 3工種 4残 5使用機材 6規格 7数量 12会社 13所有者 14昼夜）に、
   16＝班の番号 を足す。班は 日.班 = [{id,場所,昼夜,始,終,予定,報告,手}]。
   手＝常用の印を手で決めたとき true／false、null＝現場の「常用の期間」に従う。 */
const KEY = "futsuu_shisaku_v1", $ = id => document.getElementById(id);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n).padStart(2, "0"), SELF = "自社";
const han = v => String(v ?? "").replace(/[０-９：．－]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).trim();
function normTime(v) {   // 詳細日報と同じ：8→8:00、1730→17:30、17.5→17:30
  v = han(v).replace(/[^\d:.]/g, ""); if (!v) return "";
  let m = v.match(/^(\d{1,2}):(\d{1,2})$/); if (m) return +m[1] + ":" + pad(+m[2]);
  m = v.match(/^(\d{1,2})\.(\d+)$/); if (m) return +m[1] + ":" + pad(Math.round(Number("0." + m[2]) * 60));
  if (/^\d{1,2}$/.test(v)) return +v + ":00";
  if (/^\d{3,4}$/.test(v)) return +v.slice(0, -2) + ":" + v.slice(-2);
  return v;
}
const toMin = t => { const m = String(t || "").match(/^(\d{1,2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
const r2 = x => String(Math.round(x * 100) / 100);
const ninOf = n => { const m = String(n || "").normalize("NFKC").replace(/\s/g, "").match(/^(\d+)[名人]$/); return m ? +m[1] : n ? 1 : 0; };
const isNin = n => /^\d+[名人]$/.test(String(n || "").normalize("NFKC").replace(/\s/g, ""));

/* 作りもののデータ */
const MASTER = { [SELF]: [["見本 一郎", "世話役"], ["見本 二郎", "作業員"], ["見本 三郎", "作業員"], ["見本 四郎", "運転手"], ["見本 五郎", "作業員"]], "甲野興業": [["甲野 一", "作業員"], ["甲野 二", "作業員"], ["甲野 三", "作業員"]], "乙川警備": [["乙川 一", "誘導員"], ["乙川 二", "誘導員"]] };
const P = (会社, 名前, 工種, 始 = "8:00", 終 = "17:00", 残 = "") => ({ 会社, 名前, 工種, 始, 終, 残 });
const K = (名, 規格 = "", 所有 = "", 数 = "1") => ({ 名, 規格, 所有, 数 });
const G = (場所, 昼夜, 予定, 報告, 人, 機, 手 = null) => ({ 場所, 昼夜, 始: 昼夜 === "夜" ? "21:00" : "8:00", 終: 昼夜 === "夜" ? "5:00" : "17:00", 予定, 報告, 手, 人, 機 });
function sample() {
  const N = ["21:00", "5:00"], db = { site: "a", day: "2026-12-21", view: "f", 現場: [
    { id: "a", 名前: "試し推進工事", 期間: [{ から: "2026-12-14", まで: "2026-12-18" }], 日: {} },
    { id: "b", 名前: "試し造成（ずっと常用）", 期間: [{ から: "2026-12-01", まで: "" }], 日: {} }, { id: "c", 名前: "試し請負（常用なし）", 期間: [], 日: {} }] };
  const put = (s, k, 天気, gs) => db.現場[s].日[k] = pack({ 天気, 気温: "", 記入者: "見本 一郎", 手人工: {}, 班: gs.map((g, i) => ({ id: i + 1, ...g })) });
  put(0, "2026-12-16", "晴", [G("No.1 付近", "昼", "元請の指示で仮設道路の手直し", "完了", [P(SELF, "見本 一郎", "世話役"), P(SELF, "見本 二郎", "作業員"), P("甲野興業", "4名", "作業員")], [K("バックホウ", "0.15m3", "自社")])]);
  put(0, "2026-12-21", "晴", [
    G("発進立坑", "昼", "推進工", "21本目～22本目 据付まで", [P(SELF, "見本 一郎", "世話役"), P(SELF, "見本 二郎", "作業員", "8:00", "12:00"), P("甲野興業", "4名", "作業員")], [K("クレーン", "4.9t", "リース")]),
    G("資材置場", "昼", "積込み、段取り", "完了", [P(SELF, "見本 二郎", "作業員", "13:00", "17:00")], [K("ユニック車", "4t", "自社")]),
    G("到達立坑", "夜", "型枠脱型、砕石埋戻し", "管取付壁 据付", [P(SELF, "見本 三郎", "世話役", ...N), P(SELF, "見本 四郎", "運転手", N[0], "6:00", "1"), P("乙川警備", "乙川 一", "誘導員", ...N)], [K("大型ユニック", "", "自社"), K("送風機", "", "リース")])]);
  put(0, "2026-12-22", "曇", [
    G("発進立坑", "昼", "推進工", "23本目 据付", [P(SELF, "見本 一郎", "世話役"), P("甲野興業", "甲野 一", "作業員"), P(SELF, "見本 三郎", "作業員", "8:00", "12:00")], [K("クレーン", "4.9t", "リース")]),
    G("元請の資材置場", "昼", "元請に頼まれた片付け", "完了", [P(SELF, "見本 二郎", "作業員"), P(SELF, "見本 三郎", "作業員", "13:00", "17:00")], [K("4tダンプ", "4t", "自社")], true)]);
  put(1, "2026-12-21", "晴", [G("A工区", "昼", "床掘り", "50m 完了", [P(SELF, "見本 五郎", "作業員")], [K("バックホウ", "0.25m3", "自社")])]);
  return db;
}
/* 班ごとの形 ⇔ 保存の形（人と機材を同じ行に詰める） */
function pack(v) {
  const 下 = [];
  v.班.forEach(g => { const h = g.人.filter(p => p.会社 || p.名前), m = g.機.filter(k => k.名);
    for (let i = 0; i < Math.max(h.length, m.length); i++) { const r = Array(17).fill(""), p = h[i], k = m[i];
      if (p) { r[0] = p.名前; r[1] = p.始; r[2] = p.終; r[3] = p.工種; r[4] = p.残; r[12] = p.会社; }
      if (k) { r[5] = k.名; r[6] = k.規格; r[7] = k.数; r[13] = k.所有; }
      r[14] = g.昼夜; r[16] = g.id; 下.push(r); } });
  return { ...v, 班: v.班.map(({ 人, 機, ...g }) => g), 下 };
}
function unpack(d) {
  const { 下, ...v } = JSON.parse(JSON.stringify(d));
  v.班.forEach(g => { const R = 下.filter(r => r[16] === g.id);
    g.人 = R.filter(r => r[0] || r[12]).map(r => ({ 会社: r[12], 名前: r[0], 工種: r[3], 始: r[1], 終: r[2], 残: r[4] }));
    g.機 = R.filter(r => r[5]).map(r => ({ 名: r[5], 規格: r[6], 数: r[7], 所有: r[13] })); });
  return v;
}
let DB; try { DB = JSON.parse(localStorage.getItem(KEY)); } catch { } if (!DB || !DB.現場) DB = sample();
let V = null, undo = [];
const site = () => DB.現場.find(s => s.id === DB.site);
const inKikan = (s, k) => s.期間.some(t => t.から && t.から <= k && (!t.まで || k <= t.まで));
const isJou = (g, s = site(), k = DB.day) => g.手 == null ? inKikan(s, k) : g.手;
const newG = (sh = "昼") => ({ id: Math.max(0, ...V.班.map(g => g.id)) + 1, ...G("", sh, "", "", [], []) });
function load() { const d = site().日[DB.day]; V = d ? unpack(d) : { 天気: "", 気温: "", 記入者: "", 手人工: {}, 班: [] }; if (!V.班.length) V.班.push(newG()); }
const gHas = g => !!(g.場所 || g.予定 || g.報告 || g.人.some(p => p.会社 || p.名前) || g.機.some(k => k.名));
const vHas = () => !!(V.天気 || V.気温 || V.記入者 || V.班.some(gHas));
function store() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch { toast("この端末に保存できませんでした"); } }
function save() { if (vHas()) site().日[DB.day] = pack(V); else delete site().日[DB.day]; store(); }
function mark() { undo.push(JSON.stringify(DB)); if (undo.length > 60) undo.shift(); }
let toastT; function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }

/* 人数と人工 */
const pkey = (p, sh) => [p.会社, p.名前, sh].join("|");
function heads(gs) {   // 同じ人は昼夜ごとに1人。人数だけの行は足す
  const seen = new Set(), n = { 昼: 0, 夜: 0 };
  gs.forEach(g => g.人.forEach(p => { if (!p.名前) return; if (!isNin(p.名前)) { const k = pkey(p, g.昼夜); if (seen.has(k)) return; seen.add(k); } n[g.昼夜] += ninOf(p.名前); }));
  return n;
}
const headTxt = n => `${n.昼 + n.夜}名（昼${n.昼}・夜${n.夜}）`;
const span = p => { const a = toMin(p.始), b = toMin(p.終); return a == null || b == null ? null : [a, b <= a ? b + 1440 : b]; };
function hours(p, sh) {   // 働いた時間。昼は 12〜13 時の休みを引く。夜は 21〜5 の8時間をそのまま
  const s = span(p); if (!s) return null;
  const rest = sh === "昼" ? Math.max(0, Math.min(s[1], 780) - Math.max(s[0], 720)) : 0;
  return (s[1] - s[0] - rest) / 60;
}
function jouRows() {   // 常用の班だけを、人ごとに1行へ
  const m = new Map();
  V.班.filter(g => isJou(g)).forEach((g, gi) => g.人.forEach((p, i) => { if (!p.名前) return;
    const k = isNin(p.名前) ? pkey(p, g.昼夜) + "|" + g.id + "|" + i : pkey(p, g.昼夜), o = m.get(k) || { k, ...p, 昼夜: g.昼夜, 時: 0, 時間: [], 残計: 0, 未: false };
    const h = hours(p, g.昼夜); if (h == null) o.未 = true; else o.時 += h;
    o.時間.push(`${p.始}〜${p.終}`); o.残計 += Number(han(p.残)) || 0; m.set(k, o); }));
  return [...m.values()].map(o => { const auto = o.未 ? 1 : Math.min(1, Math.max(0, o.時) / 8), n = ninOf(o.名前), 初 = auto * n, 手 = V.手人工[o.k]; return { ...o, 初, 人工: 手 ?? 初, 手: 手 != null }; });
}
function clashes() {   // 同じ人が同じ昼夜の2つの作業で時間が重なっている
  const seen = new Map(), out = [];
  V.班.forEach((g, gi) => g.人.forEach((p, pi) => { if (!p.名前 || isNin(p.名前)) return; const k = pkey(p, g.昼夜), L = seen.get(k) || [], b = span(p);
    L.forEach(q => { const a = span(q.p); if (!a || !b || (a[0] < b[1] && b[0] < a[1])) out.push({ 名: p.名前, 前: q.gi, 後: gi, pa: q.pi, pb: pi }); });
    L.push({ p, gi, pi }); seen.set(k, L); }));
  return out;
}

/* 画面 */
const WD = "日月火水木金土";
const jp = k => { const d = new Date(k + "T00:00"); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
const hitoRow = (p, i) => `<tr data-p="${i}">${[["会社", ""], ["名前", ""], ["工種", ""], ["始", "c"], ["終", "c"], ["残", "c"]].map(([f, c]) => `<td><input class="${c}" data-pf="${f}" value="${esc(p[f])}" autocomplete="off" ${c ? 'inputmode="decimal"' : 'lang="ja"'} aria-label="${i + 1}人目の${f}"></td>`).join("")}<td><button class="x" data-pdel title="この人を外す" aria-label="${i + 1}人目を外す">×</button></td></tr>`;
const kiRow = (k, i) => `<tr data-k="${i}">${[["名", ""], ["規格", ""], ["所有", ""], ["数", "c"]].map(([f, c]) => `<td><input class="${c}" data-kf="${f}" value="${esc(k[f])}" autocomplete="off" ${c ? 'inputmode="decimal"' : 'lang="ja"'} aria-label="${i + 1}つ目の機材の${f}"></td>`).join("")}<td><button class="x" data-kdel title="この機材を外す" aria-label="${i + 1}つ目の機材を外す">×</button></td></tr>`;
const blankP = g => P("", "", "", g.始, g.終), blankK = () => K("", "", "", "");
function render() {
  const s = site(), top = $("body").scrollTop;
  $("site").innerHTML = DB.現場.map(x => `<option value="${x.id}"${x.id === s.id ? " selected" : ""}>${esc(x.名前)}</option>`).join("");
  document.querySelectorAll("[data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === DB.view));
  renderDays();
  if (DB.view === "j") renderJ(); else renderF();
  $("body").scrollTop = top;
}
function renderDays() {
  const s = site(), ym = DB.day.slice(0, 7), last = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate();
  $("days").innerHTML = `<b>${+ym.slice(5)}月</b>` + Array.from({ length: last }, (_, i) => { const k = ym + "-" + pad(i + 1), d = s.日[k], v = d && unpack(d), j = v ? v.班.some(g => isJou(g, s, k)) : inKikan(s, k);
    return `<button data-day="${k}" class="${d ? "w" : ""}${j ? " j" : ""}" aria-pressed="${k === DB.day}" title="${jp(k)}${d ? "　日報あり" : ""}${j ? "　常用" : ""}">${i + 1}</button>`; }).join("") + `<span class="note">太字＝書いた日　下線（橙）＝常用</span>`;
}
function renderF() {
  $("info").innerHTML = `<span class="big">${jp(DB.day)}</span><label>天気 <input data-v="天気" value="${esc(V.天気)}" lang="ja" autocomplete="off"></label><label>記入者 <input data-v="記入者" value="${esc(V.記入者)}" lang="ja" autocomplete="off" style="width:110px"></label><b id="nin"></b><span class="note" id="kikanN"></span>`;
  $("body").innerHTML = V.班.map((g, i) => `<section class="han${g.昼夜 === "夜" ? " yoru" : ""}" data-g="${i}" aria-label="作業${i + 1}">
    <div class="hh"><span class="no">作業${i + 1}</span>
      <span class="sw" role="group" aria-label="昼夜">${["昼", "夜"].map(v => `<button data-sh data-v="${v}" aria-pressed="${g.昼夜 === v}">${v}</button>`).join("")}</span>
      <span><input class="t" data-gf="始" value="${esc(g.始)}" inputmode="numeric" autocomplete="off" aria-label="始業"> 〜 <input class="t" data-gf="終" value="${esc(g.終)}" inputmode="numeric" autocomplete="off" aria-label="終業"></span>
      <input class="basho" data-gf="場所" value="${esc(g.場所)}" placeholder="場所" lang="ja" autocomplete="off" aria-label="場所"><b data-gnin></b>
      <button class="jb" data-jou></button>
      <span><button class="ico" data-up title="上へ" aria-label="上へ">↑</button> <button class="ico" data-dn title="下へ" aria-label="下へ">↓</button> <button class="ico" data-gdel title="この作業を消す">消す</button></span></div>
    <div class="hb"><div><h3>作業員<button class="sub" data-pick>名簿から選ぶ</button></h3>
      <table class="in"><colgroup><col style="width:23%"><col style="width:25%"><col style="width:16%"><col><col><col style="width:34px"><col style="width:24px"></colgroup><tr><th>会社</th><th>名前・人数</th><th>工種</th><th>始業</th><th>終業</th><th>残</th><th></th></tr><tbody data-pt>${[...g.人, blankP(g)].map(hitoRow).join("")}</tbody></table></div>
    <div><label class="l">作業予定<textarea data-gf="予定" lang="ja">${esc(g.予定)}</textarea></label><label class="l" style="margin-top:6px">完了報告<textarea data-gf="報告" lang="ja">${esc(g.報告)}</textarea></label></div>
    <div><h3>使用機材</h3><table class="in"><colgroup><col style="width:36%"><col style="width:24%"><col><col style="width:32px"><col style="width:24px"></colgroup><tr><th>機材</th><th>規格</th><th>所有者</th><th>数</th><th></th></tr><tbody data-kt>${[...g.機, blankK()].map(kiRow).join("")}</tbody></table></div></div><div data-w></div></section>`).join("") +
    `<div id="add"><button data-add="昼">＋ 昼の作業を足す</button><button data-add="夜">＋ 夜の作業を足す</button></div>`;
  derive();
}
function derive() {   // 打っている欄を作り直さずに、人数・印・注意だけを直す
  if (DB.view !== "f") return;
  const c = clashes();
  $("nin").textContent = "この日 " + headTxt(heads(V.班)); $("kikanN").textContent = inKikan(site(), DB.day) ? "この日は「常用の期間」の中です" : "";
  document.querySelectorAll(".han").forEach((el, i) => { const g = V.班[i], j = isJou(g), n = heads([g]), b = el.querySelector("[data-jou]");
    el.classList.toggle("jou", j); el.querySelector("[data-gnin]").textContent = n.昼 + n.夜 + "名";
    b.textContent = j ? "常用 ✓" : "常用にする"; b.setAttribute("aria-pressed", j); b.title = g.手 == null ? "常用の期間に合わせています。押すとこの作業だけ変わります" : "手で決めた印です。期間を直しても変わりません";
    el.querySelector("[data-w]").innerHTML = c.filter(x => x.後 === i).map(x => x.前 === x.後 ? `<p class="warn">${esc(x.名)} さんが、この作業に2回入っています</p>` : `<p class="warn">${esc(x.名)} さんは「作業${x.前 + 1}」と時間が重なっています${V.班[i].昼夜 === "昼" ? `<button data-split="${[x.前, x.pa, x.後, x.pb]}">午前と午後に分ける</button>` : ""}</p>`).join(""); });
}
function renderJ() {
  const gs = V.班.filter(g => isJou(g) && gHas(g)), R = jouRows(), sum = R.reduce((a, r) => a + +r.人工, 0), z = R.reduce((a, r) => a + r.残計 * ninOf(r.名前), 0), other = V.班.filter(g => gHas(g) && !isJou(g)).length;
  $("info").innerHTML = `<span class="big">${jp(DB.day)}</span><span class="note">「常用」の印を付けた作業だけを抜き出しています${other ? `（ほかの作業 ${other}つは出していません）` : ""}。内容は普通の日報で直します</span>${gs.length ? `<button class="sub" id="bPrint">印刷</button>` : ""}`;
  $("body").innerHTML = !gs.length ? `<div class="paper"><p>この日に「常用」の作業はありません。</p><button class="sub" data-view="f">普通の日報を開く</button></div>` :
    `<div class="paper"><h2>常用日報</h2><table><tr><th style="width:80px">現場</th><td>${esc(site().名前)}</td><th style="width:70px">日付</th><td>${jp(DB.day)}</td><th style="width:60px">天気</th><td>${esc(V.天気)}</td></tr></table>
    <table><tr><th style="width:52px">昼夜</th><th style="width:24%">場所</th><th>作業内容</th><th style="width:26%">使用機材</th></tr>${gs.map(g => `<tr><td>${g.昼夜}</td><td>${esc(g.場所)}</td><td>${esc([g.予定, g.報告].filter(Boolean).join("\n"))}</td><td>${esc(g.機.filter(k => k.名).map(k => [k.名, k.規格, +k.数 > 1 ? k.数 + "台" : ""].filter(Boolean).join(" ")).join("\n"))}</td></tr>`).join("")}</table>
    <table><tr><th>会社</th><th>作業員名</th><th>工種</th><th>昼夜</th><th>時間</th><th class="r">残業</th><th class="r">人工</th></tr>${R.map(r => `<tr><td>${esc(r.会社)}</td><td>${esc(r.名前)}</td><td>${esc(r.工種)}</td><td>${r.昼夜}</td><td>${esc(r.時間.join("\n"))}</td><td class="r">${r.残計 ? r2(r.残計) : ""}</td><td class="r"><input data-nk="${esc(r.k)}" value="${r2(r.人工)}" inputmode="decimal" autocomplete="off" aria-label="${esc(r.名前)}の人工">${r.手 ? `<div class="note noprint">手で直した（元は ${r2(r.初)}）</div>` : ""}</td></tr>`).join("")}<tr><th colspan="5">計</th><th class="r">${z ? r2(z) : ""}</th><th class="r">${r2(sum)}</th></tr></table></div>`;
}

/* 操作 */
const NIGHT = { 昼: ["8:00", "17:00"], 夜: ["21:00", "5:00"] };
function setTimes(g, a, b) {   // 班の時間を変えたら、前の班の時間のままの人だけ合わせる
  g.人.forEach(p => { if (p.始 === g.始) p.始 = a; if (p.終 === g.終) p.終 = b; }); g.始 = a; g.終 = b;
}
document.addEventListener("change", e => {
  const t = e.target, el = t.closest(".han"), g = el && V.班[+el.dataset.g];
  if (t.id === "site") { DB.site = t.value; load(); store(); render(); return; }
  if (t.dataset.v && t.matches("#info input")) { mark(); V[t.dataset.v] = t.value.trim(); save(); renderDays(); return; }
  if (t.dataset.nk) { mark(); const v = han(t.value), n = Number(v); if (v !== "" && (isNaN(n) || n < 0)) { undo.pop(); toast("人工は数字で入れてください"); renderJ(); return; } if (v === "") delete V.手人工[t.dataset.nk]; else V.手人工[t.dataset.nk] = n; save(); renderJ(); return; }
  if (!g) return;
  mark();
  if (t.dataset.gf) { const f = t.dataset.gf;
    if (f === "始" || f === "終") { const v = normTime(t.value); t.value = v; setTimes(g, f === "始" ? v : g.始, f === "終" ? v : g.終);
      el.querySelectorAll("[data-p]").forEach(tr => { const p = g.人[+tr.dataset.p] || blankP(g); tr.querySelector("[data-pf=始]").value = p.始; tr.querySelector("[data-pf=終]").value = p.終; }); }
    else g[f] = t.value.trim(); }
  if (t.dataset.pf) { const i = +t.closest("tr").dataset.p, f = t.dataset.pf, v = f === "始" || f === "終" ? normTime(t.value) : f === "残" ? han(t.value) : t.value.replace(/[\s　]+/g, " ").trim(); t.value = v;
    const add = i >= g.人.length; if (add) { if (!["会社", "名前"].includes(f) || !v) { undo.pop(); return; } g.人.push(blankP(g)); }
    const p = g.人[i]; p[f] = v;
    if (f === "名前" && v) { const hit = Object.entries(MASTER).flatMap(([c, L]) => L.map(m => [c, ...m])).find(m => m[1].replace(/\s/g, "") === v.replace(/\s/g, "")); if (hit) { p.名前 = hit[1]; p.会社 ||= hit[0]; p.工種 ||= hit[2]; } else if (/^\d+$/.test(han(v))) p.名前 = han(v) + "名"; ["会社", "名前", "工種"].forEach(k => t.closest("tr").querySelector(`[data-pf=${k}]`).value = p[k]); }
    if (add) el.querySelector("[data-pt]").insertAdjacentHTML("beforeend", hitoRow(blankP(g), g.人.length)); }
  if (t.dataset.kf) { const i = +t.closest("tr").dataset.k, f = t.dataset.kf, v = f === "数" ? han(t.value) : t.value.trim(); t.value = v;
    const add = i >= g.機.length; if (add) { if (f !== "名" || !v) { undo.pop(); return; } g.機.push(K("")); t.closest("tr").querySelector("[data-kf=数]").value = "1"; }
    g.機[i][f] = v; if (add) el.querySelector("[data-kt]").insertAdjacentHTML("beforeend", kiRow(blankK(), g.機.length)); }
  save(); derive(); renderDays();
});
document.addEventListener("keydown", e => {   // Enter で次の欄へ（変換の確定の Enter では動かない）
  if (e.key !== "Enter" || e.isComposing || !e.target.matches("main input")) return;
  e.preventDefault(); const L = [...document.querySelectorAll("main input, main textarea")]; e.target.blur(); const n = [...document.querySelectorAll("main input, main textarea")][L.indexOf(e.target) + 1]; if (n) { n.focus(); if (n.select) n.select(); }
});
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, el = b.closest(".han"), gi = el ? +el.dataset.g : -1, g = V.班[gi];
  const go = f => { mark(); f(); save(); render(); };
  if (d.close !== undefined) return b.closest("dialog").close();
  if (d.view) { DB.view = d.view; store(); render(); $("body").scrollTop = 0; return; }
  if (d.day) { DB.day = d.day; load(); store(); render(); $("body").scrollTop = 0; return; }
  if (d.add) { go(() => V.班.push(newG(d.add))); const s = document.querySelectorAll(".han"), x = s[s.length - 1]; x.scrollIntoView({ block: "nearest" }); x.querySelector(".basho").focus(); return; }
  if (d.split) return go(() => { const [a, pa, c, pc] = d.split.split(",").map(Number); Object.assign(V.班[a].人[pa], { 始: "8:00", 終: "12:00" }); Object.assign(V.班[c].人[pc], { 始: "13:00", 終: "17:00" }); });
  if (b.id === "bUndo") { if (!undo.length) return toast("元に戻すものはありません"); const at = [DB.site, DB.day, DB.view]; DB = JSON.parse(undo.pop()); [DB.site, DB.day, DB.view] = at; load(); store(); render(); return toast("1つ前に戻しました"); }
  if (b.id === "bReset") { mark(); const v = DB.view; DB = sample(); DB.view = v; load(); store(); render(); return toast("見本を最初の内容に戻しました（「元に戻す」で取り消せます）"); }
  if (b.id === "bPrint") return print();
  if (b.id === "bKikan") return openKikan();
  if (!g) return;
  if (d.sh !== undefined) { if (g.昼夜 !== d.v) go(() => { const n = NIGHT[d.v]; g.人.forEach(p => { p.始 = n[0]; p.終 = n[1]; }); [g.始, g.終] = n; g.昼夜 = d.v;   /* 昼夜が変われば、時間は全員その定時に */ }); return; }
  if (d.jou !== undefined) return go(() => { const v = !isJou(g); g.手 = v === inKikan(site(), DB.day) ? null : v; });
  if (d.up !== undefined || d.dn !== undefined) { const j = gi + (d.up !== undefined ? -1 : 1); if (j < 0 || j >= V.班.length) return; return go(() => { [V.班[gi], V.班[j]] = [V.班[j], V.班[gi]]; }); }
  if (d.gdel !== undefined) { go(() => { V.班.splice(gi, 1); if (!V.班.length) V.班.push(newG()); }); return toast("作業を消しました（「元に戻す」で戻せます）"); }
  if (d.pdel !== undefined) { const i = +b.closest("tr").dataset.p; if (i < g.人.length) go(() => g.人.splice(i, 1)); return; }
  if (d.kdel !== undefined) { const i = +b.closest("tr").dataset.k; if (i < g.機.length) go(() => g.機.splice(i, 1)); return; }
  if (d.pick !== undefined) return openHito(gi);
});

/* 窓：帯で動かす・外を押しても閉じない */
function openDlg(d) { d.showModal(); d.style.left = Math.max(4, (innerWidth - d.offsetWidth) / 2) + "px"; d.style.top = Math.max(4, (innerHeight - d.offsetHeight) / 3) + "px"; }
document.querySelectorAll(".dh").forEach(h => h.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; const d = h.parentElement, x = e.clientX - d.offsetLeft, y = e.clientY - d.offsetTop; h.setPointerCapture(e.pointerId);
  const mv = q => { d.style.left = Math.min(innerWidth - 60, Math.max(60 - d.offsetWidth, q.clientX - x)) + "px"; d.style.top = Math.min(innerHeight - 40, Math.max(0, q.clientY - y)) + "px"; }; h.addEventListener("pointermove", mv); h.addEventListener("lostpointercapture", () => h.removeEventListener("pointermove", mv), { once: true }); }));
let H = null;
function openHito(gi) { H = { gi, co: SELF, sel: new Map(), nin: {} }; $("hitoT").textContent = `作業${gi + 1} に作業員を入れる`; drawHito(); openDlg($("dHito")); }
function drawHito() {
  const g = V.班[H.gi], at = n => V.班.map((x, i) => x.昼夜 === g.昼夜 && x.人.some(p => p.名前 === n) ? i : -1).filter(i => i >= 0);
  $("hitoCo").innerHTML = Object.keys(MASTER).map(c => { const n = [...H.sel.values()].filter(x => x[0] === c).length + (H.nin[c] || 0); return `<button data-co="${esc(c)}" aria-pressed="${c === H.co}">${esc(c)}${n ? ` <small>${n}名</small>` : ""}</button>`; }).join("");
  $("hitoNa").innerHTML = MASTER[H.co].map(([n]) => { const a = at(n), here = a.includes(H.gi); return here ? `<span class="note" style="padding:7px 4px">${esc(n)}（入っています）</span>` : `<button data-na="${esc(n)}" aria-pressed="${H.sel.has(n)}">${esc(n)}${a.length ? ` <small>作業${a[0] + 1}にも</small>` : ""}</button>`; }).join("");
  $("hitoNin").textContent = (H.nin[H.co] || 0) + "名";
}
$("dHito").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.co) H.co = d.co; else if (d.na) { if (H.sel.has(d.na)) H.sel.delete(d.na); else H.sel.set(d.na, [H.co, MASTER[H.co].find(m => m[0] === d.na)[1]]); } else if (d.nin) H.nin[H.co] = Math.max(0, (H.nin[H.co] || 0) + +d.nin);
  else if (b.id === "hitoOk") { const g = V.班[H.gi], add = [...[...H.sel].map(([n, [c, k]]) => P(c, n, k, g.始, g.終)), ...Object.entries(H.nin).filter(x => x[1]).map(([c, n]) => P(c, n + "名", "", g.始, g.終))]; if (!add.length) return toast("だれも選んでいません"); $("dHito").close(); mark(); g.人.push(...add); save(); render(); return; } else return;
  drawHito(); });
let KK = null;
function openKikan() { KK = site().期間.map(t => ({ ...t })); if (!KK.length) KK.push({ から: DB.day, まで: "" }); $("kikanT").textContent = "常用の期間：" + site().名前; $("kikanNg").hidden = true; drawKikan(); openDlg($("dKikan")); }
function drawKikan() { $("kikanL").innerHTML = KK.map((t, i) => `<div class="kr" data-i="${i}"><input type="date" data-t="から" value="${t.から}" aria-label="始まりの日"> 〜 <input type="date" data-t="まで" value="${t.まで}" aria-label="終わりの日"><span class="note">${t.まで ? "" : "続いている"}</span><button class="x" data-kx aria-label="この期間を消す">×</button></div>`).join("") || `<p class="note">期間はありません（この現場はふだん普通の日報）</p>`; }
$("dKikan").addEventListener("change", e => { const t = e.target; if (!t.dataset.t) return; KK[+t.closest(".kr").dataset.i][t.dataset.t] = t.value; $("kikanNg").hidden = true; if (t.dataset.t === "まで") t.nextElementSibling.textContent = t.value ? "" : "続いている"; });
$("dKikan").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return;
  if (b.id === "kikanAdd") { KK.push({ から: "", まで: "" }); drawKikan(); } else if (b.dataset.kx !== undefined) { KK.splice(+b.closest(".kr").dataset.i, 1); drawKikan(); }
  else if (b.id === "kikanOk") { const ng = KK.some(t => !t.から) ? "始まりの日を入れてください" : KK.some(t => t.まで && t.まで < t.から) ? "終わりの日が、始まりの日より前になっています" : ""; $("kikanNg").textContent = ng; $("kikanNg").hidden = !ng; if (ng) return; mark(); site().期間 = KK.sort((a, b) => a.から.localeCompare(b.から)); store(); $("dKikan").close(); render(); toast("常用の期間を決めました"); } });
load(); render();
