"use strict";
// 手書きメモ 4段目（試し）：寸法を測る
// 縮尺はページごと（pages[].scale = 紙の上の1ポイントが何mmか）。測った線は画面に出すだけ（PDF・元データの線には入れない）

const PT_MM = 25.4 / 72;          // 紙の上の1ポイント＝0.3528mm
let meas = null;                   // {a:[x,y], b:[x,y], pi}
let calib = false;                 // 次に引く線で縮尺を合わせる
const fmt = v => Math.round(v).toLocaleString("ja-JP");

function pageScale() { return pages[pi] && pages[pi].scale; }
function scaleText() {
  const k = pageScale();
  if (!k) return "このページの縮尺：まだ合わせていません";
  const d = k / PT_MM;
  const near = [1, 2, 5, 10, 20, 30, 50, 100, 150, 200, 250, 300, 500].find(v => Math.abs(d - v) / v < 0.02);
  return "このページの縮尺：" + (near ? "1/" + near : "1/" + (Math.round(d * 10) / 10)) + " 相当" + (pages[pi].scaleBy ? "（" + pages[pi].scaleBy + "）" : "");
}
function showMeasBox() {
  let h = `<div class="note" style="font-size:15px;color:#222">${scaleText()}</div>`;
  h += `<button id="mCal" class="${calib ? "on" : ""}">2点で<br>縮尺を合わせる</button>`;
  h += `<span class="note">図面が実際の大きさのとき：</span>`;
  for (const d of [20, 30, 50, 100, 200]) h += `<button class="sm" data-d="${d}">1/${d}</button>`;
  h += `<button id="mClr">測った線を<br>消す</button>`;
  h += `<div class="note" style="flex-basis:100%">${calib ? "分かっている寸法の端から端まで、ペンで線を引いてください。引いたら長さ（mm）を入れます。" : "測りたい所の端から端まで、ペンで線を引くと長さが出ます。"}</div>`;
  $("measBox").innerHTML = h;
  $("mCal").onclick = () => { calib = !calib; showMeasBox(); };
  $("mClr").onclick = () => { meas = null; redraw(); };
  $("measBox").querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    pages[pi].scale = PT_MM * Number(b.dataset.d); pages[pi].scaleBy = "1/" + b.dataset.d + " を選んだ";
    calib = false; markDirty(); showMeasBox(); redraw();
    toast("このページを 1/" + b.dataset.d + " にしました。図面が実際の紙の大きさで作られていないと合いません。分かっている寸法を測って確かめてください", 7000);
  });
}
$("bMeas").onclick = () => {
  setTool("measure");
  showMeasBox();
  if (!$("measBox").classList.contains("open")) toggleDrop("measBox");
  if (!pageScale()) toast("先に縮尺を合わせてください：「2点で縮尺を合わせる」か、1/50 などを選びます", 6000);
};

function measDown(e) { const p = toPage(e.clientX, e.clientY); meas = {a: p, b: p, pi}; redraw(); }
function measMove(e) { if (!meas) return; meas.b = toPage(e.clientX, e.clientY); redraw(); }
function measUp() {
  if (!meas) return;
  const len = Math.hypot(meas.b[0] - meas.a[0], meas.b[1] - meas.a[1]);
  if (len * view.s < 8) { meas = null; redraw(); return; }       // 短すぎる（トンと押しただけ）
  if (calib) {
    const v = prompt("引いた線の長さ（mm）を入れてください\n例：1820", "");
    const mm = Number(String(v || "").replace(/[,，\s]/g, "").replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)));
    if (!(mm > 0)) { toast("数字が入っていないので、縮尺は変えませんでした"); redraw(); return; }
    pages[pi].scale = mm / len; pages[pi].scaleBy = "2点で合わせた";
    calib = false; markDirty(); showMeasBox(); redraw();
    toast("縮尺を合わせました。" + scaleText().replace("このページの縮尺：", ""), 5000);
    return;
  }
  const k = pageScale();
  if (!k) { toast("このページはまだ縮尺を合わせていません", 5000); return; }
  toast("長さ " + fmt(len * k) + " mm", 5000);
}

// 測った線を画面に描く（オレンジ。縮尺合わせのときは緑）
function drawMeas(c) {
  if (!meas || meas.pi !== pi) return;
  const {a, b} = meas, s = view.s;
  c.save();
  c.strokeStyle = calib ? "#18a058" : "#ff7a00"; c.fillStyle = c.strokeStyle;
  c.lineWidth = 2 / s; c.lineCap = "round";
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
  // 両端の短い直角の印
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * 7 / s, ny = dx / L * 7 / s;
  c.beginPath(); c.moveTo(a[0] - nx, a[1] - ny); c.lineTo(a[0] + nx, a[1] + ny); c.moveTo(b[0] - nx, b[1] - ny); c.lineTo(b[0] + nx, b[1] + ny); c.stroke();
  // 長さの字（画面の大きさで決まった大きさ）
  const len = Math.hypot(dx, dy), k = pageScale();
  const label = calib ? "縮尺合わせ" : (k ? fmt(len * k) + " mm" : "縮尺が未設定");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mx = (a[0] + b[0]) / 2 * s + view.x, my = (a[1] + b[1]) / 2 * s + view.y;
  c.font = "bold 18px -apple-system, sans-serif";
  const tw = c.measureText(label).width;
  c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 32, tw + 12, 26);
  c.fillStyle = calib ? "#18a058" : "#d35400"; c.textAlign = "center"; c.fillText(label, mx, my - 13);
  c.restore();
}
window.drawMeas = drawMeas;

// ページを変えたら、測った線と縮尺の表示を合わせる
const _showPageNo = showPageNo;
showPageNo = function () { _showPageNo(); calib = false; if ($("measBox").classList.contains("open")) showMeasBox(); };

// 上の帯の高さが変わったら、紙の位置を合わせ直す（ペンの位置がずれないように）
if (window.ResizeObserver) new ResizeObserver(() => { if (Math.abs(bar.getBoundingClientRect().height - TOP) > 0.5) resize(); }).observe(bar);
