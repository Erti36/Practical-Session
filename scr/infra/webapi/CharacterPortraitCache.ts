import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";

export interface PortraitResponse {
  ok: boolean;
  status: number;
  contentType?: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export type PortraitFetcher = (url: string) => Promise<PortraitResponse>;

export interface PortraitCache {
  getOrDownload(id: string, imageUrl: string): Promise<string>;
}

export class CharacterPortraitCache implements PortraitCache {
  private readonly directory: string;
  private readonly fetcher: PortraitFetcher;

  constructor(
    directory = path.join(process.cwd(), "game-state", "portraits"),
    fetcher: PortraitFetcher = async (url) => {
      const response = await fetch(url);
      return {
        ok: response.ok,
        status: response.status,
        contentType: response.headers.get("content-type") ?? undefined,
        arrayBuffer: () => response.arrayBuffer(),
      };
    }
  ) {
    this.directory = directory;
    this.fetcher = fetcher;
  }

  public async getOrDownload(id: string, imageUrl: string): Promise<string> {
    const fileName = `${crypto.createHash("sha256").update(id).digest("hex")}.image`;
    const filePath = path.join(this.directory, fileName);
    if (fs.existsSync(filePath)) {
      return filePath;
    }

    const response = await this.fetcher(imageUrl);
    if (!response.ok) {
      throw new Error(`Не вдалося завантажити портрет персонажа "${id}": HTTP ${response.status}.`);
    }
    if (
      response.contentType &&
      !response.contentType.toLowerCase().startsWith("image/")
    ) {
      throw new Error(`Сервер повернув не зображення для портрета персонажа "${id}".`);
    }

    const image = Buffer.from(await response.arrayBuffer());
    if (image.length === 0) {
      throw new Error(`Сервер повернув порожній портрет персонажа "${id}".`);
    }

    fs.mkdirSync(this.directory, { recursive: true });
    fs.writeFileSync(filePath, image);
    return filePath;
  }
}
