"use strict";
/* 用紙を EXCEL のように動かす（2027-01-02 利用者の指示）。集計表（grid.js）と同じ決まり。
   ・クリック＝選ぶだけ。ダブルクリック・F2＝中を直す。選んだまま打つ＝上書き。Esc＝取り消し。
   ・矢印・Enter・Tab で動く。Shift+矢印・ドラッグ・Shift+クリック・Ctrl+A・Shift+スペース（行ごと）・左右のページの間の帯（行ごと）で範囲。
   ・Ctrl+C・X・V（Excel とはタブ区切り）、Delete、Ctrl+D、Ctrl+Z・Y、右クリックのメニュー。行の切り取り→「ここへ挿入」、Ctrl+＋、Ctrl+－。用紙全体の行数は filler() が保つ。
   打つ欄は今までの入力欄のまま。選んでいる間は、その欄の中身を全部選んだ状態にして（見た目には出さない）、打つとそのまま上書きになる（日本語の変換も崩れない）。
   マスは（作業 g・行 r・列 c）。列：0 施工箇所／1 工種・会社・名前／2 人数／3 始 4 終 5 残／6 作業内容／7〜11 機械。作業内容と施工箇所は、文の1行が1マス。
   指での操作（iPad・スマホ）は今までどおり、押すとそのまま書ける。 */
const XL = (() => {
  const NC = 12, KF = ["名", "規格", "数", "リース", "所有"], TF = { 3: "始", 4: "終", 5: "残" };
  let S = null, mode = "", 自 = false, 静 = false, ptr = "mouse", 引 = null, CL = null, 元値 = "", 幅 = null;
  const 受 = document.createElement("input"); 受.id = "xlp"; 受.setAttribute("aria-label", "選んでいるマス"); 受.autocomplete = "off";
  const 枠 = document.createElement("div"), 範 = document.createElement("div"), 切 = document.createElement("div"), 鏡 = document.createElement("div"), 品 = document.createElement("div");
  枠.id = "xlc"; 範.id = "xlr"; 切.id = "xlk"; 鏡.id = "xlm"; 品.id = "xlmenu"; 品.hidden = true; 品.setAttribute("role", "menu"); document.body.append(鏡, 品);
  const on = () => !!$("fill") && !!V && !!document.querySelector("#body tbody.han:not([hidden])"), H = () => [...document.querySelectorAll("#body tbody.han")], el = g => H()[g], 組 = g => V.班[g], D = g => el(g)._d || desc(組(g));
  const 行数 = e => e.hidden ? 0 : e.rows.length, rn = g => 行数(el(g)), abs = (g, r) => H().slice(0, g).reduce((a, e) => a + 行数(e), 0) + r;   // 見せていない作業（現場ごと・たたむ）は0行とみて飛ばす
  const rel = n => { const L = H(); let z = L.length - 1, g = 0; while (z > 0 && L[z].hidden) z--; while (g < z && n >= 行数(L[g])) n -= 行数(L[g++]); return { g, r: Math.max(0, Math.min(n, 行数(L[g]) - 1)) }; };
  const 人数欄 = (g, r) => ["会", "新"].includes(D(g)[r]?.t), 一 = () => S.g === S.ag && S.r === S.ar && S.c === S.ac;

  /* ---- 文の行（長い文は折り返して2行以上になる） ---- */
  const ta = (g, f) => el(g).querySelector(`textarea[data-gf=${f}]`);
  function 高(t, L) { const s = getComputedStyle(t); 鏡.style.cssText = `width:${t.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)}px;font:${s.font};line-height:${ROW}px`; 鏡.replaceChildren(...L.map(x => { const d = document.createElement("div"); d.textContent = x || "\u200b"; return d; })); return [...鏡.children].map(d => Math.max(1, Math.round(d.offsetHeight / ROW))); }
  function 文(g, r, c) {   // マス → どの欄の何行目か
    const G0 = 組(g), y = 予行(G0), f = c === 0 ? "場所" : r < y ? "予定" : "報告", t = ta(g, f), v = f === "予定" ? r : r - (c === 0 ? 2 : y), L = (G0[f] || "").split("\n"); if (f === "予定") return { f, t, i: v, 頭: r, n: 1, L };
    const h = 高(t, L); let a = 0; for (let i = 0; i < L.length; i++) { if (v < a + h[i]) return { f, t, i, 頭: r - (v - a), n: h[i], L }; a += h[i]; } return { f, t, i: L.length + (v - a), 頭: r, n: 1, L };
  }
  const 文か = (r, c) => c === 6 || (c === 0 && r >= 2);
  function 正(p) { let g = Math.max(0, Math.min(p.g, H().length - 1)); if (el(g).hidden) { const L = H().map((e, i) => e.hidden ? -1 : i).filter(i => i >= 0); g = L.find(i => i > g) ?? L[L.length - 1]; } const r = Math.max(0, Math.min(p.r, rn(g) - 1)); let c = p.c; if (c === 2 && !人数欄(g, r)) c = 1; return { g, r: 文か(r, c) ? 文(g, r, c).頭 : r, c }; }
  function 欄(g, r, c) {
    const q = s => el(g).rows[r]?.querySelector(s) || null; if (c === 0) return r === 0 ? q("select.gen") : r === 1 ? null : ta(g, "場所"); if (空班(組(g))) return null; if (c === 6) return 文(g, r, 6).t;
    return c === 1 ? q('[data-x="b"] input:not([data-ld=数])') : c === 2 ? q("[data-ld=数]") : c < 6 ? q(`[data-ld=${TF[c]}],[data-gf=${TF[c]}]`) : q(`[data-kf=${KF[c - 7]}]`);
  }
  function 値(g, r, c) {
    const G0 = 組(g), d = D(g)[r]; if (c === 0) { if (r === 0) return G0.現場 ? siteOf(G0.現場).名前 : ""; if (r === 1) return G0.昼夜; } if (文か(r, c)) { const t = 文(g, r, c); return t.頭 === r ? t.L[t.i] || "" : ""; }
    if (c >= 7) return String(G0.機[r]?.[KF[c - 7]] ?? ""); if (!d) return ""; if (c === 1) return d.t === "工" ? G0.工種 : d.t === "会" ? d.p.会社 : d.t === "名" ? d.p.名前 : "";
    if (c === 2) return d.t === "会" ? 人数文(G0, 表の(G0, d.p)) : ""; if (d.t === "工") return c < 5 ? G0[TF[c]] || "" : ""; return d.t === "名" || (d.t === "会" && ninOf(d.p.名前)) ? String(d.p[TF[c]] ?? "") : "";
  }

  /* ---- 位置 ---- */
  function 箱(g, r, c) {
    const e = el(g), tr = e.rows[r], R = tr.getBoundingClientRect(), b = (x, y = R.top, h = R.height) => ({ x0: x.left, x1: x.right, y0: y, y1: y + h }); let n = 文か(r, c) ? 文(g, r, c).n : 1; n = Math.min(n, e.rows.length - r);
    if (c === 0 || c === 6) return b(e.rows[0].querySelector(c ? "td.r1.big" : "td.l1.big").getBoundingClientRect(), R.top, n * R.height);
    if (c >= 7) return b(tr.querySelector(`[data-x="${c - 7}"]`).getBoundingClientRect());
    if (c < 3) { const t = b(tr.querySelector('[data-x="b"]').getBoundingClientRect()), N = 人数欄(g, r) && tr.querySelector(".nn")?.getBoundingClientRect(); if (N) { if (c === 1) t.x1 = N.left; else { t.x0 = N.left; t.x1 = N.right; } } return t; }
    const t = b(tr.querySelector('[data-x="t"]').getBoundingClientRect()), a = t.x0; t.x0 = [a, a + 50, a + 102][c - 3]; if (c < 5) t.x1 = [a + 50, a + 102][c - 3]; return t;
  }
  const 端 = () => { const a = abs(S.g, S.r), b = abs(S.ag, S.ar), [t, u] = [Math.min(a, b), Math.max(a, b)], e = rel(u); let u2 = u; for (const c of [S.c, S.ac]) if (文か(e.r, c)) u2 = Math.max(u2, u + Math.min(文(e.g, e.r, c).n, rn(e.g) - e.r) - 1); return { t, u: u2, l: Math.min(S.c, S.ac), m: Math.max(S.c, S.ac) }; };
  function 敷(d, p, o = 0) { const B = $("body"), b = B.getBoundingClientRect(); if (d.parentElement !== B) B.append(d); d.hidden = false; Object.assign(d.style, { left: p.x0 - b.left + B.scrollLeft - o + "px", top: p.y0 - b.top + B.scrollTop - o + "px", width: p.x1 - p.x0 + "px", height: p.y1 - p.y0 + "px" }); }
  const 囲 = (t, u, l, m) => { const a = rel(t), b = rel(u), L = [箱(a.g, a.r, l), 箱(a.g, a.r, m), 箱(b.g, b.r, l), 箱(b.g, b.r, m)]; if (l <= 1 && m >= 1) L.push({ ...L[0], x1: 箱(a.g, a.r, 1).x1 }); return { x0: Math.min(...L.map(x => x.x0)), x1: Math.max(...L.map(x => x.x1)), y0: Math.min(...L.map(x => x.y0)), y1: Math.max(...L.map(x => x.y1)) }; };
  function 描く() {
    if (!S || !on()) { 枠.hidden = 範.hidden = 切.hidden = true; return; }
    敷(枠, 箱(S.g, S.r, S.c)); 枠.classList.toggle("ed", mode === "enter" || mode === "edit"); if (一()) 範.hidden = true; else { const e = 端(); 敷(範, 囲(e.t, e.u, e.l, e.m)); }
    if (CL?.枠 && CL.源 === V && CL.面 === 面印() && CL.枠.u < abs(H().length - 1, rn(H().length - 1))) { const k = CL.枠; 敷(切, 囲(k.t, k.u, k.l, k.m)); } else 切.hidden = true;
  }
  function 見せる() { const B = $("body"), b = B.getBoundingClientRect(), p = 箱(S.g, S.r, S.c), 頭 = (B.querySelector(".nis tr.col")?.getBoundingClientRect().height || 26) + 2; if (p.y0 < b.top + 頭) B.scrollTop -= b.top + 頭 - p.y0; else if (p.y1 > b.top + B.clientHeight - 4) B.scrollTop += p.y1 - b.top - B.clientHeight + 4; if (p.x0 < b.left + 4) B.scrollLeft -= b.left + 4 - p.x0; else if (p.x1 > b.left + B.clientWidth - 4) B.scrollLeft += p.x1 - b.left - B.clientWidth + 4; }

  /* ---- 選ぶ・直す ---- */
  function 置く(m = "sel") {   // 選んでいるマスに、打つ欄を合わせる
    if (!S || !on()) return 描く(); Object.assign(S, 正(S)); const a = 正({ g: S.ag, r: S.ar, c: S.ac }); S.ag = a.g; S.ar = a.r; S.ac = S.ac === 2 ? 2 : a.c;
    const x = 欄(S.g, S.r, S.c); 自 = true; 静 = m !== "list"; mode = m === "list" ? "enter" : m; 出す();
    if (!x || x.disabled) { if (mode !== "sel") mode = "sel"; $("body").append(受); const p = 箱(S.g, S.r, S.c); 敷(受, p); 受.value = ""; 受.focus({ preventScroll: true }); }
    else { if (x.tagName === "TEXTAREA") { const t = 文(S.g, S.r, S.c); if (!見()) { const L = [...t.L]; while (L.length <= t.i) L.push(""); const v = L.join("\n"); if (x.value !== v) x.value = v; } const s = t.L.slice(0, t.i).reduce((n, l) => n + l.length + 1, 0) + Math.max(0, t.i - t.L.length), q = Math.min(x.value.length, s), e = Math.min(x.value.length, s + (t.L[t.i] || "").length); x.focus({ preventScroll: true }); x.setSelectionRange(mode === "edit" ? e : q, e); x.scrollTop = 0; }
      else { x.focus({ preventScroll: true }); if (x.select) { x.select(); if (mode === "edit") x.setSelectionRange(x.value.length, x.value.length); } }
      if (mode === "sel") x.classList.add("xq"); 元値 = x.value; }
    自 = false; if (m === "list") setTimeout(() => { 静 = true; }); 見せる(); 描く();
  }
  const 出す = () => document.querySelectorAll(".xq").forEach(x => x.classList.remove("xq"));
  function 行く(p, 広げる) { const q = 正(p); Object.assign(S, q); S.c = p.c === 2 && 広げる ? 2 : q.c; if (!広げる) { S.ag = S.g; S.ar = S.r; S.ac = S.c; } 静 = true; 置く(); }
  function 直す(x = 欄(S.g, S.r, S.c)) {
    if (見()) return 見札(); S.ag = S.g; S.ar = S.r; S.ac = S.c; if (S.c === 0 && S.r === 1) return 昼夜替え(S.g, 組(S.g).昼夜 === "昼" ? "夜" : "昼"); if (!x || x.disabled) return;
    if (x.tagName === "SELECT") { GENBA.開く(x); return; } 置く("edit"); if (x.matches("[data-ld=会],[data-ld=名]") && !x.value) KOUHO.出す(x);
  }
  const 昼夜替え = (g, v) => { el(g).querySelector(`[data-sh][data-v="${v}"]`)?.click(); 置く(); };
  const 直中 = () => mode === "enter" || mode === "edit";
  function 決める(次) {   // 打ちかけを決めてから動く。会社・名前・機械は決めると行が変わるので、並べ直しが終わってから
    if (!直中()) return 次(); const a = document.activeElement; gone = false; mode = ""; 自 = true; if (a && a !== document.body) a.blur(); flush(); 自 = false; queueMicrotask(() => { if (on()) 次(); });
  }
  const 打てる = () => { if (見()) return false; S.ag = S.g; S.ar = S.r; S.ac = S.c; mode = "enter"; 出す(); 描く(); return true; };
  function 下へ(d) {   // Enter。機械の欄は次の行の使用機材へ（2027-01-02 利用者の指示）
    const 消 = gone && d > 0, 前 = D(S.g)[S.r]?.t, n = abs(S.g, S.r) + (文か(S.r, S.c) && d > 0 ? 文(S.g, S.r, S.c).n : d), p = 消 ? { g: S.g, r: S.r } : n < 0 ? { g: 0, r: 0 } : rel(n); gone = false; if (!消 && d > 0 && p.g === S.g && p.r === S.r) { 置く(); return; }
    行く({ ...p, c: S.c >= 7 && d > 0 ? 7 : S.c }); return 前;
  }
  function 横へ(d) { let c = S.c + d, n = abs(S.g, S.r); if (c === 2 && !人数欄(S.g, S.r)) c += d; if (c > 11) { c = 7; n++; } else if (c < 0) { if (!n) return 置く(); c = 11; n--; } else if (c === 6 && d < 0 && S.c === 7 && S.r) { c = 11; n--; } 行く({ ...rel(n), c }); }
  function 矢(k, 広げる) { const [dr, dc] = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k], n = abs(S.g, S.r), m = dr > 0 && 文か(S.r, S.c) ? 文(S.g, S.r, S.c).n : dr; let c = S.c + dc; if (c === 2 && dc && !人数欄(S.g, S.r)) c += dc; const p = rel(Math.max(0, n + m)); 行く({ ...p, c: Math.max(0, Math.min(NC - 1, c)) }, 広げる); }
  function 飛ぶ(k, 広げる) { const L = abs(H().length - 1, rn(H().length - 1) - 1), dr = k === "ArrowDown" ? 1 : k === "ArrowUp" ? -1 : 0, dc = k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0, v = (n, c) => { const p = rel(n); return 値(p.g, p.r, c) !== ""; }; let n = abs(S.g, S.r), c = S.c; const 中 = (n, c) => n >= 0 && n <= L && c >= 0 && c < NC;
    const 続 = v(n, c) && 中(n + dr, c + dc) && v(n + dr, c + dc); while (中(n + dr, c + dc)) { if (続 && !v(n + dr, c + dc)) break; n += dr; c += dc; if (!続 && v(n, c)) break; } 行く({ ...rel(n), c }, 広げる); }
  const 全行 = () => { S.c = NC - 1; S.ac = 0; 置く範(); }, 置く範 = () => { 自 = true; mode = "sel"; 出す(); $("body").append(受); 敷(受, 箱(S.g, S.r, S.c)); 受.value = ""; 受.focus({ preventScroll: true }); 自 = false; 描く(); };
  const 全行か = () => { const e = 端(); return e.l === 0 && e.m === NC - 1; };

  /* ---- 写す ---- */
  const 囲む = v => /[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  function 集める() {   // 選んだ範囲を、字と、この用紙に貼るときの手がかり（会社か名前か・職種・どの欄の文か）にする
    const e = 端(), 行 = []; for (let n = e.t; n <= e.u; n++) { const { g, r } = rel(n), d = D(g)[r], v = []; for (let c = e.l; c <= e.m; c++) v.push(値(g, r, c));
      const t = { g, r, t: d?.t || "", 工種: d?.t === "会" && 仲(組(g), d.p).length > 1 ? "" : d?.p?.工種 || "", f: r < 予行(組(g)) ? "予定" : "報告", 続: 文か(r, e.l) && 文(g, r, e.l).頭 !== r, 昼夜: 組(g).昼夜 }; if (e.l <= 6 && e.m >= 6) t.続6 = 文(g, r, 6).頭 !== r; if (e.l === 0 && r >= 2) t.続0 = 文(g, r, 0).頭 !== r; if (d?.t === "会") { const x = 表の(組(g), d.p); if (畳む(組(g), x)) t.名 = x.n.map(p => ({ ...p })); } 行.push({ v, t }); }
    return { 行, l: e.l, m: e.m, 字: 行.map(x => x.v.map(囲む).join("\t")).join("\r\n") };
  }
  const 平 = s => String(s || "").replace(/\r\n?/g, "\n").replace(/\n$/, "");
  function 写す(cut) {
    const k = 集める(), e = 端(); CL = { ...k, 枠: e, 源: V, 面: 面印(), 切: null }; if (cut) { if (見()) { 見札(); return k.字; } CL.切 = 源(e); } 描く(); return k.字;
  }
  function 源(e, 消) {   // 切り取る物を、物そのもので覚える（貼ったあとに行がずれても間違えない）
    const 人 = new Map(), 機 = new Map(), 文々 = [], 時 = []; for (let n = e.t; n <= e.u; n++) { const { g, r } = rel(n), G0 = 組(g), d = D(g)[r];
      if (e.l <= 1 && e.m >= 1) { if (d?.t === "工") 文々.push([G0, "工種", 0]); else if (d?.p) { if (!人.has(G0)) 人.set(G0, new Set()); 仲(G0, d.p).forEach(p => 人.get(G0).add(p)); } } else for (let c = Math.max(3, e.l); c <= Math.min(5, e.m); c++) if (d?.t === "名" || d?.t === "会") 仲(G0, d.p).forEach(p => 時.push([p, TF[c]]));
      if (e.m >= 7 && G0.機[r]) { if (e.l <= 7) { if (!機.has(G0)) 機.set(G0, new Set()); 機.get(G0).add(G0.機[r]); } else for (let c = Math.max(7, e.l); c <= e.m; c++) 時.push([G0.機[r], KF[c - 7]]); }
      for (const c of [0, 6]) if (e.l <= c && e.m >= c && 文か(r, c)) { const t = 文(g, r, c); if (t.頭 === r && t.i < t.L.length) 文々.push([G0, t.f, t.i]); } }
    人.forEach((P0, G0) => coms(G0).forEach(x => { if (P0.has(x.h)) { const 他 = x.n.filter(p => !P0.has(p)); if (他.length && 消 && !(e.t === e.u && e.l === e.m)) { P0.delete(x.h); return; } if (他.length) { const q = CL.行.find(y => y.t.t === "会" && y.v[1 - CL.l] === x.h.会社); if (q) q.t.名 = [...(q.t.名 || []), ...他].filter((p, i, L) => L.findIndex(z => z.名前 === p.名前) === i).map(p => ({ ...p })); x.n.forEach(p => P0.add(p)); } } }));   // 会社の行だけを切り取ったら、下の名前もいっしょに動かす。消すときは、会社のマス1つを選んだときだけ下の名前も消し、範囲や行ごとなら名前の残る会社は残す
    return { 人, 機, 文々, 時 };
  }
  function 読む(s) {   // タブ区切り（Excel は、中に改行のあるマスを " で囲む）
    s = 平(s); const R = [[]]; let i = 0; for (;;) { let v = ""; if (s[i] === '"') { i++; for (; i < s.length; i++) { if (s[i] === '"') { if (s[i + 1] === '"') { v += '"'; i++; } else { i++; break; } } else v += s[i]; } while (i < s.length && s[i] !== "\t" && s[i] !== "\n") v += s[i++]; } else while (i < s.length && s[i] !== "\t" && s[i] !== "\n") v += s[i++]; R[R.length - 1].push(v); if (i >= s.length) break; if (s[i++] === "\n") R.push([]); } return R;
  }

  /* ---- 中身を変える ---- */
  function 変える(f) { if (見()) { 見札(); return false; } mark(); let ok; try { ok = f(); } catch (e) { V = JSON.parse(undo.pop()); render(); 置く(); console.error(e); toast("できませんでした。元のままです"); return false; } if (ok === false) { V = JSON.parse(undo.pop()); render(); 置く(); return false; } V.班.forEach(g => { g.人 = norm(g.人, g); }); save(); render(); if (S) 置く(); return true; }
  const 文字 = v => String(v ?? "").replace(/\s*\n\s*/g, " ").trimEnd();
  function 文入れ(G0, f, i, L, 挿) { const A = (G0[f] || "").split("\n"); while (A.length < i) A.push(""); if (挿 && !(A.length === 1 && !A[0])) A.splice(i, 0, ...L); else L.forEach((v, j) => { A[i + j] = v; }); G0[f] = A.map(x => x ?? "").join("\n").replace(/\s+$/, ""); }
  function 消す源(k, 詰) {   // 詰＝行ごと（下を上に詰める）。そうでなければ、文は空の行にする
    k.人.forEach((P0, G0) => { G0.人 = G0.人.filter(p => !P0.has(p)); }); k.機.forEach((M, G0) => { G0.機 = G0.機.filter(m => !M.has(m)); }); k.時.forEach(([o, f]) => { o[f] = ""; });
    const m = new Map(); k.文々.forEach(([G0, f, i]) => { if (f === "工種") { G0.工種 = ""; return; } const q = m.get(G0) || {}; (q[f] ||= new Set()).add(i); m.set(G0, q); }); m.forEach((q, G0) => Object.entries(q).forEach(([f, I]) => { const A = (G0[f] || "").split("\n"); G0[f] = (詰 ? A.filter((_, i) => !I.has(i)) : A.map((x, i) => I.has(i) ? "" : x)).join("\n").replace(/\s+$/, ""); }));
  }
  /* 貼る。会社と名前は「会社の下に、その人」の形を崩さない：会社を貼ればその下の名前はその会社に、名前だけを貼れば貼った所の会社に入る */
  function 貼る(T, 印付, 挿) {
    const e = 端(), k = 印付 ? CL : null, c0 = k && k.l === 0 && k.m === NC - 1 ? 0 : e.l, 頭 = rel(e.t), w = Math.max(...T.map(x => x.length)); let 重 = 0, 外 = 0;
    if (T.length === 1 && w === 1 && !一() && !挿) T = Array.from({ length: e.u - e.t + 1 }, () => Array(e.m - e.l + 1).fill(T[0][0])), 印付 = false;
    const 段 = []; T.forEach((v, i) => { const t = 印付 ? k.行[i].t : null; if (!段.length || (t && t.g !== 段[段.length - 1].g)) 段.push({ g: t?.g, L: [] }); 段[段.length - 1].L.push({ v, t }); });
    const 見え = H().map((e, i) => e.hidden ? -1 : i).filter(i => i >= 頭.g), 計画 = 段.map((x, i) => { const g = 見え[i] ?? V.班.length, 有 = g < V.班.length, r0 = i ? 0 : 頭.r; return { ...x, r0, G0: 有 ? 組(g) : null, D: 有 ? D(g).slice() : [], y: 有 ? 予行(組(g)) : 1, 行: r => 有 && r < rn(g) ? [0, 6].map(c => 文か(r, c) ? 文(g, r, c) : null) : null, 機: 有 ? 組(g).機.slice() : [] }; });
    計画.forEach(p => { if (p.G0) p.文 = p.L.map((_, i) => p.行(p.r0 + i)); });
    return 変える(() => {
      if (k?.切 && k.源 === V) 消す源(k.切, 挿);
      計画.forEach(p => {
        if (!p.G0) { const t = p.L[0].t, G1 = newG(t?.昼夜 || "昼"); if (c0 === 0) G1.現場 = ""; if (c0 <= 1) G1.人 = []; G1.工種 = ""; V.班.push(G1); 見せ班(G1); p.G0 = G1; p.D = [{ t: "工" }]; p.文 = []; }
        const G0 = p.G0, n = p.L.length, at = (i, c) => p.L[i].v[c - c0], 有列 = c => c >= c0 && c < c0 + w;
        if (有列(0) && !挿) { if (p.r0 === 0 && at(0, 0)) { const v = at(0, 0).trim(), s = [...DB.現場, ...(DB.他現場 || [])].find(x => z名(x.名前) === z名(v)); if (!s) 外++; else if (s.id !== G0.現場) { if (G0.詳 || G0.用紙) 外++; else { G0.現場 = s.id; G0.手 = null; } } } const q = 1 - p.r0, v = q >= 0 && q < n ? String(at(q, 0) || "").trim() : ""; if ((v === "昼" || v === "夜") && v !== G0.昼夜) { const N = NIGHT[v]; G0.人.forEach(x => { [x.始, x.終] = N; }); [G0.始, G0.終] = N; G0.昼夜 = v; } }
        /* 文 */
        [0, 6].forEach(c => { if (!有列(c)) return; const A = { 場所: [], 予定: [], 報告: [] }, 始 = {}; p.L.forEach((x, i) => { const r = p.r0 + i; if (c === 0 && (r < 2 || x.t?.r < 2)) return; if (c === 0 ? x.t?.続0 : x.t?.続6) return; const v = 文字(at(i, c)), q = p.文?.[i]?.[c ? 1 : 0], y = p.y, 先 = p.文?.[0]?.[c ? 1 : 0]; let f = c === 0 ? "場所" : q?.f || (r < y ? "予定" : "報告"); if (c === 6) { if (挿 && 先) f = x.t && 先.f === "予定" ? x.t.f : 先.f; else if (x.t && 先?.f === "予定") f = x.t.f; }
            if (始[f] == null) 始[f] = 先?.f === f ? 先.i : q?.f === f ? q.i : 0; A[f].push(v); });
          Object.entries(A).forEach(([f, L]) => { while (L.length && !L[L.length - 1] && !挿) { const j = 始[f] + L.length - 1, B = (G0[f] || "").split("\n"); if (B[j]) break; L.pop(); } if (L.length) 文入れ(G0, f, 始[f], L, 挿); }); });
        /* 会社と名前 */
        const 実 = [], 後 = []; let 頭数 = 0; if (有列(1)) { let ctx = null; const 在 = x => x && G0.人.includes(x), 社 = d => 在(d?.h) ? d.h : d?.t === "会" && 在(d.p) ? d.p : d?.t === "名" ? coms(G0).find(x => x.h.会社 === d.p.会社)?.h : null, 基 = p.D[p.r0];
          p.L.forEach((x, i) => { const v = 文字(at(i, 1)).trim(), ab = 有列(2) ? 読AB(at(i, 2) || "") : null, m = ab ? readC(ab.残).数 ?? ab.A + ab.B : 有列(2) ? readC(String(at(i, 2) || "")).数 : null, d = 挿 ? 基 : p.D[p.r0 + i], t = x.t; if (t && ["空", "新"].includes(t.t)) return;
            const 工 = t && c0 <= 1 ? t.t === "工" : p.r0 + i === 0 && !挿; if (工) { if (!挿 || !G0.工種) G0.工種 = v; 実[i] = "工"; return; } if (!v && m == null) return;
            const c = readC(v), 会 = t?.t ? t.t === "会" : m != null || c.数 != null || !!MASTER[c.会社] || (!findHito(v) && (d?.t === "会" || ((!d || d.t === "新") && !ctx)));
            if (会) { const 名 = c.会社, 数 = m ?? c.数; let h;
              if (!挿 && d?.t === "会" && 在(d.p)) { h = d.p; if (名) 改社(G0, h, 名); }
              else { h = coms(G0).find(q => q.h.会社 === 名)?.h; if (!h) { h = P(名, "", "", G0.始, G0.終); const b = d?.t === "新" ? null : ctx || 社(d); let j = b ? G0.人.indexOf(b) + (挿 && !ctx && d.t === "会" ? 0 : comOf(G0, b).n.length + 1) : G0.人.length; G0.人.splice(j, 0, h); } }
              if (数 != null && 仲(G0, h).length > 1) { const c = h.会社; 人数だけ(G0, h, 0); h = coms(G0).find(q => q.h.会社 === c).h; }
              const 名数 = comOf(G0, h).n.length; if (数 != null) setUn(G0, h, Math.max(0, Math.max(数, ninOf(h.名前) + (d?.p === h ? 0 : 名数)) - 名数)); if (ab && 誘会(G0, h.会社)) 区入れ(G0, h.会社, ab.A, ab.B); else if (m != null) 区入れ(G0, h.会社, 0, 0); if (t?.工種 || c.工種) h.工種 = t?.工種 || c.工種; ctx = h; 実[i] = h;
              (t?.名 || []).forEach(q => 後.push([h, q])); return; }
            if (G0.人.some(y => y.名前 === v && y !== d?.p)) { 重++; return; }
            if (!挿 && d?.t === "名" && 在(d.p)) { const q = d.p; q.名前 = v; if (t) q.工種 = t.工種; else { const f = findHito(v); if (f) q.工種 = f[2] || ""; } if (ctx) q.会社 = ctx.会社; 実[i] = q; return; }
            const f = findHito(v), h = ctx || 社(d) || (f ? comFor(G0, f[0]) : comFor(G0, SELF)), a = addName(G0, h, v); if (t?.工種) a.工種 = t.工種; if (挿 && d?.t === "名" && 在(d.p) && d.p.会社 === h.会社) { G0.人.splice(G0.人.indexOf(a), 1); G0.人.splice(G0.人.indexOf(d.p), 0, a); } else if (挿 && d?.t === "会" && d.p === h) { G0.人.splice(G0.人.indexOf(a), 1); G0.人.splice(G0.人.indexOf(h) + 1 + 頭数++, 0, a); } 実[i] = a; });
          後.forEach(([h, q]) => { if (!G0.人.includes(h) || G0.人.some(y => y.名前 === q.名前)) return; Object.assign(addName(G0, h, q.名前), { 工種: q.工種, 始: q.始, 終: q.終, 残: q.残 }); }); }
        else if (c0 === 2) p.L.forEach((x, i) => { const d = p.D[p.r0 + i], v = String(at(i, 2) || ""), q = 読AB(v), m = readC(v).数; if (d?.t !== "会") return; if (q && 誘会(G0, d.p.会社)) 人数入れ(G0, d.p, q, readC(q.残).数); else if (!q && m != null) 人数だけ(G0, d.p, m); });
        if ([3, 4, 5].some(有列)) p.L.forEach((x, i) => { const d = p.D[p.r0 + i], q = 有列(1) ? 実[i] : d?.t === "工" ? "工" : d?.p; if (!q) return; const 読 = c => c === 5 ? han(at(i, 5)) : normTime(at(i, c) || "");
          if (q === "工") { if (!挿) { const a = 有列(3) && 読(3) ? 読(3) : G0.始, b = 有列(4) && 読(4) ? 読(4) : G0.終; setTimes(G0, a, b); } } else if (q.名前) { const Q = 仲(G0, q); [3, 4, 5].forEach(c => { if (有列(c) && (at(i, c) || !有列(1))) Q.forEach(y => { y[TF[c]] = 読(c); }); }); } });
        /* 機械 */
        if (c0 + w > 7) { let j = 挿 ? p.機.slice(p.r0).map(m => G0.機.indexOf(m)).find(i => i >= 0) ?? G0.機.length : 0; p.L.forEach((x, i) => { const r = p.r0 + i, 前 = p.機[r], o = {}; KF.forEach((f, a) => { if (有列(7 + a)) o[f] = f === "数" ? han(at(i, 7 + a)) : 文字(at(i, 7 + a)).trim(); });
          if (!有列(7)) { if (前 && G0.機.includes(前) && !挿) Object.assign(前, o); return; } if (!o.名) return; if (挿) G0.機.splice(j++, 0, { ...K(o.名), ...o }); else if (前 && G0.機.includes(前)) Object.assign(前, o); else G0.機.push({ ...K(o.名), ...o }); }); }
      });
      if (!挿) { const z = 計画[計画.length - 1], a = abs(頭.g, 頭.r), n = 計画.length === 1 ? T.length : 1; S = { g: 頭.g, r: 頭.r, c: c0, ag: 頭.g, ar: 頭.r + n - 1, ac: Math.min(NC - 1, c0 + w - 1) }; if (S.ar >= 37) S.ar = S.r; }
      if (k?.切) CL = null; if (重) toast(`同じ名前がもうあるので、${重}人は入れませんでした`); else if (外) toast("現場名は替えませんでした（現場の一覧に同じ名前が無いか、替えられない作業です）");
    });
  }
  function 貼付(s, 挿) { if (見()) return 見札(); if (!平(s) && !CL) return; 貼る(読む(s), !!CL && 平(s) === 平(CL.字), 挿); }
  const 手元 = async () => { try { return await navigator.clipboard.readText(); } catch { return CL?.字 ?? null; } };
  async function 挿入() { const s = await 手元(); if (s == null || !平(s)) return toast("先に、行を切り取るか、コピーしてください"); if (CL && 平(s) === 平(CL.字) && CL.切 && CL.源 === V && CL.面 === 面印()) { const e = 端(), k = CL.枠; if (e.t > k.t && e.t <= k.u) return toast("切り取った行の中へは入れられません。ほかの行を選んでください"); } 貼付(s, true); }
  function 消す() {   // Delete：選んだマスの中身を消す
    const e = 端(); if (見()) return 見札(); const 単 = 一();
    変える(() => { const k0 = CL; CL = 集める(); const k = 源(e, true); CL = k0;
      if (単 && S.c === 1 && D(S.g)[S.r]?.t === "名") { delName(組(S.g), D(S.g)[S.r].p); k.人.clear(); } else k.人.forEach((P0, G0) => { const 名 = [...P0].filter(p => !isHead(p)), 頭 = [...P0].filter(isHead); if (!頭.length) { 名.forEach(p => delName(G0, p)); P0.clear(); } });
      if (e.l === 2) for (let n = e.t; n <= e.u; n++) { const { g, r } = rel(n), d = D(g)[r]; if (d?.t === "会") 仲(組(g), d.p).length > 1 ? 人数だけ(組(g), d.p, 0) : setUn(組(g), d.p, 0); }
      if (e.l >= 3 && e.l <= 5) for (let n = e.t; n <= e.u; n++) { const { g, r } = rel(n); if (D(g)[r]?.t === "工") for (let c = e.l; c <= Math.min(4, e.m); c++) 組(g)[TF[c]] = ""; }
      消す源(k, false); });
  }
  function 行消し() { const e = 端(); if (見()) return 見札(); const k0 = CL; CL = 集める(); const k = 源(e, true); CL = k0; if (変える(() => 消す源(k, true))) toast("消しました（「元に戻す」で戻せます）"); }
  function 会社の所() { if (!S || !on() || S.c < 1 || S.c > 5) return null; const g = 組(S.g), d = D(S.g)[S.r]; if (!d?.p) return null; const c = d.t === "会" || d.t === "名" ? d.p.会社 : ""; return c ? { g, c } : null; }   // 会社の行か、その下の名前の行
  function 人々() {   // 選んだ範囲にいる人（名前の行と、名前を書いていない人数の行。たたんだ会社は下の名前も）
    if (!S || !on()) return []; const e = 端(), m = new Map(); for (let n = e.t; n <= e.u; n++) { const { g, r } = rel(n), d = D(g)[r]; if (d?.t === "名") m.set(d.p, g); else if (d?.t === "会") { 仲(組(g), d.p).forEach(p => { if (ninOf(p.名前)) m.set(p, g); }); const x = 表の(組(g), d.p); if (畳む(組(g), x)) x.n.forEach(p => m.set(p, g)); } } return [...m].map(([p, g]) => ({ p, g }));
  }
  function 空行() {   // 空の行を入れる。会社と名前は、会社ごとに空いた行がいつもあるので、文と機械だけをずらす
    const e = 端(), 頭 = rel(e.t), n = e.u - e.t + 1; if (見()) return 見札(); const T = [0, 6].filter(c => e.l <= c && e.m >= c && 文か(頭.r, c)).map(c => 文(頭.g, 頭.r, c)).filter(t => t.i < t.L.length), 機 = e.m >= 7 && 頭.r < 組(頭.g).機.length; if (!T.length && !機) return toast("ここは、もう空いています");
    変える(() => { T.forEach(t => 文入れ(組(頭.g), t.f, t.i, Array(n).fill(""), true)); if (機) 組(頭.g).機.splice(頭.r, 0, ...Array.from({ length: n }, blankK)); });
  }
  function 上から() {   // Ctrl+D
    const e = 端(); let t = e.t; if (e.t === e.u) { if (!t) return; t--; } const a = rel(t), L = []; for (let c = e.l; c <= e.m; c++) L.push(値(a.g, a.r, c)); const n = e.t === e.u ? 1 : e.u - e.t, q = rel(t + 1); if (e.l <= 2 && e.m >= 1) return toast("会社と名前は、同じ人が2回入るので下へは写せません"); S.ag = q.g; S.ar = q.r; S.ac = e.l; const z = rel(t + n); S.g = z.g; S.r = z.r; S.c = e.m; 貼る(Array.from({ length: n }, () => L), false, false);
  }
  function やり直す() { if (見()) return; if (!redo.length || !JSON.parse(redo[redo.length - 1]).班) return toast("やり直すものはありません"); undo.push(JSON.stringify(V)); V = JSON.parse(redo.pop()); save(); render(); 置く(); toast("やり直しました"); }

  /* ---- マウス ---- */
  function 当(e) {
    const td = e.target.closest?.(".nis tbody.han td"); if (!td || !on()) return null; const t = td.closest("tbody"), g = H().indexOf(t); if (td.matches(".tool")) return null; let r = [...t.rows].findIndex(x => { const b = x.getBoundingClientRect(); return e.clientY < b.bottom; }); if (r < 0) r = t.rows.length - 1;
    if (td.matches(".gap")) return { g, r, 行: true }; if (td.matches(".l1.big")) return { g, r, c: 0 }; if (td.matches(".r1.big")) return { g, r, c: 6 }; const x = td.dataset.x; if (x === "b") return { g, r, c: 人数欄(g, r) && e.clientX >= 箱(g, r, 2).x0 ? 2 : 1 }; if (x === "t") return { g, r, c: [3, 4, 5].find(c => e.clientX < 箱(g, r, c).x1) || 5 }; return { g, r, c: 7 + +x };
  }
  addEventListener("pointerdown", e => { ptr = e.pointerType || "mouse"; if (!e.target.closest?.("#xlmenu")) 品.hidden = true; }, true);
  document.addEventListener("mousedown", e => {
    if (ptr !== "mouse" || !on() || document.querySelector("dialog[open]")) return; if (e.target === 受) { const L = document.elementsFromPoint(e.clientX, e.clientY).find(x => x !== 受 && x.closest(".nis")); if (!L) return; e = { target: L, clientX: e.clientX, clientY: e.clientY, button: e.button, shiftKey: e.shiftKey, preventDefault: () => e0.preventDefault() }; }
    const e0 = event, p = 当(e); if (!p) { if (e.target.closest?.(".nis") && !e.target.closest("button,select,label")) { if (S) 決める(() => { S = null; 描く(); }); } return; } if (e.target.closest("button")) return;
    if (直中() && S && !p.行) { const q = 正(p); if (q.g === S.g && q.r === S.r && q.c === S.c) return; }   // 直している欄の中は、ふつうに字の間を押せる
    if (!p.行 && p.c === 0 && p.r === 0 && !組(p.g).現場 && !見()) return;   // まだ現場を選んでいない欄は、1回で選ぶ一覧を出す
    if (e.button === 2) { if (直中()) return; e0.preventDefault(); const b = S && 端(), n = abs(p.g, p.r); if (!S || n < b.t || n > b.u || (!p.行 && (p.c < b.l || p.c > b.m))) { S ||= {}; if (p.行) { Object.assign(S, { g: p.g, r: p.r, ag: p.g, ar: p.r }); 全行(); } else 行く(p); } return; }
    if (e.button) return; e0.preventDefault(); const 広 = e.shiftKey && S;
    決める(() => { S ||= {}; if (p.行) { if (!広) Object.assign(S, { ag: p.g, ar: p.r }); S.g = p.g; S.r = p.r; 全行(); 引 = "行"; } else { 行く(p, 広); 引 = "マス"; } });
  }, true);
  document.addEventListener("mousemove", e => { if (!引 || !S) return; if (!(e.buttons & 1)) { 引 = null; return; } const t = document.elementsFromPoint(e.clientX, e.clientY).find(x => x !== 受 && x.closest?.(".nis tbody.han")), p = t && 当({ target: t, clientX: e.clientX, clientY: e.clientY }); if (!p) return; const q = { g: p.g, r: p.r, c: 引 === "行" || p.行 ? S.c : p.c }; if (q.g === S.g && q.r === S.r && q.c === S.c) return; KOUHO.とじる(); Object.assign(S, q); 置く範(); });
  document.addEventListener("mouseup", () => { const d = 引; 引 = null; if (d !== "マス" || !S || !一() || 見() || mode !== "sel") return; const x = 欄(S.g, S.r, S.c); if (x?.matches("[data-ld=会],[data-ld=名]") && !x.value) KOUHO.出す(x); });   // 空いた会社・名前の欄は、選んだだけでも候補を出しておく（押せば入る）
  document.addEventListener("dblclick", e => { if (ptr !== "mouse" || !S || !on() || 直中()) return; const t = e.target === 受 ? 受 : e.target.closest?.(".nis tbody.han td:not(.tool):not(.gap)"); if (!t || e.target.closest("button")) return; e.preventDefault(); 直す(); });
  document.addEventListener("focusin", e => {   // この用紙の操作ではなく入ってきたとき（指で押した・候補を選んだ・「＋業者」など）は、そのまま書ける
    const x = e.target; if (自 || !on() || x === 受 || !x.matches?.(".nis tbody.han input,.nis tbody.han textarea,.nis tbody.han select")) return; 出す(); const g = H().indexOf(x.closest("tbody")), tr = x.closest("tr"), d = x.dataset; let r = +tr.dataset.r, c = d.gf === "場所" ? (r = 2, 0) : d.gf === "現場" ? 0 : d.gf === "予定" ? 6 : d.gf === "報告" ? (r = 予行(組(g)), 6) : d.kf ? 7 + KF.indexOf(d.kf) : d.ld === "数" ? 2 : { 始: 3, 終: 4, 残: 5 }[d.ld || d.gf] || 1;
    S = { g, r, c, ag: g, ar: r, ac: c }; mode = x.tagName === "SELECT" ? "sel" : ptr === "mouse" ? "enter" : "edit"; 元値 = x.value; 描く(); });
  document.addEventListener("focusout", e => { const x = e.target; if (x.tagName === "TEXTAREA" && x.closest(".nis") && x.isConnected) { const g = 組(+x.closest("tbody").dataset.g), v = g?.[x.dataset.gf] ?? ""; if (x.value !== v && x.value.replace(/\s+$/, "") === v) x.value = v; } x.classList?.remove("xq"); if (!自 && 直中()) { mode = ""; 枠.classList.remove("ed"); } });
  document.addEventListener("input", e => { if (e.target === 受) { 受.value = ""; return; } if (S && e.target.closest?.(".nis tbody.han")) { if (!直中() && !自 && e.target.tagName !== "SELECT") 打てる(); 描く(); } });   // キーを通らない入力（音声・絵文字・クリップボードの履歴）も、打ち始めとみる
  /* 右クリック */
  document.addEventListener("contextmenu", e => { if (ptr !== "mouse" || !S || !on() || 直中() || !e.target.closest?.(".nis tbody.han,#xlp") || e.target.closest(".tool")) return; e.preventDefault(); const 書 = !見();
    const 社 = 会社の所(); 品.innerHTML = [...(社 ? [["kai", `${社.c} の作業員を表で直す`, "", 書], ...(社.c && 社.c !== SELF ? [["kei", `${社.c} を警備業者${is誘業(社.c) ? "から外す" : "にする"}`, "", 1]] : []), 0] : []), ["x", "切り取り", "Ctrl+X", 書], ["c", "コピー", "Ctrl+C", 1], ["v", "貼り付け", "Ctrl+V", 書], 0, ["rx", "行を切り取る", "", 書], ["rc", "行をコピー", "", 1], ["ins", CL?.切 ? "切り取った物をここへ挿入" : "コピーした物をここへ挿入", "", 書], ["blank", "空いた行を入れる", "Ctrl+＋", 書], ["del", "行を消して詰める", "Ctrl+－", 書], 0, ["kou", "職種をまとめて入れる", 人々().length ? 人々().length + "人" : "", 書 && 人々().length], ["clear", "中身を消す", "Delete", 書]].map(x => x ? `<button role="menuitem" data-xl="${x[0]}"${x[3] ? "" : " disabled"}><span>${x[1]}</span><small>${x[2]}</small></button>` : "<hr>").join("");
    品.hidden = false; 品.style.left = Math.min(e.clientX, innerWidth - 品.offsetWidth - 6) + "px"; 品.style.top = Math.min(e.clientY, innerHeight - 品.offsetHeight - 6) + "px"; });
  品.addEventListener("mousedown", e => e.preventDefault());
  品.addEventListener("click", async e => { const b = e.target.closest("[data-xl]"); if (!b) return; e.stopPropagation(); 品.hidden = true; const k = b.dataset.xl; if (k === "rx" || k === "rc") 全行(); else 焦();
    if (/^r?[xc]$/.test(k)) { const s = 写す(k.endsWith("x")); try { await navigator.clipboard.writeText(s); } catch { document.execCommand("copy"); } } else if (k === "v") { const s = await 手元(); s == null ? toast("Ctrl+V で貼り付けてください") : 貼付(s); } else if (k === "ins") 挿入(); else if (k === "blank") 空行(); else if (k === "del") 行消し(); else if (k === "clear") 消す(); else if (k === "kou") openKou(人々()); else if (k === "kai") { const 社 = 会社の所(); 社 && KAI.開く(社.g, 社.c); } else if (k === "kei") { const 社 = 会社の所(); 社 && KEI.決め(社.c, !is誘業(社.c)); } });
  const 焦 = () => 一() ? 置く() : 置く範();
  /* ---- 写す・切る・貼る ---- */
  const 私 = () => on() && S && !直中() && !document.querySelector("dialog[open]") && (document.activeElement === 受 || document.activeElement?.closest?.(".nis tbody.han"));
  ["copy", "cut"].forEach(n => document.addEventListener(n, e => { if (!私()) return; e.preventDefault(); e.clipboardData.setData("text/plain", 写す(n === "cut")); }));
  document.addEventListener("paste", e => { if (!私()) return; e.preventDefault(); 貼付(e.clipboardData.getData("text/plain")); });

  /* ---- キー ---- */
  document.addEventListener("keydown", e => {
    if (!on() || !S || document.querySelector("dialog[open]")) return; const t = e.target; if (t !== 受 && !t.closest?.(".nis tbody.han") || t.tagName === "BUTTON") return;
    const k = e.key, ctrl = e.ctrlKey || e.metaKey, sh = e.shiftKey, 止 = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (e.isComposing || e.keyCode === 229) { if (!直中() && t !== 受 && t.tagName !== "SELECT") 打てる(); return; }
    if (!品.hidden && k === "Escape") { 止(); 品.hidden = true; return; }
    if (e.altKey && /^Page/.test(k)) return;
    if (直中()) {
      if (k === "Enter" && e.altKey && t.tagName === "TEXTAREA") { 止(); document.execCommand("insertText", false, "\n"); return; }
      if (k === "Enter" && !e.altKey) { 止(); const 人 = S.c === 1 && ["会", "新", "名", "空"].includes(D(S.g)[S.r]?.t) && t.value.trim(); return 決める(() => { 下へ(sh ? -1 : 1); if (人 && !sh && ["空"].includes(D(S.g)[S.r]?.t) && S.c === 1) 置く("list"), KOUHO.出す(欄(S.g, S.r, 1)); }); }
      if (k === "Tab") { 止(); return 決める(() => 横へ(sh ? -1 : 1)); }
      if (k === "Escape") { 止(); t.value = 元値; if (t.tagName === "TEXTAREA") fit(t.closest("tbody")); return 置く(); }
      if (k === "F2") { 止(); mode = mode === "edit" ? "enter" : "edit"; return; }
      if (/^Arrow/.test(k) && !e.altKey) { if (mode === "enter" && !ctrl && !sh) { 止(); return 決める(() => 矢(k)); } e.stopImmediatePropagation(); return; }
      if (e.altKey && k === "ArrowDown") { 止(); if (t.matches("[data-ld=会],[data-ld=名]")) KOUHO.出す(t); } return;
    }
    if (/^Arrow/.test(k)) { 止(); if (e.altKey) { if (k === "ArrowDown" && !見()) { const x = 欄(S.g, S.r, S.c); if (x?.tagName === "SELECT") 直す(x); else if (x?.matches("[data-ld=会],[data-ld=名]")) { 置く("edit"); KOUHO.出す(x); } } return; } return ctrl ? 飛ぶ(k, sh) : 矢(k, sh); }
    if (k === "Enter") { 止(); gone = false; 下へ(sh ? -1 : 1); return; } if (k === "Tab") { 止(); return 横へ(sh ? -1 : 1); }
    if (k === "Home") { 止(); return 行く(ctrl ? { g: 0, r: 0, c: 0 } : { ...S, c: 0 }, sh); } if (k === "End" && ctrl) { 止(); return 行く({ ...rel(1e6), c: NC - 1 }, sh); }
    if (k === "PageDown" || k === "PageUp") { 止(); return 行く({ ...rel(Math.max(0, abs(S.g, S.r) + (k === "PageDown" ? 15 : -15))), c: S.c }, sh); }
    if (k === "F2") { 止(); return 直す(); } if (k === "Delete") { 止(); return 消す(); } if (k === "Escape") { 止(); CL = null; KOUHO.とじる(); return 描く(); }
    if (k === "Backspace") { if (t === 受 || 見() || t.tagName === "SELECT") { 止(); if (見()) 見札(); return; } 打てる(); return; }
    if (sh && k === " " && !ctrl) { 止(); return 全行(); }
    if (ctrl) { const l = k.toLowerCase(); if (l === "a") { 止(); Object.assign(S, { ag: 0, ar: 0, ac: 0, ...rel(1e6), c: NC - 1 }); return 置く範(); } if (l === "z") { 止(); if (見()) return; $("bUndo")?.click(); return 置く(); } if (l === "y") { 止(); return やり直す(); } if (l === "d") { 止(); return 見() ? 見札() : 上から(); }
      if (k === "+" || (k === ";" && sh)) { 止(); return CL?.切 || CL?.枠 ? 挿入() : 空行(); } if (k === "-") { 止(); return 行消し(); } return; }
    if (k.length === 1 && !e.altKey) { if (t === 受) { if (見()) { 止(); 見札(); } else if (空班(組(S.g)) && S.c) { 止(); toast("先に現場を選んでください"); } return; } if (t.tagName === "SELECT") { if (!見()) { 止(); 直す(t); } return; } if (!打てる()) { 止(); 見札(); } }
  }, true);
  addEventListener("resize", () => 描く()); new ResizeObserver(() => { if (S) 描く(); }).observe($("body"));
  return { get 静() { return 静 && mode === "sel" || 自; }, 選択中: () => mode === "sel", get 鼠() { return ptr === "mouse"; }, 描く: () => { if (S && on()) { const L = H(); if (S.g >= L.length || S.ag >= L.length || L[S.g].hidden || L[S.ag].hidden) S = null; else { S.r = Math.min(S.r, rn(S.g) - 1); S.ar = Math.min(S.ar, rn(S.ag) - 1); } } 描く(); }, 置く: () => { if (S && on()) { Object.assign(S, 正(S), {}); S.ag = S.g; S.ar = S.r; S.ac = S.c; 置く(); } }, get S() { return S; }, get mode() { return mode; }, 選ぶ: (g, r, c) => { S = { g, r, c, ag: g, ar: r, ac: c }; 置く(); }, 写す, 貼付, 人々, 戻る: () => { if (S && on()) 焦(); }, やめる: () => { S = null; CL = null; mode = ""; 描く(); } };
})();
