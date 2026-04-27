import { useEffect, useMemo, useRef, useState } from "react";
import {
  getAvatarDisplayName,
  loadAvatarProfile,
  saveAvatarProfile,
  type AvatarProfile
} from "../../game/core/avatarProfile";
import { eventBus, type EnforcerDetectedPayload } from "../../game/core/EventBus";
import { getActiveEquipmentDisplay } from "../../game/core/equipmentBonus";
import { TerminalApp } from "./apps/TerminalApp";
import { FileExplorerApp } from "./apps/FileExplorerApp";
import { MessengerApp } from "./apps/MessengerApp";
import { NotesApp } from "./apps/NotesApp";
import { BrowserApp } from "./apps/BrowserApp";
import { NewsFeedApp } from "./apps/NewsFeedApp";
import { CombatSystem } from "./apps/CombatSystem";
import { NetExplorerApp } from "./apps/NetExplorerApp";
import { ScriptManagerApp } from "./apps/ScriptManagerApp";
import { H2SAcademyApp } from "./apps/H2SAcademyApp";
import { getMissionNodeById, type MissionNodeId } from "../../game/core/netMap";

type AppId =
  | "terminal"
  | "explorer"
  | "messenger"
  | "notes"
  | "browser"
  | "news"
  | "net-explorer"
  | "script-manager"
  | "h2s-academy";

type WindowState = {
  instanceId: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
};

const BOOT_LINES = [
  "BIOS v4.2.1 :: H2S Clandestine Node :: District-7 Relay",
  "Initializing secure enclave... [OK]",
  "Loading kernel modules: net_veil, ghost_fs, anon_proxy... [OK]",
  "Mounting encrypted volume /dev/sda3... [OK]",
  "Starting VPN daemon: ghost-route-9f2a... [OK]",
  "Establishing TOR circuit: 3 relays confirmed... [OK]",
  "Loading H2S-OS v0.9.3 :: ubuntu-shadow build...",
  "Checking identity certificates... [ANONYMOUS]",
  "Loading user environment: operator@H2S_NetNode...",
  "WARNING: Government trace protocol active in sector 7",
  "Bypassing surveillance layer... [OK]",
  "Desktop environment starting...",
];

const BATTERY_LEVEL = 73;

type DragState = {
  instanceId: string;
  offsetX: number;
  offsetY: number;
} | null;

type IncomingMessage = {
  from: string;
  text: string;
};

export function Desktop({
  onClose,
  messengerSeed,
  instantStart = false,
  selectedMissionNodeId,
  onMissionSelect
}: {
  onClose: () => void;
  messengerSeed?: string | null;
  instantStart?: boolean;
  selectedMissionNodeId: MissionNodeId;
  onMissionSelect: (id: MissionNodeId) => void;
}) {
  const [bootPhase, setBootPhase] = useState<"booting" | "running">(instantStart ? "running" : "booting");
  const [bootLines, setBootLines] = useState<string[]>([]);
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [drag, setDrag] = useState<DragState>(null);
  const [terminalInboxes, setTerminalInboxes] = useState<Record<string, IncomingMessage[]>>({});
  const [focusedTerminalId, setFocusedTerminalId] = useState<string | null>(null);
  const [profile, setProfile] = useState<AvatarProfile>(() => loadAvatarProfile());
  const [messengerNotif, setMessengerNotif] = useState(true);
  const [enforcerAlert, setEnforcerAlert] = useState<string | null>(null);
  const [combatEnemyPortrait, setCombatEnemyPortrait] = useState<EnforcerDetectedPayload["enemyPortrait"] | null>(null);
  const [combatEnemyType, setCombatEnemyType] = useState<"standard" | "elite">("standard");
  const [alarmActive, setAlarmActive] = useState(false);
  const [mission02Victory, setMission02Victory] = useState(false);
  const maxZ = useRef(40);
  const nextWindowIndex = useRef(1);
  const activeMissionNode = getMissionNodeById(selectedMissionNodeId);
  const isMission02Active = activeMissionNode.missionId === "mission02";
  const traceMultiplierForMission = isMission02Active ? (activeMissionNode.traceMultiplier * 2) : activeMissionNode.traceMultiplier;
  const equipmentWarningMessage = useMemo(() => {
    const hasNoMilitaryGear =
      !profile.owned.includes("military-grade-deck") &&
      !profile.owned.includes("proxy-chain-v4") &&
      !profile.owned.includes("logic-bomb-v2");
    const hasEnoughCredits = profile.credits > 400;
    if (hasNoMilitaryGear && hasEnoughCredits && instantStart) {
      return "Ton vieux deck ressemble a une calculatrice. Va au Black Market, prends du matos de pointe si tu veux approcher la banque sans finir grille.";
    }
    return null;
  }, [profile.owned, profile.credits, instantStart]);

  // Boot sequence
  useEffect(() => {
    if (instantStart) {
      setBootPhase("running");
      setBootLines([]);
      return;
    }

    let i = 0;
    const interval = setInterval(() => {
      if (i < BOOT_LINES.length) {
        setBootLines((prev) => [...prev, BOOT_LINES[i]]);
        i++;
      } else {
        clearInterval(interval);
        setTimeout(() => setBootPhase("running"), 600);
      }
    }, 180);
    return () => clearInterval(interval);
  }, []);

  const getAppTitle = (appId: AppId): string => {
    if (appId === "terminal") return "Kali-Core";
    if (appId === "explorer") return "Fichiers";
    if (appId === "messenger") return "H2S-Messenger";
    if (appId === "notes") return "Notes";
    if (appId === "browser") return "Ghost Browser";
    if (appId === "net-explorer") return "Net-Explorer";
    if (appId === "script-manager") return "Script-Manager";
    if (appId === "h2s-academy") return "NEURAL-SYNC :: Induction";
    return "News Wire";
  };

  const defaultWindowRect = (appId: AppId): { x: number; y: number; width: number; height: number } => {
    if (appId === "terminal") return { x: 80, y: 40, width: 860, height: 560 };
    if (appId === "explorer") return { x: 160, y: 60, width: 820, height: 520 };
    if (appId === "messenger") return { x: 240, y: 60, width: 680, height: 500 };
    if (appId === "notes") return { x: 300, y: 80, width: 580, height: 460 };
    if (appId === "browser") return { x: 180, y: 50, width: 900, height: 560 };
    if (appId === "net-explorer") return { x: 190, y: 56, width: 960, height: 560 };
    if (appId === "script-manager") return { x: 300, y: 100, width: 580, height: 480 };
    if (appId === "h2s-academy") return { x: 140, y: 48, width: 980, height: 580 };
    return { x: 220, y: 60, width: 860, height: 500 };
  };

  const createWindow = (appId: AppId, opts?: { forceNew?: boolean }): string => {
    if (!opts?.forceNew && appId !== "terminal") {
      const existing = windows.find((windowState) => windowState.appId === appId);
      if (existing) {
        maxZ.current += 1;
        setWindows((prev) =>
          prev.map((windowState) =>
            windowState.instanceId === existing.instanceId
              ? { ...windowState, zIndex: maxZ.current, minimized: false }
              : windowState
          )
        );
        return existing.instanceId;
      }
    }

    const rect = defaultWindowRect(appId);
    const instanceId = `${appId}-${nextWindowIndex.current++}`;
    maxZ.current += 1;

    const windowState: WindowState = {
      instanceId,
      appId,
      title: getAppTitle(appId),
      x: rect.x + (nextWindowIndex.current % 6) * 14,
      y: rect.y + (nextWindowIndex.current % 6) * 10,
      width: rect.width,
      height: rect.height,
      zIndex: maxZ.current,
      minimized: false
    };

    setWindows((prev) => [...prev, windowState]);

    if (appId === "terminal") {
      setTerminalInboxes((prev) => ({ ...prev, [instanceId]: prev[instanceId] ?? [] }));
      setFocusedTerminalId(instanceId);
    }

    if (appId === "messenger") {
      setMessengerNotif(false);
    }

    return instanceId;
  };

  const minimizeWindow = (instanceId: string): void => {
    setWindows((prev) => prev.map((w) => (w.instanceId === instanceId ? { ...w, minimized: true } : w)));
  };

  const restoreWindow = (instanceId: string): void => {
    maxZ.current += 1;
    setWindows((prev) => prev.map((w) => (w.instanceId === instanceId ? { ...w, minimized: false, zIndex: maxZ.current } : w)));
  };

  const bringToFront = (instanceId: string): void => {
    maxZ.current += 1;
    setWindows((prev) =>
      prev.map((w) => (w.instanceId === instanceId ? { ...w, zIndex: maxZ.current, minimized: false } : w))
    );

    const target = windows.find((w) => w.instanceId === instanceId);
    if (target?.appId === "terminal") {
      setFocusedTerminalId(instanceId);
    }
  };

  const closeWindow = (instanceId: string): void => {
    setWindows((prev) => prev.filter((w) => w.instanceId !== instanceId));
    setTerminalInboxes((prev) => {
      if (!prev[instanceId]) return prev;
      const { [instanceId]: _removed, ...rest } = prev;
      return rest;
    });
    if (focusedTerminalId === instanceId) setFocusedTerminalId(null);
  };

  useEffect(() => {
    const onMouseMove = (event: MouseEvent) => {
      if (!drag) return;
      const nextX = Math.max(0, event.clientX - drag.offsetX);
      const nextY = Math.max(0, event.clientY - drag.offsetY);
      setWindows((prev) =>
        prev.map((w) => (w.instanceId === drag.instanceId ? { ...w, x: nextX, y: nextY } : w))
      );
    };
    const onMouseUp = () => setDrag(null);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [drag]);

  useEffect(() => {
    const syncProfile = () => setProfile(loadAvatarProfile());
    window.addEventListener("h2s:avatar-profile-updated", syncProfile);
    return () => window.removeEventListener("h2s:avatar-profile-updated", syncProfile);
  }, []);

  useEffect(() => {
    if (mission02Victory) {
      // Display victory message
      setEnforcerAlert("Bravo fantôme. On a ce qu'il nous faut. Le District 7 va mettre du temps à s'en remettre.");
      window.setTimeout(() => {
        setMission02Victory(false);
        setEnforcerAlert(null);
      }, 5000);
    }
  }, [mission02Victory]);

  useEffect(() => {
    const onEnforcerDetected = () => {
      setEnforcerAlert("Alerte : Patrouille d'Enforcers detectee dans votre secteur");
      const isElite = activeMissionNode.alarmEnemy === "elite";
      setCombatEnemyPortrait(isElite ? "/assets/ui/portraits/Enforcers 2.png" : "/assets/ui/portraits/Enforcers 1.png");
      setCombatEnemyType(isElite ? "elite" : "standard");
      window.setTimeout(() => setEnforcerAlert(null), 3800);
    };

    eventBus.on("enforcer:detected", onEnforcerDetected);
    return () => eventBus.off("enforcer:detected", onEnforcerDetected);
  }, [instantStart]);

  const openApp = (appId: AppId): void => {
    createWindow(appId, { forceNew: appId === "terminal" });
  };

  const desktopIcons = [
    { id: "net-explorer", label: "Net-Explorer", glyph: "🛰", action: () => openApp("net-explorer") },
    { id: "messenger", label: "H2S-Messenger", glyph: "✉", action: () => openApp("messenger") },
    { id: "terminal", label: "Kali-Core", glyph: "⌨", action: () => openApp("terminal") },
    { id: "h2s-academy", label: "NEURAL-SYNC", glyph: "⚡", action: () => openApp("h2s-academy") },
    { id: "explorer", label: "Fichiers", glyph: "📁", action: () => openApp("explorer") },
    { id: "notes", label: "Notes", glyph: "📝", action: () => openApp("notes") },
    { id: "script-manager", label: "Script-Manager", glyph: "⚙", action: () => openApp("script-manager") },
    { id: "browser", label: "Ghost Browser", glyph: "🌐", action: () => openApp("browser") },
    { id: "news", label: "News Wire", glyph: "📡", action: () => openApp("news") },
  ];

  const now = new Date();
  const timeLabel = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const dateLabel = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/2026`;
  const operatorLabel = getAvatarDisplayName(profile);
  const statsLabel = `H${profile.skills.hacking} S${profile.skills.stealth} L${profile.skills.logic} O${profile.skills.social}`;
  const activeEquipment = getActiveEquipmentDisplay(profile);
  const equipmentDisplay = activeEquipment.map((e) => `${e.icon} ${e.label}`).join(" ");

  if (bootPhase === "booting") {
    return (
      <div className="os-boot-screen">
        <div className="os-boot-log">
          {bootLines.map((line, i) => (
            <div key={i} className="os-boot-line">{line}</div>
          ))}
          <span className="os-boot-cursor">_</span>
        </div>
      </div>
    );
  }

  return (
    <div className="desktop-root" style={{
      backgroundImage: "url('/assets/ui/portraits/Ville.png')",
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundColor: profile.heat > 70 ? "rgba(255, 20, 20, 0.15)" : undefined,
      backgroundBlendMode: profile.heat > 70 ? "multiply" : undefined,
      ...(alarmActive ? { boxShadow: "inset 0 0 40px rgba(255, 0, 0, 0.3), inset 0 0 0 2px rgba(255, 0, 0, 0.8)" } : {}),
      ...(profile.heat > 70 ? { boxShadow: "inset 0 0 60px rgba(255, 50, 50, 0.5)" } : {})
    }}>
      {/* Desktop icons (top-left grid) */}
      <div className="desktop-icons-grid">
        {desktopIcons.map((icon) => (
          <button
            key={icon.id}
            type="button"
            className="desktop-icon"
            onDoubleClick={icon.action}
            onClick={icon.action}
          >
            <span className="desktop-icon-glyph">{icon.glyph}</span>
            <span className="desktop-icon-label">{icon.label}</span>
            {icon.id === "messenger" && messengerNotif && (
              <span className="desktop-notif-badge">1</span>
            )}
          </button>
        ))}
      </div>

      {/* H0pe notification popup */}
      {messengerNotif && (
        <div className="desktop-notif-popup" onClick={() => openApp("messenger")}>
          <span className="desktop-notif-sender">H0pe</span>
          <span className="desktop-notif-text">{equipmentWarningMessage ?? messengerSeed ?? "On t'a tout pris, meme ton nom. Ouvre H2S-Messenger."}</span>
        </div>
      )}

      {enforcerAlert && (
        <div className="desktop-enforcer-alert">
          {enforcerAlert}
        </div>
      )}

      {/* Windows */}
      {windows.map((w) =>
        w.minimized ? null : (
          <section
            key={w.instanceId}
            className="os-window"
            style={{ width: w.width, height: w.height, left: w.x, top: w.y, zIndex: w.zIndex }}
            onMouseDown={() => bringToFront(w.instanceId)}
          >
            <header
              className="os-window-titlebar"
              onMouseDown={(event) => {
                bringToFront(w.instanceId);
                const rect = (event.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
                setDrag({ instanceId: w.instanceId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top });
              }}
            >
              <span className="os-window-title">{w.title}</span>
              <div className="os-window-controls">
                <button type="button" className="os-btn-minimize" onClick={(e) => { e.stopPropagation(); minimizeWindow(w.instanceId); }}>─</button>
                <button type="button" className="os-btn-close" onClick={(e) => { e.stopPropagation(); closeWindow(w.instanceId); }}>✕</button>
              </div>
            </header>
            <div className="os-window-body">
              {w.appId === "terminal" && (
                <TerminalApp
                  incomingMessages={terminalInboxes[w.instanceId] ?? []}
                  traceGainMultiplier={traceMultiplierForMission}
                  isMission02={isMission02Active}
                  onMission02Alarm={() => setAlarmActive(true)}
                />
              )}
              {w.appId === "explorer" && (
                <FileExplorerApp
                  onOpenTerminal={() => openApp("terminal")}
                  onOpenNotes={() => openApp("notes")}
                  onOpenBrowser={() => openApp("browser")}
                  onOpenNews={() => openApp("news")}
                />
              )}
              {w.appId === "messenger" && <MessengerApp onOpenTerminal={() => openApp("terminal")} injectedMessage={messengerSeed} />}
              {w.appId === "notes" && <NotesApp />}
              {w.appId === "browser" && <BrowserApp onOpenNews={() => openApp("news")} />}
              {w.appId === "news" && <NewsFeedApp />}
              {w.appId === "script-manager" && <ScriptManagerApp />}
              {w.appId === "h2s-academy" && <H2SAcademyApp />}
              {w.appId === "net-explorer" && (
                <NetExplorerApp
                  selectedNodeId={selectedMissionNodeId}
                  onSelectNode={onMissionSelect}
                  onOpenTerminal={() => openApp("terminal")}
                />
              )}
            </div>
          </section>
        )
      )}

      {/* Bottom Taskbar */}
      <nav className="os-taskbar">
        <div className="os-taskbar-left">
          <button type="button" className="os-taskbar-close-pc" onClick={onClose}>⏻ Quitter</button>
          <span className="os-taskbar-sep" />
          {desktopIcons.map((icon) => (
            <button key={icon.id} type="button" className="os-taskbar-launcher" onClick={icon.action} title={icon.label}>
              {icon.glyph}
            </button>
          ))}
        </div>
        <div className="os-taskbar-windows">
          {windows.map((w) => (
            <button
              key={w.instanceId}
              type="button"
              className={`os-taskbar-window-btn ${w.minimized ? "" : "is-active"}`}
              onClick={() => w.minimized ? restoreWindow(w.instanceId) : minimizeWindow(w.instanceId)}
            >
              {w.title}
            </button>
          ))}
        </div>
        <div className="os-taskbar-right">
          <span className="os-taskbar-info">ID {operatorLabel}</span>
          <span className="os-taskbar-sep" />
          <span className="os-taskbar-info">{statsLabel}</span>
          <span className="os-taskbar-sep" />
          <span className="os-taskbar-info">▣ {profile.credits} cr</span>
          <span className="os-taskbar-sep" />
          {equipmentDisplay && (
            <>
              <span className="os-taskbar-info" title="Équipements actifs">{equipmentDisplay}</span>
              <span className="os-taskbar-sep" />
            </>
          )}
          <span className="os-taskbar-info">NODE {activeMissionNode.name}</span>
          <span className="os-taskbar-sep" />
          <span className="os-taskbar-info">TRACE x{activeMissionNode.traceMultiplier.toFixed(2)}</span>
          <span className="os-taskbar-sep" />
          <span
            className="os-taskbar-heat"
            style={{
              color:
                profile.heat > 70
                  ? "#ff4444"
                  : profile.heat > 30
                  ? "#ffaa00"
                  : "#44ff44"
            }}
          >
            HEAT {Math.round(profile.heat)}%
          </span>
          <span className="os-taskbar-sep" />
          <span className="os-taskbar-battery">🔋 {BATTERY_LEVEL}%</span>
          <span className="os-taskbar-sep" />
          <span className="os-taskbar-clock">
            <span className="os-taskbar-time">{timeLabel}</span>
            <span className="os-taskbar-date">{dateLabel}</span>
          </span>
        </div>
      </nav>

      {combatEnemyPortrait && (
        <div
          className="combat-focus-wrapper"
          style={{ zIndex: maxZ.current + 1 }}
          onMouseDown={() => { maxZ.current += 1; }}
        >
          <CombatSystem
            enemyPortrait={combatEnemyPortrait}
            enemyHpMultiplier={activeMissionNode.combatMultiplier}
            enemyDamageMultiplier={activeMissionNode.combatMultiplier}
            enemyType={combatEnemyType}
            heat={profile.heat}
            onClose={() => {
              setCombatEnemyPortrait(null);
              // Reward mission02 victory
              if (isMission02Active && profile.mission.mission02Started && !profile.mission.mission02Completed) {
                const newHeat = Math.min(100, profile.heat + 40);
                const updated = { ...profile, mission: { ...profile.mission, mission02Completed: true }, credits: profile.credits + 1500, owned: [...profile.owned, "hope-optic"], heat: newHeat };
                setProfile(updated);
                saveAvatarProfile(updated);
                setMission02Victory(true);
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
