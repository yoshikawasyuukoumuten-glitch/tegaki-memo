"use strict";
// 手書きメモ 15段目（試し）：上書き保存 と 別名で保存
// 上書き保存（上の段のボタン）：今までの保存と同じ。同じ日は同じファイルに上書き、別の日は今日の日付の名前にして、前の名前は「不要」へ。
// 別名で保存（ファイル ▾）：現場と新しい名前を選んで、新しいファイルとして入れる。前のファイルはそのまま残す（動かさない）。

$("bSaveAs").onclick = async () => {
  if (busy) return;
  try { await getToken(); } catch (e) { toast(e.message); return; }
  closeDrops();
  const s = await pickSite("別名で保存：どの現場に入れますか");
  if (!s) return;
  const n = cleanName(prompt("新しい名前を入れてください（名前の頭には今日の日付が付きます）\n前のファイルは、そのまま残ります", meta.name ? meta.name + "_2" : ""));
  if (!n) { toast("名前が空なので、別名で保存をやめました"); return; }
  if (s.id !== meta.siteId) {         // 別の現場なら、図面PDF・写真もその現場の メモアプリ フォルダに入れ直す
    for (const sc of Object.values(sources)) { delete sc.driveId; delete sc.driveName; }
  }
  meta = {site: s.name, siteId: s.id, name: n};      // 新しいファイルとして保存（前のファイルの番号を持たない＝前のは動かさない）
  showTitle();
  await $("bSave").onclick();
};

// ===== 印刷（今見せている層を PDF にして、iPad の「共有」→「プリント」へ）=====
// iPad の決まりで、共有の画面はボタンを押したすぐ後でないと開けないので、PDF を作ってから「印刷の画面を開く」をもう一度押してもらう。
$("bPrint").onclick = async () => {
  if (busy) return;
  closeDrops();
  const name = cleanName(meta.base || (meta.name ? ymd() + "_" + meta.name : "") || "手書きメモ") + ".pdf";
  const p = openModal("印刷");
  $("mBody").innerHTML = "<p>印刷する PDF を作っています…</p>";
  let pdf;
  try { pdf = await makePdf(); } catch (e) { $("mBody").innerHTML = `<p>PDF を作れませんでした：${esc(e.message)}</p>`; return; }
  const file = new File([pdf], name, {type: "application/pdf"});
  const url = URL.createObjectURL(file);
  const canShare = navigator.canShare && navigator.canShare({files: [file]});
  $("mBody").innerHTML = `<p>${pages.length}ページの PDF ができました（今見せている層だけが入ります）。</p>` +
    (canShare ? `<button class="it" id="pShare">🖨 印刷の画面を開く<br><small>出てきた画面で「プリント」を押してください</small></button>` : "") +
    `<a class="it" id="pOpen" href="${url}" target="_blank" style="display:block;text-decoration:none;color:#222;border:1px solid #aaa;border-radius:10px;padding:12px;margin:6px 0">📄 PDF を開いて見る<br><small>開いた画面の 共有 → プリント でも印刷できます</small></a>`;
  if ($("pShare")) $("pShare").onclick = async () => {
    try { await navigator.share({files: [file], title: name}); closeModal(null); }
    catch (e) { if (e.name !== "AbortError") toast("印刷の画面を開けませんでした。「PDF を開いて見る」から印刷してください", 6000); }
  };
  await p; setTimeout(() => URL.revokeObjectURL(url), 60000);
};
