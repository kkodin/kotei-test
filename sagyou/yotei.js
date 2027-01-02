"use strict";
/* 全体工程表と自社機械稼働表の予定を読む（作業日報の「予定を取り込む」。2027-01-01 利用者）。読むだけで、工程表・稼働表には書かない。
   決まり（土日・祝日・休み・出勤）は作業報告カレンダー（日報VrNNN\web\app.js）と同じ。そちらを直したらここも直す */
const YOTEI = (() => {
const S = { K: { sites: [], rest: [] }, kikai: null };
const pad2 = n => String(n).padStart(2, "0"), dateOf = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10));
const dayAdd = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); };
const NK = new Map(), nk = s => { s = String(s ?? ""); let v = NK.get(s); if (v === undefined) { if (NK.size > 50000) NK.clear(); NK.set(s, v = nk0(s)); } return v; };   // 1年分を見るので、一度直した名前は覚えておく
const nk0 = s => String(s ?? "").normalize("NFKC").replace(/株式会社|\(株\)|有限会社|\(有\)|合同会社|\(同\)/g, "").replace(/[\s　・]/g, "").toLowerCase();
const JP_HOL = {};
const dow = k => dateOf(k).getDay();
function jpHolidays(y) {
  if (JP_HOL[y]) return JP_HOL[y];
  const h = {}, k = (m, d) => y + "-" + pad2(m) + "-" + pad2(d);
  const nthMon = (m, n) => { const w = new Date(y, m - 1, 1).getDay(); return 1 + ((8 - w) % 7) + (n - 1) * 7; };
  const add = (m, d, nm) => { h[k(m, d)] = nm; };
  add(1, 1, "元日"); add(1, nthMon(1, 2), "成人の日"); add(2, 11, "建国記念の日");
  if (y >= 2020) add(2, 23, "天皇誕生日");
  add(3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)), "春分の日");
  add(4, 29, "昭和の日"); add(5, 3, "憲法記念日"); add(5, 4, "みどりの日"); add(5, 5, "こどもの日");
  add(7, nthMon(7, 3), "海の日"); add(8, 11, "山の日"); add(10, nthMon(10, 2), "スポーツの日");
  add(9, nthMon(9, 3), "敬老の日");
  add(9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)), "秋分の日");
  add(11, 3, "文化の日"); add(11, 23, "勤労感謝の日");
  Object.keys(h).forEach(x => { const n = dayAdd(x, 2), mid = dayAdd(x, 1);
    if (h[n] && !h[mid] && dow(mid) !== 0 && mid.slice(0, 4) === String(y)) h[mid] = "国民の休日"; });
  Object.keys(h).sort().forEach(x => { if (dow(x) !== 0) return; let n = dayAdd(x, 1); while (h[n]) n = dayAdd(n, 1); if (n.slice(0, 4) === String(y)) h[n] = "振替休日"; });
  return JP_HOL[y] = h;
}
const holidayOf = k => jpHolidays(+k.slice(0, 4))[k] || "";
function ruleWorks(ln, k) {
  if (holidayOf(k)) return ln.祝 === true;
  const w = dow(k);
  if (w === 0) return ln.日 === true;
  if (w === 6) return ln.土 !== false;
  return true;
}
function barWorks(ln, b, k) {
  if (S.K.rest.includes(k)) return false;
  if (b && (b.休み || []).includes(k)) return false;
  if (b && (b.出勤 || []).includes(k)) return true;
  return !!ln && ruleWorks(ln, k);
}
const laneKubun = ln => !ln ? "昼" : ln.区分 || (/夜/.test(ln.名前 || "") ? "夜" : "昼");
const laneWork = ln => !ln ? "" : ln.区分 ? (ln.名前 || "") : String(ln.名前 || "").replace(/昼間|夜間/g, "").trim();
// 行先（名前・コード）→ 全体工程表の現場
function koteiSite(place, code) {
  const n = nk(place);
  return S.K.sites.find(s => code && s.コード && String(s.コード) === String(code)) ||
    S.K.sites.find(s => n && (nk(s.名前) === n || nk(s.略称) === n)) || null;
}
// その日の予定（段の作業名：バーの作業（夜）／外注 業者）
function planLines(place, code, k) {
  const s = koteiSite(place, code), out = [];
  if (!s) return out;
  for (const ln of s.段 || []) for (const b of (s.バー || []).filter(b => b.段 === ln.id && b.開始 <= k && b.終了 >= k && barWorks(ln, b, k))) {
    const w = laneWork(ln), a = b.作業 || "";
    let t = w && a && w !== a ? `${w}：${a}` : (w || a);
    if (laneKubun(ln) === "夜") t += "（夜）";
    if (ln.種別 === "外注") t += `　外注 ${ln.業者 || ""}`;
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}
// その日に動く、工程表の外注の段の業者（人数は工程表に無いので空）
function planGai(place, code, k) {
  const s = koteiSite(place, code), out = [];
  if (!s) return out;
  for (const ln of s.段 || []) if (ln.種別 === "外注" && ln.業者 && !out.some(g => g.業者 === ln.業者) &&
    (s.バー || []).some(b => b.段 === ln.id && b.開始 <= k && b.終了 >= k && barWorks(ln, b, k))) out.push({ 業者: ln.業者, 人数: "" });
  return out;
}
const machName = mc => mc.名前 + (mc.規格 ? " " + mc.規格 : "");
const kikaiNames = (place, code) => { const ks = koteiSite(place, code); return [place, ks && ks.名前, ks && ks.略称].filter(Boolean).map(nk); };
// その日、この現場に予約してある自社の機械（仮は入れない）
function planKikai(place, code, k) {
  if (!S.kikai) return [];
  const names = kikaiNames(place, code), out = [];
  (S.kikai.予約 || []).forEach(y => { if (y.状態 === "仮" || !names.includes(nk(y.現場)) || !kikaiWorks(y, k)) return;
    const mc = (S.kikai.機械 || []).find(x => x.id === y.機械); if (mc && !out.includes(machName(mc))) out.push(machName(mc)); });
  return out;
}
// 自社機械稼働表の予約がその日に使うか（自社機械稼働表と同じ）
function kikaiWorks(r, k) {
  if (k < r.開始 || k > r.終了) return false;
  if ((r.未使用 || []).includes(k)) return false;
  if ((r.出勤 || []).includes(k)) return true;
  if ((r.休み || []).includes(k)) return false;
  if (holidayOf(k)) return !!(r.祝 ?? r.日祝);   /* 2026-12-08 日と祝を分けた（祝日は曜日によらず 祝。前の予約は 日祝 を両方に） */
  if (dow(k) === 0) return !!(r.日 ?? r.日祝);
  if (dow(k) === 6) return !!r.土;
  return true;
}

const machOf = nm => { const m = ((S.kikai || {}).機械 || []).find(x => machName(x) === nm); return m ? { 名: m.名前, 規格: m.規格 || "" } : { 名: nm, 規格: "" }; };
/* その日に予定のある現場 [{ 名前, コード, 作業:[], 外注:[], 機械:[{名,規格}] }] */
function all(k) {
  const out = S.K.sites.map(s => ({ 名前: s.略称 || s.名前, 別: [s.名前, s.略称].filter(Boolean), コード: s.コード || "", 作業: planLines(s.名前, s.コード, k), 外注: planGai(s.名前, s.コード, k).map(x => x.業者), 機械: planKikai(s.名前, s.コード, k).map(machOf) }));
  ((S.kikai || {}).予約 || []).forEach(y => { if (!y.現場 || y.状態 === "仮" || !kikaiWorks(y, k) || koteiSite(y.現場, "") || out.some(o => nk(o.名前) === nk(y.現場))) return; out.push({ 名前: y.現場, 別: [y.現場], コード: "", 作業: [], 外注: [], 機械: planKikai(y.現場, "", k).map(machOf) }); });
  return out.filter(o => o.作業.length || o.外注.length || o.機械.length);
}
/* その日に予約してある自社の機械（仮は除く）。此＝その現場の予約。「予定を足す」の窓が使う */
const 予約 = (名前, コード, k) => { const N = kikaiNames(名前, コード), M = new Map(((S.kikai || {}).機械 || []).map(m => [m.id, m])); return ((S.kikai || {}).予約 || []).filter(y => y.状態 !== "仮" && M.has(y.機械) && kikaiWorks(y, k)).map(y => ({ 機: M.get(y.機械), 現場: y.現場, 区分: y.区分 || "昼", 台数: Number(y.台数) || 1, 此: N.includes(nk(y.現場)) || N.includes(nk(NAOSU.替("現場", y.現場))) })); };
return { S, all, nk, 予約, 機械名: () => ((S.kikai || {}).機械 || []).filter(m => !m.使わない && !(S.機消 && S.機消.has(String(m.id)))) };
})();
