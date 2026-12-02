import * as readline from "readline";
import { Display } from "../core/ports/Display";
import { CommandIO } from "./CommandIO";

export class Presenter implements CommandIO {
  private rl: readline.Interface;
  private display: Display;

  constructor(display: Display) {
    this.display = display;
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }

  public output(message: string): void {
    this.display.showMessage(message);
  }

  public question(query: string): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question(query, (answer) => resolve(answer.trim()));
    });
  }

  public close(): void {
    this.rl.close();
  }
}
