"use strict";
/* 予定を足す（2027-01-02 利用者の指示）：時間・現場・内容・参加者（記入者・社員・作業員・外注）・使用機械・使用材料 を1つの窓で入れて、用紙に1つの作業として書き込む。
   時間：昼（9:00〜17:00）・夜（21:00〜5:00）・時間指定。足りない所は窓の中に赤い字で出す（画面の下の知らせは、窓の後ろに隠れて見えないため）。
   人数：「人数に数える」の印がある作業は、ふつうの作業。無い作業は 用事（行.用事。人数・人工に数えない）。昼・夜は付けて、時間指定は外して始める。
   社員・作業員の分け方は名簿の区分（社員・従業員）。材料は作業日報の用紙に欄が無いので、作業予定に「使用材料：…」の行で書く。 */
const TASU = (() => {
  const 決 = { 昼: ["9:00", "17:00"], 夜: ["21:00", "5:00"] }; let S = null;
  const z = v => YOTEI.nk(v), 後 = (t, n) => { const m = (toMin(t) + n) % 1440; return Math.floor(m / 60) + ":" + pad(m % 60); };
  const 新外 = () => ({ c: "", n: "", 名: new Set() }), 新機 = () => ({ 名: "", 規格: "", 数: "", 所有: "" }), 新材 = () => ({ 名: "", 数: "" });
  function 足りない(t, el) { $("piE").textContent = t; $("dPin").querySelectorAll("[aria-invalid]").forEach(x => x.removeAttribute("aria-invalid")); if (el) { el.setAttribute("aria-invalid", "true"); el.scrollIntoView({ block: "center" }); el.focus(); } }
  function 型替え(v) {
    if (v === S.型) return; if (S.型 === "時") S.指 = [$("piA").value, $("piB").value]; S.型 = v; [$("piA").value, $("piB").value] = 決[v] || S.指;
    ["piA", "piB"].forEach(x => { $(x).disabled = v !== "時"; }); if (!S.手数) $("piK").checked = v !== "時"; 足りない("");
  }

  /* 機械の候補：自社機械 → 前の日報に書いた機械。「名前　規格」の1行から選ぶと、名前・型式・持ち主に分ける */
  function 機候補() {
    const m = new Map(), 入 = (名, 規格, 所有) => { const k = [名, 規格].filter(Boolean).join("　"); if (名 && !m.has(k)) m.set(k, { 名, 規格: 規格 || "", 所有: 所有 || "" }); };
    YOTEI.機械名().forEach(x => 入(x.名前, x.規格, SELF)); Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => d.下.forEach(r => 入(r[5], r[6], r[13])))); return m;
  }

  function 人札() {
    const 社 = (MASTER[SELF] || []).map(x => x[0]).filter(n => z(n) !== z(DB.me)), 札 = L => L.map(n => `<button type="button" data-ps="${esc(n)}" aria-pressed="${S.自.has(n)}">${esc(n)}</button>`).join("") || `<span class="note">名簿にいません</span>`;
    $("piS1").innerHTML = 札(社.filter(n => OD.区分(n) === "社員")); $("piS2").innerHTML = 札(社.filter(n => OD.区分(n) !== "社員"));
  }
  const 消ボ = (種, i) => `<button type="button" class="sub" data-pd="${種}|${i}" aria-label="この行を消す">×</button>`;
  function 外描() {
    $("piX").innerHTML = S.外.map((x, i) => { const 名 = (MASTER[x.c] || []).map(m => m[0]); return `<div class="taR"><input data-px="${i}|c" data-list="lCo" lang="ja" autocomplete="off" placeholder="業者名" aria-label="外注の業者名" value="${esc(x.c)}"><input class="sn" data-px="${i}|n" inputmode="numeric" autocomplete="off" placeholder="人数" aria-label="外注の人数" value="${esc(x.n)}"><span>人</span>${消ボ("外", i)}</div>${名.length ? `<div class="chips taC">${名.map(n => `<button type="button" data-pn="${i}|${esc(n)}" aria-pressed="${x.名.has(n)}">${esc(n)}</button>`).join("")}</div>` : ""}`; }).join("");
  }
  function 機描() { $("piM").innerHTML = S.機.map((x, i) => `<div class="taR"><input data-pm="${i}|名" data-list="lPm" lang="ja" autocomplete="off" placeholder="機械名" aria-label="機械名" value="${esc(x.名)}"><input class="sm" data-pm="${i}|規格" lang="ja" autocomplete="off" placeholder="型式" aria-label="機械の型式" value="${esc(x.規格)}"><input class="sn" data-pm="${i}|数" inputmode="decimal" autocomplete="off" placeholder="1" aria-label="機械の台数" value="${esc(x.数)}"><span>台</span>${消ボ("機", i)}</div>`).join(""); }
  function 材描() { $("piZ").innerHTML = S.材.map((x, i) => `<div class="taR"><input data-pz="${i}|名" lang="ja" autocomplete="off" placeholder="材料名" aria-label="材料名" value="${esc(x.名)}"><input class="sm" data-pz="${i}|数" lang="ja" autocomplete="off" placeholder="数量（例 2m3）" aria-label="材料の数量" value="${esc(x.数)}">${消ボ("材", i)}</div>`).join(""); }

  function 開く() {
    if (!HI.前に()) return; const 前 = V.班.filter(g => !g.参 && g.現場).pop()?.現場 || DB.現場.find(s => s.名前 === "本社")?.id || "", 選 = L => L.map(s => `<option value="${esc(s.id)}"${s.id === 前 ? " selected" : ""}>${esc(s.名前)}</option>`).join("");
    S = { 型: "時", 指: ["", ""], 手数: false, 自: new Set(), 外: [新外()], 機: [新機()], 材: [新材()], 候: 機候補() };
    $("piG").innerHTML = `<option value="">現場を選ぶ</option>${選(DB.現場)}${DB.他現場.length ? `<optgroup label="ほかの現場（現場一覧）">${選(DB.他現場)}</optgroup>` : ""}`; $("lPm").innerHTML = [...S.候.keys()].map(k => `<option value="${esc(k)}">`).join("");
    ["piA", "piB"].forEach(x => { $(x).value = ""; $(x).disabled = false; }); $("piN").value = ""; $("piK").checked = false; $("dPin").querySelector('[name="piS"][value="時"]').checked = true; $("dPin").querySelector('[name="piJ"][value="1"]').checked = true;
    $("piW").textContent = DB.me; 人札(); 外描(); 機描(); 材描(); 足りない(""); $("piD").textContent = jp(DB.day); openDlg($("dPin")); $("dPin").style.top = Math.max(4, Math.min(30, innerHeight - $("dPin").offsetHeight)) + "px"; $("dPin").querySelector(".db").scrollTop = 0; $("piA").focus();
  }

  function 書き込む() {
    const a = normTime($("piA").value), b = normTime($("piB").value) || (toMin(a) != null ? 後(a, 60) : ""), t = $("piN").value.trim(), id = $("piG").value, 正 = x => toMin(x) != null && toMin(x) < 1440 && +x.split(":")[1] < 60, 欄の = (k, i, f) => $("dPin").querySelector(`[data-${k}="${i}|${f}"]`);
    if (!正(a) || !正(b)) return 足りない("時刻を入れてください（例：15:00 か 15）", $(正(a) ? "piB" : "piA")); if (!id) return 足りない("現場を選んでください", $("piG")); if (!t) return 足りない("内容を書いてください", $("piN"));
    for (const [i, x] of S.外.entries()) { const n = han(x.n).replace(/[名人]$/, ""); if (n && !/^\d+$/.test(n)) return 足りない("人数は数字で入れてください", 欄の("px", i, "n")); if (!x.c.trim() && n) return 足りない("外注の業者名を入れてください", 欄の("px", i, "c")); if (n && +n < x.名.size) return 足りない(`名前を ${x.名.size}人選んでいます。人数を直してください`, 欄の("px", i, "n")); }
    for (const [i, x] of S.機.entries()) { if (!x.名.trim() && (x.規格.trim() || x.数.trim())) return 足りない("機械名を入れてください", 欄の("pm", i, "名")); if (x.数.trim() && !(Number(han(x.数).replace(/台$/, "")) > 0)) return 足りない("台数は数字で入れてください", 欄の("pm", i, "数")); }
    for (const [i, x] of S.材.entries()) if (!x.名.trim() && x.数.trim()) return 足りない("材料名を入れてください", 欄の("pz", i, "名"));
    const 私 = $("dPin").querySelector('[name="piJ"]:checked').value === "1", 材 = S.材.filter(x => x.名.trim()).map(x => [x.名.trim(), x.数.trim()].filter(Boolean).join(" ")); $("dPin").close(); mark(); if (V.班.length === 1 && !gEdit(V.班[0]) && !V.班[0].現場) V.班 = [];
    const g = { ...newG(S.型 === "夜" ? "夜" : "昼"), 現場: id, 始: a, 終: b, 予定: [t, 材.length ? "使用材料：" + 材.join("、") : ""].filter(Boolean).join("\n") }; if (!$("piK").checked) g.用事 = true;
    g.人 = [P(SELF, "", "", a, b)]; if (私) g.人.push(P(SELF, DB.me, "", a, b)); S.自.forEach(n => addName(g, comFor(g, SELF), n));
    S.外.forEach(x => { const c = NAOSU.替("業者", x.c.trim()); if (!c) return; const h = comFor(g, c), n = +han(x.n).replace(/[名人]$/, "") || 0; x.名.forEach(m => { if (!comOf(g, h).n.some(p => p.名前 === m)) addName(g, h, m); }); setUn(g, h, ninOf(h.名前) + Math.max(0, n - x.名.size)); });
    g.機 = S.機.filter(x => x.名.trim()).map(x => K(x.名.trim(), x.規格.trim(), x.所有, han(x.数).replace(/台$/, "") || "1"));
    V.班.push(g); 見せ班(g); save(); render(); [...document.querySelectorAll("tbody.han")].pop()?.scrollIntoView({ block: "nearest" }); toast(`${a}〜${b} の予定を足しました`);
  }

  const D = $("dPin"), 時直 = e => { e.target.value = normTime(e.target.value); };
  $("piA").addEventListener("change", e => { 時直(e); if (toMin(e.target.value) != null && !$("piB").value) $("piB").value = 後(e.target.value, 60); }); $("piB").addEventListener("change", 時直);
  D.addEventListener("input", e => {
    const d = e.target.dataset; if ($("piE").textContent) 足りない(""); const at = (k, L) => { const [i, f] = d[k].split("|"); L[+i][f] = e.target.value; return [+i, f]; };
    if (d.px) at("px", S.外); else if (d.pz) at("pz", S.材); else if (d.pm) { const [i, f] = at("pm", S.機); if (f === "名") { S.機[i].所有 = ""; } }
  });
  D.addEventListener("change", e => {
    const x = e.target, d = x.dataset; if (x.name === "piS") return 型替え(x.value); if (x.id === "piK") { S.手数 = true; return; } if (x.id === "piG") return 足りない("");
    if (d.px?.endsWith("|c")) { const o = S.外[+d.px.split("|")[0]], c = x.value.trim(); if (o.組 !== c) { o.組 = c; o.c = c; o.名.clear(); 外描(); } }   // 業者が決まったら、その会社の人を出す
    if (d.pm?.endsWith("|名")) { const o = S.機[+d.pm.split("|")[0]], h = S.候.get(x.value.trim()); if (h) { Object.assign(o, h); 機描(); } }
  });
  D.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset, 押 = (s, n) => { const on = !s.has(n); on ? s.add(n) : s.delete(n); b.setAttribute("aria-pressed", on); 足りない(""); };
    if (b.id === "piOk") return 書き込む(); if (d.ps) return 押(S.自, d.ps); if (d.pn) { const i = d.pn.indexOf("|"); return 押(S.外[+d.pn.slice(0, i)].名, d.pn.slice(i + 1)); }
    const 種 = { 外: [S.外, 新外, 外描, "piX"], 機: [S.機, 新機, 機描, "piM"], 材: [S.材, 新材, 材描, "piZ"] };
    if (d.pa) { const [L, 新, 描, 所] = 種[d.pa]; L.push(新()); 描(); [...$(所).querySelectorAll(".taR")].pop().querySelector("input").focus(); return; }
    if (d.pd) { const [k, i] = d.pd.split("|"), [L, 新, 描] = 種[k]; L.splice(+i, 1); if (!L.length) L.push(新()); 描(); 足りない(""); }
  });
  D.addEventListener("keydown", e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); 書き込む(); } });
  return { 開く };
})();
