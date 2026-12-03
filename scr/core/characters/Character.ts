import {
  AbilityData,
  CharacterDataSource,
  CharacterClassConfig,
} from "./CharacterDataSource";

export interface CharacterSnapshot {
  name: string;
  characterClass: string;
  apiId?: string;
  maxHealth: number;
  currentHealth: number;
  strength: number;
  armor: number;
  resistance?: number;
  equippedItems?: string[];
}

export class Character {
  private name: string;
  private characterClass: string;
  private maxHealth: number;
  private currentHealth: number;
  private strength: number;
  private armor: number = 0;
  private resistance: number;
  private abilities: { [key: string]: AbilityData };
  private description: string;
  private abilityDescriptions: Record<string, string>;
  private equippedItems: string[] = [];
  private apiId?: string;
  private dataSource: CharacterDataSource;

  constructor(
    name: string,
    characterClass: string,
    dataSource: CharacterDataSource,
    apiId?: string
  ) {
    this.name = name;
    this.characterClass = characterClass;
    this.dataSource = dataSource;
    this.apiId = apiId;

    const classConfig: CharacterClassConfig | undefined =
      dataSource.getCharactersData()[characterClass];
    if (!classConfig) {
      throw new Error(`Клас персонажа "${characterClass}" не знайдено.`);
    }
    if (
      !Number.isFinite(classConfig.health) ||
      classConfig.health <= 0 ||
      !Number.isFinite(classConfig.strength) ||
      (classConfig.resistance !== undefined &&
        (!Number.isFinite(classConfig.resistance) ||
          classConfig.resistance < 0 ||
          classConfig.resistance > 1))
    ) {
      throw new Error(`Некоректні характеристики класу "${characterClass}".`);
    }

    this.maxHealth = classConfig.health;
    this.currentHealth = classConfig.health;
    this.strength = classConfig.strength;
    this.resistance = classConfig.resistance ?? 0;
    this.abilities = classConfig.abilities;
    this.description = classConfig.description ?? "";
    this.abilityDescriptions = classConfig.abilityDescriptions ?? {};
  }

  public static fromSnapshot(
    snapshot: CharacterSnapshot,
    dataSource: CharacterDataSource
  ): Character {
    const character = new Character(
      snapshot.name,
      snapshot.characterClass,
      dataSource,
      snapshot.apiId
    );

    if (
      !Number.isFinite(snapshot.maxHealth) ||
      snapshot.maxHealth <= 0 ||
      !Number.isFinite(snapshot.currentHealth) ||
      snapshot.currentHealth < 0 ||
      snapshot.currentHealth > snapshot.maxHealth ||
      !Number.isFinite(snapshot.strength) ||
      !Number.isFinite(snapshot.armor) ||
      snapshot.armor < 0 ||
      (snapshot.resistance !== undefined &&
        (!Number.isFinite(snapshot.resistance) ||
          snapshot.resistance < 0 ||
          snapshot.resistance > 1)) ||
      (snapshot.equippedItems !== undefined &&
        (!Array.isArray(snapshot.equippedItems) ||
          !snapshot.equippedItems.every((item) => typeof item === "string")))
    ) {
      throw new Error("Некоректний стан персонажа.");
    }

    character.maxHealth = snapshot.maxHealth;
    character.currentHealth = snapshot.currentHealth;
    character.strength = snapshot.strength;
    character.armor = snapshot.armor;
    character.resistance = snapshot.resistance ?? 0;
    character.equippedItems = snapshot.equippedItems ?? [];
    return character;
  }

  public toSnapshot(): CharacterSnapshot {
    return {
      name: this.name,
      characterClass: this.characterClass,
      apiId: this.apiId,
      maxHealth: this.maxHealth,
      currentHealth: this.currentHealth,
      strength: this.strength,
      armor: this.armor,
      resistance: this.resistance,
      equippedItems: [...this.equippedItems],
    };
  }

  public getName(): string { return this.name; }
  public getCharacterClass(): string { return this.characterClass; }
  public getCurrentHealth(): number { return this.currentHealth; }
  public getArmor(): number { return this.armor; }
  public getResistance(): number { return this.resistance; }
  public getAbilities(): { [key: string]: AbilityData } { return this.abilities; }
  public getAbilityDescriptions(): Readonly<Record<string, string>> {
    return this.abilityDescriptions;
  }
  public getDescription(): string { return this.description; }
  public getGraphicUrl(): string | undefined {
    return this.dataSource.getCharactersData()[this.characterClass]?.graphicUrl;
  }
  public getEquippedItems(): readonly string[] { return this.equippedItems; }
  public isAlive(): boolean { return this.currentHealth > 0; }

  public takeDamage(damage: number): number {
    if (!Number.isFinite(damage) || damage < 0) {
      throw new Error("Шкода має бути невід'ємним числом.");
    }

    const previousHealth = this.currentHealth;
    const effectiveDamage = Math.max(0, damage - this.armor) * (1 - this.resistance);
    this.currentHealth = Math.max(0, this.currentHealth - effectiveDamage);
    return Number((previousHealth - this.currentHealth).toFixed(2));
  }

  public heal(healAmount: number): number {
    if (!Number.isFinite(healAmount) || healAmount < 0) {
      throw new Error("Лікування має бути невід'ємним числом.");
    }
    const previousHealth = this.currentHealth;
    this.currentHealth = Math.min(this.maxHealth, this.currentHealth + healAmount);
    return Number((this.currentHealth - previousHealth).toFixed(2));
  }

  public getInfo(): string {
    const equipment = this.equippedItems.length > 0
      ? ` | Екіпірування: ${this.equippedItems.join(", ")}`
      : "";
    return `Персонаж: ${this.name} [Клас: ${this.characterClass}] | HP: ${this.currentHealth}/${this.maxHealth} | Сила: ${this.strength} | Броня: ${this.armor} | Резист: ${this.resistance * 100}%${equipment}`;
  }

  public useAbility(abilityName: string, target: Character): string {
    const ability = this.abilities[abilityName];
    if (!ability) {
      throw new Error(`Здатність "${abilityName}" не знайдено у класу ${this.characterClass}`);
    }

    const [value, unit, effect] = ability;
    const amount: number = unit === "%" ? this.strength * value : value;

    if (effect === "dmg") {
      const actualDamage = target.takeDamage(amount);
      return `${this.name} використовує "${abilityName}" на ${target.getName()}, завдаючи ${actualDamage} шкоди.`;
    } else if (effect === "hp") {
      const restoredHealth = target.heal(amount);
      return `${this.name} використовує "${abilityName}" на ${target.getName()}, відновлюючи ${restoredHealth} здоров'я.`;
    }
    throw new Error(`Невідомий ефект здібності "${abilityName}".`);
  }
  public equipItem(itemName: string): string {
    const item = this.dataSource.getItemsData()[itemName];
    if (!item) {
      throw new Error(`Предмет "${itemName}" не знайдено.`);
    }

    this.equippedItems.push(itemName);

    if (item.type === "armor") {
      this.armor += item.value;
      return `${this.name} одягає "${itemName}", збільшуючи броню на ${item.value}.`;
    } else if (item.type === "strength") {
      this.strength += item.value;
      return `${this.name} озброюється "${itemName}", збільшуючи силу на ${item.value}.`;
    }
    return "";
  }
}