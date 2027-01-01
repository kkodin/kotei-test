"use strict";
/* 誘導員（ガードマン）の集計を、1回で Excel ファイルに書き出す（2027-01-02 利用者の指示）
   ・1か月＝1シート。先頭の「総括表」は、全部の業者と業者ごとに、月ごとの人数を出す。
   ・総括表の数字は全部、計算式（月のシートの合計行と SUMIFS）。あとで月のシートの数字を直しても、行を足しても、総括表に出る。
   ・単価は「単価表」のシート（keibi.js で入れた分）。月のシートの金額は、業者名と日から単価表の行をさがす計算式（X列＝使った行）。単価の無い人数も出す。
   ・月のシートは、合計が見出しのすぐ下（5行目）、明細は6行目から。表の続きに行を足せるように、計算は1000行目まで見る。
   ・同じ人が同じ日の同じ昼夜に2つの現場へ出た日は、画面の合計と同じく1人。先に出てくる現場だけで数え、もう一方は備考に書く。
   ・書き出すだけで、日報は変わらない。外の部品は使わず、ここで .xlsx を組み立てる。 */
const YUU = (() => {
  const 頭 = 6, 末 = 1000, 数 = 12, col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + i % 26);   // 月のシート：A 業者／B 現場／C 日／D〜O 12区分／P 計／Q 半日／R 昼の残業／S 夜の残業／T 印なし／U 金額／V 単価の無い人数／W 備考／X 単価表の行（かくし）
  const X = v => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const 月名 = m => `${+m.slice(0, 4)}年${+m.slice(5)}月`, 通日 = k => Math.round((Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8)) - Date.UTC(1899, 11, 30)) / 864e5);
  const 月々 = () => [...new Set(Object.values(DB.日報).flatMap(D => Object.keys(D).map(k => k.slice(0, 7))))].sort();

  function 行々(m) {   // その月の明細。業者・現場・日ごとに1行
    const fs = DB.fs; DB.fs = ""; let E; try { const D = monthDays(m), e = entries(D).E; E = 割当([...e, ...漏れ(e, D)].filter(is誘)); } finally { DB.fs = fs; }
    const M = new Map(), 済 = new Map(); E.forEach(e => { const q = [e.会社, e.現場, e.k].join("|"); if (!M.has(q)) M.set(q, []); M.get(q).push(e); });
    return [...M.values()].sort((a, b) => a[0].会社.localeCompare(b[0].会社, "ja") || a[0].現場.localeCompare(b[0].現場, "ja") || a[0].k.localeCompare(b[0].k)).map(L => { const o = L[0], 備 = []; if (祝日(o.k)) 備.push("祝日");
      const Y = L.filter(e => { if (!e.名) return true; const q = [e.k, e.sh, e.会社, e.名].join("|"), x = 済.get(q); if (x === undefined) { 済.set(q, o.現場); return true; } if (x !== o.現場) 備.push(`${e.名}さんは${x}で数えています`); return false; });
      const 残 = sh => L.filter(e => e.sh === sh).reduce((a, e) => a + e.z, 0);
      const r = { 会社: o.会社, 現場: o.現場, k: o.k, n: [...誘列.map(([, f]) => cnt(Y.filter(f))), 0, cnt(Y.filter(e => e.sh === "昼" && e.half)), r2(残("昼")), r2(残("夜")), cnt(Y.filter(e => e.無印))].map(Number), 備: [...new Set(備)].join("、") }; r.n[数] = r.n.slice(0, 数).reduce((a, b) => a + b, 0);
      const 価 = KEI.行々(o.会社).filter(x => (x.開始 || "") <= o.k).pop()?.値 || {}, 単 = ["昼", "夜", "休昼", "休夜"].flatMap(s => [価[s + "A"] || 0, 価[s + "B"] || 0, 0]);
      r.n.push(r.n.slice(0, 数).reduce((a, v, i) => a + v * 単[i], 0) + r.n[14] * (価.残 || 0) + r.n[15] * (価.夜残 || 0), r.n.slice(0, 数).reduce((a, v, i) => a + (単[i] ? 0 : v), 0)); return r; });
  }

  /* ---- マス。s＝書式の番号（styles の cellXfs の順） ---- */
  const S = { 題: 1, 注: 2, 見: 3, 字: 4, 日: 5, 数: 6, 計字: 7, 計数: 8, 算: 9, 社: 10, 休見: 11, 備: 12, 円: 13, 計円: 14, 単: 15, 始: 16 }, 算式 = i => i === 数 ? S.算 : i === 17 ? S.円 : S.数, 計式 = i => i === 17 ? S.計円 : S.計数;
  const t = (a, v, s) => `<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`, n = (a, v, s) => v ? `<c r="${a}" s="${s}"><v>${v}</v></c>` : `<c r="${a}" s="${s}"/>`, f = (a, 式, v, s) => `<c r="${a}" s="${s}"><f>${X(式)}</f><v>${v || 0}</v></c>`, 空 = (a, s) => `<c r="${a}" s="${s}"/>`;
  const row = (r, c, h) => `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ""}>${c.join("")}</row>`;
  const 後ろ = ["計", "うち半日", "残業(時間)", "夜残業(時間)", "昼夜の印なし", "金額(円・税抜)", "単価の無い人数"];
  function 見出し(r, 左, 尾, 後 = 後ろ) {   // 2段の見出し。左＝左の列の名前
    const a = 左.length, 上 = [], 下 = [], 結 = [], 置 = (i, v, s) => { 上.push(t(col(i) + r, v, s)); 下.push(空(col(i) + (r + 1), s)); 結.push(`${col(i)}${r}:${col(i)}${r + 1}`); };
    左.forEach((v, i) => 置(i, v, S.見)); ["平日 昼", "平日 夜", "休日 昼", "休日 夜"].forEach((g, j) => { const s = j > 1 ? S.休見 : S.見, b = a + j * 3; 上.push(t(col(b) + r, g, s), 空(col(b + 1) + r, s), 空(col(b + 2) + r, s)); ["A", "B", "不明"].forEach((v, i) => 下.push(t(col(b + i) + (r + 1), v, s))); 結.push(`${col(b)}${r}:${col(b + 2)}${r}`); });
    [...後, ...尾].forEach((v, i) => 置(a + 数 + i, v, S.見)); return { 行: [row(r, 上, 20), row(r + 1, 下, 20)], 結 };
  }
  const 紙 = (行, 結, 幅, 固, 合, 隠 = 0) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"${合 ? ' tabSelected="1"' : ""}>${固}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${幅.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}"${i + 1 === 隠 ? ' hidden="1"' : ""} customWidth="1"/>`).join("")}</cols><sheetData>${行.join("")}</sheetData><mergeCells count="${結.length}">${結.map(x => `<mergeCell ref="${x}"/>`).join("")}</mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter></worksheet>`;
  const 計列 = [...Array(数 + 7).keys()], 和 = (R, i) => r2(R.reduce((a, r) => a + r.n[i], 0)) || 0;
  function 月紙(m, R) {
    const h = 見出し(3, ["業者", "現場", "日"], ["備考"]), 行 = [row(1, [t("A1", `誘導員の人数　${月名(m)}`, S.題)], 26), row(2, [t("A2", "数字を直すと、総括表も自動で変わります。行を足すときは、表の続きの空いた行に書いてください（業者名は、ほかの行と同じ書き方で）。", S.注)]), ...h.行];
    行.push(row(5, [t("A5", "合計", S.計字), 空("B5", S.計字), 空("C5", S.計字), ...計列.map(i => f(col(i + 3) + 5, `SUM(${col(i + 3)}${頭}:${col(i + 3)}${末})`, 和(R, i), 計式(i))), 空("W5", S.計字)], 20));
    for (let i = 0; i < R.length + 20; i++) { const r = 頭 + i, d = R[i], 式 = { [数]: `IF(COUNT(D${r}:O${r})=0,"",SUM(D${r}:O${r}))`, 17: `IF(A${r}="","",IF(X${r}=0,0,SUMPRODUCT(D${r}:O${r},INDEX(単価表!$D$1:$O$104,X${r},0))+R${r}*INDEX(単価表!$P$1:$P$104,X${r})+S${r}*INDEX(単価表!$Q$1:$Q$104,X${r})))`, 18: `IF(A${r}="","",IF(X${r}=0,N(P${r}),SUMPRODUCT(D${r}:O${r}*(INDEX(単価表!$D$1:$O$104,X${r},0)=0))))` };
      行.push(row(r, [d ? t("A" + r, d.会社, S.字) : 空("A" + r, S.字), d ? t("B" + r, d.現場, S.字) : 空("B" + r, S.字), d ? `<c r="C${r}" s="${S.日}"><v>${通日(d.k)}</v></c>` : 空("C" + r, S.日), ...計列.map(j => 式[j] ? (d ? f(col(j + 3) + r, 式[j], d.n[j], 算式(j)) : `<c r="${col(j + 3) + r}" s="${算式(j)}" t="str"><f>${X(式[j])}</f><v></v></c>`) : n(col(j + 3) + r, d?.n[j], S.数)), d?.備 ? t("W" + r, d.備, S.備) : 空("W" + r, S.備), f("X" + r, `IF(A${r}="",0,IFERROR(LOOKUP(2,1/((単価表!$A$5:$A$104=A${r})*(単価表!$B$5:$B$104<=C${r})),ROW(単価表!$A$5:$A$104)),0))`, 0, 0)])); }
    return 紙(行, h.結, [18, 26, 11, ...Array(数).fill(6.5), 8, 9.5, 11, 12.5, 13, 13, 11, 34, 8], '<pane xSplit="3" ySplit="5" topLeftCell="D6" activePane="bottomRight" state="frozen"/>', false, 24);
  }
  function 単価紙(社) {   // 左から4〜15列目を、月のシートの12区分と同じ並びにする（計算式がそのまま掛けられる）
    const h = 見出し(3, ["業者", "いつから", "メモ（見積番号など）"], [], ["残業1時間", "夜残業1時間"]), 行 = [row(1, [t("A1", "誘導員の単価表", S.題)], 26), row(2, [t("A2", "1人1日・税抜の円。直すと、各月と総括表の金額も変わります。見積が変わったら、下に行を足して「いつから」を書いてください（古い順に上から。空＝はじめから）。", S.注)]), ...h.行];
    const L = 社.flatMap(c => { const A = KEI.行々(c); return (A.length ? A : [{ 値: {} }]).map(x => ({ c, ...x })); }); for (let i = 0; i < Math.min(100, L.length + 20); i++) { const r = 5 + i, d = L[i], 値 = d?.値 || {};
      行.push(row(r, [d ? t("A" + r, d.c, S.字) : 空("A" + r, S.字), d?.開始 ? `<c r="B${r}" s="${S.始}"><v>${通日(d.開始)}</v></c>` : 空("B" + r, S.始), d?.メモ ? t("C" + r, d.メモ, S.字) : 空("C" + r, S.字), ...["昼", "夜", "休昼", "休夜"].flatMap(s => [値[s + "A"], 値[s + "B"], ""]).concat(値.残, 値.夜残).map((v, j) => n(col(j + 3) + r, v, S.単))])); }
    return 紙(行, h.結, [18, 13, 26, ...Array(数).fill(9), 11, 12], '<pane xSplit="1" ySplit="4" topLeftCell="B5" activePane="bottomRight" state="frozen"/>');
  }
  function 総括(Z, 社々) {
    const 名 = m => `'${月名(m)}'!`, 行 = [row(1, [t("A1", "誘導員の人数　総括表（月ごとの集計）", S.題)], 26), row(2, [t("A2", "この表は全部、月のシートからの計算式です。直すときは月のシートを直してください。不明＝日報に A・B の区別が書いていない人数。休日＝日曜と祝日。", S.注)])], 結 = []; let r = 4; const 合行 = [];
    ["", ...社々].forEach(c => { const 札 = r; 行.push(row(r, [t("A" + r, c || "全部の業者", S.社)], 22)); const h = 見出し(r + 1, ["月"], []); 行.push(...h.行); 結.push(...h.結); r += 3; const r0 = r;
      Z.forEach(([m, R]) => { const Q = c ? R.filter(x => x.会社 === c) : R; 行.push(row(r, [t("A" + r, 月名(m), S.字), ...計列.map(i => { const a = col(i + 3), s = 名(m); return f(col(i + 1) + r, c ? `SUMIFS(${s}$${a}$${頭}:$${a}$${末},${s}$A$${頭}:$A$${末},$A$${札})` : `${s}${a}5`, 和(Q, i), 算式(i)); })])); r++; });
      const 全 = Z.flatMap(x => x[1]).filter(x => !c || x.会社 === c); 行.push(row(r, [t("A" + r, "合計", S.計字), ...計列.map(i => f(col(i + 1) + r, `SUM(${col(i + 1)}${r0}:${col(i + 1)}${r - 1})`, 和(全, i), 計式(i)))], 20)); 合行.push(r); r += 2; });
    行.push(row(r, [t("A" + r, "確かめ", S.計字), f("B" + r, `N${合行[0]}-(${合行.slice(1).map(x => "N" + x).join("+") || 0})`, 0, S.計数), t("C" + r, "← 空なら合っています。数が出たら、月のシートに、この表に無い業者名か、書き方のちがう業者名があります。", S.注)]));
    return 紙(行, 結, [18, ...Array(数).fill(7), 8, 9.5, 11, 12.5, 13, 14, 11], "", true);
  }
  const 線 = '<border><left style="thin"><color rgb="FFB3BAC4"/></left><right style="thin"><color rgb="FFB3BAC4"/></right><top style="thin"><color rgb="FFB3BAC4"/></top><bottom style="thin"><color rgb="FFB3BAC4"/></bottom><diagonal/></border>';
  const 書式 = () => { const 字 = (z, b, c) => `<font>${b ? "<b/>" : ""}<sz val="${z}"/><color rgb="${c}"/><name val="游ゴシック"/><family val="3"/><charset val="128"/></font>`, 塗 = c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`, xf = (nf, fo, fi, bo, al) => `<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${al}/></xf>`, 中 = ' horizontal="center"', 右 = ' horizontal="right"';
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="4"><numFmt numFmtId="166" formatCode="#,##0;\\-#,##0;;@"/><numFmt numFmtId="167" formatCode="yyyy/m/d"/><numFmt numFmtId="164" formatCode="General;\\-General;;@"/><numFmt numFmtId="165" formatCode="m/d\\(aaa\\)"/></numFmts><fonts count="5">${字(11, 0, "FF1B2430")}${字(16, 1, "FF1B2430")}${字(10, 0, "FF5A6675")}${字(11, 1, "FF1B2430")}${字(13, 1, "FF1F4E79")}</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${塗("FFE3EAF3")}${塗("FFF9E3E3")}${塗("FFFFF6D6")}${塗("FFF3F5F8")}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>${線}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="17">${[xf(0, 0, 0, 0, ""), xf(0, 1, 0, 0, ""), xf(0, 2, 0, 0, ""), xf(0, 3, 2, 1, 中 + ' wrapText="1"'), xf(0, 0, 0, 1, ""), xf(165, 0, 0, 1, 中), xf(164, 0, 0, 1, 右), xf(0, 3, 4, 1, ""), xf(164, 3, 4, 1, 右), xf(164, 3, 5, 1, 右), xf(0, 4, 0, 0, ""), xf(0, 3, 3, 1, 中 + ' wrapText="1"'), xf(0, 2, 0, 1, ""), xf(166, 0, 5, 1, 右), xf(166, 3, 4, 1, 右), xf(166, 0, 0, 1, 右), xf(167, 0, 0, 1, 中)].join("")}</cellXfs><cellStyles count="1"><cellStyle name="標準" xfId="0" builtinId="0"/></cellStyles></styleSheet>`; };

  /* ---- .xlsx＝zip（圧縮なし） ---- */
  const 表 = Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0; }), crc = b => { let c = ~0; for (const x of b) c = 表[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(F) {
    const 出 = [], 目 = []; let at = 0; const d = new Date(), 時 = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, 日 = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), le = (...L) => { const o = []; L.forEach(([v, b]) => { for (let i = 0; i < b; i++) o.push(Math.floor(v / 256 ** i) & 255); }); return new Uint8Array(o); };
    F.forEach(([p, s]) => { const q = new TextEncoder().encode(p), b = new TextEncoder().encode(s), 共 = [[20, 2], [0, 2], [0, 2], [時, 2], [日, 2], [crc(b), 4], [b.length, 4], [b.length, 4], [q.length, 2], [0, 2]], h = le([0x04034b50, 4], ...共); 出.push(h, q, b); 目.push(le([0x02014b50, 4], [20, 2], ...共, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]), q); at += h.length + q.length + b.length; });
    const 長 = 目.reduce((a, x) => a + x.length, 0); return new Blob([...出, ...目, le([0x06054b50, 4], [0, 2], [0, 2], [F.length, 2], [F.length, 2], [長, 4], [at, 4], [0, 2])], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  function 作る(a, b) {   // a〜b の月。戻り値＝{ blob, 月, 社, 人 }
    const M = []; for (let m = a; m <= b; m = +m.slice(5) === 12 ? `${+m.slice(0, 4) + 1}-01` : m.slice(0, 5) + pad(+m.slice(5) + 1)) M.push(m);
    const Z = M.map(m => [m, 行々(m)]), 全 = Z.flatMap(x => x[1]), 社 = [...new Set(全.map(r => r.会社))].sort((x, y) => is誘業(y) - is誘業(x) || x.localeCompare(y, "ja")), 紙々 = [["総括表", 総括(Z, 社)], ["単価表", 単価紙(社)], ...Z.map(([m, R]) => [月名(m), 月紙(m, R)])];
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R0 = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", P = "http://schemas.openxmlformats.org/package/2006/", C = "application/vnd.openxmlformats-officedocument.spreadsheetml.";
    return { 月: Z, 社, 人: 和(全, 数), blob: zip([
      ["[Content_Types].xml", `${H}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${C}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${C}styles+xml"/>${紙々.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${C}worksheet+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `${H}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R0}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R0}"><sheets>${紙々.map(([v], i) => `<sheet name="${v}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${Z.map(([m], i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i + 2}">'${月名(m)}'!$3:$5</definedName>`).join("")}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${H}<Relationships xmlns="${P}relationships">${紙々.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R0}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${紙々.length + 1}" Type="${R0}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", 書式()], ...紙々.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, x])]) };
  }
  function 開く() {
    const M = 月々().filter(m => 行々(m).length); if (!M.length) return toast("誘導員の書いてある日報がありません");
    const op = s => M.map(m => `<option value="${m}"${m === s ? " selected" : ""}>${月名(m)}</option>`).join(""); $("kaA").innerHTML = op(M[0]); $("kaB").innerHTML = op(M[M.length - 1]); openDlg($("dKaki"));
  }
  $("kaOk").onclick = () => {
    let a = $("kaA").value, b = $("kaB").value; if (a > b) [a, b] = [b, a]; const o = 作る(a, b); if (!o.人) return toast("この間に、誘導員はいません");
    const e = document.createElement("a"), u = URL.createObjectURL(o.blob); e.href = u; e.download = `誘導員集計_${a.replace("-", "")}-${b.replace("-", "")}.xlsx`; document.body.append(e); e.click(); e.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); $("dKaki").close(); toast(`${o.月.length}か月分と総括表を書き出しました`);
  };
  document.addEventListener("click", e => { if (e.target.closest("#bKaki")) 開く(); });
  return { 作る, 行々, 月々, 開く };
})();
