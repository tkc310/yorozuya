# 作業報告書

月ごとに日々の開始・終了・休憩・作業内容を入力し、稼働日と時間を集計して、xlsx で書き出す画面（`/work-report`）。入力は自動で保存され、読み込み直しても残る。

## Sub-features

- 月のタブ（「1月」〜「12月」）と日ごとの入力欄
- 時刻の書き直し（「930」が「9:30」になる）
- 月の集計（「1月の稼働日」など）
- 「設定」ダイアログ
- 「{n}月分を書き出す（xlsx）」と「{年}年分をまとめて書き出す（xlsx）」

## How to get to it (user POV)

トップの「作業報告書を開く」、または `/work-report` を直接開く。月のタブを選ぶと、その月の日が並ぶ。

## Driving it with Playwright

```js
await page.goto("http://127.0.0.1:46280/work-report");
const january = page.getByRole("tab", { name: "1月", exact: true });
// 画面が操作を受け付けるまでタブが切り替わらないので、切り替わるまで押し直す。
const openJanuary = async () => {
  for (let i = 0; i < 20 && (await january.getAttribute("aria-selected")) !== "true"; i++) {
    await january.click();
    await page.waitForTimeout(250);
  }
};
await openJanuary();
const start = page.getByRole("textbox", { name: "1月5日の開始", exact: true });
await start.fill("930");
await page.getByRole("textbox", { name: "1月5日の終了", exact: true }).fill("18:30");
await page.getByRole("textbox", { name: "1月5日の休憩（分）", exact: true }).fill("60");
await page.getByRole("textbox", { name: "1月5日の作業内容", exact: true }).click();
// ここで start は「9:30」になる。読み込み直しても残る。
await page.reload();
// 読み込み直すと今月に戻るので、1月を開き直す。
await openJanuary();

const [xlsx] = await Promise.all([
  page.waitForEvent("download"),
  page.getByRole("button", { name: "1月分を書き出す（xlsx）" }).click(),
]);
await xlsx.saveAs(`${evidence}/work-report-1.xlsx`);
await page.screenshot({ path: `${evidence}/work-report.png`, fullPage: true });
```

## Gotchas

- 名前は `exact: true` で探す。部分一致だと「11月5日の開始」にも当たる。
- 読み込み直すと、表示は今月に戻る。1月を開き直さないと「1月分を書き出す（xlsx）」が無く、ダウンロードを待ったまま止まる。
- 書き出すファイルの名前は `work-report-<年>-<月>.xlsx`。中身を確かめるなら、表計算ソフトで開いて 5 日の行を見る。
- 「1月分を書き出す（xlsx）」は準備ができるまで押せない（disabled）。
