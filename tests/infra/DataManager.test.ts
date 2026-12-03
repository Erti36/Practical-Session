import { DataManager } from "../../scr/infra/data/DataManager";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

describe("DataManager", () => {
  it("round-trips valid game state", () => {
  const dataManager = new DataManager();
  const state = {
    round: 4,
    characters: [
      {
        name: "Albedo",
        characterClass: "Albedo",
        maxHealth: 320,
        currentHealth: 275,
        strength: 20,
        armor: 5,
        equippedItems: ["Harbinger of Dawn"],
      },
    ],
    turnNumber: 3,
    history: [
      {
        turn: 2,
        attacker: "Albedo",
        target: "Amber",
        ability: "Solar Isotoma",
        result: "Albedo attacks Amber.",
      },
    ],
  };

    expect(
      dataManager.deserializeGameState(dataManager.serializeGameState(state))
    ).toEqual(state);
  });

  it("rejects invalid game state and malformed JSON", () => {
    const dataManager = new DataManager();

    expect(() =>
      dataManager.deserializeGameState('{"round":0,"characters":[]}')
    ).toThrow(/некоректний стан гри/i);
    expect(() =>
      dataManager.deserializeGameState(
        '{"round":1,"characters":[],"history":[{"turn":0}]}'
      )
    ).toThrow(/некоректний стан гри/i);
    expect(() => dataManager.deserializeGameState("{")).toThrow(SyntaxError);
  });

  it("persists game state and the user character roster in files", () => {
    const dataManager = new DataManager();
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), "game-state-"));
    const gameFile = path.join(directory, "game.json");
    const rosterFile = path.join(directory, "characters.json");
    const state = { round: 2, characters: [] };
    const roster = [
      {
        name: "Player",
        characterClass: "Hero",
        maxHealth: 100,
        currentHealth: 75,
        strength: 10,
        armor: 0,
      },
    ];

    try {
      dataManager.saveGameState(gameFile, state);
      dataManager.saveCharacterRoster(rosterFile, roster);

      expect(dataManager.loadGameState(gameFile)).toEqual(state);
      expect(dataManager.loadCharacterRoster(rosterFile)).toEqual(roster);
    } finally {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  });
});
