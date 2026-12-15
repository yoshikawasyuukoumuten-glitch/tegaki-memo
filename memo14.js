"use strict";
// 手書きメモ 14段目（試し）：丸（円）と黒丸（実点）
// 「直線」の道具の形に 丸・黒丸 を足す。
//   丸：まん中を押して、外へ引くと円（線の種類・太さ・色はふつうの直線と同じ）
//   黒丸：トンと押すと、選んだ大きさ（小・中・大・特大）の黒丸。押したまま外へ引くと、引いた大きさの黒丸。

const DOT_D = [1.5, 3, 5, 8];          // 黒丸の直径（紙の上の mm）
let dotIdx = Number(localStorage.getItem("tegaki-dot") || 1);
if (!(dotIdx >= 0 && dotIdx < DOT_D.length)) dotIdx = 1;
{ const v = localStorage.getItem("tegaki-shape"); if (v === "circle" || v === "dot") lineShape = v; }

const isRound = () => lineShape === "circle" || lineShape === "dot";
function circlePts(c, r) {
  const n = Math.max(24, Math.min(120, Math.round(r * view.s / 3))), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; out.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t), 0.5]); }
  return out;
}
function dotDia(a, b) {                 // 黒丸の直径（ポイント）。引いていれば引いた大きさ
  const r = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return r * view.s >= 6 ? 2 * r : DOT_D[dotIdx] * MM;
}

// 引いている間：まん中は吸いつき、外の点は自由（交点に吸いつけば、そこまで）
const _lineMove14 = lineMove;
lineMove = function (e) {
  if (!isRound() || !lineCur) return _lineMove14(e);
  const raw = toPage(e.clientX, e.clientY);
  lineCur.b = snapHit(raw) || raw; redraw();
};
const _lineUp14 = lineUp;
lineUp = function (e) {
  if (!isRound()) return _lineUp14(e);
  const c = lineCur; lineCur = null; snapMark = null; guide = null;
  if (!c) return;
  const r = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
  let st;
  if (lineShape === "circle") {
    if (r * view.s < 4) { redraw(); toast("丸は、まん中を押して外へ引いてください"); return; }
    st = {id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts: circlePts(c.a, r)};
    if (lineDash) st.d = lineDash;
  } else {
    st = {id: nextId++, ord: nextId, L: activeL, base: dotDia(c.a, c.b), pr: false, pts: [[c.a[0], c.a[1], 0.5]]};
  }
  if (penColor) st.c = penColor;
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
};

// 引いている途中の見本
const _drawMeas14 = drawMeas;
drawMeas = function (c) {
  _drawMeas14(c);
  if (!lineCur || lineCur.pi !== pi || !isRound()) return;
  const a = lineCur.a, b = lineCur.b, r = Math.hypot(b[0] - a[0], b[1] - a[1]);
  c.save(); inkStyle(c, penColor || colorOf(activeL));
  if (lineShape === "circle") {
    c.lineWidth = PEN_BASE[penIdx]; if (lineDash) c.setLineDash(dashFor(lineDash, PEN_BASE[penIdx]));
    c.beginPath(); c.arc(a[0], a[1], r, 0, Math.PI * 2); c.stroke();
  } else { c.beginPath(); c.arc(a[0], a[1], dotDia(a, b) / 2, 0, Math.PI * 2); c.fill(); }
  c.restore();
};
window.drawMeas = drawMeas;

// 設定の行：直線・四角 の横に 丸・黒丸、黒丸のときは大きさ
const _showLineBox14 = showLineBox;
showLineBox = function () {
  _showLineBox14();
  const box = $("lineBox"), rectB = $("lRect");
  const add = document.createElement("span");
  add.style.cssText = "display:flex;gap:5px;align-items:center";
  add.innerHTML = `<button id="lCircle" class="${lineShape === "circle" ? "on" : ""}">○ 丸</button><button id="lDot" class="${lineShape === "dot" ? "on" : ""}">● 黒丸</button>` +
    (lineShape === "dot" ? `<span class="note">黒丸の大きさ</span>` + DOT_D.map((d, i) => `<button class="sm ${i === dotIdx ? "on" : ""}" data-dot="${i}">${["小", "中", "大", "特大"][i]}<br>${d}mm</button>`).join("") : "");
  rectB.after(add);
  if (isRound()) { $("lLine").classList.remove("on"); rectB.classList.remove("on"); }
  $("lCircle").onclick = () => { lineShape = "circle"; localStorage.setItem("tegaki-shape", "circle"); showLineBox(); };
  $("lDot").onclick = () => { lineShape = "dot"; localStorage.setItem("tegaki-shape", "dot"); showLineBox(); };
  add.querySelectorAll("[data-dot]").forEach(b => b.onclick = () => { dotIdx = Number(b.dataset.dot); localStorage.setItem("tegaki-dot", dotIdx); showLineBox(); });
  if (lineShape === "dot") {         // 黒丸のときは 線の種類 は使わないので隠す
    box.querySelectorAll("[data-dash]").forEach(b => b.style.display = "none");
    box.querySelectorAll(".note").forEach(n => { if (n.textContent === "線の種類") n.style.display = "none"; });
  }
  const note = box.querySelector('.note[style*="flex-basis"]');
  if (note && lineShape === "circle") note.textContent = "丸：まん中を押して、外へ引くと丸になります（今の層の色・太さ・線の種類）。まん中は図面の交点や線の端に吸いつきます。";
  if (note && lineShape === "dot") note.textContent = "黒丸：トンと押すと、選んだ大きさの黒丸を置きます。押したまま外へ引くと、引いた大きさの黒丸になります。";
};
