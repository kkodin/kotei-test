"use strict";
/* 日報を日ごとにコピーする・消す、時刻の予定を足す（2027-01-02 利用者の指示）。
   コピー：カレンダーを2つ並べ、左で元の日（1日）、右で貼り付け先（何日でも）を選ぶ。元の日に現場がいくつもあれば、写す現場を選べる。
   消す：カレンダーで日を選び（何日でも）、現場がいくつもある日は、消す現場と残す現場を選べる。取り込み済みの日報は、元の記録は消えない（onedrive.js の 直し）。常用日報の用紙で書いた分は、常用日報の画面で消す。
   どちらも自分の日報だけ。終わったあと、上の帯の「取り消す」で戻せる。
   時刻の予定：終日の作業とは別に、15:00〜16:00 のような用事を1つの作業として足す（行.用事）。人数・人工には数えない。 */
const HI = (() => {
  let C = null, X = null;
  const 今日 = () => new Date().toLocaleDateString("sv"), 写 = o => JSON.parse(JSON.stringify(o)), 有日 = () => 自日();
  function 中(f) { const at = [DB.day, V]; try { return f(); } finally { DB.day = at[0]; KAKU.open(at[0]); V = at[1]; } }   // ほかの日を読んでも、いま開いている日の打ちかけはそのまま
  const 班 = k => 中(() => { DB.day = k; return 写(KAKU.open(k).班); });
  const 名 = g => siteOf(g.現場).名前 || "（現場なし）", 文 = g => (g.報告 || g.予定 || "").split("\n").filter(x => x.trim())[0] || "", 短 = k => `${+k.slice(5, 7)}月${+k.slice(8)}日（${WD[new Date(k + "T00:00").getDay()]}）`;
  const 札 = g => `<b>${esc(名(g))}</b><span class="sh${g.昼夜 === "夜" ? " yo" : ""}">${g.昼夜}</span>${g.用事 ? `<small>${esc(g.始)}〜${esc(g.終)}</small>` : ""}<small>${esc([coms(g).filter(x => x.計).map(x => `${x.h.会社}${x.計}名`).join("・"), 文(g)].filter(Boolean).join("　"))}</small>`;
  function 暦(側, ym, 選, M, 可) {
    const D = monthDays(ym), y = +ym.slice(0, 4), Y = [...new Set([...Object.keys(M).map(k => +k.slice(0, 4)), y, +今日().slice(0, 4), +今日().slice(0, 4) + 1])].sort(), s = (v, t, on) => `<option value="${v}"${on ? " selected" : ""}>${t}</option>`;
    return `<div class="calnav hn"><button class="sub" data-hm="${側}|-1" aria-label="前の月">◀</button><select data-hy="${側}" aria-label="年">${Y.map(v => s(v, v + "年", v === y)).join("")}</select><select data-hg="${側}" aria-label="月">${Array.from({ length: 12 }, (_, i) => s(pad(i + 1), i + 1 + "月", i + 1 === +ym.slice(5))).join("")}</select><button class="sub" data-hm="${側}|1" aria-label="次の月">▶</button></div><div class="calgrid hg">${[...WD].map((x, i) => `<b class="${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${x}</b>`).join("")}${"<span></span>".repeat(new Date(D[0] + "T00:00").getDay())}${D.map(k => `<button type="button" data-hd="${側}|${k}" class="${wdCls(k)}${M[k] ? " has" : ""}${選.has(k) ? " on" : ""}${k === 今日() ? " today" : ""}" aria-pressed="${選.has(k)}"${可(k) ? "" : " disabled"} title="${jp(k)}${M[k] ? "　日報あり" : ""}"><span class="cdn">${+k.slice(8)}</span></button>`).join("")}${"<span></span>".repeat(6 - new Date(D[D.length - 1] + "T00:00").getDay())}</div>`;
  }
  const 動 = (ym, n) => { const t = new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; };
  function 前に() { if (見()) { 見札(); return false; } document.activeElement?.blur(); flush(); if ($("dCal").open) $("dCal").close(); return true; }

  /* ---- コピー ---- */
  function 元選(k) { C.元 = k; C.班 = k ? 班(k).filter(g => !休組(g) && gEdit(g)) : []; C.選 = new Set(C.班.map(g => g.rid + "|" + (g.部 || 0))); }
  function コピー() {
    if (!前に()) return; const K = Object.keys(有日()).sort(), k = K.includes(DB.day) ? DB.day : K.filter(x => x < DB.day).pop() || K[0]; if (!k) return toast("コピーできる日報がありません");
    C = { 左: k.slice(0, 7), 右: DB.day.slice(0, 7), 先: new Set(), 在: "足す", 報: true, 末: "" }; if (k !== DB.day) C.先.add(DB.day); 元選(k); 描C(); openDlg($("dUtsu"));
  }
  function 描C() {
    const M = 有日(), 先 = [...C.先].sort(), 在 = 先.filter(k => M[k]), n = C.選.size; $("utA").innerHTML = 暦("左", C.左, new Set([C.元]), M, k => !!M[k]); $("utB").innerHTML = 暦("右", C.右, C.先, M, k => k !== C.元 && OD.読済(k));
    $("utG").innerHTML = `<p class="ht">${C.元 ? 短(C.元) + "の日報" : ""}${C.班.length > 1 ? "　写す現場を選べます" : ""}</p>` + (C.班.map(g => { const q = g.rid + "|" + (g.部 || 0); return `<label class="hr"><input type="checkbox" data-ug="${esc(q)}"${C.選.has(q) ? " checked" : ""}>${札(g)}</label>`; }).join("") || `<p class="note">写せる現場がありません</p>`);
    $("utS").innerHTML = `<p class="ht">貼り付け先　${先.length ? 先.length + "日" : "右のカレンダーで選んでください（何日でも）"}</p><div class="chips">${先.map(k => `<button data-uk="${k}" title="押すと外します">${短(k)}${M[k] ? " <small>日報あり</small>" : ""}　×</button>`).join("")}</div>${在.length ? `<div class="hz" role="radiogroup" aria-label="もう日報がある日"><b>もう日報がある日（${在.length}日）は</b>${[["足す", "下に足す"], ["替える", "置き換える"], ["飛ばす", "写さない"]].map(([v, t]) => `<label><input type="radio" name="utZ" value="${v}"${C.在 === v ? " checked" : ""}> ${t}</label>`).join("")}</div>` : ""}`;
    $("utH").checked = C.報; const b = $("utOk"); b.disabled = !先.length || !n; b.textContent = 先.length && n ? `${先.length}日へコピーする` : "コピーする";
  }
  function 写した(g) { const h = { id: 0, rid: KAKU.uid(), 現場: g.現場, 場所: g.場所, 昼夜: g.昼夜, 工種: g.工種, 始: g.始, 終: g.終, 予定: g.予定, 報告: C.報 ? g.報告 : "", 手: null, 人: 写(g.人), 機: 写(g.機) }; if (g.用事) h.用事 = true; if (g.区) h.区 = 写(g.区); return h; }
  const 固 = g => g.詳 || g.用紙;
  function 実行(f, 日, 文, 戻文) {   // 日ごとに開いて直し、保存する。戻す分は TORI と同じ帯に出す
    const at = DB.day, 戻 = []; 日.forEach(k => { DB.day = k; V = KAKU.open(k); const b = JSON.stringify(V.班), 天 = V.天気, 行 = KAKU.元行(k); if (f(k) === false) return; 戻.push([k, b, 天, 行]); V.班.forEach((g, i) => { g.id = i + 1; g.人 = norm(g.人, g); }); save(); });
    DB.day = at; load(); if (戻.length) TORI.記す(戻, 文(戻.length), 戻文); store(); render(); return 戻.length;
  }
  function コピーする() {
    const 源 = C.班.filter(g => C.選.has(g.rid + "|" + (g.部 || 0))), 日 = [...C.先].sort(), M = 有日(); let 残 = 0, 同 = 0; $("dUtsu").close();
    const n = 実行(k => { if (M[k] && C.在 === "飛ばす") return false; if (C.在 === "替える") { const R = V.班.filter(固); 残 += R.length; V.班 = R; } let 足 = 0; 源.forEach(g => { const h = 写した(g); if (V.班.some(x => ["現場", "昼夜", "予定", "報告", "始", "終"].every(f => x[f] === h[f]))) { 同++; return; } V.班.push(h); 足++; }); return 足 > 0 || (C.在 === "替える" && !!M[k]); }, 日, n => `${短(C.元)}の日報を ${n}日へコピーしました`, "コピーを取り消す");
    toast(n ? `${n}日へコピーしました${残 ? `。常用日報の用紙で書いた ${残}件は、そのまま残しました` : ""}` : 同 ? "同じ内容がもう書いてあるので、写しませんでした" : "写す日がありませんでした");
  }

  /* ---- 消す ---- */
  function 削除() { if (!前に()) return; if (!Object.keys(有日()).length) return toast("消せる日報がありません"); X = { 月: DB.day.slice(0, 7), 日: new Map() }; if (有日()[DB.day]) 足す(DB.day); 描X(); openDlg($("dKesu")); }
  function 足す(k) { const L = 班(k).map(g => ({ g, q: g.rid + "|" + (g.部 || 0), 消: !固(g) })); X.日.set(k, L); }
  const 数X = () => [...X.日.values()].flat().filter(x => x.消).length;
  function 描X() {
    const M = 有日(), K = [...X.日.keys()].sort(); $("keA").innerHTML = 暦("消", X.月, new Set(K), M, k => !!M[k] && OD.読済(k));
    $("keL").innerHTML = K.map(k => { const L = X.日.get(k), 選 = L.filter(x => x.消).length; return `<div class="hk"><p class="ht">${短(k)}<span>${選 === L.length ? "この日の日報を全部消します" : 選 ? `${選}件を消して、${L.length - 選}件を残します` : "何も消しません"}</span><button class="sub" data-kk="${k}" aria-label="${短(k)}を選ぶのをやめる">×</button></p>${L.map(x => `<label class="hr${x.消 ? " ke" : ""}"><input type="checkbox" data-kg="${k}|${esc(x.q)}"${x.消 ? " checked" : ""}${固(x.g) ? " disabled" : ""}>${札(x.g)}${固(x.g) ? `<small class="ng">常用日報の用紙で書いた分です。常用日報の画面で消してください</small>` : ""}</label>`).join("") || `<p class="note">この画面で消せる日報はありません</p>`}</div>`; }).join("") || `<p class="note">左のカレンダーで、消す日を押してください（何日でも選べます）。印を外した現場は残ります。</p>`;
    const n = 数X(), d = K.filter(k => X.日.get(k).some(x => x.消)).length, b = $("keOk"); b.disabled = !n; b.dataset.ok = ""; b.textContent = n ? `${d}日分・${n}件を消す` : "消す";
  }
  function 削除する(b) {
    if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "もう一度押すと消えます"; return; } const 日 = [...X.日.keys()].sort().filter(k => X.日.get(k).some(x => x.消)), 件 = 数X(); $("dKesu").close();
    実行(k => { const Q = new Set(X.日.get(k).filter(x => x.消).map(x => x.q)); V.班 = V.班.filter(g => !Q.has(g.rid + "|" + (g.部 || 0))); if (!V.班.length) V.天気 = ""; }, 日, n => `${n}日分・${件}件の日報を消しました`, "消すのを取り消す"); toast(`${日.length}日分・${件}件を消しました。上の「消すのを取り消す」で戻せます`);
  }

  ["dUtsu", "dKesu"].forEach(id => { const U = id === "dUtsu", 描 = () => U ? 描C() : 描X(), 月 = (s, f) => { if (U) C[s] = f(C[s]); else X.月 = f(X.月); 描(); };
    $(id).addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.hm) { const [s, n] = d.hm.split("|"); return 月(s, ym => 動(ym, +n)); }
      if (d.hd) { const [s, k] = d.hd.split("|"); if (s === "左") { 元選(k); C.先.delete(k); } else if (s === "右") { const L = monthDays(C.右).filter(x => x !== C.元 && OD.読済(x)), 前 = L.indexOf(C.末), 今 = L.indexOf(k); if (e.shiftKey && 前 >= 0) L.slice(Math.min(前, 今), Math.max(前, 今) + 1).forEach(x => C.先.add(x)); else C.先.has(k) ? C.先.delete(k) : C.先.add(k); C.末 = k; } else X.日.has(k) ? X.日.delete(k) : 足す(k); 描(); return $(id).querySelector(`[data-hd="${d.hd}"]`)?.focus(); }
      if (d.uk) { C.先.delete(d.uk); return 描(); } if (d.kk) { X.日.delete(d.kk); return 描(); } if (b.id === "utOk") return コピーする(); if (b.id === "keOk") return 削除する(b); });
    $(id).addEventListener("change", e => { const t = e.target, d = t.dataset; if (d.hy) return 月(d.hy, ym => t.value + ym.slice(4)); if (d.hg) return 月(d.hg, ym => ym.slice(0, 5) + t.value); if (d.ug) { t.checked ? C.選.add(d.ug) : C.選.delete(d.ug); return 描(); } if (t.name === "utZ") { C.在 = t.value; return; } if (t.id === "utH") { C.報 = t.checked; return; }
      if (d.kg) { const i = d.kg.indexOf("|"), x = X.日.get(d.kg.slice(0, i)).find(x => x.q === d.kg.slice(i + 1)); x.消 = t.checked; 描(); } }); });

  /* ---- 時刻の予定 ---- */
  function 時刻() {
    if (!前に()) return; const 前 = V.班.filter(g => !g.参 && g.現場).pop()?.現場 || DB.現場.find(s => s.名前 === "本社")?.id || "", 選 = L => L.map(s => `<option value="${esc(s.id)}"${s.id === 前 ? " selected" : ""}>${esc(s.名前)}</option>`).join("");
    $("piG").innerHTML = `<option value="">現場を選ぶ</option>${選(DB.現場)}${DB.他現場.length ? `<optgroup label="ほかの現場（現場一覧）">${選(DB.他現場)}</optgroup>` : ""}`; $("piA").value = $("piB").value = $("piN").value = ""; $("piD").textContent = jp(DB.day); openDlg($("dPin")); $("piA").focus();
  }
  const 後 = (t, n) => { const m = (toMin(t) + n) % 1440; return Math.floor(m / 60) + ":" + pad(m % 60); };
  $("piA").addEventListener("change", e => { e.target.value = normTime(e.target.value); if (toMin(e.target.value) != null && !$("piB").value) $("piB").value = 後(e.target.value, 60); }); $("piB").addEventListener("change", e => { e.target.value = normTime(e.target.value); });
  function 足した() {
    const a = normTime($("piA").value), b = normTime($("piB").value) || (toMin(a) != null ? 後(a, 60) : ""), t = $("piN").value.trim(), id = $("piG").value, 正 = x => toMin(x) != null && toMin(x) < 1440 && +x.split(":")[1] < 60; if (!正(a) || !正(b)) return toast("時刻を入れてください（例：15:00 か 15）"); if (!id) return toast("現場を選んでください"); if (!t) return toast("内容を書いてください");
    $("dPin").close(); mark(); if (V.班.length === 1 && !gEdit(V.班[0]) && !V.班[0].現場) V.班 = []; const g = { ...newG("昼"), 現場: id, 始: a, 終: b, 予定: t, 用事: true }; g.人 = [P(SELF, "", "", a, b), P(SELF, DB.me, "", a, b)]; V.班.push(g); 見せ班(g); save(); render(); [...document.querySelectorAll("tbody.han")].pop()?.scrollIntoView({ block: "nearest" }); toast(`${a}〜${b} の予定を足しました`);
  }
  $("piOk").addEventListener("click", 足した); $("dPin").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229 && e.target.id === "piN") { e.preventDefault(); 足した(); } });
  document.addEventListener("click", e => { const b = e.target.closest("[data-hi1]"); if (b) ({ 写: コピー, 消: 削除, 時: 時刻 })[b.dataset.hi1](); });
  return { コピー, 削除, 時刻 };
})();
