/* 自社機械稼働表のスマホ用の画面（2027-01-02 利用者）。土台は common/sumaho.js。
   データ・保存・予約の小窓は app.js のものをそのまま使うので、PC と中身は同じ。PC では何もしない。 */
"use strict";
if (window.HXSP && HXSP.on) (() => {
  const X = HXSP, V = X.V, esc = X.esc, 短 = n => String(n).replace(/[（(].*$/, "").slice(0, 4), 字色 = c => isLightColor(c) ? "#222" : "#fff", 色 = r => siteOf(r.現場).色 || "#8a96a3";
  const 機 = () => { const ci = {}; catList().forEach((c, i) => { ci[c] = i; }); return D.機械.filter(m => !m.使わない).map((m, i) => [m, ci[catOf(m)] ?? 999, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]); };
  const 合う = r => V.絞 === "*" || V.絞 === "m:" + r.機械 || V.絞 === "s:" + r.現場 || (V.絞.startsWith("c:") && machine(r.機械) && "c:" + catOf(machine(r.機械)) === V.絞);
  const 日の = k => { const o = Object.fromEntries(機().map((m, i) => [m.id, i])); return D.予約.filter(r => works(r, k) && 合う(r)).sort((a, b) => (o[a.機械] ?? 999) - (o[b.機械] ?? 999) || a.区分.localeCompare(b.区分)); };
  const 期 = r => md(r.開始) + "〜" + md(r.終了), 分け = L => { const g = []; L.forEach(m => { const c = catOf(m); let x = g.find(y => y[0] === c); if (!x) g.push(x = [c, []]); x[1].push(m); }); return g; };
  const 空き = (k, 区) => 機().filter(m => (V.絞 === "*" || V.絞.startsWith("s:") || V.絞 === "m:" + m.id || V.絞 === "c:" + catOf(m)) && D.予約.filter(r => r.機械 === m.id && r.区分 === 区 && works(r, k)).reduce((n, r) => n + (r.台数 || 1), 0) < (m.台数 || 1));
  const 開く = (k, 機械, 区分) => openRes(null, { 機械: 機械 || "", 区分: 区分 || "昼", 現場: V.絞.startsWith("s:") ? V.絞.slice(2) : "", 開始: k, 終了: k });
  function 消す(r) {
    const t = mLabel(machine(r.機械)); if (!confirm(`${t}　${r.現場}（${期(r)}・${r.区分}）の予約を削除しますか？\n\n期間の全部の日が消えます。この画面を閉じるまでは、元に戻せます。`)) return;
    const 控 = JSON.parse(JSON.stringify(r)); X.undo(t, () => commit(d => { if (!d.予約.some(x => x.id === 控.id)) d.予約.push(JSON.parse(JSON.stringify(控))); })); V.選 = null; commit(d => { d.予約 = d.予約.filter(x => x.id !== 控.id); });
  }
  function コピー(r) { const n = dayDiff(r.開始, r.終了), a = dayAdd(r.終了, 1), c = JSON.parse(JSON.stringify(r)); ["id", "更新", "交渉"].forEach(x => { delete c[x]; }); openRes(null, Object.assign(c, { 開始: a, 終了: dayAdd(a, n), 休み: [], 出勤: [], 未使用: [], 交渉: null })); toast("コピーしました。日付を直して「保存」を押してください（元の予約はそのままです）"); }
  let 重 = [null, null]; const 二重 = () => { if (重[0] !== D.更新 || 重[2] !== D) 重 = [D.更新, conflictSet(D.予約.filter(r => r.終了 >= dayAdd(todayKey(), -60))), D]; return 重[1]; };
  X.start({
    key: "kikai_sp", 足す名: "＋ 予約を入れる", 休: () => false, 祝: holidayOf,
    絞り: () => { const M = 機(), R = [...new Set(D.予約.filter(r => r.終了 >= V.月 + "-01" && r.開始 <= X.monthEnd(V.月)).map(r => r.現場).concat(V.絞.startsWith("s:") ? [V.絞.slice(2)] : []))].sort((a, b) => a.localeCompare(b, "ja")); return [["", [["*", "全部の機械"]]], ["分類", [...new Set(M.map(catOf))].map(c => ["c:" + c, c])], ["現場・行き先", R.map(n => ["s:" + n, n])], ["機械", M.map(m => ["m:" + m.id, mLabel(m)])]]; },
    升: k => { const L = 日の(k), 印 = []; if (/^[ms]:/.test(V.絞)) L.forEach(r => { const t = V.絞[0] === "m" ? 短(r.現場) : 短(machine(r.機械)?.名前 || "機械"); if (!印.some(p => p[0] === t)) 印.push([t, 色(r), 字色(色(r))]); }); return { 件: new Set(L.map(r => r.機械)).size, 単: "台", 印: /^[ms]:/.test(V.絞) ? 印 : null }; },
    行: k => { const 悪 = 二重(); return 日の(k).map(r => { const t = mLabel(machine(r.機械)), 一 = V.絞[0] === "m"; return { 鍵: r.id, 題: 一 ? r.現場 : t, 札: [[r.区分, r.区分 === "夜" ? "yo" : "hi"], ...(r.状態 === "仮" ? [["仮", ""]] : []), ...(悪.has(r.id) ? [["重なり", "ng"]] : [])], 色: 色(r), 文: [(一 ? "" : r.現場 + "　") + 期(r), r.メモ],
      欄: [["機械", t], ["行き先", r.現場], ["期間", 期(r)], ["台数", (r.台数 || 1) + "台"], ["状態", r.状態], ["メモ", r.メモ], ["更新", r.更新]],
      押: [["✎ 編集", () => openRes(r)], ["⧉ 他の日へコピー", () => コピー(r)], ["この機械だけ見る", () => { V.絞 = "m:" + r.機械; V.選 = null; X.close(); X.draw(); }], ["🗑 削除", () => 消す(r), true]] }; }); },
    足す: k => 開く(k, V.絞[0] === "m" ? V.絞.slice(2) : ""),
    下: k => ["昼", "夜"].map(区 => { const L = 空き(k, 区); return `<details><summary>${区}に空いている機械（${L.length}）</summary><div class="spp">${分け(L).map(([c, a]) => `<h5>${esc(c)}</h5>` + a.map(m => `<button type="button" data-f="${esc(区 + m.id)}">${esc(mLabel(m))}<small>押すと予約</small></button>`).join("")).join("")}</div></details>`; }).join(""),
    下押: (x, k) => 開く(k, x.slice(1), x[0]),
    表: m => { const R = D.予約.filter(r => 合う(r) && r.開始 <= X.monthEnd(m) && r.終了 >= m + "-01"), 使 = new Set(R.map(r => r.機械)); return 分け(機().filter(x => V.絞[0] === "s" ? 使.has(x.id) : V.絞 === "*" || V.絞 === "m:" + x.id || V.絞 === "c:" + catOf(x))).map(([c, a]) => ({ 題: c, 小: a.length + "機種", 行: a.flatMap(x => ["昼", "夜"].map(区 => ({ x, 区, L: R.filter(r => r.機械 === x.id && r.区分 === 区) })).filter(y => y.区 === "昼" && V.絞[0] !== "s" || y.L.length)).map(({ x, 区, L }) => ({ 題: mLabel(x), 小: 区 === "夜" ? "夜" : (x.台数 || 1) > 1 ? "在庫" + x.台数 + "台" : "",
      線: L.flatMap(r => X.runs(r.開始, r.終了, m, k => works(r, k)).map(([始, 終]) => ({ 始, 終, 字: r.現場, 色: 色(r), 字色: 字色(色(r)), 鍵: r.id }))) })) })); }
  });
  ["tabs", "bar", "legend", "bUndo", "bRedo", "bData", "bHelp", "who"].forEach(i => document.getElementById(i)?.classList.add("spHide")); document.querySelectorAll("header .font, header > .sp").forEach(e => e.classList.add("spHide"));
  renderAll = function () { try { syncBar(); } catch (e) { console.warn(e); } if (ready) X.draw(); };   // 表は描かない。候補（datalist）だけ作る
  if (ready) renderAll();
})();
