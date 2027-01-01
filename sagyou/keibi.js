"use strict";
/* 警備業者の印と、見積の単価（2027-01-02 利用者の指示：今後、警備業者が増えたとき、追加された業者が警備業者だとわかるようにする。見積から単価を入れられるようにする）
   ・印は 日報\作業日報_そろえ.json の「警備」に覚える（みんなで同じ）。印のある業者は、誘導員の人数の表・A・B の人数入力・EXCEL の書き出しに入る。印が決まっていない業者は、今までどおり 名前に「警備」がある／前からの2社 だけ。
   ・「誘導員」の職種の人がいる、名前がそれらしい、のに印が決まっていない業者は、集計の画面で「警備業者ですか」とたずねる。
   ・単価は同じファイルの「単価」＝ [{ 業者, 開始, 値: { 昼A … 休夜B, 残, 夜残 }, メモ }]。開始＝その見積をいつから使うか（空＝はじめから）。1人1日・税抜の円。金額は EXCEL に書き出したときに計算式で出す。 */
const KEI = (() => {
  const 欄 = ["昼A", "昼B", "夜A", "夜B", "休昼A", "休昼B", "休夜A", "休夜B", "残", "夜残"], C = [["業者", 130], ["いつから", 92], ["平日昼 A", 70], ["平日昼 B", 70], ["平日夜 A", 70], ["平日夜 B", 70], ["休日昼 A", 70], ["休日昼 B", 70], ["休日夜 A", 70], ["休日夜 B", 70], ["残業 1時間", 76], ["夜残業 1時間", 86], ["メモ（見積番号など）", 170]];
  const nk = v => YOTEI.nk(v), 空 = () => C.map(() => ""), 有 = r => r.some(v => v); let R = [], U = [], Y = [], G = null, 印 = new Map(), 前 = new Map(), 社 = [];
  const 出た = () => { const m = new Map(); Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => d.下.forEach(r => { const c = r[12]; if (!c || c === SELF) return; const o = m.get(c) || { 誘: false, 初: "" }; if (/誘導員/.test(r[3])) o.誘 = true; m.set(c, o); }))); Object.entries(DB.日報).forEach(([, D]) => Object.entries(D).forEach(([k, d]) => d.下.forEach(r => { const o = m.get(r[12]); if (o && (!o.初 || k < o.初)) o.初 = k; }))); return m; };
  const らしい = (c, o) => o.誘 || /ガード|セキュリティ|誘導|交通|security|guard/i.test(String(c).normalize("NFKC"));
  const 聞く = () => [...出た()].filter(([c, o]) => NAOSU.警備(c) == null && !is誘業(c) && らしい(c, o)).map(x => x[0]);
  const 帯 = () => { const L = 聞く(); return L.length ? `<div class="paper wide noprint keiQ">${L.map(c => `<p><b>${esc(c)}</b> は警備業者ですか？　<button class="sub" data-kei="1" data-c="${esc(c)}">はい</button> <button class="sub" data-kei="0" data-c="${esc(c)}">いいえ</button></p>`).join("")}</div>` : ""; };
  async function 決め(c, on) { if (!(await NAOSU.警備書く([[c, on]]))) return; render(); toast(on ? `${c} を警備業者にしました。誘導員の集計に入ります` : `${c} は警備業者ではないと覚えました`); }

  /* ---- 表の1マス ---- */
  const 日 = v => { const s = String(v).normalize("NFKC").trim().replace(/^R(?:eiwa)?\s*|^令和\s*/i, "R"); if (!s) return ""; const m = s.match(/^(R?)(\d+)[\/\-.年](\d{1,2})(?:[\/\-.月](\d{1,2})?)?日?$/); if (!m) return null; const y = m[1] || +m[2] < 100 ? +m[2] + 2018 : +m[2], k = `${y}-${pad(+m[3])}-${pad(+(m[4] || 1))}`, d = new Date(k + "T00:00"); return y > 2000 && y < 2100 && !isNaN(d) && d.getMonth() + 1 === +m[3] ? k : null; };
  const 円 = v => { const s = String(v).normalize("NFKC").replace(/[,\s¥\\円]/g, ""); return !s ? "" : /^\d+(\.\d+)?$/.test(s) ? String(+s || "") : null; }, 見せ = (c, v) => c === 1 && v ? v.replace(/-/g, "/") : c > 1 && c < 12 && v ? Number(v).toLocaleString("ja-JP") : v;
  const 整 = (c, v) => c === 1 ? 日(v) : c > 1 && c < 12 ? 円(v) : String(v).normalize("NFKC").trim();
  const 余 = () => { while (R.length < 10 || 有(R[R.length - 1])) R.push(空()); }, 覚 = () => { U.push(R.map(r => [...r])); if (U.length > 60) U.shift(); Y = []; }, 戻す = (A, B, m) => { if (!A.length) return toast(m); B.push(R); R = A.pop(); G.render(); };
  function 直す(ch) { const だめ = []; 覚(); ch.forEach(({ r, c, v }) => { while (R.length <= r) R.push(空()); const x = 整(c, v); if (x == null) return だめ.push(v); R[r][c] = c === 0 ? 正名(x) : x; }); 余(); G.render(); if (だめ.length) toast(`入れられない所が ${だめ.length}か所：「${だめ[0]}」。「いつから」は 2026/4/1 の形、単価は数字で入れてください`); }
  const 正名 = v => { v = NAOSU.替("業者", v); return 社.find(c => nk(c) === nk(v)) || v; }, 今の = () => 社.filter(c => 印.get(c));
  const 行 = (k, at, n) => { 覚(); k === "insert" ? R.splice(at, 0, ...Array.from({ length: n }, 空)) : R.splice(at, n); 余(); G.render(); };
  function 札々() { const m = 出た(), q = $("keiQ").value.normalize("NFKC").trim(); $("keiL").innerHTML = 社.filter(c => !q || c.normalize("NFKC").includes(q)).map(c => { const o = m.get(c), 疑 = !印.get(c) && NAOSU.警備(c) == null && o && らしい(c, o); return `<label class="${印.get(c) ? "on" : 疑 ? "gi" : ""}"><input type="checkbox" value="${esc(c)}"${印.get(c) ? " checked" : ""}>${esc(c)}${疑 ? "（警備業者かも）" : ""}</label>`; }).join("") || "見つかりません"; }
  function 品(x, y, s) {
    document.querySelector(".ctx")?.remove(); const d = document.createElement("div"), n = s.r1 - s.r0 + 1; d.className = "ctx noprint";
    [["切り取り", "Ctrl+X", () => doCopy(G, "cut")], ["コピー", "Ctrl+C", () => doCopy(G, "copy")], ["貼り付け", "Ctrl+V", () => G.menuPaste()], ["空いた行を入れる", "Ctrl+＋", () => 行("insert", s.r0, n)], ["行を消して詰める", "Ctrl+－", () => 行("delete", s.r0, n)]].forEach(([t, k, f]) => { const b = document.createElement("div"); b.innerHTML = `<span>${t}</span><kbd>${k}</kbd>`; b.onmousedown = e => e.preventDefault(); b.onclick = () => { d.remove(); f(); }; d.append(b); });
    $("dKei").append(d); d.style.left = Math.min(x, innerWidth - d.offsetWidth - 4) + "px"; d.style.top = Math.min(y, innerHeight - d.offsetHeight - 4) + "px";
  }
  const 足行 = c => { if (!R.some(r => nk(r[0]) === nk(c))) { const r = 空(); r[0] = c; const at = R.findIndex(x => !有(x)); at < 0 ? R.push(r) : R.splice(at, 1, r); 余(); } };
  function 開く() {
    const m = 出た(), 単 = NAOSU.単価; 社 = [...new Map([...m.keys(), ...Object.keys(MASTER).filter(c => c !== SELF), ...NAOSU.警備々().map(x => x.名), ...単.map(x => x.業者)].reverse().map(c => [nk(c), c])).values()];
    印 = new Map(社.map(c => [c, is誘業(c)])); 前 = new Map(印); 社.sort((a, b) => 印.get(b) - 印.get(a) || !!(m.get(b) && らしい(b, m.get(b))) - !!(m.get(a) && らしい(a, m.get(a))) || a.localeCompare(b, "ja"));
    U = []; Y = []; R = 単.map(x => [正名(x.業者), x.開始 || "", ...欄.map(k => x.値?.[k] ? String(x.値[k]) : ""), x.メモ || ""]).sort((a, b) => a[0].localeCompare(b[0], "ja") || a[1].localeCompare(b[1])); 今の().forEach(足行); 余();
    G ||= createGrid({ host: $("keiG"), cols: C.map(([t, w], i) => ({ letter: t, w, cls: i > 1 && i < 12 ? "r" : "" })), rows: () => R.length, rowBase: 1, headRows: 1, rowHeadW: 30, head: () => "", get: (r, c) => 見せ(c, R[r]?.[c] ?? ""), toast, apply: 直す, undo: () => 戻す(U, Y, "元に戻すものはありません"), redo: () => 戻す(Y, U, "やり直すものはありません"),
      normalize: (c, v) => { const x = 整(c, v); return x == null ? String(v) : 見せ(c, x); }, hasList: c => c === 0, list: 今の, emptyNote: () => "上の一覧で警備業者に印を付けてください", complete: (c, v) => { const L = c ? [] : 今の().filter(x => x.startsWith(v)); return L.length === 1 ? L[0] : ""; }, rowOp: 行, menu: 品, scroller: $("keiG"), onSelect: () => { } });
    $("keiQ").value = ""; 札々(); openDlg($("dKei")); G.render(); G.select(0, 2);
  }
  async function 決める() {
    if (G.editing()) G.commit(); const L = R.filter(r => r.slice(1).some(v => v)), 無 = L.find(r => !r[0]); if (無) return toast("業者名が空の行があります");
    const 見 = new Set(); for (const r of L) { const k = nk(r[0]) + "|" + r[1]; if (見.has(k)) return toast(`${r[0]} の「いつから」が同じ行が2つあります`); 見.add(k); if (!印.get(正名(r[0]))) return toast(`${r[0]} に、警備業者の印が付いていません`); }
    const 行形 = r => ({ 業者: r[0], 開始: r[1], 値: Object.fromEntries(欄.map((k, i) => [k, +r[i + 2]]).filter(x => x[1])), メモ: r[12] }), 新 = L.map(行形), 組 = A => { const m = new Map(); A.forEach(x => m.set(nk(x.業者), [...(m.get(nk(x.業者)) || []), x])); return m; };
    const a = 組(NAOSU.単価), b = 組(新), 鍵 = X => JSON.stringify((X || []).map(x => [x.開始 || "", 欄.map(k => x.値?.[k] || 0), x.メモ || ""]).sort()), 変 = [...new Set([...a.keys(), ...b.keys()])].filter(k => 鍵(a.get(k)) !== 鍵(b.get(k))), 印変 = 社.filter(c => 印.get(c) !== 前.get(c)).map(c => [c, 印.get(c)]);
    if ((変.length || 印変.length) && !(await NAOSU.警備書く(印変, 変, 新.filter(x => 変.includes(nk(x.業者)))))) return; $("dKei").close(); if (変.length || 印変.length) { render(); toast("警備業者と単価を覚えました"); }
  }
  /* その業者の単価の行（EXCEL の単価表に出す）。開始の順 */
  const 行々 = c => NAOSU.単価.filter(x => nk(NAOSU.替("業者", x.業者)) === nk(c)).sort((a, b) => (a.開始 || "").localeCompare(b.開始 || ""));
  $("keiOk").addEventListener("click", 決める); $("keiQ").addEventListener("input", 札々);
  $("keiL").addEventListener("change", e => { const c = e.target.value; 印.set(c, e.target.checked); if (e.target.checked) 足行(c); G.render(); 札々(); });
  $("dKei").addEventListener("cancel", e => e.preventDefault()); $("dKei").addEventListener("keydown", e => { if (e.key === "Escape") e.preventDefault(); });
  document.addEventListener("click", e => { const b = e.target.closest("[data-kei]"); if (b) return 決め(b.dataset.c, b.dataset.kei === "1"); if (e.target.closest("#bKei")) 開く(); });
  return { 開く, 帯, 聞く, 決め, 行々, 欄, 日, get 表() { return R; } };
})();
