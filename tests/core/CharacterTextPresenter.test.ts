import { Character } from "../../scr/core/characters/Character";
import { CharacterTextPresenter } from "../../scr/core/characters/CharacterTextPresenter";
import { CharacterDataSource } from "../../scr/core/characters/CharacterDataSource";

describe("CharacterTextPresenter", () => {
  it("renders a character profile as a structured text document", () => {
    const dataSource: CharacterDataSource = {
      getCharactersData: () => ({
        Hero: {
          health: 100,
          strength: 10,
          abilities: { Strike: [2, "%", "dmg"] },
          description: "A brave hero.",
          abilityDescriptions: { Strike: "A powerful attack." },
        },
      }),
      getItemsData: () => ({}),
    };
    const character = new Character("Hero", "Hero", dataSource);
    const rendered = new CharacterTextPresenter().present(character);

    expect(rendered).toContain("Hero [Hero]");
    expect(rendered).toContain("A brave hero.");
    expect(rendered).toContain("Здібності");
    expect(rendered).toContain("Strike: A powerful attack.");
    expect(rendered).toContain("HP: 100/100");
  });
});
