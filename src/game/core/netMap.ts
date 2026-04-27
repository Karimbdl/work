export type MissionNodeId =
  | "district-grid"
  | "citizen-bank"
  | "police-archive"
  | "black-market"
  | "transit-core";

export type MissionNode = {
  id: MissionNodeId;
  name: string;
  district: string;
  securityLevel: "low" | "medium" | "high" | "critical";
  traceMultiplier: number;
  combatMultiplier: number;
  rewardHint: string;
  synopsis: string;
  requiresMission?: number;              // mission level required to unlock
  triggersAlarmPhase?: boolean;          // triggers auto-combat at 50% trace
  alarmEnemy?: "elite" | "standard";    // elite = Enforcers 2, standard = Enforcers 1
  missionId?: string;                    // if set, activates this mission
};

export const MISSION_NODES: MissionNode[] = [
  {
    id: "district-grid",
    name: "District Grid Relay",
    district: "7-B",
    securityLevel: "low",
    traceMultiplier: 0.9,
    combatMultiplier: 0.95,
    rewardHint: "+80 to +140 cr",
    synopsis: "Intercepter les stats de circulation reseau pour ouvrir des portes annexes."
  },
  {
    id: "citizen-bank",
    name: "Citizen Bank Vault",
    district: "7-C",
    securityLevel: "medium",
    traceMultiplier: 1.15,
    combatMultiplier: 1.08,
    rewardHint: "+1200 to +1500 cr + loot rare",
    synopsis: "Extraire un processeur experimental d'une voute securisee. Triple verrous.",
    requiresMission: 1,
    triggersAlarmPhase: true,
    alarmEnemy: "elite",
    missionId: "mission02"
  },
  {
    id: "police-archive",
    name: "Police Archive Node",
    district: "7-F",
    securityLevel: "high",
    traceMultiplier: 1.45,
    combatMultiplier: 1.22,
    rewardHint: "+180 to +300 cr",
    synopsis: "Effacer les mandats numeriques et recuperer des identifiants d'enforcers."
  },
  {
    id: "black-market",
    name: "Black Market Mesh",
    district: "Undernet",
    securityLevel: "medium",
    traceMultiplier: 1.05,
    combatMultiplier: 1.12,
    rewardHint: "+160 to +260 cr",
    synopsis: "Negocier des exploits zero-day avec des brokers hostiles."
  },
  {
    id: "transit-core",
    name: "Transit Core AI",
    district: "Central Spine",
    securityLevel: "critical",
    traceMultiplier: 1.65,
    combatMultiplier: 1.35,
    rewardHint: "+260 to +420 cr",
    synopsis: "Detourner le noyau de flux urbain sous surveillance prioritaire de l'Empire."
  }
];

export const DEFAULT_MISSION_NODE_ID: MissionNodeId = "district-grid";

export function getMissionNodeById(id: MissionNodeId): MissionNode {
  return MISSION_NODES.find((node) => node.id === id) ?? MISSION_NODES[0];
}
