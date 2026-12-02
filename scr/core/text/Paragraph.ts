import { TextElement } from "./TextElement";

export class Paragraph extends TextElement {
  private text: string;

  constructor(id: string, text: string) {
    super(id);
    this.text = text;
  }

  public render(showId: boolean): string {
    const idStr = showId ? ` [id: ${this.id}]` : "";
    return `    ${this.text}${idStr}\n\n`;
  }
}