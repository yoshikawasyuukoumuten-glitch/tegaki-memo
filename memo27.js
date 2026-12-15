"use strict";
// 手書きメモ 27段目（試し）：複線（CAD のように、選んだ線から決まった間かくで、となりに同じ形の線を引く）
// 道具「複線」：①もとの線をトンと押す（青くなる）②線のどちら側かを押す（押したまま動かすと 見本が動く、はなすと引く）。
// 直線・折れ線・四角・三角・多角形（とじた線は内か外）・丸（大きく・小さく）。
// 間かく：縮尺があれば本当の mm、なければ紙の上の mm。「数字」で入れる、「押した所まで」も選べる（そのときは方眼・線の端に吸いつく）。

const OFF_SC = [15, 30, 45, 105, 120, 455, 910];
const OFF_PAPER = [1, 2, 3, 5, 10, 20];
let offMm = Number(localStorage.getItem("tegaki-offmm")) || 0;     // 0 ＝押した所まで
let offPick = null, offPrev = null;          // offPick: {st, pi, geo}

function offUnitPt() { const k = pageScale(); return k ? 1 / k : 1 / PT_MM; }   // 1mm が紙の上で何ポイント
function cleanPts(P) {
  const out = [];
  for (const q of P) { const l = out[out.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-4) out.push([q[0], q[1]]); }
  // まっすぐ並んだ点をまとめる
  for (let i = out.length - 2; i >= 1; i--) {
    const a = out[i - 1], b = out[i], c = out[i + 1];
    const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(cr) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1) < 0.05) out.splice(i, 1);
  }
  return out;
}
function offGeo(st) {
  if (st.fl || st.hl || st.ph) return null;
  if (st.pts.length === 1) return null;
  const P0 = st.pts, a = P0[0], b = P0[P0.length - 1];
  const size = Math.max(st.bb[2] - st.bb[0], st.bb[3] - st.bb[1]);
  const closed = P0.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(1, size * 0.08);
  if (closed && P0.length >= 12) {
    const o = fitCircle(P0);
    if (o && o.err < 0.06 && o.r < size * 2) return {kind: "circle", c: o.c, r: o.r};
  }
  let P = cleanPts(P0);
  if (closed && P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < Math.max(1, size * 0.08)) P.pop();
  if (P.length < 2) return null;
  return {kind: closed && P.length >= 3 ? "closed" : "open", P};
}
function lineDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / L; }
function nearSeg(P, p, closed) {
  let bi = 0, bd = Infinity; const n = closed ? P.length : P.length - 1;
  for (let i = 0; i < n; i++) { const d = segDist(p, P[i], P[(i + 1) % P.length]); if (d < bd) { bd = d; bi = i; } }
  return bi;
}
function shiftPoly(P, closed, d) {            // 右手の向き（線の進む向きの右）へ d。負なら左へ
  const n = P.length, segs = closed ? n : n - 1, L = [];
  for (let i = 0; i < segs; i++) {
    const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * -1, ny = dx / l * -1;
    // 画面は y が下向き：(dy, -dx) を右手の向きにする
    const rx = dy / l, ry = -dx / l;
    L.push([[a[0] + rx * d, a[1] + ry * d], [b[0] + rx * d, b[1] + ry * d]]);
  }
  const X = (l1, l2) => {
    const [p, p2] = l1, [q, q2] = l2, r = [p2[0] - p[0], p2[1] - p[1]], s = [q2[0] - q[0], q2[1] - q[1]], den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) < 1e-9) return [(p2[0] + q[0]) / 2, (p2[1] + q[1]) / 2];
    const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den;
    return [p[0] + r[0] * t, p[1] + r[1] * t];
  };
  const out = [];
  if (closed) { for (let i = 0; i < segs; i++) out.push(X(L[(i - 1 + segs) % segs], L[i])); out.push(out[0].slice()); }
  else { out.push(L[0][0]); for (let i = 1; i < segs; i++) out.push(X(L[i - 1], L[i])); out.push(L[segs - 1][1]); }
  return out;
}
// 押した所 p から、新しい線の点を作る
function offResult(g, p) {
  const u = offUnitPt();
  if (g.kind === "circle") {
    const dc = Math.hypot(p[0] - g.c[0], p[1] - g.c[1]), out = dc > g.r;
    const d = offMm ? offMm * u : Math.abs(dc - g.r);
    const r = out ? g.r + d : g.r - d;
    if (r <= 0.3) return null;
    return {pts: circlePts(g.c, r), d};
  }
  const closed = g.kind === "closed", P = g.P;
  let sign;
  if (closed) {
    const inside = inPoly(p, P);
    // 右手の向きが内か外かを、最初の辺で調べる
    const a = P[0], b = P[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [(a[0] + b[0]) / 2 + (b[1] - a[1]) / l * 0.5, (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * 0.5];
    const rightIn = inPoly(m, P);
    sign = inside === rightIn ? 1 : -1;
  } else {
    const i = nearSeg(P, p, false), a = P[i], b = P[i + 1];
    sign = ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0 ? 1 : -1;
  }
  let d;
  if (offMm) d = offMm * u;
  else { const i = nearSeg(P, p, closed); d = lineDist(p, P[i], P[(i + 1) % P.length]); }
  if (d < 1e-3) return null;
  // 角が丸くならないように、角の点は2つ重ねる（toStroke と同じ）
  const Q = shiftPoly(P, closed, sign * d), pts = [];
  Q.forEach((q, i) => { pts.push([q[0], q[1], 0.5]); if (i > 0 && i < Q.length - 1) pts.push([q[0], q[1], 0.5]); });
  return {pts, d};
}
function offTap(raw) {
  if (offMm) return raw;
  const g = typeof moveNode === "function" && snapX ? moveNode(raw) : null;
  if (g) { snapMark = {p: g, pi}; return g; }
  return snapHit(raw) || raw;
}
function offLabel(d) {
  const k = pageScale();
  return k ? Math.round(d * k).toLocaleString("ja-JP") + " mm" : (d * PT_MM).toFixed(1) + " mm（紙の上）";
}

const _penDown27 = penDown, _penMove27 = penMove, _penUp27 = penUp;
penDown = function (e) {
  if (tool !== "offset") return _penDown27(e);
  penId = e.pointerId;
  const raw = toPage(e.clientX, e.clientY);
  if (offPick && offPick.pi === pi && strokes.includes(offPick.st)) {
    const p = offTap(raw); offPrev = offResult(offPick.geo, p); offPrev && (offPrev.at = p); redraw(); return;
  }
  const st = strokeAt(raw), g = st && offGeo(st);
  if (!st) { offPick = null; redraw(); return; }
  if (!g) { toast("この線は複線にできません（塗り・蛍光ペン・写真・黒丸）"); return; }
  offPick = {st, pi, geo: g}; offPrev = null; redraw(); showHint();
};
penMove = function (e) {
  if (tool !== "offset") return _penMove27(e);
  if (!offPrev || !offPick) return;
  const p = offTap(toPage(e.clientX, e.clientY)); const r = offResult(offPick.geo, p);
  if (r) { offPrev = r; offPrev.at = p; } redraw();
};
penUp = function (e) {
  if (tool !== "offset") return _penUp27(e);
  penId = null; snapMark = null;
  const r = offPrev; offPrev = null;
  if (!r || !offPick) { redraw(); return; }
  const n = copyStroke(offPick.st, {g: undefined, pts: r.pts}); delete n.g; n.ord = nextId++; calcBB(n);
  strokes.push(n); sortStrokes(); pushAction({t: "add", s: n});
  if (!showL[n.L || "hand"]) showL[n.L || "hand"] = true;
  toast("複線を引きました（" + offLabel(r.d) + "）。続けて、ほかの線を押せます", 3000);
  offPick = null; redraw(); showHint();
};
const _drawMeas27 = drawMeas;
drawMeas = function (c) {
  _drawMeas27(c);
  if (tool !== "offset" || !offPick || offPick.pi !== pi) return;
  const s = view.s;
  c.save(); c.strokeStyle = "rgba(30,136,255,.55)"; c.lineWidth = Math.max(offPick.st.base, 4 / s) + 4 / s; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); offPick.st.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke();
  if (offPrev) {
    c.strokeStyle = "rgba(30,136,255,.95)"; c.lineWidth = 1.5 / s; c.setLineDash([6 / s, 4 / s]);
    c.beginPath(); offPrev.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.setLineDash([]);
    const q = offPrev.at; c.font = `${13 / s}px sans-serif`; c.fillStyle = "#1e5bd8";
    c.fillText(offLabel(offPrev.d), q[0] + 8 / s, q[1] - 8 / s);
  }
  c.restore();
};
window.drawMeas = drawMeas;

// ----- ボタンと設定の行 -----
const bOff = document.createElement("button");
bOff.id = "bOffset"; bOff.innerHTML = `<span class="ic">⫽</span>複線`;
$("bMeas").before(bOff);
bOff.onclick = () => setTool("offset");
const offBox = document.createElement("div"); offBox.id = "offBox"; offBox.className = "optrow";
$("fillBox").after(offBox);
function showOffBox() {
  const k = pageScale(), list = k ? OFF_SC : OFF_PAPER;
  let h = `<span class="note">間かく${k ? "（本当の寸法）" : "（紙の上・縮尺なし）"}</span>`;
  h += list.map(v => `<button class="sm ${v === offMm ? "on" : ""}" data-om="${v}">${v.toLocaleString("ja-JP")}</button>`).join("");
  const custom = offMm && !list.includes(offMm);
  h += `<button id="oNum" class="${custom ? "on" : ""}">${custom ? offMm.toLocaleString("ja-JP") + "<br>（数字）" : "数字で<br>入れる"}</button>`;
  h += `<button id="oPt" class="${offMm ? "" : "on"}">押した所<br>まで</button>`;
  if (!offMm) h += `<button id="oSnap" class="${snapX ? "on" : ""}">${snapX ? "方眼・交点に<br>合わせる" : "方眼・交点に<br>合わせない"}</button>`;
  h += `<span class="note">mm</span>`;
  offBox.innerHTML = h;
  offBox.querySelectorAll("[data-om]").forEach(b => b.onclick = () => { offMm = Number(b.dataset.om); localStorage.setItem("tegaki-offmm", offMm); showOffBox(); showHint(); });
  $("oNum").onclick = () => {
    const v = prompt("複線の間かく（mm）を入れてください" + (k ? "（本当の寸法）" : "（紙の上の mm）"), offMm || "");
    if (v == null) return; const n = Number(String(v).replace(/[^\d.]/g, ""));
    if (!(n > 0)) { toast("数字を入れてください"); return; }
    offMm = n; localStorage.setItem("tegaki-offmm", offMm); showOffBox(); showHint();
  };
  $("oPt").onclick = () => { offMm = 0; localStorage.setItem("tegaki-offmm", 0); showOffBox(); showHint(); };
  if ($("oSnap")) $("oSnap").onclick = () => { setSnapX(!snapX); showOffBox(); };
}
HINTS.offset = "複線：①もとの線（直線・四角・三角・丸など）をトンと押す ②引きたい側を押す（押したまま動かすと見本が動き、はなすと引けます）。";
{ const _sh = showHint; showHint = function () {
  _sh();
  if (tool !== "offset") return;
  const el = $("hintText"); if (!el) return;
  const how = offMm ? `間かく ${offMm.toLocaleString("ja-JP")} mm` : "押した所まで";
  el.textContent = offPick ? `複線（${how}）：引きたい側を押してください（とじた形は内か外、丸は内か外）。` : `複線（${how}）：もとの線をトンと押してください。`;
}; }
{ const _so = showOpts; showOpts = function () { _so(); offBox.classList.toggle("open", tool === "offset"); if (tool === "offset") showOffBox(); }; }
{ const _st = setTool; setTool = function (t) { if (t !== "offset") { offPick = null; offPrev = null; } _st(t); bOff.classList.toggle("on", t === "offset"); }; }
{ const _sp = showPage; showPage = function (i) { offPick = null; offPrev = null; _sp(i); }; }
