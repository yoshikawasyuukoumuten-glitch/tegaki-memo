"use strict";
// 手書きメモ 11段目（試し）：設備の記号（電気・水道・空調）を選んで、紙に置く
// 記号は線でできている（ふつうの線と同じに、選ぶ・動かす・大きさ・層・消す・保存・PDF が効く）。
// 1つの記号の線には同じ g（まとまりの番号）を付けて、選ぶときはまとめて選ぶ。

// ----- 記号の字（memo4 の線の字に、英字を足す。x は 0〜幅、y は 0 上〜1 下）-----
Object.assign(GLYPH, {
  A: [0.8, [[[0,1],[0.3,0],[0.6,1]], [[0.12,0.62],[0.48,0.62]]]],
  C: [0.8, [[[0.6,0.12],[0.45,0],[0.15,0],[0,0.2],[0,0.8],[0.15,1],[0.45,1],[0.6,0.88]]]],
  D: [0.8, [[[0,0],[0,1],[0.35,1],[0.6,0.75],[0.6,0.25],[0.35,0],[0,0]]]],
  E: [0.75, [[[0.55,0],[0,0],[0,1],[0.55,1]], [[0,0.5],[0.45,0.5]]]],
  H: [0.8, [[[0,0],[0,1]], [[0.6,0],[0.6,1]], [[0,0.5],[0.6,0.5]]]],
  L: [0.7, [[[0,0],[0,1],[0.5,1]]]],
  M: [0.9, [[[0,1],[0,0],[0.35,0.6],[0.7,0],[0.7,1]]]],
  N: [0.8, [[[0,1],[0,0],[0.6,1],[0.6,0]]]],
  S: [0.8, [[[0.6,0.12],[0.45,0],[0.12,0],[0,0.2],[0.1,0.42],[0.5,0.55],[0.6,0.78],[0.48,1],[0.12,1],[0,0.88]]]],
  T: [0.75, [[[0,0],[0.6,0]], [[0.3,0],[0.3,1]]]],
  V: [0.8, [[[0,0],[0.3,1],[0.6,0]]]],
  W: [0.95, [[[0,0],[0.18,1],[0.38,0.35],[0.58,1],[0.76,0]]]],
  O: [0.8, [[[0.15,0],[0.45,0],[0.6,0.2],[0.6,0.8],[0.45,1],[0.15,1],[0,0.8],[0,0.2],[0.15,0]]]],
  U: [0.8, [[[0,0],[0,0.8],[0.15,1],[0.45,1],[0.6,0.8],[0.6,0]]]],
});

// ----- 形の部品（中心 0,0・大きさ r の割合で書く）-----
const circ = (r, cx = 0, cy = 0, n = 28) => { const a = []; for (let i = 0; i <= n; i++) { const t = i / n * Math.PI * 2; a.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return a; };
const rect = (w, h, cx = 0, cy = 0) => [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2], [cx - w / 2, cy - h / 2]];
const txt = (t, hgt, cx = 0, cy = 0) => textLines(t, cx, cy, hgt, 0);
// 記号：{n: ボタンの名前, f: r → {L: 線の並び, D: 黒丸 [[x,y,直径]]}}
const EQUIP = {
  電気: [
    {n: "コンセント", f: r => ({L: [circ(r), [[-0.32 * r, -0.5 * r], [-0.32 * r, 0.5 * r]], [[0.32 * r, -0.5 * r], [0.32 * r, 0.5 * r]]]})},
    {n: "スイッチ", f: r => ({L: [], D: [[0, 0, 0.75 * r]]})},
    {n: "3路スイッチ", f: r => ({L: txt("3", 0.9 * r, 0.75 * r, -0.55 * r), D: [[0, 0, 0.75 * r]]})},
    {n: "照明", f: r => ({L: [circ(r), [[-0.7 * r, -0.7 * r], [0.7 * r, 0.7 * r]], [[0.7 * r, -0.7 * r], [-0.7 * r, 0.7 * r]]]})},
    {n: "ダウン<br>ライト", f: r => ({L: [circ(r), circ(0.45 * r)]})},
    {n: "分電盤", f: r => ({L: [rect(2.2 * r, 1.2 * r), [[-1.1 * r, 0.6 * r], [1.1 * r, -0.6 * r]]]})},
    {n: "テレビ", f: r => ({L: [circ(r)].concat(txt("TV", 0.75 * r))})},
    {n: "LAN", f: r => ({L: [circ(r)].concat(txt("LAN", 0.55 * r))})},
    {n: "電話", f: r => ({L: [circ(r)].concat(txt("TEL", 0.55 * r))})},
  ],
  水道: [
    {n: "給水<br>(水)", f: r => ({L: [circ(r)].concat(txt("W", 0.85 * r))})},
    {n: "給湯<br>(湯)", f: r => ({L: [circ(r)].concat(txt("H", 0.85 * r))})},
    {n: "混合<br>水栓", f: r => ({L: [circ(r)].concat(txt("M", 0.85 * r))})},
    {n: "排水", f: r => ({L: [circ(r), [[-r, 0], [r, 0]], [[0, -r], [0, r]]]})},
    {n: "散水栓", f: r => ({L: [rect(1.8 * r, 1.8 * r)].concat(txt("S", 0.85 * r))})},
  ],
  空調: [
    {n: "エアコン", f: r => ({L: [rect(2.6 * r, 1.1 * r)].concat(txt("AC", 0.7 * r))})},
    {n: "室外機", f: r => ({L: [rect(2.4 * r, 1.6 * r), circ(0.55 * r, 0.45 * r, 0)].concat(txt("OU", 0.5 * r, -0.65 * r, 0))})},
    {n: "換気扇", f: r => ({L: [rect(2 * r, 2 * r), circ(0.8 * r), [[-0.55 * r, -0.55 * r], [0.55 * r, 0.55 * r]], [[0.55 * r, -0.55 * r], [-0.55 * r, 0.55 * r]]]})},
    {n: "給気口", f: r => ({L: [circ(r)].concat(txt("SA", 0.6 * r))})},
    {n: "排気口", f: r => ({L: [circ(r)].concat(txt("EA", 0.6 * r))})},
  ],
};
const EQ_R = [4, 6, 9];                 // 記号の大きさ 小・中・大（半径、紙の上のポイント。中＝直径約4mm）
let eqCat = "電気", eqIdx = 0, eqSize = 1;
try { const v = JSON.parse(localStorage.getItem("tegaki-equip") || "{}"); if (EQUIP[v.cat]) eqCat = v.cat; if (v.idx >= 0) eqIdx = v.idx; if (v.size >= 0) eqSize = v.size; } catch (e) {}
if (!EQUIP[eqCat][eqIdx]) eqIdx = 0;
const saveEq = () => localStorage.setItem("tegaki-equip", JSON.stringify({cat: eqCat, idx: eqIdx, size: eqSize}));

// ボタンの中に小さく出す絵
function eqSvg(sym) {
  const g = sym.f(10), pad = 2;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const all = g.L.flat().concat((g.D || []).flatMap(d => [[d[0] - d[2] / 2, d[1] - d[2] / 2], [d[0] + d[2] / 2, d[1] + d[2] / 2]]));
  for (const q of all) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
  const d = g.L.map(l => "M" + l.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L")).join("");
  const dots = (g.D || []).map(q => `<circle cx="${q[0]}" cy="${q[1]}" r="${q[2] / 2}" fill="currentColor"/>`).join("");
  return `<svg viewBox="${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}" width="30" height="20" style="display:block"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>`;
}

// ----- 設定の行 -----
function showEquipBox() {
  let h = `<span class="note">種類</span>` + Object.keys(EQUIP).map(c => `<button data-cat="${c}" class="${c === eqCat ? "on" : ""}">${c}</button>`).join("");
  h += `<span class="note" style="margin-left:6px">記号</span>`;
  h += EQUIP[eqCat].map((s, i) => `<button data-eq="${i}" class="${i === eqIdx ? "on" : ""}" style="min-width:56px;font-size:11px">${eqSvg(s)}<span>${s.n}</span></button>`).join("");
  h += `<span class="note" style="margin-left:6px">大きさ</span>` + ["小", "中", "大"].map((t, i) => `<button class="sm ${i === eqSize ? "on" : ""}" data-es="${i}">${t}</button>`).join("");
  h += `<div class="note" style="flex-basis:100%">設備：上で種類と記号を選んで、紙をペンでトンと押すと置けます（押したまま動かすと場所を決められます）。置いた記号は「選ぶ」で動かす・大きさ・消すができます。</div>`;
  $("equipBox").innerHTML = h;
  $("equipBox").querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { eqCat = b.dataset.cat; eqIdx = 0; saveEq(); showEquipBox(); });
  $("equipBox").querySelectorAll("[data-eq]").forEach(b => b.onclick = () => { eqIdx = Number(b.dataset.eq); saveEq(); showEquipBox(); });
  $("equipBox").querySelectorAll("[data-es]").forEach(b => b.onclick = () => { eqSize = Number(b.dataset.es); saveEq(); showEquipBox(); });
}

// ----- 置く -----
function eqStrokes(at) {
  const sym = EQUIP[eqCat][eqIdx], g = sym.f(EQ_R[eqSize]), gid = "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const out = [];
  for (const l of g.L) { const st = toStroke(l.map(q => [at[0] + q[0], at[1] + q[1]]), 0.7); out.push(st); }
  for (const d of g.D || []) { const st = {id: nextId++, ord: nextId, base: d[2], pr: false, pts: [[at[0] + d[0], at[1] + d[1], 0.5]]}; calcBB(st); out.push(st); }
  for (const st of out) { st.L = "equip"; st.g = gid; }     // 記号は「設備」の層に入れる（色は層の緑）
  return out;
}
let eqAt = null;
function eqGhost() {
  clearLive(); if (!eqAt) return;
  pageTransform(lctx); lctx.save(); inkStyle(lctx, "rgba(30,136,255,.8)");
  for (const st of eqStrokes(eqAt)) { st.c = "rgba(30,136,255,.8)"; inkStyle(lctx, st.c); drawStroke(lctx, st); }
  lctx.restore();
}
const _penDown11 = penDown, _penMove11 = penMove, _penUp11 = penUp;
penDown = function (e) {
  if (tool !== "equip") return _penDown11(e);
  penId = e.pointerId;
  eqAt = toPage(e.clientX, e.clientY);   // 記号は吸いつかせない（近くの記号に重なってしまうため）
  eqGhost();
};
penMove = function (e) {
  if (tool !== "equip") return _penMove11(e);
  if (!eqAt) return;
  eqAt = toPage(e.clientX, e.clientY);   // 記号は吸いつかせない（近くの記号に重なってしまうため）
  eqGhost();
};
penUp = function (e) {
  if (tool !== "equip") return _penUp11(e);
  penId = null; clearLive();
  if (!eqAt) return;
  const add = eqStrokes(eqAt); eqAt = null;
  strokes.push(...add);
  pushAction({t: "keep", rem: [], add});
  if (!showL.equip) { showL.equip = true; if (window.showLayers) showLayers(); }
  redraw();
};

// ----- 選ぶとき、1つの記号の線はまとめて選ぶ -----
const _selUp11 = selUp;
selUp = function (e) {
  _selUp11(e);
  const gs = new Set(liveSel().map(s => s.g).filter(Boolean));
  if (!gs.size) return;
  const more = strokes.filter(s => s.g && gs.has(s.g) && !sel.includes(s));
  if (more.length) { sel = sel.concat(more); showSelBox(); redraw(); }
};
const _copyStroke11 = copyStroke;
copyStroke = function (s, ch) { const n = _copyStroke11(s, ch); if (s.g && !(ch && "g" in ch)) n.g = s.g; return n; };

// ----- 道具のボタンと設定の行 -----
$("bEquip").onclick = () => setTool("equip");
const _setTool11 = setTool;
setTool = function (t) { _setTool11(t); $("bEquip").classList.toggle("on", t === "equip"); };
const _showOpts11 = showOpts;
showOpts = function () {
  _showOpts11();
  $("equipBox").classList.toggle("open", tool === "equip");
  if (tool === "equip") { showEquipBox(); $("bErLine").classList.remove("on"); }
};
const _onTool11 = window.onToolChange;
window.onToolChange = t => { if (_onTool11) _onTool11(t); if (t !== "equip") { eqAt = null; } };

// 前の版で置いた記号（まとまり g がある線）は、開くと設備の層へ
const _deserialize11 = deserialize;
deserialize = function (d) { const ps = _deserialize11(d); for (const p of ps) for (const st of p.strokes) if (st.g && !String(st.g).startsWith("dm")) st.L = "equip"; return ps; };
for (const p of pages) for (const st of p.strokes) if (st.g && !String(st.g).startsWith("dm")) st.L = "equip";
if (window.showLayers) showLayers(); redraw();
