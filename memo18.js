"use strict";
// 手書きメモ 18段目（試し）：残した寸法をひとまとまりで動かす ／ 円を測る（直径・円周）
// ・「図面に残す」で残した線と数字に、まとめの番号（dm…）を付ける。「選ぶ」でどこか1か所を押すと、全部がいっしょに選ばれて動かせる。
// ・測るに「円」：円のふちを3か所押すと、円を出して 直径・円周・面積 を出す。「図面に残す」で 円とφの数字 を寸法の層に残す。

// ===== 残した寸法をまとめる =====
const _keepMeas18 = keepMeas;
keepMeas = function () {
  const before = new Set(strokes);
  if (mMode === "circ") keepCirc(); else _keepMeas18();
  const add = strokes.filter(s => !before.has(s));
  if (add.length > 1) { const gid = "dm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); for (const s of add) s.g = gid; }
};

// ===== 円を測る =====
let mCir = null;          // {pts:[[x,y]...], pi}
GLYPH["φ"] = [0.85, [Array.from({length: 17}, (_, i) => { const t = i / 16 * Math.PI * 2; return [0.3 + 0.3 * Math.cos(t), 0.55 + 0.33 * Math.sin(t)]; }), [[0.48, 0.08], [0.12, 1.02]]]];
function circleOf(P) {    // 3つの点を通る円 {c:[x,y], r}
  const [a, b, c] = P, d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  if (Math.abs(d) < 1e-6) return null;
  const s = q => q[0] * q[0] + q[1] * q[1];
  const x = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d;
  const y = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
  return {c: [x, y], r: Math.hypot(a[0] - x, a[1] - y)};
}
function circText(o) {
  const k = pageScale(); if (!k) return "縮尺が未設定";
  const d = 2 * o.r * k, m2 = Math.PI * o.r * o.r * k * k / 1e6;
  return (window.circR ? "半径 " + fmt(d / 2) : "直径 " + fmt(d)) + " mm　円周 " + fmt(Math.PI * d) + " mm　面積 " + m2.toFixed(2) + " ㎡";
}
// 描いてある円：押した所の近くの線を探して、その線にいちばん合う円を求める（手書きの丸でもよい）
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function strokeAt(p) {
  let best = null, bd = 14 / view.s;
  for (const st of strokes) {
    if (st.ph || !showL[st.L || "hand"]) continue;
    const P = st.pts;
    if (P.length === 1) { const d = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]) - st.base / 2; if (d < bd) { bd = d; best = st; } continue; }
    for (let i = 1; i < P.length; i++) { const d = segDist(p, P[i - 1], P[i]); if (d < bd) { bd = d; best = st; } }
  }
  return best;
}
function fitCircle(P) {        // いちばん合う円（最小二乗）
  let sx = 0, sy = 0; for (const q of P) { sx += q[0]; sy += q[1]; } const mx = sx / P.length, my = sy / P.length;
  let suu = 0, svv = 0, suv = 0, suuu = 0, svvv = 0, suvv = 0, svuu = 0;
  for (const q of P) { const u = q[0] - mx, v = q[1] - my; suu += u * u; svv += v * v; suv += u * v; suuu += u * u * u; svvv += v * v * v; suvv += u * v * v; svuu += v * u * u; }
  const det = suu * svv - suv * suv; if (Math.abs(det) < 1e-9) return null;
  const b1 = (suuu + suvv) / 2, b2 = (svvv + svuu) / 2;
  const uc = (b1 * svv - b2 * suv) / det, vc = (suu * b2 - suv * b1) / det;
  const c = [mx + uc, my + vc]; let r = 0; for (const q of P) r += Math.hypot(q[0] - c[0], q[1] - c[1]); r /= P.length;
  let e = 0; for (const q of P) e += (Math.hypot(q[0] - c[0], q[1] - c[1]) - r) ** 2;
  return {c, r, err: Math.sqrt(e / P.length) / r};
}
function circleOfStroke(st) {
  if (st.pts.length === 1) return {c: [st.pts[0][0], st.pts[0][1]], r: st.base / 2, dot: true};     // 黒丸：太さが直径
  if (st.pts.length < 8) return null;
  const o = fitCircle(st.pts);
  if (!o || o.err > 0.12) return null;            // 丸くない線
  return o;
}
function curCircle() { if (!mCir || mCir.pi !== pi) return null; if (mCir.fit) return mCir.fit; return mCir.pts.length === 3 ? circleOf(mCir.pts) : null; }
const _measDown18 = measDown;
measDown = function (e) {
  if (mMode !== "circ" || calib) return _measDown18(e);
  const raw = toPage(e.clientX, e.clientY), p = snapHit(raw) || raw;
  const st = strokeAt(raw), o = st && circleOfStroke(st);
  if (o) { mCir = {pts: [], pi, fit: o}; toast(circText(o), 7000); redraw(); return; }     // 描いてある丸を押した
  if (!mCir || mCir.pi !== pi || mCir.fit || mCir.pts.length >= 3) {
    if (st) toast("押した線は丸ではないようです。図面の円なら、ふちを3か所押してください", 5000);
    mCir = {pts: [], pi};
  }
  mCir.pts.push(p);
  if (mCir.pts.length === 3) {
    const o = circleOf(mCir.pts);
    if (!o) { toast("3つの点がまっすぐ並んでいて、円になりません。もう一度押してください", 5000); mCir = null; }
    else toast(circText(o), 7000);
  }
  redraw();
};
const _drawMeas18 = drawMeas;
drawMeas = function (c) {
  _drawMeas18(c);
  if (mMode !== "circ" || !mCir || mCir.pi !== pi) return;
  const s = view.s, o = curCircle();
  c.save(); c.strokeStyle = c.fillStyle = "#ff7a00"; c.lineWidth = 2 / s;
  if (o) {
    c.beginPath(); c.arc(o.c[0], o.c[1], o.r, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(o.c[0] - o.r, o.c[1]); c.lineTo(o.c[0] + o.r, o.c[1]); c.setLineDash([6 / s, 4 / s]); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.arc(o.c[0], o.c[1], 3 / s, 0, Math.PI * 2); c.fill();
  }
  for (const p of mCir.pts) { c.beginPath(); c.arc(p[0], p[1], 5 / s, 0, Math.PI * 2); c.fill(); }
  if (o) {
    const label = circText(o);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = o.c[0] * s + view.x, my = (o.c[1] - o.r) * s + view.y - 8;
    c.font = "bold 18px -apple-system, sans-serif";
    const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 24, tw + 12, 26);
    c.fillStyle = "#d35400"; c.textAlign = "center"; c.fillText(label, mx, my - 5);
  }
  c.restore();
};
window.drawMeas = drawMeas;
function keepCirc() {
  const k = pageScale();
  if (!k) { toast("先に縮尺を合わせてください"); return; }
  const o = curCircle();
  if (!o) { toast("先に、測りたい円の線を押してください"); return; }
  const n = Math.max(36, Math.min(120, Math.round(o.r / 2))), ring = [];
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; ring.push([o.c[0] + o.r * Math.cos(t), o.c[1] + o.r * Math.sin(t)]); }
  const R = !!window.circR, dia = R ? [[o.c[0], o.c[1]], [o.c[0] + o.r, o.c[1]]] : [[o.c[0] - o.r, o.c[1]], [o.c[0] + o.r, o.c[1]]];   // 半径なら まん中から右へ
  const lines = o.dot ? [] : mCir.fit ? [dia] : [ring, dia];   // 描いてある丸には、円は重ねない
  const label = R ? "R" + fmt(o.r * k) : "φ" + fmt(2 * o.r * k);
  lines.push(...textLines(label, R ? o.c[0] + o.r / 2 : o.c[0], o.dot ? o.c[1] - o.r - KEEP_H * 0.5 - 2 : o.c[1] - KEEP_H * 0.5 - 2.5, KEEP_H, 0));
  const add = lines.map(l => toStroke(l, l.length === 1 ? 1.5 : 0.85));
  strokes.push(...add); sortStrokes();
  if (typeof showL === "object") showL.dim = true;
  pushAction({t: "keep", rem: [], add});
  mCir = null; redraw();
  toast("円と直径（φ）を寸法の層（青）に残しました。いらなければ「戻す」で消せます", 5000);
}
const _showMeasBox18 = showMeasBox;
showMeasBox = function () {
  _showMeasBox18();
  const b = document.createElement("button");
  b.id = "mCirc"; b.textContent = "円"; b.classList.toggle("on", mMode === "circ" && !calib);
  $("mArea").after(b);
  b.onclick = () => { mMode = "circ"; calib = false; meas = null; poly = null; mCir = null; showMeasBox(); redraw(); };
  const clr = $("mClr").onclick; $("mClr").onclick = () => { mCir = null; clr(); };
  if (mMode === "circ") {
    $("mLen").classList.remove("on");
    const notes = $("measBox").querySelectorAll('.note[style*="flex-basis"]');
    if (notes.length && !calib) notes[notes.length - 1].textContent = "円：描いてある丸（図形の丸・手書きの丸・黒丸）の線をペンで押すと、直径・円周・面積 が出ます。図面 PDF の円は、ふちを離れた3か所押してください。";
  }
};
{ const _sp = showPage; showPage = function (i) { mCir = null; _sp(i); }; }
