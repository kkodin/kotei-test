/* ほかの人の分をこの日報に入れる（2027-01-02 利用者の指示「1つにまとめる」）。
   作業日報に、同じ現場・同じ日をほかの人が書いていて、この用紙に無い人・機械・作業内容があるとき、上に知らせる。「この日報に入れる」を押すまで変えない。決まりは common/matome.js */
"use strict";
(() => {
  MATOME.set自社(SELF);
  const 同 = (s, r) => s.コード && r.コード ? String(s.コード) === String(r.コード) : [s.略称, s.名前].some(n => n && nk(n) === nk(r.行先));
  function さがす() {
    const s = site(), k = UI.day, d = day(); if (!s || !d || !hasData(d) || isHonPart(s) || isHonshaSite(s)) return null;
    const f = MATOME.J(d), 合 = { ...(d.合 || {}) }, 名 = [], 文 = [];
    Object.keys(WS.cache).filter(n => n.endsWith("_" + k.slice(0, 7) + ".json")).sort().forEach(n => { const doc = WS.cache[n] || {};
      (((doc.日 || {})[k] || {}).行 || []).forEach(r => { if (!MATOME.人手(r) || !同(s, r) || 合[r.id] === MATOME.札(r, doc.名前)) return; const 足 = MATOME.足す(f, MATOME.新しい(r, doc.名前 || "", MATOME.前札({ 合, 連携: d.連携 }, r.id))); 合[r.id] = MATOME.札(r, doc.名前); if (MATOME.有(足)) { 名.push(r.記入者 || doc.名前); 文.push(MATOME.文(足)); } }); });
    return 名.length ? { s, k, d, f, 合, 名: [...new Set(名)], 文 } : null;
  }
  function paint() {
    let e = $("awaseBar"); const o = さがす(); if (!e) { if (!o) return; e = document.createElement("div"); e.id = "awaseBar"; e.className = "wrbar"; $("sheet").before(e); }
    e.hidden = !o; if (!o) return; const 可 = canEdit();
    e.innerHTML = `👥 <b>${esc(o.名.join("・"))}</b>さんも、この現場の日報を書いています。この用紙に無いもの：${esc(o.文.join("／"))}　${可 ? `<button type="button" class="sub small">この日報に入れる</button>` : "（「編集する」を押すと入れられます）"}`;
    const b = e.querySelector("button"); if (b) b.onclick = () => { const q = さがす(); if (!q || !canEdit()) return; ["天気", "気温", "備考", "上", "下", "外注", "車"].forEach(n => { q.d[n] = q.f[n]; }); q.d.合 = q.合; q.d.頁 = Math.max(q.d.頁 || 1, Math.ceil(q.d.上.length / 5), Math.ceil(q.d.下.length / 16), Math.ceil(q.d.外注.length / 4), Math.ceil(q.d.車.length / 3)); q.d.更新 = now(); save(); refreshSheet(); toast(`${q.名.join("・")}さんの分を入れました`, 5000); };
  }
  const rs = refreshSheet; refreshSheet = function () { rs.apply(this, arguments); try { paint(); } catch (e) { console.warn(e); } };
})();
