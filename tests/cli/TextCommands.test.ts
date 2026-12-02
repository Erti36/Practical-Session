import { CommandIO } from "../../scr/cli/CommandIO";
import { TextCommands } from "../../scr/cli/TextCommands";

class FakeCommandIO implements CommandIO {
  public readonly messages: string[] = [];
  private answers: string[] = [];

  public setAnswers(answers: string[]): void {
    this.answers = answers;
  }

  public output(message: string): void {
    this.messages.push(message);
  }

  public async question(): Promise<string> {
    return this.answers.shift() ?? "";
  }
}

describe("TextCommands", () => {
  it("creates content, navigates the document, and removes a container", async () => {
    const io = new FakeCommandIO();
    const commands = new TextCommands(io);
    io.setAnswers(["Chapter One", "chapter-1", "1"]);

    await commands.handleCommand("add container heading");
    expect(io.messages).toContain(
      "Додано контейнер (заголовок): Chapter One [id: chapter-1]"
    );

    io.setAnswers(["This is a paragraph"]);
    await commands.handleCommand('cd "Chapter One"');
    await commands.handleCommand("add leaf paragraph");
    await commands.handleCommand("print");
    await commands.handleCommand("pwd");

    expect(io.messages.some((message) => message.includes("This is a paragraph"))).toBe(true);
    expect(io.messages).toContain("/Chapter One");

    await commands.handleCommand("up");
    await commands.handleCommand("rm chapter-1");
    await commands.handleCommand("print --whole");
    expect(io.messages).toContain("Елемент 'chapter-1' видалено.");
    expect(io.messages[io.messages.length - 1]).not.toContain("Chapter One");
  });

  it("reports invalid paths and unknown commands and exits", async () => {
    const io = new FakeCommandIO();
    const commands = new TextCommands(io);

    await commands.handleCommand("cd missing");
    await commands.handleCommand("not-a-command");

    expect(io.messages).toContain("Шлях 'missing' не знайдено.");
    expect(io.messages.some((message) => message.includes("Невідома команда"))).toBe(true);
    expect(await commands.handleCommand("exit")).toBe(false);
  });
});
