"use strict";
// 手書きメモ 5段目（試し）：図面の線を読んで、交点・線の端に吸いつく／直線の道具

let snapX = localStorage.getItem("tegaki-snapx") !== "0";     // 交点に合わせる
function setSnapX(v) { snapX = v; localStorage.setItem("tegaki-snapx", v ? "1" : "0"); }
let snapMark = null;                                           // 吸いついた所（画面に丸を出す）

// ===== 図面の線を読む（ページごとに1回だけ）=====
const segStore = new Map();      // "src|page" → {segs:[[x1,y1,x2,y2]...], grid:Map}
const segLoading = new Set();
const CELL = 16;
function mulM(m, n) {            // m のあとに n（pdf.js の Util.transform と同じ）
  return [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
          m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
}
async function loadSegs(bg) {
  const key = bg.src + "|" + bg.page;
  if (segStore.has(key) || segLoading.has(key)) return;
  segLoading.add(key);
  try {
    const lib = await pdfjs();
    const page = await (await getDoc(bg.src)).getPage(bg.page);
    const vp = page.getViewport({scale: 1});
    const ol = await page.getOperatorList();
    const O = lib.OPS, segs = [];
    let ctm = vp.transform.slice(); const stack = [];
    const T = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
    const add = (a, b) => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.3) segs.push([a[0], a[1], b[0], b[1]]); };
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], args = ol.argsArray[i];
      if (fn === O.save) stack.push(ctm.slice());
      else if (fn === O.restore) { if (stack.length) ctm = stack.pop(); }
      else if (fn === O.transform) ctm = mulM(ctm, args);
      else if (fn === O.paintFormXObjectBegin) { stack.push(ctm.slice()); if (args && args[0]) ctm = mulM(ctm, args[0]); }
      else if (fn === O.paintFormXObjectEnd) { if (stack.length) ctm = stack.pop(); }
      else if (fn === O.constructPath) {
        const list = args && args[1]; if (!list) continue;
        for (const d of list) {
          if (!d || !d.length) continue;
          let k = 0, cur = null, start = null;
          while (k < d.length) {
            const op = d[k++];
            if (op === 0) { cur = start = T(d[k], d[k + 1]); k += 2; }
            else if (op === 1) { const p = T(d[k], d[k + 1]); k += 2; if (cur) add(cur, p); cur = p; }
            else if (op === 2 || op === 3) {          // 曲線は短い直線4本にする
              const n = op === 2 ? 6 : 4, q = []; for (let j = 0; j < n; j += 2) q.push(T(d[k + j], d[k + j + 1])); k += n;
              if (!cur) { cur = q[q.length - 1]; continue; }
              const P = [cur, ...q];
              let prev = cur;
              for (let s = 1; s <= 4; s++) {
                const t = s / 4, u = 1 - t;
                const pt = P.length === 4
                  ? [u*u*u*P[0][0] + 3*u*u*t*P[1][0] + 3*u*t*t*P[2][0] + t*t*t*P[3][0], u*u*u*P[0][1] + 3*u*u*t*P[1][1] + 3*u*t*t*P[2][1] + t*t*t*P[3][1]]
                  : [u*u*P[0][0] + 2*u*t*P[1][0] + t*t*P[2][0], u*u*P[0][1] + 2*u*t*P[1][1] + t*t*P[2][1]];
                add(prev, pt); prev = pt;
              }
              cur = prev;
            }
            else if (op === 4) { if (cur && start) add(cur, start); cur = start; }
            else break;                                // 知らない印が来たら、そのかたまりはやめる
          }
        }
      }
    }
    // 近くの線をすぐ探せるように、紙をます目に分けて入れておく
    const grid = new Map();
    segs.forEach((g, idx) => {
      const x0 = Math.floor(Math.min(g[0], g[2]) / CELL), x1 = Math.floor(Math.max(g[0], g[2]) / CELL);
      const y0 = Math.floor(Math.min(g[1], g[3]) / CELL), y1 = Math.floor(Math.max(g[1], g[3]) / CELL);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 4000) return;   // 紙いっぱいの枠などは入れない
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const kk = x + "," + y; let a = grid.get(kk); if (!a) grid.set(kk, a = []); a.push(idx);
      }
    });
    segStore.set(key, {segs, grid});
  } catch (e) { console.warn("図面の線を読めませんでした", e); }
  segLoading.delete(key);
}
function segsHere() {
  const bg = paper.bg; if (!bg) return null;
  const s = segStore.get(bg.src + "|" + bg.page);
  if (!s && !segLoading.has(bg.src + "|" + bg.page)) loadSegs(bg);
  return s;
}

// ===== 近くの交点・線の端を探す =====
function distSeg(p, g) {
  const dx = g[2] - g[0], dy = g[3] - g[1], L2 = dx * dx + dy * dy;
  let t = L2 ? ((p[0] - g[0]) * dx + (p[1] - g[1]) * dy) / L2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - g[0] - t * dx, p[1] - g[1] - t * dy);
}
function cross(g, h) {
  const r = [g[2] - g[0], g[3] - g[1]], s = [h[2] - h[0], h[3] - h[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-6 * Math.hypot(...r) * Math.hypot(...s) + 1e-9) return null;   // ほぼ平行
  const qp = [h[0] - g[0], h[1] - g[1]];
  const t = (qp[0] * s[1] - qp[1] * s[0]) / den, u = (qp[0] * r[1] - qp[1] * r[0]) / den;
  const eg = 0.4 / Math.hypot(...r), eh = 0.4 / Math.hypot(...s);
  if (t < -eg || t > 1 + eg || u < -eh || u > 1 + eh) return null;
  return [g[0] + t * r[0], g[1] + t * r[1]];
}
function findSnap(p) {
  const S = segsHere(); if (!S) return null;
  const R = 16 / view.s;                       // 画面で 16 ピクセルの中
  const ids = new Set();
  for (let x = Math.floor((p[0] - R) / CELL); x <= Math.floor((p[0] + R) / CELL); x++)
    for (let y = Math.floor((p[1] - R) / CELL); y <= Math.floor((p[1] + R) / CELL); y++) {
      const a = S.grid.get(x + "," + y); if (a) for (const i of a) ids.add(i);
    }
  const near = [];
  for (const i of ids) { const g = S.segs[i]; if (distSeg(p, g) <= R) near.push(g); if (near.length > 80) break; }
  let best = null, bd = R;
  const tryPt = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } };
  for (const g of near) { tryPt([g[0], g[1]]); tryPt([g[2], g[3]]); }
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const q = cross(near[i], near[j]); if (q) tryPt(q); }
  return best;
}
// 吸いつく所があれば、その点を返す（印も出す）
function snapHit(p) {
  snapMark = null;
  if (!snapX || !paper.bg) return null;
  const q = findSnap(p);
  if (q) snapMark = {p: q, pi};
  return q;
}

// ===== 直線の道具 =====
let lineCur = null;     // {a, b, pi}
function lineDown(e) { const raw = toPage(e.clientX, e.clientY); const a = snapHit(raw) || raw; lineCur = {a, b: a, pi}; redraw(); }
function lineMove(e) { if (!lineCur) return; const raw = toPage(e.clientX, e.clientY); lineCur.b = snapHit(raw) || snapPt(lineCur.a, raw); redraw(); }
function lineUp() {
  const c = lineCur; lineCur = null; snapMark = null;
  if (!c) return;
  if (Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) * view.s < 4) { redraw(); return; }
  const st = {id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts: [[c.a[0], c.a[1], 0.5], [c.b[0], c.b[1], 0.5]]};
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
}
function showLineBox() {
  let h = `<button id="lSnap" class="${mSnap ? "on" : ""}">${mSnap ? "角度<br>合わせる" : "角度<br>自在"}</button>`;
  h += `<button id="lSnapX" class="${snapX ? "on" : ""}">${snapX ? "交点<br>合わせる" : "交点<br>合わせない"}</button>`;
  h += `<div class="note" style="flex-basis:100%">直線：ペンで引くと、まっすぐな線になります（今の層の色・太さ）。角度は 0・30・45・60・90度にそろいます。図面の交点や線の端に近づけると、そこに吸いつきます（緑の丸）。</div>`;
  $("lineBox").innerHTML = h;
  $("lSnap").onclick = () => { mSnap = !mSnap; localStorage.setItem("tegaki-snap", mSnap ? "1" : "0"); showLineBox(); };
  $("lSnapX").onclick = () => { setSnapX(!snapX); showLineBox(); };
}
$("bLine").onclick = () => {
  setTool("line"); showLineBox();
  if (!$("lineBox").classList.contains("open")) toggleDrop("lineBox");
};
window.onToolChange = t => { if ((t === "line" || t === "measure") && paper.bg) segsHere(); };

// 画面に、引いている直線と、吸いついた印を出す
const _drawMeas = drawMeas;
drawMeas = function (c) {
  _drawMeas(c);
  if (lineCur && lineCur.pi === pi) {
    c.save(); inkStyle(c, colorOf(activeL)); c.lineWidth = PEN_BASE[penIdx];
    c.beginPath(); c.moveTo(lineCur.a[0], lineCur.a[1]); c.lineTo(lineCur.b[0], lineCur.b[1]); c.stroke(); c.restore();
  }
  if (snapMark && snapMark.pi === pi) {
    const s = view.s, q = snapMark.p;
    c.save(); c.strokeStyle = "#18a058"; c.lineWidth = 2.5 / s;
    c.beginPath(); c.arc(q[0], q[1], 9 / s, 0, Math.PI * 2); c.stroke(); c.restore();
  }
};
window.drawMeas = drawMeas;
// 測り終わったら印を消す
const _measUp = measUp;
measUp = function (e) { _measUp(e); if (mMode !== "area" || calib) { snapMark = null; redraw(); } };
