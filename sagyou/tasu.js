"use strict";
/* 予定を足す（2027-01-02 利用者の指示）：時間・現場・内容・参加者（記入者・社員・作業員・外注）・使用機械・使用材料 を1つの窓で入れて、用紙に1つの作業として書き込む。
   時間：昼（9:00〜17:00）・夜（21:00〜5:00）・時間指定。足りない所は窓の中に赤い字で出す（画面の下の知らせは、窓の後ろに隠れて見えないため）。
   人数：「人数に数える」の印がある作業は、ふつうの作業。無い作業は 用事（行.用事。人数・人工に数えない）。昼・夜は付けて、時間指定は外して始める。
   社員・作業員の分け方は名簿の区分（社員・従業員）。材料は作業日報の用紙に欄が無いので、作業予定に「使用材料：名前 規格 数量単位（出どころ）」の行で書く。 */
const TASU = (() => {
  const 決 = { 昼: ["9:00", "17:00"], 夜: ["21:00", "5:00"] }; let S = null;
  const z = v => YOTEI.nk(v), 後 = (t, n) => { const m = (toMin(t) + n) % 1440; return Math.floor(m / 60) + ":" + pad(m % 60); };
  const 新外 = () => ({ c: "", n: "", 名: new Set() }), 新機 = () => ({ 種: "元", 社: "", 大: "", 小: "", 名: "", 規格: "", 数: "" }), 新材 = () => ({ ...新機(), 単: "" });
  function 足りない(t, el) { $("piE").textContent = t; $("dPin").querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); if (el) { el.setAttribute("aria-invalid", "true"); el.scrollIntoView({ block: "center" }); el.focus(); } }
  function 型替え(v) {
    if (v === S.型) return; if (S.型 === "時") S.指 = [$("piA").value, $("piB").value]; S.型 = v; [$("piA").value, $("piB").value] = 決[v] || S.指;
    ["piA", "piB"].forEach(x => { $(x).disabled = v !== "時"; }); if (!S.手数) $("piK").checked = v !== "時"; 予約(); 足りない("");
  }

  /* 使用機械・使用材料（2027-01-02 利用者の指示）：持ち主 → 大分類 → 小分類 と絞って選ぶ。一覧に無い名前も打てる。
     機械：自社機械＝自社機械稼働表（大分類＝稼働表の分類、小分類＝単価表の種別）／リース会社＝会社ごとの品目と、前の日報に書いた機械。
     材料：機材センターの物（仕入れ物）／業者＝業者ごとの材料。数量と単位は別の欄。
     稼働表で、その日・その現場に予約してある機械は、初めから入れておく。稼働表は読むだけ（ここで足しても消しても、稼働表の予約は変わらない）。行の 種＝元（自社・機材センター）か 社 */
  const 他 = "その他", 札字 = m => [m.名, m.規格].filter(Boolean).join("　"), 同じ = (a, b) => z(札字(a)) === z(札字(b)), 種別 = m => ((YOTEI.S.種別 || {})[m.名前 + "|" + (m.規格 || "")] || "").split("|")[0] || 他;
  const 表 = A => (A || []).map(([大, 小, 名, 規格, 単]) => ({ 大, 小, 名, 規格, 単: 単 || "" })), 会社の = (o, c) => 表(Object.entries(o || {}).filter(([n]) => z(n) === z(c)).flatMap(([, A]) => A));
  const 絞型 = {
    pm: { L: () => S.機, 所: "piM", 元: "自社機械", 社: "リース会社", 社印: "リース会社を選ぶ", 社表: "lPl", 名: "機械名", 規: "型式", 品(x) {
      if (x.種 === "元") return YOTEI.機械名().map(m => ({ 大: m.分類 || 他, 小: 種別(m), 名: m.名前, 規格: m.規格 || "", 単: "" }));
      const L = 会社の(YOTEI.S.リース, x.社), 有 = new Set(L.map(m => z(札字(m)))); Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => d.下.forEach(r => { const m = { 大: "前に書いた機械", 小: 他, 名: r[5], 規格: r[6] || "", 単: "" }, k = z(札字(m)); if (r[5] && z(r[13]) === z(x.社) && !有.has(k)) { 有.add(k); L.push(m); } }))); return L; } },
    pz: { L: () => S.材, 所: "piZ", 元: "機材センター", 社: "業者", 社印: "業者を選ぶ", 社表: "lPg", 名: "材料名", 規: "規格", 品: x => 会社の(YOTEI.S.材料, x.種 === "元" ? "機材センター" : x.社) } };
  const 品々 = (k, x) => { const c = k + x.種 + z(x.社); return x.種 === "社" && !x.社.trim() ? [] : S.品[c] ||= 絞型[k].品(x); }, 絞 = (k, x) => 品々(k, x).filter(m => (!x.大 || m.大 === x.大) && (!x.小 || m.小 === x.小));
  const リース社 = () => { const m = new Map(Object.keys(YOTEI.S.リース || {}).map(c => [z(c), c])); Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => d.下.forEach(r => { if (r[5] && r[13] && z(r[13]) !== z(SELF) && !m.has(z(r[13]))) m.set(z(r[13]), r[13]); }))); return [...m.values()]; };
  function 絞行(k, x, i) {
    const T = 絞型[k], 欄 = (f, 印, 級 = "", 足 = "") => `<input${級 ? ` class="${級}"` : ""} data-${k}="${i}|${f}" lang="ja" autocomplete="off" placeholder="${印}" aria-label="${印}" value="${esc(x[f])}"${足}>`;
    return `<div class="taM" data-ta="${k}|${i}"><div class="taR taU"><span class="seg" role="group" aria-label="${T.名}の出どころ">${["元", "社"].map(v => `<button type="button" data-pk="${k}|${i}|${v}">${T[v]}</button>`).join("")}</span>${欄("社", T.社印, "", ` data-list="${T.社表}"`)}</div>
      <div class="taR taB"><select data-${k}="${i}|大" aria-label="大分類"></select><select data-${k}="${i}|小" aria-label="小分類"></select></div>
      <div class="taR">${欄("名", T.名, "", ` data-list="l${k}${i}"`)}${欄("規格", T.規, "sm")}${k === "pm" ? 欄("数", "1", "sn", ` inputmode="decimal"`) + "<span>台</span>" : 欄("数", "数量", "sn", ` inputmode="decimal"`) + 欄("単", "単位", "st", ` data-list="lPt"`)}${消ボ(k === "pm" ? "機" : "材", i)}</div><p class="taN"></p><datalist id="l${k}${i}"></datalist></div>`;
  }
  /* 行の中を、入れ物は作り直さずに今の中身へ合わせる（作り直すと、次に押した欄や TAB の行き先が消えるため） */
  function 行合わせ(k, i) {
    const x = 絞型[k].L()[i], r = $(絞型[k].所).querySelector(`[data-ta="${k}|${i}"]`), q = f => r.querySelector(`[data-${k}="${i}|${f}"]`), L = 品々(k, x), 種 = A => [...new Set(A)];
    r.querySelectorAll("[data-pk]").forEach(b => b.setAttribute("aria-pressed", b.dataset.pk.endsWith("|" + x.種))); r.querySelector(".taU").hidden = !!x.予; r.classList.toggle("yo", !!x.予); q("社").style.visibility = x.種 === "社" ? "" : "hidden";
    const 大 = 種(L.map(m => m.大)), 小 = 種(L.filter(m => !x.大 || m.大 === x.大).map(m => m.小)), 入 = (el, 名, A, v) => { const h = `<option value="">${名}：すべて</option>` + A.map(t => `<option>${esc(t)}</option>`).join(""); if (el._h !== h) { el._h = h; el.innerHTML = h; } el.value = A.includes(v) ? v : ""; };
    r.querySelector(".taB").hidden = !!x.予 || !L.length; 入(q("大"), "大分類", 大, x.大); 入(q("小"), "小分類", 小, x.小); q("小").hidden = !小.some(t => t !== 他);
    ["社", "名", "規格", "数", ...(k === "pz" ? ["単"] : [])].forEach(f => { if (q(f).value !== x[f]) q(f).value = x[f]; });
    const C = 絞(k, x); q("名").placeholder = C.length ? `${絞型[k].名}（${C.length}件から選ぶ）` : 絞型[k].名; r.querySelector("datalist").innerHTML = C.map(m => `<option value="${esc(札字(m))}">`).join("");
    const 注 = k === "pm" ? 機注(x) : "", n = r.querySelector(".taN"); n.textContent = 注; n.classList.toggle("ng", /予約されて/.test(注));
  }
  const 絞描 = k => { const L = 絞型[k].L(); $(絞型[k].所).innerHTML = L.map((x, i) => 絞行(k, x, i)).join(""); L.forEach((x, i) => 行合わせ(k, i)); }, 機描 = () => 絞描("pm"), 材描 = () => 絞描("pz");
  const 夜か = () => { if (S.型 !== "時") return S.型 === "夜"; const m = toMin($("piA").value); return m != null && (m >= 18 * 60 || m < 5 * 60); };   // 時間指定は、始まりが18時から朝5時までなら夜
  function 予約() {   // 選んでいる現場・昼夜の、稼働表の予約を入れ直す。自分で足した・名前を直した行は残す。ほかの作業にもう書いてある機械と、ここで消した機械は入れない
    const s = siteOf($("piG").value), L = s.id ? YOTEI.予約(s.名前, s.コード, DB.day) : [], 区 = 夜か() ? "夜" : "昼", 済 = V.班.filter(g => g.現場 === s.id).flatMap(g => g.機), m = new Map(); S.予約 = L; S.区 = 区;
    L.filter(y => y.此 && y.区分 === 区).forEach(y => { const o = { 名: y.機.名前, 規格: y.機.規格 || "" }, k = z(札字(o)); if (済.some(q => 同じ(q, o)) || S.除.has(s.id + k)) return; m.set(k, { ...新機(), ...o, 大: y.機.分類 || 他, 小: 種別(y.機), 数: String(Math.max(y.台数, +(m.get(k)?.数 || 0))), 予: true }); });
    const 手 = S.機.filter(x => !x.予 && (x.名.trim() || x.規格.trim() || x.数.trim() || x.種 === "社")); S.機 = [...[...m.values()].filter(o => !手.some(x => x.種 === "元" && 同じ(x, o))), ...手]; const n = S.機.filter(x => x.予).length;
    if (!S.機.length) S.機.push(新機()); $("piY").textContent = n ? `自社機械稼働表で、この日・この現場に予約してある機械を ${n}件 入れました。使わないものは × で消してください（稼働表の予約は変わりません）` : ""; 機描();
  }
  function 機注(x) {   // 稼働表の予約のようす
    if (x.種 !== "元" || x.予 || !x.名.trim()) return ""; const L = (S.予約 || []).filter(y => y.区分 === S.区 && 同じ({ 名: y.機.名前, 規格: y.機.規格 || "" }, x));
    return !L.length ? "" : L.some(y => y.此) ? "稼働表に、この現場の予約があります" : `この日は ${[...new Set(L.map(y => y.現場))].join("・")} で予約されています`;
  }

  function 人札() {
    const 社 = (MASTER[SELF] || []).map(x => x[0]).filter(n => z(n) !== z(DB.me)), 札 = L => L.map(n => `<button type="button" data-ps="${esc(n)}" aria-pressed="${S.自.has(n)}">${esc(n)}</button>`).join("") || `<span class="note">名簿にいません</span>`;
    $("piS1").innerHTML = 札(社.filter(n => OD.区分(n) === "社員")); $("piS2").innerHTML = 札(社.filter(n => OD.区分(n) !== "社員"));
  }
  const 消ボ = (種, i) => `<button type="button" class="sub" data-pd="${種}|${i}" aria-label="この行を消す">×</button>`;
  function 外描() {
    $("piX").innerHTML = S.外.map((x, i) => { const 名 = (MASTER[x.c] || []).map(m => m[0]); return `<div class="taR"><input data-px="${i}|c" data-list="lCo" lang="ja" autocomplete="off" placeholder="業者名" aria-label="外注の業者名" value="${esc(x.c)}"><input class="sn" data-px="${i}|n" inputmode="numeric" autocomplete="off" placeholder="人数" aria-label="外注の人数" value="${esc(x.n)}"><span>人</span>${消ボ("外", i)}</div>${名.length ? `<div class="chips taC">${名.map(n => `<button type="button" data-pn="${i}|${esc(n)}" aria-pressed="${x.名.has(n)}">${esc(n)}</button>`).join("")}</div>` : ""}`; }).join("");
  }

  function 開く() {
    if (!HI.前に()) return; const 前 = V.班.filter(g => !g.参 && g.現場).pop()?.現場 || DB.現場.find(s => s.名前 === "本社")?.id || "", 選 = L => L.map(s => `<option value="${esc(s.id)}"${s.id === 前 ? " selected" : ""}>${esc(s.名前)}</option>`).join("");
    S = { 型: "時", 指: ["", ""], 手数: false, 自: new Set(), 外: [新外()], 機: [新機()], 材: [新材()], 品: {}, 除: new Set(), 予約: [] };
    $("piG").innerHTML = `<option value="">現場を選ぶ</option>${選(DB.現場)}${DB.他現場.length ? `<optgroup label="ほかの現場（現場一覧）">${選(DB.他現場)}</optgroup>` : ""}`; const 並 = A => [...new Set(A)].filter(Boolean).map(c => `<option value="${esc(c)}">`).join(""); $("lPl").innerHTML = 並(リース社()); $("lPg").innerHTML = 並(Object.keys(YOTEI.S.材料 || {}).filter(c => c !== "機材センター")); $("lPt").innerHTML = 並([..."個本枚袋缶箱束".split(""), "m", "m2", "m3", "t", "kg", "L", "式", ...Object.values(YOTEI.S.材料 || {}).flatMap(A => A.map(r => r[4]))]);
    ["piA", "piB"].forEach(x => { $(x).value = ""; $(x).disabled = false; }); $("piN").value = ""; $("piK").checked = false; $("dPin").querySelector('[name="piS"][value="時"]').checked = true; $("dPin").querySelector('[name="piJ"][value="1"]').checked = true;
    $("piW").textContent = DB.me; 人札(); 外描(); 予約(); 材描(); 足りない(""); $("piD").textContent = jp(DB.day); openDlg($("dPin")); $("dPin").style.top = Math.max(4, Math.min(30, innerHeight - $("dPin").offsetHeight)) + "px"; $("dPin").querySelector(".db").scrollTop = 0; $("piA").focus();
  }

  function 書き込む() {
    const a = normTime($("piA").value), b = normTime($("piB").value) || (toMin(a) != null ? 後(a, 60) : ""), t = $("piN").value.trim(), id = $("piG").value, 正 = x => toMin(x) != null && toMin(x) < 1440 && +x.split(":")[1] < 60, 欄の = (k, i, f) => $("dPin").querySelector(`[data-${k}="${i}|${f}"]`);
    if (!正(a) || !正(b)) return 足りない("時刻を入れてください（例：15:00 か 15）", $(正(a) ? "piB" : "piA")); if (!id) return 足りない("現場を選んでください", $("piG")); if (!t) return 足りない("内容を書いてください", $("piN"));
    for (const [i, x] of S.外.entries()) { const n = han(x.n).replace(/[名人]$/, ""); if (n && !/^\d+$/.test(n)) return 足りない("人数は数字で入れてください", 欄の("px", i, "n")); if (!x.c.trim() && n) return 足りない("外注の業者名を入れてください", 欄の("px", i, "c")); if (n && +n < x.名.size) return 足りない(`名前を ${x.名.size}人選んでいます。人数を直してください`, 欄の("px", i, "n")); }
    for (const [i, x] of S.機.entries()) { if (x.種 === "社" && x.名.trim() && !x.社.trim()) return 足りない("リース会社を選んでください", 欄の("pm", i, "社")); if (!x.名.trim() && (x.規格.trim() || x.数.trim())) return 足りない("機械名を入れてください", 欄の("pm", i, "名")); if (x.数.trim() && !(Number(han(x.数).replace(/台$/, "")) > 0)) return 足りない("台数は数字で入れてください", 欄の("pm", i, "数")); }
    for (const [i, x] of S.材.entries()) { if (!x.名.trim() && (x.規格.trim() || x.数.trim())) return 足りない("材料名を入れてください", 欄の("pz", i, "名")); if (x.種 === "社" && x.名.trim() && !x.社.trim()) return 足りない("材料の業者を選んでください", 欄の("pz", i, "社")); if (x.数.trim() && !(Number(han(x.数)) > 0)) return 足りない("数量は数字で入れてください（単位は右の欄）", 欄の("pz", i, "数")); }
    const 私 = $("dPin").querySelector('[name="piJ"]:checked').value === "1", 材 = S.材.filter(x => x.名.trim()).map(x => [x.名.trim(), x.規格.trim(), x.数.trim() && han(x.数.trim()) + x.単.trim()].filter(Boolean).join(" ").replace(/[、，]/g, "・") + `（${x.種 === "元" ? "機材センター" : NAOSU.替("業者", x.社.trim())}）`); $("dPin").close(); mark(); if (V.班.length === 1 && !gEdit(V.班[0]) && !V.班[0].現場) V.班 = [];
    const g = { ...newG(S.型 === "夜" ? "夜" : "昼"), 現場: id, 始: a, 終: b, 予定: [t, 材.length ? "使用材料：" + 材.join("、") : ""].filter(Boolean).join("\n") }; if (!$("piK").checked) g.用事 = true;
    g.人 = [P(SELF, "", "", a, b)]; if (私) g.人.push(P(SELF, DB.me, "", a, b)); S.自.forEach(n => addName(g, comFor(g, SELF), n));
    S.外.forEach(x => { const c = NAOSU.替("業者", x.c.trim()); if (!c) return; const h = comFor(g, c), n = +han(x.n).replace(/[名人]$/, "") || 0; x.名.forEach(m => { if (!comOf(g, h).n.some(p => p.名前 === m)) addName(g, h, m); }); setUn(g, h, ninOf(h.名前) + Math.max(0, n - x.名.size)); });
    g.機 = S.機.filter(x => x.名.trim()).map(x => K(x.名.trim(), x.規格.trim(), x.種 === "元" ? SELF : x.社.trim(), han(x.数).replace(/台$/, "") || "1"));
    V.班.push(g); 見せ班(g); save(); render(); [...document.querySelectorAll("tbody.han")].pop()?.scrollIntoView({ block: "nearest" }); toast(`${a}〜${b} の予定を足しました`);
  }

  const D = $("dPin");
  function 絞替え(k, el) {   // 機械・材料の欄が変わった
    const [n, f] = el.dataset[k].split("|"), i = +n, o = 絞型[k].L()[i], v = el.value.trim(); if (!/^[社大小名]$/.test(f)) return; if (f === "社" && z(o.前) !== z(v)) { o.前 = v; o.大 = o.小 = ""; } if (f === "大") { o.大 = v; o.小 = ""; } if (f === "小") o.小 = v;
    if (/[大小]/.test(f) && o.名 && 品々(k, o).some(m => 同じ(m, o)) && !絞(k, o).some(m => 同じ(m, o))) o.名 = o.規格 = "";   // 絞り直して、選んであった物が外れたら空にする（手で打った名前は残す）
    if (f === "名") { o.予 = false; const A = 絞(k, o), m = A.find(m => z(札字(m)) === z(v)) || (A.filter(m => z(m.名) === z(v)).length === 1 && !o.規格.trim() ? A.find(m => z(m.名) === z(v)) : null); if (m) Object.assign(o, { ...m, 単: m.単 || o.単 || "" }); }
    行合わせ(k, i);
  }
  const 時直 = e => { e.target.value = normTime(e.target.value); };
  $("piA").addEventListener("change", e => { 時直(e); if (toMin(e.target.value) != null && !$("piB").value) $("piB").value = 後(e.target.value, 60); if (S.区 !== (夜か() ? "夜" : "昼")) 予約(); }); $("piB").addEventListener("change", 時直);
  D.addEventListener("input", e => {
    const d = e.target.dataset; if ($("piE").textContent) 足りない(""); const at = (k, L) => { const [i, f] = d[k].split("|"); L[+i][f] = e.target.value; return [+i, f]; };
    if (d.px) at("px", S.外); else if (d.pz) at("pz", S.材); else if (d.pm) at("pm", S.機);
  });
  D.addEventListener("change", e => {
    const x = e.target, d = x.dataset; if (x.name === "piS") return 型替え(x.value); if (x.id === "piK") { S.手数 = true; return; } if (x.id === "piG") { 予約(); return 足りない(""); }
    if (d.px?.endsWith("|c")) { const o = S.外[+d.px.split("|")[0]], c = x.value.trim(); if (o.組 !== c) { o.組 = c; o.c = c; o.名.clear(); 外描(); } }   // 業者が決まったら、その会社の人を出す
    if (d.pm) 絞替え("pm", x); else if (d.pz) 絞替え("pz", x);
  });
  D.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, 押 = (s, n) => { const on = !s.has(n); on ? s.add(n) : s.delete(n); b.setAttribute("aria-pressed", on); 足りない(""); };
    if (b.id === "piOk") return 書き込む(); if (d.ps) return 押(S.自, d.ps); if (d.pk) { const [k, i, v] = d.pk.split("|"), L = 絞型[k].L(), o = L[+i]; if (o.種 !== v) { L[+i] = { ...(k === "pm" ? 新機() : 新材()), 種: v, 数: o.数 }; 行合わせ(k, +i); 足りない(""); } D.querySelector(`[data-${k}="${i}|${v === "社" ? "社" : "名"}"]`).focus(); return; } if (d.pn) { const i = d.pn.indexOf("|"); return 押(S.外[+d.pn.slice(0, i)].名, d.pn.slice(i + 1)); }
    const 種 = { 外: [S.外, 新外, 外描, "piX"], 機: [S.機, 新機, 機描, "piM"], 材: [S.材, 新材, 材描, "piZ"] };
    if (d.pa) { const [L, 新, 描, 所] = 種[d.pa]; L.push(新()); 描(); [...$(所).children].pop().querySelector(d.pa === "外" ? "input" : `[data-${d.pa === "機" ? "pm" : "pz"}$="|名"]`).focus(); return; }
    if (d.pd) { const [k, i] = d.pd.split("|"), [L, 新, 描] = 種[k]; const [消] = L.splice(+i, 1); if (消.予) S.除.add($("piG").value + z(札字(消))); if (!L.length) L.push(新()); 描(); 足りない(""); }
  });
  D.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); 書き込む(); } });
  return { 開く };
})();
