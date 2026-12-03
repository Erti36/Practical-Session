import { Character } from "../../scr/core/characters/Character";
import { CharacterDataSource } from "../../scr/core/characters/CharacterDataSource";
import { Game } from "../../scr/core/characters/Game";
import { Display } from "../../scr/core/ports/Display";
import { CombatStrategy, RandomCombatStrategy } from "../../scr/core/characters/CombatStrategy";
import { GameObserver } from "../../scr/core/characters/GameObserver";

describe("Game", () => {
  const dataSource: CharacterDataSource = {
    getCharactersData: () => ({
      Warrior: {
        health: 100,
        strength: 10,
        abilities: { Finish: [1000, "", "dmg"] },
      },
    }),
    getItemsData: () => ({}),
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("runs a battle and announces the surviving character", () => {
    jest.spyOn(Math, "random").mockReturnValue(0);
    const display: jest.Mocked<Display> = {
      showMessage: jest.fn(),
      showError: jest.fn(),
      showHeader: jest.fn(),
    };
    const attacker = new Character("Attacker", "Warrior", dataSource);
    const target = new Character("Target", "Warrior", dataSource);
    const game = new Game([attacker, target], dataSource, display);

    game.start();

    expect(target.getCurrentHealth()).toBe(0);
    expect(display.showHeader).toHaveBeenNthCalledWith(1, "ПОЧАТОК БИТВИ");
    expect(display.showHeader).toHaveBeenLastCalledWith("КІНЕЦЬ");
    expect(
      display.showMessage.mock.calls.some(([message]) =>
        message.includes("ПЕРЕМОЖЕЦЬ БИТВИ")
      )
    ).toBe(true);
    expect(display.showError).not.toHaveBeenCalled();
  });

  it("round-trips the game snapshot and rejects an invalid round", () => {
    const display: Display = {
      showMessage: jest.fn(),
      showError: jest.fn(),
      showHeader: jest.fn(),
    };
    const character = new Character("Hero", "Warrior", dataSource);
    const game = new Game([character], dataSource, display);
    const snapshot = game.toSnapshot();

    character.takeDamage(15);
    expect(snapshot.characters[0].currentHealth).toBe(100);
    expect(
      Game.fromSnapshot(snapshot, dataSource, display).toSnapshot()
        .characters[0].currentHealth
    ).toBe(100);
    expect(() =>
      Game.fromSnapshot(
        { round: 0, characters: [] },
        dataSource,
        display
      )
    ).toThrow("Некоректний номер раунду.");
  });

  it("executes a requested turn, records history, and rejects invalid actors", () => {
    const display: Display = {
      showMessage: jest.fn(),
      showError: jest.fn(),
      showHeader: jest.fn(),
    };
    const attacker = new Character("Attacker", "Warrior", dataSource);
    const target = new Character("Target", "Warrior", dataSource);
    const game = new Game([attacker, target], dataSource, display);

    expect(game.performTurn("Attacker", "Target", "Finish")).toContain(
      "завдаючи 100 шкоди"
    );
    expect(game.isFinished()).toBe(true);
    expect(game.getHistory()).toEqual([
      {
        turn: 1,
        attacker: "Attacker",
        target: "Target",
        ability: "Finish",
        result: expect.any(String),
      },
    ]);
    const restoredGame = Game.fromSnapshot(game.toSnapshot(), dataSource, display);
    expect(restoredGame.getHistory()).toEqual(game.getHistory());
    expect(() => game.performTurn("Target", "Attacker", "Finish")).toThrow(
      "Битва вже завершена."
    );
  });

  it("uses the configured combat strategy and notifies subscribed observers", () => {
    const display: Display = {
      showMessage: jest.fn(),
      showError: jest.fn(),
      showHeader: jest.fn(),
    };
    const attacker = new Character("Attacker", "Warrior", dataSource);
    const target = new Character("Target", "Warrior", dataSource);
    const strategy: CombatStrategy = {
      chooseTarget: jest.fn(() => target),
      chooseAbility: jest.fn(() => "Finish"),
    };
    const observer: GameObserver = { update: jest.fn() };
    const game = new Game(
      [attacker, target],
      dataSource,
      display,
      strategy,
      [observer]
    );

    game.start();

    expect(strategy.chooseTarget).toHaveBeenCalledWith(attacker, [target]);
    expect(strategy.chooseAbility).toHaveBeenCalledWith(attacker);
    expect(observer.update).toHaveBeenCalledWith({
      type: "header",
      message: "ПОЧАТОК БИТВИ",
    });
    expect(observer.update).toHaveBeenCalledWith(
      expect.objectContaining({ type: "message", message: expect.stringContaining("ПЕРЕМОЖЕЦЬ БИТВИ") })
    );
    expect(display.showHeader).toHaveBeenCalledWith("ПОЧАТОК БИТВИ");
  });

  it("allows observers to unsubscribe from game events", () => {
    const display: Display = {
      showMessage: jest.fn(),
      showError: jest.fn(),
      showHeader: jest.fn(),
    };
    const observer: GameObserver = { update: jest.fn() };
    const game = new Game(
      [new Character("Hero", "Warrior", dataSource)],
      dataSource,
      display,
      new RandomCombatStrategy()
    );

    game.addObserver(observer);
    game.removeObserver(observer);
    game.start();

    expect(observer.update).not.toHaveBeenCalled();
    expect(display.showHeader).toHaveBeenCalledWith("ПОЧАТОК БИТВИ");
  });
});
