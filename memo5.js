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
function distSegG(p, g) {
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
const SNAP_PX = 30;                            // 吸いつく広さ（画面のピクセル）
// 自分で引いた直線・四角・測った点の角（手書きの線は入れない）
function ownPts() {
  const out = [];
  for (const st of strokes) if (!st.pr && !st.hl && !st.ph && st.pts.length <= 12) for (const q of st.pts) out.push([q[0], q[1]]);
  if (poly && poly.pi === pi) for (const q of poly.pts) out.push(q);
  return out;
}
function findSnap(p) {
  const R = SNAP_PX / view.s;
  let best = null, bd = R;
  const tryPt = q => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } };
  for (const q of ownPts()) tryPt(q);
  const S = paper.bg ? segsHere() : null; if (!S) return best;
  const ids = new Set();
  for (let x = Math.floor((p[0] - R) / CELL); x <= Math.floor((p[0] + R) / CELL); x++)
    for (let y = Math.floor((p[1] - R) / CELL); y <= Math.floor((p[1] + R) / CELL); y++) {
      const a = S.grid.get(x + "," + y); if (a) for (const i of a) ids.add(i);
    }
  const near = [];
  for (const i of ids) { const g = S.segs[i]; if (distSegG(p, g) <= R) near.push(g); if (near.length > 80) break; }
  for (const g of near) { tryPt([g[0], g[1]]); tryPt([g[2], g[3]]); }
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const q = cross(near[i], near[j]); if (q) tryPt(q); }
  return best;
}
// 吸いつく所があれば、その点を返す（印も出す）
function snapHit(p) {
  snapMark = null;
  if (!snapX) return null;
  const q = findSnap(p);
  if (q) snapMark = {p: q, pi};
  return q;
}

// ===== 縦・横の位置をそろえる（前に押した点・引いた線の角と同じ縦・横の線の上に）=====
let guide = null;       // そろえた相手の点（画面に点線を出す）
function alignPt(p, a) {
  guide = null;
  if (!snapX) return p;
  const R = SNAP_PX * 0.6 / view.s, refs = ownPts();
  if (a) refs.push(a);
  const horiz = a && Math.abs(p[1] - a[1]) < 1e-6, vert = a && Math.abs(p[0] - a[0]) < 1e-6;
  let q = p.slice(), gx = null, gy = null, bx = R, by = R;
  for (const r of refs) {
    if (!vert && Math.abs(r[0] - p[0]) < bx && Math.abs(r[1] - p[1]) > 1e-6) { bx = Math.abs(r[0] - p[0]); gx = r; }
    if (!horiz && Math.abs(r[1] - p[1]) < by && Math.abs(r[0] - p[0]) > 1e-6) { by = Math.abs(r[1] - p[1]); gy = r; }
  }
  if (horiz && gx) q[0] = gx[0];
  else if (vert && gy) q[1] = gy[1];
  else if (!horiz && !vert && (!a || mSnap === false)) { if (gx) q[0] = gx[0]; if (gy) q[1] = gy[1]; }
  else { gx = horiz ? gx : null; gy = vert ? gy : null; }
  if (gx || gy) guide = {p: q, g: [gx, gy].filter(Boolean), pi};
  return q;
}
function placePt(raw, a) {       // 吸いつく点 → 無ければ角度 → 縦横をそろえる
  const h = snapHit(raw); if (h) { guide = null; return h; }
  return alignPt(a ? snapPt(a, raw) : raw, a);
}

// ===== 直線の道具 =====
let lineCur = null;     // {a, b, pi}
function lineDown(e) { const raw = toPage(e.clientX, e.clientY); const a = placePt(raw, null); guide = null; lineCur = {a, b: a, pi}; redraw(); }
let lineShape = localStorage.getItem("tegaki-shape") === "rect" ? "rect" : "line";
function lineMove(e) {
  if (!lineCur) return; const raw = toPage(e.clientX, e.clientY);
  lineCur.b = lineShape === "rect" ? (snapHit(raw) || alignPt(raw, null)) : placePt(raw, lineCur.a);
  redraw();
}
function rectPts(a, b) { return [a, [b[0], a[1]], b, [a[0], b[1]], a]; }
function lineUp() {
  const c = lineCur; lineCur = null; snapMark = null; guide = null;
  if (!c) return;
  if (Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) * view.s < 4) { redraw(); return; }
  const P = lineShape === "rect" ? rectPts(c.a, c.b) : [c.a, c.b], pts = [];
  P.forEach((q, i) => { pts.push([q[0], q[1], 0.5]); if (i > 0 && i < P.length - 1) pts.push([q[0], q[1], 0.5]); });   // 角をとがらせる
  const st = {id: nextId++, ord: nextId, L: activeL, base: PEN_BASE[penIdx], pr: false, pts};
  if (penColor) st.c = penColor;
  if (window.lineDash) st.d = lineDash;
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  redraw();
}
function showLineBox() {
  let h = `<button id="lLine" class="${lineShape === "line" ? "on" : ""}">直線</button><button id="lRect" class="${lineShape === "rect" ? "on" : ""}">四角</button>`;
  h += `<button id="lSnap" class="${mSnap ? "on" : ""}">${mSnap ? "角度<br>合わせる" : "角度<br>自在"}</button>`;
  h += `<button id="lSnapX" class="${snapX ? "on" : ""}">${snapX ? "交点<br>合わせる" : "交点<br>合わせない"}</button>`;
  h += `<div class="note" style="flex-basis:100%">${lineShape === "rect" ? "四角：角から、ななめ向かいの角まで引くと、四角になります。" : "直線：ペンで引くと、まっすぐな線になります。"}（今の層の色・太さ）角度は 0・30・45・60・90度にそろいます。図面の交点や線の端に近づけると、そこに吸いつきます（緑の丸）。</div>`;
  $("lineBox").innerHTML = h;
  $("lLine").onclick = () => { lineShape = "line"; localStorage.setItem("tegaki-shape", "line"); showLineBox(); };
  $("lRect").onclick = () => { lineShape = "rect"; localStorage.setItem("tegaki-shape", "rect"); showLineBox(); };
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
    c.save(); inkStyle(c, penColor || colorOf(activeL)); c.lineWidth = PEN_BASE[penIdx]; if (window.lineDash && window.dashFor) c.setLineDash(dashFor(lineDash, PEN_BASE[penIdx]));
    const P = lineShape === "rect" ? rectPts(lineCur.a, lineCur.b) : [lineCur.a, lineCur.b];
    c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (const q of P.slice(1)) c.lineTo(q[0], q[1]); c.stroke(); c.restore();
  }
  if (guide && guide.pi === pi && (lineCur || meas || poly)) {
    const s = view.s; c.save(); c.strokeStyle = "#18a058"; c.lineWidth = 1 / s; c.setLineDash([4 / s, 4 / s]);
    for (const g of guide.g) { c.beginPath(); c.moveTo(g[0], g[1]); c.lineTo(guide.p[0], guide.p[1]); c.stroke(); }
    c.restore();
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
measUp = function (e) { _measUp(e); guide = null; if (mMode !== "area" || calib) { snapMark = null; redraw(); } };
