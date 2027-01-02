/* 全体工程表のスマホ用の画面（2027-01-02 利用者）。土台は common/sumaho.js。
   データ・保存・小窓（工程を直す・現場の設定）は app.js のものをそのまま使うので、PC と中身は同じ。PC では何もしない。 */
"use strict";
if (window.HXSP && HXSP.on) (() => {
  const X = HXSP, V = X.V, 段 = (s, b) => s.段.find(l => l.id === b.段), 夜 = ln => laneKubun(ln) === "夜", 色 = ln => 夜(ln) ? "#2b3f86" : "#ef7d1a", 薄 = ln => 夜(ln) ? ["#2b3f86", "#fff"] : ["#fbe0c6", "#5b2d00"];
  const 名 = b => String(b.作業 || "").trim(), 作業 = (b, ln) => 名(b) || laneWork(ln) || "工程", 短 = n => String(n).replace(/[（(].*$/, "").slice(0, 4), 担 = s => String(s.担当 || "").trim();
  const 現場 = () => sites().filter(s => !s.完了 && (S.files[fileOfSite(s.id)] || {}).doc === s), 見る = () => 現場().filter(s => V.絞 === "*" || V.絞 === "s:" + s.id || V.絞 === "t:" + 担(s));
  const 日の = k => 見る().flatMap(s => s.バー.filter(b => b.開始 <= k && k <= b.終了).map(b => ({ s, b, ln: 段(s, b) })).filter(x => x.ln && barWorks(x.ln, x.b, k)));
  const 期 = b => md(b.開始) + "〜" + md(b.終了);
  function 消す(s, b) {
    if (!confirm(`${nm(s)} の「${作業(b, 段(s, b))}」（${期(b)}）を工程表から削除しますか？\n\n期間の全部の日が消えます。この画面を閉じるまでは、元に戻せます。`)) return;
    const f = fileOfSite(s.id), 控 = JSON.parse(JSON.stringify(b)); X.undo(作業(b, 段(s, b)), () => mutate(f, d => { if (!d.バー.some(x => x.id === 控.id)) d.バー.push(JSON.parse(JSON.stringify(控))); }));
    V.選 = null; mutate(f, d => { d.バー = d.バー.filter(x => x.id !== 控.id); });
  }
  const 入れる = (s, k) => { const L = s.段.filter(l => !l.完了); if (!L.length) { toast("先に「現場の設定」で工種を足してください"); openSite(s.id); return; }
    const 開く = id => { V.窓 === "pick" && X.open(k); openBar(s, null, { 段: id, 開始: k, 終了: k }); }; L.length === 1 ? 開く(L[0].id) : X.pick(nm(s) + "　工種を選ぶ", [["", L.map(l => ({ v: l.id, 名: laneName(l) }))]], 開く); };
  // ↑ 現場_<id>.json だけを使う。OneDrive の行き違いでできた写し（名前-パソコン名.json）は、直しても元のファイルに入らないので出さない
  const q = new URLSearchParams(location.search).get("site");
  X.start({
    key: "kotei_sp", 初: q ? "s:" + q : "", 足す名: "＋ 工程を入れる", 休: isRest, 祝: holidayOf,
    絞り: () => { const S0 = 現場(), T = [...new Set(S0.map(担).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja")); return [["", [["*", "全部の現場"]]], ["担当者", T.map(t => ["t:" + t, t])], ["現場", S0.map(s => ["s:" + s.id, nm(s)])]]; },
    升: k => { const L = 日の(k), 一 = V.絞.startsWith("s:"), 印 = []; if (V.絞 !== "*") L.forEach(x => { const t = 一 ? 作業(x.b, x.ln).slice(0, 4) : 短(nm(x.s)); if (!印.some(p => p[0] === t && p[3] === 夜(x.ln))) 印.push([t, ...薄(x.ln), 夜(x.ln)]); }); return { 件: V.絞 === "*" ? new Set(L.map(x => x.s.id)).size : 印.length, 単: "件", 印: V.絞 === "*" ? null : 印 }; },
    行: k => 日の(k).map(({ s, b, ln }) => ({ 鍵: s.id + "|" + b.id, 組: V.絞.startsWith("s:") ? null : { 鍵: s.id, 題: nm(s), 小: 担(s) && "担当 " + 担(s) }, 題: 作業(b, ln), 札: [[夜(ln) ? "夜" : "昼", 夜(ln) ? "yo" : "hi"], ...(b.確定 ? [["確定", "ng"]] : [])], 色: 色(ln),
      文: [laneWork(ln) === 作業(b, ln) ? "" : laneWork(ln), peopleLabel(b, ln)], 欄: [["工種", laneName(ln)], ["期間", 期(b)], ["人数", peopleLabel(b, ln)], ["この日", (b.人数日 && b.人数日[k] ? `${isGai(ln) ? "外注" : "作業員"} ${parseHead(b.人数日[k])?.total ?? ""}名　` : "") + (b.社員数日 && b.社員数日[k] ? `社員 ${parseHead(b.社員数日[k])?.total ?? ""}名` : "")], ["担当", s.担当], ["メモ", b.メモ]],
      押: [["✎ 編集", () => openBar(s, b)], ["⧉ 他の日へコピー", () => { openBar(s, b); copyBarForm(); }], ...(V.絞 === "s:" + s.id ? [["⚙ 現場の設定", () => openSite(s.id)]] : [["この現場だけ見る", () => { V.絞 = "s:" + s.id; V.選 = null; X.close(); X.draw(); }]]), ["🗑 削除", () => 消す(s, b), true]] })),
    足す: k => { const s = V.絞.startsWith("s:") && 見る()[0]; if (s) return 入れる(s, k); X.pick("現場を選ぶ", [["", 見る().map(s => ({ v: s.id, 名: nm(s), 小: 担(s) }))], ["工程表にまだ無い現場", [{ v: "*new", 名: "＋ 現場を追加する" }]]], id => { if (id === "*new") { X.open(k); openSite(null); } else 入れる(現場().find(s => s.id === id), k); }, true); },
    見出し押: id => openSite(id),
    表: m => 見る().map(s => ({ 題: nm(s), 小: 担(s), 押: ["設定", s.id], 行: s.段.map(ln => ({ ln, B: s.バー.filter(b => b.段 === ln.id && b.開始 <= X.monthEnd(m) && b.終了 >= m + "-01") })).filter(x => x.B.length).map(({ ln, B }) => ({ 題: laneName(ln), 小: [...new Set(B.map(b => peopleLabel(b, ln)).filter(Boolean))].slice(0, 2).join("／"),
      線: B.flatMap(b => X.runs(b.開始, b.終了, m, k => barWorks(ln, b, k)).map(([始, 終]) => ({ 始, 終, 字: 作業(b, ln), 色: 色(ln), 字色: "#fff", 鍵: s.id + "|" + b.id }))) })) })).filter(g => g.行.length || V.絞 !== "*")
  });
  document.querySelectorAll("#top > *").forEach(e => { if (!e.matches(".appTitle, .right")) e.classList.add("spHide"); }); document.querySelectorAll("#top .right > *").forEach(e => { if (!e.matches("#sync, #ver")) e.classList.add("spHide"); });
  const 元 = render; render = function () { const t = S.tab; S.tab = "list"; try { 元(); } catch (e) { console.warn(e); } S.tab = t; if (ready) X.draw(); };   // 候補（datalist）は元の render が作る
  if (ready) render();
})();
