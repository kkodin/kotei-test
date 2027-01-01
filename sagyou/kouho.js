"use strict";
/* 業者名・作業員名の候補（2027-01-01 利用者の指示）：現場 → 昼・夜 → 工種 → 業者名 → その会社の作業員 の順に書く。
   ・業者名の欄：会社だけが出る。打った文字で絞る（ひらがな・カタカナ・全角半角は同じとみる）。この現場で前に使った会社ほど上。
   ・会社が決まると、すぐ下の作業員名の欄へ移り、その会社の人だけが出る。名前は漢字でも ふりがな でも絞れる。続けて何人でも選べる。
   ・↓↑ で選び Enter で決める。Esc で閉じる。候補に無い会社・人も、そのまま打てば書ける。 */
const KOUHO = (() => {
  const box = document.createElement("div"); box.id = "kouho"; box.setAttribute("role", "listbox"); box.hidden = true; document.body.append(box); let t = null, L = [], at = -1;
  const ひら = v => YOTEI.nk(v).toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  const 合う = (q, ...v) => { q = ひら(q); if (!q) return 1; const s = v.filter(Boolean).map(ひら); return s.some(x => x.startsWith(q)) ? 2 : s.some(x => x.includes(q)) ? 1 : 0; };
  const 絞る = (A, q, f) => A.map((a, i) => [合う(q, ...f(a)), i, a]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]);
  function 会社順(現場) {   // 自社 → この現場で使った会社 → ほかで使った会社 → まだ使っていない会社
    const n = {}; Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => { const m = new Set(d.班.filter(g => g.現場 === 現場).map(g => g.id)); d.下.forEach(r => { if (r[12]) n[r[12]] = (n[r[12]] || 0) + (m.has(r[16]) ? 1000 : 1); }); }));
    return Object.keys(MASTER).map((c, i) => [c, i]).sort((a, b) => (b[0] === SELF) - (a[0] === SELF) || (n[b[0]] || 0) - (n[a[0]] || 0) || a[1] - b[1]).map(x => x[0]);
  }
  const 行 = x => { const el = x.closest("tbody.han"); return el && { el, g: V.班[+el.dataset.g], d: el._d?.[+x.closest("tr").dataset.r] }; };
  function 出す(x, 打) {
    const r = 行(x); if (!r?.d || 見()) return とじる(); const q = 打 || !x.value ? x.value.replace(/[（(]?\s*[\d０-９]+\s*名?[）)]?$/, "") : ""; let 頭 = "";
    if (x.dataset.ld === "会") { const 有 = new Set(coms(r.g).map(c => c.h.会社)); L = 絞る(会社順(r.g.現場), q, c => [c]).map(c => ({ v: c, 注: 有.has(c) ? "書いてあります" : (n => n ? n + "人" : "")(MASTER[c].length) })); 頭 = "業者名"; }
    else { const c = r.d.t === "名" ? r.d.p.会社 : r.d.h.会社, 昼夜 = r.g.昼夜, 有 = new Set(r.g.人.map(p => p.名前)); if (r.d.t === "名") 有.delete(r.d.p.名前);
      L = 絞る((MASTER[c] || []).filter(m => !有.has(m[0])), q, m => [m[0], m[2]]).map(m => { const o = V.班.findIndex(g => g !== r.g && !g.担 && g.昼夜 === 昼夜 && g.人.some(p => p.名前 === m[0])); return { v: m[0], 注: o >= 0 ? `作業${o + 1}にも` : m[1] }; });
      頭 = `${c || "会社なし"} の作業員`; if (!MASTER[c]?.length) 頭 += "は名簿にありません。名前か「3名」と打てます"; }
    if (!L.length && !/ありません/.test(頭)) { if (!q) return とじる(); 頭 += "：合うものがありません（このまま書けます）"; }
    t = x; at = -1; 描く(頭);
  }
  function 描く(頭) {
    box.innerHTML = `<p>${esc(頭)}</p>` + L.map((o, i) => `<div role="option" data-i="${i}" id="kouho${i}" aria-selected="false"><b>${esc(o.v)}</b><small>${esc(o.注 || "")}</small></div>`).join(""); box.hidden = false; box.scrollTop = 0;
    const r = t.getBoundingClientRect(), 下 = innerHeight - r.bottom - 8, 上 = r.top - 8, 逆 = 下 < 180 && 上 > 下; box.style.maxHeight = Math.min(300, 逆 ? 上 : 下) + "px"; box.style.left = Math.max(4, Math.min(r.left, innerWidth - box.offsetWidth - 4)) + "px"; box.style.top = (逆 ? r.top - box.offsetHeight - 2 : r.bottom + 2) + "px";
  }
  function とじる() { box.hidden = true; t = null; at = -1; }
  function 選ぶ(i) {
    const x = t, v = L[i]?.v; if (!x || v == null) return; const r = 行(x), 会 = x.dataset.ld === "会", 新 = r.d.t === "新" || r.d.t === "空", 済 = 会 && r.d.t === "新" && coms(r.g).some(c => c.h.会社 === v); とじる();
    if (済) x.value = ""; else if (x.value !== v || x.getAttribute("value") !== v) { x.value = v; x.dispatchEvent(new Event("change", { bubbles: true })); } x._済 = true; flush();
    const c = 会 ? v : r.d.t === "名" ? r.d.p.会社 : r.d.h.会社, D = r.el._d, n = 会 || 新 ? D.findIndex(d => d.t === "空" && d.h.会社 === c) : -1, 次 = n >= 0 && r.el.rows[n].querySelector("[data-ld=名]");
    if (次) { if (document.activeElement === 次) 出す(次); else 次.focus(); } else if (x.isConnected) { x.focus(); とじる(); }
  }
  document.addEventListener("focusin", e => { const x = e.target; if (x.matches?.(".nis [data-ld=会],.nis [data-ld=名]") && !x.value && !XL.静) 出す(x); else if (!box.contains(x)) とじる(); });
  document.addEventListener("focusout", e => { if (e.target === t) とじる(); });
  document.addEventListener("input", e => { if (e.target.matches(".nis [data-ld=会],.nis [data-ld=名]")) { e.target._済 = false; 出す(e.target, true); } });
  document.addEventListener("change", e => { if (e.target._済) e.stopImmediatePropagation(); }, true);
  document.addEventListener("keydown", e => { if (!t || e.target !== t || e.isComposing || e.keyCode === 229 || XL.選択中()) return;
    if (e.key === "Escape") { とじる(); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.key === "ArrowDown" || (e.key === "ArrowUp" && at >= 0)) { if (!L.length) return; at = e.key === "ArrowDown" ? Math.min(L.length - 1, at + 1) : at - 1; box.querySelectorAll("[role=option]").forEach((o, i) => o.setAttribute("aria-selected", i === at)); box.querySelector(`[data-i="${at}"]`)?.scrollIntoView({ block: "nearest" }); }
    else if (e.key === "Enter" && !e.shiftKey && at >= 0) 選ぶ(at); else return; e.preventDefault(); e.stopImmediatePropagation(); }, true);
  box.addEventListener("pointerdown", e => e.preventDefault()); box.addEventListener("mousedown", e => e.preventDefault());
  box.addEventListener("click", e => { e.stopPropagation(); const o = e.target.closest("[data-i]"); if (o) 選ぶ(+o.dataset.i); });
  $("body").addEventListener("scroll", () => { if (t) とじる(); }); addEventListener("resize", とじる);
  return { 絞る, 会社順, 出す, とじる };
})();

function 職候補(c) {   // 誘導員の会社は A・B を先に。次にその会社の名簿にある職種、いつもの職種、ほかの会社の職種
  const 種 = A => (A || []).map(m => m[1]).filter(Boolean); return [...new Set([...(is誘業(c) ? ["誘導員A", "誘導員B", "誘導員"] : []), ...種(MASTER[c]), ...KOU, ...Object.values(MASTER).flatMap(種)])];
}
/* 窓の中の、候補つきの欄（会社・職種・直す名前）。ブラウザーの候補（datalist）は、今入っている字に合うものしか出さないので、自前の一覧にする（2027-01-02 利用者「すでに職種が入っていると候補が出ない」）。
   押すと、字が入っていても全部出る。打つと絞る。↓↑ と Enter でも選べる。候補に無い字も、そのまま書ける。欄には list の代わりに data-list を付ける */
(() => {
  const box = document.createElement("div"); box.id = "erabu"; box.hidden = true; box.setAttribute("role", "listbox"); let t = null, L = [], at = -1, 中 = false;
  function 職種(x) { return 職候補(x.dataset.co ?? $("whoC").value.trim()); }
  const 全 = x => x.dataset.list === "lKo" ? 職種(x) : [...($(x.dataset.list)?.options || [])].map(o => o.value);
  function とじる() { box.hidden = true; t = null; at = -1; }
  function 出す(x, 絞) {
    const A = 全(x); L = 絞 && x.value.trim() ? KOUHO.絞る(A, x.value.trim(), v => [v]) : A; if (!L.length) return とじる(); t = x; (x.closest("dialog") || document.body).append(box); const 今 = x.value.trim(); at = 絞 ? -1 : L.indexOf(今);
    box.innerHTML = L.map((v, i) => `<div role="option" data-i="${i}" aria-selected="${i === at}">${esc(v)}${v === 今 ? "<small>今の字</small>" : ""}</div>`).join(""); box.hidden = false;
    const r = x.getBoundingClientRect(), 下 = innerHeight - r.bottom - 8, 上 = r.top - 8, 逆 = 下 < 160 && 上 > 下; box.style.maxHeight = Math.min(300, 逆 ? 上 : 下) + "px"; box.style.left = r.left + "px"; box.style.minWidth = r.width + "px"; box.style.top = (逆 ? r.top - box.offsetHeight - 2 : r.bottom + 2) + "px"; box.scrollTop = 0; box.children[at]?.scrollIntoView({ block: "nearest" });
  }
  function 選ぶ(i) { const x = t; if (!x || L[i] == null) return; とじる(); x.value = L[i]; 中 = true; x.dispatchEvent(new Event("input", { bubbles: true })); 中 = false; x.dispatchEvent(new Event("change", { bubbles: true })); if (x.isConnected) x.focus(); }
  document.addEventListener("click", e => { const x = e.target; if (box.contains(x)) return; if (x.matches?.("input[data-list]")) { if (t === x) とじる(); else 出す(x); } else とじる(); });
  document.addEventListener("input", e => { if (!中 && e.target.matches?.("input[data-list]")) 出す(e.target, true); });
  document.addEventListener("focusout", e => { if (e.target === t) とじる(); });
  document.addEventListener("keydown", e => { const x = e.target; if (!x.matches?.("input[data-list]") || e.isComposing || e.keyCode === 229) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (t !== x) 出す(x); else { at = e.key === "ArrowDown" ? Math.min(L.length - 1, at + 1) : Math.max(0, at - 1); [...box.children].forEach((o, i) => o.setAttribute("aria-selected", i === at)); box.children[at]?.scrollIntoView({ block: "nearest" }); } }
    else if (e.key === "Enter" && t === x && at >= 0) 選ぶ(at); else if (e.key === "Escape" && t === x) とじる(); else return; e.preventDefault(); e.stopPropagation(); }, true);
  box.addEventListener("pointerdown", e => e.preventDefault()); box.addEventListener("mousedown", e => e.preventDefault()); box.addEventListener("click", e => { e.stopPropagation(); const o = e.target.closest("[data-i]"); if (o) 選ぶ(+o.dataset.i); });
  document.addEventListener("scroll", e => { if (t && e.target !== box) とじる(); }, true); document.addEventListener("close", とじる, true); addEventListener("resize", とじる);
})();

/* 名簿の窓：会社を選ぶ → ほかの会社は隠れて、その会社の人だけが出る。どちらも文字で絞れる。何人でも、何社でもまとめて選べる */
let H = null;
function openHito(gi) { H = { gi, co: "", q: "", 順: KOUHO.会社順(V.班[gi].現場), sel: new Map(), nin: {} }; $("hitoT").textContent = `作業${gi + 1} に作業員を入れる`; $("hitoQ").value = ""; drawHito(); openDlg($("dHito")); $("dHito").style.top = "40px"; if (innerWidth >= 700) $("hitoQ").focus(); }
function drawHito() {
  const g = V.班[H.gi], at = n => V.班.map((x, i) => !x.担 && x.昼夜 === g.昼夜 && x.人.some(p => p.名前 === n) ? i : -1).filter(i => i >= 0), 数 = c => [...H.sel.values()].filter(x => x[0] === c).length + (H.nin[c] || 0), 計 = H.sel.size + Object.values(H.nin).reduce((a, n) => a + n, 0);
  $("hitoOk").textContent = 計 ? `${計}名を入れる` : "入れる"; $("hitoL").textContent = H.co ? `${H.co} の作業員（何人でも選べます）` : "会社を選んでください"; $("hitoQ").placeholder = H.co ? "名前・ふりがなで絞る" : "会社名で絞る";
  $("hitoKo").hidden = !H.co; $("hitoCo").innerHTML = H.co ? `<button data-co="${esc(H.co)}" aria-pressed="true">${esc(H.co)}</button><button data-kaeru>会社を選び直す</button>` : KOUHO.絞る(H.順, H.q, c => [c]).map(c => `<button data-co="${esc(c)}" aria-pressed="false">${esc(c)}${数(c) ? ` <small>${数(c)}名</small>` : ""}</button>`).join("") || `<p class="note">合う会社がありません</p>`;
  $("hitoNa").innerHTML = !H.co ? "" : KOUHO.絞る(MASTER[H.co], H.q, m => [m[0], m[2]]).map(([n]) => { const a = at(n), here = a.includes(H.gi); return here ? `<span class="note" style="padding:7px 4px">${esc(n)}（入っています）</span>` : `<button data-na="${esc(n)}" aria-pressed="${H.sel.has(n)}">${esc(n)}${a.length ? ` <small>作業${a[0] + 1}にも</small>` : ""}</button>`; }).join("") || `<p class="note">${MASTER[H.co].length ? "合う人がいません" : "この会社の人は名簿にありません。下の「人数だけ」で入れられます"}</p>`;
  $("hitoNin").textContent = (H.nin[H.co] || 0) + "名"; const 選 = [...[...H.sel].map(([n]) => n), ...Object.entries(H.nin).filter(x => x[1]).map(([c, n]) => `${c} ${n}名`)]; $("hitoS").textContent = 選.length ? "選んだ人：" + 選.join("、") : "";
}
$("hitoQ").addEventListener("input", e => { H.q = e.target.value; drawHito(); });
$("dHito").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset, 会社替え = c => { H.co = c; H.q = $("hitoQ").value = ""; if (innerWidth >= 700) $("hitoQ").focus(); };
  if (d.kaeru !== undefined) 会社替え(""); else if (d.co) { if (d.co !== H.co) 会社替え(d.co); } else if (d.na) { if (H.sel.has(d.na)) H.sel.delete(d.na); else H.sel.set(d.na, [H.co]); } else if (d.nin) H.nin[H.co] = Math.max(0, (H.nin[H.co] || 0) + +d.nin);
  else if (b.id === "hitoOk") { const g = V.班[H.gi], N = Object.entries(H.nin).filter(x => x[1]); if (!H.sel.size && !N.length) return toast("だれも選んでいません"); $("dHito").close(); mark(); [...H.sel].forEach(([n, [c]]) => addName(g, comFor(g, c), n)); N.forEach(([c, n]) => { const h = comFor(g, c); setUn(g, h, ninOf(h.名前) + n); }); save(); render(); return; } else return;
  drawHito(); });
