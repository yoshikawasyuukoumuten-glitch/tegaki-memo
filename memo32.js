"use strict";
// 手書きメモ 32段目（試し）：数字を入れる窓（テンキー／手書き）
// 複線の間かく・サッシの W・縮尺合わせの長さ・選んだ直線の長さ を、この窓で入れる。
// テンキー：大きなボタン。手書き：Apple Pencil で数字を書く（iPad の「手書き入力（スクリブル）」で字になる）。どちらを使ったかは覚えておく。

let npMode = localStorage.getItem("tegaki-npmode") || "key";
const npBox = document.createElement("div");
npBox.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9000;display:none;align-items:center;justify-content:center";
document.body.appendChild(npBox);
const zen2han = s => String(s || "").replace(/[０-９．]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[,，\s]/g, "").replace(/[^\d.]/g, "");
function numPad(title, value, unit = "mm") {
  return new Promise(res => {
    let v = value ? String(value) : "", fresh = !!v;      // fresh：はじめの数字を押したら、前の数字と入れかえる
    const done = r => { npBox.style.display = "none"; npBox.innerHTML = ""; res(r); };
    function draw() {
      const key = npMode === "key";
      const B = (t, a, st = "") => `<button data-np="${a}" style="font-size:26px;height:64px;border-radius:12px;${st}">${t}</button>`;
      npBox.innerHTML = `<div style="background:#fff;border-radius:16px;padding:14px;width:min(380px,92vw);box-shadow:0 8px 30px rgba(0,0,0,.3);font-family:inherit">
        <div style="font-size:16px;font-weight:bold;margin-bottom:8px">${title}</div>
        <div style="display:flex;gap:6px;margin-bottom:8px">
          <button data-md="key" class="${key ? "on" : ""}" style="flex:1;height:40px;font-size:15px">🔢 テンキー</button>
          <button data-md="hand" class="${key ? "" : "on"}" style="flex:1;height:40px;font-size:15px">✍ 手書き</button></div>
        ${key ? `<div style="display:flex;align-items:baseline;gap:6px;border:2px solid #1e88ff;border-radius:10px;padding:6px 10px;margin-bottom:8px">
            <span id="npV" style="flex:1;font-size:36px;font-weight:bold;text-align:right;min-height:44px">${v ? Number(v.replace(/\.$/, "")).toLocaleString("ja-JP") + (v.endsWith(".") ? "." : "") : ""}</span><span style="font-size:18px">${unit}</span></div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
            ${B(7, 7)}${B(8, 8)}${B(9, 9)}${B(4, 4)}${B(5, 5)}${B(6, 6)}${B(1, 1)}${B(2, 2)}${B(3, 3)}${B(0, 0)}${B("00", "00")}${B("⌫", "bs", "font-size:22px")}</div>`
        : `<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">
            <input id="npIn" inputmode="decimal" value="${v}" placeholder="ここに書く" style="flex:1;font-size:40px;font-weight:bold;height:80px;border:2px solid #1e88ff;border-radius:10px;padding:0 10px;text-align:right;min-width:0"><span style="font-size:18px">${unit}</span></div>
          <div class="note" style="font-size:13px;color:#555;margin-bottom:4px">Apple Pencil で、四角の中に数字を書いてください。字になります（iPad の「手書き入力」）。字にならないときは、指で押すとキーボードが出ます。</div>
          <button data-np="clr" style="height:40px;font-size:15px;width:100%">全部消す</button>`}
        <div style="display:flex;gap:8px;margin-top:10px">
          <button data-np="no" style="flex:1;height:52px;font-size:18px">やめる</button>
          <button data-np="ok" style="flex:2;height:52px;font-size:20px;background:#1e88ff;color:#fff;border-radius:10px">決める</button></div></div>`;
      npBox.querySelectorAll("[data-md]").forEach(b => b.onclick = () => { if ($("npIn")) v = zen2han($("npIn").value); npMode = b.dataset.md; localStorage.setItem("tegaki-npmode", npMode); draw(); });
      npBox.querySelectorAll("[data-np]").forEach(b => b.onclick = () => {
        const a = b.dataset.np;
        if ($("npIn")) v = zen2han($("npIn").value);
        if (a === "ok") { const n = Number(v); if (!(n > 0)) { toast("数字を入れてください"); return; } done(n); return; }
        if (a === "no") { done(null); return; }
        if (a === "bs") v = fresh ? "" : v.slice(0, -1); else if (a === "clr") v = ""; else { if (fresh) v = ""; if (v.length < 7) v = (v === "0" ? "" : v) + a; }
        fresh = false;
        draw();
      });
    }
    npBox.style.display = "flex"; draw();
  });
}

// ----- 複線の「数字で入れる」 -----
{ const _s = showOffBox; showOffBox = function () {
  _s();
  const b = $("oNum"); if (!b) return;
  const k = pageScale();
  b.onclick = async () => {
    const n = await numPad("複線の間かく" + (k ? "（本当の寸法）" : "（紙の上の mm）"), offMm || "");
    if (n == null) return;
    offMm = n; localStorage.setItem("tegaki-offmm", offMm); showOffBox(); showHint();
  };
}; }
// ----- サッシの W -----
{ const _s = showSashBox; showSashBox = function () {
  _s();
  const b = $("shNum"); if (!b) return;
  b.onclick = async () => { const n = await numPad("サッシ・扉の W（幅）", sh.w); if (n == null) return; sh.w = n; saveSh(); showSashBox(); };
}; }
// ----- 縮尺を2点で合わせるときの長さ -----
{ const _mu = measUp; measUp = function (e) {
  if (!calib || !meas) return _mu(e);
  const len = Math.hypot(meas.b[0] - meas.a[0], meas.b[1] - meas.a[1]);
  if (len * view.s < 8) return _mu(e);
  const p0 = pi;
  numPad("引いた線の長さ（例：1820）", "").then(mm => {
    if (!(mm > 0)) { toast("数字が入っていないので、縮尺は変えませんでした"); redraw(); return; }
    pages[p0].scale = mm / len; pages[p0].scaleBy = "2点で合わせた";
    calib = false; markDirty(); showMeasBox(); redraw();
    toast("✔ 縮尺完了　" + scaleText().replace("このページの縮尺：", ""), 5000);
  });
}; }
// ----- 選んだ直線の長さを数字で -----
{ const _s = showSelBox; showSelBox = function () {
  _s();
  const L = typeof selLine === "function" ? selLine() : null, k = pageScale() || PT_MM;   // 12/17-5 縮尺が無いページは紙の上の mm
  if (!L) return;
  const b = document.createElement("button");
  const now = Math.hypot(L.b[0] - L.a[0], L.b[1] - L.a[1]) * k;
  b.innerHTML = `長さを<br>数字で（${fmt(now)}）`;
  b.onclick = async () => {
    const n = await numPad("線の長さ（はじめの端はそのまま、終わりの端を動かす）", Math.round(now)); if (n == null) return;
    const u = [(L.b[0] - L.a[0]), (L.b[1] - L.a[1])], l = Math.hypot(...u), e = [L.a[0] + u[0] / l * n / k, L.a[1] + u[1] / l * n / k];
    changeSel(s => { const c = copyStroke(s); c.pts = [[L.a[0], L.a[1], 0.5], [e[0], e[1], 0.5]]; calcBB(c); return c; }, "線の長さ " + fmt(n) + " mm");
  };
  const first = $("selBox").querySelector("button");
  if (first) first.after(b); else $("selBox").prepend(b);
}; }
