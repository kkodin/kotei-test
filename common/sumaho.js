/* スマホ用の画面の土台（2027-01-02 利用者：全体工程・自社機械もスマホ用に。スマホかPCかは自動で選ぶ。中の内容は共通）
   ・全体工程表・自社機械稼働表の sumaho.js が使う。データの読み書き・直す小窓は、PC の画面（app.js）のものをそのまま使う。ここは見せ方だけ。
   ・操作は日報スマホと同じ：大きいカレンダー、左右スワイプで月、日を押すと窓、選ぶとボタン。
   ・出すとき：スマホ（指で触り、短い辺が600px未満）。?pc＝いつもPCの画面、?sp＝PCでもスマホの画面。
   ・いまはテストの置き場と手元だけ。本番にも出すときは「置」の行を消す。 */
(function () {
  "use strict";
  const q = new URLSearchParams(location.search), 置 = /\/kotei-test\//.test(location.pathname) || /^(localhost|127\.)/.test(location.hostname);
  const phone = () => { try { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600; } catch (e) { return false; } };
  const X = window.HXSP = { on: 置 && !q.has("pc") && (q.has("sp") || phone()) };
  if (!X.on) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), pad = n => String(n).padStart(2, "0"), WD = "日月火水木金土";
  const keyOf = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()), dateOf = k => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)), today = () => keyOf(new Date());
  const monthAdd = (m, n) => keyOf(new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).slice(0, 7), 末 = m => new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
  const jp = k => `${+k.slice(5, 7)}/${+k.slice(8)}（${WD[dateOf(k).getDay()]}）`;
  X.esc = esc; X.jp = jp; X.monthEnd = m => m + "-" + pad(末(m));
  const css = `
body.hxsp { overflow: hidden; } body.hxsp main, body.hxsp .spHide { display: none !important; }
body.hxsp header { flex-wrap: nowrap; padding: 6px 8px; min-height: 54px; box-sizing: border-box; gap: 8px; } body.hxsp header #ver { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } body.hxsp header h1 { min-width: 0; white-space: nowrap; overflow: hidden; }
#spv { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; background: #fff; color: #222; font-family: "BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif; touch-action: pan-y; padding-bottom: env(safe-area-inset-bottom); }
#spv[hidden], #sps[hidden] { display: none; } #spv button, #sps button { font-family: inherit; cursor: pointer; }
.spw { display: flex; gap: 8px; padding: 8px 8px 2px; } .spw select { flex: 1; min-width: 0; font: inherit; font-size: 18px; font-weight: 700; padding: 9px 6px; border: 1px solid #999; border-radius: 8px; background: #fff; color: #222; }
.spw .sg { display: flex; border: 1px solid #1f3a5f; border-radius: 8px; overflow: hidden; flex: none; } .spw .sg button { border: 0; border-radius: 0; background: #fff; color: #1f3a5f; font-size: 15px; font-weight: 700; padding: 0 12px; } .spw .sg .on { background: #1f3a5f; color: #fff; }
.spm { display: flex; align-items: center; gap: 6px; padding: 4px 8px; } .spm b { flex: 1; text-align: center; font-size: 22px; white-space: nowrap; } .spm button { width: 52px; height: 46px; padding: 0; border: 1px solid #ccc; border-radius: 8px; background: #fff; color: #1f3a5f; font-size: 28px; line-height: 1; } .spm .t { width: auto; padding: 0 12px; font-size: 16px; }
.spg { flex: 1 0 auto; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: auto; grid-auto-rows: minmax(84px, 1fr); gap: 1px; padding: 2px; }
.spg > span { text-align: center; font-size: 15px; font-weight: 700; } .spg .su, .spg .su b { color: #c62828; } .spg .sa, .spg .sa b { color: #1565c0; }
.spg button { display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 2px; min-width: 0; overflow: hidden; padding: 2px 1px; border: 1px solid #d5d5d5; border-radius: 4px; background: #fff; color: #222; } .spg button b { font-size: 20px; line-height: 1.25; }
.spg button.rs { background: #eee; } .spg button.td b { background: #1f3a5f; color: #fff; border-radius: 12px; margin: 0 auto; padding: 0 8px; } .spg button.on { border: 2px solid #ec7722; padding: 1px 0; }
.spg em { font-style: normal; font-size: 12px; font-weight: 700; line-height: 1.55; letter-spacing: -.6px; border-radius: 3px; text-align: center; white-space: nowrap; overflow: hidden; } .spg em.n { font-size: 16px; color: #17395c; } .spg em.m { color: #555; }
.sph { padding: 8px 12px; font-size: 14px; color: #555; }
.spl { padding: 0 0 20px; } .spl h4 { margin: 0; padding: 10px 10px 4px; font-size: 17px; display: flex; align-items: center; gap: 8px; background: #eef2f6; } .spl h4 span { flex: 1; min-width: 0; } .spl h4 small { font-weight: 400; font-size: 13px; color: #555; } .spl h4 button { border: 1px solid #1f3a5f; background: #fff; color: #1f3a5f; border-radius: 6px; font-size: 14px; padding: 7px 10px; }
.spl .r { border-bottom: 1px solid #ddd; padding: 5px 4px 6px; } .spl .r > b { display: block; font-size: 15px; padding: 0 4px 3px; } .spl .r > b small { font-weight: 400; color: #555; font-size: 13px; }
.spt { position: relative; height: 26px; background: #fafafa; border: 1px solid #ddd; border-radius: 3px; overflow: hidden; } .spt i { position: absolute; top: 0; bottom: 0; } .spt .w { background: #e9e9e9; } .spt .nw { width: 2px; background: #d50000; z-index: 2; }
.spt .s { top: 2px; bottom: 2px; border-radius: 3px; font-style: normal; font-size: 12px; font-weight: 700; line-height: 22px; padding: 0 2px; box-sizing: border-box; white-space: nowrap; overflow: hidden; z-index: 1; }
.spd { position: sticky; top: 0; z-index: 5; display: flex; background: #fff; border-bottom: 1px solid #999; padding: 0 4px; } .spd span { flex: 1; min-width: 0; text-align: center; font-size: 11px; line-height: 20px; overflow: visible; }
#sps { position: fixed; inset: 0; z-index: 45; background: rgba(0,0,0,.35); display: flex; align-items: flex-end; color: #222; font-family: "BIZ UDPGothic", "Yu Gothic UI", "Meiryo", sans-serif; }
#sps > div { width: 100%; max-height: 90%; min-height: 50%; display: flex; flex-direction: column; background: #fff; border-radius: 14px 14px 0 0; }
.spsh { display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-bottom: 1px solid #ddd; } .spsh b { flex: 1; font-size: 20px; min-width: 0; } .spsh button { min-height: 44px; padding: 0 12px; border-radius: 8px; border: 1px solid #aaa; background: #f3f3f3; color: #222; font-size: 15px; } .spsh .p { background: #ec7722; border-color: #ec7722; color: #fff; font-weight: 700; }
.spsb { overflow-y: auto; flex: 1; padding: 8px 12px calc(20px + env(safe-area-inset-bottom)); -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.spc { width: 100%; display: block; text-align: left; border: 1px solid #ccc; border-left: 6px solid #999; border-radius: 8px; background: #fff; color: #222; padding: 9px 10px; margin: 6px 0; } .spc b { font-size: 17px; } .spc small { display: block; font-size: 14px; color: #444; line-height: 1.5; margin-top: 2px; } .spc.on { border-color: #ec7722; background: #fff8f1; }
.spgr { width: 100%; display: flex; align-items: center; gap: 10px; text-align: left; border: 1px solid #9db0c4; border-radius: 8px; background: #eef2f6; color: #222; padding: 10px; margin: 8px 0 0; min-height: 56px; } .spgr > span { flex: 1; min-width: 0; } .spgr b { font-size: 18px; overflow-wrap: anywhere; } .spgr small { display: block; font-size: 14px; color: #444; line-height: 1.5; margin-top: 2px; } .spgr > i { font-style: normal; font-size: 16px; color: #1f3a5f; flex: none; } .spgr > em { font-style: normal; font-size: 15px; font-weight: 700; flex: none; }
.spgi { margin: 0 0 12px 8px; padding-left: 8px; border-left: 3px solid #9db0c4; }
.spx { font-size: 12px; font-weight: 700; border-radius: 4px; padding: 1px 6px; margin-left: 6px; background: #e6e6e6; color: #333; } .spx.yo { background: #2b3f86; color: #fff; } .spx.hi { background: #fbe0c6; color: #7a3c00; } .spx.ng { background: #c62828; color: #fff; }
.spb { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 5px 12px; margin: 2px 4px 8px; font-size: 16px; } .spb dt { color: #555; } .spb dd { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.spa { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding-bottom: 10px; } .spa button, .spp button { min-height: 50px; border: 1px solid #1f5f9e; border-radius: 8px; background: #fff; color: #17395c; font-size: 16px; font-weight: 700; } .spa .del { border-color: #c62828; color: #c62828; }
#sps details summary { font-size: 16px; font-weight: 700; padding: 13px 2px; } .spp { display: grid; gap: 8px; } .spp button { text-align: left; padding: 8px 12px; } .spp small { font-weight: 400; color: #555; margin-left: 8px; } .spp h5 { margin: 8px 0 0; font-size: 15px; color: #1f3a5f; } .spq { width: 100%; box-sizing: border-box; font: inherit; font-size: 17px; padding: 10px; border: 1px solid #999; border-radius: 8px; margin-bottom: 8px; }
.spu { width: 100%; min-height: 46px; border: 1px solid #999; border-radius: 8px; background: #f3f3f3; color: #222; font-size: 15px; font-weight: 700; margin: 4px 0 8px; }
body.hxsp dialog { box-sizing: border-box; width: 100vw !important; max-width: 100vw !important; min-width: 0 !important; margin-left: 0 !important; margin-right: 0 !important; left: 0 !important; right: 0 !important; } body.hxsp dialog :is(input:not([type=checkbox]):not([type=radio]), select, textarea) { font-size: 16px; max-width: 100%; box-sizing: border-box; }
body.hxsp #dRes .grid { grid-template-columns: 4.6em minmax(0, 1fr); } body.hxsp #dRes .grid > * { min-width: 0; overflow-wrap: anywhere; } body.hxsp #dRes .ck { white-space: normal; } body.hxsp #dRes .grid > :is(select, input:not([type=checkbox]):not([type=radio])) { width: 100%; }
`;
  let A = null, v, s, V = { 月: today().slice(0, 7), 日: today(), 絞: "*", 表: "cal", 選: null, 開: null, 窓: "", 戻: null }, 前 = ["", ""], 止 = 0;
  const el = (tag, id) => { const e = document.createElement(tag); e.id = id; e.hidden = true; return e; };
  const 覚 = () => { try { localStorage.setItem(A.key, JSON.stringify([V.絞, V.表])); } catch (e) { } };
  X.V = V; X.draw = draw; X.close = 閉; X.open = (k, key) => { V.日 = k; V.月 = k.slice(0, 7); V.選 = key || null; V.開 = null; 窓("day"); };
  X.undo = (名, f) => { V.戻 = { 名, f }; };
  /* A＝{ key, 絞り(): [[見出し, [[値, 名前]…]]…], 升(k): { 件, 単, 印: [[字, 背景, 字色]…] }, 行(k): [{ 鍵, 題, 札: [[字, 種]…], 文: [], 色, 欄: [[名, 値]…], 押: [[字, する事, 消す?]…], 組?: { 鍵, 題, 小 } }],   組があると、同じ組の行を1つにまとめ、題を押すと開く
         休(k), 祝(k), 足す名, 足す(k), 表(月): [{ 題, 小, 押, 行: [{ 題, 小, 線: [{ 始, 終, 字, 色, 字色, 鍵 }] }] }], 下(k)?: html, 下押(値, k)? } */
  X.start = function (a) {
    A = a; try { const o = JSON.parse(localStorage.getItem(A.key) || "null"); if (o) { V.絞 = o[0]; V.表 = o[1]; } } catch (e) { }
    if (A.初) V.絞 = A.初;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st); document.body.classList.add("hxsp");
    v = el("div", "spv"); document.querySelector("header").after(v); s = el("div", "sps"); document.body.appendChild(s);
    v.addEventListener("change", e => { if (e.target.id === "spWho") { V.絞 = e.target.value; 覚(); v.scrollTop = 0; draw(); } });
    v.addEventListener("click", e => { const b = e.target.closest("[data-k],[data-m],[data-v],[data-h],[data-day]"); if (!b) return; const d = b.dataset;
      if (d.k) X.open(d.k); else if (d.m) 月(+d.m); else if (d.v) { V.表 = d.v; 覚(); v.scrollTop = 0; draw(); } else if (d.h) A.見出し押(d.h);
      else if (d.day) { const r = b.getBoundingClientRect(), g = e.target.closest("[data-key]"), n = Math.min(末(V.月), Math.max(1, Math.floor((e.clientX - r.left) / r.width * 末(V.月)) + 1)); X.open(V.月 + "-" + pad(n), g && g.dataset.key); } });
    let p = null;   // 左右スワイプ＝月（日報スマホと同じ決まり。画面の端はスマホの「戻る」）
    v.addEventListener("touchstart", e => { p = null; if (e.touches.length !== 1 || e.target.closest("select")) return; const t = e.touches[0]; if (t.clientX < 20 || t.clientX > innerWidth - 20) return; p = { x: t.clientX, y: t.clientY, t: Date.now() }; }, { passive: true });
    v.addEventListener("touchend", e => { const o = p; p = null; if (!o || e.changedTouches.length !== 1) return; const t = e.changedTouches[0], dx = t.clientX - o.x, dy = t.clientY - o.y; if (Math.abs(dx) >= 64 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - o.t <= 800) { 止 = Date.now() + 400; 月(dx < 0 ? 1 : -1); } }, { passive: true });
    v.addEventListener("click", e => { if (Date.now() < 止) { e.preventDefault(); e.stopPropagation(); } }, true);
    s.addEventListener("click", 押); s.addEventListener("input", e => { if (e.target.className !== "spq") return; const t = e.target.value.normalize("NFKC").replace(/\s/g, "").toLowerCase(); s.querySelectorAll(".spp button").forEach(b => { b.hidden = !!t && !b.textContent.normalize("NFKC").replace(/\s/g, "").toLowerCase().includes(t); }); });
    window.addEventListener("popstate", () => { if (V.窓) { V.窓 = ""; s.hidden = true; 前[1] = ""; } });
  };
  function 月(n) { const t = today(); V.月 = n ? monthAdd(V.月, n) : t.slice(0, 7); V.日 = V.月 === t.slice(0, 7) ? t : V.月 + "-01"; draw(); }
  function 窓(w) { if (!V.窓 && !(history.state && history.state.hxsp)) try { history.pushState({ hxsp: 1 }, ""); } catch (e) { } V.窓 = w; 前[1] = ""; draw(); s.querySelector(".spsb").scrollTop = 0; const o = s.querySelector(".spc.on"); if (o) o.scrollIntoView({ block: "nearest" }); }
  function 閉() { if (!V.窓) return; if (history.state && history.state.hxsp) history.back(); V.窓 = ""; s.hidden = true; 前[1] = ""; }
  /* 選ぶ窓：L＝[[見出し, [{ v, 名, 小 }]]]、f(v) */
  X.pick = (題, L, f, 探す) => { V.選ぶ = { 題, L, f, 探す }; 窓("pick"); };
  function 押(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.c) { if (V.窓 === "pick") 窓("day"); else 閉(); return; }
    if (d.add) { A.足す(V.日); return; }
    if (d.p != null) { const f = V.選ぶ.f; f(d.p); return; }
    if (d.u) { const o = V.戻; V.戻 = null; o.f(); draw(); return; }
    if (d.f) { A.下押(d.f, V.日); return; }
    if (d.g) { const R = A.行(V.日).filter(r => r.組 && r.組.鍵 === d.g); if (V.開.delete(d.g)) { if (R.some(r => r.鍵 === V.選)) V.選 = ""; } else { V.開.add(d.g); if (R.length === 1) V.選 = R[0].鍵; } draw(); return; }
    if (d.key) { V.選 = V.選 === d.key ? "" : d.key; draw(); return; }
    if (d.do) { const r = A.行(V.日).find(x => x.鍵 === V.選), a = r && r.押[+d.do - 1]; if (a) a[1](); }
  }
  /* 日の窓の行を並べる。組（現場）があれば1つの見出しにまとめ、押したものだけ開く。1組しか無い日と、選んである行の組は初めから開く */
  function 束(R, f) {
    if (!R[0].組) return R.map(f).join("");
    const G = new Map(); R.forEach(r => { const g = G.get(r.組.鍵); g ? g.push(r) : G.set(r.組.鍵, [r]); });
    V.開 ||= new Set(G.size === 1 ? G.keys() : []); const 選 = R.find(r => r.鍵 === V.選); if (選) V.開.add(選.組.鍵);
    return [...G].map(([k, L]) => { const o = V.開.has(k), g = L[0].組, 札 = [...new Map(L.flatMap(r => r.札).map(x => [x[0], x])).values()], 題 = [...new Set(L.map(r => r.題))];
      return `<button type="button" class="spgr" data-g="${esc(k)}" aria-expanded="${o}"><i>${o ? "▼" : "▶"}</i><span><b>${esc(g.題)}</b>${札.map(x => `<span class="spx ${x[1]}">${esc(x[0])}</span>`).join("")}${g.小 ? `<small>${esc(g.小)}</small>` : ""}${o ? "" : `<small>${esc(題.slice(0, 3).join("、") + (題.length > 3 ? ` ほか${題.length - 3}` : ""))}</small>`}</span><em>${L.length}件</em></button>${o ? `<div class="spgi">${L.map(f).join("")}</div>` : ""}`; }).join("");
  }
  function draw() {
    if (!A) return; const L = A.絞り(); if (!L.some(g => g[1].some(x => x[0] === V.絞))) V.絞 = "*";
    const m = V.月, n = 末(m), t = today(), 曜 = k => { const w = dateOf(k).getDay(); return w === 0 || A.祝(k) ? "su" : w === 6 ? "sa" : ""; }; let h = `<div class="spw"><select id="spWho" aria-label="見るもの">${L.map(([g, a]) => { const o = a.map(([x, y]) => `<option value="${esc(x)}" ${x === V.絞 ? "selected" : ""}>${esc(y)}</option>`).join(""); return g ? `<optgroup label="${esc(g)}">${o}</optgroup>` : o; }).join("")}</select><div class="sg"><button type="button" data-v="cal" class="${V.表 === "cal" ? "on" : ""}">暦</button><button type="button" data-v="tab" class="${V.表 === "cal" ? "" : "on"}">表</button></div></div>
<div class="spm"><button type="button" data-m="-1" aria-label="前の月">‹</button><b>${+m.slice(0, 4)}年${+m.slice(5)}月</b><button type="button" data-m="1" aria-label="次の月">›</button><button type="button" data-m="0" class="t">今日</button></div>`;
    if (V.表 === "cal") {
      const D = Array(dateOf(m + "-01").getDay()).fill(""); for (let i = 1; i <= n; i++) D.push(m + "-" + pad(i)); while (D.length % 7) D.push("");
      h += `<div class="spg">${[...WD].map((w, i) => `<span class="${i === 0 ? "su" : i === 6 ? "sa" : ""}">${w}</span>`).join("")}${D.map(k => { if (!k) return "<i></i>"; const c = A.升(k), P = c.印; return `<button type="button" data-k="${k}" aria-label="${jp(k)}${A.祝(k) ? " " + esc(A.祝(k)) : ""} ${c.件}${c.単}" class="${[曜(k), k === t ? "td" : "", k === V.日 ? "on" : "", A.休(k) ? "rs" : ""].join(" ")}"><b>${+k.slice(8)}</b>${P ? P.slice(0, P.length > 3 ? 2 : 3).map(x => `<em style="background:${x[1]};color:${x[2]}">${esc(x[0])}</em>`).join("") + (P.length > 3 ? `<em class="m">ほか${P.length - 2}</em>` : "") : c.件 ? `<em class="n">${c.件}${c.単}</em>` : ""}</button>`; }).join("")}</div>`;
    } else {
      const G = A.表(m), 日 = Array.from({ length: n }, (_, i) => m + "-" + pad(i + 1)), 休 = 日.map((k, i) => 曜(k) === "su" || A.休(k) ? `<i class="w" style="left:${i / n * 100}%;width:${100 / n}%"></i>` : "").join("") + (t.slice(0, 7) === m ? `<i class="nw" style="left:${(+t.slice(8) - .5) / n * 100}%"></i>` : "");
      const 線 = x => `<i class="s" data-key="${esc(x.鍵)}" style="left:${(+x.始.slice(8) - 1) / n * 100}%;width:${(+x.終.slice(8) - +x.始.slice(8) + 1) / n * 100}%;background:${x.色};color:${x.字色}">${esc(x.字)}</i>`;
      h += `<div class="spl"><div class="spd">${日.map((k, i) => `<span class="${曜(k)}">${i === 0 || (i + 1) % 5 === 0 && i < 30 ? i + 1 : ""}</span>`).join("")}</div>${G.length ? G.map(g => `<h4><span>${esc(g.題)} <small>${esc(g.小 || "")}</small></span>${g.押 ? `<button type="button" data-h="${esc(g.押[1])}">${esc(g.押[0])}</button>` : ""}</h4>${g.行.map(r => `<div class="r"><b>${esc(r.題)} <small>${esc(r.小 || "")}</small></b><div class="spt" data-day="1">${休}${r.線.map(線).join("")}</div></div>`).join("") || '<div class="sph">この月の予定はありません。</div>'}`).join("") : '<div class="sph">この月の予定はありません。</div>'}</div>`;
    }
    v.hidden = false; if (h !== 前[0] && document.activeElement?.id !== "spWho" || h !== 前[0] && !v.innerHTML) { const y = v.scrollTop; v.innerHTML = h; 前[0] = h; v.scrollTop = y; } else if (h !== 前[0]) { document.activeElement.blur(); v.innerHTML = h; 前[0] = h; }
    if (!V.窓) { s.hidden = true; return; }
    let 題, 中, 足 = "";
    if (V.窓 === "pick") { const P = V.選ぶ; 題 = P.題; 中 = `${P.探す ? `<input class="spq" type="search" placeholder="名前で絞る" aria-label="名前で絞る">` : ""}<div class="spp">${P.L.filter(g => g[1].length).map(g => (g[0] ? `<h5>${esc(g[0])}</h5>` : "") + g[1].map(x => `<button type="button" data-p="${esc(x.v)}">${esc(x.名)}<small>${esc(x.小 || "")}</small></button>`).join("")).join("")}</div>`; }
    else {
      const k = V.日, R = A.行(k); if (V.選 == null && R.length === 1) V.選 = R[0].鍵;
      題 = jp(k) + (A.祝(k) ? " " + A.祝(k) : ""); 足 = `<button type="button" class="p" data-add="1">${esc(A.足す名)}</button>`;
      中 = (V.戻 ? `<button type="button" class="spu" data-u="1">↩ 削除した「${esc(V.戻.名)}」を元に戻す</button>` : "") + (A.休(k) ? '<div class="sph">会社の休みの日です。</div>' : "") + (R.length ? 束(R, r => { const on = r.鍵 === V.選; return `<button type="button" class="spc ${on ? "on" : ""}" data-key="${esc(r.鍵)}" aria-expanded="${on}" style="border-left-color:${r.色}"><b>${esc(r.題)}</b>${r.札.map(x => `<span class="spx ${x[1]}">${esc(x[0])}</span>`).join("")}${r.文.filter(Boolean).map(x => `<small>${esc(x)}</small>`).join("")}</button>${on ? `<dl class="spb">${r.欄.filter(x => x[1] !== "" && x[1] != null).map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join("")}</dl><div class="spa">${r.押.map((a, i) => `<button type="button" class="${a[2] ? "del" : ""}" data-do="${i + 1}">${esc(a[0])}</button>`).join("")}</div>` : ""}`; }) : '<div class="sph">この日の予定はありません。</div>') + (A.下 ? A.下(k) : "");
    }
    s.hidden = false; const w = `<div role="dialog" aria-label="${esc(題)}"><div class="spsh"><b>${esc(題)}</b>${足}<button type="button" data-c="1">${V.窓 === "pick" ? "戻る" : "閉じる"}</button></div><div class="spsb">${中}</div></div>`;
    if (w === 前[1]) return; const B = s.querySelector(".spsb"), y = B ? B.scrollTop : 0, 開 = [...s.querySelectorAll("details")].map(x => x.open); s.innerHTML = w; 前[1] = w; s.querySelectorAll("details").forEach((x, i) => { if (開[i]) x.open = true; }); s.querySelector(".spsb").scrollTop = y;
  }
  /* 続いた日をまとめて [始, 終] にする。その月の分だけ */
  X.runs = (from, to, m, f) => { const out = [], a = from > m + "-01" ? from : m + "-01", z = to < X.monthEnd(m) ? to : X.monthEnd(m); let b = null, e = null; for (let i = +a.slice(8); a <= z && i <= +z.slice(8); i++) { const k = m + "-" + pad(i); if (f(k)) { b ||= k; e = k; } else if (b) { out.push([b, e]); b = null; } } if (b) out.push([b, e]); return out; };
})();
