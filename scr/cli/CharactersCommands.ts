import { Character } from "../core/characters/Character";
import { CharacterTextPresenter } from "../core/characters/CharacterTextPresenter";
import { GenshinApiDataSource } from "../infra/webapi/GenshinApiDataSource";
import { DataManager } from "../infra/data/DataManager";
import * as path from "path";
import { CommandIO } from "./CommandIO";

export class CommandsInterpreter {
  private characters: Map<string, Character> = new Map();
  private presenter: CommandIO;
  private readonly apiDataSource: GenshinApiDataSource;
  private readonly characterTextPresenter = new CharacterTextPresenter();
  private readonly startBattle?: (characters: Character[]) => void | Promise<void>;
  private readonly dataManager = new DataManager();
  private readonly rosterFile = path.join(process.cwd(), "game-state", "characters.json");

  constructor(
    presenter: CommandIO,
    apiDataSource: GenshinApiDataSource,
    startBattle?: (characters: Character[]) => void | Promise<void>
  ) {
    this.presenter = presenter;
    this.apiDataSource = apiDataSource;
    this.startBattle = startBattle;
  }

  public async handleCommand(line: string): Promise<boolean> {
    const parts = line.trim().split(" ");
    const cmd = parts[0];
    const args = parts.slice(1);

    switch (cmd) {
      case "exit":
        return false;
      case "ls":
        this.listCharacters();
        break;
      case "refresh":
      case "characters":
        await this.listRemoteCharacters();
        break;
      case "create":
        await this.createRemoteCharacterInteractive();
        break;
      case "weapons":
        await this.listRemoteWeapons();
        break;
      case "equip":
        await this.equipRemoteWeapon();
        break;
      case "show":
        this.showCharacter(args.length > 0 ? args.join(" ") : undefined);
        break;
      case "battle":
        return this.startSelectedBattle();
        break;
      case "save":
        this.saveRoster();
        break;
      case "load":
        await this.loadRoster();
        break;
      case "help":
        this.printHelp();
        break;
      default:
        this.presenter.output(`Невідома команда: ${cmd}. Введіть 'help'.`);
    }
    return true;
  }

  private listCharacters(): void {
    this.presenter.output("--- Стан персонажів ---");
    for (const [_, char] of this.characters) {
      this.presenter.output(char.getInfo());
    }
  }

  private async createRemoteCharacterInteractive(): Promise<void> {
    const id = await this.presenter.question(
      "Введіть ID персонажа з API (команда characters): "
    );
    if (!id) {
      this.presenter.output("Помилка: ID персонажа не може бути порожнім.");
      return;
    }

    try {
      const characterClass = await this.apiDataSource.loadCharacter(id);
      const character = new Character(
        characterClass,
        characterClass,
        this.apiDataSource,
        id.trim()
      );
      this.characters.set(character.getName(), character);
      this.saveRoster();
      this.presenter.output(`Персонажа '${character.getName()}' успішно створено.`);
      this.presenter.output(this.characterTextPresenter.present(character));
    } catch (error) {
      this.reportApiError(error);
    }
  }

  private async listRemoteCharacters(): Promise<void> {
    try {
      const ids = await this.apiDataSource.getCharacterIds();
      this.presenter.output("--- Персонажі Genshin API ---");
      this.presenter.output(ids.join(", "));
    } catch (error) {
      this.reportApiError(error);
    }
  }

  private async listRemoteWeapons(): Promise<void> {
    try {
      const ids = await this.apiDataSource.getWeaponIds();
      this.presenter.output("--- Зброя Genshin API ---");
      this.presenter.output(ids.join(", "));
    } catch (error) {
      this.reportApiError(error);
    }
  }

  private async equipRemoteWeapon(): Promise<void> {
    const characterName = await this.presenter.question(
      "Введіть ім'я персонажа: "
    );
    const character = this.characters.get(characterName);
    if (!character) {
      this.presenter.output(`Персонажа '${characterName}' не знайдено.`);
      return;
    }

    const weaponId = await this.presenter.question(
      "Введіть ID зброї з API (команда weapons): "
    );
    if (!weaponId) {
      this.presenter.output("Помилка: ID зброї не може бути порожнім.");
      return;
    }

    try {
      const weaponName = await this.apiDataSource.loadWeapon(weaponId);
      this.presenter.output(character.equipItem(weaponName));
      this.presenter.output(this.characterTextPresenter.present(character));
      this.saveRoster();
    } catch (error) {
      this.reportApiError(error);
    }
  }

  private showCharacter(name: string | undefined): void {
    const character = name ? this.characters.get(name) : undefined;
    if (!character) {
      this.presenter.output(
        name ? `Персонажа '${name}' не знайдено.` : "Використання: show <ім'я>"
      );
      return;
    }
    this.presenter.output(this.characterTextPresenter.present(character));
  }

  private async startSelectedBattle(): Promise<boolean> {
    if (!this.startBattle) {
      this.presenter.output("Запуск битви недоступний.");
      return true;
    }

    this.presenter.output(
      `Доступні персонажі: ${Array.from(this.characters.keys()).join(", ")}`
    );
    const selection = await this.presenter.question(
      "Введіть імена щонайменше двох персонажів через кому: "
    );
    const names = selection
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    const selected = names.map((name) => this.characters.get(name));
    if (
      names.length < 2 ||
      selected.some((character) => character === undefined) ||
      new Set(names).size !== names.length
    ) {
      this.presenter.output(
        "Помилка: виберіть щонайменше двох різних персонажів зі списку."
      );
      return true;
    }

    const selectedCharacters = selected.filter(
      (character): character is Character => character !== undefined
    );
    await this.startBattle(selectedCharacters);
    return true;
  }

  private saveRoster(): void {
    try {
      const snapshots = Array.from(this.characters.values()).map((character) =>
        character.toSnapshot()
      );
      this.dataManager.saveCharacterRoster(this.rosterFile, snapshots);
      this.presenter.output(`Збережено персонажів: ${snapshots.length}.`);
    } catch (error) {
      this.presenter.output(
        `Не вдалося зберегти персонажів: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  public async loadRoster(): Promise<void> {
    try {
      const snapshots = this.dataManager.loadCharacterRoster(this.rosterFile);
      this.characters.clear();
      for (const snapshot of snapshots) {
        if (snapshot.apiId) {
          await this.apiDataSource.loadCharacter(snapshot.apiId);
        }
        this.characters.set(
          snapshot.name,
          Character.fromSnapshot(snapshot, this.apiDataSource)
        );
      }
      this.presenter.output(`Завантажено персонажів: ${snapshots.length}.`);
    } catch (error) {
      this.presenter.output(
        `Не вдалося завантажити персонажів: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private reportApiError(error: unknown): void {
    this.presenter.output(
      `Помилка API: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  private printHelp(): void {
    this.presenter.output("Доступні команди для Characters:");
    this.presenter.output("  create             - створити персонажа з Genshin API");
    this.presenter.output("  characters         - список персонажів у Genshin API");
    this.presenter.output("  weapons            - список зброї у Genshin API");
    this.presenter.output("  equip              - екіпірувати персонажа зброєю з API");
    this.presenter.output("  show <ім'я>        - показати структурований профіль персонажа");
    this.presenter.output("  ls                 - переглянути стан створених персонажів");
    this.presenter.output("  battle             - вибрати персонажів і почати битву");
    this.presenter.output("  save               - зберегти створених персонажів");
    this.presenter.output("  load               - завантажити збережених персонажів");
    this.presenter.output("  help               - показати цю довідку");
    this.presenter.output("  exit               - вийти з програми");
  }
}