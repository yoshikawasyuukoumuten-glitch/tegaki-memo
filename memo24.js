"use strict";
// 手書きメモ 24段目（試し）：蛍光ペンを まっすぐ・方眼に合わせて引く
// 蛍光ペンの行に「自由／まっすぐ」。まっすぐのときは、引いた2点を結ぶまっすぐな蛍光ペン。
// 方眼の紙で「方眼に合わせる」のときは、はしが方眼に吸いつく。「線の上」＝交点、「ますの中」＝ますのまん中（ますの列をなぞるとき）。

let hlStraight = localStorage.getItem("tegaki-hlst") === "1";
let hlCell = localStorage.getItem("tegaki-hlcell") === "1";
let hlCur = null;          // {a, b, pi}
function hlNode(p) {
  if (!snapX || !paper.grid || paper.bg) return null;
  let st = gridStep(paper);
  if (paper.sc && st * view.s < 4) st *= gridRatio(paper);
  const off = hlCell ? st / 2 : 0;
  return [Math.round((p[0] - off) / st) * st + off, Math.round((p[1] - off) / st) * st + off];
}
function hlPt(raw, a) {
  const g = hlNode(raw);
  if (g) return g;
  const h = snapX ? snapHit(raw) : null;
  if (h) return h;
  return a ? snapPt(a, raw) : raw;
}
const _penDown24 = penDown, _penMove24 = penMove, _penUp24 = penUp;
penDown = function (e) {
  if (tool !== "hl" || !hlStraight) return _penDown24(e);
  penId = e.pointerId;
  const p = hlPt(toPage(e.clientX, e.clientY), null);
  hlCur = {a: p, b: p, pi}; redraw();
};
penMove = function (e) {
  if (tool !== "hl" || !hlStraight || !hlCur) return _penMove24(e);
  hlCur.b = hlPt(toPage(e.clientX, e.clientY), hlCur.a);
  snapMark = hlNode([0, 0]) ? {p: hlCur.b, pi} : null;
  redraw();
};
penUp = function (e) {
  if (tool !== "hl" || !hlStraight) return _penUp24(e);
  penId = null; snapMark = null;
  const c = hlCur; hlCur = null;
  if (!c || Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) * view.s < 4) { redraw(); return; }
  const st = {id: nextId++, ord: nextId, L: activeL, base: HL_BASE[hlIdx], pr: false, hl: true, c: hlColor, pts: [[c.a[0], c.a[1], 0.5], [c.b[0], c.b[1], 0.5]]};
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
};
const _drawMeas24 = drawMeas;
drawMeas = function (c) {
  _drawMeas24(c);
  if (!hlCur || hlCur.pi !== pi) return;
  drawHL(c, {base: HL_BASE[hlIdx], c: hlColor, pts: [[hlCur.a[0], hlCur.a[1], 0.5], [hlCur.b[0], hlCur.b[1], 0.5]]});
};
window.drawMeas = drawMeas;

// 蛍光ペンの行のボタン
const hlB1 = document.createElement("button"), hlB2 = document.createElement("button"), hlB3 = document.createElement("button");
function showHlButtons() {
  const on = tool === "hl", grid = paper.grid && !paper.bg;
  hlB1.style.display = on ? "" : "none";
  hlB1.innerHTML = hlStraight ? "まっすぐ" : "自由に<br>書く"; hlB1.classList.toggle("on", hlStraight);
  hlB2.style.display = on && hlStraight ? "" : "none";
  hlB2.innerHTML = snapX ? "方眼に<br>合わせる" : "方眼に<br>合わせない"; hlB2.classList.toggle("on", snapX);
  hlB3.style.display = on && hlStraight && grid && snapX ? "" : "none";
  hlB3.innerHTML = hlCell ? "ますの<br>中を通す" : "線の上を<br>通す"; hlB3.classList.add("on");
}
hlB1.onclick = () => { hlStraight = !hlStraight; localStorage.setItem("tegaki-hlst", hlStraight ? "1" : "0"); showHlButtons(); };
hlB2.onclick = () => { setSnapX(!snapX); showHlButtons(); };
hlB3.onclick = () => { hlCell = !hlCell; localStorage.setItem("tegaki-hlcell", hlCell ? "1" : "0"); showHlButtons(); };
$("bS1").before(hlB1, hlB2, hlB3);
{ const _so = showOpts; showOpts = function () { _so(); showHlButtons(); }; }
{ const _st = setTool; setTool = function (t) { hlCur = null; _st(t); }; }
showHlButtons();
