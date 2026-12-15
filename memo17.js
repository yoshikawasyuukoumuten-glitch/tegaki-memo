"use strict";
// 手書きメモ 17段目（試し）：メール・LINE で PDF を送る
// 送るページを選んで PDF を作り、iPad の「共有」の画面を開く。メール・LINE などを選ぶのも、送るのも、信明さんが自分でする（アプリは勝手に送らない）。

async function pdfOfPages(idx) {           // 選んだページだけの PDF
  stashPage();
  const all = pages, keepPi = pi;
  pages = idx.map(i => all[i]); pi = -1;    // pi を外しておく（作る途中で今のページを書きかえないように）
  try { return await makePdf(); } finally { pages = all; pi = keepPi; }
}
$("bSend").onclick = async () => {
  if (busy) return;
  closeDrops(); stashPage();
  const base = cleanName(meta.base || (meta.name ? ymd() + "_" + meta.name : "") || "手書きメモ");
  const p = openModal("メール・LINE で送る");
  const one = pages.length === 1;
  $("mBody").innerHTML =
    `<div class="lbl">送るページ</div>` +
    (one ? `<p>1ページです。</p>` :
      `<div style="display:flex;gap:6px;margin-bottom:6px"><button id="sAll">全部</button><button id="sNow">今のページだけ</button><button id="sNone">全部はずす</button></div>` +
      `<div id="sPages" style="display:flex;flex-wrap:wrap;gap:6px">` +
      pages.map((_, i) => `<label style="display:flex;align-items:center;gap:4px;border:1px solid #aaa;border-radius:8px;padding:6px 10px;font-size:16px"><input type="checkbox" data-pg="${i}" checked style="width:22px;height:22px">${i + 1}${i === pi ? "（今）" : ""}</label>`).join("") + `</div>`) +
    `<div class="lbl">ファイルの名前（変えられます。最後の .pdf は自動で付きます）</div>` +
    `<input id="sName" type="text" value="${esc(base)}" style="width:100%;box-sizing:border-box;font-size:18px;height:46px;border:1px solid #aaa;border-radius:10px;padding:0 10px">` +
    `<p style="font-size:13px;color:#666">今見せている層だけが入ります。</p>` +
    `<button class="it" id="sMake">📄 PDF を作る</button><div id="sOut"></div>`;
  const boxes = () => [...$("mBody").querySelectorAll("[data-pg]")];
  if (!one) {
    $("sAll").onclick = () => boxes().forEach(b => b.checked = true);
    $("sNone").onclick = () => boxes().forEach(b => b.checked = false);
    $("sNow").onclick = () => boxes().forEach(b => b.checked = Number(b.dataset.pg) === pi);
  }
  $("sMake").onclick = async () => {
    const idx = one ? [0] : boxes().filter(b => b.checked).map(b => Number(b.dataset.pg));
    if (!idx.length) { toast("送るページを選んでください"); return; }
    $("sOut").innerHTML = "<p>PDF を作っています…</p>";
    let pdf;
    try { pdf = await pdfOfPages(idx); } catch (e) { $("sOut").innerHTML = `<p>PDF を作れませんでした：${esc(e.message)}</p>`; return; }
    const typed = cleanName(($("sName").value || "").replace(/\.pdf$/i, "").trim());
    const name = (typed && typed !== base ? typed : base + (idx.length < pages.length ? "_" + (idx.length === 1 ? "p" + (idx[0] + 1) : idx.length + "ページ") : "")) + ".pdf";
    const file = new File([pdf], name, {type: "application/pdf"});
    const can = navigator.canShare && navigator.canShare({files: [file]});
    $("sOut").innerHTML = `<p>${esc(name)}（${idx.length}ページ）ができました。名前を変えたいときは、上で直して「PDF を作る」をもう一度押してください。</p>` +
      (can ? `<button class="it" id="sShare">✉ 送る（メール・LINE を選ぶ）<br><small>出てきた画面で メール か LINE を押して、相手を選んで送ってください</small></button>`
           : `<p>この機械では共有の画面が使えません。iPad で使ってください。</p>`);
    if ($("sShare")) $("sShare").onclick = async () => {
      try { await navigator.share({files: [file], title: name}); closeModal(null); toast("共有の画面を閉じました（送ったかどうかは、メール・LINE の方で確かめてください）", 5000); }
      catch (e) { if (e.name !== "AbortError") toast("共有の画面を開けませんでした：" + e.message, 6000); }
    };
  };
  await p;
};
