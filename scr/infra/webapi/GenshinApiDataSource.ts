import {
  CharacterClassConfig,
  CharacterDataSource,
  ItemConfig,
} from "../../core/characters/CharacterDataSource";
import { GenshinApiClient } from "./GenshinApiClient";
import {
  CharacterPortraitCache,
  PortraitCache,
} from "./CharacterPortraitCache";

const ABILITY_MULTIPLIERS: Readonly<Record<string, number>> = {
  "normal attack": 0.5,
  "elemental skill": 0.75,
  "elemental burst": 1,
};

function getCombatEffect(description: string): "dmg" | "hp" {
  return /\b(?:heal(?:s|ing)?|restor(?:e|es|ing)\s+(?:the\s+)?(?:character'?s\s+)?HP|regenerat(?:e|es|ing)\s+HP)\b/i.test(
    description
  )
    ? "hp"
    : "dmg";
}

function getWeaponBonus(baseAttack: number): number {
  return Math.max(1, Math.min(4, Math.round(baseAttack / 150)));
}

export class GenshinApiDataSource implements CharacterDataSource {
  private readonly api: GenshinApiClient;
  private readonly portraitCache: PortraitCache;
  private readonly apiCharacters: Record<string, CharacterClassConfig> = {};
  private readonly apiWeapons: Record<string, ItemConfig> = {};

  constructor(
    api: GenshinApiClient,
    portraitCache: PortraitCache = new CharacterPortraitCache()
  ) {
    this.api = api;
    this.portraitCache = portraitCache;
  }

  public getCharactersData(): Readonly<Record<string, CharacterClassConfig>> {
    return this.apiCharacters;
  }

  public getItemsData(): Readonly<Record<string, ItemConfig>> {
    return this.apiWeapons;
  }

  public async getCharacterIds(): Promise<string[]> {
    return this.api.getCharacterIds();
  }

  public async getWeaponIds(): Promise<string[]> {
    return this.api.getWeaponIds();
  }

  public async loadCharacter(id: string): Promise<string> {
    const character = await this.api.getCharacter(id);
    const graphicUrl = await this.portraitCache.getOrDownload(
      id,
      `${this.api.getBaseUrl()}/characters/${encodeURIComponent(id)}/card`
    );
    const abilityDescriptions: Record<string, string> = {};
    const abilities: CharacterClassConfig["abilities"] = {};

    for (const talent of character.skillTalents) {
      abilityDescriptions[talent.name] = talent.description;
      const multiplier = ABILITY_MULTIPLIERS[talent.unlock.toLowerCase()];
      if (multiplier !== undefined) {
        abilities[talent.name] = [
          multiplier,
          "%",
          getCombatEffect(talent.description),
        ];
      }
    }

    const fallbackAbilityName = "Звичайна атака";
    if (Object.keys(abilities).length === 0) {
      abilities[fallbackAbilityName] = [0.5, "%", "dmg"];
      abilityDescriptions[fallbackAbilityName] =
        "Здібності персонажа доступні в описі профілю.";
    }

    this.apiCharacters[character.name] = {
      health: 220 + character.rarity * 20,
      strength: 10 + character.rarity * 2,
      abilities,
      description: character.description,
      abilityDescriptions,
      graphicUrl,
    };
    return character.name;
  }

  public async loadWeapon(id: string): Promise<string> {
    const weapon = await this.api.getWeapon(id);
    const description = [
      `${weapon.type}, рідкість: ${weapon.rarity}, базова атака: ${weapon.baseAttack}`,
      weapon.passiveDesc,
    ]
      .filter((part): part is string => Boolean(part))
      .join("\n");
    this.apiWeapons[weapon.name] = {
      value: getWeaponBonus(weapon.baseAttack),
      type: "strength",
      description,
    };
    return weapon.name;
  }
}
