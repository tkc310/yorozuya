# トップと行き来

トップ（`/`）から、スキルシートと作業報告書へ移る入り口。どの画面からも、パンくずリストとロゴでトップに戻れる。

## Sub-features

- トップからスキルシート（`/skill-sheet`）を開く
- トップから作業報告書（`/work-report`）を開く
- パンくずリストの「トップ」で戻る
- ロゴ（「よろずや トップへ」）で戻る

## How to get to it (user POV)

`http://127.0.0.1:46280/` を開く。見出し「よろずや」の下に、リンク「スキルシートを開く」と「作業報告書を開く」がある。

## Driving it with Playwright

```js
await page.goto("http://127.0.0.1:46280/");
await page.getByRole("heading", { name: "よろずや", level: 1 }).waitFor();
await page.getByRole("link", { name: "スキルシートを開く" }).click();
await page.waitForURL("**/skill-sheet");
await page.getByRole("heading", { name: "スキルシート", level: 1 }).waitFor();
await page
  .getByRole("navigation", { name: "パンくずリスト" })
  .getByRole("link", { name: "トップ" })
  .click();
await page.waitForURL("http://127.0.0.1:46280/");
await page.getByRole("link", { name: "作業報告書を開く" }).click();
await page.getByRole("heading", { name: "作業報告書", level: 1 }).waitFor();
await page.getByRole("link", { name: "よろずや トップへ" }).click();
```

## Gotchas

- 同じ流れを `tests/seed.spec.ts` も確かめている。ラベルが変わったら両方を直す。
