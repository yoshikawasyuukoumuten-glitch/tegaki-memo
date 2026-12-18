"use strict";
// 手書きメモ 22段目（試し）：塗りの面積
// ・「選ぶ」で塗りを選ぶと、選んだ行に 面積（㎡・坪）を出す。「面積を書く」で、塗りのまん中に数字を寸法の層（青）に書く。
// ・「塗る」の行に「面積を書く：する／しない」。する のときは、塗ったときに自動で書く。
// 書いた数字は塗りとひとまとまり（選ぶで いっしょに動く）。

let fillWrite = localStorage.getItem("tegaki-fwrite") === "1";
function centroid(P) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], t = p[0] * q[1] - q[0] * p[1]; a += t; cx += (p[0] + q[0]) * t; cy += (p[1] + q[1]) * t; }
  if (Math.abs(a) < 1e-9) { let x = 0, y = 0; for (const p of P) { x += p[0]; y += p[1]; } return [x / P.length, y / P.length]; }
  return [cx / (3 * a), cy / (3 * a)];
}
const fillM2 = st => { const k = pageScale(); return k ? polyArea(st.pts) * k * k / 1e6 : null; };
function writeArea(fills) {
  const k = pageScale();
  if (!k) { toast("このページはまだ縮尺がないので、面積が出せません（紙 ▾ で縮尺を選ぶか、測るで縮尺を合わせてください）", 6000); return; }
  const add = [];
  for (const f of fills) {
    const c = centroid(f.pts), lines = textLines((polyArea(f.pts) * k * k / 1e6).toFixed(2) + "m²", c[0], c[1], KEEP_H, 0);
    if (!f.g) f.g = "dm" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    for (const l of lines) { const s = toStroke(l, l.length === 1 ? 1.5 : 0.85); s.g = f.g; add.push(s); }
  }
  if (!add.length) return;
  strokes.push(...add); sortStrokes();
  showL.dim = true;
  pushAction({t: "keep", rem: [], add});
  redraw();
  toast("面積を寸法の層（青）に書きました。いらなければ「戻す」で消せます", 4000);
}

// 塗ったら、自動で書く（する のとき）
const _addFill22 = addFill;
addFill = function (P) {
  _addFill22(P);
  if (fillWrite && pageScale()) { const f = strokes.filter(s => s.fl).pop(); if (f) writeArea([f]); }
};
{ const _sf = showFillBox; showFillBox = function () {
  _sf();
  const b = document.createElement("button");
  b.innerHTML = fillWrite ? "面積を<br>書く" : "面積を<br>書かない"; b.classList.toggle("on", fillWrite);
  b.onclick = () => { fillWrite = !fillWrite; localStorage.setItem("tegaki-fwrite", fillWrite ? "1" : "0"); showFillBox(); };
  $("fSnap").after(b);
}; }

// 選んだ塗りの面積
{ const _ss = showSelBox; showSelBox = function () {
  _ss();
  const fills = liveSel().filter(s => s.fl && !String(s.g || "").startsWith("ar"));   // 12/18-2 矢印の矢じりは面積を出さない
  if (!fills.length) return;
  const box = $("selBox"), sp = document.createElement("span");
  sp.style.cssText = "display:flex;gap:5px;align-items:center";
  const k = pageScale();
  if (k) {
    const m2 = fills.reduce((a, s) => a + fillM2(s), 0);
    sp.innerHTML = `<span class="note" style="font-size:15px;color:#fff;background:#e8a400;padding:5px 9px;border-radius:8px">塗り${fills.length > 1 ? fills.length + "つ" : ""}の面積 ${m2.toFixed(2)} ㎡（${(m2 / 3.30579).toFixed(2)} 坪）</span><button id="sArea">面積を<br>書く</button>`;
  } else sp.innerHTML = `<span class="note">塗りの面積：縮尺がないので出せません</span>`;
  const first = box.querySelector(".note");
  if (first && first.nextSibling) first.after(sp); else box.prepend(sp);
  if ($("sArea")) $("sArea").onclick = () => writeArea(fills);
}; }
