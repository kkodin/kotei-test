/* 作業報告カレンダー＝日報を探す所・書く所への分かれ道（2027-01-01 利用者：入り口を 作業報告カレンダー・作業日報・常用日報 に分ける）
   ・「日報をさがす」：期間・人・現場・言葉で探し、押すとその日報を開く（読むだけ）。同じ日・同じ現場は1行にまとめ、書いた人を並べる。
   ・「＋ 新規日報を書く」：スマホは日報スマホ、PC は 作業日報／常用日報 を選ぶ。ます目を押したときの行き先は link.js の detailUrl（常用の現場＝常用日報、ほか＝作業日報） */
"use strict";
const SG = { 人: "", 現場: "", 言葉: "", から: "", まで: "", L: [], no: 0 };
const sgKey = v => String(v || "").normalize("NFKC").replace(/\s/g, "").toLowerCase();
async function sgRead(say) {   // 期間の日報を [{ k, place, code, sh, 書:[{who,x}], 文, 探 }] に
  const ms = []; for (let m = monthOf(SG.から); m <= monthOf(SG.まで); m = monthOf(dayAdd(m + "-28", 7))) ms.push(m);
  const out = new Map(), add = (k, who, r, doc, 古) => {
    if (k < SG.から || k > SG.まで || !r.行先) return; const pl = plOf(r.行先, r.コード), q = k + "|" + pl.key + "|" + (r.区分 === "夜" ? "夜" : "昼"); if (!out.has(q)) out.set(q, { k, place: pl.label || r.行先, code: r.コード || pl.code || "", sh: r.区分 === "夜" ? "夜" : "昼", 書: [], 文: [], 人: new Set(), 他: new Set(), 探: [] });
    const o = out.get(q), x = { who, k, r }; o.書.push({ who, x, 古 }); o.探.push(...(r.作業行 || []).flatMap(l => [l.予定, l.報告]), r.関連現場 && r.関連現場.名前, r.詳しく && r.詳しく.場所, r.詳しく && r.詳しく.工種); [(r.作業行 || []).map(l => l.報告 || l.予定).filter(Boolean).join("　") || r.作業 || ""].forEach(t => { if (t && !o.文.some(y => sgKey(y) === sgKey(t))) o.文.push(t); });
    [...(r.本人 === false ? [] : [who]), ...(r.人 || []), ...(r.同行 || [])].forEach(n => n && o.人.add(String(n))); (r.外注 || []).forEach(g => { if (g.業者) o.他.add(g.業者 + (g.人数 ? g.人数 + "名" : "")); (g.名前 || []).forEach(n => n && n.名前 && o.人.add(n.名前)); }); (r.機械 || []).forEach(v => o.他.add(typeof v === "string" ? v : v.名前));
  };
  let n = 0; await Promise.all(ms.map(async m => { const docs = await monthDocs(m).catch(() => []); docs.forEach(d => Object.entries(d.日 || {}).forEach(([k, v]) => (v.行 || []).forEach(r => add(k, d.名前, r)))); say(++n, ms.length); }));
  if (SG.から < LINK_FROM) (await jouyouDocs().catch(() => [])).forEach(d => { const s = d.現場 || {}; Object.entries(s.日 || {}).forEach(([k, v]) => { if (k >= LINK_FROM || !v) return; const R = [...(v.下 || []), ...(v.外注 || [])].filter(r => r && r[0]), L = (v.上 || []).filter(r => r && (r[1] || r[4])).map(r => ({ 予定: r[1] || "", 報告: r[4] || "" })); if (!R.length && !L.length) return;
    add(k, v.担当者 || "（記入者なし）", { 行先: s.略称 || s.名前, コード: s.コード, 本人: false, 作業行: L, 人: R.map(r => r[0]), 外注: [...new Set(R.map(r => r[12]).filter(Boolean))].map(c => ({ 業者: c })), 機械: (v.下 || []).filter(r => r && r[5]).map(r => r[5]), 書式: v }, null, true); }); });
  return [...out.values()].sort((a, b) => b.k.localeCompare(a.k) || a.place.localeCompare(b.place, "ja"));
}
function sgDraw() {
  const W = SG.言葉.split(/[\s　]+/).map(sgKey).filter(Boolean), p = sgKey(SG.人), s = sgKey(SG.現場);
  const L = SG.L.filter(o => (!p || [...o.人, ...o.書.map(x => x.who)].some(n => sgKey(n) === p)) && (!s || sgKey(o.place) === s) && W.every(w => sgKey([o.place, o.code, ...o.文, ...o.探, ...o.人, ...o.他, ...o.書.map(x => x.who)].join("|")).includes(w)));
  SG.now = L; $("sgN").textContent = `${L.length}件${L.length > 300 ? "（新しい300件を出しています）" : ""}`;
  $("sgL").innerHTML = L.length ? `<table class="sgt"><tr><th>日</th><th>現場</th><th>作業内容</th><th>人</th><th>書いた人（押すと開く）</th></tr>${L.slice(0, 300).map((o, i) => `<tr><td class="d">${esc(fmtDay(o.k))}<br><small>${o.sh}</small></td><td><b>${esc(o.place)}</b>${formOf(o.place, o.code) === "常用" ? `<span class="jo">常用</span>` : ""}</td><td>${esc(o.文.join(" ／ ").slice(0, 160))}</td><td>${esc([...o.人].join("、"))}${o.他.size ? `<br><small>${esc([...o.他].join("、"))}</small>` : ""}</td><td class="w">${[...new Map(o.書.map((x, j) => [x.who, j])).entries()].map(([w, j]) => `<button type="button" data-sg="${i}" data-j="${j}">${esc(w)}</button>`).join("")}</td></tr>`).join("")}</table>` : `<p class="note">当てはまる日報はありません。期間を広げるか、言葉を短くしてください。</p>`;
}
async function sgRun() {
  const no = ++SG.no; $("sgL").innerHTML = ""; $("sgN").textContent = "読んでいます…"; const L = await sgRead((a, b) => { if (no === SG.no && $("sgN")) $("sgN").textContent = `読んでいます　${a}／${b}か月`; }); if (no !== SG.no || !$("sgN")) return; SG.L = L;
  const P = [...new Set(L.flatMap(o => o.書.map(x => x.who)))].sort((a, b) => a.localeCompare(b, "ja")), S = [...new Set(L.map(o => o.place))].sort((a, b) => a.localeCompare(b, "ja")), opt = (A, v) => `<option value="">すべて</option>` + [...new Set([...(v ? [v] : []), ...A])].map(x => `<option${x === v ? " selected" : ""}>${esc(x)}</option>`).join("");
  $("sgP").innerHTML = opt(P, SG.人); $("sgS").innerHTML = opt(S, SG.現場); sgDraw();
}
function sgOpen() {
  const t = todayKey(); if (!SG.から) { SG.から = dayAdd(t, -92); SG.まで = dayAdd(t, 31); }
  dlg(`<div class="dh"><h2>日報をさがす</h2><button type="button" data-close aria-label="閉じる">×</button></div>
    <div class="sgf"><label>言葉 <input id="sgW" type="search" value="${esc(SG.言葉)}" placeholder="現場・作業・人・会社・機械" lang="ja"></label><label>人 <select id="sgP"></select></label><label>現場 <select id="sgS"></select></label>
    <label>期間 <input id="sgA" type="date" value="${SG.から}"> 〜 <input id="sgB" type="date" value="${SG.まで}"></label><span class="sgq"><button type="button" data-q="0">今月</button><button type="button" data-q="92">3か月</button><button type="button" data-q="366">1年</button></span><b id="sgN" role="status"></b></div><div id="sgL"></div>`, "wide keep sagasu");
  const B = $("dlgBody"); sgRun(); $("sgW").focus();
  B.oninput = e => { if (e.target.id === "sgW") { SG.言葉 = e.target.value; sgDraw(); } };
  B.onchange = e => { const i = e.target.id, v = e.target.value; if (i === "sgP") SG.人 = v; else if (i === "sgS") SG.現場 = v; else if ((i === "sgA" || i === "sgB") && v) { if (i === "sgA") SG.から = v; else SG.まで = v; return sgRun(); } else return; sgDraw(); };
  B.onclick = e => { const q = e.target.closest("[data-q]"), b = e.target.closest("[data-sg]"); if (q) { const n = +q.dataset.q; SG.から = n ? dayAdd(todayKey(), -n) : monthOf(todayKey()) + "-01"; SG.まで = dayAdd(todayKey(), 31); $("sgA").value = SG.から; $("sgB").value = SG.まで; return sgRun(); }
    if (!b) return; const o = SG.now[+b.dataset.sg], x = o.書[+b.dataset.j]; if (x.古) { location.href = detailUrl(o.place, o.code, o.k); return; } if (!reportSite(x.x.r)) { B.oninput = B.onchange = B.onclick = null; } openReport(x.x, x.who); };
}
/* 日報を書く：スマホとPCの分かれ道 */
function kakuOpen() {
  const k = todayKey(); if (phoneView()) { location.href = detailUrl("", "", k); return; }
  dlg(`<div class="dh"><h2>日報を書く</h2><button type="button" data-close aria-label="閉じる">×</button></div><div class="apps"><button type="button" data-go="sagyou"><b>作業日報</b><small>ふだんの現場。今日の予定と報告を書く</small></button><button type="button" data-go="shousai"><b>常用日報</b><small>常用の現場（元請に人と機械を出す工事）。金額の集計もこちら</small></button></div>`);
  $("dlgBody").querySelector(".apps").onclick = e => { const b = e.target.closest("[data-go]"); if (b) HX.go(b.dataset.go, b.dataset.go === "sagyou" ? "?d=" + k : ""); };
}
$("bSagasu").onclick = sgOpen;
$("bAdd").addEventListener("click", e => { if (S.view === "cal") { e.stopImmediatePropagation(); kakuOpen(); } }, true);   // カレンダーの「＋ 新規日報を書く」
