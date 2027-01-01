/* テスト版を開いているときは、名前に必ず「(テスト)」を出す（2027-01-02 利用者の指示）
   ・左上のアプリの名前と、ブラウザのタブの名前に付ける。画面がタブの名前を書き替えても、付け直す。
   ・本番では何もしない。テスト版かどうかは、設定の HX_CONFIG.test か、置き場の名前（kotei-test）で見分ける。
   ・appmenu.js と apps.js が自動で読む。どちらも読まない画面には、このファイルの <script> を1行置く。 */
(function () {
  "use strict";
  if (window.__hxTestMark) return; window.__hxTestMark = true;
  const src = document.currentScript && document.currentScript.src || location.href, 印 = "(テスト)", 有 = s => /[（(]テスト[)）]/.test(s);
  function start() {
    if (!(window.HX_CONFIG && window.HX_CONFIG.test) && !/\/kotei-test\//.test(src)) return;
    const st = document.createElement("style");
    st.textContent = `.appTitle[data-hxtest]::after { content: "${印} ▾"; font-size: 1em; opacity: 1; } [data-hxtest]:not(.appTitle)::after { content: "${印}"; } @media (max-width: 759px) { .appTitle[data-hxtest] { flex-direction: column; gap: 0; line-height: 1.15; } .appTitle[data-hxtest]::after { font-size: 11px; } }`;
    document.head.appendChild(st);
    const L = [...document.querySelectorAll("[data-appmenu]")], one = document.querySelector("header .ttl, header h1, header b");
    (L.length ? L : one ? [one] : []).forEach(e => { if (!有(e.textContent)) e.setAttribute("data-hxtest", ""); });
    const t = () => { if (!有(document.title)) document.title += 印; }; t();
    new MutationObserver(t).observe(document.head, { childList: true, subtree: true, characterData: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
