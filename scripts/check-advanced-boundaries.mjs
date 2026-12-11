import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skipped = new Set([
  "node_modules",
  "styled-system",
  "dist",
  ".git",
  ".output",
  ".tanstack",
  "coverage",
  "playwright-report",
  "test-results",
  "storybook-static",
  ".site",
  ".site-media-keep",
  "agent-tools",
]);
const extensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".mts"]);
const failures = [];

function rel(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function walk(directory) {
  for (const entry of readdirSync(directory)) {
    if (skipped.has(entry)) {
      continue;
    }
    const full = path.join(directory, entry);
    const info = statSync(full);
    if (info.isDirectory()) {
      walk(full);
      continue;
    }
    if (extensions.has(path.extname(entry))) {
      scan(full);
    }
  }
}

function strip(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
}

function imports(source) {
  const found = [];
  const pattern =
    /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\sfrom\s+)?["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g;
  for (const match of source.matchAll(pattern)) {
    found.push(match[1] ?? match[2] ?? match[3]);
  }
  return found;
}

function fail(filePath, message) {
  failures.push(`${filePath}: ${message}`);
}

function scan(file) {
  const filePath = rel(file);
  if (filePath.startsWith("scripts/")) {
    return;
  }
  const source = strip(readFileSync(file, "utf8"));
  const specs = imports(source);

  // data/yorozuya.db を開けるのは src/server/lib/db.ts だけ
  if (filePath !== "src/server/lib/db.ts" && source.includes("data/yorozuya.db")) {
    fail(filePath, "data/yorozuya.db を開けるのは src/server/lib/db.ts だけです");
  }

  // CREATE TABLE を書かない
  if (/\bCREATE\s+TABLE\b/i.test(source)) {
    fail(filePath, "表を作る SQL は書けません。マイグレーションを使用してください");
  }

  // Valibot のスキーマを置くファイルは <名前>.schema.ts（rules/coding.md）
  if (/-schema(\.test)?\.tsx?$/.test(filePath)) {
    fail(filePath, "スキーマのファイルは <名前>.schema.ts と名付けてください（rules/coding.md）");
  }
  if (
    filePath.startsWith("src/server/features/") &&
    !/\/(commands|queries)\//.test(filePath) &&
    !/\.schema(\.test)?\.ts$/.test(filePath) &&
    /export\s+const\s+\w+Schema\s*=/.test(source)
  ) {
    fail(
      filePath,
      "スキーマを export するファイルは <名前>.schema.ts と名付けてください（rules/coding.md）",
    );
  }

  // src/shared/features は .schema.ts（形）と .service.ts（計算）に分ける（rules/coding.md）
  if (filePath.startsWith("src/shared/features/")) {
    if (!/\.(schema|service)(\.test)?\.ts$/.test(filePath)) {
      fail(
        filePath,
        "src/shared/features のファイルは .schema.ts か .service.ts と名付けてください（rules/coding.md）",
      );
    }
    if (/\.schema\.ts$/.test(filePath) && /^export\s+(async\s+)?function\b/m.test(source)) {
      fail(filePath, "関数は .schema.ts ではなく .service.ts に置いてください（rules/coding.md）");
    }
  }

  // ファイルの保存は src/lib/save-file.ts の saveFile だけが行う。書き出しごとに写した処理のうち 1 つだけ、
  // URL をすぐ捨ててファイル名が落ちる不具合を直さないまま残っていたため。
  if (filePath !== "src/lib/save-file.ts" && /\bURL\.createObjectURL\b/.test(source)) {
    fail(filePath, "ファイルの保存は src/lib/save-file.ts の saveFile を使ってください");
  }

  // insert, update, delete の呼び出しチェック
  const writes = /\.(insert|update|delete)\s*\(/.test(source);
  const usesDrizzle = specs.some(
    (spec) => spec === "drizzle-orm" || spec.startsWith("drizzle-orm/"),
  );
  const writesInPlace =
    /^src\/server\/features\/[^/]+\/repository\.ts$/.test(filePath) ||
    filePath === "src/server/db/seed.ts";

  if (
    writes &&
    !writesInPlace &&
    (filePath.includes("/queries/") ||
      filePath.startsWith("src/server/features/") ||
      (usesDrizzle && !filePath.startsWith("src/server/lib/")))
  ) {
    fail(
      filePath,
      "insert、update、delete は各 feature の repository.ts と seed.ts でのみ使用できます",
    );
  }
}

walk(root);

// タブのアイコンは、アプリ・LP・Storybook とも favicon.ico を使う。SVG の icon を並べるとブラウザが SVG を選び、
// 透過した黒い紋がダークモードのタブで見えなくなったため。
for (const [file, favicon] of [
  ["src/routes/__root.tsx", 'favicon.ico?url"'],
  ["site/index.html", 'rel="icon" href="images/favicon.ico"'],
  [".storybook/main.ts", 'rel="icon" href="./images/favicon.ico"'],
]) {
  const source = readFileSync(path.join(root, file), "utf8");
  if (!source.includes(favicon)) {
    failures.push(`${file}: タブのアイコンに favicon.ico を使う`);
  }
  if (
    /icon\.svg/.test(source) &&
    /rel[=:]\s*"icon"[^\n]*svg|svg[^\n]*rel[=:]\s*"icon"/.test(source)
  ) {
    failures.push(`${file}: タブのアイコンに SVG を並べない（favicon.ico が使われなくなる）`);
  }
}

// 改善ログは表 1 つ。複数の PR が同時に行を足すと、衝突の直し方しだいで表や行が重なるため。
{
  const log = readFileSync(path.join(root, "docs/improvement/log.md"), "utf8").split("\n");
  if (log.filter((line) => line.startsWith("| 日付")).length !== 1) {
    failures.push("docs/improvement/log.md: 表は 1 つにする（見出しの行が重なっている）");
  }
  const rows = log
    .filter((line) => /^\| \d{4}-\d{2}-\d{2} /.test(line))
    .map((line) => line.replace(/\s+/g, " "));
  const duplicated = rows.filter((row, index) => rows.indexOf(row) !== index);
  for (const row of duplicated) {
    failures.push(`docs/improvement/log.md: 同じ行が重なっている（${row.slice(0, 60)}…）`);
  }
}

// ロゴと、ロゴから作る画像（make brand-images）を、それぞれの場所で使っていること。
for (const [file, reference] of [
  ["README.md", 'src="docs/assets/banner.svg"'],
  [".storybook/manager.ts", 'brandImage: "./images/logo.svg"'],
  ["site/index.html", 'og:image" content="https://tkc310.github.io/yorozuya/ogp.png"'],
]) {
  if (!readFileSync(path.join(root, file), "utf8").includes(reference)) {
    failures.push(`${file}: make brand-images で作った画像を参照する（${reference}）`);
  }
}

// LP のヘッダーは、スマートフォンの幅ではリンクをメニューにまとめる。リンクが 2 段に折り返し、押しにくかったため。
for (const [file, reference] of [
  ["site/index.html", 'class="nav-toggle"'],
  ["site/index.html", 'aria-controls="site-nav"'],
  ["site/style.css", ".nav[data-menu] nav {"],
]) {
  if (!readFileSync(path.join(root, file), "utf8").includes(reference)) {
    failures.push(
      `${file}: スマートフォンの幅ではヘッダーのリンクをメニューにまとめる（${reference}）`,
    );
  }
}

// README と CONTRIBUTING の Node.js の版は、.tool-versions のメジャーと揃える。
{
  const node = /^node\s+(\d+)\./m.exec(readFileSync(path.join(root, ".tool-versions"), "utf8"));
  const major = node?.[1];
  if (!major) {
    failures.push(".tool-versions: node の版を書く（例: node 26.13.0）");
  } else {
    const readme = readFileSync(path.join(root, "README.md"), "utf8");
    const contributing = readFileSync(path.join(root, "CONTRIBUTING.md"), "utf8");
    if (!readme.includes(`Node.js ${major}`)) {
      failures.push(`README.md: Node.js の版を ${major} にする（.tool-versions）`);
    }
    if (!new RegExp(`\\|\\s*Node\\.js\\s*\\|\\s*${major}\\s*\\|`).test(contributing)) {
      failures.push(`CONTRIBUTING.md: Node.js の版を ${major} にする（.tool-versions）`);
    }
  }
}

// README の Agent Skills のバッジに書いたスキルの数は、.cursor/skills の数と同じにする。
{
  const skills = readdirSync(path.join(root, ".cursor/skills"), { withFileTypes: true }).filter(
    (entry) => entry.isDirectory(),
  ).length;
  const badge = /badge\/Agent_Skills-(\d+)-/.exec(
    readFileSync(path.join(root, "README.md"), "utf8"),
  );
  if (!badge || Number(badge[1]) !== skills) {
    failures.push(`README.md: Agent Skills のバッジの数を ${skills} にする（.cursor/skills の数）`);
  }
}

// Git フックから呼ぶ make は ARGS= で空にする。make のコマンド行の ARGS が MAKEFLAGS を通して
// フックにまで引き継がれ、`make release-version ARGS=minor` の push で typecheck に minor が渡ったため。
for (const line of readFileSync(path.join(root, "lefthook.yml"), "utf8").split("\n")) {
  const command = /^\s*run:\s*(make\s.*)$/.exec(line)?.[1];
  if (command && !/(^|\s)ARGS=(\s|$)/.test(command)) {
    failures.push(`lefthook.yml: フックの make には ARGS= を付ける（${command.trim()}）`);
  }
}

// 文書が指すファイルは、あるものにする。ファイルを移したあとに AGENTS.md・スキル・CONTRIBUTING.md が
// 古い場所を指したまま残り、エージェントが無いファイルを探すことが繰り返し起きたため。
// 記録と指示書（docs/improvement・docs/decisions・docs/specs）は、書いた時点の場所のままでよい。
{
  const records = ["docs/improvement/", "docs/decisions/", "docs/specs/"];
  const roots = new Set([
    ".claude",
    ".cursor",
    ".github",
    ".storybook",
    "docs",
    "fixtures",
    "oxlint-plugins",
    "rules",
    "scripts",
    "site",
    "src",
    "tests",
  ]);
  // macOS では大文字と小文字を区別せずに見つかるため、名前を 1 段ずつ照らし合わせる。
  const matches = (full) => {
    const parts = path.relative(root, full).split(path.sep).filter(Boolean);
    if (parts[0] === "..") {
      return false;
    }
    let directory = root;
    for (const part of parts) {
      if (!statSync(directory).isDirectory() || !readdirSync(directory).includes(part)) {
        return false;
      }
      directory = path.join(directory, part);
    }
    return true;
  };
  // import の書き方（拡張子なし）で書いたものも、あるものとして扱う。
  const exists = (full) => ["", ".ts", ".tsx", ".js", ".mjs"].some((ext) => matches(full + ext));
  const documents = [];
  const collect = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (skipped.has(entry.name) || entry.isSymbolicLink()) {
        continue;
      }
      if (entry.isDirectory()) {
        collect(full);
      } else if (/\.mdc?$/.test(entry.name) && !records.some((dir) => rel(full).startsWith(dir))) {
        documents.push(full);
      }
    }
  };
  collect(root);
  for (const document of documents) {
    const source = readFileSync(document, "utf8").replace(/```[\s\S]*?```/g, "");
    const missing = new Set();
    for (const [, target] of source.matchAll(/\]\(([^)\s]+)\)/g)) {
      const file = decodeURIComponent(target.split("#")[0]);
      if (file && !/^[a-z]+:/i.test(target)) {
        if (!exists(path.resolve(path.dirname(document), file))) {
          missing.add(target);
        }
      }
    }
    for (const [, code] of source.matchAll(/`([^`\s]+)`/g)) {
      const file = code.replace(/[:#].*$/, "");
      if (roots.has(file.split("/")[0]) && file.includes("/") && !/[<>*{}…]/.test(file)) {
        if (!exists(path.join(root, file))) {
          missing.add(code);
        }
      }
    }
    for (const target of missing) {
      failures.push(
        `${rel(document)}: ${target} がありません。今の場所に書き直すか、文から外してください`,
      );
    }
  }
}

if (failures.length > 0) {
  console.error("Advanced boundary checks failed:\n");
  for (const failure of failures) {
    console.error(`  ${failure}`);
  }
  process.exit(1);
}

console.log("Advanced boundary checks passed");
