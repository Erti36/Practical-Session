import { Header } from "../core/text/Header";
import { Paragraph } from "../core/text/Paragraph";
import { Image } from "../core/text/Image";
import { Link } from "../core/text/Link";
import { TextElement } from "../core/text/TextElement";
import { TextDocument } from "../core/text/TextDocument";
import { CommandIO } from "./CommandIO";
import { CallbackCommand, Command } from "./Command";

export class TextCommands {
  private document: TextDocument;
  private root: Header;
  private currentContainer: Header;
  private presenter: CommandIO;
  private readonly commands: ReadonlyMap<string, Command>;

  constructor(presenter: CommandIO) {
    this.presenter = presenter;
    this.document = new TextDocument();
    this.root = this.document.getRoot();
    this.currentContainer = this.root;
    this.commands = new Map([
      ["exit", new CallbackCommand(() => false)],
      [
        "pwd",
        new CallbackCommand(() => {
          this.cmdPwd();
          return true;
        }),
      ],
      [
        "print",
        new CallbackCommand((args) => {
          this.cmdPrint(args);
          return true;
        }),
      ],
      [
        "add",
        new CallbackCommand(async (args) => {
          await this.cmdAdd(args);
          return true;
        }),
      ],
      [
        "rm",
        new CallbackCommand(async (args) => {
          await this.cmdRm(args);
          return true;
        }),
      ],
      [
        "up",
        new CallbackCommand(() => {
          this.cmdUp();
          return true;
        }),
      ],
      [
        "cd",
        new CallbackCommand((args) => {
          this.cmdCd(args);
          return true;
        }),
      ],
      [
        "help",
        new CallbackCommand(() => {
          this.printHelp();
          return true;
        }),
      ],
    ]);
  }

  public async handleCommand(line: string): Promise<boolean> {
    const parts = this.parseArgs(line);
    if (parts.length === 0) return true;

    const cmd = parts[0];
    const args = parts.slice(1);
    const command = this.commands.get(cmd);
    if (!command) {
      this.presenter.output(`Невідома команда: ${cmd}. Введіть 'help'.`);
      return true;
    }
    return command.execute(args);
  }

  private cmdPwd(): void {
    let pathArr: string[] = [];
    let curr: TextElement | null = this.currentContainer;
    while (curr && curr !== this.root) {
      pathArr.unshift(curr.getName());
      curr = curr.getParent();
    }
    this.presenter.output("/" + pathArr.join("/"));
  }

  private cmdPrint(args: string[]): void {
    const whole = args.includes("--whole");
    const showId = args.includes("--id");

    if (whole) {
      this.presenter.output(this.document.render(showId));
    } else {
      let output = "";
      for (const child of this.currentContainer.getChildren()) {
        output += child.render(showId);
      }
      this.presenter.output(output || "(поточний контейнер порожній)");
    }
  }

  private async cmdAdd(args: string[]): Promise<void> {
    if (args.length < 2) {
      this.presenter.output("Використання: add <container|leaf> <type>");
      return;
    }
    const kind = args[0];
    const type = args[1];

    if (kind === "container" || type === "heading") {
      const title = await this.presenter.question("Введіть назву заголовка: ");
      const id = (await this.presenter.question("Введіть унікальний ID (або залиште порожнім): ")) || `h_${Date.now()}`;
      const levelStr = await this.presenter.question("Введіть рівень заголовка (1-5): ");
      const level = parseInt(levelStr) || 1;

      const newHeader = new Header(id, title, level);
      this.currentContainer.addElement(newHeader);
      this.presenter.output(`Додано контейнер (заголовок): ${title} [id: ${id}]`);
    } else if (kind === "leaf") {
      const id = `el_${Date.now()}`;
      if (type === "paragraph") {
        const text = await this.presenter.question("Введіть текст параграфа: ");
        this.currentContainer.addElement(new Paragraph(id, text));
        this.presenter.output("Параграф успішно додано.");
      } else if (type === "image") {
        const imgUrl = await this.presenter.question("Введіть URL/шлях до зображення: ");
        const caption = await this.presenter.question("Введіть підпис: ");
        this.currentContainer.addElement(new Image(id, imgUrl, caption));
        this.presenter.output("Зображення успішно додано.");
      } else if (type === "link") {
        const url = await this.presenter.question("Введіть URL посилання: ");
        const text = await this.presenter.question("Введіть текст посилання: ");
        this.currentContainer.addElement(new Link(id, url, text));
        this.presenter.output("Посилання успішно додано.");
      }
    }
  }

  private async cmdRm(args: string[]): Promise<void> {
    if (args.length > 0) {
      const targetName = args[0];
      const success = this.currentContainer.removeElement(targetName);
      if (success) {
        this.presenter.output(`Елемент '${targetName}' видалено.`);
      } else {
        this.presenter.output(`Елемент '${targetName}' не знайдено.`);
      }
    } else {
      if (this.currentContainer === this.root) {
        this.presenter.output("Неможливо видалити кореневий каталог.");
        return;
      }
      const confirm = await this.presenter.question(
        `Видалити поточний контейнер '${this.currentContainer.getName()}'? (y/n): `
      );
      if (confirm.toLowerCase() === "y") {
        const parent = this.currentContainer.getParent();
        if (parent instanceof Header) {
          parent.removeElement(this.currentContainer.getName());
          this.currentContainer = parent;
          this.presenter.output("Контейнер видалено.");
        }
      }
    }
  }

  private cmdUp(): void {
    const parent = this.currentContainer.getParent();
    if (parent instanceof Header) {
      this.currentContainer = parent;
      this.cmdPwd();
    } else {
      this.presenter.output("Ви вже на кореневому рівні.");
    }
  }

  private cmdCd(args: string[]): void {
    if (args.length === 0) return;

    const pathStr = args[0];
    if (pathStr === "/") {
      this.currentContainer = this.root;
      this.cmdPwd();
      return;
    }

    const segments = pathStr.split("/").filter(Boolean);
    let curr: Header = pathStr.startsWith("/") ? this.root : this.currentContainer;

    for (const seg of segments) {
      if (seg === "..") {
        const p = curr.getParent();
        if (p instanceof Header) curr = p;
        continue;
      }
      const next = curr.getChild(seg);
      if (next instanceof Header) {
        curr = next;
      } else {
        this.presenter.output(`Шлях '${seg}' не знайдено.`);
        return;
      }
    }

    this.currentContainer = curr;
    this.cmdPwd();
  }

  private parseArgs(str: string): string[] {
    const args: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === " " && !inQuotes) {
        if (current.length > 0) {
          args.push(current);
          current = "";
        }
      } else {
        current += char;
      }
    }
    if (current.length > 0) args.push(current);
    return args;
  }

  private printHelp(): void {
    this.presenter.output("Доступні команди для Text редактора:");
    this.presenter.output("  pwd                              - поточний шлях");
    this.presenter.output("  print [--whole|--id]             - вивести документ");
    this.presenter.output("  add <container|leaf> <type>      - додати елемент");
    this.presenter.output("  rm [<elem_name>]                 - видалити елемент");
    this.presenter.output("  up / cd <path>                   - навігація");
    this.presenter.output("  exit                             - вийти");
  }
}