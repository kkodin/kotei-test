"use strict";
/* 作業日報（2027-01-01 利用者：作業日報と常用日報の入り口を分ける）。画面は「普通の日報の試作」（2026-12-31 に利用者の Excel「工事日誌」の用紙の形で作ったもの）から。
   読む＝onedrive.js、書く＝kaku.js、工程と機械の予定＝yotei.js。この端末だけに残す日報は無い。
   日報は書く人ごとに1冊（日報[書いた人][日]）。1日に複数の現場を書ける（班ごとに現場を持つ）。現場・業者の集計は全員の日報から作る。
   画面の中の形：日.下 の行（0名前 1始業 2終業 3工種 4残 5使用機材 6規格 7数量 12会社 13所有者 14昼夜 16班の番号 17リース№）、日.班 = [{id,現場,場所,工種,昼夜,始,終,予定,報告,手}]。
   手＝常用の印を手で決めたとき true／false、null＝現場の「常用の期間」に従う。 */
const $ = id => document.getElementById(id);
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

const MASTER = { [SELF]: [] };   // 会社 → [[名前, 職種]]。onedrive.js の 候補() が入れる
const P = (会社, 名前, 工種, 始 = "8:00", 終 = "17:00", 残 = "") => ({ 会社, 名前, 工種, 始, 終, 残 });
const K = (名, 規格 = "", 所有 = "", 数 = "1", リース = "") => ({ 名, 規格, 所有, 数, リース });
const G = (現場, 場所, 昼夜, 工種, 予定, 報告, 人, 機, 手 = null) => ({ 現場, 場所, 昼夜, 工種, 始: 昼夜 === "夜" ? "21:00" : "8:00", 終: 昼夜 === "夜" ? "5:00" : "17:00", 予定, 報告, 手, 人, 機 });
/* 作業員は会社ごと。g.人 は「会社の行、その下に名前の行…」の並び。会社の行＝名前が空（人数の指定なし）か「N名」（名前を書いていない残りの人数）。
   会社の人数＝名前の数＋N。4名と書いてから名前を1人ずつ足しても 4名のまま、4人を超えたら増える */
const isHead = p => !p.名前 || isNin(p.名前);
function norm(L, g) {   // 会社ごとにまとめ、会社の行が無ければ足す
  const out = [];
  L.forEach(p => { let q = [...out].reverse().find(x => x.h.会社 === p.会社);
    if (!isHead(p)) { if (!q) out.push(q = { h: P(p.会社, "", "", g.始, g.終), n: [] }); q.n.push(p); }
    else if (!q) out.push({ h: p, n: [] });
    else if (!p.名前) return;
    else if (!q.h.名前) Object.assign(q.h, p);
    else if (["工種", "始", "終", "残"].every(f => q.h[f] === p[f])) q.h.名前 = ninOf(q.h.名前) + ninOf(p.名前) + "名";
    else out.push({ h: p, n: [] }); });
  return out.flatMap(x => [x.h, ...x.n]);
}
const coms = g => { const out = []; g.人.forEach(p => isHead(p) ? out.push({ h: p, n: [] }) : out[out.length - 1].n.push(p)); return out.map(x => ({ ...x, 計: ninOf(x.h.名前) + x.n.length })); };
const comOf = (g, h) => coms(g).find(x => x.h === h);
function setUn(g, h, n) { if (!h.名前) { h.始 = g.始; h.終 = g.終; } h.名前 = n > 0 ? n + "名" : ""; if (n <= 0) h.残 = ""; }   // 名前を書いていない残りの人数
function setTotal(g, h, n) { const k = comOf(g, h).n.length; if (n && n < k) { toast(`名前が ${k}人書いてあります。減らすときは名前を消してください`); return false; } setUn(g, h, n - k); return true; }
function 寄せ(g, h) {   // A・B に分かれた行を、h の1行と内訳（区）にする
  const x = 表の(g, h), q = { A: x.内.A + 名区(x, "A"), B: x.内.B + 名区(x, "B") }, un = x.頭.reduce((a, y) => a + ninOf(y.名前), 0), at = g.人.indexOf(x.頭[0]), { 始, 終, 残 } = x.h;
  g.人 = g.人.filter(p => !x.頭.includes(p) && !x.n.includes(p)); Object.assign(h, { 名前: un ? un + "名" : "", 工種: "誘導員", 始, 終, 残 }); g.人.splice(at, 0, h, ...x.n); 区入れ(g, h.会社, q.A, q.B);
}
function addName(g, h, v) {
  const H = 仲(g, h); if (H.length > 1) { const k = 誘区(findHito(v)?.[2] || ""); const 実 = H.filter(x => x.名前), t = 実.find(x => 誘区(x.工種) === k) || (実.length === 1 && 実[0]); if (t) h = t; else if (実.length) 寄せ(g, h); }   // まとめた行に名前を足すときは、その人の職種の分から1人減らす。A・B の分からない人なら、内訳を 区 に移す（勝手に A の人にしない）
  const un = ninOf(h.名前), hit = findHito(v), ok = hit && hit[0] === h.会社, p = P(h.会社, ok ? hit[1] : v, (ok && hit[2]) || (un ? h.工種 : ""), un ? h.始 : g.始, un ? h.終 : g.終, un ? h.残 : "");
  g.人.splice(g.人.indexOf(h) + comOf(g, h).n.length + 1, 0, p); if (un) setUn(g, h, un - 1); return p;
}
function delName(g, p) { const h = coms(g).find(x => x.n.includes(p)).h, un = ninOf(h.名前), H = 仲(g, h); g.人.splice(g.人.indexOf(p), 1);
  if (H.length > 1) { const 実 = H.filter(x => x.名前); if (!実.length) return; const k = 誘区(p.工種), t = 実.find(x => 誘区(x.工種) === k); if (t) return setUn(g, t, ninOf(t.名前) + 1); g.人.splice(g.人.indexOf(h) + comOf(g, h).n.length + 1, 0, P(h.会社, "1名", p.工種, 実[0].始, 実[0].終, 実[0].残)); return; }   // 消した人の区分（A・B）の人数へ戻す
  if (un) setUn(g, h, un + 1); }
function delCom(g, h) { g.人.splice(g.人.indexOf(h), comOf(g, h).n.length + 1); }
function comFor(g, c) { let x = coms(g).filter(x => x.h.会社 === c).pop(); if (x) return x.h; const h = P(c, "", "", g.始, g.終); g.人.push(h); return h; }
function readC(v) {   // 「甲野興業」「甲野興業(4)」「甲野興業 誘導員 4名」「4」を、会社・職種・人数に分ける
  v = v.normalize("NFKC").replace(/\s+/g, " ").trim(); const m = v.match(/^(.*?)[\s(]*(\d+)(?:\.0)?\s*[名人]?\s*\)?$/), w = (m ? m[1] : v).split(" ").filter(Boolean);
  return { 会社: w.filter(x => !KOU.includes(x)).join(" "), 工種: w.find(x => KOU.includes(x)) || "", 数: m ? +m[2] : null };
}
/* 誘導員の A・B の内訳（2027-01-02 利用者の指示）：だれが A・B か分からないとき、会社の人数の欄に「A1 B5」「B5」と書く。名前には付けず、作業の 区 ＝ { 会社: { A, B } } に持つ。
   A・B のほかにも人がいるときは「6 B5」＝全部で6人、うち B が5人 */
const 読AB = v => { const o = { A: 0, B: 0 }; let 有 = false; const 残 = String(v).normalize("NFKC").toUpperCase().replace(/(?<![A-Z])([AB])\s*(\d+)\s*[名人]?/g, (m, k, n) => { o[k] += +n; 有 = true; return " "; }); return 有 ? { ...o, 残: 残.replace(/[()、,・]/g, " ").trim() } : null; };
const 誘会 = (g, c) => is誘業(c) || g.人.some(p => p.会社 === c && /誘導員/.test(p.工種));
const 区の = (g, x) => { const q = g.区?.[x.h.会社]; return q && coms(g).find(y => y.h.会社 === x.h.会社).h === x.h ? q : null; };
const 区字 = q => [q.A ? "A" + q.A : "", q.B ? "B" + q.B : ""].filter(Boolean).join(" ");
/* 用紙に出す会社の並び（2027-01-02 利用者の指示：誘導員の会社の1行に「誘導員A 1　誘導員B 4」）。誘導員の会社で、人数だけの行が A・B などに分かれていても、時間が同じなら1行にまとめて見せる。
   日報の中身は分けたまま（集計・常用日報はそのまま）。まとめた行は 頭＝元の会社の行ぜんぶ、内＝名前を書いていない A・B の人数。h は、そのうち人数のある最初の行 */
function 表(g) {
  const L = coms(g), 済 = new Set(), out = [];
  L.forEach(x => { const c = x.h.会社; if (済.has(c)) return; const S = L.filter(y => y.h.会社 === c), H = S.map(y => y.h), 実 = H.filter(h => h.名前), 種 = 実.map(h => 誘区(h.工種));
    if (!c || S.length < 2 || !is誘業(c) || g.区?.[c] || (実.length && !種.some(k => k)) || new Set(種).size < 種.length || 実.some((h, i) => (!種[i] && !/^(誘導員)?$/.test(h.工種 || "")) || ["始", "終", "残"].some(f => (h[f] || "") !== (実[0][f] || "")))) { out.push(x); return; }
    const 数 = k => ninOf(実.find(h => 誘区(h.工種) === k)?.名前); 済.add(c); out.push({ h: 実[0] || H[0], n: S.flatMap(y => y.n), 計: S.reduce((a, y) => a + y.計, 0), 頭: H, 内: { A: 数("A"), B: 数("B") } }); });
  return out;
}
const 表の = (g, h) => 表(g).find(x => x.h === h || x.頭?.includes(h)) || comOf(g, h), 仲 = (g, h) => 表の(g, h)?.頭 || [h];
const 名区 = (x, k) => x.n.filter(p => 誘区(p.工種) === k).length, 残種 = x => x.頭.find(h => h.名前 && !誘区(h.工種))?.工種 || "";
const 改社 = (g, h, c) => 仲(g, h).map(q => comOf(g, q)).forEach(x => [x.h, ...x.n].forEach(p => { p.会社 = c; })), 消社 = (g, h) => 仲(g, h).forEach(q => delCom(g, q));
function 人数だけ(g, h, n) {   // 人数の欄に数だけを書いた。A・B の内訳はそのまま残し、増えた分は区分なしにする
  const x = 表の(g, h), c = h.会社, 区 = x.頭 ? null : 区の(g, x);
  if (x.頭) { const m = n ? put誘(g, x.h, c, n, x.内.A, x.内.B, 残種(x)) : put誘(g, x.h, c, x.n.length, 0, 0, ""); if (m) toast(m); return !m; }
  if (区 && n) { if (n < 区.A + 区.B) { toast("A と B の合計より少なくなっています。「A1 B5」のように書いてください"); return false; } return setTotal(g, h, n); }
  if (!setTotal(g, h, n)) return false; 区入れ(g, c, 0, 0); return true;
}
const 内札 = q => [q.A ? `誘導員A ${q.A}人` : "", q.B ? `誘導員B ${q.B}人` : ""].filter(Boolean).join("　");
function 内訳(g, x) {   // 会社の行に出す A・B の人数。名前の右の職種と、名前を書いていない人数から数える。だれが A・B か分からない日は 区 のとおり。無ければ null
  if (!誘会(g, x.h.会社)) return null; const q = 区の(g, x); if (q) return q; const 数 = k => 名区(x, k) + (x.頭 || [x.h]).reduce((a, h) => a + (誘区(h.工種) === k ? ninOf(h.名前) : 0), 0), o = { A: 数("A"), B: 数("B") }; return o.A + o.B ? o : null;
}
const 人数文 = (g, x) => { const q = x.内 ? { A: x.内.A + 名区(x, "A"), B: x.内.B + 名区(x, "B") } : 区の(g, x); return q ? (x.計 === q.A + q.B ? "" : x.計 + " ") + 区字(q) : x.計 ? String(x.計) : ""; };
function 区入れ(g, c, a, b) { const o = { ...(g.区 || {}) }; if (a || b) o[c] = { A: a, B: b }; else delete o[c]; if (Object.keys(o).length) g.区 = o; else delete g.区; }
function 区移(g, c, 先) { const q = g.区?.[c]; if (!q || c === 先) return; 区入れ(g, c, 0, 0); if (誘会(g, 先)) 区入れ(g, 先, q.A, q.B); }
function 人数入れ(g, h, q, 数) {   // q＝読AB の結果。数＝いっしょに書いてあった全部の人数
  const X = 表の(g, h); if (X?.頭) { const a = q.A - 名区(X, "A"), b = q.B - 名区(X, "B"), m = a < 0 || b < 0 ? "名前を書いてある人の A・B より少なくなっています" : put誘(g, X.h, h.会社, 数 ?? q.A + q.B + 名区(X, ""), a, b, 残種(X)); if (m) toast(m); return !m; }
  const L = coms(g).filter(x => x.h.会社 === h.会社), ab = q.A + q.B;
  if (["A", "B"].some(k => q[k] < L.reduce((a, x) => a + 名区(x, k), 0))) { toast("名前の右の職種と合いません。A・B は、名前の右の職種で直してください"); return false; } if (L.length === 1) { const k = L[0].n.length; setUn(g, h, Math.max(k, 数 ?? ab, ab) - k); } else if (ab > L.reduce((a, x) => a + x.計, 0)) { toast("A と B の合計が、この会社の人数より多くなっています"); return false; }
  if (L.length === 1) { const x = coms(g).find(y => y.h.会社 === h.会社), a = 名区(x, "A"), b = 名区(x, "B"); if (誘区(x.h.工種)) x.h.工種 = "誘導員"; if (q.A === a && q.B === b) { 区入れ(g, h.会社, 0, 0); return true; } }   // 名前の職種で足りているときは、内訳を別に持たない
  区入れ(g, h.会社, q.A, q.B); return true;
}
const listP = g => 表(g).filter(x => x.h.会社 || x.計).flatMap((x, i, L) => [[(x.h.会社 ? x.h.会社 + (x.h.工種 && L.filter(y => y.h.会社 === x.h.会社).length > 1 ? " " + x.h.工種 : "") : x.h.工種 || "（会社なし）") + "", x.h.名前 ? x.h : null, x.計 ? `${(q => q ? "誘導員 " + 区字(q).replace(/\d+/g, "$&人") + (q.A + q.B === x.計 ? "" : `　${x.計}人`) : x.計 + "人")(内訳(g, x))}` : ""], ...x.n.map(p => ["　" + p.名前, p])]);   // 印刷・ほかの人の分に出す並び ＝ [名前, 時間を出す人, 会社の人数]

/* 班ごとの形 ⇔ 保存の形（人と機材を同じ行に詰める） */
function pack(v) {
  const 下 = [];
  v.班.forEach(g => { const h = g.人.filter((p, i, L) => p.名前 || (p.会社 && !(L[i + 1] && !isHead(L[i + 1])))), m = g.機.filter(k => k.名);
    for (let i = 0; i < Math.max(h.length, m.length); i++) { const r = Array(18).fill(""), p = h[i], k = m[i];
      if (p) { r[0] = p.名前; r[1] = p.始; r[2] = p.終; r[3] = p.工種; r[4] = p.残; r[12] = p.会社; }
      if (k) { r[5] = k.名; r[6] = k.規格; r[7] = k.数; r[13] = k.所有; r[17] = k.リース || ""; }
      r[14] = g.昼夜; r[16] = g.id; 下.push(r); } });
  return { ...v, 班: v.班.map(({ 人, 機, ...g }) => g), 下 };
}
function unpack(d) {
  const { 下, ...v } = JSON.parse(JSON.stringify(d));
  v.班.forEach(g => { const R = 下.filter(r => r[16] === g.id);
    g.人 = R.filter(r => r[0] || r[12]).map(r => ({ 会社: r[12], 名前: r[0], 工種: r[3], 始: r[1], 終: r[2], 残: r[4] })); g.人 = norm(g.人, g);
    g.機 = R.filter(r => r[5]).map(r => ({ 名: r[5], 規格: r[6], 数: r[7], 所有: r[13], リース: r[17] || "" })); });
  return v;
}
let DB = { od: true, me: "", view: "f", day: new Date().toLocaleDateString("sv"), 日報: {}, 現場: [], 他現場: [], 配: {}, 手人工: {} };   // 中身は onedrive.js が入れる（入るまで ready が無い）
const 見 = () => !V?.書 || DB.view !== "f";   // 見るだけ（ほかの人の日報・現場別・集計）
let V = null, undo = [], redo = [];
const siteOf = id => DB.現場.find(s => s.id === id) || (DB.他現場 || []).find(s => s.id === id) || (/^h:/.test(id) ? { id, 名前: id.slice(2), 期間: [] } : { id: "", 名前: "", 期間: [] });   // h:＝配置表だけにある現場
const mine = () => DB.日報[DB.me] ||= {};
/* 記入者別に出すのは自分の作業だけ（2027-01-01 利用者「自分の日報を見ているのに、ほかの人が担当の現場が出てくる」）。自分の名前が無く、担当でもなく、配置表でも行っておらず、この画面で作ったのでもない作業は出さない。
   記録は消さず、現場別・集計には今までどおり入る */
const 他人の = (g, w, k) => !g.自作 && !g.作成 && !g.人.some(p => p.名前 === w) && !OD.受持(g.現場, w) && !(DB.配?.[k]?.場 || []).some(r => r.id === g.現場 && (r.担 === w || r.人.includes(w)));
const 分 = new WeakMap();
function 自分の(k) {   // 自分の日報の1日分 → { 自: 出す班だけの日報（無ければ null）, 他: 出さない現場 }
  const d = mine()[k]; if (!d) return { 自: null, 他: [] }; const c = 分.get(d); if (c && c.配 === DB.配 && c.me === DB.me) return c;
  const X = unpack(d).班.filter(g => 他人の(g, DB.me, k)), ng = new Set(X.map(g => g.id)), 班 = d.班.filter(g => !ng.has(g.id)), o = { 配: DB.配, me: DB.me, 自: !ng.size ? d : 班.length ? { ...d, 班, 下: d.下.filter(r => !ng.has(r[16])) } : null, 他: [...new Set(X.map(g => g.現場))] }; 分.set(d, o); return o;
}
const 自日 = () => Object.fromEntries(Object.keys(mine()).map(k => [k, 自分の(k).自]).filter(x => x[1]));
const inKikan = (s, k) => s.期間.some(t => t.から && t.から <= k && (!t.まで || k <= t.まで));
const isJou = (g, k = DB.day) => g.手 == null ? !!siteOf(g.現場).常 : g.手;
const newG = (sh = "昼") => ({ id: Math.max(0, ...V.班.map(g => g.id)) + 1, ...G(V.班.length ? V.班[V.班.length - 1].現場 : lastSite(), "", sh, "", "", "", [], []), rid: KAKU.uid(), 人: [P(SELF, "", "", ...(sh === "夜" ? ["21:00", "5:00"] : [])), P(SELF, DB.me, "", ...(sh === "夜" ? ["21:00", "5:00"] : []))] });
function lastSite() { const M = 自日(), k = Object.keys(M).filter(x => x < DB.day).sort().pop(); return k ? M[k].班[0]?.現場 || "" : ""; }   // 前に書いた現場から始める
/* 自分の日報が無い日に、ほかの人の日報に名前があれば、その分を出す（2027-01-01 利用者の指示。OneDrive の日報だけ。見るだけで、集計には足さない＝書いた人の分でもう数えている） */
const 名日 = new WeakMap();
function named() {
  if (!DB.od) return {}; let C = 名日.get(DB.日報); if (!C) 名日.set(DB.日報, C = {}); if (C[DB.me]) return C[DB.me];
  const o = {}, M = 自日(), T = {}; Object.entries(DB.日報).forEach(([w, D]) => { if (w !== DB.me) Object.entries(D).forEach(([k, d]) => { if (!M[k] && d.下.some(r => r[0] === DB.me)) unpack(d).班.forEach(g => { if (g.人.some(p => p.名前 === DB.me)) (T[k] ||= []).push({ ...g, 書: w }); }); }); });
  Object.entries(T).forEach(([k, L]) => { const 班 = [...new Set(L.map(g => g.現場))].flatMap(id => { const A = L.filter(g => g.現場 === id), B = A.filter(g => !g.影); return odMerge(B.length ? B : A); });   // 用紙のある現場は用紙のほうを出す
    班.forEach((g, i) => { g.id = i + 1; }); o[k] = pack({ 天気: "", 班, 名: [...new Set(班.flatMap(書いた))] }); });
  Object.entries(DB.配 || {}).forEach(([k, H]) => { if (M[k] || o[k]) return; const me = DB.me, L = H.場.filter(r => r.人.includes(me) || (r.担 === me && r.行)), 班 = [...new Set(L.map(r => r.id))].flatMap(id => 配班(id, k, L.filter(r => r.id === id), true));
    H.他.filter(r => r.人.includes(me)).forEach(r => 班.push({ ...配G(r.種 ? { ...r, 内容: r.種[me] || "休み" } : r, r.全 ? r.人 : [me]), 札: "配置表" })); if (!班.length) return; 班.forEach((g, i) => { g.id = i + 1; }); o[k] = pack({ 天気: "", 班, 名: ["配置表"], 配: true }); });
  return C[DB.me] = o;
}
/* 配置表（読むだけ）。担当の名前が黄色＝その現場に行った。黄色でない現場は、担当の現場として行った人と作業内容だけを出し、担当の名前は載せない（2027-01-01 利用者の決まり） */
const 配G = (r, 人) => { const g = G(r.id, "", r.昼夜 || "昼", "", "", r.内容 || "", [], []); g.始 = g.終 = ""; g.人 = norm([...人.map(n => P(SELF, n, "", "", "")), ...(r.外 || []).map(([c, n]) => P(c, n ? n + "名" : "", "", "", ""))], g); return g; };
function 配班(id, k, rows, 行) {   // 1つの現場の、その日に行った人と作業内容。日報があれば日報、無ければ配置表から
  const me = DB.me, L = onSite(id, k), gs = L.length ? L.map(g => ({ ...g, 札: 書いた(g).join("、") + " の日報" })) : rows.map(r => ({ ...配G(r, r.人), 札: "配置表" }));
  gs.forEach(g => { g.人 = norm(g.人.filter(p => p.名前 !== me), g); }); if (行 && gs.length) gs[0].人 = norm([P(SELF, me, "", gs[0].始, gs[0].終), ...gs[0].人], gs[0]); return gs;
}
function fold(v) {   // 同じ現場・同じ昼夜を用紙と工事日報の両方に書いた日は、用紙に無い文・人・機材だけを用紙に足して1つにする
  const z = t => String(t || "").normalize("NFKC").replace(/\s/g, "");
  v.班 = v.班.filter(g => { const o = g.添 && v.班.find(x => x.詳 && x.現場 === g.現場 && x.昼夜 === g.昼夜); if (!o) return true;
    const T = z(o.予定 + o.報告); ["予定", "報告"].forEach(f => { const A = g[f].split("\n").filter(l => l.trim() && !T.includes(z(l))); if (A.length) o[f] = [o[f], ...A].filter(Boolean).join("\n"); });
    g.人.forEach(p => { if (p.名前 && !o.人.some(q => q.会社 === p.会社 && (isNin(p.名前) ? q.名前 : q.名前 === p.名前))) o.人.push(p); }); o.人 = norm(o.人, o);
    g.機.forEach(m => { if (m.名 && !o.機.some(q => z(q.名) === z(m.名))) o.機.push(m); }); return false; }); return v;
}
/* 担当の現場は、その日に動いていたときだけ出す。配置表には動いていない現場の行も担当の名前付きで残っている（作業員・外注・作業内容が無く、担当も黄色でない行。2027-01-02 利用者の指示）。配置表では空でも、ほかの人の日報に作業が書いてあれば動いていたとみる（内勤・休工だけなら動いていない） */
const 動 = (r, k) => r.行 || r.人.length > 0 || r.外.length > 0 || !!r.内容 || onSite(r.id, k).some(g => (g.予定 + "\n" + g.報告).split("\n").some(t => t.trim() && !/^(内勤|休工|休み)$/.test(t.trim()))), 担日 = k => !!DB.配?.[k]?.場.some(r => r.担 === DB.me && 動(r, k));
/* 配置表で、行った（名前がある・担当が黄色）現場と、担当の現場。自分の日報にまだ無いものだけ。参＝まだ日報に入っていない */
function 参班(k, at) {
  const me = DB.me, L = (DB.配?.[k]?.場 || []).filter(r => ((r.担 === me && 動(r, k)) || r.人.includes(me)) && !at.has(r.id));
  return [...new Set(L.map(r => r.id))].flatMap(id => { const R = L.filter(r => r.id === id), 行 = R.some(r => r.人.includes(me) || (r.担 === me && r.行)); return 配班(id, k, R, 行).map(g => ({ ...g, 担: !行, 参: true })); });
}
function dayV(k) {   // 記入者別の1日分：自分の日報（無ければ、ほかの人の日報・配置表にある自分の行先）＋ 配置表で行った現場・担当の現場
  const { 自: M, 他 } = 自分の(k), N = !M && named()[k], v = M ? fold(unpack(M)) : N ? unpack(N) : { 天気: "", 班: [] };
  v.班.push(...参班(k, new Set(v.班.map(g => g.現場)))); v.班.forEach((g, i) => { g.id = i + 1; }); v.他 = 他.filter(id => !v.班.some(g => g.現場 === id)); return v;
}
/* 書ける日：自分の日報の下に、配置表・ほかの人の日報にある自分の行先を出す。まだ日報ではなく、直すか「日報に入れる」を押すと自分の日報になる（利用者：配置表から取り込まれた情報が出ていたのに、これには無い） */
const 印 = g => JSON.stringify([g.現場, g.場所, g.昼夜, g.工種, g.始, g.終, g.予定, g.報告, g.手, g.人, g.機, g.区 || 0]);
function 書V(k) {
  const v = KAKU.open(k), N = !v.班.length && named()[k], L = N ? unpack(N).班.map(g => ({ ...g, 札: g.札 || 書いた(g).join("、") + " の日報" })) : [];
  const 有 = new Set([...v.班, ...L].map(g => g.現場)); if (mine()[k]) L.push(...unpack(mine()[k]).班.filter(g => g.別名 && !有.has(g.現場)).map(g => ({ ...g, 札: `「${g.別名}」の名前で書いた日報` })));   // 名字だけの名前で書いた分（別のファイル）
  L.push(...参班(k, new Set([...v.班, ...L].map(g => g.現場))));
  L.forEach(g => { const h = { id: v.班.length + 1, rid: KAKU.uid(), 現場: g.現場, 場所: g.場所, 昼夜: g.昼夜, 工種: g.工種, 始: g.始, 終: g.終, 予定: g.予定, 報告: g.報告, 手: null, 人: g.人, 機: g.機, 札: g.札, 担: !!g.担, ...(g.区 ? { 区: g.区 } : {}) };
    if (g.札 === "配置表" && !休組(g)) { h.予定 = h.報告; h.報告 = ""; } h.人 = norm(h.人, h); h.参 = 印(h); v.班.push(h); }); return v;
}
function 採る(g) {   // 自分の日報に入れる
  delete g.参; g.担 = false; g.札 = ""; if (休組(g)) return; const [a, b] = NIGHT[g.昼夜]; if (!g.始 && !g.終) { [g.始, g.終] = [a, b]; g.人.forEach(p => { if (!p.始 && !p.終) { p.始 = a; p.終 = b; } }); }
}
const 休組 = g => siteOf(g.現場).名前 === "休み";
function load() { if (!DB.ready) return; undo = []; redo = []; if (KAKU.can()) { V = 書V(DB.day); if (!V.班.length) V.班.push({ ...newG(), 現場: "" }); return; } V = dayV(DB.day); }   // OneDrive の日報が無い日は、何も書いていない用紙を出す
const gEdit = g => !!(g.場所 || g.工種 || g.予定 || g.報告 || g.機.some(k => k.名) || g.人.some(p => (p.会社 && p.会社 !== SELF) || (p.名前 && p.名前 !== DB.me)));   // 書き始めた作業か（自分の名前だけなら、まだ）
const gHas = g => !!(g.場所 || g.工種 || g.予定 || g.報告 || g.人.some(p => p.会社 || p.名前) || g.機.some(k => k.名));
function store() { if (DB.ready) OD.saveView(); }
function save() {
  if (見()) return; let 変 = false; V.班.forEach(g => { Object.keys(g.区 || {}).forEach(c => { if (!g.人.some(p => p.会社 === c)) 区入れ(g, c, 0, 0); }); if (g.参 && 印(g) !== g.参) { 採る(g); 変 = true; } }); KAKU.save(); const 実 = { ...V, 班: V.班.filter(g => !g.参) };
  const 旧 = mine()[DB.day], 番 = Math.max(0, ...V.班.map(g => g.id)); if (旧) unpack(旧).班.filter(g => !g.rid && 他人の(g, DB.me, DB.day)).forEach((g, i) => 実.班.push({ ...g, id: 番 + i + 1 }));   // 画面に出していない、ほかの人の現場の分も残す（消すと、読み直すまで集計から抜ける）
  if (実.天気 || 実.班.some(g => gEdit(g) || !g.rid)) mine()[DB.day] = pack(実); else delete mine()[DB.day]; 名日.delete(DB.日報); store(); if (変) document.querySelectorAll("tbody.han").forEach(later);
}
function mark() { if (見()) return; TORI.忘れる(); redo = []; undo.push(JSON.stringify(V)); if (undo.length > 60) undo.shift(); }
const onSite = (id, k) => { const L = Object.entries(DB.日報).flatMap(([w, D]) => D[k] && D[k].班.some(g => g.現場 === id && !g.影) ? unpack(D[k]).班.filter(g => g.現場 === id && !g.影 && gHas(g)).map(g => ({ ...抜く(g), 書: w })) : []); return DB.od ? odMerge(L) : L; };   // その現場の、その日の全員の分
const 抜く = g => { if (g.抜) g.人 = norm(g.人.filter(p => !g.抜.includes(p.名前)), g); return g; };
const 書いた = g => g.書々 || [g.書];
function odMerge(gs) {   // 同じ中身の作業が、一緒に行った全員のファイルに入っている → 1つにして、人は全員分を合わせる
  const m = new Map(); gs.forEach(g => { const k = [g.昼夜, g.場所, g.予定, g.報告].map(x => String(x || "").normalize("NFKC").replace(/\s/g, "")).join("|"), o = m.get(k); if (!o) { m.set(k, { ...g, 書々: [g.書] }); return; }
    o.書々.push(g.書); g.人.forEach(p => { if (!p.名前) return; const nin = isNin(p.名前), q = o.人.find(x => x.会社 === p.会社 && (nin ? isNin(x.名前) && x.工種 === p.工種 : x.名前 === p.名前)); if (!q) o.人.push(p); else if (nin && ninOf(p.名前) > ninOf(q.名前)) q.名前 = p.名前; });
    g.機.forEach(p => { if (!o.機.some(x => x.名 === p.名 && x.規格 === p.規格 && x.所有 === p.所有)) o.機.push(p); }); });
  return [...m.values()].map(g => ({ ...g, 人: norm(g.人, g) }));
}
function dayMap() {   // 日付のタブに印を付ける日。記入者別＝その人の日報、現場別＝その現場の全員の日報
  if (DB.view !== "j") return DB.od ? { ...named(), ...自日() } : mine(); const o = {}; Object.values(DB.日報).forEach(D => Object.entries(D).forEach(([k, d]) => { const L = d.班.filter(g => (DB.zen || g.現場 === DB.sid) && !g.影); if (L.length) (o[k] ||= { 班: [] }).班.push(...L); })); return o;
}
function nearDay(to, quiet) {   // to＝-1 前の日報、1 次の日報、0 いちばん近い日報
  const L = Object.keys(dayMap()).sort(), k = to > 0 ? L.find(x => x > DB.day) : L.filter(x => x < DB.day).pop() || (to ? "" : L[0]); if (!k) return toast(to > 0 ? "これより後の日報はありません" : "これより前の日報はありません");
  DB.day = k; if (!quiet) toast(`日報のある ${jp(k)} を開きました`);
}
let toastT; function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 3200); }

/* 人数と人工 */
const pkey = (p, sh) => [p.会社, z名(p.名前), sh].join("|");
function heads(gs) {   // 同じ人は昼夜ごとに1人。人数だけの行は足す。時刻の予定（用事）は集計と同じで数えない
  const seen = new Set(), n = { 昼: 0, 夜: 0 };
  gs.forEach(g => 休組(g) || g.用事 || g.人.forEach(p => { if (!p.名前) return; if (!isNin(p.名前)) { const k = pkey(p, g.昼夜); if (seen.has(k)) return; seen.add(k); } n[g.昼夜] += ninOf(p.名前); }));
  return n;
}
const headTxt = n => `${n.昼 + n.夜}名（昼${n.昼}・夜${n.夜}）`;
const span = p => { const a = toMin(p.始), b = toMin(p.終); return a == null || b == null ? null : [a, b <= a ? b + 1440 : b]; };
function hours(p, sh) {   // 働いた時間。昼は 12〜13 時の休みを引く。夜は 21〜5 の8時間をそのまま
  const s = span(p); if (!s) return null;
  const rest = sh === "昼" ? Math.max(0, Math.min(s[1], 780) - Math.max(s[0], 720)) : 0;
  return (s[1] - s[0] - rest) / 60;
}
function pick(gs) {   // 同じ日・同じ現場の、全員の班から、二重に数えない行だけを取り出す。名前は1人1回（残業の多い人の書いた分）。会社の人数は、書いた人のうち多いほう
  const m = new Map(), out = []; let two = 0;
  gs.forEach(g => g.用事 || g.人.forEach((p, i) => { if (!p.名前) return; const k = g.昼夜 + "|" + p.会社, o = m.get(k) || new Map(), w = o.get(g.書) || { 名: new Map(), 無: [], 無計: 0 }, x = { g, p, i, n: ninOf(p.名前) };
    if (isNin(p.名前)) { w.無.push(x); w.無計 += x.n; } else w.名.set(p.名前, [...(w.名.get(p.名前) || []), x]); o.set(g.書, w); m.set(k, o); }));
  m.forEach(o => { const W = [...o.values()], N = new Set(W.flatMap(w => [...w.名.keys()])), z = L => L.reduce((a, x) => a + (Number(han(x.p.残)) || 0), 0);
    N.forEach(n => out.push(...W.map(w => w.名.get(n)).filter(Boolean).reduce((a, b) => z(b) > z(a) ? b : a)));
    const tot = w => w.名.size + w.無計, T = W.reduce((a, b) => tot(b) > tot(a) || (tot(b) === tot(a) && b.無計 > a.無計) ? b : a); let u = Math.max(0, tot(T) - N.size);
    if (W.length > 1 && W.some(w => w.無計)) two++;
    T.無.forEach(x => { const n = Math.min(u, x.n); u -= n; if (n) out.push({ ...x, n }); }); });
  return { L: out, two };
}
function jouRows(gs, 手人工) {   // 渡した班を、人ごとに1行へ
  const m = new Map();
  pick(gs).L.forEach(({ g, p, i, n }) => {
    const nin = isNin(p.名前), k = nin ? pkey(p, g.昼夜) + "|" + g.書 + g.id + "|" + i : pkey(p, g.昼夜), o = m.get(k) || { k, ...p, 名前: nin ? n + "名" : p.名前, 昼夜: g.昼夜, 時: 0, 時間: [], 残計: 0, 未: false };
    const h = hours(p, g.昼夜); if (h == null) o.未 = true; else o.時 += h;
    o.時間.push(`${p.始}〜${p.終}`); o.残計 += Number(han(p.残)) || 0; m.set(k, o); });
  const co = [...new Set([...m.values()].map(o => o.会社))];
  return [...m.values()].sort((a, b) => co.indexOf(a.会社) - co.indexOf(b.会社)).map(o => { const auto = o.未 ? 1 : Math.min(1, Math.max(0, o.時) / 8), n = ninOf(o.名前), 初 = auto * n, 手 = 手人工[o.k]; return { ...o, 初, 人工: 手 ?? 初, 手: 手 != null }; });
}
function clashes() {   // 同じ人が同じ昼夜の2つの作業で時間が重なっている
  const seen = new Map(), out = [];
  V.班.forEach((g, gi) => g.担 || g.参 || g.用事 || g.人.forEach((p, pi) => { if (!p.名前 || isNin(p.名前)) return; const k = pkey(p, g.昼夜), L = seen.get(k) || [], b = span(p);
    L.forEach(q => { const a = span(q.p); if (a && b && Math.min(a[1] - a[0], b[1] - b[0]) <= 180) return; /* 3時間までの用事は、終日の作業の中にあってよい */ if (!a || !b || (a[0] < b[1] && b[0] < a[1])) out.push({ 名: p.名前, 前: q.gi, 後: gi, pa: q.pi, pb: pi }); });
    L.push({ p, gi, pi }); seen.set(k, L); }));
  return out;
}

/* 画面 */
const WD = "日月火水木金土", ROW = 26, LINES = 37;   // 37＝元の Excel の書く行（3〜39行）
const jp = k => { const d = new Date(k + "T00:00"); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`; };
const wa = k => { const d = new Date(k + "T00:00"); return `令和${d.getFullYear() - 2018}年${d.getMonth() + 1}月${d.getDate()}日(${WD[d.getDay()]})`; };
const KOU = ["世話役", "特殊運転手", "特殊作業員", "運転手", "作業員", "誘導員A", "誘導員B", "誘導員", "とび工", "溶接工"];
const addDay = (k, n) => { const d = new Date(k + "T00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const blankK = () => K("", "", "", "");
const findHito = n => Object.entries(MASTER).flatMap(([c, L]) => L.map(m => [c, ...m])).find(m => m[1].replace(/\s/g, "") === n.replace(/\s/g, ""));
const inp = (d, v, c, label, more = "") => `<input ${d} data-c="${c}" value="${esc(v)}" autocomplete="off" aria-label="${label}" ${more}>`;
const tmCell = (o, d, label, z) => `<div class="tm">${inp(d + "=始", o.始, "始", label + "の始まり", 'inputmode="numeric"')}～${inp(d + "=終", o.終, "終", label + "の終わり", 'inputmode="numeric"')}${z ? inp(d + "=残", o.残, "残", label + "の残業時間", 'class="z" inputmode="decimal" placeholder="残"') : ""}</div>`;
/* 1行分の欄。r＝班の中の行。左：工種と班の時間 → 会社（人数）→ その下に作業員名 → 次の名前を書く空き行 …… → 次の会社を書く空き行。右：0行目から機材 */
/* 何も予定のない日の用紙は、現場・昼夜・施工箇所だけを出す（2027-01-02 利用者の指示）。現場を選ぶと、自分の名前・時間・ほかの欄が出る */
const 空班 = g => !!g && !見() && !g.現場 && !g.参 && !g.担 && !g.詳 && !g.用紙 && !g.用事 && !gEdit({ ...g, 場所: "" });
/* 会社の名前が書いてある作業内容の行が、別の会社の行の横に並ばないようにする（2027-01-02 利用者の指示）。
   文は変えず、左の会社の行の前に空きの行を入れて、その会社の横（離れていれば、どの会社でもない空きの横）に来るようにする。印刷も同じ */
let 用幅 = 135; const 詰字 = v => String(v || "").normalize("NFKC").replace(/\s/g, "");
/* 予定と完了（2027-01-02 利用者の指示）。作業予定の右のボタンは、はじめ「予定」。押すと「完了」＝予定のとおり終わった。もう一度押すと「予定」に戻る。
   予定と違ったときは、予定の下の行に報告を書く。そのときも、もとの予定の行とボタンは「予定」のまま残る。
   新しい欄は作らず、完了＝報告に予定と同じ文が入っていること、とする（印刷・集計・常用日報はそのまま）。画面では同じ文を2回出さない */
const 済 = g => !!詰字(g.予定) && 詰字(g.予定) === 詰字(g.報告);
const 文面 = (g, f) => f === "報告" && 済(g) ? "" : g[f] || "";   // 用紙の欄に見せる文
function 文書き(g, f, v) { const s = 済(g); if (f === "報告" && s && !v.trim()) return; g[f] = v; if (f === "予定" && s) g.報告 = v; }   // 完了にした予定を直したら、報告も同じにする
const 予札 = g => { if (g.部 || !詰字(g.予定)) return ""; const s = 済(g), t = s ? "完了" : "予定"; return 見() ? `<span class="yk${s ? " ok" : ""}">${t}</span>` : `<button class="yk${s ? " ok" : ""}" data-yk title="${s ? "予定のとおり終わりました。押すと「予定」に戻ります" : "予定のとおり終わったら押してください。違ったときは、下の行に報告を書いてください"}">${t}</button>`; };
function 予換(g) {
  if (!済(g) && g.報告.trim()) return toast("下の行に報告が書いてあります。予定のとおりだったときは、報告を消してから押してください");
  mark(); g.報告 = 済(g) ? "" : g.予定; save(); render();
}
const 測 = document.createElement("div"); 測.style.cssText = "position:fixed;left:-9999px;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;line-height:26px"; const 測覚 = new Map();
function 折数(l, px) {   // 1つの文が、用紙で何行になるか
  if (!l) return 1; const k = [用幅, px, l].join("|"); let n = 測覚.get(k); if (n) return n;
  if (!測.isConnected) document.body.append(測); 測.style.width = 用幅 - 10 - (px === 12 ? 37 : 0) + "px"; 測.style.fontSize = px + "px"; 測.style.fontFamily = getComputedStyle(document.body).fontFamily; 測.textContent = l; n = Math.max(1, Math.round(測.offsetHeight / 26)); if (測覚.size > 3000) 測覚.clear(); 測覚.set(k, n); return n;
}
const 書社 = (g, l) => { const t = 詰字(l); return [...new Set(g.人.map(p => p.会社).filter(c => c && c !== SELF))].filter(c => t.includes(詰字(c))); };   // この文に名前が出てくる、この作業の会社
function 空き(塊, M) {   // 塊＝[{ 社, 長 }]、M＝何行目に → どの会社の文。戻り値＝塊ごとの、前に入れる空きの行数
  let r = 1; return 塊.map(({ 社, 長 }) => { if (!社 || 社 === SELF || !M.size) { r += 長; return 0; }
    const 良 = s => { for (let i = s; i < s + 長; i++) if (M.has(i) && !M.get(i).includes(社)) return false; return true; }; let s = r; while (!良(s)) s++;
    const 自 = [...M].filter(([, L]) => L.includes(社)).map(([i]) => i).filter(i => i >= s); if (自.length && 自[0] >= s + 長 && 自[0] - (s + 長) < 3 && 良(自[0] - 長 + 1)) s = 自[0] - 長 + 1;
    const n = s - r; r = s + 長; return n; });
}
function 文社(g) {   // 用紙の何行目に、どの会社の文があるか
  const M = new Map(), 入 = (t, y, px, 止) => String(t || "").split("\n").forEach(l => { const n = 折数(l, px), c = 書社(g, l); for (let i = 0; i < n; i++, y++) if (c.length && y < 止) M.set(y, c); }), y = 予行(g); 入(g.予定, 0, 12, y); 入(文面(g, "報告"), y, 13, 1e9); return M;
}
const desc = g => { if (空班(g)) return []; const B = 表(g).map(x => ({ 社: x.h.会社, 行: [{ t: "会", p: x.h }, ...(畳む(g, x) ? [] : [...x.n.map(p => ({ t: "名", p, h: x.h })), { t: "空", h: x.h }])] })), A = 空き(B.map(b => ({ 社: b.社, 長: b.行.length })), 文社(g)); return [{ t: "工" }, ...B.flatMap((b, i) => [...Array.from({ length: A[i] }, () => ({ t: "間" })), ...b.行]), { t: "新" }]; };
function 幅合せ() { const w = [...document.querySelectorAll("#body textarea[data-gf=報告]")].map(t => t.clientWidth).find(x => x); if (!w || w === 用幅) return; 用幅 = w; document.querySelectorAll("#body tbody.han").forEach(el => { if (!el._d) return; const y = 予行(V.班[+el.dataset.g]); el.querySelectorAll("[style*=--yl]").forEach(x => x.style.setProperty("--yl", y)); redraw(el); if (!el.hidden) fit(el); }); }   // 欄の幅で、文の折り返しが変わる
addEventListener("resize", () => { if ($("fill")) 幅合せ(); });
/* 外注の折りたたみ（2027-01-01 利用者の指示）。画面だけのことで、日報の中身・印刷・集計は変わらない。全＝いつもたたむ（この端末で覚える）、別＝全部とは逆にした会社 */
const 畳 = { 全: localStorage.getItem("sagyou_tatamu") === "1", 別: new Set() };
const 畳鍵 = (g, c) => [DB.view, DB.view === "j" ? DB.sid : DB.me, DB.day, g.id, c].join("|");
const 外名 = x => x.h.会社 && x.h.会社 !== SELF && x.n.length > 0;   // 自社と、名前の無い会社はたたまない
const 畳む = (g, x) => 外名(x) && 畳.全 !== 畳.別.has(畳鍵(g, x.h.会社));
function 畳める(g, c, v) { const k = 畳鍵(g, c); if (v === 畳.全) 畳.別.delete(k); else 畳.別.add(k); }
function leftCells(g, r, D = desc(g)) {
  const d = D[r], same = p => p.始 === g.始 && p.終 === g.終 ? "same" : ""; if (!d || d.t === "間") return ["", "", ""];
  if (d.t === "工") return [inp("data-gf=工種", g.工種, "人", "工種", 'class="kou" lang="ja" placeholder="工種"'), tmCell(g, "data-gf", "作業時間"), ""];
  const co = (v, n, 職 = "") => `${inp("data-ld=会", v, "人", "会社名", `class="co" ${/abk/.test(職) ? `style="min-width:${Math.min(v.length, 7) + 0.6}em"` : ""} lang="ja" placeholder="${d.t === "新" ? "＋ 次の業者名" : "会社名"}"`)}${職}<span class="nn">${inp("data-ld=数", n || "", "数", (v || "会社") + "の人数", `${誘会(g, v) ? `class="ab" title="A・B の人数だけ分かるときは「A1 B5」「B5」のように書けます"` : `inputmode="numeric"`} placeholder="人数"`)}${/[AB]/.test(n) ? "" : "<i>人</i>"}</span>`;
  if (d.t === "新") return [`<div class="who new">${co("", "")}</div>`, "", ""];
  if (d.t === "空") return [`<div class="who na">${inp("data-ld=名", "", "人", d.h.会社 + "の作業員名", 'lang="ja" placeholder="作業員名"')}</div>`, "", ""];
  const p = d.p; if (d.t === "名") return [`<div class="who na">${inp("data-ld=名", p.名前, "人", "作業員名", 'lang="ja"')}<button data-who title="会社・職種を直す">${esc(p.工種 || (見() ? "" : "職種"))}</button></div>`, tmCell(p, "data-ld", p.名前, true), same(p)];
  const x = 表の(g, p), 分 = 内訳(g, x), un = (x.頭 || [p]).reduce((a, h) => a + ninOf(h.名前), 0);
  const 閉 = 畳む(g, x), 矢 = 外名(x) ? `<button class="tata" data-tata tabindex="-1" aria-expanded="${!閉}" title="${閉 ? "押すと名前を出します：" + esc(x.n.map(q => q.名前).join("、")) : "押すと名前をたたみます"}">${閉 ? "▶" : "▼"}</button>` : "";
  return [`<div class="who">${矢}${co(p.会社, x.計 || "", 分 ? `<button data-who class="abk${分.A + 分.B === x.計 ? " zen" : ""}" title="全部で ${x.計}人。押すと A・B の人数を直せます">${内札(分).split("　").map(s => `<span>${s}</span>`).join(" ")}</button>` : un ? `<button data-who title="名前を書いていない ${un}名の職種を直す">${x.n.length ? `ほか${un}名 ` : ""}${esc(p.工種 || (見() ? "" : "職種"))}</button>` : "")}</div>`, un ? tmCell(p, "data-ld", `${p.会社}の${x.n.length ? "ほか" : ""}${un}名`, true) : "", un ? same(p) : ""];
}
function rightCells(g, r) {
  if (空班(g) || r > g.機.length) return ["", "", "", "", ""]; const k = g.機[r] || blankK(), n = !g.機[r];
  return [["名", "使用機材"], ["規格", "型式番号"], ["数", "台数"], ["リース", "リース№"], ["所有", "備考（リース会社等）"]].map(([f, t]) => n && f !== "名" ? "" : inp(`data-k="${r}" data-kf=${f}`, k[f], "機" + f, t, f === "数" ? 'inputmode="decimal"' : 'lang="ja"'));
}
const restRow = (g, r) => { const L = leftCells(g, r), R = rightCells(g, r); return `<td data-x="b">${L[0]}</td><td data-x="t" class="${L[2]}">${L[1]}</td>§<td class="gap"></td>${R.map((h, i) => `<td data-x="${i}" class="${i === 0 ? "l1" : i === 4 ? "r1" : i === 2 ? "n" : ""}">${h}</td>`).join("")}`; };
const 罫 = `<div class="kei" aria-hidden="true">${"<i></i>".repeat(90)}</div>`;   // 何行ぶんもつながった欄の横線。まわりのマスと同じ本物の罫線で引く（画面を縮めてもずれない）
const needRows = g => Math.max(4, desc(g).length, g.機.length + 1, 文面(g, "報告").split("\n").length + 1 + 予行(g));
const 予行 = g => (g.予定 || "").split("\n").reduce((a, l) => a + 折数(l, 12), 0);   // 予定が用紙で何行になるか（長ければ折り返す）
function render() {
  if (!DB.ready) return; if (DB.view !== "f" && OD.old) { OD.直す(); load(); }
  const ym0 = DB.day.slice(0, 7), 居 = Object.keys(DB.日報).filter(x => !OD.去(x, ym0));
  if (DB.view === "f" && OD.去(DB.me, ym0) && 居.length) { const w = DB.me; DB.me = 居.find(x => z名(x) === z名(KAKU.me())) || 居[0]; load(); store(); toast(`${w} さんは退社しているので、この月には出ません`); }
  document.body.classList.toggle("od", 見());
  const top = $("body").scrollTop, left = $("body").scrollLeft;
  $("me").innerHTML = 居.map(x => `<option value="${esc(x)}"${x === DB.me ? " selected" : ""}>${esc(x)}${DB.日報[x][DB.day] ? "　●" : ""}</option>`).join("");
  if (!siteOf(DB.sid || "").id) DB.sid = (DB.現場.find(s => onSite(s.id, DB.day).length) || DB.現場[0]).id;
  const at = new Set(Object.values(DB.日報).flatMap(D => D[DB.day] ? D[DB.day].班.map(g => g.現場) : [])); (DB.配?.[DB.day]?.場 || []).forEach(r => at.add(r.id));
  const 選 = L => L.map(s => `<option value="${esc(s.id)}"${s.id === DB.sid ? " selected" : ""}>${esc(s.名前)}${at.has(s.id) ? "　●" : ""}</option>`).join(""), 配だけ = [...new Set([...(DB.配?.[DB.day]?.場 || []).map(r => r.id), DB.sid])].filter(id => /^h:/.test(id)).map(siteOf);
  $("sid").innerHTML = 選(DB.現場) + (配だけ.length ? `<optgroup label="配置表だけにある現場">${選(配だけ)}</optgroup>` : "") + (DB.他現場.length ? `<optgroup label="日報がまだ無い現場">${選(DB.他現場)}</optgroup>` : "");
  document.querySelectorAll("[name=mi]").forEach(r => { r.checked = r.value === DB.view; }); $("lMe").hidden = DB.view !== "f"; $("lSid").hidden = DB.view !== "j";
  document.querySelectorAll("header [data-view]").forEach(b => b.setAttribute("aria-pressed", b.dataset.view === DB.view));
  renderDays();
  if (V?.本 && DB.view === "f") load(); 名札();
  if (DB.view === "j") renderJ(); else if (DB.view === "s") renderS(); else renderF();
  if (見()) { $("body").querySelectorAll("input,textarea").forEach(x => { x.readOnly = true; }); $("body").querySelectorAll("select:not(#meT)").forEach(x => { x.disabled = true; }); }   // 見るだけ
  $("body").scrollTop = top; $("body").scrollLeft = left;
}
const monthDays = ym => Array.from({ length: new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate() }, (_, i) => ym + "-" + pad(i + 1));
const wdCls = k => ["sun", "", "", "", "", "", "sat"][new Date(k + "T00:00").getDay()];
function renderDays() {   // 上＝年と月、下＝その月の日付のタブ（Excel のシートと同じ並び）
  const D = dayMap(), y = +DB.day.slice(0, 4), ym = DB.day.slice(0, 7), at = $("tabs").scrollLeft;
  $("months").innerHTML = `<button class="sub" data-year="-1" aria-label="前の年">◀</button><b>${y}年（令和${y - 2018}年）</b><button class="sub" data-year="1" aria-label="次の年">▶</button>` + Array.from({ length: 12 }, (_, i) => { const m = `${y}-${pad(i + 1)}`; return `<button class="m${Object.keys(D).some(k => k.startsWith(m)) ? " w" : ""}" data-mon="${m}" aria-pressed="${m === ym}">${i + 1}月</button>`; }).join("") + `<button class="sub" data-today>今日</button><span class="note">太字＝書いた月・日　下線（橙）＝常用</span>`;
  $("tabs").hidden = DB.view === "s";   // 集計は月の全部の日の数なので、日のタブは出さない（2027-01-02 利用者の指示）
  $("tabs").innerHTML = monthDays(ym).map(k => { const d = D[k], j = d && d.班.some(g => isJou(g, k)); return `<button data-day="${k}" class="d ${wdCls(k)}${d ? (d.名 ? " na" : " w") : ""}${j ? " j" : ""}" aria-pressed="${k === DB.day}">${+k.slice(8)}日(${WD[new Date(k + "T00:00").getDay()]})</button>`; }).join("");
  $("tabs").scrollLeft = at; const a = $("tabs").querySelector("[aria-pressed=true]"), T = $("tabs"); if (a && (a.offsetLeft < T.scrollLeft || a.offsetLeft + a.offsetWidth > T.scrollLeft + T.clientWidth)) T.scrollLeft = a.offsetLeft - T.clientWidth / 2;
}
/* 1日に作業がいくつもあるときの見せ方（2027-01-02 利用者の指示）。画面だけのことで、日報の中身・印刷・集計は変わらない。
   全＝全部つなげる（今までどおり）、現＝現場ごとに1ページ、畳＝たたんで1ページにまとめ、押した作業だけ開く。この端末で覚える。
   見せない作業も tbody.han は画面に持ったまま hidden にする（tbody の順番＝V.班 の順番を、ほかの所が当てにしている） */
const 面 = { 型: localStorage.getItem("sagyou_men") || "全", 鍵: "", 今: null, 開: new Set() };
const 面型 = () => DB.view === "f" && V.班.length > 1 ? 面.型 : "全", 場鍵 = g => g.現場 || "空" + g.id;
const 面々 = () => { const m = new Map(); V.班.forEach(g => { const k = 場鍵(g); if (!m.has(k)) m.set(k, []); m.get(k).push(g); }); return [...m.values()]; };   // 現場ごとの作業
function 面整() { const k = [DB.me, DB.day].join("|"); if (面.鍵 !== k) { 面.鍵 = k; 面.今 = null; 面.開.clear(); } if (!V.班.some(g => g.id === 面.今)) 面.今 = V.班[0]?.id; }
const 見班 = g => { const t = 面型(); return t === "全" || (t === "現" ? 場鍵(g) === 場鍵(V.班.find(x => x.id === 面.今) || V.班[0]) : 面.開.has(g.id)); };
function 見せ班(g) { if (!g) return; 面整(); 面.今 = g.id; 面.開.add(g.id); }   // 足した作業・飛んだ先の作業は、必ず見えるようにする
const 面印 = () => 面型() + V.班.map(g => 見班(g) ? 1 : 0).join("");
function 面帯() {
  const e = $("men"); if (!e) return; const t = 面型(); e.hidden = DB.view !== "f" || V.班.length < 2; if (e.hidden) { e.innerHTML = ""; return; }
  const 名 = L => { const s = siteOf(L[0].現場).名前 || "現場未選択", h = heads(L), n = h.昼 + h.夜; return `<b>${esc(s)}</b> ${[...new Set(L.map(g => g.用事 ? g.始 : g.昼夜))].join("・")}${n && !L.every(g => g.用事) ? `　${n}名` : ""}`; }, P0 = 面々(), at = P0.findIndex(L => L.some(見班));
  const h = `<span class="seg" role="group" aria-label="作業がいくつもある日の見せ方">${[["全", "全部つなげる"], ["現", "現場ごとに1ページ"], ["畳", "たたんで1ページ"]].map(([k, x]) => `<button data-men="${k}" aria-pressed="${k === t}">${x}</button>`).join("")}</span>` + (t === "現" ? `<span class="menP">${P0.map((L, i) => `<button class="sub" data-menp="${L[0].id}" aria-pressed="${i === at}">${i + 1}　${名(L)}</button>`).join("")}</span>` : t === "畳" ? `<button class="sub" data-mena>${V.班.every(見班) ? "全部たたむ" : "全部ひらく"}</button><span class="note">行を押すと、その作業だけ開きます</span>` : "");
  if (e._h !== h) { e.innerHTML = h; e._h = h; }
}
function 小札(g, gi, 行数) {   // たたんだ作業の1まとまり
  const 会 = 表(g).filter(x => x.h.会社 || x.計).map(x => `${x.h.会社 || "（会社なし）"}${x.計 ? ` ${x.計}` : ""}`).join("・"), 文 = (g.報告 || g.予定 || "").split("\n").filter(Boolean), 機 = g.機.filter(m => m.名).map(m => [m.名, m.規格, +m.数 > 1 ? m.数 + "台" : ""].filter(Boolean).join(" ")), 人 = coms(g).flatMap(x => x.n.map(p => p.名前)).join("、");
  const n = Math.max(2, Math.min(行数, Math.max(文.length, 機.length, 2))), d = (h, t = "") => `<div style="-webkit-line-clamp:${n}"${t ? ` title="${esc(t)}"` : ""}>${h}</div>`;
  return `<tbody class="mini${g.昼夜 === "夜" ? " yoru" : ""}" data-n="${n}"><tr data-hira="${g.id}" style="--n:${n}"><td class="tool"><span class="no">${g.用事 ? `予定 ${esc(g.始)}〜${esc(g.終)}` : `作業${gi + 1}`}</span><button data-hirab="${g.id}" aria-expanded="false">▶ ひらく</button></td><td class="l1">${d(`<b>${esc(siteOf(g.現場).名前 || "現場未選択")}</b>${g.場所 ? "<br>" + esc(g.場所) : ""}`)}</td><td>${d(`${g.工種 ? `<b>${esc(g.工種)}</b>　` : ""}${esc(会)}`, 人)}</td><td>${d(`${g.昼夜}　${esc(g.始)}～${esc(g.終)}`)}</td><td class="r1">${d(文.map(esc).join("<br>"), 文.join("\n"))}</td><td class="gap"></td><td class="l1 r1" colspan="5">${d(機.map(esc).join("<br>"), 機.join("\n"))}</td></tr></tbody>`;
}
function renderF() {
  面整(); const 型 = 面型(), 小 = 型 === "畳" ? Math.max(1, Math.floor((LINES - 2) / V.班.length)) : 0;
  $("info").innerHTML = `<button class="sub" data-step="-1" title="Alt+PageUp">◀ 前の日</button><button class="sub" data-step="1" title="Alt+PageDown">次の日 ▶</button><b id="nin"></b><button class="sub" id="bTata" hidden></button><span id="men" hidden></span>${TORI.前 && !見() ? `<span class="torik">${esc(TORI.前.文 || `${TORI.前.件}件を取り込みました`)} <button class="sub" id="bTorike">${esc(TORI.前.戻文 || "取り込みを取り消す")}</button></span>` : ""}<span class="right">${見() ? "" : `<button id="bYotei">予定を取り込む<span id="yotN"></span></button><button class="sub" id="bUndo">元に戻す</button><button class="sub" id="bYasu">休みにする</button>`}<button class="sub" id="bCopy">前の日報を写す</button><button class="sub noOd" data-hi1="写" title="カレンダーを2つ並べて、元の日と貼り付け先の日を選びます">日を選んでコピー</button><button class="sub noOd" data-hi1="消" title="カレンダーで日と現場を選んで消します">日を選んで消す</button><button class="sub" id="bPrint">この日を印刷</button><button class="sub" id="bPrintM">この月をまとめて印刷</button></span>`;
  $("body").innerHTML = `<div id="warn"></div><table class="nis"><colgroup><col style="width:112px"><col style="width:8%"><col style="width:16%"><col style="width:142px"><col><col style="width:12px"><col style="width:12%"><col style="width:9%"><col style="width:44px"><col style="width:7%"><col style="width:12%"></colgroup>
    <thead><tr class="ttl"><td class="tool"></td><td class="l1" colspan="2">${dayBtn(wa(DB.day))}</td><td><div style="display:flex;align-items:center">天候 ${見() ? `<span class="wxT">${esc(V.天気)}</span>` : `<button type="button" id="hWx" aria-label="天候 ${esc(V.天気 || "未記入")}" title="押すと天気を選ぶ窓が出ます（いくつでも・順番も変えられます）"><span>${esc(V.天気)}</span><i>▾</i></button>`}</div></td><td class="r1"><label style="display:flex;align-items:center;justify-content:flex-end">記入者 ${記入欄(記入(V))}</label></td><td class="gap"></td><td class="l1" colspan="4"></td><td class="r1" style="text-align:right">${dayBtn(wa(DB.day))}</td></tr>
    <tr class="col"><th class="tool"></th><th class="l1">施工箇所</th><th>工種・会社（人数）・作業員名</th><th>作業時間</th><th class="r1">作業内容</th><th class="gap"></th><th class="l1">使用機材</th><th>型式番号</th><th>台数</th><th>リース№</th><th class="r1">備考　リース会社等</th></tr></thead>
    ${V.班.map((g, i) => (型 === "畳" && !見班(g) ? 小札(g, i, 小) : "") + block(g, i)).join("")}<tbody class="fill" id="fill"></tbody></table><div id="others"></div>`;
  document.querySelectorAll("tbody.han").forEach(el => { keep(el); if (!el.hidden) fit(el); }); 幅合せ(); filler(); derive(); document.querySelectorAll("tbody.han:not([hidden])").forEach(平ら); XL.描く();
}
/* 日報が無い日も用紙は空のまま出し（2027-01-01 利用者の指示）、上の帯で知らせる */
/* 日報の上の「記入者」を押すと、記入者を選べる（2027-01-01 利用者の指示）。中身は右上の「記入者」の欄と同じ。見えている名前の上に、透明な選ぶ欄を重ねている。現場別で選んだときは、その人の記入者別の日報へ移る */
const 記入欄 = t => { const f = DB.view === "f"; return `<span class="kiS"><b>${esc(t)}</b><i>▾</i><select id="meT" aria-label="記入者を選ぶ" title="押すと記入者を選べます${f ? "" : "（その人の日報へ移ります）"}">${f ? "" : `<option value="" selected hidden></option>`}${[...$("me").options].map(o => `<option value="${esc(o.value)}"${f && o.value === DB.me ? " selected" : ""}>${esc(o.textContent)}</option>`).join("")}</select></span>`; };
const 記入 = v => v.配 ? "（配置表）" : !v.名 ? v.本 ? "" : DB.me : v.名[0] + (v.名.length > 1 ? ` ほか${v.名.length - 1}名` : "");   // 用紙の記入者。ほかの人の日報を出しているときは、書いた人
const none = t => `<b class="nai0">${t}はありません</b>${DB.od ? `<button class="sub" data-near="-1">◀ 前の日報へ</button><button class="sub" data-near="1">次の日報へ ▶</button>` : ""}`;
function block(g, gi) {
  const n = needRows(g);
  return `<tbody class="han${g.昼夜 === "夜" ? " yoru" : ""}${空班(g) ? ` kara${V.班.length === 1 ? " hito" : ""}` : ""}" data-g="${gi}"${見班(g) ? "" : " hidden"}>${Array.from({ length: n }, (_, r) => { const [a, b] = restRow(g, r).split("§"); return `<tr data-r="${r}">${r ? "" : `<td class="tool" rowspan="${n}"><span class="no">${g.用事 ? `予定 ${esc(g.始)}〜${esc(g.終)}` : `作業${gi + 1}`}</span>${面型() === "畳" ? `<button data-tojib="${g.id}" aria-expanded="true">▼ たたむ</button>` : ""}${g.担 || g.参 ? `<span class="kaki sanb"><b>${g.担 ? "担当の現場" : "行った現場"}</b><br>${esc(g.札)}から</span>${見() ? "" : `<button data-toru class="sanb" title="この中身を自分の日報に入れる">日報に入れる</button>`}` : V.名 || V.本 ? `<span class="kaki">${esc(g.札 || (g.無 ? "" : 書いた(g).join("、") + " の日報"))}</span>` : ""}<button class="jb" data-jou></button><button data-tasu title="次の業者名を書く欄へ移ります">＋業者</button><button data-pick>名簿</button><br><button data-up aria-label="上へ">↑</button><button data-dn aria-label="下へ">↓</button>${g.詳 || g.用紙 ? "" : `<button data-gdel title="この作業を消す">消す</button>`}${常札(g)}${直札(g)}${直印(g)}</td><td class="l1 big" rowspan="${n}"><select class="gen" data-gf="現場" aria-label="現場"${g.詳 || g.用紙 ? " disabled" : ""}><option value="">現場を選ぶ</option>${/^h:/.test(g.現場) ? `<option value="${esc(g.現場)}" selected>${esc(g.現場.slice(2))}</option>` : ""}${DB.現場.map(s => `<option value="${s.id}"${s.id === g.現場 ? " selected" : ""}>${esc(s.名前)}</option>`).join("")}${DB.他現場.length ? `<optgroup label="ほかの現場（現場一覧）">${DB.他現場.map(s => `<option value="${esc(s.id)}"${s.id === g.現場 ? " selected" : ""}>${esc(s.名前)}</option>`).join("")}</optgroup>` : ""}</select>${g.詳 || g.用紙 ? "" : `<span class="gbO"></span>`}<div class="swb"><span class="sw" role="group" aria-label="昼夜">${["昼", "夜"].map(v => `<button data-sh data-v="${v}" aria-pressed="${g.昼夜 === v}">${v}</button>`).join("")}</span></div><textarea class="nai" data-gf="場所" lang="ja" placeholder="施工箇所" aria-label="施工箇所">${esc(g.場所)}</textarea>${罫}</td>`}${a}${r ? "" : `<td class="r1 big" rowspan="${n}"><textarea class="yotei" data-gf="予定" lang="ja" style="--yl:${予行(g)}" placeholder="作業予定（印刷には出ません）" aria-label="作業予定"${g.部 ? " readonly" : ""}>${esc(g.予定)}</textarea>${予札(g)}${変札(g, gi)}<textarea class="nai" style="--yl:${予行(g)}" data-gf="報告" lang="ja" placeholder="${済(g) ? "変更があれば報告" : "作業内容"}" aria-label="作業内容">${esc(文面(g, "報告"))}</textarea>${罫}</td>`}${b}</tr>`; }).join("")}</tbody>`;
}
function keep(el) {   // どの行が、だれ（どの会社）の行かを覚えておく
  const g = V.班[+el.dataset.g]; el._d = desc(g); [...el.rows].forEach((tr, r) => { const L = leftCells(g, r, el._d); tr.querySelector('[data-x="b"]')._h = L[0]; tr.querySelector('[data-x="t"]')._h = L[1]; });
}
function redraw(el) {   // 会社・名前の行を並べ直す。変わった欄だけを作り直し、いま居る欄からは動かない
  const g = V.班[+el.dataset.g], D = desc(g), a = document.activeElement, f = el.contains(a) && a.dataset.ld, o = f && el._d[+a.closest("tr").dataset.r]; rows(el, D.length);
  [...el.rows].forEach((tr, r) => { const L = leftCells(g, r, D); ["b", "t"].forEach((x, i) => { const td = tr.querySelector(`[data-x="${x}"]`); if (td._h !== L[i]) { td.innerHTML = L[i]; td._h = L[i]; } else td.querySelectorAll("input").forEach(q => { if (q !== document.activeElement) q.value = q.getAttribute("value"); }); if (i) td.className = L[2]; }); });
  el._d = D; if (!o) return;
  const r = o.t === "新" && el._new ? D.findIndex(x => x.p === el._new) : D.findIndex(x => x.t === o.t && x.p === o.p && x.h === o.h), n = r >= 0 && el.rows[r].querySelector(`[data-ld=${f}]`); if (n && n !== document.activeElement) { n.focus(); n.select(); }
}
let wait = new Set(), held = false, gone = false;   // 並べ直しは、次の欄へ移り終わってから（ボタンを押している間は、離してから）
function flush() { const L = [...wait]; wait.clear(); L.forEach(el => { if (el.isConnected) redraw(el); el._new = null; }); if (L.length) XL.描く(); }
function later(el) { wait.add(el); if (!held) setTimeout(flush); }
addEventListener("pointerdown", () => { held = true; }, true);
["pointerup", "pointercancel"].forEach(n => addEventListener(n, () => { held = false; if (wait.size) setTimeout(flush); }, true));
function writeP(el, g, d, f, v) {   // 会社・人数・名前の欄。false＝何も変えなかった
  const c = readC(v), 会 = d.p?.会社 || d.h?.会社 || "", q = (f === "会" || f === "数" || d.t === "空") && 読AB(v);
  if (q) { const n = readC(q.残), 社 = f === "会" && n.会社 || 会;
    if (誘会(g, 社) && !(d.t === "空" && n.会社)) { let h = d.t === "新" ? coms(g).find(x => x.h.会社 === 社)?.h : d.h || d.p; if (!h) { h = P(社, "", "", g.始, g.終); g.人.push(h); } if (d.t === "新") el._new = h;
      if (d.t === "会" && 社 !== 会) { 改社(g, h, 社); 区移(g, 会, 社); } return 人数入れ(g, h, q, n.数); }
    if (f === "数") { toast("A・B は、誘導員の会社の人数にだけ書けます"); return false; } }
  if (d.t === "空" && v) 畳める(g, 会, false);   // 名前を足している会社は開いたままにする
  if (d.t === "会" && f === "会" && c.会社 && c.会社 !== 会) 畳める(g, c.会社, 畳む(g, 表の(g, d.p)));
  if (d.t === "新") { if (!v) return false; const hit = f === "会" && c.数 == null && findHito(v);
    if (hit) { 畳める(g, hit[0], false); el._new = comFor(g, hit[0]); addName(g, el._new, hit[1]); return true; }
    if (f === "数" && c.数 == null) { toast("人数は数字で入れてください"); return false; }
    const old = coms(g).filter(x => x.h.会社 === c.会社); if (c.会社 && old.length && !(c.数 && c.工種 && old.every(x => x.h.工種 !== c.工種))) { toast(`${c.会社} は、この作業にもう書いてあります。その行で直してください`); return false; }
    const h = P(c.会社, "", c.工種, g.始, g.終); g.人.push(h); if (c.数) setUn(g, h, c.数); el._new = h; return true; }
  if (f === "数") { if (v && c.数 == null) { toast("人数は数字で入れてください"); return false; } return 人数だけ(g, d.p, c.数 || 0); }
  if (f === "会") { const x = 表の(g, d.p); if (!v) { 消社(g, d.p); gone = true; if (x.計) toast("この会社の行を消しました（「元に戻す」で戻せます）"); return true; }
    let h = d.p; if (c.数 != null) { if (!人数だけ(g, h, c.数)) return false; if (!g.人.includes(h)) h = coms(g).find(y => y.h.会社 === 会).h; } if (c.会社) { 改社(g, h, c.会社); 区移(g, 会, c.会社); } if (c.工種 && !x.頭) d.p.工種 = c.工種; return true; }
  if (d.t === "名" && !v) { delName(g, d.p); gone = true; return true; }
  if (!v) return false;
  if (c.数 != null) { if (d.t === "名") delName(g, d.p); if (仲(g, d.h).length > 1) return 人数だけ(g, d.h, 表の(g, d.h).n.length + c.数); setUn(g, d.h, c.数); if (c.工種) d.h.工種 = c.工種; return true; }   // 名前の欄に「3名」と書いたら、名前なしの人数にする
  v = v.normalize("NFKC").replace(/\s+/g, " "); if (d.t === "空") { addName(g, d.h, v); return true; }
  const hit = findHito(v), ok = hit && hit[0] === d.p.会社; d.p.名前 = ok ? hit[1] : v; if (ok) d.p.工種 = hit[2]; return true;
}
function rows(el, n) {   // 班の行を n 行まで増やす
  const g = V.班[+el.dataset.g]; let k = el.rows.length; if (k >= n) return;
  for (; k < n; k++) { const tr = document.createElement("tr"); tr.dataset.r = k; tr.innerHTML = restRow(g, k).replace("§", ""); el.append(tr); }
  el.querySelectorAll("[rowspan]").forEach(td => td.rowSpan = n); filler();
}
function fit(el) {   // 作業内容・施工箇所が長ければ行を足す
  let n = 0; el.querySelectorAll("textarea").forEach(t => { const a = t.style.cssText; t.style.cssText = "bottom:auto;height:0"; n = Math.max(n, Math.ceil((t.scrollHeight - 2) / ROW) + (t.classList.contains("nai") ? (t.dataset.gf === "報告" ? 予行(V.班[+el.dataset.g]) : 2) : 0)); t.style.cssText = a; });
  const 札 = el.querySelector("td.tool"), 中 = 札 && [...札.children].map(x => x.getBoundingClientRect()).filter(r => r.height); if (中?.length) n = Math.max(n, Math.ceil(((Math.max(...中.map(r => r.bottom)) - Math.min(...中.map(r => r.top))) / OOKI.倍() + 12) / ROW));   // 左のボタンが行より高いと、行だけが間延びして作業内容の線とずれる
  rows(el, n);
}
function 平ら(el) { for (let i = 0; i < 30 && el.rows[0].getBoundingClientRect().height / OOKI.倍() > ROW + .5; i++) rows(el, el.rows.length + 1); }   // 左のボタンが高くて行が間延びしていたら、行を足して高さをそろえる（罫線がずれるので）
function filler() {   // 残りの行
  const f = $("fill"); if (!f) return; const used = [...document.querySelectorAll("tbody.han:not([hidden])")].reduce((a, e) => a + e.rows.length, 0) + [...document.querySelectorAll("tbody.mini")].reduce((a, e) => a + +e.dataset.n, 0), n = Math.max(2, LINES - used);
  if (f.rows.length === n) return;
  f.innerHTML = Array.from({ length: n }, (_, i) => `<tr><td class="tool">${i === 1 ? `<button data-hi1="時" class="noOd" title="時間・現場・内容・参加者・使用機械・使用材料を、1つの窓で入れます">＋予定</button>` : i ? "" : `<button data-add="昼">＋昼</button><button data-add="夜">＋夜</button>`}</td><td class="l1"></td><td></td><td></td><td class="r1"></td><td class="gap"></td><td class="l1"></td><td></td><td></td><td></td><td class="r1"></td></tr>`).join("");
}
function derive() {   // 打っている欄を作り直さずに、人数・印・注意だけを直す
  たた札(); 面帯(); if (DB.view !== "f") return;
  const 実 = V.班.filter(g => !g.参 && !g.担 && !空班(g)), 行 = V.班.filter(g => g.参 && !g.担), 本 = 見() ? V.班.filter(g => !g.担) : 実.some(gEdit) || !行.length ? 実 : 行, 担 = new Set(V.班.filter(g => g.担).map(g => g.現場)).size, 休 = 本.find(休組);
  if (見() && !本.length) $("nin").innerHTML = none("この日の日報"); else if (見() && V.配) $("nin").innerHTML = `<b class="nai0">自分の日報はありません。配置表にある行先を出しています</b>`; else if (見() && V.名) $("nin").innerHTML = `<b class="nai0">自分の日報はありません。${esc(V.名.join("、"))} さんの日報に名前があるので、その分を出しています</b>`; else if ((休 && 本.every(休組)) || (!見() && !本.length)) $("nin").innerHTML = ""; else $("nin").textContent = "この日 " + headTxt(heads(本));
  if (休) $("nin").insertAdjacentHTML("afterbegin", `<span class="yasu">休み（${esc((休.報告 || 休.予定 || "その他").split("\n")[0])}）</span> `);
  if (行.length && !見()) $("nin").insertAdjacentHTML("beforeend", `<span class="tan">配置表などから ${行.length}件（まだ日報に入っていません）</span>`);
  if (担) $("nin").insertAdjacentHTML("beforeend", `<span class="tan">担当の現場 ${担}つ</span>`);
  if (!見() && DB.od) OD.消した(DB.day).forEach(r => $("nin").insertAdjacentHTML("beforeend", ` <button class="sub" data-moto data-rid="${esc(r.id)}" title="この画面で消した作業です。元の記録には残っています">消した「${esc(r.行先)}」を戻す</button>`));
  const 他 = V.他 || []; if (他.length) $("nin").insertAdjacentHTML("beforeend", ` <span class="tan">ほかの人の現場（押すと現場別で見られます）</span>` + 他.map(id => `<button class="sub" data-ta="${esc(id)}">${esc(siteOf(id).名前)}</button>`).join(" "));
  document.querySelectorAll("tbody.han").forEach((el, i) => { const g = V.班[i], j = isJou(g), b = el.querySelector("[data-jou]");
    el.classList.toggle("jou", j); el.classList.toggle("san", !!g.参); b.textContent = j ? "常用 ✓" : "常用にする"; b.setAttribute("aria-pressed", j); b.title = g.手 == null ? "常用の期間に合わせています。押すとこの作業だけ変わります" : "手で決めた印です。期間を直しても変わりません"; });
  if (V.名) { $("others").innerHTML = $("warn").innerHTML = ""; return; }
  renderOthers(); 予定数();
  if (!見()) document.querySelectorAll("tbody.han").forEach((el, i) => { const x = el.querySelector(".hen"), h = 変札(V.班[i], i); if (x) x.remove(); if (h) el.querySelector(".yotei")?.insertAdjacentHTML("afterend", h); });
  $("warn").innerHTML = clashes().map(x => x.前 === x.後 ? `<p class="warn">${esc(x.名)} さんが、作業${x.後 + 1}に2回入っています</p>` : `<p class="warn">${esc(x.名)} さんの時間が「作業${x.前 + 1}」と「作業${x.後 + 1}」で重なっています${V.班[x.後].昼夜 === "昼" ? `<button data-split="${[x.前, x.pa, x.後, x.pb]}">午前と午後に分ける</button>` : ""}</p>`).join("");
}
function たた札() { const b = $("bTata"), L = V.班.flatMap(g => 表(g).filter(外名).map(x => 畳む(g, x))); if (!b) return; b.hidden = !L.length; b.dataset.to = L.some(x => !x) ? "1" : ""; b.textContent = b.dataset.to ? "▼ 外注をたたむ" : "▶ 外注をひらく"; }
function renderOthers() {   // 同じ日・同じ現場を、ほかの人が書いた分（見るだけ。直すのは書いた人の日報）
  const ids = [...new Set(V.班.filter(g => !g.担 && !g.参).map(g => g.現場).filter(Boolean))], L = ids.map(id => [siteOf(id), onSite(id, DB.day).filter(g => !書いた(g).includes(DB.me))]).filter(x => x[1].length);
  $("others").innerHTML = 取札() + (L.length ? `<h3>同じ現場を、ほかの人が書いた分 <span class="note">自動で出ます。直すときは書いた人の日報で</span></h3>` + L.map(([s, gs]) => `<table class="oth"><tr><th colspan="6">${esc(s.名前)}</th></tr>${gs.map(g => `<tr><td class="w"><b>${esc(書いた(g).join("、"))}</b><br>${g.昼夜}　${esc(g.始)}～${esc(g.終)}</td><td>${esc(g.場所)}</td><td>${esc(g.工種)}</td><td class="n">${esc(g.報告 || g.予定)}</td><td>${esc(listP(g).map(x => x[0] + (x[2] ? "　" + x[2] : "")).join("\n"))}</td><td>${esc(g.機.filter(m => m.名).map(m => [m.名, m.規格, +m.数 > 1 ? m.数 + "台" : ""].filter(Boolean).join(" ")).join("\n"))}</td></tr>`).join("")}</table>`).join("") : "");
}
function fillLists() { $("lCo").innerHTML = Object.keys(MASTER).map(c => `<option value="${esc(c)}">`).join(""); $("lKo").innerHTML = KOU.map(c => `<option value="${c}">`).join(""); }

/* 印刷：元の Excel と同じ B5 縦・左右2ページ・37行。多い日は次の組へ続ける */
const cv = document.createElement("canvas").getContext("2d"), MM = 96 / 25.4;
const wid = (t, pt) => { cv.font = `${pt * 96 / 72}px "MS PGothic","Yu Gothic UI",Meiryo,sans-serif`; return cv.measureText(t).width; };
function wrap(t, mm, pt) { const out = [], W = mm * MM; String(t || "").split("\n").forEach(l => { let c = ""; for (const x of l) { if (c && wid(c + x, pt) > W) { out.push(c); c = ""; } c += x; } out.push(c); }); return out; }
const CW = [20, 38, 31, 73], CR = [44, 31, 12, 26, 49];   // 列の幅（mm。足すと 162）
function pcell(t, mm, pt = 9, cls = "", 右 = "") { t = String(t ?? ""); const w = wid(t + (右 ? "　" + 右 : ""), pt), W = (mm - 2.6) * MM; return `<td class="${cls}"${w > W ? ` style="font-size:${Math.max(4, Math.floor(pt * W / w * 10) / 10)}pt"` : ""}>${右 ? `<span class="mig">${esc(右)}</span>` : ""}${esc(t)}</td>`; }
function sheets(k, d) {
  const v = unpack(d), R = [];
  v.班.filter(gHas).forEach((g, gi) => { if (gi) R.push([]);
    const F = [], 印社 = []; String(g.報告 || "").split("\n").forEach(l => wrap(l, CW[3] - 3, 9).forEach(x => { F.push(x); 印社.push(書社(g, l)); }));
    const A = [...wrap(siteOf(g.現場).名前, CW[0] - 3, 8), ...(g.場所 ? wrap(g.場所, CW[0] - 3, 8) : [])], 塊 = 表(g).filter(x => x.h.会社 || x.計).map(x => ({ 社: x.h.会社, 長: 1 + x.n.length })), 間 = 空き(塊, new Map(F.map((l, i) => [i, 印社[i] || []]).filter(x => x[1].length))), B = [[g.工種, `${g.始}～${g.終}`], ...listP(g).map(([s, p, n]) => [s, p ? `${p.始}～${p.終}${+han(p.残) ? " 残" + r2(+han(p.残)) + "H" : ""}` : "", n])], M = g.機.filter(m => m.名);
    for (let i = 塊.length - 1, e = B.length; i >= 0; i--) { e -= 塊[i].長; B.splice(e, 0, ...Array.from({ length: 間[i] }, () => [])); }
    if (isJou(g, k)) A.push("【常用】"); if (g.担) A.push("【担当の現場】");
    for (let i = 0; i < Math.max(A.length, F.length, B.length, M.length); i++) R.push([A[i], B[i]?.[0], B[i]?.[1], F[i], M[i], B[i]?.[2]]); });
  const out = [];
  for (let p = 0; p === 0 || p < R.length; p += LINES) { const L = Array.from({ length: LINES }, (_, i) => R[p + i] || []), more = R.length > LINES ? `（${p / LINES + 1}/${Math.ceil(R.length / LINES)}）` : "", tb = (w, h, f) => `<table><colgroup>${w.map(x => `<col style="width:${x}mm">`).join("")}</colgroup><tr>${h.map(x => `<th>${x}</th>`).join("")}</tr>${L.map(r => `<tr>${f(r)}</tr>`).join("")}</table>`;
    out.push(`<section class="pg"><div class="t"><b>${wa(k)}</b><span>天候　${esc(v.天気)}</span><span>${esc("記入者　" + 記入(v))}${more}</span></div>${tb(CW, ["施工箇所", "工種・会社・作業員名", "作業時間", "作業内容"], r => pcell(r[0], CW[0], 8) + pcell(r[1], CW[1], 9, "", r[5]) + pcell(r[2], CW[2], 9, "c") + pcell(r[3], CW[3]))}</section>`,
      `<section class="pg"><div class="t"><span></span><span>${wa(k)}${more}</span></div>${tb(CR, ["使用機材", "型式番号", "台数", "リース№", "備考　リース会社等"], r => { const m = r[4] || {}; return pcell(m.名, CR[0]) + pcell(m.規格, CR[1], 8) + pcell(m.数, CR[2], 9, "c") + pcell(m.リース, CR[3], 8) + pcell(m.所有, CR[4], 8); })}</section>`); }
  return out.join("");
}
let MONTH = false;
function buildPrint() {
  if (MONTH && OD.old) { OD.直す(); }
  const 場 = DB.view === "j" && !DB.zen; document.body.classList.toggle("pd", DB.view === "f" || 場); if (場) { $("print").innerHTML = sheets(DB.day, pack(現場V(DB.day))); return 1; } if (DB.view !== "f") return 0;
  const D = DB.od ? { ...named(), ...自日() } : mine(), days = MONTH ? monthDays(DB.day.slice(0, 7)).filter(k => D[k]) : [DB.day];
  $("print").innerHTML = days.map(k => sheets(k, DB.od ? pack(!見() && k === DB.day ? { ...V, 班: V.班.filter(gEdit) } : dayV(k)) : D[k] || pack(V))).join(""); return days.length;
}
addEventListener("beforeprint", buildPrint);
addEventListener("afterprint", () => { MONTH = false; });

/* 月の集計・さがす */
const MODE = { 人: ["作業員ごと", "会社", "名前"], 業者: ["業者ごと", "会社", "現場"], 現場: ["現場ごと", "現場", "会社"], 材: ["使用材料", "種類", "材料"] };   // 材＝zairyo.js が描く
/* 誘導員（2027-01-01 利用者の決まり）：A（有資格者）と B、昼・夜・休日で単価が違うので分けて数える。誘導員の業者は、職種が書いてなくても全員を誘導員とする。公開する場所に会社名を書かないよう番号で持つ（番号の作り方は README） */
const 番号 = v => { let x = 2166136261; for (const c of String(v || "").normalize("NFKC").replace(/\s/g, "")) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(16); };
const 誘業 = new Set(["9cd374fa", "1b35c971"]), is誘業 = c => !!c && (NAOSU.警備(c) ?? (/警備/.test(c) || 誘業.has(番号(String(c).replace(/株式会社|有限会社|[(（][株有][)）]|[㈱㈲]/g, "")))));   // 印を付けた業者はその印のとおり（keibi.js）
const 誘区 = k => { const m = String(k || "").normalize("NFKC").replace(/\s/g, "").match(/誘導員[^AB]*([AB])/i); return m ? m[1].toUpperCase() : ""; }, is誘 = e => /誘導員/.test(e.工種) || is誘業(e.co);
const 祝表 = {};   // 祝日（常用日報の link.js と同じ計算）
function 祝日(k) {
  const y = +k.slice(0, 4); if (祝表[y]) return 祝表[y][k] || ""; const h = {}, dw = x => new Date(x + "T00:00").getDay(), add = (m, d, n) => { h[`${y}-${pad(m)}-${pad(d)}`] = n; }, mon = (m, n) => 1 + ((8 - new Date(y, m - 1, 1).getDay()) % 7) + (n - 1) * 7, eq = b => Math.floor(b + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  [[1, 1, "元日"], [1, mon(1, 2), "成人の日"], [2, 11, "建国記念の日"], [2, 23, "天皇誕生日"], [3, eq(20.8431), "春分の日"], [4, 29, "昭和の日"], [5, 3, "憲法記念日"], [5, 4, "みどりの日"], [5, 5, "こどもの日"], [7, mon(7, 3), "海の日"], [8, 11, "山の日"], [9, mon(9, 3), "敬老の日"], [9, eq(23.2488), "秋分の日"], [10, mon(10, 2), "スポーツの日"], [11, 3, "文化の日"], [11, 23, "勤労感謝の日"]].forEach(a => add(...a));
  Object.keys(h).forEach(x => { const n = addDay(x, 2), m = addDay(x, 1); if (h[n] && !h[m] && dw(m) !== 0) h[m] = "国民の休日"; });
  Object.keys(h).sort().forEach(x => { if (dw(x) !== 0) return; let n = addDay(x, 1); while (h[n]) n = addDay(n, 1); if (+n.slice(0, 4) === y) h[n] = "振替休日"; });
  return (祝表[y] = h)[k] || "";
}
const is休 = k => new Date(k + "T00:00").getDay() === 0 || !!祝日(k);
const 誘列 = [["昼", "昼", false], ["夜", "夜", false], ["休昼", "昼", true], ["休夜", "夜", true]].flatMap(([t, sh, h]) => [["A", "A"], ["B", "B"], ["不明", ""]].map(([u, r]) => [t + u, e => e.sh === sh && is休(e.k) === h && (誘区(e.工種) || e.割 || "") === r]));
/* 会社の人数の欄に書いた A・B の内訳を、区分の分からない人数に割り当てる（集計の数だけ。だれが A かは決めない） */
function 割当(E) {
  const 日 = new Set(E.map(e => e.k)), M = new Map(), 鍵 = e => [e.k, e.sid, e.sh, e.co].join("|"); Object.values(DB.日報).forEach(D => Object.entries(D).forEach(([k, d]) => { if (日.has(k)) d.班.forEach(g => Object.entries(g.区 || {}).forEach(([c, q]) => { const x = [k, g.現場, g.昼夜, c].join("|"), o = M.get(x); if (!o || q.A + q.B > o.A + o.B) M.set(x, { ...q }); })); })); if (!M.size) return E;
  E.forEach(e => { const q = M.get(鍵(e)), r = 誘区(e.工種); if (q && r) q[r] = Math.max(0, q[r] - e.n); });   // 職種に A・B と書いてある人は、内訳の中に数えてある
  return E.flatMap(e => { const q = M.get(鍵(e)); if (!q || 誘区(e.工種) || !is誘(e)) return [e]; const out = []; let n = e.n; ["A", "B"].forEach(r => { const a = Math.min(n, q[r]); if (a) { out.push({ ...e, n: a, z: e.z * a / e.n, 割: r }); q[r] -= a; n -= a; } }); if (n) out.push({ ...e, n, z: e.z * n / e.n }); return out; });
}
function 誘表(E) {   // 業者・現場・日ごとに1行。業者ごとの小計と合計
  const z = x => x ? r2(x) : "", L = 割当(E.filter(is誘)), m = new Map(), 残 = (X, sh) => z(X.filter(e => e.sh === sh).reduce((a, e) => a + e.z, 0));
  const nums = X => [...誘列.map(([, f]) => z(cnt(X.filter(f)))), z(cnt(X)), z(cnt(X.filter(e => e.sh === "昼" && e.half))), 残(X, "昼"), 残(X, "夜"), z(cnt(X.filter(e => e.無印)))];
  L.forEach(e => { const q = [e.会社, e.現場, e.k].join("|"); if (!m.has(q)) m.set(q, []); m.get(q).push(e); });
  const R = [...m.values()].sort((a, b) => a[0].会社.localeCompare(b[0].会社, "ja") || a[0].現場.localeCompare(b[0].現場, "ja") || a[0].k.localeCompare(b[0].k)), T = [{ t: "見", v: ["業者", "現場", "日", ...誘列.map(x => x[0]), "計", "うち半日", "残業", "夜残業", "昼夜の印なし"] }];
  R.forEach((X, i) => { const e = X[0], h = 祝日(e.k); T.push({ t: "行", v: [e.会社, e.現場, `${+e.k.slice(8)}日(${WD[new Date(e.k + "T00:00").getDay()]}${h ? "・祝" : ""})`, ...nums(X)] }); if (R[i + 1]?.[0].会社 !== e.会社) T.push({ t: "計", v: [e.会社, "小計", "", ...nums(L.filter(x => x.会社 === e.会社))] }); });
  T.push({ t: "計", v: ["合計", "", "", ...nums(L)] }); return T;
}
const 休日行 = id => siteOf(id).名前 === "休み", 空文 = () => DB.fs && 休日行(DB.fs) ? "「休み」の日は、人数に数えません。" : "この月の日報はまだありません。";   // 「休み」は出た日に数えない（2027-01-01 利用者の指示。4つの集計とも）
function entries(days = monthDays(DB.day.slice(0, 7))) {   // 全員の日報から。二重に数えないのは pick
  const E = [], 正 = new Map(); let two = 0; Object.values(MASTER).forEach(L => L.forEach(m => { const k = z名(m[0]); if (!正.has(k)) 正.set(k, m[0]); })); const 名を = n => { const k = z名(n); if (!正.has(k)) 正.set(k, n.trim().replace(/\s+/g, "　")); return 正.get(k); };   // 空きの全角・半角がちがうだけの名前は、同じ人として数える
  days.forEach(k => { const S = new Map(); Object.entries(DB.日報).forEach(([w, D]) => { if (D[k]) unpack(D[k]).班.forEach(g => { if (!g.影 && (!DB.fs || g.現場 === DB.fs)) S.set(g.現場, [...(S.get(g.現場) || []), { ...抜く(g), 書: w }]); }); });
    S.forEach((gs, id) => { if (休日行(id)) return; const r = pick(gs), m = new Map(); two += r.two; r.L.forEach(({ g, p, n }) => { const nin = isNin(p.名前), h = hours(p, g.昼夜), z = (Number(han(p.残)) || 0) * n, q = pkey(p, g.昼夜); if (!nin && m.has(q)) { m.get(q).z += z; return; }
      const e = { k, sh: g.昼夜, sid: id, co: p.会社, 現場: siteOf(id).名前 || "（現場なし）", 会社: p.会社 || "（会社なし）", 工種: p.工種, 名: nin ? "" : 名を(p.名前), half: h != null && h <= 4, n, z, 無印: !!g.無印 }; E.push(e); if (!nin) m.set(q, e); }); }); });
  return { E, two };
}
const cnt = L => { const s = new Set(); let n = 0; L.forEach(e => { if (!e.名) { n += e.n; return; } const k = [e.k, e.sh, e.会社, e.名].join("|"); if (!s.has(k)) { s.add(k); n++; } }); return n; };
/* 集計表は、詳細日報と同じ Excel のように動く表（grid.js。中身は変えずに写したもの）。1行目が見出しなので、全部を選んで写せば見出しごと Excel に貼れる。
   直した数字・名前は、書いた人の日報のほうへ書き戻す（集計だけの数字は持たない）。直したあとに数え直して、打った数にならなければ元へ戻して知らせる */
const SG = {}, letter = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + i % 26);
let ST = [], YT = [], gKey = "", gRows = [];   // ST＝集計表の行、YT＝誘導員の表の行。gRows＝この画面で出ていた行（全部消しても、画面を移るまで行を残す）
const sMode = () => MODE[DB.mode] ? DB.mode : "人";
const labOf = e => { const mo = sMode(); return mo === "人" ? [e.会社, e.名 || `（人数だけ）${e.工種}`] : mo === "業者" ? [e.会社, e.現場] : [e.現場, e.会社]; };
const cellTxt = L => { const a = cnt(L.filter(e => e.sh === "昼")), b = cnt(L.filter(e => e.sh === "夜")); return (a || "") + (b ? "夜" + b : ""); };
function sumTable(X) {
  const ym = DB.day.slice(0, 7), D = monthDays(ym), E = X.E, mo = sMode(), z = x => x ? r2(x) : "", m = new Map();
  if (gKey !== (gKey = [ym, mo, DB.fs, DB.me, 業今()].join("|"))) gRows = [];
  E.forEach(e => { const l = labOf(e), k = l.join("|"); if (!m.has(k)) m.set(k, { l, L: [], co: e.co, 名: e.名, 工種: e.工種, sid: e.sid }); m.get(k).L.push(e); });
  gRows.forEach(r => { const k = r.l.join("|"); if (!m.has(k)) m.set(k, { ...r, L: [] }); });
  const R = [...m.values()].sort((a, b) => (b.l[0] === SELF) - (a.l[0] === SELF) || a.l[0].localeCompare(b.l[0], "ja") || a.l[1].localeCompare(b.l[1], "ja")); gRows = R;
  const nums = L => [...D.map(k => cellTxt(L.filter(e => e.k === k))), z(cnt(L.filter(e => e.sh === "昼"))), z(cnt(L.filter(e => e.sh === "夜"))), z(L.reduce((a, e) => a + e.z, 0))];
  ST = [{ t: "見", v: [MODE[mo][1], MODE[mo][2], ...D.map(k => String(+k.slice(8))), "昼", "夜", "残業"] }];
  R.forEach((r, i) => { const G = R.filter(x => x.l[0] === r.l[0]), first = R[i - 1]?.l[0] !== r.l[0];
    ST.push({ t: "行", r, first, v: [first ? r.l[0] : "", r.l[1], ...nums(r.L)] });
    if (!業今() && G.length > 1 && R[i + 1]?.l[0] !== r.l[0]) ST.push({ t: "計", v: ["", "小計", ...nums(G.flatMap(x => x.L))] }); });
  ST.push({ t: "計", v: ["合計", "", ...nums(E)] }); return D;
}
/* どこを直せるか。直せない所は、理由を返す */
function sumNo(r, c) {
  const x = ST[r], mo = sMode(), n = ST[0].v.length; if (!x || x.t !== "行") return x && x.t === "見" ? "見出しは直せません" : "小計・合計は自動で出ます";
  if (c >= n - 3) return "昼・夜・残業の合計は自動で出ます。残業は日報で直してください";
  if (c >= 2) return "";
  if ((mo === "業者" && c === 1) || (mo === "現場" && c === 0)) return "現場の名前は、ここでは直せません";
  if (c === 0 && !x.first) return "会社の名前は、その会社のいちばん上の行で直してください（全部の行が変わります）";
  if (mo === "人" && c === 1 && !x.r.名) return "名前の無い人数の行です。人の名前は日報で入れてください"; return "";
}
const readN = v => { const m = String(v).normalize("NFKC").replace(/[\s昼名人]/g, "").match(/^(\d*)(夜(\d*))?$/); return m && { 昼: +m[1] || 0, 夜: m[2] ? (m[3] === "" ? 1 : +m[3]) : 0 }; };
const showN = n => (n.昼 || "") + (n.夜 ? "夜" + n.夜 : "");
const putDay = (w, k, v) => { if (v.天気 || v.班.some(gHas)) DB.日報[w][k] = pack(v); else delete DB.日報[w][k]; };
function setNin(r, k, sh, n) {   // 集計の1セル（昼か夜）を n にする。戻り値＝直せない理由
  const mo = sMode(), per = mo === "人", sid = per ? DB.fs : r.sid, inS = g => g.昼夜 === sh && (per && !sid ? true : g.現場 === sid);
  const A = Object.keys(DB.日報).filter(w => DB.日報[w][k]).map(w => { const v = unpack(DB.日報[w][k]); return { w, v, G: v.班.filter(inS) }; });
  const same = p => p.会社 === r.co && (!per ? isHead(p) : r.名 ? p.名前 === r.名 : isNin(p.名前) && p.工種 === r.工種);
  const F = A.flatMap(x => x.G.flatMap(g => g.人.filter(same).map(p => ({ x, g, p }))));
  if (per && r.名 && n > 1) return `${r.名} さんは1人なので、1 か空にしてください`;
  const drop = ({ g, p }) => { if (!per) return delCom(g, p); const h = isHead(p) ? p : coms(g).find(c => c.n.includes(p)).h; if (p === h) p.名前 = ""; else g.人.splice(g.人.indexOf(p), 1); if (!comOf(g, h).計) g.人.splice(g.人.indexOf(h), 1); };
  if (!n) F.forEach(drop);
  else if (F.length) { if (per && r.名) return "";
    if (F.some((f, i) => F.findIndex(q => q.x === f.x) !== i)) return "この日は2つ以上の作業に分けて書いてあります。日報で直してください";
    for (const { g, p } of F) { const k2 = comOf(g, p).n.length; if (!per && n < k2) return `名前が ${k2}人書いてあります。減らすときは「作業員ごと」で名前を消してください`; setUn(g, p, per ? n : n - k2); } }
  else {   // まだ書いていない：入れる作業を1つに決められるときだけ入れる
    const my = A.find(x => x.w === DB.me), all = A.flatMap(x => x.G.map(g => ({ x, g }))); let t = my && my.G.length ? (my.G.length === 1 ? { x: my, g: my.G[0] } : null) : all.length === 1 ? all[0] : all.length ? null : undefined;
    if (t === null) return `この日は${sh}の作業が2つ以上あります。${sid ? "日報で" : "上の「現場」でしぼってから"}入れてください`;
    if (!t) { const id = sid || (DB.現場.length === 1 ? DB.現場[0].id : ""); if (!id) return "この日はまだ作業がありません。上の「現場」でしぼってから入れてください";
      const x = my || { w: DB.me, v: { 天気: "", 班: [] }, G: [] }, g = { id: Math.max(0, ...x.v.班.map(q => q.id)) + 1, ...G(id, "", sh, "", "", "", [], []) }; x.v.班.push(g); if (!my) A.push(x); t = { x, g }; }
    const g = t.g; if (per && r.名) { const h = comFor(g, r.co); g.人.splice(g.人.indexOf(h) + comOf(g, h).n.length + 1, 0, P(r.co, r.名, r.工種, g.始, g.終)); }
    else { const h = coms(g).find(c => c.h.会社 === r.co && !c.h.名前)?.h; if (h) { setUn(g, h, n); h.工種 = r.工種; } else g.人.push(P(r.co, n + "名", r.工種, g.始, g.終)); } }
  A.forEach(x => putDay(x.w, k, x.v)); return "";
}
function rename(r, f, to) {   // この月（しぼっている現場）の、この会社・この人の名前をまとめて変える
  const ym = DB.day.slice(0, 7), mo = sMode(), sid = mo === "現場" ? r.sid : DB.fs, hit = p => p.会社 === r.co && (f === "会社" || p.名前 === r.名);
  Object.keys(DB.日報).forEach(w => Object.keys(DB.日報[w]).filter(k => k.startsWith(ym)).forEach(k => { const v = unpack(DB.日報[w][k]); let n = 0;
    v.班.forEach(g => { if ((mo === "現場" || sid) && g.現場 !== sid) return; g.人.forEach(p => { if (hit(p)) { p[f] = to; n++; } }); }); if (n) DB.日報[w][k] = pack(v); }));
  Object.entries(DB.手人工).forEach(([q, o]) => { const [s, k] = q.split("|"); if (!k.startsWith(ym) || ((mo === "現場" || sid) && s !== sid)) return;   // 手で直した人工も付いていく
    Object.keys(o).forEach(x => { const a = x.split("|"); if (a[0] !== r.co || (f === "名前" && a[1] !== r.名)) return; a[f === "会社" ? 0 : 1] = to; const v = o[x]; delete o[x]; o[a.join("|")] = v; }); });
}
function sumApply(ch, o) {   // 表で直した・貼った・消した分
  const D = monthDays(DB.day.slice(0, 7)), T = ST, before = JSON.stringify(DB); let ok = 0, ng = 0, why = ""; const no = m => { ng++; why ||= m; };
  const J = ch.filter(x => T[x.r] && x.v !== T[x.r].v[x.c]).map(x => ({ ...x, row: T[x.r], m: sumNo(x.r, x.c) })); ch.filter(x => !T[x.r]).forEach(() => no("表の行が足りません"));
  mark(); const u = undo.length;
  J.filter(x => x.c < 2 || x.m).forEach(x => { if (x.m) return no(x.m); const r = x.row.r, f = sMode() === "人" && x.c === 1 ? "名前" : "会社", to = x.v.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (!to) return no("名前は空にできません"); if (/\|/.test(to) || isNin(to)) return no("その名前は使えません");
    rename(r, f, to); const o = r.co, n = r.名, s = r.sid; T.forEach(q => { if (q.t === "行" && q.r.co === o && (f === "会社" ? sMode() !== "現場" || q.r.sid === s : q.r.名 === n)) { if (f === "会社") q.r.co = to; else q.r.名 = to; } }); gRows = []; ok++; });
  J.filter(x => x.c >= 2 && !x.m).forEach(x => { const r = x.row.r, k = D[x.c - 2], want = readN(x.v); if (!want) return no("数字か「夜1」「2夜3」の形で入れてください");
    const old = Object.fromEntries(Object.keys(DB.日報).map(w => [w, DB.日報[w][k]])), back = () => Object.keys(old).forEach(w => { if (old[w]) DB.日報[w][k] = old[w]; else delete DB.日報[w][k]; });
    const now = () => { const L = entries([k]).E.filter(e => e.co === r.co && (sMode() === "人" ? e.名 === r.名 && (r.名 || e.工種 === r.工種) : e.sid === r.sid)); return { 昼: cnt(L.filter(e => e.sh === "昼")), 夜: cnt(L.filter(e => e.sh === "夜")) }; };
    const n0 = now(); let m = ""; ["昼", "夜"].forEach(sh => { if (!m && want[sh] !== n0[sh]) m = setNin(r, k, sh, want[sh]); });
    if (!m && showN(now()) !== showN(want)) m = "ほかの人の日報にも書いてあるので、ここでは直せません。日報で直してください";
    if (m) { back(); no(`${+k.slice(8)}日：${m}`); } else ok++; });
  const q = o?.grow && SG["sum" + D.length].g.selection();   // 切り取って貼ったとき、入れられない所があれば全部やめる（元だけ消えないように）
  if (q && ng && ch.some(x => x.r < q.r0 || x.r > q.r1 || x.c < q.c0 || x.c > q.c1)) { undo.pop(); DB = JSON.parse(before); gRows = []; load(); render(); return toast(`移せないので、切り取りをやめました：${why}`); }
  if (JSON.stringify(DB) === before && undo.length === u) undo.pop(); else { load(); store(); }
  render(); if (ng) toast(`${ok ? ok + "か所を直しました。" : ""}直せない所が ${ng}か所：${why}`); else if (ok) toast(`${ok}か所を直しました（日報も変わっています）`);
}
function xlMenu(g, x, y, rw) {
  document.querySelector(".ctx")?.remove(); const d = document.createElement("div"); d.className = "ctx noprint";
  [["コピー", "Ctrl+C", () => doCopy(g(), "copy")], ...(rw ? [["切り取り", "Ctrl+X", () => doCopy(g(), "cut")], ["貼り付け", "Ctrl+V", () => g().menuPaste()], ["消去", "Delete", () => { const s = g().selection(), ch = []; for (let r = s.r0; r <= s.r1; r++) for (let c = s.c0; c <= s.c1; c++) if (!sumNo(r, c) && c > 1) ch.push({ r, c, v: "" }); sumApply(ch); }]] : []), ["表を全部コピー（見出しも）", "", () => copyAll(g())], ["この行を選ぶ", "Shift+スペース", () => { const s = g().selection(); g().setSelection({ r: s.r0, c: 0, ar: s.r1, ac: 1e6 }); }], ["この列を選ぶ", "Ctrl+スペース", () => { const s = g().selection(); g().setSelection({ r: 0, c: s.c0, ar: 1e6, ac: s.c1 }); }]].forEach(([t, k, f]) => { const b = document.createElement("div"); b.innerHTML = `<span>${t}</span><kbd>${k}</kbd>`; b.onmousedown = e => e.preventDefault(); b.onclick = () => { d.remove(); f(); }; d.append(b); });
  document.body.append(d); d.style.left = Math.min(x, innerWidth - d.offsetWidth - 4) + "px"; d.style.top = Math.min(y, innerHeight - d.offsetHeight - 4) + "px";
}
document.addEventListener("pointerdown", e => { if (!e.target.closest(".ctx")) document.querySelector(".ctx")?.remove(); }, true);
function copyAll(g) { const s = g.selection(); g.setSelection({ r: 1e6, c: 1e6, ar: 0, ac: 0 }); if (doCopy(g, "copy")) toast("表を全部コピーしました。Excel で貼り付けてください"); }
function doCopy(g, how) { g.focus(); let ok = false; try { ok = document.execCommand(how); } catch { } if (!ok) toast(`コピーできませんでした。Ctrl+${how === "cut" ? "X" : "C"} を使ってください`); return ok; }
function sheet(key, rows, cols, more) {   // 表は列の数ごとに1つだけ作り、使い回す
  if (!SG[key]) { const host = document.createElement("div"); SG[key] = { host, g: null }; const o = SG[key];
    o.g = createGrid({ host, cols: cols.map((c, i) => ({ letter: letter(i), ...c })), rows: () => rows().length, rowBase: 1, headRows: 0, noLetters: true, rowHeadW: 0, head: () => "", get: (r, c) => rows()[r]?.v[c] ?? "", toast, redo: redoS, undo: () => $("bUndo").click(), print: () => print(),
      menu: (x, y) => xlMenu(() => o.g, x, y, !!more.apply), onSelect: (n, v, s) => { const f = host.contains(document.activeElement), t = document.getElementById(more.stat); if (t) t.textContent = f ? s : ""; if (f) host.querySelector(".xlact")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, ...more }); }
  return SG[key];
}
function redoS() { if (!redo.length) return toast("やり直すものはありません"); const at = [DB.me, DB.day, DB.view], q = redo; undo.push(JSON.stringify(DB)); gRows = []; DB = JSON.parse(q.pop()); [DB.me, DB.day, DB.view] = at; load(); store(); render(); toast("やり直しました"); }
/* 現場の用紙がある日は用紙の人数で数えるが、用紙に載っていない「本人の日報にだけある人」と「短い記録にだけある誘導員の業者」が漏れる。出面（4行の集計）と誘導員の表では、それを足す */
function 漏れ(E, days) {
  const o = [], g会 = new Map(); Object.entries(DB.日報).forEach(([w, D]) => days.forEach(k => { if (!D[k]?.班.some(g => g.影)) return; unpack(D[k]).班.forEach(g => { if (!g.影 || (DB.fs && g.現場 !== DB.fs)) return;
    const e = (p, n, 名) => { const h = hours(p, g.昼夜); return { k, sh: g.昼夜, sid: g.現場, co: p.会社, 現場: siteOf(g.現場).名前 || "（現場なし）", 会社: p.会社 || "（会社なし）", 工種: p.工種, 名, half: h != null && h <= 4, n, z: (Number(han(p.残)) || 0) * n, 無印: !!g.無印 }; };
    const me = g.人.find(p => p.会社 === SELF && p.名前 === w); if (me && ![...E, ...o].some(x => x.k === k && x.sid === g.現場 && z名(x.名) === z名(w))) o.push(e(me, 1, w));
    g.人.filter(p => is誘業(p.会社) && isNin(p.名前)).forEach(p => { if (E.some(x => x.k === k && x.sid === g.現場 && x.co === p.会社)) return; const q = [k, g.現場, g.昼夜, p.会社, p.工種].join("|"), n = ninOf(p.名前), x = g会.get(q); if (!x || x.n < n) g会.set(q, e(p, n, "")); }); }); }));
  return [...o, ...g会.values()];
}
/* 作業員ごとの集計：1人につき 昼・昼残・夜・夜残 の4行（2027-01-01・01-02 利用者の指示）。昼・夜＝出た日を1、昼残・夜残＝残業の時間。同じ日に2つの現場へ出ても1。名前を書いていない人数も（人数だけ）の4行で出す */
const 四 = [["昼", "昼", 0], ["昼残", "昼", 1], ["夜", "夜", 0], ["夜残", "夜", 1]];
function 四表(E, D) {
  const z = x => x ? r2(x) : "", L = E.filter(e => !休日行(e.sid)), 札 = e => e.名 || `（人数だけ）${e.工種}`, key = e => e.会社 + "|" + 札(e), m = new Map(), 値 = (X, sh, 残) => { const Y = X.filter(e => e.sh === sh); return 残 ? Y.reduce((a, e) => a + e.z, 0) : cnt(Y); };
  L.forEach(e => { if (!m.has(key(e))) m.set(key(e), []); m.get(key(e)).push(e); });
  const R = [...m.values()].sort((a, b) => (b[0].会社 === SELF) - (a[0].会社 === SELF) || a[0].会社.localeCompare(b[0].会社, "ja") || 札(a[0]).localeCompare(札(b[0]), "ja")), T = [{ t: "見", v: ["会社", "名前", "区分", ...D.map(k => String(+k.slice(8))), "計"] }];
  const put = (t, a, b, X) => 四.forEach(([n, sh, 残], i) => T.push({ t, 夜: i > 1, v: [i ? "" : a, i ? "" : b, n, ...D.map(k => z(値(X.filter(e => e.k === k), sh, 残))), z(値(X, sh, 残))] }));
  R.forEach((X, i) => { const c = X[0].会社; put("行", c, 札(X[0]), X); if (R[i + 1]?.[0].会社 !== c && R.filter(x => x[0].会社 === c).length > 1) put("計", c, "小計", L.filter(e => e.会社 === c)); });
  if (R.length) put("計", "合計", "", L); return T;
}
function 残文(D) {   // 作業内容に「残業」と書いてある所。だれの何時間かは決めつけず、表には入れない
  const o = new Map(); Object.entries(DB.日報).forEach(([w, X]) => D.forEach(k => { if (X[k]) unpack(X[k]).班.forEach(g => { if (g.影 || (DB.fs && g.現場 !== DB.fs)) return; (g.予定 + "\n" + g.報告).split("\n").filter(t => /残業/.test(t)).forEach(t => { o.set([k, w, g.現場, t.trim()].join("|"), { k, w, sh: g.昼夜, s: siteOf(g.現場).名前, t: t.trim() }); }); }); })); return [...o.values()].sort((a, b) => a.k.localeCompare(b.k));
}
/* 業者ごとの集計の下に、業者別のタブ（2027-01-02 利用者の指示）。押すとその業者だけの表になる。選んだ業者は月を替えても続く（その月に出ていなければ「全部」） */
let 業 = "", 業々 = [];
const 業今 = () => sMode() === "業者" && 業々.includes(業) ? 業 : "";
const 業帯 = () => sMode() !== "業者" || !業々.length ? "" : `<span class="gyoT" role="group" aria-label="業者別のタブ">${["", ...業々].map(c => `<button class="sub" data-gyo="${esc(c)}" aria-pressed="${c === 業今()}">${esc(c || "全部の業者")}</button>`).join("")}</span>`;
/* 誘導員の人数の表の、現場別のタブ（2027-01-02 利用者の指示）。押すとその現場だけの表になる。選んだ現場は月を替えても続く（その月に出ていなければ「全部」）。上の「現場」で1つに絞っているときは出さない */
let 誘場 = "", 誘場々 = [];
const 誘場今 = () => 誘場々.includes(誘場) ? 誘場 : "", 誘場名 = () => DB.fs ? siteOf(DB.fs).名前 : 誘場今() || "全部の現場";
const 誘帯 = () => DB.fs || !誘場々.length ? "" : `<div class="gyoT noprint" role="group" aria-label="誘導員の現場別のタブ">${["", ...誘場々].map(c => `<button class="sub" data-yuba="${esc(c)}" aria-pressed="${c === 誘場今()}">${esc(c || "全部の現場")}</button>`).join("")}</div>`;
const 集帯 = ym => `<span class="big">${+ym.slice(5)}月の集計</span><span class="seg" role="group" aria-label="まとめ方">${[...Object.entries(MODE).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<button data-mode="${k}" aria-pressed="${k === sMode()}">${t}</button>`).join("")}</span><label>現場 <select id="fs"><option value="">全部の現場</option>${DB.現場.map(s => `<option value="${s.id}"${s.id === DB.fs ? " selected" : ""}>${esc(s.名前)}</option>`).join("")}</select></label><label>さがす <input id="q" type="search" lang="ja" autocomplete="off" placeholder="名前・機材・作業内容など" value="${esc(DB.q || "")}" style="width:220px"></label><button class="sub" id="bPrint">印刷</button><button class="sub" id="bKaki" title="誘導員の人数を、1か月1シートと総括表の Excel ファイルにします">誘導員をEXCELに書き出す</button><button class="sub" id="bKei" title="警備業者の印と、見積の単価">警備業者と単価</button>${業帯()}`;
let QT = [];
function renderS() {
  if (sMode() === "材") return ZAI.描く();
  const ym = DB.day.slice(0, 7), X = entries(), mo = sMode(), 全E = X.E; 業々 = [...new Set(全E.map(e => e.会社))].sort((a, b) => (b === SELF) - (a === SELF) || a.localeCompare(b, "ja")); const 社 = 業今(); if (社) X.E = 全E.filter(e => e.会社 === 社);
  const E = X.E, D = sumTable(X), left = $("sumP")?.scrollLeft || 0, on = Object.values(SG).find(o => o.host.contains(document.activeElement));
  const E2 = [...E, ...漏れ(全E, D).filter(e => !社 || e.会社 === 社)], 人別 = mo === "人", W = 人別 ? 残文(D) : []; 誘場々 = [...new Set(E2.filter(is誘).map(e => e.現場))].sort((a, b) => a.localeCompare(b, "ja")); YT = 誘表(誘場今() && !DB.fs ? E2.filter(e => e.現場 === 誘場今()) : E2); QT = 人別 ? 四表(E2, D) : []; const yk = YT.length > 2, 有 = 人別 ? QT.length > 1 : ST.length > 2;
  $("info").innerHTML = 集帯(ym);
  $("body").innerHTML = `<div class="paper wide noprint" id="hits" hidden></div>${KEI.帯()}<div class="paper wide sm" id="sumP"><h3>${MODE[mo][0]}の${人別 ? "昼・昼残・夜・夜残" : "人数"}${社 ? `　${esc(社)}` : ""}（${DB.fs ? esc(siteOf(DB.fs).名前) : "全部の現場"}　${+ym.slice(0, 4)}年${+ym.slice(5)}月）${有 ? `<button class="sub noprint" data-all="sum">表を全部コピー</button><span class="note noprint" id="sumStat"></span>` : ""}</h3>${有 ? `<div id="sumT"></div><p class="note">${人別 ? "昼・夜＝出た日を1と数えます（同じ日に2つの現場へ出ても1）。昼残・夜残＝日報の「残」の欄に書いた時間。（人数だけ）＝日報に名前が無く、人数だけ書いてある分。「休み」は数えません。現場の用紙に名前が無くても、本人の日報にあれば数えます。" : `全員の日報から集めています。数字＝昼の人数、「夜」の付いた数字＝夜の人数。同じ人が同じ日に2つの現場に出たときは、現場ごとには1人ずつ、小計・合計では1人と数えます。「休み」は数えません。<span class="noprint noOd"><br>Excel と同じように、セルを選んで打つ・消す・コピー・貼り付けができます。直すと、書いた人の日報も変わります（Ctrl+Z で戻せます）。会社や人の名前を直すと、この月の分が全部変わります。</span>`}${X.two ? `<br><b>同じ現場・同じ会社を2人以上が書いた所が ${X.two}か所あり、会社の人数は多いほうで数えています。</b>` : ""}</p>` : `<p>${空文()}</p>`}${W.length ? `<p class="note"><b>作業内容に「残業」と書いてある所（この表には入っていません）</b><br>${W.map(x => `${+x.k.slice(8)}日 ${x.sh}　${esc(x.s)}　${esc(x.w)}：${esc(x.t)}`).join("<br>")}</p>` : ""}</div>
    <div class="paper wide sm" id="yuP"${社 && !yk ? " hidden" : ""}><h3>誘導員の人数${社 ? `　${esc(社)}` : ""}（${esc(誘場名())}　${+ym.slice(0, 4)}年${+ym.slice(5)}月）${yk ? `<button class="sub noprint" data-all="yu">表を全部コピー</button><span class="note noprint" id="yuStat"></span>` : ""}</h3>${yk ? `${誘帯()}<div id="yuT"></div><p class="note">誘導員の業者の人と、職種が「誘導員」の人を数えます。A＝有資格者。不明＝日報に A・B が書いていない人数。休＝日曜と祝日（土曜は平日に入れています）。昼夜の印なし＝日報に昼・夜の印が無く、昼として数えた人数。うち半日＝昼で4時間以下。</p>` : `<p>この月に誘導員はいません。</p>`}</div>`;
  const deco = rows => (r, c) => ({ cls: ({ 見: "hd", 計: "st" }[rows()[r]?.t] || "") });
  let s = null, y = null;
  if (人別 && 有) { s = sheet("yon" + D.length, () => QT, [{ w: 90, ro: true }, { w: 130, ro: true }, { w: 44, cls: "c", ro: true }, ...D.map(() => ({ w: 27, cls: "c", ro: true })), { w: 44, cls: "r", ro: true }], { stat: "sumStat", apply: null, deco: (r, c) => ({ cls: [{ 見: "hd", 計: "st" }[QT[r]?.t], QT[r]?.夜 && QT[r].t === "行" ? "ygyo" : "", r === 0 && c > 2 && c < QT[0].v.length - 1 ? wdCls(D[c - 3]) : ""].filter(Boolean).join(" ") }) }); $("sumT").append(s.host); s.g.render(); $("sumP").scrollLeft = left; }
  if (!人別 && 有) { s = sheet((DB.od ? "od" : "sum") + D.length, () => ST, [{ w: 100 }, { w: 140 }, ...D.map(() => ({ w: 27, cls: "c" })), { w: 40, cls: "r" }, { w: 40, cls: "r" }, { w: 44, cls: "r" }], { stat: "sumStat", apply: DB.od ? null : sumApply, normalize: (c, v) => c < 2 ? v.trim() : readN(v) ? String(showN(readN(v))) : v.trim(), bad: (c, raw, v) => c >= 2 && !readN(v) ? "数字か「夜1」「2夜3」の形で入れてください" : "",
      pick: () => { const q = Object.values(SG).find(o => o.host.contains(document.activeElement)).g.selection(), m = sumNo(q.r, q.c); if (m) toast(m); return !!m; },
      deco: (r, c) => ({ cls: (deco(() => ST)(r, c).cls + (r === 0 && c >= 2 && c < ST[0].v.length - 3 ? " " + wdCls(DB.day.slice(0, 7) + "-" + pad(c - 1)) : "")).trim() }) }); $("sumT").append(s.host); s.g.render(); $("sumP").scrollLeft = left; }
  if (yk) { y = sheet("yu", () => YT, [{ w: 110, ro: true }, { w: 140, ro: true }, { w: 84, ro: true }, ...YT[0].v.slice(3).map((t, i) => ({ w: [...Array(12).fill(0).map((_, j) => j % 3 === 2 ? j > 5 ? 62 : 50 : 40), 40, 64, 44, 56, 92][i], cls: "r", ro: true }))], { stat: "yuStat", deco: deco(() => YT), apply: null }); $("yuT").append(y.host); y.g.render(); }
  document.querySelectorAll("[data-all]").forEach(b => { b.onclick = () => copyAll((b.dataset.all === "sum" ? s : y).g); });
  if (on && on.host.isConnected) on.g.focus();
  search();
}
function search() {
  const q = (DB.q || "").normalize("NFKC").replace(/\s/g, "").toLowerCase(), h = $("hits"); if (!h) return; h.hidden = !q; if (!q) return;
  const L = []; Object.entries(DB.日報).forEach(([w, D]) => Object.keys(D).forEach(k => unpack(D[k]).班.forEach((g, i) => { if (DB.fs && g.現場 !== DB.fs) return; const f = [siteOf(g.現場).名前, g.場所, g.工種, g.予定, g.報告, ...g.人.map(p => [p.会社, p.名前, p.工種].filter(Boolean).join(" ")), ...g.機.map(m => [m.名, m.規格, m.リース, m.所有].filter(Boolean).join(" "))].filter(x => x && x.normalize("NFKC").replace(/\s/g, "").toLowerCase().includes(q)); if (f.length) L.push([w, k, i, f, g]); })));
  L.sort((a, b) => b[1].localeCompare(a[1])); h.innerHTML = `<h3>見つかった所 ${L.length}件（全部の月・全員の日報から）</h3>` + L.map(([w, k, i, f, g]) => `<button class="hit" data-jump="${k}" data-w="${esc(w)}"><b>${jp(k)}</b>　${esc(w)}　${esc(siteOf(g.現場).名前)}：${esc(f.join(" ／ "))}</button>`).join("");
}
const jKey = () => DB.sid + "|" + DB.day;
/* 現場の日報＝常用日報（詳細日報）の「作業日報」と同じ用紙。A4 横・16列・作業5段・作業員と機材16行・燃料と ETC 3行。多い日は（1／2）と次のページへ。
   左の「作業予定」＝施工箇所・工種・作業予定、「完了報告」＝作業内容。材料・燃料・ETC は普通の日報に欄が無いので空けておく */
const JP = { up: 5, dn: 16, car: 3 }, sq = (v, cs = 1) => {   // はみ出る字は横に縮める（常用日報と同じ見積もり。1列 17.86mm）
  v = String(v ?? ""); if (!v) return ""; const room = roomOf(cs), est = estOf(v); return est <= room ? esc(v) : `<span class="sq" style="width:${est.toFixed(1)}mm;margin-right:${(room - est).toFixed(1)}mm;transform:scaleX(${(room / est).toFixed(3)})">${esc(v)}</span>`; };
const roomOf = cs => cs * 17.86 - (cs >= 2 ? 8.7 : 0) - 2.5, estOf = v => [...v].reduce((a, c) => a + (c.charCodeAt(0) > 0xff ? 3.53 : 1.95), 0);
const abbrOf = o => !o ? "" : `（${o === SELF ? "ハ" : o.charAt(0)}）`;
function upRows(gs) {   // 作業ごとに、左＝どこで何を・予定、右＝作業内容。5段に入らないときは、短い行を1行につなぐ
  const one = g => ({ L: [[g.昼夜 === "夜" ? "【夜】" : "", [g.場所.replace(/\s*\n\s*/g, " "), g.工種].filter(Boolean).join("　")].join(""), ...String(g.予定 || "").split("\n")].filter(x => x.trim()), R: String(g.報告 || "").split("\n").filter(x => x.trim()) });
  const join = R => R.reduce((o, x) => { const p = o[o.length - 1]; if (p && estOf(p + "、" + x) <= roomOf(5) * 1.35) o[o.length - 1] = p + "、" + x; else o.push(x); return o; }, []);
  const out = G => G.flatMap(({ L, R }) => Array.from({ length: Math.max(L.length, R.length) }, (_, i) => [L[i] || "", R[i] || ""])); const G = gs.map(one), r = out(G);
  return r.length > JP.up ? out(G.map(x => ({ L: x.L, R: join(x.R) }))) : r;
}
function manRows(gs) {   // 作業員。二重に数えないのは pick。会社ごとに並べる
  const seen = new Set(), L = pick(gs).L.filter(({ p, g }) => { if (isNin(p.名前)) return true; const k = [pkey(p, g.昼夜), p.始, p.終].join("|"); return !seen.has(k) && seen.add(k); }), co = [...new Set(L.map(x => x.p.会社))]; return L.sort((a, b) => co.indexOf(a.p.会社) - co.indexOf(b.p.会社) || (a.g.昼夜 === "夜") - (b.g.昼夜 === "夜")).map(({ p, n }) => [isNin(p.名前) ? `${p.会社} ${n}名`.trim() : p.名前, p.始, p.終, p.工種, p.残]);
}
function macRows(gs) {   // 使用機材。同じ物を2つの作業（2人）が書いたときは、多いほうを1回だけ
  const m = new Map(); gs.forEach(g => { const o = new Map(); g.機.filter(k => k.名).forEach(k => { const q = [k.名, k.規格, k.所有, k.リース].join("|"), n = Number(han(k.数)), x = o.get(q); if (x && x.n && n) { x.n += n; x.数 = r2(x.n); } else if (!x) o.set(q, { ...k, n }); }); o.forEach((k, q) => { const x = m.get(q); if (!x || (k.n || 0) > (x.n || 0)) m.set(q, k); }); });
  return [...m.values()].map(k => [abbrOf(k.所有) + k.名, k.規格, k.数]);
}
function sumBox(R) {   // 右上の集計。会社ごと／工種ごとを切り替える
  const co = DB.jsum !== "工種", m = new Map(); R.forEach(r => { const k = co ? r.会社 || "（会社なし）" : r.工種 || "（工種なし）", x = m.get(k) || { 昼: 0, 夜: 0 }; x[r.昼夜] += ninOf(r.名前); m.set(k, x); });
  const L = [...m], yo = L.some(x => x[1].夜), t = L.reduce((a, [, x]) => ({ 昼: a.昼 + x.昼, 夜: a.夜 + x.夜 }), { 昼: 0, 夜: 0 }), tr = (k, x) => `<tr><td>${esc(k)}</td>${yo ? `<td class="r">${x.昼 || ""}</td><td class="r">${x.夜 || ""}</td>` : ""}<td class="r">${x.昼 + x.夜}名</td></tr>`;
  return L.length ? `<table class="ksum" style="zoom:${Math.min(1, 7 / (L.length + 2)).toFixed(2)}"><tr><th>${co ? "会社" : "工種"}</th>${yo ? "<th>昼</th><th>夜</th>" : ""}<th>人員</th></tr>${L.map(x => tr(...x)).join("")}${tr("計", t)}</table>` : "";
}
function joyoHTML(gs, R, 天) {
  const U = upRows(gs), M = manRows(gs), K = macRows(gs), Z = gs.flatMap(g => g.材 || []), C = gs.flatMap(g => g.車 || []), en = v => v !== "" && v != null && !isNaN(Number(v)) ? Number(v).toLocaleString("ja-JP") : v, n = Math.max(1, Math.ceil(U.length / JP.up), Math.ceil(Math.max(M.length, K.length, Z.length) / JP.dn), Math.ceil(C.length / JP.car)), s = siteOf(DB.sid), h = [], d = new Date(DB.day + "T00:00");
  const sp = (cs, rs) => (cs > 1 ? ` colspan="${cs}"` : "") + (rs > 1 ? ` rowspan="${rs}"` : ""), c = (v, cs = 1, rs = 1, cls = "") => `<td${cls ? ` class="${cls}"` : ""}${sp(cs, rs)}>${sq(v, cs)}</td>`, 気 = (DB.気温 || {})[jKey()] ?? "";
  for (let p = 0; p < n; p++) {
    h.push(`<div class="jn"><table class="pt"><colgroup>${Array.from({ length: 16 }, (_, i) => `<col style="width:${i === 12 ? 9.2 : 17.86}mm">`).join("")}</colgroup><tr><td class="t" colspan="16">作　業　日　報${n > 1 ? `（${p + 1}／${n}）` : ""}</td></tr><tr class="b"><td class="nb" colspan="16"></td></tr>
      <tr class="a">${c("元請業者")}<td colspan="3"><input data-gx="元請" value="${esc((OD.元請正 ? OD.元請正(s.元請) : s.元請) || "")}" lang="ja" autocomplete="off" aria-label="元請業者"></td>${c("日　　付", 2)}<td colspan="2">${dayBtn(`${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`)}</td>${c(WD[d.getDay()])}${c("天気")}${c("気温")}${c("記入者", 1, 2)}<td colspan="4" rowspan="2">${記入欄([...new Set(gs.flatMap(書いた))].join("、"))}</td></tr>
      <tr class="a">${c("現場名")}${c(s.正式 && s.正式 !== s.名前 ? `${s.正式}（${s.名前}）` : s.名前, 8)}${c(天)}<td><input data-gx="気温" value="${esc(気)}" inputmode="decimal" autocomplete="off" aria-label="気温" class="ki">℃</td></tr>
      <tr class="a2">${c("作　業　予　定", 6)}${c("完　了　報　告", 5)}<td colspan="5">${DB.jsum === "工種" ? "工種別の集計" : "外注別の集計"}<span class="seg noprint" role="group" aria-label="集計の分け方">${[["会社", "外注別"], ["工種", "工種別"]].map(([v, t]) => `<button data-jsum="${v}" aria-pressed="${(DB.jsum || "会社") === v}">${t}</button>`).join("")}</span></td></tr>`);
    for (let i = 0; i < JP.up; i++) { const u = U[p * JP.up + i] || []; h.push(`<tr class="a2">${c(u[0], 6, 1, "wk")}${c(u[1], 5, 1, "wk")}${i ? "" : `<td class="ks" colspan="5" rowspan="${JP.up}">${sumBox(R)}</td>`}</tr>`); }
    h.push(`<tr class="b2">${c("作業員名", 2)}${["始業時間", "終業時間", "工種", "残業時間"].map(x => c(x)).join("")}${c("使用機材", 2)}${c("規格・形式")}${c("数量")}${c("材料名", 3)}${c("数量")}${c("実費", 2)}</tr>`);
    for (let i = 0; i < JP.dn; i++) { const m = M[p * JP.dn + i] || [], k = K[p * JP.dn + i] || [], z = Z[p * JP.dn + i] || []; h.push(`<tr class="a">${c(m[0], 2)}${c(m[1])}${c(m[2])}${c(m[3])}${c(m[4], 1, 1, "ot")}${c(k[0], 2)}${c(k[1])}${c(k[2])}${c(z[0], 3)}${c(z[1])}${c(en(z[2]), 2)}</tr>`); }
    h.push(`<tr class="b2">${c("会社名", 2)}${c("名前", 2)}${c("車両名", 2)}${c("所有者", 2)}${c("車番")}${c("燃料(L)")}${c("ETC 使用区間", 3)}${c("ETC 金額")}${c("メモ", 2)}</tr>` + Array.from({ length: JP.car }, (_, i) => { const r = C[p * JP.car + i] || []; return `<tr class="a">${[[r[5], 2], [r[6], 2], [r[7], 2], [r[10], 2], [r[8], 1], [r[3], 1], [r[2], 3], [en(r[11]), 1], [r[9], 2]].map(([v, w]) => c(v, w)).join("")}</tr>`; }).join("") + `</table></div>`);
  }
  return h.join("");
}
/* その日の全部の現場（2027-01-01 利用者の依頼）。1現場1行の表と、1現場1かたまりの形を切り替える。人数の数え方は現場別の用紙と同じ（pick）。日報が無い現場は配置表から */
const 事務 = n => /^(本社|機材センター|休み|（現場なし）)$/.test(n);
function 姓(n) { const s = String(n).trim().split(/\s+/), all = 姓.all && 姓.src === DB.日報 ? 姓.all : (姓.src = DB.日報, 姓.all = [...new Set([...Object.keys(DB.日報), ...Object.values(DB.日報).flatMap(D => Object.values(D).flatMap(d => d.下.filter(r => r[12] === SELF).map(r => r[0])))])].filter(x => /\s/.test(x)).map(x => x.trim().split(/\s+/))); if (s.length < 2) return n;
  const L = all.filter(x => x[0] === s[0] && x[1] !== s[1]); if (!L.length) return s[0]; let i = 1; while (i < s[1].length && L.some(x => x[1].slice(0, i) === s[1].slice(0, i))) i++; return s[0] + s[1].slice(0, i); }   // 名字だけ。同じ名字の人がいれば名前の頭も付ける
function zenRows(k) {
  const H = DB.配?.[k], ids = new Set(), 出 = new Set(), out = [], 他 = new Map(); Object.values(DB.日報).forEach(D => D[k]?.班.forEach(g => { if (!g.影) ids.add(g.現場); })); (H?.場 || []).forEach(r => { if (r.人.length || r.外.length || r.行) ids.add(r.id); });
  const z = t => String(t || "").normalize("NFKC").replace(/\s/g, "");
  ids.forEach(id => { const 名 = siteOf(id).名前, L = onSite(id, k), P0 = (H?.場 || []).filter(r => r.id === id), 担 = [...new Set(P0.map(r => r.担).filter(Boolean))], src = L.length ? L : P0.filter(r => r.人.length || r.外.length || r.行).map(r => 配G(r, r.人)), 済 = new Set();
    ["昼", "夜"].forEach(sh => { const gs = src.filter(g => g.昼夜 === sh); if (!gs.length) return; const R = pick(gs).L, 人 = [...new Set(R.filter(x => x.p.会社 === SELF && !isNin(x.p.名前)).map(x => x.p.名前))], 社 = R.filter(x => x.p.会社 === SELF && isNin(x.p.名前)).reduce((a, x) => a + x.n, 0), 外 = new Map(), 見 = new Set();
      担.forEach(n => { if (!済.has(n) && !人.includes(n) && P0.some(r => r.担 === n && r.行 && (r.昼夜 === sh || !src.some(g => g.昼夜 === r.昼夜)))) 人.push(n); }); 人.forEach(n => { 済.add(n); 出.add(n); });
      R.forEach(x => { if (x.p.会社 === SELF) return; if (!isNin(x.p.名前)) { const q = x.p.会社 + "|" + x.p.名前; if (見.has(q)) return; 見.add(q); } 外.set(x.p.会社, (外.get(x.p.会社) || 0) + x.n); });
      const 文 = []; gs.flatMap(g => (g.報告 || g.予定).split("\n")).forEach(t => { t = t.replace(/\s+/g, " ").trim(); if (!t || /^(作業)?(終了)?報告$|^作業終了$/.test(z(t)) || 文.some(y => z(y) === z(t))) return; let r = z(t); 外.forEach((n, c) => { r = r.replace(z(c) + n + "名", ""); }); if (r) 文.push(t); });   // 外注の欄に出した「会社名＋人数」だけの行は省く
      const 機 = new Map(); gs.forEach(g => g.機.forEach(m => { if (m.名) 機.set(m.名, Math.max(機.get(m.名) || 0, Number(han(m.数)) || 1)); }));
      if (事務(名)) { const o = 他.get(名) || { 人: [], 文: [] }; 他.set(名, o); 人.forEach(n => { if (!o.人.includes(n)) o.人.push(n); }); 文.forEach(t => { if (!o.文.includes(t)) o.文.push(t); }); return; }
      out.push({ id, 名, sh, 担: 担.map(n => [n, 人.includes(n)]), 人: 人.filter(n => !担.includes(n)), 社, 自: 人.length + 社, 外: [...外], 外計: [...外.values()].reduce((a, n) => a + n, 0), 文, 機: [...機].map(([m, n]) => m + (n > 1 ? "×" + n : "")), 配: !L.length }); }); });
  (H?.他 || []).forEach(r => { const 名 = siteOf(r.id).名前 || r.id.replace(/^n/, ""), L = r.人.filter(n => n && !/[【】]/.test(n) && !出.has(n)); if (!L.length) return; const o = 他.get(名) || { 人: [], 文: [] }; 他.set(名, o); L.forEach(n => { if (!o.人.includes(n)) o.人.push(n); 出.add(n); }); if (!o.文.length && r.内容) o.文.push(r.内容.replace(/\n/g, "／")); });
  return { L: out.sort((a, b) => (a.sh === "夜") - (b.sh === "夜") || (b.自 + b.外計) - (a.自 + a.外計)), 他: [...他] };
}
function renderZen() {
  const { L, 他 } = zenRows(DB.day), 表 = DB.zk ? DB.zk !== "塊" : innerWidth >= 700, 担 = r => r.担.map(([n, y]) => `<span class="${y ? "iku" : "inai"}">${esc(姓(n))}</span>`).join(" "), 人 = r => [...r.人.map(姓), ...(r.社 ? [`ほか${r.社}名`] : [])].map(esc).join("、"), 外 = r => r.外.map(([c, n]) => `<span class="ko">${esc(c || "（会社なし）")}${n || ""}</span>`).join("、"), 名 = r => `<button type="button" class="zs" data-zs="${esc(r.id)}" title="この現場の作業日報を開く">${esc(r.名)}</button>${r.配 ? "<small>※</small>" : ""}`, 計 = f => L.reduce((a, r) => a + r[f], 0), 夜 = L.filter(r => r.sh === "夜").length;
  $("info").innerHTML = `<span class="big">${dayBtn(jp(DB.day))}</span><button class="sub" data-step="-1" title="Alt+PageUp">◀ 前の日</button><button class="sub" data-step="1" title="Alt+PageDown">次の日 ▶</button>${zenSeg()}<span class="seg" role="group" aria-label="出し方">${[["表", "1現場1行の表"], ["塊", "ブロック"]].map(([v, t]) => `<button data-zk="${v}" aria-pressed="${(v === "表") === 表}">${t}</button>`).join("")}</span>${L.length ? "" : none("この日に動いた現場")}<button class="sub" id="bPrint">印刷</button>`;
  $("body").innerHTML = `<div class="paper zen"><div class="zt"><b>${jp(DB.day)}　稼働現場一覧</b><span>${L.length}件（昼${L.length - 夜}・夜${夜}）　延べ 自社 ${計("自")}名　外注 ${計("外計")}名　計 ${計("自") + 計("外計")}名</span></div>
    ${表 ? `<table class="zh"><colgroup>${[3, 13, 8, 17, 14, 4, 25, 16].map(w => `<col style="width:${w}%">`).join("")}</colgroup><thead><tr><th></th><th>現場名</th><th>担当</th><th>作業員</th><th>外注（人数）</th><th>計</th><th>作業内容</th><th>使用機械</th></tr></thead><tbody>${L.map(r => `<tr class="${r.sh === "夜" ? "yo" : ""}"><td class="c">${r.sh}</td><td><b>${名(r)}</b></td><td>${担(r)}</td><td>${人(r)}</td><td>${外(r)}</td><td class="r">${r.自 + r.外計}</td><td>${esc(r.文.join("／"))}</td><td>${esc(r.機.join("、"))}</td></tr>`).join("")}</tbody></table>`
      : `<div class="zb">${L.map(r => `<section class="${r.sh === "夜" ? "yo" : ""}"><h4>${r.sh}　${名(r)}<span>担当 ${担(r) || "―"}　計 ${r.自 + r.外計}名</span></h4>${[["人員", 人(r)], ["外注", 外(r)], ["内容", esc(r.文.join("／"))], ["機械", esc(r.機.join("、"))]].filter(x => x[1]).map(([t, v]) => `<p><i>${t}</i>${v}</p>`).join("")}</section>`).join("")}</div>`}
    ${他.map(([n, o]) => `<p class="zo"><b>${esc(n)}</b>　${esc(o.人.map(姓).join("、"))}${o.文.length ? `　<span>${esc(o.文.join("／"))}</span>` : ""}</p>`).join("")}
    <p class="zn"><span class="iku">担当</span>＝現場に行った　<span class="inai">担当</span>＝行っていない（人数に入れない）${L.some(r => r.配) ? "　※＝日報が無く、配置表から" : ""}</p></div>`;
}
const zenSeg = () => `<span class="seg" role="group" aria-label="現場の数">${[["", "1つの現場"], ["1", "この日の全現場"]].map(([v, t]) => `<button data-zen="${v}" aria-pressed="${!!DB.zen === !!v}">${t}</button>`).join("")}</span>`;
/* 現場別：選んでいる現場だけを、作業日報の書式で出す（2027-01-01 利用者の決まり。常用日報の書式は常用日報だけ）。1つの日報ごとに1つの作業。日報が無い昼夜は配置表から、どちらも無ければ「作業なし」 */
function 現場V(k) {
  const id = DB.sid, L = onSite(id, k), 昼夜 = new Set(L.map(g => g.昼夜)), H = DB.配?.[k], 配 = (H?.場 || []).filter(r => r.id === id && !昼夜.has(r.昼夜)).map(r => ({ ...配G(r, [...new Set([...(r.担 && r.行 ? [r.担] : []), ...r.人])]), 札: "配置表から" })).filter(gHas);
  if (!L.length && !配.length) (H?.他 || []).filter(r => r.id === id && r.人.length).forEach(r => 配.push({ ...配G({ ...r, 内容: r.種 ? r.人.map(n => `${n}　${r.種[n] || "休み"}`).join("\n") : r.内容 }, r.人), 札: "配置表から" }));
  const 班 = [...L, ...配], 無 = !班.length, 天気 = Object.values(DB.日報).map(D => D[k]).filter(d => d && d.班.some(g => g.現場 === id && !g.影)).map(d => d.天気).find(Boolean) || "";
  if (無) 班.push({ ...G(id, "", "昼", "", "", "作業なし", [], []), 始: "", 終: "", 無: true }); 班.forEach((g, i) => { g.id = i + 1; });
  return { 天気, 班, 本: true, 無, ...(L.length ? { 名: [...new Set(L.flatMap(書いた))] } : 無 ? {} : { 配: true }) };
}
function renderJ() {
  if (DB.zen) return renderZen(); V = 現場V(DB.day); renderF(); const s = siteOf(DB.sid).名前, 影 = [...new Set(Object.values(DB.日報).flatMap(D => D[DB.day] ? unpack(D[DB.day]).班.filter(g => g.影 && g.現場 === DB.sid).flatMap(g => g.人.map(p => p.名前 && !isNin(p.名前) ? p.名前 : "")) : []))].filter(n => n && !V.班.some(g => g.人.some(p => p.名前 === n)));
  $("info").innerHTML = `<button class="sub" data-step="-1" title="Alt+PageUp">◀ 前の日</button><button class="sub" data-step="1" title="Alt+PageDown">次の日 ▶</button>${zenSeg()}<b>${esc(s)}　${V.無 ? `<span class="yasu">作業なし</span>` : headTxt(heads(pick1(V.班)))}</b>${V.無 ? `<button class="sub" data-near="-1">◀ 前の日報へ</button><button class="sub" data-near="1">次の日報へ ▶</button>` : ""}${影.length ? `<span class="tan">短い記録にだけ名前がある人：${esc(影.join("、"))}</span>` : ""}<button class="sub" id="bTata" hidden></button><span class="right"><button class="sub" id="bPrint">この日を印刷</button></span>`; たた札();
}
/* 何人かが同じ現場を書いた日も、人を二重に数えない */
const pick1 = gs => { const m = { 昼: [], 夜: [] }; pick(gs.map((g, i) => ({ ...g, 書: g.書 || "配" + i }))).L.forEach(x => m[x.g.昼夜].push({ ...x.p, 名前: isNin(x.p.名前) ? x.n + "名" : x.p.名前 })); return ["昼", "夜"].map(v => ({ 現場: gs[0].現場, 昼夜: v, 人: m[v] })); };

/* 操作 */
const NIGHT = { 昼: ["8:00", "17:00"], 夜: ["21:00", "5:00"] };
function setTimes(g, a, b) {   // 班の時間を変えたら、前の班の時間のままの人だけ合わせる
  g.人.forEach(p => { if (p.始 === g.始) p.始 = a; if (p.終 === g.終) p.終 = b; }); g.始 = a; g.終 = b;
}
function goDay(k) { DB.day = k; load(); store(); render(); $("body").scrollTop = 0; }
document.addEventListener("change", e => {
  const t = e.target, el = t.closest("tbody.han"), g = el && V.班[+el.dataset.g];
  if (t.name === "mi") { if (t.value === "j" && DB.view === "f") { const L = (V?.班 || []).map(g => g.現場).filter(x => x && !事務(siteOf(x).名前)); if (L.length && !L.includes(DB.sid)) { DB.sid = L[0]; DB.zen = false; } } DB.view = t.value; load(); store(); render(); $("body").scrollTop = 0; return; }
  if (t.id === "me" || t.id === "meT") { if (!t.value) return; if (t.id === "meT") DB.view = "f"; DB.me = t.value; if (OD.old) { const w = t.value; OD.直す(); DB.me = w; } load(); store(); render(); return; }
  if (t.id === "sid" || t.id === "fs") { DB[t.id] = t.value; if (t.id === "sid") DB.zen = false; store(); render(); return; }
  if (見()) return;
  if (t.dataset.v) { mark(); V[t.dataset.v] = t.value.trim(); save(); renderDays(); return; }
  if (!g) return;
  mark();
  if (t.dataset.gf) { const f = t.dataset.gf;
    if (f === "始" || f === "終") { const v = normTime(t.value); t.value = v; setTimes(g, f === "始" ? v : g.始, f === "終" ? v : g.終);
      later(el); }
    else { const v0 = t.value.replace(/\s+$/, ""), 済前 = 済(g); if (f === "予定" || f === "報告") 文書き(g, f, v0); else g[f] = v0; if (f === "現場") { g.手 = null; g.選 = !!g.現場; save(); const o = KAKU.用紙の人(g.現場, DB.day); if (o && isJou(g)) toast(`この日の常用日報は ${o} さんが書いています。ここに書いた分は、常用日報を開いたときにそちらへ入ります`); render(); return; } if (f === "予定") el.querySelectorAll("[style*=--yl]").forEach(x => x.style.setProperty("--yl", 予行(g))); if (t.tagName === "TEXTAREA") fit(el); if (f === "予定" || f === "報告") { const b = el.querySelector(".yk"), h = 予札(g), r = el.querySelector("textarea[data-gf=報告]"); if (b) b.remove(); if (h) el.querySelector("textarea[data-gf=予定]").insertAdjacentHTML("afterend", h); if (済前 !== 済(g)) { r.value = 文面(g, "報告"); r.placeholder = 済(g) ? "変更があれば報告" : "作業内容"; } later(el); } } }
  if (t.dataset.ld) { const d = el._d[+t.closest("tr").dataset.r], f = t.dataset.ld;
    if (f === "始" || f === "終" || f === "残") { const v = f === "残" ? han(t.value) : normTime(t.value); 仲(g, d.p).forEach(p => { p[f] = v; }); t.value = v; }
    else if (!writeP(el, g, d, f, t.value.trim())) { undo.pop(); t.value = t.getAttribute("value"); later(el); return; }
    later(el); }
  if (t.dataset.kf) { const i = +t.dataset.k, f = t.dataset.kf, v = f === "数" ? han(t.value) : t.value.trim(), add = i >= g.機.length; t.value = v;
    if (add) { if (!v) { undo.pop(); return; } g.機.push({ ...K(v) }); rows(el, g.機.length + 1); [i, i + 1].forEach(r => rightCells(g, r).forEach((h, x) => { el.querySelector(`tr[data-r="${r}"] [data-x="${x}"]`).innerHTML = h; })); }
    else if (f === "名" && !v) { g.機.splice(i, 1); gone = true; queueMicrotask(() => { for (let r = i; r < el.rows.length; r++) rightCells(g, r).forEach((h, x) => { el.querySelector(`tr[data-r="${r}"] [data-x="${x}"]`).innerHTML = h; }); }); }
    else g.機[i][f] = v; }
  save(); derive(); renderDays();
});
document.addEventListener("input", e => { const t = e.target; if (t.id === "q") { DB.q = t.value; store(); search(); } else if (t.matches(".nis textarea")) fit(t.closest("tbody.han")); });
document.addEventListener("keydown", e => {   // Excel と同じ：Enter・↓ で下、Shift+Enter・↑ で上（変換中は動かない）
  const t = e.target; if (e.isComposing || e.keyCode === 229 || !t.matches(".nis tbody input")) return;
  const up = e.key === "ArrowUp" || (e.key === "Enter" && e.shiftKey); if (!up && e.key !== "Enter" && e.key !== "ArrowDown") return;
  e.preventDefault(); const y = t.getBoundingClientRect().top, c = t.dataset.c === "数" ? "人" : t.dataset.kf && e.key === "Enter" && !up ? "機名" : t.dataset.c; gone = false; t.blur(); flush(); const dn = gone ? -5 : 5, 移 = () => {
  const L = [...document.querySelectorAll(`.nis tbody input[data-c="${c}"]`)].map(x => [x, x.getBoundingClientRect().top - y]).filter(x => up ? x[1] < -5 : x[1] > dn), n = up ? L[L.length - 1] : L[0];
  const go = n ? n[0] : [...document.querySelectorAll(`.nis tbody input[data-c="${c}"]`)].find(x => Math.abs(x.getBoundingClientRect().top - y) < 5); if (go) { go.focus(); go.select(); } };
  t.dataset.kf ? queueMicrotask(移) : 移();   // 機械を消したときは、行を詰め終わってから移る
});
/* 機械の欄（2027-01-02 利用者の指示）：Tab で右へ（備考の次は、次の行の使用機材）、Shift+Tab で左へ。Enter はどの列からでも次の行の使用機材へ（上の処理）。新しい機械は、名前を入れて初めて右の欄ができるので、決めてから移る */
document.addEventListener("keydown", e => {
  const t = e.target, f = t.dataset?.kf; if (e.key !== "Tab" || !f || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.altKey || e.metaKey) return;
  const R = ["名", "規格", "数", "リース", "所有"], g = t.closest("tbody.han").dataset.g, i = +t.dataset.k, 空 = f === "名" && !t.value.trim(), at = (r, x) => document.querySelector(`tbody.han[data-g="${g}"] [data-k="${r}"][data-kf="${R[x]}"]`);
  let r = i, x = R.indexOf(f) + (e.shiftKey ? -1 : 1); if (x > 4) { r++; x = 0; } else if (x < 0) { r--; x = 4; } if (r < 0 || (空 && !at(i, 1) && !e.shiftKey)) return;   // 何も書いていない行の先と、いちばん上の左は、ふつうの動き
  e.preventDefault(); t.blur(); flush(); queueMicrotask(() => { const go = 空 && !e.shiftKey ? at(i, 0) : at(r, x); if (go) { go.focus(); go.select(); } });
});
document.addEventListener("keydown", e => {   // Alt+PageUp＝前の日、Alt+PageDown＝次の日（詳細日報と同じ向き）。打ちかけの欄は、確定してから移る
  if (!e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || (e.key !== "PageUp" && e.key !== "PageDown") || document.querySelector("dialog[open]")) return;
  e.preventDefault(); if (e.isComposing || e.keyCode === 229) return;
  const a = document.activeElement, c = a?.closest(".nis tbody") ? a.dataset.c : ""; if (a && a !== document.body) a.blur();
  goDay(addDay(DB.day, e.key === "PageUp" ? -1 : 1)); if (XL.S) XL.置く(); else if (c) document.querySelector(`.nis tbody input[data-c="${c}"]`)?.focus();
});
function addWork(sh) { mark(); if (V.班.length === 1 && !gEdit(V.班[0]) && !V.班[0].現場) V.班 = []; V.班.push(newG(sh)); 見せ班(V.班[V.班.length - 1]); save(); render(); const s = document.querySelectorAll("tbody.han"), x = s[s.length - 1]; x.scrollIntoView({ block: "nearest" }); x.querySelector("[data-gf=場所]").focus(); }
document.addEventListener("click", e => {
  const b = e.target.closest("button"), 開 = b?.dataset.hirab || (!b && e.target.closest("tr[data-hira]")?.dataset.hira);
  if (開) { 面.開.add(+開); render(); document.querySelector(`[data-tojib="${開}"]`)?.focus({ preventScroll: true }); return; }
  if (b?.dataset.tojib) { const k = b.dataset.tojib; 面.開.delete(+k); render(); document.querySelector(`[data-hirab="${k}"]`)?.focus({ preventScroll: true }); return; }
  if (b?.dataset.gyo !== undefined) { 業 = b.dataset.gyo; render(); $("body").scrollTop = 0; return; }
  if (b?.dataset.yuba !== undefined) { const y = $("body").scrollTop; 誘場 = b.dataset.yuba; render(); $("body").scrollTop = y; [...document.querySelectorAll("[data-yuba]")].find(x => x.dataset.yuba === 誘場)?.focus({ preventScroll: true }); return; }
  if (b?.dataset.men) { 面.型 = b.dataset.men; localStorage.setItem("sagyou_men", 面.型); 面.開.clear(); render(); $("body").scrollTop = 0; return; }
  if (b?.dataset.menp) { 面.今 = +b.dataset.menp; render(); $("body").scrollTop = 0; return; }
  if (b?.dataset.mena !== undefined) { if (V.班.every(見班)) 面.開.clear(); else V.班.forEach(g => 面.開.add(g.id)); render(); return; }
  if (!b && 見()) return;
  if (!b) { const td = e.target.closest(".nis td"), bo = td && td.closest("tbody"); if (!td || td.matches(".tool,.gap")) return;
    if (XL.鼠) return;   // マウスでは、押しても選ぶだけ（hyou.js）。空いた所を押しても作業は増やさない。増やすのは「＋昼」「＋夜」「＋予定」（2027-01-02 利用者の指示）
    if (bo.matches(".han") && !td.querySelector("input,textarea")) { const x = td.dataset.x; const L = bo.querySelectorAll(x === "b" || x === "t" ? "[data-ld=会]" : "[data-kf=名]"); if (L.length) L[L.length - 1].focus(); }   // 空いた行を押したら、次に書く欄へ
    return; }
  const d = b.dataset, el = b.closest("tbody.han"), gi = el ? +el.dataset.g : -1, g = V.班[gi];
  const go = f => { mark(); f(); save(); render(); };
  if (d.close !== undefined) return b.closest("dialog").close();
  if (d.cal !== undefined) return openCal();
  if (d.near) { nearDay(+d.near, true); load(); store(); return render(); }
  if (d.tata !== undefined) { const x = 表の(g, el._d[+b.closest("tr").dataset.r].p); 畳める(g, x.h.会社, !畳む(g, x)); return render(); }
  if (b.id === "bTata") { 畳.全 = !!b.dataset.to; 畳.別.clear(); localStorage.setItem("sagyou_tatamu", 畳.全 ? "1" : ""); return render(); }
  if (d.moto !== undefined) return 元に(b, g);
  if (d.nao !== undefined) { const t = [g.現場, g.昼夜]; DB.me = Object.keys(DB.日報).find(w => z名(w) === z名(KAKU.me())) || DB.me; DB.view = "f"; load(); store(); const i = V.班.findIndex(x => x.現場 === t[0] && x.昼夜 === t[1]); 見せ班(V.班[i]); render(); document.querySelector(`tbody.han[data-g="${i}"]`)?.scrollIntoView({ block: "center" }); return; }
  if (d.ta) { DB.sid = d.ta; DB.view = "j"; DB.zen = false; load(); store(); render(); $("body").scrollTop = 0; return; }
  if (d.hen !== undefined) return openHen(gi); if (d.yk !== undefined) return 予換(g); if (d.jopen !== undefined) return 常へ(g); if (b.id === "bYomi") return OD.read(); if (b.id === "bWatashi") return 私にする(); if (b.id === "bJibun") { DB.me = Object.keys(DB.日報).find(w => z名(w) === z名(KAKU.me())); load(); store(); return render(); }
  if (見() && !(d.view || d.day || d.step || d.today !== undefined || d.mon || d.year || d.jsum || d.men || d.mode || d.jump || d.zen !== undefined || d.zk || d.zs || b.id === "bPrint" || b.id === "bPrintM")) return;   // OneDrive の日報は見るだけ
  if (d.view) { DB.view = d.view; store(); render(); $("body").scrollTop = 0; return; }
  if (d.day) return goDay(d.day);
  if (d.step) return goDay(addDay(DB.day, +d.step));
  if (d.today !== undefined) return goDay(addDay(new Date().toLocaleDateString("sv"), 0));
  if (d.mon) return goDay(d.mon === DB.day.slice(0, 7) ? DB.day : Object.keys(dayMap()).filter(k => k.startsWith(d.mon)).sort()[0] || d.mon + "-01");
  if (d.year) { const y = +DB.day.slice(0, 4) + +d.year; return goDay(`${y}-${DB.day.slice(5, 7)}-01`); }
  if (d.zen !== undefined) { DB.zen = !!d.zen; store(); render(); $("body").scrollTop = 0; return; }
  if (d.zk) { DB.zk = d.zk; store(); render(); return; }
  if (d.zs) { DB.sid = d.zs; DB.zen = false; store(); render(); $("body").scrollTop = 0; return; }
  if (d.jsum) { DB.jsum = d.jsum; store(); render(); return; }
  if (d.mode) { DB.mode = d.mode; store(); render(); return; }
  if (d.jump) { DB.me = d.w; DB.view = "f"; return goDay(d.jump); }
  if (d.add) return addWork(d.add);
  if (d.split) return go(() => { const [a, pa, c, pc] = d.split.split(",").map(Number); Object.assign(V.班[a].人[pa], { 始: "8:00", 終: "12:00" }); Object.assign(V.班[c].人[pc], { 始: "13:00", 終: "17:00" }); });
  if (b.id === "bUndo") { if (!undo.length) return toast("元に戻すものはありません"); redo.push(JSON.stringify(V)); V = JSON.parse(undo.pop()); save(); render(); return toast("1つ前に戻しました"); }
  if (b.id === "hWx") return openWx(); if (b.id === "bYotei") return TORI.open(); if (b.id === "bTorike") return TORI.取消(); if (b.id === "bYasu") return openDlg($("dYas"));
  if (b.id === "bCopy") { if (V.班.some(g => !g.参 && gEdit(g))) return toast("この日はもう書いてあります。空いている日で使ってください"); const M = 自日(), k = Object.keys(M).filter(x => x < DB.day).sort().pop(); if (!k) return toast("これより前の日報がありません");
    go(() => { const v = unpack(M[k]); V.班 = v.班.filter(x => !x.担 && !休組(x)).map((x, i) => ({ ...x, 手: null, id: i + 1, rid: KAKU.uid(), 詳: false, 用紙: false, 部: 0, 変更: [], 添: false, 影: false })); }); return toast(`${jp(k)}の日報を写しました。違う所を直してください`); }
  if (b.id === "bPrint") { MONTH = false; buildPrint(); return print(); }
  if (b.id === "bPrintM") { MONTH = true; if (!buildPrint()) { MONTH = false; return toast("この月の日報はまだありません"); } return print(); }
    if (!g) return;
  if (d.sh !== undefined) { if (g.昼夜 !== d.v) go(() => { const n = NIGHT[d.v]; g.人.forEach(p => { p.始 = n[0]; p.終 = n[1]; }); [g.始, g.終] = n; g.昼夜 = d.v;   /* 昼夜が変われば、時間は全員その定時に */ }); return; }
  if (d.jou !== undefined) return go(() => { const v = !isJou(g); g.手 = v === inKikan(siteOf(g.現場), DB.day) ? null : v; });
  if (d.up !== undefined || d.dn !== undefined) { const j = gi + (d.up !== undefined ? -1 : 1); if (j < 0 || j >= V.班.length) return; return go(() => { [V.班[gi], V.班[j]] = [V.班[j], V.班[gi]]; }); }
  if (d.toru !== undefined) { go(() => 採る(g)); return toast(`${siteOf(g.現場).名前 || "この作業"} を自分の日報に入れました`); }
  if (d.gdel !== undefined) { go(() => { V.班.splice(gi, 1); if (!V.班.length) V.班.push({ ...newG(), 現場: "" }); }); return toast("作業を消しました（「元に戻す」で戻せます）"); }
  if (d.who !== undefined) { const p = el._d[+b.closest("tr").dataset.r].p, L = XL.人々(), H = 仲(V.班[gi], p); return L.some(x => !H.includes(x.p)) && L.length > 1 && L.some(x => x.p === p) ? openKou(L) : openWho(gi, p); }   // 何人も選んでいて、その中の「職種」を押したら、まとめて入れる
  if (d.pick !== undefined) return openHito(gi);
  if (d.tasu !== undefined) { const q = el.querySelector(".who.new [data-ld=会]"); q.scrollIntoView({ block: "center" }); return q.focus(); }
});
/* 見るだけの日報で打とうとしたら、理由と書き方を知らせる */
function 見札() { const m = KAKU.me(); toast(DB.view === "j" ? V.班.some(私の班) ? "現場別は見るだけです。左の「この日報を直す」を押すと直せます" : "現場別は見るだけです。直せるのは、書いた人だけです" : m && z名(DB.me) !== z名(m) ? `${DB.me} さんの日報は見るだけです。書くときは、右上の「自分（${m}）の日報へ」を押してください` : m ? "この月を読んでいます。読み終わると書けます" : "見るだけです。書くときは、右上のボタンで自分の名前を選んでください"); }
document.addEventListener("keydown", e => { if (!e.target.matches?.(".nis input,.nis textarea") || !見() || e.ctrlKey || e.altKey || e.metaKey) return; if (e.key.length === 1 || e.keyCode === 229 || ["Process", "Backspace", "Delete", "F2"].includes(e.key)) 見札(); });
document.addEventListener("dblclick", e => { if (見() && e.target.matches?.(".nis input,.nis textarea")) 見札(); });
let W = null;
function openWho(gi, p) { const g = V.班[gi], h = isHead(p); W = { g, p, 会: p.会社 }; $("whoT").textContent = `作業${gi + 1} の${h ? "会社と人数" : "作業員"}`; $("whoL").textContent = h ? "人数" : "名前"; $("whoKai").hidden = !p.会社; $("whoDel").textContent = h ? "この会社を消す" : "この人を消す"; $("whoC").value = p.会社; $("whoN").value = h ? 表の(g, p).計 : p.名前; $("whoK").value = p.工種; const y = W.y = h && is誘業(p.会社); $("whoAB").hidden = !y; if (y) { const L = coms(g).filter(x => x.h.会社 === p.会社), un = r => L.filter(x => 誘区(x.h.工種) === r).reduce((a, x) => a + ninOf(x.h.名前), 0); $("whoN").value = L.reduce((a, x) => a + x.計, 0); const M = 表の(g, p), q = 内訳(g, M); $("whoA").value = (q ? q.A : un("A")) || ""; $("whoB").value = (q ? q.B : un("B")) || ""; if (誘区(p.工種)) $("whoK").value = "誘導員"; } openDlg($("dWho")); }
function put誘(g, p, c, n, a, b, k) {   // 誘導員の会社：名前を書いていない人数を A・B・区分なしの行に分ける。戻り値＝できない理由
  const L = coms(g).filter(x => x.h.会社 === p.会社), N = L.flatMap(x => x.n), un = n - N.length; if (un < 0) return `名前が ${N.length}人書いてあります。減らすときは名前を消してください`; if (a + b > un) return `A と B の合計が、${N.length ? "名前の無い" : ""}人数（${un}名）より多くなっています`;
  const at = g.人.indexOf(L[0].h), t = L.map(x => x.h).find(x => x.名前) || p, mk = (q, m) => P(c, m ? m + "名" : "", q, t.始 || g.始, t.終 || g.終, m ? t.残 : ""), rest = un - a - b, H = [[k, rest], ["誘導員A", a], ["誘導員B", b]].filter(([, m], i) => m || (!i && (N.length || !un))).map(x => mk(...x)); N.forEach(q => { q.会社 = c; });
  L.forEach(x => delCom(g, x.h)); g.人.splice(at, 0, H[0], ...N, ...H.slice(1)); return "";
}
$("dWho").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !W) return; const { g, p } = W, h = isHead(p), c = $("whoC").value.trim(), n = $("whoN").value.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (b.id === "whoKai") { $("dWho").close(); return KAI.開く(g, p.会社); }
  if (b.id === "whoDel") { mark(); if (h) 消社(g, p); else delName(g, p); }
  else if (b.id === "whoOk") { const k = readC(n).数; if (h ? k == null : !n || k != null) return toast(h ? "人数は数字で入れてください" : "名前を入れてください（人数は会社の行に書きます）");
    if (W.y && h && is誘業(c)) { const [a, b2] = ["whoA", "whoB"].map(i => { const v = $(i).value.trim(); return v ? readC(v).数 : 0; }); if (a == null || b2 == null) return toast("A・B の人数は数字で入れてください"); mark(); const X = coms(g).filter(x => x.h.会社 === p.会社), 名 = X.some(x => x.n.length), 計 = X.reduce((s, x) => s + x.計, 0); let m = ""; if (名 && 仲(g, p).length > 1) { if (!人数入れ(g, p, { A: a, B: b2 }, k)) return void undo.pop(); 改社(g, coms(g).find(x => x.h.会社 === W.会).h, c); } else if (!名) { 区入れ(g, p.会社, 0, 0); m = put誘(g, p, c, k, a, b2, $("whoK").value.trim()); } else if (a + b2 > k) m = `A と B の合計が、人数（${k}名）より多くなっています`; else if (X.length > 1 && k !== 計) m = "人数は、会社の行ごとに直してください"; else if (X.length === 1 && !setTotal(g, p, k)) return void undo.pop(); else if (X.length === 1 && a + b2) { if (!人数入れ(g, p, { A: a, B: b2 }, k)) return void undo.pop(); 改社(g, p, c); 区移(g, W.会, c); if (!誘区($("whoK").value)) p.工種 = $("whoK").value.trim(); } else { X.forEach(x => [x.h, ...x.n].forEach(z => { z.会社 = c; })); 区入れ(g, W.会, 0, 0); 区入れ(g, c, a, b2); p.工種 = $("whoK").value.trim(); } if (m) { undo.pop(); return toast(m); } $("dWho").close(); save(); render(); return; }
    mark(); if (h) { const M = 表の(g, p); if (M.頭 ? k !== M.計 : !setTotal(g, p, k)) { undo.pop(); if (M.頭) toast("会社を変えるときは、人数はそのままにしてください"); return; } 改社(g, p, c); 区移(g, W.会, c); }
    else { p.名前 = n; if (c !== p.会社) { const o = coms(g).find(x => x.n.includes(p)); g.人.splice(g.人.indexOf(p), 1); if (o.計 === 1) delCom(g, o.h); p.会社 = c; g.人 = norm([...g.人, p], g); } }
    p.工種 = $("whoK").value.trim(); } else return;
  $("dWho").close(); save(); render(); });

/* 選んだ人に、同じ職種をまとめて入れる（2027-01-02 利用者の指示） */
let 職W = null;
function openKou(L) {
  if (見()) return 見札(); if (!L.length) return toast("作業員の行を選んでください"); 職W = L.map(x => x.p); const K = [...new Set(職W.map(p => p.工種))], C = [...new Set(職W.map(p => p.会社))]; $("kouT").textContent = `選んだ ${職W.reduce((a, p) => a + ninOf(p.名前), 0)}人の職種`; $("kouL").textContent = 職W.map(p => isNin(p.名前) ? `${p.会社} ${p.名前}` : p.名前).join("、");
  const x = $("kouK"); x.value = K.length === 1 ? K[0] : ""; x.placeholder = K.length > 1 ? "いまは人によって違います" : ""; x.dataset.co = C.find(is誘業) || C[0] || ""; openDlg($("dKou")); x.focus(); setTimeout(() => x.click());
}
function 職入れ() { const k = $("kouK").value.normalize("NFKC").trim(), L = 職W; if (!L) return; if (!k && new Set(L.map(p => p.工種)).size > 1) return toast("職種を選んでください"); $("dKou").close(); 職W = null; if (!L.every(p => V.班.some(g => g.人.includes(p)))) return toast("日報が変わったので、もう一度選んでください"); if (L.every(p => p.工種 === k)) return XL.戻る(); mark(); L.forEach(p => { p.工種 = k; }); save(); render(); XL.戻る(); toast(k ? `${L.length}行に「${k}」を入れました` : `${L.length}行の職種を消しました`); }
$("kouOk").addEventListener("click", 職入れ); $("kouK").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); 職入れ(); } });

/* 窓：帯で動かす・外を押しても閉じない */
function openDlg(d) { d.showModal(); OOKI.窓(d); d.style.left = Math.max(4, (innerWidth - d.offsetWidth) / 2) + "px"; d.style.top = Math.max(4, (innerHeight - d.offsetHeight) / 3) + "px"; }
document.querySelectorAll(".dh").forEach(h => h.addEventListener("pointerdown", e => { if (e.target.closest("button")) return; const d = h.parentElement, x = e.clientX - d.offsetLeft, y = e.clientY - d.offsetTop; h.setPointerCapture(e.pointerId);
  const mv = q => { d.style.left = Math.min(innerWidth - 60, Math.max(60 - d.offsetWidth, q.clientX - x)) + "px"; d.style.top = Math.min(innerHeight - 40, Math.max(0, q.clientY - y)) + "px"; }; h.addEventListener("pointermove", mv); h.addEventListener("lostpointercapture", () => h.removeEventListener("pointermove", mv), { once: true }); }));
/* 日を選ぶカレンダー（2027-01-02 利用者の指示で、配置表と同じ、年と月を選べる形。日報が無い日も、これから書くので押せる。2027-01-01 利用者：日付を押すと、日報が書いてある日に丸が付くカレンダー）。記入者別＝その人の日報、現場別＝その現場の日報 */
const dayBtn = t => `<button type="button" class="dayb" data-cal title="押すとカレンダーから日を選べます">${t}</button>`;
let calYM = "";
function openCal() { document.activeElement?.blur(); calYM = DB.day.slice(0, 7); drawCal(); if (!$("dCal").open) openDlg($("dCal")); }
function drawCal() {
  const D = dayMap(), today = new Date().toLocaleDateString("sv"), days = monthDays(calYM), J = DB.view === "j", H = days.filter(k => D[k]);
  const Y = calYM.slice(0, 4), 有 = {}, 名 = {}; Object.entries(D).forEach(([k, d]) => [k.slice(0, 4), k.slice(0, 7)].forEach(q => { const m = d.名 ? 名 : 有; m[q] = (m[q] || 0) + 1; }));
  const 札 = (q, t, at, on) => `<button type="button" data-${at}="${q}" aria-pressed="${on}"${有[q] || 名[q] ? "" : ` class="none"`}>${t}<small>${有[q] || !名[q] ? (有[q] || 0) + "日" : "名前 " + 名[q] + "日"}</small></button>`;
  $("calY").innerHTML = [...new Set([...Object.keys(D).map(k => k.slice(0, 4)), Y, today.slice(0, 4)])].sort().map(y => 札(y, y + "年", "cy", y === Y)).join("");
  $("calM").innerHTML = Array.from({ length: 12 }, (_, i) => 札(`${Y}-${pad(i + 1)}`, i + 1 + "月", "cq", i + 1 === +calYM.slice(5))).join("");
  $("calTtl").textContent = `${+calYM.slice(0, 4)}年 ${+calYM.slice(5)}月`; $("calInfo").textContent = `${J ? DB.zen ? "全部の現場" : siteOf(DB.sid).名前 : DB.me + " さん"}　この月の日報 ${H.filter(k => !D[k].名).length}日${H.some(k => D[k].名) ? `・名前だけ ${H.filter(k => D[k].名).length}日` : ""}`;
  $("calGrid").innerHTML = [...WD].map((x, i) => `<b class="${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${x}</b>`).join("") + "<span></span>".repeat(new Date(days[0] + "T00:00").getDay()) + days.map(k => {
    const has = !!D[k], 全 = has && J && DB.zen ? zenRows(k).L : null, gs = has && !全 ? (J ? onSite(DB.sid, k) : unpack(D[k]).班) : [], hd = heads(J ? pick(gs).L.map(x => ({ 昼夜: x.g.昼夜, 人: [x.p] })) : gs), n = 全 ? 全.reduce((a, r) => a + r.自 + r.外計, 0) : hd.昼 + hd.夜, what = has && !n ? (gs.some(g => /休工|休み|中止/.test(g.報告 + g.予定)) ? "休工" : "記入あり") : "";
    return `<button type="button" data-cd="${k}" class="${wdCls(k)}${has ? (D[k].名 ? " na" : " has") : ""}${k === DB.day ? " on" : ""}${k === today ? " today" : ""}" title="${jp(k)}${has ? (D[k].名 ? "　ほかの人の日報・配置表に名前あり" : "　日報あり") + (n ? " " + n + "名" : "") : ""}"><span class="cdn">${+k.slice(8)}</span>${has ? `<span class="pp">${n ? n + "名" : what}</span>` : !J && 担日(k) ? `<span class="pp">担当</span>` : ""}</button>`; }).join("") + "<span></span>".repeat(6 - new Date(days[days.length - 1] + "T00:00").getDay());
}
$("dCal").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.cm) { const t = new Date(+calYM.slice(0, 4), +calYM.slice(5) - 1 + +d.cm, 1); calYM = `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; return drawCal(); }
  if (d.cy || d.cq) { calYM = d.cq || d.cy + calYM.slice(4); drawCal(); $("dCal").querySelector(d.cq ? `[data-cq="${d.cq}"]` : `[data-cy="${d.cy}"]`)?.focus(); return; }
  if (d.cn) { const at = DB.day; nearDay(+d.cn, true); if (DB.day === at) return; } else if (d.ct !== undefined) DB.day = new Date().toLocaleDateString("sv"); else if (d.cd) DB.day = d.cd; else return;
  $("dCal").close(); goDay(DB.day); });
/* ---------- 2027-01-01 作業日報で足したもの ---------- */
const z名 = v => YOTEI.nk(v);
const 私の班 = g => DB.view === "j" && !!KAKU.me() && 書いた(g).some(w => w && z名(w) === z名(KAKU.me())), 直札 = g => 私の班(g) ? `<br><button data-nao title="記入者別の自分の日報へ移って直します">この日報を直す</button>` : "";
/* 取り込み済みの日報を直した作業。元の記録は変えずに、直した分を別に持っている（onedrive.js の 直し） */
const 直印 = g => !g.直 ? "" : `<span class="kaki">直した日報${g.直 === 2 ? "<br><b>元の記録が、あとで変わっています</b>" : ""}</span>${見() || !g.rid ? "" : `<button data-moto title="直した分を捨てて、元の記録を出します">元の記録に戻す</button>`}`;
async function 元に(b, g) {   // 2回押して戻す
  if (!b.dataset.moto) { b.dataset.moto = "1"; const t = b.textContent; b.textContent = "もう一度押すと戻ります"; setTimeout(() => { if (b.isConnected) { b.dataset.moto = ""; b.textContent = t; } }, 5000); return; }
  b.disabled = true; const k = DB.day; try { await KAKU.flush(); await OD.元へ(k, b.dataset.rid || g.rid); undo = []; redo = []; OD.作り直す(); load(); render(); toast("元の記録に戻しました"); } catch (e) { console.warn(e); b.disabled = false; toast("戻せませんでした。もう一度押してください"); }
}
const 常札 = g => { if (!g.現場) return ""; const o = DB.view === "f" && !g.詳 && isJou(g) ? KAKU.用紙の人(g.現場, DB.day) : ""; return g.詳 || g.用紙 || isJou(g) ? `<span class="kaki jou2">${g.詳 || g.用紙 ? isJou(g) ? "常用日報の用紙" : "常用日報の画面で書いた日報" : o ? esc(o) + " さんの常用日報があります" : "常用の現場"}</span><button data-jopen title="同じ日報を、常用日報の画面（A4の用紙の形）で開きます">常用日報で開く</button>` : ""; };
const 変札 = (g, gi) => g.変更 && g.変更.length ? `<button class="hen" data-hen title="${esc(g.変更.slice(-3).map(x => `${x.項}：${x.前} → ${x.後 || "（消した）"}`).join("\n"))}">予定が変わりました ${g.変更.length}件</button>` : "";
function 取札() { const L = V.取 || []; return L.length ? `<h3>取りやめた作業</h3><table class="oth">${L.map(x => `<tr><td class="w">${esc(x.いつ)}<br>${esc(x.だれ)}</td><td class="n"><s>${esc(x.現場)}　${esc(x.予定)}</s></td></tr>`).join("")}</table>` : ""; }
function 名札() {
  const m = KAKU.me(), e = $("watashi"), 自 = m && z名(DB.me) === z名(m);
  e.innerHTML = DB.view !== "f" ? "" : 自 ? OD.読済(DB.day) ? `<span class="jib">✎ 書けます</span><span id="hozon" aria-live="polite">${esc(KAKU.状態)}</span>` : `<span class="miru">この月を読んでいます（読み終わると書けます）</span>` : `<span class="miru">見るだけ</span>${m ? `<button class="sub" id="bJibun">自分（${esc(m)}）の日報へ</button>` : ""}<button class="sub" id="bWatashi">${m ? "自分の名前を替える" : `わたしは「${esc(DB.me)}」です`}</button>`;
}
function 私にする() {
  const d = $("dNa"), L = MASTER[SELF].map(x => x[0]); $("naL").innerHTML = L.map(n => `<button data-nm="${esc(n)}">${esc(n)}</button>`).join("") || `<p class="note">名簿を読めませんでした</p>`; openDlg(d);
}
$("dNa").addEventListener("click", e => { const b = e.target.closest("[data-nm]"); if (!b) return; const n = b.dataset.nm; KAKU.flush(); let o = {}; try { o = JSON.parse(localStorage.getItem("nippou_me_v3")) || {}; } catch { } localStorage.setItem("nippou_me_v3", JSON.stringify({ ...o, name: n }));
  const k = Object.keys(DB.日報).find(w => z名(w) === z名(n)) || n; DB.日報[k] ||= {}; DB.me = k; DB.view = "f"; $("dNa").close(); load(); store(); render(); toast(`${n} さんの日報を書きます`); });
async function 常へ(g) { await window.appMenuBefore(); const s = siteOf(g.現場); HX.go("shousai", `?open=entry&code=${encodeURIComponent(s.コード || "")}&name=${encodeURIComponent(s.名前)}&d=${DB.day}`); }
function openHen(gi) {
  const g = V.班[gi], s = t => esc(t || "（なし）").replace(/\n/g, "<br>"); $("henT").textContent = `予定の変わり方　${siteOf(g.現場).名前}`;
  $("henL").innerHTML = `<table class="hent"><tr><th>いつ・だれ</th><th>何を</th><th>前の予定</th><th>変わったあと</th></tr>${[...g.変更].reverse().map(x => `<tr><td>${esc(x.いつ.replace(/-/g, "/"))}<br>${esc(x.だれ)}</td><td>${esc(x.項)}</td><td><s>${s(x.前)}</s></td><td><b>${s(x.後)}</b></td></tr>`).join("")}</table>`; openDlg($("dHen"));
}
const 予定数 = () => { const e = $("yotN"); if (!e || 見()) return; const n = TORI.数(); e.textContent = n ? `　${n}件` : ""; };
/* 休み */
/* 天気を選ぶ窓（2027-01-01 利用者「天候欄を本番と同じつくりにする」。常用日報の窓と同じ。晴・雨・曇り・雪・風からいくつでも、押した順。つまむか ◀▶ で入れ替え）。入る字は前と同じ「晴/曇」の形 */
const WX5 = [["晴", "晴"], ["雨", "雨"], ["曇", "曇り"], ["雪", "雪"], ["風", "風"]];
let WXS = [];
const wxSplit = v => [...new Set(String(v || "").split(/[\/／・、,\s]+/).filter(Boolean).map(x => x === "曇り" ? "曇" : x === "晴れ" ? "晴" : x))];
function openWx() { if (見()) return 見札(); WXS = wxSplit(V.天気); drawWx(); openDlg($("dWx")); }
function drawWx() {
  $("wxPick").innerHTML = WX5.map(([v, t]) => { const i = WXS.indexOf(v); return `<button type="button" class="sub" data-wx="${v}" aria-pressed="${i >= 0}">${t}${i >= 0 ? `<small>${i + 1}</small>` : ""}</button>`; }).join("");
  $("wxOrder").innerHTML = WXS.map((v, i) => `<span class="wxc" data-wxi="${i}"><button type="button" data-wxm="-1" title="前へ"${i ? "" : " disabled"}>◀</button><b title="つまんで動かす">${esc((WX5.find(x => x[0] === v) || [v, v])[1])}</b><button type="button" data-wxm="1" title="後ろへ"${i < WXS.length - 1 ? "" : " disabled"}>▶</button></span>`).join("") || `<span class="note">まだ選んでいません</span>`;
  $("wxNow").textContent = WXS.join("/") || "（空）";
}
$("dWx").addEventListener("click", e => {
  const p = e.target.closest("[data-wx]"), m = e.target.closest("[data-wxm]");
  if (p) { const v = p.dataset.wx; WXS = WXS.includes(v) ? WXS.filter(x => x !== v) : [...WXS, v]; drawWx(); $("wxPick").querySelector(`[data-wx="${v}"]`)?.focus(); }
  else if (m) { const i = +m.closest("[data-wxi]").dataset.wxi, j = i + +m.dataset.wxm; if (j < 0 || j >= WXS.length) return; [WXS[i], WXS[j]] = [WXS[j], WXS[i]]; drawWx(); }
  else if (e.target.closest("#wxClr")) { WXS = []; drawWx(); }
  else if (e.target.closest("#wxOk")) { $("dWx").close(); const v = WXS.join("/"); if (v === String(V.天気 || "") || 見()) return; mark(); V.天気 = v; save(); render(); $("hWx")?.focus(); }
});
{ // つまんで並べ替え（マウス・指）。隣の札の真ん中を越えたら入れ替える
  let at = -1; const box = $("wxOrder"), end = () => { at = -1; box.querySelectorAll(".drag").forEach(x => x.classList.remove("drag")); }, 印す = () => box.querySelector(`[data-wxi="${at}"]`)?.classList.add("drag");
  box.addEventListener("pointerdown", e => { const c = e.target.closest("[data-wxi]"); if (!c || e.target.closest("button")) return; e.preventDefault(); at = +c.dataset.wxi; box.setPointerCapture(e.pointerId); 印す(); });
  box.addEventListener("pointermove", e => { if (at < 0) return; let to = 0;
    [...box.querySelectorAll("[data-wxi]")].forEach((c, i) => { if (i === at) return; const r = c.getBoundingClientRect(); if (e.clientY > r.bottom || (e.clientY >= r.top && e.clientX > (r.left + r.right) / 2)) to++; });
    if (to !== at) { const [v] = WXS.splice(at, 1); WXS.splice(to, 0, v); at = to; drawWx(); 印す(); } });
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}
$("dYas").addEventListener("click", e => { const b = e.target.closest("[data-yasu]"); if (!b) return; const t = b.dataset.yasu || $("yasuT").value.trim(); if (!t) { $("yasuT").focus(); return toast("休みの理由を書いてください"); }
  mark(); V.班 = V.班.filter(g => !休組(g) && (g.参 || g.現場 || gEdit(g))); V.班.unshift({ ...newG(), 現場: OD.siteFor({ 行先: "休み" }).id, 始: "", 終: "", 報告: t, 手: null, 人: [P(SELF, "", "", "", ""), P(SELF, DB.me, "", "", "")] }); $("dYas").close(); save(); render(); toast(`休み（${t}）にしました`); });
function 画面を待つ() { $("body").innerHTML = `<p class="machi">日報を読む準備をしています…</p>`; }
document.addEventListener("visibilitychange", () => { if (!document.hidden && DB.ready && !KAKU.待ち && Date.now() - (window._yonda || 0) > 120000) { window._yonda = Date.now(); OD.read(); } }); window._yonda = Date.now();
