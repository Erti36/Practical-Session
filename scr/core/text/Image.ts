import { TextElement } from "./TextElement";

export class Image extends TextElement {
  private imageUrl: string;
  private caption: string;

  constructor(id: string, imageUrl: string, caption: string) {
    super(id);
    this.imageUrl = imageUrl;
    this.caption = caption;
  }

  public render(showId: boolean): string {
    const idStr = showId ? ` [id: ${this.id}]` : "";
    const hasCaption = this.caption !== undefined && this.caption !== "";
    return `[Зображення: ${this.imageUrl}]${hasCaption ? ` (Підпис: ${this.caption})` : ""}${idStr}\n\n`;
  }
}