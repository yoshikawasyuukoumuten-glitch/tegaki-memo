"use strict";
// 手書きメモ 38段目（試し）：注釈の矢印（12/18 信明さん「おすすめで」）
// 線・図形 の形に「↗ 矢印」。指したい所を押して、字を書きたい所まで引っぱって離す。押した所に矢じり。
// 線の形：まっすぐ／棚つき（最後に水平の短い線）。矢じり：塗りつぶし／開き／黒丸。
// 押した所は図面の線の端・交点に吸いつく。引く向きは 0・30・45・60・90度にそろう（角度合わせるのとき）。
// 矢じり・線・棚はひとまとまり（g）。今書いている層・色・太さ。線の種類（点線など）は線だけに付く。
// 置いたら、すぐペンにする（字は手書き＝案ア）。

SHAPES.push(["arrow", "↗ 矢印"]);
if (localStorage.getItem("tegaki-shape2") === "arrow") lastShape = "arrow";
if (localStorage.getItem("tegaki-shape") === "arrow") lineShape = "arrow";
let arrKind = localStorage.getItem("tegaki-arrkind") === "shelf" ? "shelf" : "straight";
let arrHead = ["fill", "open", "dot"].includes(localStorage.getItem("tegaki-arrhead")) ? localStorage.getItem("tegaki-arrhead") : "fill";
let arrCur = null;    // {a, b, pi}
const isArrow = () => tool === "line" && lineShape === "arrow";

const SHELF_MM = 8;   // 棚の長さ（紙の上の mm）
function arrHeadLen() { return Math.max(3 * MM, PEN_BASE[penIdx] * 6); }   // 矢じりの長さ（紙の上）
// 矢印の形：{shaft:[点…], head:{kind, pts}}
function arrowGeom(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = [dx / l, dy / l], n = [-u[1], u[0]];
  const h = Math.min(arrHeadLen(), l * 0.6), w = h * 0.36;
  const shaft = [];
  if (arrHead === "fill") shaft.push([a[0] + u[0] * h * 0.85, a[1] + u[1] * h * 0.85]);   // 塗った矢じりの先を、線でつぶさない
  else shaft.push(a.slice());
  shaft.push(b.slice());
  if (arrKind === "shelf") { const dir = b[0] >= a[0] ? 1 : -1; shaft.push([b[0] + dir * SHELF_MM * MM, b[1]]); }
  const base = [a[0] + u[0] * h, a[1] + u[1] * h];
  const p1 = [base[0] + n[0] * w, base[1] + n[1] * w], p2 = [base[0] - n[0] * w, base[1] - n[1] * w];
  let head;
  if (arrHead === "fill") head = {kind: "fill", pts: [a.slice(), p1, p2]};
  else if (arrHead === "open") head = {kind: "open", pts: [p1, a.slice(), p2]};
  else head = {kind: "dot", pts: [a.slice()], d: Math.max(1.6 * MM, PEN_BASE[penIdx] * 3.5)};
  return {shaft, head};
}
function arrowStrokes(a, b) {
  const G = arrowGeom(a, b), gid = "ar" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const mk = (pts, extra) => {
    const st = Object.assign({id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts, g: gid}, extra || {});
    if (penColor) st.c = penColor;
    calcBB(st); return st;
  };
  const corner = P => { const out = []; P.forEach((q, i) => { out.push([q[0], q[1], 0.5]); if (i > 0 && i < P.length - 1) out.push([q[0], q[1], 0.5]); }); return out; };
  const shaft = mk(corner(G.shaft)); if (window.lineDash) shaft.d = lineDash;
  let head;
  if (G.head.kind === "fill") head = mk(G.head.pts.map(q => [q[0], q[1], 0.5]), {fl: true, fa: 1});
  else if (G.head.kind === "open") head = mk(corner(G.head.pts));
  else head = mk([[G.head.pts[0][0], G.head.pts[0][1], 0.5]], {base: G.head.d});
  return [shaft, head];
}

const _lineDown38 = lineDown, _lineMove38 = lineMove, _lineUp38 = lineUp;
lineDown = function (e) {
  if (!isArrow()) return _lineDown38(e);
  const a = placePt(toPage(e.clientX, e.clientY), null); guide = null;
  arrCur = {a, b: a, pi}; redraw();
};
lineMove = function (e) {
  if (!isArrow()) return _lineMove38(e);
  if (!arrCur) return;
  arrCur.b = placePt(toPage(e.clientX, e.clientY), arrCur.a); redraw();
};
lineUp = function (e) {
  if (!isArrow()) return _lineUp38(e);
  const c = arrCur; arrCur = null; snapMark = null; guide = null;
  if (!c || c.pi !== pi) { redraw(); return; }
  if (Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) * view.s < 12) { redraw(); toast("矢印：指したい所を押して、字を書く所まで引っぱってください", 3000); return; }
  const add = arrowStrokes(c.a, c.b);
  strokes.push(...add); pushAction({t: "keep", rem: [], add});
  if (!showL[activeL]) { showL[activeL] = true; if (window.showLayers) showLayers(); }
  redraw();
  // 字は手書き：すぐペンにする（層はそのまま）
  const L = activeL; setTool("pen"); if (activeL !== L) { activeL = L; if (window.showLayers) showLayers(); }
  toast("ペンにしました。説明の字を書いてください（続けて矢印を引くときは「線・図形」）", 3500);
};
// 引いている間の見本
{ const _dm = drawMeas; drawMeas = function (c) {
  _dm(c);
  if (!arrCur || arrCur.pi !== pi || !isArrow()) return;
  if (Math.hypot(arrCur.b[0] - arrCur.a[0], arrCur.b[1] - arrCur.a[1]) * view.s < 4) return;
  const G = arrowGeom(arrCur.a, arrCur.b), col = penColor || colorOf(activeL);
  c.save(); inkStyle(c, col); c.lineWidth = PEN_BASE[penIdx];
  if (window.lineDash && window.dashFor) c.setLineDash(dashFor(lineDash, PEN_BASE[penIdx]));
  c.beginPath(); c.moveTo(G.shaft[0][0], G.shaft[0][1]); for (const q of G.shaft.slice(1)) c.lineTo(q[0], q[1]); c.stroke();
  c.setLineDash([]);
  const H = G.head;
  if (H.kind === "fill") { c.fillStyle = col; c.beginPath(); c.moveTo(H.pts[0][0], H.pts[0][1]); c.lineTo(H.pts[1][0], H.pts[1][1]); c.lineTo(H.pts[2][0], H.pts[2][1]); c.closePath(); c.fill(); }
  else if (H.kind === "open") { c.beginPath(); c.moveTo(H.pts[0][0], H.pts[0][1]); c.lineTo(H.pts[1][0], H.pts[1][1]); c.lineTo(H.pts[2][0], H.pts[2][1]); c.stroke(); }
  else { c.fillStyle = col; c.beginPath(); c.arc(H.pts[0][0], H.pts[0][1], H.d / 2, 0, Math.PI * 2); c.fill(); }
  c.restore();
}; window.drawMeas = drawMeas; }
{ const _st = setTool; setTool = function (t) { arrCur = null; _st(t); }; }

// 設定の行：線の形・矢じり
{ const _s = showLineBox; showLineBox = function () {
  _s();
  if (lineShape !== "arrow") return;
  const box = $("lineBox"), sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  const B = (attr, v, cur, t) => `<button class="sm ${v === cur ? "on" : ""}" ${attr}="${v}">${t}</button>`;
  sp.innerHTML = `<span class="note">線の形</span>` + B("data-ak", "straight", arrKind, "／ まっすぐ") + B("data-ak", "shelf", arrKind, "／‾ 棚つき") +
    `<span class="note">矢じり</span>` + B("data-ah", "fill", arrHead, "▶ 塗り") + B("data-ah", "open", arrHead, "＞ 開き") + B("data-ah", "dot", arrHead, "● 黒丸");
  const shapes = box.querySelector("[data-shape]"); const row = shapes ? shapes.parentElement : null;
  if (row) row.after(sp); else box.prepend(sp);
  sp.querySelectorAll("[data-ak]").forEach(b => b.onclick = () => { arrKind = b.dataset.ak; localStorage.setItem("tegaki-arrkind", arrKind); showLineBox(); });
  sp.querySelectorAll("[data-ah]").forEach(b => b.onclick = () => { arrHead = b.dataset.ah; localStorage.setItem("tegaki-arrhead", arrHead); showLineBox(); });
  const note = box.querySelector('.note[style*="flex-basis"]');
  if (note) note.textContent = "矢印：指したい所を押して、字を書く所まで引っぱって離します（押した所に矢じり）。押した所は図面の線の端・交点に吸いつきます。置いたらペンになるので、説明の字を手書きしてください。矢印は「選ぶ」でまとめて動かせます。";
}; }
