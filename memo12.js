"use strict";
// 手書きメモ 12段目（試し）：縮尺どおりに描く紙
// 紙の欄で 縮尺（1/100・1/50・1/30・1/20）と ます（910・1000）を選ぶと、方眼のますが実際の寸法の半分（455 や 500）ごとになる。
// そのページの縮尺も決まるので、「測る」もそのまま使える。直線は方眼の交点に吸いつき、引いている間は実際の長さを出す。

const ptMM = 25.4 / 72;           // 紙の 1 ポイント＝何 mm
function syncScale() {            // 紙の縮尺 → そのページの縮尺（測る と同じ値）
  const p = pages[pi]; if (!p || p.paper.bg) return;
  if (p.paper.sc) { p.scale = p.paper.sc * ptMM; p.scaleBy = "紙 1/" + p.paper.sc; }
}
function paperLabel() {
  if (paper.bg) return;
  $("bPaper").innerHTML = "紙<br>" + paper.size + paper.dir + (paper.sc ? " 1/" + paper.sc : "") + (paper.grid ? (paper.sc ? " " + (paper.mod || 910) : " 方眼") : " 白紙");
  $("bGridOn").innerHTML = paper.sc ? "方眼<br>" + (paper.mod || 910) / gridRatio(paper) : "方眼<br>5mm";
  $("scSel").value = String(paper.sc || 0);
  $("modSel").value = String(paper.mod || 910); $("modSel").disabled = !paper.sc;
}
const _applyPaper12 = applyPaper;
applyPaper = function () {
  _applyPaper12();
  if (!paper.bg) localStorage.setItem("tegaki-paper", JSON.stringify({size: paper.size, dir: paper.dir, grid: paper.grid, sc: paper.sc || 0, mod: paper.mod || 910}));
  syncScale(); paperLabel();
};

// 縮尺を変える：書いたものの実際の大きさが変わらないように、大きさを合わせるか聞く
function setPaperScale(sc) {
  const old = paper.sc || 0;
  if (sc === old) return;
  if (old && sc && strokes.length && confirm(`縮尺を 1/${old} から 1/${sc} に変えます。\n書いたものも、実際の寸法が同じになるように大きさを合わせますか？\n（「キャンセル」なら、書いたものは今の大きさのまま）`)) {
    const k = old / sc, rem = strokes.slice();
    const add = rem.map(s => { const n = copyStroke(s); n.pts = s.pts.map(q => [q[0] * k, q[1] * k, q[2]]); calcBB(n); return n; });
    strokes = add; sortStrokes();
    pushAction({t: "mod", rem, add});
  }
  paper.sc = sc || undefined; if (!sc) { delete paper.sc; delete pages[pi].scale; delete pages[pi].scaleBy; }
  if (sc) paper.grid = true;
  // ます：小さい縮尺（1/10 より細かい）は 100（細10）、大きい縮尺は 910 に。前に選んだ方があればそれ
  if (sc && (!paper.mod || (sc <= 10) !== (paper.mod <= 100))) paper.mod = sc <= 10 ? (paper.lastSmall || 100) : (paper.lastMod || 910);
  applyPaper(); redraw(); markDirty();
  if (window.showMeasBox && tool === "measure") showMeasBox();
  toast(sc ? `縮尺 1/${sc}：方眼の細い線が ${paper.mod / gridRatio(paper)}mm、こい線が ${paper.mod}mm ごとです（実際の寸法）` : "縮尺なしの紙にしました");
}
$("scSel").onchange = () => setPaperScale(Number($("scSel").value));
$("modSel").onchange = () => {
  if (!paper.sc) return;
  paper.mod = Number($("modSel").value);
  if (paper.mod > 100) paper.lastMod = paper.mod; else paper.lastSmall = paper.mod;
  applyPaper(); redraw(); markDirty();
  toast(`方眼の細い線が ${paper.mod / gridRatio(paper)}mm、こい線が ${paper.mod}mm ごとです（実際の寸法）`);
};

// ===== 直線・測る：方眼の交点に吸いつく（「交点 合わせる」のとき）=====
function gridNode(p) {
  if (!paper.sc || !paper.grid || paper.bg) return null;
  let st = gridStep(paper);
  if (st * view.s < 4) st *= gridRatio(paper);     // 細い線が見えていないときは、こい線の交点に
  return [Math.max(0, Math.min(PAGE_W, Math.round(p[0] / st) * st)), Math.max(0, Math.min(PAGE_H, Math.round(p[1] / st) * st))];
}
const _snapHit12 = snapHit;
snapHit = function (p) {
  const q = _snapHit12(p);
  if (!snapX || !(tool === "line" || tool === "measure")) return q;
  const g = gridNode(p);
  if (!g) return q;
  // 線の端などの方が近ければそちら、無ければ方眼の交点
  const use = q && Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(g[0] - p[0], g[1] - p[1]) ? q : g;
  snapMark = {p: use, pi};
  return use;
};

// ===== 直線を引いている間、実際の長さを出す =====
const fmtMM = v => Math.round(v).toLocaleString("ja-JP");
const _drawMeas12 = drawMeas;
drawMeas = function (c) {
  _drawMeas12(c);
  if (!lineCur || lineCur.pi !== pi || !pages[pi].scale) return;
  const k = pages[pi].scale, a = lineCur.a, b = lineCur.b, s = view.s;
  const t = lineShape === "circle" ? (window.circR ? "半径 " + fmtMM(Math.hypot(b[0] - a[0], b[1] - a[1]) * k) : "直径 " + fmtMM(2 * Math.hypot(b[0] - a[0], b[1] - a[1]) * k))
          : lineShape === "dot" ? "" : lineShape === "rect" ? fmtMM(Math.abs(b[0] - a[0]) * k) + " × " + fmtMM(Math.abs(b[1] - a[1]) * k)
                                 : fmtMM(Math.hypot(b[0] - a[0], b[1] - a[1]) * k);
  if (!t) return;
  c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const x = view.x + b[0] * s + 14, y = view.y + b[1] * s - 14;
  c.font = "bold 16px sans-serif"; const w = c.measureText(t).width;
  c.fillStyle = "rgba(255,255,255,.9)"; c.fillRect(x - 4, y - 18, w + 8, 24);
  c.fillStyle = "#18a058"; c.fillText(t, x, y);
  c.restore();
};
window.drawMeas = drawMeas;

applyPaper(); redraw();

// ===== 選んだものをコピーする（少しずらして置き、写しを選んだ状態にする）=====
function copySel() {
  const old = liveSel(); if (!old.length) return;
  const d = paper.sc && paper.grid && !paper.bg ? gridStep(paper) * 2 : 24 / view.s;   // 縮尺の紙では方眼2ますずらす
  const gmap = {};
  const neu = old.map(s => {
    const n = copyStroke(s);
    n.pts = s.pts.map(q => [q[0] + d, q[1] + d, q[2]]); n.ord = nextId++ + 0.5; calcBB(n);
    if (s.g) n.g = gmap[s.g] || (gmap[s.g] = (String(s.g).startsWith("dm") ? "dm" : "g") + Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    return n;
  });
  strokes.push(...neu); sortStrokes();
  pushAction({t: "keep", rem: [], add: neu});
  sel = neu; showSelBox(); redraw();
  toast("コピーしました。写しを選んでいるので、中を押して動かせます");
}
const _showSelBox12 = showSelBox;
showSelBox = function () {
  _showSelBox12();
  const del = $("sDel"); if (!del) return;
  const b = document.createElement("button"); b.id = "sCopy"; b.textContent = "コピー";
  del.parentNode.insertBefore(b, del); b.onclick = copySel;
};
