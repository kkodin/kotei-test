"use strict";
/* 見るだけの表を、EXCEL のように選んで写せるようにする（2027-01-02 利用者の指示：全ての表を EXCEL ライクに。見るだけの表は、マスの中の編集はいらない。行列番号もいらない）。
   ・表の作りには手を入れない。下の「対象」に当たる表なら、あとから描いた表でもそのまま効く（つながったマスも1つのマスとして扱う）。
   ・クリック・ドラッグ・Shift+クリック、矢印・Shift+矢印・Ctrl+矢印、Enter・Tab、Home・End・Ctrl+Home・Ctrl+End、Ctrl+A（全部）、Shift+スペース（行）、Ctrl+スペース（列）、Ctrl+C、Esc、右クリックのメニュー。
   ・写すとタブ区切り。「8/3」と出ている日付は、年も付けて写す（EXCEL に貼ったとき今年になってしまわないように）。
   同じファイルを 作業日報Vr000 と 常用日報Vr002 に置く。直すときは両方。 */
const MIH = (() => {
  const 対象 = "#sumBody table.sm, table.zh, table.hent, table.oth";
  let t = null, G = null, S = null, 引 = false, 帯 = null, 品 = null;   // t＝選んでいる表、G[行][列]＝マス、S＝{ r,c（始め） R,C（終わり） }
  const css = document.createElement("style"); css.textContent = `:is(#sumBody table.sm,table.zh,table.hent,table.oth) { user-select:none; -webkit-user-select:none; outline:none; } :is(#sumBody table.sm,table.zh,table.hent,table.oth) :is(td,th) { cursor:cell; scroll-margin:32px 4px; }
@media screen { .mihS { box-shadow:inset 0 0 0 999px rgba(33,115,70,.15); } .mihA { outline:2px solid #217346; outline-offset:-2px; } }
#mihO { position:fixed; right:22px; bottom:66px; z-index:35; display:flex; align-items:center; gap:10px; background:#fff; color:#222; border:1px solid #217346; border-radius:6px; box-shadow:0 2px 10px #0003; padding:5px 10px; font-size:13px; } #mihO button { font-size:12px; padding:3px 10px; background:#fff; color:#217346; border:1px solid #217346; border-radius:4px; } @media print { #mihO { display:none !important; } }`; document.head.append(css);

  function 読む(x) {   // つながったマスは、どの場所からも同じマス { e, r, c, h, w }
    const M = []; [...x.rows].forEach((tr, r) => { M[r] ||= []; let c = 0; [...tr.cells].forEach(e => { while (M[r][c]) c++; const o = { e, r, c, h: Math.min(e.rowSpan || 1, x.rows.length - r), w: e.colSpan || 1 }; for (let i = 0; i < o.h; i++) for (let j = 0; j < o.w; j++) (M[r + i] ||= [])[c + j] = o; }); }); return M;
  }
  const 幅 = () => Math.max(...G.map(r => r.length)), 生 = () => !!t && t.isConnected, 所 = e => { for (const R of G) for (const o of R) if (o && o.e === e) return o; return null; };
  function 範() {   // つながったマスに少しでもかかれば、そのマス全部まで広げる
    let a = Math.min(S.r, S.R), b = Math.max(S.r, S.R), c = Math.min(S.c, S.C), d = Math.max(S.c, S.C), 変 = true;
    while (変) { 変 = false; for (let r = a; r <= b; r++) for (let k = c; k <= d; k++) { const o = G[r]?.[k]; if (!o) continue; const q = [Math.min(a, o.r), Math.max(b, o.r + o.h - 1), Math.min(c, o.c), Math.max(d, o.c + o.w - 1)]; if (q[0] !== a || q[1] !== b || q[2] !== c || q[3] !== d) { [a, b, c, d] = q; 変 = true; } } }
    return { a, b, c, d };
  }
  const 値 = o => { const e = o.e, l = e.querySelector("a[data-go]"); return l && l.textContent.trim() === e.textContent.trim() ? l.dataset.go.replace(/-0?/g, "/") : e.innerText.replace(/\r/g, "").trim(); };
  const 中 = q => { const s = new Set(); for (let r = q.a; r <= q.b; r++) for (let c = q.c; c <= q.d; c++) if (G[r]?.[c]) s.add(G[r][c]); return [...s]; };
  function 文(q) { const L = []; for (let r = q.a; r <= q.b; r++) { const R = []; for (let c = q.c; c <= q.d; c++) { const o = G[r]?.[c], v = o && o.r === r && o.c === c ? 値(o) : ""; R.push(/[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v); } L.push(R.join("\t")); } return L.join("\r\n"); }
  const 消印 = () => document.querySelectorAll(".mihS,.mihA").forEach(e => e.classList.remove("mihS", "mihA"));
  function やめる() { 消印(); 帯?.remove(); 閉じ(); if (t && document.activeElement === t) t.blur(); t = G = S = null; 引 = false; }
  function 塗る(見) {
    消印(); const q = 範(), L = 中(q); if (L.length > 1) L.forEach(o => o.e.classList.add("mihS")); G[S.r][S.c]?.e.classList.add("mihA");
    let n = 0, 計 = 0, 数 = 0; L.forEach(o => { const v = o.e.innerText.trim(); if (!v) return; n++; if (/^-?[\d,]*\.?\d+$/.test(v)) { 数++; 計 += Number(v.replace(/,/g, "")); } });
    if (!帯) { 帯 = document.createElement("div"); 帯.id = "mihO"; 帯.innerHTML = `<span></span><button type="button" data-m="c">コピー</button><button type="button" data-m="a">表を全部コピー</button>`; 帯.onmousedown = e => e.preventDefault(); 帯.onclick = e => { const m = e.target.dataset?.m; if (m) 写す(m === "a"); }; }
    帯.firstChild.textContent = L.length > 1 ? `データの個数: ${n}` + (数 ? `　合計: ${(Math.round(計 * 1000) / 1000).toLocaleString("ja-JP")}` : "") : "";
    const 親 = t.closest("dialog") || document.body; if (帯.parentNode !== 親) 親.append(帯); if (見) G[S.R]?.[S.C]?.e.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  function 写す(全) { const s = S; if (!生()) return; if (全) S = { r: 0, c: 0, R: G.length - 1, C: 幅() - 1 }; t.focus({ preventScroll: true }); let ok = false; try { ok = document.execCommand("copy"); } catch { } S = s; if (!ok) 知("コピーできませんでした。Ctrl+C を使ってください"); else 知(全 ? "表を全部コピーしました。EXCEL で貼り付けてください" : "コピーしました"); }
  const 知 = m => { if (typeof toast === "function") toast(m); };
  function 選ぶ(e, 伸) { const x = e.closest("table"); if (x !== t || !G) { if (t) 消印(); t = x; G = 読む(x); S = null; } const o = 所(e); if (!o) return; S = 伸 && S ? { ...S, R: o.r, C: o.c } : { r: o.r, c: o.c, R: o.r, C: o.c }; if (!t.hasAttribute("tabindex")) t.tabIndex = -1; t.focus({ preventScroll: true }); 塗る(); }
  const 当 = e => { const c = e?.closest?.("td,th"); return c && c.closest("table")?.matches(対象) ? c : null; };

  document.addEventListener("mousedown", e => {
    if (品 && !品.contains(e.target)) 閉じ(); if (e.target.closest("#mihO,.ctx")) return;
    const c = 当(e.target); if (!c) { if (t) やめる(); return; } if (e.button !== 0) return;
    e.preventDefault(); 選ぶ(c, e.shiftKey); 引 = true;
  });
  document.addEventListener("mousemove", e => {
    if (!引) return; if (!(e.buttons & 1) || !生()) { 引 = false; return; }
    let s = t.parentElement; while (s && s !== document.body && !(/auto|scroll/.test(getComputedStyle(s).overflow) && (s.scrollHeight > s.clientHeight || s.scrollWidth > s.clientWidth))) s = s.parentElement;
    const b = (s || document.body).getBoundingClientRect(), T = t.getBoundingClientRect(), 間 = (v, a, z) => Math.max(a, Math.min(z, v)), x = 間(e.clientX, Math.max(b.left, T.left) + 3, Math.min(b.right, T.right) - 20), y = 間(e.clientY, Math.max(b.top, T.top) + 3, Math.min(b.bottom, T.bottom) - 20);
    if (s) s.scrollBy(e.clientX > b.right ? 30 : e.clientX < b.left ? -30 : 0, e.clientY > b.bottom ? 30 : e.clientY < b.top ? -30 : 0);
    const c = 当(document.elementFromPoint(x, y)); if (!c || c.closest("table") !== t) return; const o = 所(c); if (o && (o.r !== S.R || o.c !== S.C)) { S.R = o.r; S.C = o.c; 塗る(); }
  });
  document.addEventListener("mouseup", () => { 引 = false; });

  const 有 = (r, c) => { const o = G[r]?.[c]; return !!o && o.e.innerText.trim() !== ""; };
  function 動く(dr, dc, 伸, 端) {
    const H = G.length, W = 幅(); let r = 伸 ? S.R : S.r, c = 伸 ? S.C : S.c; const 内 = (a, b) => a >= 0 && a < H && b >= 0 && b < W && !!G[a][b], 次 = (a, b) => { const o = G[a][b]; return [dr > 0 ? o.r + o.h : dr < 0 ? o.r - 1 : a, dc > 0 ? o.c + o.w : dc < 0 ? o.c - 1 : b]; };
    let n = 次(r, c); if (内(...n)) { if (!端) [r, c] = n; else { const 続 = 有(r, c) && 有(...n); [r, c] = n; while (内(...(n = 次(r, c)))) { if (続 ? !有(...n) : 有(r, c)) break; [r, c] = n; } } }
    S = 伸 ? { ...S, R: r, C: c } : { r, c, R: r, C: c }; 塗る(true);
  }
  const 行選 = () => { S = { r: S.r, c: 0, R: S.R, C: 幅() - 1 }; 塗る(); }, 列選 = () => { S = { r: 0, c: S.c, R: G.length - 1, C: S.C }; 塗る(); }, 全選 = () => { S = { r: 0, c: 0, R: G.length - 1, C: 幅() - 1 }; 塗る(); };
  document.addEventListener("keydown", e => {
    if (!S) return; if (!生()) return やめる(); if (document.activeElement !== t || e.altKey) return;
    const k = e.key, 制 = e.ctrlKey || e.metaKey, 伸 = e.shiftKey, 矢 = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k], 行く = (r, c) => { S = 伸 ? { ...S, R: r, C: c } : { r, c, R: r, C: c }; 塗る(true); };
    if (矢) 動く(...矢, 伸, 制);
    else if (k === "Enter") 動く(伸 ? -1 : 1, 0); else if (k === "Tab" && !制) 動く(0, 伸 ? -1 : 1);
    else if (k === "Home") 行く(制 ? 0 : 伸 ? S.R : S.r, 0); else if (k === "End") 行く(制 ? G.length - 1 : 伸 ? S.R : S.r, 幅() - 1);
    else if (制 && k.toLowerCase() === "a") 全選(); else if (k === " " && 制) 列選(); else if (k === " " && 伸) 行選();
    else if (k === "Escape") { if (品) 閉じ(); else やめる(); } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener("copy", e => { if (!S || !生() || document.activeElement !== t) return; e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData("text/plain", 文(範())); 知("コピーしました"); }, true);

  function 閉じ() { 品?.remove(); 品 = null; }
  document.addEventListener("contextmenu", e => {
    const c = 当(e.target); if (!c) return; e.preventDefault(); 閉じ(); const o = c.closest("table") === t && S && 所(c); if (!o || !中(範()).includes(o)) 選ぶ(c);
    品 = document.createElement("div"); 品.className = "ctx noprint"; 品.onmousedown = x => x.preventDefault();
    [["コピー", "Ctrl+C", () => 写す()], ["表を全部コピー（見出しも）", "", () => 写す(true)], ["この行を選ぶ", "Shift+スペース", 行選], ["この列を選ぶ", "Ctrl+スペース", 列選], ["全部選ぶ", "Ctrl+A", 全選]].forEach(([a, b, f]) => { const d = document.createElement("div"); d.innerHTML = `<span>${a}</span><kbd>${b}</kbd>`; d.onclick = () => { 閉じ(); f(); }; 品.append(d); });
    (t.closest("dialog") || document.body).append(品); 品.style.left = Math.min(e.clientX, innerWidth - 品.offsetWidth - 4) + "px"; 品.style.top = Math.min(e.clientY, innerHeight - 品.offsetHeight - 4) + "px";
  });
  new MutationObserver(() => { if (t && (!生() || !t.offsetParent)) やめる(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });   // 表が描き直されたり、ほかの画面へ移ったら、選びをやめる
  return { get 選() { return S && { ...範() }; }, get 文() { return S ? 文(範()) : ""; } };
})();
