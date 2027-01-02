/* 日報の入り口（スマホのカレンダー。2027-01-02 利用者の指示：作業報告カレンダーと同じデータを使ったスマホ版を作り、そこからスマホ版日報を開く）
   ・読むもの：作業報告カレンダーと同じ 日報\個人_*.json（配置表から取り込んだ行も入っている）と、全体工程。書かない。
   ・日を押す → その日の現場 → 押すと日報が開く。開いた日報の「◀ カレンダー」かスマホの「戻る」で、ここへ戻る。 */
"use strict";
const IRI = { on: false, 月: "", 日: "", 全: false, who: "", 読: {}, 番: 0, 来た: false };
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
  $("iri").hidden = !IRI.on; $("app").hidden = $("act").hidden = IRI.on; $("bList").hidden = false;
  $("bBack").hidden = IRI.on || !(IRI.来た || new URLSearchParams(location.search).has("d")); $("bBack").textContent = IRI.来た ? "◀ カレンダー" : "◀ 戻る";
}
function iriRender() {
  iriShow(); if (!IRI.on) return;
  const m = IRI.月, 今日 = keyOf(new Date()), 初 = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1), 末 = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(), 読 = IRI.読[m], D = [];
  for (let i = 1 - 初.getDay(); i <= 末 || D.length % 7; i++) D.push(i >= 1 && i <= 末 ? m + "-" + pad(i) : "");
  const 類 = x => x.書 ? "h" : x.日報.length ? "t" : "y", 行 = {}; if (読) D.filter(Boolean).forEach(k => { const L = dayRows(k, IRI.who); 行[k] = IRI.全 ? L : L.filter(x => x.私); });
  const 升 = k => { if (!k) return "<i></i>"; const L = 行[k] || [], w = dateOf(k).getDay(), h = 祝日(k), 印 = IRI.全 ? (L.length ? `<em class="n">${L.length}件</em>` : "") : L.slice(0, 2).map(x => `<em class="${/^休み/.test(x.現場) ? "k" : 類(x)}">${esc(短名(x.現場))}</em>`).join("") + (L.length > 2 ? `<em class="m">ほか${L.length - 2}</em>` : "");
    return `<button type="button" data-k="${k}" class="${[k === IRI.日 ? "on" : "", k === 今日 ? "td" : "", w === 0 || h ? "su" : w === 6 ? "sa" : ""].filter(Boolean).join(" ")}" aria-label="${jpd(k)}${h ? " " + h : ""} ${L.length}件"><b>${+k.slice(8)}</b>${印}</button>`; };
  const k = IRI.日, L = 読 && k.startsWith(m) ? dayRows(k, IRI.who) : [], 私 = L.filter(x => x.私), 他 = L.filter(x => !x.私);
  const P = own().map(p => p.名前); if (IRI.who && !P.includes(IRI.who)) P.unshift(IRI.who);
  $("iri").innerHTML = `<div class="iw"><select id="iWho" aria-label="見る人">${IRI.who ? "" : '<option value="">名前を選ぶ</option>'}${P.map(n => `<option ${n === IRI.who ? "selected" : ""}>${esc(n)}</option>`).join("")}</select><div class="seg"><button type="button" data-all="" class="${IRI.全 ? "" : "on"}">この人</button><button type="button" data-all="1" class="${IRI.全 ? "on" : ""}">全員</button></div></div>
    <div class="im"><button type="button" data-m="-1" aria-label="前の月">‹</button><b>${+m.slice(0, 4)}年${+m.slice(5)}月</b><button type="button" data-m="1" aria-label="次の月">›</button><button type="button" data-m="0" class="t">今日</button></div>
    <div class="ig" aria-busy="${!読}">${[...WD].map((w, i) => `<span class="${i === 0 ? "su" : i === 6 ? "sa" : ""}">${w}</span>`).join("")}${D.map(升).join("")}</div>
    <div class="il"><em class="h">日報あり</em><em class="t">配置表から</em><em class="y">予定</em><em class="k">休み</em></div>
    ${読 ? k.startsWith(m) ? `<div class="plan"><div class="pt">${jpd(k)}${祝日(k) ? " " + 祝日(k) : ""}　現場を押すと日報が開きます</div>${私.map(dayCard).join("")}${私.length ? "" : `<div class="hint">${IRI.who ? esc(IRI.who) + " さんの作業はありません。" : "上で名前を選ぶと、自分の現場が先に出ます。"}</div>`}${他.length ? `<details ${IRI.全 ? "open" : ""}><summary>ほかの人の現場（${他.length}件）</summary>${他.map(dayCard).join("")}</details>` : ""}<button type="button" class="pri iadd" data-new="1">＋ ${+k.slice(5, 7)}/${+k.slice(8)} の日報を書く</button></div>` : '<div class="hint ic">日を押すと、その日の作業が出ます。</div>' : '<div class="hint ic">日報を読んでいます…</div>'}`;
}
function iriGo(f) {   // 入り口 → 日報。スマホの「戻る」で入り口へ戻れるようにする
  IRI.on = false; try { history.pushState({ iri: 1 }, ""); } catch (e) { } f(); iriShow(); scrollTo(0, 0);
}
function iriBack() {   // 日報 → 入り口。保存していないときは聞く。false＝戻らない
  if (S.dirty && !confirm("保存していない内容があります。カレンダーに戻りますか？（書いた分は消えます）")) return false;
  const k = S.rec.日付; S.dirty = S.editing = false; S.rec = { ...blank(), 日付: k }; render(); iriOpen(k); return true;
}
window.addEventListener("popstate", () => { if (!IRI.来た || IRI.on) return; if (!$("sheet").hidden) closeSheet(); if (!iriBack()) try { history.pushState({ iri: 1 }, ""); } catch (e) { } });
document.getElementById("iri").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.k) { IRI.日 = d.k; iriRender(); return; }
  if (d.all != null) { IRI.全 = !!d.all; iriRender(); return; }
  if (d.m) { if (d.m === "0") { IRI.日 = keyOf(new Date()); IRI.月 = IRI.日.slice(0, 7); } else { IRI.月 = 月足(IRI.月, +d.m); IRI.日 = IRI.月 === keyOf(new Date()).slice(0, 7) ? keyOf(new Date()) : IRI.月 + "-01"; } iriRender(); iriLoad(); return; }
  if (d.act === "openDay") { const k = IRI.日; iriGo(() => { S.dirty = false; S.tab = "kihon"; S.rec = { ...blank(), 日付: k }; openDaySite(d.v); }); return; }
  if (d.new) { const k = IRI.日; iriGo(() => { S.rec = { ...blank(), 日付: k }; S.editing = true; S.beforeEdit = structuredClone(S.rec); S.dirty = false; S.tab = "kihon"; render(); lockTake(""); }); }
});
document.getElementById("iri").addEventListener("change", e => { if (e.target.id !== "iWho") return; IRI.who = e.target.value; if (!S.me) { 私にする(IRI.who); try { localStorage.setItem(IKEY, IRI.who); } catch (x) { } } iriRender(); });
