import { app, BrowserWindow, ipcMain } from "electron";
import * as fs from "fs";
import * as path from "path";
import { Character } from "../scr/core/characters/Character";
import { Game, GameSnapshot } from "../scr/core/characters/Game";
import { Display } from "../scr/core/ports/Display";
import { DataManager } from "../scr/infra/data/DataManager";
import { CharacterPortraitCache } from "../scr/infra/webapi/CharacterPortraitCache";
import { GenshinApiClient } from "../scr/infra/webapi/GenshinApiClient";
import { GenshinApiDataSource } from "../scr/infra/webapi/GenshinApiDataSource";

interface CharacterCard {
  id: string;
  name: string;
  description: string;
  abilities: Array<{ name: string; description: string }>;
  portraitUrl: string;
  error?: string;
}

const dataManager = new DataManager();
const appDirectory = app.getAppPath();
const appDataDirectory = app.isPackaged
  ? app.getPath("userData")
  : process.cwd();
const dataSource = new GenshinApiDataSource(
  new GenshinApiClient(),
  new CharacterPortraitCache(
    path.join(appDataDirectory, "game-state", "portraits")
  )
);
const charactersById = new Map<string, Character>();
const gameFile = path.join(appDataDirectory, "game-state", "game.json");
let window: BrowserWindow | undefined;
let currentGame: Game | undefined;

const gameDisplay: Display = {
  showMessage: (message) => sendGameEvent({ type: "message", message }),
  showError: (message) => sendGameEvent({ type: "error", message }),
  showHeader: (message) => sendGameEvent({ type: "header", message }),
};

function sendGameEvent(event: { type: string; message: string }): void {
  window?.webContents.send("game:event", event);
}

function createWindow(): void {
  window = new BrowserWindow({
    width: 1240,
    height: 860,
    minWidth: 820,
    minHeight: 620,
    backgroundColor: "#11131a",
    webPreferences: {
      preload: path.join(appDirectory, "desktop", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  void window.loadFile(path.join(appDirectory, "desktop", "index.html"));
  window.on("closed", () => {
    window = undefined;
  });
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${label} має бути непорожнім текстом.`);
  }
  return value.trim();
}

function getPortraitDataUrl(filePath: string): string {
  const image = fs.readFileSync(filePath);
  let mimeType: string | undefined;
  if (image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    mimeType = "image/png";
  } else if (image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) {
    mimeType = "image/jpeg";
  } else if (image.subarray(0, 3).toString() === "GIF") {
    mimeType = "image/gif";
  } else if (
    image.subarray(0, 4).toString() === "RIFF" &&
    image.subarray(8, 12).toString() === "WEBP"
  ) {
    mimeType = "image/webp";
  } else if (image.subarray(4, 12).toString().includes("ftypavif")) {
    mimeType = "image/avif";
  } else if (/^\s*(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(image.toString("utf8", 0, 512))) {
    mimeType = "image/svg+xml";
  }
  if (!mimeType) {
    throw new Error("Сервер повернув портрет у непідтримуваному форматі.");
  }
  return `data:${mimeType};base64,${image.toString("base64")}`;
}

function getCurrentGame(): Game {
  if (!currentGame) {
    throw new Error("Спочатку створіть нову гру або завантажте збереження.");
  }
  return currentGame;
}

async function loadCharacterCard(id: string): Promise<CharacterCard> {
  try {
    const name = await dataSource.loadCharacter(id);
    const character = new Character(name, name, dataSource, id);
    charactersById.set(id, character);
    const profile = dataSource.getCharactersData()[name];
    return {
      id,
      name,
      description: profile.description ?? "",
      abilities: Object.entries(profile.abilityDescriptions ?? {}).map(
        ([abilityName, description]) => ({
          name: abilityName,
          description,
        })
      ),
      portraitUrl: profile.graphicUrl
        ? getPortraitDataUrl(profile.graphicUrl)
        : "",
    };
  } catch (error) {
    return {
      id,
      name: id,
      description: "",
      abilities: [],
      portraitUrl: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

ipcMain.handle("catalog:load", async () => {
  const ids = await dataSource.getCharacterIds();
  const cards: CharacterCard[] = new Array(ids.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(4, ids.length) }, async () => {
    while (nextIndex < ids.length) {
      const index = nextIndex++;
      cards[index] = await loadCharacterCard(ids[index]);
      window?.webContents.send("catalog:progress", {
        complete: index + 1,
        total: ids.length,
      });
    }
  });
  await Promise.all(workers);
  return cards;
});

ipcMain.handle("game:start", (_event, ids: unknown) => {
  if (
    !Array.isArray(ids) ||
    ids.length < 2 ||
    !ids.every((id) => typeof id === "string") ||
    new Set(ids).size !== ids.length
  ) {
    throw new Error("Для початку битви виберіть щонайменше двох різних персонажів.");
  }
  const characters = ids.map((id: string) => {
    const loadedCharacter = charactersById.get(id);
    if (!loadedCharacter) {
      throw new Error(`Персонаж "${id}" ще не завантажений.`);
    }
    return new Character(
      loadedCharacter.getName(),
      loadedCharacter.getCharacterClass(),
      dataSource,
      id
    );
  });
  currentGame = new Game(characters, dataSource, gameDisplay);
  sendGameEvent({ type: "header", message: "НОВА ПОКРОКОВА БИТВА" });
  currentGame.getStatus().forEach((message) =>
    sendGameEvent({ type: "message", message })
  );
  return getGameState();
});

ipcMain.handle("game:state", () => getGameState());

ipcMain.handle("game:turn", (_event, input: unknown) => {
  if (typeof input !== "object" || input === null) {
    throw new Error("Параметри ходу не задані.");
  }
  const values = input as Record<string, unknown>;
  const game = getCurrentGame();
  game.performTurn(
    requireString(values.attacker, "Персонаж"),
    requireString(values.target, "Ціль"),
    requireString(values.ability, "Здібність")
  );
  saveCurrentGame();
  return getGameState();
});

ipcMain.handle("game:save", () => {
  saveCurrentGame();
  return "Гру збережено.";
});

ipcMain.handle("game:load", async () => {
  if (!fs.existsSync(gameFile)) {
    throw new Error("Файл збереження гри не знайдено.");
  }
  const snapshot = dataManager.loadGameState(gameFile);
  for (const character of snapshot.characters) {
    if (!character.apiId) {
      throw new Error(
        `У збереженні відсутній API ID персонажа "${character.name}".`
      );
    }
    await dataSource.loadCharacter(character.apiId);
  }
  currentGame = Game.fromSnapshot(snapshot, dataSource, gameDisplay);
  sendGameEvent({ type: "header", message: "ЗАВАНТАЖЕНО ЗБЕРЕЖЕНУ ГРУ" });
  currentGame.getHistory().forEach((action) =>
    sendGameEvent({ type: "message", message: `Хід ${action.turn}: ${action.result}` })
  );
  return getGameState();
});

function saveCurrentGame(): void {
  dataManager.saveGameState(gameFile, getCurrentGame().toSnapshot());
}

function getGameState(): {
  characters: string[];
  abilities: Record<string, string[]>;
  status: string[];
  history: GameSnapshot["history"];
  finished: boolean;
} {
  const game = getCurrentGame();
  const characters = game.getCharacterNames();
  return {
    characters,
    abilities: Object.fromEntries(
      characters.map((name) => [name, game.getAbilityNames(name)])
    ),
    status: game.getStatus(),
    history: game.getHistory(),
    finished: game.isFinished(),
  };
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
