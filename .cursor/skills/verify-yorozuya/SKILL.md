---
name: verify-yorozuya
description: よろずや（スキルシートと作業報告書を作る Web 画面）を実際に起動し、Playwright で画面を操作して、変更が動くことを証拠つきで確かめる。「動くか確かめて」「画面で試して」「スクリーンショットを撮って」と頼まれたとき、画面やサーバ関数を変えた PR を出す前に使う。テスト（make test・make test-e2e）だけでは見えない、利用者から見た動きを確かめるためのもの。
---

# よろずやを動かして確かめる

> **まだ一度も通しで動かしていない下書き。** 最初に使う人は、どれか 1 つの機能を最初から最後まで動かし、食い違った手順をこのファイルと `features/` に直してから、この注記を消す。

機能ごとの行き方・操作・つまずきどころは [`features/README.md`](features/README.md) から辿る。ここには起動と後片付けだけを書く。

## 起動

利用者の本物のデータ（`data/yorozuya.db`）に触らないよう、別の git worktree で起動する。データベースは起動した場所からの相対パスなので、worktree ごとに空のデータベースができ、初回に見本データが入る（`src/server/db/seed.ts`）。

```sh
WT=../yorozuya-verify           # 使い捨ての worktree
EVIDENCE=/tmp/yorozuya-verify-$(date +%Y%m%d-%H%M%S)   # 後片付けで消さない
git worktree add --detach "$WT" HEAD
mkdir -p "$EVIDENCE"
cd "$WT"
make install
make browsers                   # e2e と「PDF をダウンロード」が使う Chromium
make dev > "$EVIDENCE/dev.log" 2>&1 &
echo $! > "$EVIDENCE/dev.pid"
```

`http://127.0.0.1:46280/` を開き、見出し「よろずや」（level 1）が見えたら準備完了。ポートは `vite.config.ts` と `package.json` で 46280 に固定している。

## 起動の前に確かめること（doctor）

- **46280 番を誰かがもう使っていたら、操作しない。** `lsof -nP -iTCP:46280 -sTCP:LISTEN` で何か出たら、それは利用者の開発サーバで、本物のデータを開いている。止めてもらうよう利用者に頼み、勝手に止めない。
- `make test-e2e` も同じ理由で使わない。`playwright.config.ts` は `reuseExistingServer: true` なので、動いている利用者のサーバをそのまま使い、本物のデータを書き換える。
- `make install` が失敗するなら、パッケージの取得先に届いていない。起動できないことをそのまま伝える。

## 操作

worktree の中に使い捨てのスクリプトを置き、worktree の Playwright で動かす。セレクタは役割と名前で選ぶ（`getByRole`）。機能ごとのセレクタは `features/` に書いてある。

```js
// $WT/.verify/drive.mjs（worktree ごと消える）
import { chromium } from "@playwright/test";
const evidence = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ acceptDownloads: true });
await page.goto("http://127.0.0.1:46280/");
await page.getByRole("heading", { name: "よろずや", level: 1 }).waitFor();
// ここに features/ の手順を書く
await page.screenshot({ path: `${evidence}/top.png`, fullPage: true });
await browser.close();
```

```sh
node .verify/drive.mjs "$EVIDENCE"
```

## 証拠

スクリーンショット・ダウンロードしたファイル（PDF・xlsx・JSON・Markdown）・`dev.log` を `$EVIDENCE` に置く。報告では、何を操作して何が見えたかを、ファイル名を添えて書く。開かなかったファイルの中身は「確かめた」と書かない。

## 後片付け

自分で起動したプロセスだけを止め、worktree を消す。`$EVIDENCE` は残す。

```sh
kill "$(cat "$EVIDENCE/dev.pid")"
cd -
git worktree remove --force "$WT"
```

## 手入れ

画面のラベル・ルート・起動の手順を変えた PR では、このスキルと `features/` も直す。
