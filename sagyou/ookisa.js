/* 文字の大きさと、画面の拡大（2027-01-02 利用者の指示）。この端末で覚える。日報の中身・印刷は変わらない。
   文字＝上の帯・用紙・集計・窓の全部（特大・大・中・普通・小）。帯は場所を取りすぎないよう、半分だけ大きくする。拡大＝用紙と集計だけ（CTRL＋ホイール、上の −・＋）。上の帯は動かないので、いつでも戻せる。
   ブラウザの拡大縮小は止める。Ctrl と ＋・− は、用紙の行の挿入・削除（hyou.js・grid.js）に使っているので、拡大には使わない。Ctrl+0 は 100% に戻す */
const OOKI = (() => {
  const 字 = { 特大: 1.5, 大: 1.3, 中: 1.15, 普通: 1, 小: .88 }, 小さ = .5, 大き = 2, R = document.documentElement.style;
  let m = localStorage.getItem("sagyou_moji"), z = +localStorage.getItem("sagyou_kakudai"); if (!字[m]) m = "普通"; if (!(z >= 小さ && z <= 大き)) z = 1;
  const 札 = () => { $("ookiP").textContent = Math.round(z * 100) + "%"; document.querySelectorAll("[data-moji]").forEach(b => b.setAttribute("aria-pressed", b.dataset.moji === m)); }, 置く = () => { R.setProperty("--mj", 字[m]); R.setProperty("--gz", z); };
  function 拡大(v, x, y) {   // (x, y)＝画面の上の、動かさない点
    v = Math.round(Math.min(大き, Math.max(小さ, v)) * 10) / 10; if (v === z) return; const B = $("body"), b = B.getBoundingClientRect(), k = v / z, dx = (x ?? b.left) - b.left, dy = (y ?? b.top) - b.top, l = B.scrollLeft, t = B.scrollTop;
    z = v; localStorage.setItem("sagyou_kakudai", z); 置く(); 札(); if ($("fill")) 幅合せ(); B.scrollLeft = (l + dx) * k - dx; B.scrollTop = (t + dy) * k - dy; XL.描く();
  }
  function 文字(v) { if (!字[v] || v === m) return; m = v; localStorage.setItem("sagyou_moji", m); 置く(); 札(); document.activeElement?.blur(); setTimeout(render); }
  let 溜 = 0, 前 = 0;
  addEventListener("wheel", e => {
    if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (document.querySelector("dialog[open]")) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : 1), 今 = e.timeStamp; if (今 - 前 > 400 || d * 溜 < 0) 溜 = 0; 前 = 今; 溜 += d; const n = Math.trunc(溜 / 50); if (!n) return; 溜 = 0; 拡大(z - Math.sign(n) * .1, e.clientX, e.clientY);
  }, { passive: false, capture: true });
  addEventListener("keydown", e => { if (!(e.ctrlKey || e.metaKey) || e.altKey) return; if (["+", "-", ";", "=", "0"].includes(e.key) || ["NumpadAdd", "NumpadSubtract", "Numpad0"].includes(e.code)) { if (e.key === ";" && !e.shiftKey) return; e.preventDefault(); if ((e.key === "0" || e.code === "Numpad0") && !document.querySelector("dialog[open]")) 拡大(1); } }, true);
  $("ooki").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.moji) return 文字(b.dataset.moji); const B = $("body").getBoundingClientRect(); 拡大(b.dataset.kaku === "0" ? 1 : z + b.dataset.kaku * .1, B.left + B.width / 2, B.top + 60); });
  置く(); 札();
  return { 倍: () => 字[m] * z, 窓(d) {   // 窓を開いたあとに、文字の大きさに合わせて幅と高さの上限を直す
    const k = 字[m], db = d.querySelector(".db"); d.style.width = ""; if (db) db.style.maxHeight = ""; if (k === 1) return; d.style.width = Math.min(parseFloat(getComputedStyle(d).width) * k, innerWidth * .97) + "px"; if (db && k > 1) db.style.maxHeight = (innerHeight * .96 - 50 * k) / k + "px"; } };
})();
