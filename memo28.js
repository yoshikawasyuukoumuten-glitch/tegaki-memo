"use strict";
// 手書きメモ 28段目（試し）：「設備」を選んだら、書き込む層も「設備」にする
// 電気・水道・空調 → 設備の層。ペン・蛍光・線・図形 → 手書きの層（12/16）。木造（柱・間柱）→ 手書きの層（黒）。測る → 寸法の層。塗る → 塗りの層。
function equipLayer() {
  let want;
  if (tool === "equip") want = eqCat === "木造" ? "hand" : "equip";
  else if (tool === "measure") want = "dim";          // 測る → 寸法の層（12/15-55）
  else if (tool === "fill") want = "fill";            // 塗る → 塗りの層（12/15-56）
  else if (tool === "pen" || tool === "hl" || tool === "line") want = activeL === "hand2" ? "hand2" : "hand";   // 手書き2 にいるときは、そのまま（12/16-10）   // ペン・蛍光・線・図形 → 手書きの層（12/16-9）
  else return;
  if (activeL === want) return;
  activeL = want; showL[want] = true;
  if (window.showLayers) showLayers();
  if (window.localSave) localSave();
  redraw();
}
{ const _st = setTool; setTool = function (t) { _st(t); equipLayer(); }; }
{ const _se = showEquipBox; showEquipBox = function () { _se(); equipLayer(); }; }
