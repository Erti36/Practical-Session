import { CommandsInterpreter } from "../../scr/cli/CharactersCommands";
import { CommandIO } from "../../scr/cli/CommandIO";
import { GenshinApiClient, GenshinFetch } from "../../scr/infra/webapi/GenshinApiClient";
import { GenshinApiDataSource } from "../../scr/infra/webapi/GenshinApiDataSource";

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

function apiResponse(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
  };
}

describe("Remote character commands", () => {
  it("lists remote data, creates a character, equips a weapon, and displays its profile", async () => {
    const fetcher: GenshinFetch = async (url) => {
      if (url.endsWith("/characters")) {
        return apiResponse(["albedo", "amber"]);
      }
      if (url.endsWith("/weapons")) {
        return apiResponse(["harbinger-of-dawn"]);
      }
      if (url.endsWith("/characters/albedo")) {
        return apiResponse({
          name: "Albedo",
          rarity: 4,
          description: "An alchemist from Mondstadt.",
          skillTalents: [
            { name: "Attack", description: "A normal attack.", unlock: "Normal Attack" },
            { name: "Solar Isotoma", description: "Creates a Geo field.", unlock: "Elemental Skill" },
          ],
        });
      }
      if (url.endsWith("/characters/amber")) {
        return apiResponse({
          name: "Amber",
          rarity: 4,
          description: "A cheerful Outrider.",
          skillTalents: [
            { name: "Attack", description: "A normal attack.", unlock: "Normal Attack" },
            { name: "Explosive Puppet", description: "A puppet explodes.", unlock: "Elemental Skill" },
          ],
        });
      }
      return apiResponse({
        name: "Harbinger of Dawn",
        type: "Sword",
        rarity: 3,
        baseAttack: 39,
        passiveDesc: "Increases critical damage.",
      });
    };
    const apiDataSource = new GenshinApiDataSource(
      new GenshinApiClient("https://example.test", fetcher),
      { getOrDownload: async (id) => `portraits/${id}.image` }
    );
    const io = new FakeCommandIO();
    let battleRoster: string[] = [];
    const commands = new CommandsInterpreter(
      io,
      apiDataSource,
      (characters) => {
        battleRoster = characters.map((character) => character.getName());
      }
    );

    await commands.handleCommand("ls");
    expect(io.messages.some((message) => message.includes("Aragorn"))).toBe(false);
    expect(io.messages.some((message) => message.includes("Gandalf"))).toBe(false);
    await commands.handleCommand("characters");
    await commands.handleCommand("weapons");
    io.setAnswers(["albedo"]);
    await commands.handleCommand("create");
    io.setAnswers(["amber"]);
    await commands.handleCommand("create");
    io.setAnswers(["Albedo", "harbinger-of-dawn"]);
    await commands.handleCommand("equip");
    await commands.handleCommand("show Albedo");

    expect(io.messages.some((message) => message.includes("albedo"))).toBe(true);
    expect(io.messages.some((message) => message.includes("harbinger-of-dawn"))).toBe(true);
    expect(io.messages.some((message) => message.includes("An alchemist from Mondstadt."))).toBe(true);
    expect(io.messages.some((message) => message.includes("Solar Isotoma: Creates a Geo field."))).toBe(true);
    expect(io.messages.some((message) => message.includes("Harbinger of Dawn"))).toBe(true);
    expect(io.messages.some((message) => message.includes("HP: 300/300"))).toBe(true);

    io.setAnswers(["Albedo, Amber"]);
    expect(await commands.handleCommand("battle")).toBe(true);
    expect(battleRoster).toEqual(["Albedo", "Amber"]);
  });
});
