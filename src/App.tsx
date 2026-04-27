import { useEffect, useState, type CSSProperties } from "react";
import { Desktop } from "./ui/os/Desktop";
import { HopeDialogOverlay } from "./ui/components/HopeDialogOverlay";
import { NarrativeBackground } from "./ui/components/NarrativeBackground";
import { eventBus } from "./game/core/EventBus";
import { loadAvatarProfile, saveAvatarProfile } from "./game/core/avatarProfile";
import { DEFAULT_MISSION_NODE_ID, type MissionNodeId } from "./game/core/netMap";
import { CharacterCreator } from "./ui/os/CharacterCreator";
import type { SystemCrashPayload } from "./game/core/EventBus";

type CrashPhase = "idle" | "checklist" | "hope" | "glitch" | "blackout";

export default function App() {
  const [splashActive, setSplashActive] = useState(true);
  const [osActive, setOsActive] = useState(false);
  const [desktopSessionId, setDesktopSessionId] = useState(0);
  const [crashPhase, setCrashPhase] = useState<CrashPhase>("idle");
  const [crashPayload, setCrashPayload] = useState<SystemCrashPayload | null>(null);
  const [creatorActive, setCreatorActive] = useState(false);
  const [postCreationMessage, setPostCreationMessage] = useState<string | null>(null);
  const [messengerSeed, setMessengerSeed] = useState<string | null>(null);
  const [splashLineIndex, setSplashLineIndex] = useState(0);
  const [desktopInstantStart, setDesktopInstantStart] = useState(false);
  const [selectedMissionNodeId, setSelectedMissionNodeId] = useState<MissionNodeId>(DEFAULT_MISSION_NODE_ID);

  const splashLines = [
    "Decryptage des protocoles de securite...",
    "Injection de la nouvelle identite clandestine..."
  ];

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashActive(false), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!splashActive) {
      return;
    }

    const interval = window.setInterval(() => {
      setSplashLineIndex((prev) => (prev + 1) % splashLines.length);
    }, 760);
    return () => window.clearInterval(interval);
  }, [splashActive, splashLines.length]);

  useEffect(() => {
    const onPcOpen = () => {
      setDesktopInstantStart(false);
      setDesktopSessionId((prev) => prev + 1);
      setOsActive(true);
    };
    const onSystemCrash = (payload: SystemCrashPayload) => {
      setOsActive(false);
      setCrashPayload(payload);
      setCrashPhase("checklist");
    };

    const onIdentityCreated = (payload: { fullName: string }) => {
      setCreatorActive(false);
      setCrashPhase("idle");
      setPostCreationMessage(`Bienvenue, ${payload.fullName}. Un fichier t'attend : OPERATIONS_H2S.txt sur le bureau. Lis-le avant la mission.`);
      setMessengerSeed(`Bienvenue, ${payload.fullName}. Un fichier t'attend : OPERATIONS_H2S.txt sur le bureau. Lis-le avant la mission.`);
      setDesktopInstantStart(false);
      setDesktopSessionId((prev) => prev + 1);
      setOsActive(true);
      window.setTimeout(() => {
        setPostCreationMessage(null);
      }, 4200);
    };

    const onEnforcerDetected = () => {
      setDesktopInstantStart(true);
      setOsActive(true);
    };

    eventBus.on("pc:open", onPcOpen);
    eventBus.on("system:crash", onSystemCrash);
    eventBus.on("identity:created", onIdentityCreated);
    eventBus.on("enforcer:detected", onEnforcerDetected);
    return () => {
      eventBus.off("pc:open", onPcOpen);
      eventBus.off("system:crash", onSystemCrash);
      eventBus.off("identity:created", onIdentityCreated);
      eventBus.off("enforcer:detected", onEnforcerDetected);
    };
  }, []);

  // Open OS automatically after splash ends (no Phaser pc:open needed)
  useEffect(() => {
    if (splashActive) return;
    const profile = loadAvatarProfile();
    const needsCreator = profile.mission.identityCorruptedDeleted && !profile.identity.created;
    if (needsCreator) {
      setCreatorActive(true);
    } else {
      setOsActive(true);
    }
  }, [splashActive]);

  useEffect(() => {
    if (crashPhase === "idle") {
      return;
    }

    const delays: Record<Exclude<CrashPhase, "idle">, number> = {
      checklist: 1000,
      hope: 1200,
      glitch: 3000,
      blackout: 380
    };
    const nextPhase: Record<Exclude<CrashPhase, "idle">, CrashPhase> = {
      checklist: "hope",
      hope: "glitch",
      glitch: "blackout",
      blackout: "idle"
    };

    const timer = window.setTimeout(() => {
      const next = nextPhase[crashPhase as Exclude<CrashPhase, "idle">];
      if (crashPhase === "blackout") {
        setCreatorActive(true);
        setCrashPhase("idle");
        return;
      }
      setCrashPhase(next);
    }, delays[crashPhase as Exclude<CrashPhase, "idle">]);

    return () => window.clearTimeout(timer);
  }, [crashPhase]);

  return (
    <div style={appStyle}>
      <NarrativeBackground blurred={osActive || crashPhase !== "idle" || creatorActive} />
      {osActive && (
        <Desktop
          key={desktopSessionId}
          onClose={() => setOsActive(false)}
          messengerSeed={messengerSeed}
          instantStart={desktopInstantStart}
          selectedMissionNodeId={selectedMissionNodeId}
          onMissionSelect={(id) => {
            setSelectedMissionNodeId(id);
            // Start mission02 when citizen-bank is selected
            if (id === "citizen-bank") {
              const profile = loadAvatarProfile();
              if (!profile.mission.mission02Started) {
                saveAvatarProfile({ ...profile, mission: { ...profile.mission, mission02Started: true } });
              }
            }
          }}
        />
      )}
      {crashPhase !== "idle" && crashPayload && <SystemCrashOverlay phase={crashPhase} payload={crashPayload} />}
      {creatorActive && <CharacterCreator onComplete={(fullName) => eventBus.emit("identity:created", { fullName })} />}
      {postCreationMessage && <HopeToast message={postCreationMessage} />}
      <HopeDialogOverlay />
      {splashActive && (
        <div className="startup-splash" role="img" aria-label="Splash Screen">
          <img src="/assets/ui/portraits/Regard à travers la fenetre.png" alt="Regard a travers la fenetre" />
          <p>{splashLines[splashLineIndex]}</p>
        </div>
      )}
    </div>
  );
}

function SystemCrashOverlay({ phase, payload }: { phase: CrashPhase; payload: SystemCrashPayload }) {
  if (phase === "blackout") {
    return <div className="crash-blackout" />;
  }

  return (
    <div className={`crash-sequence-root ${phase === "glitch" ? "is-glitching" : ""}`}>
      <div className="crash-sequence-panel">
        {phase === "checklist" && (
          <div className="crash-sequence-checklist">
            {payload.checklist.map((item) => (
              <p key={item}>{item}</p>
            ))}
          </div>
        )}
        {phase === "hope" && (
          <div className="crash-sequence-hope">
            <span>H0pe</span>
            <h2>{payload.finalMessage}</h2>
          </div>
        )}
        {phase === "glitch" && (
          <div className="crash-sequence-glitch">
            <p>{payload.finalMessage}</p>
            <p>signal fracture :: rewriting visual buffer :: memory bleeding</p>
            <p>hold fast</p>
          </div>
        )}
      </div>
    </div>
  );
}

function HopeToast({ message }: { message: string }) {
  return (
    <div style={hopeToastStyle}>
      <strong style={hopeToastTitleStyle}>H0pe</strong>
      <span>{message}</span>
    </div>
  );
}

const appStyle: CSSProperties = {
  width: "100vw",
  height: "100vh",
  position: "relative",
  overflow: "hidden",
  background: "#000"
};

const hopeToastStyle: CSSProperties = {
  position: "absolute",
  left: 24,
  bottom: 24,
  zIndex: 65,
  display: "grid",
  gap: 4,
  padding: "14px 16px",
  borderRadius: 12,
  border: "1px solid rgba(34, 240, 255, 0.42)",
  background: "rgba(3, 10, 14, 0.88)",
  color: "#cff9ff",
  fontFamily: '"Courier New", monospace',
  maxWidth: 460,
  boxShadow: "0 0 24px rgba(34, 240, 255, 0.14)"
};

const hopeToastTitleStyle: CSSProperties = {
  color: "#22f0ff"
};
