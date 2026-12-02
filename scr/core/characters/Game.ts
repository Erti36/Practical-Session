import { Character } from "./Character";
import { CharacterDataSource } from "./CharacterDataSource";
import { CharacterSnapshot } from "./Character";
import { Display } from "../ports/Display";
import { CombatStrategy, RandomCombatStrategy } from "./CombatStrategy";
import { DisplayGameObserver, GameEvent, GameObserver } from "./GameObserver";

export interface GameSnapshot {
  round: number;
  characters: CharacterSnapshot[];
}

export class Game {
  private characters: Character[];
  private round: number = 1;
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

    const game = new Game(
      snapshot.characters.map((character) =>
        Character.fromSnapshot(character, dataSource)
      ),
      dataSource,
      display
    );
    game.round = snapshot.round;
    return game;
  }

  // The game is the Memento originator; callers receive detached state, not its live objects.
  public toSnapshot(): GameSnapshot {
    return {
      round: this.round,
      characters: this.characters.map((character) =>
        character.toSnapshot()
      ),
    };
  }

  public start(): void {
    this.publish({ type: "header", message: "ПОЧАТОК БИТВИ" });
    this.characters.forEach((c) =>
      this.publish({ type: "message", message: c.getInfo() })
    );
    this.publish({ type: "message", message: "----------------------------------------\n" });

    while (this.isGameActive()) {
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

  private isGameActive(): boolean {
    return this.characters.filter((c) => c.isAlive()).length > 1;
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

  private publish(event: GameEvent): void {
    this.observers.forEach((observer) => observer.update(event));
  }
}