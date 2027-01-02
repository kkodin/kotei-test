/* 日報の入り口（スマホのカレンダー。2027-01-02 利用者の指示：作業報告カレンダーと同じデータを使ったスマホ版を作り、そこからスマホ版日報を開く）
   ・読むもの：作業報告カレンダーと同じ 日報\個人_*.json（配置表から取り込んだ行も入っている）と、全体工程。書かない。
   ・左右スワイプで前の月・次の月。日を押す → 窓（その日の日報）→ 日報を選ぶ → 見る・編集・ほかの日へコピー・削除。「＋ 新しく書く」も窓から。
     開いた日報の「◀ カレンダー」かスマホの「戻る」で、ここへ戻る。 */
"use strict";
const JOU0 = new URLSearchParams(location.search).has("jou");   // 常用日報の入り口（app.js の JOU と同じ。先に読むのでここでも見る）
const IRI = { on: false, 窓: false, 選: null, 消: null, 月: "", 日: "", 範: JOU0 ? "全員" : "", who: "", 読: {}, 番: 0, 来た: false };
const IKEY = "spn_iri_who", 祝H = {};
function 祝日(k) {
  const y = +k.slice(0, 4); if (祝H[y]) return 祝H[y][k] || "";
  const h = {}, K = (m, d) => y + "-" + pad(m) + "-" + pad(d), 月曜 = (m, n) => { const w = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - w) % 7) + (n - 1) * 7; }, 足 = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
  [[1, 1, "元日"], [1, 月曜(1, 2), "成人の日"], [2, 11, "建国記念の日"], [2, 23, "天皇誕生日"], [3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)), "春分の日"], [4, 29, "昭和の日"], [5, 3, "憲法記念日"], [5, 4, "みどりの日"], [5, 5, "こどもの日"], [7, 月曜(7, 3), "海の日"], [8, 11, "山の日"], [9, 月曜(9, 3), "敬老の日"], [9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)), "秋分の日"], [10, 月曜(10, 2), "スポーツの日"], [11, 3, "文化の日"], [11, 23, "勤労感謝の日"]].forEach(([m, d, n]) => { h[K(m, d)] = n; });
  Object.keys(h).forEach(x => { const a = 足(x, 1), b = 足(x, 2); if (h[b] && !h[a] && dateOf(a).getDay()) h[a] = "国民の休日"; });
  Object.keys(h).sort().forEach(x => { if (dateOf(x).getDay()) return; let n = 足(x, 1); while (h[n]) n = 足(n, 1); h[n] = "振替休日"; });
  return (祝H[y] = h)[k] || "";
}
const 月足 = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
// 名前の欄：全員・社員・作業員（名簿の従業員）・1人（2027-01-02 利用者の指示。前の「この人／全員」のボタンはやめた）
const 範囲 = ["全員", "社員", "作業員"], 見る人 = () => IRI.範 ? own().filter(p => IRI.範 === "全員" || p.区分 === (IRI.範 === "社員" ? "社員" : "従業員")).map(p => p.名前) : IRI.who, 出す = x => IRI.範 === "全員" || x.私;
const 短名 = n => String(n).replace(/[（(].*$/, "").slice(0, 4);

function iriOpen(k) {   // 入り口を出す
  const t = k || IRI.日 || keyOf(new Date()); IRI.on = true; IRI.来た = true; IRI.日 = t; IRI.月 = t.slice(0, 7);
  if (!IRI.who) { let v = ""; try { v = localStorage.getItem(IKEY) || ""; } catch (e) { } IRI.who = S.me || (own().find(p => nk(p.名前) === nk(v)) || {}).名前 || ""; if (!S.me && IRI.who) 私にする(IRI.who); }
  lockTake(""); iriRender(); iriLoad(); scrollTo(0, 0);
}
function 私にする(n) { S.me = n; if (!S.rec.src && !S.dirty) S.rec.記入者 = n; }
async function iriLoad() {
  const m = IRI.月, 番 = ++IRI.番; if (!realOn() || m + "-31" < MOVE_FROM) { IRI.読[m] = true; iriRender(); return; }
  try { await monthFiles(m + "-01"); } catch (e) { console.warn(e); toast("この月の日報を読めませんでした：" + e.message, 6000); }
  if (番 !== IRI.番) return; IRI.読[m] = true; iriRender();
}
function iriShow() {
  $("iri").hidden = !IRI.on; $("app").hidden = $("act").hidden = IRI.on;
  $("bBack").hidden = IRI.on || !(IRI.来た || new URLSearchParams(location.search).has("d")); $("bBack").textContent = IRI.来た ? "◀ カレンダー" : "◀ 戻る";
}
function iriRender() {
  iriShow(); if (!IRI.on) return;
  const m = IRI.月, 今日 = keyOf(new Date()), 初 = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1), 末 = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), 読 = IRI.読[m], D = [];
  for (let i = 1 - 初.getDay(); i <= 末 || D.length % 7; i++) D.push(i >= 1 && i <= 末 ? m + "-" + pad(i) : "");
  const 類 = x => x.書 ? "h" : x.日報.length ? "t" : "y", 行 = {}; if (読) D.filter(Boolean).forEach(k => { 行[k] = dayRows(k, 見る人()).filter(出す); });
  const 升 = k => { if (!k) return "<i></i>"; const L = 行[k] || [], w = dateOf(k).getDay(), h = 祝日(k), 件 = new Set(L.map(x => x.現場)).size, 印 = IRI.範 && !JOU ? (件 ? `<em class="n">${件}件</em>` : "") : L.slice(0, L.length > 3 ? 2 : 3).map(x => `<em class="${/^休み/.test(x.現場) ? "k" : 類(x)}">${esc(短名(x.現場))}</em>`).join("") + (L.length > 3 ? `<em class="m">ほか${L.length - 2}</em>` : "");
    return `<button type="button" data-k="${k}" class="${[k === IRI.日 ? "on" : "", k === 今日 ? "td" : "", w === 0 || h ? "su" : w === 6 ? "sa" : ""].filter(Boolean).join(" ")}" aria-label="${jpd(k)}${h ? " " + h : ""} ${件}件"><b>${+k.slice(8)}</b>${印}</button>`; };
  const P = own().map(p => p.名前); if (IRI.who && !P.includes(IRI.who)) P.unshift(IRI.who);
  const 未 = recs().filter(x => x.未送信).length;
  $("iri").innerHTML = `${未 ? `<button type="button" class="uns" data-uns="1">⚠ まだ送れていない日報が ${未}件 あります（押すと開きます）</button>` : ""}<div class="iw"><select id="iWho" aria-label="見る人">${IRI.who || IRI.範 ? "" : '<option value="">名前を選ぶ</option>'}${範囲.map(n => `<option value="*${n}" ${n === IRI.範 ? "selected" : ""}>${n}</option>`).join("")}<optgroup label="名前">${P.map(n => `<option ${!IRI.範 && n === IRI.who ? "selected" : ""}>${esc(n)}</option>`).join("")}</optgroup></select></div>
    <div class="im"><button type="button" data-m="-1" aria-label="前の月">‹</button><b>${+m.slice(0, 4)}年${+m.slice(5)}月</b><button type="button" data-m="1" aria-label="次の月">›</button><button type="button" data-m="0" class="t">今日</button></div>
    <div class="ig" aria-busy="${!読}">${[...WD].map((w, i) => `<span class="${i === 0 ? "su" : i === 6 ? "sa" : ""}">${w}</span>`).join("")}${D.map(升).join("")}</div>
    <div class="il">${JOU ? '<em class="h">常用日報が書かれている現場</em>' : '<em class="h">日報あり</em><em class="t">配置表から</em><em class="y">予定</em><em class="k">休み</em>'}</div>
    ${m + "-31" < MOVE_FROM ? `<div class="hint ic">${jpd(MOVE_FROM)} より前の日報は、パソコンで見てください。</div>` : 読 ? "" : '<div class="hint ic">日報を読んでいます…</div>'}`;
  if (IRI.窓) dayWin();
}
function iriGo(f) {   // 入り口 → 日報。スマホの「戻る」で入り口へ戻れるようにする
  IRI.on = false; try { history.pushState({ iri: 1 }, ""); } catch (e) { } f(); iriShow(); scrollTo(0, 0);
}
function iriBack() {   // 日報 → 入り口。保存していないときは聞く。false＝戻らない
  if (S.dirty && !confirm("保存していない内容があります。カレンダーに戻りますか？（書いた分は消えます）")) return false;
  $("toast").hidden = true; const k = S.rec.日付; S.dirty = S.editing = false; S.rec = { ...blank(), 日付: k }; render(); iriOpen(k); return true;
}
window.addEventListener("popstate", () => { if (!IRI.来た) return; if (IRI.on) { 窓を閉じる(); return; } if (!$("sheet").hidden) closeSheet(); if (!iriBack()) try { history.pushState({ iri: 1 }, ""); } catch (e) { } });
document.getElementById("iri").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.k) { $("toast").hidden = true; IRI.日 = d.k; IRI.選 = null; IRI.窓 = true; iriRender(); return; }
  if (d.uns) { 未送信一覧(); return; }
  if (d.m) 月へ(+d.m);
});
document.getElementById("iri").addEventListener("change", e => { if (e.target.id !== "iWho") return; const v = e.target.value; IRI.選 = null; if (v[0] === "*") { IRI.範 = v.slice(1); iriRender(); return; } IRI.範 = ""; IRI.who = v; if (!S.me && v) { 私にする(IRI.who); try { localStorage.setItem(IKEY, IRI.who); } catch (x) { } } iriRender(); });

/* ---------- 月を送る（‹ › と左右スワイプ。0＝今日） ---------- */
function 月へ(n) {
  const t = keyOf(new Date()); IRI.月 = n ? 月足(IRI.月, n) : t.slice(0, 7); IRI.日 = IRI.月 === t.slice(0, 7) ? t : IRI.月 + "-01"; IRI.選 = null; iriRender(); iriLoad();
  const g = document.querySelector("#iri .ig"); if (n && g && g.animate) g.animate([{ transform: `translateX(${n > 0 ? 60 : -60}px)`, opacity: .3 }, { transform: "none", opacity: 1 }], { duration: 180, easing: "ease-out" });
}
(() => {
  const e0 = document.getElementById("iri"); let s = null, 止 = 0;
  e0.addEventListener("touchstart", e => { s = null; if (e.touches.length !== 1 || e.target.closest("select")) return; const t = e.touches[0]; if (t.clientX < 20 || t.clientX > innerWidth - 20) return; s = { x: t.clientX, y: t.clientY, t: Date.now() }; }, { passive: true });   // 画面の端はスマホの「戻る」
  e0.addEventListener("touchmove", e => { if (!s) return; if (e.touches.length !== 1) { s = null; return; } const dx = Math.abs(e.touches[0].clientX - s.x), dy = Math.abs(e.touches[0].clientY - s.y); if (dy > 14 && dy >= dx) { s = null; return; } if (dx > 14 && dx > dy * 1.5 && e.cancelable) e.preventDefault(); }, { passive: false });
  e0.addEventListener("touchend", e => { const p = s; s = null; if (!p || e.changedTouches.length !== 1) return; const t = e.changedTouches[0], n = reportSwipeStep(t.clientX - p.x, t.clientY - p.y, Date.now() - p.t); if (n) { 止 = Date.now() + 400; 月へ(n); } }, { passive: true });
  e0.addEventListener("click", e => { if (Date.now() < 止) { e.preventDefault(); e.stopPropagation(); } }, true);
})();

/* ---------- 日を押すと開く窓 ---------- */
const 窓を閉じる = () => { IRI.窓 = false; if (!$("sheet").hidden) closeSheet(); };
const 休みか = x => /^休み/.test(x.現場), 鍵 = x => x.現場 + (x.主 ? "｜" + x.主 : ""), 本社か = x => nk(x.現場) === nk("本社");
function dayWin() {
  const k = IRI.日, L = IRI.読[IRI.月] ? dayRows(k, 見る人()) : null, 私 = (L || []).filter(出す), 他 = (L || []).filter(x => !出す(x)), 並 = [...私, ...他];
  if (IRI.選 == null && 私.length === 1 && !休みか(私[0])) IRI.選 = 鍵(私[0]);
  const 票 = x => { const on = 鍵(x) === IRI.選; return `<div class="dc ${on ? "on" : ""}">${dayCard(x).replace('data-act="openDay"', `data-sel="${並.indexOf(x)}" aria-expanded="${on}"`)}${on ? `<div class="da">${休みか(x) ? "" : `<button type="button" data-do="見る">👁 見る</button><button type="button" data-do="編集">✎ 編集</button><button type="button" data-do="コピー">⧉ 他の日へコピー</button>`}${x.書 ? `<button type="button" class="del" data-do="削除">🗑 削除</button>` : ""}</div>${x.書 ? "" : `<small class="dn">${x.日報.length ? "配置表から出しています。" : "全体工程の予定です。"}まだ日報ではありません。${休みか(x) ? "" : "「編集」で直して保存すると日報になります。"}</small>`}` : ""}</div>`; };
  const 消 = IRI.消 && IRI.消.k === k ? `<button type="button" class="sub udo" data-undo="1">↩ 削除した「${esc(IRI.消.名)}」を元に戻す</button>` : "";
  openSheet(`${jpd(k)}${祝日(k) ? " " + 祝日(k) : ""}`, `${消}${!L ? '<div class="hint ic">日報を読んでいます…</div>' : 並.length ? "" : `<div class="hint ic">${JOU ? "この日の常用日報はまだありません。" : "この日の作業はありません。"}</div>`}${私.length ? `<div class="dh">${esc(IRI.範 || IRI.who)}</div>${私.map(票).join("")}` : ""}${他.length ? `<details ${!私.length || 他.some(x => 鍵(x) === IRI.選) ? "open" : ""}><summary>${IRI.範 ? "ほか" : "ほかの人"}の現場（${他.length}件）</summary>${他.map(票).join("")}</details>` : ""}`, () => { const k = IRI.日; 窓を閉じる(); iriGo(() => { S.rec = { ...blank(), 日付: k }; S.editing = true; S.beforeEdit = structuredClone(S.rec); S.dirty = false; S.tab = "kihon"; render(); lockTake(""); }); return false; }, "＋ 新しく書く");
  $("sheet").classList.add("day"); $("sClose").onclick = 窓を閉じる;
  if (!history.state || history.state.iri !== 2) try { history.pushState({ iri: 2 }, ""); } catch (e) { }   // スマホの「戻る」で窓だけ閉じる
  $("sBody").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.undo) { 戻す(); return; } if (b.dataset.sel) { const v = 鍵(並[+b.dataset.sel]); IRI.選 = IRI.選 === v ? "" : v; const t = $("sBody").scrollTop; dayWin(); $("sBody").scrollTop = t; return; }
    const x = 並.find(v => 鍵(v) === IRI.選); if (!x) return; if (b.dataset.do === "見る") iriOpenRec(x, false); else if (b.dataset.do === "編集") iriOpenRec(x, true); else if (b.dataset.do === "コピー") コピー窓(x); else if (b.dataset.do === "削除") 削除(x); };
}
const 持主 = x => 本社か(x) ? x.主 ? x.主 : x.私 && !IRI.範 ? IRI.who : x.日報[0] || "" : "";   // 本社は記入者ごとなので、だれの日報か
async function 読み出す(x) { S.dirty = S.editing = false; S.tab = "kihon"; S.rec = { ...blank(), 日付: IRI.日 }; await openDaySite(x.現場, 持主(x)); }
async function iriOpenRec(x, 編集) {
  窓を閉じる(); let p; iriGo(() => { p = 読み出す(x); }); await p; if (IRI.on || !編集 || S.editing) return; S.tab = "sagyo"; $("bEdit").click();
}

/* ---------- ほかの日へコピー ---------- */
function コピー窓(x) {
  const k = IRI.日; IRI.窓 = false;
  openSheet("ほかの日へコピー", `<p class="cp"><b>${esc(x.現場)}</b><br>${jpd(k)} の内容をコピーします。</p><label class="lb">コピー先の日</label><input type="date" id="cDay" min="${MOVE_FROM}" value="${addDays(k, 1)}"><div id="cNow" class="hint ic"></div><label class="ck"><input type="checkbox" id="cWork" checked> 作業内容もコピーする</label><div class="hint">人・機械・材料・外注はコピーします。天気・気温、燃料・高速代はコピーしません。記入者は ${esc(S.me || "（未定）")} になります。</div>`, () => { コピー(x, $("cDay").value, $("cWork").checked); return false; }, "コピーする");
  $("sClose").onclick = () => { IRI.窓 = true; dayWin(); };
  const 見 = async () => { const d = $("cDay") && $("cDay").value; if (!d) return; try { if (realOn() && d >= MOVE_FROM) await monthFiles(d); } catch (e) { } if (!$("cNow") || $("cDay").value !== d) return; const y = dayRows(d, [S.me], true).find(v => sameSite(v.現場, x.現場) && (!v.主 || nk(v.主) === nk(S.me))); $("cNow").textContent = `${jpd(d)}：` + (y && y.書 ? "この現場の日報がもうあります。コピーすると、合わせて1つの日報にします。" : "この現場の日報はまだありません。"); };
  $("cDay").onchange = 見; 見();
}
async function コピー(x, d, 文も) {
  const k = IRI.日; if (!d || d === k) { toast("別の日を選んでください"); return; } if (d < MOVE_FROM) { toast(`${jpd(MOVE_FROM)} より前の日にはコピーできません`); return; }
  if (!S.me) { toast("先にカレンダーの上で、自分の名前を選んでください"); return; }
  $("sOk").disabled = true;
  try {
    await 読み出す(x); const c = structuredClone(S.rec), q = c.作業員.length || c.外注.length || c.機械.length || c.材料.length || c.作業.some(w => w.予定 || w.報告);
    if (!q) { toast("コピーする中身がありません"); return; }
    delete c.src; delete c.未送信; Object.assign(c, { id: uid(), 日付: d, 記入者: S.me, 天気: "", 気温: "", 車: [], 更新: "" }); if (!文も) { c.作業 = [{ 予定: "", 報告: "" }]; c.作業員.concat(c.外注).forEach(w => { w.内容 = ""; }); }
    S.rec = c; S.dirty = true;
    if (await doSave(true)) { S.dirty = S.editing = false; closeSheet(); IRI.日 = d; IRI.月 = d.slice(0, 7); IRI.選 = x.現場; IRI.窓 = true; iriRender(); iriLoad(); toast(`${jpd(d)} にコピーしました`, 5000); }
    else if (S.rec === c) { S.dirty = S.editing = false; S.rec = { ...blank(), 日付: k }; }
  } catch (e) { S.dirty = S.editing = false; alert("コピーできませんでした：" + e.message); } finally { $("sOk").disabled = false; }
}

/* ---------- 削除（日報＝用紙と、自分が作業日報に書いた行だけ。ほかの人の行と、配置表から取り込んだ行は消さない） ---------- */
async function 削除(x) {
  const k = IRI.日, 控 = () => putRecs(recs().filter(r => !(r.日付 === k && sameSite(r.現場, x.現場) && (!本社か(x) || nk(r.記入者) === nk(持主(x))))));
  if (!realOn()) { if (confirm(`${jpd(k)} ${x.現場} の控えを消しますか？`)) { 控(); iriRender(); } return; }
  try {
    const s = await siteFor(x.現場, false), 人 = 持主(x), 名 = await monthFiles(k), lk = await lockCheck(lockIdOf(s, 人 || S.me)); if (lk.other) { alert(`${lk.by.名前}さんが詳細日報でこの現場を開いています。閉じるまで削除できません`); return; }
    const F = formsOf(s, k, 名).filter(h => !isHon(s) || pcNk(rowWriter(h.row, R.files[h.file].data)) === pcNk(人)), 全 = 名.flatMap(n => (((R.files[n].data || {}).日 || {})[k]?.行 || []).filter(r => r && !r.書式 && (isHon(s) ? nk(r.行先) === nk("本社") && (!r.取込 || r.詳しく) : MATOME.人手(r) && shortOf(s, r))).map(row => ({ file: n, row, 主: (R.files[n].data || {}).名前 || "" }))), 自 = 全.filter(h => pcNk(h.主) === pcNk(S.me)), 残 = isHon(s) ? [] : 全.filter(h => !自.includes(h)), 消 = [...F, ...自];
    if (!消.length) { alert(`これは ${[...new Set(全.map(h => h.主))].join("・") || "ほかの人"} さんが作業日報に書いたものです。スマホからは削除できません。`); return; }
    const 書 = [...new Set(F.map(h => h.row.書式.担当者).concat(自.map(h => h.主)).filter(Boolean))];
    if (!confirm(`${jpd(k)} ${x.現場} の日報を削除しますか？\n\n書いた人：${書.join("・")}${書.some(n => pcNk(n) !== pcNk(S.me)) ? "\n※ ほかの人が書いた日報です。" : ""}${残.length ? `\n（${[...new Set(残.map(h => h.主))].join("・")} さんが作業日報に書いた分は残ります）` : ""}\n\nこの画面を閉じるまでは、元に戻せます。`)) return;
    const 印 = h => h.row.書式 ? h.row.書式.更新 || "" : h.row.更新 || "", 済 = []; let 変 = 0;
    for (const f of [...new Set(消.map(h => h.file))]) { const A = 消.filter(h => h.file === f); let 出 = []; 変 = 0;
      await editFile(f, doc => { 出 = []; 変 = 0; const dd = (doc.日 || {})[k]; if (!dd) return; A.forEach(h => { const i = (dd.行 || []).findIndex(r => r && r.id === h.row.id); if (i < 0) return; if (印({ row: dd.行[i] }) !== 印(h)) { 変++; return; } 出.push({ file: f, 行: dd.行.splice(i, 1)[0], 報告: dd.報告 }); }); if (!dd.行.length) dd.報告 = null; dd.更新 = nowS(); }, "", k); 済.push(...出); if (変) break; }
    if (済.length) { IRI.消 = { k, 名: x.現場, L: 済, 控: recs().filter(r => r.日付 === k && sameSite(r.現場, x.現場)) }; 控(); }
    IRI.選 = null; iriRender(); if (変) alert("いま、ほかの人がこの日報を直しました。その日報は削除していません。中身を見てから、もう一度削除してください。"); else toast("削除しました。この窓の上のボタンで元に戻せます", 6000);
  } catch (e) { alert("削除できませんでした：" + e.message); }
}
async function 戻す() {
  const U = IRI.消; if (!U) return;
  try {
    const s = await siteFor(U.名, false), 名 = await monthFiles(U.k), 用 = U.L.filter(o => o.行.書式);
    if (用.length && !isHon(s) && formsOf(s, U.k, 名).length) { alert("同じ現場の日報が、そのあとに新しく書かれています。元に戻すと2つになるので、やめました。"); return; }
    for (const f of [...new Set(U.L.map(o => o.file))]) await editFile(f, doc => { const dd = (doc.日 ||= {})[U.k] ||= { 行: [], 報告: null }; U.L.filter(o => o.file === f).forEach(o => { if (!dd.行.some(r => r && r.id === o.行.id)) { const r = MATOME.J(o.行); r.更新 = nowS(); if (r.書式) r.書式.更新 = r.更新; dd.行.push(r); } dd.報告 ||= o.報告; }); dd.更新 = nowS(); }, "", U.k);
    IRI.消 = null; IRI.選 = U.名; iriRender(); toast("元に戻しました", 4000);
  } catch (e) { alert("元に戻せませんでした：" + e.message); }
}
