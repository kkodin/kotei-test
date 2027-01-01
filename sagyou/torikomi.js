"use strict";
/* 予定を取り込む（2027-01-01 利用者の指示）：配置表・全体工程表・自社機械稼働表（どれも読むだけ）から、自分の作業日報へ入れる。
   ・元の表、日（その日・1週間・1か月・期間）、現場（自分の現場・全部・1つ）を選べる。
   ・入れる前に 現場・昼夜・作業内容・人・会社と人数・機械 を直せる。入れたあとは、ふつうに日報で直す。
   ・重複：日報にあるもの＝「日報に入っています」（選べない）、2つの表にある同じもの＝1行にまとめる、似たもの・同じ人が別の現場にもいるもの＝橙で知らせて印を外しておく。
   ・取り込んだ直後なら、まとめて取り消せる（1文字でも直したら、ふつうの「元に戻す」だけ）。 */
const TORI = (() => {
  const z = YOTEI.nk, 表 = ["配置表", "工程表", "稼働表"], S = { 元: new Set(表), 幅: "日", から: "", まで: "", 現場: "私" }; let L = [], 前 = null, 番 = 0;
  const 名 = id => siteOf(id).名前, 仕事外 = id => /^(本社|機材センター|休み)$/.test(名(id)), 夜 = t => /（夜）/.test(t) ? "夜" : "昼";
  function 現場id(o) {
    const s = [...DB.現場, ...DB.他現場].find(x => (o.コード && String(x.コード) === String(o.コード)) || o.別.some(n => z(x.名前) === z(n) || (x.正式 && z(x.正式) === z(n)))); if (s) return s.id;
    const id = "n" + o.名前.normalize("NFKC").replace(/\s/g, ""); DB.他現場.push({ id, 名前: o.名前, コード: o.コード, 期間: [], 元請: "" }); return id;
  }
  /* 配置表にまだ無い日は、前の45日に行った・担当した現場を「自分の現場」とみる */
  function 私の現場(k) { const a = addDay(k, -45), out = new Set(), me = DB.me; Object.entries(DB.配 || {}).forEach(([d, H]) => { if (d >= a && d <= k) H.場.forEach(r => { if (r.担 === me || r.人.includes(me)) out.add(r.id); }); }); Object.entries(mine()).forEach(([d, v]) => { if (d >= a && d <= k) v.班.forEach(g => out.add(g.現場)); }); return out; }
  function 日予定(k, 私現) {
    const me = DB.me, out = new Map(), 班 = KAKU.班の(k), at = (id, 昼夜) => { const q = id + "|" + 昼夜; if (!out.has(q)) out.set(q, { no: ++番, k, id, 昼夜, 品: [], 私: false }); return out.get(q); };
    const 足 = (x, 元, 種, 値, more = {}) => { const o = x.品.find(a => a.種 === 種 && z(a.値 + (a.規格 || "")) === z(値 + (more.規格 || ""))); if (o) { if (!o.元.includes(元)) o.元.push(元); if (more.数) o.数 = Math.max(o.数 || 0, more.数); } else x.品.push({ 元: [元], 種, 値, ...more }); };
    (DB.配?.[k]?.場 || []).forEach(r => { const x = at(r.id, r.昼夜), 行 = r.担 && r.行; if (r.人.includes(me) || r.担 === me) x.私 = true; if (行 && !r.人.includes(r.担)) 足(x, "配置表", "人", r.担); r.人.forEach(n => 足(x, "配置表", "人", n)); r.内容.split("\n").filter(Boolean).forEach(t => 足(x, "配置表", "作業", t)); r.外.forEach(([c, n]) => 足(x, "配置表", "外注", c, { 数: n })); });
    YOTEI.all(k).forEach(o => { const id = 現場id(o); o.作業.forEach(t => 足(at(id, 夜(t)), "工程表", "作業", t.replace(/　外注 .*$/, "").replace("（夜）", ""))); const 主 = at(id, o.作業.length && o.作業.every(t => 夜(t) === "夜") ? "夜" : "昼"); o.外注.forEach(c => 足(主, "工程表", "外注", c)); o.機械.forEach(m => 足(主, "稼働表", "機械", m.名, { 規格: m.規格 })); });
    const G = [...out.values()].filter(x => x.品.length); G.forEach(x => { x.私 = x.私 || 班.some(g => g.現場 === x.id) || (!DB.配?.[k] && 私現.has(x.id)); }); return { G, 班 };
  }
  function 調べる(x, 初) {   // 重複の確認。初＝印も決める
    const D = L.日.get(x.k), 組 = L.filter(y => y.k === x.k && y !== x), g = D.find(g => g.現場 === x.id && g.昼夜 === x.昼夜), T = g ? z(g.予定 + "\n" + g.報告) : "", 行 = g ? (g.予定 + "\n" + g.報告).split("\n").filter(l => z(l).length > 2) : []; x.有 = !!g; x.書 = !!g && gEdit(g);
    x.品.forEach((a, i) => { const v = z(a.値); a.入 = false; a.似 = ""; if (!v) return; const 前品 = x.品.slice(0, i).filter(b => b.種 === a.種);
      if (a.種 === "作業") { a.入 = !!g && T.includes(v); const s = [...行, ...前品.map(b => b.値)].find(l => z(l) !== v && v.length > 2 && z(l).length > 2 && (z(l).includes(v) || v.includes(z(l)))); if (!a.入 && s) a.似 = `「${s.slice(0, 20)}」と似ています`; }
      else if (a.種 === "機械") { const w = z(a.値 + (a.規格 || "")); a.入 = !!g && g.機.some(m => z(m.名 + m.規格) === w || (!m.規格 && z(m.名) === v)); const s = !a.入 && g && g.機.find(m => z(m.名) === v); if (s) a.似 = `同じ名前の機械（${s.規格}）が日報にあります`; }
      else if (a.種 === "外注") a.入 = !!g && g.人.some(p => z(p.会社) === v);
      else { a.入 = !!g && g.人.some(p => z(p.名前) === v); const o = !a.入 && (D.find(h => h !== g && h.昼夜 === x.昼夜 && h.人.some(p => z(p.名前) === v)) || 組.find(y => y.昼夜 === x.昼夜 && y.id !== x.id && y.品.some(b => b.種 === "人" && z(b.値) === v))); if (o) a.似 = `同じ${x.昼夜}に ${名(o.現場 || o.id)} にもいます`; }
      if (!a.入 && !a.似 && 前品.some(b => z(b.値 + (b.規格 || "")) === z(a.値 + (a.規格 || "")))) a.似 = "上と同じです"; if (初) a.選 = x.私 && !a.入 && !a.似 && !x.書; });
  }
  function 作る(から, まで) { const 私現 = 私の現場(から); L = []; L.日 = new Map(); for (let k = から; k <= まで; k = addDay(k, 1)) { const { G, 班 } = 日予定(k, 私現); L.日.set(k, 班); L.push(...G.sort((a, b) => b.私 - a.私 || 名(a.id).localeCompare(名(b.id), "ja") || a.昼夜.localeCompare(b.昼夜))); } L.forEach(x => 調べる(x, true)); }
  const 見品 = a => a.元.some(m => S.元.has(m)), 見組 = x => (S.現場 === "私" ? x.私 : S.現場 === "全" || x.元id === S.現場 || x.id === S.現場) && x.品.some(見品), 対象 = () => L.filter(見組).flatMap(x => x.品.filter(a => 見品(a) && a.選 && !a.入 && a.値.trim()).map(a => [x, a]));

  /* 画面 */
  const 範囲 = () => { const d = DB.day, t = new Date(d + "T00:00").getDay(); return S.幅 === "日" ? [d, d] : S.幅 === "週" ? [addDay(d, -((t + 6) % 7)), addDay(d, 6 - ((t + 6) % 7))] : S.幅 === "月" ? [d.slice(0, 7) + "-01", monthDays(d.slice(0, 7)).pop()] : [S.から || d, S.まで || d]; };
  const 品HTML = (x, a, i) => `<div class="ti${a.入 ? " iri" : ""}${a.似 ? " nita" : ""}" data-i="${i}"><input type="checkbox" data-sel${a.入 ? " disabled" : a.選 ? " checked" : ""} aria-label="取り込む"><span class="moto">${a.元.join("・")}</span><span class="syu">${a.種}</span>${a.入 ? `<b>${esc(a.値)}${a.規格 ? " " + esc(a.規格) : ""}${a.数 ? ` ${a.数}名` : ""}</b>` : `<input class="ne" data-f="値" value="${esc(a.値)}" lang="ja" aria-label="${a.種}"${a.種 === "外注" ? ` list="lCo"` : ""}>${a.種 === "外注" ? `<input class="su" data-f="数" value="${a.数 || ""}" inputmode="numeric" aria-label="人数" placeholder="人数">名` : a.種 === "機械" ? `<input class="ki" data-f="規格" value="${esc(a.規格 || "")}" lang="ja" aria-label="規格" placeholder="規格">` : ""}`}<span class="st">${a.入 ? "日報に入っています" : esc(a.似)}</span></div>`;
  const 組HTML = x => `<section class="tg" data-no="${x.no}"><h4><span>${esc(名(x.id))}</span><button class="sub" data-kae title="別の現場の日報に入れる">現場を替える</button><button class="sub" data-hiru title="昼と夜を替える">${x.昼夜}</button><small>${x.有 ? "日報のこの作業に足します" : "新しい作業にします"}</small><button class="sub" data-all>この現場の全部</button></h4>${x.品.map((a, i) => 見品(a) ? 品HTML(x, a, i) : "").join("")}</section>`;
  const 数える = () => { const C = 対象(), d = new Set(C.map(c => c[0].k)).size; $("yotOk").textContent = C.length ? `${C.length}件を入れる` : "入れる"; $("yotK").textContent = `選んだもの ${C.length}件${d > 1 ? `（${d}日分）` : ""}　日報に入っているもの ${L.filter(見組).flatMap(x => x.品.filter(a => 見品(a) && a.入)).length}件　確かめるもの ${L.filter(見組).flatMap(x => x.品.filter(a => 見品(a) && a.似)).length}件`; };
  function 描く() {
    const [a, b] = 範囲(); $("yotT").textContent = `予定を取り込む　${jp(a)}${a === b ? "" : " ～ " + jp(b)}`;
    $("yotMoto").innerHTML = 表.map(m => `<label><input type="checkbox" value="${m}"${S.元.has(m) ? " checked" : ""}>${{ 配置表: "配置表", 工程表: "全体工程表", 稼働表: "自社機械稼働表" }[m]}</label>`).join("");
    $("yotHaba").innerHTML = [["日", "この日だけ"], ["週", "この週"], ["月", "この月"], ["期", "期間を決める"]].map(([v, t]) => `<button data-haba="${v}" aria-pressed="${S.幅 === v}">${t}</button>`).join(""); $("yotKi").hidden = S.幅 !== "期"; $("yotA").value = a; $("yotB").value = b;
    const ids = [...new Set(L.map(x => x.id))].sort((p, q) => 名(p).localeCompare(名(q), "ja")); if (!["私", "全"].includes(S.現場) && !ids.includes(S.現場)) ids.unshift(S.現場); $("yotG").innerHTML = [["私", "自分の現場（行く・担当）"], ["全", "全部の現場"], ...ids.map(i => [i, 名(i)])].map(([v, t]) => `<option value="${esc(v)}"${S.現場 === v ? " selected" : ""}>${esc(t)}</option>`).join("");
    const M = L.filter(見組), 日 = [...new Set(M.map(x => x.k))]; $("yotL").innerHTML = 日.map(k => `<div class="td">${a === b ? "" : `<h3>${jp(k)}</h3>`}${M.filter(x => x.k === k).map(組HTML).join("")}</div>`).join("") || `<p class="note">この条件の予定はありません。${S.現場 === "私" ? "「全部の現場」にすると、ほかの現場の予定も出ます。" : ""}${DB.配?.[b] ? "" : "配置表は、この日の分がまだありません。"}</p>`; 数える();
  }
  function 読む() { const [a, b] = 範囲(); if (b < a) return toast("期間の終わりが、始まりより前になっています"); if (addDay(a, 62) < b) return toast("期間は2か月までにしてください"); 作る(a, b); 描く(); }
  function open() { document.activeElement?.blur(); S.幅 = "日"; S.から = S.まで = DB.day; openDlg($("dYot")); 読む(); $("dYot").style.top = "20px"; $("dYot").style.left = Math.max(4, (innerWidth - $("dYot").offsetWidth) / 2) + "px"; }
  const 組は = e => L.find(x => x.no === +e.closest(".tg").dataset.no), 組描く = x => { const e = document.querySelector(`.tg[data-no="${x.no}"]`); if (e) e.outerHTML = 組HTML(x); 数える(); }, 同日 = x => { L.filter(y => y.k === x.k).forEach(y => { 調べる(y); y.品.forEach(a => { if (a.入) a.選 = false; }); if (見組(y)) 組描く(y); }); };
  $("dYot").addEventListener("change", e => { const t = e.target;
    if (t.closest("#yotMoto")) { t.checked ? S.元.add(t.value) : S.元.delete(t.value); return 描く(); }
    if (t.id === "yotG") { S.現場 = t.value; if (!["私", "全"].includes(t.value)) L.filter(見組).forEach(x => x.書 || x.品.forEach(a => { a.選 = !a.入 && !a.似; })); return 描く(); }   // 現場を1つ選んだら、その現場の分に印を付ける
    if (t.id === "yotA" || t.id === "yotB") { if (t.value) { S[t.id === "yotA" ? "から" : "まで"] = t.value; if (S.まで < S.から) S[t.id === "yotA" ? "まで" : "から"] = t.value; 読む(); } return; }
    const x = 組は(t); if (t.matches("[data-ks]")) { x.元id ||= x.id; x.id = t.value; return 同日(x); }
    const a = x.品[+t.closest(".ti").dataset.i]; if (t.matches("[data-sel]")) { a.選 = t.checked; return 数える(); }
    const f = t.dataset.f, v = f === "数" ? parseInt(han(t.value)) || 0 : t.value.trim(); a[f] = v; a.選 = !!a.値; setTimeout(() => { if (t.isConnected && document.activeElement?.closest?.(".ti") && document.activeElement.closest(".tg") === t.closest(".tg")) { const n = document.activeElement, i = n.closest(".ti").dataset.i, q = n.dataset.f; 同日(x); document.querySelector(`.tg[data-no="${x.no}"] .ti[data-i="${i}"] ${q ? `[data-f=${q}]` : "[data-sel]"}`)?.focus(); } else 同日(x); }); });
  $("dYot").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.haba) { const [p, q] = 範囲(); if (d.haba === "期") { S.から = p; S.まで = q; } S.幅 = d.haba; return 読む(); }
    if (d.zen2) { L.filter(見組).forEach(x => x.品.forEach(a => { if (見品(a) && !a.入) a.選 = d.zen2 === "1" && !a.似; })); return 描く(); }
    if (b.id === "yotOk") return 入れる();
    if (d.kae !== undefined) { const x = 組は(b), s = document.createElement("select"); s.dataset.ks = ""; s.setAttribute("aria-label", "入れる現場"); s.innerHTML = [...DB.現場, ...DB.他現場].map(o => `<option value="${esc(o.id)}"${o.id === x.id ? " selected" : ""}>${esc(o.名前)}</option>`).join(""); if (!siteOf(x.id).コード && !s.value) s.insertAdjacentHTML("afterbegin", `<option selected value="${esc(x.id)}">${esc(名(x.id))}</option>`); b.replaceWith(s); return s.focus(); }
    if (d.hiru !== undefined) { const x = 組は(b); x.昼夜 = x.昼夜 === "昼" ? "夜" : "昼"; return 同日(x); }
    if (d.all !== undefined) { const x = 組は(b), A = x.品.filter(a => 見品(a) && !a.入), on = A.some(a => !a.選); A.forEach(a => { a.選 = on; }); return 組描く(x); } });

  /* 入れる */
  function 入れる() {
    const C = 対象(), 日 = [...new Set(C.map(c => c[0].k))].sort(), 元日 = DB.day; if (!C.length) return toast("何も選んでいません");
    if (日.some(k => !OD.読済(k))) return toast("日報をまだ読んでいます。読み終わってから、もう一度押してください"); const 戻 = [];
    日.forEach(k => { DB.day = k; V = KAKU.open(k); 戻.push([k, JSON.stringify(V.班)]); const 作 = new Map();
      C.filter(c => c[0].k === k).forEach(([x, a]) => { const q = x.id + "|" + x.昼夜; let g = 作.get(q) || V.班.find(g => g.現場 === x.id && g.昼夜 === x.昼夜 && !g.部);
        if (!g) { const [s, t] = NIGHT[x.昼夜], 私 = !DB.配?.[k] && x.私; g = { ...newG(x.昼夜), 現場: x.id, 人: [P(SELF, "", "", s, t), ...(私 ? [P(SELF, DB.me, "", s, t)] : [])] }; V.班.push(g); } 作.set(q, g);
        const v = a.値.trim(); if (a.種 === "作業") { if (!z(g.予定).includes(z(v))) g.予定 = [g.予定, v].filter(Boolean).join("\n"); } else if (a.種 === "機械") g.機.push(K(v, a.規格 || "", SELF)); else if (a.種 === "人") { if (!g.人.some(p => z(p.名前) === z(v))) addName(g, comFor(g, SELF), v); } else { const c = [...Object.keys(MASTER)].find(n => z(n) === z(v)) || v, h = comFor(g, c); if (a.数) setTotal(g, h, a.数); } });
      V.班.forEach(g => { g.人 = norm(g.人, g); }); save(); });
    DB.day = 元日; $("dYot").close(); load(); 前 = { 戻, 件: C.length }; store(); render(); toast(`${日.length > 1 ? 日.length + "日分・" : ""}${C.length}件を入れました。違う所は、日報でそのまま直せます`);
  }
  function 取消() { if (!前) return; const 元日 = DB.day, { 戻 } = 前; 前 = null; 戻.forEach(([k, b]) => { DB.day = k; V = KAKU.open(k); V.班 = JSON.parse(b); save(); }); DB.day = 元日; load(); store(); render(); toast("取り込みを取り消しました"); }
  const 数 = () => { 作る(DB.day, DB.day); return L.filter(x => x.私).reduce((n, x) => n + x.品.filter(a => a.選).length, 0); };
  return { open, 取消, 数, 忘れる: () => { 前 = null; }, get 前() { return 前; } };
})();
