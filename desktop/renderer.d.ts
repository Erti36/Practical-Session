interface CatalogProgress {
  complete: number;
  total: number;
}

interface CharacterCard {
  id: string;
  name: string;
  description: string;
  abilities: Array<{ name: string; description: string }>;
  portraitUrl: string;
  error?: string;
}

interface GameState {
  characters: string[];
  abilities: Record<string, string[]>;
  status: string[];
  history: Array<{
    turn: number;
    attacker: string;
    target: string;
    ability: string;
    result: string;
  }>;
  finished: boolean;
}

interface Window {
  desktop: {
    loadCatalog(): Promise<CharacterCard[]>;
    onCatalogProgress(callback: (progress: CatalogProgress) => void): () => void;
    startGame(ids: string[]): Promise<GameState>;
    getGameState(): Promise<GameState>;
    performTurn(turn: {
      attacker: string;
      target: string;
      ability: string;
    }): Promise<GameState>;
    saveGame(): Promise<string>;
    loadGame(): Promise<GameState>;
    onGameEvent(
      callback: (event: { type: string; message: string }) => void
    ): () => void;
  };
}
