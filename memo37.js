"use strict";
// 手書きメモ 37段目（試し）：12/17 信明さん「線を伸ばすのを、ドラッグと数字でしたい」
// 線編集 に「↔ のばす」を足す（伸縮・コーナーのとなり）。
// ・まっすぐな線の はし の近くを押して、そのまま引っぱる → 向きはそのままで伸び縮み（「選ぶ」のオレンジの丸と同じ吸いつき）。
// ・線をトンと押す（引っぱらない）→ 数字の窓で長さを入れる。押した所に近い方の はし が動き、遠い方の はし はそのまま。
// 長さは、縮尺があれば本当の寸法、無ければ紙の上の mm。

let lnCur = null;    // {L（lext と同じ形）, down:[x,y], moved}
const lnStraight = st => st && !st.fl && !st.hl && !st.ph && cleanPts(st.pts).length === 2;
function lnStart(st, p) {
  const [a, b] = cleanPts(st.pts);
  const nearB = Math.hypot(p[0] - b[0], p[1] - b[1]) <= Math.hypot(p[0] - a[0], p[1] - a[1]);
  // pts[0] が a 側。idx 1＝終わりのはしを動かす、idx 0＝はじめのはしを動かす（lextPts と同じ決まり）
  const end = nearB ? b : a, fix = nearB ? a : b, idx = nearB ? 1 : 0;
  const dx = end[0] - fix[0], dy = end[1] - fix[1], l = Math.hypot(dx, dy) || 1;
  return {st, fix: fix.slice(), idx, u: [dx / l, dy / l], orig: st.pts.map(q => q.slice()), end: end.slice(), cur: end.slice()};
}
function lnCommit(L, endPt, msg) {
  const st = L.st, n = copyStroke(st);
  n.pts = lextPts(L, endPt); n.ord = st.ord; calcBB(n);
  strokes = strokes.filter(s => s !== st).concat([n]); sortStrokes();
  pushAction({t: "keep", rem: [st], add: [n]});
  if (msg) toast(msg, 2500);
  redraw();
}
const lnLenMm = L => Math.hypot(L.cur[0] - L.fix[0], L.cur[1] - L.fix[1]) * (pageScale() || PT_MM);

const _penDown37 = penDown, _penMove37 = penMove, _penUp37 = penUp;
penDown = function (e) {
  if (!(tool === "trim" && trMode === "len")) return _penDown37(e);
  penId = e.pointerId;
  const raw = toPage(e.clientX, e.clientY), st = strokeAt(raw);
  if (!st) { lnCur = null; return; }
  if (!lnStraight(st)) { toast("のばせるのは、まっすぐな線だけです（四角・折れ線・丸はできません）", 3000); lnCur = null; return; }
  lnCur = {L: lnStart(st, raw), down: raw, moved: false};
};
penMove = function (e) {
  if (!(tool === "trim" && trMode === "len")) return _penMove37(e);
  if (!lnCur) return;
  const p = toPage(e.clientX, e.clientY);
  if (!lnCur.moved && Math.hypot(p[0] - lnCur.down[0], p[1] - lnCur.down[1]) * view.s < 8) return;
  lnCur.moved = true;
  // 「選ぶ」と同じ吸いつき（lextTarget は lext を見るので、その間だけ入れる）
  const keep = lext; lext = lnCur.L; snapMark = null;
  const L = lnCur.L, q = lextTarget(p);
  lext = keep;
  L.cur = q; L.st.pts = lextPts(L, q); calcBB(L.st);
  redraw();
};
penUp = function (e) {
  if (!(tool === "trim" && trMode === "len")) return _penUp37(e);
  penId = null;
  const c = lnCur; lnCur = null; snapMark = null;
  if (!c) return;
  const L = c.L;
  L.st.pts = L.orig; calcBB(L.st);
  if (c.moved) {
    if (Math.hypot(L.cur[0] - L.end[0], L.cur[1] - L.end[1]) * view.s < 1) { redraw(); return; }
    lnCommit(L, L.cur, "線の長さ " + fmt(lnLenMm(L)) + " mm");
    return;
  }
  // トンと押した → 数字で
  redraw();
  const now = Math.hypot(L.end[0] - L.fix[0], L.end[1] - L.fix[1]) * (pageScale() || PT_MM);
  numPad(`線の長さ（${pageScale() ? "本当の寸法" : "紙の上の mm"}。押した所に近い方の はし が動きます）`, Math.round(now)).then(n => {
    if (n == null || !strokes.includes(L.st)) return;
    const t = n / (pageScale() || PT_MM), endPt = [L.fix[0] + L.u[0] * t, L.fix[1] + L.u[1] * t];
    L.cur = endPt;
    lnCommit(L, endPt, "線の長さ " + fmt(n) + " mm");
  });
};

// 引っぱっている間：動く はし に長さを出す。線編集のときは、まっすぐな線の はし にオレンジの丸
{ const _dm = drawMeas; drawMeas = function (c) {
  _dm(c);
  if (!(tool === "trim" && trMode === "len")) return;
  const s = view.s;
  c.save(); c.setLineDash([]);
  if (lnCur && lnCur.moved) {
    const L = lnCur.L, label = "長さ " + fmt(lnLenMm(L)) + " mm";
    for (const q of [L.fix, L.cur]) { c.beginPath(); c.arc(q[0], q[1], 7 / s, 0, Math.PI * 2); c.fillStyle = "#ff8a00"; c.fill(); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = L.cur[0] * s + view.x, my = L.cur[1] * s + view.y - 22;
    c.font = "bold 16px -apple-system, sans-serif"; const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 18, tw + 12, 24);
    c.fillStyle = "#d26a00"; c.textAlign = "center"; c.fillText(label, mx, my);
  }
  c.restore();
}; window.drawMeas = drawMeas; }

// 線編集の行に「↔ のばす」
{ const _s = showTrBox; showTrBox = function () {
  _s();
  const b = document.createElement("button");
  b.dataset.tm = "len"; if (trMode === "len") b.classList.add("on");
  b.innerHTML = "↔ のばす<br><small>引っぱる・数字</small>";
  trBox.querySelector('[data-tm="trim"]').before(b);
  b.onclick = () => { trMode = "len"; localStorage.setItem("tegaki-trmode", "len"); trBase = null; crFirst = null; lnCur = null; showTrBox(); showHint(); redraw(); };
}; }
{ const _sh = showHint; showHint = function () {
  _sh();
  if (tool !== "trim" || trMode !== "len") return;
  const el = $("hintText"); if (el) el.textContent = "のばす：線のはしの近くを押して引っぱると伸び縮みします。線をトンと押すと、長さを数字で入れられます（押した所に近い方のはしが動きます）。";
}; }

// 12/17-6 線編集は、はじめ「↔ のばす」にしておく（前の版で「伸縮」を覚えていても、1回だけ のばす に切りかえる）
if (!localStorage.getItem("tegaki-len-default")) { trMode = "len"; localStorage.setItem("tegaki-trmode", "len"); localStorage.setItem("tegaki-len-default", "1"); }

// ===== 12/18-1 消しゴムの「蛍光ペンだけ消す」を分かりやすく =====
// 前は1つのボタンを押すたびに切りかえ（字が今の状態）で分かりにくかった → 「消すもの」［全部］［🖍 蛍光ペンだけ］の2つ並び。選んでいる方が黒。
{
  const sp = document.createElement("span"); sp.id = "erWhat";
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  sp.innerHTML = `<span class="note">消すもの</span><button id="erAll">全部</button><button id="erHl">🖍 蛍光ペン<br>だけ</button>`;
  $("bErHl").after(sp);
  const setHl = v => { erHlOnly = v; localStorage.setItem("tegaki-erhl", v ? "1" : "0"); showErHl(); };
  $("erAll").onclick = () => setHl(false);
  $("erHl").onclick = () => setHl(true);
  const _s = showErHl; showErHl = function () {
    _s();
    $("bErHl").style.display = "none";
    sp.style.display = (tool === "erLine" || tool === "erPart") ? "flex" : "none";
    $("erAll").classList.toggle("on", !erHlOnly);
    $("erHl").classList.toggle("on", erHlOnly);
  };
  showErHl();
}
