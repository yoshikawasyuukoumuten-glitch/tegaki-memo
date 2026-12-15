"use strict";
// 手書きメモ 26段目（試し）：木造の柱・間柱を置く
// 「設備」の種類に「木造」を足す。柱 105角・120角、間柱 105×30・105×45・120×30・120×45。
// 大きさは本当の寸法（このページの縮尺で決まる）。手書きの層（黒）に入れる。まとまり g は "wd…"。
// 方眼の紙で「方眼に合わせる」のときは、まん中が方眼の交点に吸いつく。方眼でないときは、図面の線の端・交点に吸いつく。
// 間柱は「向き 横／縦」を選ぶ（横＝壁が横に通っている）。

const WOOD = [
  {n: "柱<br>105角", w: 105, d: 105, k: "hashira"},
  {n: "柱<br>120角", w: 120, d: 120, k: "hashira"},
  {n: "間柱<br>105×30", w: 30, d: 105, k: "mabashira"},
  {n: "間柱<br>105×45", w: 45, d: 105, k: "mabashira"},
  {n: "間柱<br>120×30", w: 30, d: 120, k: "mabashira"},
  {n: "間柱<br>120×45", w: 45, d: 120, k: "mabashira"},
];
let woodTate = localStorage.getItem("tegaki-woodtate") === "1";
// w＝壁の向きの長さ、d＝壁の厚みの向きの長さ（mm）
function woodShape(o, w, d) {
  const L = [rect(w, d)];
  if (o.k === "hashira") L.push([[-w / 2, -d / 2], [w / 2, d / 2]], [[w / 2, -d / 2], [-w / 2, d / 2]]);
  else L.push([[-w / 2, d / 2], [w / 2, -d / 2]]);
  return L;
}
// ボタンの絵用（設備の記号と同じ形の入れ物）
EQUIP["木造"] = WOOD.map(o => ({n: o.n, wood: o, f: r => { const s = r / 60; return {L: woodShape(o, o.w * s * 1.6, o.d * s * 1.6)}; }}));
if (!EQUIP[eqCat][eqIdx]) eqIdx = 0;

const isWood = () => tool === "equip" && eqCat === "木造";
const _eqStrokes26 = eqStrokes;
eqStrokes = function (at) {
  if (eqCat !== "木造") return _eqStrokes26(at);
  const k = pageScale(); if (!k) return [];
  const o = WOOD[eqIdx] || WOOD[0];
  let w = o.w / k, d = o.d / k;                  // mm → 紙の上の長さ
  const L = woodShape(o, w, d).map(l => woodTate ? l.map(q => [q[1], q[0]]) : l);
  const gid = "wd" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  return L.map(l => { const st = toStroke(l.map(q => [at[0] + q[0], at[1] + q[1]]), 0.7); st.L = "hand"; st.g = gid; return st; });
};
function woodSnap(raw) {
  snapMark = null;
  if (!snapX) return raw;
  const g = moveNode(raw);
  if (g) { snapMark = {p: g, pi}; return g; }
  return snapHit(raw) || raw;
}
const _penDown26 = penDown, _penMove26 = penMove, _penUp26 = penUp;
penDown = function (e) {
  if (isWood() && !pageScale()) { penId = e.pointerId; toast("このページはまだ縮尺がないので、柱・間柱の大きさが決まりません（紙 ▾ で縮尺を選ぶか、測るで縮尺を合わせてください）", 6000); return; }
  _penDown26(e);
  if (isWood() && eqAt) { eqAt = woodSnap(eqAt); eqGhost(); redraw(); }
};
penMove = function (e) {
  _penMove26(e);
  if (isWood() && eqAt) { eqAt = woodSnap(toPage(e.clientX, e.clientY)); redraw(); eqGhost(); }
};
penUp = function (e) {
  if (isWood() && !eqAt) { penId = null; return; }
  const wood = isWood();
  _penUp26(e);
  if (wood) { snapMark = null; showL.hand = true; redraw(); }
};

{ const _se = showEquipBox; showEquipBox = function () {
  _se();
  if (eqCat !== "木造") return;
  const box = $("equipBox");
  box.querySelectorAll("[data-es]").forEach(b => b.style.display = "none");
  const notes = [...box.querySelectorAll(".note")];
  const sizeNote = notes.find(n => n.textContent === "大きさ");
  const sp = document.createElement("span"); sp.style.cssText = "display:flex;gap:4px;align-items:center";
  sp.innerHTML = `<span class="note">間柱の向き</span><button class="sm ${woodTate ? "" : "on"}" data-wt="0">横の壁</button><button class="sm ${woodTate ? "on" : ""}" data-wt="1">縦の壁</button>` +
    `<button id="wSnap" class="${snapX ? "on" : ""}">${snapX ? "方眼に<br>合わせる" : "方眼に<br>合わせない"}</button>`;
  if (sizeNote) sizeNote.replaceWith(sp); else box.appendChild(sp);
  sp.querySelectorAll("[data-wt]").forEach(b => b.onclick = () => { woodTate = b.dataset.wt === "1"; localStorage.setItem("tegaki-woodtate", woodTate ? "1" : "0"); showEquipBox(); });
  $("wSnap").onclick = () => { setSnapX(!snapX); showEquipBox(); };
  const hint = notes.find(n => n.textContent.startsWith("設備："));
  if (hint) hint.textContent = "木造：柱・間柱を選んで、紙をペンでトンと押すと置けます（本当の寸法の大きさ。縮尺が要ります）。方眼に合わせるときは、まん中が方眼の交点に吸いつきます。置いたものは「選ぶ」で動かす・消すができます。黒い「手書き」の層に入ります。";
}; }
