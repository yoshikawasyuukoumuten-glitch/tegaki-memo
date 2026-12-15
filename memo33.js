"use strict";
// 手書きメモ 33：サッシの大きさを、リクシルの既製品（サーモスⅡ-H・サーモスL）の呼称から選ぶ（12/16）
// 正本：作図部品\参考資料\サッシPDF の姿図（JJHTH01Z・02Z・03Z・04Z 引違い、JJTH020Z FIX、LSMDL022 縦すべり、LSMDL028 横すべり）
// 呼称 ＝ W の3けた ＋ H の2けた（例 16009 ＝ W1,640 × H970）。ドアは姿図 PDF が無いので、まだ入れていない（上げ下げは 12/16-4 に足した）
const LX_HH = {"03": 370, "05": 570, "07": 770, "09": 970, "11": 1170, "13": 1370, "15": 1570, "18": 1830, "20": 2030, "22": 2230, "24": 2430};
const LX_TATE_HH = {"07": 770, "09": 970, "11": 1170, "13": 1370, "15": 1570, "18": 1870, "20": 2070, "22": 2270};
const LX_WW = {"021": 250, "023": 275, "026": 300, "031": 350, "036": 405, "041": 450, "060": 640, "069": 730, "074": 780, "078": 820, "080": 845, "083": 870, "096": 1000, "114": 1185, "119": 1235, "128": 1320, "133": 1370, "150": 1540, "160": 1640, "165": 1690, "174": 1780, "176": 1800, "178": 1820, "180": 1845, "183": 1870, "186": 1900, "251": 2550, "256": 2600, "347": 3510};
const lxRows = (spec, hh) => spec.trim().split(/\s+/).map(t => { const [w, hs] = t.split(":"); return {ww: w, w: LX_WW[w], hs: hs.split(",").map(c => ({code: w + c, h: hh[c]}))}; });
const LX = {
  引違い: lxRows("060:03,05,07,09 069:03,05,07,09 074:03,05,07,09,11 078:05,07,09 080:05,07,09 083:05,07,09,11 114:05,07,09,11,13 119:03,05,07,09,11,13,18,20 128:05,07,09,11,13 133:05,07,09,11,13,18,20 150:05,07,09,11,13,15,18,20,22,24 160:05,07,09,11,13,15,18,20,22,24 165:03,05,07,09,11,13,15,18,20,22,24 174:05,07,09,11,13,18,20,22,24 176:05,07,09,11,13,18,20,22,24 178:05,07,09,11,13,18,20,22,24 180:05,07,09,11,13,18,20,22,24 183:05,07,09,11,13,18,20,22,24 186:05,07,09,11,13,18,20,22,24 251:09,11,13,18,20,22,24 256:09,11,13,18,20,22,24 347:18,20,22,24", LX_HH),
  上げ下げ: lxRows("026:07,09,11,13 036:07,09,11,13,15 060:07,09,11,13,15 069:07,09,11,13,15 074:07,09,11,13,15", LX_HH),   // JJTH001Z 上げ下げ窓FS（12/16 受付に届いた姿図）
  FIX: lxRows("036:18,20,22,24 060:18,20,22,24 069:18,20 074:18,20,22,24 119:18,20,22,24 165:18,20,22,24", LX_HH),
  縦すべり出し: lxRows("021:09,11,13,15,18,20,22 023:09,11,13 026:07,09,11,13,15,18,20,22 031:09,11,13,15,18,20,22 036:07,09,11,13 060:07,09,11,13", LX_TATE_HH),
  横すべり出し: [[300, [["026023", 300]]], [350, [["031028", 350]]], [405, [["03603", 370], ["036033", 405], ["03605", 570], ["03607", 770]]], [450, [["041038", 450]]],
    [640, [["06003", 370], ["06005", 570], ["060057", 640], ["06007", 770], ["06009", 970]]], [730, [["06903", 370], ["06905", 570], ["06907", 770], ["06909", 970]]],
    [780, [["07403", 370], ["07405", 570], ["07407", 770], ["07409", 970]]], [1000, [["096093", 1000]]], [1235, [["119116", 1235]]]].map(([w, a]) => ({w, hs: a.map(([code, h]) => ({code, h}))})),
};
function lxPick() {
  const rows = LX[sh.type]; if (!rows) return;
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9999;display:flex;align-items:center;justify-content:center";
  const hsAll = [...new Set(rows.flatMap(r => r.hs.map(x => x.h)))].sort((a, b) => a - b);
  let t = `<div style="background:#fff;border-radius:12px;padding:12px;max-width:96vw;max-height:90vh;overflow:auto;font-size:14px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px"><b>リクシル ${sh.type}（サーモスⅡ-H・L）の大きさ　左の W、上の H を見て、ますを押す</b><button id="lxNo" style="font-size:16px;padding:6px 14px">やめる</button></div>
    <table style="border-collapse:collapse"><tr><th style="padding:4px 6px;position:sticky;left:0;background:#fff">W ＼ H</th>${hsAll.map(h => `<th style="padding:4px 6px">${h.toLocaleString()}</th>`).join("")}</tr>`;
  for (const r of rows) {
    t += `<tr><th style="padding:4px 6px;text-align:right;position:sticky;left:0;background:#fff">${r.w.toLocaleString()}</th>` + hsAll.map(h => {
      const x = r.hs.find(q => q.h === h); if (!x) return `<td></td>`;
      const on = sh.code === x.code;
      return `<td style="padding:2px"><button data-lx="${x.code}" data-w="${r.w}" data-h="${h}" style="min-width:64px;padding:8px 4px;font-size:13px;border-radius:6px;border:1px solid #aaa;background:${on ? "#333" : "#f4f4f4"};color:${on ? "#fff" : "#000"}">${x.code}</button></td>`;
    }).join("") + `</tr>`;
  }
  ov.innerHTML = t + `</table><div class="note" style="margin-top:6px;color:#666">呼称（5けた）＝ W の3けた＋H の2けた。もとは 作図部品\\参考資料\\サッシPDF の姿図</div></div>`;
  document.body.append(ov);
  ov.querySelector("#lxNo").onclick = () => ov.remove();
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
  ov.querySelectorAll("[data-lx]").forEach(b => b.onclick = () => {
    sh.w = Number(b.dataset.w); sh.h = Number(b.dataset.h); sh.code = b.dataset.lx; sh.codeType = sh.type;
    saveSh(); ov.remove(); showSashBox();
    toast(`リクシル ${sh.type} ${sh.code}（W${sh.w.toLocaleString()} × H${sh.h.toLocaleString()}）にしました`);
  });
}
{ const _s = showSashBox; showSashBox = function () {
  // W を手で変えたら、呼称は消す
  if (sh.code && (sh.codeType !== sh.type || !LX[sh.type] || !(LX[sh.type].some(r => r.w === sh.w && r.hs.some(x => x.code === sh.code))))) { sh.code = null; }
  _s();
  if (sh.cat !== "窓" || !LX[sh.type]) return;
  const b = document.createElement("button"); b.id = "lxBtn"; b.style.fontWeight = "bold";
  b.innerHTML = sh.code ? `リクシル<br>${sh.code}` : `リクシルの<br>大きさ`;
  if (sh.code) b.className = "on";
  b.onclick = lxPick;
  const after = shBox.querySelector("[data-sw]"); if (after) after.before(b); else shBox.append(b);
}; }
HINTS.sash += "　窓は「リクシルの大きさ」から、既製品の呼称（例 16009）で選べます。";
