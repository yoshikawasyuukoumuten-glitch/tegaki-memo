"use strict";
// 手書きメモ 21段目（試し）：選んだものを 横だけ・縦だけ 伸び縮みさせる
// 「選ぶ」で選ぶと、右のまん中（横）・下のまん中（縦）に青い四角が出る。引っぱると、左（上）のはしはそのままで、横（縦）だけ変わる。
// 方眼の紙で「方眼に合わせる」のときは、引っぱったはしが方眼の線にぴったり合う。（右下の青い丸は今までどおり、形を変えずに大きさを変える）

let stretch = null;        // {ax: 0|1, o, from, orig, k}
function stretchHandles() {
  const bb = selBB(); if (!bb) return null;
  const m = 8 / view.s;
  return [{ax: 0, p: [bb[2] + m, (bb[1] + bb[3]) / 2], o: bb[0], from: bb[2]}, {ax: 1, p: [(bb[0] + bb[2]) / 2, bb[3] + m], o: bb[1], from: bb[3]}];
}
function stretchPts(pts, ax, o, k) { return pts.map(q => { const n = q.slice(); n[ax] = o + (q[ax] - o) * k; return n; }); }

const _selDown21 = selDown, _selMove21 = selMove, _selUp21 = selUp;
selDown = function (e) {
  if (liveSel().length && !liveSel().some(s => s.ph)) {        // 写真は形がくずれるので、横だけ・縦だけ はしない
    const p = toPage(e.clientX, e.clientY);
    for (const H of stretchHandles() || []) {
      if (Math.hypot(p[0] - H.p[0], p[1] - H.p[1]) * view.s < 24 && Math.abs(H.from - H.o) > 1e-6) {
        stretch = {ax: H.ax, o: H.o, from: H.from, orig: sel.map(s => s.pts.map(q => q.slice())), k: 1}; return;
      }
    }
  }
  _selDown21(e);
};
selMove = function (e) {
  if (!stretch) return _selMove21(e);
  const p = toPage(e.clientX, e.clientY), ax = stretch.ax;
  let to = p[ax];
  const g = snapX && typeof moveNode === "function" ? moveNode(p) : null;
  if (g) to = g[ax];
  let k = (to - stretch.o) / (stretch.from - stretch.o);
  if (k < 0.02) k = 0.02;
  stretch.k = k; stretch.to = stretch.o + (stretch.from - stretch.o) * k;
  sel.forEach((s, i) => { s.pts = stretchPts(stretch.orig[i], ax, stretch.o, k); calcBB(s); });
  snapMark = g ? {p: ax === 0 ? [stretch.to, p[1]] : [p[0], stretch.to], pi} : null;
  redraw();
};
selUp = function (e) {
  if (!stretch) return _selUp21(e);
  const st = stretch; stretch = null; snapMark = null;
  sel.forEach((s, i) => { s.pts = st.orig[i]; calcBB(s); });      // 元は元に戻して、写しと入れかえる（戻すがくずれない）
  if (Math.abs(st.k - 1) < 0.005) { redraw(); return; }
  changeSel(s => { const n = copyStroke(s); n.pts = stretchPts(s.pts, st.ax, st.o, st.k); calcBB(n); return n; });
};

const _drawMeas21 = drawMeas;
drawMeas = function (c) {
  _drawMeas21(c);
  if (tool !== "select" || !liveSel().length || liveSel().some(s => s.ph)) return;
  const HS = stretchHandles(); if (!HS) return;
  const s = view.s;
  c.save(); c.setLineDash([]);
  for (const H of HS) {
    const [x, y] = H.p, r = 9 / s;
    c.fillStyle = "#1e88ff"; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.strokeStyle = "#fff"; c.lineWidth = 2 / s; c.strokeRect(x - r, y - r, 2 * r, 2 * r);
    c.beginPath();
    if (H.ax === 0) { c.moveTo(x - 5 / s, y); c.lineTo(x + 5 / s, y); } else { c.moveTo(x, y - 5 / s); c.lineTo(x, y + 5 / s); }
    c.stroke();
  }
  // 伸ばしている間：縮尺があれば、横（縦）の長さ
  const k = pageScale();
  if (stretch && k) {
    const bb = selBB(), len = (stretch.ax === 0 ? bb[2] - bb[0] : bb[3] - bb[1]) * k;
    const label = (stretch.ax === 0 ? "横 " : "縦 ") + fmt(len) + " mm";
    const H = HS[stretch.ax];
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = H.p[0] * s + view.x + (stretch.ax === 0 ? 0 : 0), my = H.p[1] * s + view.y - 18;
    c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 18, tw + 12, 24);
    c.fillStyle = "#18a058"; c.textAlign = "center"; c.fillText(label, mx, my);
  }
  c.restore();
};
window.drawMeas = drawMeas;

// 使い方の字
{ const _ss = showSelBox; showSelBox = function () { _ss(); const hint = [...$("selBox").querySelectorAll(".note")].pop(); if (hint && hint.style.flexBasis) hint.textContent = "中を押して動かす。右下の青い丸：形を変えずに大きさ。右・下の青い四角：横だけ・縦だけ（方眼に合わせるときは、方眼の線にぴったり）。"; }; }
