import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  AVATAR_PROFILE_UPDATED_EVENT,
  loadAvatarProfile,
  saveAvatarProfile,
  type AvatarProfile
} from "../../../game/core/avatarProfile";

type Origin = "Ex-Admin reseau" | "Ancien script-kiddie" | "Techno-mercenaire";

type LayerSet = {
  jacket: string;
  visor: string;
  boots: string;
};

type MarketItem = {
  id: string;
  label: string;
  slot: keyof LayerSet;
  value: string;
  price: number;
  requiresUnlock?: "ghostInTheMachine";
  category?: "cosmetic" | "combat" | "trace";
  hpBonus?: number;              // extra HP in combat
  traceResistance?: number;       // % reduction in trace gain (0-100)
  damageMultiplier?: number;      // multiplier on player attacks
  description?: string;
};

const catalog: MarketItem[] = [
  {
    id: "jacket-neon",
    label: "Veste Neon Drift",
    slot: "jacket",
    value: "Neon Drift",
    price: 350,
    category: "cosmetic",
    requiresUnlock: "ghostInTheMachine"
  },
  { id: "visor-raven", label: "Visiere Raven-X", slot: "visor", value: "Raven-X", price: 220, category: "cosmetic" },
  { id: "portrait-chrome-equip-3", label: "Chrome Portrait Equip-3", slot: "visor", value: "Neuro-Visor", price: 980, category: "cosmetic" },
  { id: "implant-neuro-optic", label: "Optique Chromatique Mk.I", slot: "visor", value: "Neuro-Visor", price: 520, category: "cosmetic" },
  { id: "jacket-holo", label: "Veste Holographique Flux", slot: "jacket", value: "Signal Runner", price: 740, category: "cosmetic" },
  { id: "boots-ghost", label: "Bottes Ghoststep", slot: "boots", value: "Ghoststep", price: 180, category: "cosmetic" },
  {
    id: "military-grade-deck",
    label: "Military Grade Deck",
    slot: "boots",
    value: "Deck-MG",
    price: 550,
    category: "combat",
    hpBonus: 100,
    description: "+100 HP Système"
  },
  {
    id: "proxy-chain-v4",
    label: "Proxy-Chain v4",
    slot: "visor",
    value: "Proxy-v4",
    price: 680,
    category: "trace",
    traceResistance: 30,
    description: "Réduit Trace de 30%"
  },
  {
    id: "logic-bomb-v2",
    label: "Logic Bomb v2",
    slot: "jacket",
    value: "LogicBomb-v2",
    price: 920,
    category: "combat",
    damageMultiplier: 1.4,
    description: "Attaques +40% dégâts"
  },
  {
    id: "hope-optic",
    label: "L'Optique de H0pe",
    slot: "visor",
    value: "Hope-Optic",
    price: 0,
    category: "cosmetic",
    description: "Terminal en Or. +20% critique.",
    damageMultiplier: 1.2
  }
];

export function AvatarAndMarketPanel() {
  const [profile, setProfile] = useState<AvatarProfile>(() => loadAvatarProfile());

  const origin = profile.origin as Origin;
  const credits = profile.credits;
  const layers = profile.layers as LayerSet;
  const owned = profile.owned;

  const profileBonus = useMemo(() => {
    if (origin === "Ex-Admin reseau") {
      return "+10% vitesse nmap";
    }
    if (origin === "Ancien script-kiddie") {
      return "+1 tentative brute-force";
    }
    return "+8 furtivite reseau";
  }, [origin]);

  const buyItem = (item: MarketItem): void => {
    const isLocked =
      item.requiresUnlock === "ghostInTheMachine" && !profile.unlocks.neonDriftJacketUnlocked;

    if (isLocked) {
      return;
    }

    if (owned.includes(item.id) || credits < item.price) {
      return;
    }

    setProfile((prev) => ({
      ...prev,
      credits: prev.credits - item.price,
      owned: [...prev.owned, item.id],
      portrait: {
        ...prev.portrait,
        chromeOverlayUnlocked: prev.portrait.chromeOverlayUnlocked || item.id === "portrait-chrome-equip-3"
      },
      layers: {
        ...prev.layers,
        [item.slot]: item.value
      }
    }));
  };

  useEffect(() => {
    saveAvatarProfile(profile);
  }, [profile]);

  useEffect(() => {
    const syncFromStorage = () => {
      setProfile(loadAvatarProfile());
    };

    window.addEventListener(AVATAR_PROFILE_UPDATED_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener(AVATAR_PROFILE_UPDATED_EVENT, syncFromStorage);
    };
  }, []);

  return (
    <aside style={panelStyle}>
      <h3 style={titleStyle}>Profil Operateur</h3>

      <label style={labelStyle}>
        Passe
        <select
          value={origin}
          onChange={(e) => {
            const nextOrigin = e.target.value as Origin;
            setProfile((prev) => ({ ...prev, origin: nextOrigin }));
          }}
          style={selectStyle}
        >
          <option>Ex-Admin reseau</option>
          <option>Ancien script-kiddie</option>
          <option>Techno-mercenaire</option>
        </select>
      </label>

      <p style={smallTextStyle}>Bonus: {profileBonus}</p>
      <p style={smallTextStyle}>Credits: {credits}</p>
      <p style={smallTextStyle}>Layers: {layers.jacket} | {layers.visor} | {layers.boots}</p>

      <h4 style={subtitleStyle}>Black Market</h4>
      <div style={itemsStyle}>
        {catalog.map((item) => {
          const missionLocked =
            item.requiresUnlock === "ghostInTheMachine" && !profile.unlocks.neonDriftJacketUnlocked;
          const disabled = credits < item.price || owned.includes(item.id) || missionLocked;
          const suffix = owned.includes(item.id)
            ? "(achete)"
            : missionLocked
              ? "(verrouille: Mission 01)"
              : "";

          return (
            <button key={item.id} type="button" disabled={disabled} onClick={() => buyItem(item)} style={itemButtonStyle}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
              {item.description && <div style={{ fontSize: 11, opacity: 0.8, marginTop: 2 }}>{item.description}</div>}
              <div style={{ fontSize: 12, marginTop: 4, opacity: 0.9 }}>{item.price}c {suffix}</div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

const panelStyle: CSSProperties = {
  position: "fixed",
  top: 14,
  right: 14,
  width: 320,
  padding: 12,
  borderRadius: 12,
  border: "1px solid #2d4f79",
  background: "rgba(7, 18, 31, 0.82)",
  color: "#d9efff",
  zIndex: 40,
  backdropFilter: "blur(4px)",
  fontFamily: "Segoe UI, Tahoma, Geneva, Verdana, sans-serif"
};

const titleStyle: CSSProperties = {
  margin: "0 0 8px",
  fontSize: 16
};

const subtitleStyle: CSSProperties = {
  margin: "10px 0 8px",
  fontSize: 14
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 4,
  fontSize: 13
};

const selectStyle: CSSProperties = {
  background: "#10233c",
  color: "#d9efff",
  border: "1px solid #35618f",
  borderRadius: 8,
  padding: "6px 8px"
};

const smallTextStyle: CSSProperties = {
  margin: "8px 0",
  fontSize: 12,
  opacity: 0.92
};

const itemsStyle: CSSProperties = {
  display: "grid",
  gap: 8
};

const itemButtonStyle: CSSProperties = {
  textAlign: "left",
  padding: "8px 10px",
  borderRadius: 8,
  border: "1px solid #345a84",
  background: "#122b47",
  color: "#d9efff",
  cursor: "pointer"
};
