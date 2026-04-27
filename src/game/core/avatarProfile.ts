export const AVATAR_PROFILE_STORAGE_KEY = "h2s.avatar.profile";
export const AVATAR_PROFILE_UPDATED_EVENT = "h2s:avatar-profile-updated";
export const NETRUNNER_PORTRAIT_1 = "/assets/ui/portraits/NETRUNNER_male_1.png";
export const NETRUNNER_PORTRAIT_2 = "/assets/ui/portraits/NETRUNNER_male_2.png";
export const NETRUNNER_EQUIP_CHROME = "/assets/ui/portraits/NETRUNNER_male_equipement_3.png";
export const HOPE_PORTRAIT = NETRUNNER_PORTRAIT_2;
const STARTER_SCRIPT_IDS = ["logic-bomb", "firewall", "scrambler"] as const;

export type IdentityProfile = {
  firstName: string;
  lastName: string;
  background: "Ex-Corp" | "Street Runner" | "Cyber-Veteran";
  created: boolean;
};

export type SkillProfile = {
  hacking: number;
  stealth: number;
  logic: number;
  social: number;
};

export type AppearanceProfile = {
  bodyType: "Masculin" | "Feminin" | "Androide";
  eyes: "Sharp" | "Ghost" | "Augmented";
  nose: "Classic" | "Angular" | "Synthetic";
  mouth: "Neutral" | "Smirk" | "Sealed";
  detail: "None" | "Scar" | "Chrome Visible";
  skinTone: "Pale" | "Amber" | "Bronze" | "Obsidian" | "Synthetic";
  hair: "Blackout" | "Silver Static" | "Cyan Pulse";
  clothing: "Street Basic" | "Cipher Coat" | "Signal Runner";
  implants: "None" | "Neuro-Visor" | "Ghost Mesh";
};

export type AvatarLayers = {
  jacket: string;
  visor: string;
  boots: string;
};

export type AvatarProfile = {
  origin: "Ex-Admin reseau" | "Ancien script-kiddie" | "Techno-mercenaire";
  identity: IdentityProfile;
  portrait: {
    base: typeof NETRUNNER_PORTRAIT_1 | typeof NETRUNNER_PORTRAIT_2;
    chromeOverlayUnlocked: boolean;
  };
  skills: SkillProfile;
  appearance: AppearanceProfile;
  credits: number;
  layers: AvatarLayers;
  owned: string[];
  heat: number;  // 0-100 (Wanted Level / Federal Heat)
  equippedScripts: string[];  // Max 3 scripts for combat
  mission: {
    mission01Completed: boolean;          // OS tutorial — required before combat unlocks
    mission02Started: boolean;             // Operation Silicon Vault
    mission02Completed: boolean;
    ghostInTheMachineCompleted: boolean;
    debtsPurged: boolean;
    identityCorruptedDeleted: boolean;
  };
  unlocks: {
    neonDriftJacketUnlocked: boolean;
  };
};

export const DEFAULT_AVATAR_PROFILE: AvatarProfile = {
  origin: "Ex-Admin reseau",
  identity: {
    firstName: "Sans",
    lastName: "Nom",
    background: "Street Runner",
    created: false
  },
  portrait: {
    base: NETRUNNER_PORTRAIT_1,
    chromeOverlayUnlocked: false
  },
  skills: {
    hacking: 0,
    stealth: 0,
    logic: 0,
    social: 0
  },
  appearance: {
    bodyType: "Masculin",
    eyes: "Sharp",
    nose: "Classic",
    mouth: "Neutral",
    detail: "None",
    skinTone: "Amber",
    hair: "Blackout",
    clothing: "Street Basic",
    implants: "None"
  },
  credits: 1200,
  layers: {
    jacket: "Street Basic",
    visor: "No-Visor",
    boots: "Runner-01"
  },
  owned: [...STARTER_SCRIPT_IDS],
  heat: 0,
  equippedScripts: [],
  mission: {
    mission01Completed: false,
    mission02Started: false,
    mission02Completed: false,
    ghostInTheMachineCompleted: false,
    debtsPurged: false,
    identityCorruptedDeleted: false
  },
  unlocks: {
    neonDriftJacketUnlocked: false
  }
};

export function loadAvatarProfile(): AvatarProfile {
  if (typeof window === "undefined") {
    return DEFAULT_AVATAR_PROFILE;
  }

  const raw = window.localStorage.getItem(AVATAR_PROFILE_STORAGE_KEY);
  if (!raw) {
    return DEFAULT_AVATAR_PROFILE;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<AvatarProfile>;
    const parsedOwned = Array.isArray(parsed.owned) ? parsed.owned : [];
    const mergedOwned = Array.from(new Set([...STARTER_SCRIPT_IDS, ...parsedOwned]));
    return {
      ...DEFAULT_AVATAR_PROFILE,
      ...parsed,
      identity: {
        ...DEFAULT_AVATAR_PROFILE.identity,
        ...(parsed.identity ?? {})
      },
      portrait: {
        ...DEFAULT_AVATAR_PROFILE.portrait,
        ...(parsed.portrait ?? {})
      },
      skills: {
        ...DEFAULT_AVATAR_PROFILE.skills,
        ...(parsed.skills ?? {})
      },
      appearance: {
        ...DEFAULT_AVATAR_PROFILE.appearance,
        ...(parsed.appearance ?? {})
      },
      layers: {
        ...DEFAULT_AVATAR_PROFILE.layers,
        ...(parsed.layers ?? {})
      },
      owned: mergedOwned,
      mission: {
        ...DEFAULT_AVATAR_PROFILE.mission,
        ...(parsed.mission ?? {})
      } as AvatarProfile["mission"],
      unlocks: {
        ...DEFAULT_AVATAR_PROFILE.unlocks,
        ...(parsed.unlocks ?? {})
      }
    };
  } catch {
    return DEFAULT_AVATAR_PROFILE;
  }
}

export function saveAvatarProfile(profile: AvatarProfile): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(AVATAR_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  window.dispatchEvent(new CustomEvent(AVATAR_PROFILE_UPDATED_EVENT, { detail: profile }));
}

export function getAvatarDisplayName(profile: AvatarProfile): string {
  if (!profile.identity.created) {
    return "operator";
  }

  const first = profile.identity.firstName.trim();
  const last = profile.identity.lastName.trim();
  return `${first} ${last}`.trim() || "operator";
}

export function getPlayerPortrait(profile: AvatarProfile): string {
  if (profile.portrait.chromeOverlayUnlocked || profile.owned.includes("portrait-chrome-equip-3")) {
    return NETRUNNER_EQUIP_CHROME;
  }
  return profile.portrait.base;
}
