import { DataManager } from "../../scr/infra/data/DataManager";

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
});
