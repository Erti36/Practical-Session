export abstract class TextElement {
  protected id: string;
  protected name: string;
  protected parent: TextElement | null = null;

  constructor(id: string, name: string = "") {
    this.id = id;
    this.name = name;
  }

  public getId(): string { return this.id; }
  public getName(): string { return this.name; }
  public getParent(): TextElement | null { return this.parent; }
  public setParent(parent: TextElement | null): void { this.parent = parent; }

  public abstract render(showId: boolean): string;
  public getOutline(): string { return ""; }
}