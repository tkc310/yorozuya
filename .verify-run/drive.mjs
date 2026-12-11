import { chromium } from "@playwright/test";
const evidence = process.argv[2];
const browser = await chromium.launch();
const results = [];
{ const page = await browser.newPage({ acceptDownloads: true });
  try {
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

    results.push(["top.md", "ok"]);
  } catch (e) { results.push(["top.md", "NG: " + String(e).split("\n")[0]]); await page.screenshot({ path: `${evidence}/FAILED-top.md.png`, fullPage: true }).catch(() => {}); }
  await page.close(); }
{ const page = await browser.newPage({ acceptDownloads: true });
  try {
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

    results.push(["skill-sheet.md", "ok"]);
  } catch (e) { results.push(["skill-sheet.md", "NG: " + String(e).split("\n")[0]]); await page.screenshot({ path: `${evidence}/FAILED-skill-sheet.md.png`, fullPage: true }).catch(() => {}); }
  await page.close(); }
{ const page = await browser.newPage({ acceptDownloads: true });
  try {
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

    results.push(["work-report.md", "ok"]);
  } catch (e) { results.push(["work-report.md", "NG: " + String(e).split("\n")[0]]); await page.screenshot({ path: `${evidence}/FAILED-work-report.md.png`, fullPage: true }).catch(() => {}); }
  await page.close(); }
await browser.close();
console.log(JSON.stringify(results, null, 1));
const fs_ = await import("node:fs"); console.log(fs_.readdirSync(evidence).join("\n"));
if (results.some(([, r]) => r !== "ok")) process.exit(1);