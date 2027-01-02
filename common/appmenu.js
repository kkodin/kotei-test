/* アプリのタイトルから切り替える（2026-11-17 ユーザー：帯にボタンが多いと使いにくい。左上のタイトルを押すとプルダウンが出て、
   各アプリのタイトルを押すと同じ窓でそのアプリへ移る）。共通の部品の外のアプリ（全体工程表・自社機械稼働表・工事部会資料・配置表）も使えるよう、これだけで動く。
   使い方：<button type="button" class="appTitle" data-appmenu>作業報告カレンダー</button> を帯の左上に置き、このファイルを読む。
   ・アドレスは置き場のいちばん上から数える（このファイルの場所 common/ の1つ上）。試し（?demo）は引き継ぐ。
   ・プルダウンは、何も選ばずに外を押した・ほかのウィンドウへ移ったときに閉じる（フォームの共通ルール 5）。Esc でも閉じる。 */
(function () {
  "use strict";
  const me = document.currentScript && document.currentScript.src;
  const ROOT = me ? new URL("../", me).href : new URL("/", location.href).href;
  // ヒントをポインターに隠れない所に出す部品（common/tip.js。2026-11-18 ユーザー：どのアプリも同じに）
  if (me && !window.__hxTip) { const s = document.createElement("script"); s.src = new URL("tip.js", me).href; document.head.appendChild(s); }
  // テスト版では名前に「(テスト)」を出す（common/test-mark.js。2027-01-02 利用者）
  if (me && !window.__hxTestMark) { const s = document.createElement("script"); s.src = new URL("test-mark.js", me).href; document.head.appendChild(s); }
  const isTest = () => !!(window.HX_CONFIG && window.HX_CONFIG.test) || /\/kotei-test\//.test(ROOT);   // 全体工程表などは HX_CONFIG を読まないので、置き場の名前でも見分ける
  const APPS = [
    { name: "作業報告カレンダー", path: "nippou/", note: "工事日報（1週間の表・人別・現場別）" },
    { name: "作業日報", path: "nippou/shousai/", note: "詳細日報（作業日報の用紙・集計）" },
    { name: "全体工程表", path: "", note: "現場ごとの工程" },
    { name: "自社機械稼働表", path: "kikai/", note: "機械の予定・稼働" },
    // 2026-11-18 ユーザー：工事部会資料はプルダウンに出さず、代わりに配置表（閲覧のみ）を置く
    { name: "配置表（閲覧のみ）", path: "haichi/", note: "人の配置（見るだけ）" },
    // 2026-11-18 ユーザー：マスターを直す仕組みもここから開く。社員は名簿の人しか選べないので、新しい人はここで足す
    { name: "名簿（人のマスター）", path: "meibo/", note: "人を確かめる・直す・足す・退職" },
    { name: "マスター（現場・外注・機械ほか）", path: "master/", note: "現場・外注・機械・元請・工種・材料を直す・足す・外す" }   // 2026-12-04 本番へ
  ];
  APPS.push({ name: "日報スマホ", path: "sp-nippou/", note: "スマホで日報を閲覧・入力" });
  /* 2027-01-01 利用者：日報を 作業報告カレンダー・作業日報・常用日報 の3つの入り口に分ける（まずテストの置き場だけ。HX_CONFIG.test）。
     本番でもこの形にするときは、上の APPS を書き替えてこの切り替えを消す */
  const MITTSU = [
    { name: "作業報告カレンダー", path: "nippou/", note: "日報を探す・スマホとPCの入力の入り口" },
    { name: "作業日報", path: "sagyou/", note: "毎日の予定と報告を書く・人員の集計" },
    { name: "常用日報", path: "nippou/shousai/", note: "常用の現場の日報・金額の集計" }
  ];
  let changed = false;
  /* 2027-01-02 利用者：スマホかPCかを見分けて、出すものを自動で選ぶ（まずテストの置き場だけ）。スマホでは、スマホ用の画面がある4つを上に並べる。
     ?sp＝PCでスマホの画面を見ているとき。ほかのアプリへ移ってもそのまま */
  const Q = new URLSearchParams(location.search), SP = Q.has("sp"), isSp = () => SP || (() => { try { return !Q.has("pc") && matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } })();
  function mittsu() {
    if (changed || !isTest()) return; changed = true; APPS.splice(0, 2, ...MITTSU); const of = p => APPS.find(a => a.path === p), 日 = of("sp-nippou/");
    if (!isSp()) { Object.assign(日, { name: "スマホの画面を見る", note: "スマホで開いたときの画面をPCで確かめる", q: "sp=1" }); return; }
    const L = [{ name: "作業日報", path: "sp-nippou/", note: "毎日の日報を見る・書く" }, { name: "常用日報", path: "sp-nippou/", q: "jou=1", note: "常用の現場の日報を見る・書く" }, of(""), of("kikai/"), of("nippou/"), ...APPS.filter(a => !["sp-nippou/", "sagyou/", "nippou/shousai/", "nippou/", "", "kikai/"].includes(a.path))];
    APPS.splice(0, APPS.length, ...L);
  }
  const demo = new URLSearchParams(location.search).has("demo");
  const urlOf = a => { const q = [demo && "demo", a.q, SP && a.q !== "sp=1" && "sp=1"].filter(Boolean).join("&"); return new URL(a.path + (q ? "?" + q : ""), ROOT).href; };
  // いまのアプリ：アドレスがいちばん長く当てはまるもの（nippou/shousai/ は nippou/ より先）
  const here = () => { mittsu(); const p = location.href.split(/[?#]/)[0]; return APPS.filter(a => p.startsWith(new URL(a.path, ROOT).href)).sort((a, b) => b.path.length - a.path.length || (Q.has("jou") ? !!b.q - !!a.q : 0))[0] || null; };
  const css = `
.appTitle { font: inherit; font-weight: bold; color: inherit; background: transparent; border: 1px solid rgba(255,255,255,.45); border-radius: 6px; padding: 2px 10px; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; }
.appTitle::after { content: "▾"; font-size: .8em; opacity: .85; }
.appTitle:hover { background: rgba(255,255,255,.15); }
.appMenuBox { position: fixed; z-index: 2147483000; background: #fff; color: #1d2321; border: 1px solid #b7c0c8; border-radius: 8px; box-shadow: 0 8px 28px rgba(0,0,0,.25); padding: 4px; min-width: 240px; font-family: "BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif; }
.appMenuBox a { display: block; padding: 8px 12px; border-radius: 6px; color: #1d2321; text-decoration: none; }
.appMenuBox a b { display: block; font-size: 15px; }
.appMenuBox a small { color: #6b7480; font-size: 12px; }
.appMenuBox a:hover, .appMenuBox a:focus { background: #e8eef5; outline: none; }
.appMenuBox a.cur { background: #1f3a5f; color: #fff; pointer-events: none; }
.appMenuBox a.cur small { color: #d6e0ea; }
@media print { .appTitle::after { display: none; } .appMenuBox { display: none !important; } }`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  let box = null, from = null;
  function close() { if (box) { box.remove(); box = null; } if (from) from.setAttribute("aria-expanded", "false"); from = null; }
  function open(btn) {
    close(); from = btn; btn.setAttribute("aria-expanded", "true");
    const cur = here();
    box = document.createElement("div"); box.className = "appMenuBox"; box.setAttribute("role", "menu");
    box.innerHTML = APPS.map(a => `<a role="menuitem" href="${urlOf(a)}" class="${cur === a ? "cur" : ""}"><b>${a.name}${isTest() ? "(テスト)" : ""}</b><small>${a.note}</small></a>`).join("");
    // 開いている窓（モーダルの dialog）の中で押したときは、その中に出す（外は押せないため）
    (btn.closest("dialog[open]") || document.body).appendChild(box);
    const r = btn.getBoundingClientRect();
    box.style.left = Math.max(4, Math.min(r.left, innerWidth - box.offsetWidth - 4)) + "px";
    box.style.top = Math.min(r.bottom + 4, innerHeight - box.offsetHeight - 4) + "px";
    const f = box.querySelector("a:not(.cur)"); if (f) f.focus({ preventScroll: true });
  }
  document.addEventListener("click", async e => {
    // 移る前にしておくこと（作業日報：入力中の欄を確定して共有してから）：window.appMenuBefore = async () => { … }
    const a = e.target.closest(".appMenuBox a");
    if (a && typeof window.appMenuBefore === "function") { e.preventDefault(); const to = a.href; close(); try { await window.appMenuBefore(); } catch (err) { } location.href = to; return; }
    const b = e.target.closest("[data-appmenu]");
    if (b) { e.preventDefault(); if (box && from === b) close(); else open(b); }
  });
  document.addEventListener("pointerdown", e => { if (box && !box.contains(e.target) && !e.target.closest("[data-appmenu]")) close(); }, true);
  window.addEventListener("blur", close);
  document.addEventListener("visibilitychange", () => { if (document.hidden) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && box) { close(); e.stopPropagation(); } }, true);
  window.addEventListener("resize", close);
})();
