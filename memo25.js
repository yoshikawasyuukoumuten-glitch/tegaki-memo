"use strict";
// 手書きメモ 25段目（試し）：図面に残す字の大きさを選ぶ
// 測るの「図面に残す」、円の φ・R、塗りの面積 の字の大きさ（紙の上の高さ）。小 2mm・中 3.2mm・大 4.5mm・特大 6.5mm。
const KEEP_SIZES = [[5.7, "小"], [9, "中"], [12.8, "大"], [18.4, "特大"]];
function keepSizeButtons(where) {
  const sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:4px;align-items:center";
  sp.innerHTML = `<span class="note">残す字</span>` + KEEP_SIZES.map(([h, n]) => `<button class="sm ${Math.abs(h - KEEP_H) < 0.01 ? "on" : ""}" data-kh="${h}">${n}</button>`).join("");
  sp.querySelectorAll("[data-kh]").forEach(b => b.onclick = () => { KEEP_H = Number(b.dataset.kh); localStorage.setItem("tegaki-keeph", KEEP_H); where(); });
  return sp;
}
{ const _sm = showMeasBox; showMeasBox = function () { _sm(); const k = $("mKeep"); if (k) k.after(keepSizeButtons(showMeasBox)); }; }
{ const _sf = showFillBox; showFillBox = function () { _sf(); if (!fillWrite) return; const b = [...$("fillBox").querySelectorAll("button")].find(x => x.innerText.includes("面積を")); if (b) b.after(keepSizeButtons(showFillBox)); }; }
