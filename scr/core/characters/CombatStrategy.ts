import { Character } from "./Character";

export interface CombatStrategy {
  chooseTarget(attacker: Character, targets: readonly Character[]): Character;
  chooseAbility(attacker: Character): string;
}

export class RandomCombatStrategy implements CombatStrategy {
  public chooseTarget(
    _attacker: Character,
    targets: readonly Character[]
  ): Character {
    return targets[Math.floor(Math.random() * targets.length)];
  }

  public chooseAbility(attacker: Character): string {
    const abilities = Object.keys(attacker.getAbilities());
    return abilities[Math.floor(Math.random() * abilities.length)];
  }
}
