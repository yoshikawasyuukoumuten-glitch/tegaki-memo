"use strict";
// 手書きメモ 29段目（試し）：選んだ直線を伸ばす・縮める
// 「選ぶ」で まっすぐな線を1本だけ選ぶと、両はしにオレンジの丸が出る。引っぱると、向きはそのままで、その はしだけ伸び縮みする。
// 方眼に合わせるときは、方眼の線・図面の線の交点・端に合わせる（線の向きの上で）。縮尺があれば長さを出す。

let lext = null;     // {st, fix, idx, u, orig, len}
function selLine() {
  const S = liveSel();
  if (S.length !== 1) return null;
  const st = S[0];
  if (st.ph || st.fl || st.hl || st.pts.length < 2) return null;
  const P = cleanPts(st.pts);
  if (P.length !== 2) return null;
  const a = st.pts[0], b = st.pts[st.pts.length - 1];
  return {st, a: [a[0], a[1]], b: [b[0], b[1]]};
}
// 1本の直線を選んでいるときは、横だけ・縦だけ の四角は出さない（はしの丸を使う）
{ const _sh = stretchHandles; stretchHandles = function () { return selLine() ? null : _sh(); }; }

function lextTarget(p) {
  const L = lext;
  let q = p;
  if (snapX) {
    const g = typeof moveNode === "function" ? moveNode(p) : null;
    if (g) {
      // 方眼：線の向きが 横・縦 なら、はしを方眼の線に合わせる。ななめなら、いちばん近い方眼の線との交わり
      const ux = Math.abs(L.u[0]), uy = Math.abs(L.u[1]);
      if (ux > 1e-6) { const t1 = (g[0] - L.fix[0]) / L.u[0]; const c1 = [L.fix[0] + L.u[0] * t1, L.fix[1] + L.u[1] * t1]; q = c1; }
      if (uy > ux && uy > 1e-6) { const t2 = (g[1] - L.fix[1]) / L.u[1]; q = [L.fix[0] + L.u[0] * t2, L.fix[1] + L.u[1] * t2]; }
      snapMark = {p: q, pi};
    } else { const h = snapHit(p); if (h) q = h; }
  }
  let t = (q[0] - L.fix[0]) * L.u[0] + (q[1] - L.fix[1]) * L.u[1];
  if (t < 1 / view.s) t = 1 / view.s;
  return [L.fix[0] + L.u[0] * t, L.fix[1] + L.u[1] * t];
}
const _selDown29 = selDown, _selMove29 = selMove, _selUp29 = selUp;
selDown = function (e) {
  const L = selLine();
  if (L) {
    const p = toPage(e.clientX, e.clientY);
    for (const [idx, end, fix] of [[0, L.a, L.b], [1, L.b, L.a]]) {
      if (Math.hypot(p[0] - end[0], p[1] - end[1]) * view.s < 24) {
        const dx = end[0] - fix[0], dy = end[1] - fix[1], l = Math.hypot(dx, dy) || 1;
        lext = {st: L.st, fix, idx, u: [dx / l, dy / l], orig: L.st.pts.map(q => q.slice()), end: end.slice(), cur: end.slice()};
        return;
      }
    }
  }
  _selDown29(e);
};
function lextPts(L, endPt) {
  const base = L.orig, p = 0.5;
  const pts = [[L.fix[0], L.fix[1], p], [endPt[0], endPt[1], p]];
  return L.idx === 0 ? pts.reverse() : pts;
}
selMove = function (e) {
  if (!lext) return _selMove29(e);
  snapMark = null;
  lext.cur = lextTarget(toPage(e.clientX, e.clientY));
  lext.st.pts = lextPts(lext, lext.cur); calcBB(lext.st);
  redraw();
};
selUp = function (e) {
  if (!lext) return _selUp29(e);
  const L = lext; lext = null; snapMark = null;
  L.st.pts = L.orig; calcBB(L.st);
  if (Math.hypot(L.cur[0] - L.end[0], L.cur[1] - L.end[1]) * view.s < 1) { redraw(); return; }
  const k = pageScale();
  changeSel(s => { const n = copyStroke(s); n.pts = lextPts(L, L.cur); calcBB(n); return n; },
    k ? "線の長さ " + fmt(Math.hypot(L.cur[0] - L.fix[0], L.cur[1] - L.fix[1]) * k) + " mm" : null);
};
const _drawMeas29 = drawMeas;
drawMeas = function (c) {
  _drawMeas29(c);
  if (tool !== "select") return;
  const L = selLine(); if (!L) return;
  const s = view.s;
  c.save(); c.setLineDash([]);
  for (const q of [L.a, L.b]) {
    c.beginPath(); c.arc(q[0], q[1], 8 / s, 0, Math.PI * 2);
    c.fillStyle = "#ff8a00"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2 / s; c.stroke();
  }
  const k = pageScale();
  if (lext && k) {
    const len = Math.hypot(lext.cur[0] - lext.fix[0], lext.cur[1] - lext.fix[1]) * k, label = "長さ " + fmt(len) + " mm";
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = lext.cur[0] * s + view.x, my = lext.cur[1] * s + view.y - 22;
    c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 18, tw + 12, 24);
    c.fillStyle = "#d26a00"; c.textAlign = "center"; c.fillText(label, mx, my);
  }
  c.restore();
};
window.drawMeas = drawMeas;
{ const _ss = showSelBox; showSelBox = function () {
  _ss();
  if (!selLine()) return;
  const hint = [...$("selBox").querySelectorAll(".note")].pop();
  if (hint && hint.style.flexBasis) hint.textContent = "直線を1本選んでいます：両はしのオレンジの丸を引っぱると、向きはそのままで伸び縮みします（方眼に合わせるときは、方眼の線や図面の線にぴったり）。中を押すと動かせます。";
}; }
