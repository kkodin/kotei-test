/* 現場を選ぶ窓（2027-01-02 利用者の指示：ほかのアプリの絞り込みと同じ仕組み・終わった現場の判断・担当者別）。
   期・地域・元請のボタンと名前の検索は、常用日報の「現場名を選ぶ」と同じ。担当者は工程表（無ければ現場一覧）の担当。
   終わった現場＝工程表で「完了」、または工期の終わりが、書いている日より前。ただし、その日の前30日〜後60日に日報か配置表で動いている現場は、終わったとみない。
   マスターで「完了」にした現場は、動いていても終わったとみる。「削除」にした現場は出さない（2027-01-02）。
   工程表にも現場一覧にも無い現場は、その間に動いていなければ終わったとみる。終わった現場は「終わった現場も出す」で出る。
   元の選ぶ欄（select）はそのまま残し、選んだ値を入れて change を知らせるだけなので、選んだあとの動きは前と同じ */
/* 社名が変わった元請を1つの名前にまとめる（2027-01-02 利用者の指示）。一覧に「新しい社名 (旧 前の社名)」があれば、「新しい社名」「新しい社名(ほかの書き方)」「前の社名」も同じ会社とみて、その名前にそろえる。
   元のデータは変えない。もとの直しは 01_マスタ抽出 の 元請の名寄せ.csv。同じものを 作業日報Vr000 と 常用日報Vr002 に置く */
function 元請正を作る(名々) {
  const 形 = v => String(v ?? "").normalize("NFKC").replace(/\s/g, ""), 裸 = k => k.replace(/\((株|有|同)\)|株式会社|有限会社|合同会社/g, ""), M = new Map(), 入 = (k, v) => { if (k) M.set(k, M.has(k) && 形(M.get(k)) !== 形(v) ? null : M.get(k) || v); };
  名々.forEach(v => { const q = /^(.+)\(旧([^()]+)\)$/.exec(形(v)); if (q) { 入(裸(q[1]), v); 入(裸(q[2]), v); } });
  return v => (v && M.get(裸(形(v).replace(/\((?!株\)|有\)|同\))[^()]*\)$/, "")))) || v;
}
/* 表記ゆれの警告（2027-01-02 利用者の指示）。自分が書いている日の、業者名・リース会社・現場名・施工箇所を見る。直すのは、押したときに、その日の自分の日報だけ */
const YURE = (() => {
  const 先現 = n => [...DB.現場, ...DB.他現場].find(s => HX.normName(s.名前) === HX.normName(n));
  function さがす() {
    const 揺 = OD.揺; if (!揺 || !DB.ready || DB.view !== "f" || !KAKU.can() || !V || V.本) return []; const L = [], 見 = (種, 元) => { const 先 = 元 && 揺[種](元); if (先) L.push({ 種, 元, 先 }); };
    V.班.forEach(g => { if (g.参) return; g.人.forEach(p => 見("業者", p.会社)); g.機.forEach(m => 見("業者", m.所有)); if (g.現場) { const n = siteOf(g.現場).名前, 先 = 揺.現場(n); if (先 && 先現(先)) L.push({ 種: "現場", 元: n, 先 }); } 見("現場", String(g.場所 || "").trim()); }); return L;
  }
  function 直す(L) {
    mark(); L.forEach(({ 種, 元, 先 }) => V.班.forEach(g => { if (g.参) return;
      if (種 === "業者") { g.人.forEach(p => { if (p.会社 === 元) p.会社 = 先; }); g.機.forEach(m => { if (m.所有 === 元) m.所有 = 先; }); if (g.区 && g.区[元]) { g.区[先] ||= g.区[元]; delete g.区[元]; } g.人 = norm(g.人, g); }
      else { const s = 先現(先); if (s && g.現場 && siteOf(g.現場).名前 === 元) g.現場 = s.id; if (String(g.場所 || "").trim() === 元) g.場所 = 先; } }));
    save(); render(); toast("正しい名前に直しました（Ctrl+Z で戻せます）");
  }
  HX.yureWatch(さがす, 直す); return { さがす, 直す };
})();
const GENBA = (() => {
  const nk = v => YOTEI.nk(v), 仮 = s => nk(s).toLowerCase().replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)), 未 = "未設定";
  const KEY = [["担", "担当者"], ["期", "期"], ["域", "地域"], ["元", "元請"]];
  let T = null, L = [], F = {}, at = -1, 開時 = 0, 広 = localStorage.getItem("sagyou_gbhiro") === "1";   // 広＝期・地域・元請のボタンを出しておく（この端末で覚える）
  const 合 = (M, s, ns) => M.find(x => ns(x).some(n => n && nk(n) === nk(s.名前))) || (s.コード && M.find(x => x.コード && String(x.コード) === String(s.コード))) || null;
  function 人(t) {   // 担当は名字だけのことがある。名簿で1人に決まれば、その人の名前にそろえる
    const q = nk(t); if (!q) return 未; const N = OD.名簿 || [], h = N.filter(n => nk(n) === q); if (h.length) return h[0]; const a = N.filter(n => nk(n).startsWith(q)); return a.length === 1 ? a[0] : String(t).trim();
  }
  function 動き() {   // 現場ごとの、日報か配置表で動いていた日（書いている日の前30日〜後60日）と、自分が最近行った日
    const m = new Map(), a = addDay(DB.day, -30), b = addDay(DB.day, 60), 見 = (id, k, 私) => { if (!id) return; const x = m.get(id) || { 近: false, 後: "", 私: "" }; if (k >= a && k <= b) x.近 = true; if (k <= DB.day && k > x.後) x.後 = k; if (私 && k >= a && k <= DB.day && k > x.私) x.私 = k; m.set(id, x); };
    Object.entries(DB.日報).forEach(([w, D]) => Object.entries(D).forEach(([k, d]) => d.班.forEach(g => 見(g.現場, k, w === DB.me))));
    Object.entries(DB.配 || {}).forEach(([k, d]) => (d.場 || []).forEach(r => { const 私 = r.人.includes(DB.me) || (r.行 && nk(r.担) === nk(DB.me)); if (r.人.length || r.行) 見(r.id, k, 私); })); return m;
  }
  function 集める(sel) {
    const 動 = 動き(), S = YOTEI.S.K.sites || [];
    return [...sel.options].filter(o => o.value && (o.value === sel.value || siteOf(o.value).名前 !== "（現場なし）" && OD.現場印(siteOf(o.value)) !== "削除")).map(o => { const s = siteOf(o.value), m = 合(OD.現場一覧 || [], s, x => [x.名前, x.略称, x.正式名]) || {}, k = 合(S, s, x => [x.略称, x.名前]) || {}, d = 動.get(s.id) || {}, 至 = k.工期至 || m.工期至 || "", 事 = 事務(s.名前);
      return { id: o.value, 名: s.名前, コ: s.コード || m.コード || k.コード || "", 担: 人(k.担当 || m.担当), 期: m.期 ? m.期 + "期" : 未, 域: m.地域 || 未, 元: OD.元請正(s.元請 || m.元請) || 未, 至, 事, 後: d.後 || "", 私: d.私 || "",
        終: OD.現場印(s) === "完了" || !事 && !d.近 && (k.完了 || (至 ? 至 < DB.day : !m.名前 && !k.名前)), 字: 仮([s.名前, s.コード, m.名前, m.正式名, m.元請, s.元請, m.地域, m.場所, k.工事名, k.住所, k.担当, m.担当].filter(Boolean).join("|")) }; })
      .sort((a, b) => b.事 - a.事 || a.終 - b.終 || b.後.localeCompare(a.後) || a.名.localeCompare(b.名, "ja", { numeric: true }));
  }
  /* 現場コードの無い現場は要確認（2027-01-02 利用者の指示。本社・機材センター・休みは除く）。名前の打ち間違いか、現場一覧に載っていない現場 */
  const 要 = x => !x.事 && !x.コ;
  const 通 = (x, 除) => (F.終 || !x.終) && KEY.every(([k]) => k === 除 || !F[k] || x[k] === F[k]) && String(F.字 || "").split(/\s+/).filter(Boolean).every(w => x.字.includes(仮(w)));
  function 札(x) {
    const 日 = k => `${+k.slice(5, 7)}/${+k.slice(8)}`, 副 = [x.コ || (要(x) && "現場コードなし"), x.担 !== 未 && "担当 " + x.担, x.元 !== 未 && x.元, x.域 !== 未 && x.域, x.後 && "最近 " + (x.後.slice(0, 4) === DB.day.slice(0, 4) ? "" : x.後.slice(0, 4) + "/") + 日(x.後)].filter(Boolean).join("・");
    return `<button type="button" class="gbX${x.終 ? " owa" : ""}${要(x) ? " you" : ""}" data-gbx="${esc(x.id)}" aria-pressed="${x.id === T.value}"><b>${esc(x.名)}${x.終 ? "<i>終わった現場</i>" : ""}${要(x) ? "<i>要確認</i>" : ""}</b><small>${esc(副)}</small></button>`;
  }
  function 描(頭 = true) {
    const 行 = KEY.map(([k, t]) => { const n = new Map(); L.filter(x => !x.事 && 通(x, k)).forEach(x => n.set(x[k], (n.get(x[k]) || 0) + 1)); if (F[k] && !n.has(F[k])) n.set(F[k], 0); const V0 = [...n.keys()].filter(v => k !== "担" || !OD.去(v, DB.day.slice(0, 7))).sort((a, b) => (a === 未) - (b === 未) || (k === "担" && (b === DB.me) - (a === DB.me)) || a.localeCompare(b, "ja", { numeric: true }));
      return `<div class="gbR" role="group" aria-label="${t}"><span>${t}</span><div><button type="button" data-gbk="${k}" data-gbv="" aria-pressed="${!F[k]}">すべて</button>${V0.map(v => `<button type="button" data-gbk="${k}" data-gbv="${esc(v)}" aria-pressed="${F[k] === v}">${esc(k === "担" && v === DB.me ? v + "（自分）" : v)}<small>${n.get(v)}</small></button>`).join("")}</div></div>`; }), 中 = KEY.slice(1).filter(([k]) => F[k]).map(([k]) => F[k]);
    $("gbF").innerHTML = 行[0] + `<button type="button" class="sub gbH" id="gbH" aria-expanded="${広}">${広 ? "▼" : "▶"} 期・地域・元請で絞る${中.length ? "：" + esc(中.join("・")) : ""}</button>` + (広 ? 行.slice(1).join("") : "");
    const X = L.filter(x => 通(x)), 絞 = KEY.some(([k]) => F[k]) || (F.字 || "").trim(), 私 = 絞 ? [] : X.filter(x => x.私 && !x.事).sort((a, b) => b.私.localeCompare(a.私)).slice(0, 6), 残 = X.filter(x => !私.includes(x) && (!絞 || !x.事 || (F.字 || "").trim())), 終 = L.filter(x => x.終).length;
    const 束 = (t, A) => A.length ? `<h3>${t}</h3><div class="gbG">${A.map(札).join("")}</div>` : "";
    $("gbL").innerHTML = 束(`${esc(DB.me)} さんが最近行った現場`, 私) + 束(私.length ? "ほかの現場" : "現場", 残.filter(x => !要(x))) + 束("要確認（現場コードがありません。名前の打ち間違いか、現場一覧に無い現場です）", 残.filter(要)) || `<p class="note">合う現場がありません。絞り込みを変えるか、「終わった現場も出す」に印を付けてください。</p>`;
    $("gbN").textContent = `${私.length + 残.length}件`; $("gbE").checked = !!F.終; $("gbEt").textContent = `終わった現場も出す（${終}件）`; $("gbC").disabled = !絞; at = -1; if (頭) $("gbL").scrollTop = 0; if ((F.字 || "").trim()) 当てる(0);
  }
  function 当てる(i) { const B = [...$("gbL").querySelectorAll("[data-gbx]")]; B.forEach(b => b.classList.remove("on")); at = Math.max(-1, Math.min(i, B.length - 1)); if (B[at]) { B[at].classList.add("on"); B[at].scrollIntoView({ block: "nearest" }); } }
  function 開く(sel) {
    if (!sel || sel.disabled || $("dGen").open) return; T = sel; F = {}; L = 集める(sel); $("gbQ").value = ""; $("gbK").hidden = !(sel.value && sel.querySelector('option[value=""]')); 描(); openDlg($("dGen")); 開時 = performance.now(); if (matchMedia("(pointer:fine)").matches) $("gbQ").focus(); else $("gbQ").blur();
  }
  function 決める(v) {
    const s = T, el = s.closest("tbody.han"), g = el ? +el.dataset.g : -1; $("dGen").close(); if (!s.isConnected) return toast("日報が変わったので、もう一度選んでください"); if (s.value !== v) { s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); } if (g >= 0 && XL.鼠) XL.選ぶ(g, 0, 0);
  }
  $("dGen").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || performance.now() - 開時 < 450) return; const d = b.dataset;   // 欄を続けて2回押したとき、2回目で窓の中の現場を選ばない
    if (d.gbx !== undefined) return 決める(d.gbx); if (b.id === "gbK") return 決める(""); if (b.id === "gbH") { 広 = !広; localStorage.setItem("sagyou_gbhiro", 広 ? "1" : ""); 描(false); return $("gbH").focus(); } if (b.id === "gbC") { F = { 終: F.終 }; $("gbQ").value = ""; return 描(); }
    if (d.gbk) { F[d.gbk] = F[d.gbk] === d.gbv ? "" : d.gbv; 描(); [...$("gbF").querySelectorAll("button")].find(x => x.dataset.gbk === d.gbk && x.dataset.gbv === (F[d.gbk] || ""))?.focus({ preventScroll: true }); } });
  $("gbE").addEventListener("change", e => { F.終 = e.target.checked; 描(); });
  $("gbQ").addEventListener("input", e => { F.字 = e.target.value; 描(); });
  $("gbQ").addEventListener("keydown", e => { if (e.isComposing || e.keyCode === 229) return; if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); 当てる(at + (e.key === "ArrowDown" ? 1 : -1)); } else if (e.key === "Enter") { e.preventDefault(); const b = $("gbL").querySelector(".gbX.on"); if (b) 決める(b.dataset.gbx); } });
  /* 選ぶ欄を押したら、元の一覧のかわりに窓を出す。欄の上に重ねた .gbO が受ける（iPad でも元の一覧が出ない）。現場がもう入っている欄は、マウスなら1回で選ぶだけ・2回で開く（ほかのマスと同じ） */
  document.addEventListener("click", e => { const o = e.target.closest?.(".gbO"); if (!o) return; e.preventDefault(); const s = o.parentElement.querySelector("select"); if (!s.closest(".nis") || !s.value || !XL.鼠) 開く(s); });
  document.addEventListener("keydown", e => { const t = e.target; if (!t.matches?.("#sid,#piG,[data-ks]") || e.ctrlKey || e.metaKey || e.isComposing) return; if (e.key === "Enter" || e.key === " " || e.key === "F4" || /^Arrow(Up|Down)$/.test(e.key) || e.key.length === 1) { e.preventDefault(); 開く(t); } });
  return { 開く };
})();
