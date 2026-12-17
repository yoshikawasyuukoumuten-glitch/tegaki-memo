"use strict";
// 手書きメモ 36段目（試し）：12/17 信明さんの希望
// ① 四角を、横×縦の数字（テンキー）で描く。図形 › 四角 の行の「数字で 横×縦」。押した所が左上の角。
//    「選ぶ」で四角を1つ選んだときも「大きさを数字で」で横×縦を入れ直せる（左上の角はそのまま）。
// ② 選んだもの（線・図形・記号・柱・寸法など）を 90度 回す（右回り・左回り）。まん中を軸に回す。写真は回さない。
// ③ 間柱の向きを、置く前に「↻ 90度回す」で決める（今までの 横の壁／縦の壁 と同じもの）。

// 本当の寸法（縮尺があるとき）か、紙の上の mm（縮尺がないとき）→ 紙の上の長さ
function mmToPt36() { const k = pageScale(); return k ? 1 / k : 1 / PT_MM; }
function unitName36() { return pageScale() ? "本当の寸法" : "紙の上の mm"; }
const fmt36 = n => Math.round(n).toLocaleString("ja-JP");

// ===== ① 四角を数字で =====
let rectNum = null;          // {w, h}（mm）。決まっている間は、押した所に その大きさの四角を置く
async function askRectNum(w0, h0) {
  const w = await numPad(`四角の 横（${unitName36()}）`, w0 ? Math.round(w0) : ""); if (w == null) return null;
  const h = await numPad(`四角の 縦（${unitName36()}）`, h0 ? Math.round(h0) : ""); if (h == null) return null;
  return {w, h};
}
const isRectNum = () => tool === "line" && lineShape === "rect" && rectNum;
function rectNumAt(a) { const u = mmToPt36(); return [a[0] + rectNum.w * u, a[1] + rectNum.h * u]; }

const _lineDown36 = lineDown, _lineMove36 = lineMove, _lineUp36 = lineUp;
lineDown = function (e) {
  if (!isRectNum()) return _lineDown36(e);
  const a = snapHit(toPage(e.clientX, e.clientY)) || toPage(e.clientX, e.clientY);
  lineCur = {a, b: rectNumAt(a), pi}; redraw();
};
lineMove = function (e) {
  if (!isRectNum()) return _lineMove36(e);
  if (!lineCur) return;
  const raw = toPage(e.clientX, e.clientY), a = snapHit(raw) || raw;
  lineCur.a = a; lineCur.b = rectNumAt(a); redraw();
};
lineUp = function (e) {
  if (isRectNum() && lineCur) { lineCur.b = rectNumAt(lineCur.a); }
  return _lineUp36(e);
};

{ const _s = showLineBox; showLineBox = function () {
  _s();
  if (lineShape !== "rect") return;
  const box = $("lineBox"), sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  if (rectNum) {
    sp.innerHTML = `<button id="rnSet" class="on">${fmt36(rectNum.w)}×${fmt36(rectNum.h)}<br>（数字を変える）</button>` +
      `<button id="rnSwap">↻ 縦横<br>入れかえ</button><button id="rnOff">数字を<br>やめる</button>`;
  } else {
    sp.innerHTML = `<button id="rnSet">数字で<br>横×縦</button>`;
  }
  const note = box.querySelector('.note[style*="flex-basis"]');
  if (note) note.before(sp); else box.appendChild(sp);
  $("rnSet").onclick = async () => {
    const r = await askRectNum(rectNum && rectNum.w, rectNum && rectNum.h); if (!r) return;
    rectNum = r; showLineBox(); setTool("line");
    toast(`四角 ${fmt36(r.w)}×${fmt36(r.h)}：紙をペンで押すと、そこが左上の角になります（押したまま動かせます）`, 5000);
  };
  if ($("rnSwap")) $("rnSwap").onclick = () => { rectNum = {w: rectNum.h, h: rectNum.w}; showLineBox(); };
  if ($("rnOff")) $("rnOff").onclick = () => { rectNum = null; showLineBox(); };
  if (rectNum && note) note.textContent = `四角（数字）：${fmt36(rectNum.w)}×${fmt36(rectNum.h)}（${unitName36()}）。紙をペンで押すと、そこが左上の角になります。押したまま動かすと、交点や線の端に吸いつきます。何回でも置けます。やめるときは「数字をやめる」。`;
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
