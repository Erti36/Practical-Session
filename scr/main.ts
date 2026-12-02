import { Presenter } from "./cli/Presenter";
import { CommandsInterpreter as CharactersInterpreter } from "./cli/CharactersCommands";
import { TextCommands } from "./cli/TextCommands";
import { Game } from "./core/characters/Game";
import { Character } from "./core/characters/Character";
import { ConsoleDisplay } from "./infra/display/ConsoleDisplay";
import { GenshinApiClient } from "./infra/webapi/GenshinApiClient";
import { GenshinApiDataSource } from "./infra/webapi/GenshinApiDataSource";
import { DataManager } from "./infra/data/DataManager";
import * as path from "path";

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
      "3. battle (Автоматична битва персонажів)\n" +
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
      (characters) => {
        const game = new Game(characters, apiDataSource, display);
        game.start();
        dataManager.saveGameState(gameFile, game.toSnapshot());
        presenter.output(`Результати битви збережено у '${gameFile}'.`);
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
          return new Character(characterName, characterName, apiDataSource);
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

      presenter.close();
      const game = new Game(characters, apiDataSource, display);
      game.start();
      dataManager.saveGameState(gameFile, game.toSnapshot());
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