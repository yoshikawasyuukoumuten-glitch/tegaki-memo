"use strict";
// 手書きメモ 9段目（試し）：画面の配置（上1段・左の道具の列・道具の設定の行・いちばん下の使い方の1行）

let lastEr = "erLine";       // 「消す」を押したときの消し方（前に使った方）
const HINTS = {
  pen: "ペン：書く。指2本で動かす・広げる。2本指でトンと押すと戻す、3本指でやり直し。",
  hl: "蛍光ペン：すけて下の字が見える太いペン。色は「色 ▾」、太さは 細・中・太。",
  erLine: "線ごと消す：さわった線を1本まるごと消す（今書いている層の線だけ）。",
  erPart: "こすって消す：こすった所だけ消す（今書いている層の線だけ）。",
  equip: "設備：種類と記号を選んで、紙をトンと押すと置けます。",
  select: "選ぶ：線をペンで囲むと選べる（1本ならトン）。選んだ枠の中を押して動かすと、線ごと動く。",
};
// 道具に合わせて、設定の行に出すものを変える
function showOpts() {
  const t = tool, er = t === "erLine" || t === "erPart";
  const pen = t === "pen" || t === "hl" || er || t === "line";
  $("optPen").classList.toggle("open", pen);
  $("lineBox").classList.toggle("open", t === "line");
  $("measBox").classList.toggle("open", t === "measure");
  $("selBox").classList.toggle("open", t === "select");
  $("eLine").style.display = er ? "" : "none";
  $("bErPart").style.display = er ? "" : "none";
  $("eLine").classList.toggle("on", t === "erLine");
  $("bErPart").classList.toggle("on", t === "erPart");
  $("bPr").style.display = t === "pen" ? "" : "none";
  $("bColor").style.display = er ? "none" : "";
  // 直線の設定（直線・四角・角度・交点）は、太さ・色の前に置く
  if (t === "line") $("opts").insertBefore($("lineBox"), $("optPen"));
  $("bErLine").classList.toggle("on", er);
  if (t === "line" && window.showLineBox) showLineBox();
  if (t === "measure" && window.showMeasBox) showMeasBox();
  if (t === "select" && window.showSelBox) showSelBox();
  if (er) lastEr = t;
  showHint();
}
// いちばん下の1行：その道具の使い方
function showHint() {
  let h = HINTS[tool] || "";
  const box = {line: "lineBox", measure: "measBox", select: "selBox"}[tool];
  if (box) { const n = $(box).querySelector('.note[style*="flex-basis"]'); if (n) h = n.textContent; }
  if ((tool === "erLine" || tool === "erPart") && window.erHlOnly) h = h.replace(/（.*）。$/, "（蛍光ペンだけ。ペンの線は消えない）。");
  $("hintText").textContent = h;
}
new MutationObserver(showHint).observe($("opts"), {childList: true, subtree: true});

$("bErLine").onclick = () => setTool(lastEr);
$("eLine").onclick = () => setTool("erLine");
$("bErPart").onclick = () => setTool("erPart");

const _onTool9 = window.onToolChange;
window.onToolChange = t => { if (_onTool9) _onTool9(t); showOpts(); };
showOpts(); resize(); fit();

// ===== 層を上の段に並べる（押すと、その層で書く）=====
function showLyChips() {
  $("lyBtns").innerHTML = LAYERS.filter(L => !L.photoOnly).map(L => `<button class="lyc ${L.id === activeL ? "on" : ""} ${showL[L.id] ? "" : "hid"}" data-ly="${L.id}"><span class="dot" style="background:${L.color}"></span>${L.name}</button>`).join("");
  // 写真の層：書く所ではないので、押すと見せる・隠すが切りかわる
  if (sources && Object.values(sources).some(v => v.kind === "photo") || pages.some(p => p.strokes.some(st => st.ph)))
    $("lyBtns").innerHTML += `<button class="lyc phc ${showL.photo ? "" : "hid"}" id="lyPhoto">📷 写真<br>${showL.photo ? "見せる" : "隠す"}</button>`;
  if ($("lyPhoto")) $("lyPhoto").onclick = () => { showL.photo = !showL.photo; showLayers(); redraw(); localSave(); };
  $("lyBtns").querySelectorAll("[data-ly]").forEach(b => b.onclick = () => {
    activeL = b.dataset.ly; showL[activeL] = true;
    if (tool === "select" || tool === "measure") setTool("pen");
    showLayers(); redraw(); localSave();
  });
}
const _showLayers9 = showLayers;
showLayers = function () { _showLayers9(); showLyChips(); };
showLyChips(); resize();

// ===== 蛍光ペンだけ消す（消しゴムの切りかえ）=====
window.erHlOnly = localStorage.getItem("tegaki-erhl") === "1";
function showErHl() {
  const b = $("bErHl");
  b.innerHTML = erHlOnly ? "蛍光ペン<br>だけ消す" : "消すもの<br>全部";
  b.classList.toggle("on", erHlOnly);
  b.style.display = (tool === "erLine" || tool === "erPart") ? "" : "none";
  showHint();
}
$("bErHl").onclick = () => { erHlOnly = !erHlOnly; localStorage.setItem("tegaki-erhl", erHlOnly ? "1" : "0"); showErHl(); };
const _showOpts9b = showOpts;
showOpts = function () { _showOpts9b(); showErHl(); };
showErHl();
