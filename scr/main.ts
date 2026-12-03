import { Presenter } from "./cli/Presenter";
import { CommandsInterpreter as CharactersInterpreter } from "./cli/CharactersCommands";
import { TextCommands } from "./cli/TextCommands";
import { Game } from "./core/characters/Game";
import { Character } from "./core/characters/Character";
import { ConsoleDisplay } from "./infra/display/ConsoleDisplay";
import { GenshinApiClient } from "./infra/webapi/GenshinApiClient";
import { GenshinApiDataSource } from "./infra/webapi/GenshinApiDataSource";
import { DataManager } from "./infra/data/DataManager";
import { CommandIO } from "./cli/CommandIO";
import * as path from "path";
import * as fs from "fs";

async function restoreGame(
  gameFile: string,
  dataManager: DataManager,
  dataSource: GenshinApiDataSource,
  display: ConsoleDisplay
): Promise<Game> {
  const snapshot = dataManager.loadGameState(gameFile);
  for (const character of snapshot.characters) {
    if (character.apiId) {
      await dataSource.loadCharacter(character.apiId);
    }
  }
  return Game.fromSnapshot(snapshot, dataSource, display);
}

async function runTurnBasedBattle(
  initialGame: Game,
  io: CommandIO,
  dataManager: DataManager,
  dataSource: GenshinApiDataSource,
  display: ConsoleDisplay,
  gameFile: string
): Promise<void> {
  let game = initialGame;
  io.output("Покроковий бій. Введіть 'help' для перегляду команд.");

  while (true) {
    const command = (await io.question("battle> ")).trim().toLowerCase();
    if (command === "exit") {
      return;
    }
    if (command === "help") {
      io.output("Команди: turn, status, history, save, load, help, exit.");
      io.output("turn виконує одну дію; персонаж, ціль і здібність вводяться окремо.");
      continue;
    }
    if (command === "status") {
      game.getStatus().forEach((status) => io.output(status));
      continue;
    }
    if (command === "history") {
      const history = game.getHistory();
      if (history.length === 0) {
        io.output("Історія бою порожня.");
      } else {
        history.forEach((action) =>
          io.output(`Хід ${action.turn}: ${action.result}`)
        );
      }
      continue;
    }
    if (command === "save") {
      try {
        dataManager.saveGameState(gameFile, game.toSnapshot());
        io.output(`Стан гри збережено у '${gameFile}'.`);
      } catch (error) {
        io.output(`Не вдалося зберегти гру: ${error instanceof Error ? error.message : String(error)}`);
      }
      continue;
    }
    if (command === "load") {
      try {
        game = await restoreGame(gameFile, dataManager, dataSource, display);
        io.output(`Стан гри завантажено з '${gameFile}'.`);
      } catch (error) {
        io.output(`Не вдалося завантажити гру: ${error instanceof Error ? error.message : String(error)}`);
      }
      continue;
    }
    if (command === "turn") {
      if (game.isFinished()) {
        io.output("Битва завершена.");
        continue;
      }

      const names = game.getCharacterNames();
      io.output(`Персонажі: ${names.join(", ")}`);
      const attacker = await io.question("Хто виконує хід? ");
      const target = await io.question("Ціль? ");
      try {
        const abilities = game.getAbilityNames(attacker);
        io.output(`Здібності ${attacker}: ${abilities.join(", ")}`);
        const ability = await io.question("Здібність? ");
        game.performTurn(attacker, target, ability);
      } catch (error) {
        io.output(`Не вдалося виконати хід: ${error instanceof Error ? error.message : String(error)}`);
        continue;
      }
      try {
        dataManager.saveGameState(gameFile, game.toSnapshot());
      } catch (error) {
        io.output(`Хід виконано, але зберегти гру не вдалося: ${error instanceof Error ? error.message : String(error)}`);
      }
      continue;
    }
    io.output("Невідома команда. Введіть 'help'.");
  }
}

async function main() {
  const args = process.argv.slice(2);
  let mode = "";

  const display = new ConsoleDisplay();
  const presenter = new Presenter(display);
  const dataManager = new DataManager();
  const gameFile = path.join(process.cwd(), "game-state", "game.json");

  if (args.includes("--text")) {
    mode = "text";
  } else if (args.includes("--chars")) {
    mode = "chars";
  } else if (args.includes("--battle")) {
    mode = "battle";
  } else {
    mode = await presenter.question(
      "Оберіть режим роботи програми:\n" +
      "1. text (Текстовий редактор)\n" +
      "2. chars (Персонажі та CLI)\n" +
      "3. battle (Покрокова битва персонажів)\n" +
      "Введіть [text/chars/battle]: "
    );
    mode = mode.toLowerCase();
  }

  if (mode === "text" || mode === "1") {
    presenter.output("=== Режим текстового редактора активовано ===");
    presenter.output("Введіть 'help' для перегляду команд.");

    const textInterpreter = new TextCommands(presenter);

    while (true) {
      const line = await presenter.question("text> ");
      const continueRunning = await textInterpreter.handleCommand(line);
      if (!continueRunning) {
        presenter.close();
        break;
      }
    }
  } 
  else if (mode === "chars" || mode === "2") {
    presenter.output("=== Режим управління персонажами (Characters) активовано ===");
    presenter.output("Введіть 'help' для перегляду доступних команд.");

    const apiDataSource = new GenshinApiDataSource(new GenshinApiClient());
    const charsInterpreter = new CharactersInterpreter(
      presenter,
      apiDataSource,
      async (characters) => {
        const game = new Game(characters, apiDataSource, display);
        await runTurnBasedBattle(
          game,
          presenter,
          dataManager,
          apiDataSource,
          display,
          gameFile
        );
      }
    );
    await charsInterpreter.loadRoster();

    while (true) {
      const line = await presenter.question("chars> ");
      const continueRunning = await charsInterpreter.handleCommand(line);
      if (!continueRunning) {
        presenter.close();
        break;
      }
    }
  } 
  else if (mode === "battle" || mode === "3") {
    const apiDataSource = new GenshinApiDataSource(new GenshinApiClient());
    try {
      let game: Game | undefined;
      if (fs.existsSync(gameFile)) {
        const resume = await presenter.question(
          "Знайдено останнє збереження. Продовжити гру? (y/n): "
        );
        if (resume.trim().toLowerCase() === "y") {
          game = await restoreGame(
            gameFile,
            dataManager,
            apiDataSource,
            display
          );
          presenter.output("Останнє збереження гри відновлено.");
        }
      }

      if (!game) {
        const availableIds = await apiDataSource.getCharacterIds();
        presenter.output(`Персонажі в Genshin API: ${availableIds.join(", ")}`);
        const selection = await presenter.question(
          "Виберіть щонайменше двох персонажів (ID через кому): "
        );
        const ids = selection
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean);

        if (ids.length < 2 || new Set(ids).size !== ids.length) {
          presenter.output("Помилка: потрібні ID щонайменше двох різних персонажів.");
          presenter.close();
          return;
        }

        const characters = await Promise.all(
          ids.map(async (id) => {
            const characterName = await apiDataSource.loadCharacter(id);
            return new Character(characterName, characterName, apiDataSource, id);
          })
        );

        const weaponIds = await apiDataSource.getWeaponIds();
        presenter.output(`Зброя в Genshin API: ${weaponIds.join(", ")}`);
        for (const character of characters) {
          const weaponId = await presenter.question(
            `Зброя для ${character.getName()} (ID, Enter щоб пропустити): `
          );
          if (!weaponId.trim()) {
            continue;
          }

          const selectedWeaponId = weaponId.trim();
          if (!weaponIds.includes(selectedWeaponId)) {
            presenter.output(`Зброю з ID '${selectedWeaponId}' не знайдено у списку.`);
            continue;
          }

          const weaponName = await apiDataSource.loadWeapon(selectedWeaponId);
          presenter.output(character.equipItem(weaponName));
        }

        game = new Game(characters, apiDataSource, display);
      }

      await runTurnBasedBattle(
        game,
        presenter,
        dataManager,
        apiDataSource,
        display,
        gameFile
      );
      presenter.close();
    } catch (error) {
      presenter.output(
        `Не вдалося підготувати битву: ${error instanceof Error ? error.message : String(error)}`
      );
      presenter.close();
    }
  } 
  else {
    presenter.output("Невідомий режим. Завершення роботи.");
    presenter.close();
  }
}

main();