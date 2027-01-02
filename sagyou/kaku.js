"use strict";
/* 作業日報を書く（2027-01-01 利用者：作業日報と常用日報は別物だが、どちらかに入れれば、もう一方にも反映される）
   ・作業報告カレンダー・常用日報・日報スマホと同じファイル（工程データ\日報\個人_<名>_<年月>.json）の、同じ行を直す。別の写しは作らない。
   ・請負の現場＝短い行（作業行・人・外注・機械）。ここに入らないもの（施工箇所・工種・人ごとの時間・機械の台数やリース№）は 行.詳しく に持つ。ほかのアプリはこれをそのまま残す。
   ・常用の現場＝行.書式（常用日報の用紙）。用紙の中身を直し、行の 人・外注・機械・作業行 も常用日報（writer.js の rowOfDay）と同じ形で作り直す。
   ・書くのは自分の日報だけ。書く直前にファイルを読み直し、自分が変えた項目だけを入れる（If-Match。ほかの端末と重なったら読み直してもう一度）。
   ・予定の変わり方は 行.予定の変更 ＝ [{ 番, いつ, だれ, 項, 前, 後 }] に残す。取りやめた作業は 日.取りやめ。 */
const KAKU = (() => {
  const J = o => JSON.parse(JSON.stringify(o)), z = v => String(v ?? "").normalize("NFKC").replace(/\s/g, ""), tx = v => String(v ?? "");
  const now = () => { const d = new Date(); return d.toLocaleDateString("sv") + " " + d.toTimeString().slice(0, 8); }, today = () => new Date().toLocaleDateString("sv");
  const uid = () => "sg" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const has = f => !!f && [...(f.上 || []), ...(f.下 || []), ...(f.外注 || [])].some(r => r && r.some(v => v !== "" && v != null));
  const 名無 = v => v === "（名前未定）" || isNin(v), 人数 = v => z(v) === "(名前未定)" ? 1 : ninOf(v);
  let 社名 = "", 番 = "", B = null, Q = [], timer = 0, busy = false, state = "";
  const me = () => { for (const [k, f] of [["nippou_me_v3", "name"], ["jouyou_me", "名前"]]) try { const n = (JSON.parse(localStorage.getItem(k)) || {})[f]; if (n) return String(n).trim(); } catch { } return ""; };
  const file = (w, k) => `日報/個人_${YOTEI.nk(w)}_${k.slice(0, 7)}.json`;
  const 自 = c => !z(c) || z(c) === z(社名) || z(c) === SELF;

  /* ---- 短い行の、行に入らない細かいこと ---- */
  function 飾る(g, r) {
    const d = r.詳しく; if (!d) return g;
    if (d.場所 != null) g.場所 = d.場所; if (d.工種) g.工種 = d.工種;
    const D = (d.人 || []).map(x => ({ 会社: x[0], 名前: x[1], 工種: x[2], 始: x[3], 終: x[4], 残: x[5] })), out = [];
    const 残り = D.filter(p => p.会社 === SELF && 名無(p.名前));
    [...new Set(g.人.map(p => p.会社))].forEach(c => { const L = g.人.filter(p => p.会社 === c), E = D.filter(p => p.会社 === c), 計 = A => A.reduce((a, p) => a + 人数(p.名前), 0), 名 = A => A.filter(p => p.名前 && !名無(p.名前)).map(p => z(p.名前)).sort().join();
      if (c !== SELF && E.length && 計(L) === 計(E) && 名(L) === 名(E)) out.push(...E); else out.push(...L.map(p => E.find(q => z(q.名前) === z(p.名前) && p.名前) || p)); });
    g.人 = [...out, ...残り]; g.機 = g.機.map(m => { const e = (d.機 || []).find(x => z(x[0] + x[1]) === z(m.名 + m.規格)); return e ? { 名: e[0], 規格: e[1], 数: e[2], 所有: e[3], リース: e[4] } : m; });
    return g;
  }

  /* ---- 行 → 班（直せる形。文の中の外注を足すなどの読み替えはしない） ---- */
  const toG = (r, k) => toG0(r, k).map(g => { g.人.forEach(p => { if (p.会社 && p.会社 !== SELF) p.会社 = NAOSU.替("業者", p.会社); if (p.名前 && !isNin(p.名前)) p.名前 = NAOSU.替("作業員", p.名前); }); const q = r.詳しく?.区?.[g.昼夜]; if (q) g.区 = Object.fromEntries(Object.entries(q).map(([c, v]) => [NAOSU.替("業者", c), { ...v }])); return g; });   // 名前をそろえる（naosu.js）
  function toG0(r, k) {
    const s = OD.siteFor(r), base = { rid: r.id, 現場: s.id, 変更: r.予定の変更 || [], ...(r.用事 ? { 用事: true } : {}), ...(r.直 ? { 直: r.直 } : {}) };
    if (has(r.書式)) {
      const f = r.書式, R = [...(f.下 || []), ...(f.外注 || [])].filter(Boolean), sh = x => x[14] === "夜" ? "夜" : "昼", 昼夜 = ["昼", "夜"].filter(v => R.some(x => x[0] && sh(x) === v)); if (!昼夜.length) 昼夜.push(r.区分 === "夜" ? "夜" : "昼");
      return 昼夜.map((v, i) => { const P0 = R.filter(x => (x[0] || x[12]) && (昼夜.includes(sh(x)) ? sh(x) : 昼夜[0]) === v), t = P0.find(x => x[1]) || [], g = { ...base, 部: i, 詳: true, 昼夜: v, 場所: "", 工種: "", 始: tx(t[1]) || tx(r.始め), 終: tx(t[2]) || tx(r.終わり), 予定: i ? "" : 文(f, 1), 報告: i ? "" : 文(f, 4), 手: f.形態 ? f.形態 === "常用" : !!s.常,
        人: P0.map(x => ({ 会社: 自(x[12]) && (x[12] || !名無(x[0])) ? SELF : tx(x[12]), 名前: x[0] ? 名無(x[0]) ? 人数(x[0]) + "名" : tx(x[0]) : "", 工種: tx(x[3]), 始: tx(x[1]), 終: tx(x[2]), 残: tx(x[4]) })),
        機: R.filter(x => x[5] && (昼夜.includes(sh(x)) ? sh(x) : 昼夜[0]) === v).map(x => ({ 名: tx(x[5]), 規格: tx(x[6]), 数: tx(x[7]), 所有: 自(x[13]) && x[13] ? SELF : tx(x[13]), リース: "" })) };
        const d = r.詳しく; if (d && !i) { if (d.場所) g.場所 = d.場所; if (d.工種) g.工種 = d.工種; g.機.forEach(m => { const e = (d.機 || []).find(y => z(y[0] + y[1]) === z(m.名 + m.規格)); if (e) m.リース = e[4]; }); } return g; });
    }
    const t = f => ((r.作業行 || []).length ? r.作業行 : [{ 予定: "", 報告: r.作業 }]).map(x => tx(x[f]).trimEnd()).filter(Boolean).join("\n"), p = (会社, 名前, 工種 = "") => ({ 会社, 名前, 工種, 始: tx(r.始め), 終: tx(r.終わり), 残: "" });
    const 人 = [...new Set([...(r.本人 === false ? [] : [OD.myFile(k).名前 || me()]), ...(r.人 || [])].map(tx))].filter(n => n.trim()).map(n => p(SELF, n));
    (r.外注 || []).forEach(x => { if (!x.業者 && !x.人数) return; const L = (Array.isArray(x.名前) ? x.名前 : tx(x.名前).split(/[、,\n]/)).map(n => n && typeof n === "object" ? [tx(n.名前).trim(), tx(n.役)] : [tx(n).trim(), ""]).filter(n => n[0]), n = Math.max(0, (parseInt(han(x.人数)) || 0) - L.length); L.forEach(q => 人.push(p(tx(x.業者), q[0], q[1]))); if (n || !L.length) 人.push(p(tx(x.業者), n ? n + "名" : "")); });
    return [飾る({ ...base, 昼夜: r.区分 === "夜" ? "夜" : "昼", 場所: tx(r.関連現場?.名前), 工種: "", 始: tx(r.始め), 終: tx(r.終わり), 予定: t("予定"), 報告: t("報告"), 手: null, 人, 機: (r.機械 || []).map(m => ({ 名: typeof m === "string" ? m : tx(m.名前), 規格: "", 数: "", 所有: "", リース: "" })) }, r)];
  }
  const 文 = (f, c) => (f.上 || []).map(r => tx(r?.[c]).trimEnd()).filter(Boolean).join("\n");
  const 行人 = g => g.人.filter((p, i, L) => p.名前 || (p.会社 && !(L[i + 1] && !isHead(L[i + 1])))), 行機 = g => g.機.filter(m => m.名);
  const 人列 = g => 行人(g).map(p => [p.会社, p.名前, p.工種, p.始, p.終, p.残].map(tx)), 機列 = g => 行機(g).map(m => [m.名, m.規格, m.数, m.所有, m.リース || ""].map(tx));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---- 開く ---- */
  const can = () => !!DB.ready && DB.view === "f" && !!me() && z(DB.me) === z(me()) && OD.読済(DB.day);
  function open(k) {
    const d = OD.myFile(k).日?.[k] || {}, 他 = new Set(), 組 = (d.行 || []).filter(r => !OD.取込済(r, d.行)).map(r => [r, toG(r, k)]).filter(([r, L]) => { if (OD.自作(r) || !L.every(g => 他人の(g, DB.me, k))) return true; L.forEach(g => 他.add(g.現場)); return false; });   // ほかの人の現場は出さない。B にも入れないので、保存しても元の行はそのまま
    const R = 組.map(x => x[0]), V = { 天気: d.天気 || R.map(r => r.書式?.天気).find(Boolean) || "", 班: 組.flatMap(x => x[1]), 書: true, 取: d.取りやめ || [], 他: [...他] };
    組.forEach(([, L]) => { const g = L[0], 元 = { 人: J(g.人), 予定: g.予定, 報告: g.報告 }; if (OD.整(g, L.length > 1 ? L.flatMap(x => x.人) : g.人, true)) g.元 = 元; });   // 元＝ファイルにある形。この作業を直したときに、業者の行と作業内容をいっしょに書く
    V.班.forEach((g, i) => { g.id = i + 1; g.人 = norm(g.人, g); }); B = { k, w: DB.me, 天気: V.天気, 班: J(V.班), 行: J(R), 触: new Map(), 足: new Set(), 隠: new Set((d.行 || []).filter(r => !R.includes(r)).map(r => r.id)) }; V.班.forEach(g => { delete g.元; }); 番 = uid(); return V;
  }

  /* ---- 班 → 行。b＝開いたときの班（無ければ新しい作業） ---- */
  function 書行(r, g, b, k, doc, 触) {
    const s = siteOf(g.現場), 主 = !g.部, T = 触.get(g.rid + "|" + (g.部 || 0)) || new Set(); 触.set(g.rid + "|" + (g.部 || 0), T); const 新 = g.用紙 && !has(r.書式);
    const ch = (f, n = f.name || String(f)) => { const c = 新 || !b || !same(f(g), f(b)); if (c) T.add(n); return c || T.has(n); };   // 一度変えた項目は、元の値に戻したときも書く
    if (g.用事) r.用事 = true; if (ch(x => x.現場)) { r.行先 = s.名前; r.コード = s.コード || ""; if (b) delete r.関連現場; }
    if (主 && ch(x => x.場所)) (r.詳しく ||= {}).場所 = g.場所; if (主 && (ch(x => x.工種))) (r.詳しく ||= {}).工種 = g.工種;
    if (ch(x => [x.昼夜, x.区 || 0], "区")) { const o = has(r.書式) || g.用紙 ? { ...(r.詳しく?.区 || {}) } : {}; delete o[g.昼夜]; if (g.区) o[g.昼夜] = J(g.区); if (Object.keys(o).length) (r.詳しく ||= {}).区 = o; else if (r.詳しく) delete r.詳しく.区; }   // 誘導員の A・B の内訳（昼夜 → 会社 → 人数）
    if (has(r.書式) || g.用紙) return 書用紙(r, g, b, k, doc, ch);
    if (ch(x => x.昼夜)) r.区分 = g.昼夜; if (ch(x => x.始)) r.始め = g.始; if (ch(x => x.終)) r.終わり = g.終;
    if (ch(x => [x.予定, x.報告])) { const P = g.予定 ? g.予定.split("\n") : [], T = g.報告 ? g.報告.split("\n") : []; r.作業行 = Array.from({ length: Math.max(1, P.length, T.length) }, (_, i) => ({ ...((r.作業行 || [])[i] || {}), 予定: P[i] || "", 報告: T[i] || "" })); r.作業 = r.作業行.map(x => x.報告 || x.予定).filter(Boolean).join("\n"); }
    if (ch(人列)) {
      const L = 行人(g), 私 = doc.名前 || me(), 社 = L.filter(p => p.会社 === SELF && p.名前 && !名無(p.名前)), m = new Map(); if (社.some(p => z(p.名前) === z(私))) delete r.本人; else r.本人 = false;
      r.人 = 社.filter(p => z(p.名前) !== z(私)).map(p => p.名前);
      L.filter(p => p.会社 !== SELF).forEach(p => { const c = p.会社; if (!m.has(c)) m.set(c, { 業者: c, 人数: 0, 名前: [] }); const o = m.get(c); o.人数 += 人数(p.名前); if (p.名前 && !名無(p.名前)) o.名前.push({ 名前: p.名前, 役: /職長|世話役/.test(p.工種) ? "職長" : "作業員" }); });
      r.外注 = [...m.values()].map(o => ({ ...((r.外注 || []).find(x => z(x.業者) === z(o.業者)) || {}), ...o, 人数: o.人数 ? String(o.人数) : "" })); (r.詳しく ||= {}).人 = 人列(g);
    }
    if (ch(機列)) { r.機械 = 行機(g).map(m => m.名 + (m.規格 ? " " + m.規格 : "")); (r.詳しく ||= {}).機 = 機列(g); }
  }
  function 書用紙(r, g, b, k, doc, ch) {   // 常用日報の用紙
    const f = r.書式 ||= { 天気: "", 気温: "", 担当者: doc.名前 || me(), 上: [], 下: [], 外注: [], 車: [], 備考: "", サイン: "", サイン日時: "", 人員手: false, 形態: "常用", 現場id: OD.formId(siteOf(g.現場)) };
    if (ch(x => !!isJou(x), "常")) { const on = !!isJou(g); f.形態 = on ? "常用" : "請負"; if (on !== !!siteOf(g.現場).常) f.形態手 = true; else delete f.形態手; }
    f.上 ||= []; f.下 ||= []; f.外注 ||= []; const 空 = () => Array(16).fill("");
    [["予定", 1], ["報告", 4]].forEach(([n, c]) => { if (g.部 || !ch(x => x[n], n)) return; const L = g[n] ? g[n].split("\n") : [], at = f.上.map((x, i) => x && x[c] ? i : -1).filter(i => i >= 0);
      if (at.length === 1 && L.length && tx(f.上[at[0]][c]).includes("\n")) { f.上[at[0]][c] = L.join("\n"); return; }   // 1つの欄に何行も書いてある用紙は、そのまま1つの欄に
      if (L.length === at.length && at.every(i => !tx(f.上[i][c]).includes("\n"))) return at.forEach((i, j) => { f.上[i][c] = L[j]; });
      at.forEach(i => { f.上[i][c] = ""; }); const 頭 = L.slice(0, 4), 尾 = L.slice(4).join("\n"); [...頭, ...(尾 ? [尾] : [])].forEach((t, i) => { while (f.上.length <= i || !f.上[i]) f.上.length <= i ? f.上.push(["", "", "", "", ""]) : f.上[i] = ["", "", "", "", ""]; f.上[i][c] = t; }); });
    const 全 = () => [...f.下.map((x, i) => [f.下, i]), ...f.外注.map((x, i) => [f.外注, i])].filter(([a, i]) => a[i]), sh = x => x[14] === "夜" ? "夜" : "昼", 昼夜共 = has(r.書式) && new Set(全().map(([a, i]) => a[i]).filter(x => x[0]).map(sh)).size > 1, 私の = x => !昼夜共 || sh(x) === g.昼夜;
    if (ch(人列)) {
      const 元 = 全().filter(([a, i]) => (a[i][0] || a[i][12]) && 私の(a[i])), L = 行人(g).filter(p => p.名前), 使 = new Set(), 会 = p => p.会社 === SELF ? 社名 : p.会社;
      const put = (x, p) => { x[0] = 名無(p.名前) ? (z(x[0]) === "(名前未定)" && 人数(p.名前) === 1 ? x[0] : 人数(p.名前) + "名") : p.名前; x[1] = p.始; x[2] = p.終; x[3] = p.工種; x[4] = p.残; if (!(p.会社 === SELF && 自(x[12]) && x[12])) x[12] = 会(p); x[14] = g.昼夜; };
      const 組 = L.map(p => { const e = 元.find(q => !使.has(q) && (名無(p.名前) ? 名無(q[0][q[1]][0]) && z(q[0][q[1]][12] || 社名) === z(会(p)) : z(q[0][q[1]][0]) === z(p.名前))); if (e) 使.add(e); return [p, e]; });
      元.forEach(q => { if (!使.has(q)) { const x = q[0][q[1]]; [0, 1, 2, 3, 4, 12].forEach(c => { x[c] = ""; }); } });
      組.forEach(([p, e]) => { if (e) return put(e[0][e[1]], p); const a = p.会社 === SELF ? f.下 : f.外注; let i = a.findIndex(x => !x || (!x[0] && !x[12] && !x[1])); if (i < 0) { a.push(空()); i = a.length - 1; } if (!a[i]) a[i] = 空(); put(a[i], p); });
    }
    if (ch(機列)) {
      const 元 = f.下.map((x, i) => i).filter(i => f.下[i] && f.下[i][5] && 私の(f.下[i])), 使 = new Set(), L = 行機(g), put = (x, m) => { x[5] = m.名; x[6] = m.規格; x[7] = m.数 || "1"; x[13] = m.所有 === SELF ? 社名 : m.所有; };
      const 組 = L.map(m => { const e = 元.find(i => !使.has(i) && z(f.下[i][5] + f.下[i][6]) === z(m.名 + m.規格)); if (e != null) 使.add(e); return [m, e]; });
      元.forEach(i => { if (!使.has(i)) [5, 6, 7, 8, 13].forEach(c => { f.下[i][c] = ""; }); });
      組.forEach(([m, e]) => { if (e != null) return put(f.下[e], m); let i = f.下.findIndex(x => !x || !x[5]); if (i < 0) { f.下.push(空()); i = f.下.length - 1; } if (!f.下[i]) f.下[i] = 空(); put(f.下[i], m); if (!f.下[i][14]) f.下[i][14] = g.昼夜; });
      if (L.some(m => m.リース)) (r.詳しく ||= {}).機 = 機列(g);
    }
    // 行の 人・外注・機械・作業行（常用日報の rowOfDay と同じ）
    const w = f.担当者 || doc.名前 || me(), R = [...f.下, ...f.外注].filter(Boolean), self = R.find(x => x[0] && z(x[0]) === z(w)), m = new Map();
    r.人 = f.下.filter(x => x && x[0] && !名無(x[0]) && z(x[0]) !== z(w)).map(x => x[0]);
    [...f.下.filter(x => x && 名無(x[0]) && x[12] && !自(x[12])), ...f.外注].forEach(x => { if (!x || !x[0]) return; const c = x[12] || "（会社不明）"; if (!m.has(c)) m.set(c, { 業者: c, 人数: "0", 名前: [] }); const o = m.get(c); if (!名無(x[0])) o.名前.push({ 名前: x[0], 役: /職長/.test(x[3] || "") ? "職長" : "作業員" }); o.人数 = String(+o.人数 + 人数(x[0])); }); r.外注 = [...m.values()];
    r.機械 = [...new Set(f.下.filter(x => x && x[5] && Number(x[7]) > 0 && !/通勤/.test(x[5])).map(x => x[5] + (x[6] ? " " + x[6] : "")))];
    const L = f.上.filter(x => x && (x[1] || x[4])).map(x => ({ 予定: tx(x[1]), 報告: tx(x[4]) })); r.作業行 = L.length ? L : [{ 予定: "", 報告: "" }]; r.作業 = L.map(l => l.報告 || l.予定).join("\n");
    const t = self || R.find(x => x[1]) || []; r.始め = tx(t[1]) || g.始; r.終わり = tx(t[2]) || g.終; r.区分 = self ? sh(self) : g.昼夜; if (self) delete r.本人; else r.本人 = false; r.記入者 = w; f.更新 = now();
  }

  /* ---- 予定の変わり方 ---- */
  const 人文 = (g, 自社) => coms(g).filter(x => (x.h.会社 === SELF) === 自社 && (x.h.会社 || x.計)).map(x => 自社 ? [...x.n.map(p => p.名前), ...(ninOf(x.h.名前) ? [x.h.名前] : [])].join("、") : x.h.会社 + (x.計 ? ` ${x.計}名` : "")).join("、");
  function 記録(r, g, b, k, 札) {
    if (!b || (r.作成 && Date.now() - new Date(r.作成.replace(" ", "T")).getTime() < 30 * 60000)) return;   // 書き始めて30分は、まだ予定を作っているところとみる
    const 先 = k >= today(), 項 = [["作業予定", x => x.予定]]; if (先) 項.push(["現場", x => siteOf(x.現場).名前], ["昼夜", x => x.昼夜], ["時間", x => x.始 || x.終 ? `${x.始}〜${x.終}` : ""]); if (k > today()) 項.push(["人員", x => 人文(x, true)], ["外注", x => 人文(x, false)], ["機械", x => 行機(x).map(m => m.名 + (m.規格 ? " " + m.規格 : "")).join("、")]);
    let L = r.予定の変更 || []; 項.forEach(([n, f]) => { const 前 = f(b), 後 = f(g); L = L.filter(x => !(x.番 === 札 && x.項 === n)); if (前 && 前 !== 後) L.push({ 番: 札, いつ: now().slice(0, 16), だれ: me(), 項: n, 前, 後 }); });
    if (L.length) r.予定の変更 = L; else delete r.予定の変更;
  }

  /* ---- ファイルの中身に入れる（同じものを何度入れても同じになる） ---- */
  function apply(doc, q) {
    const { k, V, b, 札 } = q, d = (doc.日 ||= {})[k] ||= { 行: [], 報告: null }; d.行 ||= [];
    if (V.天気 !== b.天気) { d.天気 = V.天気; d.行.forEach(r => { if (r.書式 && !b.隠?.has(r.id)) { r.書式.天気 = V.天気; r.書式.更新 = now(); } }); }
    new Set([...b.班.map(g => g.rid), ...b.足]).forEach(rid => { if (V.班.some(g => g.rid === rid)) return; const i = d.行.findIndex(r => r.id === rid); if (i < 0) return; const [r] = d.行.splice(i, 1), g = b.班.find(x => x.rid === rid);
      if (g && k >= today() && (g.予定 || g.報告) && !(r.作成 && Date.now() - new Date(r.作成.replace(" ", "T")).getTime() < 30 * 60000)) (d.取りやめ ||= []).push({ rid, いつ: now().slice(0, 16), だれ: me(), 現場: siteOf(g.現場).名前, 予定: g.予定 || g.報告 }); });
    V.班.forEach(g => { const old = b.班.find(x => x.rid === g.rid && (x.部 || 0) === (g.部 || 0)); let r = d.行.find(x => x.id === g.rid);
      if (!r) { const o = b.行.find(x => x.id === g.rid); if ((!o && !gEdit(g) && !g.選) || !g.現場) return;   /* 選＝現場を自分で選んだ。ほかに何も書いていなくても、その現場に行った日として保存する（2027-01-02） */ if (!o) b.足.add(g.rid); r = o ? J(o) : { id: g.rid, 行先: "", コード: "", 始め: "", 終わり: "", 終日: false, 区分: g.昼夜, 作業: "", 作業行: [], 予定: { 人: [], 外注: [], 機械: [] }, 人: [], 外注: [], 機械: [], 作成: g.作成 || (g.作成 = now()) }; d.行.push(r); if (d.取りやめ) d.取りやめ = d.取りやめ.filter(x => x.rid !== g.rid); }
      if (old && same(中身(old), 中身(g)) && !b.触.has(g.rid + "|" + (g.部 || 0))) return;
      書行(r, g, old?.元 ? { ...old, ...old.元 } : old, k, doc, b.触); if (!g.部) 記録(r, g, old, k, 札); g.変更 = r.予定の変更 || []; r.記入者 ||= me(); r.更新 = now(); });
    const 順 = V.班.map(g => g.rid), 前順 = b.班.map(g => g.rid); if (!same(順.filter(x => 前順.includes(x)), 前順.filter(x => 順.includes(x)))) d.行.sort((x, y) => (順.indexOf(x.id) + 1 || 99) - (順.indexOf(y.id) + 1 || 99));
    if (k <= today() && V.班.some(g => g.報告) && !d.報告) d.報告 = { だれ: me(), いつ: "作業日報" };
    d.更新 = now(); doc.更新 = now(); V.取 = d.取りやめ || [];
  }
  const 中身 = ({ 元, id, 変更, 書, 札, 詳, 用紙, 作成, 選, ...g }) => ({ ...g, 人: 人列(g), 機: 機列(g) });

  /* ---- 保存 ---- */
  function save() {
    if (!B || V.書 !== true) return; const 実 = V.班.filter(g => !g.参); 実.forEach(g => { g.rid ||= uid(); 用紙か(g); });   // 参＝配置表などから出しているだけの作業
    const q = { f: file(B.w, B.k), k: B.k, V: J({ ...V, 班: 実 }), b: B, 札: 番 }, i = Q.findIndex(x => x.札 === 番 && !x.送); if (i >= 0) Q[i] = q; else Q.push(q);
    apply(OD.myFile(B.k), q); 実.forEach((g, j) => { g.変更 = q.V.班[j].変更; g.作成 = q.V.班[j].作成; }); V.取 = q.V.取; OD.old = true;
    say(実.some(g => gEdit(g) && !g.現場) ? "現場を選ぶと保存します" : "保存中…"); clearTimeout(timer); timer = setTimeout(flush, 1000);
  }
  function 用紙か(g) {   // 常用の現場の新しい作業は、常用日報の用紙で書く。ほかの人がもう書いている日は短い行にして、そちらを知らせる
    if (g.詳 || g.用紙 || !g.現場 || !isJou(g)) return; const 人 = 用紙の人(g.現場, B.k); if (!人 && !V.班.some(x => x !== g && !x.参 && x.現場 === g.現場 && (x.詳 || x.用紙)) && OD.formId(siteOf(g.現場))) g.用紙 = true;
  }
  const 用紙の人 = (id, k) => Object.entries(DB.日報).find(([w, D]) => z(w) !== z(me()) && D[k]?.班.some(g => g.現場 === id && g.詳))?.[0] || "";
  async function flush() {
    clearTimeout(timer); if (busy) return busy; if (!Q.length) return;
    busy = (async () => { let ng = null;
      while (Q.length && !ng) { const q = Q[0], L = Q.filter(x => x.f === q.f); L.forEach(x => { x.送 = true; });   // 同じ月のファイルの分は、1回でまとめて書く（何か月分も取り込んだとき）
       
        for (let n = 0; ; n++) try { await OD.保存(q.f, () => ({ 形式: "私の日報", 版: 1, 名前: q.b.w, アカウント: "", 月: q.k.slice(0, 7), 日: {} }), doc => L.forEach(x => apply(doc, { ...x, V: J(x.V) }))); Q = Q.filter(x => !L.includes(x)); break; }
        catch (e) { if ((e.status === 412 || e.status === 409) && n < 4) continue; console.warn(e); L.forEach(x => { x.送 = false; }); ng = e; break; } }
      Q.forEach(q => apply(OD.myFile(q.k), { ...q, V: J(q.V) }));   // 送っている間に書いた分も、手元の中身に残す
      say(ng ? "ng" : Q.length ? "保存中…" : "保存しました " + now().slice(11, 16)); if (ng) timer = setTimeout(flush, 15000); })();
    await busy; busy = false; if (Q.length && state !== "ng") return flush();
  }
  function say(t) { state = t; const e = $("hozon"); if (e) { e.textContent = t === "ng" ? "まだ保存できていません（もう一度送ります）" : t; e.classList.toggle("ng", t === "ng"); } }
  addEventListener("beforeunload", e => { if (Q.length) { flush(); e.preventDefault(); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden && Q.length) flush(); });
  window.appMenuBefore = async () => { document.activeElement?.blur(); await new Promise(r => setTimeout(r)); await flush(); };
  const 班の = k => (OD.myFile(k).日?.[k]?.行 || []).flatMap(r => toG(r, k));   // その日の自分の作業（読むだけ）
  const 元行 = k => J(OD.myFile(k).日?.[k]?.行 || []);
  function 元を足す(行, 班) {   // 消したのを取り消すとき：消す前の行をそのまま戻せるように、開いたときの中身として入れておく（直した扱いにしない）
    行.forEach(r => { if (!B.行.some(x => x.id === r.id)) B.行.push(J(r)); }); 班.forEach(g => { if (行.some(r => r.id === g.rid) && !B.班.some(x => x.rid === g.rid && (x.部 || 0) === (g.部 || 0))) B.班.push(J(g)); }); }
  return { me, can, 班の, 元行, 元を足す, open, save, flush, 飾る, apply, toG, 用紙の人, uid, set社名: v => { 社名 = v || 社名; }, get 待ち() { return Q.length; }, get 状態() { return state; }, has };
})();
