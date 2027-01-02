"use strict";
/* 予定を取り込む（2027-01-01 利用者の指示）：配置表・全体工程表・自社機械稼働表（どれも読むだけ）から、自分の作業日報へ入れる。
   ・左＝1年のカレンダー。日を押す・なぞる・月の名前を押す・Shift を押しながら押す（間を全部）で、取り込む日を選ぶ。
   ・右＝「まとめて見る」は、選んだ日の同じ現場・同じ中身を1行にまとめる。1か所で直す・外すと、選んだ日の全部に効く。「日ごと」は1日ずつ。
   ・「取り込まない工種」は覚えておき、次からも出さない。その工種だけに来る業者も出さない。「名前をそろえる」は naosu.js。
   ・重複：日報にあるもの＝入れない、2つの表にある同じもの＝1行にまとめる、似たもの・同じ人が別の現場にもいるもの＝橙で知らせて印を外しておく。
   ・取り込んだ直後なら、まとめて取り消せる。 */
const TORI = (() => {
  const z = YOTEI.nk, 表 = ["配置表", "工程表", "稼働表"], 表名 = { 配置表: "配置表", 工程表: "全体工程表", 稼働表: "自社機械稼働表" }, 替 = (s, v) => NAOSU.替(s, v);
  const S = { 元: new Set(表), 現場: "私", 年: "", 面: "まとめ", 日: new Set(), 焦: "", 開: new Set(), 種: "業者", 探: "" }; let L = [], 日L = new Map(), 日班 = new Map(), 前 = null, 番 = 0, 除外 = new Set(), 品番 = new Map(), 組 = [], 名数 = null;
  const 名 = id => siteOf(id).名前, 夜 = t => /（夜）/.test(t) ? "夜" : "昼", 工種 = v => v.normalize("NFKC").split(/[:\s]/)[0].trim(), 月日 = k => `${+k.slice(5, 7)}/${+k.slice(8)}`;
  function 現場id(o) {
    const n = 替("現場", o.名前), s = [...DB.現場, ...DB.他現場].find(x => z(x.名前) === z(n)) || [...DB.現場, ...DB.他現場].find(x => (o.コード && String(x.コード) === String(o.コード)) || o.別.some(n => z(x.名前) === z(n) || (x.正式 && z(x.正式) === z(n)))); if (s) return s.id;
    const id = "n" + n.normalize("NFKC").replace(/\s/g, ""); DB.他現場.push({ id, 名前: n, コード: o.コード, 期間: [], 元請: "" }); return id;
  }
  /* 配置表にまだ無い日は、前の45日に行った・担当した現場を「自分の現場」とみる */
  function 私の現場(k) { const a = addDay(k, -45), out = new Set(), me = DB.me; Object.entries(DB.配 || {}).forEach(([d, H]) => { if (d >= a && d <= k) H.場.forEach(r => { if (r.担 === me || r.人.includes(me)) out.add(r.id); }); }); Object.entries(自日()).forEach(([d, v]) => { if (d >= a && d <= k) v.班.forEach(g => out.add(g.現場)); }); return out; }
  function 日予定(k, 私現) {
    const me = DB.me, out = new Map(), 班 = KAKU.班の(k), at = (id, 昼夜) => { const q = id + "|" + 昼夜; if (!out.has(q)) out.set(q, { no: ++番, k, id, 昼夜, 品: [], 私: false }); return out.get(q); };
    const 足 = (x, 元, 種, 値, more = {}) => { if (種 === "外注") 値 = 替("業者", 値); if (種 === "人") 値 = 替("作業員", 値); const o = x.品.find(a => a.種 === 種 && z(a.値 + (a.規格 || "")) === z(値 + (more.規格 || ""))); if (o) { if (!o.元.includes(元)) o.元.push(元); if (more.数) o.数 = Math.max(o.数 || 0, more.数); if (種 === "外注") o.工 = o.工 && more.工 ? [...o.工, ...more.工] : null; } else x.品.push({ no: ++番, 元: [元], 種, 値, 工: 種 === "作業" ? [工種(値)] : null, ...more }); };
    (DB.配?.[k]?.場 || []).forEach(r => { const x = at(r.id, r.昼夜), 行 = r.担 && r.行; if (r.人.includes(me) || r.担 === me) x.私 = true; if (行 && !r.人.includes(r.担)) 足(x, "配置表", "人", r.担); r.人.forEach(n => 足(x, "配置表", "人", n)); r.内容.split("\n").filter(Boolean).forEach(t => 足(x, "配置表", "作業", t)); r.外.forEach(([c, n]) => 足(x, "配置表", "外注", c, { 数: n })); });
    YOTEI.all(k).forEach(o => { const id = 現場id(o), 業 = {}; o.作業.forEach(t => { const v = t.replace(/　外注 .*$/, "").replace("（夜）", ""), c = (t.match(/　外注 (.*)$/) || [])[1]; if (c) (業[c] ||= []).push(工種(v)); 足(at(id, 夜(t)), "工程表", "作業", v); }); const 主 = at(id, o.作業.length && o.作業.every(t => 夜(t) === "夜") ? "夜" : "昼"); o.外注.forEach(c => 足(主, "工程表", "外注", c, { 工: 業[c] || null })); o.機械.forEach(m => 足(主, "稼働表", "機械", m.名, { 規格: m.規格 })); });
    const G = [...out.values()].filter(x => x.品.length); G.forEach(x => { x.私 = x.私 || 班.some(g => g.現場 === x.id) || (!DB.配?.[k] && 私現().has(x.id)); }); return { G: G.sort((a, b) => b.私 - a.私 || 名(a.id).localeCompare(名(b.id), "ja") || a.昼夜.localeCompare(b.昼夜)), 班 };
  }
  function 調べる(x, 同, D, 初) {   // 重複の確認。同＝その日の全部の現場、D＝その日の自分の日報、初＝印も決める
    const gs = D.filter(g => g.現場 === x.id && g.昼夜 === x.昼夜), g = gs.length > 1 ? { 予定: gs.map(g => g.予定).join("\n"), 報告: gs.map(g => g.報告).join("\n"), 人: gs.flatMap(g => g.人), 機: gs.flatMap(g => g.機) } : gs[0], T = g ? z(g.予定 + "\n" + g.報告) : "", 行 = g ? (g.予定 + "\n" + g.報告).split("\n").filter(l => z(l).length > 2) : []; x.有 = !!g; x.書 = gs.some(gEdit);
    x.品.forEach((a, i) => { const v = z(a.値); a.入 = false; a.似 = ""; if (!v) return; const 前品 = x.品.slice(0, i).filter(b => b.種 === a.種);
      if (a.種 === "作業") { a.入 = !!g && T.includes(v); const s = [...行, ...前品.map(b => b.値)].find(l => z(l) !== v && v.length > 2 && z(l).length > 2 && (z(l).includes(v) || v.includes(z(l)))); if (!a.入 && s) a.似 = `「${s.slice(0, 20)}」と似ています`; }
      else if (a.種 === "機械") { const w = z(a.値 + (a.規格 || "")); a.入 = !!g && g.機.some(m => z(m.名 + m.規格) === w || (!m.規格 && z(m.名) === v)); const s = !a.入 && g && g.機.find(m => z(m.名) === v); if (s) a.似 = `同じ名前の機械（${s.規格}）が日報にあります`; }
      else if (a.種 === "外注") a.入 = !!g && g.人.some(p => z(p.会社) === v);
      else { a.入 = !!g && g.人.some(p => z(p.名前) === v); const o = !a.入 && (D.find(h => !gs.includes(h) && h.昼夜 === x.昼夜 && h.人.some(p => z(p.名前) === v)) || 同.find(y => y !== x && y.昼夜 === x.昼夜 && y.id !== x.id && y.品.some(b => b.種 === "人" && z(b.値) === v))); if (o) a.似 = `同じ${x.昼夜}に ${名(o.現場 || o.id)} にもいます`; }
      if (!a.入 && !a.似 && 前品.some(b => z(b.値 + (b.規格 || "")) === z(a.値 + (a.規格 || "")))) a.似 = "上と同じです"; if (初) a.選 = x.私 && !a.入 && !a.似 && !x.書; else if (a.入) a.選 = false; });
  }
  function 一日(k) { let p; const r = 日予定(k, () => p ||= 私の現場(k)); r.G.forEach(x => 調べる(x, r.G, r.班, true)); return r; }
  function 読む年() {
    const 印 = new Map(L.flatMap(x => x.品.map(a => [[x.k, x.id, x.昼夜, a.種, z(a.値)].join("|"), a.選]))); L = []; 日L = new Map(); 日班 = new Map(); let p; const 今 = [new Date().toLocaleDateString("sv"), DB.day].sort()[0], 私現 = () => p ||= 私の現場(今);
    for (let k = S.年 + "-01-01"; k <= S.年 + "-12-31"; k = addDay(k, 1)) { const { G, 班 } = 日予定(k, 私現); G.forEach(x => 調べる(x, G, 班, true)); 日L.set(k, G); 日班.set(k, 班); L.push(...G); }
    if (印.size) L.forEach(x => x.品.forEach(a => { const o = 印.get([x.k, x.id, x.昼夜, a.種, z(a.値)].join("|")); if (o != null && !a.入) a.選 = o; })); 名数 = null;
  }
  const 外 = a => !!a.工?.length && a.工.every(t => 除外.has(t)), 見品 = a => a.元.some(m => S.元.has(m)) && !外(a), 場見 = x => S.現場 === "私" ? x.私 : S.現場 === "全" || x.元id === S.現場 || x.id === S.現場, 見組 = x => 場見(x) && x.品.some(見品), 選組 = () => [...S.日].sort().flatMap(k => (日L.get(k) || []).filter(見組)), 対象 = () => 選組().flatMap(x => x.品.filter(a => 見品(a) && a.選 && !a.入 && a.値.trim()).map(a => [x, a]));
  const 日状 = k => { const P = (日L.get(k) || []).filter(見組).flatMap(x => x.品.filter(見品)); return !P.length ? "" : P.every(a => a.入) ? "zumi" : P.some(a => a.入) ? "aru han0" : "aru"; };

  /* カレンダー */
  function 暦() {
    const y = S.年; $("yotY").textContent = `${y}年（令和${y - 2018}年）`;
    $("yotC").innerHTML = Array.from({ length: 12 }, (_, i) => { const ym = `${y}-${pad(i + 1)}`, D = monthDays(ym); return `<div class="ym"><button data-tuki="${ym}" title="この月の予定がある日を全部選ぶ・外す">${i + 1}月</button><div class="yg">${"<i></i>".repeat(new Date(D[0] + "T00:00").getDay())}${D.map(k => { const s = 日状(k); return `<button data-hi="${k}" class="${s} ${wdCls(k)}" aria-pressed="${S.日.has(k)}"${s ? "" : " disabled"} aria-label="${jp(k)}">${+k.slice(8)}</button>`; }).join("")}</div></div>`; }).join("");
  }
  const 暦印 = () => $("yotC").querySelectorAll("[data-hi]").forEach(b => b.setAttribute("aria-pressed", S.日.has(b.dataset.hi))), 予定日 = () => [...日L.keys()].filter(日状);
  const 選日 = (D, on) => { D.forEach(k => { if (日状(k)) on ? S.日.add(k) : S.日.delete(k); }); S.焦 = S.日.has(D[D.length - 1]) ? D[D.length - 1] : S.日.has(S.焦) ? S.焦 : [...S.日].sort()[0] || ""; 暦印(); 右(); };
  let なぞ = null, 末 = "", 指 = "";
  $("yotC").addEventListener("pointerdown", e => { 指 = e.pointerType; const b = e.target.closest("[data-hi]"); if (!b || e.pointerType !== "mouse" || e.button) return; e.preventDefault(); const k = b.dataset.hi; if (e.shiftKey && 末) { const [p, q] = [末, k].sort(); 末 = k; return 選日([...日L.keys()].filter(d => d >= p && d <= q), true); } なぞ = { on: !S.日.has(k), L: [k], 始: k }; 末 = k; b.setAttribute("aria-pressed", なぞ.on); });
  $("yotC").addEventListener("pointerover", e => { const b = なぞ && e.target.closest("[data-hi]"); if (!b) return; const [p, q] = [なぞ.始, b.dataset.hi].sort(); なぞ.L = [...日L.keys()].filter(d => d >= p && d <= q); 暦印(); $("yotC").querySelectorAll("[data-hi]").forEach(c => { if (!c.disabled && なぞ.L.includes(c.dataset.hi)) c.setAttribute("aria-pressed", なぞ.on); }); });
  addEventListener("pointerup", () => { if (!なぞ) return; const n = なぞ; なぞ = null; 選日(n.L, n.on); }); addEventListener("pointercancel", () => { なぞ = null; });

  /* 右側 */
  const 似注 = a => a.入 ? "日報に入っています" : esc(a.似), 欄 = (a, d = "") => `<input class="ne" ${d} data-f="値" value="${esc(a.値)}" lang="ja" aria-label="${a.種}"${a.種 === "外注" ? ` data-list="lCo"` : ""}>${a.種 === "外注" ? `<input class="su" ${d} data-f="数" value="${a.数 || ""}" inputmode="numeric" aria-label="人数" placeholder="人数">名` : a.種 === "機械" ? `<input class="ki" ${d} data-f="規格" value="${esc(a.規格 || "")}" lang="ja" aria-label="規格" placeholder="規格">` : ""}`;
  const 期 = D => { D = [...new Set(D)].sort(); const R = []; D.forEach(k => { const r = R[R.length - 1]; if (r && addDay(r[1], 1) === k) r[1] = k; else R.push([k, k]); }); return R.map(([a, b]) => a === b ? 月日(a) : `${月日(a)}〜${月日(b)}`).join("、"); };
  const 順 = { 作業: 0, 人: 1, 外注: 2, 機械: 3 };
  function まとめ() {
    const M = new Map(); 品番 = new Map(); 選組().forEach(x => { const q = x.id + "|" + x.昼夜; if (!M.has(q)) M.set(q, { q, id: x.id, 昼夜: x.昼夜, X: [], R: new Map() }); const m = M.get(q); m.X.push(x); x.品.forEach(a => { if (!見品(a)) return; const r = a.種 + "|" + z(a.値 + (a.規格 || "")); if (!m.R.has(r)) m.R.set(r, { a, P: [] }); m.R.get(r).P.push([x, a]); }); }); 組 = [...M.values()].sort((a, b) => b.X.some(x => x.私) - a.X.some(x => x.私) || b.X.length - a.X.length);
    if (!組.length) return `<p class="note">${S.日.size ? "選んだ日に、この条件の予定はありません。" : "左のカレンダーで、取り込む日を選んでください。月の名前を押すと、その月の予定がある日を全部選びます。"}</p>`;
    return 組.map((m, i) => { const A = [...m.R.values()].sort((p, q) => 順[p.a.種] - 順[q.a.種] || q.P.length - p.P.length), 残 = A.flatMap(r => r.P).filter(([, a]) => !a.入), 選 = 残.filter(([, a]) => a.選).length, 開 = S.開.has(m.q) || (組.length <= 2 && !S.開.has("-" + m.q)); m.残 = 残;
      return `<details class="tg" data-m="${i}"${開 ? " open" : ""}><summary><input type="checkbox" data-mall aria-label="この現場を全部"${残.length ? 選 === 残.length ? " checked" : "" : " disabled"}${選 && 選 < 残.length ? " data-han" : ""}><b>${esc(名(m.id))}</b><span class="sh ${m.昼夜 === "夜" ? "yo" : ""}">${m.昼夜}</span><small>${new Set(m.X.map(x => x.k)).size}日　${残.length ? `${選}／${残.length}件を入れる` : "全部、日報に入っています"}</small></summary>
        <div class="tb"><button class="sub" data-kae>現場を替える</button><button class="sub" data-hiru>${m.昼夜 === "昼" ? "夜" : "昼"}にする</button><small>${esc(期(m.X.map(x => x.k)))}</small></div>
        ${A.map(r => { const a = r.P.find(p => !p[1].入)?.[1] || r.a, 未 = r.P.filter(p => !p[1].入), 似 = 未.filter(p => p[1].似), 選 = 未.filter(p => p[1].選).length, 数 = new Set(未.map(p => p[1].数 || "")); 品番.set(String(r.a.no), r.P); return `<div class="ti${未.length ? "" : " iri"}${似.length ? " nita" : ""}" data-no="${r.a.no}"><input type="checkbox" data-sel${!未.length ? " disabled" : 選 === 未.length ? " checked" : ""}${選 && 選 < 未.length ? " data-han" : ""} aria-label="取り込む"><span class="moto">${[...new Set(r.P.flatMap(p => p[1].元))].join("・")}</span><span class="syu">${a.種}</span>${未.length ? 欄({ ...a, 数: 数.size === 1 ? [...数][0] : "" }) : `<b>${esc(a.値)}${a.規格 ? " " + esc(a.規格) : ""}</b>`}<span class="nn2" title="${esc(期(r.P.map(p => p[0].k)))}">${r.P.length}日</span>${a.工 && a.種 === "作業" && 未.length ? `<button class="sub" data-nozo="${esc(a.工[0])}" title="「${esc(a.工[0])}」は、これからも取り込まない">取り込まない</button>` : ""}<span class="st">${似.length ? `${似.length < r.P.length ? 似.length + "日分が " : ""}${esc(似[0][1].似)}` : ""}${r.P.length > 未.length ? `<i>${未.length ? r.P.length - 未.length + "日分は" : ""}日報に入っています</i>` : ""}</span></div>`; }).join("")}</details>`; }).join("");
  }
  function 日ごと() {
    const D = [...S.日].sort(); if (!D.length) return `<p class="note">左のカレンダーで日を選んでください。</p>`; if (!S.日.has(S.焦)) S.焦 = D[0]; const i = D.indexOf(S.焦); 品番 = new Map(); 組 = (日L.get(S.焦) || []).filter(見組).map(x => ({ id: x.id, X: [x], 残: x.品.filter(a => 見品(a) && !a.入).map(a => [x, a]) }));
    return `<div class="dn"><button class="sub" data-dn="-1"${i ? "" : " disabled"}>◀</button><b>${jp(S.焦)}</b><button class="sub" data-dn="1"${i < D.length - 1 ? "" : " disabled"}>▶</button><small>${i + 1}／${D.length}日</small></div>` + 組.map((m, j) => { const x = m.X[0], 選 = m.残.filter(p => p[1].選).length; return `<section class="tg" data-m="${j}"><h4><input type="checkbox" data-mall aria-label="この現場を全部"${m.残.length ? 選 === m.残.length ? " checked" : "" : " disabled"}${選 && 選 < m.残.length ? " data-han" : ""}><span>${esc(名(x.id))}</span><span class="sh ${x.昼夜 === "夜" ? "yo" : ""}">${x.昼夜}</span><button class="sub" data-kae>現場を替える</button><button class="sub" data-hiru>${x.昼夜 === "昼" ? "夜" : "昼"}にする</button><small>${x.有 ? "日報のこの作業に足します" : "新しい作業にします"}</small></h4>${x.品.filter(見品).map(a => { 品番.set(String(a.no), [[x, a]]); return `<div class="ti${a.入 ? " iri" : ""}${a.似 ? " nita" : ""}" data-no="${a.no}"><input type="checkbox" data-sel${a.入 ? " disabled" : a.選 ? " checked" : ""} aria-label="取り込む"><span class="moto">${a.元.join("・")}</span><span class="syu">${a.種}</span>${a.入 ? `<b>${esc(a.値)}${a.規格 ? " " + esc(a.規格) : ""}</b>` : 欄(a)}<span class="st">${似注(a)}</span></div>`; }).join("")}</section>`; }).join("");
  }
  function 工種面() {
    const M = new Map(); L.filter(場見).forEach(x => x.品.forEach(a => { if (!a.工 || a.種 !== "作業" || !a.元.some(m => S.元.has(m))) return; const t = a.工[0], o = M.get(t) || { t, 日: new Set(), 元: new Set(), 例: new Set() }; M.set(t, o); o.日.add(x.k); a.元.forEach(m => o.元.add(m)); if (a.値 !== t && o.例.size < 2) o.例.add(a.値); })); 除外.forEach(t => { if (!M.has(t)) M.set(t, { t, 日: new Set(), 元: new Set(), 例: new Set() }); });
    const A = [...M.values()].filter(o => z(o.t + [...o.例]).includes(z(S.探))).sort((a, b) => 除外.has(b.t) - 除外.has(a.t) || b.日.size - a.日.size);
    return `<p class="note">印を付けた工種は取り込みません。覚えておくので、次からも出ません。その工種だけに来る業者も入れません。</p><input id="yotQ" value="${esc(S.探)}" lang="ja" placeholder="工種をさがす" aria-label="工種をさがす"><div class="kl">${A.map(o => `<label class="${除外.has(o.t) ? "on" : ""}"><input type="checkbox" data-koushu="${esc(o.t)}"${除外.has(o.t) ? " checked" : ""}><b>${esc(o.t)}</b><small>${[...o.元].join("・")}　${o.日.size}日${o.例.size ? "　例：" + esc([...o.例][0].slice(0, 24)) : ""}</small></label>`).join("") || `<p class="note">ありません</p>`}</div>`;
  }
  function 数える名() {
    if (名数) return 名数; const M = { 現場: new Map(), 業者: new Map(), 作業員: new Map() }, 正 = new Set(), ad = (s, v, n = 1) => { v = String(v || "").trim(); if (v && v !== SELF && !isNin(v)) M[s].set(v, (M[s].get(v) || 0) + n); };
    Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => { new Set(d.班.map(g => g.現場)).forEach(i => ad("現場", 名(i))); new Set(d.下.map(r => r[12])).forEach(c => ad("業者", c)); d.下.forEach(r => ad("作業員", r[0])); })); L.forEach(x => { ad("現場", 名(x.id)); x.品.forEach(a => { if (a.種 === "外注") ad("業者", a.値); if (a.種 === "人") ad("作業員", a.値); }); });
    Object.entries(MASTER).forEach(([c, P]) => { ad("業者", c, 0); P.forEach(p => { ad("作業員", p[0], 0); }); }); (OD.名簿 || []).forEach(n => 正.add(NAOSU.素(n))); [...DB.現場, ...DB.他現場].forEach(s => ad("現場", s.名前, 0)); return 名数 = { M, 正 };
  }
  function 名前面() {
    const { M, 正 } = 数える名(), N = M[S.種], P = NAOSU.似た(S.種, N, 正), R = NAOSU.読替.filter(x => x.種 === S.種), b = (v, w) => `<button class="sub" data-so="${esc(v)}" data-moto="${esc(w)}">「${esc(v)}」にそろえる</button>`;
    return `<p class="note">正しいほうを押すと、もう一方の名前をそれに替えて出します。元の日報や配置表は書き換えません。全員の作業日報に効きます。</p><div class="seg">${NAOSU.種類.map(s => `<button data-nshu="${s}" aria-pressed="${s === S.種}">${s === "現場" ? "現場名" : s === "業者" ? "業者名" : "作業員名"}</button>`).join("")}</div>
      <h4>自分で決める</h4><div class="nj"><input id="yotNa" autocomplete="off" data-list="lNa" lang="ja" placeholder="誤った名前" aria-label="誤った名前"> → <input id="yotNb" autocomplete="off" data-list="lNa" lang="ja" placeholder="正しい名前" aria-label="正しい名前"><button class="sub" data-nj>そろえる</button></div><datalist id="lNa">${[...N.keys()].map(v => `<option value="${esc(v)}">`).join("")}</datalist>
      <h4>似ている名前　${P.length}組</h4>${P.slice(0, 60).map(p => `<div class="np"><span>${esc(p.a)}<small>${N.get(p.a)}回</small>　と　${esc(p.b)}<small>${N.get(p.b)}回</small></span>${b(p.a, p.b)}${b(p.b, p.a)}<button class="sub" data-betu="${esc(p.a)}" data-moto="${esc(p.b)}">別のもの</button></div>`).join("") || `<p class="note">ありません</p>`}
      <h4>そろえた名前　${R.length}件</h4>${R.map(x => `<div class="np"><span>${esc(x.元)}　→　<b>${esc(x.先)}</b><small>${esc(x.だれ || "")} ${esc(x.いつ || "")}</small></span><button class="sub" data-yame="${esc(x.元)}">取り消す</button></div>`).join("") || `<p class="note">まだありません</p>`}`;
  }
  function 右() {
    const C = 対象(), d = new Set(C.map(c => c[0].k)).size; $("yotOk").textContent = C.length ? `${d}日分・${C.length}件を入れる` : "入れる"; $("yotT").textContent = `予定を取り込む　${S.日.size ? `${S.日.size}日を選んでいます` : "日を選んでください"}`;
    $("yotTab").innerHTML = [["まとめ", "まとめて見る"], ["日", "日ごと"], ["工種", `取り込まない工種${除外.size ? " " + 除外.size : ""}`], ["名前", "名前をそろえる"]].map(([v, t]) => `<button data-men="${v}" aria-pressed="${S.面 === v}">${t}</button>`).join(""); $("yotZ").hidden = !/まとめ|日/.test(S.面);
    const e = $("yotL"), 上 = e.dataset.men === S.面 ? e.scrollTop : 0, f = document.activeElement?.closest?.("#yotL .ti") && [document.activeElement.closest(".ti").dataset.no, document.activeElement.dataset.f]; e.dataset.men = S.面;
    e.innerHTML = S.面 === "まとめ" ? まとめ() : S.面 === "日" ? 日ごと() : S.面 === "工種" ? 工種面() : 名前面(); e.querySelectorAll("[data-han]").forEach(x => { x.indeterminate = true; }); e.scrollTop = 上; if (f) e.querySelector(`.ti[data-no="${f[0]}"] ${f[1] ? `[data-f=${f[1]}]` : "[data-sel]"}`)?.focus();
  }
  function 描く() {
    $("yotMoto").innerHTML = 表.map(m => `<label><input type="checkbox" value="${m}"${S.元.has(m) ? " checked" : ""}>${表名[m]}</label>`).join("");
    const ids = [...new Set(L.map(x => x.id))].sort((p, q) => 名(p).localeCompare(名(q), "ja")); if (!["私", "全"].includes(S.現場) && !ids.includes(S.現場)) S.現場 = "私"; $("yotG").innerHTML = [["私", "自分の現場（行く・担当）"], ["全", "全部の現場"], ...ids.map(i => [i, 名(i)])].map(([v, t]) => `<option value="${esc(v)}"${S.現場 === v ? " selected" : ""}>${esc(t)}</option>`).join("");
    S.日.forEach(k => { if (!日状(k)) S.日.delete(k); }); 暦(); 右();
  }
  let 待 = 0;
  function open() {
    document.activeElement?.blur(); clearTimeout(待); if (OD.読中) { toast("日報と配置表を読んでいます。読み終わったら開きます"); 待 = setTimeout(open, 700); return; } if (document.querySelector("dialog[open]")) return;
    除外 = NAOSU.除外; S.年 = DB.day.slice(0, 4); S.面 = "まとめ"; S.探 = ""; S.日 = new Set([DB.day]); S.焦 = DB.day; L = []; openDlg($("dYot")); 読む年(); const n = L.length; if (!L.some(見組) && DB.配) { S.年 = String(S.年 - 1); 読む年(); if (!L.length && n) { S.年 = DB.day.slice(0, 4); 読む年(); } }   // 年の初めは、まだ予定が無いので前の年を出す
    描く(); const d = $("dYot"); OOKI.窓(d); d.style.left = Math.max(4, (innerWidth - d.offsetWidth) / 2) + "px"; d.style.top = Math.max(4, (innerHeight - d.offsetHeight) / 2) + "px";
  }
  const 調べ直す = X => new Set(X.map(x => x.k)).forEach(k => { const G = 日L.get(k); G.forEach(y => 調べる(y, G, 日班.get(k))); });
  async function 名前を変えた(p) { if (!(await p)) return; OD.作り直す(); 読む年(); 描く(); }
  async function 除く(t, on) { if (!(await NAOSU.除く([t], on))) return; 除外 = NAOSU.除外; 描く(); if (on) toast(`「${t}」は取り込みません（「取り込まない工種」で戻せます）`); }
  function そろえ(元, 先) { 元 = 元.trim(); 先 = 先.trim(); if (!元 || !先 || z(元) === z(先) && 元 === 先) return toast("誤った名前と正しい名前を入れてください"); if (S.種 === "作業員" && Object.keys(DB.日報).some(w => z(w) === z(元))) return toast(`${元} さんは自分の日報がある人なので、替えられません`); if (S.種 === "業者" && 元 === SELF) return toast("自社は替えられません"); 名前を変えた(NAOSU.そろえる(S.種, 元, 先)).then(() => toast(`「${元}」を「${先}」にそろえました`)); }
  $("dYot").addEventListener("toggle", e => { const m = 組[e.target.dataset?.m]; if (!m?.q) return; S.開.delete(e.target.open ? "-" + m.q : m.q); S.開.add(e.target.open ? m.q : "-" + m.q); }, true);
  $("dYot").addEventListener("input", e => { if (e.target.id !== "yotQ") return; S.探 = e.target.value; if (e.isComposing) return; const i = e.target.selectionStart; 右(); $("yotQ").focus(); $("yotQ").setSelectionRange(i, i); });
  $("dYot").addEventListener("change", e => { const t = e.target;
    if (t.closest("#yotMoto")) { t.checked ? S.元.add(t.value) : S.元.delete(t.value); return 描く(); }
    if (t.id === "yotG") { S.現場 = t.value; if (!["私", "全"].includes(t.value)) L.filter(見組).forEach(x => x.書 || x.品.forEach(a => { a.選 = !a.入 && !a.似; })); return 描く(); }   // 現場を1つ選んだら、その現場の分に印を付ける
    if (t.dataset.koushu != null) return 除く(t.dataset.koushu, t.checked);
    const m = t.closest("[data-m]") && 組[t.closest("[data-m]").dataset.m]; if (!m) return;
    if (t.matches("[data-mall]")) { m.残.forEach(([, a]) => { a.選 = t.checked && (!a.似 || m.残.every(p => p[1].似)); }); return 右(); }
    if (t.matches("[data-ks]")) { m.X.forEach(x => { x.元id ||= x.id; x.id = t.value; }); 調べ直す(m.X); return 右(); }
    const P = (品番.get(t.closest(".ti")?.dataset.no) || []).filter(p => !p[1].入); if (!P.length) return; if (t.matches("[data-sel]")) { P.forEach(p => { p[1].選 = t.checked; }); return 右(); }
    const f = t.dataset.f, v = f === "数" ? parseInt(han(t.value)) || 0 : t.value.trim(); P.forEach(([, a]) => { a[f] = v; a.選 = !!a.値; }); 調べ直す(P.map(p => p[0])); setTimeout(右); });   // 次の欄へ移ってから出し直す
  $("dYot").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset, m = b.closest("[data-m]") && 組[b.closest("[data-m]").dataset.m];
    if (d.hi) { if (指 === "mouse" && e.detail) return; 末 = d.hi; return 選日([d.hi], !S.日.has(d.hi)); }   // 指で押したとき・キーで押したとき（マウスは上の「なぞる」で）
    if (d.tuki) { const D = monthDays(d.tuki).filter(日状); return D.length ? 選日(D, !D.every(k => S.日.has(k))) : toast("この月に予定はありません"); }
    if (d.nen) { S.年 = String(+S.年 + +d.nen); S.日.clear(); L = []; 読む年(); return 描く(); }
    if (d.zd) { S.日.clear(); return 選日(d.zd === "全" ? 予定日() : d.zd === "未" ? 予定日().filter(k => 日状(k) !== "zumi") : [], true); }
    if (d.men) { S.面 = d.men; S.探 = ""; return 右(); }
    if (d.zen2) { 選組().forEach(x => x.品.forEach(a => { if (見品(a) && !a.入) a.選 = d.zen2 === "1" && !a.似; })); return 右(); }
    if (d.dn) { const D = [...S.日].sort(); S.焦 = D[D.indexOf(S.焦) + +d.dn] || S.焦; $("yotL").scrollTop = 0; return 右(); }
    if (b.id === "yotOk") return 入れる(); if (d.nozo != null) return 除く(d.nozo, true);
    if (d.nshu) { S.種 = d.nshu; return 右(); } if (d.nj != null) return そろえ($("yotNa").value, $("yotNb").value); if (d.so != null) return そろえ(d.moto, d.so); if (d.betu != null) return NAOSU.別もの(S.種, d.betu, d.moto).then(右); if (d.yame != null) return 名前を変えた(NAOSU.やめる(S.種, d.yame));
    if (d.kae !== undefined) { const s = document.createElement("select"); s.dataset.ks = ""; s.setAttribute("aria-label", "入れる現場"); s.innerHTML = (siteOf(m.id).id && ![...DB.現場, ...DB.他現場].some(o => o.id === m.id) ? `<option selected value="${esc(m.id)}">${esc(名(m.id))}</option>` : "") + [...DB.現場, ...DB.他現場].map(o => `<option value="${esc(o.id)}"${o.id === m.id ? " selected" : ""}>${esc(o.名前)}</option>`).join(""); b.replaceWith(s); return GENBA.開く(s); }
    if (d.hiru !== undefined) { m.X.forEach(x => { x.昼夜 = x.昼夜 === "昼" ? "夜" : "昼"; }); 調べ直す(m.X); return 右(); } });

  /* 入れる */
  function 入れる() {
    const 元日 = DB.day; if (!対象().length) return toast("何も選んでいません"); if (対象().some(([x]) => !OD.読済(x.k))) return toast("日報をまだ読んでいます。読み終わってから、もう一度押してください");
    S.日.forEach(k => { 日班.set(k, KAKU.班の(k)); }); 調べ直す(選組()); const C = 対象(), 日 = [...new Set(C.map(c => c[0].k))].sort(), 戻 = []; if (!C.length) { 右(); return toast("もう日報に入っています"); }
    日.forEach(k => { DB.day = k; V = KAKU.open(k); 戻.push([k, JSON.stringify(V.班)]); const 作 = new Map();
      C.filter(c => c[0].k === k).forEach(([x, a]) => { const q = x.id + "|" + x.昼夜; let g = 作.get(q) || V.班.find(g => g.現場 === x.id && g.昼夜 === x.昼夜 && !g.部);
        if (!g) { const [s, t] = NIGHT[x.昼夜], 私 = !DB.配?.[k] && x.私; g = { ...newG(x.昼夜), 現場: x.id, 人: [P(SELF, "", "", s, t), ...(私 ? [P(SELF, DB.me, "", s, t)] : [])] }; V.班.push(g); } 作.set(q, g);
        const v = a.値.trim(); if (a.種 === "作業") { if (!z(g.予定).includes(z(v))) g.予定 = [g.予定, v].filter(Boolean).join("\n"); } else if (a.種 === "機械") g.機.push(K(v, a.規格 || "", SELF)); else if (a.種 === "人") { if (!g.人.some(p => z(p.名前) === z(v))) addName(g, comFor(g, SELF), v); } else { const c = [...Object.keys(MASTER)].find(n => z(n) === z(v)) || v, h = comFor(g, c); if (a.数) setTotal(g, h, a.数); } });
      V.班.forEach(g => { g.人 = norm(g.人, g); }); save(); });
    DB.day = 元日; $("dYot").close(); load(); 前 = { 戻, 件: C.length }; store(); render(); toast(`${日.length > 1 ? 日.length + "日分・" : ""}${C.length}件を入れました。違う所は、日報でそのまま直せます`);
  }
  function 取消() { if (!前) return; const 元日 = DB.day, 前0 = 前, { 戻 } = 前; 前 = null; const 文 = 前0.戻文; 戻.forEach(([k, b, 天, 行]) => { DB.day = k; V = KAKU.open(k); V.班 = JSON.parse(b); if (行) KAKU.元を足す(行, V.班); if (天 != null) V.天気 = 天; save(); }); DB.day = 元日; load(); store(); render(); toast(文 ? "元に戻しました" : "取り込みを取り消しました"); }
  const 数 = () => { const 外0 = NAOSU.除外; return 一日(DB.day).G.filter(x => x.私).reduce((n, x) => n + x.品.filter(a => a.選 && !(a.工?.length && a.工.every(t => 外0.has(t)))).length, 0); };
  return { open, 取消, 数, 記す: (戻, 文, 戻文) => { 前 = { 戻, 文, 戻文 }; }, 忘れる: () => { 前 = null; }, get 前() { return 前; } };
})();
