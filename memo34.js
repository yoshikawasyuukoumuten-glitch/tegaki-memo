"use strict";
// 手書きメモ 34：道具「線編集」＝ 伸縮 と コーナー（12/16）。上の行で選ぶ
// コーナー：線を2本押すと、2本が交わる所まで、のびる／切れる（押した側が残る）。角をきれいに閉じる
// 伸縮：
// ①基準の線をトンと押す（青くなる）②のばしたい線・切りたい線を押す → 基準の線（のばした先もふくむ）まで、のびる／切れる。
//   切るときは、押した側が残る。基準の線は選んだまま、続けて何本でも押せる。何も無い所を押すと、基準の線の選びをやめる。
// のばす・切るのは、まっすぐな線だけ（直線の道具・ペンでまっすぐ引いた線）。基準の線は、四角・折れ線なら押した所の辺を使う。
let trBase = null;   // {st, pi, a, b}
let trMode = localStorage.getItem("tegaki-trmode") || "trim";   // trim 伸縮 ／ corner コーナー
let crFirst = null;  // コーナーの1本目 {st, pi, tap}

function trSegOf(st, p) {
  if (st.fl || st.hl || st.ph) return null;
  const P = cleanPts(st.pts); if (P.length < 2) return null;
  let best = null, bd = Infinity;
  for (let i = 0; i < P.length - 1; i++) { const d = segDist(p, P[i], P[i + 1]); if (d < bd) { bd = d; best = [P[i], P[i + 1]]; } }
  return best;
}
function trCross(a, b, c, d) {   // 直線 ab と 直線 cd の交点（ab の上の位置 t も）
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9 * Math.hypot(...r) * Math.hypot(...s)) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  return {t, p: [a[0] + r[0] * t, a[1] + r[1] * t]};
}
function trKeep(st, X, tap) {   // まっすぐな線 st を、X まで（押した側を残して）
  const [a, b] = cleanPts(st.pts), dx = b[0] - a[0], dy = b[1] - a[1];
  const tt = ((tap[0] - a[0]) * dx + (tap[1] - a[1]) * dy) / (dx * dx + dy * dy);
  const na = tt < X.t ? a : X.p, nb = tt < X.t ? X.p : b;
  if (Math.hypot(nb[0] - na[0], nb[1] - na[1]) < 1e-3) return null;
  const pr = st.pts[0][2] ?? 0.5;
  const n = copyStroke(st); n.pts = [[na[0], na[1], pr], [nb[0], nb[1], pr]]; n.ord = st.ord; calcBB(n);
  return n;
}
const trStraight = st => !st.fl && !st.hl && !st.ph && cleanPts(st.pts).length === 2;
function crApply(A, tapA, B, tapB) {
  const [a, b] = cleanPts(A.pts), [c, d] = cleanPts(B.pts);
  const X = trCross(a, b, c, d); if (!X) { toast("2本が平行なので、角にできません", 2500); return false; }
  const Y = trCross(c, d, a, b);
  const nA = trKeep(A, X, tapA), nB = trKeep(B, Y, tapB);
  if (!nA || !nB) { toast("線が無くなるので、やめました"); return false; }
  strokes = strokes.filter(s => s !== A && s !== B).concat([nA, nB]); sortStrokes();
  pushAction({t: "keep", rem: [A, B], add: [nA, nB]});
  toast("角にしました", 1800); redraw(); return true;
}
function trApply(st, tap) {
  const P = cleanPts(st.pts);
  if (P.length !== 2) { toast("のばす・切るのは、まっすぐな線だけです（四角・折れ線・丸はできません）", 3000); return; }
  const [a, b] = P, X = trCross(a, b, trBase.a, trBase.b);
  if (!X) { toast("基準の線と平行なので、のばせません", 2500); return; }
  const msg = X.t > 1e-6 && X.t < 1 - 1e-6 ? "基準の線で切りました" : "基準の線までのばしました";
  const n = trKeep(st, X, tap); if (!n) { toast("線が無くなるので、やめました"); return; }
  const na = n.pts[0], nb = n.pts[1];
  strokes = strokes.filter(s => s !== st).concat([n]); sortStrokes();
  pushAction({t: "keep", rem: [st], add: [n]});
  const k = pageScale();
  toast(msg + (k ? `（長さ ${Math.round(Math.hypot(nb[0] - na[0], nb[1] - na[1]) * k).toLocaleString("ja-JP")} mm）` : ""), 2200);
  redraw();
}
const _penDown34 = penDown, _penMove34 = penMove, _penUp34 = penUp;
penDown = function (e) {
  if (tool !== "trim") return _penDown34(e);
  penId = e.pointerId;
  const raw = toPage(e.clientX, e.clientY), st = strokeAt(raw);
  if (trMode === "corner") {
    if (!st) { crFirst = null; redraw(); showHint(); return; }
    if (!trStraight(st)) { toast("角にできるのは、まっすぐな線だけです", 2500); return; }
    if (!crFirst || crFirst.pi !== pi || !strokes.includes(crFirst.st)) { crFirst = {st, pi, tap: raw}; redraw(); showHint(); return; }
    if (st === crFirst.st) { crFirst.tap = raw; return; }
    crApply(crFirst.st, crFirst.tap, st, raw); crFirst = null; redraw(); showHint(); return;
  }
  if (!st) { trBase = null; redraw(); showHint(); return; }
  if (!trBase || trBase.pi !== pi || !strokes.includes(trBase.st)) {
    const sg = trSegOf(st, raw);
    if (!sg) { toast("この線は基準にできません（塗り・蛍光ペン・写真）"); return; }
    trBase = {st, pi, a: sg[0], b: sg[1]}; redraw(); showHint(); return;
  }
  if (st === trBase.st) { const sg = trSegOf(st, raw); if (sg) { trBase.a = sg[0]; trBase.b = sg[1]; } redraw(); return; }
  trApply(st, raw);
  if (!strokes.includes(trBase.st)) trBase = null;
};
penMove = function (e) { if (tool !== "trim") return _penMove34(e); };
penUp = function (e) { if (tool !== "trim") return _penUp34(e); penId = null; };
const _drawMeas34 = drawMeas;
drawMeas = function (c) {
  _drawMeas34(c);
  if (tool === "trim" && trMode === "corner" && crFirst && crFirst.pi === pi && strokes.includes(crFirst.st)) {
    const s = view.s, [a, b] = cleanPts(crFirst.st.pts);
    c.save(); c.strokeStyle = "rgba(30,136,255,.6)"; c.lineWidth = 6 / s; c.lineCap = "round";
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.restore(); return;
  }
  if (tool !== "trim" || trMode !== "trim" || !trBase || trBase.pi !== pi) return;
  const s = view.s, {a, b} = trBase, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, far = 5000;
  c.save();
  c.strokeStyle = "rgba(30,136,255,.35)"; c.lineWidth = 1 / s; c.setLineDash([6 / s, 5 / s]);
  c.beginPath(); c.moveTo(a[0] - dx / L * far, a[1] - dy / L * far); c.lineTo(b[0] + dx / L * far, b[1] + dy / L * far); c.stroke(); c.setLineDash([]);
  c.strokeStyle = "rgba(30,136,255,.6)"; c.lineWidth = 6 / s; c.lineCap = "round";
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  c.restore();
};
window.drawMeas = drawMeas;

const bTrim = document.createElement("button");
bTrim.id = "bTrim"; bTrim.innerHTML = `<span class="ic">✂</span>線編集`;
$("bOffset").after(bTrim);
bTrim.onclick = () => setTool("trim");
HINTS.trim = "線編集：上の行で「伸縮」か「コーナー」を選ぶ。";
const trBox = document.createElement("div"); trBox.id = "trBox"; trBox.className = "optrow";
$("offBox").after(trBox);
function showTrBox() {
  trBox.innerHTML = `<span class="note">線編集</span>` +
    `<button data-tm="trim" class="${trMode === "trim" ? "on" : ""}">⇥ 伸縮<br><small>基準の線まで のばす・切る</small></button>` +
    `<button data-tm="corner" class="${trMode === "corner" ? "on" : ""}">⌐ コーナー<br><small>2本を角に</small></button>`;
  trBox.querySelectorAll("[data-tm]").forEach(b => b.onclick = () => { trMode = b.dataset.tm; localStorage.setItem("tegaki-trmode", trMode); trBase = null; crFirst = null; showTrBox(); showHint(); redraw(); });
}
{ const _so = showOpts; showOpts = function () { _so(); trBox.classList.toggle("open", tool === "trim"); if (tool === "trim") showTrBox(); }; }
{ const _sh = showHint; showHint = function () {
  _sh();
  if (tool !== "trim") return;
  const el = $("hintText"); if (!el) return;
  if (trMode === "corner") { el.textContent = crFirst ? "コーナー：2本目の線を押してください（押した側が残ります）。" : "コーナー：角にしたい線を1本押してください（残したい側を押す）。"; return; }
  el.textContent = trBase ? "伸縮：のばしたい線・切りたい線を押してください（切るときは押した側が残ります）。何も無い所を押すと、基準をやめます。" : "伸縮：①まず基準の線（ここまでのばす・ここで切る線）を押してください。";
}; }
{ const _st = setTool; setTool = function (t) { if (t !== "trim") { trBase = null; crFirst = null; } _st(t); bTrim.classList.toggle("on", t === "trim"); }; }
{ const _sp = showPage; showPage = function (i) { trBase = null; crFirst = null; _sp(i); }; }
