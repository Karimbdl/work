import { useEffect, useState } from "react";
import { eventBus } from "../../game/core/EventBus";
import { loadAvatarProfile } from "../../game/core/avatarProfile";

export type BackgroundScene = "hideout" | "city" | "server" | "window";

const SCENE_ASSETS: Record<BackgroundScene, string> = {
  hideout: "/assets/ui/portraits/NETRUNNER_male_1.png",
  city:    "/assets/ui/portraits/Ville.png",
  server:  "/assets/ui/portraits/NETRUNNER_male_equipement_3.png",
  window:  "/assets/ui/portraits/Regard à travers la fenetre.png"
};

const SCENE_LABELS: Record<BackgroundScene, string> = {
  hideout: "PLANQUE :: DISTRICT-7",
  city:    "VILLE :: SECTEUR-7B",
  server:  "SALLE_SERVEURS :: NODE-9",
  window:  "FENETRE :: ZONE FRANCHE"
};

// Stable particle array — computed once, never regenerated on re-render
const PARTICLES = Array.from({ length: 32 }, (_, i) => ({
  id:       i,
  left:     `${(i * 37.1 + 7) % 100}%`,
  top:      `${(i * 61.3 + 13) % 100}%`,
  size:     1 + (i % 3),
  duration: `${2.5 + (i % 4)}s`,
  delay:    `${(i * 0.37) % 6}s`,
  cyan:     i % 2 === 0,
  big:      i % 7 === 0
}));

type Props = {
  blurred?: boolean;
  scene?: BackgroundScene;
};

export function NarrativeBackground({ blurred = false, scene }: Props) {
  const [activeScene, setActiveScene] = useState<BackgroundScene>(() => {
    const profile = loadAvatarProfile();
    if (profile.heat > 70) return "city";
    return scene ?? "hideout";
  });

  const [fading, setFading] = useState(false);

  const switchScene = (next: BackgroundScene) => {
    if (next === activeScene) return;
    setFading(true);
    window.setTimeout(() => {
      setActiveScene(next);
      setFading(false);
    }, 380);
  };

  useEffect(() => {
    if (scene) switchScene(scene);
  }, [scene]);  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onEnforcer = () => switchScene("city");
    eventBus.on("enforcer:detected", onEnforcer);
    return () => eventBus.off("enforcer:detected", onEnforcer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      className="narrative-bg"
      style={{
        filter: blurred ? "blur(3px) brightness(0.55)" : "none",
        transition: "filter 0.4s ease"
      }}
    >
      {/* Background image */}
      <div
        className={`narrative-bg-image ${fading ? "is-fading" : ""}`}
        style={{ backgroundImage: `url('${SCENE_ASSETS[activeScene]}')` }}
      />

      {/* Atmospheric overlays */}
      <div className="narrative-bg-overlay" />
      <div className="narrative-bg-scanlines" />
      <div className="narrative-bg-vignette" />
      <div className="narrative-bg-noise" />

      {/* Location label */}
      <div className="narrative-bg-label">{SCENE_LABELS[activeScene]}</div>

      {/* Neon floating particles */}
      {PARTICLES.map((p) => (
        <div
          key={p.id}
          className={`narrative-particle ${p.big ? "is-big" : ""}`}
          style={{
            left:             p.left,
            top:              p.top,
            width:            `${p.size}px`,
            height:           `${p.size}px`,
            background:       p.cyan ? "#00ffc8" : "#0088ff",
            animationDuration: p.duration,
            animationDelay:   p.delay
          }}
        />
      ))}
    </div>
  );
}
