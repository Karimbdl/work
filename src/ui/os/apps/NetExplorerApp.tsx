import { useMemo } from "react";
import { loadAvatarProfile } from "../../../game/core/avatarProfile";
import { loadAcademyBasicsState } from "../../../game/core/academyBasics";
import { MISSION_NODES, type MissionNodeId } from "../../../game/core/netMap";

type NetExplorerAppProps = {
  selectedNodeId: MissionNodeId;
  onSelectNode: (id: MissionNodeId) => void;
  onOpenTerminal: () => void;
};

const SECURITY_LABEL: Record<string, string> = {
  low: "LOW",
  medium: "MEDIUM",
  high: "HIGH",
  critical: "CRITICAL"
};

export function NetExplorerApp({ selectedNodeId, onSelectNode, onOpenTerminal }: NetExplorerAppProps) {
  const profile = useMemo(() => loadAvatarProfile(), []);
  const academyState = useMemo(() => loadAcademyBasicsState(), []);
  const activeMission = useMemo(() => MISSION_NODES.find((n) => n.id === selectedNodeId), [selectedNodeId]);
  const equipmentWarning = useMemo(() => {
    if (!activeMission?.missionId || activeMission.missionId !== "mission02") {
      return null;
    }
    const hasProxy = profile.owned.includes("proxy-chain-v4");
    return !hasProxy ? "⚠ H0pe: Pour cette banque, il te faut au moins un Proxy-v4. Sans ca, tu seras trace avant meme d'avoir dit root." : null;
  }, [activeMission, profile.owned]);

  const academyWarning = useMemo(() => {
    if (academyState.networkingFundamentalsCompleted && academyState.osKernelBasicsCompleted) {
      return null;
    }
    return "H0pe: Avant la premiere vraie mission, termine H2S-Academy (ping IPv4 cible + lecture /root/OS_Basics.txt).";
  }, [academyState]);

  return (
    <div className="net-explorer-app">
      <header className="net-explorer-header">
        <h3>Net-Explorer // City Threat Map</h3>
        <p>Choisissez votre prochaine cible. Plus la zone est chaude, plus la Trace monte vite.</p>
      </header>

      <div className="net-explorer-grid">
        {MISSION_NODES.map((node) => {
          const isActive = node.id === selectedNodeId;
          return (
            <article key={node.id} className={`net-node-card ${isActive ? "is-active" : ""}`}>
              <div className="net-node-head">
                <strong>{node.name}</strong>
                <span className={`net-node-security is-${node.securityLevel}`}>{SECURITY_LABEL[node.securityLevel]}</span>
              </div>

              <p className="net-node-district">Zone: {node.district}</p>
              <p className="net-node-synopsis">{node.synopsis}</p>
              {node.requiresMission && profile.mission[`mission${String(node.requiresMission).padStart(2, "0")}Completed` as keyof typeof profile.mission] === false && (
                <p style={{ fontSize: 12, color: "#ff8787", margin: "4px 0 0" }}>
                  🔒 Verrouille: Mission {node.requiresMission} requise
                </p>
              )}

              <dl className="net-node-metrics">
                <div>
                  <dt>Trace</dt>
                  <dd>x{node.traceMultiplier.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Combat</dt>
                  <dd>x{node.combatMultiplier.toFixed(2)}</dd>
                </div>
                <div>
                  <dt>Reward</dt>
                  <dd>{node.rewardHint}</dd>
                </div>
              </dl>

              <button
                type="button"
                className="net-node-select"
                onClick={() => onSelectNode(node.id)}
              >
                {isActive ? "Mission active" : "Selectionner cette cible"}
              </button>
            </article>
          );
        })}
      </div>

      <footer className="net-explorer-footer">
        {academyWarning ? (
          <span style={{ color: "#6fd9ff", fontWeight: 600 }}>{academyWarning}</span>
        ) : equipmentWarning ? (
          <span style={{ color: "#ff8787", fontWeight: 600 }}>{equipmentWarning}</span>
        ) : (
          <span>Astuce: memorisez vos commandes SSH. Les zones high/critical punissent les hesitations.</span>
        )}
        <button type="button" onClick={onOpenTerminal}>Ouvrir Kali-Core</button>
      </footer>
    </div>
  );
}
