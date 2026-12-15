"use strict";
// 手書きメモ 20段目（試し）：塗りつぶし（半透明・「塗り」の層）／ 円の 直径・半径 の切りかえ
// 塗る：四角（角から角へ引く）か、多角形（角を順に押して、最初の点を押すと閉じる）。角は方眼の交点・図面の線の端に吸いつく。
// 色と濃さを選ぶ。塗りは線より下に、すけて描く。「塗り」の層に入る。

// ===== 円：直径・半径 =====
window.circR = localStorage.getItem("tegaki-circr") === "1";
GLYPH["R"] = [0.8, [[[0, 1], [0, 0], [0.55, 0], [0.55, 0.5], [0, 0.5]], [[0.2, 0.5], [0.58, 1]]]];
function circRButton() {
  const b = document.createElement("button");
  b.innerHTML = window.circR ? "半径で<br>出す" : "直径で<br>出す"; b.classList.add("on");
  b.onclick = () => { window.circR = !window.circR; localStorage.setItem("tegaki-circr", window.circR ? "1" : "0"); redraw(); if (tool === "measure") showMeasBox(); else showLineBox(); };
  return b;
}
{ const _sm = showMeasBox; showMeasBox = function () { _sm(); if (mMode === "circ" && $("mCirc")) $("mCirc").after(circRButton()); }; }
{ const _sl = showLineBox; showLineBox = function () { _sl(); if (lineShape === "circle") { const b = $("lineBox").querySelector('[data-shape="circle"]'); if (b) b.parentNode.after(circRButton()); } }; }

// ===== 塗る =====
const FILL_COLORS = [["#f5c400", "黄"], ["#3fa9f5", "水色"], ["#ff6fa8", "桃"], ["#34b36b", "緑"], ["#ff8a1f", "橙"], ["#8a8a8a", "灰"]];
const FILL_A = [[0.2, "うすい"], [0.3, "ふつう"], [0.45, "こい"]];
let fillShape = localStorage.getItem("tegaki-fshape") === "poly" ? "poly" : "rect";
let fillColor = localStorage.getItem("tegaki-fcolor") || FILL_COLORS[0][0];
let fillA = Number(localStorage.getItem("tegaki-fa")) || 0.3;
let fillCur = null;       // 四角：{a, b, pi}
let fillPoly = null;      // 多角形：{pts, pi, hover}

function drawFill(c, st) {
  const P = st.pts; if (P.length < 3) return;
  c.save(); c.globalAlpha = st.fa || 0.3; c.fillStyle = inkOf(st);
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.closePath(); c.fill();
  c.restore();
}
window.drawFill = drawFill;

function fillPt(raw) {       // 角の吸いつき：図面の線の端・交点、方眼の交点
  if (!snapX) return raw;
  const h = snapHit(raw), g = (typeof moveNode === "function") ? moveNode(raw) : null;
  if (h && g) return Math.hypot(h[0] - raw[0], h[1] - raw[1]) <= Math.hypot(g[0] - raw[0], g[1] - raw[1]) ? h : g;
  return h || g || raw;
}
function addFill(P) {
  const st = {id: nextId++, ord: nextId, L: "fill", base: 0.5, pr: false, fl: true, fa: fillA, c: fillColor, pts: P.map(q => [q[0], q[1], 0.5])};
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  if (!showL.fill) { showL.fill = true; if (window.showLyChips) showLyChips(); }
  redraw();
}
function polyAreaM2(P) { const k = pageScale(); return k ? polyArea(P) * k * k / 1e6 : null; }

const _penDown20 = penDown, _penMove20 = penMove, _penUp20 = penUp;
penDown = function (e) {
  if (tool !== "fill") return _penDown20(e);
  penId = e.pointerId;
  const raw = toPage(e.clientX, e.clientY), p = fillPt(raw);
  if (fillShape === "rect") { fillCur = {a: p, b: p, pi}; redraw(); return; }
  if (!fillPoly || fillPoly.pi !== pi) fillPoly = {pts: [], pi};
  const f = fillPoly.pts[0];
  if (fillPoly.pts.length >= 3 && Math.hypot(raw[0] - f[0], raw[1] - f[1]) * view.s < 22) {      // 最初の点 → 閉じて塗る
    const P = fillPoly.pts; fillPoly = null; addFill(P);
    const m2 = polyAreaM2(P); if (m2 != null) toast("塗りました（" + m2.toFixed(2) + " ㎡・" + (m2 / 3.30579).toFixed(2) + " 坪）", 4000);
    return;
  }
  fillPoly.pts.push(p); fillPoly.hover = null; redraw();
};
penMove = function (e) {
  if (tool !== "fill") return _penMove20(e);
  const raw = toPage(e.clientX, e.clientY);
  if (fillCur) { fillCur.b = fillPt(raw); snapMark = snapX ? {p: fillCur.b, pi} : null; redraw(); }
  else if (fillPoly) { fillPoly.hover = fillPt(raw); redraw(); }
};
penUp = function (e) {
  if (tool !== "fill") return _penUp20(e);
  penId = null; snapMark = null;
  const c = fillCur; fillCur = null;
  if (c) {
    if (Math.abs(c.b[0] - c.a[0]) * view.s < 4 || Math.abs(c.b[1] - c.a[1]) * view.s < 4) { redraw(); return; }
    addFill([c.a, [c.b[0], c.a[1]], c.b, [c.a[0], c.b[1]]]);
  } else redraw();
};
// 引いている途中
const _drawMeas20 = drawMeas;
drawMeas = function (c) {
  _drawMeas20(c);
  if (tool !== "fill") return;
  let P = null, open = false;
  if (fillCur && fillCur.pi === pi) { const a = fillCur.a, b = fillCur.b; P = [a, [b[0], a[1]], b, [a[0], b[1]]]; }
  else if (fillPoly && fillPoly.pi === pi && fillPoly.pts.length) { P = fillPoly.pts.concat(fillPoly.hover ? [fillPoly.hover] : []); open = true; }
  if (!P) return;
  const s = view.s;
  c.save();
  if (P.length >= 3) { c.globalAlpha = fillA; c.fillStyle = fillColor; c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); c.globalAlpha = 1; }
  c.strokeStyle = fillColor; c.lineWidth = 1.5 / s; c.setLineDash([5 / s, 4 / s]);
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); if (!open) c.closePath(); c.stroke(); c.setLineDash([]);
  if (open) { c.fillStyle = fillColor; fillPoly.pts.forEach((q, i) => { c.beginPath(); c.arc(q[0], q[1], (i === 0 ? 7 : 4) / s, 0, Math.PI * 2); c.fill(); }); }
  const k = pageScale();
  if (k && fillCur) {           // 縮尺があれば 大きさと面積
    const w = Math.abs(fillCur.b[0] - fillCur.a[0]) * k, h = Math.abs(fillCur.b[1] - fillCur.a[1]) * k;
    const label = fmt(w) + " × " + fmt(h) + "　" + (w * h / 1e6).toFixed(2) + " ㎡";
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = (fillCur.a[0] + fillCur.b[0]) / 2 * s + view.x, my = Math.min(fillCur.a[1], fillCur.b[1]) * s + view.y - 8;
    c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 22, tw + 12, 24);
    c.fillStyle = "#18a058"; c.textAlign = "center"; c.fillText(label, mx, my - 5);
  }
  c.restore();
};
window.drawMeas = drawMeas;

// 設定の行
function showFillBox() {
  let h = `<button data-fs="rect" class="${fillShape === "rect" ? "on" : ""}">□ 四角</button><button data-fs="poly" class="${fillShape === "poly" ? "on" : ""}">⬠ 多角形</button>`;
  h += `<button id="fSnap" class="${snapX ? "on" : ""}">${snapX ? "方眼・交点に<br>合わせる" : "方眼・交点に<br>合わせない"}</button>`;
  if (fillShape === "poly") h += `<button id="fBack">最後の点を<br>消す</button>`;
  h += `<span class="note">色</span>` + FILL_COLORS.map(([c, n]) => `<button class="sm ${c === fillColor ? "on" : ""}" data-fc="${c}"><span class="dot" style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${c};opacity:.7;margin-right:3px"></span>${n}</button>`).join("");
  h += `<span class="note">濃さ</span>` + FILL_A.map(([a, n]) => `<button class="sm ${a === fillA ? "on" : ""}" data-fa="${a}">${n}</button>`).join("");
  $("fillBox").innerHTML = h;
  $("fillBox").querySelectorAll("[data-fs]").forEach(b => b.onclick = () => { fillShape = b.dataset.fs; localStorage.setItem("tegaki-fshape", fillShape); fillPoly = null; fillCur = null; showFillBox(); showHint(); redraw(); });
  $("fillBox").querySelectorAll("[data-fc]").forEach(b => b.onclick = () => { fillColor = b.dataset.fc; localStorage.setItem("tegaki-fcolor", fillColor); showFillBox(); redraw(); });
  $("fillBox").querySelectorAll("[data-fa]").forEach(b => b.onclick = () => { fillA = Number(b.dataset.fa); localStorage.setItem("tegaki-fa", fillA); showFillBox(); redraw(); });
  $("fSnap").onclick = () => { setSnapX(!snapX); showFillBox(); };
  if ($("fBack")) $("fBack").onclick = () => { if (fillPoly && fillPoly.pts.length) { fillPoly.pts.pop(); redraw(); } };
}
HINTS.fill = "塗る：四角は角から角へ引く。多角形は角を順に押して、最初の点をもう一度押すと塗れます。すけて下の線が見えます（「塗り」の層）。";
{ const _so = showOpts; showOpts = function () { _so(); $("fillBox").classList.toggle("open", tool === "fill"); if (tool === "fill") { showFillBox(); if (fillShape === "poly") showHint(); } }; }
{ const _st = setTool; setTool = function (t) { if (t !== "fill") { fillPoly = null; fillCur = null; } _st(t); $("bFill").classList.toggle("on", t === "fill"); }; }
$("bFill").onclick = () => setTool("fill");
{ const _sp = showPage; showPage = function (i) { fillPoly = null; _sp(i); }; }
// 選んだ塗りのコピー・動かすでも 塗り を保つ
{ const _cs = copyStroke; copyStroke = function (s, ch) { const n = _cs(s, ch); if (s.fl) { n.fl = true; n.fa = s.fa; } return n; }; }
