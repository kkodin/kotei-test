/* 同じ現場・同じ日の日報を1つにまとめる（2027-01-02 利用者の指示「1つにまとめる」）。日報スマホ・詳細日報・作業日報で使う。
   ・日報は1つ＝用紙（書式）。ほかの人が作業日報に書いた短い行は、用紙に足りない人・機械・作業内容だけを足す。同じ人は1回だけ。人数だけの外注は、足さずに多いほう。
   ・入れた短い行は 書式.合 ＝ { 行の番号: その行の更新と、入れた物 } に残す。入れたあとで消した人が、また入ることはない。短い行が直されたら、もう一度足りない分を見る。
   ・同時に直したときは、開いたときの中身（元）とくらべて、自分の直した所だけを、いまの日報に入れる（三つを合わせる）。
   ほかの人の行は書き換えない。本社は記入者ごとなので使わない。 */
"use strict";
window.MATOME = (() => {
  const z = v => String(v ?? "").normalize("NFKC").replace(/\s/g, "").toLowerCase(), J = v => JSON.parse(JSON.stringify(v));
  let 自名 = "自社"; const 自 = c => !c || z(c) === "自社" || z(c) === z(自名);
  const 人数 = n => { const t = z(n); if (/^[(（]?名前未定[)）]?$/.test(t)) return 1; const m = t.match(/^(\d+)[名人]$/); return m ? +m[1] : 0; };   // 名前の欄が人数だけなら、その人数
  const 夜昼 = r => r[14] === "夜" ? "夜" : "昼", 空行 = n => Array(n).fill(""), 会 = r => 自(r[12]) ? "自社" : z(r[12]);
  const 人行 = f => [...(f.下 || []), ...(f.外注 || [])].filter(r => r && r[0]);

  /* 取り込んだだけで、だれも直していない行（配置表の予定）は、日報として足さない */
  const 人手 = r => !!r && !r.書式 && !!r.行先 && z(r.行先) !== "本社" && (!r.取込 || !!r.詳しく || !!r.予定の変更);

  /* 短い行 → 用紙の形 */
  function 用紙へ(row, who) {
    const q = row.詳しく || {}, sh = row.区分 === "夜" ? "夜" : "昼", P = (c, n, j, a, b, zan) => { const r = 空行(16); r[0] = n || ""; r[1] = a || row.始め || ""; r[2] = b || row.終わり || ""; r[3] = j || ""; r[4] = zan || ""; r[12] = c; r[14] = sh; return r; };
    const 業 = g => { const L = Array.isArray(g.名前) ? g.名前 : String(g.名前 || "").split(/[、,\n]/), A = L.map(n => String(n && typeof n === "object" ? n.名前 || "" : n || "").trim()).filter(Boolean), n = Math.max(0, (parseInt(z(g.人数)) || 0) - A.length); return [...A.map(x => [g.業者, x]), ...(n ? [[g.業者, n + "名"]] : [])]; };
    const H = (q.人 || [...(row.本人 === false ? [] : [["自社", who]]), ...(row.人 || []).map(n => ["自社", n]), ...(row.外注 || []).flatMap(業)]).filter(h => h[1]);
    const 下 = H.filter(h => 自(h[0])).map(h => P(自名, h[1], h[2], h[3], h[4], h[5])), 外注 = H.filter(h => !自(h[0])).map(h => P(h[0], h[1], h[2], h[3], h[4], h[5]));
    (q.機 || (row.機械 || []).map(v => { const t = String((v && v.名前) || (typeof v === "string" ? v : "")), i = t.indexOf(" "); return i > 0 ? [t.slice(0, i), t.slice(i + 1), "1"] : [t, "", "1"]; })).filter(m => m[0]).forEach((m, i) => { const r = 下[i] || (下[i] = 空行(16)); r[5] = m[0]; r[6] = m[1] || ""; r[7] = String(m[2] || "1"); r[13] = 自(m[3]) && m[3] ? 自名 : m[3] || ""; });
    const W = (row.作業行 || []).length ? row.作業行 : [{ 予定: "", 報告: row.作業 || "" }];
    return { 天気: "", 気温: "", 担当者: row.記入者 || who, 上: W.map(l => ["", l.予定 || "", "", "", l.報告 || ""]), 下, 外注, 車: [], 備考: "", サイン: "", サイン日時: "", 人員手: false, 形態: "請負", 更新: row.更新 || "" };
  }

  /* g にあって f に無いものだけを f に足す。返り値＝足したもの（空なら変わりなし） */
  function 足す(f, g) {
    const 足 = { 人: [], 機: [], 文: [], 材: [], 車: [] }; f.上 ||= []; f.下 ||= []; f.外注 ||= []; f.車 ||= [];
    const 入 = (a, r, c) => { const i = a.findIndex(x => !x || !c.some(n => x[n])); if (i < 0) { const x = 空行(16); c.forEach(n => { x[n] = r[n] || ""; }); a.push(x); } else { const x = a[i] ||= 空行(16); c.forEach(n => { x[n] = r[n] || ""; }); } };
    const 人欄 = [0, 1, 2, 3, 4, 12, 14], 先 = r => 自(r[12]) ? f.下 : f.外注;
    const 組 = h => { const m = new Map(); 人行(h).forEach(r => { const k = 会(r) + "|" + 夜昼(r), x = m.get(k) || { 名: 0, 数: 0, 例: r }; if (人数(r[0])) x.数 += 人数(r[0]); else x.名++; m.set(k, x); }); return m; }, 前 = 組(f), 相 = 組(g), 居 = new Set(人行(f).map(r => z(r[0])));
    人行(g).forEach(r => { if (人数(r[0]) || 居.has(z(r[0]))) return; 居.add(z(r[0])); 入(先(r), r, 人欄); 足.人.push(r[0]); });
    相.forEach((y, k) => {   // 人数だけの分：名前のある人と合わせて、多いほうの人数にそろえる
      const x = 前.get(k) || { 名: 0, 数: 0 }, 今 = 組(f).get(k) || { 名: 0, 数: 0 }, 要 = Math.max(0, Math.max(x.名 + x.数, y.名 + y.数) - 今.名); let 差 = 要 - 今.数;
      if (差 > 0) { const r = 人行(g).find(r => 会(r) + "|" + 夜昼(r) === k && 人数(r[0])) || y.例, n = r.slice(); n[0] = 差 + "名"; 入(先(n), n, 人欄); 足.人.push((自(r[12]) ? "自社" : r[12]) + " " + 差 + "名"); }
      for (const a of [f.外注, f.下]) for (let i = a.length - 1; i >= 0 && 差 < 0; i--) { const r = a[i]; if (!r || !r[0] || !人数(r[0]) || 会(r) + "|" + 夜昼(r) !== k) continue; const n = 人数(r[0]), 残 = Math.max(0, n + 差); 差 += n - 残; if (残) r[0] = 残 + "名"; else 人欄.forEach(c => { r[c] = ""; }); }
    });
    const 機鍵 = r => z(r[5] + (r[6] || "")), 数 = v => Number(z(v)) || 0;
    (g.下 || []).filter(r => r && r[5]).forEach(r => { const x = f.下.find(q => q && q[5] && 機鍵(q) === 機鍵(r)); if (!x) { 入(f.下, r, [5, 6, 7, 8, 13]); 足.機.push([r[5], r[6]].filter(Boolean).join(" ")); } else if (数(r[7]) > 数(x[7])) { x[7] = r[7]; 足.機.push(r[5] + " " + r[7]); } });
    (g.下 || []).filter(r => r && r[9]).forEach(r => { if (f.下.some(q => q && z(q[9]) === z(r[9]))) return; 入(f.下, r, [9, 10, 11, 15]); 足.材.push(r[9]); });
    const 全 = z(f.上.filter(Boolean).map(r => (r[1] || "") + (r[4] || "")).join(""));
    (g.上 || []).filter(Boolean).forEach(r => { const 残 = v => String(v || "").split("\n").filter(t => t.trim() && !全.includes(z(t))).join("\n"), a = 残(r[1]), b = 残(r[4]); if (!a && !b) return; f.上.push(["", a, "", "", b]); 足.文.push(b || a); });
    (g.車 || []).filter(r => r && 車鍵(r)).forEach(r => { if (f.車.some(q => q && 車鍵(q) === 車鍵(r))) return; f.車.push(r.slice()); 足.車.push(r[7] || r[6] || "車"); });
    ["天気", "気温", "備考"].forEach(n => { if (!f[n] && g[n]) f[n] = g[n]; });
    return 足;
  }
  /* 合 の値：その行の更新と、そのとき入っていた物（人・人数だけの外注・機械・文）。行が直されたとき、前に入れた物はもう足さない＝用紙で消した物が戻らない */
  const 人印 = (c, n) => 人数(n) ? "数" + (自(c) ? "自社" : z(c)) + z(n) : "人" + z(n), 機印 = t => "機" + z(t), 文印 = t => "文" + z(t);
  const 物 = f => [...人行(f).map(r => 人印(r[12], r[0])), ...(f.下 || []).filter(r => r && r[5]).map(r => 機印(r[5] + (r[6] || ""))), ...(f.上 || []).filter(Boolean).flatMap(r => [r[1], r[4]].join("\n").split("\n")).filter(t => t.trim()).map(文印)];
  const 札 = (r, who) => [r.更新 || "-", ...new Set(物(用紙へ(r, who)))].join("\n"), 前の = v => new Set(String(v || "").split("\n").slice(1));
  // 詳細日報が自動で入れた分（書式.連携）も、前に入れた物とみる
  const 連 = f => Object.keys((f && f.連携) || {}).map(k => { const [t, n] = k.split("|"); return (t === "人" || t === "外" ? "人" : t === "機" ? "機" : "文") + z(n); });
  const 前札 = (f, id) => [((f && f.合) || {})[id] || "-", ...連(f)].join("\n");
  function 新しい(r, who, 前札) {   // 短い行のうち、前に入れた物を除いた用紙
    const f = 用紙へ(r, who), P = 前の(前札); if (!P.size) return f;
    [...f.下, ...f.外注].forEach(x => { if (x[0] && P.has(人印(x[12], x[0]))) [0, 1, 2, 3, 4, 12, 14].forEach(c => { x[c] = ""; }); if (x[5] && P.has(機印(x[5] + (x[6] || "")))) [5, 6, 7, 13].forEach(c => { x[c] = ""; }); });
    f.上.forEach(x => [1, 4].forEach(c => { x[c] = String(x[c] || "").split("\n").filter(t => !P.has(文印(t))).join("\n"); })); return f;
  }
  const 車鍵 = r => z([2, 3, 5, 6, 7, 8, 9, 10, 11].map(i => r[i] || "").join("|")).replace(/^\|+$/, "");
  const 有 = 足 => Object.values(足).some(L => L.length), 文 = 足 => [["人", "人"], ["機", "機械"], ["文", "作業内容"], ["材", "材料"], ["車", "車"]].filter(([k]) => 足[k].length).map(([k, n]) => n + "：" + 足[k].map(t => String(t).split("\n")[0]).join("、")).join("／");

  /* いまの日報（今）に、自分の直した所（元 → 私）だけを入れる。今元＝開いたときの日報そのまま。
     返り値 { d, ぶ: [{ 所, 私, 今, 入() }] }。ぶ＝二人が同じ所を別々に直したもの。d は相手の中身のまま。入() を呼ぶと私の中身になる */
  function 三つ(今元, 元, 私, 今) {
    const d = J(今), ぶ = []; d.上 ||= []; d.下 ||= []; d.外注 ||= []; d.車 ||= [];
    const 置 = (所, a, b, c, t, 入) => { if (z(a) === z(b) || z(b) === z(t)) return; if (z(t) === z(c)) 入(); else ぶ.push({ 所, 私: b || "（空）", 今: t || "（空）", 入 }); };   // a 元 → b 私、c 今元 → t 今
    const 表 = (h, 選, 鍵) => { const m = new Map(), n = {}; [["下", h.下], ["外注", h.外注]].forEach(([w, L]) => (L || []).forEach((r, i) => { if (!r || !r[選]) return; const k0 = 鍵(r), k = k0 + "#" + (n[k0] = (n[k0] || 0) + 1); m.set(k, { r, w, i }); })); return m; };
    const 欄 = (選, 鍵, 列, 名, 先) => {
      const A = 表(今元, 選, 鍵), B = 表(元, 選, 鍵), C = 表(私, 選, 鍵), T = 表(d, 選, 鍵);
      B.forEach((b, k) => { if (C.has(k)) return; const t = T.get(k), a = A.get(k); if (!t) return; const 消 = () => 列.forEach(c => { t.r[c] = ""; }); if (!a || 列.every(c => z(a.r[c]) === z(t.r[c]))) 消(); else ぶ.push({ 所: t.r[選], 私: "消す", 今: "直した", 入: 消 }); });
      C.forEach((c, k) => { const b = B.get(k), t = T.get(k), a = A.get(k);
        if (!b) { if (t) { 列.forEach(n => { if (!t.r[n]) t.r[n] = c.r[n] || ""; }); return; } const L = 先(c.r, d); let x = L.find(q => q && !列.some(n => n !== 14 && q[n])); if (!x) L.push(x = 空行(16)); 列.forEach(n => { x[n] = c.r[n] || ""; }); return; }
        if (!t) { if (列.some(n => z(b.r[n]) !== z(c.r[n]))) ぶ.push({ 所: c.r[選], 私: "直した", 今: "消した", 入: () => { const x = 空行(16); 列.forEach(n => { x[n] = c.r[n] || ""; }); 先(c.r, d).push(x); } }); return; }
        列.forEach(n => 置(`${c.r[選]} の${名[n] || "欄"}`, b.r[n], c.r[n], (a || b).r[n], t.r[n], () => { t.r[n] = c.r[n] || ""; })); });
    };
    欄(0, r => 人数(r[0]) ? "＃" + 会(r) + 夜昼(r) + z(r[3]) : z(r[0]) + 夜昼(r), [0, 1, 2, 3, 4, 12, 14], { 0: "人数", 1: "始業", 2: "終業", 3: "工種", 4: "残業", 12: "会社" }, (r, h) => 自(r[12]) ? h.下 : h.外注);
    欄(5, r => z(r[5] + (r[6] || "")), [5, 6, 7, 13], { 7: "数量", 13: "所有者" }, (r, h) => h.下);
    欄(9, r => z(r[9]), [9, 10, 15], { 10: "数量", 15: "実費" }, (r, h) => h.下);
    for (let i = 0; i < Math.max((私.上 || []).length, (元.上 || []).length); i++) [[1, "予定"], [4, "報告"]].forEach(([c, n]) => {
      const a = 元.上?.[i]?.[c] || "", b = 私.上?.[i]?.[c] || "", o = 今元.上?.[i]?.[c] || "", t = d.上[i]?.[c] || ""; if (z(a) === z(b) || z(b) === z(t)) return;
      if (!z(a) && z(t)) { if (!z(d.上.map(r => (r || [])[c] || "").join("")).includes(z(b))) { const x = ["", "", "", "", ""]; x[c] = b; d.上.push(x); } return; }   // 二人が別々に書き足した行は、両方残す
      置(`作業${n} ${i + 1}行目`, a, b, o, t, () => { while (d.上.length <= i) d.上.push(["", "", "", "", ""]); (d.上[i] ||= ["", "", "", "", ""])[c] = b; }); });
    const 車 = h => (h.車 || []).filter(r => r && 車鍵(r)), 元車 = new Set(車(元).map(車鍵)), 私車 = new Set(車(私).map(車鍵));
    d.車 = d.車.filter(r => !r || !(元車.has(車鍵(r)) && !私車.has(車鍵(r)))); 車(私).forEach(r => { if (!元車.has(車鍵(r)) && !車(d).some(q => 車鍵(q) === 車鍵(r))) d.車.push(r.slice()); });
    [["天気"], ["気温"], ["形態", "常用・請負"], ["担当者", "記入者"]].forEach(([n, 名]) => 置(名 || n, 元[n], 私[n], 今元[n], 今[n], () => { d[n] = 私[n]; }));
    return { d, ぶ };
  }
  return { z, J, 自, 人数, 人手, 用紙へ, 足す, 有, 文, 三つ, 札, 前の, 前札, 人印, 機印, 文印, 新しい, 車鍵, set自社: v => { 自名 = v || 自名; } };
})();
