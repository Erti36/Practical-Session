import { Character } from "./Character";
import { CharacterDataSource } from "./CharacterDataSource";
import { CharacterSnapshot } from "./Character";
import { Display } from "../ports/Display";
import { CombatStrategy, RandomCombatStrategy } from "./CombatStrategy";
import { DisplayGameObserver, GameEvent, GameObserver } from "./GameObserver";

function isGameAction(value: unknown): value is GameAction {
  if (typeof value !== "object" || value === null) return false;
  const action = value as Record<string, unknown>;
  return (
    Number.isInteger(action.turn) &&
    typeof action.turn === "number" &&
    action.turn >= 1 &&
    typeof action.attacker === "string" &&
    typeof action.target === "string" &&
    typeof action.ability === "string" &&
    typeof action.result === "string"
  );
}

export interface GameSnapshot {
  round: number;
  characters: CharacterSnapshot[];
  turnNumber?: number;
  history?: GameAction[];
}

export interface GameAction {
  turn: number;
  attacker: string;
  target: string;
  ability: string;
  result: string;
}

export class Game {
  private characters: Character[];
  private round: number = 1;
  private turnNumber: number = 1;
  private history: GameAction[] = [];
  private maxRounds: number = 50;
  private itemKeys: string[];
  private readonly strategy: CombatStrategy;
  private readonly observers = new Set<GameObserver>();

  constructor(
    characters: Character[],
    dataSource: CharacterDataSource,
    display: Display,
    strategy: CombatStrategy = new RandomCombatStrategy(),
    observers: GameObserver[] = []
  ) {
    this.characters = characters;
    this.itemKeys = Object.keys(dataSource.getItemsData());
    this.strategy = strategy;
    this.addObserver(new DisplayGameObserver(display));
    observers.forEach((observer) => this.addObserver(observer));
  }

  public addObserver(observer: GameObserver): void {
    this.observers.add(observer);
  }

  public removeObserver(observer: GameObserver): void {
    this.observers.delete(observer);
  }

  public static fromSnapshot(
    snapshot: GameSnapshot,
    dataSource: CharacterDataSource,
    display: Display
  ): Game {
    if (!Number.isInteger(snapshot.round) || snapshot.round < 1) {
      throw new Error("Некоректний номер раунду.");
    }
    if (
      (snapshot.turnNumber !== undefined &&
        (!Number.isInteger(snapshot.turnNumber) || snapshot.turnNumber < 1)) ||
      (snapshot.history !== undefined &&
        (!Array.isArray(snapshot.history) ||
          !snapshot.history.every(isGameAction)))
    ) {
      throw new Error("Некоректна історія гри.");
    }

    const game = new Game(
      snapshot.characters.map((character) =>
        Character.fromSnapshot(character, dataSource)
      ),
      dataSource,
      display
    );
    game.round = snapshot.round;
    game.turnNumber = snapshot.turnNumber ?? 1;
    game.history = (snapshot.history ?? []).map((action) => ({ ...action }));
    return game;
  }

  // The game is the Memento originator; callers receive detached state, not its live objects.
  public toSnapshot(): GameSnapshot {
    return {
      round: this.round,
      characters: this.characters.map((character) =>
        character.toSnapshot()
      ),
      turnNumber: this.turnNumber,
      history: this.getHistory(),
    };
  }

  public getHistory(): GameAction[] {
    return this.history.map((action) => ({ ...action }));
  }

  public getCharacterNames(): string[] {
    return this.characters.map((character) => character.getName());
  }

  public getAbilityNames(characterName: string): string[] {
    const character = this.findCharacter(characterName);
    return Object.keys(character.getAbilities());
  }

  public getStatus(): string[] {
    return this.characters.map((character) => character.getInfo());
  }

  public isFinished(): boolean {
    return this.characters.filter((character) => character.isAlive()).length <= 1;
  }

  public performTurn(
    attackerName: string,
    targetName: string,
    abilityName: string
  ): string {
    if (this.isFinished()) {
      throw new Error("Битва вже завершена.");
    }

    const attacker = this.findCharacter(attackerName);
    const target = this.findCharacter(targetName);
    if (!attacker.isAlive()) {
      throw new Error(`Персонаж "${attackerName}" вибув з битви.`);
    }
    if (!target.isAlive()) {
      throw new Error(`Персонаж "${targetName}" вибув з битви.`);
    }

    const result = attacker.useAbility(abilityName, target);
    this.recordAction(attacker, target, abilityName, result);
    this.publish({ type: "message", message: result });
    this.publish({ type: "message", message: target.getInfo() });
    if (this.isFinished()) {
      this.announceWinner();
    }
    return result;
  }

  public start(): void {
    this.publish({ type: "header", message: "ПОЧАТОК БИТВИ" });
    this.characters.forEach((c) =>
      this.publish({ type: "message", message: c.getInfo() })
    );
    this.publish({ type: "message", message: "----------------------------------------\n" });

    while (!this.isFinished() && this.round <= this.maxRounds) {
      this.publish({ type: "message", message: `--- РАУНД ${this.round} ---` });
      this.playRound();
      this.round++;

      if (this.round > this.maxRounds) {
        this.publish({ type: "message", message: "Досягнуто ліміт раундів!" });
        break;
      }
    }

    this.announceWinner();
  }

  private playRound(): void {
    for (const attacker of this.characters) {
      if (!attacker.isAlive()) continue;

      const aliveTargets = this.characters.filter((c) => c !== attacker && c.isAlive());
      if (aliveTargets.length === 0) break;

      const target = this.strategy.chooseTarget(attacker, aliveTargets);
      const ability = this.strategy.chooseAbility(attacker);

      if (Math.random() < 0.3 && this.itemKeys.length > 0) {
        const randomItem = this.itemKeys[Math.floor(Math.random() * this.itemKeys.length)];
        try {
          const log = attacker.equipItem(randomItem);
          this.publish({ type: "message", message: log });
        } catch (error) {
          this.publish({
            type: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }

      try {
        const log = attacker.useAbility(ability, target);
        this.recordAction(attacker, target, ability, log);
        this.publish({ type: "message", message: log });
      } catch (error) {
        this.publish({
          type: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      }

      this.publish({ type: "message", message: target.getInfo() });
      this.publish({ type: "message", message: "" });
    }
  }

  private announceWinner(): void {
    const winner = this.characters.find((c) => c.isAlive());
    this.publish({ type: "header", message: "РЕЗУЛЬТАТИ БИТВИ" });
    if (winner) {
      this.publish({
        type: "message",
        message: `🏆 ПЕРЕМОЖЕЦЬ БИТВИ! 🏆\n${winner.getInfo()}`,
      });
    } else {
      this.publish({ type: "message", message: "Нічия! Всі загинули." });
    }
    this.publish({ type: "header", message: "КІНЕЦЬ" });
  }

  private recordAction(
    attacker: Character,
    target: Character,
    ability: string,
    result: string
  ): void {
    this.history.push({
      turn: this.turnNumber,
      attacker: attacker.getName(),
      target: target.getName(),
      ability,
      result,
    });
    this.turnNumber++;
  }

  private findCharacter(name: string): Character {
    const character = this.characters.find((candidate) => candidate.getName() === name);
    if (!character) {
      throw new Error(`Персонажа "${name}" не знайдено у битві.`);
    }
    return character;
  }

  private publish(event: GameEvent): void {
    this.observers.forEach((observer) => observer.update(event));
  }
}