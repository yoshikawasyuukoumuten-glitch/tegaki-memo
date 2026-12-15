"use strict";
// 手書きメモ 31段目（試し）：吸いつく所に、自分で引いた線どうしの交わる所を足す（柱の×のまん中・壁の線の交わり など）
// 直線・測る では、近くに線の端・交わる所があれば、方眼の交点より先にそちらを拾う（画面で 14 ピクセルまで）。

function ownSegsNear(p, R) {
  const out = [];
  for (const st of strokes) {
    if (st.pr || st.hl || st.ph || !showL[st.L || "hand"] || st.pts.length > 80) continue;
    const b = st.bb; if (p[0] < b[0] - R || p[0] > b[2] + R || p[1] < b[1] - R || p[1] > b[3] + R) continue;
    const P = st.pts;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], q = P[i]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) < 1e-6) continue;
      if (segDist(p, a, q) <= R) out.push([a[0], a[1], q[0], q[1]]);
    }
    if (out.length > 120) break;
  }
  return out;
}
const _findSnap31 = findSnap;
findSnap = function (p) {
  let best = _findSnap31(p);
  const R = SNAP_PX / view.s;
  let bd = best ? Math.hypot(best[0] - p[0], best[1] - p[1]) : R;
  const S = ownSegsNear(p, R);
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const q = cross(S[i], S[j]); if (!q) continue;
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; }
  }
  return best;
};
// 方眼の交点より、線の端・交わる所を先に（近くにあれば）
{ const _sh = snapHit; snapHit = function (p) {
  const r = _sh(p);
  if (!snapX || !(tool === "line" || tool === "measure")) return r;
  const q = findSnap(p);
  if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) * view.s < 14) { snapMark = {p: q, pi}; return q; }
  return r;
}; }
