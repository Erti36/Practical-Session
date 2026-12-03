import { GenshinApiClient, GenshinFetch } from "../../scr/infra/webapi/GenshinApiClient";
import { GenshinApiDataSource } from "../../scr/infra/webapi/GenshinApiDataSource";
import { Character } from "../../scr/core/characters/Character";

function response(data: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("GenshinApiClient", () => {
  it("loads and validates character and weapon data", async () => {
    const fetcher: GenshinFetch = async (url) => {
      if (url.endsWith("/characters")) {
        return response(["albedo"]);
      }
      if (url.endsWith("/weapons")) {
        return response(["harbinger-of-dawn"]);
      }
      if (url.endsWith("/characters/albedo")) {
        return response({
          name: "Albedo",
          rarity: 5,
          description: "An alchemist.",
          skillTalents: [
            { name: "Attack", description: "Attack description", unlock: "Normal Attack" },
            { name: "Skill", description: "Skill description", unlock: "Elemental Skill" },
            { name: "Burst", description: "Burst description", unlock: "Elemental Burst" },
            { name: "Passive", description: "Passive description", unlock: "Passive Talent" },
          ],
        });
      }
      return response({
        name: "Harbinger of Dawn",
        type: "Sword",
        rarity: 3,
        baseAttack: 39,
        passiveDesc: "A weapon passive.",
      });
    };
    const client = new GenshinApiClient("https://example.test/", fetcher);

    await expect(client.getCharacterIds()).resolves.toEqual(["albedo"]);
    await expect(client.getWeaponIds()).resolves.toEqual(["harbinger-of-dawn"]);
    await expect(client.getCharacter("albedo")).resolves.toMatchObject({
      name: "Albedo",
      skillTalents: [
        { name: "Attack" },
        { name: "Skill" },
        { name: "Burst" },
        { name: "Passive" },
      ],
    });
    await expect(client.getWeapon("harbinger-of-dawn")).resolves.toMatchObject({
      name: "Harbinger of Dawn",
      baseAttack: 39,
    });
  });

  it("reports HTTP errors and malformed API payloads", async () => {
    const failedClient = new GenshinApiClient(
      "https://example.test",
      async () => response({}, 404)
    );
    await expect(failedClient.getCharacterIds()).rejects.toThrow("HTTP 404");

    const invalidClient = new GenshinApiClient(
      "https://example.test",
      async () => response({ name: "Albedo" })
    );
    await expect(invalidClient.getCharacter("albedo")).rejects.toThrow(
      'Некоректна відповідь API для персонажа "albedo".'
    );
  });

  it("adapts API profiles and weapons to the internal character model", async () => {
    const fetcher: GenshinFetch = async (url) => {
      if (url.endsWith("/characters/albedo")) {
        return response({
          name: "Albedo",
          rarity: 5,
          description: "An alchemist.",
          skillTalents: [
            { name: "Attack", description: "Attack description", unlock: "Normal Attack" },
            { name: "Skill", description: "Skill description", unlock: "Elemental Skill" },
            { name: "Burst", description: "Burst description", unlock: "Elemental Burst" },
            { name: "Passive", description: "Passive description", unlock: "Passive Talent" },
          ],
        });
      }
      return response({
        name: "Harbinger of Dawn",
        type: "Sword",
        rarity: 5,
        baseAttack: 674,
        passiveDesc: "A weapon passive.",
      });
    };
    const dataSource = new GenshinApiDataSource(
      new GenshinApiClient("https://example.test", fetcher),
      { getOrDownload: async (id) => `portraits/${id}.image` }
    );
    const characterClass = await dataSource.loadCharacter("albedo");
    const character = new Character(characterClass, characterClass, dataSource);
    const weaponName = await dataSource.loadWeapon("harbinger-of-dawn");

    expect(character.getCurrentHealth()).toBe(320);
    expect(character.getAbilities()).toEqual({
      Attack: [0.5, "%", "dmg"],
      Skill: [0.75, "%", "dmg"],
      Burst: [1, "%", "dmg"],
    });
    expect(character.getAbilities()).not.toHaveProperty("Passive");
    const target = new Character(characterClass, characterClass, dataSource);
    expect(character.useAbility("Skill", target)).toContain("завдаючи 15 шкоди");
    expect(target.getCurrentHealth()).toBe(305);
    expect(character.getDescription()).toBe("An alchemist.");
    expect(character.getGraphicUrl()).toBe("portraits/albedo.image");
    expect(character.getAbilities()).toHaveProperty("Skill");
    expect(character.equipItem(weaponName)).toContain("збільшуючи силу на 4");
    expect(character.getInfo()).toContain("Harbinger of Dawn");
    expect(dataSource.getItemsData()[weaponName].description).toContain(
      "A weapon passive."
    );
  });
});
