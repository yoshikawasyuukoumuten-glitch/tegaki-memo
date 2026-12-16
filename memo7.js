"use strict";
// 手書きメモ 7段目（試し）：ペンの色を選ぶ・蛍光ペン

const PEN_COLORS = [
  {n: "層の色", c: null},
  {n: "黒", c: "#111111"}, {n: "青", c: "#1e5bd8"}, {n: "赤", c: "#e02020"},
  {n: "緑", c: "#12a150"}, {n: "黄", c: "#e0b000"}, {n: "橙", c: "#f07800"},
  // 12/16 足した色
  {n: "紺", c: "#1a2a6c"}, {n: "水色", c: "#1fa3e0"}, {n: "紫", c: "#8a3fd1"}, {n: "桃", c: "#e8509a"},
  {n: "茶", c: "#8a4b14"}, {n: "深緑", c: "#1f6b3a"}, {n: "黄緑", c: "#7cb518"}, {n: "灰", c: "#888888"},
];
const HL_COLORS = [
  {n: "黄", c: "#fff066"}, {n: "緑", c: "#9cf0a0"}, {n: "桃", c: "#ffaad5"}, {n: "水色", c: "#9ad8ff"}, {n: "橙", c: "#ffc880"},
  // 12/16 足した色
  {n: "黄緑", c: "#d4f56a"}, {n: "青", c: "#9db8ff"}, {n: "紫", c: "#d6b0ff"}, {n: "赤", c: "#ff9a9a"},
  {n: "茶", c: "#e0c09a"}, {n: "灰", c: "#cfcfcf"},
];
// 「ほかの色」で作った色（自分の色）。ペンと蛍光、それぞれ 8 色まで覚える
const MY_COL_KEY = {pen: "tegaki-mycol-pen", hl: "tegaki-mycol-hl"};
function myCols(k) { try { return JSON.parse(localStorage.getItem(MY_COL_KEY[k]) || "[]"); } catch (e) { return []; } }
for (const c of myCols("pen")) if (!PEN_COLORS.some(p => p.c === c)) PEN_COLORS.push({n: "自分", c, my: true});
for (const c of myCols("hl")) if (!HL_COLORS.some(p => p.c === c)) HL_COLORS.push({n: "自分", c, my: true});
function addMyCol(k, c) {
  const L = PEN_COLORS, H = HL_COLORS, arr = k === "hl" ? H : L;
  if (arr.some(p => p.c === c)) return;
  let list = myCols(k).filter(x => x !== c); list.push(c);
  if (list.length > 8) { const old = list.shift(); const i = arr.findIndex(p => p.my && p.c === old); if (i >= 0) arr.splice(i, 1); }
  localStorage.setItem(MY_COL_KEY[k], JSON.stringify(list));
  arr.push({n: "自分", c, my: true});
}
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
  h += `<label class="sm" style="display:inline-flex;align-items:center;gap:3px;height:40px;padding:0 8px;border:1px solid #bbb;border-radius:8px;background:#fff;font-size:13px;cursor:pointer">🎨 ほかの色<input id="myColIn" type="color" value="${hl ? hlColor : (penColor || "#111111")}" style="width:28px;height:24px;border:none;padding:0;background:none"></label>`;
  h += `<div class="note" style="flex-basis:100%">${hl
    ? "蛍光ペン：すけて、下の字や図面が見えます。太さは 細・中・太 で選びます。"
    : "「層の色」は、今の層の色（手書き＝黒・寸法＝青・建具＝茶）で書きます。ほかの色を選んでも、書いた線は今の層に入ります。"}</div>`;
  $("colorBox").innerHTML = h;
  $("colorBox").querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
    if (hl) hlColor = b.dataset.c; else penColor = b.dataset.c || null;
    saveColors(); showColorBox(); showColorDot();
  });
  const mi = $("myColIn");
  if (mi) mi.onchange = () => {
    let c = mi.value.toLowerCase();
    if (hl) { addMyCol("hl", c); hlColor = c; } else { addMyCol("pen", c); penColor = c; }
    saveColors(); showColorBox(); showColorDot(); toast("色を足しました（次からも出ます）");
  };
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
