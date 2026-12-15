"use strict";
// 手書きメモ 7段目（試し）：ペンの色を選ぶ・蛍光ペン

const PEN_COLORS = [
  {n: "層の色", c: null},
  {n: "黒", c: "#111111"}, {n: "青", c: "#1e5bd8"}, {n: "赤", c: "#e02020"},
  {n: "緑", c: "#12a150"}, {n: "黄", c: "#e0b000"}, {n: "橙", c: "#f07800"},
];
const HL_COLORS = [
  {n: "黄", c: "#fff066"}, {n: "緑", c: "#9cf0a0"}, {n: "桃", c: "#ffaad5"}, {n: "水色", c: "#9ad8ff"}, {n: "橙", c: "#ffc880"},
];
try {
  const sv = JSON.parse(localStorage.getItem("tegaki-colors") || "{}");
  if ("pen" in sv && (sv.pen === null || PEN_COLORS.some(p => p.c === sv.pen))) penColor = sv.pen;
  if (HL_COLORS.some(p => p.c === sv.hl)) hlColor = sv.hl;
  if (sv.hlIdx >= 0 && sv.hlIdx <= 2) hlIdx = sv.hlIdx;
} catch (e) {}
function saveColors() { localStorage.setItem("tegaki-colors", JSON.stringify({pen: penColor, hl: hlColor, hlIdx})); }

function showColorDot() {
  const c = tool === "hl" ? hlColor : (penColor || colorOf(activeL));
  $("colDot").style.background = c;
}
function showColorBox() {
  const hl = tool === "hl";
  let h = `<span class="note">${hl ? "蛍光ペンの色" : "ペン・直線の色"}</span>`;
  if (hl) h += HL_COLORS.map(p => `<button class="sm ${p.c === hlColor ? "on" : ""}" data-c="${p.c}"><span class="dot" style="background:${p.c}"></span>${p.n}</button>`).join("");
  else h += PEN_COLORS.map(p => `<button class="sm ${p.c === penColor ? "on" : ""}" data-c="${p.c || ""}">${p.c ? `<span class="dot" style="background:${p.c}"></span>` : ""}${p.n}</button>`).join("");
  h += `<div class="note" style="flex-basis:100%">${hl
    ? "蛍光ペン：すけて、下の字や図面が見えます。太さは 細・中・太 で選びます。"
    : "「層の色」は、今の層の色（手書き＝黒・寸法＝青・建具＝茶）で書きます。ほかの色を選んでも、書いた線は今の層に入ります。"}</div>`;
  $("colorBox").innerHTML = h;
  $("colorBox").querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
    if (hl) hlColor = b.dataset.c; else penColor = b.dataset.c || null;
    saveColors(); showColorBox(); showColorDot();
  });
}
$("bColor").onclick = () => {
  if (tool !== "pen" && tool !== "hl" && tool !== "line") setTool("pen");
  showColorBox(); showColorDot();
  toggleDrop("colorBox");
};
// 道具を変えたら、色の丸と色の帯を合わせる
const _onTool7 = window.onToolChange;
window.onToolChange = t => {
  if (_onTool7) _onTool7(t);
  showColorDot();
  if (t === "pen" || t === "hl" || t === "line") showColorBox();
  else if ($("colorBox").classList.contains("open")) closeDrops();
};
const _setSize7 = setSize;
setSize = function (i) { _setSize7(i); saveColors(); };
// 層を変えたときも、色の丸を合わせる（層の色のとき）
const _showLayers7 = showLayers;
showLayers = function () { _showLayers7(); showColorDot(); };
showColorDot();
