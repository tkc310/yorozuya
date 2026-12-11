import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { saveFile } from "./save-file";

describe("saveFile", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("ファイル名を付けたリンクを押し、ダウンロードが始まるまで URL を残す", () => {
    vi.useFakeTimers();
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:file");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    saveFile(new Blob(["{}"], { type: "application/json" }), "sheet.json");

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.href).toBe("blob:file");
    expect(link.download).toBe("sheet.json");
    expect(revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revoke).toHaveBeenCalledWith("blob:file");
  });
});
