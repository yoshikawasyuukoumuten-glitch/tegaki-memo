"use strict";
// 手書きメモ 39段目（試し）：寸法線（12/18 信明さん）
// 左の列「寸法線」。①1つ目の点を押して、2つ目の点まで引っぱって離す（方眼の交点・図面の線の交点や端に吸いつく）
// ②紙を押して、上・下・左・右に引っぱる → 引っぱった所に寸法線。離すと決まる。
//   2点が横にならぶ → 横の寸法、縦にならぶ → 縦の寸法。ななめ → 上下に引くと横の寸法、左右に引くと縦の寸法、2点の間に引くと ななめ（2点を結ぶ向き）の寸法。
// 書くもの：寸法線・両はしの黒丸・引出し線（寸法線で止める）・寸法の値（縮尺どおりの mm、線で描いた字、寸法線の上／縦は左）。寸法の層（青）。ひとまとまり（g "dm…"）。
// 12/18-6：引出し線は寸法線の側だけ、短3・中5・長8mm（図形まで も選べる）。
// あわせて：線編集のまとめの行（memo35）に「↔ のばす」を入れる（12/17-5 で作ったのに、行に出ていなかった）。

// ===== 線編集の行に「↔ のばす」 =====
GRP[1].items.unshift({k: "len", n: "↔ のばす", go: () => { trMode = "len"; localStorage.setItem("tegaki-trmode", "len"); trBase = null; crFirst = null; if (typeof lnCur !== "undefined") lnCur = null; setTool("trim"); if (window.showHint) showHint(); }, on: () => tool === "trim" && trMode === "len"});
if (!localStorage.getItem("tegaki-len-default2")) { localStorage.setItem("tegaki-gEdit", "len"); trMode = "len"; localStorage.setItem("tegaki-trmode", "len"); localStorage.setItem("tegaki-len-default2", "1"); }

// ===== 寸法線 =====
let dl = null;          // {a, b, pi, st: "ab"（2点を引いている）| "wait"（引っぱるのを待つ）| "off"（引っぱっている）, o}
const DL_GAP = 1.5 * MM;      // 引出し線は、押した点から少しあける（紙の上 1.5mm）
// 引出し線の長さ（紙の上の mm。0＝図形まで）12/18-6 信明さん「蛍光ペンの長さぐらいに」→ 短3・中5・長8・図形まで、はじめは中5
let dlExt = Number(localStorage.getItem("tegaki-dlext") ?? 5);
if (![0, 3, 5, 8].includes(dlExt)) dlExt = 5;
function dlGeom(a, b, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  const flat = Math.abs(dy) * view.s < 2, upright = Math.abs(dx) * view.s < 2;
  let d;
  if (flat) d = [1, 0];
  else if (upright) d = [0, 1];
  else {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    const ox = o[0] < x0 ? x0 - o[0] : o[0] > x1 ? o[0] - x1 : 0, oy = o[1] < y0 ? y0 - o[1] : o[1] > y1 ? o[1] - y1 : 0;
    if (oy > 0 && oy >= ox) d = [1, 0];            // 上か下へ → 横の寸法
    else if (ox > 0) d = [0, 1];                   // 左か右へ → 縦の寸法
    else d = [dx / L, dy / L];                      // 2点の間 → ななめの寸法
  }
  const n = [-d[1], d[0]];
  const t = q => (o[0] - q[0]) * n[0] + (o[1] - q[1]) * n[1];
  const D1 = [a[0] + n[0] * t(a), a[1] + n[1] * t(a)], D2 = [b[0] + n[0] * t(b), b[1] + n[1] * t(b)];
  const len = Math.abs(dx * d[0] + dy * d[1]);
  const lines = [[D1, D2]];
  for (const [p, D, tt] of [[a, D1, t(a)], [b, D2, t(b)]]) {
    if (Math.abs(tt) <= DL_GAP + 1) continue;
    const s = Math.sign(tt), Lx = dlExt * MM;
    if (dlExt && Math.abs(tt) - DL_GAP > Lx) lines.push([[D[0] - n[0] * s * Lx, D[1] - n[1] * s * Lx], D]);   // 寸法線の側だけ、決めた長さ（12/18-6）
    else lines.push([[p[0] + n[0] * s * DL_GAP, p[1] + n[1] * s * DL_GAP], D]);
  }
  const k = pageScale() || PT_MM;
  let ang = Math.atan2(D2[1] - D1[1], D2[0] - D1[0]);
  if (ang >= Math.PI / 2 - 1e-6) ang -= Math.PI; else if (ang < -Math.PI / 2 - 1e-6) ang += Math.PI;   // 字がさかさにならないように。縦は下から上へ読む向き・線の左
  const off = KEEP_H * 0.68 + 2.5;
  const cx = (D1[0] + D2[0]) / 2 + Math.sin(ang) * off, cy = (D1[1] + D2[1]) / 2 - Math.cos(ang) * off;
  const text = textLines(fmt(len * k), cx, cy, KEEP_H, ang);
  return {lines, dots: [D1, D2], text, mm: len * k};
}
const dlDotD = () => Math.max(1.6, KEEP_H * 0.2);
function dlCommit(G) {
  const gid = "dm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const add = [
    ...G.lines.map(l => toStroke(l, 0.6)),
    ...G.dots.map(q => { const st = toStroke([q], dlDotD()); return st; }),
    ...G.text.map(l => toStroke(l, l.length === 1 ? 1.5 : 0.85)),
  ];
  add.forEach(st => { st.g = gid; st.L = "dim"; });
  strokes.push(...add); sortStrokes();
  showL.dim = true; if (window.showLayers) showLayers();
  pushAction({t: "keep", rem: [], add});
  redraw();
  toast("寸法 " + fmt(G.mm) + " を書きました。続けて次の寸法を測れます（いらなければ「戻す」）", 3500);
}
function dlOffPt(raw) {          // 引っぱる所：方眼の紙なら方眼の線に合わせる
  if (snapX && typeof moveNode === "function") { const g = moveNode(raw); if (g) return g; }
  return raw;
}
const isDl = () => tool === "dimline";
const _penDown39 = penDown, _penMove39 = penMove, _penUp39 = penUp;
penDown = function (e) {
  if (!isDl()) return _penDown39(e);
  penId = e.pointerId;
  if (!pageScale()) { toast("このページはまだ縮尺がないので、寸法が出せません（紙 ▾ で縮尺を選ぶか、測るで縮尺を合わせてください）", 6000); return; }
  const raw = toPage(e.clientX, e.clientY);
  if (dl && dl.pi === pi && dl.st === "wait") { dl.st = "off"; dl.o = dlOffPt(raw); redraw(); return; }
  const a = placePt(raw, null); guide = null;
  dl = {a, b: a, pi, st: "ab"}; redraw();
};
penMove = function (e) {
  if (!isDl()) return _penMove39(e);
  if (!dl || dl.pi !== pi) return;
  const raw = toPage(e.clientX, e.clientY);
  if (dl.st === "ab") dl.b = placePt(raw, dl.a);
  else if (dl.st === "off") dl.o = dlOffPt(raw);
  else return;
  redraw();
};
penUp = function (e) {
  if (!isDl()) return _penUp39(e);
  penId = null; snapMark = null; guide = null;
  if (!dl || dl.pi !== pi) return;
  if (dl.st === "ab") {
    if (Math.hypot(dl.b[0] - dl.a[0], dl.b[1] - dl.a[1]) * view.s < 6) { dl = null; redraw(); toast("寸法線：1つ目の点を押して、2つ目の点まで引っぱってください", 3000); return; }
    dl.st = "wait"; redraw(); showHint(); showDlBox();
    toast("次に、紙を押して 上・下・左・右 に引っぱると、そこに寸法線を書きます", 4000);
    return;
  }
  if (dl.st === "off") { const G = dlGeom(dl.a, dl.b, dl.o); dl = null; dlCommit(G); showHint(); showDlBox(); }
};

// 画面に見本を出す
{ const _dm = drawMeas; drawMeas = function (c) {
  _dm(c);
  if (!isDl() || !dl || dl.pi !== pi) return;
  const s = view.s, col = colorOf("dim");
  c.save(); c.lineCap = "round"; c.lineJoin = "round";
  // 押した2点（緑の丸）
  c.fillStyle = "#18a058";
  for (const q of [dl.a, dl.b]) { c.beginPath(); c.arc(q[0], q[1], 4.5 / s, 0, Math.PI * 2); c.fill(); }
  if (dl.st === "ab" || dl.st === "wait") {
    c.strokeStyle = "rgba(24,160,88,.8)"; c.lineWidth = 1.2 / s; c.setLineDash([5 / s, 4 / s]);
    c.beginPath(); c.moveTo(dl.a[0], dl.a[1]); c.lineTo(dl.b[0], dl.b[1]); c.stroke(); c.setLineDash([]);
    const k = pageScale();
    if (k && dl.st === "ab") {
      const label = fmt(Math.hypot(dl.b[0] - dl.a[0], dl.b[1] - dl.a[1]) * k) + " mm";
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mx = dl.b[0] * s + view.x, my = dl.b[1] * s + view.y - 22;
      c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
      c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 18, tw + 12, 24);
      c.fillStyle = "#18a058"; c.textAlign = "center"; c.fillText(label, mx, my);
    }
  } else if (dl.st === "off" && dl.o) {
    const G = dlGeom(dl.a, dl.b, dl.o);
    c.strokeStyle = col; c.fillStyle = col;
    c.lineWidth = 0.6; for (const l of G.lines) { c.beginPath(); c.moveTo(l[0][0], l[0][1]); c.lineTo(l[1][0], l[1][1]); c.stroke(); }
    for (const q of G.dots) { c.beginPath(); c.arc(q[0], q[1], dlDotD() / 2, 0, Math.PI * 2); c.fill(); }
    c.lineWidth = 0.85; for (const l of G.text) { c.beginPath(); c.moveTo(l[0][0], l[0][1]); if (l.length === 1) c.lineTo(l[0][0] + 0.01, l[0][1]); for (const q of l.slice(1)) c.lineTo(q[0], q[1]); c.stroke(); }
  }
  c.restore();
}; window.drawMeas = drawMeas; }

// 左の列のボタン（測るの下）と、上の設定の行
const bDim = document.createElement("button");
bDim.id = "bDimLine"; bDim.innerHTML = `<span class="ic">↔</span>寸法線`;
$("bMeas").after(bDim);
bDim.onclick = () => setTool("dimline");
const dlBox = document.createElement("div"); dlBox.id = "dlBox"; dlBox.className = "optrow";
$("opts").appendChild(dlBox);
function showDlBox() {
  dlBox.innerHTML = `<span class="note">寸法線</span>` +
    `<button id="dlSnap" class="${snapX ? "on" : ""}">${snapX ? "交点・方眼に<br>合わせる" : "交点・方眼に<br>合わせない"}</button>` +
    `<button id="dlAng" class="${mSnap ? "on" : ""}">${mSnap ? "角度<br>合わせる" : "角度<br>自在"}</button>` +
    (dl && dl.st === "wait" ? `<button id="dlCancel">測った2点を<br>やめる</button>` : "") +
    `<span class="note">引出し線</span>` + [[3, "短<br>3mm"], [5, "中<br>5mm"], [8, "長<br>8mm"], [0, "図形<br>まで"]].map(([v, t]) => `<button data-dlext="${v}" class="${dlExt === v ? "on" : ""}">${t}</button>`).join("") +
    `<span class="note">${pageScale() ? scaleText().replace("このページの縮尺：", "縮尺 ") : "縮尺がまだありません"}</span>`;
  dlBox.appendChild(keepSizeButtons(showDlBox));
  dlBox.querySelectorAll("[data-dlext]").forEach(b => b.onclick = () => { dlExt = Number(b.dataset.dlext); localStorage.setItem("tegaki-dlext", String(dlExt)); showDlBox(); redraw(); });
  $("dlSnap").onclick = () => { setSnapX(!snapX); showDlBox(); };
  $("dlAng").onclick = () => { mSnap = !mSnap; localStorage.setItem("tegaki-snap", mSnap ? "1" : "0"); showDlBox(); };
  if ($("dlCancel")) $("dlCancel").onclick = () => { dl = null; redraw(); showDlBox(); showHint(); };
}
HINTS.dimline = "寸法線：①1つ目の点を押して、2つ目の点まで引っぱる ②紙を押して、上・下・左・右に引っぱると、そこに寸法線と値を書きます。";
{ const _so = showOpts; showOpts = function () { _so(); dlBox.classList.toggle("open", tool === "dimline"); if (tool === "dimline") showDlBox(); }; }
{ const _sh = showHint; showHint = function () {
  _sh();
  if (!isDl()) return;
  const el = $("hintText"); if (!el) return;
  el.textContent = dl && dl.st === "wait" ? "寸法線：紙を押して、上・下・左・右に引っぱってください（引っぱった所に寸法線。離すと決まります）。"
    : "寸法線：①1つ目の点を押して、2つ目の点まで引っぱってください（交点・方眼に吸いつきます）。";
}; }
{ const _st = setTool; setTool = function (t) {
  if (t !== "dimline") dl = null;
  _st(t);
  bDim.classList.toggle("on", t === "dimline");
  if (t === "dimline" && activeL !== "dim") { activeL = "dim"; showL.dim = true; if (window.showLayers) showLayers(); }   // 寸法線は寸法の層（消しゴムもそのまま効く）
  if (t === "dimline" && paper.bg && typeof segsHere === "function") segsHere();
}; }
{ const _sp = showPage; showPage = function (i) { dl = null; _sp(i); }; }
