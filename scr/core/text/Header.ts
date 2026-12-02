import { TextElement } from "./TextElement";

export class Header extends TextElement {
  private level: number;
  private children: TextElement[] = [];

  constructor(id: string, name: string, level: number) {
    super(id, name);
    this.level = level;
  }

  public addElement(element: TextElement): void {
    element.setParent(this);
    this.children.push(element);
  }

  public removeElement(nameOrId: string): boolean {
    const index = this.children.findIndex(
      (el) => el.getName() === nameOrId || el.getId() === nameOrId
    );
    if (index !== -1) {
      this.children[index].setParent(null);
      this.children.splice(index, 1);
      return true;
    }
    return false;
  }

  public getChildren(): TextElement[] { return this.children; }
  public getChild(nameOrId: string): TextElement | undefined {
    return this.children.find(
      (el) => el.getName() === nameOrId || el.getId() === nameOrId
    );
  }

  public render(showId: boolean): string {
    const idStr = showId ? ` [id: ${this.id}]` : "";
    let result = `${" ".repeat(this.level * 4)} ${this.level === 1 ? "===" : "---"} ${this.name}${idStr} ${this.level === 1 ? "===" : "---"}\n\n`;
    for (const child of this.children) {
      result += child.render(showId);
    }
    return result;
  }

  public getOutline(): string {
    let result = `${"    ".repeat(Math.max(0, this.level - 1))}- ${this.name}\n`;
    for (const child of this.children) {
      result += child.getOutline();
    }
    return result;
  }
}