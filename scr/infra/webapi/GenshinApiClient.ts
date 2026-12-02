export interface GenshinCharacterAbility {
  name: string;
  description: string;
  unlock: string;
}

export interface GenshinCharacter {
  name: string;
  rarity: number;
  description: string;
  skillTalents: GenshinCharacterAbility[];
}

export interface GenshinWeapon {
  name: string;
  type: string;
  rarity: number;
  baseAttack: number;
  passiveDesc?: string;
}

interface ApiResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export type GenshinFetch = (url: string) => Promise<ApiResponse>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

export class GenshinApiClient {
  private readonly baseUrl: string;
  private readonly fetcher: GenshinFetch;

  constructor(
    baseUrl = "https://genshin.jmp.blue",
    fetcher: GenshinFetch = (url) => fetch(url)
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetcher = fetcher;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async getCharacterIds(): Promise<string[]> {
    return this.getStringList("/characters");
  }

  public async getWeaponIds(): Promise<string[]> {
    return this.getStringList("/weapons");
  }

  public async getCharacter(id: string): Promise<GenshinCharacter> {
    const result = await this.request(`/characters/${encodeURIComponent(id)}`);
    if (
      !isRecord(result) ||
      !isString(result.name) ||
      typeof result.rarity !== "number" ||
      !Number.isInteger(result.rarity) ||
      result.rarity < 1 ||
      result.rarity > 5 ||
      !isString(result.description) ||
      !Array.isArray(result.skillTalents)
    ) {
      throw new Error(`Некоректна відповідь API для персонажа "${id}".`);
    }

    const skillTalents = result.skillTalents.map((ability) => {
      if (
        !isRecord(ability) ||
        !isString(ability.name) ||
        !isString(ability.description) ||
        !isString(ability.unlock)
      ) {
        throw new Error(`Некоректні здібності персонажа "${id}" у відповіді API.`);
      }
      return {
        name: ability.name,
        description: ability.description,
        unlock: ability.unlock,
      };
    });

    return {
      name: result.name,
      rarity: result.rarity,
      description: result.description,
      skillTalents,
    };
  }

  public async getWeapon(id: string): Promise<GenshinWeapon> {
    const result = await this.request(`/weapons/${encodeURIComponent(id)}`);
    if (
      !isRecord(result) ||
      !isString(result.name) ||
      !isString(result.type) ||
      typeof result.rarity !== "number" ||
      !Number.isInteger(result.rarity) ||
      result.rarity < 1 ||
      result.rarity > 5 ||
      typeof result.baseAttack !== "number" ||
      !Number.isFinite(result.baseAttack) ||
      result.baseAttack <= 0 ||
      (result.passiveDesc !== undefined && !isString(result.passiveDesc))
    ) {
      throw new Error(`Некоректна відповідь API для зброї "${id}".`);
    }

    return {
      name: result.name,
      type: result.type,
      rarity: result.rarity,
      baseAttack: result.baseAttack,
      passiveDesc: result.passiveDesc,
    };
  }

  private async getStringList(path: string): Promise<string[]> {
    const result = await this.request(path);
    if (!Array.isArray(result) || !result.every(isString)) {
      throw new Error(`Некоректний список даних у відповіді API (${path}).`);
    }
    return result;
  }

  private async request(path: string): Promise<unknown> {
    const response = await this.fetcher(`${this.baseUrl}${path}`);
    if (!response.ok) {
      throw new Error(`Genshin API повернув HTTP ${response.status} для ${path}.`);
    }
    return response.json();
  }
}
