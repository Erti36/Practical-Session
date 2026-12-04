const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktop", {
  loadCatalog: () => ipcRenderer.invoke("catalog:load"),
  onCatalogProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on("catalog:progress", listener);
    return () => ipcRenderer.removeListener("catalog:progress", listener);
  },
  startGame: (ids) => ipcRenderer.invoke("game:start", ids),
  getGameState: () => ipcRenderer.invoke("game:state"),
  performTurn: (turn) => ipcRenderer.invoke("game:turn", turn),
  saveGame: () => ipcRenderer.invoke("game:save"),
  loadGame: () => ipcRenderer.invoke("game:load"),
  onGameEvent: (callback) => {
    const listener = (_event, gameEvent) => callback(gameEvent);
    ipcRenderer.on("game:event", listener);
    return () => ipcRenderer.removeListener("game:event", listener);
  },
});
