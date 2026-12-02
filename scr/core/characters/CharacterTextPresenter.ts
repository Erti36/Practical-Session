import { Character } from "./Character";
import { Header } from "../text/Header";
import { Paragraph } from "../text/Paragraph";
import { TextDocument } from "../text/TextDocument";

export class CharacterTextPresenter {
  public present(character: Character): string {
    const document = new TextDocument();
    const profile = new Header(
      "character-profile",
      `${character.getName()} [${character.getCharacterClass()}]`,
      1
    );
    document.getRoot().addElement(profile);

    const description = character.getDescription();
    if (description) {
      profile.addElement(new Paragraph("description", description));
    }

    const graphicUrl = character.getGraphicUrl();
    if (graphicUrl) {
      profile.addElement(new Paragraph("graphic", `Графіка: ${graphicUrl}`));
    }

    profile.addElement(new Paragraph("status", character.getInfo()));
    const abilities = character.getAbilities();
    const descriptions = character.getAbilityDescriptions();
    if (Object.keys(abilities).length > 0) {
      const abilitiesHeader = new Header("abilities", "Здібності", 2);
      for (const abilityName of Object.keys(abilities)) {
        const detail = descriptions[abilityName];
        abilitiesHeader.addElement(
          new Paragraph(
            `ability-${abilityName}`,
            detail ? `${abilityName}: ${detail}` : abilityName
          )
        );
      }
      profile.addElement(abilitiesHeader);
    }

    return document.render();
  }
}
