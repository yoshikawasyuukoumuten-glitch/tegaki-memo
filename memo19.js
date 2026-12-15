"use strict";
// 手書きメモ 19段目（試し）：選んだものを動かすとき、方眼の交点に合わせる
// つかんだ所にいちばん近い角（線の端・寸法の端など）が、方眼の交点にぴったり来るように動く。
// 方眼の紙のとき（図面のページは除く）、「方眼に合わせる」が入っているときだけ。切りかえは「選ぶ」の行のボタン（直線の「交点 合わせる」と同じ設定）。

function moveNode(p) {
  if (!paper.grid || paper.bg) return null;
  let st = gridStep(paper);
  if (paper.sc && st * view.s < 4) st *= gridRatio(paper);
  return [Math.round(p[0] / st) * st, Math.round(p[1] / st) * st];
}
const _selMove19 = selMove;
selMove = function (e) {
  _selMove19(e);
  if (!moving || !snapX || !moveNode([0, 0])) { if (snapMark && tool === "select") snapMark = null; return; }
  if (!moving.ref) {             // つかんだ所にいちばん近い角
    let best = null, bd = Infinity;
    for (const P of moving.orig) for (const q of P) { const d = Math.hypot(q[0] - moving.start[0], q[1] - moving.start[1]); if (d < bd) { bd = d; best = q; } }
    moving.ref = best ? [best[0], best[1]] : moving.start;
  }
  const p = toPage(e.clientX, e.clientY), r = moving.ref;
  const want = [r[0] + p[0] - moving.start[0], r[1] + p[1] - moving.start[1]], t = moveNode(want);
  const dx = t[0] - r[0], dy = t[1] - r[1];
  sel.forEach((s, i) => { s.pts = moving.orig[i].map(q => [q[0] + dx, q[1] + dy, q[2]]); calcBB(s); });
  snapMark = {p: t, pi};
  redraw();
};
const _selUp19 = selUp;
selUp = function (e) { const r = _selUp19(e); if (snapMark && tool === "select") { snapMark = null; redraw(); } return r; };

const _showSelBox19 = showSelBox;
showSelBox = function () {
  _showSelBox19();
  if (!paper.grid || paper.bg) return;
  const b = document.createElement("button");
  b.id = "sSnapG"; b.innerHTML = snapX ? "方眼に<br>合わせる" : "方眼に<br>合わせない"; b.classList.toggle("on", snapX);
  b.onclick = () => { setSnapX(!snapX); showSelBox(); };
  const box = $("selBox"); box.insertBefore(b, box.firstChild);
};
