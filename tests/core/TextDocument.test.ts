import { Header } from "../../scr/core/text/Header";
import { Paragraph } from "../../scr/core/text/Paragraph";
import { TextDocument } from "../../scr/core/text/TextDocument";

describe("TextDocument", () => {
  it("renders nested elements and optionally includes IDs", () => {
  const document = new TextDocument();
    const chapter = new Header("chapter-1", "Chapter 1", 1);
    chapter.addElement(new Paragraph("paragraph-1", "A paragraph"));
    document.getRoot().addElement(chapter);

    expect(document.render()).toContain("Chapter 1");
    expect(document.render()).toContain("A paragraph");
    expect(document.render()).not.toContain("chapter-1");
    expect(document.render(true)).toContain("[id: chapter-1]");
    expect(document.render(true)).toContain("[id: paragraph-1]");
  });

  it("finds and removes children by name or ID, clearing their parent", () => {
    const chapter = new Header("chapter-1", "Chapter 1", 1);
    const paragraph = new Paragraph("paragraph-1", "A paragraph");
    chapter.addElement(paragraph);

    expect(chapter.getChild("paragraph-1")).toBe(paragraph);
    expect(paragraph.getParent()).toBe(chapter);
    expect(chapter.removeElement("paragraph-1")).toBe(true);
    expect(paragraph.getParent()).toBeNull();
    expect(chapter.removeElement("missing")).toBe(false);
  });
});
