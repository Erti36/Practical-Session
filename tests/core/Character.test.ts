import { Character } from "../../scr/core/characters/Character";
import { CharacterDataSource } from "../../scr/core/characters/CharacterDataSource";

describe("Character", () => {
  const dataSource: CharacterDataSource = {
    getCharactersData: () => ({
      Warrior: {
        health: 100,
        strength: 10,
        abilities: {
          Strike: [2, "%", "dmg"],
          Heal: [30, "", "hp"],
        },
      },
    }),
    getItemsData: () => ({
      shield: { value: 5, type: "armor" },
      sword: { value: 3, type: "strength" },
    }),
  };

  it("uses abilities and applies damage", () => {
    const attacker = new Character("Attacker", "Warrior", dataSource);
    const target = new Character("Target", "Warrior", dataSource);

    expect(attacker.useAbility("Strike", target)).toContain("завдаючи 20 шкоди");
    expect(target.getCurrentHealth()).toBe(80);
  });

  it("heals without exceeding maximum health", () => {
    const healer = new Character("Healer", "Warrior", dataSource);
    const target = new Character("Target", "Warrior", dataSource);
    target.takeDamage(90);

    expect(healer.useAbility("Heal", target)).toContain("відновлюючи 30 здоров'я");
    expect(target.getCurrentHealth()).toBe(40);

    target.heal(100);
    expect(target.getCurrentHealth()).toBe(100);
  });

  it("equips items and reports alive state", () => {
    const character = new Character("Hero", "Warrior", dataSource);

    expect(character.equipItem("shield")).toContain("збільшуючи броню на 5");
    expect(character.equipItem("sword")).toContain("збільшуючи силу на 3");
    expect(character.getInfo()).toContain("Сила: 13 | Броня: 5");
    expect(character.isAlive()).toBe(true);

    character.takeDamage(200);
    expect(character.getCurrentHealth()).toBe(0);
    expect(character.isAlive()).toBe(false);
  });

  it("uses armor to absorb damage before health", () => {
    const character = new Character("Armored", "Warrior", dataSource);
    character.equipItem("shield");
    character.takeDamage(8);

    expect(character.getCurrentHealth()).toBe(97);
    expect(character.getInfo()).toContain("Броня: 5");
  });

  it("applies flat armor before percentage resistance and keeps armor intact", () => {
    const resistantDataSource: CharacterDataSource = {
      ...dataSource,
      getCharactersData: () => ({
        Warrior: {
          ...dataSource.getCharactersData().Warrior,
          resistance: 0.2,
        },
      }),
    };
    const character = new Character("Armored", "Warrior", resistantDataSource);
    character.equipItem("shield");

    character.takeDamage(20);

    expect(character.getCurrentHealth()).toBe(88);
    expect(character.getArmor()).toBe(5);
    expect(character.getResistance()).toBe(0.2);
  });

  it("rejects negative healing", () => {
    const character = new Character("Hero", "Warrior", dataSource);

    expect(() => character.heal(-1)).toThrow("Лікування має бути невід'ємним числом.");
  });

  it("restores a character from a snapshot", () => {
    const character = new Character("Target", "Warrior", dataSource);
    character.takeDamage(20);

    const restored = Character.fromSnapshot(character.toSnapshot(), dataSource);
    expect(restored.getCurrentHealth()).toBe(80);
    expect(restored.getName()).toBe("Target");
  });

  it("rejects unknown classes, abilities, items, and invalid snapshots", () => {
    expect(() => new Character("Unknown", "Rogue", dataSource)).toThrow(
      'Клас персонажа "Rogue" не знайдено.'
    );

    const character = new Character("Hero", "Warrior", dataSource);
    expect(() => character.useAbility("Unknown", character)).toThrow(
      /не знайдено/
    );
    expect(() => character.equipItem("unknown")).toThrow(/не знайдено/);
    expect(() =>
      Character.fromSnapshot(
        { ...character.toSnapshot(), currentHealth: 101 },
        dataSource
      )
    ).toThrow("Некоректний стан персонажа.");
  });
});
