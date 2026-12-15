"use strict";
// 手書きメモ 4段目（試し）：寸法を測る
// 縮尺はページごと（pages[].scale = 紙の上の1ポイントが何mmか）。測った線は画面に出すだけ（PDF・元データの線には入れない）

const PT_MM = 25.4 / 72;          // 紙の上の1ポイント＝0.3528mm
let meas = null;                   // {a:[x,y], b:[x,y], pi}
let calib = false;                 // 次に引く線で縮尺を合わせる
let mMode = "len";                 // len＝長さ / area＝面積
let poly = null;                   // 面積：{pts:[[x,y]...], closed, pi}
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
  const ok = !!pageScale();
  let h = ok ? `<div class="note" style="font-size:16px;color:#fff;background:#18a058;padding:6px 10px;border-radius:8px">✔ 縮尺完了　${scaleText().replace("このページの縮尺：", "")}</div>`
             : `<div class="note" style="font-size:15px;color:#b00">${scaleText()}</div>`;
  h += `<button id="mLen" class="${mMode === "len" ? "on" : ""}">長さ</button><button id="mArea" class="${mMode === "area" ? "on" : ""}">面積</button>`;
  h += `<button id="mCal" class="${calib ? "on" : ""}">2点で<br>縮尺を合わせる</button>`;
  h += `<span class="note">図面が実際の大きさのとき：</span>`;
  for (const d of [20, 30, 50, 100, 200]) h += `<button class="sm" data-d="${d}">1/${d}</button>`;
  if (mMode === "area") h += `<button id="mBack">最後の点を<br>消す</button>`;
  h += `<button id="mClr">測った線を<br>消す</button>`;
  const how = calib ? "分かっている寸法の端から端まで、ペンで線を引いてください。引いたら長さ（mm）を入れます。"
    : mMode === "area" ? "面積：囲みたい所の角を、ペンで順に押していきます。最初の点をもう一度押すと閉じて、面積が出ます。"
    : "長さ：測りたい所の端から端まで、ペンで線を引くと長さが出ます。";
  h += `<div class="note" style="flex-basis:100%">${how}</div>`;
  $("measBox").innerHTML = h;
  $("mCal").onclick = () => { calib = !calib; if (calib) mMode = "len"; showMeasBox(); };
  $("mClr").onclick = () => { meas = null; poly = null; redraw(); };
  $("mLen").onclick = () => { mMode = "len"; poly = null; showMeasBox(); redraw(); };
  $("mArea").onclick = () => { mMode = "area"; calib = false; meas = null; showMeasBox(); redraw(); };
  if ($("mBack")) $("mBack").onclick = () => { if (poly && poly.pts.length) { poly.closed = false; poly.pts.pop(); redraw(); } };
  $("measBox").querySelectorAll("[data-d]").forEach(b => b.onclick = () => {
    pages[pi].scale = PT_MM * Number(b.dataset.d); pages[pi].scaleBy = "1/" + b.dataset.d + " を選んだ";
    calib = false; markDirty(); showMeasBox(); redraw();
    toast("✔ 縮尺完了。このページを 1/" + b.dataset.d + " にしました。図面が実際の紙の大きさで作られていないと合いません。分かっている寸法を測って確かめてください", 7000);
  });
}
$("bMeas").onclick = () => {
  setTool("measure");
  showMeasBox();
  if (!$("measBox").classList.contains("open")) toggleDrop("measBox");
  if (!pageScale()) toast("先に縮尺を合わせてください：「2点で縮尺を合わせる」か、1/50 などを選びます", 6000);
};

function measDown(e) {
  const p = toPage(e.clientX, e.clientY);
  if (mMode === "area" && !calib) {
    if (!poly || poly.closed || poly.pi !== pi) poly = {pts: [p], closed: false, pi};
    else {
      const f = poly.pts[0];
      if (poly.pts.length >= 3 && Math.hypot(p[0] - f[0], p[1] - f[1]) * view.s < 22) {
        poly.closed = true;
        const k = pageScale();
        toast(k ? "面積 " + areaText() : "このページはまだ縮尺を合わせていません", 6000);
      } else poly.pts.push(p);
    }
    redraw(); return;
  }
  meas = {a: p, b: p, pi}; redraw();
}
function measMove(e) { if (!meas || (mMode === "area" && !calib)) return; meas.b = toPage(e.clientX, e.clientY); redraw(); }
function polyArea(P) { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function polyLen(P, closed) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (closed && P.length > 2) l += Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]); return l; }
function areaText() {
  const k = pageScale(); if (!k || !poly) return "";
  const m2 = polyArea(poly.pts) * k * k / 1e6;
  return m2.toFixed(2) + " ㎡（" + (m2 / 3.30579).toFixed(2) + " 坪）";
}
function measUp() {
  if (!meas || (mMode === "area" && !calib)) return;
  const len = Math.hypot(meas.b[0] - meas.a[0], meas.b[1] - meas.a[1]);
  if (len * view.s < 8) { meas = null; redraw(); return; }       // 短すぎる（トンと押しただけ）
  if (calib) {
    const v = prompt("引いた線の長さ（mm）を入れてください\n例：1820", "");
    const mm = Number(String(v || "").replace(/[,，\s]/g, "").replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)));
    if (!(mm > 0)) { toast("数字が入っていないので、縮尺は変えませんでした"); redraw(); return; }
    pages[pi].scale = mm / len; pages[pi].scaleBy = "2点で合わせた";
    calib = false; markDirty(); showMeasBox(); redraw();
    toast("✔ 縮尺完了　" + scaleText().replace("このページの縮尺：", ""), 5000);
    return;
  }
  const k = pageScale();
  if (!k) { toast("このページはまだ縮尺を合わせていません", 5000); return; }
  toast("長さ " + fmt(len * k) + " mm", 5000);
}

// 測った線を画面に描く（オレンジ。縮尺合わせのときは緑）
function drawMeas(c) {
  drawPoly(c);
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
function drawPoly(c) {
  if (!poly || poly.pi !== pi || !poly.pts.length) return;
  const P = poly.pts, s = view.s;
  c.save();
  c.lineWidth = 2 / s; c.strokeStyle = "#ff7a00"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
  if (poly.closed) { c.closePath(); c.fillStyle = "rgba(255,122,0,.15)"; c.fill(); }
  c.stroke();
  c.fillStyle = "#ff7a00";
  P.forEach((p, i) => { c.beginPath(); c.arc(p[0], p[1], (i === 0 && !poly.closed ? 7 : 4) / s, 0, Math.PI * 2); c.fill(); });
  if (poly.closed && pageScale()) {
    let cx = 0, cy = 0; for (const p of P) { cx += p[0]; cy += p[1]; } cx /= P.length; cy /= P.length;
    const label = areaText();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const mx = cx * s + view.x, my = cy * s + view.y;
    c.font = "bold 18px -apple-system, sans-serif";
    const tw = c.measureText(label).width;
    c.fillStyle = "rgba(255,255,255,.92)"; c.fillRect(mx - tw / 2 - 6, my - 16, tw + 12, 26);
    c.fillStyle = "#d35400"; c.textAlign = "center"; c.fillText(label, mx, my + 3);
  }
  c.restore();
}
window.drawMeas = drawMeas;

// ページを変えたら、測った線と縮尺の表示を合わせる
const _showPageNo = showPageNo;
showPageNo = function () { _showPageNo(); calib = false; if ($("measBox").classList.contains("open")) showMeasBox(); };

// 上の帯の高さが変わったら、紙の位置を合わせ直す（ペンの位置がずれないように）
if (window.ResizeObserver) new ResizeObserver(() => { if (Math.abs(bar.getBoundingClientRect().height - TOP) > 0.5) resize(); }).observe(bar);
