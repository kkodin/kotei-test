"use strict";
/* 名前をそろえる・取り込まない工種（2027-01-01 利用者の指示：現場名・業者名・作業員名の揺らぎ、誤りを訂正する）。
   ・「この名前は、こちらが正しい」を 日報\作業日報_そろえ.json に覚える（みんなで同じものを使う）。元の日報・配置表・工程表・稼働表は書き換えず、作業日報で読むときに正しい名前へ替える。
   ・自分の日報は、その作業を直して保存したときに正しい名前で書かれる。
   ・取り込まない工種は、人ごとに同じファイルに覚える。 */
const NAOSU = (() => {
  const F = "日報/作業日報_そろえ.json", 種類 = ["現場", "業者", "作業員"], n = v => YOTEI.nk(v), 鍵 = (種, v) => 種 + "|" + n(v); let D = { 読替: [], 別: [], 取り込まない: {} }, M = new Map();
  const 置く = d => { D = { 読替: [], 別: [], 取り込まない: {}, ふりがな: {}, ...(d || {}) }; M = new Map(D.読替.map(x => [鍵(x.種, x.元), x.先])); };
  const 替 = (種, v) => M.get(鍵(種, v)) ?? v, 空 = () => ({ 形式: "作業日報のそろえ", 版: 1, 読替: [], 別: [], 取り込まない: {} });
  async function 書く(fn) {   // 書く直前に読み直して、変える所だけを入れる（ほかの人が同時に変えても消さない）
    for (let i = 0; ; i++) try { let 後; await OD.write(F, 空, d => { d.読替 ||= []; d.別 ||= []; d.取り込まない ||= {}; fn(d); 後 = d; }); 置く(後); return true; } catch (e) { if ((e.status === 412 || e.status === 409) && i < 4) continue; console.warn(e); toast("保存できませんでした。もう一度押してください"); return false; }
  }
  const 組鍵 = (種, a, b) => 種 + "|" + [n(a), n(b)].sort().join("|");
  const そろえる = (種, 元, 先) => 書く(d => { d.読替 = d.読替.filter(x => !(x.種 === 種 && (n(x.元) === n(元) || n(x.元) === n(先)))); d.読替.forEach(x => { if (x.種 === 種 && n(x.先) === n(元)) x.先 = 先; }); d.読替.push({ 種, 元, 先, だれ: KAKU.me(), いつ: new Date().toLocaleDateString("sv") }); });
  const やめる = (種, 元) => 書く(d => { d.読替 = d.読替.filter(x => !(x.種 === 種 && n(x.元) === n(元))); });
  const 別もの = (種, a, b) => 書く(d => { const q = 組鍵(種, a, b); if (!d.別.includes(q)) d.別.push(q); });
  const 除く = (L, on) => 書く(d => { const s = new Set(d.取り込まない[KAKU.me()] || []); L.forEach(x => on ? s.add(x) : s.delete(x)); d.取り込まない[KAKU.me()] = [...s]; });
  /* 警備業者の印と単価（keibi.js）。印＝{ 名, 印 }。印が無い業者は null */
  const 警備 = c => (D.警備 || {})[n(替("業者", c))]?.印 ?? null, 警備々 = () => Object.values(D.警備 || {}).filter(x => x.印);
  const 警備書く = (印, 変 = [], 新 = []) => 書く(d => { d.警備 ||= {}; 印.forEach(([c, on]) => { d.警備[n(c)] = { 名: c, 印: on, だれ: KAKU.me(), いつ: new Date().toLocaleDateString("sv") }; }); if (変.length) d.単価 = [...(d.単価 || []).filter(x => !変.includes(n(x.業者))), ...新]; });
  /* 作業員の表（kaisha.js）で直したふりがな。名簿の元のファイルは書き換えず、ここに覚えて重ねる */
  const かな = v => (D.ふりがな || {})[n(v)], かな書く = L => 書く(d => { d.ふりがな ||= {}; L.forEach(([名, か]) => { d.ふりがな[n(名)] = か; }); });
  const かな入れ = () => Object.keys(MASTER).forEach(c => { MASTER[c] = MASTER[c].map(m => { const k = かな(m[0]); return k == null || k === m[2] ? m : [m[0], m[1], k]; }); });
  /* 似た名前をさがす。数字の違い（1丁目と2丁目など）は別のものとみる */
  const 異 = { 髙: "高", 﨑: "崎", 澤: "沢", 邉: "辺", 邊: "辺", 濵: "浜", 濱: "浜", 齋: "斉", 齊: "斉", 斎: "斉", 廣: "広", 德: "徳", 眞: "真", 國: "国" };
  const 素 = v => n(v).replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/./gu, c => 異[c] || c).replace(/[^\p{L}\p{N}]/gu, ""), 数字 = v => (v.match(/[\d一二三四五六七八九十]+/g) || []).join(",");
  function 違い1(a, b) { if (Math.abs(a.length - b.length) > 1 || a === b) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const [x, y] = a.length >= b.length ? [a, b] : [b, a]; return x.slice(i + 1) === (a.length === b.length ? y.slice(i + 1) : y.slice(i)); }
  function 似た(種, 数, 正) {   // 数＝Map(名前 → 出てくる数)、正＝名簿にある名前（素）
    const L = [...数.keys()].filter(v => 素(v).length > 1 && 替(種, v) === v).map(v => ({ v, s: 素(v), d: 数字(素(v)) })), out = [], 除 = new Set(D.別);
    L.forEach((a, i) => L.slice(i + 1).forEach(b => { if (n(a.v) === n(b.v) && a.v === b.v) return; if (a.d !== b.d || 除.has(組鍵(種, a.v, b.v))) return; const [長, 短] = a.s.length >= b.s.length ? [a, b] : [b, a], 長い = Math.min(a.s.length, b.s.length) >= 4;
      const 同 = a.s === b.s, 近 = 長い && 違い1(a.s, b.s), 含 = 種 !== "作業員" && 長.s !== 短.s && 長.s.startsWith(短.s) && !/[、,・･]/.test(長.v);
      if (同 || 含 || (近 && (種 !== "作業員" || 正.has(a.s) !== 正.has(b.s)))) out.push({ a: a.v, b: b.v, 強: 同 ? 2 : 近 ? 1 : 0 }); })); return out.sort((x, y) => y.強 - x.強 || (数.get(y.a) + 数.get(y.b)) - (数.get(x.a) + 数.get(x.b)));
  }
  return { F, 種類, 置く, 替, そろえる, やめる, 別もの, 除く, かな, かな書く, かな入れ, 警備, 警備々, 警備書く, 似た, 素, get 単価() { return D.単価 || []; }, get 読替() { return D.読替; }, get 除外() { return new Set(D.取り込まない[KAKU.me()] || []); } };
})();
