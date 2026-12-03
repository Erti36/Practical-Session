import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { CharacterPortraitCache } from "../../scr/infra/webapi/CharacterPortraitCache";

describe("CharacterPortraitCache", () => {
  it("downloads a portrait once and reuses the local file on later runs", async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "portrait-cache-"));
    const imageBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    const fetcher = jest.fn(async () => ({
      ok: true,
      status: 200,
      contentType: "image/png",
      arrayBuffer: async () =>
        imageBytes.buffer.slice(
          imageBytes.byteOffset,
          imageBytes.byteOffset + imageBytes.byteLength
        ) as ArrayBuffer,
    }));

    try {
      const firstCache = new CharacterPortraitCache(directory, fetcher);
      const portraitPath = await firstCache.getOrDownload(
        "albedo",
        "https://example.test/characters/albedo/card"
      );

      expect(fs.readFileSync(portraitPath)).toEqual(imageBytes);
      expect(fetcher).toHaveBeenCalledTimes(1);

      const secondCache = new CharacterPortraitCache(directory, async () => {
        throw new Error("Cached portrait unexpectedly requested from network.");
      });
      await expect(
        secondCache.getOrDownload("albedo", "https://example.test/unused")
      ).resolves.toBe(portraitPath);
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });

  it("does not cache failed or non-image responses", async () => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "portrait-cache-"));
    try {
      const failedCache = new CharacterPortraitCache(directory, async () => ({
        ok: false,
        status: 503,
        arrayBuffer: async () => new ArrayBuffer(0),
      }));
      await expect(
        failedCache.getOrDownload("albedo", "https://example.test/card")
      ).rejects.toThrow("HTTP 503");

      const invalidCache = new CharacterPortraitCache(directory, async () => ({
        ok: true,
        status: 200,
        contentType: "application/json",
        arrayBuffer: async () => new ArrayBuffer(1),
      }));
      await expect(
        invalidCache.getOrDownload("albedo", "https://example.test/card")
      ).rejects.toThrow("не зображення");
      expect(fs.readdirSync(directory)).toEqual([]);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
