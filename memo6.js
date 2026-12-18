"use strict";
// 手書きメモ 6段目（試し）：線を選んで、太さ・色（層）を変える・動かす・消す（GoodNotes の「なげなわ」に近い）

let sel = [];            // 選んでいる線
let lasso = null;        // 囲んでいる線の点 [[x,y]...]
let moving = null;       // {start:[x,y], orig:[線の写し]}

function liveSel() { sel = sel.filter(s => strokes.includes(s)); return sel; }
function selBB() {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of liveSel()) for (const q of s.pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  return sel.length ? [x0, y0, x1, y1] : null;
}
function inPoly(p, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function lassoCross(Q, P) {       // 線 Q と、囲み P（とじた形）の線が交わるか
  const X = (a, b, c, d) => {
    const r = [b[0] - a[0], b[1] - a[1]], t = [d[0] - c[0], d[1] - c[1]], den = r[0] * t[1] - r[1] * t[0];
    if (!den) return false;
    const u = ((c[0] - a[0]) * t[1] - (c[1] - a[1]) * t[0]) / den, v = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
    return u >= 0 && u <= 1 && v >= 0 && v <= 1;
  };
  for (let i = 1; i < Q.length; i++) for (let j = 0; j < P.length; j++) if (X(Q[i - 1], Q[i], P[j], P[(j + 1) % P.length])) return true;
  return false;
}
function copyStroke(s, ch) {
  const n = {id: nextId++, ord: s.ord, L: s.L, base: s.base, pr: s.pr, pts: s.pts.map(q => q.slice())};
  if (s.c) n.c = s.c; if (s.hl) n.hl = true; if (s.ph) n.ph = s.ph;
  Object.assign(n, ch || {}); calcBB(n); return n;
}

// ===== ペンの動き =====
function selDown(e) {
  const p = toPage(e.clientX, e.clientY), bb = selBB(), m = 12 / view.s;
  if (bb && p[0] > bb[0] - m && p[0] < bb[2] + m && p[1] > bb[1] - m && p[1] < bb[3] + m) {
    moving = {start: p, orig: sel.map(s => s.pts.map(q => q.slice()))};       // 選んだ所の中を押した → 動かす
    return;
  }
  lasso = [p]; redraw();
}
function selMove(e) {
  const p = toPage(e.clientX, e.clientY);
  if (moving) {
    const dx = p[0] - moving.start[0], dy = p[1] - moving.start[1];
    sel.forEach((s, i) => { s.pts = moving.orig[i].map(q => [q[0] + dx, q[1] + dy, q[2]]); calcBB(s); });
    redraw(); return;
  }
  if (lasso) { lasso.push(p); redraw(); }
}
function selUp(e) {
  if (moving) {
    const mv = moving; moving = null;
    const p = toPage(e.clientX, e.clientY);
    if (Math.hypot(p[0] - mv.start[0], p[1] - mv.start[1]) * view.s < 3) { sel.forEach((s, i) => { s.pts = mv.orig[i]; calcBB(s); }); redraw(); return; }
    // 元の線は元の場所に戻して（戻すの記録がくずれないように）、動かした写しと入れかえる
    const moved = sel.map(s => s.pts);
    sel.forEach((s, i) => { s.pts = mv.orig[i]; calcBB(s); });
    let k = 0; changeSel(s => { const c = copyStroke(s); c.pts = moved[k++]; calcBB(c); return c; });
    return;
  }
  if (!lasso) return;
  const P = lasso; lasso = null;
  let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const vis = strokes.filter(s => showL[s.L || "hand"]);
  if (len * view.s < 8) {                  // トンと押した → いちばん近い線を1本
    const R = 14 / view.s; let best = null, bd = R;
    for (const s of vis) {                // 線の上ならどこでも（点と点の間も）。12/15-57
      const Q = s.pts;
      if (Q.length === 1) { const d = Math.hypot(Q[0][0] - P[0][0], Q[0][1] - P[0][1]) - s.base / 2; if (d < bd) { bd = d; best = s; } continue; }
      for (let i = 1; i < Q.length; i++) {
        const a = Q[i - 1], b = Q[i], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
        const t = L ? Math.max(0, Math.min(1, ((P[0][0] - a[0]) * dx + (P[0][1] - a[1]) * dy) / L)) : 0;
        const d = Math.hypot(P[0][0] - a[0] - t * dx, P[0][1] - a[1] - t * dy) - s.base / 2;
        if (d < bd) { bd = d; best = s; }
      }
    }
    if (!best) for (const s of vis) if ((s.ph || s.fl) && P[0][0] >= s.bb[0] && P[0][0] <= s.bb[2] && P[0][1] >= s.bb[1] && P[0][1] <= s.bb[3]) best = s;   // 写真は中を押す
    sel = best ? [best] : [];
  } else {
    // 12/18-4 信明さん：一部だけ囲んでも選べるように。点が1つでも囲みの中にあるか、線が囲みの線と交われば選ぶ（前は6割以上の点が中にないと選ばなかった）
    sel = vis.filter(s => s.pts.some(q => inPoly(q, P)) || lassoCross(s.pts, P));
  }
  showSelBox(); redraw();
  if (P.length > 1 && !sel.length) toast("囲んだ中に線がありませんでした");
}

// ===== 選んだ線を変える =====
function changeSel(fn, msg) {
  if (!liveSel().length) { toast("先に線を囲んで選んでください"); return; }
  const old = sel.slice(), neu = old.map(fn);
  const rs = new Set(old);
  strokes = strokes.filter(s => !rs.has(s)).concat(neu); sortStrokes();
  pushAction({t: "mod", rem: old, add: neu});
  sel = neu; redraw(); showSelBox();
  if (msg) toast(msg);
}
function setSelWidth(i) { changeSel(s => copyStroke(s, {base: (s.hl ? HL_BASE : PEN_BASE)[i]})); }
function setSelColor(c) {          // 蛍光ペンの線は蛍光の色、ほかの線はペンの色だけ変える
  changeSel(s => { const n = copyStroke(s); if (s.hl) { if (c && HL_COLORS.some(h => h.c === c)) n.c = c; } else if (c && !HL_COLORS.some(h => h.c === c)) n.c = c; else if (!c) delete n.c; return n; });
}
function setSelLayer(L) {
  changeSel(s => copyStroke(s, {L}));
  if (!showL[L]) { showL[L] = true; if (window.showLayers) showLayers(); redraw(); }
}
function deleteSel() {
  if (!liveSel().length) return;
  const old = sel.slice(), rs = new Set(old);
  strokes = strokes.filter(s => !rs.has(s));
  pushAction({t: "mod", rem: old, add: []});
  sel = []; redraw(); showSelBox();
}
function showSelBox() {
  const n = liveSel().length;
  let h = `<div class="note" style="font-size:15px;color:#222">${n ? "選んでいる線：" + n + "本" : "線を囲むと選べます（1本ならトンと押す）"}</div>`;
  if (n) {
    h += `<span class="note">太さ</span>` + ["細", "中", "太"].map((t, i) => `<button class="sm" data-w="${i}">${t}</button>`).join("");
    const anyHl = sel.some(s => s.hl), anyPen = sel.some(s => !s.hl);
    if (anyPen) h += `<span class="note">色</span>` + PEN_COLORS.map(p => `<button class="sm" data-c="${p.c || ""}">${p.c ? `<span class="dot" style="background:${p.c}"></span>` : ""}${p.n}</button>`).join("");
    if (anyHl) h += `<span class="note">蛍光</span>` + HL_COLORS.map(p => `<button class="sm" data-c="${p.c}"><span class="dot" style="background:${p.c}"></span>${p.n}</button>`).join("");
    h += `<span class="note">層を移す</span>` + LAYERS.filter(L => !L.photoOnly).map(L => `<button class="sm" data-l="${L.id}">${L.name}</button>`).join("");
    h += `<button id="sDel">消す</button><button id="sNone">選ぶのを<br>やめる</button>`;
    h += `<div class="note" style="flex-basis:100%">選んだ所の中をペンで押して動かすと、線を動かせます。「層の色」にすると、その層の色（黒・青・赤）に戻ります。「層を移す」で、別の層に入れられます。</div>`;
  }
  $("selBox").innerHTML = h;
  $("selBox").querySelectorAll("[data-w]").forEach(b => b.onclick = () => setSelWidth(Number(b.dataset.w)));
  $("selBox").querySelectorAll("[data-c]").forEach(b => b.onclick = () => setSelColor(b.dataset.c || null));
  $("selBox").querySelectorAll("[data-l]").forEach(b => b.onclick = () => setSelLayer(b.dataset.l));
  if ($("sDel")) $("sDel").onclick = deleteSel;
  if ($("sNone")) $("sNone").onclick = () => { sel = []; showSelBox(); redraw(); };
}
$("bSel").onclick = () => {
  setTool("select"); showSelBox();
  if (!$("selBox").classList.contains("open")) toggleDrop("selBox");
};
// 上の帯の 細・中・太 も、選んでいる線に効くようにする
const _setSize = setSize;
setSize = function (i) { _setSize(i); if (tool === "select" && liveSel().length) setSelWidth(i); };
// ほかの道具やページに変えたら、選ぶのをやめる
const _onTool = window.onToolChange;
window.onToolChange = t => { if (_onTool) _onTool(t); if (t !== "select" && sel.length) { sel = []; redraw(); } };
const _showPageNo6 = showPageNo;
showPageNo = function () { _showPageNo6(); sel = []; lasso = null; if ($("selBox").classList.contains("open")) showSelBox(); };

// ===== 画面に出す：囲んでいる線と、選んだ線の印 =====
const _drawMeas6 = drawMeas;
drawMeas = function (c) {
  _drawMeas6(c);
  const s = view.s;
  if (lasso && lasso.length > 1) {
    c.save(); c.strokeStyle = "#1e88ff"; c.lineWidth = 1.5 / s; c.setLineDash([5 / s, 4 / s]);
    c.beginPath(); c.moveTo(lasso[0][0], lasso[0][1]); for (const q of lasso) c.lineTo(q[0], q[1]); c.stroke(); c.restore();
  }
  if (tool === "select" && liveSel().length) {
    c.save(); c.strokeStyle = "rgba(30,136,255,.35)"; c.lineCap = "round"; c.lineJoin = "round";
    for (const st of sel) {
      if (st.ph) { c.lineWidth = 6 / s; c.strokeRect(st.bb[0], st.bb[1], st.bb[2] - st.bb[0], st.bb[3] - st.bb[1]); continue; }
      c.lineWidth = st.base * 1.2 + 6 / s;
      c.beginPath(); c.moveTo(st.pts[0][0], st.pts[0][1]); for (const q of st.pts) c.lineTo(q[0], q[1]);
      if (st.pts.length === 1) c.lineTo(st.pts[0][0] + 0.01, st.pts[0][1]);
      c.stroke();
    }
    const bb = selBB(), m = 8 / s;
    c.strokeStyle = "#1e88ff"; c.lineWidth = 1 / s; c.setLineDash([6 / s, 4 / s]);
    c.strokeRect(bb[0] - m, bb[1] - m, bb[2] - bb[0] + 2 * m, bb[3] - bb[1] + 2 * m);
    c.restore();
  }
};
window.drawMeas = drawMeas;
