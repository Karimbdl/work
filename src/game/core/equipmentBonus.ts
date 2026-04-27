import { type AvatarProfile } from "./avatarProfile";

export type EquipmentBonus = {
  hpBonus: number;
  traceResistance: number;  // 0-100 (%)
  damageMultiplier: number;
  critChance: number;       // 0-100 (%)
};

const EQUIPMENT_BONUSES: Record<string, Partial<EquipmentBonus>> = {
  "military-grade-deck": { hpBonus: 100 },
  "proxy-chain-v4": { traceResistance: 30 },
  "logic-bomb-v2": { damageMultiplier: 1.4 },
  "hope-optic": { critChance: 20, damageMultiplier: 1.2 }
};

export function getEquipmentBonus(profile: AvatarProfile): EquipmentBonus {
  let totalBonus: EquipmentBonus = {
    hpBonus: 0,
    traceResistance: 0,
    damageMultiplier: 1.0,
    critChance: 0
  };

  for (const itemId of profile.owned) {
    const bonus = EQUIPMENT_BONUSES[itemId];
    if (!bonus) continue;

    if (bonus.hpBonus !== undefined) {
      totalBonus.hpBonus += bonus.hpBonus;
    }
    if (bonus.traceResistance !== undefined) {
      totalBonus.traceResistance += bonus.traceResistance;
    }
    if (bonus.damageMultiplier !== undefined) {
      totalBonus.damageMultiplier *= bonus.damageMultiplier;
    }
    if (bonus.critChance !== undefined) {
      totalBonus.critChance += bonus.critChance;
    }
  }

  // Cap trace resistance at 90%
  totalBonus.traceResistance = Math.min(90, totalBonus.traceResistance);

  return totalBonus;
}

export function getActiveEquipmentDisplay(profile: AvatarProfile): { icon: string; label: string }[] {
  const display: { icon: string; label: string }[] = [];

  if (profile.owned.includes("military-grade-deck")) {
    display.push({ icon: "🛡", label: "MG-Deck" });
  }
  if (profile.owned.includes("proxy-chain-v4")) {
    display.push({ icon: "🔗", label: "Proxy-v4" });
  }
  if (profile.owned.includes("logic-bomb-v2")) {
    display.push({ icon: "💣", label: "LogicBomb" });
  }

  if (profile.owned.includes("hope-optic")) {
    display.push({ icon: "✨", label: "Hope-Optic" });
  }

  return display;
}
