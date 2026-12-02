import { TextElement } from "./TextElement";

export class Link extends TextElement {
  private url: string;
  private text: string;

  constructor(id: string, url: string, text: string) {
    super(id);
    this.url = url;
    this.text = text;
  }

  public render(showId: boolean): string {
    const idStr = showId ? ` [id: ${this.id}]` : "";
    const hasText = this.text !== undefined && this.text !== "";
    return `[Посилання: ${this.url}]${hasText ? ` (Текст: ${this.text})` : ""}${idStr}\n\n`;
  }
}