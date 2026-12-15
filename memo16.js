"use strict";
// 手書きメモ 16段目（試し）：図形のボタン と ページの一覧
// 図形：左の列の「図形」で 四角・三角・丸・黒丸。中は「直線」の道具と同じしくみ（線の種類・太さ・色・吸いつき）。
// ページの一覧：「ページ ▾」→「一覧で見る」。小さな絵で全部のページを出し、押すとそのページへ。

// ===== 図形 =====
const SHAPES = [["rect", "□ 四角"], ["tri", "△ 三角"], ["circle", "○ 丸"], ["dot", "● 黒丸"]];
let lastShape = localStorage.getItem("tegaki-shape2") || "rect";
if (!SHAPES.some(s => s[0] === lastShape)) lastShape = "rect";
if (localStorage.getItem("tegaki-shape") === "tri") lineShape = "tri";
function setShape(v) {
  lineShape = v; localStorage.setItem("tegaki-shape", v);
  if (v !== "line") { lastShape = v; localStorage.setItem("tegaki-shape2", v); }
}

const _setTool16 = setTool;
setTool = function (t) {
  _setTool16(t);
  $("bLine").classList.toggle("on", t === "line" && lineShape === "line");
  $("bShape").classList.toggle("on", t === "line" && lineShape !== "line");
};
$("bLine").onclick = () => { setShape("line"); setTool("line"); };
$("bShape").onclick = () => { setShape(lastShape); setTool("line"); };

// 三角を引く（3つの角で決める）：1辺目を引く → 3つ目の角を押す（押したまま動かして、離した所で決まる）
let triPend = null;      // {a, b, pi}：1辺目ができて、3つ目の角を待っている
function endTri() { if (triPend) { triPend = null; redraw(); } }
const _lineDown16 = lineDown;
lineDown = function (e) {
  if (lineShape !== "tri") return _lineDown16(e);
  const raw = toPage(e.clientX, e.clientY);
  if (triPend && triPend.pi === pi) { lineCur = {a: triPend.a, b: triPend.b, c: snapHit(raw) || raw, pi, third: true}; redraw(); return; }
  triPend = null; _lineDown16(e);
};
const _lineMove16 = lineMove;
lineMove = function (e) {
  if (lineShape !== "tri" || !lineCur) return _lineMove16(e);
  const raw = toPage(e.clientX, e.clientY);
  if (lineCur.third) lineCur.c = snapHit(raw) || raw; else lineCur.b = placePt(raw, lineCur.a);
  redraw();
};
const _lineUp16 = lineUp;
lineUp = function (e) {
  if (lineShape !== "tri") return _lineUp16(e);
  const c = lineCur; lineCur = null; snapMark = null; guide = null;
  if (!c) return;
  if (!c.third) {
    if (Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) * view.s < 4) { redraw(); return; }
    triPend = {a: c.a, b: c.b, pi}; redraw();
    toast("三角：3つ目の角を押してください（押したまま動かして、離した所で決まります）", 4000);
    return;
  }
  triPend = null;
  const P = [c.a, c.b, c.c, c.a], pts = [];
  P.forEach((q, i) => { pts.push([q[0], q[1], 0.5]); if (i > 0 && i < P.length - 1) pts.push([q[0], q[1], 0.5]); });
  const st = {id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts};
  if (penColor) st.c = penColor;
  if (lineDash) st.d = lineDash;
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
};
const _drawMeas16 = drawMeas;
drawMeas = function (c) {
  const third = lineCur && lineCur.third && lineCur.pi === pi;
  const keep = lineCur; if (third) lineCur = null;
  _drawMeas16(c);
  lineCur = keep;
  if (lineShape !== "tri") return;
  let P = null;
  if (third) P = [keep.a, keep.b, keep.c, keep.a];
  else if (!lineCur && triPend && triPend.pi === pi) P = [triPend.a, triPend.b];
  if (!P) return;
  c.save(); inkStyle(c, penColor || colorOf(activeL)); c.lineWidth = PEN_BASE[penIdx];
  if (lineDash) c.setLineDash(dashFor(lineDash, PEN_BASE[penIdx]));
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.stroke();
  if (!third) { c.setLineDash([]); c.fillStyle = "#18a058"; for (const q of P) { c.beginPath(); c.arc(q[0], q[1], 4 / view.s, 0, Math.PI * 2); c.fill(); } }
  c.restore();
};
window.drawMeas = drawMeas;
{ const _st = setTool; setTool = function (t) { triPend = null; _st(t); }; }
{ const _sp = showPage; showPage = function (i) { triPend = null; _sp(i); }; }

// 設定の行：直線のときは 直線だけ、図形のときは 四角・三角・丸・黒丸
const _showLineBox16 = showLineBox;
showLineBox = function () {
  _showLineBox16();
  const box = $("lineBox");
  ["lLine", "lRect", "lCircle", "lDot"].forEach(id => { const b = $(id); if (b) b.style.display = "none"; });
  const note = box.querySelector('.note[style*="flex-basis"]');
  if (lineShape === "line") {
    if (note) note.textContent = "直線：ペンで引くと、まっすぐな線になります（今の層の色・太さ・線の種類）。角度は 0・30・45・60・90度にそろいます。図面の交点や線の端に近づけると、そこに吸いつきます（緑の丸）。";
    return;
  }
  const sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  sp.innerHTML = SHAPES.map(([v, n]) => `<button class="${lineShape === v ? "on" : ""}" data-shape="${v}">${n}</button>`).join("");
  box.prepend(sp);
  sp.querySelectorAll("[data-shape]").forEach(b => b.onclick = () => { triPend = null; setShape(b.dataset.shape); showLineBox(); setTool("line"); });
  if (note && lineShape === "rect") note.textContent = "四角：角から、ななめ向かいの角まで引くと、四角になります（今の層の色・太さ・線の種類）。角は図面の交点や線の端に吸いつきます。";
  if (note && lineShape === "tri") note.textContent = "三角：①1つ目の辺を引く（角から角へ）→ ②3つ目の角を押す。押したまま動かすと形が見え、離した所で決まります。角は図面の交点や線の端に吸いつきます。";
};
if (typeof HINTS !== "undefined") HINTS.line = "直線・図形：上の行で形と線の種類を選んで、ペンで引きます。";

// ===== ページの一覧 =====
const pageBoxEl = $("pageBox");
const bList = document.createElement("button");
bList.id = "bPageList"; bList.innerHTML = "一覧で<br>見る";
pageBoxEl.prepend(bList);
function pageWH(p) {
  if (p.bg) return [p.bg.w, p.bg.h];
  const [a, b] = PAPERS[p.size]; return p.dir === "縦" ? [a * MM, b * MM] : [b * MM, a * MM];
}
async function drawThumb(cv, pg) {
  const [w, h] = pageWH(pg.paper), k = cv.width / w;
  const c = cv.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height);
  if (pg.paper.bg && showL.bg) {
    try {
      const page = await (await getDoc(pg.paper.bg.src)).getPage(pg.paper.bg.page);
      await page.render({canvasContext: c, viewport: page.getViewport({scale: k})}).promise;
    } catch (e) {}
  }
  c.setTransform(k, 0, 0, k, 0, 0);
  if (window.drawPhoto) for (const st of pg.strokes) if (st.ph && showL[st.L || "hand"]) drawPhoto(c, st);
  if (window.drawFill) for (const st of pg.strokes) if (st.fl && showL[st.L || "hand"]) drawFill(c, st);
  for (const hl of [true, false]) for (const st of pg.strokes) {
    if (st.ph || st.fl || !!st.hl !== hl || !showL[st.L || "hand"]) continue;
    if (hl) drawHL(c, st); else { inkStyle(c, inkOf(st)); if (st.d && window.drawDash) drawDash(c, st); else drawStroke(c, st); }
  }
}
bList.onclick = async () => {
  closeDrops(); stashPage();
  const p = openModal(`ページの一覧（${pages.length}ページ）`);
  const TW = 150;
  $("mBody").innerHTML = `<p style="margin:4px 0 8px;font-size:14px;color:#555">見たいページを押してください。</p><div id="thumbs" style="display:flex;flex-wrap:wrap;gap:10px;padding-bottom:10px"></div>`;
  const wrap = $("thumbs"), cvs = [];
  pages.forEach((pg, i) => {
    const [w, h] = pageWH(pg.paper);
    const d = document.createElement("div");
    d.style.cssText = `width:${TW}px;text-align:center;font-size:14px;cursor:pointer`;
    const cv = document.createElement("canvas");
    cv.width = TW * 2; cv.height = Math.round(TW * 2 * h / w);
    cv.style.cssText = `position:static;display:block;touch-action:auto;width:${TW}px;border:${i === pi ? "3px solid #1e5bd8" : "1px solid #aaa"};border-radius:4px;background:#fff`;
    d.append(cv, Object.assign(document.createElement("div"), {textContent: (i + 1) + (i === pi ? "（今）" : "")}));
    d.onclick = () => { closeModal(null); showPage(i); };
    wrap.append(d); cvs.push(cv);
  });
  setTimeout(() => cvs[pi] && cvs[pi].scrollIntoView({block: "center"}), 50);
  for (let i = 0; i < pages.length; i++) { if (!$("modal").classList.contains("open")) break; await drawThumb(cvs[i], pages[i]); }
  await p;
};
