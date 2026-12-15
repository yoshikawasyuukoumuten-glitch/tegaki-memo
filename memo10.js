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
  const st = {id: nextId++, ord: nextId, L: activeL, base: 0.5, pr: false, ph: id, pts: [[cx - w / 2, cy - h / 2, 0], [cx + w / 2, cy + h / 2, 0]]};
  calcBB(st); strokes.push(st); pushAction({t: "add", s: st});
  // すぐ動かせるように「選ぶ」にして、貼った写真を選んでおく
  setTool("select"); sel = [st]; showSelBox(); redraw();
  toast("写真を貼りました。中を押して動かせます。大きさは上の「小さく・大きく」で変えられます", 6000);
}

$("bPhoto").onclick = () => { closeDrops(); $("fPhoto").value = ""; $("fPhoto").click(); };
$("fPhoto").addEventListener("change", async () => {
  const f = $("fPhoto").files[0]; if (!f) return;
  try { await addPhoto(f); } catch (e) { toast(e.message, 8000); }
});

// ===== 選んだ写真の大きさを変える（左上を動かさない）=====
function scaleSel(k) {
  changeSel(s => {
    const n = copyStroke(s);
    if (s.ph) { const a = s.pts[0], b = s.pts[1]; n.pts = [a.slice(), [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0]]; calcBB(n); }
    return n;
  });
}
const _showSelBox10 = showSelBox;
showSelBox = function () {
  _showSelBox10();
  const ps = liveSel().filter(s => s.ph);
  if (!ps.length) return;
  const box = $("selBox"), onlyPh = ps.length === sel.length;
  const first = box.querySelector(".note");
  if (first && onlyPh) first.textContent = "選んでいる写真：" + ps.length + "枚";
  const span = document.createElement("span");
  span.style.cssText = "display:flex;gap:5px;align-items:center";
  span.innerHTML = `<span class="note">写真の大きさ</span><button id="pSm">小さく</button><button id="pLg">大きく</button>`;
  box.insertBefore(span, first ? first.nextSibling : box.firstChild);
  if (onlyPh) box.querySelectorAll("[data-w],[data-c]").forEach(b => b.style.display = "none");
  box.querySelectorAll(".note").forEach(n => { if (onlyPh && /^(太さ|色|蛍光)$/.test(n.textContent)) n.style.display = "none"; });
  $("pSm").onclick = () => scaleSel(0.8);
  $("pLg").onclick = () => scaleSel(1.25);
};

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
