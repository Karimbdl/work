import { useMemo, useState } from "react";
import {
  NETRUNNER_PORTRAIT_1,
  NETRUNNER_PORTRAIT_2,
  NETRUNNER_EQUIP_CHROME,
  getPlayerPortrait,
  type AppearanceProfile,
  type AvatarProfile,
  type SkillProfile
} from "../../game/core/avatarProfile";
import { SaveManager } from "../../game/core/SaveManager";

const TOTAL_SKILL_POINTS = 10;

const bodyTypeOptions: AppearanceProfile["bodyType"][] = ["Masculin", "Feminin", "Androide"];
const eyeOptions: AppearanceProfile["eyes"][] = ["Sharp", "Ghost", "Augmented"];
const noseOptions: AppearanceProfile["nose"][] = ["Classic", "Angular", "Synthetic"];
const mouthOptions: AppearanceProfile["mouth"][] = ["Neutral", "Smirk", "Sealed"];
const detailOptions: AppearanceProfile["detail"][] = ["None", "Scar", "Chrome Visible"];
const skinToneOptions: AppearanceProfile["skinTone"][] = ["Pale", "Amber", "Bronze", "Obsidian", "Synthetic"];
const hairOptions: AppearanceProfile["hair"][] = ["Blackout", "Silver Static", "Cyan Pulse"];
const clothingOptions: AppearanceProfile["clothing"][] = ["Street Basic", "Cipher Coat", "Signal Runner"];
const implantOptions: AppearanceProfile["implants"][] = ["None", "Neuro-Visor", "Ghost Mesh"];
const backgroundOptions: AvatarProfile["identity"]["background"][] = ["Ex-Corp", "Street Runner", "Cyber-Veteran"];
const skillKeys: Array<keyof SkillProfile> = ["hacking", "stealth", "logic", "social"];
const portraitOptions = [NETRUNNER_PORTRAIT_1, NETRUNNER_PORTRAIT_2] as const;

type CharacterCreatorProps = {
  onComplete: (fullName: string) => void;
};

function normalizeOrigin(profile: AvatarProfile, skills: SkillProfile): AvatarProfile["origin"] {
  const topSkill = skillKeys.reduce((best, key) => (skills[key] > skills[best] ? key : best), "hacking");

  if (topSkill === "logic") {
    return "Ex-Admin reseau";
  }
  if (topSkill === "stealth") {
    return "Techno-mercenaire";
  }
  if (topSkill === "social") {
    return "Techno-mercenaire";
  }
  return profile.origin;
}

export function CharacterCreator({ onComplete }: CharacterCreatorProps) {
  const profile = useMemo(() => SaveManager.loadProfile(), []);
  const [firstName, setFirstName] = useState(profile.identity.created ? profile.identity.firstName : "");
  const [lastName, setLastName] = useState(profile.identity.created ? profile.identity.lastName : "");
  const [background, setBackground] = useState<AvatarProfile["identity"]["background"]>(profile.identity.background);
  const [portraitBase, setPortraitBase] = useState<AvatarProfile["portrait"]["base"]>(profile.portrait.base);
  const [skills, setSkills] = useState<SkillProfile>(profile.skills);
  const [bodyType, setBodyType] = useState<AppearanceProfile["bodyType"]>(profile.appearance.bodyType);
  const [eyes, setEyes] = useState<AppearanceProfile["eyes"]>(profile.appearance.eyes);
  const [nose, setNose] = useState<AppearanceProfile["nose"]>(profile.appearance.nose);
  const [mouth, setMouth] = useState<AppearanceProfile["mouth"]>(profile.appearance.mouth);
  const [detail, setDetail] = useState<AppearanceProfile["detail"]>(profile.appearance.detail);
  const [skinTone, setSkinTone] = useState<AppearanceProfile["skinTone"]>(profile.appearance.skinTone);
  const [hairIndex, setHairIndex] = useState(hairOptions.indexOf(profile.appearance.hair));
  const [clothingIndex, setClothingIndex] = useState(clothingOptions.indexOf(profile.appearance.clothing));
  const [implantIndex, setImplantIndex] = useState(implantOptions.indexOf(profile.appearance.implants));
  const [error, setError] = useState<string | null>(null);

  const assignedPoints = skills.hacking + skills.stealth + skills.logic + skills.social;
  const remainingPoints = TOTAL_SKILL_POINTS - assignedPoints;
  const hair = hairOptions[Math.max(0, hairIndex) % hairOptions.length];
  const clothing = clothingOptions[Math.max(0, clothingIndex) % clothingOptions.length];
  const implants = implantOptions[Math.max(0, implantIndex) % implantOptions.length];

  const changeSkill = (key: keyof SkillProfile, delta: 1 | -1) => {
    setSkills((prev) => {
      if (delta === 1 && remainingPoints <= 0) {
        return prev;
      }
      if (delta === -1 && prev[key] <= 0) {
        return prev;
      }
      return {
        ...prev,
        [key]: prev[key] + delta
      };
    });
  };

  const cycleOption = (kind: "hair" | "clothing" | "implants", delta: 1 | -1) => {
    if (kind === "hair") {
      setHairIndex((prev) => (prev + delta + hairOptions.length) % hairOptions.length);
      return;
    }
    if (kind === "implants") {
      setImplantIndex((prev) => (prev + delta + implantOptions.length) % implantOptions.length);
      return;
    }
    setClothingIndex((prev) => (prev + delta + clothingOptions.length) % clothingOptions.length);
  };

  const submit = () => {
    if (!firstName.trim() || !lastName.trim()) {
      setError("Tous les champs d'identite doivent etre completes.");
      return;
    }

    if (remainingPoints !== 0) {
      setError("Attribue exactement 10 points de competence avant de valider.");
      return;
    }

    const nextProfile: AvatarProfile = {
      ...profile,
      origin: normalizeOrigin(profile, skills),
      identity: {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        background,
        created: true
      },
      portrait: {
        ...profile.portrait,
        base: portraitBase
      },
      skills,
      appearance: {
        bodyType,
        eyes,
        nose,
        mouth,
        detail,
        skinTone,
        hair,
        clothing,
        implants
      },
      layers: {
        ...profile.layers,
        jacket: clothing,
        visor: implants
      }
    };

    SaveManager.saveProfile(nextProfile);
    onComplete(`${nextProfile.identity.firstName} ${nextProfile.identity.lastName}`.trim());
  };

  return (
    <div className="identity-protocol-root">
      <div className="identity-protocol-panel">
        <header className="identity-protocol-header">
          <div>
            <span className="identity-protocol-tag">H2S - New Identity Protocol</span>
            <h1>Nouvelle identite</h1>
          </div>
          <p>On t'a retire ton nom. Reconstruis-le, attribue tes competences et choisis ton apparence de terrain.</p>
        </header>

        <div className="identity-protocol-grid">
          <section className="identity-protocol-form">
            <label>
              <span>Prenom</span>
              <input value={firstName} onChange={(event) => setFirstName(event.target.value)} maxLength={24} />
            </label>
            <label>
              <span>Nom</span>
              <input value={lastName} onChange={(event) => setLastName(event.target.value)} maxLength={24} />
            </label>
            <label>
              <span>Background</span>
              <select value={background} onChange={(event) => setBackground(event.target.value as AvatarProfile["identity"]["background"])}>
                {backgroundOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

            <label>
              <span>Type corporel</span>
              <select value={bodyType} onChange={(event) => setBodyType(event.target.value as AppearanceProfile["bodyType"])}>
                {bodyTypeOptions.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>

            <div className="identity-portrait-picker">
              <span>Portrait de depart</span>
              <div className="identity-portrait-options">
                {portraitOptions.map((portraitPath) => (
                  <button
                    key={portraitPath}
                    type="button"
                    className={`identity-portrait-option ${portraitBase === portraitPath ? "is-active" : ""}`}
                    onClick={() => setPortraitBase(portraitPath)}
                  >
                    <img src={portraitPath} alt="Netrunner portrait" />
                  </button>
                ))}
              </div>
            </div>

            <div className="identity-face-grid">
              <label>
                <span>Yeux</span>
                <select value={eyes} onChange={(event) => setEyes(event.target.value as AppearanceProfile["eyes"])}>
                  {eyeOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Nez</span>
                <select value={nose} onChange={(event) => setNose(event.target.value as AppearanceProfile["nose"])}>
                  {noseOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Bouche</span>
                <select value={mouth} onChange={(event) => setMouth(event.target.value as AppearanceProfile["mouth"])}>
                  {mouthOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="identity-face-grid">
              <label>
                <span>Details</span>
                <select value={detail} onChange={(event) => setDetail(event.target.value as AppearanceProfile["detail"])}>
                  {detailOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Teinte peau</span>
                <select value={skinTone} onChange={(event) => setSkinTone(event.target.value as AppearanceProfile["skinTone"])}>
                  {skinToneOptions.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="identity-skill-header">
              <strong>Competences</strong>
              <span>{remainingPoints} / {TOTAL_SKILL_POINTS} points restants</span>
            </div>
            <div className="identity-skill-list">
              {skillKeys.map((key) => (
                <div key={key} className="identity-skill-row">
                  <span>{key}</span>
                  <div>
                    <button type="button" onClick={() => changeSkill(key, -1)}>-</button>
                    <strong>{skills[key]}</strong>
                    <button type="button" onClick={() => changeSkill(key, 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="identity-protocol-preview">
            <div className="identity-avatar-stage">
              <button type="button" className="identity-cycle-button" onClick={() => cycleOption("hair", -1)}>
                ◀
              </button>
              <div className="identity-avatar-frame">
                <div className="identity-preview-badges">
                  <span>Idle: breathing + neon pulse</span>
                  <span>Walk: layered cycle ready</span>
                  <span>HQ sprites: hot-swappable</span>
                </div>
                <div className={`identity-avatar body-${bodyType.toLowerCase()} skin-${skinTone.toLowerCase()} eyes-${eyes.toLowerCase()} nose-${nose.toLowerCase()} mouth-${mouth.toLowerCase().replace(/\s+/g, "-")} detail-${detail.toLowerCase().replace(/\s+/g, "-")} hair-${hair.toLowerCase().replace(/\s+/g, "-")} implant-${implants.toLowerCase().replace(/\s+/g, "-")}`}>
                  <img className="identity-portrait-base" src={portraitBase} alt="Portrait selection" />
                  {(profile.portrait.chromeOverlayUnlocked || profile.owned.includes("portrait-chrome-equip-3")) && (
                    <img className="identity-portrait-chrome" src={NETRUNNER_EQUIP_CHROME} alt="Chrome overlay" />
                  )}
                </div>
                <div className="identity-avatar-meta">
                  <span>Corps: {bodyType}</span>
                  <span>Cheveux: {hair}</span>
                  <span>Peau: {skinTone}</span>
                  <span>Visage: {eyes} / {nose} / {mouth}</span>
                  <span>Detail: {detail}</span>
                  <span>Tenue: {clothing}</span>
                  <span>Implants: {implants}</span>
                  <span>Render: {getPlayerPortrait({ ...profile, portrait: { ...profile.portrait, base: portraitBase } })}</span>
                </div>
              </div>
              <button type="button" className="identity-cycle-button" onClick={() => cycleOption("hair", 1)}>
                ▶
              </button>
            </div>

            <div className="identity-clothing-controls">
              <button type="button" onClick={() => cycleOption("clothing", -1)}>◀ Tenue</button>
              <button type="button" onClick={() => cycleOption("clothing", 1)}>Tenue ▶</button>
              <button type="button" onClick={() => cycleOption("implants", -1)}>◀ Implants</button>
              <button type="button" onClick={() => cycleOption("implants", 1)}>Implants ▶</button>
            </div>

            <div className="identity-summary-card">
              <h2>{firstName || "Prenom"} {lastName || "Nom"}</h2>
              <p>{background}</p>
              <p className="identity-summary-sub">Profil chrome evolutif: les implants rares changent visuellement selon ton niveau de hack.</p>
            </div>
          </section>
        </div>

        <footer className="identity-protocol-footer">
          {error ? <span className="identity-error">{error}</span> : <span>Validation irreversible du profil terrain.</span>}
          <button type="button" onClick={submit}>Valider la nouvelle identite</button>
        </footer>
      </div>
    </div>
  );
}