import { Display } from "../ports/Display";

export type GameEvent =
  | { type: "header"; message: string }
  | { type: "message"; message: string }
  | { type: "error"; message: string };

export interface GameObserver {
  update(event: GameEvent): void;
}

export class DisplayGameObserver implements GameObserver {
  constructor(private readonly display: Display) {}

  public update(event: GameEvent): void {
    switch (event.type) {
      case "header":
        this.display.showHeader(event.message);
        break;
      case "message":
        this.display.showMessage(event.message);
        break;
      case "error":
        this.display.showError(event.message);
        break;
    }
  }
}
