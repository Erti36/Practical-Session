import { Display } from "../../core/ports/Display";

export class ConsoleDisplay implements Display {
  public showMessage(message: string): void {
    console.log(message);
  }

  public showError(error: string): void {
    console.error(`Помилка: ${error}`);
  }

  public showHeader(title: string): void {
    console.log(`========================================`);
    console.log(` ${title}`);
    console.log(`========================================`);
  }
}
