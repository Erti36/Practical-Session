import { Header } from "./Header";

export class TextDocument {
  private root: Header;

  constructor() {
    this.root = new Header("root", "root", 0);
  }

  public getRoot(): Header {
    return this.root;
  }

  public render(showId: boolean = false): string {
    return this.root.render(showId);
  }
}