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
    expect(() => dataManager.deserializeGameState("{")).toThrow(SyntaxError);
  });
});
