import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";

// vite-plus を上げるときは `vp migrate` で core の別名を揃える。
// 別名が古いと `vp dev` と `vp build` が止まり、E2E と macOS アプリのビルドが失敗する。
describe("vite-plus の core", () => {
  it("宣言した別名と、入っている vite の版が一致する", () => {
    const plus = JSON.parse(readFileSync("node_modules/vite-plus/package.json", "utf8")) as {
      dependencies: { vite: string };
    };
    const vite = JSON.parse(readFileSync("node_modules/vite/package.json", "utf8")) as {
      name: string;
      version: string;
    };
    const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
      devDependencies: { vite: string };
    };
    const workspace = readFileSync("pnpm-workspace.yaml", "utf8");
    const catalog = /^ {2}vite: (.+)$/m.exec(workspace)?.[1];
    const expected = plus.dependencies.vite;

    expect(expected).toMatch(/^npm:@voidzero-dev\/vite-plus-core@\d+\.\d+\.\d+$/);
    if (pkg.devDependencies.vite === "catalog:") {
      expect(catalog).toBe(expected);
    } else {
      expect(pkg.devDependencies.vite).toBe(expected);
    }
    expect(vite.name).toBe("@voidzero-dev/vite-plus-core");
    expect(vite.version).toBe(expected.slice("npm:@voidzero-dev/vite-plus-core@".length));
  });
});
