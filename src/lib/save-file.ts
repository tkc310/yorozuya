// ブラウザにファイルを保存させる。ダウンロードはすべてここを通す（make lint-boundary）。
// リンクを文書に置いてから押し、少し待ってから URL を捨てる。すぐに捨てると、ブラウザがダウンロードを
// 始める前に URL が無くなり、ファイル名が付かないことがある。
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
