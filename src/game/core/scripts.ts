// Available scripts for combat preparation
export type ScriptType = "logic-bomb" | "firewall" | "scrambler" | "backdoor" | "cipher";

export type CombatScript = {
  id: ScriptType;
  name: string;
  description: string;
  effect: string;  // Description of combat effect
  price: number;  // Cost in credits
  unlocked: boolean;  // Whether this script is available for purchase
};

export const AVAILABLE_SCRIPTS: Record<ScriptType, CombatScript> = {
  "logic-bomb": {
    id: "logic-bomb",
    name: "Logic Bomb",
    description: "Payload virulent qui verrouille les routeurs.",
    effect: "+40% dégâts par attaque",
    price: 300,
    unlocked: true
  },
  firewall: {
    id: "firewall",
    name: "Firewall v3",
    description: "Rempart numérique contre les attaques récursives.",
    effect: "-30% dégâts reçus",
    price: 280,
    unlocked: true
  },
  scrambler: {
    id: "scrambler",
    name: "Scrambler Protocol",
    description: "Brouille les signaux d'attaque adverses.",
    effect: "+20% esquive, réduit précision ennemie",
    price: 250,
    unlocked: true
  },
  backdoor: {
    id: "backdoor",
    name: "Backdoor Exploit",
    description: "Ouvre une porte dérobée dans le système.",
    effect: "+50% chance de coup critique",
    price: 350,
    unlocked: true
  },
  cipher: {
    id: "cipher",
    name: "Cipher Lock",
    description: "Cryptographie militaire pour protéger la connexion.",
    effect: "+25% résistance à la trace",
    price: 320,
    unlocked: true
  }
};

export function getOwnedScripts(ownedItems: string[]): ScriptType[] {
  const scriptIds = Object.keys(AVAILABLE_SCRIPTS) as ScriptType[];
  return scriptIds.filter((id) => ownedItems.includes(id));
}
