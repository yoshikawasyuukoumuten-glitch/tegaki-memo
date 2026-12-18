"use strict";
// 手書きメモ 41段目（試し）：選んで動かすとき、動かす先を 線の交点・線の端 に合わせる（12/18 信明さん「移動先の交点を選べるように」）
// 前（memo19）は方眼の交点だけ。今は、つかんだ所にいちばん近い角（選んだものの点）を、
//   図面（PDF）の線の交点・端、自分で引いた線の交点・端 にも吸いつかせる（画面で 14 ピクセルまで。方眼の交点より先）。
// 吸いつく相手から、選んで動かしているもの自身ははずす。図面のページ（方眼なし）でも効く。
// 「選ぶ」の行の切りかえボタンは、方眼の無い紙・図面のページにも出す（直線の「交点 合わせる」と同じ設定）。

function selSnapTarget(want) {
  const keep = strokes, ss = new Set(sel);
  strokes = keep.filter(s => !ss.has(s));          // 動かしているものは吸いつく相手からはずす
  let q = null;
  try { q = findSnap(want); } finally { strokes = keep; }
  if (q && Math.hypot(q[0] - want[0], q[1] - want[1]) * view.s > 14) q = null;
  return q;
}
{ const _sm = selMove; selMove = function (e) {
  _sm(e);
  if (!moving || !snapX || tool !== "select") return;
  if (!moving.ref) {             // つかんだ所にいちばん近い角
    let best = null, bd = Infinity;
    for (const P of moving.orig) for (const q of P) { const d = Math.hypot(q[0] - moving.start[0], q[1] - moving.start[1]); if (d < bd) { bd = d; best = q; } }
    moving.ref = best ? [best[0], best[1]] : moving.start;
  }
  const p = toPage(e.clientX, e.clientY), r = moving.ref;
  const want = [r[0] + p[0] - moving.start[0], r[1] + p[1] - moving.start[1]];
  const t = selSnapTarget(want);
  if (!t) return;                // 近くに交点・端が無い → 方眼の交点（memo19）か、そのまま
  const dx = t[0] - r[0], dy = t[1] - r[1];
  sel.forEach((s, i) => { s.pts = moving.orig[i].map(q => [q[0] + dx, q[1] + dy, q[2]]); calcBB(s); });
  snapMark = {p: t, pi};
  redraw();
}; }
{ const _sb = showSelBox; showSelBox = function () {
  _sb();
  let b = $("sSnapG");
  if (!b) {
    b = document.createElement("button"); b.id = "sSnapG";
    b.onclick = () => { setSnapX(!snapX); showSelBox(); };
    const box = $("selBox"); box.insertBefore(b, box.firstChild);
  }
  b.innerHTML = snapX ? "交点に<br>合わせる" : "交点に<br>合わせない"; b.classList.toggle("on", snapX);
}; }
