export type AbilityData = [number, string, string];

export interface CharacterClassConfig {
  health: number;
  strength: number;
  resistance?: number;
  abilities: Record<string, AbilityData>;
  description?: string;
  abilityDescriptions?: Record<string, string>;
  graphicUrl?: string;
}

export interface ItemConfig {
  value: number;
  type: "armor" | "strength";
  description?: string;
}

export interface CharacterDataSource {
  getCharactersData(): Readonly<Record<string, CharacterClassConfig>>;
  getItemsData(): Readonly<Record<string, ItemConfig>>;
}
