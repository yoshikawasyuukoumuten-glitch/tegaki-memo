"use strict";
// 手書きメモ 28段目（試し）：「設備」を選んだら、書き込む層も「設備」にする
// 電気・水道・空調 → 設備の層。木造（柱・間柱）→ 手書きの層（黒）。
function equipLayer() {
  if (tool !== "equip") return;
  const want = eqCat === "木造" ? "hand" : "equip";
  if (activeL === want) return;
  activeL = want; showL[want] = true;
  if (window.showLayers) showLayers();
  if (window.localSave) localSave();
  redraw();
}
{ const _st = setTool; setTool = function (t) { _st(t); equipLayer(); }; }
{ const _se = showEquipBox; showEquipBox = function () { _se(); equipLayer(); }; }
