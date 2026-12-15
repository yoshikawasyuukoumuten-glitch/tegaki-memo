"use strict";
// 手書きメモ 10段目（試し）：写真を貼る（撮る・iPad の写真から選ぶ）
// 写真は「線」の仲間として持つ：{ph: 写真の番号, pts: [左上, 右下]}。戻す・選ぶ・層・保存がそのまま効く。
// 写真の中身（JPEG）は iPad の中（IndexedDB）と、保存のときドライブの メモアプリ フォルダ（<日付>_写真_<番号>.jpg）に入れる。

const PHOTO_MAX = 1600;          // 写真の長い方の辺（点）。大きすぎると保存が重くなるので小さくする
const phCache = new Map();       // 写真の番号 -> 絵（読みこみ中は null）

function drawPhoto(c, st) {
  const a = st.pts[0], b = st.pts[1];
  const im = phCache.get(st.ph);
  if (im) { c.drawImage(im, a[0], a[1], b[0] - a[0], b[1] - a[1]); return; }
  c.save(); c.fillStyle = "#eee"; c.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); c.restore();
  if (im === undefined) {               // まだ読んでいない → iPad の中から読む
    phCache.set(st.ph, null);
    idbGet(st.ph).then(bytes => {
      if (!bytes) { phCache.delete(st.ph); return; }
      const img = new Image();
      img.onload = () => { phCache.set(st.ph, img); redraw(); };
      img.src = URL.createObjectURL(new Blob([bytes], {type: "image/jpeg"}));
    }).catch(() => phCache.delete(st.ph));
  }
}
window.drawPhoto = drawPhoto;

// 写真を小さくして JPEG にする（向きは iPad の写真のとおり）
function shrinkPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, PHOTO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      const cv2 = document.createElement("canvas"); cv2.width = w; cv2.height = h;
      const c = cv2.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); c.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      cv2.toBlob(async b => {
        if (!b) return rej(new Error("写真を読めませんでした"));
        res({bytes: new Uint8Array(await b.arrayBuffer()), w, h, img});
      }, "image/jpeg", 0.85);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("写真を読めませんでした（この形の写真は使えないかもしれません）")); };
    img.src = url;
  });
}

async function addPhoto(file) {
  toast("写真を貼っています…", 20000);
  const r = await shrinkPhoto(file);
  const id = "ph" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await idbPut(id, r.bytes);
  sources[id] = {name: file.name || "写真.jpg", kind: "photo", w: r.w, h: r.h};
  const im = new Image(); im.onload = () => { phCache.set(id, im); redraw(); };
  im.src = URL.createObjectURL(new Blob([r.bytes], {type: "image/jpeg"}));
  // 見えている所のまん中に、紙のはばの半分くらいの大きさで置く
  const vx0 = Math.max(0, (LEFT - view.x) / view.s), vx1 = Math.min(PAGE_W, (W - view.x) / view.s);
  const vy0 = Math.max(0, -view.y / view.s), vy1 = Math.min(PAGE_H, (H - view.y) / view.s);
  let w = Math.min(PAGE_W * 0.5, (vx1 - vx0) * 0.7), h = w * r.h / r.w;
  if (h > (vy1 - vy0) * 0.7) { h = (vy1 - vy0) * 0.7; w = h * r.w / r.h; }
  const cx = (vx0 + vx1) / 2, cy = (vy0 + vy1) / 2;
  const st = {id: nextId++, ord: nextId, L: "photo", base: 0.5, pr: false, ph: id, pts: [[cx - w / 2, cy - h / 2, 0], [cx + w / 2, cy + h / 2, 0]]};
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  // すぐ動かせるように「選ぶ」にして、貼った写真を選んでおく
  showL.photo = true; if (window.showLayers) showLayers();
  setTool("select"); sel = [st]; showSelBox(); redraw();
  toast("写真を貼りました。中を押して動かせます。右下の青い丸を引っぱると大きさが変わります", 6000);
}

$("bPhoto").onclick = () => { closeDrops(); $("fPhoto").value = ""; $("fPhoto").click(); };
$("fPhoto").addEventListener("change", async () => {
  const f = $("fPhoto").files[0]; if (!f) return;
  try { await addPhoto(f); } catch (e) { toast(e.message, 8000); }
});

// ===== 選んだもの（写真・線）の大きさを変える：左上を動かさずに、縦横を同じ割合で =====
function scalePts(pts, o, k) { return pts.map(q => [o[0] + (q[0] - o[0]) * k, o[1] + (q[1] - o[1]) * k, q[2]]); }
function scaleSel(k) {
  const bb = selBB(); if (!bb) return;
  const o = [bb[0], bb[1]];
  changeSel(s => { const n = copyStroke(s); n.pts = scalePts(s.pts, o, k); calcBB(n); return n; });
}
const _showSelBox10 = showSelBox;
showSelBox = function () {
  _showSelBox10();
  const n = liveSel().length;
  if (!n) return;
  const ps = sel.filter(s => s.ph), box = $("selBox"), onlyPh = ps.length === n;
  const first = box.querySelector(".note");
  if (first && ps.length) first.textContent = onlyPh ? "選んでいる写真：" + n + "枚" : "選んでいるもの：" + n + "（写真 " + ps.length + "枚）";
  const span = document.createElement("span");
  span.style.cssText = "display:flex;gap:5px;align-items:center";
  span.innerHTML = `<span class="note">大きさ</span><button id="pSm">小さく</button><button id="pLg">大きく</button>`;
  box.insertBefore(span, first ? first.nextSibling : box.firstChild);
  if (onlyPh) {
    box.querySelectorAll("[data-w],[data-c]").forEach(b => b.style.display = "none");
    box.querySelectorAll(".note").forEach(t => { if (/^(太さ|色|蛍光)$/.test(t.textContent)) t.style.display = "none"; });
  }
  const hint = [...box.querySelectorAll(".note")].pop();
  if (hint && hint.style.flexBasis) hint.textContent = "選んだ所の中を押して動かすと、動かせます。右下の青い丸を引っぱると、大きさを変えられます（写真・線どちらも）。";
  $("pSm").onclick = () => scaleSel(0.8);
  $("pLg").onclick = () => scaleSel(1.25);
};

// 右下の青い丸（引っぱると大きさが変わる）
let sizing = null;
function sizeHandle() {
  const bb = selBB(); if (!bb) return null;
  const m = 8 / view.s;
  return {o: [bb[0], bb[1]], h: [bb[2] + m, bb[3] + m]};
}
const _selDown10 = selDown, _selMove10 = selMove, _selUp10 = selUp;
selDown = function (e) {
  const H = liveSel().length ? sizeHandle() : null;
  if (H) {
    const p = toPage(e.clientX, e.clientY);
    if (Math.hypot(p[0] - H.h[0], p[1] - H.h[1]) * view.s < 26) {
      const d0 = Math.hypot(H.h[0] - H.o[0], H.h[1] - H.o[1]);
      if (d0 > 1e-6) { sizing = {o: H.o, h: H.h, d0, orig: sel.map(s => s.pts.map(q => q.slice())), k: 1}; return; }
    }
  }
  _selDown10(e);
};
selMove = function (e) {
  if (!sizing) return _selMove10(e);
  const p = toPage(e.clientX, e.clientY), o = sizing.o;
  // 左上→青い丸の向きに、ペンがどれだけ進んだかの割合
  const hx = sizing.h[0] - o[0], hy = sizing.h[1] - o[1];
  const k = Math.max(0.05, ((p[0] - o[0]) * hx + (p[1] - o[1]) * hy) / (sizing.d0 * sizing.d0));
  sizing.k = k;
  sel.forEach((s, i) => { s.pts = scalePts(sizing.orig[i], o, k); calcBB(s); });
  redraw();
};
selUp = function (e) {
  if (!sizing) return _selUp10(e);
  const sz = sizing; sizing = null;
  sel.forEach((s, i) => { s.pts = sz.orig[i]; calcBB(s); });       // 元は元の大きさに戻して、写しと入れかえる（戻すがくずれない）
  if (Math.abs(sz.k - 1) < 0.01) { redraw(); return; }
  changeSel(s => { const n = copyStroke(s); n.pts = scalePts(s.pts, sz.o, sz.k); calcBB(n); return n; });
};
const _drawMeas10 = drawMeas;
drawMeas = function (c) {
  _drawMeas10(c);
  if (tool !== "select" || !liveSel().length) return;
  const H = sizeHandle(); if (!H) return;
  const s = view.s;
  c.save(); c.setLineDash([]);
  c.beginPath(); c.arc(H.h[0], H.h[1], 11 / s, 0, Math.PI * 2); c.fillStyle = "#1e88ff"; c.fill();
  c.lineWidth = 2.5 / s; c.strokeStyle = "#fff"; c.stroke();
  c.beginPath(); c.moveTo(H.h[0] - 4 / s, H.h[1] - 4 / s); c.lineTo(H.h[0] + 4 / s, H.h[1] + 4 / s); c.stroke();
  c.restore();
};
window.drawMeas = drawMeas;

// ===== 保存のとき、写真もドライブに入れる（1回だけ）=====
const _uploadSources10 = uploadSources;
uploadSources = async function () {
  await _uploadSources10();
  const used = new Set();
  for (const p of pages) for (const st of p.strokes) if (st.ph) used.add(st.ph);
  let k = 0;
  for (const id of used) {
    const sc = sources[id];
    if (!sc || sc.driveId) continue;
    const bytes = await idbGet(id);
    if (!bytes) continue;
    let nm; const have = new Set(Object.values(sources).map(v => v.driveName));
    do nm = ymd() + "_写真_" + cleanName(meta.name || "メモ") + "_" + (++k) + ".jpg"; while (have.has(nm));
    const r = await gUpload(nm, meta.folderId, bytes, "image/jpeg");
    sc.driveId = r.id; sc.driveName = nm;
  }
};

// ===== 写真は「写真」の層に入れる（前の版で別の層に入った写真も、写真の層へ）=====
function photoToLayer(ps) { for (const p of ps) for (const st of p.strokes) if (st.ph) st.L = "photo"; return ps; }
const _deserialize10 = deserialize;
deserialize = function (d) { return photoToLayer(_deserialize10(d)); };
photoToLayer(pages);
// 選んだものの「層を移す」では、写真は写真の層のまま
setSelLayer = function (L) {
  changeSel(s => s.ph ? copyStroke(s) : copyStroke(s, {L}));
  if (!showL[L]) { showL[L] = true; if (window.showLayers) showLayers(); redraw(); }
};
const _showSelBox10b = showSelBox;
showSelBox = function () {
  _showSelBox10b();
  const n = liveSel().length;
  if (n && sel.every(s => s.ph)) {      // 写真だけのときは「層を移す」を出さない
    $("selBox").querySelectorAll("[data-l]").forEach(b => b.style.display = "none");
    $("selBox").querySelectorAll(".note").forEach(t => { if (t.textContent === "層を移す") t.style.display = "none"; });
  }
};
showLayers(); redraw();
