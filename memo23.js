"use strict";
// 手書きメモ 23段目（試し）：塗りやすく
// ・「塗る」に「中を押す」：描いてある四角・三角・丸・多角形（とじた線）の中をトンと押すと、その形どおりに塗る。
// ・多角形：角をトンと押すほかに、辺をなぞって（引いて）もよい。引き終わりが最初の角に近ければ、閉じて塗る。
// ・多角形に「閉じて塗る」のボタン（最初の角を押さなくても塗れる）。

function closedShapes() {          // とじた線（はじめと終わりが近い、3点以上）
  const out = [];
  for (const st of strokes) {
    if (st.ph || st.fl || st.hl || !showL[st.L || "hand"] || st.pts.length < 4) continue;
    const a = st.pts[0], b = st.pts[st.pts.length - 1];
    const bb = st.bb, size = Math.max(bb[2] - bb[0], bb[3] - bb[1]);
    if (size > 0 && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(2, size * 0.08)) out.push(st);
  }
  return out;
}
function fillAtTap(raw) {
  let best = null, ba = Infinity;
  for (const st of closedShapes()) {
    if (!inPoly(raw, st.pts)) continue;
    const a = polyArea(st.pts); if (a < ba) { ba = a; best = st; }      // いちばん小さい形
  }
  if (!best) { toast("押した所をかこむ形が見つかりません（四角・三角・丸など、とじた線の中を押してください）", 5000); return; }
  const P = []; for (const q of best.pts) { const l = P[P.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-6) P.push([q[0], q[1]]); }
  addFill(P);
  const m2 = polyAreaM2(P); if (m2 != null) toast("塗りました（" + m2.toFixed(2) + " ㎡・" + (m2 / 3.30579).toFixed(2) + " 坪）", 4000);
}
function closePoly() {
  if (!fillPoly || fillPoly.pts.length < 3) { toast("角を3つ以上押してから、閉じてください"); return; }
  const P = fillPoly.pts; fillPoly = null; addFill(P);
  const m2 = polyAreaM2(P); if (m2 != null) toast("塗りました（" + m2.toFixed(2) + " ㎡・" + (m2 / 3.30579).toFixed(2) + " 坪）", 4000);
}

let polyDrag = null;       // 多角形で、ペンを置いた所
const _penDown23 = penDown, _penUp23 = penUp;
penDown = function (e) {
  if (tool === "fill" && fillShape === "tap") { penId = e.pointerId; fillAtTap(toPage(e.clientX, e.clientY)); return; }
  if (tool === "fill" && fillShape === "poly") polyDrag = toPage(e.clientX, e.clientY);
  _penDown23(e);
};
penUp = function (e) {
  if (tool === "fill" && fillShape === "tap") { penId = null; return; }
  if (tool === "fill" && fillShape === "poly" && fillPoly && polyDrag) {
    const raw = toPage(e.clientX, e.clientY), d0 = polyDrag; polyDrag = null;
    if (Math.hypot(raw[0] - d0[0], raw[1] - d0[1]) * view.s > 15) {        // 引いた → 引き終わりも角にする
      const f = fillPoly.pts[0];
      if (fillPoly.pts.length >= 3 && Math.hypot(raw[0] - f[0], raw[1] - f[1]) * view.s < 30) { penId = null; snapMark = null; closePoly(); return; }
      fillPoly.pts.push(fillPt(raw)); fillPoly.hover = null;
    }
  }
  _penUp23(e);
};
{ const _sf = showFillBox; showFillBox = function () {
  _sf();
  const poly = $("fillBox").querySelector('[data-fs="poly"]');
  const t = document.createElement("button");
  t.dataset.fs = "tap"; t.innerHTML = "👆 中を<br>押す"; t.classList.toggle("on", fillShape === "tap");
  t.onclick = () => { fillShape = "tap"; localStorage.setItem("tegaki-fshape", "tap"); fillPoly = null; fillCur = null; showFillBox(); showHint(); redraw(); };
  poly.after(t);
  if (fillShape === "poly" && $("fBack")) {
    const c = document.createElement("button"); c.innerHTML = "閉じて<br>塗る"; c.onclick = closePoly; $("fBack").after(c);
  }
}; }
if (localStorage.getItem("tegaki-fshape") === "tap") fillShape = "tap";
{ const _sh = showHint; showHint = function () {
  _sh();
  if (tool !== "fill") return;
  const t = fillShape === "tap" ? "塗る（中を押す）：描いてある四角・三角・丸などの中をトンと押すと、その形どおりに塗ります。"
    : fillShape === "poly" ? "塗る（多角形）：角を順にトンと押す（辺をなぞってもよい）。最初の角を押すか「閉じて塗る」で塗れます。"
    : "塗る（四角）：角から、ななめ向かいの角まで引きます。";
  const el = document.getElementById("hintText"); if (el) el.textContent = t;
}; }
