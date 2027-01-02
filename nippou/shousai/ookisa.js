"use strict";
/* 文字の大きさと、画面の拡大（2027-01-02 利用者の指示：作業日報と同じものを常用日報にも）。日報の中身・印刷・Excel・PDF は変わらない。
   文字＝帯・用紙・集計・現場の設定・窓の全部（特大・大・中・普通・小）。帯は場所を取りすぎないよう、半分だけ大きくする。作業日報と同じ覚え（sagyou_moji）を使うので、どちらかで決めれば両方に効く。
   拡大＝用紙・集計・現場の設定だけ（CTRL＋ホイール、上の −・＋）。用紙の幅が作業日報と違うので、覚えは別（jouyou_kakudai）。
   ブラウザの拡大縮小は止める。Ctrl と ＋・− は行の挿入・削除（grid.js）に使っているので、拡大には使わない。Ctrl+0 は 100% に戻す */
const OOKI = (() => {
  const 字 = { 特大: 1.5, 大: 1.3, 中: 1.15, 普通: 1, 小: .88 }, 小さ = .5, 大き = 2, R = document.documentElement.style, 読 = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, 覚 = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
  let m = 読("sagyou_moji"), z = +読("jouyou_kakudai"); if (!字[m]) m = "普通"; if (!(z >= 小さ && z <= 大き)) z = 1;
  const 窓中 = () => document.querySelector("dialog[open]"), 札 = () => { $("ookiP").textContent = Math.round(z * 100) + "%"; document.querySelectorAll("[data-moji]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.moji === m))); };
  const 置く = () => { R.setProperty("--mj", 字[m]); R.setProperty("--gz", z); }, 場 = () => ["sheetWrap", "sumBody", "masterBody"].map($).find(e => e && e.offsetParent);
  function 拡大(v, x, y) {   // (x, y)＝画面の上の、動かさない点
    v = Math.round(Math.min(大き, Math.max(小さ, v)) * 10) / 10; if (v === z) return;
    const B = 場(), k = v / z, E = B && [...B.children].find(e => e.offsetHeight), b = B && B.getBoundingClientRect(), a = E && E.getBoundingClientRect(); x ??= b ? b.left + b.width / 2 : 0; y ??= b ? b.top + 60 : 0;
    z = v; 覚("jouyou_kakudai", z); 置く(); 札(); if (!E) return;
    const c = E.getBoundingClientRect(); B.scrollLeft += c.left + (x - a.left) * k - x; B.scrollTop += c.top + (y - a.top) * k - y;
  }
  function 文字(v) { if (!字[v] || v === m) return; m = v; 覚("sagyou_moji", m); 置く(); 札(); }
  let 溜 = 0, 前 = 0;
  addEventListener("wheel", e => {
    if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (窓中()) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : 1), 今 = e.timeStamp; if (今 - 前 > 400 || d * 溜 < 0) 溜 = 0; 前 = 今; 溜 += d; const n = Math.trunc(溜 / 50); if (!n) return; 溜 = 0; 拡大(z - Math.sign(n) * .1, e.clientX, e.clientY);
  }, { passive: false, capture: true });
  addEventListener("keydown", e => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const 零 = e.key === "0" || e.code === "Numpad0"; if (!零 && !["+", "-", "="].includes(e.key) && !(e.key === ";" && e.shiftKey) && !["NumpadAdd", "NumpadSubtract"].includes(e.code)) return; e.preventDefault(); if (零 && !窓中()) 拡大(1); }, true);
  $("ooki").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.moji) 文字(b.dataset.moji); else 拡大(b.dataset.kaku === "0" ? 1 : z + b.dataset.kaku * .1); });
  /* 幅の決まっている窓は、文字の大きさに合わせて広げる（中身に合わせて伸びる窓は、自然に広がるのでそのまま） */
  function 窓(d) { const k = 字[m]; d.style.width = ""; if (k === 1) return; const 幅 = () => parseFloat(getComputedStyle(d).width), 後 = 幅(); d.style.setProperty("--mj", 1); const 元 = 幅(); d.style.removeProperty("--mj"); if (Math.abs(後 - 元) < 1) d.style.width = Math.min(元 * k, innerWidth - 16) + "px"; }
  const 開 = openDlg; openDlg = function (d) { const r = 開.apply(this, arguments); 窓(d); return r; };
  置く(); 札(); return { 倍: () => 字[m] * z };
})();
