"use strict";
/* 会社の作業員を、表でまとめて直す窓（2027-01-02 利用者の指示：会社名を右クリック → 名前・ふりがな・始業時間・終業時間・職種の表。EXCEL のように複数選んで、Ctrl+Enter で選んだ範囲に入れる）。
   ・表の部品は集計表と同じ grid.js。「決める」を押すまでは下書きで、日報には入らない。窓の中だけの Ctrl+Z・Y がある。
   ・1行＝1人。名前を書いていない残りの人数は「5名」の1行。空いた行に名前を書くと足す（「5名」があれば1人減る）。名前を消すとその人を消す。
   ・並びは表の順。ふりがなは名簿から出し、直した分は 日報\作業日報_そろえ.json に覚える（名簿の元のファイルは書き換えない）。 */
const KAI = (() => {
  const C = [["名前", 170], ["ふりがな", 180], ["始業時間", 84], ["終業時間", 84], ["職種", 150]], 欄 = ["名", "か", "始", "終", "種"], 空 = () => ({ 名: "", か: "", 始: "", 終: "", 種: "", 残: "", p: null }), 素 = v => YOTEI.nk(v), 全空 = v => v.replace(/\s+/g, "　");
  let W = null, R = [], U = [], Y = [], G = null;
  const 引 = n => (MASTER[W.c] || []).find(m => 素(m[0]) === 素(n)) || Object.values(MASTER).flat().find(m => 素(m[0]) === 素(n)), かな = n => NAOSU.かな(n) ?? 引(n)?.[2] ?? "";
  const 組 = () => coms(W.g).filter(x => x.h.会社 === W.c), 写 = () => R.map(r => ({ ...r })), 余 = () => { while (R.length < 12 || R.slice(-3).some(r => r.名)) R.push(空()); };
  function 開く(g, c) {
    if (見()) return 見札(); document.activeElement?.blur(); if (!V.班.includes(g)) return; W = { g, c }; U = []; Y = [];
    R = 組().flatMap(x => [...(ninOf(x.h.名前) ? [x.h] : []), ...x.n]).map(p => ({ 名: p.名前, か: isNin(p.名前) ? "" : かな(p.名前), 始: p.始, 終: p.終, 種: p.工種, 残: p.残, p })); 余();
    $("kaiT").textContent = `作業${V.班.indexOf(g) + 1} ${c} の作業員`;
    G ||= createGrid({ host: $("kaiG"), cols: C.map(([t, w]) => ({ letter: t, w })), rows: () => R.length, rowBase: 1, headRows: 1, rowHeadW: 30, head: () => "", get: (r, c) => R[r]?.[欄[c]] ?? "", toast, apply: 直す, undo: () => 戻す(U, Y, "元に戻すものはありません"), redo: () => 戻す(Y, U, "やり直すものはありません"),
      normalize: (c, v) => { v = String(v).normalize("NFKC").trim(); return c === 2 || c === 3 ? normTime(v) : c === 1 ? 全空(v.replace(/[ァ-ヶ]/g, q => String.fromCharCode(q.charCodeAt(0) - 96))) : c === 0 && !isNin(v) ? 全空(v) : v; },
      hasList: c => c === 0 || c === 4, list: c => c === 4 ? 職候補(W.c) : (MASTER[W.c] || []).map(m => m[0]).filter(n => !R.some(r => 素(r.名) === 素(n))), emptyNote: () => "名簿に、ほかの人はいません。名前を打って足せます",
      complete: (c, v) => { const L = [...new Set(c === 4 ? 職候補(W.c) : c === 0 ? (MASTER[W.c] || []).map(m => m[0]) : [])].filter(x => x.startsWith(v)); return L.length === 1 ? L[0] : ""; },
      rowOp: 行, menu: 品, scroller: $("kaiG"), onSelect: () => { const n = R.reduce((a, r) => a + ninOf(r.名), 0), t = $("kaiN"); if (t) t.textContent = `${n}人`; } });
    openDlg($("dKai")); G.render(); G.select(0, 0);
  }
  const 覚 = b => { U.push(b); if (U.length > 60) U.shift(); Y = []; };
  function 戻す(A, B, m) { if (!A.length) return toast(m); B.push(写()); R = A.pop(); G.render(); }
  function 直す(ch) {   // 名前を先に入れてから、ほかの列。おかしくなるときは全部やめる
    const 前 = 写(), だめ = m => { R = 前; G.render(); toast(m); }, 名変 = new Map(), 貼 = ch.length > 1; while (R.length <= Math.max(...ch.map(x => x.r))) R.push(空());
    ch.filter(x => x.c === 0).forEach(({ r, v }) => 名変.set(r, v)); let 減 = 0, 名無 = false;
    for (const [r, v] of 名変) { const o = 前[r]; if (v === (o?.名 || "")) continue; if (!v) { R[r] = 空(); continue; }
      if (isNin(v)) { if (o?.名 && !isNin(o.名)) return だめ("人の名前の行は、人数に変えられません。空いた行に書いてください"); R[r] = { ...(o?.名 ? o : { ...空(), 始: W.g.始, 終: W.g.終 }), 名: ninOf(v) ? ninOf(v) + "名" : "" }; if (!R[r].名) R[r] = 空(); continue; }
      if (o?.名 && isNin(o.名)) return だめ("人数の行です。名前は、下の空いた行に書いてください（人数は1人ずつ減ります）");
      const 元 = 前.find(x => x.名 && 素(x.名) === 素(v)), hit = 引(v); if (元) { R[r] = { ...元 }; continue; }   // 表の中で動かした人は、残業なども付いていく
      if (o?.名) { R[r] = { ...o, 名: v, か: かな(v) }; continue; }
      const q = R.find(x => isNin(x.名)); R[r] = { ...空(), 名: hit ? hit[0] : v, か: かな(v), 始: q?.始 || W.g.始, 終: q?.終 || W.g.終, 種: (MASTER[W.c] || []).includes(hit) && hit[1] || q?.種 || "", 残: q?.残 || "" }; 減++; }
    const 見た = new Set(); for (const r of R) { const k = r.名 && !isNin(r.名) && 素(r.名); if (k && 見た.has(k)) return だめ(`${r.名} さんは、もう入っています`); if (k) 見た.add(k); }
    ch.filter(x => x.c > 0).forEach(({ r, c, v }) => { const o = R[r]; if (!o.名) { if (v) 名無 = true; return; } if (c === 1 && (isNin(o.名) || (!v && 名変.has(r)))) return; if (!v && 名変.has(r) && 前[r]?.名 !== o.名) return; o[欄[c]] = v; });
    for (let i = 0; i < 減; i++) { const q = R.find(x => isNin(x.名) && !名変.has(R.indexOf(x))); if (!q) break; const n = ninOf(q.名) - 1; if (n) q.名 = n + "名"; else R[R.indexOf(q)] = 空(); }
    if (名無 && !貼) toast("先に名前を書いてください"); if (JSON.stringify(R.map(r => ({ ...r, p: 0 }))) !== JSON.stringify(前.map(r => ({ ...r, p: 0 })))) 覚(前); 余(); G.render();
  }
  function 行(k, at, n) { 覚(写()); if (k === "insert") R.splice(at, 0, ...Array.from({ length: n }, 空)); else R.splice(at, n); 余(); G.render(); }
  function 品(x, y, s) {
    document.querySelector(".ctx")?.remove(); const d = document.createElement("div"), n = s.r1 - s.r0 + 1; d.className = "ctx noprint";
    [["切り取り", "Ctrl+X", () => doCopy(G, "cut")], ["コピー", "Ctrl+C", () => doCopy(G, "copy")], ["貼り付け", "Ctrl+V", () => G.menuPaste()], ["空いた行を入れる", "Ctrl+＋", () => 行("insert", s.r0, n)], ["行を消して詰める", "Ctrl+－", () => 行("delete", s.r0, n)], ["中身を消す", "Delete", () => { const ch = []; for (let r = s.r0; r <= s.r1; r++) for (let c = s.c0; c <= s.c1; c++) ch.push({ r, c, v: "" }); 直す(ch); }]].forEach(([t, k, f]) => { const b = document.createElement("div"); b.innerHTML = `<span>${t}</span><kbd>${k}</kbd>`; b.onmousedown = e => e.preventDefault(); b.onclick = () => { d.remove(); f(); }; d.append(b); });
    $("dKai").append(d); d.style.left = Math.min(x, innerWidth - d.offsetWidth - 4) + "px"; d.style.top = Math.min(y, innerHeight - d.offsetHeight - 4) + "px";
  }
  async function 決める() {
    if (G.editing()) G.commit(); const { g, c } = W; if (!V.班.includes(g) || !組().length) { $("dKai").close(); return toast("日報が変わったので、もう一度開いてください"); }
    const L = R.filter(r => r.名), 読 = L.filter(r => !isNin(r.名) && r.か !== かな(r.名)).map(r => [r.名, r.か]), 前 = JSON.stringify(g.人), 控 = JSON.stringify(V), 群 = 組(), 作 = r => Object.assign(r.p && isNin(r.p.名前) === isNin(r.名) ? r.p : P(c, "", ""), { 会社: c, 名前: r.名, 工種: r.種, 始: r.始, 終: r.終, 残: r.残 });
    const 人 = L.filter(r => !isNin(r.名)), 数 = L.filter(r => isNin(r.名)), 頭 = 群.map(x => x.h), 持 = 群.map(x => new Set(x.n)), 使 = new Set(数.map(r => r.p).filter(Boolean));
    const 名列 = 頭.map((_, i) => 人.filter(r => { const at = 持.findIndex(s => s.has(r.p)); return (at < 0 ? 0 : at) === i; }).map(作)); 頭.forEach(h => { if (!使.has(h)) { h.名前 = ""; h.残 = ""; } });
    const 新 = []; 数.forEach(r => { if (!r.p) { const h = 頭.find(h => !h.名前 && !使.has(h)); if (h) { r.p = h; 使.add(h); Object.assign(h, { 名前: r.名, 工種: r.種, 始: r.始, 終: r.終, 残: r.残 }); } else 新.push(作(r)); } else 作(r); });
    const 残す = 頭.map((h, i) => !!h.名前 || 名列[i].length > 0); if (!残す.some(Boolean)) 残す[0] = true; const 置 = new Map(頭.map((h, i) => [h, 残す[i] ? [h, ...名列[i]] : []])), 終 = 頭[残す.lastIndexOf(true)]; 置.get(終).push(...新);
    const 除 = new Set(群.flatMap(x => x.n)); g.人 = norm(g.人.flatMap(p => 置.get(p) || (除.has(p) ? [] : [p])), g); $("dKai").close();
    if (JSON.stringify(g.人) !== 前) { TORI.忘れる(); redo = []; undo.push(控); if (undo.length > 60) undo.shift(); save(); render(); toast(`${c} を直しました（「元に戻す」で戻せます）`); } XL.戻る();
    if (読.length && await NAOSU.かな書く(読)) { NAOSU.かな入れ(); if (JSON.stringify(g.人) === 前) toast("ふりがなを覚えました"); }
  }
  $("kaiOk").addEventListener("click", 決める); $("dKai").addEventListener("cancel", e => e.preventDefault()); $("dKai").addEventListener("keydown", e => { if (e.key === "Escape") e.preventDefault(); });
  return { 開く, get 行() { return R; } };
})();
