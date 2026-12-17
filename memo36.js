"use strict";
// 手書きメモ 36段目（試し）：12/17 信明さんの希望
// ① 四角・三角・丸を数字（テンキー）で描く。図形 › 四角／三角／丸 の行の「数字で」。四角は横×縦（左上の角）、三角は底辺×高さ・直角／二等辺（左下の角）、丸は直径（まん中）。12/17-2 で三角・丸を足した。
//    「選ぶ」で四角を1つ選んだときも「大きさを数字で」で横×縦を入れ直せる（左上の角はそのまま）。
// ② 選んだもの（線・図形・記号・柱・寸法など）を 90度 回す（右回り・左回り）。まん中を軸に回す。写真は回さない。
// ③ 間柱の向きを、置く前に「↻ 90度回す」で決める（今までの 横の壁／縦の壁 と同じもの）。

// 本当の寸法（縮尺があるとき）か、紙の上の mm（縮尺がないとき）→ 紙の上の長さ
function mmToPt36() { const k = pageScale(); return k ? 1 / k : 1 / PT_MM; }
function unitName36() { return pageScale() ? "本当の寸法" : "紙の上の mm"; }
const fmt36 = n => Math.round(n).toLocaleString("ja-JP");

// ===== ① 四角・三角・丸を数字で =====
// 四角：横×縦（押した所が左上の角）。三角：底辺×高さ、形は 直角／二等辺（押した所が左下の角）。丸：直径（押した所がまん中）。
const shapeNum = {rect: null, tri: null, circle: null};
let triKind = localStorage.getItem("tegaki-trikind") === "iso" ? "iso" : "right";   // right＝直角 iso＝二等辺
let numCur = null;           // {a, pi}：置こうとしている所
async function askRectNum(w0, h0) {
  const w = await numPad(`四角の 横（${unitName36()}）`, w0 ? Math.round(w0) : ""); if (w == null) return null;
  const h = await numPad(`四角の 縦（${unitName36()}）`, h0 ? Math.round(h0) : ""); if (h == null) return null;
  return {w, h};
}
async function askShapeNum(shape, o) {
  o = o || {};
  if (shape === "rect") return askRectNum(o.w, o.h);
  if (shape === "tri") {
    const w = await numPad(`三角の 底辺（${unitName36()}）`, o.w ? Math.round(o.w) : ""); if (w == null) return null;
    const h = await numPad(`三角の 高さ（${unitName36()}）`, o.h ? Math.round(o.h) : ""); if (h == null) return null;
    return {w, h};
  }
  const d = await numPad(`丸の 直径（${unitName36()}）`, o.d ? Math.round(o.d) : ""); if (d == null) return null;
  return {d};
}
const curNum = () => tool === "line" && shapeNum[lineShape] ? shapeNum[lineShape] : null;
function numShapePts(a) {          // 置く形の角（紙の上）
  const n = curNum(), u = mmToPt36();
  if (lineShape === "rect") { const b = [a[0] + n.w * u, a[1] + n.h * u]; return rectPts(a, b); }
  if (lineShape === "tri") {
    const w = n.w * u, h = n.h * u;
    return triKind === "iso" ? [a, [a[0] + w, a[1]], [a[0] + w / 2, a[1] - h], a] : [a, [a[0] + w, a[1]], [a[0], a[1] - h], a];
  }
  const r = n.d * u / 2, out = [];                 // 広げても丸く見えるように 96 分け
  for (let i = 0; i <= 96; i++) { const t = i / 96 * Math.PI * 2; out.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]); }
  return out;
}
function numPlace(e) { const raw = toPage(e.clientX, e.clientY); return snapHit(raw) || raw; }

const _lineDown36 = lineDown, _lineMove36 = lineMove, _lineUp36 = lineUp;
lineDown = function (e) {
  if (!curNum()) return _lineDown36(e);
  if (typeof triPend !== "undefined") triPend = null;
  numCur = {a: numPlace(e), pi}; redraw();
};
lineMove = function (e) {
  if (!curNum()) return _lineMove36(e);
  if (!numCur) return;
  numCur.a = numPlace(e); redraw();
};
lineUp = function (e) {
  if (!curNum()) return _lineUp36(e);
  const c = numCur; numCur = null; snapMark = null; guide = null;
  if (!c || c.pi !== pi) { redraw(); return; }
  const P = numShapePts(c.a), pts = [];
  if (lineShape === "circle") P.forEach(q => pts.push([q[0], q[1], 0.5]));
  else P.forEach((q, i) => { pts.push([q[0], q[1], 0.5]); if (i > 0 && i < P.length - 1) pts.push([q[0], q[1], 0.5]); });   // 角をとがらせる
  const st = {id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts};
  if (penColor) st.c = penColor;
  if (window.lineDash) st.d = lineDash;
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
};
// 置こうとしている形の見本
{ const _dm = drawMeas; drawMeas = function (c) {
  _dm(c);
  if (!numCur || numCur.pi !== pi || !curNum()) return;
  const P = numShapePts(numCur.a);
  c.save(); inkStyle(c, penColor || colorOf(activeL)); c.lineWidth = PEN_BASE[penIdx];
  if (window.lineDash && window.dashFor) c.setLineDash(dashFor(lineDash, PEN_BASE[penIdx]));
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.stroke(); c.restore();
}; window.drawMeas = drawMeas; }
{ const _st = setTool; setTool = function (t) { numCur = null; _st(t); }; }

const SN_NAME = {rect: "四角", tri: "三角", circle: "丸"};
function snText(shape, n) { return shape === "circle" ? "直径 " + fmt36(n.d) : fmt36(n.w) + "×" + fmt36(n.h); }
{ const _s = showLineBox; showLineBox = function () {
  _s();
  const shape = lineShape; if (!SN_NAME[shape]) return;
  const n = shapeNum[shape], box = $("lineBox"), sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  const ask = shape === "rect" ? "横×縦" : shape === "tri" ? "底辺×高さ" : "直径";
  let h = n ? `<button id="rnSet" class="on">${snText(shape, n)}<br>（数字を変える）</button>` : `<button id="rnSet">数字で<br>${ask}</button>`;
  if (shape === "tri") h += `<span class="note">三角の形</span><button class="sm ${triKind === "right" ? "on" : ""}" data-tk="right">◺ 直角</button><button class="sm ${triKind === "iso" ? "on" : ""}" data-tk="iso">△ 二等辺</button>`;
  if (n && shape !== "circle") h += `<button id="rnSwap">↻ ${shape === "rect" ? "縦横" : "底辺と高さ"}<br>入れかえ</button>`;
  if (n) h += `<button id="rnOff">数字を<br>やめる</button>`;
  sp.innerHTML = h;
  const note = box.querySelector('.note[style*="flex-basis"]');
  if (note) note.before(sp); else box.appendChild(sp);
  $("rnSet").onclick = async () => {
    const r = await askShapeNum(shape, n); if (!r) return;
    shapeNum[shape] = r; showLineBox(); setTool("line");
    toast(`${SN_NAME[shape]} ${snText(shape, r)}：紙をペンで押すと置けます（押したまま動かせます）`, 5000);
  };
  sp.querySelectorAll("[data-tk]").forEach(b => b.onclick = () => { triKind = b.dataset.tk; localStorage.setItem("tegaki-trikind", triKind); showLineBox(); });
  if ($("rnSwap")) $("rnSwap").onclick = () => { shapeNum[shape] = {w: n.h, h: n.w}; showLineBox(); };
  if ($("rnOff")) $("rnOff").onclick = () => { shapeNum[shape] = null; showLineBox(); };
  if (n && note) {
    const where = shape === "rect" ? "左上の角" : shape === "tri" ? "左下の角" : "まん中";
    note.textContent = `${SN_NAME[shape]}（数字）：${snText(shape, n)}（${unitName36()}）。紙をペンで押すと、そこが${where}になります。押したまま動かすと、交点や線の端に吸いつきます。何回でも置けます。向きを変えるときは「選ぶ」→ 90度回す。やめるときは「数字をやめる」。`;
  }
}; }

// ===== 選んだ四角の大きさを数字で =====
function selRect36() {
  const S = liveSel(); if (S.length !== 1) return null;
  const s = S[0]; if (s.ph || s.fl || s.pr || s.pts.length < 4) return null;
  const bb = selBB(), e = 1e-6;
  if (!s.pts.every(q => (Math.abs(q[0] - bb[0]) < e || Math.abs(q[0] - bb[2]) < e) && (Math.abs(q[1] - bb[1]) < e || Math.abs(q[1] - bb[3]) < e))) return null;
  return bb;
}

// ===== ② 90度回す =====
function rotateSel(dir) {        // dir：1＝右回り、-1＝左回り
  const S = liveSel(); if (!S.length) { toast("先に回したいものを選んでください"); return; }
  if (S.some(s => s.ph)) toast("写真は回せません（写真のほかを回しました）", 4000);
  // まん中を軸に回す（柱・間柱のまん中が方眼の交点にあれば、回しても交点のまま）
  const bb = selBB(), cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
  const rot = q => dir > 0 ? [cx - (q[1] - cy), cy + (q[0] - cx)] : [cx + (q[1] - cy), cy - (q[0] - cx)];
  changeSel(s => {
    const c = copyStroke(s);
    if (s.ph) return c;
    c.pts = s.pts.map(q => { const r = rot(q); return [r[0], r[1], q[2]]; });
    calcBB(c); return c;
  }, dir > 0 ? "右へ 90度 回しました" : "左へ 90度 回しました");
}

{ const _s = showSelBox; showSelBox = function () {
  _s();
  if (!liveSel().length) return;
  const box = $("selBox"), first = box.querySelector("button");
  const sp = document.createElement("span"); sp.style.cssText = "display:flex;gap:5px;align-items:center";
  sp.innerHTML = `<button id="sRotR">↻ 右へ<br>90度</button><button id="sRotL">↺ 左へ<br>90度</button>`;
  const bb = selRect36();
  if (bb) { const u = mmToPt36(); sp.innerHTML += `<button id="sRectNum">大きさを数字で<br>（${fmt36((bb[2] - bb[0]) / u)}×${fmt36((bb[3] - bb[1]) / u)}）</button>`; }
  if (first) first.before(sp); else box.prepend(sp);
  $("sRotR").onclick = () => rotateSel(1);
  $("sRotL").onclick = () => rotateSel(-1);
  if ($("sRectNum")) $("sRectNum").onclick = async () => {
    const u = mmToPt36(), r = await askRectNum((bb[2] - bb[0]) / u, (bb[3] - bb[1]) / u); if (!r) return;
    const W = r.w * u, H = r.h * u, w = bb[2] - bb[0], h = bb[3] - bb[1];
    changeSel(s => { const c = copyStroke(s); c.pts = s.pts.map(q => [bb[0] + (q[0] - bb[0]) / w * W, bb[1] + (q[1] - bb[1]) / h * H, q[2]]); calcBB(c); return c; },
      `四角を ${fmt36(r.w)}×${fmt36(r.h)} にしました`);
  };
}; }

// ===== ③ 間柱の向き：置く前に 90度回す =====
{ const _s = showEquipBox; showEquipBox = function () {
  _s();
  if (eqCat !== "木造") return;
  const box = $("equipBox");
  box.querySelectorAll("[data-wt]").forEach(b => { b.innerHTML = b.dataset.wt === "1" ? "┃ 縦の壁" : "━ 横の壁"; });
  const last = box.querySelector('[data-wt="1"]'); if (!last || $("wRot")) return;
  const b = document.createElement("button"); b.id = "wRot"; b.innerHTML = "↻ 90度<br>回す";
  b.onclick = () => { woodTate = !woodTate; localStorage.setItem("tegaki-woodtate", woodTate ? "1" : "0"); showEquipBox(); toast(woodTate ? "間柱：縦の壁の向き" : "間柱：横の壁の向き"); };
  last.after(b);
}; }

// ===== ④ 上の段の整理（12/17-3）=====
// 上書き保存は「ファイル ▾」の中へ（index.html）。押したら、ファイルの欄を閉じてから保存する。
["bSave", "bPrint", "bSend"].forEach(id => $(id).addEventListener("click", () => { if (typeof closeDrops === "function") closeDrops(); }, true));   // 12/17-4 印刷・送るもファイルの中へ
