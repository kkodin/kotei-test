"use strict";
/* 使用材料の集計（2027-01-02 利用者の指示：材料は作業内容に入れる。種類ごとに集計できるようにする）
   ・元は、作業内容の「使用材料：砂 2袋（機材センター）、…」の行。「予定を足す」の窓が書く。用紙に手で書いた行も同じ形なら数える。
     別の欄には持たない（文を直したのに集計が変わらない、ということが無いように）。
   ・完了報告に材料の行があればそちら、無ければ予定の行を使う。同じ日・同じ現場・同じ材料を2人が書いたときは、多いほうを1回だけ（使用機材と同じ）。
   ・種類（分類）は、材料の一覧（日報\作業日報_機械材料.json）から名前で当てる。一覧に無い名前は「一覧に無い物」。単位がちがう物は足さない。 */
const ZAI = (() => {
  const 外 = "一覧に無い物", z = v => YOTEI.nk(v).toLowerCase(), 単位 = "袋|缶|箱|束|個|本|枚|組|基|台|式|巻|丁|m3|m2|m|t|kg|L|R", 丸 = n => Math.round(n * 1000) / 1000; let 覧 = null, 元 = null;
  function 一覧() {   // 名前（名＋規格）→ { 大, 小, 札 }。会社ごとと、全部
    if (覧 && 元 === YOTEI.S.材料) return 覧; 元 = YOTEI.S.材料; 覧 = new Map();
    Object.entries(元 || {}).forEach(([c, A]) => A.forEach(([大, 小, 名, 規格]) => { const o = { 大, 小, 札: [名, 規格].filter(Boolean).join("　") }; [z(c) + "|" + z(名 + 規格), "|" + z(名 + 規格), "|" + z(名)].forEach(k => { if (!覧.has(k)) 覧.set(k, o); }); })); return 覧;
  }
  const 社か = v => z(v) === z("機材センター") || Object.keys(YOTEI.S.材料 || {}).some(c => z(c) === z(v)) || Object.keys(MASTER).some(c => z(c) === z(v));
  function 読む(t) {   // 1つの材料「名前 規格 2袋（出どころ）」
    let s = String(t).trim(), 社 = ""; const 量の = x => x.match(/^(.+?)[\s　]+([\d.,]+)\s*([^\s\d.,（(]{0,6}[23]?)$/) || x.match(new RegExp(`^(.*[^\\d\\s.,])([\\d.]+)\\s*(${単位})$`)), m = s.match(/^(.*?)[\s　]*[（(]([^（()）]+)[）)]$/), L = 一覧();
    if (m && (社か(m[2]) || 量の(m[1].normalize("NFKC")))) { s = m[1]; 社 = m[2].trim(); } if (!s) return null;
    const 探 = x => L.get(z(社) + "|" + z(x)) || L.get("|" + z(x)); let o = 探(s), 数 = null, 単 = "";
    if (!o) { const q = 量の(s.normalize("NFKC")); if (q) { s = q[1].trim(); 数 = Number(q[2].replace(/,/g, "")); if (!Number.isFinite(数)) 数 = null; 単 = ({ "㎡": "m2", "㎥": "m3", "ℓ": "L", l: "L" })[q[3]] || q[3]; o = 探(s); } }
    return { 名: o && z(o.札) === z(s) ? o.札 : s, 大: o ? o.大 : 外, 社, 数, 単 };
  }
  const 行読 = t => String(t || "").split("\n").flatMap(l => { const m = l.match(/^[\s　・]*(?:使用)?材料[\s　]*[：:](.+)$/); return m ? m[1].split(/[、，]|,(?!\d{3})/).map(x => x.trim() && 読む(x)).filter(Boolean) : []; });

  function 集める(D) {   // その月の明細 [{ k, 現場, sh, 名, 大, 社, 単, 数, 予 }]
    const M = new Map(); Object.entries(DB.日報).forEach(([w, 日]) => D.forEach(k => { if (日[k]) unpack(日[k]).班.forEach(g => { if (g.影 || (DB.fs && g.現場 !== DB.fs)) return; const R = 行読(g.報告), A = R.length ? R : 行読(g.予定), 予 = !R.length;
      A.forEach(x => { const q = [k, g.現場, g.昼夜, z(x.名), z(x.社), x.単].join("|"), o = M.get(q) || { k, sid: g.現場, 現場: siteOf(g.現場).名前 || "（現場なし）", sh: g.昼夜, ...x, 人: new Map() }, p = o.人.get(w) || { 数: null, 予: true }; if (x.数 != null) p.数 = 丸((p.数 || 0) + x.数); p.予 &&= 予; o.人.set(w, p); M.set(q, o); }); }); }));
    return [...M.values()].map(o => { const [w, p] = [...o.人].sort((a, b) => a[1].予 - b[1].予 || (b[1].数 || 0) - (a[1].数 || 0))[0]; return { ...o, 数: p.数, 予: p.予, 書: w }; });
  }
  const 和 = L => { const m = new Map(); L.forEach(e => { if (e.数 != null) m.set(e.単, 丸((m.get(e.単) || 0) + e.数)); }); return m; }, 札 = L => [...和(L)].map(([u, n]) => n + u).join("・"), 升 = L => { const n = L.reduce((a, e) => a + (e.数 || 0), 0); return n ? String(丸(n)) : L.length ? "○" : ""; };
  let T = [], M明 = [];
  function 表(E, D) {
    const m = new Map(), 順 = [...new Set([...Object.values(YOTEI.S.材料 || {}).flatMap(A => A.map(r => r[0]))])].filter(v => v !== "その他"), 番 = v => { const i = 順.indexOf(v); return i >= 0 ? i : v === 外 ? 1e6 : 1e5; };
    E.forEach(e => { const k = [e.大, z(e.名), z(e.社), e.単].join("|"); if (!m.has(k)) m.set(k, { ...e, L: [] }); m.get(k).L.push(e); });
    const R = [...m.values()].sort((a, b) => 番(a.大) - 番(b.大) || a.大.localeCompare(b.大, "ja") || a.名.localeCompare(b.名, "ja") || a.社.localeCompare(b.社, "ja")); T = [{ t: "見", v: ["種類", "材料", "出どころ", "単位", "合計", ...D.map(k => String(+k.slice(8)))] }];
    R.forEach((r, i) => { const G = R.filter(x => x.大 === r.大); T.push({ t: "行", v: [R[i - 1]?.大 !== r.大 ? r.大 : "", r.名, r.社, r.単, 升(r.L), ...D.map(k => 升(r.L.filter(e => e.k === k)))] }); if (G.length > 1 && G[G.length - 1] === r) T.push({ t: "計", v: ["", `${r.大} の計`, "", "", 札(G.flatMap(x => x.L)), ...D.map(() => "")] }); });
    M明 = [{ t: "見", v: ["日", "現場", "昼夜", "種類", "材料", "数量", "単位", "出どころ", "書いた人", "予定・報告"] }, ...[...E].sort((a, b) => a.k.localeCompare(b.k) || a.現場.localeCompare(b.現場, "ja")).map(e => ({ t: "行", v: [`${+e.k.slice(0, 4)}/${+e.k.slice(5, 7)}/${+e.k.slice(8)}`, e.現場, e.sh, e.大, e.名, e.数 ?? "", e.単, e.社, e.書, e.予 ? "予定" : "報告"] }))];
  }
  function 描く() {
    const ym = DB.day.slice(0, 7), D = monthDays(ym), E = 集める(D); 表(E, D); $("info").innerHTML = 集帯(ym); const 題 = `${DB.fs ? esc(siteOf(DB.fs).名前) : "全部の現場"}　${+ym.slice(0, 4)}年${+ym.slice(5)}月`, 無 = E.filter(e => e.数 == null).length, 予 = E.filter(e => e.予).length;
    $("body").innerHTML = `<div class="paper wide noprint" id="hits" hidden></div><div class="paper wide sm" id="sumP"><h3>使用材料の種類ごと（${題}）${E.length ? `<button class="sub noprint" data-all="a">表を全部コピー</button><span class="note noprint" id="zaS"></span>` : ""}</h3>${E.length ? `<div id="zaT"></div><p class="note">作業内容の「使用材料：」の行から集めています。種類の計は、単位ごとに足しています。${予 ? `<br>このうち ${予}件は、予定に書いた数です（完了報告に材料の行がありません）。` : ""}${無 ? `<br>○＝数量が書いてない材料（${無}件。合計に入りません）。` : ""}</p>` : `<p>この月に、使用材料を書いた作業はありません。「＋予定」の窓の使用材料で入れるか、作業内容に「使用材料：砂 2袋」のように書くと、ここに出ます。</p>`}</div>${E.length ? `<div class="paper wide sm" id="zaP"><h3>使った日と現場（${題}）<button class="sub noprint" data-all="b">表を全部コピー</button><span class="note noprint" id="zbS"></span></h3><div id="zaM"></div></div>` : ""}`;
    if (E.length) {
      const 色 = R => (r, c) => ({ cls: { 見: "hd", 計: "st" }[R()[r]?.t] || "" }), a = sheet("zai" + D.length, () => T, [{ w: 110, ro: true }, { w: 210, ro: true }, { w: 110, ro: true }, { w: 44, cls: "c", ro: true }, { w: 90, cls: "r", ro: true }, ...D.map(() => ({ w: 30, cls: "c", ro: true }))], { stat: "zaS", apply: null, deco: (r, c) => ({ cls: [色(() => T)(r, c).cls, r === 0 && c > 4 ? wdCls(D[c - 5]) : ""].filter(Boolean).join(" ") }) });
      const b = sheet("zaiM", () => M明, [{ w: 84, ro: true }, { w: 160, ro: true }, { w: 44, cls: "c", ro: true }, { w: 110, ro: true }, { w: 230, ro: true }, { w: 56, cls: "r", ro: true }, { w: 44, cls: "c", ro: true }, { w: 110, ro: true }, { w: 100, ro: true }, { w: 76, cls: "c", ro: true }], { stat: "zbS", apply: null, deco: 色(() => M明) });
      $("zaT").append(a.host); a.g.render(); $("zaM").append(b.host); b.g.render(); $("body").querySelectorAll("[data-all]").forEach(x => { x.onclick = () => copyAll((x.dataset.all === "a" ? a : b).g); });
    }
    search();
  }
  return { 描く, 行読 };
})();
