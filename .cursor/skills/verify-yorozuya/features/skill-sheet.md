# スキルシート

経歴を入力し、右のプレビューで紙面を確かめ、PDF・Markdown・JSON で書き出す画面（`/skill-sheet`）。入力は自動で保存され、読み込み直しても残る。

## Sub-features

- 入力欄（氏名など）とプレビュー（`[data-paper]` が 1 枚ずつの紙）
- 「印刷 / PDF 保存」: ブラウザの印刷画面を開く（`/skill-sheet/print`）
- 「PDF をダウンロード」: サーバの Chromium で PDF を作る（`src/server/lib/pdf.ts`）
- 「Markdownで書き出す」: ダイアログを開き、「.md をダウンロード」または「Markdownをコピー」
- 「JSONを書き出す」と「JSONを読み込む」（読み込みは確認してから置き換える）
- 「インポート用のプロンプトを作る」: 生成 AI に渡す文を作るダイアログ

## How to get to it (user POV)

トップの「スキルシートを開く」、または `/skill-sheet` を直接開く。ボタンは入力欄の上に並んでいる。

## Driving it with Playwright

```js
await page.goto("http://127.0.0.1:46280/skill-sheet");
await page.getByRole("textbox", { name: "氏名" }).waitFor();
await page.locator("[data-paper]").first().waitFor();
const papers = await page.locator("[data-paper]").count();

const [pdf] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: "PDF をダウンロード" }).click(),
]);
await pdf.saveAs(`${evidence}/skill-sheet.pdf`);

await page.getByRole("button", { name: "Markdownで書き出す" }).click();
const [md] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: ".md をダウンロード" }).click(),
]);
await md.saveAs(`${evidence}/skill-sheet.md`);
await page.keyboard.press("Escape");

const [json] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: "JSONを書き出す" }).click(),
]);
await json.saveAs(`${evidence}/skill-sheet.json`);
await page.screenshot({ path: `${evidence}/skill-sheet.png`, fullPage: true });
```

PDF は `%PDF-` で始まり、`/Type /Page` の数がプレビューの紙の数（`papers`）と同じで、A4（MediaBox 595×842）になる。確かめ方は `tests/pdf.spec.ts` と同じ。

## Gotchas

- 「PDF をダウンロード」は `make browsers` で入れた Chromium を使う。入れていないと失敗する。作っている間は「PDF を作成中…」に変わる。
- 「印刷 / PDF 保存」は OS の印刷画面を開くので、自動では最後まで進めない。紙面の確認は `/skill-sheet/print` を開いてスクリーンショットを撮る。
- 「JSONを読み込む」は隠したファイル入力（「読み込む JSON ファイル」）を使う。`setInputFiles` で渡す。
