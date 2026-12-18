"use strict";
// 手書きメモ 28段目（試し）：「設備」を選んだら、書き込む層も「設備」にする
// 電気・水道・空調 → 設備の層。ペン・線・図形 → 手書きの層（12/16）。蛍光 → 手書き2 の層（12/18-3）。木造（柱・間柱）→ 手書きの層（黒）。測る → 寸法の層。塗る → 塗りの層。
let hlAuto2 = false;   // 蛍光ペンを選んで、自動で 手書き2 になった（自分で選んだのではない）
function equipLayer() {
  let want;
  if (tool === "equip") want = eqCat === "木造" ? "hand" : "equip";
  else if (tool === "measure") want = "dim";          // 測る → 寸法の層（12/15-55）
  else if (tool === "fill") want = "fill";            // 塗る → 塗りの層（12/15-56）
  else if (tool === "hl") want = "hand2";             // 蛍光ペン → 手書き2 の層（12/18-3 信明さん）
  else if (tool === "pen" || tool === "line") want = activeL === "hand2" && !hlAuto2 ? "hand2" : "hand";   // ペン・線・図形 → 手書きの層（12/16-9）。自分で手書き2 を選んだときは、そのまま（12/16-10）。蛍光ペンで自動で手書き2 になったときは、手書きに戻す（12/18-3）
  else return;
  hlAuto2 = tool === "hl" && (hlAuto2 || activeL !== "hand2");   // 蛍光ペンで自動で手書き2 にしたか
  if (activeL === want) return;
  activeL = want; showL[want] = true;
  if (window.showLayers) showLayers();
  if (window.localSave) localSave();
  redraw();
}
{ const _st = setTool; setTool = function (t) { _st(t); equipLayer(); }; }
{ const _se = showEquipBox; showEquipBox = function () { _se(); equipLayer(); }; }
// 上の段の層を自分で押したら、「蛍光ペンで自動で手書き2」の印を消す（12/18-3）
$("lyBtns").addEventListener("click", e => { if (e.target.closest("[data-ly]")) hlAuto2 = false; }, true);
