import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { getHopeReaction } from "../../../game/core/hopePersonality";
import { eventBus } from "../../../game/core/EventBus";
import { loadAvatarProfile } from "../../../game/core/avatarProfile";
import { getEquipmentBonus } from "../../../game/core/equipmentBonus";
import {
  runTerminalCommand,
  type TerminalState
} from "../../components/Terminal/terminalEngine";

type TerminalLine = {
  id: string;
  from: string;
  text: string;
};

type IncomingMessage = {
  from: string;
  text: string;
};

type TerminalAppProps = {
  incomingMessages: IncomingMessage[];
  traceGainMultiplier?: number;
  isMission02?: boolean;
  onMission02Alarm?: () => void;
};

export function TerminalApp({ incomingMessages, traceGainMultiplier = 1, isMission02 = false, onMission02Alarm }: TerminalAppProps) {
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [command, setCommand] = useState("");
  const [bootFlicker, setBootFlicker] = useState(true);
  const [isTraceGlitching, setIsTraceGlitching] = useState(false);
  const [state, setState] = useState<TerminalState>({
    cwd: "/home/operator",
    connectedHost: null
  });
  const [traceLevel, setTraceLevel] = useState(0);
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const traceFiredRef    = useRef(false);
  const alarmFiredRef    = useRef(false);
  const traceIntervalRef = useRef<ReturnType<typeof window.setInterval> | null>(null);
  const inputRef    = useRef<HTMLInputElement | null>(null);
  const consoleRef  = useRef<HTMLDivElement | null>(null);
  const bottomRef   = useRef<HTMLDivElement | null>(null);
  const consumedIncomingRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setBootFlicker(false), 1200);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(focusTimer);
    };
  }, []);

  useEffect(() => {
    if (incomingMessages.length <= consumedIncomingRef.current) {
      return;
    }

    const next = incomingMessages.slice(consumedIncomingRef.current);
    consumedIncomingRef.current = incomingMessages.length;

    setLines((prev) => [
      ...prev,
      ...next.map((msg) => ({
        id: `${Date.now()}-${Math.random()}`,
        from: msg.from,
        text: msg.text
      }))
    ]);
  }, [incomingMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  // Bump trace level (+bonus %). Emits enforcer:detected at 100% if Mission 01 unlocked.
  const bumpTrace = (bonus: number, traceResistance: number = 0): void => {
    const resistanceReduction = 1 - Math.max(0, Math.min(90, traceResistance)) / 100;
    const actualBonus = Math.max(1, Math.round(bonus * resistanceReduction));
    setTraceLevel((prev) => {
      const next = Math.min(100, prev + actualBonus);
      if (next >= 100 && !traceFiredRef.current) {
        traceFiredRef.current = true;
        window.setTimeout(() => {
          const profile = loadAvatarProfile();
          if (profile.mission.mission01Completed) {
            eventBus.emit("enforcer:detected", {
              enemyPortrait: "/assets/ui/portraits/Enforcers 1.png",
              threatLevel: "high"
            });
          }
        }, 200);
      }
      return next;
    });
  };

  // Passive trace increment while SSH session is active; resets on disconnect.
  useEffect(() => {
    if (state.connectedHost) {
      const profile = loadAvatarProfile();
      const equipBonus = getEquipmentBonus(profile);
      traceFiredRef.current = false;
      traceIntervalRef.current = window.setInterval(() => {
        setTraceLevel((prev) => {
          const passiveGain = Math.max(1, Math.round(3 * traceGainMultiplier));
          const resistanceReduction = 1 - Math.max(0, Math.min(90, equipBonus.traceResistance)) / 100;
          const actualGain = Math.max(1, Math.round(passiveGain * resistanceReduction));
          const next = Math.min(100, prev + actualGain);
          if (next >= 100 && !traceFiredRef.current) {
            traceFiredRef.current = true;
            window.clearInterval(traceIntervalRef.current!);
            const profile = loadAvatarProfile();
            if (profile.mission.mission01Completed) {
              window.setTimeout(() => {
                eventBus.emit("enforcer:detected", {
                  enemyPortrait: "/assets/ui/portraits/Enforcers 1.png",
                  threatLevel: "high"
                });
              }, 200);
            }
          }
          return next;
        });
      }, 4000);
    } else {
      if (traceIntervalRef.current !== null) {
        window.clearInterval(traceIntervalRef.current);
        traceIntervalRef.current = null;
      }
      setTraceLevel(0);
      traceFiredRef.current = false;
    }
    return () => {
      if (traceIntervalRef.current !== null) {
        window.clearInterval(traceIntervalRef.current);
      }
    };
  }, [state.connectedHost]);

  // Trigger mission02 alarm at 50% trace
  useEffect(() => {
    if (isMission02 && traceLevel >= 50 && !alarmFiredRef.current) {
      alarmFiredRef.current = true;
      pushLine("SYS_ALERT", "[ ALARME SECURITE ] Intrusion en cours. Sentinelle Elite deployee.");
      window.setTimeout(() => {
        const profile = loadAvatarProfile();
        if (profile.mission.mission01Completed) {
          eventBus.emit("enforcer:detected", {
            enemyPortrait: "/assets/ui/portraits/Enforcers 2.png",
            threatLevel: "high"
          });
        }
        onMission02Alarm?.();
      }, 600);
    }
  }, [isMission02, traceLevel, onMission02Alarm]);

  const promptHost = state.connectedHost ?? "H2S_NetNode";
  const promptLabel = `[user@${promptHost} ~]$`;

  const pushLine = (from: string, text: string): void => {
    setLines((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        from,
        text
      }
    ]);
  };

  const maybeTriggerTraceGlitch = (raw: string, equipBonus: ReturnType<typeof getEquipmentBonus>): void => {
    const lower = raw.toLowerCase();
    if (lower.startsWith("ssh") || lower.startsWith("nmap") || lower.startsWith("rm ")) {
      setIsTraceGlitching(true);
      window.setTimeout(() => setIsTraceGlitching(false), 640);
      pushLine("SYS_ALERT", "[ GOUVERNEMENT UNIQUE ] tentative de traçage detectee...");
      if (state.connectedHost) {
        bumpTrace(Math.max(2, Math.round(18 * traceGainMultiplier)), equipBonus.traceResistance);
      }
    }
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation();

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (cmdHistory.length === 0) return;
      const nextIdx = Math.min(historyIdx + 1, cmdHistory.length - 1);
      setHistoryIdx(nextIdx);
      setCommand(cmdHistory[cmdHistory.length - 1 - nextIdx]);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setCommand("");
        return;
      }
      const nextIdx = historyIdx - 1;
      setHistoryIdx(nextIdx);
      setCommand(cmdHistory[cmdHistory.length - 1 - nextIdx]);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      submitCommand();
    }
  };

  const submitCommand = (): void => {
    const raw = command.trim();
    setCommand("");
    setHistoryIdx(-1);

    if (!raw) {
      return;
    }

    // Track command history (max 100 entries)
    setCmdHistory((prev) => {
      const next = [...prev, raw];
      return next.length > 100 ? next.slice(-100) : next;
    });

    const profile = loadAvatarProfile();
    const equipBonus = getEquipmentBonus(profile);

    pushLine(promptLabel, raw);
    maybeTriggerTraceGlitch(raw, equipBonus);
    if (state.connectedHost) {
      const lower = raw.toLowerCase();
      if (!lower.startsWith("ssh") && !lower.startsWith("nmap") && !lower.startsWith("rm ")) {
        bumpTrace(Math.max(1, Math.round(5 * traceGainMultiplier)), equipBonus.traceResistance);
      }
    }

    if (isMission02 && traceLevel >= 50 && !alarmFiredRef.current) {
      alarmFiredRef.current = true;
      pushLine("SYS_ALERT", "[ ALARME SECURITE ] Intrusion detectee. Sentinelle Elite en route.");
      window.setTimeout(() => onMission02Alarm?.(), 800);
    }

    const reply = runTerminalCommand(raw, state);
    const isError = !reply.text || reply.text.startsWith("cat:") || reply.text.startsWith("cd:") ||
                    reply.text.startsWith("ls:") || reply.text.startsWith("rm:") ||
                    reply.text.includes("introuvable") || reply.text.includes("inconnue");

    if (reply.nextState) {
      setState((prev) => ({ ...prev, ...reply.nextState }));
    }

    if (reply.text === "__CLEAR__") {
      setLines([]);
      return;
    }

    if (reply.text) {
      pushLine(reply.from, reply.text);
    }

    // H0pe personality reaction (rule-based, fires independently of mission messages)
    if (!reply.hopeMessage) {
      const reaction = getHopeReaction({
        command: raw,
        isError,
        heat: profile.heat,
        traceLevel,
        missionActive: !!state.connectedHost
      });
      if (reaction) {
        window.setTimeout(() => pushLine("H0pe", reaction.message), 180);
      }
    }

    if (reply.hopeMessage) {
      pushLine("H0pe", reply.hopeMessage);
    }

    if (reply.systemCrash) {
      window.setTimeout(() => {
        eventBus.emit("system:crash", {
          reason: "identity-corruption",
          checklist: ["[OK] DEBTS PURGED", "[OK] IDENTITY ERASED"],
          finalMessage: "H0pe :: plus aucune dette. plus aucune fiche. maintenant, casse-toi du registre."
        });
      }, 220);
    }
    if (isMission02 && traceLevel >= 50 && !alarmFiredRef.current) {
      alarmFiredRef.current = true;
      pushLine("SYS_ALERT", "[ ALARME SECURITE ] Intrusion detectee. Sentinelle Elite en route.");
      window.setTimeout(() => onMission02Alarm?.(), 800);
    }
  };

  return (
    <div className={`os-terminal-window ${isTraceGlitching ? "is-glitching" : ""}`}>
      <div className="terminal-scanlines" />
      {state.connectedHost && (
        <div className="terminal-trace-bar">
          <span className="terminal-trace-label">TRACE</span>
          <div className="terminal-trace-track">
            <div
              className={`terminal-trace-fill${
                traceLevel >= 80 ? " is-critical" : traceLevel >= 50 ? " is-warning" : ""
              }`}
              style={{ width: `${traceLevel}%` }}
            />
          </div>
          <span className="terminal-trace-value">{traceLevel}%</span>
        </div>
      )}
      <div className={`terminal-console ${bootFlicker ? "flicker-on" : ""}`} ref={consoleRef}>
        {lines.length === 0 ? (
          <p className="terminal-line terminal-line-muted">
            H2S-OS :: Kali-Core v2.4 :: Noeud securise — tapez <em>help</em> pour les commandes
          </p>
        ) : (
          lines.map((line) => (
            <p
              key={line.id}
              className={`terminal-line ${line.from === "H0pe" ? "terminal-line-hope" : ""} ${line.from === "SYS_ALERT" ? "terminal-line-alert" : ""}`}
            >
              {line.from !== "system" && (
                <span className={`terminal-line-from ${line.from === "H0pe" ? "terminal-line-from-hope" : ""} ${line.from === "SYS_ALERT" ? "terminal-line-from-alert" : ""}`}>
                  {line.from}:{" "}
                </span>
              )}
              {line.text}
            </p>
          ))
        )}
        <div ref={bottomRef} />
      </div>
      <div className="terminal-input-bar">
        <span className="terminal-prompt">{promptLabel}&nbsp;</span>
        <input
          ref={inputRef}
          value={command}
          onChange={(event) => setCommand(event.target.value)}
          onKeyDown={handleKeyDown}
          className="terminal-input"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </div>
  );
}
