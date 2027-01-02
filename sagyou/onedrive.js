"use strict";
/* 会社の OneDrive の日報を読む（普通の日報の試作の onedrive.js から。2027-01-01）。読む場所は common/config.js の 工程データ（テスト版は 99_テスト の下）。
   ・日報\個人_<名前>_<年月>.json … 1人・1か月ごと。行＝1つの現場の1日分。行.書式＝常用日報の用紙で書いた分
     日報\現場設定.json … 常用／請負　常用日報\現場_<id>.json … 記入者ごとに分ける前の日報、元請・現場の名前
     配置表データ\<年>.js の「確定」… 担当の現場と、行った人（担当の名前が黄色＝行った）
     マスタ.json・作業員名簿.json・マスタ/人.json・人_手直し.json・外注_手直し.json・現場一覧.json … 名前と現場の候補　現場_*.json・休日.json・稼働データ.json … 工程と機械の予定
   ・書くのは write だけ（自分の日報のファイル1つ。kaku.js から呼ぶ）。ほかのファイルには書かない。
   ファイル名の終わりに PC の名前が付いた、同期のときにできた写しは読まない。
   ・同じ作業は一緒に行った人の全員のファイルに入っている。現場別では中身が同じものを1つにまとめる（odMerge）。
   ・同じ日・同じ現場に作業日報の用紙で書いた分があれば、ほかの人のファイルの短い記録は現場別・集計では使わない（班.影） */
const OD = (() => {
  let 整 = () => false;   // 下の 文を整える（日報を読んだあとに入る）
  /* テスト版でも、予定（配置表・工程・機械）と名簿は本番の表を読むだけで使う（テスト用の写しは 12/2 で止まっていて、その後の夜勤などが出なかった。2027-01-01）。日報の読み書きはテスト用の場所だけ＝HON */
  const 予 = HX_CONFIG.test ? { kotei: "01NJOWDERZ6F2LIAJIHZEI7OHUJ44H2GUD", kikai: "01NJOWDESCMVESZPAWFJCK3KKPBSCGAJKG", haichi: "社内共有フォルダ/06_配置表/配置表データ" } : { kotei: HX_CONFIG.kotei.itemId, kikai: HX_CONFIG.kikai.itemId, haichi: HX_CONFIG.haichi.path };
  const HON = HX_CONFIG.kotei.itemId, GRAPH = "https://graph.microsoft.com/v1.0", VIEW = "sagyou_view";
  const nk = v => String(v ?? "").normalize("NFKC").replace(/\s/g, ""), cache = new Map(); let app = null, busy = false, SELFCO = new Set();
  const get = async (path, js) => { const r = await fetch(path.startsWith("http") ? path : GRAPH + path, { headers: { Authorization: "Bearer " + await HX.token(app) } }); if (!r.ok) { const e = new Error("OneDrive " + r.status); e.status = r.status; throw e; } return 中(r, js); };
  const root = () => `/drives/${HX_CONFIG.driveId}/items/${HON}`;
  async function list(sub, re) {
    const out = []; let url = `${root()}:/${encodeURIComponent(sub)}:/children?$top=200`;
    while (url) { const j = await get(url); j.value.forEach(x => { const m = x.file && x.name.normalize("NFC").match(re); if (m) out.push({ key: sub + "/" + x.name, id: x.id, eTag: x.eTag, url: x["@microsoft.graph.downloadUrl"], 月: m[1] || "" }); }); url = j["@odata.nextLink"] || null; }
    return out;
  }
  const HAI = 予.haichi;
  async function 配表(from) {   // 配置表の年ごとのファイル（中身は JSON を変数に入れただけの形。実行はせず、JSON の所だけを読む）
    const j = await get(`/drives/${HX_CONFIG.driveId}/root:/${HAI.split("/").map(encodeURIComponent).join("/")}:/children?$top=200`);
    return j.value.flatMap(x => { const m = x.file && x.name.normalize("NFC").match(/^(\d{4}|追加分)\.js$/); return m && (m[1] === "追加分" || m[1] >= from) ? [{ key: "配置表/" + m[1], id: x.id, eTag: x.eTag, url: x["@microsoft.graph.downloadUrl"], 月: "", js: true }] : []; });
  }
  const 中 = async (r, js) => { if (!js) return r.json(); const t = await r.text(), o = JSON.parse(t.slice(t.indexOf("= {") + 2, t.lastIndexOf("}") + 1)); return o.確定 || {}; };
  async function body(f) {
    const c = cache.get(f.key); if (c && c.eTag === f.eTag) return;
    for (let i = 0; ; i++) try {
      const r = f.url && !i ? await fetch(f.url, { cache: "no-store" }) : null, data = r && r.ok ? await 中(r, f.js) : await get(`/drives/${HX_CONFIG.driveId}/items/${f.id}/content`, f.js);
      cache.set(f.key, { eTag: f.eTag, data }); return;
    } catch (e) { if (i >= 2) throw e; await new Promise(s => setTimeout(s, 700 * (i + 1))); }
  }
  async function many(L, step) { const q = [...L], ng = []; await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = q.shift());) { try { await body(f); } catch (e) { console.warn(f.key, e); ng.push(f); } step(); } })); return ng; }

  /* 読んだファイル → この画面の形 */
  function build() {
    const files = [...cache].map(([k, v]) => [k, v.data]), 個 = files.filter(([k]) => /^日報\/個人_/.test(k.normalize("NFC"))).map(x => 重(x[0])), 常 = files.filter(([k]) => k.startsWith("常用日報/")).map(x => x[1]), 設 = (files.find(([k]) => k === "日報/現場設定.json") || [])[1]?.現場 || {};
    const full = new Map(), put = n => { if (/\s/.test(String(n || "").trim()) && !/^【/.test(n)) full.set(nk(n), String(n).trim()); };
    個.forEach(o => { put(o.名前); Object.values(o.日 || {}).forEach(d => (d.行 || []).forEach(r => { (r.人 || []).forEach(put); (r.同行 || []).forEach(put); })); });
    NAOSU.読替.forEach(x => { if (x.種 !== "作業員") return; if (!個.some(o => nk(o.名前) === nk(x.元))) full.delete(nk(x.元)); put(x.先); });
    const person = (n, own) => { n = NAOSU.替("作業員", n); const k = nk(n); if (!k || k.startsWith("【")) return ""; if (full.has(k)) return full.get(k); const L = [...full.keys()].filter(x => x.startsWith(k)); return L.length === 1 ? full.get(L[0]) : own ? "" : String(n).trim(); };   // own＝ファイルの名前。人でないもの（現場の名前など）は作業員にしない
    const S = new Map(), code = new Map(), site = (n, c) => { n = String(n || "").trim() || "（現場なし）"; const 直 = NAOSU.替("現場", n); if (直 !== n) { n = 直; c = ""; } const id = "n" + nk(n); if (!S.has(id)) S.set(id, { id, 名前: n, 期間: [], 元請: "", コード: "" }); const s = S.get(id); if (c && !s.コード) s.コード = c; return id; };
    常.forEach(o => { const s = o.現場; if (!s) return; const id = site(s.略称 || s.名前, s.コード), x = S.get(id); x.元請 = o.元請名 || ""; x.正式 = s.名前 || ""; code.set(s.id, id); });
    const jou = id => { const s = S.get(id), x = 設["c:" + s.コード] || 設["n:" + s.名前]; return x ? x.形態 === "常用" : false; };
    const owners = new Set(個.map(o => nk(o.名前)));
    const rowsOf = f => [...(f.下 || []), ...(f.外注 || [])].filter(Boolean), has = f => !!f && [...(f.上 || []), ...rowsOf(f)].some(r => r && r.some(v => v !== "" && v != null));
    const 番 = v => { let x = 2166136261; for (const c of nk(v)) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x.toString(16); };
    /* 用紙で社員の名前に付いている会社は自社とみなす。ただし次の番号の会社は、社員名簿にある人でも用紙に書いてあるとおりの会社で出す（2027-01-01 利用者の指示） */
    const 他社 = new Set(["8a838573"]);
    const 社 = new Map(), scan = f => rowsOf(f).forEach(r => { if (r[12] && owners.has(nk(r[0])) && !他社.has(番(r[12]))) { SELFCO.add(nk(r[12])); const c = String(r[12]).trim(); 社.set(c, (社.get(c) || 0) + 1); } });
    個.forEach(o => Object.values(o.日 || {}).forEach(d => (d.行 || []).forEach(r => r.書式 && scan(r.書式)))); 常.forEach(o => Object.values(o.現場?.日 || {}).forEach(scan));
    KAKU.set社名([...社].sort((a, b) => b[1] - a[1])[0]?.[0]); const co = v => SELFCO.has(nk(v)) ? SELF : 正式(String(v || "").trim()), tx = v => String(v ?? "");
    /* 作業内容の文にある「外注名＋人数」（例：○○工業 5名）も外注の人数に入れる（2027-01-01 利用者の指示）。
       会社の名前が無いもの（測量士 3名・オペ1名 など）と自社の人は入れない。予定と報告・外注の欄と文に同じ会社があれば、足さずに多いほう。「2名→3名」も多いほう */
    const 知 = new Set(); 個.forEach(o => Object.values(o.日 || {}).forEach(d => (d.行 || []).forEach(r => { (r.外注 || []).forEach(x => 知.add(String(x.業者 || "").trim())); rowsOf(r.書式 || {}).forEach(q => { if (q[12] && !SELFCO.has(nk(q[12]))) 知.add(String(q[12]).trim()); }); }))); 知.delete("");
    /* 誤って書かれた会社名を正式な名前で数える（2027-01-01 利用者の指示。元の日報と、作業内容の文は変えない）。公開する場所に会社名を書かないよう、名前の代わりに番号（誤り: 正式）で持つ。正式な名前は読んだ日報の中から探し、無ければ直さない。番号の作り方は README */
    const 誤 = { "a2d47095": "9cd374fa", "99893b99": "435fc637" }, 直 = new Map(); [...知].forEach(n => { Object.keys(誤).forEach(k => { if (誤[k] === 番(n)) 直.set(k, n); }); });
    [...知].forEach(n => { if (直.has(番(n))) 知.delete(n); }); [...知].forEach(n => { const t = NAOSU.替("業者", n); if (t !== n) { 知.delete(n); 知.add(t); } }); function 正式(v) { return NAOSU.替("業者", 直.get(番(v)) || v); }
    const JOBW = /(?:士|員|オペ|OP|オペレーター|手|役|者|長|計|自社|他|ほか|(?<!鉄|加)工)$/i;
    const 社名 = v => { const n = 正式(v.replace(/\([^)]*\)/g, "").trim()); return 知.has(n) ? n : [...知].find(k => n.startsWith(k) && /^(?:工業|建設|興業|組|株式会社)$/.test(n.slice(k.length))) || n; };
    function 文の外注(...T) { const m = new Map(); T.forEach(t => { for (const x of String(t || "").normalize("NFKC").matchAll(/([^\s\d、,・()→~:]+(?:\([^)]*\))?) ?(\d+) ?[名人](?!孔)(?: ?→ ?(\d+) ?[名人])?/g)) { const c = 社名(x[1]); if (!c || (!知.has(c) && (JOBW.test(c) || [...full.keys()].some(k => k.startsWith(nk(c)))))) continue; m.set(c, Math.max(m.get(c) || 0, +x[2], +x[3] || 0)); } }); return m; }
    const 足す = (人, 全, m, 始, 終) => { m.forEach((n, c) => { const u = n - 全.filter(p => p.会社 === c).reduce((a, p) => a + ninOf(p.名前), 0); if (u > 0) { const q = 人.find(p => p.会社 === c && !p.名前); if (q) q.名前 = u + "名"; else 人.push({ 会社: c, 名前: u + "名", 工種: "", 始, 終, 残: "" }); } }); return 人; };
    /* 作業内容の「会社名 N名」だけの行は、業者の行に同じ人数で出ていれば、作業内容からは外す（2027-01-01 利用者「業者が作業内容にもダブって出ています」）。ほかの言葉もある行は残す。
       加＝書く画面：業者の行がまだ無ければ足す。元の日報は、その作業を直して保存したときに初めて変わる（kaku.js の 元） */
    整 = (g, 全, 加) => { let 変 = false; const 計 = c => 全.filter(p => 正式(p.会社) === c).reduce((a, p) => a + ninOf(p.名前), 0), 行 = t => { const m = String(t).normalize("NFKC").trim().match(/^・?\s*([^\s\d、,・()→~:]+) ?(\d+) ?[名人]$/), c = m && 社名(m[1]); return c && 知.has(c) ? [c, +m[2]] : null; };
      if (加) { const m = new Map(); [g.予定, g.報告].join("\n").split("\n").map(行).filter(Boolean).forEach(([c, n]) => { if (n && !計(c)) m.set(c, Math.max(m.get(c) || 0, n)); }); m.forEach((n, c) => { 変 = true; const q = 全.find(p => 正式(p.会社) === c && !p.名前); if (q) { q.名前 = n + "名"; return; } const p = { 会社: c, 名前: n + "名", 工種: "", 始: g.始, 終: g.終, 残: "" }; g.人.push(p); if (全 !== g.人) 全.push(p); }); }
      ["予定", "報告"].forEach(f => { const A = String(g[f] || "").split("\n"), L = A.filter(t => { const x = 行(t); return !x || !x[1] || 計(x[0]) !== x[1]; }); if (L.length === A.length) return; g[f] = L.join("\n").replace(/\n[ 　]*\n(?:[ 　]*\n)+/g, "\n\n").trim(); 変 = true; }); return 変; };
    function detail(f, id) {   // 作業日報の用紙 → 班（昼と夜で分ける）
      /* 名前が空でも、外注の会社と始業・終業があれば1人（2027-01-02。常用日報の noNameGai と同じ決まり）。会社・工種・時間・昼夜が同じ行は「2名」のようにまとめる */
      const 空行 = new Map(), R = rowsOf(f).flatMap(r => { if (tx(r[0]).trim() || !tx(r[12]).trim() || SELFCO.has(nk(r[12])) || !r[1] || !r[2]) return [r]; const k = [12, 3, 1, 2, 4, 14].map(i => tx(r[i])).join("|"), q = 空行.get(k); if (q) { q[0] = parseInt(q[0]) + 1 + "名"; return [r.map((v, c) => [0, 1, 2, 3, 4, 12].includes(c) ? "" : v)]; } const n = [...r]; n[0] = "1名"; 空行.set(k, n); return [n]; });
      const sh = r => r[14] === "夜" ? "夜" : "昼", 人数 = s => R.filter(r => r[0] && sh(r) === s).length, L = ["昼", "夜"].filter(人数).sort((a, b) => 人数(b) - 人数(a)); if (!L.length) L.push("昼");
      const G = L.map((s, i) => { const Q = R.filter(r => (L.includes(sh(r)) ? sh(r) : L[0]) === s), m = Q.filter(r => r[0] || r[12]), t = m.find(r => r[1]) || [];
        return { 現場: id, 場所: "", 昼夜: s, 工種: "", 始: tx(t[1]), 終: tx(t[2]), 予定: i ? "" : (f.上 || []).map(r => tx(r?.[1]).trim()).filter(Boolean).join("\n"), 報告: i ? "" : [...(f.上 || []).map(r => tx(r?.[4]).trim()), tx(f.備考).trim()].filter(Boolean).join("\n"), 手: f.形態 ? f.形態 === "常用" : jou(id), 詳: true, 無印: !Q.some(r => r[14]),
          人: m.map(r => ({ 会社: owners.has(nk(r[0])) && !r[12] ? SELF : co(r[12]), 名前: isNin(r[0]) ? ninOf(r[0]) + "名" : person(r[0]), 工種: tx(r[3]), 始: tx(r[1]), 終: tx(r[2]), 残: tx(r[4]) })),
          機: Q.filter(r => r[5]).map(r => ({ 名: tx(r[5]), 規格: tx(r[6]), 数: tx(r[7]), 所有: co(r[13]), リース: "" })), 材: Q.filter(r => r[9] || r[10] || r[15]).map(r => [r[9], r[10], r[15]].map(tx)), 車: i ? [] : (f.車 || []).filter(r => r && r.some(v => v !== "" && v != null)) }; });
      足す(G[0].人, G.flatMap(g => g.人), 文の外注(G[0].予定, G[0].報告), G[0].始, G[0].終); 整(G[0], G.flatMap(g => g.人)); return G;
    }
    function simple(r, own, id) {   // 工事日報の1行 → 班
      const sh = r.区分 === "夜" ? "夜" : "昼", W = (r.作業行 || []).length ? r.作業行 : [{ 予定: "", 報告: r.作業 }], t = f => W.map(x => tx(x[f]).trim()).filter(Boolean).join("\n"), P1 = (c, n, k = "") => ({ 会社: c, 名前: n, 工種: k, 始: tx(r.始め), 終: tx(r.終わり), 残: "" });
      const me = r.本人 === false ? "" : person(own, true), N = [...new Set([me, ...[...(r.人 || []), ...(r.同行 || [])].map(n => person(n))].filter(Boolean))];
      const o = { 現場: id, 場所: tx(r.関連現場?.名前), 昼夜: sh, 工種: "", 始: tx(r.始め), 終: tx(r.終わり), 予定: t("予定"), 報告: t("報告"), 手: jou(id), 無印: !/^[昼夜]$/.test(r.区分 || ""), ...(r.用事 ? { 用事: true } : {}), 人: [...N.map(n => P1(SELF, n)), ...(r.外注 || []).filter(x => x.業者 || x.人数).flatMap(x => { const L = (Array.isArray(x.名前) ? x.名前 : tx(x.名前).split(/[、,\n]/)).map(n => n && typeof n === "object" ? [tx(n.名前).trim(), tx(n.役)] : [tx(n).trim()]).filter(n => n[0]), n = Math.max(0, (parseInt(han(x.人数)) || 0) - L.length); return [...L.map(q => P1(co(x.業者), ...q)), ...(n || !L.length ? [P1(co(x.業者), n ? n + "名" : "")] : [])]; })],
        機: (r.機械 || []).map(m => ({ 名: typeof m === "string" ? m : tx(m.名前), 規格: "", 数: "", 所有: "", リース: "" })) };
      KAKU.飾る(o, r); 足す(o.人, o.人, 文の外注(o.予定, o.報告), o.始, o.終); 整(o, o.人); return o;
    }
    const B = new Map(), at = (w, k) => { const D = B.get(w) || new Map(); B.set(w, D); const d = D.get(k) || { 天気: "", 班: [] }; D.set(k, d); return d; }, 詳 = new Set(), 温 = {};
    const addF = (w, k, f, id) => { const d = at(w, k); if (f.天気) d.天気 = f.天気; if (f.気温 !== "" && f.気温 != null) 温[id + "|" + k] = f.気温; d.班.push(...detail(f, id)); 詳.add(id + "|" + k); };
    /* 現場名のうしろに「雨天中止」などが付いた行先（コード無し）は、元の現場へまとめ、中止の文字は作業内容の頭に出す（2027-01-01 利用者の指示。元の日報は変えない）。元の現場が1つに決まらないときは、そのまま */
    const 行先 = 個.flatMap(o => Object.values(o.日 || {}).flatMap(d => (d.行 || []).filter(r => r.コード && r.行先).map(r => [nk(r.行先), r])));
    /* 行先に作業の名前が書いてあるものを、正しい現場の日報にする（2027-01-01 利用者の指示。番号の無い行先だけ。会社名と同じく、名前の代わりに番号で持つ） */
    const 現誤 = { "49f2cf77": "a9aedee" }, 現直 = r => { const q = !r.コード && 現誤[番(r.行先)], e = q && 行先.find(x => 番(x[0]) === q)?.[1]; return e ? { ...r, 行先: e.行先, コード: e.コード } : r; };
    const 別 = new Map(), 中止 = r => { r = 現直(r); const m = !r.コード && String(r.行先 || "").trim().match(/^(.+?)\s*[（(]?\s*((?:午前|午後)?(?:より|から)?(?:雨天|荒天|強風|降雪)(?:の?(?:為|ため))?(?:中止|休工|順延|延期))\s*[）)]?$/); if (!m || nk(m[1]).length < 2) return r;
      const b = nk(m[1]), 同 = 行先.filter(x => x[0] === b), L = 同.length ? 同 : 行先.filter(x => x[0].startsWith(b)); if (new Set(L.map(x => x[1].コード)).size !== 1) return r; const e = L[0][1]; 別.set(m[1], "n" + nk(e.行先)); const o = { ...r, 行先: e.行先, コード: e.コード };
      if (has(r.書式)) o.書式 = { ...r.書式, 備考: [m[2], tx(r.書式.備考).trim()].filter(Boolean).join("\n") }; else o.作業行 = [{ 予定: "", 報告: m[2] }, ...((r.作業行 || []).length ? r.作業行 : [{ 予定: "", 報告: r.作業 }])]; return o; };
    /* 配置表の本社の欄（青枠）：「本社内勤」だけなら本社、「本社内勤（現場名」なら、その日の本社の行をその現場の日報にする（2027-01-01 利用者の決まり。元の日報は変えない）。
       作業内容は日報に書いてあればそのまま、無ければ「内勤」。現場名でないもの（段取り・打合せ など）と、現場が1つに決まらないものは本社のまま。赤枠は休み */
    const hk = v => nk(v).replace(/[ヶケが]/g, "ケ").replace(/[一二三四五六七八九](?=丁目)/g, c => "一二三四五六七八九".indexOf(c) + 1), 丸 = v => hk(v).replace(/[()]/g, ""), 配日 = {}, 配名 = new Map(), 日名 = new Map(), 内 = new Map(), 本行 = new Set(), 始日 = (個.flatMap(o => Object.keys(o.日 || {})).sort()[0] || "").replace(/-.*/, "-01-01");   // 配置表は、日報のある年の初めから
    個.forEach(o => Object.values(o.日 || {}).forEach(d => (d.行 || []).forEach(r => { r = 中止(r); const q = 丸(r.行先); if (q && !/^(本社|機材センター|休み)$/.test(q) && !日名.get(q)?.コード) 日名.set(q, { 名: r.行先, コード: r.コード }); })));
    files.filter(([k]) => k.startsWith("配置表/")).sort((a, b) => a[0].localeCompare(b[0])).forEach(([, o]) => Object.entries(o).forEach(([k, v]) => { if (v?.data && k >= 始日) 配日[k] = v.data; }));
    Object.values(配日).forEach(d => [...(d.現場 || []), ...(d.外注 || [])].forEach(r => { const q = 丸(r.現場名); if (q && !配名.get(q)?.コード) 配名.set(q, { 名: String(r.現場名).trim(), コード: r.現場コード || "" }); }));
    const 内先 = (t, k) => { const m = nk(t).match(/^本社(?:内勤)?(.*)$/), x = 丸(m ? m[1] : t); if (!x || (!m && !日名.has(x) && !配名.has(x))) return null; if (日名.has(x)) return { ...日名.get(x), 記: x };
      let L = [...日名.keys()].filter(q => q.startsWith(x)); if (!L.length && x.length > 3) L = [...日名.keys()].filter(q => q.includes(x)); const 一 = L.length === 1; if (L.length > 1) { const 今 = new Set([...(配日[k].現場 || []), ...(配日[k].外注 || [])].map(r => 丸(r.現場名))); L = L.filter(q => 今.has(q)); }
      if (L.length !== 1) return 配名.has(x) ? { ...配名.get(x), 記: x } : null; const s = 日名.get(L[0]); if (一) 別.set(x, "n" + nk(s.名)); return { ...s, 記: x }; };
    Object.entries(配日).forEach(([k, d]) => (d.本社 || []).forEach(p => { const n = nk(person(p.氏名)), q = n + "|" + k; if (p.枠 === "赤" || !full.has(n) || 内.has(q)) return; const s = 内先(p.記載, k); if (s) 内.set(q, s); }));
    個.forEach(o => Object.entries(o.日 || {}).forEach(([k, d]) => { if ((d.行 || []).some(r => nk(r.行先) === "本社" && r.本人 !== false)) 本行.add(nk(person(o.名前, true)) + "|" + k); }));
    /* ファイルの名前が、名字だけならその人の分に入れる（同じ名字が2人いるときは、そのまま）。人でないもの（配置表の見出しや現場名を、人の名前として取り込んだもの）は、人の書いていない取り込みの行を使わない（2027-01-01 利用者の指示。元のファイルは変えない） */
    const 持主 = o => person(o.名前, true) || String(o.名前).trim(), 人外 = o => !person(o.名前, true), 空取 = r => /^haichi:/.test(String(r.取込 || "")) && !has(r.書式) && !(r.人 || []).length && !(r.外注 || []).length;
    const 内行 = (r, w, k) => { const 本 = nk(r.行先) === "本社", form = has(r.書式), own = r.本人 === false ? "" : person(w, true), N = [...new Set((form ? rowsOf(r.書式).map(q => q[0]).filter(n => n && !isNin(n)) : [own, ...(r.人 || []), ...(r.同行 || [])]).map(n => person(n)).filter(Boolean))], 先 = N.map(n => 内.get(nk(n) + "|" + k)), s = 先[0];
      const W = (r.作業行 || []).length ? r.作業行.flatMap(x => [x.予定, x.報告]) : [r.作業], 空 = !form && W.every(x => !nk(x) || (s && 丸(x) === s.記));
      if (本 && s && 先.every(x => x && x.名 === s.名)) return { ...r, 行先: s.名, コード: s.コード, 内: true, ...(空 ? { 作業: "内勤", 作業行: [] } : {}) };
      if (本) { const 抜 = N.filter((n, i) => 先[i] && n !== own && 本行.has(nk(n) + "|" + k)); return 抜.length ? { ...r, 抜 } : r; }   // 何人かをまとめた本社の用紙からは、現場へ移した人だけを外す
      return s && N.length === 1 && 空 && 丸(r.行先) === 丸(s.名) ? { ...r, 内: true, 作業: "内勤", 作業行: [] } : r; };
    個.forEach(o => { const w = 持主(o), 外 = 人外(o); Object.entries(o.日 || {}).forEach(([k, d]) => (d.行 || []).forEach(r => { if ((外 && 空取(r)) || 取込済(r, d.行)) return; r = 内行(中止(r), w, k); const id = site(r.行先, r.コード), D = at(w, k), i = D.班.length; if (has(r.書式)) addF(w, k, r.書式, id); else D.班.push(simple(r, w, id)); D.班.slice(i).forEach(g => { if (has(r.書式)) { g.合 = r.書式.合; g.連 = r.書式.連携; } else if (MATOME.人手(r)) g.源 = [r.id, MATOME.札(r, o.名前)]; if (r.内) g.内 = true; if (自作(r)) g.自作 = true; if (r.直) g.直 = r.直; if (nk(w) !== nk(o.名前)) g.別名 = String(o.名前).trim(); if (r.抜) g.抜 = r.抜; if (r.予定の変更) g.変更 = r.予定の変更; const 区 = r.詳しく?.区?.[g.昼夜]; if (区) g.区 = Object.fromEntries(Object.entries(区).map(([c, v]) => [co(c), { ...v }])); }); if (d.天気 && !D.天気) D.天気 = d.天気; })); });
    const 個詳 = new Set(詳); 常.forEach(o => { const id = o.現場 && code.get(o.現場.id); Object.entries(o.現場?.日 || {}).forEach(([k, f]) => { if (has(f) && !個詳.has(id + "|" + k)) addF((f.担当者 && person(f.担当者)) || "（記入者なし）", k, f, id); }); });
    const 昼夜 = new Map(); B.forEach((D, w) => { const n = person(w, true); if (n) D.forEach((d, k) => d.班.forEach(g => { const q = n + "|" + k + "|" + g.現場; 昼夜.set(q, (昼夜.get(q) || "") + g.昼夜); })); });   // 本人の日報に書いてある昼夜
    B.forEach((D, w) => D.forEach((d, k) => d.班.forEach(g => { if (g.詳) return; const L = g.人.filter(p => p.会社 === SELF && p.名前 !== person(w, true) && 昼夜.has(p.名前 + "|" + k + "|" + g.現場) && !昼夜.get(p.名前 + "|" + k + "|" + g.現場).includes(g.昼夜)).map(p => p.名前); if (L.length) g.抜 = [...(g.抜 || []), ...L]; })));   // 同行者に書いてあっても、本人の昼夜が違えば現場別・集計ではここに数えない
    const 詳人 = new Set(); B.forEach(D => D.forEach((d, k) => d.班.forEach(g => { if (g.詳) g.人.forEach(p => 詳人.add([g.現場, k, p.名前].join("|"))); })));
    /* 1つにまとめる（2027-01-02 利用者の指示）：用紙のある現場は用紙が日報。ほかの人の短い記録から、用紙に無い人・機械・作業内容を用紙に足して数える（同じ人は1回だけ、人数だけの外注は多いほう。決まりは common/matome.js と同じ）。
       スマホ・詳細日報で、もう用紙に入れた記録（書式.合）は足さない。元の日報は変えない */
    const 用 = new Map(); B.forEach(D => D.forEach((d, k) => d.班.forEach(g => { if (g.詳) { const q = g.現場 + "|" + k; if (!用.has(q)) 用.set(q, []); 用.get(q).push(g); } })));
    B.forEach(D => D.forEach((d, k) => d.班.forEach(g => { const F = !g.詳 && !g.内 && g.源 && 用.get(g.現場 + "|" + k); if (!F || F.some(x => x.合?.[g.源[0]] === g.源[1])) return;
      const 済 = new Set(F.flatMap(x => [...MATOME.前の(MATOME.前札({ 合: x.合, 連携: x.連 }, g.源[0]))])), o = F.find(x => x.昼夜 === g.昼夜) || F[0], 全 = F.flatMap(x => x.人), 文 = nk(F.map(x => x.予定 + x.報告).join("")), P = g.人.filter(p => p.名前 && !(g.抜 || []).includes(p.名前) && !済.has(MATOME.人印(p.会社, p.名前))), 名 = P.filter(p => !isNin(p.名前)), 前数 = new Map(); P.forEach(p => 前数.set(p.会社, 全.filter(x => x.会社 === p.会社).reduce((a, x) => a + ninOf(x.名前), 0)));
      名.forEach(p => { if (!全.some(x => nk(x.名前) === nk(p.名前))) { o.人.push({ ...p }); 全.push(p); } });
      前数.forEach((前, c) => { const 今 = 全.filter(x => x.会社 === c), 名数 = 今.filter(x => !isNin(x.名前) && x.名前).length, 要 = Math.max(0, Math.max(前, P.filter(p => p.会社 === c).reduce((a, p) => a + ninOf(p.名前), 0)) - 名数); let 差 = 要 - 今.filter(x => isNin(x.名前)).reduce((a, x) => a + ninOf(x.名前), 0);
        if (差 > 0) o.人.push({ ...(P.find(p => p.会社 === c && isNin(p.名前)) || P.find(p => p.会社 === c)), 名前: 差 + "名" }); F.forEach(x => x.人.slice().reverse().forEach(p => { if (差 >= 0 || p.会社 !== c || !isNin(p.名前)) return; const n = ninOf(p.名前), 残 = Math.max(0, n + 差); 差 += n - 残; if (残) p.名前 = 残 + "名"; else x.人.splice(x.人.indexOf(p), 1); })); });
      g.機.forEach(m => { if (m.名 && !済.has(MATOME.機印(m.名 + (m.規格 || ""))) && !F.some(x => x.機.some(q => nk(q.名 + (q.規格 || "")) === nk(m.名 + (m.規格 || ""))))) o.機.push({ ...m }); });
      ["予定", "報告"].forEach(f => { const A = String(g[f] || "").split("\n").filter(l => l.trim() && !済.has(MATOME.文印(l)) && !文.includes(nk(l))); if (A.length) o[f] = [o[f], ...A].filter(Boolean).join("\n"); }); })));
    B.forEach(D => D.forEach(d => d.班.forEach(g => { delete g.合; delete g.連; delete g.源; })));
    const 日報 = {}; [...B].sort((a, b) => full.has(nk(b[0])) - full.has(nk(a[0])) || a[0].localeCompare(b[0], "ja")).forEach(([w, D]) => { const o = {}; D.forEach((d, k) => {
      d.班 = d.班.filter(g => { if (g.詳) return true; const F = d.班.filter(x => x.詳 && x.現場 === g.現場); if (!F.length) return true;   // 自分が用紙でも書いた現場は、短い記録に用紙に無いことがあるときだけ「工事日報の記録」として並べる
        const T = nk(F.map(x => x.予定 + x.報告 + x.人.map(q => q.会社 + q.名前) + x.機.map(m => m.名)).join("")), more = [...(g.予定 + "\n" + g.報告).split("\n"), ...g.人.map(q => isNin(q.名前) ? "" : q.名前), ...g.機.map(m => m.名)].some(x => x && !T.includes(nk(x))); if (more) { if (F.some(x => x.昼夜 === g.昼夜)) g.添 = true; else g.場所 = "（工事日報の記録）" + g.場所; } return more; });
      d.班 = d.班.filter((g, i) => g.詳 || g.予定 || g.報告 || g.場所 || g.機.length || !d.班.some((x, j) => j !== i && !x.詳 && x.現場 === g.現場 && x.昼夜 === g.昼夜 && (x.予定 || x.報告) && g.人.every(p => x.人.some(q => q.会社 === p.会社 && q.名前 === p.名前))));   // 中身の無い、同じ現場の行は出さない
      d.班.forEach((g, i) => { g.id = i + 1; if (!g.詳 && 詳.has(g.現場 + "|" + k) && !(g.内 && g.人.some(p => p.会社 === SELF && !詳人.has([g.現場, k, p.名前].join("|"))))) g.影 = true; });   // 内勤の人は、用紙に名前が無ければ用紙と並べて出す
      if (d.班.length) o[k] = pack(d); }); if (Object.keys(o).length) 日報[w] = o; });
    const last = {}; Object.values(日報).forEach(D => Object.entries(D).forEach(([k, d]) => d.班.forEach(g => { if (!last[g.現場] || last[g.現場] < k) last[g.現場] = k; })));
    /* 配置表 → 日ごとの {場: 現場の行, 他: 本社・機材センター・休み} */
    const K1 = new Map(), K2 = new Map(), 入 = (m, k, id) => m.set(k, m.has(k) && m.get(k) !== id ? "" : id);
    S.forEach(s => { 入(K1, hk(s.名前).replace(/[()]/g, ""), s.id); 入(K2, hk(s.名前).replace(/\(.*?\)/g, ""), s.id); });
    別.forEach((id, n) => { if (!K1.has(hk(n))) K1.set(hk(n), id); });   // 中止の付いた名前をまとめたときの短い名前。配置表に同じ短い名前があれば、同じ現場にする
    /* 配置表が、現場一覧の名前の頭（地名）を省いて書いているとき：一覧の中に、その字で終わる現場が1つだけなら、同じ現場とみる（2027-01-02 利用者の指示「まとめて公開する」。配置表は変えない） */
    const 尾 = new Map(), 略 = n => { const q = hk(n).replace(/[()]/g, ""); if (!尾.has(q)) { const L = q.length < 5 ? [] : [...new Set(MST.現場.map(x => String(x.名前 || "").trim()).filter(m => { const h = hk(m).replace(/[()]/g, ""); return h !== q && h.endsWith(q); }))]; 尾.set(q, L.length === 1 ? K1.get(hk(L[0]).replace(/[()]/g, "")) || "" : ""); } return 尾.get(q); };
    const 場id = n => { n = NAOSU.替("現場", n); return K1.get(hk(n).replace(/[()]/g, "")) || K2.get(hk(n).replace(/\(.*?\)/g, "")) || 略(n) || "h:" + String(n).trim(); }, 配 = {}, 初 = (Object.values(日報).flatMap(D => Object.keys(D)).sort()[0] || "").replace(/-.*/, "-01-01"), 黄 = new Map(), 候 = new Map();
    const 夜 = v => /夜/.test(v || "") ? "夜" : "昼", 生 = {}; files.filter(([k]) => k.startsWith("配置表/")).sort((a, b) => a[0].localeCompare(b[0])).forEach(([, o]) => Object.entries(o).forEach(([k, v]) => { if (k >= 初 && v?.data) 生[k] = v.data; }));
    const 誰 = n => { const k = nk(n); if (!候.has(k)) 候.set(k, full.has(k) ? [full.get(k)] : k ? [...full.keys()].filter(x => x.startsWith(k)).map(x => full.get(x)) : []); return 候.get(k); };
    Object.entries(生).forEach(([k, d]) => [...(d.現場 || []), ...(d.外注 || [])].forEach(r => { if (!r.担当が行った || 誰(r.担当).length < 2) return; const id = 場id(r.現場名); 誰(r.担当).forEach(w => { if (日報[w]?.[k]?.班.some(g => g.現場 === id)) { const q = nk(r.担当) + "|" + w; 黄.set(q, (黄.get(q) || 0) + 1); } }); }));
    const 担当 = n => { const L = 誰(n), q = w => 黄.get(nk(n) + "|" + w) || 0; return L.length < 2 ? L[0] || "" : [...L].sort((a, b) => q(b) - q(a))[0]; };   // 同じ苗字の人がいるときは、黄色の日に本人の日報がある人のほう
    Object.entries(生).forEach(([k, d]) => { const m = new Map(), at = (r, sh) => { const id = 場id(r.現場名), 担 = 担当(r.担当), q = [id, sh, 担].join("|"); if (!m.has(q)) m.set(q, { id, 担, 行: false, 昼夜: sh, 人: [], 外: [], 内容: "" }); const x = m.get(q); if (r.担当が行った) x.行 = true; const t = tx(r.作業内容).trim(); if (t && !nk(x.内容).includes(nk(t))) x.内容 = [x.内容, t].filter(Boolean).join("\n"); return x; };
      (d.現場 || []).forEach(r => { if (!nk(r.現場名)) return; const x = at(r, 夜(r.区分)); (r.作業員 || []).forEach(p => { const n = person(p.氏名); if (n && !x.人.includes(n)) x.人.push(n); }); });
      (d.外注 || []).forEach(r => { if (!nk(r.現場名) || (r.取りやめ && !r.担当が行った)) return; const x = at(r, 夜(r.昼夜)); if (r.取りやめ) return; const c = 社名(tx(r.業者)); if (!c) return; const y = x.外.find(z => z[0] === c), n = Number(r.員数) || 0; if (y) y[1] = Math.max(y[1], n); else x.外.push([c, n]); });
      const L = [...m.values()].filter(x => { const y = [...m.values()].filter(z => z !== x && z.id === x.id && z.担 === x.担); return x.人.length || x.外.length || x.内容 || !y.some(z => z.人.length || z.外.length || z.内容); });   // 昼夜の両方にあって片方が空なら、空のほうは出さない
      m.forEach(x => { if (x.行) L.filter(z => z.id === x.id && z.担 === x.担).slice(0, L.includes(x) ? 0 : 1).forEach(z => { z.行 = true; }); });
      const 休 = (d.休み || []).flat().map(n => person(n)).filter(n => full.has(nk(n))), 機 = d.機材センター || {}, 本 = [], 種 = {}, 休種 = t => /有給|有休/.test(t) ? "有給" : /明け/.test(t) ? "明け休み" : t.trim() || "その他";
      (d.本社 || []).forEach(p => { const n = person(p.氏名); if (!full.has(nk(n))) return; if (p.枠 === "赤") { 種[n] = 休種(tx(p.記載)); if (!休.includes(n)) 休.push(n); return; } const s = 内.get(nk(n) + "|" + k); if (!s) { 本.push(n); return; }
        if (日報[n]?.[k]) return; const id = 場id(s.名), x = L.find(z => z.id === id && z.昼夜 === "昼"); if (!x) L.push({ id, 担: "", 行: false, 昼夜: "昼", 人: [n], 外: [], 内容: "内勤" }); else if (!x.人.includes(n)) x.人.push(n); });   // 日報がまだ無い人は、配置表の行先として現場に出す
      配[k] = { 場: L, 他: [{ id: 場id("本社"), 人: 本 }, { id: 場id("機材センター"), 人: (機.人 || []).map(p => person(p.氏名)), 内容: tx(機.作業内容).trim(), 全: true }, { id: 場id("休み"), 人: 休, 種 }] }; });
    S.forEach(s => { s.常 = jou(s.id); });
    const 他現場 = []; MST.現場.forEach(x => { const n = String(x.名前 || x.正式名 || "").trim(); if (!n || NAOSU.替("現場", n) !== n || S.has("n" + nk(n)) && last["n" + nk(n)]) return; const y = 設["c:" + x.コード] || 設["n:" + n]; 他現場.push({ id: "n" + nk(n), 名前: n, コード: x.コード || "", 期間: [], 元請: x.元請 || "", 常: !!y && y.形態 === "常用" }); });
    return { 日報, 配, 他現場, 現場: [...S.values()].filter(s => last[s.id]).sort((a, b) => last[b.id].localeCompare(last[a.id]) || a.名前.localeCompare(b.名前, "ja")), 気温: 温 };
  }
  function show(first) {
    const N = build(), v = first ? (() => { try { return JSON.parse(localStorage.getItem(VIEW)) || {}; } catch { return {}; } })() : DB; if (!Object.keys(N.日報).length) return false;
    const t = new Date().toLocaleDateString("sv"), 新 = Object.entries(N.日報).filter(([w]) => /\s/.test(w) && !/^【/.test(w)).map(([w, D]) => [w, Object.keys(D).filter(k => k <= t).sort().pop() || ""]).sort((a, b) => b[1].localeCompare(a[1]))[0];   // 初めて開いたときは、いちばん新しい日報のある人
    const days = [...new Set(Object.values(N.日報).flatMap(D => Object.keys(D)))].sort();
    const 私 = KAKU.me(), 私の = 私 && (Object.keys(N.日報).find(w => nk(w) === nk(私)) || 私); if (私の) N.日報[私の] ||= {}; const q = first ? 問 : {};
    DB = { od: true, ready: true, 手人工: {}, ...N, me: (q.w && Object.keys(N.日報).find(w => nk(w) === nk(q.w))) || (first && 私の) || (N.日報[v.me] ? v.me : 新 ? 新[0] : Object.keys(N.日報)[0]), sid: /^h:/.test(v.sid || "") || [...N.現場, ...N.他現場].some(s => s.id === v.sid) ? v.sid : N.現場[0].id, view: first ? "f" : v.view || "f", jsum: v.jsum, mode: v.mode, jo: v.jo, zen: v.zen, zk: v.zk, fs: first ? "" : v.fs, q: first ? "" : v.q, day: first ? q.d || t : v.day };
    undo = []; redo = [];
    if (first && nk(DB.me) !== nk(私) && !q.d && !dayMap()[DB.day]) nearDay(0, true); api.old = false; 候補(); load(); render(); if (first && q.name) 現場へ(q); return true;
  }
  /* 名前・会社・現場の候補と、工程・機械の予定 */
  const MST = { 現場: [] }, 問 = Object.fromEntries(new URLSearchParams(location.search)); 問.w ||= 問.p || ""; let 全 = false, 頭月 = "", 有月 = null, 待表 = false;
  const item = async (base, name) => { try { return await get(`/drives/${HX_CONFIG.driveId}/items/${base}:/${name.split("/").map(encodeURIComponent).join("/")}:/content`); } catch (e) { if (e.status !== 404) console.warn(name, e); return null; } };
  async function 候補を読む() {
    const そろえ = get(`${root()}:/${NAOSU.F.split("/").map(encodeURIComponent).join("/")}:/content`).then(NAOSU.置く, e => { if (e.status !== 404) console.warn("そろえ", e); });
    /* 「予定を足す」で機械・材料を分類から選ぶ一覧（tools\機械材料一覧を作る.py で作る）と、自社の機械の小分類（稼働表の単価表の種別）。読めなくても、名前を打てば書ける */
    const 選 = Promise.all([get(`${root()}:/${["日報", "作業日報_機械材料.json"].map(encodeURIComponent).join("/")}:/content`).catch(e => { if (e.status !== 404) console.warn("機械材料", e); return null; }), item(予.kikai, "単価表.json")]);
    /* マスターで 完了・削除 にした現場（候補に出さない）。テスト版は、本番のマスターの分に、テスト版のマスターの分を重ねる */
    const 二 = [...new Set([予.kotei, HX_CONFIG.kotei.itemId])], 重 = n => Promise.all(二.map(b => item(b, `マスタ/${n}_手直し.json`))).then(L => L.filter(Boolean).reduce((a, b) => HX.fixOver(a, b), null)), 印読 = Promise.all([重("現場"), 重("機械"), 重("元請")]);
    const KI = 予.kikai, HON = 予.kotei, [m, w, t, g, k, r, 人, 直, 外] = await Promise.all([item(HON, "マスタ.json"), item(HON, "作業員名簿.json"), item(HON, "退職者.json"), item(KI, "現場一覧.json"), item(KI, "稼働データ.json"), item(HON, "休日.json"), item(HON, "マスタ/人.json"), 重("人"), 重("外注")]);
    /* 名簿の画面・マスターの画面で足した・直した・外した人と会社も入れる（2027-01-01 利用者の指示）。合わせ方は common/master.js の HX.people・HX.gaichu。
       人.json は手で作り直すまで新しくならないので、そこに無い人は前からの マスタ.json・作業員名簿.json から足す */
    const 名 = x => String(x?.名前 ?? x ?? "").trim(), 今 = new Date().toLocaleDateString("sv").slice(0, 7), 元 = [...((人 || {}).人 || [])], 有 = new Set(元.map(x => nk(名(x))));
    for (const 区分 of ["社員", "従業員", "外注"]) for (const x of [...((w || {})[区分] || []), ...((m || {})[区分] || [])]) { const n = 名(x); if (n && !有.has(nk(n))) { 有.add(nk(n)); 元.push({ 名前: n, 区分, 会社: x?.会社 || "", 職種: x?.職種 || "", ふりがな: x?.ふりがな || "" }); } }
    const P = HX.people({ 人: 元 }, 直, t), 出 = P.filter(p => HX.activeOn(p, 今)), 形 = p => [名(p), String(p.職種 || ""), String(p.ふりがな || "")];
    MST.人 = 出.filter(p => p.区分 !== "外注").map(形);
    const 社 = new Map(HX.gaichu(m, { 人: P }, 外).map(r => [r._k.slice(2), r])); MST.外 = new Map(); MST.消 = { 社: new Set([...社.values()].filter(r => r.外す || r.完了).flatMap(r => [r.名前, r.略称].filter(Boolean).map(HX.normName))), 人: new Set(P.filter(p => p.外す || p.完了).map(p => nk(名(p)))) }; 社.forEach(r => { if (!r.外す && !r.完了) MST.外.set(r.略称 || r.名前, []); });
    出.forEach(p => { if (p.区分 !== "外注" || !p.会社) return; const r = 社.get(HX.normName(p.会社)); if (r && !r.外す && !r.完了) MST.外.get(r.略称 || r.名前).push(形(p)); });
    MST.現場 = (g || {}).現場 || []; MST.元請正 = 元請正を作る(MST.現場.map(x => x.元請)); YOTEI.S.kikai = k; YOTEI.S.K.rest = (r || {}).休み || [];
    const L = []; let url = `/drives/${HX_CONFIG.driveId}/items/${HON}/children?$top=200`; while (url) { const j = await get(url); j.value.forEach(x => { if (x.file && /^現場_[^-]+\.json$/.test(x.name.normalize("NFC"))) L.push(x.name); }); url = j["@odata.nextLink"] || null; }
    YOTEI.S.K.sites = (await Promise.all(L.map(n => item(HON, n)))).filter(x => x && !x.消した); await そろえ; const [品, 単] = await 選, 印 = await 印読; MST.印 = 印[0] || { 行: {} }; MST.印見 = null; const 正0 = MST.元請正, 付 = HX.coNamer(印[2]); MST.元請正 = v => 付(正0(v)); MST.揺 = { 業者: HX.yure([...社.values()].map(r => ({ ...r, 名前: r.略称 || r.名前 }))), 現場: HX.yure(HX.genbaRows(印[0], MST.現場)) }; const 機消 = HX.offKikai(印[1]); YOTEI.S.機消 = 機消.id; YOTEI.S.リース = Object.fromEntries(Object.entries((品 || {}).会社 || {}).map(([c, A]) => [c, A.filter(x => !機消.リース.has(HX.leaseKey(c, x[2], x[3])))])); YOTEI.S.材料 = (品 || {}).材料 || {}; YOTEI.S.種別 = (単 || {}).対応 || {};
    MST.正 = P.map(名); MST.区 = new Map(P.map(p => [nk(名(p)), p.区分]));
    MST.退 = new Map(((t || {}).人 || []).filter(x => x.最後の月).map(x => [nk(x.名前), x.最後の月])); P.forEach(p => { if (p.最後の月) MST.退.set(nk(名(p)), p.最後の月); else if (p.外す && !MST.退.has(nk(名(p)))) MST.退.set(nk(名(p)), ""); });
  }
  /* 退社した人は、最後の月の次の月から、記入者にも候補にも出さない。過去の月の記録はそのまま（全アプリ共通の決まり。退職者.json と名簿の画面）。最後の月が無く「外す」だけの人は、いつでも出さない */
  const 受持 = (id, w) => { const s = siteOf(id), x = MST.現場.find(x => (s.コード && String(x.コード) === String(s.コード)) || [x.名前, x.略称, x.正式名].some(n => n && "n" + nk(n) === id)); return !!x?.担当 && nk(w).startsWith(nk(x.担当)); };   // 現場一覧の担当
  const 去 = (n, 月) => { const v = MST.退?.get(nk(n)); return v != null && 月 > v; };
  function 候補() {
    const 今 = new Date().toLocaleDateString("sv").slice(0, 7);
    if (!MST.人) return; Object.keys(MASTER).forEach(c => { delete MASTER[c]; }); MASTER[SELF] = MST.人.filter(x => NAOSU.替("作業員", x[0]) === x[0]); MST.外.forEach((L, c) => { const t = MASTER[NAOSU.替("業者", c)] ||= []; L.forEach(x => { if (NAOSU.替("作業員", x[0]) === x[0] && !t.some(y => nk(y[0]) === nk(x[0]))) t.push(x); }); });
    Object.values(DB.日報).forEach(D => Object.values(D).forEach(d => d.下.forEach(r => { if (r[12] && r[12] !== SELF && !MST.消.社.has(HX.normName(r[12]))) { MASTER[r[12]] ||= []; if (r[0] && !isNin(r[0]) && !MST.消.人.has(nk(r[0])) && !去(r[0], 今) && !MASTER[r[12]].some(x => nk(x[0]) === nk(r[0]))) MASTER[r[12]].push([r[0], r[3] || ""]); } }))); NAOSU.かな入れ(); fillLists();
  }
  const 書き中 = () => KAKU.待ち || document.querySelector("dialog[open]") || document.activeElement?.closest("#body .nis");
  const 出す = first => { if (!first && DB.ready && 書き中()) { 待表 = true; return true; } 待表 = false; return show(first); };
  setInterval(() => { if (待表 && !書き中()) { 待表 = false; show(false); } }, 2000);
  /* 自分のファイル（読んだ中身。まだ無い月は空） */
  const 鍵 = k => `日報/個人_${YOTEI.nk(DB.me)}_${k.slice(0, 7)}.json`, 探す = f => [...cache.keys()].find(x => x.normalize("NFC") === f.normalize("NFC")), 写 = o => JSON.parse(JSON.stringify(o));
  /* 直した分は別のファイルに持つ（2027-01-01 利用者「取込済の日報を編集したら、元データを直すのではなく、編集した内容を別で保存する」）。
     元＝日報\個人_<名>_<年月>.json、直し＝日報\直し_<名>_<年月>.json（ほかのアプリは「個人_」だけを読むので、直しは見えない）
     直し.日[k] ＝ { 行: { 行のid: { 行: 直したあとの行（消したときは null）, 元更新 } }, 天気, 取, 順 }。画面では、元の上に直しを重ねて出す。
     この画面で作った作業（自作）は元の記録を変えないので、今までどおり 個人_ に入れて、ほかのアプリにも出す */
  const 直名 = f => f.normalize("NFC").replace("日報/個人_", "日報/直し_"), 合 = new Map(), 空の = f => { const m = f.normalize("NFC").match(/個人_(.+)_(\d{4}-\d{2})\.json$/); return { 形式: "私の日報", 版: 1, 名前: nk(DB?.me) === nk(m?.[1]) ? DB.me : m?.[1] || "", 月: m?.[2] || "", 日: {} }; };
  function 重ねる(o, n) {
    const d = 写(o); Object.entries(n?.日 || {}).forEach(([k, x]) => { const e = d.日[k] ||= { 行: [], 報告: null }; e.行 = (e.行 || []).flatMap(r => { const c = x.行?.[r.id]; return !c ? [r] : c.行 ? [{ ...写(c.行), 直: (r.更新 || "") === c.元更新 ? 1 : 2 }] : []; });
      if (x.天気 != null) e.天気 = x.天気; if (x.取?.length) e.取りやめ = [...(e.取りやめ || []), ...写(x.取)]; if (x.順) { const at = r => { const i = x.順.indexOf(r.id); return i < 0 ? 999 : i; }; e.行.sort((a, b) => at(a) - at(b)); } });
    return d;
  }
  function 重(f) { const q = f.normalize("NFC"), a = cache.get(探す(f)), b = cache.get(探す(直名(f))), c = 合.get(q); if (c && c.a === a && c.b === b) return c.d; const d = 重ねる(a ? a.data : 空の(f), b?.data); 合.set(q, { a, b, d }); return d; }
  const myFile = k => 重(鍵(k));
  const 路 = f => `${GRAPH}${root()}:/${f.split("/").map(encodeURIComponent).join("/")}`, 札H = async () => ({ Authorization: "Bearer " + await HX.token(app) }), 誤り = (r, t) => Object.assign(new Error(t + " " + r.status), { status: r.status });
  async function 取る(f, blank) {
    const m = await fetch(路(f), { headers: await 札H() }); if (!m.ok && m.status !== 404) throw 誤り(m, "読み込み"); if (!m.ok) return { data: blank(), eTag: null };
    const j = await m.json(), c = await fetch(j["@microsoft.graph.downloadUrl"], { cache: "no-store" }); if (!c.ok) throw 誤り(c, "中身"); return { data: await c.json(), eTag: j.eTag };
  }
  async function 置く(f, data, eTag) {
    const r = await fetch(路(f) + ":/content" + (eTag ? "" : "?@microsoft.graph.conflictBehavior=fail"), { method: "PUT", headers: { ...await 札H(), "Content-Type": "application/json", ...(eTag ? { "If-Match": eTag } : {}) }, body: JSON.stringify(data) });
    if (!r.ok) throw 誤り(r, "保存"); cache.set(探す(f) || f, { eTag: (await r.json()).eTag, data });
  }
  async function write(f, blank, fn) { const { data, eTag } = await 取る(f, blank); fn(data); await 置く(f, data, eTag); }
  const 裸 = r => { const { 直, ...x } = r; return x; }, 比 = r => { const { 直, 更新, 記入者, ...x } = r; if (x.書式) { const { 更新: _, ...y } = x.書式; x.書式 = y; } return JSON.stringify(x); }, 今 = () => { const d = new Date(); return d.toLocaleDateString("sv") + " " + d.toTimeString().slice(0, 8); };
  /* 重ねたあとの中身 M を、元 o と直し n に分ける。元の側で変わるのは、この画面で作った作業だけ */
  function 分ける(o, n, M) {
    const O = 写(o), N = 写(n); let 元変 = false;
    Object.entries(M.日 || {}).forEach(([k, m]) => {
      const 旧 = o.日?.[k], R = 旧?.行 || [], 取込 = R.some(r => !自作(r)), 前 = n.日?.[k] || {}, x = { ...写(前), 行: 写(前.行 || {}) }, 有 = new Map((m.行 || []).map(r => [r.id, r])); let 変 = false; const 行 = [];
      R.forEach(r => { const c = 有.get(r.id); if (自作(r)) { if (!c) { 変 = true; return; } if (比(c) !== 比(r)) { 変 = true; 行.push(裸(c)); } else 行.push(r); return; }
        行.push(r); if (!c) x.行[r.id] = { 行: null, 元更新: 前.行?.[r.id]?.元更新 ?? (r.更新 || "") }; else if (比(c) === 比(r)) delete x.行[r.id]; else if (!前.行?.[r.id]?.行 || 比(c) !== 比(前.行[r.id].行)) x.行[r.id] = { 行: 裸(c), 元更新: r.更新 || "" }; });
      (m.行 || []).forEach(r => { if (!R.some(q => q.id === r.id)) { 変 = true; 行.push(裸(r)); } });
      const 前天 = 前.天気 ?? (旧?.天気 || ""), 天変 = (m.天気 || "") !== 前天, 旧取 = [...(旧?.取りやめ || []), ...(前.取 || [])], 取変 = JSON.stringify(m.取りやめ || []) !== JSON.stringify(旧取), 順 = (m.行 || []).map(r => r.id);
      if (取込) { if (天変) { if ((m.天気 || "") === (旧?.天気 || "")) delete x.天気; else x.天気 = m.天気 || ""; } if (取変) x.取 = (m.取りやめ || []).filter(a => !(旧?.取りやめ || []).some(b => JSON.stringify(a) === JSON.stringify(b)));
        if (JSON.stringify(順) !== JSON.stringify(行.map(r => r.id).filter(id => 有.has(id)))) x.順 = 順; else delete x.順; }
      else { if (天変 || 取変 || JSON.stringify(順) !== JSON.stringify(R.map(r => r.id))) 変 = true; 行.sort((a, b) => 順.indexOf(a.id) - 順.indexOf(b.id)); }
      if (変) { 元変 = true; const e = (O.日 ||= {})[k] ||= { 行: [], 報告: null }; e.行 = 行; if (!取込) { if (天変) e.天気 = m.天気 || ""; if (取変) e.取りやめ = m.取りやめ || []; } if (!e.報告 && m.報告 && 行.some(r => 自作(r) && (r.作業行 || []).some(y => y.報告))) e.報告 = m.報告; e.更新 = 今(); }
      if (!Object.keys(x.行).length) delete x.行; if (Object.keys(x).length) { (N.日 ||= {})[k] = x; } else if (N.日) delete N.日[k];
    });
    if (元変) O.更新 = 今(); const 直変 = JSON.stringify(N.日 || {}) !== JSON.stringify(n.日 || {}); if (直変) N.更新 = 今(); return { O, N, 元変, 直変 };
  }
  async function 保存(f, blank, fn) {   // 読み直した元と直しを重ね、変えた所を入れてから、2つに分けて書く。変わったほうだけを書く（直しが先）
    const g = 直名(f), [a, b] = await Promise.all([取る(f, blank), 取る(g, () => ({ 形式: "作業日報の直し", 版: 1, 名前: blank().名前, 月: blank().月, 日: {} }))]), M = 重ねる(a.data, b.data); fn(M);
    const { O, N, 元変, 直変 } = 分ける(a.data, b.data, M); if (直変) await 置く(g, N, b.eTag); if (元変) await 置く(f, O, a.eTag); else if (a.eTag) cache.set(探す(f) || f, a);
  }
  const 消した = k => { const f = 鍵(k), x = cache.get(探す(直名(f)))?.data.日?.[k]?.行 || {}, R = cache.get(探す(f))?.data.日?.[k]?.行 || []; return R.filter(r => x[r.id] && !x[r.id].行); };   // 取り込み済みの作業のうち、この画面で消したもの（元の記録には残っている）
  async function 元へ(k, rid) { await write(直名(鍵(k)), () => ({ 日: {} }), d => { const x = d.日?.[k]; if (!x?.行) return; delete x.行[rid]; if (!Object.keys(x.行).length) delete x.行; if (!Object.keys(x).length) delete d.日[k]; d.更新 = 今(); }); }
  const siteFor = r => { const n = NAOSU.替("現場", String(r.行先 || "").trim() || "（現場なし）"), id = "n" + nk(n), s = siteOf(id); if (s.id) return s; const x = { id, 名前: n, コード: r.コード || "", 期間: [], 元請: "" }; (DB.他現場 ||= []).push(x); return x; };
  const formId = s => { for (const [k, v] of cache) { const o = k.startsWith("常用日報/") && v.data.現場; if (o && ((s.コード && String(o.コード) === String(s.コード)) || (!s.コード && [o.名前, o.略称].some(n => nk(n) === nk(s.名前))))) return o.id; } return s.コード ? "c" + s.コード : ""; };
  /* ほかの画面から現場を決めて開いたとき：その日にまだ無ければ、その現場の作業を足しておく（書くまで保存しない） */
  function 現場へ(q) { if (!V?.書) return; const s = [...DB.現場, ...DB.他現場].find(x => (q.code && String(x.コード) === q.code) || nk(x.名前) === nk(q.name)); if (!s || V.班.some(g => g.現場 === s.id)) return; if (V.班.length === 1 && !gEdit(V.班[0])) V.班 = []; const g = newG(); g.現場 = s.id; V.班.push(g); render(); }
  const say = t => { $("odMsg").textContent = t; };
  async function read() {
    if (busy) return; busy = true; $("odGo").disabled = true;
    try {
      say("OneDrive の日報をさがしています…");
      const [a, b] = await Promise.all([list("日報", /^(?:(?:個人|直し)_.+_(\d{4}-\d{2})|現場設定)\.json$/), list("常用日報", /^現場_[^-]+\.json$/)]), L = [...b, ...a], keep = new Set(L.map(f => f.key)); [...cache.keys()].forEach(k => { if (!keep.has(k) && !k.startsWith("配置表/")) cache.delete(k); });
      const 月 = [...new Set(a.map(f => f.月).filter(Boolean))].sort().reverse(), now = new Date().toLocaleDateString("sv").slice(0, 7), top = DB.ready ? DB.day.slice(0, 7) : 問.d ? 問.d.slice(0, 7) : 月.find(m => m <= now) || 月[0], F = L.filter(f => !f.月 || f.月 === top), G = L.filter(f => f.月 && f.月 !== top).sort((x, y) => y.月.localeCompare(x.月)); let n = 0;
      const step = () => { n++; say(`日報を読んでいます　${n}／${L.length}`); };
      const ng = await many(F, step); 頭月 = top; 有月 = new Set(月); const MS = 候補を読む().catch(e => console.warn("名簿・工程", e)); let on = !!DB.ready; if (!on) { await MS; on = show(true); }
      let 配ng = false; const Y = 配表((月[月.length - 1] || "2025").slice(0, 4)).then(async P => { const k = new Set(P.map(f => f.key)); [...cache.keys()].forEach(x => { if (x.startsWith("配置表/") && !k.has(x)) cache.delete(x); }); 配ng = (await many(P, () => { })).length > 0; }).catch(e => { console.warn(e); 配ng = true; });
      ng.push(...await many(G, step)); say("配置表を読んでいます…"); await Y; await MS; if (!ng.length) 全 = true; if (!出す(!on)) say("日報が見つかりませんでした"); else { const D = Object.values(DB.日報).flatMap(o => Object.keys(o)).sort(); say(`${Object.keys(DB.日報).length}人・${DB.現場.length}現場　${D[0].slice(0, 7).replace("-", "年")}月〜${D[D.length - 1].slice(0, 7).replace("-", "年")}月${ng.length ? `　※${ng.length}個のファイルを読めませんでした。「読み直す」を押してください` : ""}${配ng ? "　※配置表を読めませんでした（担当の現場は出ません）" : ""}`); }
    } catch (e) { console.warn(e); say(e.status === 403 || e.status === 404 ? "日報のフォルダを開けません。会社のアカウントでサインインしているか確かめてください" : "読めませんでした。「読み直す」を押してください（" + e.message + "）"); }
    busy = false; $("odGo").disabled = false; $("odGo").textContent = "読み直す";
  }
  async function start() {
    const go = $("odGo"); if (!window.HX || !HX.signIn || !window.msal || !window.HX_CONFIG) { go.hidden = true; return; }
    const s = await HX.signIn(); app = s.app; if (s.error) say("サインインできませんでした（" + (s.error.errorCode || s.error.message) + "）");
    go.hidden = false; go.onclick = () => app.getActiveAccount() ? read() : HX.login(app); if (s.account) read(); else $("body").innerHTML = `<p class="machi">右上の「サインイン」を押してください（会社のアカウント）。日報はサインインすると出ます。</p>`;
  }
  /* この画面で作った作業か。2027-01-01 12:39 に「予定を取り込む」でまとめて入り、そのあと手を入れていない行は、自分で作ったものとみなさない（利用者「出さない」）。記録は消さない */
  const 自作 = r => !!r.作成 && !["作成", "更新"].every(f => String(r[f] || "").startsWith("2027-01-01 12:39"));
  /* クロジカから取り込んだ行の報告と人が、同じ人・同じ日・同じ現場の用紙にもう入っているか（用紙の 連携 に印がある）。入っていれば、用紙のほうだけを使う */
  const 取込済 = (r, L) => /^kuro:/.test(String(r.取込 || "")) && !r.書式 && !(r.外注 || []).length && (() => { const t = nk((r.作業行 || []).map(x => x.報告 || "").join("\n") || r.作業); return !!t && (L || []).some(q => q !== r && q.書式?.連携?.["報|" + t] && nk(q.行先) === nk(r.行先) && (r.人 || []).every(n => Object.keys(q.書式.連携).some(x => x.startsWith("人|" + nk(n) + "|")))); })();
  const api = { old: false, get 揺() { return MST.揺; }, 区分: n => MST.区?.get(nk(n)) || "", get 現場一覧() { return MST.現場; }, 現場印: s => MST.印 && HX.genbaMark && !/^(本社|機材センター|休み)$/.test(s.名前) ? (MST.印見 ||= HX.genbaMark(MST.印, MST.現場))(s) : "", 元請正: v => MST.元請正 ? MST.元請正(v) : v, 整: (...a) => 整(...a), 取込済, 自作, 去, 受持, myFile, write, 保存, 元へ, 消した, siteFor, formId, 読済: k => 全 || k.slice(0, 7) === 頭月 || (!!有月 && !有月.has(k.slice(0, 7))), 直す: () => { if (api.old) { const at = [DB.me, DB.day, DB.view]; show(false); [DB.me, DB.day, DB.view] = at; } }, read: () => read(), start, 作り直す: () => { const d = [DB.me, DB.day, DB.view]; show(false); [DB.me, DB.day, DB.view] = d; }, get 読中() { return busy || (待表 && !document.querySelector("dialog[open]")); }, get 名簿() { return MST.正; }, saveView: () => { try { localStorage.setItem(VIEW, JSON.stringify({ me: DB.me, sid: DB.sid, view: DB.view, jsum: DB.jsum, mode: DB.mode, zen: DB.zen, zk: DB.zk })); } catch { } }, build, cache };
  return api;
})();
画面を待つ(); OD.start();
