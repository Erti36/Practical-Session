import { GameSnapshot } from "../../core/characters/Game";
import { CharacterSnapshot } from "../../core/characters/Character";
import * as fs from "fs";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCharacterSnapshot(value: unknown): value is CharacterSnapshot {
  if (!isRecord(value)) return false;
  return (
    typeof value.name === "string" &&
    typeof value.characterClass === "string" &&
    (value.apiId === undefined || typeof value.apiId === "string") &&
    typeof value.maxHealth === "number" &&
    Number.isFinite(value.maxHealth) &&
    value.maxHealth > 0 &&
    typeof value.currentHealth === "number" &&
    Number.isFinite(value.currentHealth) &&
    value.currentHealth >= 0 &&
    value.currentHealth <= value.maxHealth &&
    typeof value.strength === "number" &&
    Number.isFinite(value.strength) &&
    typeof value.armor === "number" &&
    Number.isFinite(value.armor) &&
    value.armor >= 0 &&
    (value.resistance === undefined ||
      (typeof value.resistance === "number" &&
        Number.isFinite(value.resistance) &&
        value.resistance >= 0 &&
        value.resistance <= 1)) &&
    (value.equippedItems === undefined ||
      (Array.isArray(value.equippedItems) &&
        value.equippedItems.every((item) => typeof item === "string")))
  );
}

function isGameSnapshot(value: unknown): value is GameSnapshot {
  return (
    isRecord(value) &&
    typeof value.round === "number" &&
    Number.isInteger(value.round) &&
    value.round >= 1 &&
    Array.isArray(value.characters) &&
    value.characters.every(isCharacterSnapshot) &&
    (value.turnNumber === undefined ||
      (typeof value.turnNumber === "number" &&
        Number.isInteger(value.turnNumber) &&
        value.turnNumber >= 1)) &&
    (value.history === undefined ||
      (Array.isArray(value.history) &&
        value.history.every(
          (action) =>
            isRecord(action) &&
            typeof action.turn === "number" &&
            Number.isInteger(action.turn) &&
            action.turn >= 1 &&
            typeof action.attacker === "string" &&
            typeof action.target === "string" &&
            typeof action.ability === "string" &&
            typeof action.result === "string"
        )))
  );
}

export class DataManager {
  // The caretaker stores and restores Mementos without depending on live game objects.
  public serializeGameState(state: GameSnapshot): string {
    return JSON.stringify(state, null, 2);
  }

  public deserializeGameState(serialized: string): GameSnapshot {
    const state: unknown = JSON.parse(serialized);
    if (!isGameSnapshot(state)) {
      throw new Error("Файл містить некоректний стан гри.");
    }
    return state;
  }

  public saveGameState(filePath: string, state: GameSnapshot): void {
    this.ensureDirectory(filePath);
    fs.writeFileSync(filePath, this.serializeGameState(state), "utf8");
  }

  public loadGameState(filePath: string): GameSnapshot {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Файл стану гри '${filePath}' не знайдено.`);
    }
    return this.deserializeGameState(fs.readFileSync(filePath, "utf8"));
  }

  public saveCharacterRoster(filePath: string, characters: CharacterSnapshot[]): void {
    this.ensureDirectory(filePath);
    fs.writeFileSync(filePath, JSON.stringify(characters, null, 2), "utf8");
  }

  public loadCharacterRoster(filePath: string): CharacterSnapshot[] {
    if (!fs.existsSync(filePath)) {
      return [];
    }
    const value: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!Array.isArray(value) || !value.every(isCharacterSnapshot)) {
      throw new Error("Файл містить некоректний список персонажів.");
    }
    return value;
  }

  private ensureDirectory(filePath: string): void {
    const directory = filePath.substring(0, filePath.lastIndexOf(require("path").sep));
    if (directory) {
      fs.mkdirSync(directory, { recursive: true });
    }
  }
}
